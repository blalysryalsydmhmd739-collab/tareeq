import { expect, test, type Locator, type Page } from '@playwright/test';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MOCK_NETWORK = {
  stops: [
    {
      id: 'mock-stop-raml',
      name_ar: 'محطة الرمل',
      stop_type: 'tram',
      line_name_ar: 'ترام تجريبي',
      lat: 31.2001,
      lng: 29.9187,
      is_wheelchair_accessible: true,
      has_visual_displays: true,
      has_audio_announcements: true,
      is_quiet_friendly: false,
      tier: 1,
    },
    {
      id: 'mock-stop-azarita',
      name_ar: 'الأزاريطة',
      stop_type: 'tram',
      line_name_ar: 'ترام تجريبي',
      lat: 31.2013,
      lng: 29.9255,
      is_wheelchair_accessible: true,
      has_visual_displays: true,
      has_audio_announcements: true,
      is_quiet_friendly: false,
      tier: 2,
    },
  ],
  lines: [
    {
      id: 'mock-line-raml-azarita',
      routeNumber: 'ترام تجريبي',
      mode: 'tram',
      lineName: 'خط تجريبي',
      waypoints: ['محطة الرمل', 'الأزاريطة'],
      frequencyMinutes: 5,
      estimatedFareEgp: 5,
      isWheelchairAccessible: true,
      isLowFloor: true,
    },
  ],
  source: 'fallback',
};

function intersectionArea(a: Box, b: Box): number {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return width * height;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box, 'element should have a bounding box').not.toBeNull();
  return box as Box;
}

async function selectStop(page: Page, selectId: string, stopName: string) {
  const select = page.locator(selectId);
  await expect.poll(async () => select.locator('option').count()).toBeGreaterThan(1);
  await select.selectOption({ label: stopName });
  await expect.poll(async () => select.evaluate((element) => (element as HTMLSelectElement).value)).not.toBe('');
}

async function isOpaqueBackground(locator: Locator): Promise<boolean> {
  return locator.evaluate((element) => {
    const color = window.getComputedStyle(element).backgroundColor;
    const match = color.match(/^rgba?\(([^)]+)\)$/);
    if (!match) return false;
    const channels = match[1].split(',').map((channel) => Number.parseFloat(channel.trim()));
    return channels.length === 3 || (channels.length === 4 && channels[3] === 1);
  });
}

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

for (const viewport of VIEWPORTS) {
  test(`planner popover never collides with map chrome at ${viewport.name} @${viewport.name}`, async ({
    page,
  }) => {
    await page.route('**/api/v1/transit/network**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_NETWORK),
      });
    });

    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/transit-map');

    const plannerToggle = page.getByTestId('transit-planner-toggle');
    await expect(plannerToggle).toBeVisible({ timeout: 20_000 });

    await plannerToggle.click();
    const popover = page.getByTestId('transit-planner-popover');
    await expect(popover).toBeVisible();

    const closeButton = popover.getByRole('button', {
      name: 'إغلاق نافذة تخطيط المسار',
    });
    await expect(closeButton).toHaveCount(1);
    const closeBox = await boxOf(closeButton);
    expect(Math.round(closeBox.width)).toBe(44);
    expect(Math.round(closeBox.height)).toBe(44);

    const popoverZIndex = await popover.evaluate((element) =>
      Number.parseInt(window.getComputedStyle(element).zIndex, 10)
    );
    expect(popoverZIndex).toBeGreaterThanOrEqual(40);

    expect(
      await isOpaqueBackground(popover),
      'the planner popover surface must be fully opaque so map content cannot bleed through'
    ).toBe(true);

    await selectStop(page, '#transit-origin', 'محطة الرمل');
    await selectStop(page, '#transit-destination', 'الأزاريطة');

    // The route is now computed, but the status pill must not render beneath
    // (or leak through) the open planner dialog.
    await expect
      .poll(async () => page.getByTestId('transit-status-pill').count(), {
        message: 'status pill should not render while the planner is open',
      })
      .toBe(0);

    await closeButton.click();
    await expect(popover).toHaveCount(0);

    if (viewport.width < 1024) {
      await page.getByRole('button', { name: 'الخريطة التفاعلية' }).click();
    }

    const statusPill = page.getByTestId('transit-status-pill');
    await expect(statusPill).toBeVisible({ timeout: 10_000 });

    const zoomControls = page.getByTestId('transit-zoom-controls');
    const legend = page.getByTestId('transit-legend');
    await expect(zoomControls).toBeVisible();
    await expect(legend).toBeVisible();

    const statusBox = await boxOf(statusPill);
    for (const [name, locator] of [
      ['zoom controls', zoomControls],
      ['legend', legend],
    ] as const) {
      const otherBox = await boxOf(locator);
      expect(intersectionArea(statusBox, otherBox), `status pill overlaps ${name}`).toBe(0);
    }

    // Reopening the planner must remove the status pill rather than layering it
    // underneath the dialog.
    await plannerToggle.click();
    await expect(popover).toBeVisible();
    await expect(statusPill).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow, 'page should not overflow horizontally').toBe(false);
  });
}
