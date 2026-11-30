import { expect, test } from '@playwright/test';

test('tutorial resets after three misses, completes all levels, and restarts', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/');
  await page.locator('#btn-user-mode').click();
  await page.locator('#btn-user-training').click();
  await expect(page.locator('#training-question-panel')).toContainText('Question 1 of 10');
  for (let miss = 1; miss <= 3; miss++) {
    await page.locator('[data-training-target="tutorial-rack-1-2"]').click();
    if (miss < 3) {
      await expect(page.locator('#training-question-panel')).toContainText(`${miss} of 3 misses`);
      await expect(page.locator('[data-training-target="tutorial-rack-1-1"]')).toHaveClass(/is-correct/);
    }
  }
  await expect(page.locator('#training-question-panel')).toContainText('Three incorrect answers. Returning to L1.');
  const targets = [
    'tutorial-rack-1-1', 'tutorial-rack-2-2',
    'tutorial-box-1-1-1', 'tutorial-box-2-1-4', 'tutorial-box-3-4-8',
    'tutorial-sample-1-1-1-1', 'tutorial-sample-2-1-4-10',
    'tutorial-sample-3-1-8-20', 'tutorial-sample-3-3-4-22', 'tutorial-sample-4-1-16-36',
  ];
  for (const [index, target] of targets.entries()) {
    await expect(page.locator('#training-question-panel')).toContainText(`Question ${index + 1} of 10`);
    const parts = target.split('-');
    if (parts[1] !== 'rack') {
      await page.locator(`[data-training-toggle-rack="tutorial-rack-${parts[2]}-${parts[3]}"]`).click();
    }
    if (parts[1] === 'sample') {
      await page.locator(`[data-training-toggle-box="tutorial-box-${parts[2]}-${parts[3]}-${parts[4]}"]`).click();
    }
    await page.locator(`[data-training-target="${target}"]`).click();
  }
  await expect(page.getByRole('heading', { name: 'Tutorial complete' })).toBeVisible();
  await expect(page.locator('#training-question-panel')).toContainText('Tutorial completed in');
  await page.locator('#btn-tutorial-restart').click();
  await expect(page.locator('#training-question-panel')).toContainText('Question 1 of 10');
});
