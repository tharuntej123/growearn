import { test, expect } from '@playwright/test';
import { loginAsRole } from './auth-helper';

test.describe('Admin End-to-End Browser Flow', () => {
  test('Admin login, platform telemetry inspection, user management & audit logs', async ({ page, context }) => {
    await loginAsRole(context, 'ADMIN');

    await page.goto('/admin/dashboard');
    await page.waitForURL('**/admin/dashboard', { timeout: 15000 });
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });

    await page.goto('/admin/users');
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });

    await page.goto('/admin/audit');
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });
  });
});
