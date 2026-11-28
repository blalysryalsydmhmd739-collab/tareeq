import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildSpatialCellKey } from '@/lib/places-cache';
import {
  availableParkingQuerySchema,
  createReportBodySchema,
  nearbyPlacesQuerySchema,
} from '@/lib/validators';

describe('Zod API Request Validators', () => {
  it('validates and coerces nearbyPlacesQuerySchema', () => {
    const valid = nearbyPlacesQuerySchema.safeParse({
      lat: '31.2089',
      lng: '29.9092',
      radius: '1500',
      status: 'accessible',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.lat).toBe(31.2089);
      expect(valid.data.radius).toBe(1500);
      expect(valid.data.status).toBe('accessible');
    }

    const invalidLat = nearbyPlacesQuerySchema.safeParse({
      lat: '95',
      lng: '29.9',
    });
    expect(invalidLat.success).toBe(false);

    const invalidStatus = nearbyPlacesQuerySchema.safeParse({
      lat: '31.2',
      lng: '29.9',
      status: 'unknown_tier',
    });
    expect(invalidStatus.success).toBe(false);
  });

  it('validates availableParkingQuerySchema with default vehicleHeight', () => {
    const valid = availableParkingQuerySchema.safeParse({
      lat: '30.0444',
      lng: '31.2357',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.radius).toBe(3000);
      expect(valid.data.vehicleHeight).toBe(0);
    }

    const invalidHeight = availableParkingQuerySchema.safeParse({
      lat: '30.0444',
      lng: '31.2357',
      vehicleHeight: '900',
    });
    expect(invalidHeight.success).toBe(false);
  });

  it('validates createReportBodySchema', () => {
    const valid = createReportBodySchema.safeParse({
      place_id: '11111111-1111-4111-8111-111111111111',
      reported_tier: 'partial',
      ramp_slope_ok: true,
      door_width_ok: false,
      notes: 'المنحدر مناسب لكن الباب الداخلي ضيق',
    });
    expect(valid.success).toBe(true);

    const invalidUuid = createReportBodySchema.safeParse({
      place_id: 'not-a-uuid',
      reported_tier: 'accessible',
    });
    expect(invalidUuid.success).toBe(false);
  });
});

describe('MongoDB Spatial Cache & Nearby Route Cache Hit/Miss', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds deterministic spatial cell keys', () => {
    expect(buildSpatialCellKey(31.20891, 29.90924, 2000, 'accessible')).toBe(
      'places:31.209:29.909:2000:accessible:all:none'
    );
    expect(buildSpatialCellKey(31.20891, 29.90924, 2000, null)).toBe(
      'places:31.209:29.909:2000:all:all:none'
    );
  });

  it('returns cached payload on cache hit without calling places service', async () => {
    const cachedData = {
      places: [
        {
          id: 'place-1',
          google_place_id: 'place-1',
          name_ar: 'مكتبة الإسكندرية',
          lat: 31.2089,
          lng: 29.9092,
          distance_m: 120,
          accessibility_tier: 'accessible',
          tier_label_ar: 'مهيأ بالكامل',
          confidence: 0.9,
          has_ramp: true,
          has_restroom: true,
          has_parking: true,
          kids_friendly: true,
          reports_count: 2,
          data_source: 'google_places_new',
        },
      ],
      source: 'google_places_new',
      cached: false,
    };

    const getCacheMock = vi.fn().mockResolvedValue(cachedData);
    const setCacheMock = vi.fn().mockResolvedValue(true);
    const searchMock = vi.fn();

    vi.doMock('@/lib/places-cache', async () => {
      const actual = await vi.importActual<typeof import('@/lib/places-cache')>(
        '@/lib/places-cache'
      );
      return {
        ...actual,
        getCachedNearbyPlaces: getCacheMock,
        setCachedNearbyPlaces: setCacheMock,
      };
    });

    vi.doMock('@/lib/places-service', async () => {
      const actual = await vi.importActual<typeof import('@/lib/places-service')>(
        '@/lib/places-service'
      );
      return {
        ...actual,
        searchNearbyPlacesWithAccessibility: searchMock,
      };
    });

    const { GET } = await import('@/app/api/v1/places/nearby/route');
    const req = new NextRequest(
      'http://127.0.0.1:3000/api/v1/places/nearby?lat=31.2089&lng=29.9092&radius=2000'
    );
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.cached).toBe(true);
    expect(body.places).toHaveLength(1);
    expect(searchMock).not.toHaveBeenCalled();
    expect(setCacheMock).not.toHaveBeenCalled();
  });

  it('queries places service and writes to cache on cache miss', async () => {
    const getCacheMock = vi.fn().mockResolvedValue(null);
    const setCacheMock = vi.fn().mockResolvedValue(true);
    const searchMock = vi.fn().mockResolvedValue({
      source: 'supabase_seed',
      places: [
        {
          id: 'seed-1',
          google_place_id: 'tareeq_seed_1',
          name_ar: 'سيتي سنتر الإسكندرية',
          lat: 31.1687,
          lng: 29.9397,
          distance_m: 350,
          accessibility_tier: 'accessible',
          confidence: 0.85,
          has_ramp: true,
          has_restroom: true,
          has_parking: true,
          kids_friendly: true,
          reports_count: 0,
          data_source: 'supabase_seed',
        },
      ],
    });

    vi.doMock('@/lib/places-cache', async () => {
      const actual = await vi.importActual<typeof import('@/lib/places-cache')>(
        '@/lib/places-cache'
      );
      return {
        ...actual,
        getCachedNearbyPlaces: getCacheMock,
        setCachedNearbyPlaces: setCacheMock,
      };
    });

    vi.doMock('@/lib/places-service', async () => {
      const actual = await vi.importActual<typeof import('@/lib/places-service')>(
        '@/lib/places-service'
      );
      return {
        ...actual,
        searchNearbyPlacesWithAccessibility: searchMock,
      };
    });

    const { GET } = await import('@/app/api/v1/places/nearby/route');
    const req = new NextRequest(
      'http://127.0.0.1:3000/api/v1/places/nearby?lat=31.1687&lng=29.9397&radius=2000'
    );
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.cached).toBe(false);
    expect(body.places[0].tier_label_ar).toBe('مهيأ بالكامل');
    expect(searchMock).toHaveBeenCalledTimes(1);
    expect(setCacheMock).toHaveBeenCalledTimes(1);
  });
});
