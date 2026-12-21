import { isAppAdminEmail, isInLengthRange, readJson } from "../lib/validation.js";

async function isLocalOrAppAdmin(env, complexId, actorEmail) {
  const email = String(actorEmail || "").trim().toLowerCase();
  if (!email) return false;
  if (isAppAdminEmail(email, env)) return true;
  const row = await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND LOWER(identifier) = ?"
  ).bind(complexId, email).first();
  return Boolean(row);
}

// GET /api/contact?complexId=...&actorEmail=...
// Local Admins & App Admins see all Contact Us notes for the community; residents see only their own notes.
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  const actorEmail = (request.headers.get("x-actor-email") || url.searchParams.get("actorEmail") || "").trim().toLowerCase();
  if (!complexId) return Response.json({ error: "complexId is required" }, { status: 400 });

  const admin = actorEmail ? await isLocalOrAppAdmin(env, complexId, actorEmail) : false;
  let callerUser = null;
  if (actorEmail && !isAppAdminEmail(actorEmail, env)) {
    callerUser = await env.DB.prepare(
      "SELECT id, complex_id FROM users WHERE LOWER(email) = ? LIMIT 1"
    ).bind(actorEmail).first();
    if (!callerUser || callerUser.complex_id !== complexId) {
      return Response.json({ error: "Forbidden: Users can only access Contact Us for their own community." }, { status: 403 });
    }
  }

  const postsSql = admin
    ? "SELECT * FROM contact_posts WHERE complex_id = ? ORDER BY last_activity_at DESC, created_at DESC"
    : "SELECT * FROM contact_posts WHERE complex_id = ? AND author_id = ? AND status != 'removed' ORDER BY last_activity_at DESC, created_at DESC";

  const postsRes = admin
    ? await env.DB.prepare(postsSql).bind(complexId).all()
    : await env.DB.prepare(postsSql).bind(complexId, callerUser ? callerUser.id : "").all();

  const repliesRes = await env.DB.prepare(
    "SELECT * FROM contact_replies WHERE complex_id = ? ORDER BY created_at DESC"
  ).bind(complexId).all();

  const byPost = new Map();
  for (const r of repliesRes.results || []) {
    if (!byPost.has(r.contact_post_id)) byPost.set(r.contact_post_id, []);
    byPost.get(r.contact_post_id).push(r);
  }

  const contactPosts = (postsRes.results || []).map((p) => ({
    ...p,
    replies: byPost.get(p.id) || []
  }));

  return Response.json({ contactPosts });
}

// POST /api/contact — Create a Contact Us note to all Local Admins, or reply on an existing Contact Us note (no private messages)
export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { action = "create", complexId, authorId, contactPostId = "", title = "", body = "" } = parsed.data;
  if (!complexId || !authorId) {
    return Response.json({ error: "complexId and authorId are required" }, { status: 400 });
  }

  const author = await env.DB.prepare(
    "SELECT id, complex_id, email, verified, unit_status FROM users WHERE id = ?"
  ).bind(authorId).first();
  if (!author) return Response.json({ error: "Author not found" }, { status: 404 });

  const isAppAdmin = isAppAdminEmail(author.email, env);
  if (!isAppAdmin) {
    if (author.complex_id !== complexId) {
      return Response.json({ error: "Forbidden: Residents can only contact Local Admins of their own community." }, { status: 403 });
    }
    if (!author.verified) {
      return Response.json({ error: "Email verification required." }, { status: 403 });
    }
    if (author.unit_status === "pending_coresident" || author.unit_status === "escalated_admin" || author.unit_status === "rejected") {
      return Response.json({ error: "Household verification required." }, { status: 403 });
    }
  }

  const now = Date.now();
  if (action === "reply") {
    if (!contactPostId || !isInLengthRange(body, 1, 2000)) {
      return Response.json({ error: "contactPostId and reply body (1–2000 chars) are required" }, { status: 400 });
    }
    const existing = await env.DB.prepare(
      "SELECT * FROM contact_posts WHERE id = ? AND complex_id = ?"
    ).bind(contactPostId, complexId).first();
    if (!existing) return Response.json({ error: "Contact note not found" }, { status: 404 });
    if (existing.status === "disabled" || existing.status === "removed") {
      return Response.json({ error: "This Contact Us thread is closed" }, { status: 403 });
    }
    const isAdmin = await isLocalOrAppAdmin(env, complexId, author.email);
    if (!isAdmin && existing.author_id !== author.id) {
      return Response.json({ error: "Forbidden: Only the author or Local Admins can reply to this Contact Us note." }, { status: 403 });
    }
    const replyId = "cr-" + crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO contact_replies (id, contact_post_id, complex_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(replyId, contactPostId, complexId, authorId, String(body).trim(), now),
      env.DB.prepare(
        "UPDATE contact_posts SET last_activity_at = ?, status = CASE WHEN status = 'archived' THEN 'active' ELSE status END WHERE id = ? AND complex_id = ?"
      ).bind(now, contactPostId, complexId)
    ]);
    return Response.json({ id: replyId, createdAt: now }, { status: 201 });
  }

  if (!isInLengthRange(title, 3, 80) || !isInLengthRange(body, 1, 4000)) {
    return Response.json({ error: "Title (3–80 chars) and message (1–4000 chars) are required" }, { status: 400 });
  }
  const id = "cp-" + crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO contact_posts (id, complex_id, author_id, title, body, status, status_reason, created_at, last_activity_at)
     VALUES (?, ?, ?, ?, ?, 'active', '', ?, ?)`
  ).bind(id, complexId, authorId, String(title).trim(), String(body).trim(), now, now).run();
  return Response.json({ id, createdAt: now }, { status: 201 });
}

// PATCH /api/contact — Admin status transitions (active/archived/disabled/removed/restore)
export async function onRequestPatch({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { contactPostId, complexId, action, status, statusReason = "", actorEmail = "" } = parsed.data;
  const headerActorEmail = String(request.headers.get("x-actor-email") || actorEmail || "").trim().toLowerCase();
  if (!contactPostId || !complexId) {
    return Response.json({ error: "contactPostId and complexId are required" }, { status: 400 });
  }
  if (!(await isLocalOrAppAdmin(env, complexId, headerActorEmail))) {
    return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
  }
  const targetStatus = action === "restore" ? "active" : status;
  if (targetStatus !== "active" && targetStatus !== "archived" && targetStatus !== "disabled" && targetStatus !== "removed") {
    return Response.json({ error: "Invalid status" }, { status: 400 });
  }
  const now = Date.now();
  await env.DB.prepare(
    "UPDATE contact_posts SET status = ?, status_reason = ?, last_activity_at = ? WHERE id = ? AND complex_id = ?"
  ).bind(targetStatus, targetStatus === "active" ? "" : String(statusReason || "").trim().slice(0, 300), now, contactPostId, complexId).run();
  return Response.json({ ok: true, status: targetStatus });
}
