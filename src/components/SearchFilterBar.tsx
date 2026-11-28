'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LocateFixed, Mic, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { SuggestPlaceModal } from '@/components/places/SuggestPlaceModal';
import { useAccessibility } from '@/context/AccessibilityContext';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-service';

export type ExplorerFilter = 'all' | 'accessible' | 'partial' | 'parking';
export type CityKey = 'alexandria';

interface SearchFilterBarProps {
  activeFilter: ExplorerFilter;
  onFilterChange: (filter: ExplorerFilter) => void;
  selectedCategory: PlaceCategory | 'all';
  onCategoryChange: (category: PlaceCategory | 'all') => void;
  selectedFeatures: AccessibilityFeature[];
  onFeaturesChange: (features: AccessibilityFeature[]) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  city: CityKey;
  onCityChange: (city: CityKey) => void;
  radiusMeters: number;
  onRadiusChange: (radius: number) => void;
  onLocateMe: () => void;
  placesCount: number;
  parkingCount: number;
  isLoading: boolean;
  onlyAvailable?: boolean;
  onOnlyAvailableChange?: (v: boolean) => void;
  coveredOnly?: boolean;
  onCoveredOnlyChange?: (v: boolean) => void;
  minHeight220?: boolean;
  onMinHeight220Change?: (v: boolean) => void;
  maxHub150?: boolean;
  onMaxHub150Change?: (v: boolean) => void;
}

const FILTER_CHIPS: Array<{
  id: ExplorerFilter;
  label: string;
  ariaLabel: string;
}> = [
  { id: 'all', label: 'الكل', ariaLabel: 'عرض جميع الأماكن والجراجات' },
  {
    id: 'accessible',
    label: 'مجهز بالكامل',
    ariaLabel: 'تصفية الأماكن المجهزة بالكامل فقط',
  },
  {
    id: 'partial',
    label: 'شبه مجهز',
    ariaLabel: 'تصفية الأماكن شبه المجهزة فقط',
  },
  {
    id: 'parking',
    label: 'الجراجات',
    ariaLabel: 'عرض الجراجات ومواقف السيارات المخصصة فقط',
  },
];

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop?: () => void;
}

export function SearchFilterBar({
  activeFilter,
  onFilterChange,
  selectedCategory,
  onCategoryChange,
  selectedFeatures,
  onFeaturesChange,
  searchQuery,
  onSearchQueryChange,
  city,
  onCityChange,
  radiusMeters,
  onRadiusChange,
  onLocateMe,
  placesCount,
  parkingCount,
  isLoading,
  onlyAvailable = false,
  onOnlyAvailableChange,
  coveredOnly = false,
  onCoveredOnlyChange,
  minHeight220 = false,
  onMinHeight220Change,
  maxHub150 = false,
  onMaxHub150Change,
}: SearchFilterBarProps) {
  const { themeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const [isListening, setIsListening] = useState(false);
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [aiParsedNotice, setAiParsedNotice] = useState<string | null>(null);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [voicePermissionDenied, setVoicePermissionDenied] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const filterBtnRef = useRef<HTMLButtonElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    if (!isFiltersOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFiltersOpen(false);
        filterBtnRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isFiltersOpen]);

  const handleAiSearch = async (queryToParse?: string) => {
    const q = (queryToParse ?? searchQuery).trim();
    if (!q || isAiParsing) return;

    setIsAiParsing(true);
    setAiParsedNotice(null);
    try {
      const res = await fetch('/api/v1/ai/parse-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.searchQuery !== undefined && data.searchQuery !== q) {
          onSearchQueryChange(data.searchQuery);
        }
        if (data.category && data.category !== 'all') {
          onCategoryChange(data.category);
        }
        if (data.status && data.status !== 'all') {
          onFilterChange(data.status);
        }
        if (Array.isArray(data.features) && data.features.length > 0) {
          onFeaturesChange(data.features);
        }
        setAiParsedNotice('تم تحليل البحث وتطبيق الفلاتر المناسبة بالذكاء الاصطناعي');
        setTimeout(() => setAiParsedNotice(null), 4000);
      }
    } catch {
      // Graceful fallback to normal search
    } finally {
      setIsAiParsing(false);
    }
  };

  const toggleFeature = (feat: AccessibilityFeature) => {
    if (selectedFeatures.includes(feat)) {
      onFeaturesChange(selectedFeatures.filter((f) => f !== feat));
    } else {
      onFeaturesChange([...selectedFeatures, feat]);
    }
  };

  const handleVoiceSearch = async () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop?.();
      setIsListening(false);
      setVoiceMessage(null);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceMessage('متصفحك لا يدعم البحث الصوتي.');
      return;
    }

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }

      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      recognition.lang = 'ar-EG';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setIsListening(true);
      setVoicePermissionDenied(false);
      setVoiceMessage('جاري الاستماع...');

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript ?? '';
        if (transcript) {
          onSearchQueryChange(transcript);
          setVoiceMessage(null);
        }
      };

      recognition.onerror = (event) => {
        const err = event?.error;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setVoicePermissionDenied(true);
          setVoiceMessage('يرجى السماح بصلاحية الميكروفون من إعدادات المتصفح.');
        } else if (err === 'no-speech') {
          setVoiceMessage('لم يتم سماع صوت، حاول التحدث بوضوح مرة أخرى.');
        } else if (err === 'audio-capture') {
          setVoiceMessage('لم يتم العثور على ميكروفون متصل.');
        } else if (err === 'network') {
          setVoiceMessage('تعذر الاتصال بخدمة التعرف على الصوت، تحقق من الإنترنت.');
        } else if (err === 'aborted') {
          setVoiceMessage(null);
        } else {
          setVoiceMessage('تعذر التقاط الصوت، حاول مرة أخرى.');
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setVoicePermissionDenied(true);
        setVoiceMessage(
          'تم حظر الميكروفون. اضغط على أيقونة القفل بجانب رابط الموقع واختر "السماح للميكروفون".'
        );
      } else {
        setVoiceMessage('تعذر تشغيل الميكروفون، تأكد من توصيله.');
      }
      setIsListening(false);
    }
  };

  const activeFilterCount =
    selectedFeatures.length +
    (selectedCategory !== 'all' ? 1 : 0) +
    (city !== 'alexandria' ? 1 : 0) +
    (radiusMeters !== 3000 ? 1 : 0);

  const liveAnnouncement = isLoading
    ? 'جاري التحميل...'
    : activeFilter === 'parking'
      ? `تم العثور على ${parkingCount} مواقف متاحة تطابق اختياراتك`
      : `تم العثور على ${placesCount} أماكن و${parkingCount} جراجات قريبة`;

  return (
    <section
      aria-label="البحث والتصفية"
      className={`border-b px-3 py-2.5 sm:px-4 lg:px-6 ${
        isHighContrast
          ? 'border-yellow-300 bg-black text-white'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Main Toolbar: 2-row stack on mobile, single horizontal row on desktop */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
        {/* Row 1 on mobile: Search + Filter Popover + Locate + Suggest */}
        <div className="flex flex-wrap items-center gap-2 lg:flex-1">
          {/* Search Input */}
          <div className="relative min-w-[180px] flex-1 lg:max-w-xs">
            <label htmlFor="tareeq-search-input" className="sr-only">
              ابحث عن مكان أو جراج
            </label>
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              id="tareeq-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAiSearch();
                }
              }}
              placeholder="ابحث عن مكان، أو اكتب طلبك باللغة الطبيعية..."
              aria-label="ابحث عن مكان أو جراج بالاسم"
              className={`min-h-[44px] w-full rounded-lg border pr-9 pl-20 text-sm font-medium focus:outline-none focus:ring-2 ${
                isHighContrast
                  ? 'border-yellow-300 bg-black text-yellow-300 placeholder:text-yellow-200/70 focus:ring-yellow-300'
                  : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-500 focus:border-[#0B4F4A] focus:ring-[#0B4F4A]/20'
              }`}
            />
            {/* AI Natural Language Search Parser Button */}
            <button
              type="button"
              onClick={() => void handleAiSearch()}
              disabled={isAiParsing}
              aria-label="بحث ذكي بالذكاء الاصطناعي (Gemini)"
              title="بحث ذكي بالذكاء الاصطناعي"
              className={`absolute left-10 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md transition-colors ${
                isAiParsing
                  ? 'animate-spin text-emerald-800'
                  : isHighContrast
                    ? 'text-yellow-300 hover:bg-yellow-300/20'
                    : 'text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleVoiceSearch}
              aria-label="بحث صوتي باللغة العربية"
              aria-pressed={isListening}
              className={`absolute left-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md transition-colors ${
                isListening
                  ? 'bg-red-600 text-white'
                  : isHighContrast
                    ? 'text-yellow-300 hover:bg-yellow-300/20'
                    : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Locate Me Button */}
          <button
            type="button"
            onClick={onLocateMe}
            aria-label="تحديد موقعي الحالي"
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-bold transition-colors sm:text-sm ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300/15'
                : 'border-slate-300 bg-white text-slate-800 hover:border-[#0B4F4A] hover:bg-slate-50'
            }`}
          >
            <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>موقعي</span>
          </button>

          {/* Consolidated Filter Popover Button */}
          <div className="relative">
            <button
              ref={filterBtnRef}
              type="button"
              aria-expanded={isFiltersOpen}
              aria-haspopup="dialog"
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-bold transition-colors sm:text-sm ${
                activeFilterCount > 0
                  ? 'border-[#0B4F4A] bg-[#0B4F4A] text-white'
                  : isHighContrast
                    ? 'border-yellow-300 bg-black text-yellow-300'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-[#0B4F4A] hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {activeFilterCount > 0 ? `تصفية (${activeFilterCount})` : 'تصفية'}
              </span>
            </button>

            {isFiltersOpen && (
              <>
                {/* Clickable Backdrop */}
                <div
                  className="fixed inset-0 z-[1990] bg-slate-900/30"
                  onClick={() => {
                    setIsFiltersOpen(false);
                    filterBtnRef.current?.focus();
                  }}
                  aria-hidden="true"
                />

                <div
                  role="dialog"
                  aria-label="خيارات التصفية المتقدمة"
                  className={`fixed inset-x-3 top-20 z-[2000] max-h-[75dvh] overflow-y-auto rounded-xl border p-4 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-2 sm:w-72 ${
                    isHighContrast
                      ? 'border-yellow-300 bg-black text-white'
                      : 'border-slate-200 bg-white text-slate-900'
                  }`}
                >
                  {/* Header Row with Title and Close Button */}
                  <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-extrabold">خيارات التصفية</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFiltersOpen(false);
                        filterBtnRef.current?.focus();
                      }}
                      aria-label="إغلاق نافذة التصفية"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    {/* City */}
                    <div>
                      <label htmlFor="filter-city" className="mb-1 block text-xs font-bold">
                        المدينة
                      </label>
                      <div className="relative">
                        <select
                          id="filter-city"
                          aria-label="اختيار المدينة"
                          value={city}
                          onChange={(e) => onCityChange(e.target.value as CityKey)}
                          className="min-h-[44px] w-full appearance-none rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm font-semibold text-slate-900"
                        >
                          <option value="alexandria">الإسكندرية</option>
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    {/* Radius */}
                    <div>
                      <label htmlFor="filter-radius" className="mb-1 block text-xs font-bold">
                        نطاق البحث
                      </label>
                      <div className="relative">
                        <select
                          id="filter-radius"
                          aria-label="نطاق البحث بالكيلومتر"
                          value={radiusMeters}
                          onChange={(e) => onRadiusChange(Number(e.target.value))}
                          className="min-h-[44px] w-full appearance-none rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm font-semibold text-slate-900"
                        >
                          <option value={1500}>1.5 كم</option>
                          <option value={3000}>3 كم</option>
                          <option value={5000}>5 كم</option>
                          <option value={10000}>10 كم</option>
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    {/* Category */}
                    <div>
                      <label htmlFor="filter-category" className="mb-1 block text-xs font-bold">
                        التصنيف
                      </label>
                      <div className="relative">
                        <select
                          id="filter-category"
                          aria-label="تصنيف المكان"
                          value={selectedCategory}
                          onChange={(e) =>
                            onCategoryChange(e.target.value as PlaceCategory | 'all')
                          }
                          className="min-h-[44px] w-full appearance-none rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm font-semibold text-slate-900"
                        >
                          <option value="all">جميع التصنيفات</option>
                          <option value="health">صحة</option>
                          <option value="dining">مطاعم</option>
                          <option value="services">خدمات</option>
                          <option value="shopping">تسوق</option>
                          <option value="parks">حدائق</option>
                          <option value="education">تعليم</option>
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    {/* Accessibility Features */}
                    <div>
                      <p className="mb-1 text-xs font-bold">تجهيزات إمكانية الوصول</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'ramp', label: 'منحدر' },
                            { id: 'restroom', label: 'حمام مجهز' },
                            { id: 'parking', label: 'موقف قريب' },
                            { id: 'kids', label: 'صديق للأطفال' },
                          ] as const
                        ).map((feat) => (
                          <label
                            key={feat.id}
                            className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg px-2 text-xs font-bold hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={selectedFeatures.includes(feat.id)}
                              onChange={() => toggleFeature(feat.id)}
                              className="h-4 w-4 rounded accent-[#0B4F4A]"
                            />
                            <span>{feat.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Bottom Action Row: Clear All & Done/Close Button */}
                    <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          onFeaturesChange([]);
                          onCategoryChange('all');
                          onCityChange('alexandria');
                          onRadiusChange(3000);
                        }}
                        disabled={activeFilterCount === 0}
                        className="min-h-[40px] w-full rounded-lg border border-slate-300 text-xs font-bold hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        مسح الكل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsFiltersOpen(false);
                          filterBtnRef.current?.focus();
                        }}
                        className="inline-flex min-h-[48px] w-full items-center justify-center rounded-lg bg-[#0B4F4A] text-sm font-bold text-white shadow-sm hover:bg-[#083b37]"
                      >
                        تم / إغلاق
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <SuggestPlaceModal />
        </div>

        {/* Row 2 on mobile / Right side on desktop: Unified Segmented Control */}
        <div className="flex items-center justify-between gap-3">
          <div
            role="group"
            aria-label="تصنيف النتائج"
            className={`inline-flex w-full items-center gap-1 rounded-lg p-1 lg:w-auto ${
              isHighContrast ? 'border border-yellow-300 bg-black' : 'bg-slate-100'
            }`}
          >
            {FILTER_CHIPS.map((chip) => {
              const isActive = activeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={chip.ariaLabel}
                  onClick={() => onFilterChange(chip.id)}
                  className={`min-h-[38px] flex-1 whitespace-nowrap rounded-md px-3 text-xs transition-all sm:text-sm lg:flex-initial ${
                    isActive
                      ? isHighContrast
                        ? 'bg-yellow-300 font-bold text-black'
                        : 'bg-white font-semibold text-[#0B4F4A] shadow-sm'
                      : isHighContrast
                        ? 'text-white hover:text-yellow-300'
                        : 'font-medium text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contextual Parking Filter Sub-Bar */}
      {activeFilter === 'parking' && (
        <div
          role="group"
          aria-label="فلاتر المواقف المتاحة"
          className="mt-2.5 flex flex-nowrap items-center gap-2 overflow-x-auto pt-1 scrollbar-none sm:flex-wrap"
        >
          {[
            {
              label: 'متاح حالياً فقط',
              active: onlyAvailable,
              onToggle: () => onOnlyAvailableChange?.(!onlyAvailable),
            },
            {
              label: 'مواقف مغطاة / مظللة',
              active: coveredOnly,
              onToggle: () => onCoveredOnlyChange?.(!coveredOnly),
            },
            {
              label: 'مناسب لسيارة برفع (≥ 220 سم)',
              active: minHeight220,
              onToggle: () => onMinHeight220Change?.(!minHeight220),
            },
            {
              label: 'قريب جداً من المدخل (≤ 150 م)',
              active: maxHub150,
              onToggle: () => onMaxHub150Change?.(!maxHub150),
            },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-pressed={chip.active}
              onClick={chip.onToggle}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg border px-3 text-xs font-bold transition-colors ${
                chip.active
                  ? isHighContrast
                    ? 'border-yellow-300 bg-yellow-300 text-black'
                    : 'border-[#0B4F4A] bg-[#0B4F4A] text-white'
                  : isHighContrast
                    ? 'border-white bg-black text-white hover:border-yellow-300'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Subtle live region */}
      <div
        aria-live="polite"
        aria-atomic="true"
        data-testid="results-live-region"
        className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold opacity-80"
      >
        <span>{aiParsedNotice ?? voiceMessage ?? liveAnnouncement}</span>
        {voicePermissionDenied && (
          <button
            type="button"
            onClick={async () => {
              const isEdge = /Edg\//.test(navigator.userAgent);
              const settingsUrl = isEdge
                ? 'edge://settings/content/microphone'
                : 'chrome://settings/content/microphone';
              try {
                await navigator.clipboard?.writeText(settingsUrl);
                setVoiceMessage(
                  `تم نسخ رابط الإعدادات (${settingsUrl}) — الصقه في شريط العنوان لتفعيل الميكروفون.`
                );
              } catch {
                setVoiceMessage(
                  `افتح (${settingsUrl}) في شريط العنوان أو اضغط على أيقونة القفل بجانب الرابط لتفعيل الميكروفون.`
                );
              }
            }}
            className="rounded-md border border-[#0B4F4A] bg-[#0B4F4A]/10 px-2.5 py-1 text-xs font-bold text-[#0B4F4A] hover:bg-[#0B4F4A]/20"
          >
            نسخ رابط إعدادات الميكروفون
          </button>
        )}
      </div>
    </section>
  );
}
