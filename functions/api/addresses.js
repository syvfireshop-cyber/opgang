import {
  hasApartmentNumber,
  isAppAdminEmail,
  isInLengthRange,
  isValidEmail,
  isValidPostalCode,
  isValidStreetAddress,
  normalizeStr,
  readJson
} from "../lib/validation.js";

async function isAuthorized(env, complexId, actorEmail) {
  if (isAppAdminEmail(actorEmail, env)) return true;
  const row = await env.DB.prepare(
    "SELECT 1 FROM complex_admins WHERE complex_id = ? AND identifier = ?"
  ).bind(complexId, String(actorEmail || "").toLowerCase()).first();
  return Boolean(row);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  if (!complexId) return Response.json({ error: "complexId is required" }, { status: 400 });

  const { results } = await env.DB.prepare(
    "SELECT id, complex_id, address, postal_code, label, is_primary, created_at FROM complex_addresses WHERE complex_id = ? ORDER BY is_primary DESC, created_at ASC"
  ).bind(complexId).all();

  return Response.json({ addresses: results });
}

export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, address, postalCode, label = "", actorEmail } = parsed.data;
  if (!complexId || !address || !isValidEmail(actorEmail)) {
    return Response.json({ error: "complexId, address, and valid actorEmail are required" }, { status: 400 });
  }

  if (!(await isAuthorized(env, complexId, actorEmail))) {
    return Response.json({ error: "Forbidden: Local Admin or App Admin required" }, { status: 403 });
  }

  const complex = await env.DB.prepare(
    "SELECT id, name, postal_code, country FROM complexes WHERE id = ?"
  ).bind(complexId).first();

  if (!complex) {
    return Response.json({ error: "Community not found" }, { status: 404 });
  }

  const trimmedAddr = String(address).trim();
  if (hasApartmentNumber(trimmedAddr)) {
    return Response.json(
      { error: `Main street addresses only (remove apartment, unit, or floor numbers from "${trimmedAddr}").` },
      { status: 400 }
    );
  }
  if (!isValidStreetAddress(trimmedAddr)) {
    return Response.json({ error: "Street address must be 3–120 characters and include street text." }, { status: 400 });
  }
  const rawPostal = String(postalCode || complex.postal_code || "").trim();
  if (!isValidPostalCode(rawPostal, complex.country)) {
    return Response.json({ error: "Valid postalCode is required" }, { status: 400 });
  }
  if (label && !isInLengthRange(label, 1, 80)) {
    return Response.json({ error: "Address label must be at most 80 characters" }, { status: 400 });
  }
  const normAddr = normalizeStr(trimmedAddr);
  const normPostal = normalizeStr(rawPostal);

  if (!normAddr || !normPostal) {
    return Response.json({ error: "Valid address and postalCode are required" }, { status: 400 });
  }

  // Enforce single-instance address uniqueness across all complexes
  const existing = await env.DB.prepare(
    `SELECT c.id, c.invite_code, c.name, c.address, c.postal_code
     FROM complexes c
     LEFT JOIN complex_addresses ca ON ca.complex_id = c.id
     WHERE (ca.normalized_address = ? AND ca.postal_code = ?)
        OR (c.normalized_address = ? AND c.postal_code = ?)
     LIMIT 1`
  ).bind(normAddr, normPostal, normAddr, normPostal).first();

  if (existing) {
    if (existing.id === complexId) {
      return Response.json({ error: "This address is already attached to this community." }, { status: 409 });
    }
    return Response.json(
      {
        error: `Address "${trimmedAddr}" (${normPostal}) already belongs to ${existing.name}.`,
        existing
      },
      { status: 409 }
    );
  }

  const now = Date.now();
  const cleanLabel = String(label || "").trim() || trimmedAddr;

  await env.DB.prepare(
    `INSERT INTO complex_addresses (complex_id, address, normalized_address, postal_code, label, is_primary, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).bind(complexId, trimmedAddr, normAddr, normPostal, cleanLabel, now).run();

  return Response.json(
    { ok: true, address: trimmedAddr, postalCode: normPostal, label: cleanLabel, createdAt: now },
    { status: 201 }
  );
}

export async function onRequestDelete({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, addressId, address, postalCode, actorEmail } = parsed.data;
  if (!complexId || !isValidEmail(actorEmail) || (!addressId && !address)) {
    return Response.json({ error: "complexId, valid actorEmail, and addressId or address are required" }, { status: 400 });
  }

  if (!(await isAuthorized(env, complexId, actorEmail))) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { results: currentAddresses } = await env.DB.prepare(
    "SELECT id, address, normalized_address, postal_code, is_primary FROM complex_addresses WHERE complex_id = ? ORDER BY is_primary DESC, created_at ASC"
  ).bind(complexId).all();

  if (currentAddresses.length <= 1) {
    return Response.json({ error: "A community must keep at least one address." }, { status: 400 });
  }

  const target = addressId
    ? currentAddresses.find((a) => String(a.id) === String(addressId))
    : currentAddresses.find(
        (a) =>
          a.normalized_address === normalizeStr(address) &&
          (!postalCode || a.postal_code === normalizeStr(postalCode))
      );

  if (!target) {
    return Response.json({ error: "Address not found on this community." }, { status: 404 });
  }

  const remaining = currentAddresses.filter((a) => a.id !== target.id);
  const statements = [
    env.DB.prepare("DELETE FROM complex_addresses WHERE id = ? AND complex_id = ?").bind(target.id, complexId)
  ];

  // If the primary address was removed, promote the next address to primary and sync complexes row
  if (target.is_primary && remaining.length) {
    const nextPrimary = remaining[0];
    statements.push(
      env.DB.prepare("UPDATE complex_addresses SET is_primary = 1 WHERE id = ?").bind(nextPrimary.id),
      env.DB.prepare(
        "UPDATE complexes SET address = ?, normalized_address = ?, postal_code = ? WHERE id = ?"
      ).bind(nextPrimary.address, nextPrimary.normalized_address, nextPrimary.postal_code, complexId)
    );
  }

  await env.DB.batch(statements);
  return Response.json({ ok: true });
}
