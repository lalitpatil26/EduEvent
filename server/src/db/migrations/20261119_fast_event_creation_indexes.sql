-- Migration: Performance indexes for users, events, and notifications
-- Speeds up role lookups, event queries, and notification feeds

-- 1. Index on users role for instantaneous admin lookups
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);

-- 2. Index on events for organizer lookups with sorting
CREATE INDEX IF NOT EXISTS idx_events_organizer_created ON public.events(organizer_id, created_at DESC);

-- 3. Composite index on notifications for fast user unread queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- 4. Index on registrations for fast event and student filtering
CREATE INDEX IF NOT EXISTS idx_registrations_event_user ON public.registrations(event_id, user_id);
