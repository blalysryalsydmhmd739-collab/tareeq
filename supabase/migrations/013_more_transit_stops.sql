-- 013_more_transit_stops.sql
-- Seed additional distinct Alexandria & Cairo transit stops for accurate multi-stop routing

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
    ('محطة الرمل', 'tram', 'ترام الرمل — الخط الأزرق', 31.2008, 29.9001, true, true, true, false),
    ('محرم بك', 'bus', 'أتوبيس خط 15', 31.1928, 29.9212, true, false, true, false),
    ('الشاطبي', 'tram', 'ترام الرمل — الخط الأزرق', 31.2102, 29.9145, true, true, true, true),
    ('الإبراهيمية', 'tram', 'ترام الرمل — الخط الأخضر', 31.2134, 29.9278, true, true, false, true),
    ('سيدي جابر', 'tram', 'ترام الرمل — الخط الأزرق', 31.2192, 29.9422, true, true, true, false),
    ('سموحة', 'bus', 'أتوبيس خط 15', 31.2130, 29.9410, true, false, true, true),
    ('جليم', 'bus', 'أتوبيس الكورنيش المكيف', 31.2412, 29.9615, true, true, true, true),
    ('ستانلي', 'bus', 'أتوبيس الكورنيش المكيف', 31.2340, 29.9495, true, true, true, true),
    ('لوران', 'tram', 'ترام الرمل — الخط الأزرق', 31.2455, 29.9682, true, true, true, true),
    ('فيكتوريا', 'tram', 'ترام الرمل — الخط الأزرق', 31.2485, 29.9748, true, true, true, false),
    ('الورديان', 'bus', 'أتوبيس خط 15', 31.1782, 29.8745, false, false, true, false),
    ('التحرير (السادات)', 'metro', 'مترو الأنفاق — الخط الأول', 30.0444, 31.2357, true, true, true, false),
    ('الأوبرا', 'metro', 'مترو الأنفاق — الخط الثاني', 30.0419, 31.2249, true, true, true, true)
) AS v(
  name_ar,
  stop_type,
  line_name_ar,
  lat,
  lng,
  is_wheelchair_accessible,
  has_visual_displays,
  has_audio_announcements,
  is_quiet_friendly
)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.transit_stops ts
  WHERE ts.name_ar = v.name_ar
);
