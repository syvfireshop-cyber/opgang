import { isAppAdminEmail, isInLengthRange, readJson } from "../lib/validation.js";

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  const postId = url.searchParams.get("postId");
  const actorEmail = (request.headers.get("x-actor-email") || url.searchParams.get("actorEmail") || "").trim().toLowerCase();
  if (!complexId || !postId) {
    return Response.json({ error: "complexId and postId are required" }, { status: 400 });
  }

  const admin = actorEmail ? await isLocalOrAppAdmin(env, complexId, actorEmail) : false;
  const { results } = await env.DB.prepare(
    `SELECT r.*, sr.active_removal AS is_removed, sr.reason AS remove_reason, sr.removed_by, sr.removed_at
     FROM replies r
     LEFT JOIN soft_removals sr
       ON sr.target_type = 'reply' AND sr.target_id = r.id AND sr.active_removal = 1
     WHERE r.complex_id = ? AND r.post_id = ?
     ORDER BY r.created_at ASC`
  ).bind(complexId, postId).all();

  const filtered = (results || []).filter((r) => admin || !r.is_removed).map((r) => ({
    ...r,
    status: r.is_removed ? "removed" : "active"
  }));
  return Response.json({ replies: filtered });
}

export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, postId, authorId, body } = parsed.data;
  if (!complexId || !postId || !authorId || !body) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }
  if (!isInLengthRange(body, 1, 2000)) {
    return Response.json({ error: "Reply must be between 1 and 2000 characters" }, { status: 400 });
  }

  const author = await env.DB.prepare("SELECT complex_id, email, unit_status FROM users WHERE id = ?").bind(authorId).first();
  if (!author || (!isAppAdminEmail(author.email, env) && author.complex_id !== complexId)) {
    return Response.json(
      { error: "Forbidden: Residents can only reply inside their own community." },
      { status: 403 }
    );
  }
  if (!isAppAdminEmail(author.email, env) && (author.unit_status === "pending_coresident" || author.unit_status === "escalated_admin" || author.unit_status === "rejected")) {
    return Response.json(
      { error: "Forbidden: Your shared apartment/street number must be verified by an existing household resident or App Admin before replying." },
      { status: 403 }
    );
  }

  const post = await env.DB.prepare(
    "SELECT status FROM posts WHERE id = ? AND complex_id = ?"
  ).bind(postId, complexId).first();

  if (!post) return Response.json({ error: "Post not found" }, { status: 404 });
  if (post.status === "disabled") {
    return Response.json({ error: "Thread is locked by admin" }, { status: 403 });
  }

  const id = "r-" + crypto.randomUUID();
  const now = Date.now();

  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO replies (id, post_id, complex_id, author_id, body, flagged, flag_reason, created_at) VALUES (?, ?, ?, ?, ?, 0, '', ?)"
    ).bind(id, postId, complexId, authorId, body.trim(), now),
    env.DB.prepare(
      `INSERT INTO post_participants (post_id, user_id, last_replied_at, reply_count) VALUES (?, ?, ?, 1)
       ON CONFLICT(post_id, user_id) DO UPDATE SET last_replied_at = excluded.last_replied_at, reply_count = post_participants.reply_count + 1`
    ).bind(postId, authorId, now),
    env.DB.prepare(
      "UPDATE posts SET last_activity_at = ?, status = CASE WHEN status = 'archived' THEN 'active' ELSE status END WHERE id = ? AND complex_id = ?"
    ).bind(now, postId, complexId)
  ]);

  return Response.json({ id, createdAt: now }, { status: 201 });
}

async function isLocalOrAppAdmin(env, complexId, actorEmail) {
  if (isAppAdminEmail(actorEmail, env)) return true;
  if (!actorEmail) return false;
  const row = await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, actorEmail.toLowerCase()).first();
  return Boolean(row);
}

// Residents can flag replies; Local Admins / App Admins can clear flags.
export async function onRequestPatch({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { replyId, complexId, action, actorUserId = "", actorEmail = "", reason = "" } = parsed.data;
  if (!replyId || !complexId || !action) {
    return Response.json({ error: "replyId, complexId, and action are required" }, { status: 400 });
  }

  const existing = await env.DB.prepare(
    "SELECT * FROM replies WHERE id = ? AND complex_id = ?"
  ).bind(replyId, complexId).first();
  if (!existing) return Response.json({ error: "Reply not found" }, { status: 404 });

  if (action === "flag") {
    if (actorUserId) {
      const u = await env.DB.prepare("SELECT complex_id, email, verified FROM users WHERE id = ?").bind(actorUserId).first();
      if (!u || (!isAppAdminEmail(u.email, env) && (u.complex_id !== complexId || !u.verified))) {
        return Response.json({ error: "Forbidden: Verified resident of this community required" }, { status: 403 });
      }
    }
    const cleanReason = String(reason || "").trim().slice(0, 300) || "Flagged by resident";
    const repId = "rep-" + crypto.randomUUID();
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("UPDATE replies SET flagged = 1, flag_reason = ? WHERE id = ? AND complex_id = ?").bind(cleanReason, replyId, complexId),
      env.DB.prepare(
        "INSERT INTO reports (id, complex_id, target_type, target_id, reason, status, created_at) VALUES (?, ?, 'reply', ?, ?, 'open', ?)"
      ).bind(repId, complexId, replyId, cleanReason, now)
    ]);
    return Response.json({ ok: true, flagged: true, flagReason: cleanReason });
  }

  if (action === "clear_flag") {
    if (!(await isLocalOrAppAdmin(env, complexId, actorEmail))) {
      return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
    }
    await env.DB.prepare("UPDATE replies SET flagged = 0, flag_reason = '' WHERE id = ? AND complex_id = ?").bind(replyId, complexId).run();
    return Response.json({ ok: true, flagged: false });
  }

  if (action === "remove") {
    if (!(await isLocalOrAppAdmin(env, complexId, actorEmail))) {
      return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
    }
    const now = Date.now();
    const cleanReason = String(reason || "").trim().slice(0, 300) || "Removed by admin";
    await env.DB.batch([
      env.DB.prepare("UPDATE replies SET flagged = 0, flag_reason = '' WHERE id = ? AND complex_id = ?").bind(replyId, complexId),
      env.DB.prepare(
        `INSERT INTO soft_removals (target_type, target_id, complex_id, reason, removed_by, removed_at, active_removal)
         VALUES ('reply', ?, ?, ?, ?, ?, 1)
         ON CONFLICT(target_type, target_id) DO UPDATE SET
           reason = excluded.reason, removed_by = excluded.removed_by, removed_at = excluded.removed_at, active_removal = 1`
      ).bind(replyId, complexId, cleanReason, String(actorEmail || "").trim().toLowerCase(), now)
    ]);
    return Response.json({ ok: true, status: "removed", removedAt: now });
  }

  if (action === "restore") {
    if (!(await isLocalOrAppAdmin(env, complexId, actorEmail))) {
      return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
    }
    const now = Date.now();
    await env.DB.prepare(
      "UPDATE soft_removals SET active_removal = 0, restored_by = ?, restored_at = ? WHERE target_type = 'reply' AND target_id = ?"
    ).bind(String(actorEmail || "").trim().toLowerCase(), now, replyId).run();
    return Response.json({ ok: true, status: "active", restoredAt: now });
  }

  return Response.json({ error: "Unsupported action" }, { status: 400 });
}

// Soft-remove only (nothing is ever deleted forever): Local Admin / App Admin hides reply from non-admins while keeping it recoverable.
export async function onRequestDelete({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { replyId, complexId, actorEmail = "", reason = "Removed by admin" } = parsed.data;
  if (!replyId || !complexId) {
    return Response.json({ error: "replyId and complexId are required" }, { status: 400 });
  }

  const existing = await env.DB.prepare(
    "SELECT * FROM replies WHERE id = ? AND complex_id = ?"
  ).bind(replyId, complexId).first();
  if (!existing) return Response.json({ error: "Reply not found" }, { status: 404 });

  const isAdmin = await isLocalOrAppAdmin(env, complexId, actorEmail);
  if (!isAdmin) {
    return Response.json({ error: "Forbidden: Residents cannot remove replies. Only a Local Admin or App Admin can remove a reply." }, { status: 403 });
  }

  const now = Date.now();
  const cleanReason = String(reason || "").trim().slice(0, 300) || "Removed by admin";
  await env.DB.batch([
    env.DB.prepare("UPDATE replies SET flagged = 0, flag_reason = '' WHERE id = ? AND complex_id = ?").bind(replyId, complexId),
    env.DB.prepare(
      `INSERT INTO soft_removals (target_type, target_id, complex_id, reason, removed_by, removed_at, active_removal)
       VALUES ('reply', ?, ?, ?, ?, ?, 1)
       ON CONFLICT(target_type, target_id) DO UPDATE SET
         reason = excluded.reason, removed_by = excluded.removed_by, removed_at = excluded.removed_at, active_removal = 1`
    ).bind(replyId, complexId, cleanReason, String(actorEmail || "").trim().toLowerCase(), now)
  ]);
  return Response.json({ ok: true, status: "removed", softRemoved: true });
}
