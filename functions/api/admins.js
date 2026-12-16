import {
  ALLOWED_TOPICS,
  isAppAdminEmail,
  isValidEmail,
  isValidUsername,
  readJson
} from "../lib/validation.js";

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  if (!complexId) return Response.json({ error: "complexId is required" }, { status: 400 });

  const { results } = await env.DB.prepare(
    "SELECT id, complex_id, identifier, added_by, created_at FROM complex_admins WHERE complex_id = ? ORDER BY created_at ASC"
  ).bind(complexId).all();

  return Response.json({ admins: results });
}

export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, identifier, actorEmail, enabledTopics } = parsed.data;
  if (!complexId || !isValidEmail(actorEmail)) {
    return Response.json({ error: "complexId and valid actorEmail are required" }, { status: 400 });
  }

  const authorized = isAppAdminEmail(actorEmail, env) || await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, actorEmail.toLowerCase()).first();

  if (!authorized) {
    return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
  }

  if (Array.isArray(enabledTopics)) {
    const cleanTopics = enabledTopics.filter((tp) => ALLOWED_TOPICS.includes(tp));
    if (!cleanTopics.length || !cleanTopics.includes("general")) {
      return Response.json({ error: "General topic is mandatory and cannot be excluded." }, { status: 400 });
    }
    const cxRow = await env.DB.prepare(
      "SELECT enabled_topics_json FROM complexes WHERE id = ?"
    ).bind(complexId).first();
    if (!cxRow) {
      return Response.json({ error: "Community not found" }, { status: 404 });
    }
    let currentTopics = [];
    try {
      currentTopics = JSON.parse(cxRow.enabled_topics_json || "[]");
    } catch {}
    const removedTopics = currentTopics.filter((tp) => !cleanTopics.includes(tp));
    for (const removedTopic of removedTopics) {
      const activeCount = await env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM posts WHERE complex_id = ? AND topic = ? AND status = 'active'"
      ).bind(complexId, removedTopic).first();
      if (Number((activeCount && activeCount.cnt) || 0) > 0) {
        return Response.json(
          { error: `Cannot disable topic "${removedTopic}" while it still has active posts. Move them to General or archive them first.` },
          { status: 409 }
        );
      }
    }
    await env.DB.prepare(
      "UPDATE complexes SET enabled_topics_json = ? WHERE id = ?"
    ).bind(JSON.stringify(cleanTopics), complexId).run();
    return Response.json({ ok: true, enabledTopics: cleanTopics });
  }

  if (!identifier || !String(identifier).trim()) {
    return Response.json({ error: "identifier is required" }, { status: 400 });
  }

  const rawId = String(identifier).trim();
  const isEmailInput = rawId.indexOf("@") > 0;
  const normId = rawId.toLowerCase();
  const normHandle = normId.replace(/^@/, "");
  if (isEmailInput && !isValidEmail(normId)) {
    return Response.json({ error: "Please provide a valid email address or @username" }, { status: 400 });
  }
  if (!isEmailInput && !isValidUsername(normHandle)) {
    return Response.json({ error: "Username must be 2–32 valid characters" }, { status: 400 });
  }
  if (!isAppAdminEmail(normId, env)) {
    const otherMembership = await env.DB.prepare(
      "SELECT complex_id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1"
    ).bind(normId, normId.replace(/^@/, "")).first();
    if (otherMembership && otherMembership.complex_id !== complexId) {
      return Response.json(
        { error: "Conflict: This user is already attached to another community. Each user can only belong to 1 community." },
        { status: 409 }
      );
    }
  }

  await env.DB.prepare(
    "INSERT OR IGNORE INTO complex_admins (complex_id, identifier, added_by, created_at) VALUES (?, ?, ?, ?)"
  ).bind(complexId, normId, actorEmail.toLowerCase(), Date.now()).run();

  return Response.json({ ok: true, identifier: normId }, { status: 201 });
}

export async function onRequestDelete({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, identifier, actorEmail } = parsed.data;
  if (!complexId || !identifier || !isValidEmail(actorEmail)) {
    return Response.json({ error: "complexId, identifier, and valid actorEmail are required" }, { status: 400 });
  }

  const authorized = isAppAdminEmail(actorEmail, env) || await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, actorEmail.toLowerCase()).first();

  if (!authorized) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const cntRow = await env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM complex_admins WHERE complex_id = ?"
  ).bind(complexId).first();
  if (Number((cntRow && cntRow.cnt) || 0) <= 1) {
    return Response.json({ error: "A community must keep at least one Local Admin." }, { status: 400 });
  }

  await env.DB.prepare(
    "DELETE FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, identifier.trim().toLowerCase()).run();

  return Response.json({ ok: true });
}
