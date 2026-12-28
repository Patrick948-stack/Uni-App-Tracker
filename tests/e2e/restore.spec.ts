import { expect, test } from '@playwright/test';
import { seedApp, login, pass } from './helpers';

test('validate, cancel, sanitize and restore a backup', async ({ page }) => {
  await seedApp(page);
  await page.getByRole('link',{name:'Backup'}).click();
  const upload = (json: unknown) => page.locator('input[type=file]').setInputFiles({
    name:'backup.json', mimeType:'application/json', buffer: Buffer.from(JSON.stringify(json)),
  });
  await upload({});
  await expect(page.getByText(/Import failed/)).toBeVisible();
  const copy = {meta:{version:2,createdAt:'',theme:'light',focusSchoolId:null,autoSnapshot:false},
    universities:[],tasks:[],storyVault:[],reusableBlocks:[],snapshots:[],dailySnapshots:[],
    essays:[{id:'new', universityId:'', title:'Restored draft', prompt:'',
    wordLimit:0, status:'Draft', lastEdited:'', bodyHtml:'<b style="display:none">Hello</b><img src="x">' }]};
  page.once('dialog', d => d.dismiss());
  await Promise.all([page.waitForEvent('dialog'), upload(copy)]);
  await page.getByRole('link',{name:'Dashboard'}).click();
  await expect(page.getByText('Example University').first()).toBeVisible();
  await page.getByRole('link',{name:'Backup'}).click();
  page.once('dialog', d => d.accept());
  await upload(copy);
  await expect(page.getByText('Import complete.')).toBeVisible();
  await page.getByRole('button',{name:'Lock',exact:true}).click();
  await login(page);
  await page.getByRole('link',{name:'Essays'}).click();
  await expect(page.locator('#richEditor')).toHaveJSProperty('innerHTML','<b>Hello</b>');
});

test('independent encrypted drafts survive lock and backup transfer', async ({page,context}) => {
  const other = await context.newPage();
  await Promise.all([seedApp(page),seedApp(other,'second')]);
  for (const tab of [page,other]) {
    await tab.getByRole('link',{name:'Essays'}).click();
    await tab.locator('#richEditor').fill(tab === page ? 'Private hedgehog' : 'Other otter');
  }
  await page.getByRole('button',{name:'Lock',exact:true}).click();
  await expect(page.locator('#password')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/hedgehog|otter/);
  await login(page,'student',false,'incorrect-password');
  await expect(page.getByRole('alert')).toBeVisible();
  await login(page);
  await expect(page.locator('#richEditor')).toHaveText('Private hedgehog');
  await expect(other.locator('#richEditor')).toHaveText('Other otter');
  await page.getByRole('link',{name:'Backup'}).click();
  const download = page.waitForEvent('download');
  await page.getByText('Download encrypted backup').click();
  const file = await (await download).path();
  const third = await context.newPage();
  await third.goto('/');
  await login(third);
  await expect(third.getByRole('alert')).toContainText('another tab');
  await third.getByLabel('Workspace action').selectOption('restore');
  await third.locator('input[type=file]').setInputFiles(file);
  await login(third,'copy',false,pass);
  await third.getByRole('link',{name:'Essays'}).click();
  await expect(third.locator('#richEditor')).toHaveText('Private hedgehog');
});
