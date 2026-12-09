import { NextRequest, NextResponse } from 'next/server';
import { generateStructuredWithFallback } from '@/lib/ai-provider';
import type { JourneyOption } from '@/lib/transit/journey-planner';

const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 10;
const requestCounts = new Map<string, { count: number; resetAt: number }>();

// LRU cache with TTL for AI optimizer (5min TTL, 100 entries max)
interface CacheEntry {
  data: OptimizeRouteResponse;
  expiresAt: number;
}

const AI_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const AI_CACHE_MAX_SIZE = 100;
const aiCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<OptimizeRouteResponse>>();

function getCacheKey(origin: string, destination: string, accessibilityNeeds: string[]): string {
  const sortedNeeds = [...accessibilityNeeds].sort().join(',');
  return `${origin}:${destination}:${sortedNeeds}`;
}

function getCached(key: string): OptimizeRouteResponse | null {
  const entry = aiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    aiCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: OptimizeRouteResponse): void {
  // LRU eviction: if cache is full, remove oldest entry
  if (aiCache.size >= AI_CACHE_MAX_SIZE) {
    const firstKey = aiCache.keys().next().value;
    if (firstKey) aiCache.delete(firstKey);
  }
  aiCache.set(key, {
    data,
    expiresAt: Date.now() + AI_CACHE_TTL_MS,
  });
}

function getRateLimitKey(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0] ?? 'unknown';
}

function checkRateLimit(key: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const record = requestCounts.get(key);

  if (!record || now > record.resetAt) {
    requestCounts.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - 1 };
  }

  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return { allowed: false, remaining: 0 };
  }

  record.count += 1;
  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - record.count };
}

interface OptimizeRouteRequest {
  routes: JourneyOption[];
  accessibilityNeeds?: string[];
  origin: string;
  destination: string;
}

interface OptimizeRouteResponse {
  recommendedRouteId: string;
  summary: string;
  estimatedTime: string;
  estimatedFare: string;
  accessibilityNotes?: string;
}

export async function POST(req: NextRequest) {
  try {
    const rateLimitKey = getRateLimitKey(req);
    const rateLimit = checkRateLimit(rateLimitKey);

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'معدل الطلبات مرتفع جداً. يرجى المحاولة مرة أخرى بعد دقيقة.' },
        { status: 429 }
      );
    }

    const body = (await req.json()) as OptimizeRouteRequest;
    const { routes, accessibilityNeeds = [], origin, destination } = body;

    if (!routes || routes.length === 0) {
      return NextResponse.json(
        { error: 'يجب تقديم مسارات للتحليل' },
        { status: 400 }
      );
    }

    // Check cache first
    const cacheKey = getCacheKey(origin, destination, accessibilityNeeds);
    const cached = getCached(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'X-Cache': 'HIT',
          'X-RateLimit-Remaining': rateLimit.remaining.toString(),
        },
      });
    }

    // In-flight deduplication: if another request is already processing this query, wait for it
    const inFlight = inFlightRequests.get(cacheKey);
    if (inFlight) {
      const result = await inFlight;
      return NextResponse.json(result, {
        headers: {
          'X-Cache': 'IN-FLIGHT',
          'X-RateLimit-Remaining': rateLimit.remaining.toString(),
        },
      });
    }

    // Build a concise route summary for the AI
    const routeSummaries = routes.map((route, idx) => {
      const legs = route.legs
        .map(
          (leg) =>
            `${leg.routeNumber} (${leg.mode}${leg.isBridge ? ' - جسر' : ''}) من ${leg.stops[0].name} إلى ${leg.stops[leg.stops.length - 1].name}`
        )
        .join(' ← ');
      return `الخيار ${idx + 1}: ${legs} | ${route.totalMinutes} دقيقة | ${route.totalFareEgp} جنيه | ${route.transferCount} تحويل`;
    });

    const accessibilityContext =
      accessibilityNeeds.length > 0
        ? `\nاحتياجات إمكانية الوصول: ${accessibilityNeeds.join('، ')}`
        : '';

    const prompt = `أنت مساعد ذكي لنظام طريق للنقل الشامل في الإسكندرية، مصر.

المهمة: تحليل خيارات المسارات واختيار الأفضل بناءً على احتياجات المستخدم، ثم تقديم ملخص واضح باللغة العربية الطبيعية.

**الرحلة المطلوبة:**
من: ${origin}
إلى: ${destination}${accessibilityContext}

**الخيارات المتاحة:**
${routeSummaries.join('\n')}

اختر الخيار الأفضل وقدّم:
1. رقم الخيار الموصى به (1، 2، أو 3)
2. ملخص واضح للمسار باللغة العربية الطبيعية (جملتان فقط)
3. الوقت المقدر (مثل "حوالي 35 دقيقة")
4. الأجرة المقدرة (مثل "15 جنيه تقريباً")
5. ملاحظات إمكانية الوصول إذا كانت مطلوبة

**قواعد الاختيار:**
- إذا كانت هناك احتياجات للكرسي المتحرك أو حسية، اختر المسار الأكثر سهولة حتى لو كان أطول قليلاً
- المسارات التي تحتوي على "جسر مشي" أو "جسر تاكسي" تعني مسافة قصيرة بدون خط مباشر
- المسارات بدون جسور أفضل إذا كانت قريبة في الوقت والسعر
- وازن بين الوقت، السعر، عدد التحويلات، وإمكانية الوصول`;

    // Create in-flight promise
    const requestPromise = (async () => {
      const result = await generateStructuredWithFallback<{
        recommended_route: number;
        summary: string;
        estimated_time: string;
        estimated_fare: string;
        accessibility_notes?: string;
      }>({
        systemInstruction: 'أنت مساعد ذكي لنظام طريق للنقل الشامل في الإسكندرية، مصر.',
        prompt,
        temperature: 0.3,
        responseSchema: {
          type: 'object',
          properties: {
            recommended_route: {
              type: 'number',
              description: 'رقم المسار الموصى به (1، 2، أو 3)',
            },
            summary: {
              type: 'string',
              description: 'ملخص واضح للمسار باللغة العربية (جملتان)',
            },
            estimated_time: {
              type: 'string',
              description: 'الوقت المقدر باللغة العربية (مثل "حوالي 35 دقيقة")',
            },
            estimated_fare: {
              type: 'string',
              description: 'الأجرة المقدرة باللغة العربية (مثل "15 جنيه تقريباً")',
            },
            accessibility_notes: {
              type: 'string',
              description: 'ملاحظات إمكانية الوصول إذا كانت مطلوبة (اختياري)',
            },
          },
          required: ['recommended_route', 'summary', 'estimated_time', 'estimated_fare'],
        },
        ruleBasedFallback: () => ({
          recommended_route: 1,
          summary: `المسار المقترح من ${origin} إلى ${destination} يستخدم ${routes[0].legs.length} خط.`,
          estimated_time: `حوالي ${routes[0].totalMinutes} دقيقة`,
          estimated_fare: `${routes[0].totalFareEgp} جنيه تقريباً`,
        }),
      });

      const recommendedIndex = Math.max(
        0,
        Math.min(routes.length - 1, (result.data.recommended_route ?? 1) - 1)
      );
      const recommendedRoute = routes[recommendedIndex];

      const response: OptimizeRouteResponse = {
        recommendedRouteId: recommendedRoute.id,
        summary: result.data.summary ?? 'لم يتم العثور على تفاصيل المسار',
        estimatedTime: result.data.estimated_time ?? `${recommendedRoute.totalMinutes} دقيقة`,
        estimatedFare: result.data.estimated_fare ?? `${recommendedRoute.totalFareEgp} جنيه`,
        accessibilityNotes: result.data.accessibility_notes,
      };

      return response;
    })();

    inFlightRequests.set(cacheKey, requestPromise);

    try {
      const response = await requestPromise;
      setCached(cacheKey, response);
      return NextResponse.json(response, {
        headers: {
          'X-Cache': 'MISS',
          'X-RateLimit-Remaining': rateLimit.remaining.toString(),
        },
      });
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  } catch (error) {
    console.error('[AI Route Optimizer] Error:', error);
    return NextResponse.json(
      {
        error: 'حدث خطأ أثناء تحليل المسارات. يرجى المحاولة مرة أخرى.',
      },
      { status: 500 }
    );
  }
}
