import { expect, type Page } from '@playwright/test';

export async function loginAsManager(page: Page, password = '123456'): Promise<void> {
  await page.locator('#btn-admin-mode').click();
  await page.locator('#admin-password-input').fill(password);
  await page.locator('#btn-admin-login').click();
  await expect(page.locator('#btn-admin-configuration')).toBeVisible();
}

export async function saveLayout(page: Page): Promise<void> {
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btn-save').click();
}
