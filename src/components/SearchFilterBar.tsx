'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LocateFixed, Mic, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { SuggestPlaceModal } from '@/components/places/SuggestPlaceModal';
import { FilterPopover } from '@/components/search/FilterPopover';
import { ParkingSubFilters } from '@/components/search/ParkingSubFilters';
import { StatusSegmentedControl } from '@/components/search/StatusSegmentedControl';
import { useAccessibility } from '@/context/AccessibilityContext';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-service';
import {
  MIC_DENIED_MESSAGE_AR,
  requestMicPermissionAndStart,
} from '@/lib/voice-search';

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
  const { themeMode, preferredLanguage } = useAccessibility();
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
      setIsListening(true);
      setVoicePermissionDenied(false);
      setVoiceMessage('جاري الاستماع...');

      const recognition = await requestMicPermissionAndStart(
        SpeechRec as unknown as new () => import('@/lib/voice-search').SpeechRecognitionLike,
        preferredLanguage,
        (rec) => {
          rec.onresult = (event) => {
            const transcript = event.results[0]?.[0]?.transcript ?? '';
            if (transcript) {
              onSearchQueryChange(transcript);
              setVoiceMessage(null);
            }
          };

          rec.onerror = (event) => {
            const err = event?.error;
            if (err === 'not-allowed' || err === 'service-not-allowed') {
              setVoicePermissionDenied(true);
              setVoiceMessage(MIC_DENIED_MESSAGE_AR);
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

          rec.onend = () => {
            setIsListening(false);
          };
        }
      );
      recognitionRef.current = recognition as unknown as BrowserSpeechRecognition;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setVoicePermissionDenied(true);
        setVoiceMessage(MIC_DENIED_MESSAGE_AR);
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

            <FilterPopover
              isOpen={isFiltersOpen}
              onClose={() => {
                setIsFiltersOpen(false);
                filterBtnRef.current?.focus();
              }}
              isHighContrast={isHighContrast}
              city={city}
              onCityChange={onCityChange}
              radiusMeters={radiusMeters}
              onRadiusChange={onRadiusChange}
              selectedCategory={selectedCategory}
              onCategoryChange={onCategoryChange}
              selectedFeatures={selectedFeatures}
              onToggleFeature={toggleFeature}
              onClearAll={() => {
                onFeaturesChange([]);
                onCategoryChange('all');
                onCityChange('alexandria');
                onRadiusChange(3000);
              }}
              activeFilterCount={activeFilterCount}
            />
          </div>

          <SuggestPlaceModal />
        </div>

        <StatusSegmentedControl
          chips={FILTER_CHIPS}
          activeFilter={activeFilter}
          onFilterChange={onFilterChange}
          isHighContrast={isHighContrast}
        />
      </div>

      {activeFilter === 'parking' && (
        <ParkingSubFilters
          isHighContrast={isHighContrast}
          onlyAvailable={onlyAvailable}
          onOnlyAvailableChange={onOnlyAvailableChange}
          coveredOnly={coveredOnly}
          onCoveredOnlyChange={onCoveredOnlyChange}
          minHeight220={minHeight220}
          onMinHeight220Change={onMinHeight220Change}
          maxHub150={maxHub150}
          onMaxHub150Change={onMaxHub150Change}
        />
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
