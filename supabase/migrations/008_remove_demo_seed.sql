-- Remove demo/test seeded places and keep only real places (e.g. osm_*)

DELETE FROM public.places
WHERE google_place_id LIKE 'tareeq_seed_%';
