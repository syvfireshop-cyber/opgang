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

function hasApartmentNumber(address) {
  const s = String(address || "").trim();
  if (!s) return false;
  // Reject #unit or English/Danish apartment, unit, suite, floor, room, door indicators
  if (/(?:^|[\s,])(?:#\s*[a-z0-9-]+|(?:apt|apartment|unit|suite|ste|flat|room|rm|floor|fl|lejl|lejlighed)(?:\.\s*|\s+)[a-z0-9-]+|dør\s*[a-z0-9-]+)/i.test(s)) {
    return true;
  }
  // Reject Danish floor/side suffixes ("3. tv", "2 th", "1. sal", "st. mf", "kld.", ", st.") without false-positives on "4th St" or "Hill St."
  if (/(?:^|[\s,])(?:\d+(?:\s*\.\s*|\s+)(?:tv|th|mf|sal)\b|st\.?\s+(?:tv|th|mf)\b|st\.(?:tv|th|mf)\b|kl\.?\s+(?:tv|th|mf)\b|kld\.?(?:\s|$))/i.test(s)) {
    return true;
  }
  if (/,\s*(?:st|kl|kld)\.?\s*$/i.test(s)) {
    return true;
  }
  // Reject comma-separated trailing unit/apartment suffix (e.g. "Main St 12, 4B" or "Strandvejen 14, 3")
  if (/,\s*(?:[a-z]\d+|\d+[a-z]?|[a-z])\s*$/i.test(s)) {
    return true;
  }
  return false;
}

function buildAddressEntries({ address, addresses, additionalAddresses, postalCode }) {
  const defaultPostal = String(postalCode || "").trim();
  const rawItems = [];

  if (address) {
    rawItems.push({ address: String(address).trim(), postalCode: defaultPostal, label: "", isPrimary: true });
  }

  const extras = []
    .concat(Array.isArray(addresses) ? addresses : [])
    .concat(Array.isArray(additionalAddresses) ? additionalAddresses : []);

  for (const item of extras) {
    if (!item) continue;
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) rawItems.push({ address: trimmed, postalCode: defaultPostal, label: "", isPrimary: false });
    } else if (item.address) {
      const trimmed = String(item.address).trim();
      if (trimmed) {
        rawItems.push({
          address: trimmed,
          postalCode: String(item.postalCode || defaultPostal).trim(),
          label: String(item.label || "").trim(),
          isPrimary: Boolean(item.isPrimary)
        });
      }
    }
  }

  const seen = new Set();
  const result = [];
  for (const entry of rawItems) {
    const normAddr = normalizeStr(entry.address);
    const normPostal = normalizeStr(entry.postalCode);
    if (!normAddr || !normPostal) continue;
    const key = `${normAddr}|${normPostal}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      address: entry.address,
      normalizedAddress: normAddr,
      postalCode: normPostal,
      label: entry.label || entry.address,
      isPrimary: result.length === 0 ? 1 : 0
    });
  }
  return result;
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

function getActorEmail(request, url) {
  return String(
    request.headers.get("x-actor-email") ||
      (url && url.searchParams.get("actorEmail")) ||
      ""
  ).trim().toLowerCase();
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const requestedComplexId = url.searchParams.get("complexId");
  const inviteCode = (url.searchParams.get("inviteCode") || "").trim().toUpperCase();
  const addressQuery = (url.searchParams.get("addressQuery") || "").trim();
  const actorEmail = getActorEmail(request, url);
  const isOwner = isAppAdminEmail(actorEmail, env);

  // Invite-code lookup allows an unattached resident to locate one specific complex without listing all complexes
  if (inviteCode && !isOwner) {
    const cx = await env.DB.prepare(
      "SELECT id, invite_code, name, address, postal_code, country, community_type, enabled_topics_json, created_at FROM complexes WHERE UPPER(invite_code) = ?"
    ).bind(inviteCode).first();
    if (!cx) return Response.json({ error: "Complex not found" }, { status: 404 });
    const { results: addrs } = await env.DB.prepare(
      "SELECT id, complex_id, address, postal_code, label, is_primary, created_at FROM complex_addresses WHERE complex_id = ? ORDER BY is_primary DESC, created_at ASC"
    ).bind(cx.id).all();
    return Response.json({ complexes: [{ ...cx, addresses: addrs }] });
  }

  // Street-address lookup lets an unattached resident find their complex without knowing an invite code
  if (addressQuery && !isOwner) {
    const qLike = `%${addressQuery.toLowerCase()}%`;
    const { results: matchedComplexes } = await env.DB.prepare(
      `SELECT DISTINCT c.id, c.invite_code, c.name, c.address, c.postal_code, c.country, c.community_type, c.enabled_topics_json, c.created_at
       FROM complexes c
       LEFT JOIN complex_addresses a ON a.complex_id = c.id
       WHERE LOWER(c.address) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(c.postal_code) LIKE ? OR LOWER(COALESCE(a.address, '')) LIKE ?
       LIMIT 10`
    ).bind(qLike, qLike, qLike, qLike).all();

    const complexesWithAddrs = [];
    for (const cx of matchedComplexes || []) {
      const { results: addrs } = await env.DB.prepare(
        "SELECT id, complex_id, address, postal_code, label, is_primary, created_at FROM complex_addresses WHERE complex_id = ? ORDER BY is_primary DESC, created_at ASC"
      ).bind(cx.id).all();
      complexesWithAddrs.push({ ...cx, addresses: addrs });
    }
    return Response.json({ complexes: complexesWithAddrs });
  }

  let allowedComplexId = requestedComplexId;

  // Non-product-owner users can ONLY access the 1 complex/HOA they are attached to
  if (!isOwner) {
    if (!actorEmail) {
      return Response.json({ error: "actorEmail is required" }, { status: 401 });
    }
    const userRow = await env.DB.prepare(
      "SELECT complex_id FROM users WHERE LOWER(email) = ? LIMIT 1"
    ).bind(actorEmail).first();

    if (!userRow) {
      return Response.json({ error: "User is not attached to any complex/HOA" }, { status: 403 });
    }
    if (requestedComplexId && requestedComplexId !== userRow.complex_id) {
      return Response.json(
        { error: "Forbidden: Residents and Local Admins can only access their own complex/HOA. Only an App Admin can access all." },
        { status: 403 }
      );
    }
    allowedComplexId = userRow.complex_id;
  }

  const [complexesRes, addressesRes] = isOwner
    ? await Promise.all([
        env.DB.prepare(
          "SELECT id, invite_code, name, address, postal_code, country, community_type, enabled_topics_json, created_at FROM complexes ORDER BY created_at ASC"
        ).all(),
        env.DB.prepare(
          "SELECT id, complex_id, address, postal_code, label, is_primary, created_at FROM complex_addresses ORDER BY is_primary DESC, created_at ASC"
        ).all()
      ])
    : await Promise.all([
        env.DB.prepare(
          "SELECT id, invite_code, name, address, postal_code, country, community_type, enabled_topics_json, created_at FROM complexes WHERE id = ?"
        ).bind(allowedComplexId).all(),
        env.DB.prepare(
          "SELECT id, complex_id, address, postal_code, label, is_primary, created_at FROM complex_addresses WHERE complex_id = ? ORDER BY is_primary DESC, created_at ASC"
        ).bind(allowedComplexId).all()
      ]);

  const byComplex = new Map();
  for (const row of addressesRes.results) {
    if (!byComplex.has(row.complex_id)) byComplex.set(row.complex_id, []);
    byComplex.get(row.complex_id).push(row);
  }

  const complexes = complexesRes.results.map((cx) => ({
    ...cx,
    addresses: byComplex.get(cx.id) || [
      { complex_id: cx.id, address: cx.address, postal_code: cx.postal_code, label: cx.address, is_primary: 1 }
    ]
  }));

  if (!allowedComplexId) {
    return Response.json({ complexes });
  }

  const [postsRes, resourcesRes, adminsRes] = await Promise.all([
    env.DB.prepare(
      "SELECT * FROM posts WHERE complex_id = ? ORDER BY pinned DESC, last_activity_at DESC"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT * FROM resources WHERE complex_id = ? ORDER BY created_at DESC"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT identifier, added_by, created_at FROM complex_admins WHERE complex_id = ?"
    ).bind(allowedComplexId).all()
  ]);

  return Response.json({
    complexes,
    addresses: byComplex.get(allowedComplexId) || [],
    posts: postsRes.results,
    resources: resourcesRes.results,
    admins: adminsRes.results
  });
}

const ALLOWED_TOPICS = ["general", "update", "free", "favor", "amenity", "storage", "recs"];
const DEFAULT_TOPICS = ["general", "update", "free", "favor", "amenity"];

export async function onRequestPost({ request, env }) {
  const body = await request.json();
  const {
    name,
    address,
    addresses,
    additionalAddresses,
    postalCode,
    country = "US",
    communityType = "complex",
    enabledTopics,
    createdByEmail,
    creatorUsername
  } = body;

  const addressEntries = buildAddressEntries({ address, addresses, additionalAddresses, postalCode });

  if (!name || !addressEntries.length || !createdByEmail) {
    return Response.json(
      { error: "name, at least one main street address with postalCode, and createdByEmail are required" },
      { status: 400 }
    );
  }

  for (const entry of addressEntries) {
    if (hasApartmentNumber(entry.address)) {
      return Response.json(
        { error: `Main street addresses only (remove apartment, unit, or floor numbers from "${entry.address}").` },
        { status: 400 }
      );
    }
  }

  // Any non-App-Admin user can only be attached to 1 complex/HOA
  const creatorEmailNorm = String(createdByEmail).trim().toLowerCase();
  if (!isAppAdminEmail(creatorEmailNorm, env)) {
    const existingMembership = await env.DB.prepare(
      "SELECT complex_id FROM users WHERE LOWER(email) = ? LIMIT 1"
    ).bind(creatorEmailNorm).first();

    if (existingMembership) {
      return Response.json(
        { error: "Forbidden: Residents and Local Admins can only be attached to 1 complex/HOA. Only an App Admin can access or create multiple complexes." },
        { status: 403 }
      );
    }
  }

  const primary = addressEntries[0];
  const normalizedName = normalizeStr(name);

  // Check duplicate complex name + postal code
  const existingByName = await env.DB.prepare(
    `SELECT id, invite_code, name, address, postal_code FROM complexes
     WHERE normalized_name = ? AND postal_code = ?`
  ).bind(normalizedName, primary.postalCode).first();

  if (existingByName) {
    return Response.json(
      { error: "A community already exists with this name and postal code.", existing: existingByName },
      { status: 409 }
    );
  }

  // Check duplicate across every submitted address in both complex_addresses and complexes
  for (const entry of addressEntries) {
    const existingByAddr = await env.DB.prepare(
      `SELECT c.id, c.invite_code, c.name, c.address, c.postal_code
       FROM complexes c
       LEFT JOIN complex_addresses ca ON ca.complex_id = c.id
       WHERE (ca.normalized_address = ? AND ca.postal_code = ?)
          OR (c.normalized_address = ? AND c.postal_code = ?)
       LIMIT 1`
    ).bind(entry.normalizedAddress, entry.postalCode, entry.normalizedAddress, entry.postalCode).first();

    if (existingByAddr) {
      return Response.json(
        {
          error: `Address "${entry.address}" (${entry.postalCode}) already belongs to an existing community.`,
          existing: existingByAddr
        },
        { status: 409 }
      );
    }
  }

  const id = "cx-" + crypto.randomUUID();
  const inviteCode = `${name.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, "OP")}-${primary.postalCode.toUpperCase()}`;
  const now = Date.now();
  const selectedTopics = Array.isArray(enabledTopics)
    ? enabledTopics.filter((tp) => ALLOWED_TOPICS.includes(tp))
    : [];
  const defaultTopics = JSON.stringify(selectedTopics.length ? selectedTopics : DEFAULT_TOPICS);

  const statements = [
    env.DB.prepare(
      `INSERT INTO complexes (id, invite_code, name, normalized_name, address, normalized_address, postal_code, country, community_type, enabled_topics_json, created_by_email, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id,
      inviteCode,
      name.trim(),
      normalizedName,
      primary.address,
      primary.normalizedAddress,
      primary.postalCode,
      country,
      communityType,
      defaultTopics,
      createdByEmail.toLowerCase(),
      now
    ),
    env.DB.prepare(
      `INSERT INTO complex_admins (complex_id, identifier, added_by, created_at) VALUES (?, ?, ?, ?)`
    ).bind(id, createdByEmail.toLowerCase(), createdByEmail.toLowerCase(), now)
  ];

  for (const entry of addressEntries) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO complex_addresses (complex_id, address, normalized_address, postal_code, label, is_primary, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(id, entry.address, entry.normalizedAddress, entry.postalCode, entry.label, entry.isPrimary, now)
    );
  }

  if (creatorUsername) {
    statements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO complex_admins (complex_id, identifier, added_by, created_at) VALUES (?, ?, ?, ?)`
      ).bind(id, "@" + creatorUsername.replace(/^@/, "").toLowerCase(), createdByEmail.toLowerCase(), now)
    );
  }

  await env.DB.batch(statements);

  return Response.json({ id, inviteCode, addresses: addressEntries, createdAt: now }, { status: 201 });
}
