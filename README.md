# Opgang — Resident-Led Community Board (PWA + Cloudflare Pages & D1)

**Opgang** (Danish for *stairwell / apartment entrance*, and wordplay on **OP gang** — *Original Poster gang*) is a calm, resident-led noticeboard for apartment buildings and street-grouped HOAs.

## Included Files
- `DEFINITIONS.md` — Living product & logic specification covering user roles/access, housing & address rules, onboarding wizard, household verification, Heads-Ups emails, resources, language policy, and test/prod conventions.
- `index.html` — Complete self-contained PWA frontend with Welcome / Sign-In (email verification) / Create User / New Complex Setup Wizard (Danish single-building vs. multi-address org types, smart default organisation naming, topic selection, automatic Local Admin creation), `opgang_persistent_v1` cross-build state persistence, Classic List & Modern Cards layouts, test vs. prod location-based `EN / DA` language rules, 7-day auto-archiving with Local Admin pin override, visible-but-locked disabled threads, OP revision history, flagged-user post inspection, private household verification, scoped Heads-Ups email notifications, printable stairwell posters, and single-instance address/complex enforcement.
- `manifest.json` & `sw.js` — Progressive Web App manifest and service worker for home-screen install and offline shell caching.
- `schema.sql` — Multi-tenant Cloudflare D1 (SQLite) schema scoped by `complex_id`, enforcing 1 complex/HOA per user (`users.email UNIQUE`) and `complex_addresses` unique indexes preventing duplicate `opgang` / street address / complex instances even across multi-street HOAs.
- `wrangler.toml` — Cloudflare Pages + D1 configuration with separate **Production** (`opgang-db-prod`, `APP_ENV = "prod"`) and **Preview / Test** (`opgang-db-test`, `APP_ENV = "test"`) environments, `APP_ADMIN_EMAILS`, and `EMAIL_FROM` for Heads-Ups email alerts (optional `RESEND_API_KEY` secret for live email delivery).
- `functions/api/config.js` — Exposes runtime environment (`test` vs `prod`) so the frontend automatically enables test controls & EN/DA toggle in Test, and applies building-location language rules in Prod (US = English only, no toggle; DK = Danish default with EN/DA toggle).
- `functions/api/board.js` — Tenant-scoped complex bootstrap (Residents and Local Admins only access their 1 attached complex/HOA; only App Admins can access all) & single-instance multi-street complex/HOA registration endpoint (without apartment/unit numbers).
- `functions/api/addresses.js` — Local Admin-only management of main street addresses/buildings (without apartment/unit numbers) while enforcing global address uniqueness.
- `functions/api/verifications.js` — Private resident apartment/street number claims (never shown to other residents), co-resident verification notifications when multiple users share a number, and 48h / denial escalation to App Admin.
- `functions/api/posts.js` — Posts CRUD (enforcing author complex membership), OP edit revision logging, pin/unpin, status controls, and automatic scoped email notifications (`email_notifications` + optional Resend BCC dispatch) for **Heads-Ups** (`topic = 'update'`) posts targeting either the entire complex or OP-selected building/street.
- `functions/api/resources.js` — Resident-contributed building resources that can be flagged and removed like posts, and are never archived.
- `functions/api/replies.js` — Thread replies (enforcing author complex membership) with automatic unarchive and locked-thread enforcement.
- `functions/api/admins.js` — App Admin (defined email addresses via `APP_ADMIN_EMAILS`) and Local Admin management (preventing cross-complex user attachment) + per-building topic settings.
- `functions/api/reports.js` — Resident flags, moderation reports, and sign-in audit log inspection.

## Deploy Separate Test & Prod Sites (with Parallel D1 Databases)
Cloudflare Pages + D1 supports a **Prod site** and a **Test site** with completely separate databases from the same repo:

1. Push all files in this bundle to a GitHub repository with two branches: `main` (Prod) and `test` (Test).
2. Create **two separate D1 databases** in Cloudflare:
   - Production DB: `npx wrangler d1 create opgang-db-prod`
   - Test DB: `npx wrangler d1 create opgang-db-test`
   Paste both `database_id` values into `wrangler.toml` (`[[d1_databases]]` for prod and `[[env.preview.d1_databases]]` for test).
3. Apply the schema to **both** databases independently:
   - `npx wrangler d1 execute opgang-db-prod --file=./schema.sql --remote`
   - `npx wrangler d1 execute opgang-db-test --file=./schema.sql --remote`
4. Connect the GitHub repo in **Cloudflare Workers & Pages** (output directory `/`):
   - **Production (`main` branch → e.g. `opgang.app`)**: bind `DB` → `opgang-db-prod`, set `APP_ENV = "prod"`.
   - **Preview / Test (`test` branch → e.g. `test.opgang.pages.dev` or custom domain `test.opgang.app`)**: bind `DB` → `opgang-db-test`, set `APP_ENV = "test"`.
   *(Alternatively, connect the same repo to two separate Pages projects — `opgang` and `opgang-test` — each bound to its own D1 database and `APP_ENV`.)*
5. Optional: configure `RESEND_API_KEY` as a secret in each environment (`wrangler pages secret put RESEND_API_KEY`) for live Heads-Ups email delivery.
