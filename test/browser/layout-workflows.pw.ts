import { expect, test, type Page } from '@playwright/test';
import { makeLayout } from '../helpers/questionSets.js';
import { loginAsManager, saveLayout } from './workflow-helpers.js';

async function openFixture(page: Page): Promise<void> {
  const layout = makeLayout();
  for (const rack of layout.freezerData.shelves[0]!.racks) {
    const box = rack.boxSlots[0]!.box!;
    rack.boxSlots = Array.from({ length: 16 }, (_, index) => ({
      row: Math.floor(index / 4) + 1,
      column: index % 4 + 1,
      box: index === 0 ? box : null,
    }));
  }
  await page.goto('/');
  await page.evaluate(layout => localStorage.setItem('freezer-layouts', JSON.stringify([layout])), layout);
  await page.reload();
  await loginAsManager(page);
  await page.locator('#btn-admin-configuration').click();
  await page.locator('#layout-layout-1').click();
}

test('create, edit, save, download, upload, and delete a layout', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await loginAsManager(page);
  await page.locator('#btn-admin-configuration').click();
  await page.locator('#btn-add-freezer').click();
  await page.locator('#btn-create-new').click();
  await page.locator('#layout-name-input').fill('Browser freezer');
  await page.locator('#btn-add-shelf').click();
  await page.locator('.btn-toggle-shelf').click();
  await page.locator('[id^="btn-add-rack-"]').click();
  await page.locator('[id^="btn-toggle-rack-"]').click();
  await page.locator('#btn-add-box-1-1').click();
  await page.getByLabel('Box name').fill('Specimens');
  await page.getByRole('button', { name: 'Create box' }).click();
  await page.locator('[id^="btn-toggle-box-"]').click();
  await page.getByRole('button', { name: 'Add sample at A1' }).click();
  await page.getByLabel('Sample name').fill('Serum A');
  await page.getByRole('button', { name: 'Add sample', exact: true }).click();
  await expect(page.getByLabel('Serum A, position A1')).toBeVisible();
  await saveLayout(page);
  await page.reload();
  await loginAsManager(page);
  await page.locator('#btn-admin-configuration').click();
  await page.getByRole('button', { name: 'Browser freezer' }).click();
  await page.locator('.btn-toggle-shelf').click();
  await page.locator('[id^="btn-toggle-rack-"]').click();
  await page.locator('[id^="btn-toggle-box-"]').click();
  await expect(page.getByLabel('Serum A, position A1')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.locator('#btn-download').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('Browser freezer.json');
  const stream = await download.createReadStream();
  const decoder = new TextDecoder();
  let contents = '';
  for await (const chunk of stream) contents += decoder.decode(chunk, { stream: true });
  contents += decoder.decode();
  const freezer = JSON.parse(contents);
  expect(freezer.shelves[0].racks[0].boxSlots[0].box.name).toBe('Specimens');
  expect(freezer.samples[0].name).toBe('Serum A');
  const downloadPath = await download.path();
  if (!downloadPath) throw new Error('Downloaded layout has no local path');

  await page.locator('#btn-back-to-layouts').click();
  await page.locator('#btn-add-freezer').click();
  let chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#btn-upload').click();
  let chooser = await chooserPromise;
  const invalidMessage = page.waitForEvent('dialog');
  await chooser.setFiles('package.json');
  const invalidDialog = await invalidMessage;
  expect(invalidDialog.message()).toContain('Invalid freezer layout file:');
  await invalidDialog.accept();
  await expect(page.locator('#new-layout-modal')).toBeVisible();

  chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#btn-upload').click();
  chooser = await chooserPromise;
  const malformedMessage = page.waitForEvent('dialog');
  await chooser.setFiles('README.md');
  const malformedDialog = await malformedMessage;
  expect(malformedDialog.message()).toContain('Error reading file:');
  await malformedDialog.accept();

  chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#btn-upload').click();
  chooser = await chooserPromise;
  await chooser.setFiles(downloadPath);
  await expect(page.locator('#layout-name-input')).toHaveValue('Unnamed Freezer');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('freezer-layouts')!).length)).toBe(1);
  await saveLayout(page);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('freezer-layouts')!).length)).toBe(2);
  await page.locator('#btn-back-to-layouts').click();
  await page.locator('#btn-back').click();
  await page.locator('#btn-logout').click();
  await page.locator('#btn-user-mode').click();
  await page.locator('#btn-freezer-layouts').click();
  await page.getByRole('button', { name: 'Unnamed Freezer' }).click();
  await expect(page.locator('#btn-save, #btn-delete, #btn-bulk-fill')).toHaveCount(0);
  await page.locator('.btn-toggle-shelf').click();
  await page.locator('[id^="btn-toggle-rack-"]').click();
  await page.locator('[id^="btn-toggle-box-"]').click();
  await expect(page.getByLabel('Serum A, position A1')).toBeVisible();
  await page.locator('#btn-back-to-layouts').click();
  await page.locator('#btn-back').click();
  await page.locator('#btn-home').click();
  await loginAsManager(page);
  await page.locator('#btn-admin-configuration').click();
  await page.getByRole('button', { name: 'Unnamed Freezer' }).click();
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#btn-delete').click();
  await expect(page.locator('#btn-delete')).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btn-delete').click();
  await expect(page.getByRole('button', { name: 'Unnamed Freezer' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Browser freezer' })).toBeVisible();
});

test('bulk fill updates boxes and samples, handles duplicates, and persists changes', async ({ page }) => {
  await openFixture(page);
  await page.locator('#btn-bulk-fill').click();
  const panel = page.getByRole('region', { name: 'Bulk fill' });
  await expect(panel.getByLabel('A1', { exact: true })).toHaveValue('Box 1');
  await panel.getByLabel('A2', { exact: true }).fill('Box 2');
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#btn-bulk-apply').click();
  await expect(panel.getByLabel('A2', { exact: true })).toHaveValue('Box 2');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('freezer-layouts')!)[0]
    .freezerData.shelves[0].racks[0].boxSlots[1].box)).toBeNull();
  await panel.getByLabel('A2', { exact: true }).fill('New box');
  await page.locator('#btn-bulk-apply').click();
  await page.locator('#btn-bulk-tab-box').click();
  await page.locator('#bulk-box').selectOption({ label: 'New box' });
  await panel.getByLabel('A1', { exact: true }).fill('Sample A');
  await panel.getByLabel('I9', { exact: true }).fill('Sample I');
  await page.locator('#btn-bulk-apply').click();
  await page.reload();
  await loginAsManager(page);
  await page.locator('#btn-admin-configuration').click();
  await page.locator('#layout-layout-1').click();
  await page.locator('#btn-bulk-fill').click();
  await page.locator('#btn-bulk-tab-box').click();
  await page.locator('#bulk-box').selectOption({ label: 'New box' });
  await expect(panel.getByLabel('A1', { exact: true })).toHaveValue('Sample A');
  await expect(panel.getByLabel('I9', { exact: true })).toHaveValue('Sample I');
  await page.locator('#btn-bulk-clear').click();
  await page.locator('#btn-bulk-apply').click();
  await expect(panel.getByLabel('A1', { exact: true })).toHaveValue('');
  await expect(panel.getByLabel('I9', { exact: true })).toHaveValue('');
});

test('manager renames and removes rack, box, sample, and shelf items', async ({ page }) => {
  await openFixture(page);
  await page.locator('#btn-toggle-shelf-layout-1-shelf').click();
  await page.locator('#btn-rename-rack-layout-1-rack-1').click();
  await page.getByLabel('Rack name').fill('Renamed rack');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.locator('#rack-layout-1-rack-1 h4')).toHaveText('Renamed rack');
  await page.locator('#btn-toggle-rack-layout-1-rack-1').click();
  await page.locator('#btn-rename-box-layout-1-box-1').click();
  await page.getByLabel('Box name').fill('Renamed box');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.locator('#btn-toggle-box-layout-1-box-1')).toContainText('Renamed box');
  await page.locator('#btn-toggle-box-layout-1-box-1').click();
  const rename = page.locator('#btn-rename-sample-layout-1-sample');
  const remove = page.locator('#btn-remove-sample-layout-1-position-1');
  const renameBounds = await rename.boundingBox();
  const removeBounds = await remove.boundingBox();
  expect(renameBounds).not.toBeNull();
  expect(removeBounds).not.toBeNull();
  expect(renameBounds!.x + renameBounds!.width).toBeLessThanOrEqual(removeBounds!.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.locator('#btn-rename-sample-layout-1-sample').click();
  await page.getByLabel('Sample name').fill('Renamed serum');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByLabel('Renamed serum, position A1')).toBeVisible();
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#btn-remove-sample-layout-1-position-1').click();
  await expect(page.getByLabel('Renamed serum, position A1')).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btn-remove-sample-layout-1-position-1').click();
  await expect(page.getByRole('button', { name: 'Add sample at A1' })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btn-remove-box-1-1').click();
  await expect(page.getByRole('button', { name: 'Add box at row 1, column 1' })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btn-remove-rack-0-0').click();
  await expect(page.locator('#rack-layout-1-rack-1')).toHaveCount(0);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btn-remove-shelf-0').click();
  await expect(page.getByText('No shelves in this freezer.')).toBeVisible();
  await saveLayout(page);
  await page.reload();
  await loginAsManager(page);
  await page.locator('#btn-admin-configuration').click();
  await page.locator('#layout-layout-1').click();
  await expect(page.getByText('No shelves in this freezer.')).toBeVisible();
});

for (const role of ['student', 'manager'] as const) {
test(`both PDF options generate the expected printed pages and clean up for ${role}`, async ({ page }) => {
  const layout = makeLayout();
  const secondRack = layout.freezerData.shelves[0]!.racks.pop()!;
  layout.freezerData.shelves.push({ id: 'shelf-2', name: 'Second shelf', racks: [secondRack] });
  await page.addInitScript(() => { window.print = () => document.body.setAttribute('data-print-called', 'yes'); });
  await page.goto('/');
  await page.evaluate(layout => localStorage.setItem('freezer-layouts', JSON.stringify([layout])), layout);
  await page.reload();
  if (role === 'manager') {
    await loginAsManager(page);
    await page.locator('#btn-admin-configuration').click();
  } else {
    await page.locator('#btn-user-mode').click();
    await page.locator('#btn-freezer-layouts').click();
  }
  await page.locator('#layout-layout-1').click();
  for (const [option, expectedPages] of [['current', 1], ['shelf-pages', 2]] as const) {
    await page.locator('#btn-export-pdf').click();
    const dialog = page.locator('dialog');
    await dialog.locator(`input[value="${option}"]`).check();
    await dialog.getByRole('button', { name: 'Export', exact: true }).click();
    await expect(page.locator('body')).toHaveAttribute('data-print-called', 'yes');
    await page.evaluate(() => document.body.removeAttribute('data-print-called'));
    const root = page.locator('#print-root');
    await expect(root).toContainText('Top shelf');
    await expect(root).toContainText('Second shelf');
    await expect(root.locator('button, .box-grid')).toHaveCount(0);
    if (option === 'shelf-pages') await expect(root.locator('.export-page')).toHaveCount(2);
    const pdf = await page.pdf({ format: 'A4', landscape: true, printBackground: true });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length).toBe(expectedPages);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(root).toHaveCount(0);
  }
  await page.locator('#btn-export-pdf').click();
  await expect(page.locator('dialog input[value="shelf-pages"]')).toBeChecked();
  await page.locator('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#print-root')).toHaveCount(0);
});
}
