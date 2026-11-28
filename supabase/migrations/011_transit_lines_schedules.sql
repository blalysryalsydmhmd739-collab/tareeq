-- 011_transit_lines_schedules.sql
-- Transit lines, operating schedules, and route waypoints for Alexandria & Cairo

CREATE TABLE IF NOT EXISTS public.transit_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_number TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('bus', 'tram', 'metro')),
  line_name_ar TEXT NOT NULL,
  waypoints_ar TEXT[] NOT NULL DEFAULT '{}',
  first_departure TEXT NOT NULL DEFAULT '06:00 ص',
  last_departure TEXT NOT NULL DEFAULT '11:30 م',
  frequency_minutes INTEGER NOT NULL DEFAULT 10,
  is_wheelchair_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Link lines to stops via line_ids array
ALTER TABLE public.transit_stops ADD COLUMN IF NOT EXISTS line_ids UUID[] DEFAULT '{}';

ALTER TABLE public.transit_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read transit lines" ON public.transit_lines;
CREATE POLICY "Public read transit lines"
  ON public.transit_lines FOR SELECT
  USING (TRUE);

GRANT SELECT ON public.transit_lines TO anon, authenticated, service_role;

-- Seed realistic Alexandria routes with ordered waypoints and estimated operating schedules
INSERT INTO public.transit_lines (
  route_number, mode, line_name_ar, waypoints_ar,
  first_departure, last_departure, frequency_minutes, is_wheelchair_accessible
)
SELECT * FROM (
  VALUES
    (
      'ترام 1',
      'tram',
      'ترام الرمل — الخط الأزرق (محطة الرمل إلى فيكتوريا)',
      ARRAY['محطة الرمل', 'الأزاريطة', 'الشاطبي', 'الجامعة', 'سبورتنج', 'كليوباترا', 'سيدي جابر المحطة', 'مصطفى كامل', 'رشدي', 'بولكلي', 'فلمنج', 'باكوس', 'صفر', 'جناكليس', 'سان ستيفانو', 'ثروت', 'لوران', 'السرايا', 'سيدي بشر', 'ميامي', 'فيكتوريا'],
      '05:30 ص',
      '11:45 م',
      8,
      TRUE
    ),
    (
      'ترام 2',
      'tram',
      'ترام الرمل — الخط الأخضر (محطة الرمل إلى سان ستيفانو)',
      ARRAY['محطة الرمل', 'الأزاريطة', 'الشاطبي', 'كامب شيزار', 'الإبراهيمية', 'سبورتنج الصغرى', 'سيدي جابر الشيخ', 'مصطفى كامل', 'جليم', 'الفنون الجميلة', 'ثروت', 'سان ستيفانو'],
      '06:00 ص',
      '11:00 م',
      12,
      FALSE
    ),
    (
      'أتوبيس 15',
      'bus',
      'أتوبيس النقل العام — خط 15 (محطة مصر إلى العوايد عبر سموحة)',
      ARRAY['محطة مصر', 'محرم بك', 'موقف أتوبيس سموحة', 'ميدان فيكتور عمانويل', 'جرين بلازا', 'كوبري النزهة', 'العوايد'],
      '06:00 ص',
      '11:30 م',
      10,
      TRUE
    ),
    (
      'أتوبيس 215',
      'bus',
      'أتوبيس الكورنيش المكيف (بحري — القلعة إلى المنتزه والمعمورة)',
      ARRAY['رأس التين', 'الأنفوشي', 'بحري', 'المنشية', 'محطة الرمل', 'الشاطبي', 'موقف أتوبيس ستانلي', 'جليم', 'سيدي بشر', 'ميامي', 'المندرة', 'المنتزه', 'المعمورة الشاطئ'],
      '06:30 ص',
      '12:00 ص',
      15,
      TRUE
    )
) AS v(route_number, mode, line_name_ar, waypoints_ar, first_departure, last_departure, frequency_minutes, is_wheelchair_accessible)
WHERE NOT EXISTS (
  SELECT 1 FROM public.transit_lines existing WHERE existing.route_number = v.route_number
);
