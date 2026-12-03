-- 020: Exact official Alexandria Governorate 2026 transit fares.
-- Flat line fare per leg; never multiplied by stop count.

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

-- Fallback safety for any line not named above: exact short microbus range
-- for short West/Central services; leave named official rows untouched.
UPDATE public.transit_lines
SET estimated_fare_egp = 6.00
WHERE mode IN ('microbus', 'minibus')
  AND estimated_fare_egp IS NULL;

CREATE INDEX IF NOT EXISTS idx_transit_lines_route_number
  ON public.transit_lines (lower(trim(route_number)));
