-- Migration 025: Security Hardening, OSM Place Sync & Real Feature Tables
-- Apply idempotently on Supabase project kmnbdcdkbxmtveugajbz

-- 1. Close RLS self-approval hole on accessibility_reports
DROP POLICY IF EXISTS "Authenticated users can update own accessibility_reports" ON public.accessibility_reports;
DROP POLICY IF EXISTS "Public read access on accessibility_reports" ON public.accessibility_reports;
DROP POLICY IF EXISTS "Public can read approved accessibility_reports" ON public.accessibility_reports;

CREATE POLICY "Public can read approved accessibility_reports"
  ON public.accessibility_reports
  FOR SELECT
  TO anon, authenticated
  USING (
    moderation_status = 'approved'
    OR auth.uid() = user_id
    OR public.current_user_role() IN ('moderator', 'admin')
  );

-- 2. Extend public.places for OSM single-source-of-truth & trust/accessibility metadata
ALTER TABLE public.places
  ADD COLUMN IF NOT EXISTS external_osm_id TEXT,
  ADD COLUMN IF NOT EXISTS formatted_address TEXT,
  ADD COLUMN IF NOT EXISTS has_parking BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_elevator BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_sign_language_or_written_support BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_visual_signage BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_sensory_quiet BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ;

DROP INDEX IF EXISTS public.places_external_osm_id_uidx;
CREATE UNIQUE INDEX IF NOT EXISTS places_external_osm_id_uidx
  ON public.places (external_osm_id);

-- 3. Real place_suggestions table (replaces placebo SuggestPlaceModal)
CREATE TABLE IF NOT EXISTS public.place_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  district TEXT,
  address_ar TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  accessibility_tier public.accessibility_tier NOT NULL DEFAULT 'partial',
  has_ramp BOOLEAN NOT NULL DEFAULT FALSE,
  has_restroom BOOLEAN NOT NULL DEFAULT FALSE,
  has_parking BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS place_suggestions_status_created_idx
  ON public.place_suggestions (status, created_at DESC);

ALTER TABLE public.place_suggestions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can insert place_suggestions" ON public.place_suggestions;
CREATE POLICY "Authenticated users can insert place_suggestions"
  ON public.place_suggestions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own or admins read all place_suggestions" ON public.place_suggestions;
CREATE POLICY "Users read own or admins read all place_suggestions"
  ON public.place_suggestions
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.current_user_role() IN ('moderator', 'admin')
  );

DROP POLICY IF EXISTS "Moderators and Admins update place_suggestions" ON public.place_suggestions;
CREATE POLICY "Moderators and Admins update place_suggestions"
  ON public.place_suggestions
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('moderator', 'admin'))
  WITH CHECK (public.current_user_role() IN ('moderator', 'admin'));

-- 4. Real place_reviews table (replaces localStorage/hardcoded review)
CREATE TABLE IF NOT EXISTS public.place_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_key TEXT NOT NULL,
  place_id UUID REFERENCES public.places(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS place_reviews_key_created_idx
  ON public.place_reviews (place_key, created_at DESC);

ALTER TABLE public.place_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read place_reviews" ON public.place_reviews;
CREATE POLICY "Public read place_reviews"
  ON public.place_reviews
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated insert own place_reviews" ON public.place_reviews;
CREATE POLICY "Authenticated insert own place_reviews"
  ON public.place_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own place_reviews" ON public.place_reviews;
CREATE POLICY "Users delete own place_reviews"
  ON public.place_reviews
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 5. Real user_favorites table (replaces localStorage-only favorites for logged-in users)
CREATE TABLE IF NOT EXISTS public.user_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  place_key TEXT NOT NULL,
  place_id UUID REFERENCES public.places(id) ON DELETE CASCADE,
  place_name_ar TEXT NOT NULL,
  accessibility_tier TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, place_key)
);

CREATE INDEX IF NOT EXISTS user_favorites_user_created_idx
  ON public.user_favorites (user_id, created_at DESC);

ALTER TABLE public.user_favorites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own favorites" ON public.user_favorites;
CREATE POLICY "Users manage own favorites"
  ON public.user_favorites
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 6. Real family_links table for QR & 6-char manual pairing
CREATE TABLE IF NOT EXISTS public.family_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  child_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  pairing_code TEXT NOT NULL,
  child_name TEXT NOT NULL,
  last_place_name TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (pairing_code)
);

CREATE INDEX IF NOT EXISTS family_links_parent_idx
  ON public.family_links (parent_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS family_links_child_idx
  ON public.family_links (child_user_id, created_at DESC);

ALTER TABLE public.family_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own family_links" ON public.family_links;
CREATE POLICY "Users manage own family_links"
  ON public.family_links
  FOR ALL
  TO authenticated
  USING (auth.uid() = parent_user_id OR auth.uid() = child_user_id)
  WITH CHECK (auth.uid() = parent_user_id OR auth.uid() = child_user_id);
