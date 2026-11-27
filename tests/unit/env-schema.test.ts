import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type {
  AccessibilityReportRow,
  AccessibilityTier,
  Database,
  KidsBadgeRow,
  ParkingLotRow,
  PlaceRow,
  PreferredMode,
  UserRow,
} from '@/types/database';

const ROOT_DIR = path.resolve(__dirname, '../..');

describe('Environment & Schema Foundation', () => {
  it('defines all required environment variables in .env.example without exposing server secrets as NEXT_PUBLIC_', () => {
    const envExample = readFileSync(path.join(ROOT_DIR, '.env.example'), 'utf8');
    const requiredKeys = [
      'NEXT_PUBLIC_GOOGLE_MAPS_KEY',
      'GOOGLE_PLACES_SERVER_KEY',
      'NEXT_PUBLIC_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'MONGODB_URI',
    ];

    for (const key of requiredKeys) {
      expect(envExample).toContain(`${key}=`);
    }

    expect(envExample).not.toContain('NEXT_PUBLIC_GOOGLE_PLACES_SERVER_KEY');
    expect(envExample).not.toContain('NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY');
    expect(envExample).not.toContain('NEXT_PUBLIC_MONGODB_URI');
  });

  it('includes PostGIS tables, indexes, and RLS policies in 001_init_postgis.sql', () => {
    const sql = readFileSync(
      path.join(ROOT_DIR, 'supabase/migrations/001_init_postgis.sql'),
      'utf8'
    );

    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS postgis');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.places');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.parking_lots');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.accessibility_reports');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.users');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.kids_badges');
    expect(sql).toContain('USING GIST (location)');
    expect(sql).toContain('(place_id, created_at DESC)');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
  });

  it('provides valid TypeScript Database schema types for all tables', () => {
    const tier: AccessibilityTier = 'accessible';
    const mode: PreferredMode = 'high_contrast';

    const samplePlace: PlaceRow = {
      id: '11111111-1111-1111-1111-111111111111',
      google_place_id: 'ChIJ123',
      name_ar: 'مكتبة الإسكندرية',
      location: { type: 'Point', coordinates: [29.9092, 31.2089] },
      accessibility_tier: tier,
      has_ramp: true,
      has_restroom: true,
      kids_friendly: true,
      last_synced_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    const sampleParking: ParkingLotRow = {
      id: '22222222-2222-2222-2222-222222222222',
      name_ar: 'موقف الوصول الشامل',
      location: { type: 'Point', coordinates: [29.91, 31.21] },
      total_accessible_spots: 12,
      available_spots_est: 5,
      max_height_cm: 220,
      is_covered: true,
      distance_to_main_hub_m: 80,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const sampleUser: UserRow = {
      id: '33333333-3333-3333-3333-333333333333',
      email: 'user@tareeq.app',
      role: 'user',
      preferred_mode: mode,
      reduced_motion_pref: true,
      full_name: 'مستخدم طريق',
      avatar_url: null,
      age: 25,
      gender: 'prefer_not_to_say',
      city: 'الإسكندرية',
      default_location: null,
      onboarding_completed: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const sampleReport: AccessibilityReportRow = {
      id: '44444444-4444-4444-4444-444444444444',
      place_id: samplePlace.id,
      user_id: sampleUser.id,
      reported_tier: 'partial',
      ramp_slope_ok: true,
      door_width_ok: false,
      notes: 'المدخل مهيأ، الباب الداخلي ضيق قليلاً',
      photo_url: null,
      moderation_status: 'pending',
      reviewed_by: null,
      created_at: new Date().toISOString(),
    };

    const sampleBadge: KidsBadgeRow = {
      id: '55555555-5555-5555-5555-555555555555',
      user_id: sampleUser.id,
      badge_code: 'FIRST_EXPLORER',
      unlocked_at: new Date().toISOString(),
    };

    type PlacesRowCheck = Database['public']['Tables']['places']['Row'];
    const typedCheck: PlacesRowCheck = samplePlace;

    expect(typedCheck.name_ar).toBe('مكتبة الإسكندرية');
    expect(sampleParking.total_accessible_spots).toBe(12);
    expect(sampleReport.reported_tier).toBe('partial');
    expect(sampleBadge.badge_code).toBe('FIRST_EXPLORER');
  });
});
