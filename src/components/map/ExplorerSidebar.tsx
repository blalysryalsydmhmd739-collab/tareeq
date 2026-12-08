'use client';

import type { Dispatch, SetStateAction } from 'react';
import { m } from 'framer-motion';
import { List, SlidersHorizontal } from 'lucide-react';
import { ParkingListCard } from '@/components/map/ParkingListCard';
import { PlaceListCard } from '@/components/map/PlaceListCard';
import { FilterStudioPanel } from '@/components/search/FilterStudioPanel';
import { SearchFilterBar, type CityKey } from '@/components/SearchFilterBar';
import { LiquidSegmentedControl } from '@/components/ui/LiquidSegmentedControl';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import { parkingToExplorerPlace } from '@/lib/parking-adapter';
import type { AccessibilityFeature, PlaceCategory } from '@/lib/places-filtering';
import type { ExplorerFilter, ExplorerParking, ExplorerPlace } from '@/types/explorer';

interface ExplorerSidebarProps {
  isHighContrast: boolean;
  shouldReduce: boolean;
  drawerOpen: boolean;
  mobileView: 'list' | 'map';
  sidebarTab: 'places' | 'filters';
  onSidebarTabChange: (tab: 'places' | 'filters') => void;
  activeFilter: ExplorerFilter;
  onActiveFilterChange: (filter: ExplorerFilter) => void;
  radiusMeters: number;
  onRadiusChange: (radius: number) => void;
  selectedCategory: PlaceCategory | 'all';
  onCategoryChange: (category: PlaceCategory | 'all') => void;
  selectedFeatures: AccessibilityFeature[];
  onFeaturesChange: (features: AccessibilityFeature[]) => void;
  onToggleFeature: (feature: AccessibilityFeature) => void;
  quietOnly: boolean;
  onToggleQuietOnly: () => void;
  onlyAvailable: boolean;
  onOnlyAvailableChange: (value: boolean) => void;
  coveredOnly: boolean;
  onCoveredOnlyChange: (value: boolean) => void;
  minHeight220: boolean;
  onMinHeight220Change: (value: boolean) => void;
  maxHub150: boolean;
  onMaxHub150Change: (value: boolean) => void;
  resultsCount: number;
  placesCount: number;
  parkingCount: number;
  isLoading: boolean;
  filteredPlaces: ExplorerPlace[];
  visiblePlaces: ExplorerPlace[];
  filteredParking: ExplorerParking[];
  remainingPlaces: number;
  onLoadMore: () => void;
  selectedId: string | null;
  onHoverId: Dispatch<SetStateAction<string | null>>;
  onOpenDetails: (place: ExplorerPlace) => void;
  onResetAll: () => void;
  onApplyAndShowList: () => void;
  city: CityKey;
  onCityChange: (city: CityKey) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onLocateMe: () => void;
  showTransitStops: boolean;
  onToggleTransitStops: () => void;
}

/**
 * Search/filter/list panel for the explorer. Kept as a presentational component
 * so MapExplorer stays focused on wiring map state and data hooks together.
 */
export function ExplorerSidebar({
  isHighContrast,
  shouldReduce,
  drawerOpen,
  mobileView,
  sidebarTab,
  onSidebarTabChange,
  activeFilter,
  onActiveFilterChange,
  radiusMeters,
  onRadiusChange,
  selectedCategory,
  onCategoryChange,
  selectedFeatures,
  onFeaturesChange,
  onToggleFeature,
  quietOnly,
  onToggleQuietOnly,
  onlyAvailable,
  onOnlyAvailableChange,
  coveredOnly,
  onCoveredOnlyChange,
  minHeight220,
  onMinHeight220Change,
  maxHub150,
  onMaxHub150Change,
  resultsCount,
  placesCount,
  parkingCount,
  isLoading,
  filteredPlaces,
  visiblePlaces,
  filteredParking,
  remainingPlaces,
  onLoadMore,
  selectedId,
  onHoverId,
  onOpenDetails,
  onResetAll,
  onApplyAndShowList,
  city,
  onCityChange,
  searchQuery,
  onSearchQueryChange,
  onLocateMe,
  showTransitStops,
  onToggleTransitStops,
}: ExplorerSidebarProps) {
  const filterSignature = `${activeFilter}-${selectedCategory}-${selectedFeatures.join(',')}-${quietOnly}-${searchQuery}`;
  const listVariants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: shouldReduce ? 0 : 0.03 },
    },
  };
  const itemVariants = shouldReduce
    ? { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { duration: 0.1 } } }
    : {
        hidden: { opacity: 0, y: 8 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.2 } },
      };

  return (
    <aside
      aria-label="لوحة البحث والأماكن"
      className={`${
        drawerOpen
          ? 'hidden lg:flex'
          : mobileView === 'list'
            ? 'order-1 flex flex-1'
            : 'order-1 flex'
      } flex-col min-w-0 lg:fixed lg:top-[84px] lg:right-4 lg:bottom-4 lg:z-20 lg:w-[400px] lg:rounded-[28px] lg:overflow-hidden ${
        isHighContrast
          ? 'border-yellow-300 bg-black text-white lg:border-2'
          : 'liquid-glass text-slate-900'
      }`}
    >
      {/* Sidebar View Switcher: التصفية | الأماكن */}
      <div
        className={`${
          mobileView === 'map' && !drawerOpen ? 'hidden lg:flex' : 'flex'
        } items-center justify-between gap-2 border-b px-3.5 py-2.5 ${
          isHighContrast ? 'border-yellow-300/40' : 'border-slate-900/10'
        }`}
      >
        <LiquidSegmentedControl<'places' | 'filters'>
          ariaLabel="تبديل عرض اللوحة الجانبية"
          fullWidth
          value={sidebarTab}
          onChange={onSidebarTabChange}
          options={[
            {
              value: 'places',
              label: 'الأماكن',
              ariaLabel: 'عرض قائمة الأماكن والبحث',
              icon: <List className="h-4 w-4" aria-hidden="true" />,
            },
            {
              value: 'filters',
              label: 'التصفية',
              ariaLabel: 'عرض لوحة التصفية المتقدمة',
              icon: <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />,
            },
          ]}
        />
      </div>

      {sidebarTab === 'filters' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <FilterStudioPanel
            isHighContrast={isHighContrast}
            activeFilter={activeFilter}
            onFilterChange={onActiveFilterChange}
            radiusMeters={radiusMeters}
            onRadiusChange={onRadiusChange}
            selectedCategory={selectedCategory}
            onCategoryChange={onCategoryChange}
            selectedFeatures={selectedFeatures}
            onToggleFeature={onToggleFeature}
            quietOnly={quietOnly}
            onToggleQuietOnly={onToggleQuietOnly}
            onlyAvailable={onlyAvailable}
            onOnlyAvailableChange={onOnlyAvailableChange}
            coveredOnly={coveredOnly}
            onCoveredOnlyChange={onCoveredOnlyChange}
            resultsCount={resultsCount}
            onResetAll={onResetAll}
            onApplyAndShowList={onApplyAndShowList}
          />
        </div>
      ) : (
        <>
          <SearchFilterBar
            compactSidebar
            activeFilter={activeFilter}
            onFilterChange={onActiveFilterChange}
            selectedCategory={selectedCategory}
            onCategoryChange={onCategoryChange}
            selectedFeatures={selectedFeatures}
            onFeaturesChange={onFeaturesChange}
            searchQuery={searchQuery}
            onSearchQueryChange={onSearchQueryChange}
            city={city}
            onCityChange={onCityChange}
            radiusMeters={radiusMeters}
            onRadiusChange={onRadiusChange}
            onLocateMe={onLocateMe}
            placesCount={placesCount}
            parkingCount={parkingCount}
            isLoading={isLoading}
            onlyAvailable={onlyAvailable}
            onOnlyAvailableChange={onOnlyAvailableChange}
            coveredOnly={coveredOnly}
            onCoveredOnlyChange={onCoveredOnlyChange}
            minHeight220={minHeight220}
            onMinHeight220Change={onMinHeight220Change}
            maxHub150={maxHub150}
            onMaxHub150Change={onMaxHub150Change}
            showTransitStops={showTransitStops}
            onToggleTransitStops={onToggleTransitStops}
          />

          <div
            id="places-list-panel"
            role="region"
            tabIndex={-1}
            aria-label="قائمة الأماكن والجراجات"
            className={`${
              mobileView === 'list' ? 'block' : 'hidden'
            } lg:block min-h-0 flex-1 overflow-y-auto px-3.5 pt-1 pb-24 space-y-3 focus:outline-none lg:pb-4`}
          >
            {isLoading && <TareeqWheelchairLoader />}

            {!isLoading && (
              <m.div
                key={filterSignature}
                variants={listVariants}
                initial="hidden"
                animate="visible"
                className="space-y-3"
              >
                {visiblePlaces.map((place) => (
                  <m.div
                    key={place.id}
                    variants={itemVariants}
                    onMouseEnter={() => onHoverId(place.id)}
                    onMouseLeave={() =>
                      onHoverId((curr) => (curr === place.id ? null : curr))
                    }
                  >
                    <PlaceListCard
                      place={place}
                      isSelected={selectedId === place.id}
                      isHighContrast={isHighContrast}
                      onSelect={onOpenDetails}
                    />
                  </m.div>
                ))}
              </m.div>
            )}

            {!isLoading && remainingPlaces > 0 && (
              <button
                type="button"
                onClick={onLoadMore}
                className="min-h-12 w-full rounded-2xl border border-slate-300 bg-white/90 px-6 py-3 text-sm font-bold text-slate-900 transition-colors hover:bg-white"
                aria-label={`عرض المزيد من الأماكن — ${remainingPlaces} متبقية`}
              >
                عرض المزيد ({remainingPlaces} أماكن)
              </button>
            )}

            {filteredParking.map((lot) => (
              <div
                key={lot.id}
                onMouseEnter={() => onHoverId(lot.id)}
                onMouseLeave={() => onHoverId((curr) => (curr === lot.id ? null : curr))}
              >
                <ParkingListCard
                  lot={lot}
                  isSelected={selectedId === lot.id}
                  isHighContrast={isHighContrast}
                  onSelect={(selectedLot) => onOpenDetails(parkingToExplorerPlace(selectedLot))}
                />
              </div>
            ))}

            {!isLoading && filteredPlaces.length === 0 && filteredParking.length === 0 && (
              <p className="rounded-2xl border border-dashed border-slate-400/70 bg-white/60 p-6 text-center text-sm font-bold text-slate-800">
                لا توجد أماكن مطابقة لخيارات التصفية الحالية. جرّب توسيع نطاق البحث أو إزالة بعض الفلاتر.
              </p>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
