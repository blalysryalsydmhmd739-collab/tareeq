-- 023: Temporary 6-digit OTP linking table for Parental Tracking / Family Linking
-- Idempotent. Stores SHA-256 hashed OTPs with 5-minute TTL and 5-attempt lockout.

CREATE TABLE IF NOT EXISTS public.family_link_otps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  otp_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  used_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS family_link_otps_child_expires_idx
  ON public.family_link_otps (child_user_id, expires_at);

ALTER TABLE public.family_link_otps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "family_link_otps_insert_own" ON public.family_link_otps;
CREATE POLICY "family_link_otps_insert_own"
  ON public.family_link_otps
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = child_user_id);

DROP POLICY IF EXISTS "family_link_otps_select_own_meta" ON public.family_link_otps;
CREATE POLICY "family_link_otps_select_own_meta"
  ON public.family_link_otps
  FOR SELECT
  TO authenticated
  USING (auth.uid() = child_user_id);
