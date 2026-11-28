import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseServerClient } from '@/lib/supabase';

const transitQuerySchema = z.object({
  originLat: z.coerce.number().min(-90).max(90),
  originLng: z.coerce.number().min(-180).max(180),
  destLat: z.coerce.number().min(-90).max(90),
  destLng: z.coerce.number().min(-180).max(180),
  need: z.enum(['all', 'wheelchair', 'visual', 'hearing', 'sensory']).default('all'),
});

export interface TransitStopItem {
  id: string;
  name_ar: string;
  stop_type: 'bus' | 'tram' | 'metro' | 'train';
  line_name_ar: string;
  lat: number;
  lng: number;
  is_wheelchair_accessible: boolean;
  has_visual_displays: boolean;
  has_audio_announcements: boolean;
  is_quiet_friendly: boolean;
  distance_m: number;
}

export interface TransitLineSchedule {
  routeNumber: string;
  mode: 'bus' | 'tram' | 'metro';
  lineName: string;
  waypoints: string[];
  firstDeparture: string;
  lastDeparture: string;
  frequencyMinutes: number;
  isWheelchairAccessible: boolean;
}

const FALLBACK_LINES: TransitLineSchedule[] = [
  {
    routeNumber: 'ترام 1',
    mode: 'tram',
    lineName: 'ترام الرمل — الخط الأزرق',
    waypoints: [
      'محطة الرمل',
      'الأزاريطة',
      'الشاطبي',
      'الجامعة',
      'سبورتنج',
      'كليوباترا',
      'سيدي جابر المحطة',
      'مصطفى كامل',
      'رشدي',
      'بولكلي',
      'فلمنج',
      'باكوس',
      'صفر',
      'جناكليس',
      'سان ستيفانو',
      'ثروت',
      'لوران',
      'السرايا',
      'سيدي بشر',
      'ميامي',
      'فيكتوريا',
    ],
    firstDeparture: '05:30 ص',
    lastDeparture: '11:45 م',
    frequencyMinutes: 8,
    isWheelchairAccessible: true,
  },
  {
    routeNumber: 'ترام 2',
    mode: 'tram',
    lineName: 'ترام الرمل — الخط الأخضر',
    waypoints: [
      'محطة الرمل',
      'الأزاريطة',
      'الشاطبي',
      'كامب شيزار',
      'الإبراهيمية',
      'سبورتنج الصغرى',
      'سيدي جابر الشيخ',
      'مصطفى كامل',
      'جليم',
      'الفنون الجميلة',
      'ثروت',
      'سان ستيفانو',
    ],
    firstDeparture: '06:00 ص',
    lastDeparture: '11:00 م',
    frequencyMinutes: 12,
    isWheelchairAccessible: false,
  },
  {
    routeNumber: 'أتوبيس 15',
    mode: 'bus',
    lineName: 'أتوبيس النقل العام — خط 15',
    waypoints: [
      'محطة مصر',
      'محرم بك',
      'موقف أتوبيس سموحة',
      'ميدان فيكتور عمانويل',
      'جرين بلازا',
      'كوبري النزهة',
      'العوايد',
    ],
    firstDeparture: '06:00 ص',
    lastDeparture: '11:30 م',
    frequencyMinutes: 10,
    isWheelchairAccessible: true,
  },
  {
    routeNumber: 'أتوبيس 215',
    mode: 'bus',
    lineName: 'أتوبيس الكورنيش المكيف',
    waypoints: [
      'رأس التين',
      'الأنفوشي',
      'بحري',
      'المنشية',
      'محطة الرمل',
      'الشاطبي',
      'موقف أتوبيس ستانلي',
      'جليم',
      'سيدي بشر',
      'ميامي',
      'المندرة',
      'المنتزه',
      'المعمورة الشاطئ',
    ],
    firstDeparture: '06:30 ص',
    lastDeparture: '12:00 ص',
    frequencyMinutes: 15,
    isWheelchairAccessible: true,
  },
];

const FALLBACK_STOPS: Omit<TransitStopItem, 'distance_m'>[] = [
  {
    id: 'stop-raml',
    name_ar: 'محطة الرمل',
    stop_type: 'tram',
    line_name_ar: 'ترام الرمل — الخط الأزرق',
    lat: 31.2008,
    lng: 29.9001,
    is_wheelchair_accessible: true,
    has_visual_displays: true,
    has_audio_announcements: true,
    is_quiet_friendly: false,
  },
  {
    id: 'stop-azarita',
    name_ar: 'الأزاريطة',
    stop_type: 'tram',
    line_name_ar: 'ترام الرمل — الخط الأزرق',
    lat: 31.2065,
    lng: 29.9082,
    is_wheelchair_accessible: true,
    has_visual_displays: true,
    has_audio_announcements: false,
    is_quiet_friendly: true,
  },
  {
    id: 'stop-shatby',
    name_ar: 'الشاطبي',
    stop_type: 'tram',
    line_name_ar: 'ترام الرمل — الخط الأزرق',
    lat: 31.2102,
    lng: 29.9145,
    is_wheelchair_accessible: true,
    has_visual_displays: true,
    has_audio_announcements: true,
    is_quiet_friendly: true,
  },
  {
    id: 'stop-sidigaber',
    name_ar: 'سيدي جابر المحطة',
    stop_type: 'tram',
    line_name_ar: 'ترام الرمل — الخط الأزرق',
    lat: 31.2192,
    lng: 29.9422,
    is_wheelchair_accessible: true,
    has_visual_displays: true,
    has_audio_announcements: true,
    is_quiet_friendly: false,
  },
  {
    id: 'stop-smouha-bus',
    name_ar: 'موقف أتوبيس سموحة',
    stop_type: 'bus',
    line_name_ar: 'أتوبيس النقل العام — خط 15',
    lat: 31.213,
    lng: 29.941,
    is_wheelchair_accessible: true,
    has_visual_displays: false,
    has_audio_announcements: true,
    is_quiet_friendly: true,
  },
  {
    id: 'stop-stanley-bus',
    name_ar: 'موقف أتوبيس ستانلي',
    stop_type: 'bus',
    line_name_ar: 'أتوبيس الكورنيش المكيف',
    lat: 31.234,
    lng: 29.9495,
    is_wheelchair_accessible: true,
    has_visual_displays: true,
    has_audio_announcements: true,
    is_quiet_friendly: true,
  },
  {
    id: 'stop-victoria',
    name_ar: 'فيكتوريا',
    stop_type: 'tram',
    line_name_ar: 'ترام الرمل — الخط الأزرق',
    lat: 31.2485,
    lng: 29.9748,
    is_wheelchair_accessible: true,
    has_visual_displays: true,
    has_audio_announcements: true,
    is_quiet_friendly: false,
  },
];

function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

async function findNearestStop(
  lat: number,
  lng: number,
  wheelchairOnly: boolean
): Promise<TransitStopItem> {
  try {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('find_nearby_transit_stops', {
        p_lat: lat,
        p_lng: lng,
        p_radius_m: 10000,
        p_wheelchair_only: wheelchairOnly,
      });
      if (!error && Array.isArray(data) && data.length > 0) {
        const row = data[0] as TransitStopItem;
        return { ...row, distance_m: Math.round(row.distance_m) };
      }
    }
  } catch {
    // Fallback below
  }

  const candidates = FALLBACK_STOPS.map((s) => ({
    ...s,
    distance_m: haversineM(lat, lng, s.lat, s.lng),
  }))
    .filter((s) => !wheelchairOnly || s.is_wheelchair_accessible)
    .sort((a, b) => a.distance_m - b.distance_m);

  return candidates[0] ?? { ...FALLBACK_STOPS[0], distance_m: haversineM(lat, lng, FALLBACK_STOPS[0].lat, FALLBACK_STOPS[0].lng) };
}

function computeWaypointsAndLine(
  boardingStop: TransitStopItem,
  alightingStop: TransitStopItem,
  wheelchairOnly: boolean
): {
  routeNumber: string;
  lineName: string;
  waypoints: string[];
  stopsCount: number;
  operatingHours: { firstDeparture: string; lastDeparture: string };
  frequencyMinutes: number;
  scheduleSource: 'live' | 'estimated';
} {
  const isBus = boardingStop.stop_type === 'bus' || alightingStop.stop_type === 'bus';

  // Select matching line
  let matchedLine: TransitLineSchedule | undefined;
  if (isBus) {
    if (
      boardingStop.name_ar.includes('سموحة') ||
      alightingStop.name_ar.includes('سموحة')
    ) {
      matchedLine = FALLBACK_LINES.find((l) => l.routeNumber === 'أتوبيس 15');
    } else {
      matchedLine = FALLBACK_LINES.find((l) => l.routeNumber === 'أتوبيس 215');
    }
  } else {
    matchedLine = wheelchairOnly
      ? FALLBACK_LINES.find((l) => l.routeNumber === 'ترام 1')
      : FALLBACK_LINES.find((l) => l.lineName.includes(boardingStop.line_name_ar)) ??
        FALLBACK_LINES[0];
  }

  const line = matchedLine ?? FALLBACK_LINES[0];
  const allWaypoints = line.waypoints;

  const startIdx = allWaypoints.indexOf(boardingStop.name_ar);
  const endIdx = allWaypoints.indexOf(alightingStop.name_ar);

  let sequence: string[];
  if (startIdx !== -1 && endIdx !== -1) {
    if (startIdx <= endIdx) {
      sequence = allWaypoints.slice(startIdx, endIdx + 1);
    } else {
      sequence = allWaypoints.slice(endIdx, startIdx + 1).reverse();
    }
  } else if (startIdx !== -1) {
    sequence = allWaypoints.slice(startIdx, Math.min(startIdx + 4, allWaypoints.length));
    if (!sequence.includes(alightingStop.name_ar)) {
      sequence.push(alightingStop.name_ar);
    }
  } else {
    sequence = [boardingStop.name_ar, 'محطة وسيطة', alightingStop.name_ar];
  }

  return {
    routeNumber: line.routeNumber,
    lineName: line.lineName,
    waypoints: sequence,
    stopsCount: Math.max(1, sequence.length - 1),
    operatingHours: {
      firstDeparture: line.firstDeparture,
      lastDeparture: line.lastDeparture,
    },
    frequencyMinutes: line.frequencyMinutes,
    scheduleSource: 'estimated',
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = transitQuerySchema.safeParse({
    originLat: searchParams.get('originLat'),
    originLng: searchParams.get('originLng'),
    destLat: searchParams.get('destLat'),
    destLng: searchParams.get('destLng'),
    need: searchParams.get('need') ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'بيانات مسار المواصلات غير صالحة' },
      { status: 400 }
    );
  }

  const { originLat, originLng, destLat, destLng, need } = parsed.data;
  const wheelchairOnly = need === 'wheelchair';

  const [boardingStop, alightingStop] = await Promise.all([
    findNearestStop(originLat, originLng, wheelchairOnly),
    findNearestStop(destLat, destLng, wheelchairOnly),
  ]);

  const accessibilityWarnings: string[] = [];
  if (!boardingStop.is_wheelchair_accessible || !alightingStop.is_wheelchair_accessible) {
    accessibilityWarnings.push('إحدى المحطات قد لا تحتوي على منحدر مخصص للكرسي المتحرك.');
  }
  if (need === 'hearing' && (!boardingStop.has_visual_displays || !alightingStop.has_visual_displays)) {
    accessibilityWarnings.push('بعض المحطات لا تحتوي على شاشات عرض إلكترونية؛ اعتمد على اسم المحطة.');
  }

  const routeDetails = computeWaypointsAndLine(boardingStop, alightingStop, wheelchairOnly);

  const googleTransitUrl = `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=transit`;

  return NextResponse.json({
    boardingStop,
    alightingStop,
    transitMode: boardingStop.stop_type,
    routeNumber: routeDetails.routeNumber,
    lineName: routeDetails.lineName,
    waypoints: routeDetails.waypoints,
    stopsCount: routeDetails.stopsCount,
    operatingHours: routeDetails.operatingHours,
    frequencyMinutes: routeDetails.frequencyMinutes,
    scheduleSource: routeDetails.scheduleSource,
    walkToStopM: boardingStop.distance_m,
    walkFromStopM: alightingStop.distance_m,
    accessibilityWarnings,
    googleTransitUrl,
  });
}
