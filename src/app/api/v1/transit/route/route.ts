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
  stop_type: 'bus' | 'tram' | 'metro' | 'train' | 'microbus' | 'minibus';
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
  mode: 'bus' | 'tram' | 'metro' | 'microbus' | 'minibus';
  lineName: string;
  waypoints: string[];
  firstDeparture: string;
  lastDeparture: string;
  frequencyMinutes: number;
  isWheelchairAccessible: boolean;
  estimatedFareEgp: number;
  isLowFloor: boolean;
}

export interface TransitRouteOption {
  id: 'easiest' | 'fastest' | 'local';
  title: string;
  recommendedForNeed: boolean;
  boardingStop: TransitStopItem;
  alightingStop: TransitStopItem;
  transitMode: 'bus' | 'tram' | 'metro' | 'train' | 'microbus' | 'minibus';
  routeNumber: string;
  lineName: string;
  waypoints: string[];
  stopsCount: number;
  operatingHours: { firstDeparture: string; lastDeparture: string };
  frequencyMinutes: number;
  scheduleSource: 'live' | 'estimated';
  estimatedFareEgp: number;
  isLowFloor: boolean;
  isNearLastDeparture: boolean;
  lastDepartureAlert: string | null;
  walkToStopM: number;
  walkFromStopM: number;
  totalDurationMin: number;
  accessibilityWarnings: string[];
  taxiRecommended?: boolean;
  taxiReasonAr?: string;
  estimatedTaxiDistanceKm?: number;
  drivingUrl?: string;
}

export const FALLBACK_LINES: TransitLineSchedule[] = [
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
    estimatedFareEgp: 5.0,
    isLowFloor: true,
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
    estimatedFareEgp: 5.0,
    isLowFloor: false,
  },
  {
    routeNumber: 'مشروع الورديان - الرمل',
    mode: 'microbus',
    lineName: 'مشروع الورديان – القباري – كرموز – محطة الرمل',
    waypoints: ['موقف الورديان', 'موقف القباري', 'محطة ترام كرموز', 'محطة الرمل'],
    firstDeparture: '05:30 ص',
    lastDeparture: '01:00 ص',
    frequencyMinutes: 4,
    isWheelchairAccessible: false,
    estimatedFareEgp: 6.0,
    isLowFloor: false,
  },
  {
    routeNumber: 'أتوبيس خط 15',
    mode: 'bus',
    lineName: 'النقل العام (محطة مصر — العوايد)',
    waypoints: [
      'محطة مصر',
      'محرم بك',
      'سموحة',
      'ميدان فيكتور عمانويل',
      'جرين بلازا',
      'كوبري النزهة',
      'العوايد',
    ],
    firstDeparture: '06:00 ص',
    lastDeparture: '11:30 م',
    frequencyMinutes: 10,
    isWheelchairAccessible: true,
    estimatedFareEgp: 7.0,
    isLowFloor: false,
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
    estimatedFareEgp: 10.0,
    isLowFloor: true,
  },
  {
    routeNumber: 'مشروع الكورنيش',
    mode: 'microbus',
    lineName: 'مشروع الكورنيش (بحري - المندرة)',
    waypoints: [
      'موقف بحري',
      'محطة الرمل',
      'الشاطبي',
      'ستانلي',
      'جليم',
      'سيدي بشر',
      'موقف المندرة',
    ],
    firstDeparture: '05:30 ص',
    lastDeparture: '01:00 ص',
    frequencyMinutes: 3,
    isWheelchairAccessible: false,
    estimatedFareEgp: 8.0,
    isLowFloor: false,
  },
  {
    routeNumber: 'مشروع أبو قير',
    mode: 'microbus',
    lineName: 'مشروع طريق أبو قير (محطة مصر - فيكتوريا)',
    waypoints: [
      'موقف محطة مصر',
      'الشاطبي',
      'الإبراهيمية',
      'سيدي جابر',
      'رشدي',
      'جناكليس',
      'موقف فيكتوريا',
    ],
    firstDeparture: '05:30 ص',
    lastDeparture: '12:30 ص',
    frequencyMinutes: 4,
    isWheelchairAccessible: false,
    estimatedFareEgp: 7.0,
    isLowFloor: false,
  },
  {
    routeNumber: 'ميكروباص سموحة',
    mode: 'microbus',
    lineName: 'ميكروباص محطة الرمل - سموحة',
    waypoints: ['محطة الرمل', 'محرم بك', 'موقف سموحة'],
    firstDeparture: '06:00 ص',
    lastDeparture: '12:00 ص',
    frequencyMinutes: 5,
    isWheelchairAccessible: false,
    estimatedFareEgp: 6.0,
    isLowFloor: false,
  },
  {
    routeNumber: 'ميني باص الكورنيش',
    mode: 'minibus',
    lineName: 'ميني باص الكورنيش (محطة الرمل - المندرة)',
    waypoints: [
      'محطة الرمل',
      'الشاطبي',
      'ستانلي',
      'جليم',
      'سيدي بشر',
      'موقف المندرة',
    ],
    firstDeparture: '06:30 ص',
    lastDeparture: '11:30 م',
    frequencyMinutes: 10,
    isWheelchairAccessible: true,
    estimatedFareEgp: 10.0,
    isLowFloor: false,
  },
];

export const FALLBACK_STOPS: Omit<TransitStopItem, 'distance_m'>[] = [
  {
    id: 'stop-wardiyan',
    name_ar: 'موقف الورديان',
    stop_type: 'microbus',
    line_name_ar: 'مشروع الورديان – القباري – المنشية – محطة الرمل',
    lat: 31.1711,
    lng: 29.8754,
    is_wheelchair_accessible: false,
    has_visual_displays: false,
    has_audio_announcements: false,
    is_quiet_friendly: false,
  },
  {
    id: 'stop-qabbari',
    name_ar: 'موقف القباري',
    stop_type: 'microbus',
    line_name_ar: 'مشروع الورديان – القباري – المنشية – محطة الرمل',
    lat: 31.1792,
    lng: 29.8840,
    is_wheelchair_accessible: false,
    has_visual_displays: false,
    has_audio_announcements: false,
    is_quiet_friendly: false,
  },
  {
    id: 'stop-karmouz',
    name_ar: 'محطة ترام كرموز',
    stop_type: 'tram',
    line_name_ar: 'ترام المدينة — خط الورديان – كرموز – محطة الرمل',
    lat: 31.1828,
    lng: 29.8955,
    is_wheelchair_accessible: false,
    has_visual_displays: true,
    has_audio_announcements: false,
    is_quiet_friendly: false,
  },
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

export function parseArabicTimeToMinutes(timeStr: string): number {
  const clean = timeStr.trim();
  const isPM = clean.includes('م');
  const isAM = clean.includes('ص');
  const numbersPart = clean.replace(/[^\d:]/g, '');
  const [hStr, mStr] = numbersPart.split(':');
  let h = Number.parseInt(hStr || '0', 10);
  const m = Number.parseInt(mStr || '0', 10);

  if (isPM && h < 12) {
    h += 12;
  } else if (isAM && h === 12) {
    h = 0;
  }

  if (isAM && (h === 0 || h === 24) && clean.startsWith('12')) {
    return 24 * 60 + m;
  }

  return h * 60 + m;
}

export function computeLastDepartureAlert(
  lastDepartureStr: string,
  nowMinutesCairo?: number
): {
  isNearLastDeparture: boolean;
  alertMessage: string | null;
} {
  let currentMinutes = nowMinutesCairo;
  if (currentMinutes === undefined) {
    const cairoTimeStr = new Date().toLocaleTimeString('en-US', {
      timeZone: 'Africa/Cairo',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
    const [ch, cm] = cairoTimeStr.split(':').map((v) => Number.parseInt(v, 10));
    currentMinutes = ch * 60 + cm;
  }

  const lastDepartureMinutes = parseArabicTimeToMinutes(lastDepartureStr);
  const diffMinutes = lastDepartureMinutes - currentMinutes;

  if (diffMinutes <= 45 && diffMinutes >= 0) {
    return {
      isNearLastDeparture: true,
      alertMessage: `تنبيه: اقترب موعد آخر رحلة (${lastDepartureStr}) — متبقي حوالي ${diffMinutes} دقيقة.`,
    };
  }

  if (diffMinutes < 0 && currentMinutes > 18 * 60) {
    return {
      isNearLastDeparture: true,
      alertMessage: `تنبيه: انتهت رحلات هذا الخط لليوم (كانت آخر رحلة في ${lastDepartureStr}).`,
    };
  }

  return {
    isNearLastDeparture: false,
    alertMessage: null,
  };
}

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
  wheelchairOnly: boolean,
  excludeStopId?: string,
  preferredLineName?: string
): Promise<TransitStopItem> {
  try {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('find_nearby_transit_stops', {
        p_lat: lat,
        p_lng: lng,
        p_radius_m: 15000,
        p_wheelchair_only: wheelchairOnly,
      });
      if (!error && Array.isArray(data) && data.length > 0) {
        const rows = (data as TransitStopItem[])
          .filter((r) => !excludeStopId || r.id !== excludeStopId)
          .map((r) => ({ ...r, distance_m: Math.round(r.distance_m) }));
        if (rows.length > 0) {
          if (preferredLineName) {
            const sameLine = rows.find((r) => r.line_name_ar === preferredLineName);
            if (sameLine) return sameLine;
          }
          return rows[0];
        }
      }
    }
  } catch {
    // Fallback below
  }

  const candidates = FALLBACK_STOPS.filter((s) => !excludeStopId || s.id !== excludeStopId)
    .map((s) => ({
      ...s,
      distance_m: haversineM(lat, lng, s.lat, s.lng),
    }))
    .filter((s) => !wheelchairOnly || s.is_wheelchair_accessible)
    .sort((a, b) => a.distance_m - b.distance_m);

  if (preferredLineName) {
    const sameLine = candidates.find((c) => c.line_name_ar === preferredLineName);
    if (sameLine) return sameLine;
  }

  return (
    candidates[0] ?? {
      ...FALLBACK_STOPS[0],
      distance_m: haversineM(lat, lng, FALLBACK_STOPS[0].lat, FALLBACK_STOPS[0].lng),
    }
  );
}

function buildRouteOption(
  id: 'easiest' | 'fastest' | 'local',
  title: string,
  recommendedForNeed: boolean,
  boardingStop: TransitStopItem,
  alightingStop: TransitStopItem,
  line: TransitLineSchedule,
  need: string,
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): TransitRouteOption {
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

  const stopsCount = Math.max(1, sequence.length - 1);
  const totalWalkM = boardingStop.distance_m + alightingStop.distance_m;
  const transitTimeMin = Math.round(stopsCount * (line.mode === 'bus' ? 2 : 2.5));
  const walkTimeMin = Math.round(totalWalkM / 75);
  const totalDurationMin = walkTimeMin + transitTimeMin;

  const departureAlert = computeLastDepartureAlert(line.lastDeparture);

  const accessibilityWarnings: string[] = [];
  if (line.mode === 'microbus' && need === 'wheelchair') {
    accessibilityWarnings.push(
      'الميكروباص / المشروع يحتاج مساعدة للصعود وطي الكرسي — نرشح الأتوبيس المنخفض أو التاكسي'
    );
  }
  if (!boardingStop.is_wheelchair_accessible || !alightingStop.is_wheelchair_accessible) {
    accessibilityWarnings.push('إحدى المحطات قد لا تحتوي على منحدر مخصص للكرسي المتحرك.');
  }
  if (!line.isLowFloor && need === 'wheelchair') {
    accessibilityWarnings.push('هذه المركبة ليست منخفضة الأرضية؛ قد تحتاج إلى مساعدة عند الصعود.');
  }
  if (need === 'hearing' && (!boardingStop.has_visual_displays || !alightingStop.has_visual_displays)) {
    accessibilityWarnings.push('بعض المحطات لا تحتوي على شاشات عرض إلكترونية؛ اعتمد على اسم المحطة.');
  }

  // Taxi recommendation logic
  const maxComfortableWalkM = (need === 'wheelchair' || need === 'sensory') ? 300 : 450;
  const directDistanceM = haversineM(originLat, originLng, destLat, destLng);
  const directDistanceKm = (directDistanceM / 1000).toFixed(1);
  
  let taxiRecommended = false;
  let taxiReasonAr = '';
  
  if (boardingStop.distance_m > maxComfortableWalkM) {
    taxiRecommended = true;
    taxiReasonAr = `مسافة المشي للمحطة طويلة (${boardingStop.distance_m} متر) — نقترح ركوب تاكسي أو سيارة توصيل مباشرة إلى الوجهة لراحتك وأمانك.`;
  } else if (alightingStop.distance_m > maxComfortableWalkM) {
    taxiRecommended = true;
    taxiReasonAr = `مسافة المشي من المحطة للوجهة طويلة (${alightingStop.distance_m} متر) — نقترح ركوب تاكسي أو سيارة توصيل مباشرة لراحتك وأمانك.`;
  }

  const drivingUrl = `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=driving`;

  return {
    id,
    title,
    recommendedForNeed,
    boardingStop,
    alightingStop,
    transitMode: line.mode,
    routeNumber: line.routeNumber,
    lineName: line.lineName,
    waypoints: sequence,
    stopsCount,
    operatingHours: {
      firstDeparture: line.firstDeparture,
      lastDeparture: line.lastDeparture,
    },
    frequencyMinutes: line.frequencyMinutes,
    scheduleSource: 'estimated',
    estimatedFareEgp: line.estimatedFareEgp,
    isLowFloor: line.isLowFloor,
    isNearLastDeparture: departureAlert.isNearLastDeparture,
    lastDepartureAlert: departureAlert.alertMessage,
    walkToStopM: boardingStop.distance_m,
    walkFromStopM: alightingStop.distance_m,
    totalDurationMin,
    accessibilityWarnings,
    ...(taxiRecommended && {
      taxiRecommended: true,
      taxiReasonAr,
      estimatedTaxiDistanceKm: Number.parseFloat(directDistanceKm),
      drivingUrl,
    }),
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

  const directDistanceM = haversineM(originLat, originLng, destLat, destLng);
  let googleTransitUrl = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=walking`;
  if (directDistanceM >= 50) {
    googleTransitUrl += `&origin=${originLat},${originLng}`;
  }

  const boardingStop = await findNearestStop(originLat, originLng, wheelchairOnly);
  const alightingStop = await findNearestStop(
    destLat,
    destLng,
    wheelchairOnly,
    boardingStop.id,
    boardingStop.line_name_ar
  );

  if (
    directDistanceM <= 800 ||
    boardingStop.distance_m + alightingStop.distance_m >= directDistanceM ||
    boardingStop.id === alightingStop.id
  ) {
    return NextResponse.json({
      directWalkRecommended: true,
      directDistanceM,
      messageAr:
        'المسافة أقصر أو لا توجد محطتا مواصلات مختلفتان؛ يُفضل الوصول مشياً مباشرة.',
      googleTransitUrl,
    });
  }

  // Construct Option 1: Easiest (Most Accessible)
  // Tram 1 is low-floor, 100% accessible stops, shortest walking
  const easiestLine =
    FALLBACK_LINES.find((l) => l.routeNumber === 'ترام 1') ?? FALLBACK_LINES[0];

  const easiestRoute = buildRouteOption(
    'easiest',
    'الأسهل وصولاً',
    need === 'wheelchair' || need === 'sensory',
    boardingStop,
    alightingStop,
    easiestLine,
    need,
    originLat,
    originLng,
    destLat,
    destLng
  );

  // Construct Option 2: Fastest
  // Bus (like 215 or 15) is faster with fewer stops along Corniche
  const isBusDestination =
    destLat > 31.22 || boardingStop.name_ar.includes('سموحة') || alightingStop.name_ar.includes('سموحة');
  const fastestLine = isBusDestination
    ? FALLBACK_LINES.find((l) => l.routeNumber === 'أتوبيس 215') ?? FALLBACK_LINES[3]
    : FALLBACK_LINES.find((l) => l.routeNumber === 'أتوبيس خط 15') ?? FALLBACK_LINES[2];

  const fastestRoute = buildRouteOption(
    'fastest',
    'الأسرع',
    need !== 'wheelchair' && need !== 'sensory',
    boardingStop,
    alightingStop,
    fastestLine,
    need,
    originLat,
    originLng,
    destLat,
    destLng
  );

  // Construct Option 3: Local Egyptian Microbus (المشروع)
  const localLine = isBusDestination
    ? FALLBACK_LINES.find((l) => l.routeNumber === 'مشروع الكورنيش') ?? FALLBACK_LINES[4]
    : FALLBACK_LINES.find((l) => l.routeNumber === 'مشروع أبو قير') ?? FALLBACK_LINES[5];

  const localRoute = buildRouteOption(
    'local',
    'ميكروباص / مشروع',
    false,
    boardingStop,
    alightingStop,
    localLine,
    need,
    originLat,
    originLng,
    destLat,
    destLng
  );

  const routes: TransitRouteOption[] = [easiestRoute, fastestRoute, localRoute];

  // Primary selected route based on need
  const primary = (need === 'wheelchair' || need === 'sensory') ? easiestRoute : fastestRoute;

  return NextResponse.json({
    // Primary route properties for backwards-compatibility
    boardingStop: primary.boardingStop,
    alightingStop: primary.alightingStop,
    transitMode: primary.transitMode,
    routeNumber: primary.routeNumber,
    lineName: primary.lineName,
    waypoints: primary.waypoints,
    stopsCount: primary.stopsCount,
    operatingHours: primary.operatingHours,
    frequencyMinutes: primary.frequencyMinutes,
    scheduleSource: primary.scheduleSource,
    estimatedFareEgp: primary.estimatedFareEgp,
    isLowFloor: primary.isLowFloor,
    isNearLastDeparture: primary.isNearLastDeparture,
    lastDepartureAlert: primary.lastDepartureAlert,
    walkToStopM: primary.walkToStopM,
    walkFromStopM: primary.walkFromStopM,
    totalDurationMin: primary.totalDurationMin,
    accessibilityWarnings: primary.accessibilityWarnings,
    googleTransitUrl,
    // Up to 2 ranked routes
    routes,
  });
}
