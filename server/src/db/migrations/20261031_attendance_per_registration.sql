-- Migration: Ensure attendance is strictly tracked per registration (per event)
-- 1. Ensure registration_id column exists and is linked via foreign key
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'attendance' AND column_name = 'registration_id'
  ) THEN
    ALTER TABLE public.attendance ADD COLUMN registration_id UUID REFERENCES public.registrations(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 2. Backfill registration_id from event_id and user_id if any row was missing it
UPDATE public.attendance a
SET registration_id = r.id
FROM public.registrations r
WHERE a.registration_id IS NULL
  AND a.event_id = r.event_id
  AND a.user_id = r.user_id;

-- 3. Drop any wrong unique constraint on user_id alone if it exists
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT conname
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE conrelid = 'public.attendance'::regclass
      AND contype = 'u'
      AND pg_get_constraintdef(c.oid) LIKE '%(user_id)%'
  ) LOOP
    EXECUTE 'ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS ' || quote_ident(r.conname);
  END LOOP;
END $$;

-- 4. Ensure UNIQUE (registration_id) constraint exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE conrelid = 'public.attendance'::regclass
      AND contype = 'u'
      AND pg_get_constraintdef(c.oid) LIKE '%(registration_id)%'
  ) THEN
    ALTER TABLE public.attendance ADD CONSTRAINT attendance_registration_id_key UNIQUE (registration_id);
  END IF;
END $$;

-- 5. Cleanup / Sync query: Ensure any registration with an attendance record is marked 'attended'
UPDATE public.registrations r
SET status = 'attended'
FROM public.attendance a
WHERE r.id = a.registration_id
  AND r.status != 'attended';

