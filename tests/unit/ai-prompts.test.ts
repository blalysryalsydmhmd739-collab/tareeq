import { describe, expect, it } from 'vitest';
import {
  TAREEQ_SYSTEM_CONTEXT,
  SEARCH_PARSER_SCHEMA,
  PHOTO_INSPECTOR_SCHEMA,
  REPORT_ANALYZER_SCHEMA,
  buildSearchParserPrompt,
  buildPhotoInspectorPrompt,
  buildPlaceSummarizerPrompt,
  buildReportAnalyzerPrompt,
} from '@/lib/ai-prompts';

describe('Centralized AI Prompts & Grounding (ai-prompts.ts)', () => {
  describe('TAREEQ_SYSTEM_CONTEXT', () => {
    it('contains all 8 boolean database fields', () => {
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('has_ramp');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('has_elevator');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('has_restroom');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('has_parking');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('has_sign_language_or_written_support');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('has_visual_signage');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('is_sensory_quiet');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('kids_friendly');
    });

    it('contains all 3 accessibility tiers and 7 categories', () => {
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('accessible');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('partial');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('not_accessible');

      expect(TAREEQ_SYSTEM_CONTEXT).toContain('health');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('dining');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('services');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('shopping');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('parks');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('education');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('general');
    });

    it('enforces strict grounding and zero raw unicode emojis', () => {
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('عدم الاختلاق نهائياً');
      expect(TAREEQ_SYSTEM_CONTEXT).toContain('Zero Raw Emojis');
      // Verify no raw emojis exist in the system prompt itself
      const emojiRegex = /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
      expect(emojiRegex.test(TAREEQ_SYSTEM_CONTEXT)).toBe(false);
    });
  });

  describe('buildSearchParserPrompt', () => {
    it('includes Egyptian & Modern Standard Arabic few-shot examples', () => {
      const { prompt, systemInstruction } = buildSearchParserPrompt('كافيه في المعادي مجهز');
      expect(systemInstruction).toBe(TAREEQ_SYSTEM_CONTEXT);
      expect(prompt).toContain('عايز مكان هادي في سموحة لابني بكرسي متحرك');
      expect(prompt).toContain('أقرب مستشفى فيها أسانسير وجراج');
      expect(prompt).toContain('كافيه فيه حمام مجهز في المعادي');
      expect(prompt).toContain('كافيه في المعادي مجهز');
    });

    it('defines strict JSON schema with required fields', () => {
      expect(SEARCH_PARSER_SCHEMA.required).toContain('searchQuery');
      expect(SEARCH_PARSER_SCHEMA.required).toContain('category');
      expect(SEARCH_PARSER_SCHEMA.required).toContain('status');
      expect(SEARCH_PARSER_SCHEMA.required).toContain('features');
      expect(SEARCH_PARSER_SCHEMA.required).toContain('city');
      expect(SEARCH_PARSER_SCHEMA.required).toContain('need');
    });

    it('includes examples that strip generic descriptive words from searchQuery', () => {
      const { prompt } = buildSearchParserPrompt('كافيه مريح');
      // Verify few-shot example for "كافيه مريح" shows searchQuery: ""
      expect(prompt).toContain('كافيه مريح');
      expect(prompt).toContain('"searchQuery": ""');
      // Verify instructions mention returning empty searchQuery
      expect(prompt).toContain('أرجع searchQuery فارغًا');
    });
  });

  describe('buildPhotoInspectorPrompt', () => {
    it('instructs systematic inspection of entrance, ramp, door, and obstacles', () => {
      const { prompt } = buildPhotoInspectorPrompt();
      expect(prompt).toContain('مستوى المدخل');
      expect(prompt).toContain('المنحدر');
      expect(prompt).toContain('الأبواب والممرات');
      expect(prompt).toContain('altText');
      expect(prompt).toContain('WCAG 1.1.1');
    });

    it('defines strict photo inspection schema', () => {
      expect(PHOTO_INSPECTOR_SCHEMA.required).toContain('altText');
      expect(PHOTO_INSPECTOR_SCHEMA.required).toContain('suggested_tier');
      expect(PHOTO_INSPECTOR_SCHEMA.required).toContain('confidenceNote');
    });
  });

  describe('buildPlaceSummarizerPrompt', () => {
    it('tailors prompt for visual need with spoken, abbreviation-free guidance', () => {
      const { prompt } = buildPlaceSummarizerPrompt({
        placeName: 'دار الأوبرا',
        tier: 'مجهز بالكامل',
        features: ['منحدر آمن'],
        need: 'visual',
      });
      expect(prompt).toContain('المستهدف: شخص ذو إعاقة بصرية أو كفيف');
      expect(prompt).toContain('اكتب كلمة "متر" كاملة بدلاً من "م"');
      expect(prompt).toContain('دار الأوبرا');
    });

    it('tailors prompt for wheelchair need focusing on ramp and parking distance', () => {
      const { prompt } = buildPlaceSummarizerPrompt({
        placeName: 'مول سان ستيفانو',
        tier: 'مجهز بالكامل',
        features: ['منحدر', 'مصعد', 'موقف مخصص'],
        need: 'wheelchair',
        parkingInfo: { availableSpots: 4, distanceM: 50, isCovered: true },
      });
      expect(prompt).toContain('المستهدف: شخص مستخدم لكرسي متحرك');
      expect(prompt).toContain('موقف السيارات المخصص');
      expect(prompt).toContain('50 متر');
    });

    it('tailors prompt for hearing need focusing on visual signage and written support', () => {
      const { prompt } = buildPlaceSummarizerPrompt({
        placeName: 'مكتبة مصر العامة',
        tier: 'مجهز بالكامل',
        features: ['لوحات إرشادية'],
        need: 'hearing',
      });
      expect(prompt).toContain('المستهدف: شخص أصم أو ضعيف السمع');
      expect(prompt).toContain('اللوحات الإرشادية البصرية');
    });

    it('tailors prompt for sensory need focusing on low noise and quiet spaces', () => {
      const { prompt } = buildPlaceSummarizerPrompt({
        placeName: 'حديقة أنطونيادس',
        tier: 'مجهز بالكامل',
        need: 'sensory',
      });
      expect(prompt).toContain('المستهدف: شخص ذو حساسية حسية أو توحد');
      expect(prompt).toContain('مستوى الضوضاء والهدوء');
    });
  });

  describe('buildReportAnalyzerPrompt', () => {
    it('compares incoming report fields with known place attributes', () => {
      const { prompt } = buildReportAnalyzerPrompt({
        placeName: 'مطعم النيل',
        currentTier: 'accessible',
        reportedTier: 'accessible',
        rampOk: false,
        doorOk: true,
        comment: 'المدخل به 5 درجات سلالم مرتفعة ولا يوجد منحدر',
      });
      expect(prompt).toContain('مطعم النيل');
      expect(prompt).toContain('accessible');
      expect(prompt).toContain('معيب أو غير مطابق');
      expect(prompt).toContain('المدخل به 5 درجات سلالم مرتفعة');
      expect(prompt).toContain('تناقض داخلي');
    });

    it('defines strict report analyzer schema', () => {
      expect(REPORT_ANALYZER_SCHEMA.required).toContain('verdict');
      expect(REPORT_ANALYZER_SCHEMA.required).toContain('reasonAr');
      expect(REPORT_ANALYZER_SCHEMA.required).toContain('confidenceScore');
    });
  });
});
