import { test, expect } from '@playwright/test';
import { loginAsRole } from './auth-helper';

test.describe('Company End-to-End Browser Flow', () => {
  test('Company login, legacy redirect, dashboard access, job creation & candidate discovery', async ({ page, context }) => {
    await loginAsRole(context, 'COMPANY');

    await page.goto('/company/dashboard');
    await page.waitForURL('**/company/dashboard', { timeout: 15000 });
    await expect(page.locator('h1').first()).toContainText('Company ATS & Hiring Workspace');

    await page.goto('/employer/dashboard');
    await page.waitForURL('**/company/dashboard', { timeout: 15000 });
    expect(page.url()).toContain('/company/dashboard');

    await page.goto('/company/jobs/new');
    await expect(page.locator('h1').first()).toContainText('Post a New Technical Job Opportunity', { timeout: 10000 });

    const jobTitle = `Staff Cloud Architect ${Date.now()}`;
    await page.fill('input[placeholder*="Senior Java"]', jobTitle);
    await page.fill('textarea[required]', 'Lead scalable microservices on AWS with Kubernetes, TypeScript, and Go.');
    await page.fill('input[placeholder*="Java, Spring Boot"]', 'AWS, Kubernetes, TypeScript, Go');

    await page.click('button[type="submit"]');

    await page.waitForURL('**/company/dashboard', { timeout: 25000 });
    await expect(page.locator(`text=${jobTitle}`).first()).toBeVisible({ timeout: 25000 });

    await expect(page.locator('text=Active Postings & Candidates').first()).toBeVisible({ timeout: 10000 });
  });
});
