'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { useAccessibility } from '@/context/AccessibilityContext';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';

export interface LiquidSegmentOption<T extends string = string> {
  value: T;
  label: string;
  mobileLabel?: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
}

interface LiquidSegmentedControlProps<T extends string = string> {
  options: Array<LiquidSegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  fullWidth?: boolean;
  compactMobile?: boolean;
}

interface SegmentMetrics {
  left: number;
  width: number;
}

export function LiquidSegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
  fullWidth = false,
  compactMobile = false,
}: LiquidSegmentedControlProps<T>) {
  const { themeMode, reducedMotion, accessibilityNeed } = useAccessibility();
  const osReducedMotion = useReducedMotion();
  const isHighContrast = themeMode === 'high_contrast';
  const isKids = themeMode === 'kids';
  const shouldReduce =
    osReducedMotion === true ||
    reducedMotion === 'always' ||
    accessibilityNeed === 'sensory';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const [metrics, setMetrics] = useState<Record<string, SegmentMetrics>>({});
  const [isPressed, setIsPressed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragCenterX, setDragCenterX] = useState<number | null>(null);
  const [scrubValue, setScrubValue] = useState<T | null>(null);
  const [stretchX, setStretchX] = useState(1);

  const dragStateRef = useRef({
    active: false,
    startX: 0,
    lastX: 0,
    didDrag: false,
    suppressNextClick: false,
  });

  const measureTabs = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    if (containerRect.width <= 0) return;

    const nextMetrics: Record<string, SegmentMetrics> = {};
    for (const opt of options) {
      const btn = tabRefs.current.get(opt.value);
      if (!btn) continue;
      const rect = btn.getBoundingClientRect();
      nextMetrics[opt.value] = {
        left: rect.left - containerRect.left,
        width: rect.width,
      };
    }
    setMetrics(nextMetrics);
  }, [options]);

  useLayoutEffect(() => {
    measureTabs();
  }, [measureTabs, value, compactMobile, isKids]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureTabs());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measureTabs]);

  const findNearestOption = useCallback(
    (clientX: number): T | null => {
      const container = containerRef.current;
      if (!container) return null;
      const containerRect = container.getBoundingClientRect();
      const localX = clientX - containerRect.left;

      let closest: T | null = null;
      let closestDist = Number.POSITIVE_INFINITY;

      for (const opt of options) {
        const m = metrics[opt.value];
        if (!m) continue;
        const center = m.left + m.width / 2;
        const dist = Math.abs(localX - center);
        if (dist < closestDist) {
          closestDist = dist;
          closest = opt.value;
        }
      }
      return closest;
    },
    [metrics, options]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      lastX: e.clientX,
      didDrag: false,
      suppressNextClick: false,
    };
    setIsPressed(true);
    const hit = findNearestOption(e.clientX);
    if (hit) setScrubValue(hit);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    handleLiquidPointerMove(e);
    if (!dragStateRef.current.active) return;

    const deltaFromStart = Math.abs(e.clientX - dragStateRef.current.startX);
    if (deltaFromStart > 4 && !dragStateRef.current.didDrag) {
      dragStateRef.current.didDrag = true;
      setIsDragging(true);
      try {
        containerRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    }

    if (dragStateRef.current.didDrag) {
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const velocity = e.clientX - dragStateRef.current.lastX;
        const clampedStretch = shouldReduce
          ? 1
          : 1 + Math.min(0.11, Math.abs(velocity) * 0.006);
        setStretchX(clampedStretch);
        setDragCenterX(e.clientX - rect.left);
      }
      const nearest = findNearestOption(e.clientX);
      if (nearest) setScrubValue(nearest);
    }

    dragStateRef.current.lastX = e.clientX;
  };

  const endInteraction = (clientX?: number, pointerId?: number) => {
    if (!dragStateRef.current.active) return;

    const wasDragging = dragStateRef.current.didDrag;
    const target =
      wasDragging && clientX !== undefined
        ? findNearestOption(clientX) ?? scrubValue
        : null;

    if (
      wasDragging &&
      pointerId !== undefined &&
      containerRef.current?.hasPointerCapture?.(pointerId)
    ) {
      try {
        containerRef.current.releasePointerCapture(pointerId);
      } catch {
        // Ignore
      }
    }

    if (wasDragging) {
      dragStateRef.current.suppressNextClick = true;
      window.setTimeout(() => {
        dragStateRef.current.suppressNextClick = false;
      }, 60);
    }

    dragStateRef.current.active = false;
    dragStateRef.current.didDrag = false;
    setIsPressed(false);
    setIsDragging(false);
    setDragCenterX(null);
    setScrubValue(null);
    setStretchX(1);

    if (target && target !== value) {
      onChange(target);
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const isRtl =
      typeof document !== 'undefined' &&
      (containerRef.current?.closest('[dir]')?.getAttribute('dir') ??
        document.documentElement.dir) !== 'ltr';

    let nextIndex: number | null = null;
    if (e.key === 'ArrowLeft') {
      nextIndex = isRtl
        ? (index + 1) % options.length
        : (index - 1 + options.length) % options.length;
    } else if (e.key === 'ArrowRight') {
      nextIndex = isRtl
        ? (index - 1 + options.length) % options.length
        : (index + 1) % options.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = options.length - 1;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onChange(options[index].value);
      return;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const targetOption = options[nextIndex];
      onChange(targetOption.value);
      tabRefs.current.get(targetOption.value)?.focus();
    }
  };

  const highlightedValue = scrubValue ?? value;
  const activeMetrics = metrics[highlightedValue] ?? metrics[value];

  const allMetrics = Object.values(metrics);
  const minLeft =
    allMetrics.length > 0 ? Math.min(...allMetrics.map((m) => m.left)) : 4;
  const maxRight =
    allMetrics.length > 0
      ? Math.max(...allMetrics.map((m) => m.left + m.width))
      : 100;

  let lensX = activeMetrics?.left ?? 4;
  const lensWidth = activeMetrics?.width ?? 0;

  if (isDragging && dragCenterX !== null && lensWidth > 0) {
    const rawLeft = dragCenterX - lensWidth / 2;
    const maxLeft = Math.max(minLeft, maxRight - lensWidth);
    lensX = Math.max(minLeft, Math.min(maxLeft, rawLeft));
  }

  const isInflated = (isPressed || isDragging) && !shouldReduce && !isHighContrast;
  const lensScaleY = isInflated ? 1.22 : 1;
  const lensScaleX = isInflated ? 1.1 * stretchX : 1;

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endInteraction(e.clientX, e.pointerId)}
      onPointerCancel={(e) => endInteraction(undefined, e.pointerId)}
      className={`relative inline-flex touch-pan-y select-none items-center gap-1 overflow-visible rounded-full p-1 ${
        fullWidth ? 'w-full' : ''
      } ${
        isHighContrast
          ? 'border-2 border-yellow-300 bg-black'
          : 'border border-white/80 bg-slate-900/[0.06] shadow-[inset_0_1px_3px_rgba(15,23,42,0.08),0_2px_8px_-2px_rgba(15,23,42,0.06)] backdrop-blur-xl'
      } ${className}`}
    >
      {/* Active Floating / Inflating Liquid Glass Lens */}
      {lensWidth > 0 && (
        <m.div
          aria-hidden="true"
          initial={false}
          animate={{
            x: lensX,
            width: lensWidth,
            scaleX: lensScaleX,
            scaleY: lensScaleY,
          }}
          transition={
            shouldReduce
              ? { duration: 0.12, ease: 'easeOut' }
              : isDragging
                ? { type: 'spring', stiffness: 720, damping: 36, mass: 0.45 }
                : { type: 'spring', stiffness: 420, damping: 28, mass: 0.8 }
          }
          style={{ left: 0 }}
          className={`pointer-events-none absolute top-1 bottom-1 rounded-full ${
            isHighContrast
              ? 'z-0 bg-yellow-300'
              : isInflated
                ? 'liquid-glass-lens-active z-20'
                : 'z-0 border border-white/95 bg-white/95 shadow-[inset_0_1.5px_1px_rgba(255,255,255,1),inset_1px_0_2px_rgba(103,232,249,0.22),inset_-1px_0_2px_rgba(196,181,253,0.2),0_4px_14px_-2px_rgba(15,23,42,0.12)]'
          }`}
        />
      )}

      {options.map((opt, index) => {
        const isSelected = value === opt.value;
        const isHighlighted = highlightedValue === opt.value;

        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) tabRefs.current.set(opt.value, el);
              else tabRefs.current.delete(opt.value);
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            aria-label={opt.ariaLabel ?? opt.label}
            onKeyDown={(e) => handleKeyDown(e, index)}
            onClick={() => {
              if (dragStateRef.current.suppressNextClick) return;
              onChange(opt.value);
            }}
            className={`liquid-sheen relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-bold transition-colors ${
              fullWidth ? 'min-w-0 flex-1' : 'shrink-0'
            } ${
              isKids
                ? 'min-h-16 min-w-16 px-4 text-sm'
                : fullWidth
                  ? 'min-h-12 px-2 text-[11px] sm:px-2.5 sm:text-xs'
                  : compactMobile
                    ? 'min-h-12 min-w-12 px-2 text-[11px] sm:px-3.5 sm:text-sm'
                    : 'min-h-12 min-w-12 px-3.5 text-xs sm:text-sm'
            } ${
              isHighlighted
                ? isHighContrast
                  ? 'font-extrabold text-black'
                  : 'font-extrabold text-slate-950'
                : isHighContrast
                  ? 'text-white hover:text-yellow-300'
                  : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            {opt.icon && (
              <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                {opt.icon}
              </span>
            )}
            {opt.mobileLabel ? (
              <>
                <span className="sm:hidden">{opt.mobileLabel}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </>
            ) : (
              <span>{opt.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
