import { describe, expect, it } from 'vitest';
import { buildTransitGraph } from '@/lib/transit/graph-layout';
import { CANVAS_WIDTH, type NetworkLine, type NetworkStop } from '@/lib/transit/types';

function makeStop(id: string, name_ar: string, lat: number, lng: number): NetworkStop {
  return {
    id,
    name_ar,
    stop_type: 'bus',
    line_name_ar: 'خط تجريبي',
    lat,
    lng,
    is_wheelchair_accessible: true,
    has_visual_displays: false,
    has_audio_announcements: false,
    is_quiet_friendly: false,
  };
}

function makeLine(id: string, mode: NetworkLine['mode'], waypoints: string[]): NetworkLine {
  return {
    id,
    routeNumber: id,
    mode,
    lineName: `خط ${id}`,
    waypoints,
    frequencyMinutes: 10,
    estimatedFareEgp: 5,
    isWheelchairAccessible: true,
    isLowFloor: true,
  };
}

describe('transit graph layout', () => {
  it('places الورديان / موقف الورديان West of المنشية < سيدي جابر < فيكتوريا with zero stray nodes', () => {
    const stops: NetworkStop[] = [
      makeStop('s1', 'موقف الورديان', 31.185, 29.875),
      makeStop('s2', 'المنشية', 31.200, 29.895),
      makeStop('s3', 'محطة سيدي جابر', 31.219, 29.942),
      makeStop('s4', 'فيكتوريا', 31.248, 29.978),
      makeStop('s5', 'محطة غير معروفة بالمنتصف', 31.205, 29.930),
    ];

    const lines: NetworkLine[] = [
      makeLine('l1', 'bus', ['موقف الورديان', 'المنشية', 'محطة سيدي جابر', 'فيكتوريا']),
      makeLine('l2', 'tram', ['المنشية', 'محطة غير معروفة بالمنتصف', 'فيكتوريا']),
    ];

    const { nodes, edges } = buildTransitGraph(stops, lines);

    const wardiyan = nodes.find((n) => n.name.includes('الورديان'));
    const mansheya = nodes.find((n) => n.name.includes('المنشية'));
    const sidiGaber = nodes.find((n) => n.name.includes('سيدي جابر'));
    const victoria = nodes.find((n) => n.name.includes('فيكتوريا'));

    expect(wardiyan).toBeDefined();
    expect(mansheya).toBeDefined();
    expect(sidiGaber).toBeDefined();
    expect(victoria).toBeDefined();

    expect(wardiyan!.x).toBeLessThan(mansheya!.x);
    expect(mansheya!.x).toBeLessThan(sidiGaber!.x);
    expect(sidiGaber!.x).toBeLessThan(victoria!.x);

    for (const node of nodes) {
      expect(node.x).toBeGreaterThanOrEqual(8);
      expect(node.x).toBeLessThanOrEqual(CANVAS_WIDTH - 8);
      expect(node.name).not.toContain('?');
    }

    for (const edge of edges) {
      expect(edge.lineName).not.toContain('?');
    }

    let minPairwiseDistance = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < minPairwiseDistance) minPairwiseDistance = d;
      }
    }
    expect(minPairwiseDistance).toBeGreaterThanOrEqual(135);

    expect(edges.length).toBeGreaterThan(0);
  });
});
