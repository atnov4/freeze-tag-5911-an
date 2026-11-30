import { expect, test, type Page } from '@playwright/test';
import { makeLayout, makeQuestionSet } from '../helpers/questionSets.js';
import { loginAsManager } from './workflow-helpers.js';

const answer = (page: Page, id: string) => page.locator(`[data-question-set-answer="${id}"]`);

async function seed(page: Page, sets = [makeQuestionSet()]): Promise<void> {
  await page.goto('/');
  await page.evaluate(({ layout, sets }) => {
    localStorage.setItem('freezer-layouts', JSON.stringify([layout]));
    localStorage.setItem('freezer-question-sets', JSON.stringify(sets));
  }, { layout: makeLayout(), sets });
  await page.reload();
}

async function selectSet(page: Page, id: string): Promise<void> {
  await page.locator('#user-question-set-select').selectOption(id);
  await page.locator('#btn-open-question-set').click();
}

test('manager creates a set and student completes it with mistakes and recorded history', async ({ page }) => {
  test.setTimeout(90_000);
  await seed(page, []);
  await loginAsManager(page);
  await page.locator('#btn-admin-training').click();
  await page.locator('#btn-question-set-new').click();
  await page.locator('#question-set-name').fill('Browser orientation');
  await page.locator('#question-set-description').fill('Find each location');
  await page.locator('#question-set-layout').selectOption('layout-1');

  for (const [type, prompt, target] of [
    ['rack', 'Find the first rack', 'layout-1-rack-1'],
    ['box', 'Find the first box', 'layout-1-box-1'],
    ['sample', 'Find the first serum position', 'layout-1-position-1'],
  ] as const) {
    await page.locator('#btn-question-set-add').click();
    await page.locator('[data-question-type]').selectOption(type);
    await page.locator('[data-question-prompt]').fill(prompt);
    await page.locator('[data-question-target]').selectOption(target);
  }
  await page.locator('#btn-question-set-save').click();
  await expect(page.locator('.question-set-card')).toContainText('Browser orientation');
  await page.reload();
  await loginAsManager(page);
  await page.locator('#btn-admin-training').click();
  await expect(page.locator('.question-set-card')).toContainText('Browser orientation');

  await page.locator('[data-question-set-edit]').click();
  await page.locator('#question-set-description').fill('Discarded edit');
  await page.locator('#btn-question-set-cancel').click();
  await expect(page.locator('.question-set-card')).toContainText('Find each location');
  await page.locator('[data-question-set-edit]').click();
  await page.locator('#question-set-description').fill('Updated instructions');
  await page.locator('#btn-question-set-save').click();
  await expect(page.locator('.question-set-card')).toContainText('Updated instructions');

  await page.locator('#btn-back').click();
  await page.locator('#btn-logout').click();
  await page.locator('#btn-user-mode').click();
  await page.locator('#user-question-set-select').selectOption({ label: 'Browser orientation' });
  await page.locator('#btn-open-question-set').click();
  await answer(page, 'layout-1-rack-2').click();
  await expect(page.locator('#question-set-feedback')).toContainText('1 of 3 misses');
  await answer(page, 'layout-1-rack-1').click();
  await expect(page.locator('#question-set-feedback')).toContainText('Correct!');
  await page.locator('#btn-question-set-next').click();

  await page.locator('[data-question-set-toggle-rack="layout-1-rack-2"]').click();
  await answer(page, 'layout-1-box-2').click();
  await expect(page.locator('#question-set-feedback')).toContainText('1 of 3 misses');
  await page.locator('[data-question-set-toggle-rack="layout-1-rack-1"]').click();
  await answer(page, 'layout-1-box-1').click();
  await page.locator('#btn-question-set-next').click();

  await page.locator('[data-question-set-toggle-rack="layout-1-rack-2"]').click();
  await page.locator('[data-question-set-toggle-box="layout-1-box-2"]').click();
  await answer(page, 'layout-1-position-2').click();
  await expect(page.locator('#question-set-feedback')).toContainText('1 of 3 misses');
  await page.locator('[data-question-set-toggle-rack="layout-1-rack-1"]').click();
  await page.locator('[data-question-set-toggle-box="layout-1-box-1"]').click();
  await answer(page, 'layout-1-position-1').click();
  await page.locator('#btn-question-set-next').click();
  await expect(page.locator('.question-set-score')).toHaveText('Score: 3 / 3 (100%)');
  await expect(page.locator('#question-set-completion')).toContainText('3 misses');
  await page.locator('#btn-question-set-change').click();
  await page.locator('#btn-user-history').click();
  const historyEntries = page.locator('.history-list > li');
  await expect(historyEntries).toHaveCount(3);
  await expect(historyEntries.nth(0)).toContainText('3/3');
  await expect(historyEntries.nth(1)).toContainText('2/3');
  await expect(historyEntries.nth(2)).toContainText('1/3');
  await expect(page.locator('.history-list')).toContainText('Browser orientation');
  await expect(page.locator('.history-list')).toContainText('Completed');
});

test('manager reviews and clears history and confirms question-set deletion', async ({ page }) => {
  const question = makeQuestionSet().questions[0]!;
  await seed(page, [makeQuestionSet({ questions: [question] })]);
  await page.locator('#btn-user-mode').click();
  await selectSet(page, 'set-1');
  await answer(page, 'layout-1-rack-1').click();
  await page.locator('#btn-question-set-next').click();
  await page.locator('#btn-question-set-change').click();
  await page.locator('#btn-user-history').click();
  await expect(page.locator('.history-list > li')).toHaveCount(1);
  await page.locator('#btn-back').click();
  await page.locator('#btn-home').click();
  await loginAsManager(page);
  await page.locator('#btn-user-history').click();
  await expect(page.locator('.history-list')).toContainText('Orientation');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btn-clear-history').click();
  await expect(page.getByText('No attempts yet.', { exact: false })).toBeVisible();
  await page.locator('#btn-back').click();
  await page.locator('#btn-admin-training').click();
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('[data-question-set-delete]').click();
  await expect(page.locator('.question-set-card')).toHaveCount(1);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-question-set-delete]').click();
  await expect(page.getByText('No question sets yet.')).toBeVisible();
});

for (const type of ['rack', 'box', 'sample'] as const) {
  test(`three incorrect ${type} answers restart training`, async ({ page }) => {
    const question = makeQuestionSet().questions.find(item => item.targetType === type)!;
    await seed(page, [makeQuestionSet({ questions: [question] })]);
    await page.locator('#btn-user-mode').click();
    await selectSet(page, 'set-1');
    if (type !== 'rack') await page.locator('[data-question-set-toggle-rack="layout-1-rack-2"]').click();
    if (type === 'sample') await page.locator('[data-question-set-toggle-box="layout-1-box-2"]').click();
    const wrong = `layout-1-${type === 'sample' ? 'position' : type}-2`;
    for (let miss = 1; miss <= 3; miss++) {
      await answer(page, wrong).click();
      if (miss < 3) await expect(page.locator('#question-set-feedback')).toContainText(`${miss} of 3 misses`);
    }
    await expect(page.locator('#question-set-feedback')).toContainText('Three incorrect attempts');
    await expect(page.locator('.question-set-score')).toContainText('Score: 0 / 1 · Misses: 0 / 3');
    await expect(page.locator('#btn-question-set-next')).toHaveCount(0);
  });
}
