-- 025b_transit_semantic_tiers.sql
-- Three-tier semantic zoom + hub-and-spoke feeder hierarchy for transit stops.
--
-- This migration only adds the data model and the read RPC. The actual tier
-- values, parent-hub links and Alexandria stop seed live in
-- 026_seed_alexandria_tier2_tier3_stops.sql, which is idempotent and can be
-- re-run safely. The application also has a name-based fallback in
-- src/lib/transit/semantic-zoom.ts, so it keeps working before either
-- migration is applied.

-- 1. Data model
ALTER TABLE public.transit_stops
  ADD COLUMN IF NOT EXISTS tier SMALLINT NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS parent_hub_id UUID REFERENCES public.transit_stops(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'transit_stops_tier_check'
      AND conrelid = 'public.transit_stops'::regclass
  ) THEN
    ALTER TABLE public.transit_stops
      ADD CONSTRAINT transit_stops_tier_check CHECK (tier BETWEEN 1 AND 3);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_transit_stops_tier
  ON public.transit_stops (tier);

CREATE INDEX IF NOT EXISTS idx_transit_stops_parent_hub
  ON public.transit_stops (parent_hub_id);

-- 2. Expose the hierarchy through the transit network RPC.
DROP FUNCTION IF EXISTS public.find_nearby_transit_stops(
  DOUBLE PRECISION,
  DOUBLE PRECISION,
  INTEGER,
  BOOLEAN
);

CREATE FUNCTION public.find_nearby_transit_stops(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_m INTEGER DEFAULT 1500,
  p_wheelchair_only BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id UUID,
  name_ar TEXT,
  stop_type TEXT,
  line_name_ar TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  is_wheelchair_accessible BOOLEAN,
  has_visual_displays BOOLEAN,
  has_audio_announcements BOOLEAN,
  is_quiet_friendly BOOLEAN,
  tier SMALLINT,
  parent_hub_id UUID,
  distance_m DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
SET search_path = public, extensions
AS $$
  SELECT
    ts.id,
    ts.name_ar,
    ts.stop_type,
    ts.line_name_ar,
    extensions.ST_Y(ts.location::extensions.geometry) AS lat,
    extensions.ST_X(ts.location::extensions.geometry) AS lng,
    ts.is_wheelchair_accessible,
    ts.has_visual_displays,
    ts.has_audio_announcements,
    ts.is_quiet_friendly,
    ts.tier,
    ts.parent_hub_id,
    extensions.ST_Distance(
      ts.location,
      extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography
    ) AS distance_m
  FROM public.transit_stops ts
  WHERE extensions.ST_DWithin(
    ts.location,
    extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography,
    p_radius_m
  )
  AND (
    NOT p_wheelchair_only
    OR ts.is_wheelchair_accessible = TRUE
  )
  ORDER BY ts.is_wheelchair_accessible DESC, distance_m ASC;
$$;

GRANT EXECUTE ON FUNCTION public.find_nearby_transit_stops(
  DOUBLE PRECISION,
  DOUBLE PRECISION,
  INTEGER,
  BOOLEAN
) TO anon, authenticated, service_role;

COMMENT ON COLUMN public.transit_stops.tier IS
  'Semantic zoom tier: 1 = mega-hub, 2 = district, 3 = feeder.';
COMMENT ON COLUMN public.transit_stops.parent_hub_id IS
  'Tier 1/2 parent hub for a Tier 3 feeder stop.';
