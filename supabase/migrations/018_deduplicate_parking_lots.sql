-- 018_deduplicate_parking_lots.sql
-- Remove duplicate parking_lots rows (keeping earliest created_at, then lowest id)
-- and add a unique index on normalized Arabic name to prevent future duplicates.

DELETE FROM public.parking_lots a
USING public.parking_lots b
WHERE lower(trim(a.name_ar)) = lower(trim(b.name_ar))
  AND (
    a.created_at > b.created_at
    OR (a.created_at = b.created_at AND a.id::text > b.id::text)
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_parking_lots_unique_name_ar
  ON public.parking_lots (lower(trim(name_ar)));
