import { test, expect } from '@playwright/test';
import { loginAsRole } from './auth-helper';

test.describe('Freelancer End-to-End Browser Flow', () => {
  test('Freelancer login, legacy redirect, dashboard, job discovery, AI proposal generator & applications flow', async ({ page, context }) => {
    await loginAsRole(context, 'FREELANCER');

    await page.goto('/freelancer/dashboard');
    await page.waitForURL('**/freelancer/dashboard', { timeout: 15000 });
    await expect(page.locator('h1').first()).toContainText('Freelancer Workspace');

    await page.goto('/professional/dashboard');
    await page.waitForURL('**/freelancer/dashboard', { timeout: 15000 });
    expect(page.url()).toContain('/freelancer/dashboard');

    await expect(page.locator('text=Verified Skills').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Active Applications').first()).toBeVisible({ timeout: 10000 });

    await page.goto('/jobs');
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });

    await page.goto('/freelancer/dashboard');
    await page.waitForURL('**/freelancer/dashboard', { timeout: 15000 });
    const generateProposalBtn = page.locator('button:has-text("Generate AI Proposal")').first();
    await expect(generateProposalBtn).toBeVisible({ timeout: 25000 });
    await generateProposalBtn.click();

    await expect(page.locator('text=AI Proposal Generator').first()).toBeVisible({ timeout: 15000 });
    const submitProposalBtn = page.locator('button:has-text("Submit Proposal")').first();
    await expect(submitProposalBtn).toBeVisible({ timeout: 15000 });
    await submitProposalBtn.click();

    await page.goto('/freelancer/applications');
    await expect(page.locator('h1').first()).toContainText('My Job & Contract Applications', { timeout: 15000 });
  });
});
