export async function onRequestGet({ env }) {
  const raw = String((env && env.APP_ENV) || "prod").trim().toLowerCase();
  const appEnv = raw === "test" || raw === "preview" || raw === "staging" ? "test" : "prod";
  return Response.json({
    appEnv,
    isTest: appEnv === "test"
  });
}
