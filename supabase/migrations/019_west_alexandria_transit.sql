-- 019_west_alexandria_transit.sql
-- Comprehensive West Alexandria public & local transit coverage:
-- Stops: Al Wardiyan, Al Max St, Mina Al Basal, Al Qabbari, Al Metras, Karmouz,
--        Pompey's Pillar, Gheit Al Enab, Ragheb, Al Max, Al Dekheila, Bitash, Hanoville,
--        plus transfer links to Mansheya, Mahatet Masr, Raml Station, Shatby, Sidi Gaber.
-- Lines: Yellow City Tram, Microbus (مشروع), Bus & Minibus.

-- Ensure CHECK constraints allow microbus & minibus on live DB
ALTER TABLE public.transit_stops
  DROP CONSTRAINT IF EXISTS transit_stops_stop_type_check;
ALTER TABLE public.transit_stops
  ADD CONSTRAINT transit_stops_stop_type_check
  CHECK (stop_type IN ('bus', 'tram', 'metro', 'train', 'microbus', 'minibus'));

ALTER TABLE public.transit_lines
  DROP CONSTRAINT IF EXISTS transit_lines_mode_check;
ALTER TABLE public.transit_lines
  ADD CONSTRAINT transit_lines_mode_check
  CHECK (mode IN ('bus', 'tram', 'metro', 'microbus', 'minibus'));

INSERT INTO public.transit_stops (
  name_ar,
  stop_type,
  line_name_ar,
  location,
  is_wheelchair_accessible,
  has_visual_displays,
  has_audio_announcements,
  is_quiet_friendly
)
SELECT
  v.name_ar,
  v.stop_type,
  v.line_name_ar,
  ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.is_wheelchair_accessible,
  v.has_visual_displays,
  v.has_audio_announcements,
  v.is_quiet_friendly
FROM (
  VALUES
    -- West Alexandria Hubs & Stops (strictly inland)
    ('موقف الورديان', 'microbus', 'مشروع الورديان – القباري – المنشية – محطة الرمل', 31.1711, 29.8754, FALSE, FALSE, FALSE, FALSE),
    ('محطة ترام الورديان', 'tram', 'ترام المدينة — خط الورديان – كرموز – محطة الرمل', 31.1722, 29.8768, FALSE, TRUE, FALSE, FALSE),
    ('شارع المكس (الورديان)', 'microbus', 'مشروع المكس – الدخيلة – الورديان – المنشية', 31.1688, 29.8695, FALSE, FALSE, FALSE, FALSE),
    ('مينا البصل', 'microbus', 'مشروع الورديان – القباري – المنشية – محطة الرمل', 31.1825, 29.8872, FALSE, FALSE, FALSE, FALSE),
    ('موقف القباري', 'microbus', 'مشروع الورديان – القباري – المنشية – محطة الرمل', 31.1792, 29.8840, FALSE, FALSE, FALSE, FALSE),
    ('المتراس', 'microbus', 'مشروع الورديان – القباري – المنشية – محطة الرمل', 31.1745, 29.8798, FALSE, FALSE, FALSE, FALSE),
    ('محطة ترام كرموز', 'tram', 'ترام المدينة — خط الورديان – كرموز – محطة الرمل', 31.1828, 29.8955, FALSE, TRUE, FALSE, FALSE),
    ('عمود السواري (كرموز)', 'tram', 'ترام المدينة — خط غيط العنب – كرموز – محطة الرمل', 31.1826, 29.8964, FALSE, FALSE, FALSE, TRUE),
    ('غيط العنب', 'tram', 'ترام المدينة — خط غيط العنب – كرموز – محطة الرمل', 31.1778, 29.8982, FALSE, FALSE, FALSE, FALSE),
    ('راغب باشا', 'tram', 'ترام المدينة — خط غيط العنب – كرموز – محطة الرمل', 31.1852, 29.8998, FALSE, FALSE, FALSE, FALSE),
    ('المكس', 'microbus', 'مشروع المكس – الدخيلة – الورديان – المنشية', 31.1585, 29.8520, FALSE, FALSE, FALSE, FALSE),
    ('الدخيلة', 'microbus', 'مشروع المكس – الدخيلة – الورديان – المنشية', 31.1435, 29.8255, FALSE, FALSE, FALSE, FALSE),
    ('البيطاش - العجمي', 'microbus', 'مشروع العجمي – المكس – الورديان – المنشية', 31.1242, 29.7928, FALSE, FALSE, FALSE, FALSE),
    ('الهانوفيل - العجمي', 'microbus', 'مشروع العجمي – المكس – الورديان – المنشية', 31.1065, 29.7712, FALSE, FALSE, FALSE, FALSE),
    ('موقف أتوبيس الورديان', 'bus', 'أتوبيس نقل عام — الورديان – القباري – سيدي جابر', 31.1718, 29.8760, TRUE, TRUE, TRUE, FALSE),
    -- Transfer & Central/East Alexandria Links
    ('موقف المنشية', 'microbus', 'مشروع الورديان – القباري – المنشية – محطة الرمل', 31.1992, 29.8935, FALSE, FALSE, FALSE, FALSE),
    ('محطة مصر (الترام والميكروباص)', 'tram', 'ترام المدينة — خط الورديان – كرموز – محطة الرمل', 31.1932, 29.9062, TRUE, TRUE, FALSE, FALSE),
    ('محطة الرمل (موقف الميكروباص)', 'microbus', 'مشروع الورديان – القباري – المنشية – محطة الرمل', 31.1994, 29.9009, TRUE, TRUE, FALSE, FALSE),
    ('الشاطبي (أتوبيس النقل العام)', 'bus', 'أتوبيس نقل عام — الورديان – القباري – سيدي جابر', 31.2102, 29.9148, TRUE, TRUE, TRUE, FALSE),
    ('سيدي جابر (أتوبيس النقل العام)', 'bus', 'أتوبيس نقل عام — الورديان – القباري – سيدي جابر', 31.2195, 29.9422, TRUE, TRUE, TRUE, FALSE)
) AS v(name_ar, stop_type, line_name_ar, lat, lng, is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_stops existing WHERE existing.name_ar = v.name_ar
);

-- Seed core West Alexandria transit lines (idempotent)
INSERT INTO public.transit_lines (
  route_number,
  mode,
  line_name_ar,
  waypoints_ar,
  first_departure,
  last_departure,
  frequency_minutes,
  is_wheelchair_accessible
)
SELECT * FROM (
  VALUES
    -- Yellow City Tram
    (
      'ترام المدينة 1',
      'tram',
      'ترام المدينة (الأصفر) — خط الورديان – كرموز – محطة مصر – المنشية – محطة الرمل',
      ARRAY['الورديان', 'المتراس', 'القباري', 'كرموز', 'محطة مصر', 'المنشية', 'محطة الرمل'],
      '05:45 ص',
      '11:15 م',
      12,
      FALSE
    ),
    (
      'ترام المدينة 2',
      'tram',
      'ترام المدينة (الأصفر) — خط غيط العنب – راغب – كرموز – محطة مصر – محطة الرمل',
      ARRAY['غيط العنب', 'راغب', 'كرموز', 'عمود السواري', 'محطة مصر', 'محطة الرمل'],
      '06:00 ص',
      '11:00 م',
      15,
      FALSE
    ),
    -- Microbus (مشروع)
    (
      'مشروع الورديان - الرمل',
      'microbus',
      'مشروع الورديان – القباري – مينا البصل – المنشية – محطة الرمل',
      ARRAY['الورديان', 'المتراس', 'القباري', 'مينا البصل', 'المنشية', 'محطة الرمل'],
      '05:30 ص',
      '01:00 ص',
      4,
      FALSE
    ),
    (
      'مشروع كرموز - الرمل',
      'microbus',
      'مشروع كرموز – القباري – محطة مصر – محطة الرمل',
      ARRAY['كرموز', 'عمود السواري', 'القباري', 'محطة مصر', 'محطة الرمل'],
      '05:45 ص',
      '12:30 ص',
      5,
      FALSE
    ),
    (
      'مشروع المكس - المنشية',
      'microbus',
      'مشروع المكس – الدخيلة – شارع المكس – الورديان – المنشية',
      ARRAY['الدخيلة', 'المكس', 'شارع المكس', 'الورديان', 'مينا البصل', 'المنشية'],
      '05:30 ص',
      '12:30 ص',
      5,
      FALSE
    ),
    (
      'مشروع العجمي - محطة مصر',
      'microbus',
      'مشروع العجمي (الهانوفيل / البيطاش) – المكس – الورديان – المنشية / محطة مصر',
      ARRAY['الهانوفيل - العجمي', 'البيطاش - العجمي', 'الدخيلة', 'المكس', 'الورديان', 'المنشية', 'محطة مصر'],
      '05:00 ص',
      '01:30 ص',
      4,
      FALSE
    ),
    -- Bus & Minibus
    (
      'أتوبيس 108',
      'bus',
      'أتوبيس النقل العام (مكيف / منخفض الأرضية) — الورديان – القباري – محطة مصر – الشاطبي – سيدي جابر',
      ARRAY['الورديان', 'القباري', 'محطة مصر', 'الشاطبي', 'سيدي جابر'],
      '06:00 ص',
      '11:30 م',
      15,
      TRUE
    ),
    (
      'ميني باص العجمي - فيكتوريا',
      'minibus',
      'ميني باص العجمي – الورديان – محطة الرمل – سيدي جابر – فيكتوريا',
      ARRAY['الهانوفيل - العجمي', 'البيطاش - العجمي', 'المكس', 'الورديان', 'محطة الرمل', 'سيدي جابر', 'فيكتوريا'],
      '06:00 ص',
      '12:00 ص',
      10,
      FALSE
    )
) AS v(route_number, mode, line_name_ar, waypoints_ar, first_departure, last_departure, frequency_minutes, is_wheelchair_accessible)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines existing WHERE existing.route_number = v.route_number
);
