-- RBAC & Profiles Migration for طريق (Tareeq)

-- 1. Normalize existing role values and enforce ('user', 'moderator', 'admin')
UPDATE public.users
SET role = 'user'
WHERE role IS NULL OR role NOT IN ('user', 'moderator', 'admin');

ALTER TABLE public.users
  ALTER COLUMN role SET DEFAULT 'user';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_role_check
      CHECK (role IN ('user', 'moderator', 'admin'));
  END IF;
END
$$;

-- 2. Add moderation fields to accessibility_reports
ALTER TABLE public.accessibility_reports
  ADD COLUMN IF NOT EXISTS moderation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS accessibility_reports_moderation_idx
  ON public.accessibility_reports (moderation_status, created_at DESC);

-- 3. Strict Row Level Security (RLS) policies

-- Helper function to check current user's authoritative role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$;

-- Drop permissive user update policy from 001 and replace with role-safe policy
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;

CREATE POLICY "Users can update own profile without changing role"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT u.role FROM public.users u WHERE u.id = auth.uid())
  );

-- Admins can read and update any user's role
CREATE POLICY "Admins can select all users"
  ON public.users
  FOR SELECT
  TO authenticated
  USING (public.current_user_role() = 'admin');

CREATE POLICY "Admins can update any user role"
  ON public.users
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- Moderators and Admins can update accessibility_reports moderation_status
CREATE POLICY "Moderators and Admins can moderate accessibility_reports"
  ON public.accessibility_reports
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('moderator', 'admin'))
  WITH CHECK (public.current_user_role() IN ('moderator', 'admin'));

-- Moderators and Admins can update places.accessibility_tier
CREATE POLICY "Moderators and Admins can update places"
  ON public.places
  FOR UPDATE
  TO authenticated
  USING (public.current_user_role() IN ('moderator', 'admin'))
  WITH CHECK (public.current_user_role() IN ('moderator', 'admin'));
