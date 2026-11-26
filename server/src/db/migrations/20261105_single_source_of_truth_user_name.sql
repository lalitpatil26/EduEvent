-- Migration: Single Source of Truth for User Names & Database Trigger Sync
-- Date: 2026-11-05
-- Purpose:
--   1. Backfill any missing names in public.users from registrations (if any existed).
--   2. Synchronize all public.registrations.student_name to match public.users.name.
--   3. Create a database trigger on public.users (AFTER UPDATE OF name) to keep
--      registrations.student_name automatically synchronized as a consistent backup/history field.
--   4. Create a database trigger on public.registrations (BEFORE INSERT OR UPDATE) to automatically
--      default/enforce student_name = users.name.
--   5. Create standard view `registrations_with_student` joining live user details.

-- Step 1: Backfill any missing user names from existing registrations
UPDATE public.users u
SET name = TRIM(r.student_name),
    updated_at = NOW()
FROM public.registrations r
WHERE r.user_id = u.id
  AND (u.name IS NULL OR TRIM(u.name) = '')
  AND r.student_name IS NOT NULL
  AND TRIM(r.student_name) <> '';

-- Step 2: Backfill registrations.student_name from the single source of truth (public.users.name)
UPDATE public.registrations r
SET student_name = u.name
FROM public.users u
WHERE r.user_id = u.id
  AND (r.student_name IS DISTINCT FROM u.name);

-- Step 3: Trigger function to keep registrations.student_name in sync when a user updates their name
CREATE OR REPLACE FUNCTION public.sync_user_name_to_registrations()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.name IS DISTINCT FROM OLD.name THEN
    UPDATE public.registrations
    SET student_name = NEW.name
    WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_user_name ON public.users;
CREATE TRIGGER trg_sync_user_name
  AFTER UPDATE OF name ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_name_to_registrations();

-- Step 4: Trigger function to ensure new or updated registrations always use the live profile name
CREATE OR REPLACE FUNCTION public.enforce_registration_user_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  live_name text;
BEGIN
  SELECT name INTO live_name FROM public.users WHERE id = NEW.user_id;
  IF live_name IS NOT NULL AND TRIM(live_name) <> '' THEN
    NEW.student_name := live_name;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_reg_user_name ON public.registrations;
CREATE TRIGGER trg_enforce_reg_user_name
  BEFORE INSERT OR UPDATE OF user_id ON public.registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_registration_user_name();

-- Step 5: Create registrations_with_student view
CREATE OR REPLACE VIEW public.registrations_with_student AS
SELECT
  r.*,
  u.name AS student_full_name,
  u.email AS student_email,
  u.department AS user_department,
  u.year AS user_year,
  e.title AS event_title,
  e.start_time AS event_start_time,
  e.end_time AS event_end_time,
  e.price AS event_price,
  e.is_free AS event_is_free,
  e.organizer_id AS event_organizer_id,
  e.venue_name AS event_venue_name,
  e.venue_city AS event_venue_city
FROM public.registrations r
JOIN public.users u ON r.user_id = u.id
JOIN public.events e ON r.event_id = e.id;

