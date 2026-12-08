'use client';

import React from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { CityKey } from '@/components/SearchFilterBar';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-filtering';

interface FilterPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  isHighContrast: boolean;
  city: CityKey;
  onCityChange: (city: CityKey) => void;
  radiusMeters: number;
  onRadiusChange: (radius: number) => void;
  selectedCategory: PlaceCategory | 'all';
  onCategoryChange: (category: PlaceCategory | 'all') => void;
  selectedFeatures: AccessibilityFeature[];
  onToggleFeature: (feat: AccessibilityFeature) => void;
  onClearAll: () => void;
  activeFilterCount: number;
}

export function FilterPopover({
  isOpen,
  onClose,
  isHighContrast,
  city,
  onCityChange,
  radiusMeters,
  onRadiusChange,
  selectedCategory,
  onCategoryChange,
  selectedFeatures,
  onToggleFeature,
  onClearAll,
  activeFilterCount,
}: FilterPopoverProps) {
  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[1990] bg-slate-900/30"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-label="خيارات التصفية المتقدمة"
        className={`fixed inset-x-3 top-20 z-[2000] max-h-[75dvh] overflow-y-auto rounded-3xl border p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-2 sm:w-72 ${
          isHighContrast
            ? 'border-yellow-300 bg-black text-white'
            : 'liquid-glass text-slate-900'
        }`}
      >
        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-sm font-extrabold">خيارات التصفية</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-300 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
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
                className="min-h-[44px] w-full appearance-none rounded-2xl border border-slate-900/15 bg-white/85 pr-3 pl-9 text-sm font-semibold text-slate-900 shadow-inner"
              >
                <option value="alexandria">الإسكندرية</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
            </div>
          </div>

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
                className="min-h-[44px] w-full appearance-none rounded-2xl border border-slate-900/15 bg-white/85 pr-3 pl-9 text-sm font-semibold text-slate-900 shadow-inner"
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
                className="min-h-[44px] w-full appearance-none rounded-2xl border border-slate-900/15 bg-white/85 pr-3 pl-9 text-sm font-semibold text-slate-900 shadow-inner"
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
                    onChange={() => onToggleFeature(feat.id)}
                    className="h-4 w-4 rounded accent-[#111111]"
                  />
                  <span>{feat.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClearAll}
              disabled={activeFilterCount === 0}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 text-xs font-bold hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              مسح الكل
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl text-sm font-extrabold shadow-sm ${
                isHighContrast
                  ? 'bg-yellow-300 text-black hover:bg-yellow-200'
                  : 'bg-[#111111] text-white hover:bg-black'
              }`}
            >
              تم / إغلاق
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
