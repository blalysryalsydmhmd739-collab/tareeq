import { describe, expect, it, vi, beforeEach } from 'vitest';
import { POST as parseSearchPOST } from '@/app/api/v1/ai/parse-search/route';
import { POST as inspectPhotoPOST } from '@/app/api/v1/ai/inspect-photo/route';
import { POST as summarizePlacePOST } from '@/app/api/v1/ai/summarize-place/route';
import { POST as moderateReportPOST } from '@/app/api/v1/ai/moderate-report/route';
import { POST as analyzeReportPOST } from '@/app/api/v1/ai/analyze-report/route';
import * as geminiModule from '@/lib/gemini';

vi.mock('@/lib/mongodb', () => ({
  getMongoDb: vi.fn().mockRejectedValue(new Error('MongoDB offline in tests')),
  ensureAiSummariesIndexes: vi.fn().mockResolvedValue(undefined),
  ensureTtsCacheIndexes: vi.fn().mockResolvedValue(undefined),
}));

describe('AI Routes with Gemini & Graceful Fallback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/v1/ai/parse-search', () => {
    it('returns rule-based fallback when GEMINI_API_KEY is unset', async () => {
      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue(null);

      const req = new Request('http://localhost/api/v1/ai/parse-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'عايز مطعم في سموحة فيه منحدر وموقف' }),
      });

      const res = await parseSearchPOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.category).toBe('dining');
      expect(data.city).toBe('alexandria');
      expect(data.features).toContain('ramp');
      expect(data.features).toContain('parking');
      expect(data.fallback).toBe(true);
    });

    it('returns structured Gemini parsed query when Gemini is configured', async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: JSON.stringify({
          searchQuery: 'مطعم سموحة',
          category: 'dining',
          status: 'accessible',
          features: ['ramp', 'parking'],
          city: 'alexandria',
          need: 'wheelchair',
        }),
      });

      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue({
        models: {
          generateContent: mockGenerateContent,
        },
      } as unknown as ReturnType<typeof geminiModule.getGeminiClient>);

      const req = new Request('http://localhost/api/v1/ai/parse-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'عايز مطعم في سموحة فيه منحدر وموقف' }),
      });

      const res = await parseSearchPOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.searchQuery).toBe('مطعم سموحة');
      expect(data.category).toBe('dining');
      expect(data.status).toBe('accessible');
      expect(data.features).toEqual(['ramp', 'parking']);
      expect(data.city).toBe('alexandria');
      expect(data.need).toBe('wheelchair');
      expect(data.fallback).toBeUndefined();
    });

    it('rejects invalid or empty query with 400', async () => {
      const req = new Request('http://localhost/api/v1/ai/parse-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '' }),
      });

      const res = await parseSearchPOST(req);
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/ai/inspect-photo', () => {
    it('returns graceful fallback when GEMINI_API_KEY is unset', async () => {
      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue(null);

      const req = new Request('http://localhost/api/v1/ai/inspect-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoBase64: 'data:image/jpeg;base64,dGVzdA==' }),
      });

      const res = await inspectPhotoPOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.altText).toBeDefined();
      expect(data.fallback).toBe(true);
      expect(data.reported_tier).toBe('partial');
      expect(data.suggested_tier).toBe('partial');
      expect(data.confidenceNote).toBeDefined();
    });

    it('analyzes photo with Gemini Vision when configured', async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: JSON.stringify({
          altText: 'مدخل بممر خرساني عريض مع منحدر ذو ميل خفيف ودرابزين أصفر',
          ramp_slope_ok: true,
          door_width_ok: true,
          suggested_tier: 'accessible',
          confidenceNote: 'المدخل مجهز بالكامل وآمن لمستخدمي الكراسي المتحركة.',
        }),
      });

      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue({
        models: {
          generateContent: mockGenerateContent,
        },
      } as unknown as ReturnType<typeof geminiModule.getGeminiClient>);

      const req = new Request('http://localhost/api/v1/ai/inspect-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoBase64: 'mock_base64_data', mimeType: 'image/jpeg' }),
      });

      const res = await inspectPhotoPOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.altText).toContain('منحدر ذو ميل خفيف');
      expect(data.ramp_slope_ok).toBe(true);
      expect(data.door_width_ok).toBe(true);
      expect(data.suggested_tier).toBe('accessible');
      expect(data.reported_tier).toBe('accessible');
      expect(data.confidenceNote).toBeDefined();
      expect(data.observations_ar).toBeDefined();
    });
  });

  describe('POST /api/v1/ai/summarize-place', () => {
    it('returns tailored Arabic summary and spokenSummary when Gemini is configured', async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: 'مكتبة الإسكندرية مجهزة بمنحدرات واسعة ومصاعد لجميع الطوابق. تتوفر مسارات سهلة لحركة الكراسي المتحركة ومواقف مخصصة قريبة على بُعد 50 متر.',
      });

      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue({
        models: {
          generateContent: mockGenerateContent,
        },
      } as unknown as ReturnType<typeof geminiModule.getGeminiClient>);

      const req = new Request('http://localhost/api/v1/ai/summarize-place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeId: 'bib-alex',
          placeName: 'مكتبة الإسكندرية',
          tier: 'مجهز بالكامل',
          features: ['منحدر', 'مصعد', 'حمام مجهز'],
          need: 'wheelchair',
          parkingInfo: { availableSpots: 5, distanceM: 50 },
        }),
      });

      const res = await summarizePlacePOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.source).toBe('gemini');
      expect(data.summary).toContain('مكتبة الإسكندرية');
      expect(data.spokenSummary).toBeDefined();
    });

    it('returns rule-based summary when GEMINI_API_KEY is unset', async () => {
      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue(null);

      const req = new Request('http://localhost/api/v1/ai/summarize-place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeId: 'bib-alex-2',
          placeName: 'مكتبة الإسكندرية',
          tier: 'مجهز بالكامل',
          features: ['منحدر آمن'],
          need: 'visual',
        }),
      });

      const res = await summarizePlacePOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.source).toBe('fallback');
      expect(data.summary).toContain('مكتبة الإسكندرية');
      expect(data.summary).toContain('التوجيه الصوتي');
      expect(data.spokenSummary).toBeDefined();
    });
  });

  describe('POST /api/v1/ai/analyze-report & moderate-report', () => {
    it('analyzes consistency and returns verdict and reasonAr via analyze-report', async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: JSON.stringify({
          verdict: 'needs_review',
          reasonAr: 'تناقض: تم تصنيف المكان كمجهز بالكامل بينما يشير التعليق إلى وجود درج حاد بدون منحدر.',
          confidenceScore: 88,
        }),
      });

      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue({
        models: {
          generateContent: mockGenerateContent,
        },
      } as unknown as ReturnType<typeof geminiModule.getGeminiClient>);

      const req = new Request('http://localhost/api/v1/ai/analyze-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeName: 'كافيه المحطة',
          reportedTier: 'مجهز بالكامل',
          rampOk: false,
          comment: 'المدخل به درج حاد ولا يوجد منحدر',
        }),
      });

      const res = await analyzeReportPOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.verdict).toBe('needs_review');
      expect(data.confidenceScore).toBe(88);
      expect(data.reasonAr).toContain('تناقض');
      expect(data.recommendation).toBe('review_manually');
    });

    it('works with backwards-compatible moderate-report endpoint', async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: JSON.stringify({
          verdict: 'consistent',
          reasonAr: 'التقرير سليم ومتسق.',
          confidenceScore: 95,
        }),
      });

      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue({
        models: {
          generateContent: mockGenerateContent,
        },
      } as unknown as ReturnType<typeof geminiModule.getGeminiClient>);

      const req = new Request('http://localhost/api/v1/ai/moderate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeName: 'مستشفى الشاطبي',
          reportedTier: 'مجهز بالكامل',
          rampOk: true,
          doorOk: true,
          comment: 'المدخل مجهز بمنحدر ممتاز وأبواب واسعة',
        }),
      });

      const res = await moderateReportPOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.verdict).toBe('consistent');
      expect(data.recommendation).toBe('approve');
      expect(data.confidenceScore).toBe(95);
      expect(data.analysisAr).toContain('التقرير سليم');
    });

    it('flags spam comments in rule-based fallback', async () => {
      vi.spyOn(geminiModule, 'getGeminiClient').mockReturnValue(null);

      const req = new Request('http://localhost/api/v1/ai/analyze-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeName: 'مكان تجريبي',
          reportedTier: 'partial',
          comment: 'asdf',
        }),
      });

      const res = await analyzeReportPOST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.verdict).toBe('likely_spam');
      expect(data.fallback).toBe(true);
    });
  });
});
