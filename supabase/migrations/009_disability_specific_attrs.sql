-- 009_disability_specific_attrs.sql
-- Idempotently add hearing, visual, mobility, and sensory accessibility attributes

ALTER TABLE public.places
  ADD COLUMN IF NOT EXISTS has_sign_language_or_written_support BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_visual_signage BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS has_elevator BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_sensory_quiet BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.accessibility_reports
  ADD COLUMN IF NOT EXISTS has_sign_language_or_written_support BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_visual_signage BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS has_elevator BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_sensory_quiet BOOLEAN NOT NULL DEFAULT FALSE;
