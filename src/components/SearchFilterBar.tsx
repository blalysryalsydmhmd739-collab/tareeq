'use client';

import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed, Mic, Search, SlidersHorizontal, TrainFront } from 'lucide-react';
import { SuggestPlaceModal } from '@/components/places/SuggestPlaceModal';
import { FilterPopover } from '@/components/search/FilterPopover';
import { ParkingSubFilters } from '@/components/search/ParkingSubFilters';
import { StatusSegmentedControl } from '@/components/search/StatusSegmentedControl';
import { useAccessibility } from '@/context/AccessibilityContext';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-service';
import {
  MIC_DENIED_MESSAGE_AR,
  normalizeVoiceTranscript,
  requestMicPermissionAndStart,
  startMediaRecorderFallback,
  type MediaRecorderSession,
} from '@/lib/voice-search';

export type ExplorerFilter = 'all' | 'accessible' | 'partial' | 'parking' | 'transit';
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
  showTransitStops?: boolean;
  onToggleTransitStops?: () => void;
  compactSidebar?: boolean;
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
  showTransitStops = false,
  onToggleTransitStops,
  compactSidebar = false,
}: SearchFilterBarProps) {
  const { themeMode, preferredLanguage } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const [isListening, setIsListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [voicePermissionDenied, setVoicePermissionDenied] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const filterBtnRef = useRef<HTMLButtonElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorderSession | null>(null);
  const [inputValue, setInputValue] = useState(searchQuery);
  const searchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setInputValue(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    };
  }, []);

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

  const handleQueryChange = (value: string) => {
    setInputValue(value);
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    searchTimerRef.current = window.setTimeout(() => onSearchQueryChange(value), 250);
  };

  const flushQuery = () => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    onSearchQueryChange(inputValue);
  };

  const toggleFeature = (feat: AccessibilityFeature) => {
    if (selectedFeatures.includes(feat)) {
      onFeaturesChange(selectedFeatures.filter((f) => f !== feat));
    } else {
      onFeaturesChange([...selectedFeatures, feat]);
    }
  };

  const startRecorderFallback = async () => {
    try {
      setIsListening(true);
      setVoicePermissionDenied(false);
      setVoiceMessage('جاري الاستماع... (اضغط مرة أخرى للإيقاف)');
      const session = await startMediaRecorderFallback(preferredLanguage, {
        onTranscript: (text) => {
          onSearchQueryChange(text);
          setVoiceMessage(null);
        },
        onError: (msg) => {
          setVoiceMessage(msg);
        },
        onEnd: () => {
          mediaRecorderRef.current = null;
          setIsListening(false);
        },
      });
      mediaRecorderRef.current = session;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setVoicePermissionDenied(true);
        setVoiceMessage(MIC_DENIED_MESSAGE_AR);
      } else {
        setVoiceMessage('متصفحك لا يدعم البحث الصوتي.');
      }
      setIsListening(false);
    }
  };

  const handleVoiceSearch = async () => {
    if (isListening && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setVoiceMessage('جاري معالجة الصوت...');
      return;
    }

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
      await startRecorderFallback();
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
              onSearchQueryChange(normalizeVoiceTranscript(transcript));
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
            } else if (
              err === 'network' ||
              err === 'service-not-allowed' ||
              err === 'audio-capture'
            ) {
              void startRecorderFallback();
              return;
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
      className={`w-full min-w-0 space-y-2.5 ${
        compactSidebar ? 'px-3.5 py-2.5' : 'px-3 py-2.5 sm:px-4'
      } ${isHighContrast ? 'text-white' : 'text-slate-900'}`}
    >
      {/* Search Input (Standard text + existing voice search; zero AI search UI) */}
      <div className="relative w-full">
        <label htmlFor="tareeq-search-input" className="sr-only">
          ابحث عن مكان أو جراج
        </label>
        <Search
          className={`pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
            isHighContrast ? 'text-yellow-300' : 'text-slate-600'
          }`}
          aria-hidden="true"
        />
        <input
          id="tareeq-search-input"
          type="search"
          value={inputValue}
          onChange={(e) => handleQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              flushQuery();
            }
          }}
          placeholder="ابحث عن مكان، مطعم، مستشفى أو جراج..."
          aria-label="ابحث عن مكان أو جراج بالاسم"
          className={`min-h-12 w-full rounded-full pr-10 pl-14 text-sm font-medium focus:outline-none focus:ring-2 ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-yellow-300 placeholder:text-yellow-200/70 focus:ring-yellow-300'
              : 'border border-white/80 bg-white/85 text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)] placeholder:text-slate-600 focus:border-[#111111] focus:ring-[#111111]/15'
          }`}
        />
        <button
          type="button"
          onClick={handleVoiceSearch}
          onPointerMove={handleLiquidPointerMove}
          aria-label="بحث صوتي باللغة العربية"
          aria-pressed={isListening}
          className={`liquid-sheen absolute left-1 top-1/2 inline-flex min-h-12 min-w-12 -translate-y-1/2 items-center justify-center rounded-full transition-colors ${
            isListening
              ? 'bg-red-600 text-white'
              : isHighContrast
                ? 'text-yellow-300 hover:bg-yellow-300/20'
                : 'text-slate-700 hover:bg-slate-900/5'
          }`}
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Quick Action Row: Locate + FilterPopover + SuggestPlace + Transit Stops */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onLocateMe}
          onPointerMove={handleLiquidPointerMove}
          aria-label="تحديد موقعي الحالي"
          className={`liquid-sheen inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-extrabold transition-colors ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300/15'
              : 'liquid-glass-pill text-slate-900 hover:bg-white'
          }`}
        >
          <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>موقعي</span>
        </button>

        <div className="relative">
          <button
            ref={filterBtnRef}
            type="button"
            aria-expanded={isFiltersOpen}
            aria-haspopup="dialog"
            onClick={() => setIsFiltersOpen((prev) => !prev)}
            onPointerMove={handleLiquidPointerMove}
            className={`liquid-sheen inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-extrabold transition-colors ${
              activeFilterCount > 0
                ? isHighContrast
                  ? 'border-2 border-yellow-300 bg-yellow-300 text-black'
                  : 'bg-[#111111] text-white shadow-sm'
                : isHighContrast
                  ? 'border-2 border-yellow-300 bg-black text-yellow-300'
                  : 'liquid-glass-pill text-slate-900 hover:bg-white'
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

        <button
          type="button"
          onClick={onToggleTransitStops}
          onPointerMove={handleLiquidPointerMove}
          aria-pressed={showTransitStops}
          aria-label="إظهار محطات المواصلات"
          className={`liquid-sheen inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition-colors ${
            showTransitStops
              ? isHighContrast
                ? 'border-2 border-yellow-300 bg-yellow-300 text-black'
                : 'bg-[#111111] text-white shadow-sm'
              : isHighContrast
                ? 'border-2 border-yellow-300 bg-black text-yellow-300'
                : 'liquid-glass-pill text-slate-900 hover:bg-white'
          }`}
        >
          <TrainFront className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">محطات المواصلات</span>
        </button>
      </div>

      {/* Primary Status Liquid Segmented Control */}
      <StatusSegmentedControl
        chips={FILTER_CHIPS}
        activeFilter={activeFilter}
        onFilterChange={onFilterChange}
        isHighContrast={isHighContrast}
        compactMobile
      />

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

      {/* Live region */}
      <div
        aria-live="polite"
        aria-atomic="true"
        data-testid="results-live-region"
        className={`flex flex-wrap items-center gap-2 text-xs font-bold ${
          isHighContrast ? 'text-yellow-200' : 'text-slate-700'
        }`}
      >
        <span>{voiceMessage ?? liveAnnouncement}</span>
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
            className="min-h-12 rounded-full border border-[#111111] bg-white/80 px-3 text-xs font-bold text-[#111111] hover:bg-white"
          >
            نسخ رابط إعدادات الميكروفون
          </button>
        )}
      </div>
    </section>
  );
}
