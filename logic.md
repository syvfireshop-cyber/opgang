# Opgang — Core Logic, Data Relations & Design System

This file is the authoritative specification for **Opgang**'s business rules, access invariants, many-to-many relational model, thread/archive behavior, and visual tokens. Keep this document (and `DEFINITIONS.md`) updated whenever logic changes, and **never alter locked invariants without explicit approval**.

---

## 1. Locked Invariants (Never Change Silently)

1. **Nothing Ever Lost Forever — Archive, Disable, Remove, Delete:**
   - Regular **Residents** (including post/reply/resource authors) can **never** remove posts, replies, or resources, nor disable or archive posts. Only **Local Admins** and **App Admins** can perform moderation transitions.
   - **Archive** (`status = "archived"` or 7+ days auto-archived): moves a post out of the active Board into **Board Archive**, visible read-only to **everyone**; Admins can Unarchive.
   - **Disable** (`status = "disabled"`): locks a thread with a reason notice (`"Thread locked by admin"` or closed author account) and moves it into **Board Archive**, visible read-only to **everyone**; only Admins can Re-enable/Restore.
   - **Remove** (`status = "removed"` / `soft_removals.active_removal = 1`): **never permanently erases content** (posts, replies, or resources). Removed items stay preserved in storage/DB and are **completely hidden from all non-admin users**, while remaining visible to **Local Admins & App Admins** (removed posts under **Board Archive** badged `Removed · Hidden from residents`, and removed posts/replies/resources under **Admin → Posts → Admin Recovery**) with 1-click **Restore**.
   - **Delete** (User Account closure only): reserved for **Moved Out / Delete Account** and Admin **Delete User**. Frees email/unit for new signups, writes a non-PII closed audit record (`archivedUsers`), and sets the user's posts to **Disabled** in **Board Archive** (never orphaned or erased).
2. **Post Modification & Admin-Only Revision History:**
   - Post authors can modify their own posts (`Edit Post`); every edit preserves prior title/body snapshots in `post_revisions` (`post.history`).
   - Non-admin residents see only a plain `edited` label; **only Local Admins and App Admins** can open Revision History (`openHistoryModal`) to view previous versions.
3. **Single Community Attachment (Rule Enforced Over M:N Schema):**
   - Although membership is modeled cleanly via an `M:N` table (`community_memberships`), non-App-Admin users may belong to **1 and only 1 active community** (`MAX_COMMUNITIES_PER_RESIDENT = 1`).
   - **App Admin** (`admin@opgang.app`) is standalone—not attached to any community or address—can sign in directly without belonging to a community, and can switch across all communities.
   - **Admin View / Resident View Toggle:** Local Admins & App Admins can switch between **Admin View** and **Resident View** on Board, Board Archive, Resources, and Contact Us (`Resident View` hides all admin actions and admin-only removed content).
4. **Private Messaging & Privacy:**
   - No separate inbox/message popup exists. Public and private communication lives directly inside board threads.
   - Replying via the post composer toggles between **All** (`Send`, green circle) and **Only to OP** (`Send`, blue circle — any non-OP replier can post privately **only to the OP**).
   - **Only the original poster (OP)** can reply privately to any public reply (nesting inside `.reply-private-sublist` directly under that reply). Non-OP residents never see a **Reply privately** button on public replies.
   - Inside any private thread (started by a replier via **Only to OP** or started by OP on a public reply), **OP can reply privately to the replier** and **the replier can reply privately back to OP** (`Send Privately`, no public option). **Send Privately** / **Reply privately** buttons are never rendered on a user's own sent messages or replies.
   - Private message headers display **sender identity (`From @username` / DA: `Fra @username`)** with clickable handshake & age (omitting redundant `To @recipient` and manual `Mark read` buttons; unread `New`/`Ny` badges clear automatically when closing the viewed post). They remain visible **only to sender and that receiver**, hidden from Admins and all other neighbors.
5. **No Self-Flagging, No Self-Handshake, Admin-Only Pin:**
   - Residents cannot flag themselves or handshake themselves.
   - Handshakes (`🤝`, enlarged `16px` icon with high-contrast dark green `#15803d` `+`) are max **1 per user per post** (withdrawable only via the user card modal opened by clicking `@username`).
   - Only Local Admins and App Admins can toggle pin status (`📌` icon only; the word `"PINNED"` is never displayed).
6. **Public Static Isolation & Server-Gated Test Seed (`public/` + `/api/test-seed`):**
   - Cloudflare Pages serves **only** the `public/` directory (`pages_build_output_dir = "public"` containing `index.html`, `manifest.json`, and `sw.js`). Repository root files (`wrangler.toml`, `schema.sql`, `seed-test.sql`, `logic.md`, `DEFINITIONS.md`, `README.md`, `AGENTS.md`) are never deployed as public static assets.
   - `public/index.html` contains **zero** hardcoded `APP_ADMIN_EMAILS`, `APP_ADMIN_DOMAINS`, or demo seed data.
   - App Admin status is checked server-side via `GET /api/config?email=...` (returning only a boolean `isAppAdmin` flag) or `user.isAppAdmin`.
   - Demo communities, users, posts, and test admin emails live server-side in `functions/lib/test-seed-data.js` and are served via `GET /api/test-seed` **only** when `APP_ENV` is `test`/`preview`/`staging`; in Production, `/api/test-seed` returns an empty `/* prod */` stub (`Cache-Control: no-store`).

---

## 2. Many-to-Many (`M:N`) Relational Model (`schema.sql` & Client State)

To avoid rigid 1:M bottlenecks as features grow, relationships use explicit junction tables (with compatibility projections preserved on API responses):

| Relationship | Junction Table (`schema.sql`) | Client Mirror (`state`) | Purpose |
| --- | --- | --- | --- |
| Users ↔ Communities | `community_memberships (user_id, complex_id, role, joined_at)` | `state.relations.communityMemberships` | Connects users to communities & roles cleanly (`resident`, `local_admin`, `app_admin`). |
| Communities ↔ Topics | `community_topics (complex_id, topic_id, enabled, added_at)` | `state.relations.communityTopics` | Enables/disables topics per community without relying solely on JSON strings. |
| Posts ↔ Topics | `post_topics (post_id, topic_id, is_primary)` | `state.relations.postTopics` & `post.topics[]` | Allows posts to hold one or more topics cleanly while keeping `post.topic` as primary. |
| Posts ↔ Entrances | `post_audiences (post_id, entrance_address, normalized_address, postal_code)` | `state.relations.postAudiences` & `post.audiences[]` | Empty = visible to everyone in the community (no badge rendered); non-empty = restricted to listed entrance(s) (`Only: <address>`). |
| Posts ↔ Handshakes | `post_handshakes (post_id, from_user_id, target_user_id, created_at)` | `state.handshakes[]` | Records 1 handshake per `(post_id, from_user_id, target_user_id)` with withdrawal support. |
| PMs ↔ Recipients | `private_message_recipients (message_id, recipient_user_id, read_at)` | `state.relations.pmRecipients` | Models private message delivery and per-recipient read state. |
| Posts ↔ Repliers | `post_participants (post_id, user_id, last_replied_at)` | Derived + `state.relations.postParticipants` | Powers the **My Posts** board & archive filter across authored posts, public replies, and private messages. |
| Units ↔ Residents | `user_unit_claims (complex_id, address_key, normalized_unit, user_id, status)` | Derived from `users` + `unitVerifications` | Supports shared multi-resident household verification per `(street, unit)`. |
| Soft Removals | `soft_removals (target_type, target_id, complex_id, reason, removed_by, removed_at, active_removal)` | `status = "removed"` + `archivedUsers` | Guarantees **nothing is ever lost forever**: hides removed posts, replies, and resources from non-admins while keeping Admin recovery/audit. |

---

## 3. Feed Sorting, Filters, Age & Board Archive

- **Flat Chronological Feed (No Topic Grouping Boxes & No Outer Post Borders):**
  - Active posts on **Board** are **not** wrapped in topic group boxes and carry **no slim outer border** (`border: none`). Posts sort strictly chronologically by latest activity (`lastActivityAt || createdAt`, newest first).
  - Each post card's angled-side **`.post-card-header`** (`12px` trapezoid) forms the flush outer top edge of the card (with no leading collapse arrow): line 1 shows **`📌` first if pinned**, the **post title**, and **immediately after the title, the sender (`@username` + handshake pill)**; line 2 starts with the **topic badge**, followed by restricted entrance/status badges, **total visible-only reply count** (combining public replies + private messages visible to the logged-in user without a separate private breakdown), and **age**. If a post was edited, the **`edited`** badge trails the post body text (clickable for Admins to open Revision History). **Post, Profile, Flag, and Send** buttons are perfect 1:1 circles (`border-radius: 50%`; **Post** and **Profile** share identical `48×48` desktop / `44×44` mobile sizing; **Send** stays `"Send"` and switches green → blue when **Only to OP** is selected). **About** lives inside the **Profile** modal (not the brick tab bar). **House / apartment number is mandatory** for residents on signup/wizard/profile, while remaining strictly private and never shown to anyone else.
  - Both post body text (`.post-body`) and reply body text (`.reply-body`) start cleanly on a new line beneath their author/age header.
  - All board content (posts, archive posts, resources, and Contact Us notes) starts **collapsed by default whenever the page is opened** (`resetCollapsedOnPageOpen`); clicking a card header expands/collapses its content.
- **Contact Us Tab (`tab-contact` / `Kontakt os`):**
  - Allows any verified resident to send a general note addressed to **all Local Admins** for their community (`contact_posts` / `contact_replies`).
  - Uses the same post & reply flow (collapsed by default, multi-line `<textarea>` replies grouped by user most recent first, author edit with history, Admin archive/disable/remove/restore) with **no private messages**.
  - Residents see only their own Contact Us notes; Local Admins (in **Admin View**) see all notes for their community.
- **Board & Archive Filters:**
  - Top bar entrance/address dropdown (shown only when a community has 2+ addresses) filters active Board, Board Archive, and **My Posts** views.
  - Filter pill bar renders: **All**, **My Posts** (`Mine opslag` — posts authored by the signed-in user plus posts they replied to publicly or privately), and each enabled **Topic**.
- **Post & Reply Age Formatting (`formatAge`):**
  - `0–59` minutes: displayed in minutes (`0m`–`59m`).
  - `60` minutes through `23h 59m`: displayed in hours (`1h`–`23h` EN / `1t`–`23t` DA).
  - After `23:59` (`>= 24h`): displayed in whole days (`1d`, `2d`, ...).
  - Shown on every post card header, every public reply, and every private message.
  - **Thread Hierarchy & Multi-Line Reply Composer:**
  - **Public replies** (`.reply-user-group`) and **`Only to OP`** post-level private conversations (`.private-convo-group`) live in `.replies-box` under the post root, each **grouped by user and ordered most recent first** (both user groups and items within each group).
  - **Reply-targeted private replies** (`rootReplyId`) nest directly inside `.reply-private-sublist` beneath the specific reply being answered, likewise **grouped by user and ordered most recent first**.
  - Reply composers use multi-line `<textarea>` fields so pressing `Enter` inserts a new line; replies send only when clicking **Send** / **Send Privately**.
  - The post-level reply form (`.post-reply-composer`) is visually separated below `.replies-box` so it is clear replies target the **post**, not the latest reply.
- **Board Archive Tab (`tab-archive`):**
  - Houses all manually archived (`archived`), locked/closed (`disabled`), auto-archived (7+ days inactive, unpinned), and Admin-only **removed (`removed`, hidden from non-admins)** posts using the exact same date-sorted card layout, entrance dropdown, and topic / **My Posts** filters as **Board**. All regular post/reply functions remain disabled (Admins see a **Restore to Board** action on disabled/removed posts).

---

## 4. Brand Icon, Wordmark & Color Palette

- **Geometric Doorway Icon (`appIcon` / `OPG[A]NG` A-Glyph):**
  - Pure **white (`#ffffff`)** straight lines and sharp `miter` square corners on a pure **black (`#000000`)** square background (`rx="0"`).
  - Lower inner doorframe shifted slightly right (`x=25..43`, `y=30..56` inside `0..64`) and a straight horizontal handle line (`M36 44H40`).
  - Rendered **exclusively as the `A` in `OPGANG`** (plus favicon & `manifest.json`), with no extra leading icon next to the wordmark.
- **Wordmark & Trapezoid Roof Header:**
  - All-uppercase chiseled runic `Caesar Dressing` wordmark (`21px` desktop / `18px` mobile, `0.16em` letter spacing) centered cleanly above the community name/entrance selector inside the full-width angled trapezoid **`.roof-header`** (`16px` desktop / `12px` mobile trapezoid) that also holds `+ post` and `Profile` on the right and sits flush as the **roof** directly above the full-width red brick navigation tabs (`.tabs` with `flex: 1 1 auto` bricks filling every row cleanly, even when wrapping to 2 rows). Post card headers (`.post-card-header`) share the angled **`12px` trapezoid** geometry with transparent `<article>` corners revealing `--bg`, while `.post-card-body-wrap` carries the topic tint.
- **Warm Golden Brown Header & Rich Pastel Cards (Single Cohesive Theme):**
  - Soft cream canvas (`#faf6ec`), warm golden-brown brand header (`#a86812`), **red brick** main navigation tabs (`#b44332` bricks on `#e5dcc8` mortar), circular **green** `+ post` (`#16a34a`) and **light pastel blue** `Profile` (`#dbeafe`), slightly enlarged readable overall typography (`15px` body), and rich pastel topic-tinted borderless post cards (`#ecdab3`..`#fbd3b6`..`#cbe6c3`) with **black (`#000000`)** post/author text and readable `20px` handshakes (`#15803d` `+`). Dark Mode has been removed for visual simplicity.
