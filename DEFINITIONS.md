# Opgang — Product & Logic Definitions

> **Note:** Full relational data-model rules, locked invariants, visual tokens, and thread/archive rules are also maintained in [logic.md](./logic.md).

This document is the living source of truth for **Opgang**'s roles, rules, housing model, workflows, and conventions. Keep it and `logic.md` updated whenever product logic changes.

---

## 1. User Roles & Access

Every non-App-Admin user can be attached to **at most 1 community** (enforced by unique email per user). Apartments/houses do not need to belong to the same formal organization or association—they simply form a shared community. Only an **App Admin** can access all communities.

| Capability | Resident | Local Admin | App Admin |
| --- | :---: | :---: | :---: |
| Scope | 1 attached community | 1 attached community | All communities |
| Read board, resources, about | Own community | Own community | All communities |
| Create / modify own posts (previous versions saved for Admins only) & create replies | Yes | Yes | Yes |
| Flag other users' posts, replies & resources | Yes | Yes | Yes |
| Add resources (via `+ post`) | Yes | Yes | Yes |
| Give or withdraw neighbor handshake (`🤝`) on posts/replies (max 1 per user per post; withdraw in user popup only) | Yes | Yes | Yes |
| Send private messages / answer privately in board threads | Yes | Yes | Yes |
| Set private apartment / street # & verify co-residents | Yes | Yes | N/A |
| View previous post versions (revision history) | No | Yes | Yes |
| Pin / disable / archive / re-enable any post & remove any reply or resource | No | Yes | Yes |
| Add / remove entrance & house street addresses | No | Yes | Yes |
| Toggle enabled topics for community | No | Yes | Yes |
| Add / remove Local Admins for community | No | Yes | Yes |
| Inspect flagged residents & sign-in audit log | No | Own community only | All communities |
| Switch between communities & create additional communities | No | No | Yes |
| Review & approve/reject escalated household verifications | No | No | Yes |

### Role Definitions
- **Resident:** Neighbor attached to a single community. All users are email verified (email verification status badges are omitted from posts and replies). Residents can post, reply publicly (**Send**) or privately **only to the original poster (OP)** (**Send Privately**) via the separated post-reply composer (`All` | `Only to OP`, no lock icons). **Only the OP** can click **Reply privately** on any public reply (nesting under that reply); inside any private thread (started by a replier via `Only to OP` or started by OP on a public reply), **OP can reply privately to the replier** and **the replier can reply privately back to OP** (strictly private-only via **Send Privately**, never on one's own sent messages/replies; private message headers show `From @username` and stay strictly visible **only to sender and that receiver**, hidden from Admins and all other neighbors). Residents can also add resources, flag others' posts/replies/resources (cannot flag self), and give neighbor handshakes (`🤝 N +` when eligible to add, showing `🤝 N` without a minus on the post/reply once given; withdrawing a mistaken handshake is done inside the user popup opened by clicking the `@username` — **max 1 handshake per clicking user per post**, never per reply and never to yourself).
- **Local Admin:** Handles management and moderation for their single community (only Local Admins and App Admins can pin/unpin posts). The user who creates a new community is automatically assigned as its initial **Local Admin**.
- **App Admin:** Platform administrator identified server-side via `APP_ADMIN_EMAILS` (configured in Cloudflare Pages env vars / `wrangler.toml`, never hardcoded in client `public/index.html`). Client checks confirm App Admin status via `user.isAppAdmin` or boolean `GET /api/config?email=...`.
- **Testing Convention & Public Asset Isolation:** Cloudflare Pages serves only `public/` (`index.html`, `manifest.json`, `sw.js`), keeping repo config/docs/SQL out of public static hosting. Test features are strictly enabled **only** when testing locally (`localhost`, `127.0.0.1`, `file://`, `*.local`) or on the deployed Test URL (`https://test.opgang.pages.dev`, `APP_ENV = "test"`). In `test` mode, sample users for all three roles (**Resident**, **Local Admin**, **App Admin**) plus rich multi-user seeded posts are delivered server-side via `GET /api/test-seed` (`functions/lib/test-seed-data.js` & `seed-test.sql`), alongside role/account switchers and preview toggles. In **Production** (`https://opgang.pages.dev`, `APP_ENV = "prod"`), `/api/test-seed` returns an empty stub (`/* prod */`) and all test options, sample users, demo seed data, quick-switchers, preview toggles, and `[TEST]` badges are completely removed and blocked.
- **Siloed Community Instances (Moving Out):** Every community instance is strictly siloed — accounts are never transferred between communities. If a resident moves to a new address outside their community, they delete their old account (via **Moved Out / Delete Account**, releasing their email and private unit #) and create a brand-new user account for their new community. (A sole Local Admin must add another Local Admin before deleting their account.)
- **Deleted User Posts:** Whenever a user account is deleted (whether self-deleted after moving out or removed by a Local/App Admin), **all of that user's posts are automatically disabled** (unpinned and locked read-only with reason *"Author account has been deleted."*).

---

## 2. Housing Types, Communities & Street Addresses

### Community Composition
A community does **not** require a formal organization, HOA, or housing association—apartments/entrances and/or houses simply form a neighborhood community together. We only distinguish whether the community spans **one** or **more than one** main street address:
- **Single Entrance / House (`single_building`):** 1 main street address (1 entrance or 1 house, with 1 street name and 1 street number).
  - **No location dropdown** is shown when filtering the board, joining, or creating posts.
- **Multi-Address Community (`multi_address`):** Entrances and/or houses spanning more than 1 main street address.
  - Shows address filter and post audience selector.

### Street Address, Display & Uniqueness Rules
- **Main street addresses only:** Community addresses must **never** include apartment, unit, suite, door, or floor numbers (both US and Danish patterns such as `Apt 4B`, `#12`, `3. tv`, `2. th`, `st. mf`, `1. sal`, `kld.`, `dør 4` are rejected).
- **Address vs. "All" Naming:** Individual community addresses (including the main/first address) display **just the street address** (no `Primary` badge). Wherever **"All"** is shown for the whole community (board filter, post audience selector, Heads-Ups scope), it uses **`All <community name without street number>`** (DA: **`Alle <navn uden husnummer>`**).
- **Minimum & Growth:** At least **1** main street address must be added when creating a community; **Local Admins** can add more addresses later (and remove addresses as long as at least 1 remains).
- **Single-Instance Enforcement:** Each `(normalized_address, postal_code)` and `(normalized_name, postal_code)` can belong to **only one** community globally, preventing duplicate boards for the same entrance, house, or street.
- **Default Community Name (Setup Wizard):**
  - **1 address** (single entrance/house or 1 address entered): defaults to **`street name + number`** (e.g. `Bredgade 22`).
  - **2+ addresses:** defaults to **`street name`** only (e.g. `Østerbrogade`).
  - The creator can freely edit/override the name.

---

## 3. Onboarding, Authentication & Setup Wizard

When opening the app while signed out, users see a clean login screen (with **Board**, **Resources**, **About**, and **`+ post`** hidden) offering three entry paths:
1. **Sign In (Email Verification):** Enter email → receive 6-digit verification code → confirm to sign in to the user's attached community.
2. **Create User (Join Existing Community):** Search by **street address / postal code** (or optionally enter a community invite code) to locate the community + username + email + optional private apartment/street # + anti-bot check → confirm 6-digit email code → join as **Resident**.
3. **Create User & Community (Setup Wizard):**
   - **Step 1:** Choose country/location (`DK` or `US`), community type (`Single Entrance / House` vs. `Multi-Address Community`), and postal code.
   - **Step 2:** Enter main street address(es) for entrances and/or houses (no apartment numbers) and confirm or edit the auto-defaulted community name.
   - **Step 3:** Select relevant topics from the predefined topic list (**General** is always included and cannot be excluded).
   - **Step 4 & 5:** Create the creator's account (automatically **Local Admin**) and verify email via 6-digit code.

---

## 4. Private Apartment / Street Number & Co-Resident Verification

- **Mandatory & Private:** Residents must provide their apartment or house number (during signup, setup wizard, or Profile). It is **never shown** to other residents on posts, replies, headers, or public lists — it is only shared if the resident explicitly chooses to send it in a private message.
- **Shared Households Allowed (When Verified):** Multiple residents may share the same apartment/street number once verified.
- **Verification & Escalation Flow:**
  1. If no verified resident in that community/street holds the normalized number, the claim is verified immediately.
  2. If one or more verified residents already hold that number, **all** of them are notified to verify the new user.
  3. If an existing verified resident **approves**, the new user becomes verified and both (or all) share the number.
  4. If an existing resident **denies** or **does not verify** (auto-escalated after 48 hours, or escalated manually), the case routes to **App Admin** to approve or reject.
  5. While a shared unit claim is pending, escalated, or rejected, the user cannot post, reply, or add resources.

---

## 5. Posts, Topics, Audience Scope & Heads-Ups Emails

### Predefined Topics
`General` (`general`), `Heads-Ups` (`update`), `Free & Borrow` (`free`), `Favors & Pets` (`favor`), `Amenities` (`amenity`), `Storage` (`storage`), `Recs & Appliances` (`recs`).
- **`General` is mandatory** and cannot be excluded or disabled.
- Local Admins can enable/disable optional topics per community under **Admin → Topics**.
- **Active Post Protection:** A topic cannot be disabled/removed while it still has active posts — the admin must first choose either **Move active posts to General** or **Archive active posts**.

### Audience Scope
- **Single-address community:** No location dropdown and no restriction/scope badge shown on posts (the community has only 1 address).
- **Multi-address community:** OP selects either **`All <community name without street number>`** or a specific entrance/house address (stored cleanly via M:N `post_audiences`). Posts restricted to specific entrance(s) display **`Only: \<Address\>`**, whereas posts for everyone omit any scope badge.

### Heads-Ups Email Notifications
- Any post published in **Heads-Ups** (`topic = "update"`) triggers an email notification to all other verified residents (not unit-blocked) matching the OP's selected scope:
  - **All Community scope:** Emails all verified residents in the community.
  - **Specific Entrance / House Address scope:** Emails verified residents at that street address (plus residents with no street specified).
- Resident email addresses are sent via **BCC** so neighbors' email addresses stay private.
- Post cards do **not** display an `"Emailed N"` badge; email dispatch history lives under **Admin → Posts** (`Heads-Up Email Dispatch Log`).

### Sorting, Expand/Collapse & Moderation
- **Activity Sorting (Flat Date Feed):** Both **Board** and **Board Archive** display posts in a flat chronological list sorted strictly by **latest activity** (`lastActivityAt`, newest action first — never wrapped in topic group boxes). Posts include their topic pill inside their angled-side header (`8px` trapezoid).
- **Consistent Expand/Collapse:** All posts start **collapsed by default**; clicking anywhere on a post card header expands or collapses **all** of its content (`body`, image, actions, replies, separated post reply composer). Newly created, edited, or replied posts expand for immediate visibility.
- **Auto-Archive:** Posts inactive for **7+ days** move automatically to the collapsed archive unless **pinned** by an Admin. Replying or editing restores an archived post to active.
- **Revision History (Admin-Only Inspection):** Authors can modify/edit their own posts (`Edit Post`), which preserves every previous version (`post.history` / `post_revisions`) so edits stay auditable. Non-admin residents see only a plain `edited` indicator; **only Local Admins and App Admins can open Revision History (`openHistoryModal`) to view previous post versions.**
- **Nothing Ever Lost Forever — Admin-Only Remove, Disable, Archive & Restore:** **Residents can NEVER remove, disable, or archive posts, replies, or resources (not even their own) — only Local Admins and App Admins can moderate content.** Content is never permanently erased:
  - **Archive (`archived`):** Moves a post to **Board Archive**, visible read-only to all residents (Admin can Unarchive).
  - **Disable (`disabled`):** Locks a thread (e.g. policy lock or closed author account) and moves it to **Board Archive**, visible read-only to all residents with a lock banner (only Admin can Re-enable/Restore).
  - **Remove (`removed` / `soft_removals`):** Soft-removes a post, reply, or resource so it is **completely hidden from all non-admin users**, while remaining visible to **Local Admins & App Admins** (removed posts appear in **Board Archive** badged `Removed · Hidden from residents`, and all removed items appear in **Admin → Posts → Admin Recovery**) with 1-click **Restore**.
  - **Delete (User Account only):** Used solely for account closure (**Moved Out / Delete Account** or Admin closing a flagged resident), releasing email/unit PII, storing a non-PII closed audit record (`archivedUsers`), and moving their posts to `disabled` in **Board Archive**. *(Rule locked — do not alter between versions without explicit user approval.)*
- **Flag & Pin Moderation (No Self-Flagging, Admin-Only Pin):** Flag buttons appear compactly at the top-right corner of each card header (clearly separated from the left-side `▸`/`▾` collapse chevron placed before the card title) and inline on replies; clicking a Flag button opens a styled **Flag Modal** (`openFlagModal`) with quick reason presets and an optional note rather than a browser `prompt()`. Residents cannot flag themselves (`authorId === me.id` blocked). **Only Local Admins and App Admins can pin/unpin posts.** Local/App Admins clear flags from the unified **Flagged Posts, Replies & Resources** queue.

---

## 6. Resources

- **Resident-Contributed via `+ post`:** Any verified resident (as well as Verified Resident / Local Admin / App Admin) can add resources (contacts, tradespeople, guides, shared community info) using the header **`+ post`** button while on the **Resources** tab (no separate Add Resource button).
- **Simple & Category-Free:** Resources have only a **Title** and **Contact / Details** (no categories).
- **Collapsible Cards:** Each resource card toggles open or closed by clicking anywhere on its card header (no separate `+`/`−` button), matching the board's compact layout.
- **Flag & Admin-Only Soft Removal:** Resources can be **flagged** by residents, while **only Local Admins and App Admins** can clear flags, soft-remove resources (hidden from regular residents, preserved & restorable by Admins in **Resources** or **Admin → Posts → Admin Recovery**), or restore them. Residents cannot delete resources.
- **Never Archived:** Resources stay permanently active and are **never** auto-archived or manually archived.

---

## 7. Visual, Pitch & Legal Conventions

- **Consistent Minimal Brand Icon & Roof Header:** Use the geometric white-on-black doorway SVG icon (sharp straight lines & miter corners, lower inner door shifted slightly right, straight handle line) as `favicon` / `manifest.json` and **exclusively as the `A` glyph** inside the centered, larger, wide-spaced bright-green (`#4ade80`) runic `Caesar Dressing` **OPGANG** wordmark (`.opgang-wordmark`). The full-width warm golden-brown angled trapezoid **`.roof-header`** (`#a86812`) holds centered **OPGANG** above the community name/entrance dropdown along with circular **green** **`+ post`** (`#16a34a`) and **light pastel-blue** (`#dbeafe`) **Profile** (`23px`) on the right, sitting above the full-width red brick navigation tabs (where bricks expand via `flex: 1 1 auto` to fill the entire width of every row, including when wrapping to 2 rows). Dark Mode is removed.
- **Date-Sorted Flat Feed & Post Cards (Rich Pastels + Black Font):** Posts are **not** grouped in topic boxes and have **no slim outer border** (`border: none`; `<article>` stays `background: transparent` so cut corners highlight `--bg`); both **Board** and **Board Archive** display a flat chronological list sorted by latest activity, with posts starting **collapsed by default** (no leading collapse arrow). Each post card uses rich pastel topic tints on `.post-card-body-wrap` with **black (`#000000`)** post/author text (`15px` base typography) and a flush outer **`12px` angled-side trapezoid header**: line 1 places **`📌` first when pinned** before the **post title**, followed immediately by the **sender (`@username` + bold enlarged `20px` `🤝` handshake)**; line 2 starts with the **topic badge**, followed by restricted entrance badge (for-everyone posts omit any scope label), **total visible-only reply count** (no separate private count breakdown), and **age** (`0–59m` in minutes, `1h–23h` / `1t–23t` in hours, `1d+` in days). **Post, Profile, Flag, and Send** buttons are perfect 1:1 circles (`border-radius: 50%`; **Post** / **Opret** and **Profile** match exact size; **Send** keeps the label `"Send"` and switches green → blue when **Only to OP** is selected). If a post is edited, the **`edited`** badge trails the edited post body text rather than the header. Private messages show **`From @sender`** (`Fra @sender`), omitting redundant `To @recipient`. Both post body and reply body text start on a new line below their headers, and reply inputs use `<textarea>` so `Enter` inserts a new line and only clicking **Send** / **Send Privately** submits. The Board/Archive filter bar offers **All**, **My Posts** (*Mine opslag* — authored posts + replies), and enabled **Topics**.
- **Thread Hierarchy & Separated Post Reply Box:** Public replies (`.reply-user-group`) and **Only to OP** (`Send Privately`) conversations (`.private-convo-group`) appear under `.replies-box` **grouped by user and sorted most recent first**. **Only the original poster (OP)** can click **Reply privately** on any public reply (nesting inside `.reply-private-sublist` under that reply, grouped the same way); any non-OP replier can post privately **only to the OP** (via **Only to OP**), and inside any private thread **OP and the replier** can reply privately back and forth (`Send Privately`). The post-level reply composer sits visually separated below `.replies-box` so users clearly reply to the post rather than the latest reply.
- **Navigation, Red Brick Tabs, Admin/Resident View & Contact Us:** Once signed in, the top bar holds the merged **OPGANG** logo card on the left paired with **either** the entrance/address filter dropdown (when the community has multiple entrances/addresses — never both the static string and dropdown at once) **or** the static community/entrance name string (when it has only 1 address, omitting the dropdown), never duplicated above board posts, and bold green **`+ post`** / **`+ Opret`** plus the enlarged standard user **Profile** icon button stretched to match the header card's exact height on the right. The sub-bar renders **red brick** main tabs (**Board**, **Resources**, **Board Archive**, **Contact Us** (*Kontakt os* — general note to all Local Admins using the same post & reply flow without private messages), and **Admin (`N`)** for Local/App Admins), plus an **Admin View / Resident View** toggle for Admins (`Resident View` hides all admin controls and admin-only removed content on boards). **About** (*Om*) lives inside the **Profile** modal (and clicking the header OPGANG logo). All board content (posts, archive posts, resources, and Contact Us notes) starts **collapsed by default when opening the page**. Logged-in username and role details live inside the **Profile** modal only. All admin governance lives exclusively under the top-level **Admin** tab across five sub-tabs: **Addresses & Admins**, **Topics**, **Posts (`N`)**, **Users (`N`)**, and **Localization**.
- **About:** Kept warm, inviting, and non-technical (bilingual EN/DA), using the English term **Entrance** (*Opgang*), with the 4 feature cards under *Why neighbors love OPGANG* arranged in 1 single row, neighbor outreach tips, one-click invite message copy, a **printable entrance/community poster** customized to the active community, a **Save to Home Screen** guide (iPhone Safari, Android Chrome, and Desktop, including the *Open as Web App* tip), and a **Legal, Privacy & Community Guidelines** section (GDPR-friendly privacy summary, conduct terms, emergency disclaimer, and App Admin contact).

---

## 8. Environments, Databases & Language Policy

- **Parallel Deployments & Databases (Cloudflare Pages + D1):**
  - **Prod site** (`main` branch, `APP_ENV = "prod"`) → bound to `opgang-db-prod`.
  - **Test site** (`test` branch / preview, `APP_ENV = "test"`) → bound to `opgang-db-test`.
  - Static hosting serves **only `public/`** (`pages_build_output_dir = "public"`), keeping `wrangler.toml`, SQL files, and markdown docs out of public static URLs.
  - Runtime environment and boolean App Admin verification are exposed via `GET /api/config` (`?email=...`); demo seed data is server-gated behind `GET /api/test-seed` (empty `/* prod */` stub in Production).
- **Prod vs. Test Feature Separation:**
  - **Test (`localhost` / `file://` / `https://test.opgang.pages.dev`):** Enables seeded demo communities/posts, auto-provisioned sample users for all roles, Welcome quick-sign-in buttons, Profile **Test Roles** buttons, **Switch Active Account** dropdown, **+ Register New Neighbor** quick-switch form, **`[app admin preview]`**, **Preview PROD rules**, **`[TEST]`** header badge, and always-on EN/DA language toggle.
  - **Production (`https://opgang.pages.dev` / custom prod domain):** Removes and disables **all** test options above (both in UI and JS handlers), starts clean with zero demo communities or sample accounts (using an isolated `opgang_prod_v1` storage key), and ignores `?env=test` URL overrides.
- **Language Policy:**
  - **Test environment:** Both **English (`EN`)** and **Danish (`DA`)** toggle are always available on every community (plus a 1-click Prod rules preview).
  - **Prod — US community (`country = "US"`):** **English only** — language toggle is hidden.
  - **Prod — Danish community (`country = "DK"`):** **Danish (`DA`) default**, with language toggle shown for both Danish and English.

---

## 9. Input Validations & Content Bounds

All user inputs are validated on both client and backend API (`functions/lib/validation.js` & `functions/api/*.js`):
- **Accounts & Identity:** Valid email format required on sign-in/join/creation/admin invite; usernames must be 2–32 characters (`a–z`, `0–9`, `æøå`, `.`, `_`, `-`) and unique per community; verification codes must be 6 digits (`^\d{6}$`); private apartment/street numbers are limited to 1–24 safe alphanumeric characters and must contain a letter or digit.
- **Communities, Postal Codes & Addresses:** Community names must be 2–80 characters; Setup Wizard enforces 4-digit postal codes for `DK` and 5/5+4 ZIP codes for `US`; street addresses must be 3–120 characters with letters and no apartment/unit/floor suffixes (`hasApartmentNumber`). Single DK street numbers allow digits + optional letter only.
- **Posts, Replies, Resources & Private Messages:**
  - Post titles (headers): 3–80 chars (`MAX_POST_TITLE_LEN = 80`); Post details: 1–2000 chars client / up to 4000 chars API; Topic must be enabled for the community; Location scope must match a community address (or empty on single-address communities).
  - Post image uploads/URLs allow PNG, JPG, GIF, or WebP up to 10 MB (automatically resized to max `1280px` and JPEG-compressed client-side on upload; small GIFs <= 500 KB preserve animation; safe `https://` / `http://` / `/` paths allowed), blocking SVG/script vectors.
  - Replies & Private Messages: 1–2000 chars (`postId` on PM must belong to same community; no self-PM; every post PM must involve the OP — only OP can initiate a private reply on a public reply, repliers can message only OP, and OP & replier can reply privately in that private thread).
  - Resources: Title 3–120 chars; Contact / Details 3–1000 chars.
  - Moderation & Flags: Reasons clamped to 300 chars; JSON backups must pass structural checks (<= 5 MB).

---

## 10. Open / To Be Defined Later

- Exact production `APP_ADMIN_EMAILS` list when ready to deploy.
- Production email provider (`RESEND_API_KEY` secret and verified `EMAIL_FROM` domain).
- Production & Test custom domains (e.g. `opgang.app` and `test.opgang.app`) when ready to deploy.
