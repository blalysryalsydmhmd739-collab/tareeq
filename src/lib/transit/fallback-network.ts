import type { TransitMode, TransitTier } from '@/lib/transit/types';

export interface FallbackStopSeed {
  id: string;
  name_ar: string;
  stop_type: TransitMode;
  line_name_ar: string;
  lat: number;
  lng: number;
  is_wheelchair_accessible: boolean;
  has_visual_displays: boolean;
  has_audio_announcements: boolean;
  is_quiet_friendly: boolean;
  tier: TransitTier;
  parent_hub_id: string | null;
}

export interface FallbackLineSeed {
  routeNumber: string;
  mode: Exclude<TransitMode, 'train'>;
  lineName: string;
  waypoints: string[];
  firstDeparture: string;
  lastDeparture: string;
  frequencyMinutes: number;
  isWheelchairAccessible: boolean;
  estimatedFareEgp: number;
  isLowFloor: boolean;
}

type StopRow = readonly [
  id: string,
  name: string,
  mode: TransitMode,
  lat: number,
  lng: number,
  tier: TransitTier,
  parentHubId: string | null,
  lineName: string,
  wheelchair: boolean,
  visual: boolean,
  audio: boolean,
  quiet: boolean,
];

type LineRow = readonly [
  routeNumber: string,
  mode: Exclude<TransitMode, 'train'>,
  lineName: string,
  waypoints: readonly string[],
  frequencyMinutes: number,
  fareEgp: number,
  wheelchair: boolean,
  lowFloor: boolean,
  firstDeparture: string,
  lastDeparture: string,
];

/**
 * Offline Alexandria network used when Supabase is unreachable.
 * Tiers mirror supabase/migrations/026_seed_alexandria_tier2_tier3_stops.sql.
 */
const STOP_ROWS: StopRow[] = [
  // Tier 1 — mega-hubs and primary interchanges
  ['fallback-stop-mahatet-masr', 'محطة مصر', 'bus', 31.1928, 29.9056, 1, null, 'ميدان الشهداء - محطة مصر', true, true, true, false],
  ['fallback-stop-raml', 'محطة الرمل', 'tram', 31.201, 29.9005, 1, null, 'المحطة المركزية للترام', true, true, true, true],
  ['fallback-stop-mansheya', 'المنشية', 'bus', 31.1992, 29.8948, 1, null, 'مجمع مواقف المنشية', true, true, true, false],
  ['fallback-stop-sidi-gaber', 'سيدي جابر', 'tram', 31.2192, 29.942, 1, null, 'محطة سيدي جابر التبادلية', true, true, true, false],
  ['fallback-stop-smouha', 'سموحة', 'minibus', 31.2085, 29.9465, 1, null, 'سموحة - سيدي جابر', true, true, false, false],
  ['fallback-stop-victoria', 'فيكتوريا', 'tram', 31.2485, 29.9748, 1, null, 'ميدان فيكتوريا التبادلي', true, true, true, false],
  ['fallback-stop-mandara', 'المندرة', 'bus', 31.2815, 30.0175, 1, null, 'المندرة - محطة مصر', true, true, false, false],
  ['fallback-stop-wardiyan', 'الورديان', 'bus', 31.182, 29.874, 1, null, 'محور الورديان المركزي', true, true, false, false],
  ['fallback-stop-mahram-bek', 'محرم بك', 'bus', 31.1865, 29.9145, 1, null, 'محرم بك - الموقف الجديد', true, false, false, false],
  ['fallback-stop-bitash', 'البيطاش', 'microbus', 31.138, 29.805, 1, null, 'البيطاش - المنشية', false, false, false, false],

  // Tier 2 — district hubs and coastal corridors
  ['fallback-stop-gianaclis', 'جناكليس', 'tram', 31.2395, 29.964, 2, null, 'ترام الرمل - جناكليس', true, false, false, true],
  ['fallback-stop-zizinia', 'زيزينيا', 'tram', 31.2413, 29.9628, 2, null, 'ترام الرمل - زيزينيا', true, false, false, true],
  ['fallback-stop-roushdy', 'رشدي', 'tram', 31.2315, 29.9502, 2, null, 'ترام الرمل - رشدي', true, false, false, true],
  ['fallback-stop-ibrahimia', 'الإبراهيمية', 'tram', 31.2115, 29.9245, 2, null, 'ترام الرمل - الإبراهيمية', true, false, false, true],
  ['fallback-stop-shatby', 'الشاطبي', 'tram', 31.2085, 29.914, 2, null, 'ترام الرمل - الشاطبي', true, false, false, true],
  ['fallback-stop-loran', 'لوران', 'tram', 31.2498, 29.9745, 2, null, 'ترام الرمل - لوران', true, false, false, true],
  ['fallback-stop-bolkly', 'بولكلي', 'tram', 31.2305, 29.957, 2, null, 'ترام الرمل - بولكلي', true, false, false, true],
  ['fallback-stop-karmouz', 'كرموز', 'tram', 31.186, 29.894, 2, null, 'كرموز - محطة مصر', false, false, false, false],
  ['fallback-stop-dikheila', 'الدخيلة', 'bus', 31.1495, 29.826, 2, null, 'الدخيلة - محطة مصر', true, false, false, false],
  ['fallback-stop-max', 'المكس', 'bus', 31.1585, 29.8455, 2, null, 'المكس - المنشية', true, false, false, false],
  ['fallback-stop-hanoville', 'الهانوفيل', 'microbus', 31.1245, 29.7842, 2, null, 'العجمي - المنشية', false, false, false, false],
  ['fallback-stop-stanley', 'ستانلي', 'bus', 31.2335, 29.949, 2, null, 'الكورنيش - ستانلي', true, false, false, true],
  ['fallback-stop-san-stefano', 'سان ستيفانو', 'tram', 31.2445, 29.9655, 2, null, 'ترام الرمل - سان ستيفانو', true, true, false, true],
  ['fallback-stop-bakous', 'باكوس', 'tram', 31.233, 29.9675, 2, null, 'ترام باكوس - فيكتوريا', false, false, false, false],
  ['fallback-stop-sidi-bishr', 'سيدي بشر', 'bus', 31.258, 29.989, 2, null, 'الكورنيش - سيدي بشر', true, true, false, false],
  ['fallback-stop-miami', 'ميامي', 'minibus', 31.2645, 29.9965, 2, null, 'ميامي - محطة مصر', true, false, false, false],
  ['fallback-stop-asafra', 'العصافرة', 'bus', 31.2735, 30.0085, 2, null, 'العصافرة - المنشية', true, false, false, false],
  ['fallback-stop-montazah', 'المنتزه', 'bus', 31.2885, 30.0245, 2, null, 'المنتزه - بحري', true, true, false, true],
  ['fallback-stop-nozha', 'النزهة', 'minibus', 31.1985, 29.9585, 2, null, 'النزهة - سموحة', true, false, false, false],
  ['fallback-stop-saa', 'الساعة', 'microbus', 31.2415, 29.9845, 2, null, 'الساعة - فيكتوريا', false, false, false, false],
  ['fallback-stop-awayed', 'العوايد', 'bus', 31.2245, 29.992, 2, null, 'العوايد - الموقف الجديد', true, false, false, false],
  ['fallback-stop-new-terminal', 'الموقف الجديد', 'bus', 31.1745, 29.9185, 2, null, 'الموقف الجديد المركزي', true, true, true, false],
  ['fallback-stop-kilo21', 'الكيلو 21', 'bus', 31.095, 29.735, 2, null, 'الكيلو 21 - الموقف الجديد', true, false, false, false],
  ['fallback-stop-amreya', 'العامرية', 'bus', 31.022, 29.798, 2, null, 'العامرية - الموقف الجديد', true, false, false, false],
  ['fallback-stop-abuqir', 'أبو قير', 'bus', 31.3203, 30.0642, 2, null, 'أبو قير - محطة مصر', true, false, false, false],
  ['fallback-stop-siyouf', 'السيوف', 'bus', 31.2365, 29.9909, 2, null, 'السيوف - فيكتوريا', true, false, false, false],
  ['fallback-stop-qabbari', 'القباري', 'bus', 31.1845, 29.8835, 2, null, 'القباري - محطة مصر', true, false, false, false],
  ['fallback-stop-bahri', 'بحري', 'bus', 31.2115, 29.8835, 2, null, 'بحري - المنتزه', true, true, false, false],

  // Tier 3 — neighbourhood / feeder stops
  ['fallback-stop-azarita', 'الأزاريطة', 'tram', 31.204, 29.9063, 3, 'fallback-stop-raml', 'ترام الرمل - الأزاريطة', true, true, false, true],
  ['fallback-stop-camp-cesar', 'كامب شيزار', 'tram', 31.2084, 29.9365, 3, 'fallback-stop-raml', 'ترام الرمل - كامب شيزار', true, false, false, false],
  ['fallback-stop-university', 'الجامعة', 'tram', 31.2108, 29.9199, 3, 'fallback-stop-shatby', 'ترام الرمل - الجامعة', true, false, false, false],
  ['fallback-stop-sporting', 'سبورتنج', 'tram', 31.2145, 29.9325, 3, 'fallback-stop-sidi-gaber', 'ترام الرمل - سبورتنج', true, false, false, true],
  ['fallback-stop-sporting-sughra', 'سبورتنج الصغرى', 'tram', 31.2169, 29.9302, 3, 'fallback-stop-sidi-gaber', 'ترام الرمل - سبورتنج الصغرى', true, false, false, false],
  ['fallback-stop-cleopatra', 'كليوباترا', 'tram', 31.2226, 29.937, 3, 'fallback-stop-sidi-gaber', 'ترام الرمل - كليوباترا', true, false, false, false],
  ['fallback-stop-sidi-gaber-sheikh', 'سيدي جابر الشيخ', 'tram', 31.2235, 29.9417, 3, 'fallback-stop-sidi-gaber', 'ترام الرمل - سيدي جابر الشيخ', true, false, false, false],
  ['fallback-stop-mustafa-kamel', 'مصطفى كامل', 'tram', 31.2243, 29.9452, 3, 'fallback-stop-sidi-gaber', 'ترام الرمل - مصطفى كامل', true, false, false, true],
  ['fallback-stop-kafr-abdo', 'كفر عبده', 'minibus', 31.2253, 29.9542, 3, 'fallback-stop-sidi-gaber', 'كفر عبده - سيدي جابر', false, false, false, true],
  ['fallback-stop-saffar', 'صفر', 'tram', 31.236, 29.9648, 3, 'fallback-stop-bakous', 'ترام الرمل - صفر', true, false, false, true],
  ['fallback-stop-wingat', 'ونجت', 'minibus', 31.22, 29.96, 3, 'fallback-stop-smouha', 'ونجت - سموحة', false, false, false, true],
  ['fallback-stop-glyn', 'جليم', 'tram', 31.2385, 29.9565, 3, 'fallback-stop-sidi-gaber', 'ترام الرمل - جليم', true, false, false, true],
  ['fallback-stop-tharwat', 'ثروت', 'tram', 31.2488, 29.9697, 3, 'fallback-stop-san-stefano', 'ترام الرمل - ثروت', true, false, false, true],
  ['fallback-stop-fine-arts', 'الفنون الجميلة', 'tram', 31.2405, 29.9617, 3, 'fallback-stop-san-stefano', 'ترام الرمل - الفنون الجميلة', true, false, false, true],
  ['fallback-stop-saraya', 'السرايا', 'tram', 31.2517, 29.9744, 3, 'fallback-stop-sidi-bishr', 'ترام الرمل - السرايا', true, false, false, true],
  ['fallback-stop-miramar', 'ميرامار', 'minibus', 31.26, 29.995, 3, 'fallback-stop-sidi-bishr', 'ميرامار - سيدي بشر', false, false, false, true],
  ['fallback-stop-maamoura', 'المعمورة الشاطئ', 'bus', 31.2883, 30.031, 3, 'fallback-stop-montazah', 'المعمورة الشاطئ - المنتزه', true, false, false, true],
  ['fallback-stop-tabia', 'الطابية', 'microbus', 31.295, 30.05, 3, 'fallback-stop-abuqir', 'الطابية - أبو قير', false, false, false, true],
  ['fallback-stop-ras-el-tin', 'رأس التين', 'bus', 31.2, 29.867, 3, 'fallback-stop-bahri', 'رأس التين - بحري', false, false, false, false],
  ['fallback-stop-anfoushi', 'الأنفوشي', 'bus', 31.2052, 29.878, 3, 'fallback-stop-bahri', 'الأنفوشي - بحري', false, false, false, false],
  ['fallback-stop-ragheb', 'راغب', 'tram', 31.1856, 29.9048, 3, 'fallback-stop-mahatet-masr', 'راغب - محطة مصر', false, false, false, false],
  ['fallback-stop-gheit-el-enab', 'غيط العنب', 'tram', 31.18, 29.9048, 3, 'fallback-stop-mahatet-masr', 'غيط العنب - محطة مصر', false, false, false, false],
  ['fallback-stop-hadra', 'الحضرة', 'bus', 31.2041, 29.9299, 3, 'fallback-stop-ibrahimia', 'الحضرة - الإبراهيمية', true, false, false, false],
  ['fallback-stop-nozha-bridge', 'كوبري النزهة', 'minibus', 31.201, 29.963, 3, 'fallback-stop-nozha', 'كوبري النزهة - النزهة', false, false, false, false],
  ['fallback-stop-green-plaza', 'جرين بلازا', 'minibus', 31.2062, 29.9656, 3, 'fallback-stop-smouha', 'جرين بلازا - سموحة', true, false, false, false],
  ['fallback-stop-victor-emmanuel', 'ميدان فيكتور عمانويل', 'minibus', 31.2145, 29.9457, 3, 'fallback-stop-smouha', 'ميدان فيكتور عمانويل - سموحة', true, false, false, false],
  ['fallback-stop-abu-youssef', 'أبو يوسف', 'microbus', 31.145, 29.83, 3, 'fallback-stop-dikheila', 'أبو يوسف - الدخيلة', false, false, false, false],
  ['fallback-stop-fleming', 'فلمنج', 'tram', 31.2325, 29.962, 3, 'fallback-stop-sidi-gaber', 'ترام الرمل - فلمنج', false, false, false, true],
];

const LINE_ROWS: LineRow[] = [
  ['ترام 1', 'tram', 'ترام الرمل — الخط الأزرق', [
    'محطة الرمل', 'الأزاريطة', 'الشاطبي', 'الجامعة', 'سبورتنج', 'كليوباترا',
    'سيدي جابر', 'مصطفى كامل', 'رشدي', 'بولكلي', 'فلمنج', 'باكوس', 'صفر',
    'جناكليس', 'سان ستيفانو', 'ثروت', 'لوران', 'السرايا', 'سيدي بشر',
    'ميامي', 'فيكتوريا',
  ], 6, 5, true, true, '05:30 ص', '11:45 م'],
  ['ترام 2', 'tram', 'ترام الرمل — الخط الأخضر', [
    'محطة الرمل', 'الأزاريطة', 'الشاطبي', 'كامب شيزار', 'الإبراهيمية',
    'سبورتنج الصغرى', 'سيدي جابر الشيخ', 'مصطفى كامل', 'جليم',
    'الفنون الجميلة', 'ثروت', 'سان ستيفانو',
  ], 8, 5, false, false, '06:00 ص', '11:00 م'],
  ['ترام 3', 'tram', 'ترام المدينة — محطة مصر ← الورديان', [
    'محطة مصر', 'راغب', 'غيط العنب', 'كرموز', 'القباري', 'الورديان',
  ], 10, 5, false, false, '05:30 ص', '11:00 م'],
  ['أتوبيس 10', 'bus', 'الغرب: الدخيلة ← المنشية', [
    'الهانوفيل', 'البيطاش', 'الدخيلة', 'أبو يوسف', 'المكس', 'الورديان',
    'القباري', 'المنشية',
  ], 12, 10, true, true, '05:30 ص', '11:30 م'],
  ['أتوبيس خط 15', 'bus', 'الكورنيش: بحري ← المنتزه', [
    'رأس التين', 'الأنفوشي', 'بحري', 'المنشية', 'محطة الرمل', 'الشاطبي',
    'الإبراهيمية', 'سبورتنج', 'ستانلي', 'جليم', 'سان ستيفانو', 'لوران',
    'السرايا', 'سيدي بشر', 'ميرامار', 'ميامي', 'المندرة', 'المنتزه',
    'المعمورة الشاطئ',
  ], 10, 12, true, true, '06:00 ص', '11:30 م'],
  ['أتوبيس 21', 'bus', 'أبوقير السريع: محطة مصر ← أبو قير', [
    'محطة مصر', 'سيدي جابر', 'مصطفى كامل', 'فيكتوريا', 'العصافرة',
    'المندرة', 'المنتزه', 'أبو قير',
  ], 12, 15, true, true, '05:30 ص', '12:00 ص'],
  ['أتوبيس 40', 'bus', 'الصحراوي: العامرية ← الموقف الجديد', [
    'العامرية', 'الكيلو 21', 'الورديان', 'الموقف الجديد',
  ], 15, 15, true, false, '05:30 ص', '11:00 م'],
  ['ميكروباص 1', 'microbus', 'العجمي: الهانوفيل ← البيطاش ← المنشية', [
    'الهانوفيل', 'البيطاش', 'الدخيلة', 'المكس', 'الورديان', 'المنشية',
  ], 4, 12, false, false, '05:30 ص', '01:00 ص'],
  ['ميكروباص 2', 'microbus', 'شرق: فيكتوريا ← الساعة ← العوايد', [
    'فيكتوريا', 'الساعة', 'السيوف', 'العوايد',
  ], 5, 8, false, false, '06:00 ص', '12:00 ص'],
  ['ميكروباص 3', 'microbus', 'الكورنيش: محطة مصر ← ميامي ← العصافرة', [
    'محطة مصر', 'الإبراهيمية', 'سبورتنج', 'ستانلي', 'جليم', 'سيدي بشر',
    'ميامي', 'العصافرة',
  ], 5, 10, false, false, '05:30 ص', '12:30 ص'],
  ['ميني باص 7', 'minibus', 'سموحة: الموقف الجديد ← سموحة ← سيدي جابر', [
    'الموقف الجديد', 'محرم بك', 'سموحة', 'ونجت', 'سيدي جابر',
  ], 8, 10, true, false, '06:00 ص', '11:30 م'],
  ['ميني باص 12', 'minibus', 'المحور الداخلي: محطة مصر ← النزهة ← العوايد', [
    'محطة مصر', 'محرم بك', 'الحضرة', 'سموحة', 'ميدان فيكتور عمانويل',
    'جرين بلازا', 'كوبري النزهة', 'النزهة', 'السيوف', 'العوايد',
  ], 10, 12, true, false, '06:00 ص', '11:30 م'],
  ['أتوبيس 215', 'bus', 'أتوبيس الكورنيش المكيف', [
    'رأس التين', 'الأنفوشي', 'بحري', 'المنشية', 'محطة الرمل', 'الشاطبي',
    'ستانلي', 'جليم', 'سيدي بشر', 'ميامي', 'المندرة', 'المنتزه',
    'المعمورة الشاطئ',
  ], 15, 10, true, true, '06:30 ص', '12:00 ص'],
  ['مشروع الكورنيش', 'microbus', 'مشروع الكورنيش (بحري - المندرة)', [
    'بحري', 'محطة الرمل', 'الشاطبي', 'ستانلي', 'جليم', 'سيدي بشر', 'المندرة',
  ], 3, 8, false, false, '05:30 ص', '01:00 ص'],
  ['مشروع أبو قير', 'microbus', 'مشروع طريق أبو قير (محطة مصر - فيكتوريا)', [
    'محطة مصر', 'الشاطبي', 'الإبراهيمية', 'سيدي جابر', 'رشدي', 'جناكليس',
    'فيكتوريا',
  ], 4, 7, false, false, '05:30 ص', '12:30 ص'],
  ['مشروع شرق', 'microbus', 'مشروع شرق الإسكندرية (محطة الرمل - فيكتوريا)', [
    'محطة الرمل', 'الأزاريطة', 'كامب شيزار', 'الإبراهيمية', 'سبورتنج',
    'كليوباترا', 'سيدي جابر', 'مصطفى كامل', 'رشدي', 'كفر عبده', 'بولكلي',
    'فلمنج', 'جليم', 'زيزينيا', 'سان ستيفانو', 'ثروت', 'لوران', 'السرايا',
    'سيدي بشر', 'ميرامار', 'ميامي', 'العصافرة', 'فيكتوريا',
  ], 5, 8, false, false, '05:30 ص', '12:30 ص'],
  ['مشروع كورنيش', 'microbus', 'مشروع كورنيش الإسكندرية (بحري - أبو قير)', [
    'بحري', 'رأس التين', 'الأنفوشي', 'المنشية', 'محطة الرمل', 'الشاطبي',
    'ستانلي', 'جليم', 'سيدي بشر', 'ميرامار', 'ميامي', 'المندرة', 'المنتزه',
    'المعمورة الشاطئ', 'الطابية', 'أبو قير',
  ], 5, 10, false, false, '05:30 ص', '01:00 ص'],
  ['مشروع غرب', 'microbus', 'مشروع غرب الإسكندرية (الهانوفيل - الموقف الجديد)', [
    'الهانوفيل', 'البيطاش', 'أبو يوسف', 'الدخيلة', 'المكس', 'الورديان',
    'القباري', 'غيط العنب', 'راغب', 'كرموز', 'محطة مصر', 'الموقف الجديد',
  ], 5, 8, false, false, '05:30 ص', '12:00 ص'],
];

export const FALLBACK_STOPS: FallbackStopSeed[] = STOP_ROWS.map((row) => {
  const [
    id,
    name_ar,
    stop_type,
    lat,
    lng,
    tier,
    parent_hub_id,
    line_name_ar,
    is_wheelchair_accessible,
    has_visual_displays,
    has_audio_announcements,
    is_quiet_friendly,
  ] = row;

  return {
    id,
    name_ar,
    stop_type,
    line_name_ar,
    lat,
    lng,
    is_wheelchair_accessible,
    has_visual_displays,
    has_audio_announcements,
    is_quiet_friendly,
    tier,
    parent_hub_id,
  };
});

export const FALLBACK_LINES: FallbackLineSeed[] = LINE_ROWS.map((row) => {
  const [
    routeNumber,
    mode,
    lineName,
    waypoints,
    frequencyMinutes,
    estimatedFareEgp,
    isWheelchairAccessible,
    isLowFloor,
    firstDeparture,
    lastDeparture,
  ] = row;

  return {
    routeNumber,
    mode,
    lineName,
    waypoints: [...waypoints],
    firstDeparture,
    lastDeparture,
    frequencyMinutes,
    isWheelchairAccessible,
    estimatedFareEgp,
    isLowFloor,
  };
});
