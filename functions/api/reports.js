import { isAppAdminEmail, isInLengthRange, readJson } from "../lib/validation.js";

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  const actorEmail = (request.headers.get("x-actor-email") || url.searchParams.get("actorEmail") || "").trim().toLowerCase();
  if (!complexId) return Response.json({ error: "complexId is required" }, { status: 400 });

  const isOwner = isAppAdminEmail(actorEmail, env);
  if (actorEmail && !isOwner) {
    const u = await env.DB.prepare("SELECT complex_id FROM users WHERE LOWER(email) = ?").bind(actorEmail).first();
    if (!u || u.complex_id !== complexId) {
      return Response.json({ error: "Forbidden: Users can only access reports for their own community." }, { status: 403 });
    }
  }

  const [reportsRes, flaggedUsersRes, logsRes] = await Promise.all([
    env.DB.prepare("SELECT * FROM reports WHERE complex_id = ? ORDER BY created_at DESC").bind(complexId).all(),
    env.DB.prepare("SELECT id, username, email, flagged, flag_reason FROM users WHERE complex_id = ? AND flagged = 1").bind(complexId).all(),
    isOwner
      ? env.DB.prepare("SELECT * FROM sign_in_logs ORDER BY created_at DESC LIMIT 50").all()
      : env.DB.prepare("SELECT * FROM sign_in_logs WHERE complex_id = ? ORDER BY created_at DESC LIMIT 50").bind(complexId).all()
  ]);

  return Response.json({
    reports: reportsRes.results,
    flaggedUsers: flaggedUsersRes.results,
    signInLogs: logsRes.results
  });
}

export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, targetType, targetId, reason, reporterUserId = "" } = parsed.data;
  if (!complexId || !targetType || !targetId || !reason) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }
  const ALLOWED_TARGETS = ["post", "reply", "resource", "user"];
  if (!ALLOWED_TARGETS.includes(targetType)) {
    return Response.json({ error: "Invalid report targetType" }, { status: 400 });
  }
  if (reporterUserId) {
    if (targetType === "user" && reporterUserId === targetId) {
      return Response.json({ error: "You cannot flag yourself." }, { status: 400 });
    }
    if (targetType === "post") {
      const pRow = await env.DB.prepare("SELECT author_id FROM posts WHERE id = ? AND complex_id = ?").bind(targetId, complexId).first();
      if (pRow && pRow.author_id === reporterUserId) {
        return Response.json({ error: "You cannot flag yourself." }, { status: 400 });
      }
    } else if (targetType === "reply") {
      const rRow = await env.DB.prepare("SELECT author_id FROM replies WHERE id = ? AND complex_id = ?").bind(targetId, complexId).first();
      if (rRow && rRow.author_id === reporterUserId) {
        return Response.json({ error: "You cannot flag yourself." }, { status: 400 });
      }
    } else if (targetType === "resource") {
      const resRow = await env.DB.prepare("SELECT author_id FROM resources WHERE id = ? AND complex_id = ?").bind(targetId, complexId).first();
      if (resRow && resRow.author_id === reporterUserId) {
        return Response.json({ error: "You cannot flag yourself." }, { status: 400 });
      }
    }
  }
  if (!isInLengthRange(reason, 1, 300)) {
    return Response.json({ error: "Report reason must be between 1 and 300 characters" }, { status: 400 });
  }
  const cleanReason = String(reason).trim();

  const id = "rep-" + crypto.randomUUID();
  const now = Date.now();

  await env.DB.prepare(
    "INSERT INTO reports (id, complex_id, target_type, target_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)"
  ).bind(id, complexId, targetType, targetId, cleanReason, now).run();

  if (targetType === "user") {
    await env.DB.prepare(
      "UPDATE users SET flagged = 1, flag_reason = ? WHERE id = ? AND complex_id = ?"
    ).bind(cleanReason, targetId, complexId).run();
  }

  return Response.json({ id, createdAt: now }, { status: 201 });
}

// Deleting a user atomically disables all of their posts.
export async function onRequestDelete({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, userId, actorUserId = "", actorEmail = "" } = parsed.data;
  if (!complexId || !userId) {
    return Response.json({ error: "complexId and userId are required" }, { status: 400 });
  }

  const isSelf = Boolean(actorUserId && actorUserId === userId);
  const isOwner = isAppAdminEmail(actorEmail, env);
  const isLocalAdmin = actorEmail
    ? Boolean(
        await env.DB.prepare(
          "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
        ).bind(complexId, actorEmail.toLowerCase()).first()
      )
    : false;

  if (!isSelf && !isOwner && !isLocalAdmin) {
    return Response.json({ error: "Forbidden: Only the user themselves, Local Admin, or App Admin can delete this account." }, { status: 403 });
  }

  await env.DB.batch([
    env.DB.prepare(
      "UPDATE posts SET status = 'disabled', pinned = 0, status_reason = 'Author account has been deleted.' WHERE author_id = ? AND complex_id = ?"
    ).bind(userId, complexId),
    env.DB.prepare("DELETE FROM users WHERE id = ? AND complex_id = ?").bind(userId, complexId)
  ]);

  return Response.json({ ok: true, deletedUserId: userId, postsDisabled: true });
}
