import type React from 'react';

/**
 * Updates `--gx` and `--gy` CSS custom properties on a glass button
 * so `.liquid-sheen` renders a pointer-tracking specular hover highlight.
 */
export function handleLiquidPointerMove(
  event: React.PointerEvent<HTMLElement>
): void {
  const target = event.currentTarget;
  const rect = target.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  target.style.setProperty('--gx', `${x}px`);
  target.style.setProperty('--gy', `${y}px`);
}
