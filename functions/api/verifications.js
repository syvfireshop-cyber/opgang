const AUTO_ESCALATE_MS = 48 * 60 * 60 * 1000;

function normalizeStr(v) {
  return String(v || "")
    .toLowerCase()
    .trim()
    .replace(/\bstreet\b/g, "st")
    .replace(/\bavenue\b/g, "ave")
    .replace(/\broad\b/g, "rd")
    .replace(/[^a-z0-9æøå]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUnit(v) {
  return String(v || "")
    .toLowerCase()
    .trim()
    .replace(/\b(apt|apartment|unit|suite|ste|flat|room|rm|lejl|lejlighed|no|nr|dør)\b\.?/gi, "")
    .replace(/[#.,\s-]+/g, "")
    .trim();
}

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

async function autoEscalateExpired(env) {
  const cutoff = Date.now() - AUTO_ESCALATE_MS;
  const { results: expired } = await env.DB.prepare(
    "SELECT id, applicant_user_id FROM unit_verifications WHERE status = 'pending_resident' AND created_at <= ?"
  ).bind(cutoff).all();

  if (!expired.length) return;
  const now = Date.now();
  const statements = [];
  for (const row of expired) {
    statements.push(
      env.DB.prepare(
        "UPDATE unit_verifications SET status = 'escalated_admin', reason = CASE WHEN reason = '' THEN 'No response from existing household residents within 48h' ELSE reason END, updated_at = ? WHERE id = ?"
      ).bind(now, row.id),
      env.DB.prepare(
        "UPDATE users SET unit_status = 'escalated_admin' WHERE id = ?"
      ).bind(row.applicant_user_id)
    );
  }
  await env.DB.batch(statements);
}

export async function onRequestGet({ request, env }) {
  await autoEscalateExpired(env);

  const url = new URL(request.url);
  const actorEmail = (request.headers.get("x-actor-email") || url.searchParams.get("actorEmail") || "").trim().toLowerCase();
  const userId = url.searchParams.get("userId") || "";

  if (!actorEmail && !userId) {
    return Response.json({ error: "actorEmail or userId is required" }, { status: 401 });
  }

  // App Admin can inspect all escalated & pending cases across complexes
  if (isAppAdminEmail(actorEmail, env)) {
    const { results } = await env.DB.prepare(
      `SELECT uv.*, u.username AS applicant_username, u.email AS applicant_email, c.name AS complex_name
       FROM unit_verifications uv
       JOIN users u ON u.id = uv.applicant_user_id
       JOIN complexes c ON c.id = uv.complex_id
       ORDER BY uv.updated_at DESC`
    ).all();
    return Response.json({ cases: results });
  }

  // Regular user only sees cases where they are notified to verify a co-resident or are the applicant
  // Private unit numbers of other users are never exposed
  const user = userId
    ? await env.DB.prepare("SELECT id, complex_id FROM users WHERE id = ?").bind(userId).first()
    : await env.DB.prepare("SELECT id, complex_id FROM users WHERE LOWER(email) = ?").bind(actorEmail).first();

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  const { results } = await env.DB.prepare(
    `SELECT uv.id, uv.complex_id, uv.street, uv.applicant_user_id, uv.notified_user_ids_json, uv.status, uv.reason, uv.created_at, uv.updated_at,
            u.username AS applicant_username
     FROM unit_verifications uv
     JOIN users u ON u.id = uv.applicant_user_id
     WHERE uv.complex_id = ?
     ORDER BY uv.created_at DESC`
  ).bind(user.complex_id).all();

  const mine = results.filter((row) => {
    if (row.applicant_user_id === user.id) return true;
    try {
      const notified = JSON.parse(row.notified_user_ids_json || "[]");
      return Array.isArray(notified) && notified.includes(user.id);
    } catch {
      return false;
    }
  });

  return Response.json({ cases: mine });
}

export async function onRequestPost({ request, env }) {
  const { complexId, userId, street = "", unitNumber } = await request.json();
  if (!complexId || !userId || !unitNumber) {
    return Response.json({ error: "complexId, userId, and unitNumber are required" }, { status: 400 });
  }

  const trimmedUnit = String(unitNumber).trim();
  const normUnit = normalizeUnit(trimmedUnit);
  if (!normUnit) {
    return Response.json({ error: "A valid apartment or street number is required" }, { status: 400 });
  }

  const user = await env.DB.prepare("SELECT id, complex_id, entrance_or_street FROM users WHERE id = ?").bind(userId).first();
  if (!user || user.complex_id !== complexId) {
    return Response.json({ error: "Forbidden: User does not belong to this complex" }, { status: 403 });
  }

  const effectiveStreet = String(street || user.entrance_or_street || "").trim();
  const normStreet = normalizeStr(effectiveStreet);

  // Find existing verified residents in this complex with the same private apartment/street number
  const { results: sameUnitUsers } = await env.DB.prepare(
    `SELECT id, entrance_or_street FROM users
     WHERE complex_id = ? AND id != ? AND normalized_unit = ? AND unit_status = 'verified'`
  ).bind(complexId, userId, normUnit).all();

  const matchingResidents = sameUnitUsers.filter((u) => {
    const uStreet = normalizeStr(u.entrance_or_street);
    return !normStreet || !uStreet || uStreet === normStreet;
  });

  const now = Date.now();

  if (!matchingResidents.length) {
    await env.DB.prepare(
      "UPDATE users SET unit_number = ?, normalized_unit = ?, unit_status = 'verified', entrance_or_street = ? WHERE id = ?"
    ).bind(trimmedUnit, normUnit, effectiveStreet, userId).run();

    return Response.json({ ok: true, unitStatus: "verified" }, { status: 200 });
  }

  // Existing verified resident(s) already hold this number -> notify them to verify the new user
  const caseId = "uv-" + crypto.randomUUID();
  const notifiedIds = matchingResidents.map((u) => u.id);

  await env.DB.batch([
    env.DB.prepare(
      "UPDATE users SET unit_number = ?, normalized_unit = ?, unit_status = 'pending_coresident', entrance_or_street = ? WHERE id = ?"
    ).bind(trimmedUnit, normUnit, effectiveStreet, userId),
    env.DB.prepare(
      `INSERT INTO unit_verifications (id, complex_id, street, unit_number, normalized_unit, applicant_user_id, notified_user_ids_json, status, reason, resolved_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_resident', '', '', ?, ?)`
    ).bind(caseId, complexId, effectiveStreet, trimmedUnit, normUnit, userId, JSON.stringify(notifiedIds), now, now)
  ]);

  return Response.json(
    { ok: true, unitStatus: "pending_coresident", caseId, notifiedCount: notifiedIds.length },
    { status: 201 }
  );
}

export async function onRequestPatch({ request, env }) {
  const { caseId, action, actorUserId = "", actorEmail = "", reason = "" } = await request.json();
  if (!caseId || !action) {
    return Response.json({ error: "caseId and action are required" }, { status: 400 });
  }

  const uv = await env.DB.prepare("SELECT * FROM unit_verifications WHERE id = ?").bind(caseId).first();
  if (!uv) {
    return Response.json({ error: "Verification case not found" }, { status: 404 });
  }

  const isAppAdmin = isAppAdminEmail(actorEmail, env);
  let notifiedIds = [];
  try {
    notifiedIds = JSON.parse(uv.notified_user_ids_json || "[]");
  } catch {}
  const isNotifiedResident = Boolean(actorUserId && notifiedIds.includes(actorUserId));
  const isApplicant = Boolean(actorUserId && actorUserId === uv.applicant_user_id);
  const now = Date.now();

  if (action === "approve") {
    if (!isAppAdmin && !isNotifiedResident) {
      return Response.json({ error: "Forbidden: Only a notified household resident or App Admin can verify this user." }, { status: 403 });
    }
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE unit_verifications SET status = 'approved', resolved_by = ?, updated_at = ? WHERE id = ?"
      ).bind(actorEmail || actorUserId, now, caseId),
      env.DB.prepare("UPDATE users SET unit_status = 'verified' WHERE id = ?").bind(uv.applicant_user_id)
    ]);
    return Response.json({ ok: true, status: "approved", unitStatus: "verified" });
  }

  if (action === "deny" || action === "escalate") {
    if (!isAppAdmin && !isNotifiedResident && !isApplicant) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    const cleanReason =
      String(reason || "").trim() ||
      (isNotifiedResident
        ? "Existing household resident did not verify this account"
        : "Escalated to App Admin (unverified by existing household resident)");

    await env.DB.batch([
      env.DB.prepare(
        "UPDATE unit_verifications SET status = 'escalated_admin', reason = ?, updated_at = ? WHERE id = ?"
      ).bind(cleanReason, now, caseId),
      env.DB.prepare("UPDATE users SET unit_status = 'escalated_admin' WHERE id = ?").bind(uv.applicant_user_id)
    ]);
    return Response.json({ ok: true, status: "escalated_admin", unitStatus: "escalated_admin" });
  }

  if (action === "admin_reject") {
    if (!isAppAdmin) {
      return Response.json({ error: "Forbidden: App Admin required." }, { status: 403 });
    }
    const cleanReason = String(reason || "").trim() || "Rejected by App Admin";
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE unit_verifications SET status = 'rejected', reason = ?, resolved_by = ?, updated_at = ? WHERE id = ?"
      ).bind(cleanReason, actorEmail || "app_admin", now, caseId),
      env.DB.prepare("UPDATE users SET unit_status = 'rejected' WHERE id = ?").bind(uv.applicant_user_id)
    ]);
    return Response.json({ ok: true, status: "rejected", unitStatus: "rejected" });
  }

  return Response.json({ error: "Unsupported action" }, { status: 400 });
}
