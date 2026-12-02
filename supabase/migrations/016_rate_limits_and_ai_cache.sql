-- 016: Serverless-safe rate limiting & AI summary cache

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window_start
  ON public.api_rate_limits (window_start);

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER DEFAULT 60
)
RETURNS TABLE(allowed BOOLEAN, remaining INTEGER, retry_after_seconds INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_window_start TIMESTAMPTZ;
  v_count INTEGER;
  v_retry INTEGER;
BEGIN
  -- Clean up expired windows older than 1 hour
  DELETE FROM public.api_rate_limits
  WHERE window_start < v_now - INTERVAL '1 hour';

  v_window_start := to_timestamp(
    floor(extract(epoch FROM v_now) / p_window_seconds) * p_window_seconds
  );

  INSERT INTO public.api_rate_limits (key, window_start, count)
  VALUES (p_key, v_window_start, 1)
  ON CONFLICT (key, window_start)
  DO UPDATE SET count = public.api_rate_limits.count + 1
  RETURNING public.api_rate_limits.count INTO v_count;

  v_retry := GREATEST(
    1,
    CEIL(extract(epoch FROM (v_window_start + make_interval(secs => p_window_seconds) - v_now)))::INTEGER
  );

  IF v_count <= p_limit THEN
    RETURN QUERY SELECT TRUE, GREATEST(0, p_limit - v_count), 0;
  ELSE
    RETURN QUERY SELECT FALSE, 0, v_retry;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.ai_summaries_cache (
  place_id TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'ar',
  summary TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (place_id, locale)
);

CREATE INDEX IF NOT EXISTS idx_ai_summaries_cache_expires
  ON public.ai_summaries_cache (expires_at);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_summaries_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read ai_summaries_cache" ON public.ai_summaries_cache;
CREATE POLICY "Public read ai_summaries_cache"
  ON public.ai_summaries_cache
  FOR SELECT
  USING (true);
