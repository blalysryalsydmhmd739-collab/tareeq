'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface TripSegment {
  id: string;
  mode: 'walk' | 'taxi' | 'bus' | 'tram' | 'metro' | 'microbus' | 'minibus';
  labelAr: string;
  distanceM: number;
  targetLat: number;
  targetLng: number;
}

export interface TripProgress {
  activeStepIndex: number;
  segmentProgress: number; // 0-1 within current segment
  totalProgress: number; // 0-100% across all segments
  isTracking: boolean;
  gpsStatus: 'granted' | 'denied' | 'unavailable' | 'pending';
  currentLat: number | null;
  currentLng: number | null;
  distanceToTargetM: number | null;
}

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function useLiveTripTracker(segments: TripSegment[]) {
  const [progress, setProgress] = useState<TripProgress>({
    activeStepIndex: 0,
    segmentProgress: 0,
    totalProgress: 0,
    isTracking: false,
    gpsStatus: 'pending',
    currentLat: null,
    currentLng: null,
    distanceToTargetM: null,
  });

  const watchIdRef = useRef<number | null>(null);
  const totalDistanceM = segments.reduce((sum, seg) => sum + seg.distanceM, 0);
  const segmentPercentages = segments.map((seg) => (seg.distanceM / totalDistanceM) * 100);

  const computeTotalProgress = useCallback(
    (stepIndex: number, segProgress: number) => {
      const completedPct = segmentPercentages.slice(0, stepIndex).reduce((s, p) => s + p, 0);
      const currentSegPct = segmentPercentages[stepIndex] ?? 0;
      return Math.min(100, completedPct + currentSegPct * segProgress);
    },
    [segmentPercentages]
  );

  const handlePositionUpdate = useCallback(
    (position: GeolocationPosition) => {
      const { latitude, longitude } = position.coords;

      setProgress((prev) => {
        const currentSegment = segments[prev.activeStepIndex];
        if (!currentSegment) return prev;

        const distToTarget = haversineMeters(
          latitude,
          longitude,
          currentSegment.targetLat,
          currentSegment.targetLng
        );

        // Auto-advance when within 45m of target
        if (distToTarget <= 45 && prev.activeStepIndex < segments.length - 1) {
          const nextIndex = prev.activeStepIndex + 1;
          const nextTotalProgress = computeTotalProgress(nextIndex, 0);
          return {
            ...prev,
            activeStepIndex: nextIndex,
            segmentProgress: 0,
            totalProgress: nextTotalProgress,
            currentLat: latitude,
            currentLng: longitude,
            distanceToTargetM: distToTarget,
          };
        }

        // Update sub-progress within segment
        const segmentProg = Math.max(
          0,
          Math.min(1, 1 - distToTarget / currentSegment.distanceM)
        );
        const totalProg = computeTotalProgress(prev.activeStepIndex, segmentProg);

        return {
          ...prev,
          segmentProgress: segmentProg,
          totalProgress: totalProg,
          currentLat: latitude,
          currentLng: longitude,
          distanceToTargetM: distToTarget,
          gpsStatus: 'granted',
        };
      });
    },
    [segments, computeTotalProgress]
  );

  const handlePositionError = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      gpsStatus: 'denied',
      isTracking: false,
    }));
  }, []);

  const startTracking = useCallback(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setProgress((prev) => ({ ...prev, gpsStatus: 'unavailable' }));
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      handlePositionUpdate,
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 10000,
      }
    );

    watchIdRef.current = watchId;
    setProgress((prev) => ({ ...prev, isTracking: true, gpsStatus: 'granted' }));
  }, [handlePositionUpdate, handlePositionError]);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setProgress((prev) => ({ ...prev, isTracking: false }));
  }, []);

  const manualAdvance = useCallback(() => {
    setProgress((prev) => {
      if (prev.activeStepIndex >= segments.length - 1) return prev;
      const nextIndex = prev.activeStepIndex + 1;
      const nextTotalProgress = computeTotalProgress(nextIndex, 0);
      return {
        ...prev,
        activeStepIndex: nextIndex,
        segmentProgress: 0,
        totalProgress: nextTotalProgress,
      };
    });
  }, [segments.length, computeTotalProgress]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    progress,
    segmentPercentages,
    startTracking,
    stopTracking,
    manualAdvance,
  };
}
