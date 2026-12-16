import { isAppAdminEmail, readJson } from "../lib/validation.js";

const VOUCH_THRESHOLD = 2;

// POST /api/vouches — Vouch for a neighbor in the same complex (2 vouches -> Verified Resident)
export async function onRequestPost({ request, env }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const { complexId, voucherUserId, targetUserId } = parsed.data;
  if (!complexId || !voucherUserId || !targetUserId) {
    return Response.json({ error: "complexId, voucherUserId, and targetUserId are required" }, { status: 400 });
  }
  if (voucherUserId === targetUserId) {
    return Response.json({ error: "You cannot vouch for yourself." }, { status: 400 });
  }

  const voucher = await env.DB.prepare(
    "SELECT id, complex_id, email, verified, unit_status FROM users WHERE id = ?"
  ).bind(voucherUserId).first();
  if (!voucher) return Response.json({ error: "Voucher user not found" }, { status: 404 });

  const isAppAdmin = isAppAdminEmail(voucher.email, env);
  if (!isAppAdmin) {
    if (voucher.complex_id !== complexId) {
      return Response.json({ error: "Forbidden: Can only vouch for neighbors in your own community." }, { status: 403 });
    }
    if (!voucher.verified) {
      return Response.json({ error: "Email verification required before vouching." }, { status: 403 });
    }
    if (voucher.unit_status === "pending_coresident" || voucher.unit_status === "escalated_admin" || voucher.unit_status === "rejected") {
      return Response.json({ error: "Household verification required before vouching." }, { status: 403 });
    }
  }

  const target = await env.DB.prepare(
    "SELECT id, complex_id, email FROM users WHERE id = ? AND complex_id = ?"
  ).bind(targetUserId, complexId).first();
  if (!target) return Response.json({ error: "Target resident not found in this community." }, { status: 404 });

  const now = Date.now();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO user_vouches (complex_id, voucher_user_id, target_user_id, created_at) VALUES (?, ?, ?, ?)"
  ).bind(complexId, voucherUserId, targetUserId, now).run();

  const countRow = await env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM user_vouches WHERE complex_id = ? AND target_user_id = ?"
  ).bind(complexId, targetUserId).first();

  const vouchCount = Number((countRow && countRow.cnt) || 0);
  return Response.json({
    ok: true,
    vouchCount,
    isVerifiedResident: vouchCount >= VOUCH_THRESHOLD
  });
}
