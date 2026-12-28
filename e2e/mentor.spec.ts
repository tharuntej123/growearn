import { test, expect } from '@playwright/test';
import { loginAsRole } from './auth-helper';

test.describe('Mentor End-to-End Browser Flow', () => {
  test('Mentor login, dashboard access, request management, and course creation flow', async ({ page, context }) => {
    await loginAsRole(context, 'MENTOR');

    await page.goto('/mentor/dashboard');
    await page.waitForURL('**/mentor/dashboard', { timeout: 15000 });
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });

    await page.goto('/mentor/requests');
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });

    await page.goto('/mentor/courses/new');
    await expect(page.locator('h1').first()).toContainText('Publish New Engineering Course', { timeout: 10000 });

    const courseTitle = `Enterprise Cloud Architecture ${Date.now()}`;
    await page.fill('input[placeholder*="Spring Boot"], input[required]', courseTitle);
    await page.fill('textarea[required]', 'Comprehensive guide to building resilient, distributed systems in production.');
    await page.fill('input[placeholder*="Java, Spring"]', 'Java, Distributed Systems, Cloud');

    await page.click('button[type="submit"]');

    await page.waitForURL('**/courses/**', { timeout: 20000 });
    await expect(page.locator('h1').first()).toContainText(courseTitle, { timeout: 15000 });
  });
});
