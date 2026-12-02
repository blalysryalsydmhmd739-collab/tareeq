-- 014_fix_sea_coords_and_local_transit.sql
-- 1. Remove offshore/sea pins in Alexandria & repetitive synthetic places
-- 2. Extend transit_stops.stop_type & transit_lines.mode for microbus & minibus
-- 3. Seed Egyptian local microbus/minibus stands and lines

-- Helper function to approximate Alexandria Corniche coastline latitude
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

-- Delete synthetic numbered places & any offshore places north of the Alexandria Corniche
DELETE FROM public.places
WHERE name_ar ~ '^(سوبرماركت|جامعة|كافيه|مركز ثقافي|عيادة|صيدلية) .+ [0-9]+$'
   OR (
     ST_X(location::geometry) BETWEEN 29.84 AND 30.08
     AND ST_Y(location::geometry) BETWEEN 31.10 AND 31.35
     AND ST_Y(location::geometry) > public.alexandria_coastline_lat(ST_X(location::geometry)) + 0.001
   );

-- Relocate any offshore parking_lots safely inland
UPDATE public.parking_lots
SET location = ST_SetSRID(
  ST_MakePoint(
    ST_X(location::geometry),
    public.alexandria_coastline_lat(ST_X(location::geometry)) - 0.004
  ),
  4326
)::geography
WHERE ST_X(location::geometry) BETWEEN 29.84 AND 30.08
  AND ST_Y(location::geometry) BETWEEN 31.10 AND 31.35
  AND ST_Y(location::geometry) > public.alexandria_coastline_lat(ST_X(location::geometry)) + 0.001;

-- Relocate any offshore transit_stops safely inland
UPDATE public.transit_stops
SET location = ST_SetSRID(
  ST_MakePoint(
    ST_X(location::geometry),
    public.alexandria_coastline_lat(ST_X(location::geometry)) - 0.004
  ),
  4326
)::geography
WHERE ST_X(location::geometry) BETWEEN 29.84 AND 30.08
  AND ST_Y(location::geometry) BETWEEN 31.10 AND 31.35
  AND ST_Y(location::geometry) > public.alexandria_coastline_lat(ST_X(location::geometry)) + 0.001;

-- Extend CHECK constraints on transit_stops.stop_type and transit_lines.mode
DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.transit_stops'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%stop_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.transit_stops DROP CONSTRAINT %I', c_name);
  END LOOP;

  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.transit_lines'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%mode%'
  LOOP
    EXECUTE format('ALTER TABLE public.transit_lines DROP CONSTRAINT %I', c_name);
  END LOOP;
END $$;

ALTER TABLE public.transit_stops
  ADD CONSTRAINT transit_stops_stop_type_check
  CHECK (stop_type IN ('bus', 'tram', 'metro', 'train', 'microbus', 'minibus'));

ALTER TABLE public.transit_lines
  ADD CONSTRAINT transit_lines_mode_check
  CHECK (mode IN ('bus', 'tram', 'metro', 'microbus', 'minibus'));

-- Seed realistic Alexandria & Cairo microbus/minibus stands (inland verified coords)
INSERT INTO public.transit_stops (
  name_ar, stop_type, line_name_ar, location,
  is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly
)
SELECT
  v.name_ar, v.stop_type, v.line_name_ar,
  ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.is_wheelchair_accessible, v.has_visual_displays, v.has_audio_announcements, v.is_quiet_friendly
FROM (
  VALUES
    ('موقف محطة مصر', 'microbus', 'مشروع طريق أبو قير (محطة مصر - فيكتوريا)', 31.1932, 29.9056, false, false, false, false),
    ('موقف المندرة', 'microbus', 'مشروع الكورنيش (بحري - المندرة)', 31.2705, 30.0155, false, false, false, false),
    ('موقف فيكتوريا', 'microbus', 'مشروع طريق أبو قير (محطة مصر - فيكتوريا)', 31.2462, 29.9752, false, false, false, false),
    ('موقف بحري', 'microbus', 'مشروع الكورنيش (بحري - المندرة)', 31.2045, 29.8825, false, false, false, false),
    ('موقف سموحة', 'microbus', 'ميكروباص محطة الرمل - سموحة', 31.2118, 29.9412, false, false, false, true),
    ('موقف رمسيس', 'microbus', 'ميكروباص رمسيس - وسط البلد', 30.0626, 31.2468, false, false, false, false)
) AS v(
  name_ar, stop_type, line_name_ar, lat, lng,
  is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly
)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_stops ts WHERE ts.name_ar = v.name_ar
);

-- Seed realistic Egyptian microbus & minibus lines
INSERT INTO public.transit_lines (
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes,
  is_wheelchair_accessible, estimated_fare_egp, is_low_floor
)
SELECT
  v.route_number, v.mode, v.line_name_ar, v.waypoints_ar,
  v.first_departure, v.last_departure, v.frequency_minutes,
  v.is_wheelchair_accessible, v.estimated_fare_egp, v.is_low_floor
FROM (
  VALUES
    (
      'مشروع الكورنيش',
      'microbus',
      'مشروع الكورنيش (بحري - المندرة)',
      ARRAY['موقف بحري', 'محطة الرمل', 'الشاطبي', 'ستانلي', 'جليم', 'سيدي بشر', 'موقف المندرة'],
      '05:30 ص', '01:00 ص', 3, false, 8.0, false
    ),
    (
      'مشروع أبو قير',
      'microbus',
      'مشروع طريق أبو قير (محطة مصر - فيكتوريا)',
      ARRAY['موقف محطة مصر', 'الشاطبي', 'الإبراهيمية', 'سيدي جابر', 'رشدي', 'جناكليس', 'موقف فيكتوريا'],
      '05:30 ص', '12:30 ص', 4, false, 7.0, false
    ),
    (
      'ميكروباص سموحة',
      'microbus',
      'ميكروباص محطة الرمل - سموحة',
      ARRAY['محطة الرمل', 'محرم بك', 'موقف سموحة'],
      '06:00 ص', '12:00 ص', 5, false, 6.0, false
    ),
    (
      'ميني باص الكورنيش',
      'minibus',
      'ميني باص الكورنيش (محطة الرمل - المندرة)',
      ARRAY['محطة الرمل', 'الشاطبي', 'ستانلي', 'جليم', 'سيدي بشر', 'موقف المندرة'],
      '06:30 ص', '11:30 م', 10, true, 10.0, false
    )
) AS v(
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes,
  is_wheelchair_accessible, estimated_fare_egp, is_low_floor
)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines tl WHERE tl.line_name_ar = v.line_name_ar
);
