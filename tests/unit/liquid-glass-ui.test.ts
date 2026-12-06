import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { handleLiquidPointerMove } from '@/lib/liquid-pointer';
import { parkingToExplorerPlace } from '@/lib/parking-adapter';

const ROOT_DIR = path.resolve(__dirname, '..', '..');

describe('Liquid Glass Spatial Refactor Guardrails', () => {
  it('excludes all Ask AI / Sparkles search UI from SearchFilterBar', () => {
    const searchBar = readFileSync(
      path.join(ROOT_DIR, 'src', 'components', 'SearchFilterBar.tsx'),
      'utf8'
    );
    expect(searchBar).not.toContain('Sparkles');
    expect(searchBar).not.toContain('اسأل الـ AI');
    expect(searchBar).not.toContain('/api/v1/ai/search');
    expect(searchBar).not.toContain('بحث ذكي بالذكاء الاصطناعي');
  });

  it('defines #liquid-glass-refraction SVG filter in Providers', () => {
    const providers = readFileSync(
      path.join(ROOT_DIR, 'src', 'components', 'Providers.tsx'),
      'utf8'
    );
    expect(providers).toContain('id="liquid-glass-refraction"');
    expect(providers).toContain('<feImage');
    expect(providers).toContain('<feDisplacementMap');
  });

  it('defines monochrome .leaflet-tile-pane CSS filters and Liquid Glass surfaces in globals.css', () => {
    const css = readFileSync(
      path.join(ROOT_DIR, 'src', 'app', 'globals.css'),
      'utf8'
    );
    expect(css).toContain('filter: grayscale(100%) contrast(1.12) brightness(1.03);');
    expect(css).toContain(
      'filter: grayscale(100%) invert(100%) contrast(1.15) brightness(0.92);'
    );
    expect(css).toContain('.liquid-glass');
    expect(css).toContain('.liquid-glass-obsidian');
  });

  it('updates CSS custom properties on glass pointer move', () => {
    const props: Record<string, string> = {};
    const fakeTarget = {
      getBoundingClientRect: () => ({ left: 100, top: 40, width: 200, height: 48 }),
      style: {
        setProperty: (k: string, v: string) => {
          props[k] = v;
        },
      },
    };
    handleLiquidPointerMove({
      currentTarget: fakeTarget,
      clientX: 160,
      clientY: 64,
    } as unknown as React.PointerEvent<HTMLElement>);

    expect(props['--gx']).toBe('60px');
    expect(props['--gy']).toBe('24px');
  });

  it('adapts ExplorerParking lots into ExplorerPlace with parkingLot metadata for popup and details', () => {
    const mapped = parkingToExplorerPlace({
      id: 'demo-parking-1',
      name_ar: 'جراج مكتبة الإسكندرية المخصص',
      lat: 31.2085,
      lng: 29.9084,
      total_accessible_spots: 14,
      available_spots_est: 6,
      max_height_cm: 220,
      is_covered: true,
      distance_to_main_hub_m: 65,
      distance_m: 95,
    });

    expect(mapped.parkingLot?.id).toBe('demo-parking-1');
    expect(mapped.tier_label_ar).toContain('6 من 14');
    expect(mapped.formatted_address).toContain('جراج مغطى');
    expect(mapped.formatted_address).toContain('ارتفاع حتى 220 سم');
    expect(mapped.has_parking).toBe(true);
  });
});
