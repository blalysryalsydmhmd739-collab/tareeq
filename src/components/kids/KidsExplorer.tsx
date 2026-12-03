'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { ExplorerPlace } from '@/components/MapExplorer';
import { KidsPlaceCard } from '@/components/kids/KidsPlaceCard';
import { TareeqMascot } from '@/components/kids/TareeqMascot';
import { TareeqWheelchairLoader } from '@/components/ui/TareeqWheelchairLoader';
import {
  evaluateUnlockedBadges,
  filterKidsFriendlyPlaces,
  loadGuestBadges,
  persistKidsBadge,
  saveGuestBadges,
  type KidsBadgeCode,
} from '@/lib/kids-badges';

const KidsBadgeDrawer = dynamic(
  () => import('@/components/kids/KidsBadgeDrawer').then((m) => m.KidsBadgeDrawer),
  { ssr: false }
);

interface KidsExplorerProps {
  places: ExplorerPlace[];
  parkingLots?: unknown[];
  isLoading?: boolean;
}

export function KidsExplorer({ places, isLoading = false }: KidsExplorerProps) {
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [unlockedBadges, setUnlockedBadges] = useState<KidsBadgeCode[]>([]);
  const [mascotMessage, setMascotMessage] = useState(
    'أهلاً بك يا بطل! اختر مكاناً لتعرف لماذا هو سهل وممتع للزيارة.'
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

    const reasons: string[] = [];
    if (place.has_ramp) reasons.push('يتوفر فيه منحدر سهل');
    if (place.has_restroom) reasons.push('وحمام مريح');

    setMascotMessage(
      `${place.name_ar}: ${
        reasons.length > 0
          ? `${reasons.join(' ')} ومساحة مناسبة للحركة.`
          : 'مكان مهيأ بمدخل مناسب لتسهيل دخولك واستقلالك.'
      }`
    );

    unlockForEvent({
      type: 'place',
      isFullyAccessible: place.accessibility_tier === 'accessible',
    });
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

      {isLoading ? (
        <TareeqWheelchairLoader />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {prioritizedPlaces.map((place, index) => (
            <KidsPlaceCard
              key={place.id}
              place={place}
              index={index}
              isSelected={selectedPlaceId === place.id}
              hasNearbyParking={false}
              onSelect={handleSelectPlace}
            />
          ))}
        </div>
      )}
    </section>
  );
}
