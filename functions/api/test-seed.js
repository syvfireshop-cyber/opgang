import { TEST_ADMIN_DOMAINS, TEST_ADMIN_EMAILS, buildTestSeedState } from "../lib/test-seed-data.js";

// GET /api/test-seed
// Ships test seed data ONLY when APP_ENV is test/preview/staging.
// In Production (APP_ENV = "prod"), returns an empty JS stub so zero demo users/posts/admin emails are exposed.
export async function onRequestGet({ env }) {
  const raw = String((env && env.APP_ENV) || "prod").trim().toLowerCase();
  const isTest = raw === "test" || raw === "preview" || raw === "staging";
  if (!isTest) {
    return new Response("/* prod */\n", {
      status: 200,
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  }

  const body =
    "window.__OPGANG_TEST_ADMIN_EMAILS__ = " + JSON.stringify(TEST_ADMIN_EMAILS) + ";\n" +
    "window.__OPGANG_TEST_ADMIN_DOMAINS__ = " + JSON.stringify(TEST_ADMIN_DOMAINS) + ";\n" +
    "window.__OPGANG_TEST_SEED__ = " + buildTestSeedState.toString() + ";\n";

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
