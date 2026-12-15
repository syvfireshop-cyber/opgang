#  lOpgang — Product & Logic Definitions

This document is the living source of truth for **Opgang**'s roles, rules, housing model, workflows, and conventions. Keep it updated whenever product logic changes.

---

## 1. User Roles & Access

Every non-App-Admin user can be attached to **at most 1 complex/HOA** (enforced by unique email per user). Only an **App Admin** can access all complexes.

| Capability | Resident | Verified Resident | Local Admin | App Admin |
| --- | :---: | :---: | :---: | :---: |
| Scope | 1 attached complex | 1 attached complex | 1 attached complex | All complexes |
| Read board, resources, pitch | Own complex | Own complex | Own complex | All complexes |
| Create / edit / remove own posts & replies | Yes (once verified) | Yes | Yes | Yes |
| Flag posts, replies & resources | Yes | Yes | Yes | Yes |
| Add / remove own resources (via `+ post`) | Yes | Yes | Yes | Yes |
| Vouch for another neighbor in complex | Yes | Yes | Yes | Yes |
| Start private messages from board posts/replies | No | **Yes** | Yes | Yes |
| Reply to received private messages | Yes | Yes | Yes | Yes |
| Set private apartment / street # & verify co-residents | Yes | Yes | Yes | N/A |
| Pin / disable / archive / remove any post or reply in complex | No | No | Yes | Yes |
| Clear flags & remove any resource in complex | No | No | Yes | Yes |
| Add / remove buildings & street addresses on complex | No | No | Yes | Yes |
| Toggle enabled topics for complex | No | No | Yes | Yes |
| Add / remove Local Admins for complex | No | No | Yes | Yes |
| Inspect flagged residents & complex sign-in audit log | No | No | Own complex only | All complexes |
| Switch between complexes & create additional complexes | No | No | No | Yes |
| Review & approve/reject escalated household verifications | No | No | No | Yes |

### Role Definitions
- **Resident:** Verified-email neighbor attached to a single complex/HOA. Can post, reply, add resources, vouch for other neighbors, and reply inside private message threads started by a Verified Resident or Admin.
- **Verified Resident:** A Resident who has been vouched for (**Vouch** / *Sig god for*) by **2 distinct other neighbors** in the same complex. Displays a `✓ Verified Resident` badge and unlocks **Message Privately** directly inside board post threads (displayed in the thread, but **only visible to the poster and the recipient** — ideal for privately sharing unit numbers, phone numbers, or pickup details).
- **Local Admin:** Handles every management and moderation task for their single complex/HOA, and starts with Verified Resident privileges. The user who creates a new complex is automatically assigned as its initial **Local Admin**.
- **App Admin:** Platform administrator identified by a defined list of email addresses (`APP_ADMIN_EMAILS` in `wrangler.toml` / Cloudflare env vars; configurable for production).
- **Testing Convention:** Strictly enabled **only** when testing locally (`localhost`, `127.0.0.1`, `file://`, `*.local`) or on the deployed Test URL (`https://test.opgang.pages.dev`, `APP_ENV = "test"`). In `test` mode, sample users for all four roles (**Resident**, **Verified Resident**, **Local Admin**, **App Admin**) exist for the same complex along with role/account switchers and preview toggles. In **Production** (`https://opgang.pages.dev`, `APP_ENV = "prod"`), all test options, sample users, demo seed data, quick-switchers, preview toggles, and `[TEST]` badges are completely removed and blocked.
- **Siloed Building Instances (Moving Out):** Every complex instance is strictly siloed — accounts are never transferred between complexes. If a resident moves to a new building, they delete their old building account (via **Moved Out / Delete Account**, releasing their email and private unit #) and create a brand-new user account for their new building. (A sole Local Admin must add another Local Admin before deleting their account.)
- **Deleted User Posts:** Whenever a user account is deleted (whether self-deleted after moving out or removed by a Local/App Admin), **all of that user's posts are automatically disabled** (unpinned and locked read-only with reason *"Author account has been deleted."*).

---

## 2. Housing Types, Complexes & Street Addresses

### Housing Type Distinction
We only need to know whether a complex/organisation spans **one** or **more than one** main street address:
- **Single-address (`single_building`):** 1 main street address (e.g. 1 building / 1 *opgang*, with 1 street name and 1 street number).
  - **No location dropdown** is shown when filtering the board, joining, or creating posts.
- **Multi-address (`multi_address`):** Spans more than 1 main street address (e.g. multi-building complex or street-grouped HOA).
  - Shows building/street filter and post audience selector.

### Street Address & Uniqueness Rules
- **Main street addresses only:** Complex addresses must **never** include apartment, unit, suite, door, or floor numbers (both US and Danish patterns such as `Apt 4B`, `#12`, `3. tv`, `2. th`, `st. mf`, `1. sal`, `kld.`, `dør 4` are rejected).
- **Minimum & Growth:** At least **1** main street address must be added when creating a complex; **Local Admins** can add more addresses later (and remove addresses as long as at least 1 remains).
- **Single-Instance Enforcement:** Each `(normalized_address, postal_code)` and `(normalized_name, postal_code)` can belong to **only one** complex globally, preventing duplicate boards for the same building or street.
- **Default Organisation Name (Setup Wizard):**
  - **1 address** (single building or 1 address entered): defaults to **`street name + number`** (e.g. `Bredgade 22`).
  - **2+ addresses:** defaults to **`street name`** only (e.g. `Østerbrogade`).
  - The creator can freely edit/override the name.

---

## 3. Onboarding, Authentication & Setup Wizard

When opening the app while signed out, users see a clean login screen (with **Board**, **Resources**, **About**, and **`+ post`** hidden) offering three entry paths:
1. **Sign In (Email Verification):** Enter email → receive 6-digit verification code → confirm to sign in to the user's attached complex.
2. **Create User (Join Existing Complex):** Enter complex invite code + username + email + optional private apartment/street # + anti-bot check → confirm 6-digit email code → join as **Resident**.
3. **Create User & Complex (Setup Wizard):**
   - **Step 1:** Choose country/location (`DK` or `US`), organisation type (single address vs. multiple addresses), and postal code.
   - **Step 2:** Enter main street address(es) (no apartment numbers) and confirm or edit the auto-defaulted organisation name.
   - **Step 3:** Select relevant topics from the predefined topic list (at least 1 required).
   - **Step 4 & 5:** Create the creator's account (automatically **Local Admin**) and verify email via 6-digit code.

---

## 4. Private Apartment / Street Number & Co-Resident Verification

- **Optional & Private by Default:** Residents may add their apartment number or house/street number (during signup or later in Profile). Per default it is **not shown** to other residents on posts, replies, headers, or public lists — it is only shared if the resident explicitly chooses to send it in a private message.
- **Shared Households Allowed (When Verified):** Multiple residents may share the same apartment/street number once verified.
- **Verification & Escalation Flow:**
  1. If no verified resident in that complex/street holds the normalized number, the claim is verified immediately.
  2. If one or more verified residents already hold that number, **all** of them are notified to verify the new user.
  3. If an existing verified resident **approves**, the new user becomes verified and both (or all) share the number.
  4. If an existing resident **denies** or **does not verify** (auto-escalated after 48 hours, or escalated manually), the case routes to **App Admin** to approve or reject.
  5. While a shared unit claim is pending, escalated, or rejected, the user cannot post, reply, or add resources.

---

## 5. Posts, Topics, Audience Scope & Heads-Ups Emails

### Predefined Topics
`General` (`general`), `Heads-Ups` (`update`), `Free & Borrow` (`free`), `Favors & Pets` (`favor`), `Amenities` (`amenity`), `Storage` (`storage`), `Recs & Appliances` (`recs`).
- Local Admins can enable/disable topics per complex (at least 1 must remain enabled).

### Audience Scope
- **Single-address complex:** No location dropdown; all posts are for everyone (`For Everyone` / `Til alle`).
- **Multi-address complex:** OP selects either **Everyone (Entire Complex)** or **Restricted to: \<Building / Street\>**.
- Every post displays a clear badge showing whether it is **For Everyone** or **Restricted to: \<Location\>**.

### Heads-Ups Email Notifications
- Any post published in **Heads-Ups** (`topic = "update"`) triggers an email notification to all other verified residents (not unit-blocked) matching the OP's selected scope:
  - **Entire Complex scope:** Emails all verified residents in the complex.
  - **Specific Building / Street scope:** Emails verified residents at that building/street (plus residents with no street specified).
- Resident email addresses are sent via **BCC** so neighbors' email addresses stay private.

### Archiving, Edits & Moderation
- **Auto-Archive:** Posts inactive for **7+ days** move automatically to the collapsed archive unless **pinned** by a Local Admin. Replying or editing restores an archived post to active.
- **Revision History:** OP edits preserve previous versions so edits remain transparent.
- **Locked/Disabled Threads:** Local Admins can lock/disable a thread with a visible reason; the thread stays visible read-only.
- **Flag & Remove:** Residents can flag posts, replies, and resources; authors, Local Admins, or App Admins can remove them; Local/App Admins can clear flags from the unified **Flagged Posts, Replies & Resources** queue.

---

## 6. Resources

- **Resident-Contributed via `+ post`:** Any verified resident (as well as Verified Resident / Local Admin / App Admin) can add resources (contacts, tradespeople, guides, HOA info) using the header **`+ post`** button while on the **Resources** tab (no separate Add Resource button).
- **Simple & Category-Free:** Resources have only a **Title** and **Contact / Details** (no categories).
- **Collapsible Cards:** Each resource card can be collapsed or expanded (clicking the title or `+`/`−`), matching the board's calm layout.
- **Flag & Remove:** Resources can be **flagged** by residents and **removed** by the author, Local Admin, or App Admin — identical to posts.
- **Never Archived:** Resources stay permanently active and are **never** auto-archived or manually archived.

---

## 7. Visual, Pitch & Legal Conventions

- **Consistent Minimal Brand Icon & Wordmark:** Use the simple geometric OPGANG doorway SVG icon (`appIcon()`, favicon, and `manifest.json`) together with the all-uppercase rune-inspired `Skranji` wordmark (`.opgang-wordmark`) consistently everywhere the **OPGANG** name is shown.
- **Topic-Colored Cards:** In Classic List view, the entire outer post card background uses the topic color (white text); in Modern Cards view, the outer topic group box uses the topic color. All **nested cards** (replies boxes, modern subcards, notices) have a **white (`#ffffff`) background**.
- **Navigation & Admin Tabs:** Once signed in, **About** (DA: *Om*) lives in the top header alongside **`+ post`** / **`+ Opret`**, while **Board** and **Resources** sit in the sub-bar. In the Profile modal, Admin governance is organized into three tabs: **Addresses, Admins & Topics**, **Posts (`N`)** (flagged posts/replies/resources count + Heads-Up log), and **Users (`N`)** (flagged residents + escalated household verification cases count + audit log).
- **About:** Kept warm, inviting, and non-technical (bilingual EN/DA), with the 4 feature cards under *Why neighbors love OPGANG* arranged in 1 single row, neighbor outreach tips, one-click invite message copy, a **printable stairwell/lobby poster** customized to the active complex, and a **Legal, Privacy & Community Guidelines** section (GDPR-friendly privacy summary, conduct terms, emergency disclaimer, and App Admin contact).

---

## 8. Environments, Databases & Language Policy

- **Parallel Deployments & Databases (Cloudflare Pages + D1):**
  - **Prod site** (`main` branch, `APP_ENV = "prod"`) → bound to `opgang-db-prod`.
  - **Test site** (`test` branch / preview, `APP_ENV = "test"`) → bound to `opgang-db-test`.
  - Runtime environment is exposed via `GET /api/config`.
- **Prod vs. Test Feature Separation:**
  - **Test (`localhost` / `file://` / `https://test.opgang.pages.dev`):** Enables seeded demo complexes/posts, auto-provisioned sample users for all 3 roles, Welcome quick-sign-in buttons, Profile **Test Roles** buttons, **Switch Active Account** dropdown, **+ Register New Neighbor** quick-switch form, **`[app admin preview]`**, **Preview PROD rules**, **`[TEST]`** header badge, and always-on EN/DA language toggle.
  - **Production (`https://opgang.pages.dev` / custom prod domain):** Removes and disables **all** test options above (both in UI and JS handlers), starts clean with zero demo complexes or sample accounts (using an isolated `opgang_prod_v1` storage key), and ignores `?env=test` URL overrides.
- **Language Policy:**
  - **Test environment:** Both **English (`EN`)** and **Danish (`DA`)** toggle are always available on every complex (plus a 1-click Prod rules preview).
  - **Prod — US complex (`country = "US"`):** **English only** — language toggle is hidden.
  - **Prod — Danish complex (`country = "DK"`):** **Danish (`DA`) default**, with language toggle shown for both Danish and English.

---

## 9. Open / To Be Defined Later

- Exact production `APP_ADMIN_EMAILS` list when ready to deploy.
- Production email provider (`RESEND_API_KEY` secret and verified `EMAIL_FROM` domain).
- Production & Test custom domains (e.g. `opgang.app` and `test.opgang.app`) when ready to deploy.
