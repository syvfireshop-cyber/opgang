function isAppAdminEmail(email, env) {
  const em = String(email || "").trim().toLowerCase();
  if (!em) return false;
  const configured = String((env && env.APP_ADMIN_EMAILS) || "admin@opgang.app,owner@opgang.app")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (configured.includes(em)) return true;
  return em.endsWith("@hallway.dk") || em.endsWith("@hallway.app") || em.endsWith("@opgang.dk") || em.endsWith("@opgang.app");
}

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
  const { complexId, identifier, actorEmail, enabledTopics } = await request.json();
  if (!complexId || !actorEmail) {
    return Response.json({ error: "complexId and actorEmail are required" }, { status: 400 });
  }

  const authorized = isAppAdminEmail(actorEmail, env) || await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, actorEmail.toLowerCase()).first();

  if (!authorized) {
    return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
  }

  if (Array.isArray(enabledTopics) && enabledTopics.length) {
    await env.DB.prepare(
      "UPDATE complexes SET enabled_topics_json = ? WHERE id = ?"
    ).bind(JSON.stringify(enabledTopics), complexId).run();
    return Response.json({ ok: true, enabledTopics });
  }

  if (!identifier) {
    return Response.json({ error: "identifier is required" }, { status: 400 });
  }

  const normId = identifier.trim().toLowerCase();
  if (!isAppAdminEmail(normId, env)) {
    const otherMembership = await env.DB.prepare(
      "SELECT complex_id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1"
    ).bind(normId, normId.replace(/^@/, "")).first();
    if (otherMembership && otherMembership.complex_id !== complexId) {
      return Response.json(
        { error: "Conflict: This user is already attached to another complex/HOA. Each user can only belong to 1 complex." },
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
  const { complexId, identifier, actorEmail } = await request.json();
  if (!complexId || !identifier || !actorEmail) {
    return Response.json({ error: "complexId, identifier, and actorEmail are required" }, { status: 400 });
  }

  const authorized = isAppAdminEmail(actorEmail, env) || await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, actorEmail.toLowerCase()).first();

  if (!authorized) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  await env.DB.prepare(
    "DELETE FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, identifier.trim().toLowerCase()).run();

  return Response.json({ ok: true });
}
