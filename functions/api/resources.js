import { isAppAdminEmail, isInLengthRange, readJson } from "../lib/validation.js";

async function isLocalOrAppAdmin(env, complexId, actorEmail) {
  if (isAppAdminEmail(actorEmail, env)) return true;
  if (!actorEmail) return false;
  const row = await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, actorEmail.toLowerCase()).first();
  return Boolean(row);
}

async function verifyAuthorInComplex(env, complexId, authorId) {
  const u = await env.DB.prepare(
    "SELECT id, complex_id, email, verified, unit_status FROM users WHERE id = ?"
  ).bind(authorId).first();
  if (!u) return { ok: false, status: 403, error: "User not found" };
  if (isAppAdminEmail(u.email, env)) return { ok: true, user: u };
  if (u.complex_id !== complexId) {
    return { ok: false, status: 403, error: "Forbidden: Residents can only manage resources in their own complex/HOA." };
  }
  if (!u.verified) {
    return { ok: false, status: 403, error: "Forbidden: Email verification required." };
  }
  if (u.unit_status === "pending_coresident" || u.unit_status === "escalated_admin" || u.unit_status === "rejected") {
    return { ok: false, status: 403, error: "Forbidden: Shared household verification required." };
  }
  return { ok: true, user: u };
}

// Resources are never auto-archived; all active resources for the complex are returned.
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  const actorEmail = (request.headers.get("x-actor-email") || url.searchParams.get("actorEmail") || "").trim().toLowerCase();
  if (!complexId) return Response.json({ error: "complexId is required" }, { status: 400 });

  if (actorEmail && !isAppAdminEmail(actorEmail, env)) {
    const u = await env.DB.prepare("SELECT complex_id FROM users WHERE LOWER(email) = ?").bind(actorEmail).first();
    if (!u || u.complex_id !== complexId) {
      return Response.json({ error: "Forbidden: Users can only access resources for their own complex/HOA." }, { status: 403 });
    }
  }

  const { results } = await env.DB.prepare(
    "SELECT * FROM resources WHERE complex_id = ? ORDER BY created_at DESC"
  ).bind(complexId).all();

  return Response.json({ resources: results });
}

// Any verified resident in the complex (or App Admin) can add a resource.
export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, authorId, category = "", title, contactOrNote, honeypot = "" } = parsed.data;
  if (honeypot) return Response.json({ error: "Rejected" }, { status: 400 });
  if (!complexId || !authorId || !title || !contactOrNote) {
    return Response.json({ error: "complexId, authorId, title, and contactOrNote are required" }, { status: 400 });
  }
  if (!isInLengthRange(title, 3, 120)) {
    return Response.json({ error: "Resource title must be between 3 and 120 characters" }, { status: 400 });
  }
  if (!isInLengthRange(contactOrNote, 3, 1000)) {
    return Response.json({ error: "Resource contact / details must be between 3 and 1000 characters" }, { status: 400 });
  }
  const cleanCategory = String(category || "").trim().slice(0, 60);

  const check = await verifyAuthorInComplex(env, complexId, authorId);
  if (!check.ok) return Response.json({ error: check.error }, { status: check.status });

  const id = "res-" + crypto.randomUUID();
  const now = Date.now();

  await env.DB.prepare(
    `INSERT INTO resources (id, complex_id, author_id, category, title, contact_or_note, flagged, flag_reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, '', ?)`
  ).bind(id, complexId, authorId, cleanCategory, String(title).trim(), String(contactOrNote).trim(), now).run();

  return Response.json({ id, createdAt: now }, { status: 201 });
}

// Residents can flag a resource; Local Admins / App Admins can clear a flag.
export async function onRequestPatch({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { resourceId, complexId, action, actorUserId = "", actorEmail = "", reason = "" } = parsed.data;
  if (!resourceId || !complexId || !action) {
    return Response.json({ error: "resourceId, complexId, and action are required" }, { status: 400 });
  }

  const existing = await env.DB.prepare(
    "SELECT * FROM resources WHERE id = ? AND complex_id = ?"
  ).bind(resourceId, complexId).first();
  if (!existing) return Response.json({ error: "Resource not found" }, { status: 404 });

  if (action === "flag") {
    if (actorUserId) {
      const check = await verifyAuthorInComplex(env, complexId, actorUserId);
      if (!check.ok) return Response.json({ error: check.error }, { status: check.status });
    }
    const cleanReason = String(reason || "").trim().slice(0, 300) || "Flagged by resident";
    const repId = "rep-" + crypto.randomUUID();
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("UPDATE resources SET flagged = 1, flag_reason = ? WHERE id = ? AND complex_id = ?").bind(cleanReason, resourceId, complexId),
      env.DB.prepare(
        "INSERT INTO reports (id, complex_id, target_type, target_id, reason, status, created_at) VALUES (?, ?, 'resource', ?, ?, 'open', ?)"
      ).bind(repId, complexId, resourceId, cleanReason, now)
    ]);
    return Response.json({ ok: true, flagged: true, flagReason: cleanReason });
  }

  if (action === "clear_flag") {
    if (!(await isLocalOrAppAdmin(env, complexId, actorEmail))) {
      return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
    }
    await env.DB.prepare(
      "UPDATE resources SET flagged = 0, flag_reason = '' WHERE id = ? AND complex_id = ?"
    ).bind(resourceId, complexId).run();
    return Response.json({ ok: true, flagged: false });
  }

  return Response.json({ error: "Unsupported action (resources cannot be archived)" }, { status: 400 });
}

// Author (OP), Local Admin, or App Admin can remove a resource.
export async function onRequestDelete({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { resourceId, complexId, actorUserId = "", actorEmail = "" } = parsed.data;
  if (!resourceId || !complexId) {
    return Response.json({ error: "resourceId and complexId are required" }, { status: 400 });
  }

  const existing = await env.DB.prepare(
    "SELECT * FROM resources WHERE id = ? AND complex_id = ?"
  ).bind(resourceId, complexId).first();
  if (!existing) return Response.json({ error: "Resource not found" }, { status: 404 });

  const isAuthor = Boolean(actorUserId && existing.author_id && existing.author_id === actorUserId);
  const isAdmin = await isLocalOrAppAdmin(env, complexId, actorEmail);
  if (!isAuthor && !isAdmin) {
    return Response.json({ error: "Forbidden: Only the resource author, Local Admin, or App Admin can remove a resource." }, { status: 403 });
  }

  await env.DB.prepare("DELETE FROM resources WHERE id = ? AND complex_id = ?").bind(resourceId, complexId).run();
  return Response.json({ ok: true });
}
