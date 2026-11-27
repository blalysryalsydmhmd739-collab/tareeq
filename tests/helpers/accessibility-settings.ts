import { expect, type Page } from '@playwright/test';

export type AccessibilitySwitchId =
  | 'switch-high-contrast'
  | 'switch-reduced-motion'
  | 'switch-kids-mode';

const POPOVER_NAME = 'إعدادات الوصول';
const TRIGGER_NAME = 'إعدادات الوصول السريعة';

/** Opens the compact accessibility-settings popover in the Navbar. */
export async function openAccessibilitySettings(page: Page): Promise<void> {
  const trigger = page.getByRole('button', { name: TRIGGER_NAME });

  if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
    await trigger.click();
  }

  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('dialog', { name: POPOVER_NAME })).toBeVisible();
}

/** Toggles one of the three pill switches and asserts the new state. */
export async function enableAccessibilitySwitch(
  page: Page,
  id: AccessibilitySwitchId
): Promise<void> {
  await openAccessibilitySettings(page);

  const input = page.locator(`#${id}`);
  if ((await input.getAttribute('aria-checked')) !== 'true') {
    // Click the visible label row (the native input is sr-only for screen readers).
    await page.locator(`label[for="${id}"]`).click();
  }

  await expect(input).toHaveAttribute('aria-checked', 'true');
}

/** Closes the popover with Escape (also covers outside-click behaviour in tests). */
export async function closeAccessibilitySettings(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: POPOVER_NAME })).toBeHidden();
}
