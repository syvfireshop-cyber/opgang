import {
  ALLOWED_TOPICS,
  DEFAULT_TOPICS,
  hasApartmentNumber,
  isAppAdminEmail,
  isInLengthRange,
  isValidEmail,
  isValidPostalCode,
  isValidStreetAddress,
  isValidUsername,
  normalizeStr,
  readJson
} from "../lib/validation.js";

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
    if (!cx) return Response.json({ error: "Community not found" }, { status: 404 });
    const { results: addrs } = await env.DB.prepare(
      "SELECT id, complex_id, address, postal_code, label, is_primary, created_at FROM complex_addresses WHERE complex_id = ? ORDER BY is_primary DESC, created_at ASC"
    ).bind(cx.id).all();
    return Response.json({ complexes: [{ ...cx, addresses: addrs }] });
  }

  // Street-address lookup lets an unattached resident find their complex without knowing an invite code
  if (addressQuery && !isOwner) {
    if (addressQuery.length < 2 || addressQuery.length > 100) {
      return Response.json({ error: "addressQuery must be between 2 and 100 characters" }, { status: 400 });
    }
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
      return Response.json({ error: "User is not attached to any community" }, { status: 403 });
    }
    if (requestedComplexId && requestedComplexId !== userRow.complex_id) {
      return Response.json(
        { error: "Forbidden: Residents and Local Admins can only access their own community. Only an App Admin can access all." },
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

  const [postsRes, resourcesRes, adminsRes, postTopicsRes, postAudiencesRes, participantsRes, communityTopicsRes, removalsRes] = await Promise.all([
    env.DB.prepare(
      "SELECT * FROM posts WHERE complex_id = ? ORDER BY last_activity_at DESC, created_at DESC"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT * FROM resources WHERE complex_id = ? ORDER BY created_at DESC"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT identifier, added_by, created_at FROM complex_admins WHERE complex_id = ?"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT post_id, topic_id, is_primary FROM post_topics WHERE post_id IN (SELECT id FROM posts WHERE complex_id = ?) ORDER BY is_primary DESC"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT post_id, entrance_address FROM post_audiences WHERE complex_id = ?"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT post_id, user_id, last_replied_at FROM post_participants WHERE post_id IN (SELECT id FROM posts WHERE complex_id = ?)"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT topic_id, enabled FROM community_topics WHERE complex_id = ?"
    ).bind(allowedComplexId).all(),
    env.DB.prepare(
      "SELECT target_type, target_id, reason, removed_by, removed_at FROM soft_removals WHERE complex_id = ? AND active_removal = 1"
    ).bind(allowedComplexId).all()
  ]);

  const isBoardAdmin = Boolean(
    isOwner ||
    (actorEmail && (adminsRes.results || []).some((a) => String(a.identifier || "").toLowerCase() === actorEmail))
  );
  const removedMap = new Map();
  for (const r of removalsRes.results || []) {
    removedMap.set(`${r.target_type}:${r.target_id}`, r);
  }

  const topicsByPost = new Map();
  for (const row of postTopicsRes.results || []) {
    if (!topicsByPost.has(row.post_id)) topicsByPost.set(row.post_id, []);
    topicsByPost.get(row.post_id).push(row.topic_id);
  }
  const audiencesByPost = new Map();
  for (const row of postAudiencesRes.results || []) {
    if (!audiencesByPost.has(row.post_id)) audiencesByPost.set(row.post_id, []);
    audiencesByPost.get(row.post_id).push(row.entrance_address);
  }
  const participantsByPost = new Map();
  for (const row of participantsRes.results || []) {
    if (!participantsByPost.has(row.post_id)) participantsByPost.set(row.post_id, []);
    participantsByPost.get(row.post_id).push(row.user_id);
  }

  const enrichedPosts = (postsRes.results || [])
    .filter((p) => isBoardAdmin || p.status !== "removed")
    .map((p) => {
      const rm = removedMap.get(`post:${p.id}`);
      return {
        ...p,
        topics: topicsByPost.get(p.id) || (p.topic ? [p.topic] : []),
        audiences: audiencesByPost.get(p.id) || (p.entrance_or_street ? [p.entrance_or_street] : []),
        participantIds: participantsByPost.get(p.id) || [],
        removedBy: rm ? rm.removed_by : "",
        removedAt: rm ? rm.removed_at : null
      };
    });

  const visibleResources = (resourcesRes.results || [])
    .filter((r) => isBoardAdmin || !removedMap.has(`resource:${r.id}`))
    .map((r) => {
      const rm = removedMap.get(`resource:${r.id}`);
      return {
        ...r,
        status: rm ? "removed" : "active",
        removedBy: rm ? rm.removed_by : "",
        removedAt: rm ? rm.removed_at : null,
        removeReason: rm ? rm.reason : ""
      };
    });

  return Response.json({
    complexes,
    addresses: byComplex.get(allowedComplexId) || [],
    communityTopics: (communityTopicsRes.results || []).filter((t) => t.enabled).map((t) => t.topic_id),
    posts: enrichedPosts,
    resources: visibleResources,
    admins: adminsRes.results
  });
}

export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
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

  const cleanCountry = String(country || "US").toUpperCase() === "DK" ? "DK" : "US";
  const addressEntries = buildAddressEntries({ address, addresses, additionalAddresses, postalCode });

  if (!isInLengthRange(name, 2, 80)) {
    return Response.json({ error: "Community name must be between 2 and 80 characters" }, { status: 400 });
  }
  if (!isValidEmail(createdByEmail)) {
    return Response.json({ error: "Valid createdByEmail is required" }, { status: 400 });
  }
  if (creatorUsername && !isValidUsername(String(creatorUsername).replace(/^@/, ""))) {
    return Response.json({ error: "creatorUsername must be 2–32 characters (letters, numbers, ., _, -)" }, { status: 400 });
  }
  if (!addressEntries.length) {
    return Response.json(
      { error: "At least one main street address with a valid postalCode is required" },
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
    if (!isValidStreetAddress(entry.address)) {
      return Response.json(
        { error: `Street address "${entry.address}" must be 3–120 characters and include street text.` },
        { status: 400 }
      );
    }
    if (!isValidPostalCode(entry.postalCode, cleanCountry)) {
      return Response.json(
        { error: `Postal code "${entry.postalCode}" is invalid for ${cleanCountry}.` },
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
        { error: "Forbidden: Residents and Local Admins can only be attached to 1 community. Only an App Admin can access or create multiple communities." },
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
  const finalTopics = selectedTopics.length ? selectedTopics : DEFAULT_TOPICS.slice();
  if (!finalTopics.includes("general")) finalTopics.unshift("general");
  const defaultTopics = JSON.stringify(finalTopics);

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

  for (const topicId of finalTopics) {
    statements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO community_topics (complex_id, topic_id, enabled, added_at) VALUES (?, ?, 1, ?)`
      ).bind(id, topicId, now)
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
