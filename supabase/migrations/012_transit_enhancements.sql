-- 012_transit_enhancements.sql
-- Fares, low-floor vehicle indicators, and community transit stop reports

-- 1. Extend transit_lines with fare and low_floor attributes
ALTER TABLE public.transit_lines
  ADD COLUMN IF NOT EXISTS estimated_fare_egp NUMERIC(5,2) DEFAULT 5.00,
  ADD COLUMN IF NOT EXISTS is_low_floor BOOLEAN DEFAULT FALSE;

-- 2. Create transit_stop_reports for community verification
CREATE TABLE IF NOT EXISTS public.transit_stop_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stop_id UUID NOT NULL REFERENCES public.transit_stops(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  platform_ramp_ok BOOLEAN,
  vehicle_low_floor_ok BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transit_stop_reports_stop_id
  ON public.transit_stop_reports(stop_id);

ALTER TABLE public.transit_stop_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read transit stop reports" ON public.transit_stop_reports;
CREATE POLICY "Public read transit stop reports"
  ON public.transit_stop_reports FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Authenticated insert transit stop reports" ON public.transit_stop_reports;
CREATE POLICY "Authenticated insert transit stop reports"
  ON public.transit_stop_reports FOR INSERT
  TO authenticated
  WITH CHECK (TRUE);

-- Grant appropriate permissions
GRANT SELECT, INSERT ON public.transit_stop_reports TO authenticated, anon;
GRANT ALL ON public.transit_stop_reports TO service_role;

-- 3. Seed realistic estimated fares and low floor status
UPDATE public.transit_lines
SET estimated_fare_egp = 5.00, is_low_floor = TRUE
WHERE route_number = 'ترام 1';

UPDATE public.transit_lines
SET estimated_fare_egp = 5.00, is_low_floor = FALSE
WHERE route_number = 'ترام 2';

UPDATE public.transit_lines
SET estimated_fare_egp = 7.00, is_low_floor = FALSE
WHERE route_number = 'أتوبيس 15';

UPDATE public.transit_lines
SET estimated_fare_egp = 10.00, is_low_floor = TRUE
WHERE route_number = 'أتوبيس 215';
