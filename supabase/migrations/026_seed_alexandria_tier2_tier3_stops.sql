-- 026_seed_alexandria_tier2_tier3_stops.sql
-- Idempotent seed for the Alexandria Tier 2 (district) and Tier 3
-- (neighbourhood / feeder) network used by semantic zoom on /transit-map.
--
-- Run after 025b_transit_semantic_tiers.sql (or after the equivalent columns
-- exist). Every statement is safe to re-run.

-- 0. Safety: make sure the semantic-zoom columns exist even if the earlier
--    migration was skipped on this project.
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

-- 1. Arabic-name normalization helper. It folds alef/teh-marbuta/ya variants
--    so the seed can match existing rows even when the live data uses a
--    different spelling (e.g. الإبراهيمية / الابراهيميه).
CREATE OR REPLACE FUNCTION public.normalize_transit_stop_name(p_name TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT regexp_replace(
    translate(btrim(coalesce(p_name, '')), 'أإآةى', 'ااهي'),
    '\s+',
    ' ',
    'g'
  );
$$;

-- 2. Normalize the Abu Qir spelling used by the old 36-hub dataset.
UPDATE public.transit_stops
SET name_ar = 'أبو قير'
WHERE public.normalize_transit_stop_name(name_ar) = public.normalize_transit_stop_name('أبوقير')
  AND NOT EXISTS (
    SELECT 1
    FROM public.transit_stops AS existing
    WHERE public.normalize_transit_stop_name(existing.name_ar) =
          public.normalize_transit_stop_name('أبو قير')
  );

UPDATE public.transit_lines
SET waypoints_ar = array_replace(waypoints_ar, 'أبوقير', 'أبو قير')
WHERE 'أبوقير' = ANY(waypoints_ar);

-- 3. Insert missing Tier 2 / Tier 3 stops.
--    parent_hub_id is resolved in step 5 after every parent row exists.
WITH seed(
  name_ar, stop_type, line_name_ar, lat, lng,
  wheelchair, visual, audio, quiet, tier, parent_name
) AS (
  VALUES
    -- East & coastal / tram feeder stops
    ('الأزاريطة', 'tram', 'ترام الرمل - الأزاريطة', 31.2040, 29.9063, true, true, false, true, 3, 'محطة الرمل'),
    ('كامب شيزار', 'tram', 'ترام الرمل - كامب شيزار', 31.2084, 29.9365, true, false, false, false, 3, 'محطة الرمل'),
    ('الجامعة', 'tram', 'ترام الرمل - الجامعة', 31.2108, 29.9199, true, false, false, false, 3, 'الشاطبي'),
    ('سبورتنج الصغرى', 'tram', 'ترام الرمل - سبورتنج الصغرى', 31.2169, 29.9302, true, false, false, false, 3, 'سيدي جابر'),
    ('كليوباترا', 'tram', 'ترام الرمل - كليوباترا', 31.2226, 29.9370, true, false, false, false, 3, 'سيدي جابر'),
    ('سيدي جابر الشيخ', 'tram', 'ترام الرمل - سيدي جابر الشيخ', 31.2235, 29.9417, true, false, false, false, 3, 'سيدي جابر'),
    ('مصطفى كامل', 'tram', 'ترام الرمل - مصطفى كامل', 31.2243, 29.9452, true, false, false, true, 3, 'سيدي جابر'),
    ('رشدي', 'tram', 'ترام الرمل - رشدي', 31.2315, 29.9502, true, false, false, true, 2, NULL),
    ('كفر عبده', 'minibus', 'كفر عبده - سيدي جابر', 31.2253, 29.9542, false, false, false, true, 3, 'سيدي جابر'),
    ('صفر', 'tram', 'ترام الرمل - صفر', 31.2360, 29.9648, true, false, false, true, 3, 'باكوس'),
    ('ونجت', 'minibus', 'ونجت - سموحة', 31.2200, 29.9600, false, false, false, true, 3, 'سموحة'),
    ('زيزينيا', 'tram', 'ترام الرمل - زيزينيا', 31.2413, 29.9628, true, false, false, true, 2, NULL),
    ('ثروت', 'tram', 'ترام الرمل - ثروت', 31.2488, 29.9697, true, false, false, true, 3, 'سان ستيفانو'),
    ('الفنون الجميلة', 'tram', 'ترام الرمل - الفنون الجميلة', 31.2405, 29.9617, true, false, false, true, 3, 'سان ستيفانو'),
    ('لوران', 'tram', 'ترام الرمل - لوران', 31.2498, 29.9745, true, false, false, true, 2, NULL),
    ('السرايا', 'tram', 'ترام الرمل - السرايا', 31.2517, 29.9744, true, false, false, true, 3, 'سيدي بشر'),
    ('ميرامار', 'minibus', 'ميرامار - سيدي بشر', 31.2600, 29.9950, false, false, false, true, 3, 'سيدي بشر'),
    ('المعمورة الشاطئ', 'bus', 'المعمورة الشاطئ - المنتزه', 31.2883, 30.0310, true, false, false, true, 3, 'المنتزه'),
    ('الطابية', 'microbus', 'الطابية - أبو قير', 31.2950, 30.0500, false, false, false, true, 3, 'أبو قير'),
    ('أبو قير', 'bus', 'أبو قير - محطة مصر', 31.3203, 30.0642, true, false, false, false, 2, NULL),
    ('جناكليس', 'tram', 'ترام الرمل - جناكليس', 31.2395, 29.9640, true, false, false, true, 2, NULL),

    -- Central, harbor & inland stops
    ('رأس التين', 'bus', 'رأس التين - بحري', 31.2000, 29.8670, false, false, false, false, 3, 'بحري'),
    ('الأنفوشي', 'bus', 'الأنفوشي - بحري', 31.2052, 29.8780, false, false, false, false, 3, 'بحري'),
    ('راغب', 'tram', 'راغب - محطة مصر', 31.1856, 29.9048, false, false, false, false, 3, 'محطة مصر'),
    ('غيط العنب', 'tram', 'غيط العنب - محطة مصر', 31.1800, 29.9048, false, false, false, false, 3, 'محطة مصر'),
    ('الحضرة', 'bus', 'الحضرة - الإبراهيمية', 31.2041, 29.9299, true, false, false, false, 3, 'الإبراهيمية'),
    ('كوبري النزهة', 'minibus', 'كوبري النزهة - النزهة', 31.2010, 29.9630, false, false, false, false, 3, 'النزهة'),
    ('جرين بلازا', 'minibus', 'جرين بلازا - سموحة', 31.2062, 29.9656, true, false, false, false, 3, 'سموحة'),
    ('ميدان فيكتور عمانويل', 'minibus', 'ميدان فيكتور عمانويل - سموحة', 31.2145, 29.9457, true, false, false, false, 3, 'سموحة'),
    ('السيوف', 'bus', 'السيوف - فيكتوريا', 31.2365, 29.9909, true, false, false, false, 2, NULL),

    -- West Alexandria stops
    ('أبو يوسف', 'microbus', 'أبو يوسف - الدخيلة', 31.1450, 29.8300, false, false, false, false, 3, 'الدخيلة')
),
missing AS (
  SELECT seed.*
  FROM seed
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.transit_stops AS existing
    WHERE public.normalize_transit_stop_name(existing.name_ar) =
          public.normalize_transit_stop_name(seed.name_ar)
  )
)
INSERT INTO public.transit_stops (
  name_ar,
  stop_type,
  line_name_ar,
  location,
  is_wheelchair_accessible,
  has_visual_displays,
  has_audio_announcements,
  is_quiet_friendly,
  tier
)
SELECT
  missing.name_ar,
  missing.stop_type,
  missing.line_name_ar,
  extensions.ST_SetSRID(
    extensions.ST_MakePoint(missing.lng, missing.lat),
    4326
  )::extensions.geography,
  missing.wheelchair,
  missing.visual,
  missing.audio,
  missing.quiet,
  missing.tier
FROM missing;

-- 4. Tier backfill for the complete network (existing 36 hubs + new stops).
--    Reset everything to Tier 2 first so legacy rows such as الموقف الجديد
--    do not remain Tier 1, then promote the explicit hub / feeder names.
UPDATE public.transit_stops
SET tier = 2
WHERE tier IS DISTINCT FROM 2;

UPDATE public.transit_stops
SET tier = 1
WHERE public.normalize_transit_stop_name(name_ar) IN (
  public.normalize_transit_stop_name('محطة مصر'),
  public.normalize_transit_stop_name('محطة الرمل'),
  public.normalize_transit_stop_name('المنشية'),
  public.normalize_transit_stop_name('سيدي جابر'),
  public.normalize_transit_stop_name('سموحة'),
  public.normalize_transit_stop_name('فيكتوريا'),
  public.normalize_transit_stop_name('المندرة'),
  public.normalize_transit_stop_name('الورديان'),
  public.normalize_transit_stop_name('محرم بك'),
  public.normalize_transit_stop_name('البيطاش')
);

UPDATE public.transit_stops
SET tier = 3
WHERE public.normalize_transit_stop_name(name_ar) IN (
  public.normalize_transit_stop_name('مصطفى كامل'),
  public.normalize_transit_stop_name('الطابية'),
  public.normalize_transit_stop_name('سبورتنج'),
  public.normalize_transit_stop_name('فلمنج'),
  public.normalize_transit_stop_name('جليم'),
  public.normalize_transit_stop_name('الأزاريطة'),
  public.normalize_transit_stop_name('كامب شيزار'),
  public.normalize_transit_stop_name('الجامعة'),
  public.normalize_transit_stop_name('سبورتنج الصغرى'),
  public.normalize_transit_stop_name('كليوباترا'),
  public.normalize_transit_stop_name('سيدي جابر الشيخ'),
  public.normalize_transit_stop_name('كفر عبده'),
  public.normalize_transit_stop_name('صفر'),
  public.normalize_transit_stop_name('ونجت'),
  public.normalize_transit_stop_name('ميرامار'),
  public.normalize_transit_stop_name('ثروت'),
  public.normalize_transit_stop_name('الفنون الجميلة'),
  public.normalize_transit_stop_name('السرايا'),
  public.normalize_transit_stop_name('المعمورة الشاطئ'),
  public.normalize_transit_stop_name('رأس التين'),
  public.normalize_transit_stop_name('الأنفوشي'),
  public.normalize_transit_stop_name('راغب'),
  public.normalize_transit_stop_name('غيط العنب'),
  public.normalize_transit_stop_name('الحضرة'),
  public.normalize_transit_stop_name('كوبري النزهة'),
  public.normalize_transit_stop_name('جرين بلازا'),
  public.normalize_transit_stop_name('ميدان فيكتور عمانويل'),
  public.normalize_transit_stop_name('أبو يوسف')
);

-- 5. Hub-and-spoke parent links. Explicit names win; any remaining Tier 3
--    feeder falls back to the nearest Tier 1/2 hub in step 6.
UPDATE public.transit_stops
SET parent_hub_id = NULL
WHERE tier <= 2;

UPDATE public.transit_stops AS child
SET parent_hub_id = (
  SELECT parent.id
  FROM public.transit_stops AS parent
  WHERE parent.id <> child.id
    AND parent.tier <= 2
    AND public.normalize_transit_stop_name(parent.name_ar) =
        public.normalize_transit_stop_name(links.parent_name)
  ORDER BY parent.tier, parent.id
  LIMIT 1
)
FROM (VALUES
  ('مصطفى كامل', 'سيدي جابر'),
  ('الطابية', 'أبو قير'),
  ('سبورتنج', 'سيدي جابر'),
  ('فلمنج', 'سيدي جابر'),
  ('جليم', 'سيدي جابر'),
  ('الأزاريطة', 'محطة الرمل'),
  ('كامب شيزار', 'محطة الرمل'),
  ('سبورتنج الصغرى', 'سيدي جابر'),
  ('سيدي جابر الشيخ', 'سيدي جابر'),
  ('كليوباترا', 'سيدي جابر'),
  ('الجامعة', 'الشاطبي'),
  ('كفر عبده', 'سيدي جابر'),
  ('صفر', 'باكوس'),
  ('ونجت', 'سموحة'),
  ('ثروت', 'سان ستيفانو'),
  ('الفنون الجميلة', 'سان ستيفانو'),
  ('السرايا', 'سيدي بشر'),
  ('ميرامار', 'سيدي بشر'),
  ('المعمورة الشاطئ', 'المنتزه'),
  ('رأس التين', 'بحري'),
  ('الأنفوشي', 'بحري'),
  ('راغب', 'محطة مصر'),
  ('غيط العنب', 'محطة مصر'),
  ('الحضرة', 'الإبراهيمية'),
  ('كوبري النزهة', 'النزهة'),
  ('جرين بلازا', 'سموحة'),
  ('ميدان فيكتور عمانويل', 'سموحة'),
  ('أبو يوسف', 'الدخيلة')
) AS links(child_name, parent_name)
WHERE child.tier = 3
  AND public.normalize_transit_stop_name(child.name_ar) =
      public.normalize_transit_stop_name(links.child_name);

-- 6. Nearest-hub fallback for any feeder that still has no parent.
UPDATE public.transit_stops AS child
SET parent_hub_id = (
  SELECT parent.id
  FROM public.transit_stops AS parent
  WHERE parent.id <> child.id
    AND parent.tier <= 2
    AND parent.location IS NOT NULL
  ORDER BY parent.location <-> child.location
  LIMIT 1
)
WHERE child.tier = 3
  AND child.parent_hub_id IS NULL;

-- 7. Connect every stop to real lines. Existing route numbers are updated in
--    place; new feeder / corridor lines are inserted only once.
UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'محطة الرمل', 'الأزاريطة', 'الشاطبي', 'الجامعة', 'سبورتنج', 'كليوباترا',
  'سيدي جابر', 'مصطفى كامل', 'رشدي', 'بولكلي', 'فلمنج', 'باكوس', 'صفر',
  'جناكليس', 'سان ستيفانو', 'ثروت', 'لوران', 'السرايا', 'سيدي بشر',
  'ميامي', 'فيكتوريا'
]
WHERE route_number = 'ترام 1';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'محطة الرمل', 'الأزاريطة', 'الشاطبي', 'كامب شيزار', 'الإبراهيمية',
  'سبورتنج الصغرى', 'سيدي جابر الشيخ', 'مصطفى كامل', 'جليم',
  'الفنون الجميلة', 'ثروت', 'سان ستيفانو'
]
WHERE route_number = 'ترام 2';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'محطة مصر', 'راغب', 'غيط العنب', 'كرموز', 'القباري', 'الورديان'
]
WHERE route_number = 'ترام 3';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'الهانوفيل', 'البيطاش', 'الدخيلة', 'أبو يوسف', 'المكس', 'الورديان',
  'القباري', 'المنشية'
]
WHERE route_number = 'أتوبيس 10';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'رأس التين', 'الأنفوشي', 'بحري', 'المنشية', 'محطة الرمل', 'الشاطبي',
  'ستانلي', 'جليم', 'سان ستيفانو', 'لوران', 'السرايا', 'سيدي بشر', 'ميرامار', 'ميامي',
  'المندرة', 'المنتزه', 'المعمورة الشاطئ'
]
WHERE route_number = 'أتوبيس 15';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'محطة مصر', 'سيدي جابر', 'مصطفى كامل', 'فيكتوريا', 'العصافرة',
  'المندرة', 'المنتزه', 'أبو قير'
]
WHERE route_number = 'أتوبيس 21';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'فيكتوريا', 'الساعة', 'السيوف', 'العوايد'
]
WHERE route_number = 'ميكروباص 2';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'محطة مصر', 'الإبراهيمية', 'سبورتنج', 'ستانلي', 'جليم', 'سيدي بشر',
  'ميامي', 'العصافرة'
]
WHERE route_number = 'ميكروباص 3';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'الموقف الجديد', 'محرم بك', 'سموحة', 'ونجت', 'سيدي جابر'
]
WHERE route_number = 'ميني باص 7';

UPDATE public.transit_lines
SET waypoints_ar = ARRAY[
  'محطة مصر', 'محرم بك', 'الحضرة', 'سموحة', 'ميدان فيكتور عمانويل',
  'جرين بلازا', 'كوبري النزهة', 'النزهة', 'السيوف', 'العوايد'
]
WHERE route_number = 'ميني باص 12';

INSERT INTO public.transit_lines (
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes,
  estimated_fare_egp, is_wheelchair_accessible, is_low_floor
)
SELECT
  'مشروع شرق', 'microbus',
  'مشروع شرق الإسكندرية (محطة الرمل - فيكتوريا)',
  ARRAY[
    'محطة الرمل', 'الأزاريطة', 'كامب شيزار', 'الإبراهيمية', 'سبورتنج',
    'كليوباترا', 'سيدي جابر', 'مصطفى كامل', 'رشدي', 'كفر عبده', 'بولكلي',
    'فلمنج', 'جليم', 'زيزينيا', 'سان ستيفانو', 'ثروت', 'لوران', 'السرايا',
    'سيدي بشر', 'ميرامار', 'ميامي', 'العصافرة', 'فيكتوريا'
  ],
  '05:30 ص', '12:30 ص', 5, 8, false, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines WHERE route_number = 'مشروع شرق'
);

INSERT INTO public.transit_lines (
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes,
  estimated_fare_egp, is_wheelchair_accessible, is_low_floor
)
SELECT
  'مشروع كورنيش', 'microbus',
  'مشروع كورنيش الإسكندرية (بحري - أبو قير)',
  ARRAY[
    'بحري', 'رأس التين', 'الأنفوشي', 'المنشية', 'محطة الرمل', 'الشاطبي',
    'ستانلي', 'جليم', 'سيدي بشر', 'ميرامار', 'ميامي', 'المندرة', 'المنتزه',
    'المعمورة الشاطئ', 'الطابية', 'أبو قير'
  ],
  '05:30 ص', '01:00 ص', 5, 10, false, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines WHERE route_number = 'مشروع كورنيش'
);

INSERT INTO public.transit_lines (
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes,
  estimated_fare_egp, is_wheelchair_accessible, is_low_floor
)
SELECT
  'مشروع غرب', 'microbus',
  'مشروع غرب الإسكندرية (الهانوفيل - الموقف الجديد)',
  ARRAY[
    'الهانوفيل', 'البيطاش', 'أبو يوسف', 'الدخيلة', 'المكس', 'الورديان',
    'القباري', 'غيط العنب', 'راغب', 'كرموز', 'محطة مصر', 'الموقف الجديد'
  ],
  '05:30 ص', '12:00 ص', 5, 8, false, false
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines WHERE route_number = 'مشروع غرب'
);

-- 8. Keep the transit RPC in sync with the semantic-zoom columns.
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

-- 9. Data-quality guards: no corrupted names and no offshore coordinates.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.transit_stops WHERE name_ar LIKE '%?%') THEN
    RAISE EXCEPTION 'transit_stops still contains corrupted ? names';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.transit_stops
    WHERE extensions.ST_Y(location::extensions.geometry) < 31.00
       OR extensions.ST_Y(location::extensions.geometry) > 31.325
       OR extensions.ST_X(location::extensions.geometry) < 29.70
       OR extensions.ST_X(location::extensions.geometry) > 30.11
  ) THEN
    RAISE EXCEPTION 'transit_stops contains coordinates outside Alexandria land bounds';
  END IF;
END
$$;

COMMENT ON COLUMN public.transit_stops.tier IS
  'Semantic zoom tier: 1 = mega-hub, 2 = district, 3 = feeder.';
COMMENT ON COLUMN public.transit_stops.parent_hub_id IS
  'Tier 1/2 parent hub for a Tier 3 feeder stop.';
