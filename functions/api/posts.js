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

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const complexId = url.searchParams.get("complexId");
  const actorEmail = (request.headers.get("x-actor-email") || url.searchParams.get("actorEmail") || "").trim().toLowerCase();
  if (!complexId) return Response.json({ error: "complexId is required" }, { status: 400 });

  if (actorEmail && !(await assertUserInComplex(env, complexId, { actorEmail }))) {
    return Response.json({ error: "Forbidden: Users can only access their own complex/HOA." }, { status: 403 });
  }

  const { results } = await env.DB.prepare(
    `SELECT * FROM posts WHERE complex_id = ? ORDER BY pinned DESC, last_activity_at DESC`
  ).bind(complexId).all();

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
  const scopeLabel = scope || (complex ? `${complex.name} (Entire Complex)` : "Entire Complex");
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
  const payload = await request.json();
  const { complexId, authorId, topic, title, body, entranceOrStreet = "", imageUrl = "", honeypot = "" } = payload;

  if (honeypot) {
    return Response.json({ error: "Rejected" }, { status: 400 });
  }
  if (!complexId || !authorId || !topic || !title || !body) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }

  const authCheck = await assertUserInComplex(env, complexId, { authorId });
  if (authCheck === "unit_unverified") {
    return Response.json(
      { error: "Forbidden: Your shared apartment/street number must be verified by an existing household resident or App Admin before posting." },
      { status: 403 }
    );
  }
  if (!authCheck) {
    return Response.json(
      { error: "Forbidden: Residents can only post in the single complex/HOA they are attached to." },
      { status: 403 }
    );
  }

  const id = "p-" + crypto.randomUUID();
  const now = Date.now();

  await env.DB.prepare(
    `INSERT INTO posts (id, complex_id, author_id, topic, title, body, entrance_or_street, status, pinned, image_url, created_at, last_activity_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?)`
  ).bind(id, complexId, authorId, topic, title.trim(), body.trim(), entranceOrStreet, imageUrl, now, now).run();

  let emailNotification = null;
  if (topic === "update") {
    emailNotification = await triggerHeadsUpEmails(env, {
      complexId,
      postId: id,
      authorId,
      title,
      body,
      entranceOrStreet
    });
  }

  return Response.json({ id, createdAt: now, lastActivityAt: now, emailNotification }, { status: 201 });
}

export async function onRequestPatch({ request, env }) {
  const payload = await request.json();
  const { postId, complexId, action, title, body, status, statusReason = "", pinned } = payload;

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

  if (action === "edit" && title && body) {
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
    await env.DB.prepare(
      "UPDATE posts SET pinned = ? WHERE id = ? AND complex_id = ?"
    ).bind(pinned ? 1 : 0, postId, complexId).run();
    return Response.json({ ok: true, pinned: Boolean(pinned) });
  }

  if (action === "status" && status) {
    await env.DB.prepare(
      "UPDATE posts SET status = ?, status_reason = ?, last_activity_at = ? WHERE id = ? AND complex_id = ?"
    ).bind(status, statusReason, status === "active" ? now : existing.last_activity_at, postId, complexId).run();
    return Response.json({ ok: true, status });
  }

  return Response.json({ error: "Unsupported patch action" }, { status: 400 });
}
