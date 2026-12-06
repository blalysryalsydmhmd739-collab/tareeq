'use client';

import React from 'react';
import { m as motion, useReducedMotion } from 'framer-motion';
import { Bus, BusFront, CarFront, CarTaxiFront, Flag, Footprints, MapPin, TramFront } from 'lucide-react';
import { useLiveTripTracker, type TripSegment } from '@/hooks/useLiveTripTracker';

interface AnimatedTripTimelineProps {
  segments: TripSegment[];
  onSegmentChange?: (segmentIndex: number) => void;
}

const SEGMENT_COLORS = {
  walk: '#0D9488',
  taxi: '#D97706',
  bus: '#2563EB',
  tram: '#2563EB',
  metro: '#7C3AED',
  microbus: '#EA580C',
  minibus: '#0284C7',
};

const SEGMENT_ICONS = {
  walk: Footprints,
  taxi: CarTaxiFront,
  bus: Bus,
  tram: TramFront,
  metro: TramFront,
  microbus: CarFront,
  minibus: BusFront,
};

export function AnimatedTripTimeline({
  segments,
  onSegmentChange,
}: AnimatedTripTimelineProps) {
  const shouldReduce = useReducedMotion();
  const { progress, segmentPercentages, startTracking, stopTracking, manualAdvance } =
    useLiveTripTracker(segments);

  React.useEffect(() => {
    onSegmentChange?.(progress.activeStepIndex);
  }, [progress.activeStepIndex, onSegmentChange]);

  const activeSegment = segments[progress.activeStepIndex];
  const ActiveIcon = activeSegment ? SEGMENT_ICONS[activeSegment.mode] : Flag;
  const activeColor = activeSegment ? SEGMENT_COLORS[activeSegment.mode] : '#64748B';

  // Calculate x position on curved track (0-100% mapped to SVG viewBox 0-600)
  const svgWidth = 600;
  const curveHeight = 60;
  const xPosition = (progress.totalProgress / 100) * svgWidth;
  const yPosition = 50 - Math.sin((xPosition / svgWidth) * Math.PI) * curveHeight * 0.3;

  return (
    <div className="space-y-4" dir="ltr">
      {/* GPS Tracking Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!progress.isTracking ? (
          <button
            type="button"
            onClick={startTracking}
            className="liquid-sheen flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#111111] px-4 py-2 text-xs font-black text-white shadow-md transition-colors hover:bg-black"
            aria-label="بدء التتبع التلقائي للرحلة"
          >
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بدء التتبع التلقائي</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopTracking}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-700 px-4 py-2 text-xs font-black text-white shadow-sm transition-colors hover:bg-slate-800"
            aria-label="إيقاف التتبع"
          >
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>إيقاف التتبع</span>
          </button>
        )}

        {!progress.isTracking && progress.gpsStatus !== 'granted' && (
          <button
            type="button"
            onClick={manualAdvance}
            disabled={progress.activeStepIndex >= segments.length - 1}
            className="liquid-glass-pill flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-black text-slate-900 transition-colors hover:bg-white disabled:opacity-50"
            aria-label="تأكيد الوصول يدوياً"
          >
            <span>تأكيد الوصول يدوياً</span>
          </button>
        )}
      </div>

      {/* GPS Status */}
      {progress.gpsStatus === 'denied' && (
        <p className="text-xs text-amber-700 font-bold" role="alert">
          لم يتم منح إذن الموقع. يمكنك التقدم يدوياً.
        </p>
      )}
      {progress.gpsStatus === 'unavailable' && (
        <p className="text-xs text-slate-600 font-bold" role="alert">
          GPS غير متاح في هذا المتصفح.
        </p>
      )}

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span className="text-slate-700">التقدم الكلي</span>
          <span className="text-slate-900">{Math.round(progress.totalProgress)}%</span>
        </div>
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-200">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ backgroundColor: activeColor }}
            initial={{ width: 0 }}
            animate={{ width: `${progress.totalProgress}%` }}
            transition={{ duration: shouldReduce ? 0 : 0.5, ease: 'easeInOut' }}
          />
        </div>
      </div>

      {/* Curved Track SVG */}
      <div className="relative w-full" style={{ minHeight: '120px' }}>
        <svg viewBox="0 0 600 100" className="w-full" preserveAspectRatio="xMidYMid meet">
          {/* Curved rope track */}
          <path
            d="M 20 50 Q 150 20, 300 50 T 580 50"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={6}
            strokeLinecap="round"
          />

          {/* Active segment highlight */}
          {segmentPercentages.map((pct, idx) => {
            if (idx > progress.activeStepIndex) return null;
            const startPct = segmentPercentages.slice(0, idx).reduce((s, p) => s + p, 0);
            const endPct = idx === progress.activeStepIndex
              ? startPct + pct * progress.segmentProgress
              : startPct + pct;
            const startX = (startPct / 100) * svgWidth;
            const endX = (endPct / 100) * svgWidth;

            return (
              <motion.line
                key={idx}
                x1={startX}
                y1={50}
                x2={endX}
                y2={50}
                stroke={SEGMENT_COLORS[segments[idx].mode]}
                strokeWidth={6}
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: shouldReduce ? 0 : 0.8 }}
              />
            );
          })}
        </svg>

        {/* Floating animated badge */}
        <motion.div
          className="absolute rounded-full shadow-md ring-2 ring-white flex items-center justify-center"
          style={{
            backgroundColor: activeColor,
            width: '48px',
            height: '48px',
            top: `${yPosition - 24}px`,
          }}
          initial={{ left: 0 }}
          animate={{ left: `${xPosition}px` }}
          transition={{
            duration: shouldReduce ? 0 : 0.6,
            ease: 'easeInOut',
          }}
        >
          <ActiveIcon className="h-5 w-5 text-white" aria-hidden="true" />
        </motion.div>
      </div>

      {/* Segment Legend */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
        {segments.map((seg, idx) => {
          const Icon = SEGMENT_ICONS[seg.mode];
          const isActive = idx === progress.activeStepIndex;
          const isCompleted = idx < progress.activeStepIndex;

          return (
            <div
              key={seg.id}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${
                isActive
                  ? 'bg-white shadow-sm ring-2'
                  : isCompleted
                    ? 'bg-slate-100 text-slate-500'
                    : 'bg-slate-50 text-slate-400'
              }`}
              style={
                isActive
                  ? { 
                      borderColor: SEGMENT_COLORS[seg.mode],
                      color: SEGMENT_COLORS[seg.mode],
                      '--tw-ring-color': SEGMENT_COLORS[seg.mode],
                    } as React.CSSProperties
                  : undefined
              }
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{seg.labelAr}</span>
              <span className="text-[10px]">
                ({Math.round(segmentPercentages[idx])}%)
              </span>
            </div>
          );
        })}
      </div>

      {/* Live Status */}
      <div
        className="rounded-xl bg-slate-50 p-3 text-xs font-bold text-slate-700"
        role="status"
        aria-live="polite"
      >
        {activeSegment && (
          <>
            <p>
              المرحلة الحالية: <span className="font-extrabold">{activeSegment.labelAr}</span>
            </p>
            {progress.distanceToTargetM !== null && (
              <p className="mt-1 text-slate-600">
                المسافة المتبقية: {Math.round(progress.distanceToTargetM)} متر
              </p>
            )}
          </>
        )}
        {progress.activeStepIndex >= segments.length - 1 &&
          progress.segmentProgress >= 0.95 && (
            <p className="mt-2 font-extrabold text-teal-700">وصلت إلى وجهتك!</p>
          )}
      </div>
    </div>
  );
}
