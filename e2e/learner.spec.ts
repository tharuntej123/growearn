import { test, expect } from '@playwright/test';
import { loginAsRole } from './auth-helper';

test.describe('Learner End-to-End Browser Flow', () => {
  test('Learner login, legacy redirect, skill exploration, roadmap, pagination & role isolation', async ({ page, context }) => {
    await loginAsRole(context, 'LEARNER');

    await page.goto('/learner/dashboard');
    await page.waitForURL('**/learner/dashboard', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('What do you want to learn today?');

    await page.goto('/student/dashboard');
    await page.waitForURL('**/learner/dashboard', { timeout: 15000 });
    expect(page.url()).toContain('/learner/dashboard');

    const sidebar = page.locator('aside');
    await expect(sidebar).toBeVisible();
    await expect(sidebar.locator('text=Post a Job')).toHaveCount(0);
    await expect(sidebar.locator('text=ATS Candidate Hub')).toHaveCount(0);

    const javaPill = page.locator('button:has-text("Java")').first();
    await expect(javaPill).toBeVisible({ timeout: 10000 });
    await javaPill.click();

    await expect(page.locator('text=Structured Learning Roadmap').first()).toBeVisible({ timeout: 20000 });
    await expect(page.locator('text=Phase 1').first()).toBeVisible({ timeout: 15000 });

    await expect(page.locator('text=Verified Curriculum Courses').first()).toBeVisible({ timeout: 20000 });
    const firstCourseLink = page.locator('a[href*="/courses/"]').first();
    await expect(firstCourseLink).toBeVisible({ timeout: 20000 });

    await expect(page.locator('text=Industry Mentors').first()).toBeVisible({ timeout: 20000 });
    const firstMentorLink = page.locator('a[href*="/mentors/"]').first();
    await expect(firstMentorLink).toBeVisible({ timeout: 20000 });

    const loadCoursesBtn = page.locator('button:has-text("Show Next 5 Courses")').first();
    await expect(loadCoursesBtn).toBeVisible({ timeout: 10000 });
    await loadCoursesBtn.click();
    await page.waitForTimeout(600);

    const loadMentorsBtn = page.locator('button:has-text("Show Next 5 Mentors")').first();
    await expect(loadMentorsBtn).toBeVisible({ timeout: 10000 });
    await loadMentorsBtn.click();
    await page.waitForTimeout(600);

    await page.reload();
    await expect(page.locator('h1')).toContainText('What do you want to learn today?', { timeout: 20000 });
    await expect(page.locator('text=Structured Learning Roadmap').first()).toBeVisible({ timeout: 20000 });
  });
});
