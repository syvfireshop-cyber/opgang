-- Opgang Test DB Seed Data (opgang-db-test ONLY — never execute on Prod!)
-- Safe to re-run: uses INSERT OR IGNORE on all seeded test communities, users, posts, replies, and resources.

INSERT OR IGNORE INTO complexes (id, invite_code, name, normalized_name, address, normalized_address, postal_code, country, community_type, enabled_topics_json, created_by_email, created_at) VALUES
  ('cx-ocean-90401', 'SANTA-90401', 'Ocean Park Lofts', 'ocean park lofts', '2410 Ocean Park Blvd', '2410 ocean park blvd', '90401', 'US', 'complex', '["general","update","free","favor","amenity","storage","recs"]', 'maya@oceanpark.example', 1765000000000),
  ('cx-strand-2770', 'STRAND-2770', 'Strandvejen Opgang 14', 'strandvejen opgang 14', 'Strandvejen 14', 'strandvejen 14', '2770', 'DK', 'complex', '["general","update","free","favor","amenity"]', 'anders@strand14.example', 1765000000000);

INSERT OR IGNORE INTO complex_addresses (complex_id, address, normalized_address, postal_code, label, is_primary, created_at) VALUES
  ('cx-ocean-90401', '2410 Ocean Park Blvd', '2410 ocean park blvd', '90401', '2410 Ocean Park Blvd', 1, 1765000000000),
  ('cx-ocean-90401', '112 Hill St', '112 hill st', '90401', '112 Hill St', 0, 1765000000000),
  ('cx-strand-2770', 'Strandvejen 14', 'strandvejen 14', '2770', 'Strandvejen 14', 1, 1765000000000);

INSERT OR IGNORE INTO complex_admins (complex_id, identifier, added_by, created_at) VALUES
  ('cx-ocean-90401', 'maya@oceanpark.example', 'maya@oceanpark.example', 1765000000000),
  ('cx-strand-2770', 'anders@strand14.example', 'anders@strand14.example', 1765000000000);

INSERT OR IGNORE INTO users (id, complex_id, username, email, entrance_or_street, unit_number, normalized_unit, unit_status, verified, verify_code, flagged, flag_reason, created_at) VALUES
  ('u-demo-1', 'cx-ocean-90401', 'maya_apt4b', 'maya@oceanpark.example', '2410 Ocean Park Blvd', '4B', '4b', 'verified', 1, '482910', 0, '', 1765000000000),
  ('u-demo-resident', 'cx-ocean-90401', 'sara_resident', 'sara@oceanpark.example', '2410 Ocean Park Blvd', '3A', '3a', 'verified', 1, '314159', 0, '', 1765000000000),
  ('u-demo-verified', 'cx-ocean-90401', 'claire_verified', 'claire@oceanpark.example', '2410 Ocean Park Blvd', '5C', '5c', 'verified', 1, '271828', 0, '', 1765000000000),
  ('u-demo-2', 'cx-ocean-90401', 'liam_2a', 'liam@oceanpark.example', '112 Hill St', '2A', '2a', 'verified', 1, '193847', 0, '', 1765000000000),
  ('u-demo-3', 'cx-ocean-90401', 'carlos_1b', 'carlos@oceanpark.example', '112 Hill St', '1B', '1b', 'verified', 1, '518290', 0, '', 1765000000000),
  ('u-demo-4', 'cx-ocean-90401', 'nora_3c', 'nora@oceanpark.example', '2410 Ocean Park Blvd', '3C', '3c', 'verified', 1, '629104', 0, '', 1765000000000),
  ('u-demo-dk', 'cx-strand-2770', 'anders_3tv', 'anders@strand14.example', 'Strandvejen 14', '3. tv', '3tv', 'verified', 1, '774120', 0, '', 1765000000000),
  ('u-demo-dk-res', 'cx-strand-2770', 'mette_2th', 'mette@strand14.example', 'Strandvejen 14', '2. th', '2th', 'verified', 1, '654321', 0, '', 1765000000000),
  ('u-demo-dk-verified', 'cx-strand-2770', 'kasper_1th', 'kasper@strand14.example', 'Strandvejen 14', '1. th', '1th', 'verified', 1, '112233', 0, '', 1765000000000),
  ('u-demo-dk-3', 'cx-strand-2770', 'freja_st', 'freja@strand14.example', 'Strandvejen 14', 'st. tv', 'sttv', 'verified', 1, '445566', 0, '', 1765000000000),
  ('u-demo-dk-4', 'cx-strand-2770', 'mikkel_1tv', 'mikkel@strand14.example', 'Strandvejen 14', '1. tv', '1tv', 'verified', 1, '778899', 0, '', 1765000000000);

INSERT OR IGNORE INTO posts (id, complex_id, author_id, topic, title, body, entrance_or_street, status, status_reason, pinned, image_url, created_at, last_activity_at) VALUES
  ('p-101', 'cx-ocean-90401', 'u-demo-1', 'update', 'Water shutoff Tuesday 9:00–11:30 AM', 'Plumbers are replacing the main shutoff valve on 2410 Ocean Park Blvd. Fill a kettle ahead of time.', '2410 Ocean Park Blvd', 'active', '', 1, '', 1765800000000, 1765820000000),
  ('p-102', 'cx-ocean-90401', 'u-demo-2', 'free', 'Bosch cordless drill available to borrow', 'Charged with masonry bits if anyone is mounting shelves this weekend.', '112 Hill St', 'active', '', 0, '', 1765740000000, 1765760000000),
  ('p-104', 'cx-ocean-90401', 'u-demo-4', 'favor', 'Plant watering swap while away Oct 18–22', 'Happy to return the favor anytime or watch mail while you travel.', '2410 Ocean Park Blvd', 'active', '', 0, '', 1765780000000, 1765790000000),
  ('p-105', 'cx-ocean-90401', 'u-demo-3', 'amenity', 'Washer #2 coin slot cleared & running smooth', 'Left an extra dryer sheet pack on the folding counter for anyone doing laundry.', '', 'active', '', 0, '', 1765770000000, 1765770000000),
  ('p-106', 'cx-ocean-90401', 'u-demo-verified', 'general', 'Extra moving boxes stacked neatly by East exit', 'About 12 medium U-Haul boxes broken down flat—help yourself before Thursday recycling.', '', 'active', '', 0, '', 1765810000000, 1765815000000),
  ('p-201', 'cx-strand-2770', 'u-demo-dk', 'general', 'Velkommen til Opgang 14', 'Brug tavlen til hurtige beskeder, lån af værktøj og nabohjælp i opgangen.', 'Strandvejen 14', 'active', '', 1, '', 1765760000000, 1765775000000),
  ('p-202', 'cx-strand-2770', 'u-demo-dk-4', 'free', 'Trappestige (3 trin) kan lånes', 'Står i cykelkælderen med mit navn på — bare smid en besked først.', 'Strandvejen 14', 'active', '', 0, '', 1765750000000, 1765750000000),
  ('p-203', 'cx-strand-2770', 'u-demo-dk-3', 'update', 'Vinduespudser kommer torsdag kl. 9–12', 'Husk at lukke altandøre og fjerne krukker fra vindueskarmen på trappesiden.', 'Strandvejen 14', 'active', '', 0, '', 1765795000000, 1765795000000);

INSERT OR IGNORE INTO replies (id, post_id, complex_id, author_id, body, flagged, flag_reason, created_at) VALUES
  ('r-1', 'p-101', 'cx-ocean-90401', 'u-demo-2', 'Thanks for the heads up!', 0, '', 1765818000000),
  ('r-2', 'p-101', 'cx-ocean-90401', 'u-demo-4', 'Appreciate the warning—will fill pitchers tonight.', 0, '', 1765820000000),
  ('r-3', 'p-102', 'cx-ocean-90401', 'u-demo-3', 'Might take you up on that Saturday morning!', 0, '', 1765760000000),
  ('r-4', 'p-104', 'cx-ocean-90401', 'u-demo-verified', 'I am in town those days and glad to water yours!', 0, '', 1765790000000),
  ('r-5', 'p-106', 'cx-ocean-90401', 'u-demo-resident', 'Grabbed 4 for closet storage—thank you!', 0, '', 1765815000000),
  ('r-dk-1', 'p-201', 'cx-strand-2770', 'u-demo-dk-3', 'Dejligt med en rolig tavle til opgangen!', 0, '', 1765775000000);

INSERT OR IGNORE INTO resources (id, complex_id, author_id, category, title, contact_or_note, flagged, flag_reason, created_at) VALUES
  ('res-1', 'cx-ocean-90401', 'u-demo-1', '', '24/7 Emergency Plumbing Dispatch', '(310) 555-0194 — Ref #OP-904', 0, '', 1764000000000),
  ('res-2', 'cx-ocean-90401', 'u-demo-1', '', 'Resident Board Mailbox & Minutes', 'board@oceanpark.example', 0, '', 1764500000000),
  ('res-4', 'cx-ocean-90401', 'u-demo-4', '', 'Santa Monica Bulky Item Pickup', 'Call (310) 458-2223 · 48h advance request', 0, '', 1765200000000),
  ('res-3', 'cx-strand-2770', 'u-demo-dk', '', 'VVS Døgnvagt (Kastrup)', '+45 32 50 11 22', 0, '', 1764000000000),
  ('res-5', 'cx-strand-2770', 'u-demo-dk-3', '', 'Låsesmed & Nødbiksen Amager', '+45 32 55 80 90 (døgnåben)', 0, '', 1765200000000);

INSERT OR IGNORE INTO user_vouches (complex_id, voucher_user_id, target_user_id, created_at) VALUES
  ('cx-ocean-90401', 'u-demo-4', 'u-demo-1', 1765805000000),
  ('cx-ocean-90401', 'u-demo-3', 'u-demo-1', 1765808000000),
  ('cx-ocean-90401', 'u-demo-1', 'u-demo-2', 1765750000000),
  ('cx-ocean-90401', 'u-demo-verified', 'u-demo-4', 1765785000000),
  ('cx-strand-2770', 'u-demo-dk-3', 'u-demo-dk', 1765770000000),
  ('cx-strand-2770', 'u-demo-dk', 'u-demo-dk-3', 1765798000000);

-- Backfill Many-to-Many (M:N) relations cleanly for seeded data
INSERT OR IGNORE INTO community_memberships (complex_id, user_id, role, joined_at)
SELECT u.complex_id, u.id,
  CASE WHEN EXISTS (SELECT 1 FROM complex_admins ca WHERE ca.complex_id = u.complex_id AND LOWER(ca.identifier) = LOWER(u.email)) THEN 'local_admin' ELSE 'resident' END,
  u.created_at
FROM users u WHERE u.complex_id != '';

INSERT OR IGNORE INTO post_topics (post_id, topic_id, is_primary, created_at)
SELECT id, topic, 1, created_at FROM posts;

INSERT OR IGNORE INTO post_audiences (post_id, complex_id, entrance_address, normalized_address)
SELECT id, complex_id, entrance_or_street, LOWER(TRIM(entrance_or_street))
FROM posts WHERE TRIM(COALESCE(entrance_or_street, '')) != '';

INSERT OR IGNORE INTO post_participants (post_id, user_id, last_replied_at, reply_count)
SELECT post_id, author_id, MAX(created_at), COUNT(*) FROM replies GROUP BY post_id, author_id;

INSERT OR IGNORE INTO user_unit_claims (complex_id, normalized_address, normalized_unit, user_id, status, updated_at)
SELECT complex_id, LOWER(TRIM(entrance_or_street)), normalized_unit, id, unit_status, created_at
FROM users WHERE TRIM(COALESCE(normalized_unit, '')) != '';
