import { z } from 'zod';

export const nearbyPlacesQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lng: z.coerce.number().finite().min(-180).max(180),
  radius: z.coerce.number().int().min(50).max(50000).default(2000),
  status: z.enum(['accessible', 'partial', 'not_accessible']).optional(),
  category: z
    .enum([
      'health',
      'dining',
      'services',
      'shopping',
      'parks',
      'education',
      'general',
    ])
    .optional(),
  features: z.string().optional(),
  need: z
    .enum(['all', 'wheelchair', 'visual', 'hearing', 'sensory'])
    .optional(),
});

export type NearbyPlacesQuery = z.infer<typeof nearbyPlacesQuerySchema>;

export const availableParkingQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lng: z.coerce.number().finite().min(-180).max(180),
  radius: z.coerce.number().int().min(50).max(50000).default(3000),
  vehicleHeight: z.coerce.number().int().min(0).max(500).default(0),
  minHeightCm: z.coerce.number().int().min(0).max(500).optional(),
  onlyAvailable: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  coveredOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  maxHubDistanceM: z.coerce.number().int().min(10).max(5000).optional(),
});

export type AvailableParkingQuery = z.infer<typeof availableParkingQuerySchema>;

const UUID_OR_OSM_RE =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|osm_[a-zA-Z0-9_-]+)$/i;

export const createReportBodySchema = z
  .object({
    place_id: z.string().trim().regex(UUID_OR_OSM_RE, 'معرف المكان غير صالح'),
    reported_tier: z.enum(['accessible', 'partial', 'not_accessible']),
    ramp_slope_ok: z.boolean().nullable().optional(),
    door_width_ok: z.boolean().nullable().optional(),
    has_restroom: z.boolean().nullable().optional(),
    kids_friendly: z.boolean().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    photo_url: z.string().url().nullable().optional(),
    alt_text: z.string().trim().max(300).nullable().optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .refine(
    (data) => {
      if (data.photo_url && (!data.alt_text || data.alt_text.trim().length === 0)) {
        return false;
      }
      return true;
    },
    {
      message: 'وصف الصورة لقارئات الشاشة مطلوب عند إرفاق صورة',
      path: ['alt_text'],
    }
  );

export type CreateReportBody = z.infer<typeof createReportBodySchema>;

export const parkingOccupancyBodySchema = z.object({
  available_spots_est: z.coerce.number().int().min(0).optional(),
  status: z.enum(['available', 'busy', 'full']).optional(),
});

/**
 * Clamps parking occupancy strictly between 0 and total_accessible_spots.
 */
export function clampParkingSpots(requested: number, totalSpots: number): number {
  const safeTotal = Math.max(0, Math.floor(totalSpots));
  return Math.max(0, Math.min(safeTotal, Math.round(requested)));
}

export const onboardingProfileSchema = z.object({
  age: z.coerce
    .number()
    .int('يجب أن يكون العمر رقماً صحيحاً')
    .min(1, 'يجب أن يكون العمر 1 على الأقل')
    .max(120, 'يجب ألا يتجاوز العمر 120 عاماً'),
  gender: z.enum(['male', 'female', 'prefer_not_to_say']),
  city: z.string().trim().min(2, 'يرجى اختيار المدينة'),
  lat: z.number().finite().min(-90).max(90).nullable().optional(),
  lng: z.number().finite().min(-180).max(180).nullable().optional(),
});

export type OnboardingProfileInput = z.infer<typeof onboardingProfileSchema>;

/**
 * Automatically selects Kids Mode ('kids') when user age is under 13.
 */
export function resolvePreferredModeForAge(
  age: number,
  currentMode: 'standard' | 'kids' | 'high_contrast' = 'standard'
): 'standard' | 'kids' | 'high_contrast' {
  if (age < 13) {
    return 'kids';
  }
  return currentMode;
}

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(100).nullable().optional(),
  age: z.coerce.number().int().min(1).max(120).nullable().optional(),
  gender: z.enum(['male', 'female', 'prefer_not_to_say']).nullable().optional(),
  city: z.string().trim().min(2).max(100).nullable().optional(),
  preferred_mode: z.enum(['standard', 'kids', 'high_contrast']).optional(),
  reduced_motion_pref: z.boolean().optional(),
  preferred_language: z.enum(['ar', 'en']).optional(),
  font_scale: z.enum(['normal', 'large', 'xlarge']).optional(),
  accessibility_need: z
    .enum(['all', 'wheelchair', 'visual', 'hearing', 'sensory'])
    .optional(),
  auto_voice_readout: z.boolean().optional(),
  default_radius_m: z
    .coerce
    .number()
    .refine((v): v is 1000 | 3000 | 5000 | 10000 =>
      [1000, 3000, 5000, 10000].includes(v)
    )
    .optional(),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
