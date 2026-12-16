-- Migration 028: Trusted Reviewer Portal, Moderation Logs & Enhanced RLS
-- Apply idempotently on Supabase project kmnbdcdkbxmtveugajbz

-- 1. Add rejection_reason to accessibility_reports for transparency
ALTER TABLE public.accessibility_reports
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

COMMENT ON COLUMN public.accessibility_reports.rejection_reason IS 'Arabic reason provided by reviewer when rejecting a report';
COMMENT ON COLUMN public.accessibility_reports.reviewed_at IS 'Timestamp when the report was reviewed';

-- 2. Add reviewed_at and rejection_reason to place_suggestions
ALTER TABLE public.place_suggestions
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

COMMENT ON COLUMN public.place_suggestions.rejection_reason IS 'Arabic reason provided by reviewer when rejecting a place suggestion';

-- 3. Create moderation_logs table for audit trail
CREATE TABLE IF NOT EXISTS public.moderation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('approve_report', 'reject_report', 'approve_suggestion', 'reject_suggestion', 'hide_review', 'verify_place')),
  target_type TEXT NOT NULL CHECK (target_type IN ('accessibility_report', 'place_suggestion', 'place_review', 'place')),
  target_id UUID NOT NULL,
  reason TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS moderation_logs_moderator_created_idx
  ON public.moderation_logs (moderator_id, created_at DESC);

CREATE INDEX IF NOT EXISTS moderation_logs_target_idx
  ON public.moderation_logs (target_type, target_id, created_at DESC);

COMMENT ON TABLE public.moderation_logs IS 'Audit log of all moderation actions taken by reviewers and admins';

ALTER TABLE public.moderation_logs ENABLE ROW LEVEL SECURITY;

-- Only moderators and admins can read moderation logs
DROP POLICY IF EXISTS "Moderators and Admins can read moderation_logs" ON public.moderation_logs;
CREATE POLICY "Moderators and Admins can read moderation_logs"
  ON public.moderation_logs
  FOR SELECT
  TO authenticated
  USING (public.current_user_role() IN ('moderator', 'admin'));

-- Only moderators and admins can insert moderation logs (enforced server-side)
DROP POLICY IF EXISTS "Moderators and Admins can insert moderation_logs" ON public.moderation_logs;
CREATE POLICY "Moderators and Admins can insert moderation_logs"
  ON public.moderation_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('moderator', 'admin')
    AND auth.uid() = moderator_id
  );

-- 4. Add hidden flag to place_reviews for spam/abuse moderation
ALTER TABLE public.place_reviews
  ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS hidden_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hidden_reason TEXT;

COMMENT ON COLUMN public.place_reviews.is_hidden IS 'If true, this review is hidden from public view by a moderator';

-- Update place_reviews public read policy to exclude hidden reviews
DROP POLICY IF EXISTS "Public read place_reviews" ON public.place_reviews;
CREATE POLICY "Public read non-hidden place_reviews"
  ON public.place_reviews
  FOR SELECT
  TO anon, authenticated
  USING (
    NOT is_hidden
    OR auth.uid() = user_id
    OR public.current_user_role() IN ('moderator', 'admin')
  );

-- Moderators can hide reviews
DROP POLICY IF EXISTS "Moderators can hide place_reviews" ON public.place_reviews;
CREATE POLICY "Moderators can hide place_reviews"
  ON public.place_reviews
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('moderator', 'admin'))
  WITH CHECK (public.current_user_role() IN ('moderator', 'admin'));

-- 5. Update places RLS to allow reviewers to verify places (update last_verified_at only)
-- This policy already exists in 004_rbac_and_profiles.sql but we ensure reviewers are included
DROP POLICY IF EXISTS "Moderators and Admins can update places" ON public.places;
CREATE POLICY "Reviewers and Admins can update places"
  ON public.places
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('moderator', 'admin'))
  WITH CHECK (public.current_user_role() IN ('moderator', 'admin'));

-- 6. Grant read access to place_suggestions for reviewers (already created in 025)
-- Ensure reviewers can read and update place_suggestions
DROP POLICY IF EXISTS "Moderators and Admins update place_suggestions" ON public.place_suggestions;
CREATE POLICY "Reviewers and Admins update place_suggestions"
  ON public.place_suggestions
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('moderator', 'admin'))
  WITH CHECK (public.current_user_role() IN ('moderator', 'admin'));

-- 7. Create helper function for reviewers to get pending queue counts
CREATE OR REPLACE FUNCTION public.get_reviewer_pending_counts(reviewer_user_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'pending_reports', (
      SELECT COUNT(*) FROM public.accessibility_reports
      WHERE moderation_status = 'pending'
    ),
    'pending_suggestions', (
      SELECT COUNT(*) FROM public.place_suggestions
      WHERE status = 'pending'
    ),
    'reviewed_today', (
      SELECT COUNT(*) FROM public.moderation_logs
      WHERE moderator_id = reviewer_user_id
        AND created_at >= CURRENT_DATE
    ),
    'reviewed_total', (
      SELECT COUNT(*) FROM public.moderation_logs
      WHERE moderator_id = reviewer_user_id
    ),
    'verified_places_count', (
      SELECT COUNT(*) FROM public.places
      WHERE last_verified_at IS NOT NULL
    )
  );
$$;

COMMENT ON FUNCTION public.get_reviewer_pending_counts IS 'Returns KPI counts for the reviewer dashboard';

-- 8. Create helper function to log moderation actions
CREATE OR REPLACE FUNCTION public.log_moderation_action(
  p_moderator_id UUID,
  p_action TEXT,
  p_target_type TEXT,
  p_target_id UUID,
  p_reason TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO public.moderation_logs (
    moderator_id,
    action,
    target_type,
    target_id,
    reason,
    metadata
  ) VALUES (
    p_moderator_id,
    p_action,
    p_target_type,
    p_target_id,
    p_reason,
    p_metadata
  )
  RETURNING id INTO v_log_id;
  
  RETURN v_log_id;
END;
$$;

COMMENT ON FUNCTION public.log_moderation_action IS 'Server-side helper to insert a moderation log entry';

