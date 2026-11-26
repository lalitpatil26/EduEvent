-- Migration: Add venue_name and venue_city text columns to public.events
-- Additive only: preserves old venue_id column and public.venues table.

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS venue_name TEXT,
  ADD COLUMN IF NOT EXISTS venue_city TEXT;

-- Backfill existing events from linked public.venues row
UPDATE public.events e
SET
  venue_name = COALESCE(e.venue_name, v.name),
  venue_city = COALESCE(e.venue_city, NULLIF(TRIM(v.address), ''))
FROM public.venues v
WHERE e.venue_id = v.id
  AND (e.venue_name IS NULL OR e.venue_city IS NULL);

-- Index venue_name for efficient filtering and text searches
CREATE INDEX IF NOT EXISTS idx_events_venue_name ON public.events(venue_name);

-- Check query to verify backfill (all existing events linked to venues should have venue_name populated):
-- SELECT id, title, venue_id, venue_name, venue_city FROM public.events WHERE venue_name IS NULL OR TRIM(venue_name) = '';

