'use client';

import React, { useState } from 'react';
import { useAccessibility } from '@/context/AccessibilityContext';
import { getSupabaseBrowserClient } from '@/lib/supabase';

interface ParkingOccupancyControlProps {
  parkingId: string;
  parkingName: string;
  initialAvailable: number;
  totalSpots: number;
  lastUpdatedIso?: string;
}

function formatRelativeArabicTime(iso?: string): string {
  if (!iso) return 'آخر تحديث: الآن';
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMins = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMins < 1) return 'آخر تحديث: الآن';
  if (diffMins === 1) return 'آخر تحديث: منذ دقيقة';
  if (diffMins <= 10) return `آخر تحديث: منذ ${diffMins} دقائق`;
  return `آخر تحديث: منذ ${diffMins} دقيقة`;
}

export function ParkingOccupancyControl({
  parkingId,
  parkingName,
  initialAvailable,
  totalSpots,
  lastUpdatedIso,
}: ParkingOccupancyControlProps) {
  const { themeMode } = useAccessibility();
  const isHighContrast = themeMode === 'high_contrast';

  const [available, setAvailable] = useState(initialAvailable);
  const [updatedIso, setUpdatedIso] = useState(lastUpdatedIso);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleUpdate = async (status: 'available' | 'busy' | 'full') => {
    setStatusMsg(null);

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      setStatusMsg('يرجى تسجيل الدخول لتحديث حالة الموقف.');
      return;
    }

    try {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setStatusMsg('يرجى تسجيل الدخول لتحديث حالة الموقف.');
        return;
      }

      const res = await fetch(`/api/v1/parking/${parkingId}/occupancy`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) {
        setStatusMsg('تعذر تحديث حالة الموقف.');
        return;
      }

      const data = (await res.json()) as {
        available_spots_est: number;
        last_occupancy_update: string;
      };
      setAvailable(data.available_spots_est);
      setUpdatedIso(data.last_occupancy_update);
      setStatusMsg('تم تحديث حالة الموقف بنجاح.');
    } catch {
      setStatusMsg('تعذر الاتصال بالخادم.');
    }
  };

  return (
    <div className="mt-3 border-t border-slate-300 pt-3">
      <div className="flex items-center justify-between text-xs font-bold opacity-85">
        <span>
          المتاح: {available} / {totalSpots}
        </span>
        <span>{formatRelativeArabicTime(updatedIso)}</span>
      </div>

      <div
        role="group"
        aria-label={`تحديث إشغال ${parkingName}`}
        className="mt-2 grid grid-cols-3 gap-2"
      >
        {(
          [
            { id: 'available', label: 'متاح' },
            { id: 'busy', label: 'مزدحم' },
            { id: 'full', label: 'ممتلئ' },
          ] as const
        ).map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => void handleUpdate(btn.id)}
            aria-label={`تحديث حالة ${parkingName} إلى ${btn.label}`}
            className={`liquid-sheen min-h-[48px] rounded-full border px-2 text-xs font-extrabold transition-colors ${
              isHighContrast
                ? 'border-yellow-300 bg-black text-yellow-300 hover:bg-yellow-300 hover:text-black'
                : 'liquid-glass-pill text-slate-900 hover:bg-[#111111] hover:text-white'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <p role="status" aria-live="polite" className="mt-2 text-xs font-bold">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
