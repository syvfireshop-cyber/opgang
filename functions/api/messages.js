import { isAppAdminEmail, isInLengthRange, readJson } from "../lib/validation.js";

const VOUCH_THRESHOLD = 2;

async function isVerifiedOrAdmin(env, complexId, user) {
  if (!user) return false;
  if (isAppAdminEmail(user.email, env)) return true;
  const adm = await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, String(user.email || "").toLowerCase()).first();
  if (adm) return true;
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM user_vouches WHERE complex_id = ? AND target_user_id = ?"
  ).bind(complexId, user.id).first();
  return Number((row && row.cnt) || 0) >= VOUCH_THRESHOLD;
}

// GET /api/messages?complexId=...&userId=...[&postId=...]
// Strictly returns private messages where the caller is the poster (from_user_id) or the recipient (to_user_id).
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  const userId = url.searchParams.get("userId");
  const postId = url.searchParams.get("postId");
  if (!complexId || !userId) {
    return Response.json({ error: "complexId and userId are required" }, { status: 400 });
  }

  const sql = postId
    ? `SELECT * FROM private_messages
       WHERE complex_id = ? AND post_id = ? AND (from_user_id = ? OR to_user_id = ?)
       ORDER BY created_at ASC`
    : `SELECT * FROM private_messages
       WHERE complex_id = ? AND (from_user_id = ? OR to_user_id = ?)
       ORDER BY created_at ASC`;

  const stmt = postId
    ? env.DB.prepare(sql).bind(complexId, postId, userId, userId)
    : env.DB.prepare(sql).bind(complexId, userId, userId);

  const { results } = await stmt.all();

  return Response.json({ messages: results });
}

// POST /api/messages — Verified community residents and Admins can send or reply in private threads.
export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, postId = "", fromUserId, toUserId, contextTitle = "", body } = parsed.data;
  if (!complexId || !fromUserId || !toUserId || !String(body || "").trim()) {
    return Response.json({ error: "complexId, fromUserId, toUserId, and body are required" }, { status: 400 });
  }
  if (!isInLengthRange(body, 1, 2000)) {
    return Response.json({ error: "Private message must be between 1 and 2000 characters" }, { status: 400 });
  }
  if (fromUserId === toUserId) {
    return Response.json({ error: "Cannot send a private message to yourself." }, { status: 400 });
  }
  const cleanPostId = String(postId || "").trim();
  const cleanRootReplyId = String(parsed.data.rootReplyId || "").trim();
  if (cleanPostId) {
    const postRow = await env.DB.prepare(
      "SELECT id, author_id FROM posts WHERE id = ? AND complex_id = ?"
    ).bind(cleanPostId, complexId).first();
    if (!postRow) {
      return Response.json({ error: "Referenced post not found in this community." }, { status: 404 });
    }
    const isOP = fromUserId === postRow.author_id;
    const isTargetOP = toUserId === postRow.author_id;
    // Rule: Only the OP can reply privately to any public reply; any replier can post privately only to OP;
    // OP can reply privately to those messages inside the private thread.
    if (!isOP && !isTargetOP) {
      return Response.json(
        { error: "Forbidden: Only the original poster can reply privately to public replies; repliers can message only the original poster." },
        { status: 403 }
      );
    }
    if (cleanRootReplyId && !isOP) {
      const existingOpPm = await env.DB.prepare(
        `SELECT 1 FROM private_messages pm
         JOIN private_message_recipients pmr ON pmr.message_id = pm.id
         WHERE pm.post_id = ? AND pmr.root_reply_id = ?
           AND pm.from_user_id = ? AND pm.to_user_id = ?
         LIMIT 1`
      ).bind(cleanPostId, cleanRootReplyId, postRow.author_id, fromUserId).first();
      if (!existingOpPm) {
        return Response.json(
          { error: "Forbidden: Only the original poster can start a private reply on a public reply." },
          { status: 403 }
        );
      }
    }
  }

  const sender = await env.DB.prepare(
    "SELECT id, complex_id, email, verified, unit_status FROM users WHERE id = ?"
  ).bind(fromUserId).first();
  if (!sender) return Response.json({ error: "Sender not found" }, { status: 404 });

  const isAppAdmin = isAppAdminEmail(sender.email, env);
  if (!isAppAdmin) {
    if (sender.complex_id !== complexId) {
      return Response.json({ error: "Forbidden: Private messages are restricted to your own community." }, { status: 403 });
    }
    if (!sender.verified) {
      return Response.json({ error: "Email verification required." }, { status: 403 });
    }
    if (sender.unit_status === "pending_coresident" || sender.unit_status === "escalated_admin" || sender.unit_status === "rejected") {
      return Response.json({ error: "Household verification required." }, { status: 403 });
    }
  }

  // Verify recipient exists in this community
  const recipient = await env.DB.prepare(
    "SELECT id, complex_id, email FROM users WHERE id = ?"
  ).bind(toUserId).first();
  if (!recipient) return Response.json({ error: "Recipient not found" }, { status: 404 });
  if (!isAppAdmin && !isAppAdminEmail(recipient.email, env) && recipient.complex_id !== complexId) {
    return Response.json({ error: "Forbidden: Private replies are restricted to neighbors in your community." }, { status: 403 });
  }

  // Private replies are visible strictly to sender and receiver (GET /api/messages enforces from_user_id = caller OR to_user_id = caller).

  const id = "dm-" + crypto.randomUUID();
  const now = Date.now();
  const pmStmts = [
    env.DB.prepare(
      `INSERT INTO private_messages (id, complex_id, post_id, from_user_id, to_user_id, context_title, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, complexId, cleanPostId, fromUserId, toUserId, String(contextTitle).trim().slice(0, 120), String(body).trim(), now),
    env.DB.prepare(
      `INSERT OR IGNORE INTO private_message_recipients (message_id, recipient_user_id, root_reply_id, read_at)
       VALUES (?, ?, ?, NULL)`
    ).bind(id, toUserId, String(parsed.data.rootReplyId || ""))
  ];
  if (cleanPostId) {
    pmStmts.push(
      env.DB.prepare(
        `INSERT INTO post_participants (post_id, user_id, last_replied_at, reply_count) VALUES (?, ?, ?, 1)
         ON CONFLICT(post_id, user_id) DO UPDATE SET last_replied_at = excluded.last_replied_at, reply_count = post_participants.reply_count + 1`
      ).bind(cleanPostId, fromUserId, now)
    );
  }
  await env.DB.batch(pmStmts);

  return Response.json({ id, createdAt: now }, { status: 201 });
}
