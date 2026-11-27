'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ParkingSquare, Sparkles } from 'lucide-react';
import type { ExplorerParking, ExplorerPlace } from '@/components/MapExplorer';
import { KidsBadgeDrawer } from '@/components/kids/KidsBadgeDrawer';
import { KidsPlaceCard } from '@/components/kids/KidsPlaceCard';
import { TareeqMascot } from '@/components/kids/TareeqMascot';
import {
  evaluateUnlockedBadges,
  filterKidsFriendlyPlaces,
  loadGuestBadges,
  persistKidsBadge,
  saveGuestBadges,
  type KidsBadgeCode,
} from '@/lib/kids-badges';

interface KidsExplorerProps {
  places: ExplorerPlace[];
  parkingLots: ExplorerParking[];
}

export function KidsExplorer({ places, parkingLots }: KidsExplorerProps) {
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [selectedParkingId, setSelectedParkingId] = useState<string | null>(null);
  const [unlockedBadges, setUnlockedBadges] = useState<KidsBadgeCode[]>([]);
  const [mascotMessage, setMascotMessage] = useState(
    'أهلاً بك يا بطل! اختر مكاناً أو جراجاً لتعرف لماذا هو سهل وممتع للزيارة.'
  );

  useEffect(() => {
    setUnlockedBadges(loadGuestBadges());
  }, []);

  const prioritizedPlaces = useMemo(
    () => filterKidsFriendlyPlaces(places),
    [places]
  );

  const unlockForEvent = (event: {
    type: 'place' | 'parking';
    isFullyAccessible?: boolean;
  }) => {
    const nextBadges = evaluateUnlockedBadges(unlockedBadges, event);
    const newlyUnlocked = nextBadges.filter(
      (code) => !unlockedBadges.includes(code)
    );
    if (newlyUnlocked.length > 0) {
      setUnlockedBadges(nextBadges);
      saveGuestBadges(nextBadges);
      for (const code of newlyUnlocked) {
        void persistKidsBadge(code);
      }
    }
  };

  const handleSelectPlace = (place: ExplorerPlace) => {
    setSelectedPlaceId(place.id);
    setSelectedParkingId(null);

    const reasons: string[] = [];
    if (place.has_ramp) reasons.push('يوجد منحدر سهل');
    if (place.has_restroom) reasons.push('وحمام مريح');
    if (place.has_parking) reasons.push('وموقف سيارات قريب');

    setMascotMessage(
      `اختيار رائع! ${place.name_ar} مكان ممتع وسهل لأن ${
        reasons.length > 0 ? reasons.join(' ') : 'المدخل مهيأ لاستقبالك'
      }.`
    );

    unlockForEvent({
      type: 'place',
      isFullyAccessible: place.accessibility_tier === 'accessible',
    });
  };

  const handleSelectParking = (lot: ExplorerParking) => {
    setSelectedParkingId(lot.id);
    setSelectedPlaceId(null);
    setMascotMessage(
      `ممتاز! ${lot.name_ar} فيه ${lot.available_spots_est} أماكن مخصصة متاحة لوقوف السيارة بأمان.`
    );
    unlockForEvent({ type: 'parking' });
  };

  return (
    <section
      aria-labelledby="kids-explorer-heading"
      data-testid="kids-explorer"
      className="flex flex-col gap-6"
    >
      <div className="flex items-center gap-3">
        <Sparkles className="h-7 w-7 shrink-0 text-emerald-900" aria-hidden="true" />
        <h2
          id="kids-explorer-heading"
          className="text-2xl font-extrabold text-slate-950"
        >
          وضع الأطفال — استكشف الأماكن الممتعة والمريحة
        </h2>
      </div>

      <TareeqMascot message={mascotMessage} />

      <KidsBadgeDrawer unlockedBadges={unlockedBadges} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {prioritizedPlaces.map((place, index) => (
          <KidsPlaceCard
            key={place.id}
            place={place}
            index={index}
            isSelected={selectedPlaceId === place.id}
            hasNearbyParking={parkingLots.length > 0}
            onSelect={handleSelectPlace}
          />
        ))}
      </div>

      {parkingLots.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-xl font-extrabold text-slate-950">
            جراجات قريبة ومناسبة للسيارة 🅿️
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {parkingLots.map((lot) => {
              const isSelected = selectedParkingId === lot.id;
              return (
                <button
                  key={lot.id}
                  type="button"
                  onClick={() => handleSelectParking(lot)}
                  aria-pressed={isSelected}
                  aria-label={`استكشاف ${lot.name_ar} في وضع الأطفال`}
                  className={`flex min-h-[64px] min-w-[64px] flex-col items-start gap-2 rounded-3xl border-4 p-5 text-start transition-colors ${
                    isSelected
                      ? 'border-blue-900 bg-blue-100 text-slate-950'
                      : 'border-slate-900 bg-white text-slate-950'
                  }`}
                >
                  <span className="flex items-center gap-2 text-lg font-extrabold">
                    <ParkingSquare className="h-6 w-6 shrink-0" aria-hidden="true" />
                    <span>{lot.name_ar}</span>
                  </span>
                  <span className="rounded-xl border-2 border-slate-900 bg-indigo-200 px-3 py-1 text-sm font-extrabold">
                    {lot.available_spots_est} أماكن متاحة من {lot.total_accessible_spots}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
