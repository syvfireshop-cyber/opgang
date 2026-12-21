-- Opgang Multi-Complex SQLite Schema (Cloudflare D1)
-- Enforces single-instance uniqueness per opgang / street address / complex name + postal code.

CREATE TABLE IF NOT EXISTS complexes (
  id TEXT PRIMARY KEY,
  invite_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  address TEXT NOT NULL,
  normalized_address TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'US',
  community_type TEXT NOT NULL DEFAULT 'complex',
  enabled_topics_json TEXT NOT NULL DEFAULT '["general","update","free","favor","amenity"]',
  created_by_email TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_complexes_unique_address
  ON complexes (normalized_address, postal_code);

CREATE UNIQUE INDEX IF NOT EXISTS idx_complexes_unique_name
  ON complexes (normalized_name, postal_code);

CREATE TABLE IF NOT EXISTS complex_addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  complex_id TEXT NOT NULL,
  address TEXT NOT NULL,
  normalized_address TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  UNIQUE(normalized_address, postal_code),
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS complex_admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  complex_id TEXT NOT NULL,
  identifier TEXT NOT NULL,
  added_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(complex_id, identifier),
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  username TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  entrance_or_street TEXT NOT NULL DEFAULT '',
  unit_number TEXT NOT NULL DEFAULT '',
  normalized_unit TEXT NOT NULL DEFAULT '',
  unit_status TEXT NOT NULL DEFAULT 'none',
  verified INTEGER NOT NULL DEFAULT 0,
  verify_code TEXT DEFAULT '',
  flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS unit_verifications (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  street TEXT NOT NULL DEFAULT '',
  unit_number TEXT NOT NULL,
  normalized_unit TEXT NOT NULL,
  applicant_user_id TEXT NOT NULL,
  notified_user_ids_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending_resident',
  reason TEXT NOT NULL DEFAULT '',
  resolved_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE,
  FOREIGN KEY (applicant_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  entrance_or_street TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  status_reason TEXT DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  image_url TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  last_activity_at INTEGER NOT NULL,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS post_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL,
  complex_id TEXT NOT NULL,
  prev_title TEXT NOT NULL,
  prev_body TEXT NOT NULL,
  edited_at INTEGER NOT NULL,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  complex_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  body TEXT NOT NULL,
  flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS resources (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  author_id TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  contact_or_note TEXT NOT NULL,
  flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_vouches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  complex_id TEXT NOT NULL,
  voucher_user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(voucher_user_id, target_user_id),
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE,
  FOREIGN KEY (voucher_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS private_messages (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  post_id TEXT NOT NULL DEFAULT '',
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  context_title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  read_at INTEGER,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE,
  FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sign_in_logs (
  id TEXT PRIMARY KEY,
  complex_id TEXT,
  email TEXT NOT NULL,
  event TEXT NOT NULL,
  ip_country TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS email_notifications (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'COMPLEX',
  subject TEXT NOT NULL,
  recipient_emails_json TEXT NOT NULL DEFAULT '[]',
  recipient_count INTEGER NOT NULL DEFAULT 0,
  delivery_status TEXT NOT NULL DEFAULT 'queued',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

-- Many-to-Many (M:N) Junction Tables (relational backbone across users, communities, topics, posts, audiences & replies)
CREATE TABLE IF NOT EXISTS community_memberships (
  complex_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'resident',
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (complex_id, user_id),
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_topics (
  complex_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (complex_id, topic_id),
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS post_topics (
  post_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, topic_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS post_audiences (
  post_id TEXT NOT NULL,
  complex_id TEXT NOT NULL,
  entrance_address TEXT NOT NULL,
  normalized_address TEXT NOT NULL,
  PRIMARY KEY (post_id, normalized_address),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS post_handshakes (
  post_id TEXT NOT NULL,
  from_user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, from_user_id, target_user_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS private_message_recipients (
  message_id TEXT NOT NULL,
  recipient_user_id TEXT NOT NULL,
  root_reply_id TEXT NOT NULL DEFAULT '',
  read_at INTEGER,
  PRIMARY KEY (message_id, recipient_user_id),
  FOREIGN KEY (message_id) REFERENCES private_messages(id) ON DELETE CASCADE,
  FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS post_participants (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  last_replied_at INTEGER NOT NULL,
  reply_count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_unit_claims (
  complex_id TEXT NOT NULL,
  normalized_address TEXT NOT NULL DEFAULT '',
  normalized_unit TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'verified',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (complex_id, normalized_address, normalized_unit, user_id),
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_complex_addresses_complex
  ON complex_addresses (complex_id, is_primary DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_users_complex_unit
  ON users (complex_id, normalized_unit);
CREATE INDEX IF NOT EXISTS idx_unit_verifications_status
  ON unit_verifications (complex_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_complex_pinned_activity
  ON posts (complex_id, pinned DESC, last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_replies_complex_post
  ON replies (complex_id, post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_revisions_post
  ON post_revisions (post_id, edited_at DESC);
CREATE INDEX IF NOT EXISTS idx_signin_logs_created
  ON sign_in_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_notifications_complex
  ON email_notifications (complex_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_vouches_target
  ON user_vouches (complex_id, target_user_id);
CREATE INDEX IF NOT EXISTS idx_private_messages_participants
  ON private_messages (complex_id, from_user_id, to_user_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_private_messages_post
  ON private_messages (complex_id, post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_community_memberships_user
  ON community_memberships (user_id, complex_id);
CREATE INDEX IF NOT EXISTS idx_post_topics_topic
  ON post_topics (topic_id, post_id);
CREATE INDEX IF NOT EXISTS idx_post_audiences_addr
  ON post_audiences (complex_id, normalized_address);
CREATE INDEX IF NOT EXISTS idx_post_participants_user
  ON post_participants (user_id, last_replied_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_handshakes_target
  ON post_handshakes (target_user_id, post_id);

-- Soft-removal audit log so removed posts, replies, resources, and closed user records are never lost forever.
-- Non-admin users never see active_removal = 1 rows; Local Admins & App Admins can inspect & restore them.
CREATE TABLE IF NOT EXISTS soft_removals (
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  complex_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  removed_by TEXT NOT NULL DEFAULT '',
  removed_at INTEGER NOT NULL,
  restored_by TEXT NOT NULL DEFAULT '',
  restored_at INTEGER,
  active_removal INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_soft_removals_complex
  ON soft_removals (complex_id, target_type, active_removal);

-- Contact Us notes addressed to all Local Admins of a community (post + reply logic, no private messages)
CREATE TABLE IF NOT EXISTS contact_posts (
  id TEXT PRIMARY KEY,
  complex_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  status_reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  last_activity_at INTEGER NOT NULL,
  FOREIGN KEY (complex_id) REFERENCES complexes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS contact_replies (
  id TEXT PRIMARY KEY,
  contact_post_id TEXT NOT NULL,
  complex_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (contact_post_id) REFERENCES contact_posts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_contact_posts_complex_activity
  ON contact_posts (complex_id, last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_replies_post
  ON contact_replies (contact_post_id, created_at DESC);
