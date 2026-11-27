-- Week 1: Supabase PostGIS Schema for طريق (Tareeq)
-- Run in Supabase SQL Editor or via `supabase db push`

-- 1. Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

-- 2. Custom Enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'accessibility_tier') THEN
    CREATE TYPE public.accessibility_tier AS ENUM (
      'accessible',
      'partial',
      'not_accessible'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'preferred_mode') THEN
    CREATE TYPE public.preferred_mode AS ENUM (
      'standard',
      'kids',
      'high_contrast'
    );
  END IF;
END
$$;

-- 3. Tables

-- 3.1 users (linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  preferred_mode public.preferred_mode NOT NULL DEFAULT 'standard',
  reduced_motion_pref BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2 places
CREATE TABLE IF NOT EXISTS public.places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  google_place_id TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  location extensions.GEOGRAPHY(Point, 4326) NOT NULL,
  accessibility_tier public.accessibility_tier NOT NULL DEFAULT 'partial',
  has_ramp BOOLEAN NOT NULL DEFAULT FALSE,
  has_restroom BOOLEAN NOT NULL DEFAULT FALSE,
  kids_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS places_location_gist_idx
  ON public.places
  USING GIST (location);

-- 3.3 parking_lots
CREATE TABLE IF NOT EXISTS public.parking_lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar TEXT NOT NULL,
  location extensions.GEOGRAPHY(Point, 4326) NOT NULL,
  total_accessible_spots INTEGER NOT NULL CHECK (total_accessible_spots >= 0),
  available_spots_est INTEGER NOT NULL CHECK (available_spots_est >= 0),
  max_height_cm INTEGER CHECK (max_height_cm IS NULL OR max_height_cm > 0),
  is_covered BOOLEAN NOT NULL DEFAULT FALSE,
  distance_to_main_hub_m INTEGER CHECK (distance_to_main_hub_m IS NULL OR distance_to_main_hub_m >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS parking_lots_location_gist_idx
  ON public.parking_lots
  USING GIST (location);

-- 3.4 accessibility_reports
CREATE TABLE IF NOT EXISTS public.accessibility_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id UUID NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reported_tier public.accessibility_tier NOT NULL,
  ramp_slope_ok BOOLEAN,
  door_width_ok BOOLEAN,
  notes TEXT,
  photo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS accessibility_reports_place_created_idx
  ON public.accessibility_reports (place_id, created_at DESC);

-- 3.5 kids_badges
CREATE TABLE IF NOT EXISTS public.kids_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  badge_code TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, badge_code)
);

-- 4. Row Level Security (RLS)

ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parking_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accessibility_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kids_badges ENABLE ROW LEVEL SECURITY;

-- Public read on places and parking_lots
CREATE POLICY "Public read access on places"
  ON public.places
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read access on parking_lots"
  ON public.parking_lots
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Public read on accessibility_reports; authenticated insert/update on own reports
CREATE POLICY "Public read access on accessibility_reports"
  ON public.accessibility_reports
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert own accessibility_reports"
  ON public.accessibility_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can update own accessibility_reports"
  ON public.accessibility_reports
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can read/insert/update only their own row
CREATE POLICY "Users can select own profile"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.users
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Users can read/insert/update only their own kids_badges rows
CREATE POLICY "Users can select own kids_badges"
  ON public.kids_badges
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own kids_badges"
  ON public.kids_badges
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own kids_badges"
  ON public.kids_badges
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
