-- Opgang Test DB Seed Data (opgang-db-test ONLY — NEVER execute on Prod!)
-- Cleans up stale test rows and seeds 2 structured communities:
--   1) Strandvejen Opgang 14 (1 address): 2 Local Admins + 2 Residents
--   2) Ocean Park Lofts (3 addresses):    2 Local Admins + 6 Residents (2 per address)
--   + Standalone App Admin (admin@opgang.app, not tied to any community or address)

DELETE FROM contact_replies;
DELETE FROM contact_posts;
DELETE FROM soft_removals;
DELETE FROM private_message_recipients;
DELETE FROM private_messages;
DELETE FROM post_handshakes;
DELETE FROM post_participants;
DELETE FROM post_audiences;
DELETE FROM post_topics;
DELETE FROM post_revisions;
DELETE FROM replies;
DELETE FROM resources;
DELETE FROM posts;
DELETE FROM user_vouches;
DELETE FROM user_unit_claims;
DELETE FROM unit_verifications;
DELETE FROM community_memberships;
DELETE FROM community_topics;
DELETE FROM complex_admins;
DELETE FROM complex_addresses;
DELETE FROM users;
DELETE FROM complexes;

-- 1. Communities (1 with 1 address, 1 with 3 addresses)
INSERT INTO complexes (id, invite_code, name, normalized_name, address, normalized_address, postal_code, country, community_type, enabled_topics_json, created_by_email, created_at) VALUES
  ('cx-ocean-90401', 'SANTA-90401', 'Ocean Park Lofts', 'ocean park lofts', '2410 Ocean Park Blvd', '2410 ocean park blvd', '90401', 'US', 'complex', '["general","update","free","favor","amenity","storage","recs"]', 'maya@oceanpark.example', 1765000000000),
  ('cx-strand-2770', 'STRAND-2770', 'Strandvejen Opgang 14', 'strandvejen opgang 14', 'Strandvejen 14', 'strandvejen 14', '2770', 'DK', 'single_building', '["general","update","free","favor","amenity"]', 'anders@strand14.example', 1765000000000);

INSERT INTO complex_addresses (complex_id, address, normalized_address, postal_code, label, is_primary, created_at) VALUES
  ('cx-ocean-90401', '2410 Ocean Park Blvd', '2410 ocean park blvd', '90401', '2410 Ocean Park Blvd', 1, 1765000000000),
  ('cx-ocean-90401', '112 Hill St', '112 hill st', '90401', '112 Hill St', 0, 1765000000000),
  ('cx-ocean-90401', '88 Cedar Ln', '88 cedar ln', '90401', '88 Cedar Ln', 0, 1765000000000),
  ('cx-strand-2770', 'Strandvejen 14', 'strandvejen 14', '2770', 'Strandvejen 14', 1, 1765000000000);

-- 2 Local Admins per community
INSERT INTO complex_admins (complex_id, identifier, added_by, created_at) VALUES
  ('cx-ocean-90401', 'maya@oceanpark.example', 'maya@oceanpark.example', 1765000000000),
  ('cx-ocean-90401', 'david@oceanpark.example', 'maya@oceanpark.example', 1765000000000),
  ('cx-strand-2770', 'anders@strand14.example', 'anders@strand14.example', 1765000000000),
  ('cx-strand-2770', 'freja@strand14.example', 'anders@strand14.example', 1765000000000);

-- Users: every resident/local admin belongs to 1 and only 1 community (App Admin admin@opgang.app is standalone)
INSERT INTO users (id, complex_id, username, email, entrance_or_street, unit_number, normalized_unit, unit_status, verified, verify_code, flagged, flag_reason, created_at) VALUES
  -- Ocean Park Lofts (3 addresses): 2 Local Admins + 2 Residents per address
  ('u-demo-1', 'cx-ocean-90401', 'maya_apt4b', 'maya@oceanpark.example', '2410 Ocean Park Blvd', '4B', '4b', 'verified', 1, '482910', 0, '', 1765000000000),
  ('u-demo-admin2', 'cx-ocean-90401', 'david_admin', 'david@oceanpark.example', '112 Hill St', '2C', '2c', 'verified', 1, '482911', 0, '', 1765000000000),
  ('u-demo-resident', 'cx-ocean-90401', 'sara_resident', 'sara@oceanpark.example', '2410 Ocean Park Blvd', '3A', '3a', 'verified', 1, '314159', 0, '', 1765000000000),
  ('u-demo-verified', 'cx-ocean-90401', 'claire_verified', 'claire@oceanpark.example', '2410 Ocean Park Blvd', '5C', '5c', 'verified', 1, '271828', 0, '', 1765000000000),
  ('u-demo-2', 'cx-ocean-90401', 'liam_2a', 'liam@oceanpark.example', '112 Hill St', '2A', '2a', 'verified', 1, '193847', 1, 'Repeatedly listed commercial promo links in Free & Borrow', 1765000000000),
  ('u-demo-3', 'cx-ocean-90401', 'carlos_1b', 'carlos@oceanpark.example', '112 Hill St', '1B', '1b', 'verified', 1, '518290', 0, '', 1765000000000),
  ('u-demo-4', 'cx-ocean-90401', 'nora_3c', 'nora@oceanpark.example', '88 Cedar Ln', '3C', '3c', 'verified', 1, '629104', 0, '', 1765000000000),
  ('u-demo-5', 'cx-ocean-90401', 'emil_88', 'emil@oceanpark.example', '88 Cedar Ln', '1A', '1a', 'verified', 1, '629105', 0, '', 1765000000000),
  -- Strandvejen Opgang 14 (1 address): 2 Local Admins + 2 Residents
  ('u-demo-dk', 'cx-strand-2770', 'anders_3tv', 'anders@strand14.example', 'Strandvejen 14', '3. tv', '3tv', 'verified', 1, '774120', 0, '', 1765000000000),
  ('u-demo-dk-3', 'cx-strand-2770', 'freja_st', 'freja@strand14.example', 'Strandvejen 14', 'st. tv', 'sttv', 'verified', 1, '445566', 0, '', 1765000000000),
  ('u-demo-dk-res', 'cx-strand-2770', 'mette_2th', 'mette@strand14.example', 'Strandvejen 14', '2. th', '2th', 'verified', 1, '654321', 0, '', 1765000000000),
  ('u-demo-dk-verified', 'cx-strand-2770', 'kasper_1th', 'kasper@strand14.example', 'Strandvejen 14', '1. th', '1th', 'verified', 1, '112233', 0, '', 1765000000000);

-- Posts covering active, pinned, edited, entrance-scoped, archived, disabled, and removed statuses
INSERT INTO posts (id, complex_id, author_id, topic, title, body, entrance_or_street, status, status_reason, pinned, image_url, created_at, last_activity_at) VALUES
  ('p-101', 'cx-ocean-90401', 'u-demo-1', 'update', 'Water shutoff Tuesday 9:00–11:30 AM', 'Plumbers are replacing the main shutoff valve on 2410 Ocean Park Blvd.\nFill a kettle ahead of time.', '2410 Ocean Park Blvd', 'active', '', 1, '', 1765800000000, 1765820000000),
  ('p-102', 'cx-ocean-90401', 'u-demo-2', 'free', 'Bosch cordless drill available to borrow', 'Charged with masonry bits if anyone is mounting shelves this weekend.', '112 Hill St', 'active', '', 0, '', 1765740000000, 1765760000000),
  ('p-104', 'cx-ocean-90401', 'u-demo-4', 'favor', 'Plant watering swap while away Oct 18–22', 'Happy to return the favor anytime or watch mail while you travel.', '88 Cedar Ln', 'active', '', 0, '', 1765780000000, 1765790000000),
  ('p-105', 'cx-ocean-90401', 'u-demo-3', 'amenity', 'Washer #2 coin slot cleared & running smooth', 'Left an extra dryer sheet pack on the folding counter for anyone doing laundry.', '', 'active', '', 0, '', 1765770000000, 1765770000000),
  ('p-106', 'cx-ocean-90401', 'u-demo-verified', 'general', 'Extra moving boxes stacked neatly by East exit', 'About 12 medium U-Haul boxes broken down flat—help yourself before Thursday recycling.', '', 'active', '', 0, '', 1765810000000, 1765815000000),
  ('p-108', 'cx-ocean-90401', 'u-demo-resident', 'general', 'Found navy umbrella in 2410 lobby', 'Left it on the mail shelf hook for pickup.', '2410 Ocean Park Blvd', 'archived', '', 0, '', 1764900000000, 1764950000000),
  ('p-109', 'cx-ocean-90401', 'u-demo-2', 'amenity', 'Hallway heater schedule (locked thread)', 'Sharing notes before the seasonal timer adjustment.', '', 'disabled', 'Thread locked by admin pending maintenance review.', 0, '', 1765600000000, 1765610000000),
  ('p-110', 'cx-ocean-90401', 'u-demo-2', 'general', 'Commercial flyer promo (Admin-only removed)', 'Off-topic third-party promo removed from residents.', '', 'removed', 'Off-topic commercial solicitation (removed by @maya_apt4b).', 0, '', 1765620000000, 1765620000000),
  ('p-201', 'cx-strand-2770', 'u-demo-dk', 'general', 'Velkommen til Opgang 14', 'Brug tavlen til hurtige beskeder, lån af værktøj og nabohjælp i opgangen.', 'Strandvejen 14', 'active', '', 1, '', 1765760000000, 1765775000000),
  ('p-202', 'cx-strand-2770', 'u-demo-dk-verified', 'free', 'Trappestige (3 trin) kan lånes', 'Står i cykelkælderen med mit navn på — bare smid en besked først.', 'Strandvejen 14', 'active', '', 0, '', 1765750000000, 1765750000000),
  ('p-203', 'cx-strand-2770', 'u-demo-dk-3', 'update', 'Vinduespudser kommer torsdag kl. 9–12', 'Husk at lukke altandøre og fjerne krukker fra vindueskarmen på trappesiden.', 'Strandvejen 14', 'active', '', 0, '', 1765795000000, 1765795000000),
  ('p-204', 'cx-strand-2770', 'u-demo-dk-res', 'amenity', 'Vaskekælder tidsplan (låst tråd)', 'Forslag om nye tider i weekenden.', 'Strandvejen 14', 'disabled', 'Tråd låst af lokal admin efter vedtagelse.', 0, '', 1765640000000, 1765645000000);

INSERT INTO post_revisions (post_id, complex_id, prev_title, prev_body, edited_at) VALUES
  ('p-101', 'cx-ocean-90401', 'Water shutoff Tuesday morning', 'Plumbers are replacing the main shutoff valve on 2410 Ocean Park Blvd.', 1765804000000);

INSERT INTO replies (id, post_id, complex_id, author_id, body, flagged, flag_reason, created_at) VALUES
  ('r-1', 'p-101', 'cx-ocean-90401', 'u-demo-2', 'Thanks for the heads up!', 0, '', 1765818000000),
  ('r-2', 'p-101', 'cx-ocean-90401', 'u-demo-4', 'Appreciate the warning—will fill pitchers tonight.', 0, '', 1765820000000),
  ('r-3', 'p-102', 'cx-ocean-90401', 'u-demo-3', 'Might take you up on that Saturday morning!', 0, '', 1765760000000),
  ('r-4', 'p-104', 'cx-ocean-90401', 'u-demo-5', 'I am in town those days and glad to water yours!', 0, '', 1765790000000),
  ('r-5', 'p-106', 'cx-ocean-90401', 'u-demo-resident', 'Grabbed 4 for closet storage—thank you!', 0, '', 1765815000000),
  ('r-dk-1', 'p-201', 'cx-strand-2770', 'u-demo-dk-res', 'Dejligt med en rolig tavle til opgangen!', 0, '', 1765775000000);

INSERT INTO resources (id, complex_id, author_id, category, title, contact_or_note, flagged, flag_reason, created_at) VALUES
  ('res-1', 'cx-ocean-90401', 'u-demo-1', '', '24/7 Emergency Plumbing Dispatch', '(310) 555-0194 — Ref #OP-904', 0, '', 1764000000000),
  ('res-2', 'cx-ocean-90401', 'u-demo-admin2', '', 'Resident Board Mailbox & Minutes', 'board@oceanpark.example', 0, '', 1764500000000),
  ('res-4', 'cx-ocean-90401', 'u-demo-4', '', 'Santa Monica Bulky Item Pickup', 'Call (310) 458-2223 · 48h advance request', 0, '', 1765200000000),
  ('res-7', 'cx-ocean-90401', 'u-demo-2', '', 'Outdated towing line (removed sample)', '(310) 555-0000', 0, '', 1765100000000),
  ('res-3', 'cx-strand-2770', 'u-demo-dk', '', 'VVS Døgnvagt (Kastrup)', '+45 32 50 11 22', 0, '', 1764000000000),
  ('res-5', 'cx-strand-2770', 'u-demo-dk-3', '', 'Låsesmed & Nødbiksen Amager', '+45 32 55 80 90 (døgnåben)', 0, '', 1765200000000);

INSERT INTO contact_posts (id, complex_id, author_id, title, body, status, status_reason, created_at, last_activity_at) VALUES
  ('cp-101', 'cx-ocean-90401', 'u-demo-resident', 'Porch light flickering at 2410 entrance', 'The motion sensor light above the main steps flickers after dusk. Could local admins check with maintenance?', 'active', '', 1765780000000, 1765792000000),
  ('cp-201', 'cx-strand-2770', 'u-demo-dk-res', 'Hoveddør lukker trægt', 'Dørpumpen ved Strandvejen 14 smækker lidt hårdt i blæsevejr.', 'active', '', 1765770000000, 1765785000000);

INSERT INTO contact_replies (id, contact_post_id, complex_id, author_id, body, created_at) VALUES
  ('cr-101', 'cp-101', 'cx-ocean-90401', 'u-demo-1', 'Logged with the electrician for Wednesday morning—thanks for letting us know!', 1765792000000),
  ('cr-201', 'cp-201', 'cx-strand-2770', 'u-demo-dk', 'Tak Mette — Freja og jeg justerer dørpumpen i weekenden.', 1765785000000);

INSERT INTO private_messages (id, complex_id, post_id, from_user_id, to_user_id, context_title, body, read_at, created_at) VALUES
  ('pm-seed-1', 'cx-ocean-90401', 'p-101', 'u-demo-resident', 'u-demo-1', 'Water shutoff Tuesday 9:00–11:30 AM', 'Hi Maya, will the basement laundry taps also be off during those hours?', NULL, 1765821000000),
  ('pm-seed-2', 'cx-ocean-90401', 'p-102', 'u-demo-verified', 'u-demo-2', 'Bosch cordless drill available to borrow', 'Hey Liam! Can I swing by around 4 PM?', 1765765000000, 1765764000000),
  ('pm-seed-dk-1', 'cx-strand-2770', 'p-202', 'u-demo-dk-res', 'u-demo-dk-verified', 'Trappestige (3 trin) kan lånes', 'Hej Kasper, må jeg låne stigen i morgen eftermiddag?', NULL, 1765752000000);

INSERT INTO soft_removals (target_type, target_id, complex_id, reason, removed_by, removed_at, active_removal) VALUES
  ('post', 'p-110', 'cx-ocean-90401', 'Off-topic commercial solicitation (removed by @maya_apt4b).', 'maya@oceanpark.example', 1765625000000, 1),
  ('resource', 'res-7', 'cx-ocean-90401', 'Outdated number', 'maya@oceanpark.example', 1765505000000, 1);

INSERT INTO user_vouches (complex_id, voucher_user_id, target_user_id, created_at) VALUES
  ('cx-ocean-90401', 'u-demo-4', 'u-demo-1', 1765805000000),
  ('cx-ocean-90401', 'u-demo-3', 'u-demo-1', 1765808000000),
  ('cx-ocean-90401', 'u-demo-1', 'u-demo-2', 1765750000000),
  ('cx-ocean-90401', 'u-demo-verified', 'u-demo-4', 1765785000000),
  ('cx-strand-2770', 'u-demo-dk-3', 'u-demo-dk', 1765770000000),
  ('cx-strand-2770', 'u-demo-dk', 'u-demo-dk-3', 1765798000000);

-- Populate Many-to-Many (M:N) junction tables
INSERT OR IGNORE INTO community_memberships (complex_id, user_id, role, joined_at)
SELECT u.complex_id, u.id,
  CASE WHEN EXISTS (SELECT 1 FROM complex_admins ca WHERE ca.complex_id = u.complex_id AND LOWER(ca.identifier) = LOWER(u.email)) THEN 'local_admin' ELSE 'resident' END,
  u.created_at
FROM users u WHERE u.complex_id != '';

INSERT OR IGNORE INTO community_topics (complex_id, topic_id, enabled, added_at) VALUES
  ('cx-ocean-90401', 'general', 1, 1765000000000),
  ('cx-ocean-90401', 'update', 1, 1765000000000),
  ('cx-ocean-90401', 'free', 1, 1765000000000),
  ('cx-ocean-90401', 'favor', 1, 1765000000000),
  ('cx-ocean-90401', 'amenity', 1, 1765000000000),
  ('cx-ocean-90401', 'storage', 1, 1765000000000),
  ('cx-ocean-90401', 'recs', 1, 1765000000000),
  ('cx-strand-2770', 'general', 1, 1765000000000),
  ('cx-strand-2770', 'update', 1, 1765000000000),
  ('cx-strand-2770', 'free', 1, 1765000000000),
  ('cx-strand-2770', 'favor', 1, 1765000000000),
  ('cx-strand-2770', 'amenity', 1, 1765000000000);

INSERT OR IGNORE INTO post_topics (post_id, topic_id, is_primary, created_at)
SELECT id, topic, 1, created_at FROM posts;

INSERT OR IGNORE INTO post_audiences (post_id, complex_id, entrance_address, normalized_address)
SELECT id, complex_id, entrance_or_street, LOWER(TRIM(entrance_or_street))
FROM posts WHERE TRIM(COALESCE(entrance_or_street, '')) != '';

INSERT OR IGNORE INTO post_participants (post_id, user_id, last_replied_at, reply_count)
SELECT post_id, author_id, MAX(created_at), COUNT(*) FROM replies GROUP BY post_id, author_id;

INSERT OR IGNORE INTO post_participants (post_id, user_id, last_replied_at, reply_count)
SELECT post_id, from_user_id, MAX(created_at), COUNT(*) FROM private_messages WHERE TRIM(COALESCE(post_id, '')) != '' GROUP BY post_id, from_user_id;

INSERT OR IGNORE INTO private_message_recipients (message_id, recipient_user_id, read_at)
SELECT id, to_user_id, read_at FROM private_messages;

INSERT OR IGNORE INTO post_handshakes (post_id, from_user_id, target_user_id, created_at) VALUES
  ('p-101', 'u-demo-4', 'u-demo-1', 1765805000000),
  ('p-101', 'u-demo-3', 'u-demo-1', 1765808000000),
  ('p-102', 'u-demo-1', 'u-demo-2', 1765750000000),
  ('p-104', 'u-demo-verified', 'u-demo-4', 1765785000000),
  ('p-201', 'u-demo-dk-3', 'u-demo-dk', 1765770000000),
  ('p-203', 'u-demo-dk', 'u-demo-dk-3', 1765798000000);

INSERT OR IGNORE INTO user_unit_claims (complex_id, normalized_address, normalized_unit, user_id, status, updated_at)
SELECT complex_id, LOWER(TRIM(entrance_or_street)), normalized_unit, id, unit_status, created_at
FROM users WHERE TRIM(COALESCE(normalized_unit, '')) != '';
