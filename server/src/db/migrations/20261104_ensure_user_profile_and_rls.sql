-- Migration: Profile self-healing, signup trigger resilience, and RLS policies for public.users
-- 1. Ensure trigger function handle_new_user never fails silently or blocks auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  extracted_name text;
  extracted_dept text;
  extracted_year smallint;
BEGIN
  -- Extract name from raw_user_meta_data safely
  extracted_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );

  extracted_dept := NULLIF(TRIM(NEW.raw_user_meta_data->>'department'), '');

  BEGIN
    extracted_year := (NEW.raw_user_meta_data->>'year')::smallint;
    IF extracted_year < 1 OR extracted_year > 6 THEN
      extracted_year := NULL;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    extracted_year := NULL;
  END;

  -- Insert profile row with safe defaults (role is ALWAYS 'student' by default)
  INSERT INTO public.users (id, email, name, role, department, year, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    extracted_name,
    'student',
    extracted_dept,
    extracted_year,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = CASE WHEN public.users.name = '' OR public.users.name IS NULL THEN EXCLUDED.name ELSE public.users.name END,
    department = COALESCE(public.users.department, EXCLUDED.department),
    year = COALESCE(public.users.year, EXCLUDED.year),
    updated_at = NOW();

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Log error in postgres log but allow auth.users signup to complete
  RAISE WARNING 'handle_new_user failed for %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

-- Ensure trigger is active on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Backfill: ensure every auth.users row has a corresponding row in public.users
INSERT INTO public.users (id, email, name, role, department, year, created_at, updated_at)
SELECT
  au.id,
  au.email,
  COALESCE(
    NULLIF(TRIM(au.raw_user_meta_data->>'name'), ''),
    NULLIF(TRIM(au.raw_user_meta_data->>'full_name'), ''),
    split_part(au.email, '@', 1)
  ) AS name,
  'student'::user_role AS role,
  NULLIF(TRIM(au.raw_user_meta_data->>'department'), '') AS department,
  CASE
    WHEN (au.raw_user_meta_data->>'year') ~ '^[1-6]$' THEN (au.raw_user_meta_data->>'year')::smallint
    ELSE NULL
  END AS year,
  COALESCE(au.created_at, NOW()) AS created_at,
  NOW() AS updated_at
FROM auth.users au
WHERE NOT EXISTS (
  SELECT 1 FROM public.users u WHERE u.id = au.id
)
ON CONFLICT (id) DO NOTHING;

-- 3. Row Level Security on public.users
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Drop obsolete deny_all_users policy if present
DROP POLICY IF EXISTS "deny_all_users" ON public.users;
DROP POLICY IF EXISTS "users_read_policy" ON public.users;
DROP POLICY IF EXISTS "users_update_policy" ON public.users;
DROP POLICY IF EXISTS "users_insert_policy" ON public.users;

-- SELECT policy: Users can read their own profile; admins can read all profiles;
-- organizers can read profiles of attendees registered for their events.
CREATE POLICY "users_read_policy"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id
    OR (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.events e
      JOIN public.registrations r ON r.event_id = e.id
      WHERE e.organizer_id = auth.uid() AND r.user_id = public.users.id
    )
  );

-- UPDATE policy: Users can only update their own profile; cannot tamper with their role
CREATE POLICY "users_update_policy"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT u.role FROM public.users u WHERE u.id = auth.uid())
  );

