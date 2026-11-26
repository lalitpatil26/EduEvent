-- =========================================================================
-- Comprehensive Database Migration for Student Event Management Portal
-- Project Tech Stack: Express, Node.js, PostgreSQL (Supabase)
-- =========================================================================

-- 1. Extend registration_status enum with required lifecycle states
DO $$
BEGIN
    ALTER TYPE public.registration_status ADD VALUE IF NOT EXISTS 'awaiting_payment';
    ALTER TYPE public.registration_status ADD VALUE IF NOT EXISTS 'pending_approval';
    ALTER TYPE public.registration_status ADD VALUE IF NOT EXISTS 'approved';
    ALTER TYPE public.registration_status ADD VALUE IF NOT EXISTS 'expired';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Add pricing, deadline, and custom registration fields to events table
ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS is_free BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS registration_deadline TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS extra_fields JSONB DEFAULT '[]'::jsonb;

-- 3. Add student details, payment tracking, seat hold, and refund status to registrations table
ALTER TABLE public.registrations
ADD COLUMN IF NOT EXISTS college_name TEXT,
ADD COLUMN IF NOT EXISTS extra_fields JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT,
ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
ADD COLUMN IF NOT EXISTS amount NUMERIC(10, 2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid',
ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS held_until TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS refund_status TEXT DEFAULT 'none';

-- 4. Create Indexes for fast querying & seat hold / expiry sweeps
CREATE INDEX IF NOT EXISTS idx_registrations_seat_hold ON public.registrations (status, held_until)
WHERE status = 'awaiting_payment';

CREATE INDEX IF NOT EXISTS idx_registrations_event_status ON public.registrations (event_id, status);
CREATE INDEX IF NOT EXISTS idx_events_status_start_time ON public.events (status, start_time);

-- 5. Trigger function to keep event registered_count synchronized strictly with approved/confirmed spots
CREATE OR REPLACE FUNCTION public.update_event_registered_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status IN ('confirmed', 'approved') THEN
            UPDATE public.events
            SET registered_count = registered_count + 1
            WHERE id = NEW.event_id;
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.status NOT IN ('confirmed', 'approved') AND NEW.status IN ('confirmed', 'approved') THEN
            UPDATE public.events
            SET registered_count = registered_count + 1
            WHERE id = NEW.event_id;
        ELSIF OLD.status IN ('confirmed', 'approved') AND NEW.status NOT IN ('confirmed', 'approved') THEN
            UPDATE public.events
            SET registered_count = GREATEST(0, registered_count - 1)
            WHERE id = NEW.event_id;
        END IF;
    ELSIF TG_OP = 'DELETE' THEN
        IF OLD.status IN ('confirmed', 'approved') THEN
            UPDATE public.events
            SET registered_count = GREATEST(0, registered_count - 1)
            WHERE id = OLD.event_id;
        END IF;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_event_registered_count ON public.registrations;
CREATE TRIGGER trg_update_event_registered_count
AFTER INSERT OR UPDATE OR DELETE ON public.registrations
FOR EACH ROW EXECUTE FUNCTION public.update_event_registered_count();

