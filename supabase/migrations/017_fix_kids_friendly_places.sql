-- 017_fix_kids_friendly_places.sql
-- Idempotently tag genuinely kid-friendly venues in Alexandria with kids_friendly = true
-- Covers parks, clubs, libraries (Bibliotheca Alexandrina), malls, zoos, family cafes/restaurants,
-- schools, cultural centers, beaches/corniche spots, museums, and stroller-accessible venues.

UPDATE public.places
SET kids_friendly = true
WHERE kids_friendly IS DISTINCT FROM true
  AND (
    category IN ('parks', 'education', 'dining', 'shopping')
    OR name_ar ~* '(حديقة|حدائق|منتزه|المنتزه|أنطونيادس|الشلالات|نادي|مكتبة|الإسكندرية|مول|سيتي سنتر|سان ستيفانو|جرين بلازا|كارفور|حديقة الحيوان|أكواريوم|متحف|قلعة قايتباي|شاطئ|كورنيش|مدرسة|مركز ثقافي|قصر ثقافة|دار أوبرا|أوبرا|كافيه|مطعم|آيس كريم|ألعاب|ترفيه|سينما|ملاهي)'
    OR name_ar ~* '(park|garden|club|library|bibliotheca|mall|city centre|san stefano|green plaza|zoo|aquarium|museum|beach|corniche|school|academy|cultural|opera|cafe|restaurant|cinema)'
    OR (accessibility_tier = 'accessible' AND has_ramp = true AND category IS DISTINCT FROM 'health')
  );
