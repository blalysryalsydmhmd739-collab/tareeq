'use client';

import React from 'react';
import { Check, RotateCcw } from 'lucide-react';
import type { ExplorerFilter } from '@/components/SearchFilterBar';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-filtering';

interface FilterStudioPanelProps {
  isHighContrast: boolean;
  activeFilter: ExplorerFilter;
  onFilterChange: (filter: ExplorerFilter) => void;
  radiusMeters: number;
  onRadiusChange: (radius: number) => void;
  selectedCategory: PlaceCategory | 'all';
  onCategoryChange: (cat: PlaceCategory | 'all') => void;
  selectedFeatures: AccessibilityFeature[];
  onToggleFeature: (feat: AccessibilityFeature) => void;
  quietOnly: boolean;
  onToggleQuietOnly: () => void;
  onlyAvailable: boolean;
  onOnlyAvailableChange: (val: boolean) => void;
  coveredOnly: boolean;
  onCoveredOnlyChange: (val: boolean) => void;
  resultsCount: number;
  onResetAll: () => void;
  onApplyAndShowList: () => void;
}

const CATEGORIES: Array<{ id: PlaceCategory | 'all'; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'health', label: 'صحة' },
  { id: 'dining', label: 'مطاعم' },
  { id: 'services', label: 'خدمات' },
  { id: 'shopping', label: 'تسوق' },
  { id: 'parks', label: 'حدائق' },
  { id: 'education', label: 'تعليم' },
];

function TactileSwitch({
  id,
  label,
  checked,
  onChange,
  isHighContrast,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: () => void;
  isHighContrast: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2 text-xs font-bold transition-colors select-none ${
        isHighContrast
          ? 'border border-yellow-300/60 bg-black text-white'
          : 'bg-white/65 text-slate-900 hover:bg-white/90'
      }`}
    >
      <span>{label}</span>
      <span className="relative inline-flex shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          role="switch"
          aria-checked={checked}
          checked={checked}
          onChange={onChange}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`h-6 w-11 rounded-full border transition-colors ${
            isHighContrast
              ? 'border-yellow-300 bg-black peer-checked:bg-yellow-300'
              : 'border-slate-300 bg-slate-200 peer-checked:border-[#111111] peer-checked:bg-[#111111]'
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute right-0.5 h-5 w-5 rounded-full transition-transform peer-checked:-translate-x-5 ${
            isHighContrast
              ? 'bg-yellow-300 peer-checked:bg-black'
              : 'bg-white shadow-sm'
          }`}
        />
      </span>
    </label>
  );
}

export function FilterStudioPanel({
  isHighContrast,
  activeFilter,
  onFilterChange,
  radiusMeters,
  onRadiusChange,
  selectedCategory,
  onCategoryChange,
  selectedFeatures,
  onToggleFeature,
  quietOnly,
  onToggleQuietOnly,
  onlyAvailable,
  onOnlyAvailableChange,
  coveredOnly,
  onCoveredOnlyChange,
  resultsCount,
  onResetAll,
  onApplyAndShowList,
}: FilterStudioPanelProps) {
  const radiusValue = String(radiusMeters) as '1500' | '3000' | '5000' | '10000';
  const tierValue: 'all' | 'accessible' | 'partial' =
    activeFilter === 'accessible' || activeFilter === 'partial'
      ? activeFilter
      : 'all';

  return (
    <div
      role="region"
      aria-label="لوحة التصفية المتقدمة"
      className="flex flex-col gap-4 p-4 pb-24 lg:pb-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">خيارات التصفية</h2>
        <button
          type="button"
          onClick={onResetAll}
          onPointerMove={handleLiquidPointerMove}
          aria-label="إعادة ضبط جميع الفلاتر"
          className={`liquid-sheen inline-flex min-h-12 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
              : 'liquid-glass-pill text-slate-900 hover:bg-white'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>إعادة ضبط</span>
        </button>
      </div>

      {/* Accessibility Tier Segmented Selector */}
      <div className="space-y-1.5">
        <p className={`text-xs font-extrabold ${isHighContrast ? 'text-yellow-300' : 'text-slate-900'}`}>
          مستوى إمكانية الوصول
        </p>
        <LiquidSegmentedControl<'all' | 'accessible' | 'partial'>
          ariaLabel="تصفية حسب مستوى إمكانية الوصول"
          fullWidth
          value={tierValue}
          onChange={(val) => onFilterChange(val)}
          options={[
            { value: 'all', label: 'الكل' },
            { value: 'accessible', label: 'مجهز بالكامل' },
            { value: 'partial', label: 'شبه مجهز' },
          ]}
        />
      </div>

      {/* Radius Segmented Selector */}
      <div className="space-y-1.5">
        <p className={`text-xs font-extrabold ${isHighContrast ? 'text-yellow-300' : 'text-slate-900'}`}>
          نطاق البحث
        </p>
        <LiquidSegmentedControl<'1500' | '3000' | '5000' | '10000'>
          ariaLabel="اختيار نطاق البحث بالكيلومتر"
          fullWidth
          compactMobile
          value={radiusValue}
          onChange={(val) => onRadiusChange(Number(val))}
          options={[
            { value: '1500', label: '1.5 كم' },
            { value: '3000', label: '3 كم' },
            { value: '5000', label: '5 كم' },
            { value: '10000', label: '10 كم' },
          ]}
        />
      </div>

      {/* Categories */}
      <div className="space-y-1.5">
        <p className={`text-xs font-extrabold ${isHighContrast ? 'text-yellow-300' : 'text-slate-900'}`}>
          تصنيف المكان
        </p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => onCategoryChange(cat.id)}
                onPointerMove={handleLiquidPointerMove}
                className={`liquid-sheen inline-flex min-h-12 items-center gap-1 rounded-full px-3.5 text-xs font-extrabold transition-colors ${
                  active
                    ? isHighContrast
                      ? 'border-2 border-yellow-300 bg-yellow-300 text-black'
                      : 'bg-[#111111] text-white shadow-sm'
                    : isHighContrast
                      ? 'border border-yellow-300 bg-black text-white'
                      : 'liquid-glass-pill text-slate-900 hover:bg-white'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tactile Switches */}
      <div className="space-y-1.5">
        <p className="text-xs font-extrabold text-slate-700 dark:text-zinc-200">
          المرافق والخيارات الإضافية
        </p>
        <div className="space-y-1.5">
          <TactileSwitch
            id="studio-feat-ramp"
            label="منحدر آمن للكراسي المتحركة"
            checked={selectedFeatures.includes('ramp')}
            onChange={() => onToggleFeature('ramp')}
            isHighContrast={isHighContrast}
          />
          <TactileSwitch
            id="studio-feat-restroom"
            label="حمام مجهز"
            checked={selectedFeatures.includes('restroom')}
            onChange={() => onToggleFeature('restroom')}
            isHighContrast={isHighContrast}
          />
          <TactileSwitch
            id="studio-feat-parking"
            label="موقف سيارات قريب"
            checked={selectedFeatures.includes('parking')}
            onChange={() => onToggleFeature('parking')}
            isHighContrast={isHighContrast}
          />
          <TactileSwitch
            id="studio-feat-quiet"
            label="مكان هادئ (مناسب للراحة الحسية)"
            checked={quietOnly}
            onChange={onToggleQuietOnly}
            isHighContrast={isHighContrast}
          />
          <TactileSwitch
            id="studio-feat-kids"
            label="صديق للأطفال والعائلات"
            checked={selectedFeatures.includes('kids')}
            onChange={() => onToggleFeature('kids')}
            isHighContrast={isHighContrast}
          />
          <TactileSwitch
            id="studio-parking-avail"
            label="مواقف متاحة حالياً فقط"
            checked={onlyAvailable}
            onChange={() => onOnlyAvailableChange(!onlyAvailable)}
            isHighContrast={isHighContrast}
          />
          <TactileSwitch
            id="studio-parking-covered"
            label="مواقف مغطاة / مظللة"
            checked={coveredOnly}
            onChange={() => onCoveredOnlyChange(!coveredOnly)}
            isHighContrast={isHighContrast}
          />
        </div>
      </div>

      {/* Bottom CTAs */}
      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={onResetAll}
          onPointerMove={handleLiquidPointerMove}
          className={`liquid-sheen inline-flex min-h-12 flex-1 items-center justify-center rounded-2xl text-xs font-extrabold transition-colors ${
            isHighContrast
              ? 'border-2 border-yellow-300 bg-black text-white'
              : 'liquid-glass-pill text-slate-900 hover:bg-white'
          }`}
        >
          مسح الكل
        </button>
        <button
          type="button"
          onClick={onApplyAndShowList}
          onPointerMove={handleLiquidPointerMove}
          className={`liquid-sheen inline-flex min-h-12 flex-[2] items-center justify-center rounded-2xl px-4 text-sm font-extrabold shadow-md transition-colors ${
            isHighContrast
              ? 'bg-yellow-300 text-black hover:bg-yellow-200'
              : 'bg-[#111111] text-white hover:bg-black'
          }`}
        >
          عرض {resultsCount} نتيجة
        </button>
      </div>
    </div>
  );
}
