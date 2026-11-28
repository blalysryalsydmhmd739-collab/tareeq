-- 010_transit_stops.sql
-- Public transit stops (tram, bus, metro, train) with accessibility attributes

CREATE TABLE IF NOT EXISTS public.transit_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar TEXT NOT NULL,
  stop_type TEXT NOT NULL CHECK (stop_type IN ('bus', 'tram', 'metro', 'train')),
  line_name_ar TEXT NOT NULL,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  is_wheelchair_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  has_visual_displays BOOLEAN NOT NULL DEFAULT FALSE,
  has_audio_announcements BOOLEAN NOT NULL DEFAULT FALSE,
  is_quiet_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transit_stops_location
  ON public.transit_stops USING GIST (location);

ALTER TABLE public.transit_stops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read transit stops" ON public.transit_stops;
CREATE POLICY "Public read transit stops"
  ON public.transit_stops FOR SELECT
  USING (TRUE);

GRANT SELECT ON public.transit_stops TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.find_nearby_transit_stops(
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
  distance_m DOUBLE PRECISION
)
LANGUAGE SQL
STABLE
AS $$
  SELECT
    ts.id,
    ts.name_ar,
    ts.stop_type,
    ts.line_name_ar,
    ST_Y(ts.location::geometry) AS lat,
    ST_X(ts.location::geometry) AS lng,
    ts.is_wheelchair_accessible,
    ts.has_visual_displays,
    ts.has_audio_announcements,
    ts.is_quiet_friendly,
    ST_Distance(
      ts.location,
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
    ) AS distance_m
  FROM public.transit_stops ts
  WHERE ST_DWithin(
    ts.location,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_radius_m
  )
  AND (
    NOT p_wheelchair_only
    OR ts.is_wheelchair_accessible = TRUE
  )
  ORDER BY ts.is_wheelchair_accessible DESC, distance_m ASC;
$$;

GRANT EXECUTE ON FUNCTION public.find_nearby_transit_stops(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER, BOOLEAN)
  TO anon, authenticated, service_role;

-- Seed Alexandria tram & bus stops idempotently
INSERT INTO public.transit_stops (
  name_ar, stop_type, line_name_ar, location,
  is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly
)
SELECT * FROM (
  VALUES
    ('محطة الرمل', 'tram', 'ترام الرمل — الخط الأزرق', ST_SetSRID(ST_MakePoint(29.9001, 31.2008), 4326)::geography, TRUE, TRUE, TRUE, FALSE),
    ('الأزاريطة', 'tram', 'ترام الرمل — الخط الأزرق', ST_SetSRID(ST_MakePoint(29.9082, 31.2065), 4326)::geography, TRUE, TRUE, FALSE, TRUE),
    ('الشاطبي', 'tram', 'ترام الرمل — الخط الأزرق', ST_SetSRID(ST_MakePoint(29.9145, 31.2102), 4326)::geography, TRUE, TRUE, TRUE, TRUE),
    ('سيدي جابر المحطة', 'tram', 'ترام الرمل — الخط الأزرق', ST_SetSRID(ST_MakePoint(29.9422, 31.2192), 4326)::geography, TRUE, TRUE, TRUE, FALSE),
    ('فيكتوريا', 'tram', 'ترام الرمل — الخط الأخضر', ST_SetSRID(ST_MakePoint(29.9748, 31.2485), 4326)::geography, FALSE, TRUE, FALSE, FALSE),
    ('موقف أتوبيس سموحة', 'bus', 'أتوبيس النقل العام — خط 15', ST_SetSRID(ST_MakePoint(29.9410, 31.2130), 4326)::geography, TRUE, FALSE, TRUE, TRUE),
    ('موقف أتوبيس ستانلي', 'bus', 'أتوبيس الكورنيش المكيف', ST_SetSRID(ST_MakePoint(29.9495, 31.2340), 4326)::geography, TRUE, TRUE, TRUE, TRUE)
) AS v(name_ar, stop_type, line_name_ar, location, is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_stops existing WHERE existing.name_ar = v.name_ar
);
