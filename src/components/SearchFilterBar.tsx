'use client';

import React, { useRef, useState } from 'react';
import { ChevronDown, LocateFixed, Mic, Search, SlidersHorizontal } from 'lucide-react';
import { SuggestPlaceModal } from '@/components/places/SuggestPlaceModal';
import { useAccessibility } from '@/context/AccessibilityContext';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-service';

export type ExplorerFilter = 'all' | 'accessible' | 'partial' | 'parking';
export type CityKey = 'alexandria' | 'cairo';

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
    label: 'الجراجات المتاحة',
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
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const toggleFeature = (feat: AccessibilityFeature) => {
    if (selectedFeatures.includes(feat)) {
      onFeaturesChange(selectedFeatures.filter((f) => f !== feat));
    } else {
      onFeaturesChange([...selectedFeatures, feat]);
    }
  };

  const handleVoiceSearch = () => {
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
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      recognition.lang = 'ar-EG';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setIsListening(true);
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
    } catch {
      setIsListening(false);
    }
  };

  const liveAnnouncement = isLoading
    ? 'جاري التحميل...'
    : activeFilter === 'parking'
      ? `تم العثور على ${parkingCount} مواقف متاحة تطابق اختياراتك`
      : `تم العثور على ${placesCount} أماكن و${parkingCount} جراجات قريبة`;

  return (
    <section
      aria-label="البحث والتصفية"
      className={`border-b px-4 py-2.5 lg:px-6 ${
        isHighContrast
          ? 'border-yellow-300 bg-black text-white'
          : 'border-slate-200 bg-slate-50/70 text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Pill search input with embedded Voice Search */}
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <label htmlFor="tareeq-search-input" className="sr-only">
            ابحث عن مكان أو جراج
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 opacity-60"
            aria-hidden="true"
          />
          <input
            id="tareeq-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="ابحث عن مكان أو جراج..."
            aria-label="ابحث عن مكان أو جراج بالاسم"
            className={`min-h-[44px] w-full rounded-full border pr-9 pl-11 text-sm ${
              isHighContrast
                ? 'border-white bg-black text-white placeholder:text-slate-300'
                : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-500'
            }`}
          />
          <button
            type="button"
            onClick={handleVoiceSearch}
            aria-pressed={isListening}
            aria-label="بحث صوتي باللغة العربية"
            className={`absolute top-1/2 left-1.5 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full transition-colors ${
              isListening
                ? 'bg-emerald-800 text-white'
                : isHighContrast
                  ? 'text-yellow-300 hover:bg-yellow-300 hover:text-black'
                  : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Filter Pills */}
        <div
          role="group"
          aria-label="تصنيف النتائج"
          className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0"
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
                className={`inline-flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-xs font-bold leading-none transition-colors sm:text-sm ${
                  isHighContrast
                    ? isActive
                      ? 'border-yellow-300 bg-yellow-300 text-black'
                      : 'border-white bg-black text-white hover:border-yellow-300'
                    : isActive
                      ? 'border-emerald-800 bg-emerald-800 text-white'
                      : 'border-slate-300 bg-white text-slate-800 hover:border-emerald-800 hover:bg-emerald-50'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Compact City & Locate */}
        <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <div className="relative inline-flex items-center">
            <select
              aria-label="اختيار المدينة"
              value={city}
              onChange={(e) => onCityChange(e.target.value as CityKey)}
              className={`h-11 min-h-[44px] appearance-none rounded-full border py-0 pr-4 pl-9 text-center text-xs font-bold leading-none sm:text-sm ${
                isHighContrast
                  ? 'border-white bg-black text-white'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              <option value="alexandria">الإسكندرية</option>
              <option value="cairo">القاهرة</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute left-3 h-4 w-4 opacity-70"
              aria-hidden="true"
            />
          </div>

          <div className="relative inline-flex items-center">
            <select
              aria-label="نطاق البحث بالكيلومتر"
              value={radiusMeters}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              className={`h-11 min-h-[44px] appearance-none rounded-full border py-0 pr-4 pl-9 text-center text-xs font-bold leading-none sm:text-sm ${
                isHighContrast
                  ? 'border-white bg-black text-white'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              <option value={3000}>3 كم</option>
              <option value={5000}>5 كم</option>
              <option value={10000}>10 كم</option>
              <option value={15000}>15 كم</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute left-3 h-4 w-4 opacity-70"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={onLocateMe}
            aria-label="تحديد موقعي الحالي"
            className={`inline-flex h-11 min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full border px-4 text-xs font-bold leading-none sm:text-sm ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'border-slate-300 bg-white text-slate-900 hover:border-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">موقعي</span>
          </button>

          <SuggestPlaceModal />

          {/* Category Selector */}
          <div className="relative inline-flex items-center">
            <select
              aria-label="تصنيف المكان"
              value={selectedCategory}
              onChange={(e) =>
                onCategoryChange(e.target.value as PlaceCategory | 'all')
              }
              className={`h-11 min-h-[44px] appearance-none rounded-full border py-0 pr-4 pl-9 text-center text-xs font-bold leading-none sm:text-sm ${
                isHighContrast
                  ? 'border-white bg-black text-white'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              <option value="all">كل الفئات</option>
              <option value="health">صحة ومستشفيات</option>
              <option value="dining">مطاعم وكافيهات</option>
              <option value="services">بنوك وخدمات</option>
              <option value="shopping">تسوق</option>
              <option value="parks">حدائق وترفيه</option>
              <option value="education">تعليم</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute left-3 h-4 w-4 opacity-70"
              aria-hidden="true"
            />
          </div>

          {/* Collapsible Advanced Features Popover */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={isFiltersOpen}
              aria-haspopup="dialog"
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              className={`inline-flex h-11 min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-bold leading-none sm:text-sm ${
                selectedFeatures.length > 0
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : isHighContrast
                    ? 'border-yellow-300 bg-black text-yellow-300'
                    : 'border-slate-300 bg-white text-slate-900 hover:border-emerald-800'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {selectedFeatures.length > 0
                  ? `فلاتر (${selectedFeatures.length})`
                  : 'فلاتر متقدمة'}
              </span>
            </button>

            {isFiltersOpen && (
              <div
                role="dialog"
                aria-label="فلاتر إمكانية الوصول المتقدمة"
                className={`absolute left-0 z-30 mt-2 w-64 rounded-2xl border p-3 shadow-lg ${
                  isHighContrast
                    ? 'border-yellow-300 bg-black text-white'
                    : 'border-slate-200 bg-white text-slate-900'
                }`}
              >
                <div className="flex flex-col gap-1">
                  {(
                    [
                      { id: 'ramp', label: 'منحدر آمن' },
                      { id: 'restroom', label: 'حمام مجهز' },
                      { id: 'parking', label: 'موقف قريب' },
                      { id: 'kids', label: 'صديق للأطفال' },
                    ] as const
                  ).map((feat) => (
                    <label
                      key={feat.id}
                      className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-2 text-sm font-bold"
                    >
                      <input
                        type="checkbox"
                        checked={selectedFeatures.includes(feat.id)}
                        onChange={() => toggleFeature(feat.id)}
                        className="h-5 w-5"
                      />
                      <span>{feat.label}</span>
                    </label>
                  ))}
                </div>
                {selectedFeatures.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onFeaturesChange([])}
                    className="mt-2 min-h-[40px] w-full rounded-xl border border-slate-300 text-xs font-bold hover:bg-slate-100"
                  >
                    مسح الفلاتر
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Subtle live region */}
        <div
          aria-live="polite"
          aria-atomic="true"
          data-testid="results-live-region"
          className="mr-auto text-xs font-semibold opacity-80"
        >
          {voiceMessage ?? liveAnnouncement}
        </div>
      </div>

      {activeFilter === 'parking' && (
        <div
          role="group"
          aria-label="فلاتر المواقف المتاحة"
          className="mt-2 flex flex-nowrap items-center gap-2 overflow-x-auto pt-1 scrollbar-none sm:flex-wrap"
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
              className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold transition-colors ${
                chip.active
                  ? isHighContrast
                    ? 'border-yellow-300 bg-yellow-300 text-black'
                    : 'border-blue-800 bg-blue-800 text-white'
                  : isHighContrast
                    ? 'border-white bg-black text-white hover:border-yellow-300'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
