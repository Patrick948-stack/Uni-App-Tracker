import { expect, test } from '@playwright/test';
import { seedApp } from './helpers';

test('validate, cancel and restore a sanitized backup', async ({ page }) => {
  await seedApp(page);
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('uah:v2')!).state);
  const data = await read();
  const upload = (json: unknown) => page.locator('header input[type=file]').setInputFiles({
    name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)),
  });
  await upload({});
  await expect(page.getByText(/Import failed/)).toBeVisible();
  expect(await read()).toEqual(data);
  const copy = structuredClone(data);
  copy.universities[0].name = 'Restored School';
  copy.essays = [{id:'new', universityId:copy.universities[0].id, title:'Demo', prompt:'',
    wordLimit:0, status:'Draft', lastEdited:'', bodyHtml:'<b style="display:none">Hello</b><img src="x">' }];
  page.once('dialog', d => d.dismiss());
  await Promise.all([page.waitForEvent('dialog'), upload(copy)]);
  expect(await read()).toEqual(data);
  page.once('dialog', d => d.accept());
  await upload(copy);
  await expect(page.getByText('Import complete.')).toBeVisible();
  await page.reload();
  expect((await read()).universities[0].name).toBe('Restored School');
  expect((await read()).essays[0].bodyHtml).toBe('<b>Hello</b>');
});
