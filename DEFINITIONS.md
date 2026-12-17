# Opgangg — Product & Logic Definitions

This document is the living source of truth for **Opgang**'s roles, rules, housing model, workflows, and conventions. Keep it updated whenever product logic changes.

---

## 1. User Roles & Access

Every non-App-Admin user can be attached to **at most 1 community** (enforced by unique email per user). Apartments/houses do not need to belong to the same formal organization or association—they simply form a shared community. Only an **App Admin** can access all communities.

| Capability | Resident | Verified Resident | Local Admin | App Admin |
| --- | :---: | :---: | :---: | :---: |
| Scope | 1 attached community | 1 attached community | 1 attached community | All communities |
| Read board, resources, about | Own community | Own community | Own community | All communities |
| Create / edit / remove own posts & replies | Yes (once verified) | Yes | Yes | Yes |
| Flag posts, replies & resources | Yes | Yes | Yes | Yes |
| Add / remove own resources (via `+ post`) | Yes | Yes | Yes | Yes |
| Vouch for another neighbor in community | Yes | Yes | Yes | Yes |
| Start private messages from board posts/replies | No | **Yes** | Yes | Yes |
| Reply to received private messages | Yes | Yes | Yes | Yes |
| Set private apartment / street # & verify co-residents | Yes | Yes | Yes | N/A |
| Pin / disable / archive / remove any post or reply | No | No | Yes | Yes |
| Clear flags & remove any resource | No | No | Yes | Yes |
| Add / remove entrance & house street addresses | No | No | Yes | Yes |
| Toggle enabled topics for community | No | No | Yes | Yes |
| Add / remove Local Admins for community | No | No | Yes | Yes |
| Inspect flagged residents & sign-in audit log | No | No | Own community only | All communities |
| Switch between communities & create additional communities | No | No | No | Yes |
| Review & approve/reject escalated household verifications | No | No | No | Yes |

### Role Definitions
- **Resident:** Verified-email neighbor attached to a single community. Can post, reply, add resources, vouch for other neighbors, and reply inside private message threads started by a Verified Resident or Admin.
- **Verified Resident:** A Resident who has been vouched for (**Vouch** / *Sig god for*) by **2 distinct other neighbors** in the same community. **Vouching happens at the user level**: click any neighbor's `@username` on a post, reply, or resource to open their Neighbor Profile card (`Vouch` / `Sig god for` count `0/2`–`2/2`), keeping individual post/reply cards uncluttered. Displays a `✓ Verified Resident` badge and unlocks **Message Privately** directly inside board post threads as well as toggling replies to **Private** (visible **only to the poster/sender and the recipient** — ideal for privately sharing unit numbers, phone numbers, or pickup details). All private messages are handled inside board threads using either the reply form **All / Private** toggle or inline Private Reply actions; replying to a private message always produces a private reply marked **`🔒 Private Reply`** and restricted to sender and recipient.
- **Local Admin:** Handles every management and moderation task for their single community, and starts with Verified Resident privileges. The user who creates a new community is automatically assigned as its initial **Local Admin**.
- **App Admin:** Platform administrator identified by a defined list of email addresses (`APP_ADMIN_EMAILS` in `wrangler.toml` / Cloudflare env vars; configurable for production).
- **Testing Convention:** Strictly enabled **only** when testing locally (`localhost`, `127.0.0.1`, `file://`, `*.local`) or on the deployed Test URL (`https://test.opgang.pages.dev`, `APP_ENV = "test"`). In `test` mode, sample users for all four roles (**Resident**, **Verified Resident**, **Local Admin**, **App Admin**) exist for the same community along with role/account switchers and preview toggles. In **Production** (`https://opgang.pages.dev`, `APP_ENV = "prod"`), all test options, sample users, demo seed data, quick-switchers, preview toggles, and `[TEST]` badges are completely removed and blocked.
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

- **Optional & Private by Default:** Residents may add their apartment number or house/street number (during signup or later in Profile). Per default it is **not shown** to other residents on posts, replies, headers, or public lists — it is only shared if the resident explicitly chooses to send it in a private message.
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
- **Multi-address community:** OP selects either **`All <community name without street number>`** or a specific entrance/house address, and every post displays a clear scope badge showing whether it is **For Everyone** or **Only: \<Address\>**.

### Heads-Ups Email Notifications
- Any post published in **Heads-Ups** (`topic = "update"`) triggers an email notification to all other verified residents (not unit-blocked) matching the OP's selected scope:
  - **All Community scope:** Emails all verified residents in the community.
  - **Specific Entrance / House Address scope:** Emails verified residents at that street address (plus residents with no street specified).
- Resident email addresses are sent via **BCC** so neighbors' email addresses stay private.
- Post cards do **not** display an `"Emailed N"` badge; email dispatch history lives under **Admin → Posts** (`Heads-Up Email Dispatch Log`).

### Sorting, Expand/Collapse & Moderation
- **Activity Sorting:** Both active posts and topic groups always sort strictly by **latest activity** (`lastActivityAt`, newest action first).
- **Consistent Expand/Collapse (Default & Modern):** Both **Classic (Default)** and **Modern** layouts group posts by collapsible topic boxes and collapsible individual post cards. By default, the first (most recently active) post in each topic is expanded while older posts start collapsed; clicking anywhere on the card header (meta + title, no separate `+`/`−` button) expands or collapses **all** of its content (`body`, image, actions, replies, private messages), and clicking any topic tab always expands that topic and its first post.
- **Auto-Archive:** Posts inactive for **7+ days** move automatically to the collapsed archive unless **pinned** by a Local Admin. Replying or editing restores an archived post to active.
- **Revision History:** OP edits preserve previous versions so edits remain transparent.
- **Locked/Disabled Threads:** Local Admins can lock/disable a thread with a visible reason; the thread stays visible read-only.
- **Flag & Remove (Post / Reply / Resource Level):** Flagging lives strictly at the post, reply, and resource level (not on individual user profiles/cards); authors, Local Admins, or App Admins can remove them; Local/App Admins can clear flags from the unified **Flagged Posts, Replies & Resources** queue.

---

## 6. Resources

- **Resident-Contributed via `+ post`:** Any verified resident (as well as Verified Resident / Local Admin / App Admin) can add resources (contacts, tradespeople, guides, shared community info) using the header **`+ post`** button while on the **Resources** tab (no separate Add Resource button).
- **Simple & Category-Free:** Resources have only a **Title** and **Contact / Details** (no categories).
- **Collapsible Cards:** Each resource card toggles open or closed by clicking anywhere on its card header (no separate `+`/`−` button), matching the board's compact layout.
- **Flag & Remove:** Resources can be **flagged** by residents and **removed** by the author, Local Admin, or App Admin — identical to posts.
- **Never Archived:** Resources stay permanently active and are **never** auto-archived or manually archived.

---

## 7. Visual, Pitch & Legal Conventions

- **Consistent Minimal Brand Icon & Wordmark:** Use the simple geometric OPGANG doorway SVG icon (`appIcon()`, favicon, and `manifest.json`) together with the all-uppercase rune-inspired `Skranji` wordmark (`.opgang-wordmark`) consistently everywhere the **OPGANG** name is shown. Inside the app header, **OPGANG** is merged directly with the active community name, wrapping naturally so the full community name remains readable even on narrow mobile/iPhone viewports.
- **View Styles (`1px` borders, Orange Heads-Ups & Compact Trapezoid Pills):**
  - **Heads-Ups Color:** The **Heads-Ups** (`update`) topic uses **orange** (`#ea580c` in Modern / warm golden-terracotta `#cf6214` in Classic).
  - **Topic Boxes & Headers (Default & Modern):** Each board topic box shares the same topic-colored `3px` accent border on both its **top** and **left** edges (`border-left` + `border-top`), with a solid topic-colored header bar and crisp **white text (`#ffffff`)**.
  - **Classic List (Default):** Warm golden earth color palette (warm cream `#f8f2e4` canvas, golden oak `#8a561a` brand card / `#9a6220` accent, golden sand `#e5d5b5` borders, warm parchment `#fcf6e8` topic boxes, sunlit earth topic colors on outer post cards, and crisp `#ffffff` nested reply/notice cards), expanding/collapsing identically to Modern by clicking the header.
  - **Modern Cards:** Edgy (`6px`/`5px` radius) glassy cards (`rgba` translucency + `backdrop-filter: blur(12px)`) where the topic-colored border shade fades softly inward into the white card content.
  - **Minimal-Padding Trapezoid Badges:** All colored inline badges/pills (topic tags, `PINNED`, `Verified Resident`, `Only:` scope, `Flagged`, `edited`, issue/unread counts) render as compact trapezoids with slight inward-angled sides (`clip-path`) and minimal padding to save horizontal and vertical space on mobile/iPhone browsers.
- **Navigation & Admin Tab:** Once signed in, the top bar holds the merged **OPGANG** logo + community name card on the left (wrapping cleanly underneath **OPGANG** on narrow mobile screens so neither overlaps, plus the entrance/address filter selector directly in the top bar for multi-address communities — never duplicated above board posts) and green **`+ post`** / **`+ Opret`** plus the standard user **Profile** icon button stretched to match the header card's exact height on the right. The sub-bar holds **Board**, **Resources**, **About** (*Om*), and (for Local/App Admins only) **Admin (`N`)**. User-specific preferences and verification remain in the **Profile** modal (with a sticky close header and scrollable body for iPhone/mobile), while all admin governance lives exclusively under the top-level **Admin** tab across five sub-tabs: **Addresses & Admins**, **Topics**, **Posts (`N`)** (flagged posts/replies/resources count + Heads-Up log), **Users (`N`)** (flagged residents + escalated household verification cases count + audit log), and **Localization** (Danish `DA` & English `EN` language switching and per-community UI text overrides).
- **About:** Kept warm, inviting, and non-technical (bilingual EN/DA), using the English term **Entrance** (*Opgang*), with the 4 feature cards under *Why neighbors love OPGANG* arranged in 1 single row, neighbor outreach tips, one-click invite message copy, a **printable entrance/community poster** customized to the active community, a **Save to Home Screen** guide (iPhone Safari, Android Chrome, and Desktop, including the *Open as Web App* tip), and a **Legal, Privacy & Community Guidelines** section (GDPR-friendly privacy summary, conduct terms, emergency disclaimer, and App Admin contact).

---

## 8. Environments, Databases & Language Policy

- **Parallel Deployments & Databases (Cloudflare Pages + D1):**
  - **Prod site** (`main` branch, `APP_ENV = "prod"`) → bound to `opgang-db-prod`.
  - **Test site** (`test` branch / preview, `APP_ENV = "test"`) → bound to `opgang-db-test`.
  - Runtime environment is exposed via `GET /api/config`.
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
  - Post titles: 3–120 chars; Post details: 1–2000 chars client / up to 4000 chars API; Topic must be enabled for the community; Location scope must match a community address (or empty on single-address communities).
  - Post image uploads/URLs allow PNG, JPG, GIF, or WebP up to 2 MB (or safe `https://` / `http://` / `/` paths), blocking SVG/script vectors.
  - Replies & Private Messages: 1–2000 chars (`postId` on PM must belong to same community; no self-PM).
  - Resources: Title 3–120 chars; Contact / Details 3–1000 chars.
  - Moderation & Flags: Reasons clamped to 300 chars; JSON backups must pass structural checks (<= 5 MB).

---

## 10. Open / To Be Defined Later

- Exact production `APP_ADMIN_EMAILS` list when ready to deploy.
- Production email provider (`RESEND_API_KEY` secret and verified `EMAIL_FROM` domain).
- Production & Test custom domains (e.g. `opgang.app` and `test.opgang.app`) when ready to deploy.
