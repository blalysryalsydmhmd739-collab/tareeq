-- Extended User Accessibility Preferences for طريق (Tareeq)

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'ar'
    CHECK (preferred_language IN ('ar', 'en')),
  ADD COLUMN IF NOT EXISTS font_scale TEXT NOT NULL DEFAULT 'normal'
    CHECK (font_scale IN ('normal', 'large', 'xlarge')),
  ADD COLUMN IF NOT EXISTS accessibility_need TEXT NOT NULL DEFAULT 'all'
    CHECK (accessibility_need IN ('all', 'wheelchair', 'visual', 'hearing', 'sensory')),
  ADD COLUMN IF NOT EXISTS auto_voice_readout BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS default_radius_m INTEGER NOT NULL DEFAULT 3000
    CHECK (default_radius_m IN (1000, 3000, 5000, 10000));
