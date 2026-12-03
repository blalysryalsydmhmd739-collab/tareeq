-- 022: Deduplicate overlapping Alexandria transit stops and merge references
-- Idempotent. Keeps the canonical stop and re-points all transit_line_stops foreign keys.

-- Step 1: Identify and merge duplicate stop pairs
-- البيطاش consolidation
DO $$ 
DECLARE
  canonical_bitash_id UUID;
  duplicate_bitash_ajami_id UUID;
BEGIN
  -- Find البيطاش (canonical)
  SELECT id INTO canonical_bitash_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'البيطاش' 
  ORDER BY created_at ASC 
  LIMIT 1;
  
  -- Find البيطاش - العجمي (duplicate)
  SELECT id INTO duplicate_bitash_ajami_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'البيطاش - العجمي' 
  LIMIT 1;
  
  IF canonical_bitash_id IS NOT NULL AND duplicate_bitash_ajami_id IS NOT NULL THEN
    -- Re-point any transit_line_stops references
    UPDATE public.transit_line_stops
    SET stop_id = canonical_bitash_id
    WHERE stop_id = duplicate_bitash_ajami_id;
    
    -- Delete duplicate
    DELETE FROM public.transit_stops WHERE id = duplicate_bitash_ajami_id;
    RAISE NOTICE 'Merged البيطاش - العجمي → البيطاش';
  END IF;
END $$;

-- الهانوفيل consolidation
DO $$ 
DECLARE
  canonical_hanoville_id UUID;
  duplicate_hanoville_ajami_id UUID;
BEGIN
  SELECT id INTO canonical_hanoville_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'الهانوفيل' 
  ORDER BY created_at ASC 
  LIMIT 1;
  
  SELECT id INTO duplicate_hanoville_ajami_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'الهانوفيل - العجمي' 
  LIMIT 1;
  
  IF canonical_hanoville_id IS NOT NULL AND duplicate_hanoville_ajami_id IS NOT NULL THEN
    UPDATE public.transit_line_stops
    SET stop_id = canonical_hanoville_id
    WHERE stop_id = duplicate_hanoville_ajami_id;
    
    DELETE FROM public.transit_stops WHERE id = duplicate_hanoville_ajami_id;
    RAISE NOTICE 'Merged الهانوفيل - العجمي → الهانوفيل';
  END IF;
END $$;

-- المنشية consolidation (موقف المنشية → المنشية)
DO $$ 
DECLARE
  canonical_mansheya_id UUID;
  duplicate_mawqef_mansheya_id UUID;
BEGIN
  SELECT id INTO canonical_mansheya_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'المنشية' 
  ORDER BY created_at ASC 
  LIMIT 1;
  
  SELECT id INTO duplicate_mawqef_mansheya_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'موقف المنشية' 
  LIMIT 1;
  
  IF canonical_mansheya_id IS NOT NULL AND duplicate_mawqef_mansheya_id IS NOT NULL THEN
    UPDATE public.transit_line_stops
    SET stop_id = canonical_mansheya_id
    WHERE stop_id = duplicate_mawqef_mansheya_id;
    
    DELETE FROM public.transit_stops WHERE id = duplicate_mawqef_mansheya_id;
    RAISE NOTICE 'Merged موقف المنشية → المنشية';
  END IF;
END $$;

-- سيدي جابر consolidation (سيدي جابر المحطة + سيدي جابر الشيخ → سيدي جابر)
DO $$ 
DECLARE
  canonical_sidi_gaber_id UUID;
  duplicate_id UUID;
BEGIN
  SELECT id INTO canonical_sidi_gaber_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'سيدي جابر' 
  ORDER BY created_at ASC 
  LIMIT 1;
  
  -- Merge سيدي جابر المحطة
  SELECT id INTO duplicate_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'سيدي جابر المحطة' 
  LIMIT 1;
  
  IF canonical_sidi_gaber_id IS NOT NULL AND duplicate_id IS NOT NULL THEN
    UPDATE public.transit_line_stops
    SET stop_id = canonical_sidi_gaber_id
    WHERE stop_id = duplicate_id;
    
    DELETE FROM public.transit_stops WHERE id = duplicate_id;
    RAISE NOTICE 'Merged سيدي جابر المحطة → سيدي جابر';
  END IF;
  
  -- Merge سيدي جابر الشيخ if exists
  SELECT id INTO duplicate_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'سيدي جابر الشيخ' 
  LIMIT 1;
  
  IF canonical_sidi_gaber_id IS NOT NULL AND duplicate_id IS NOT NULL THEN
    UPDATE public.transit_line_stops
    SET stop_id = canonical_sidi_gaber_id
    WHERE stop_id = duplicate_id;
    
    DELETE FROM public.transit_stops WHERE id = duplicate_id;
    RAISE NOTICE 'Merged سيدي جابر الشيخ → سيدي جابر';
  END IF;
END $$;

-- سموحة consolidation (موقف أتوبيس سموحة → سموحة)
DO $$ 
DECLARE
  canonical_smouha_id UUID;
  duplicate_mawqef_smouha_id UUID;
BEGIN
  SELECT id INTO canonical_smouha_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) = 'سموحة' 
  ORDER BY created_at ASC 
  LIMIT 1;
  
  SELECT id INTO duplicate_mawqef_smouha_id 
  FROM public.transit_stops 
  WHERE lower(trim(name_ar)) IN ('موقف أتوبيس سموحة', 'موقف سموحة')
  LIMIT 1;
  
  IF canonical_smouha_id IS NOT NULL AND duplicate_mawqef_smouha_id IS NOT NULL THEN
    UPDATE public.transit_line_stops
    SET stop_id = canonical_smouha_id
    WHERE stop_id = duplicate_mawqef_smouha_id;
    
    DELETE FROM public.transit_stops WHERE id = duplicate_mawqef_smouha_id;
    RAISE NOTICE 'Merged موقف أتوبيس سموحة → سموحة';
  END IF;
END $$;

-- Step 2: Proximity-based deduplication (merge stops within 250m sharing similar base names)
DO $$
DECLARE
  stop_record RECORD;
  nearby_record RECORD;
  kept_count INT := 0;
  merged_count INT := 0;
BEGIN
  FOR stop_record IN 
    SELECT id, name_ar, location 
    FROM public.transit_stops 
    ORDER BY created_at ASC
  LOOP
    FOR nearby_record IN
      SELECT id, name_ar
      FROM public.transit_stops
      WHERE id != stop_record.id
        AND ST_Distance(location, stop_record.location) < 250
        AND similarity(lower(trim(name_ar)), lower(trim(stop_record.name_ar))) > 0.6
    LOOP
      -- Re-point references to the older canonical stop
      UPDATE public.transit_line_stops
      SET stop_id = stop_record.id
      WHERE stop_id = nearby_record.id;
      
      -- Delete the duplicate
      DELETE FROM public.transit_stops WHERE id = nearby_record.id;
      
      merged_count := merged_count + 1;
      RAISE NOTICE 'Proximity merge: % → %', nearby_record.name_ar, stop_record.name_ar;
    END LOOP;
  END LOOP;
  
  RAISE NOTICE 'Deduplication complete: % stops merged', merged_count;
END $$;

-- Step 3: Add unique constraint to prevent future duplicates (normalized name)
CREATE UNIQUE INDEX IF NOT EXISTS transit_stops_normalized_name_unique
ON public.transit_stops (lower(trim(name_ar)));

-- Verification query
SELECT 
  COUNT(*) as total_unique_stops,
  COUNT(DISTINCT lower(trim(name_ar))) as unique_normalized_names
FROM public.transit_stops;

