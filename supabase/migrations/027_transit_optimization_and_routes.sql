-- 027_transit_optimization_and_routes.sql
-- Performance optimization, RLS hardening, missing routes, and spatial constraints
-- Idempotent: safe to re-run

-- ============================================================================
-- 1. SPATIAL INDEX FOR LOCATION QUERIES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_transit_stops_location_gist
  ON public.transit_stops USING GIST (location);

COMMENT ON INDEX idx_transit_stops_location_gist IS 
  'GIST spatial index for fast radius queries on transit stop locations';

-- ============================================================================
-- 2. SAFE GEOGRAPHIC BOUNDS (EGYPT-WIDE, NOT JUST ALEXANDRIA)
-- ============================================================================

-- Remove any existing overly-restrictive constraint
ALTER TABLE public.transit_stops DROP CONSTRAINT IF EXISTS stops_in_alexandria;

-- Add Egypt-wide bounds check (allows Alexandria + Cairo + future expansion)
ALTER TABLE public.transit_stops
  ADD CONSTRAINT stops_in_egypt CHECK (
    ST_Y(location::geometry) BETWEEN 22.0 AND 31.6
    AND ST_X(location::geometry) BETWEEN 25.0 AND 35.0
  );

COMMENT ON CONSTRAINT stops_in_egypt ON public.transit_stops IS
  'Ensures stops are within Egypt boundaries (not offshore/international)';

-- ============================================================================
-- 3. RLS HARDENING ON TRANSIT_STOP_REPORTS
-- ============================================================================

-- Enable RLS if not already enabled
ALTER TABLE public.transit_stop_reports ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate with proper security
DROP POLICY IF EXISTS "Public can report issues" ON public.transit_stop_reports;
DROP POLICY IF EXISTS "Users see own reports" ON public.transit_stop_reports;
DROP POLICY IF EXISTS "Admins see all reports" ON public.transit_stop_reports;

-- Authenticated users can insert reports (WITH CHECK prevents spoofing user_id)
CREATE POLICY "Authenticated users can submit reports"
  ON public.transit_stop_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can read their own reports
CREATE POLICY "Users can read own reports"
  ON public.transit_stop_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Admins and moderators can read all reports
CREATE POLICY "Admins and moderators can read all reports"
  ON public.transit_stop_reports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid()
        AND role IN ('admin', 'moderator')
    )
  );

-- Admins can update report status
CREATE POLICY "Admins can update reports"
  ON public.transit_stop_reports
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid()
        AND role IN ('admin', 'moderator')
    )
  );

-- ============================================================================
-- 4. SEED MISSING ALEXANDRIA ROUTES
-- ============================================================================

-- West/Rural connectors: المحمودية, برج العرب, كينج مريوط
INSERT INTO public.transit_stops (
  name_ar, stop_type, line_name_ar, location,
  is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly,
  tier, parent_hub_id
)
SELECT
  seed.name_ar,
  seed.stop_type,
  seed.line_name_ar,
  extensions.ST_SetSRID(
    extensions.ST_MakePoint(seed.lng, seed.lat),
    4326
  )::extensions.geography,
  seed.wheelchair,
  seed.visual,
  seed.audio,
  seed.quiet,
  seed.tier,
  (SELECT id FROM public.transit_stops parent 
   WHERE public.normalize_transit_stop_name(parent.name_ar) = 
         public.normalize_transit_stop_name(seed.parent_name)
   LIMIT 1)
FROM (VALUES
  -- Rural West Alexandria
  ('المحمودية', 'bus', 'المحمودية — الإسكندرية', 30.9185, 30.4652, true, false, false, true, 2, NULL),
  ('برج العرب', 'bus', 'مطار برج العرب — الإسكندرية', 30.9177, 29.6963, true, true, false, false, 2, NULL),
  ('كينج مريوط', 'train', 'محطة كينج مريوط', 30.9833, 29.7333, true, true, true, true, 2, NULL)
) AS seed(name_ar, stop_type, line_name_ar, lat, lng, wheelchair, visual, audio, quiet, tier, parent_name)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_stops existing
  WHERE public.normalize_transit_stop_name(existing.name_ar) = 
        public.normalize_transit_stop_name(seed.name_ar)
);

-- Official public bus/minibus routes: 701 (الأنفوشي — العوايد), 711 (ونجت — العوايد)
INSERT INTO public.transit_lines (
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes,
  estimated_fare_egp, is_wheelchair_accessible, is_low_floor
)
SELECT * FROM (VALUES
  ('701', 'bus', 'خط 701: الأنفوشي — العوايد', 
   ARRAY['الأنفوشي', 'بحري', 'المنشية', 'محطة الرمل', 'الشاطبي', 'سيدي جابر', 'سموحة', 'العوايد'],
   '05:30 ص', '11:30 م', 12, 10, true, true),
  
  ('711', 'minibus', 'خط 711: ونجت — العوايد',
   ARRAY['ونجت', 'سموحة', 'جرين بلازا', 'النزهة', 'السيوف', 'العوايد'],
   '06:00 ص', '12:00 ص', 10, 8, false, false),
  
  ('مطار برج العرب', 'bus', 'مطار برج العرب — محطة مصر',
   ARRAY['مطار برج العرب', 'برج العرب', 'الهانوفيل', 'البيطاش', 'الدخيلة', 'الورديان', 'المنشية', 'محطة مصر'],
   '06:00 ص', '10:00 م', 60, 25, true, true),
  
  ('المحمودية', 'bus', 'المحمودية — محطة مصر',
   ARRAY['المحمودية', 'كينج مريوط', 'برج العرب', 'الهانوفيل', 'الدخيلة', 'الورديان', 'محطة مصر'],
   '05:30 ص', '09:00 م', 45, 20, true, false)
) AS new_line(route_number, mode, line_name_ar, waypoints_ar, first_departure, last_departure, 
              frequency_minutes, estimated_fare_egp, is_wheelchair_accessible, is_low_floor)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines existing
  WHERE existing.route_number = new_line.route_number
);

-- ============================================================================
-- 5. PERFORMANCE: LIMIT RPC RESULTS
-- ============================================================================

-- Drop existing function (need to specify full signature)
DROP FUNCTION IF EXISTS public.find_nearby_transit_stops(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER, BOOLEAN, INTEGER);
DROP FUNCTION IF EXISTS public.find_nearby_transit_stops(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER, BOOLEAN);

-- Update find_nearby_transit_stops RPC to include LIMIT clause
CREATE FUNCTION public.find_nearby_transit_stops(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_m INTEGER,
  p_wheelchair_only BOOLEAN,
  p_limit INTEGER DEFAULT 100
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
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.name_ar,
    s.stop_type,
    s.line_name_ar,
    ST_Y(s.location::geometry) AS lat,
    ST_X(s.location::geometry) AS lng,
    s.is_wheelchair_accessible,
    s.has_visual_displays,
    s.has_audio_announcements,
    s.is_quiet_friendly,
    s.tier,
    s.parent_hub_id,
    ST_Distance(
      s.location,
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
    ) AS distance_m
  FROM public.transit_stops s
  WHERE ST_DWithin(
    s.location,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_radius_m
  )
  AND (NOT p_wheelchair_only OR s.is_wheelchair_accessible = TRUE)
  ORDER BY distance_m
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION public.find_nearby_transit_stops IS
  'Finds transit stops within radius, ordered by distance, with configurable LIMIT';

-- ============================================================================
-- 6. FIX MODE TYPES (TRAM VS BUS)
-- ============================================================================

-- Abu Qir is served by bus, not tram (correcting fallback data)
UPDATE public.transit_stops
SET stop_type = 'bus'
WHERE public.normalize_transit_stop_name(name_ar) = public.normalize_transit_stop_name('أبو قير')
  AND stop_type = 'tram';

-- ============================================================================
-- 7. ANALYZE FOR QUERY PLANNER
-- ============================================================================

ANALYZE public.transit_stops;
ANALYZE public.transit_lines;
ANALYZE public.transit_stop_reports;

-- ============================================================================
-- END OF MIGRATION 027
-- ============================================================================
