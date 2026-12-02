-- 016_fix_places_rpc_and_seed.sql
-- 1. Drop legacy 4-arg find_nearby_places overload to resolve PostgREST PGRST203 ambiguity
-- 2. Ensure public read RLS and grants on public.places

DROP FUNCTION IF EXISTS public.find_nearby_places(
  DOUBLE PRECISION,
  DOUBLE PRECISION,
  INTEGER,
  TEXT
);

ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read places" ON public.places;
CREATE POLICY "Public read places"
  ON public.places FOR SELECT
  USING (TRUE);

GRANT SELECT ON public.places TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.find_nearby_places(
  DOUBLE PRECISION,
  DOUBLE PRECISION,
  INTEGER,
  TEXT,
  TEXT,
  BOOLEAN,
  BOOLEAN,
  BOOLEAN,
  BOOLEAN
) TO anon, authenticated, service_role;
