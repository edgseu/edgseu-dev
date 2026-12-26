import { expect, test } from '@playwright/test';
import { profile } from '../../src/data/profile';
import { site } from '../../src/data/site';
const routes = ['/', '/projects/', '/articles/'];

for (const route of routes) {
  test(`${route} exposes the shared static shell`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('a').first()).toHaveText('Skip to content');
    await expect(page.getByRole('link', { name: profile.username, exact: true })).toBeVisible();
    await expect(page.locator('header .wordmark svg.edgseu-logo')).toBeVisible();
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/favicon.svg');
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.locator('.site-footer a')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      new URL(route, site.canonicalUrl).href,
    );
  });
}

test('first visit is dark and an explicit theme choice persists', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#050709');
  const darkLogo = await page.locator('header .wordmark svg.edgseu-logo').evaluate((el) => ({
    color: getComputedStyle(el).color,
    dot: getComputedStyle(document.documentElement).getPropertyValue('--logo-dot').trim().toUpperCase(),
  }));
  expect(darkLogo).toEqual({ color: 'rgb(255, 255, 255)', dot: '#38BDF8' });
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f9fafb');
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible();
  const lightLogo = await page.locator('header .wordmark svg.edgseu-logo').evaluate((el) => ({
    color: getComputedStyle(el).color,
    dot: getComputedStyle(document.documentElement).getPropertyValue('--logo-dot').trim().toUpperCase(),
  }));
  expect(lightLogo).toEqual({ color: 'rgb(11, 12, 15)', dot: '#0284C7' });
});

test('mobile header theme toggle and menu button are inline with matching height', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  const themeToggle = page.locator('.theme-toggle');
  const menuToggle = page.locator('.menu-toggle');

  await expect(themeToggle).toBeVisible();
  await expect(menuToggle).toBeVisible();

  const themeBox = await themeToggle.boundingBox();
  const menuBox = await menuToggle.boundingBox();

  expect(themeBox).not.toBeNull();
  expect(menuBox).not.toBeNull();

  expect(Math.abs(themeBox!.height - menuBox!.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(themeBox!.y - menuBox!.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(themeBox!.width - themeBox!.height)).toBeLessThanOrEqual(1);
  expect(themeBox!.x).toBeLessThan(menuBox!.x);
});
