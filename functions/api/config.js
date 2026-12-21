import { isAppAdminEmail } from "../lib/validation.js";

export async function onRequestGet({ request, env }) {
  const raw = String((env && env.APP_ENV) || "prod").trim().toLowerCase();
  const appEnv = raw === "test" || raw === "preview" || raw === "staging" ? "test" : "prod";
  const url = new URL(request.url);
  const email = (request.headers.get("x-actor-email") || url.searchParams.get("email") || "").trim().toLowerCase();
  const payload = {
    appEnv,
    isTest: appEnv === "test"
  };
  if (email) {
    payload.isAppAdmin = isAppAdminEmail(email, env);
  }
  return Response.json(payload);
}
