-- 015_cleanup_offshore_and_osm_sync.sql
-- 1. Ensure Alexandria coastline helper exists & remove any offshore/sea coordinates
-- 2. Add osm_id, is_approved, submitted_by, estimated_fare_egp to public.transit_stops
-- 3. Restrict public read to approved stops only

CREATE OR REPLACE FUNCTION public.alexandria_coastline_lat(p_lng DOUBLE PRECISION)
RETURNS DOUBLE PRECISION
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_lng <= 29.915 THEN 31.198 + ((p_lng - 29.88) / (29.915 - 29.88)) * (31.215 - 31.198)
    WHEN p_lng <= 29.965 THEN 31.215 + ((p_lng - 29.915) / (29.965 - 29.915)) * (31.245 - 31.215)
    ELSE 31.245 + ((p_lng - 29.965) / (30.01 - 29.965)) * (31.275 - 31.245)
  END;
$$;

DELETE FROM public.places
WHERE name_ar ~ '^(سوبرماركت|جامعة|كافيه|مركز ثقافي|عيادة|صيدلية) .+ [0-9]+$'
   OR (
     ST_X(location::geometry) BETWEEN 29.84 AND 30.08
     AND ST_Y(location::geometry) BETWEEN 31.10 AND 31.35
     AND ST_Y(location::geometry) > public.alexandria_coastline_lat(ST_X(location::geometry)) + 0.001
   );

DELETE FROM public.parking_lots
WHERE ST_X(location::geometry) BETWEEN 29.84 AND 30.08
  AND ST_Y(location::geometry) BETWEEN 31.10 AND 31.35
  AND ST_Y(location::geometry) > public.alexandria_coastline_lat(ST_X(location::geometry)) + 0.001;

DELETE FROM public.transit_stops
WHERE ST_X(location::geometry) BETWEEN 29.84 AND 30.08
  AND ST_Y(location::geometry) BETWEEN 31.10 AND 31.35
  AND ST_Y(location::geometry) > public.alexandria_coastline_lat(ST_X(location::geometry)) + 0.001;

-- Extend transit_stops for OSM sync and community-submitted pending stops
ALTER TABLE public.transit_stops ADD COLUMN IF NOT EXISTS osm_id BIGINT;
ALTER TABLE public.transit_stops ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.transit_stops ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.transit_stops ADD COLUMN IF NOT EXISTS estimated_fare_egp NUMERIC(5, 2);

CREATE UNIQUE INDEX IF NOT EXISTS idx_transit_stops_osm_id
  ON public.transit_stops (osm_id)
  WHERE osm_id IS NOT NULL;

DROP POLICY IF EXISTS "Public read transit stops" ON public.transit_stops;
CREATE POLICY "Public read transit stops"
  ON public.transit_stops FOR SELECT
  USING (is_approved = TRUE);
