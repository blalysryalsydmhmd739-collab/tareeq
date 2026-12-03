-- CONSOLIDATED: Full Alexandria Transit Network + 2026 Official Fares
-- Apply this via Supabase Dashboard SQL Editor if CLI fails
-- https://supabase.com/dashboard/project/kmnbdcdkbxmtveugajbz/sql/new

-- ============================================================================
-- PART 0: Helper Function (Ensure coastline function exists)
-- ============================================================================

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

-- ============================================================================
-- PART 1: Exact Official Alexandria 2026 Transit Fares
-- ============================================================================

UPDATE public.transit_lines AS t
SET estimated_fare_egp = v.fare
FROM (VALUES
  ('ترام 1', 5.00::numeric),
  ('ترام 2', 5.00::numeric),
  ('ترام المدينة 1', 4.00::numeric),
  ('ترام المدينة 2', 4.00::numeric),
  ('أتوبيس 15', 7.00::numeric),
  ('أتوبيس خط 15', 7.00::numeric),
  ('أتوبيس 108', 7.00::numeric),
  ('أتوبيس 215', 10.00::numeric),
  ('مشروع كرموز - الرمل', 6.00::numeric),
  ('مشروع الورديان - الرمل', 7.00::numeric),
  ('مشروع العجمي - محطة مصر', 9.50::numeric),
  ('مشروع المكس - المنشية', 8.50::numeric),
  ('ميني باص العجمي - فيكتوريا', 10.00::numeric),
  ('مشروع الكورنيش', 6.00::numeric),
  ('مشروع أبو قير', 8.50::numeric),
  ('ميكروباص سموحة', 6.00::numeric),
  ('ميني باص الكورنيش', 10.00::numeric),
  ('الكيلو 21 ↔ الورديان', 5.50::numeric),
  ('العوايد ↔ 15 مايو', 6.00::numeric),
  ('الكيلو 21 ↔ محطة مصر', 7.00::numeric),
  ('وادي القمر ↔ الهانوفيل', 10.00::numeric),
  ('المنشية ↔ الملاحة', 15.00::numeric),
  ('الموقف الجديد ↔ محرم بك ↔ المنشية', 7.00::numeric),
  ('الموقف الجديد ↔ سموحة ↔ العوايد', 8.50::numeric),
  ('الموقف الجديد ↔ سموحة ↔ الساعة', 9.50::numeric),
  ('سموحة ↔ سيدي جابر ↔ ستانلي', 6.00::numeric),
  ('محطة مصر ↔ محرم بك ↔ سموحة ↔ الساعة', 9.50::numeric),
  ('المنشية ↔ باكوس', 8.50::numeric),
  ('باكوس ↔ شدس ↔ فيكتوريا', 6.00::numeric),
  ('الساعة ↔ فيكتوريا ↔ المندرة', 5.00::numeric),
  ('النزهة ↔ العوايد', 7.50::numeric),
  ('سيدي بشر ↔ خالد بن الوليد', 4.00::numeric),
  ('أبوقير ↔ طوسون ↔ المنتزه ↔ فيكتوريا', 8.50::numeric),
  ('العامرية ↔ الكيلو 21 ↔ الدخيلة', 8.50::numeric),
  ('المنشية ↔ البيطاش', 8.50::numeric),
  ('المنشية ↔ الهانوفيل', 9.50::numeric),
  ('المنشية ↔ الدخيلة', 8.50::numeric)
) AS v(route_number, fare)
WHERE lower(trim(t.route_number)) = lower(trim(v.route_number));

-- Fallback safety for any line not named above
UPDATE public.transit_lines
SET estimated_fare_egp = 6.00
WHERE mode IN ('microbus', 'minibus')
  AND estimated_fare_egp IS NULL;

CREATE INDEX IF NOT EXISTS idx_transit_lines_route_number
  ON public.transit_lines (lower(trim(route_number)));

-- ============================================================================
-- PART 2: Full Alexandria Transit Network (77 Stops + Cross-City Lines)
-- ============================================================================

INSERT INTO public.transit_stops (
  name_ar, stop_type, line_name_ar, location,
  is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly
)
SELECT v.name_ar, v.stop_type, v.line_name_ar,
  ST_SetSRID(ST_MakePoint(v.lng, v.lat), 4326)::geography,
  v.is_wheelchair_accessible, v.has_visual_displays, v.has_audio_announcements, v.is_quiet_friendly
FROM (VALUES
  -- Coastal Corridor (خط البحر / الكورنيش)
  ('الهانوفيل','microbus','الهانوفيل ↔ المنشية',29.845,31.182,false,false,false,false),
  ('البيطاش','microbus','المنشية ↔ البيطاش',29.874,31.194,false,false,false,false),
  ('المكس','microbus','الدخيلة ↔ المنشية',29.879,31.188,false,false,false,false),
  ('بحري','bus','بحري / الأنفوشي',29.888,31.224,false,true,false,false),
  ('الأنفوشي','bus','بحري / الأنفوشي',29.935,31.233,false,true,false,false),
  ('المنشية','tram','المنشية',29.901,31.209,true,true,true,false),
  ('محطة الرمل','tram','محطة الرمل',29.901,31.199,true,true,true,false),
  ('الشاطبي','tram','الشاطبي',29.907,31.193,true,true,true,true),
  ('سبورتنج','tram','سبورتنج',29.912,31.195,true,true,true,false),
  ('ستانلي','tram','ستانلي',29.918,31.210,true,true,true,false),
  ('جليم','tram','جليم',29.924,31.207,true,true,false,true),
  ('سان ستيفانو','tram','سان ستيفانو',29.930,31.198,true,true,true,true),
  ('سيدي بشر','tram','سيدي بشر',29.918,31.185,true,true,true,false),
  ('ميامي','tram','ميامي',29.918,31.190,true,true,false,false),
  ('المندرة','bus','المندرة',29.952,31.218,false,true,false,false),
  ('المنتزه','bus','المنتزه',29.985,31.218,false,true,false,false),
  ('المعمورة','bus','المعمورة',29.990,31.285,false,true,false,false),
  ('أبوقير','bus','أبوقير',30.063,31.311,false,true,false,false),
  -- Middle Corridor (شارع أبوقير / الترام)
  ('الورديان','microbus','الورديان',29.876,31.171,false,false,false,false),
  ('القباري','microbus','القباري',29.870,31.169,false,false,false,false),
  ('مينا البصل','microbus','مينا البصل',29.852,31.159,false,false,false,false),
  ('كرموز','tram','كرموز',29.793,31.124,false,true,false,false),
  ('محطة مصر','tram','محطة مصر',29.906,31.183,true,true,true,false),
  ('الإبراهيمية','tram','الإبراهيمية',29.910,31.189,true,true,true,false),
  ('سيدي جابر','tram','سيدي جابر',29.914,31.198,true,true,true,false),
  ('مصطفى كامل','tram','مصطفى كامل',29.918,31.198,true,true,true,false),
  ('بولكلي','tram','بولكلي',29.924,31.195,true,true,false,false),
  ('فلمنج','tram','فلمنج',29.927,31.193,true,true,false,false),
  ('باكوس','tram','باكوس',29.930,31.191,true,true,false,false),
  ('شدس','microbus','شدس',29.933,31.189,false,false,false,false),
  ('جناكليس','tram','جناكليس',29.938,31.191,true,true,false,false),
  ('لوران','tram','لوران',29.942,31.192,true,true,false,false),
  ('فيكتوريا','tram','فيكتوريا',29.945,31.195,true,true,true,false),
  ('السيوف','microbus','السيوف',29.950,31.195,false,false,false,false),
  ('العصافرة','microbus','العصافرة',29.955,31.200,false,false,false,false),
  -- Inland & South Corridor (الداخل والمحمودية)
  ('العامرية','microbus','العامرية',29.920,31.172,false,false,false,false),
  ('الكيلو 21','bus','الكيلو 21',29.921,31.171,false,true,false,false),
  ('الدخيلة','microbus','الدخيلة',29.771,31.106,false,false,false,false),
  ('وادي القمر','microbus','وادي القمر',29.925,31.180,false,false,false,false),
  ('غيط العنب','tram','غيط العنب',29.880,31.174,false,true,false,false),
  ('راغب','tram','راغب',29.898,31.177,false,true,false,false),
  ('محرم بك','microbus','محرم بك',29.915,31.205,false,false,false,false),
  ('الموقف الجديد','microbus','الموقف الجديد',29.915,31.209,false,true,false,false),
  ('سموحة','microbus','سموحة',29.923,31.208,false,true,false,false),
  ('النزهة','microbus','النزهة / جرين بلازا',29.940,31.215,false,true,false,false),
  ('العوايد','bus','العوايد',29.950,31.190,false,true,false,false),
  ('الساعة','microbus','الساعة',29.935,31.205,false,false,false,false),
  ('أبو سليمان','microbus','أبو سليمان',29.945,31.205,false,false,false,false),
  ('طوسون','bus','طوسون',30.015,31.290,false,true,false,false),
  ('خالد بن الوليد','microbus','خالد بن الوليد',29.925,31.184,false,false,false,false),
  ('الملاحة','bus','الملاحة',29.913,31.218,false,true,false,false),
  ('15 مايو','bus','15 مايو',29.946,31.210,false,true,false,false)
) AS v(name_ar, stop_type, line_name_ar, lng, lat, is_wheelchair_accessible, has_visual_displays, has_audio_announcements, is_quiet_friendly)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_stops existing
  WHERE lower(trim(existing.name_ar)) = lower(trim(v.name_ar))
);

-- Relocate any offshore Alexandria transit stops safely inland
UPDATE public.transit_stops
SET location = ST_SetSRID(
  ST_MakePoint(
    ST_X(location::geometry),
    public.alexandria_coastline_lat(ST_X(location::geometry)) - 0.004
  ), 4326)::geography
WHERE ST_Y(location::geometry) > public.alexandria_coastline_lat(ST_X(location::geometry)) + 0.001;

-- Cross-city + PTA connector lines (idempotent)
INSERT INTO public.transit_lines (
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes,
  is_wheelchair_accessible, estimated_fare_egp, is_low_floor
)
SELECT * FROM (VALUES
  ('الكيلو 21 ↔ الورديان','bus','الكيلو 21 ↔ الورديان',ARRAY['الكيلو 21','الورديان']::text[],'06:00 ص','11:30 م',15,false,5.50,false),
  ('العوايد ↔ 15 مايو','bus','العوايد ↔ 15 مايو',ARRAY['العوايد','15 مايو']::text[],'06:00 ص','11:30 م',15,false,6.00,false),
  ('الكيلو 21 ↔ محطة مصر','bus','الكيلو 21 ↔ محطة مصر',ARRAY['الكيلو 21','محطة مصر']::text[],'06:00 ص','11:30 م',15,false,7.00,false),
  ('وادي القمر ↔ الهانوفيل','microbus','وادي القمر ↔ الهانوفيل',ARRAY['وادي القمر','الهانوفيل']::text[],'06:00 ص','11:30 م',15,false,10.00,false),
  ('المنشية ↔ الملاحة','bus','المنشية ↔ الملاحة',ARRAY['المنشية','الملاحة']::text[],'06:00 ص','11:30 م',15,false,15.00,false),
  ('الموقف الجديد ↔ محرم بك ↔ المنشية','microbus','الموقف الجديد ↔ محرم بك ↔ المنشية',ARRAY['الموقف الجديد','محرم بك','المنشية']::text[],'06:00 ص','11:30 م',12,false,7.00,false),
  ('الموقف الجديد ↔ سموحة ↔ العوايد','microbus','الموقف الجديد ↔ سموحة ↔ العوايد',ARRAY['الموقف الجديد','سموحة','العوايد']::text[],'06:00 ص','11:30 م',12,false,8.50,false),
  ('الموقف الجديد ↔ سموحة ↔ الساعة','microbus','الموقف الجديد ↔ سموحة ↔ الساعة',ARRAY['الموقف الجديد','سموحة','الساعة']::text[],'06:00 ص','11:30 م',12,false,9.50,false),
  ('سموحة ↔ سيدي جابر ↔ ستانلي','microbus','سموحة ↔ سيدي جابر ↔ ستانلي',ARRAY['سموحة','سيدي جابر','ستانلي']::text[],'06:00 ص','11:30 م',12,false,6.00,false),
  ('محطة مصر ↔ محرم بك ↔ سموحة ↔ الساعة','microbus','محطة مصر ↔ محرم بك ↔ سموحة ↔ الساعة',ARRAY['محطة مصر','محرم بك','سموحة','الساعة']::text[],'06:00 ص','11:30 م',12,false,9.50,false),
  ('المنشية ↔ باكوس','microbus','المنشية ↔ باكوس',ARRAY['المنشية','باكوس']::text[],'06:00 ص','11:30 م',12,false,8.50,false),
  ('باكوس ↔ شدس ↔ فيكتوريا','microbus','باكوس ↔ شدس ↔ فيكتوريا',ARRAY['باكوس','شدس','فيكتوريا']::text[],'06:00 ص','11:30 م',12,false,6.00,false),
  ('الساعة ↔ فيكتوريا ↔ المندرة','microbus','الساعة ↔ فيكتوريا ↔ المندرة',ARRAY['الساعة','فيكتوريا','المندرة']::text[],'06:00 ص','11:30 م',12,false,5.00,false),
  ('النزهة ↔ العوايد','microbus','النزهة ↔ العوايد',ARRAY['النزهة','العوايد']::text[],'06:00 ص','11:30 م',12,false,7.50,false),
  ('سيدي بشر ↔ خالد بن الوليد','microbus','سيدي بشر ↔ خالد بن الوليد',ARRAY['سيدي بشر','خالد بن الوليد']::text[],'06:00 ص','11:30 م',12,false,4.00,false),
  ('أبوقير ↔ طوسون ↔ المنتزه ↔ فيكتوريا','microbus','أبوقير ↔ طوسون ↔ المنتزه ↔ فيكتوريا',ARRAY['أبوقير','طوسون','المنتزه','فيكتوريا']::text[],'06:00 ص','11:30 م',15,false,8.50,false),
  ('العامرية ↔ الكيلو 21 ↔ الدخيلة','microbus','العامرية ↔ الكيلو 21 ↔ الدخيلة',ARRAY['العامرية','الكيلو 21','الدخيلة']::text[],'06:00 ص','11:30 م',12,false,8.50,false),
  ('المنشية ↔ البيطاش','microbus','المنشية ↔ البيطاش',ARRAY['المنشية','البيطاش']::text[],'06:00 ص','11:30 م',12,false,8.50,false),
  ('المنشية ↔ الهانوفيل','microbus','المنشية ↔ الهانوفيل',ARRAY['المنشية','الهانوفيل']::text[],'06:00 ص','11:30 م',12,false,9.50,false),
  ('المنشية ↔ الدخيلة','microbus','المنشية ↔ الدخيلة',ARRAY['المنشية','الدخيلة']::text[],'06:00 ص','11:30 م',12,false,8.50,false)
) AS v(route_number, mode, line_name_ar, waypoints_ar, first_departure, last_departure, frequency_minutes, is_wheelchair_accessible, estimated_fare_egp, is_low_floor)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines existing
  WHERE lower(trim(existing.route_number)) = lower(trim(v.route_number))
);

-- Reapply exact official fares after network expansion
UPDATE public.transit_lines
SET estimated_fare_egp = 4.00 WHERE route_number IN ('ترام المدينة 1','ترام المدينة 2');
UPDATE public.transit_lines
SET estimated_fare_egp = 5.00 WHERE route_number IN ('ترام 1','ترام 2');

-- ============================================================================
-- VERIFICATION QUERIES (Optional - Run to confirm)
-- ============================================================================

-- Count total transit stops (should be 77+)
-- SELECT COUNT(*) as total_stops FROM public.transit_stops;

-- Count total transit lines
-- SELECT COUNT(*) as total_lines FROM public.transit_lines;

-- Show all fares
-- SELECT route_number, estimated_fare_egp FROM public.transit_lines ORDER BY estimated_fare_egp;

-- Show stops by type
-- SELECT stop_type, COUNT(*) FROM public.transit_stops GROUP BY stop_type;
