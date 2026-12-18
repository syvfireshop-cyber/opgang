import {
  ALLOWED_TOPICS,
  isAppAdminEmail,
  isInLengthRange,
  isSafeImageUrl,
  normalizeStr,
  readJson
} from "../lib/validation.js";

async function assertUserInComplex(env, complexId, { authorId, actorEmail }) {
  if (actorEmail && isAppAdminEmail(actorEmail, env)) return true;
  if (authorId) {
    const u = await env.DB.prepare("SELECT complex_id, email, unit_status FROM users WHERE id = ?").bind(authorId).first();
    if (!u) return false;
    if (isAppAdminEmail(u.email, env)) return true;
    if (u.complex_id !== complexId) return false;
    if (u.unit_status === "pending_coresident" || u.unit_status === "escalated_admin" || u.unit_status === "rejected") {
      return "unit_unverified";
    }
    return true;
  }
  if (actorEmail) {
    const u = await env.DB.prepare("SELECT complex_id FROM users WHERE LOWER(email) = ?").bind(actorEmail.toLowerCase()).first();
    return Boolean(u && u.complex_id === complexId);
  }
  return false;
}

async function isLocalOrAppAdmin(env, complexId, actorEmail) {
  const email = String(actorEmail || "").trim().toLowerCase();
  if (!email) return false;
  if (isAppAdminEmail(email, env)) return true;
  const row = await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND LOWER(identifier) = ?"
  ).bind(complexId, email).first();
  return Boolean(row);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  const actorEmail = (request.headers.get("x-actor-email") || url.searchParams.get("actorEmail") || "").trim().toLowerCase();
  if (!complexId) return Response.json({ error: "complexId is required" }, { status: 400 });

  if (actorEmail && !(await assertUserInComplex(env, complexId, { actorEmail }))) {
    return Response.json({ error: "Forbidden: Users can only access their own community." }, { status: 403 });
  }

  const admin = actorEmail ? await isLocalOrAppAdmin(env, complexId, actorEmail) : false;
  const sql = admin
    ? `SELECT * FROM posts WHERE complex_id = ? ORDER BY last_activity_at DESC, created_at DESC`
    : `SELECT * FROM posts WHERE complex_id = ? AND status != 'removed' ORDER BY last_activity_at DESC, created_at DESC`;

  const { results } = await env.DB.prepare(sql).bind(complexId).all();

  return Response.json({ posts: results });
}

async function triggerHeadsUpEmails(env, { complexId, postId, authorId, title, body, entranceOrStreet }) {
  const complex = await env.DB.prepare("SELECT name FROM complexes WHERE id = ?").bind(complexId).first();
  const scope = String(entranceOrStreet || "").trim();
  const normScope = normalizeStr(scope);

  const { results: residents } = await env.DB.prepare(
    `SELECT id, email, entrance_or_street
     FROM users
     WHERE complex_id = ?
       AND id != ?
       AND verified = 1
       AND unit_status NOT IN ('pending_coresident', 'escalated_admin', 'rejected')`
  ).bind(complexId, authorId).all();

  const recipients = residents.filter((r) => {
    if (!r.email) return false;
    if (!normScope) return true; // Entire complex scope
    const userStreet = normalizeStr(r.entrance_or_street);
    return !userStreet || userStreet === normScope;
  });

  const emails = recipients.map((r) => r.email);
  const baseName = complex
    ? String(complex.name || "").replace(/(?:^|\s+)\d+[a-zA-Z]?(?=\s|$)/g, " ").replace(/\s+/g, " ").trim() || complex.name
    : "Community";
  const scopeLabel = scope || `All ${baseName}`;
  const subject = `[Opgang Heads-Up · ${scopeLabel}] ${title.trim()}`;
  const textBody = `${title.trim()}\n\n${body.trim()}\n\nScope: ${scopeLabel}\n— Sent via Opgang`;

  let deliveryStatus = emails.length ? "queued" : "no_recipients";

  // Dispatch via Resend if RESEND_API_KEY secret is configured (BCC protects resident email privacy)
  if (emails.length && env.RESEND_API_KEY) {
    try {
      const fromAddr = env.EMAIL_FROM || "Opgang <noreply@opgang.app>";
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [fromAddr],
          bcc: emails,
          subject,
          text: textBody
        })
      });
      deliveryStatus = resp.ok ? "sent" : "failed";
    } catch {
      deliveryStatus = "failed";
    }
  }

  const notifId = "mail-" + crypto.randomUUID();
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO email_notifications (id, complex_id, post_id, scope, subject, recipient_emails_json, recipient_count, delivery_status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    notifId,
    complexId,
    postId,
    scope || "COMPLEX",
    subject,
    JSON.stringify(emails),
    emails.length,
    deliveryStatus,
    now
  ).run();

  return {
    id: notifId,
    triggered: true,
    scope: scope || "COMPLEX",
    scopeLabel,
    recipientCount: emails.length,
    deliveryStatus
  };
}

export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, authorId, topic, topics, title, body, entranceOrStreet = "", audiences, imageUrl = "", honeypot = "" } = parsed.data;
  const topicList = Array.isArray(topics) && topics.length ? topics.filter((tp) => ALLOWED_TOPICS.includes(tp)) : (topic ? [topic] : []);
  const primaryTopic = topicList[0] || topic;

  if (honeypot) {
    return Response.json({ error: "Rejected" }, { status: 400 });
  }
  if (!complexId || !authorId || !primaryTopic || !title || !body) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }
  if (!ALLOWED_TOPICS.includes(primaryTopic)) {
    return Response.json({ error: "Invalid post topic" }, { status: 400 });
  }
  if (!isInLengthRange(title, 3, 80)) {
    return Response.json({ error: "Post title must be between 3 and 80 characters" }, { status: 400 });
  }
  if (!isInLengthRange(body, 1, 4000)) {
    return Response.json({ error: "Post body must be between 1 and 4000 characters" }, { status: 400 });
  }
  if (!isSafeImageUrl(imageUrl)) {
    return Response.json({ error: "Invalid or unsupported image URL/format" }, { status: 400 });
  }

  const cxRow = await env.DB.prepare(
    "SELECT id, enabled_topics_json FROM complexes WHERE id = ?"
  ).bind(complexId).first();
  if (!cxRow) {
    return Response.json({ error: "Community not found" }, { status: 404 });
  }
  try {
    const enabled = JSON.parse(cxRow.enabled_topics_json || "[]");
    if (Array.isArray(enabled) && enabled.length && !enabled.includes(primaryTopic)) {
      return Response.json({ error: `Topic "${primaryTopic}" is disabled for this community` }, { status: 400 });
    }
  } catch {}

  const { results: cxAddrs } = await env.DB.prepare(
    "SELECT address FROM complex_addresses WHERE complex_id = ?"
  ).bind(complexId).all();
  const rawAudiences = Array.isArray(audiences) && audiences.length
    ? audiences
    : (String(entranceOrStreet || "").trim() ? [String(entranceOrStreet).trim()] : []);
  const matchedAudiences = [];
  if ((cxAddrs || []).length > 1 && rawAudiences.length) {
    for (const reqScope of rawAudiences) {
      const cleanReq = String(reqScope || "").trim();
      if (!cleanReq) continue;
      const matchedAddr = cxAddrs.find((a) => normalizeStr(a.address) === normalizeStr(cleanReq));
      if (!matchedAddr) {
        return Response.json({ error: "Selected entrance/house address does not belong to this community" }, { status: 400 });
      }
      if (!matchedAudiences.includes(matchedAddr.address)) {
        matchedAudiences.push(matchedAddr.address);
      }
    }
  }
  const effectiveScope = matchedAudiences[0] || "";

  const authCheck = await assertUserInComplex(env, complexId, { authorId });
  if (authCheck === "unit_unverified") {
    return Response.json(
      { error: "Forbidden: Your shared apartment/street number must be verified by an existing household resident or App Admin before posting." },
      { status: 403 }
    );
  }
  if (!authCheck) {
    return Response.json(
      { error: "Forbidden: Residents can only post in the single community they are attached to." },
      { status: 403 }
    );
  }

  const id = "p-" + crypto.randomUUID();
  const now = Date.now();

  const postStatements = [
    env.DB.prepare(
      `INSERT INTO posts (id, complex_id, author_id, topic, title, body, entrance_or_street, status, pinned, image_url, created_at, last_activity_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?)`
    ).bind(id, complexId, authorId, primaryTopic, title.trim(), body.trim(), effectiveScope, String(imageUrl || "").trim(), now, now)
  ];
  for (let i = 0; i < (topicList.length ? topicList : [primaryTopic]).length; i++) {
    const tId = (topicList.length ? topicList : [primaryTopic])[i];
    postStatements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO post_topics (post_id, topic_id, is_primary, created_at) VALUES (?, ?, ?, ?)`
      ).bind(id, tId, i === 0 ? 1 : 0, now)
    );
  }
  for (const aud of matchedAudiences) {
    postStatements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO post_audiences (post_id, complex_id, entrance_address, normalized_address) VALUES (?, ?, ?, ?)`
      ).bind(id, complexId, aud, normalizeStr(aud))
    );
  }
  await env.DB.batch(postStatements);

  let emailNotification = null;
  if ((topicList.length ? topicList : [primaryTopic]).includes("update")) {
    emailNotification = await triggerHeadsUpEmails(env, {
      complexId,
      postId: id,
      authorId,
      title,
      body,
      entranceOrStreet: effectiveScope
    });
  }

  return Response.json({ id, createdAt: now, lastActivityAt: now, emailNotification }, { status: 201 });
}

export async function onRequestPatch({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { postId, complexId, action, title, body, status, statusReason = "", pinned, actorEmail = "" } = parsed.data;
  const headerActorEmail = String(request.headers.get("x-actor-email") || actorEmail || "").trim().toLowerCase();

  if (!postId || !complexId) {
    return Response.json({ error: "postId and complexId are required" }, { status: 400 });
  }

  const existing = await env.DB.prepare(
    "SELECT * FROM posts WHERE id = ? AND complex_id = ?"
  ).bind(postId, complexId).first();

  if (!existing) {
    return Response.json({ error: "Post not found" }, { status: 404 });
  }

  const now = Date.now();

  if (action === "edit") {
    if (!isInLengthRange(title, 3, 80) || !isInLengthRange(body, 1, 4000)) {
      return Response.json({ error: "Edited post title (3–80 chars) and body (1–4000 chars) are required" }, { status: 400 });
    }
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO post_revisions (post_id, complex_id, prev_title, prev_body, edited_at) VALUES (?, ?, ?, ?, ?)"
      ).bind(postId, complexId, existing.title, existing.body, now),
      env.DB.prepare(
        "UPDATE posts SET title = ?, body = ?, last_activity_at = ?, status = 'active' WHERE id = ? AND complex_id = ?"
      ).bind(title.trim(), body.trim(), now, postId, complexId)
    ]);
    return Response.json({ ok: true, editedAt: now });
  }

  if (action === "pin") {
    const isOwner = headerActorEmail && isAppAdminEmail(headerActorEmail, env);
    const isLocalAdm = headerActorEmail
      ? Boolean(await env.DB.prepare("SELECT 1 FROM complex_admins WHERE complex_id = ? AND LOWER(identifier) = ?").bind(complexId, headerActorEmail).first())
      : false;
    if (!isOwner && !isLocalAdm) {
      return Response.json({ error: "Forbidden: Only Local Admins or App Admins can pin posts." }, { status: 403 });
    }
    await env.DB.prepare(
      "UPDATE posts SET pinned = ? WHERE id = ? AND complex_id = ?"
    ).bind(pinned ? 1 : 0, postId, complexId).run();
    return Response.json({ ok: true, pinned: Boolean(pinned) });
  }

  if (action === "status" || action === "restore") {
    if (!(await isLocalOrAppAdmin(env, complexId, headerActorEmail))) {
      return Response.json({ error: "Forbidden: Only Local Admins or App Admins can archive, disable, remove, or restore posts." }, { status: 403 });
    }
    const targetStatus = action === "restore" ? "active" : status;
    if (targetStatus !== "active" && targetStatus !== "archived" && targetStatus !== "disabled" && targetStatus !== "removed") {
      return Response.json({ error: "Invalid post status" }, { status: 400 });
    }
    const cleanReason = String(statusReason || "").trim().slice(0, 300);
    const nextPinned = targetStatus === "active" ? existing.pinned : 0;
    const stmts = [
      env.DB.prepare(
        "UPDATE posts SET status = ?, status_reason = ?, pinned = ?, last_activity_at = ? WHERE id = ? AND complex_id = ?"
      ).bind(
        targetStatus,
        targetStatus === "active" ? "" : cleanReason,
        nextPinned,
        targetStatus === "active" ? now : existing.last_activity_at,
        postId,
        complexId
      )
    ];
    if (targetStatus === "removed") {
      stmts.push(
        env.DB.prepare(
          `INSERT INTO soft_removals (target_type, target_id, complex_id, reason, removed_by, removed_at, active_removal)
           VALUES ('post', ?, ?, ?, ?, ?, 1)
           ON CONFLICT(target_type, target_id) DO UPDATE SET
             reason = excluded.reason, removed_by = excluded.removed_by, removed_at = excluded.removed_at, active_removal = 1`
        ).bind(postId, complexId, cleanReason || "Removed by admin", headerActorEmail, now)
      );
    } else if (existing.status === "removed" || targetStatus === "active") {
      stmts.push(
        env.DB.prepare(
          "UPDATE soft_removals SET active_removal = 0, restored_by = ?, restored_at = ? WHERE target_type = 'post' AND target_id = ?"
        ).bind(headerActorEmail, now, postId)
      );
    }
    await env.DB.batch(stmts);
    return Response.json({ ok: true, status: targetStatus });
  }

  return Response.json({ error: "Unsupported patch action" }, { status: 400 });
}
