export const ALLOWED_TOPICS = ["general", "update", "free", "favor", "amenity", "storage", "recs"];
export const DEFAULT_TOPICS = ["general", "update", "free", "favor", "amenity"];

export function normalizeStr(v) {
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

export function normalizeUnit(v) {
  return String(v || "")
    .toLowerCase()
    .trim()
    .replace(/\b(apt|apartment|unit|suite|ste|flat|room|rm|lejl|lejlighed|no|nr|dør)\b\.?/gi, "")
    .replace(/[#.,\s-]+/g, "")
    .trim();
}

export function hasApartmentNumber(address) {
  const s = String(address || "").trim();
  if (!s) return false;
  if (/(?:^|[\s,])(?:#\s*[a-z0-9-]+|(?:apt|apartment|unit|suite|ste|flat|room|rm|lejl|lejlighed)(?:\.\s*|\s+)[a-z0-9-]+|dør\s*[a-z0-9-]+)/i.test(s)) {
    return true;
  }
  if (/(?:^|[\s,])(?:\d+(?:\s*\.\s*|\s+)(?:tv|th|mf|sal)\b|st\.?\s+(?:tv|th|mf)\b|st\.(?:tv|th|mf)\b|kl\.?\s+(?:tv|th|mf)\b|kld\.?(?:\s|$))/i.test(s)) {
    return true;
  }
  if (/,\s*(?:st|kl|kld)\.?\s*$/i.test(s)) {
    return true;
  }
  if (/,\s*(?:[a-z]\d+|\d+[a-z]?|[a-z])\s*$/i.test(s)) {
    return true;
  }
  return false;
}

export function isAppAdminEmail(email, env) {
  const em = String(email || "").trim().toLowerCase();
  if (!em) return false;
  const configured = String((env && env.APP_ADMIN_EMAILS) || "admin@opgang.app,owner@opgang.app")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (configured.includes(em)) return true;
  return em.endsWith("@hallway.dk") || em.endsWith("@hallway.app") || em.endsWith("@opgang.dk") || em.endsWith("@opgang.app");
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

export function isValidUsername(username) {
  return /^[a-zA-Z0-9æøåÆØÅ._-]{2,32}$/.test(String(username || "").trim());
}

export function isValidPostalCode(postal, country) {
  const p = String(postal || "").trim();
  if (!p) return false;
  const c = String(country || "").toUpperCase();
  if (c === "DK") return /^\d{4}$/.test(p);
  if (c === "US") return /^\d{5}(?:-\d{4})?$/.test(p);
  return /^[a-zA-Z0-9][a-zA-Z0-9\s-]{2,11}$/.test(p);
}

export function isValidStreetAddress(addr) {
  const s = String(addr || "").trim();
  if (s.length < 3 || s.length > 120) return false;
  return /[a-zA-ZæøåÆØÅ]/.test(s);
}

export function isValidUnitNumber(unit) {
  const s = String(unit || "").trim();
  if (!s || s.length > 24 || !/[a-zA-Z0-9æøåÆØÅ]/.test(s)) return false;
  return /^[a-zA-Z0-9æøåÆØÅ\s.#\/-]{1,24}$/.test(s);
}

export function isInLengthRange(val, minLen, maxLen) {
  const s = String(val || "").trim();
  return s.length >= minLen && s.length <= maxLen;
}

export function isSafeImageUrl(url) {
  const u = String(url || "").trim();
  if (!u) return true;
  if (u.length > 14 * 1024 * 1024) return false;
  if (/^https?:\/\/\S+$/i.test(u) || /^\/[^\/].*$/.test(u)) return true;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(u)) return true;
  return false;
}

export async function readJson(request) {
  try {
    const data = await request.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, response: Response.json({ error: "Expected a JSON object" }, { status: 400 }) };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, response: Response.json({ error: "Invalid JSON payload" }, { status: 400 }) };
  }
}
