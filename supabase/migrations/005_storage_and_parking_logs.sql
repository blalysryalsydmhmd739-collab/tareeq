-- Week 5: Storage Bucket (report-photos) & Live Parking Occupancy Updates

-- 1. Create public Storage bucket for accessibility report photos (max 5MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'report-photos',
  'report-photos',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies on storage.objects
CREATE POLICY "Public read access on report-photos"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'report-photos');

CREATE POLICY "Authenticated users can upload report-photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'report-photos');

-- 2. Add last_occupancy_update to parking_lots
ALTER TABLE public.parking_lots
  ADD COLUMN IF NOT EXISTS last_occupancy_update TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Allow authenticated users to update parking_lots occupancy
CREATE POLICY "Authenticated users can update parking_lots occupancy"
  ON public.parking_lots
  FOR UPDATE
  TO authenticated
  USING (TRUE)
  WITH CHECK (
    available_spots_est >= 0
    AND available_spots_est <= total_accessible_spots
  );
