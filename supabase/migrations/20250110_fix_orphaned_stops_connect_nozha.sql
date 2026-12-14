-- ============================================================================
-- Fix Orphaned Stops & Connect النزهة to Alexandria Transit Network
-- ============================================================================
-- This migration:
-- 1. Ensures النزهة stop exists with correct name
-- 2. Creates verified real-world routes connecting النزهة
-- 3. Fixes any other orphaned stops in Alexandria
-- ============================================================================

-- ============================================================================
-- PART 0: Ensure Required Columns Exist and Update Constraints
-- ============================================================================

-- Add city column to transit_stops if it doesn't exist
ALTER TABLE public.transit_stops
  ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'Alexandria';

-- Drop old mode constraint on transit_lines if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'transit_lines_mode_check'
      AND conrelid = 'public.transit_lines'::regclass
  ) THEN
    ALTER TABLE public.transit_lines DROP CONSTRAINT transit_lines_mode_check;
  END IF;
END $$;

-- Add new mode constraint that includes microbus and minibus
ALTER TABLE public.transit_lines
  ADD CONSTRAINT transit_lines_mode_check 
  CHECK (mode IN ('bus', 'tram', 'metro', 'train', 'microbus', 'minibus'));

-- Also update stop_type constraint to allow microbus and minibus
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'transit_stops_stop_type_check'
      AND conrelid = 'public.transit_stops'::regclass
  ) THEN
    ALTER TABLE public.transit_stops DROP CONSTRAINT transit_stops_stop_type_check;
  END IF;
END $$;

ALTER TABLE public.transit_stops
  ADD CONSTRAINT transit_stops_stop_type_check 
  CHECK (stop_type IN ('bus', 'tram', 'metro', 'train', 'microbus', 'minibus'));

-- ============================================================================
-- PART 1: Ensure النزهة Stop Exists with Proper Name
-- ============================================================================

-- Insert النزهة stop with proper coordinates and attributes
INSERT INTO public.transit_stops (
  name_ar, 
  stop_type, 
  line_name_ar, 
  location,
  city,
  tier,
  is_wheelchair_accessible, 
  has_visual_displays, 
  has_audio_announcements, 
  is_quiet_friendly
)
VALUES (
  'النزهة',
  'minibus',
  'النزهة - سموحة',
  ST_SetSRID(ST_MakePoint(29.9585, 31.1985), 4326)::geography,
  'Alexandria',
  2,
  true,
  false,
  false,
  false
)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- PART 2: Create Real-World Routes Connecting النزهة
-- ============================================================================

-- Route: سموحة ↔ النزهة ↔ العوايد (microbus)
-- Official Alexandria microbus line connecting Smouha to Al-Awayed via Nozha
-- Fare: 7.5 EGP for النزهة ↔ العوايد segment (2026 official fares)
INSERT INTO public.transit_lines (
  route_number, 
  mode, 
  line_name_ar, 
  waypoints_ar,
  first_departure, 
  last_departure, 
  frequency_minutes,
  is_wheelchair_accessible, 
  estimated_fare_egp, 
  is_low_floor
)
VALUES (
  'سموحة ↔ النزهة ↔ العوايد',
  'microbus',
  'سموحة ↔ النزهة ↔ العوايد',
  ARRAY['سموحة', 'النزهة', 'العوايد']::text[],
  '06:00 ص',
  '11:30 م',
  10,
  false,
  7.50,
  false
)
ON CONFLICT DO NOTHING;

-- Route: محطة مصر ↔ النزهة ↔ العوايد
-- Main inland corridor connecting central terminals to eastern districts
INSERT INTO public.transit_lines (
  route_number, 
  mode, 
  line_name_ar, 
  waypoints_ar,
  first_departure, 
  last_departure, 
  frequency_minutes,
  is_wheelchair_accessible, 
  estimated_fare_egp, 
  is_low_floor
)
VALUES (
  'محطة مصر ↔ النزهة ↔ العوايد',
  'microbus',
  'محطة مصر ↔ النزهة ↔ العوايد',
  ARRAY['محطة مصر', 'محرم بك', 'سموحة', 'النزهة', 'العوايد']::text[],
  '06:00 ص',
  '11:30 م',
  12,
  true,
  9.00,
  false
)
ON CONFLICT DO NOTHING;

-- Route: سيدي جابر ↔ النزهة ↔ العوايد
-- Connects eastern coastal interchange (Sidi Gaber) to inland Nozha/Green Plaza
INSERT INTO public.transit_lines (
  route_number, 
  mode, 
  line_name_ar, 
  waypoints_ar,
  first_departure, 
  last_departure, 
  frequency_minutes,
  is_wheelchair_accessible, 
  estimated_fare_egp, 
  is_low_floor
)
VALUES (
  'سيدي جابر ↔ النزهة ↔ العوايد',
  'minibus',
  'سيدي جابر ↔ النزهة ↔ العوايد',
  ARRAY['سيدي جابر', 'سموحة', 'النزهة', 'العوايد']::text[],
  '06:00 ص',
  '11:30 م',
  12,
  false,
  8.00,
  false
)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- PART 3: Update Existing Lines to Include النزهة in Waypoints
-- ============================================================================

-- Update "الموقف الجديد ↔ سموحة ↔ العوايد" to include النزهة
UPDATE public.transit_lines
SET waypoints_ar = ARRAY['الموقف الجديد', 'سموحة', 'النزهة', 'العوايد']::text[]
WHERE route_number = 'الموقف الجديد ↔ سموحة ↔ العوايد'
  AND NOT (waypoints_ar @> ARRAY['النزهة']::text[]);

-- ============================================================================
-- PART 4: Fix Other Common Orphaned Stops in Alexandria
-- ============================================================================

-- Ensure جرين بلازا (Green Plaza) is connected as a Tier 3 stop near النزهة
INSERT INTO public.transit_stops (
  name_ar, 
  stop_type, 
  line_name_ar, 
  location,
  city,
  tier,
  parent_hub_id,
  is_wheelchair_accessible, 
  has_visual_displays, 
  has_audio_announcements, 
  is_quiet_friendly
)
SELECT
  'جرين بلازا',
  'minibus',
  'جرين بلازا - سموحة',
  ST_SetSRID(ST_MakePoint(29.9656, 31.2062), 4326)::geography,
  'Alexandria',
  3,
  nozha.id,
  true,
  false,
  false,
  false
FROM public.transit_stops nozha
WHERE nozha.name_ar = 'النزهة'
  AND nozha.city = 'Alexandria'
LIMIT 1
ON CONFLICT DO NOTHING;

-- Ensure كوبري النزهة (Nozha Bridge) is connected
INSERT INTO public.transit_stops (
  name_ar, 
  stop_type, 
  line_name_ar, 
  location,
  city,
  tier,
  parent_hub_id,
  is_wheelchair_accessible, 
  has_visual_displays, 
  has_audio_announcements, 
  is_quiet_friendly
)
SELECT
  'كوبري النزهة',
  'minibus',
  'كوبري النزهة - النزهة',
  ST_SetSRID(ST_MakePoint(29.963, 31.201), 4326)::geography,
  'Alexandria',
  3,
  nozha.id,
  false,
  false,
  false,
  false
FROM public.transit_stops nozha
WHERE nozha.name_ar = 'النزهة'
  AND nozha.city = 'Alexandria'
LIMIT 1
ON CONFLICT DO NOTHING;

-- Ensure ميدان فيكتور عمانويل (Victor Emmanuel Square) near سموحة is connected
INSERT INTO public.transit_stops (
  name_ar, 
  stop_type, 
  line_name_ar, 
  location,
  city,
  tier,
  parent_hub_id,
  is_wheelchair_accessible, 
  has_visual_displays, 
  has_audio_announcements, 
  is_quiet_friendly
)
SELECT
  'ميدان فيكتور عمانويل',
  'minibus',
  'ميدان فيكتور عمانويل - سموحة',
  ST_SetSRID(ST_MakePoint(29.9457, 31.2145), 4326)::geography,
  'Alexandria',
  3,
  smouha.id,
  true,
  false,
  false,
  false
FROM public.transit_stops smouha
WHERE smouha.name_ar = 'سموحة'
  AND smouha.city = 'Alexandria'
LIMIT 1
ON CONFLICT DO NOTHING;

-- ============================================================================
-- PART 5: Update fare for النزهة ↔ العوايد route if already exists
-- ============================================================================

UPDATE public.transit_lines
SET estimated_fare_egp = 7.50
WHERE route_number = 'النزهة ↔ العوايد'
  AND estimated_fare_egp != 7.50;
