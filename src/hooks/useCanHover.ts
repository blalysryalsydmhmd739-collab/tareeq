'use client';

import { useEffect, useState } from 'react';

const MOUSE_HOVER_QUERY = '(hover: hover) and (pointer: fine)';

/**
 * True only for devices with a real mouse-like hover capability.
 * Touch devices keep their tap-to-open behaviour.
 */
export function useCanHover() {
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(MOUSE_HOVER_QUERY);
    const update = () => setCanHover(mediaQuery.matches);

    update();
    mediaQuery.addEventListener('change', update);

    return () => mediaQuery.removeEventListener('change', update);
  }, []);

  return canHover;
}
