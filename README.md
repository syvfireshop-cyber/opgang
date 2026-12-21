# Opgang — Resident-Led Community Board (PWA + Cloudflare Pages & D1)

**Opgang** (Danish for *entrance / hallway*) is a calm, resident-led community board for apartment entrances and neighborhood houses.

## Included Files
- `DEFINITIONS.md` & `logic.md` — Living product, relational data-model, and locked-invariant specifications covering user roles/access, housing & address rules, OP-only private reply rules, onboarding wizard, household verification, Heads-Ups emails, resources, Contact Us, language policy, and test/prod isolation.
- `public/index.html` — Complete self-contained PWA frontend (served from `public/` only, with zero hardcoded admin emails or demo seed data). Supports Welcome / Sign-In (email verification) / Create User / New Community Setup Wizard, Default & Dark modes, Board, Board Archive, Resources, Contact Us (notes to Local Admins), Admin/Resident View toggle, OP-only private replies, neighbor handshakes, 7-day auto-archiving, OP revision history (Admin-only), private household verification, scoped Heads-Ups email notifications, and printable entrance posters.
- `public/manifest.json` & `public/sw.js` — Progressive Web App manifest (`display: "browser"`) and service worker for home-screen saving and shell caching.
- `schema.sql` & `seed-test.sql` — Multi-tenant Cloudflare D1 (SQLite) schema with many-to-many junction tables (`community_memberships`, `community_topics`, `post_topics`, `post_audiences`, `post_handshakes`, `private_message_recipients`, `post_participants`, `soft_removals`, `contact_posts`, `contact_replies`) and clean Test DB seed data.
- `wrangler.toml` — Cloudflare Pages + D1 configuration with `pages_build_output_dir = "public"`, separate **Production** (`opgang-db-prod`, `APP_ENV = "prod"`) and **Preview / Test** (`opgang-db-test`, `APP_ENV = "test"`) environments, `APP_ADMIN_EMAILS`, and `EMAIL_FROM` for Heads-Ups email alerts (optional `RESEND_API_KEY` secret for live email delivery).
- `functions/api/config.js` — Exposes runtime environment (`test` vs `prod`) and boolean `isAppAdmin` verification (`GET /api/config?email=...`) without ever exposing configured admin email lists.
- `functions/api/test-seed.js` & `functions/lib/test-seed-data.js` — Server-gated demo seed data served **only** in Test (`APP_ENV = "test"`); returns an empty `/* prod */` stub in Production.
- `functions/api/messages.js` — Thread-scoped private messaging enforcing: **only the original poster (OP) can reply privately to any public reply; any replier can post privately only to the OP; inside a private thread, OP and the replier can reply privately to each other.**
- `functions/api/contact.js` — Resident **Contact Us** notes and replies addressed to all Local Admins for the community (no private messages).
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
4. Connect the GitHub repo in **Cloudflare Workers & Pages** (output directory `public`):
   - **Production (`main` branch → e.g. `opgang.app`)**: bind `DB` → `opgang-db-prod`, set `APP_ENV = "prod"`.
   - **Preview / Test (`test` branch → e.g. `test.opgang.pages.dev` or custom domain `test.opgang.app`)**: bind `DB` → `opgang-db-test`, set `APP_ENV = "test"`.
   *(Alternatively, connect the same repo to two separate Pages projects — `opgang` and `opgang-test` — each bound to its own D1 database and `APP_ENV`.)*
5. Optional: configure `RESEND_API_KEY` as a secret in each environment (`wrangler pages secret put RESEND_API_KEY`) for live Heads-Ups email delivery.
