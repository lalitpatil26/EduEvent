-- ============================================================
-- Student Event Management Portal - Seed Data
-- Run AFTER schema.sql and after creating at least one user
-- via Supabase Auth (to get a valid UUID for organizer_id)
-- ============================================================

-- Configure the allowed email domain for the trigger
ALTER DATABASE postgres SET app.allowed_email_domain = 'college.edu';

-- ─── Venues ──────────────────────────────────────────────────
INSERT INTO public.venues (id, name, address, capacity) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'Main Auditorium', 'Block A, Ground Floor', 500),
  ('a1000000-0000-0000-0000-000000000002', 'Seminar Hall 1', 'Block B, First Floor', 100),
  ('a1000000-0000-0000-0000-000000000003', 'Seminar Hall 2', 'Block C, Second Floor', 80),
  ('a1000000-0000-0000-0000-000000000004', 'Open Air Theatre', 'Campus Ground', 800),
  ('a1000000-0000-0000-0000-000000000005', 'Computer Lab 3', 'Block D, Third Floor', 40)
ON CONFLICT DO NOTHING;

-- ─── Clubs ───────────────────────────────────────────────────
-- Note: organizer_id can be set after creating real organizer users
INSERT INTO public.clubs (id, name, description, logo_url) VALUES
  ('b1000000-0000-0000-0000-000000000001', 'Tech Nexus', 'The official coding and technology club of the college.', NULL),
  ('b1000000-0000-0000-0000-000000000002', 'Cultural Council', 'Organizes all cultural and arts events on campus.', NULL),
  ('b1000000-0000-0000-0000-000000000003', 'Sports Committee', 'Manages all sports and fitness-related activities.', NULL),
  ('b1000000-0000-0000-0000-000000000004', 'Entrepreneurship Cell', 'Fosters startup culture and entrepreneurial thinking.', NULL),
  ('b1000000-0000-0000-0000-000000000005', 'Literary Society', 'Debates, quizzes, creative writing and book clubs.', NULL)
ON CONFLICT DO NOTHING;

-- ─── Sample Events (set organizer_id to a real user UUID after first signup) ──
-- Uncomment and replace 'YOUR-ORGANIZER-UUID' after creating an organizer account
/*
INSERT INTO public.events (
  title, description, category, organizer_id, club_id, venue_id,
  start_time, end_time, capacity, status, tags
) VALUES
(
  'HackFest 2024',
  'A 24-hour hackathon where teams build solutions for real-world problems. Open to all students.',
  'hackathon',
  'YOUR-ORGANIZER-UUID',
  'b1000000-0000-0000-0000-000000000001',
  'a1000000-0000-0000-0000-000000000001',
  NOW() + INTERVAL '7 days',
  NOW() + INTERVAL '8 days',
  200,
  'approved',
  ARRAY['coding', 'hackathon', 'tech']
),
(
  'Annual Cultural Fest',
  'Three days of music, dance, drama, and fun. The biggest event of the academic year!',
  'cultural',
  'YOUR-ORGANIZER-UUID',
  'b1000000-0000-0000-0000-000000000002',
  'a1000000-0000-0000-0000-000000000004',
  NOW() + INTERVAL '14 days',
  NOW() + INTERVAL '17 days',
  800,
  'approved',
  ARRAY['music', 'dance', 'drama', 'cultural']
),
(
  'Startup Pitch Day',
  'Present your startup idea to a panel of industry investors and mentors.',
  'entrepreneurship',
  'YOUR-ORGANIZER-UUID',
  'b1000000-0000-0000-0000-000000000004',
  'a1000000-0000-0000-0000-000000000002',
  NOW() + INTERVAL '21 days',
  NOW() + INTERVAL '21 days' + INTERVAL '6 hours',
  100,
  'approved',
  ARRAY['startup', 'pitch', 'entrepreneurship']
);
*/
