# Opgang — Core Logic, Data Relations & Design System

This file is the authoritative specification for **Opgang**'s business rules, access invariants, many-to-many relational model, thread/archive behavior, and visual tokens. Keep this document (and `DEFINITIONS.md`) updated whenever logic changes, and **never alter locked invariants without explicit approval**.

---

## 1. Locked Invariants (Never Change Silently)

1. **Admin-Only Content Deletion & Archiving:**
   - Regular **Residents** (including post/reply/resource authors) can **never** delete posts, replies, or resources, nor disable/archive posts.
   - Only **Local Admins** and **App Admins** can remove replies/resources, disable/archive posts, or delete flagged resident accounts.
   - When an Admin disables a post, it moves to **Board Archive** (`status = "archived"`), never hard-deleted.
   - Self-deletion (**Moved Out / Delete Account**) is limited to the resident's own account (releasing their email and private unit number; a sole Local Admin must assign another Local Admin first) and automatically disables all of that account's posts.
2. **Post Modification & Admin-Only Revision History:**
   - Post authors can modify their own posts (`Edit Post`); every edit preserves prior title/body snapshots in `post_revisions` (`post.history`).
   - Non-admin residents see only a plain `edited` label; **only Local Admins and App Admins** can open Revision History (`openHistoryModal`) to view previous versions.
3. **Single Community Attachment (Rule Enforced Over M:N Schema):**
   - Although membership is modeled cleanly via an `M:N` table (`community_memberships`), non-App-Admin users may belong to **at most 1 active community** (`MAX_COMMUNITIES_PER_RESIDENT = 1`). Only **App Admins** can access and switch across all communities.
4. **Private Messaging & Privacy:**
   - No separate inbox/message popup exists. Public and private communication lives directly inside board threads.
   - Replying via the post composer toggles between **All** (`Send`, green) and **Only to OP** (`Send Privately`, blue — targets the post creator only).
   - Replying via an inline reply button targets **that specific reply author** and nests inside `.reply-private-sublist` directly under that reply.
   - **Private messages can only be answered privately** (`Send Privately`, no public option).
   - Private message headers show **only the recipient** (`To @username` / DA: `Til @username`) with no lock icon or long sender/receiver notice, and remain strictly visible **only to sender and that receiver** (hidden from Admins and all other neighbors).
5. **No Self-Flagging, No Self-Handshake, Admin-Only Pin:**
   - Residents cannot flag themselves or handshake themselves.
   - Handshakes (`🤝`) are max **1 per user per post** (withdrawable only via the user card modal opened by clicking `@username`).
   - Only Local Admins and App Admins can toggle pin status (`📌` icon only; the word `"PINNED"` is never displayed).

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
| Posts ↔ Repliers | `post_participants (post_id, user_id, last_replied_at)` | Derived + `state.relations.postParticipants` | Powers the **My Replies** board & archive filter across both public replies and private messages. |
| Units ↔ Residents | `user_unit_claims (complex_id, address_key, normalized_unit, user_id, status)` | Derived from `users` + `unitVerifications` | Supports shared multi-resident household verification per `(street, unit)`. |

---

## 3. Feed Sorting, Filters, Age & Board Archive

- **Flat Chronological Feed (No Topic Grouping Boxes):**
  - Active posts on **Board** are **not** wrapped in topic group boxes. Posts sort strictly chronologically by latest activity (`lastActivityAt || createdAt`, newest first).
  - Each post card displays its own topic tag inside its angled-side **post card header**, and uses a faded topic-tinted card surface with **black (`#000000`) text**.
  - All posts start **collapsed by default**; clicking a post card header expands/collapses its body, attachments, actions, replies, and reply composer.
- **Board & Archive Filters:**
  - Top bar entrance/address dropdown (shown only when a community has 2+ addresses) filters active Board, Board Archive, and My Replies views.
  - Filter pill bar renders: **All**, **My Replies** (posts where the signed-in user sent at least one public reply or private message), and each enabled **Topic**.
- **Post & Reply Age Formatting (`formatAge`):**
  - Within the first 24 hours: displayed in hours (`0h`–`23h` EN / `0t`–`23t` DA).
  - After 24 hours (≥ 24h): displayed in whole days (`1d`, `2d`, ...).
  - Shown on every post card header, every public reply, and every private message.
- **Thread Hierarchy & Separated Composer:**
  - **Public replies** and **`Only to OP`** post-level private messages live in `.replies-box` under the post root.
  - **Reply-targeted private replies** (`rootReplyId`) nest directly inside `.reply-private-sublist` beneath the specific reply being answered.
  - The post-level reply form (`.post-reply-composer`) is visually separated below `.replies-box` so it is clear replies target the **post**, not the latest reply.
- **Board Archive Tab (`tab-archive`):**
  - Houses all manually archived, disabled, and auto-archived (7+ days inactive, unpinned) posts using the exact same date-sorted card layout, entrance dropdown, and topic / My Replies filters as **Board**, with **all interactive functions disabled** (read-only).

---

## 4. Brand Icon, Wordmark & Color Palette

- **Geometric Doorway Icon (`appIcon` / `OPG[A]NG` A-Glyph):**
  - Pure **white (`#ffffff`)** straight lines and sharp `miter` square corners on a pure **black (`#000000`)** square background (`rx="0"`).
  - Lower inner doorframe (`y=30..56` inside `0..64`) and a short lever handle line with a slight downward curve (`M34 44 H37 Q38.5 44 38.5 46`) instead of a dot.
  - Rendered **exclusively as the `A` in `OPGANG`** (plus favicon & `manifest.json`), with no extra leading icon next to the wordmark.
- **Wordmark & Trapezoid Angle Consistency:**
  - All-uppercase chiseled runic `Caesar Dressing` wordmark colored **bright green** (`#16a34a` Default / `#4ade80` Dark Mode).
  - Both the top header brand card (`.brand-merged`) and every post card header (`.post-card-header`) share a unified **`8px` angled trapezoid** (`clip-path: polygon(8px 0%, calc(100% - 8px) 0%, 100% 100%, 0% 100%)`), halfway between compact `4px` badges and wide headers.
- **Cohesive Faded Pastel & Warm Earth Palette (Default Mode):**
  - Soft cream canvas (`#faf6ec`), faded warm-gold brand card (`#efe3c4`), **green** `+ post` (`#16a34a`), **light pastel blue** `Profile` (`#dbeafe`), and faded pastel topic-tinted post cards (`#f4ebd6`..`#fbdcc4`..`#dcecd8`) with **black (`#000000`)** post font for crisp legibility.
- **Dark Mode:** Inverts canvas (`#0e1116`), cards, and typography while keeping cohesive high contrast and the angled header geometry.
