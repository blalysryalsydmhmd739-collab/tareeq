-- Week 2: Seed Data for طريق (Tareeq) — Alexandria & Cairo sample places and accessible parking

-- 10 Arabic sample places across accessible, partial, and not_accessible tiers
INSERT INTO public.places (
  google_place_id,
  name_ar,
  location,
  accessibility_tier,
  has_ramp,
  has_restroom,
  kids_friendly
)
VALUES
  (
    'tareeq_seed_bibliotheca_alex',
    'مكتبة الإسكندرية',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9092, 31.2089), 4326)::extensions.geography,
    'accessible',
    TRUE,
    TRUE,
    TRUE
  ),
  (
    'tareeq_seed_city_centre_alex',
    'سيتي سنتر الإسكندرية',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9397, 31.1687), 4326)::extensions.geography,
    'accessible',
    TRUE,
    TRUE,
    TRUE
  ),
  (
    'tareeq_seed_san_stefano_mall',
    'سان ستيفانو جراند بلازا',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9665, 31.2454), 4326)::extensions.geography,
    'accessible',
    TRUE,
    TRUE,
    TRUE
  ),
  (
    'tareeq_seed_antoniadis_gardens',
    'حدائق أنطونيادس',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9462, 31.2036), 4326)::extensions.geography,
    'partial',
    TRUE,
    FALSE,
    TRUE
  ),
  (
    'tareeq_seed_alex_national_museum',
    'متحف الإسكندرية القومي',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9135, 31.2007), 4326)::extensions.geography,
    'partial',
    TRUE,
    FALSE,
    FALSE
  ),
  (
    'tareeq_seed_qaitbay_citadel',
    'قلعة قايتباي',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.8856, 31.2140), 4326)::extensions.geography,
    'not_accessible',
    FALSE,
    FALSE,
    FALSE
  ),
  (
    'tareeq_seed_dar_el_fouad_cairo',
    'مستشفى دار الفؤاد — مدينة نصر',
    extensions.ST_SetSRID(extensions.ST_MakePoint(31.3452, 30.0561), 4326)::extensions.geography,
    'accessible',
    TRUE,
    TRUE,
    FALSE
  ),
  (
    'tareeq_seed_cairo_festival_city',
    'كايرو فيستيفال سيتي مول',
    extensions.ST_SetSRID(extensions.ST_MakePoint(31.4067, 30.0294), 4326)::extensions.geography,
    'accessible',
    TRUE,
    TRUE,
    TRUE
  ),
  (
    'tareeq_seed_azhar_park_cairo',
    'حديقة الأزهر',
    extensions.ST_SetSRID(extensions.ST_MakePoint(31.2647, 30.0406), 4326)::extensions.geography,
    'partial',
    TRUE,
    TRUE,
    TRUE
  ),
  (
    'tareeq_seed_khan_el_khalili',
    'خان الخليلي — السوق التراثي',
    extensions.ST_SetSRID(extensions.ST_MakePoint(31.2623, 30.0477), 4326)::extensions.geography,
    'not_accessible',
    FALSE,
    FALSE,
    FALSE
  )
ON CONFLICT (google_place_id) DO NOTHING;

-- 5 accessible parking garages with realistic max_height_cm and spot counts
INSERT INTO public.parking_lots (
  name_ar,
  location,
  total_accessible_spots,
  available_spots_est,
  max_height_cm,
  is_covered,
  distance_to_main_hub_m
)
VALUES
  (
    'جراج مكتبة الإسكندرية المخصص',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9084, 31.2085), 4326)::extensions.geography,
    14,
    6,
    220,
    TRUE,
    65
  ),
  (
    'موقف سيتي سنتر الإسكندرية — البوابة الشرقية',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9405, 31.1691), 4326)::extensions.geography,
    20,
    9,
    240,
    TRUE,
    45
  ),
  (
    'جراج سان ستيفانو متعدد الطوابق',
    extensions.ST_SetSRID(extensions.ST_MakePoint(29.9672, 31.2450), 4326)::extensions.geography,
    12,
    4,
    210,
    TRUE,
    50
  ),
  (
    'موقف كايرو فيستيفال سيتي المكشوف',
    extensions.ST_SetSRID(extensions.ST_MakePoint(31.4074, 30.0301), 4326)::extensions.geography,
    24,
    11,
    300,
    FALSE,
    90
  ),
  (
    'موقف حديقة الأزهر الجنوبي',
    extensions.ST_SetSRID(extensions.ST_MakePoint(31.2652, 30.0399), 4326)::extensions.geography,
    10,
    3,
    260,
    FALSE,
    120
  );
