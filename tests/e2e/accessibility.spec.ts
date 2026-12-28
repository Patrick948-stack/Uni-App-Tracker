import {expect,test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {seedApp} from './helpers';

test('major screens meet automated WCAG A and AA checks', async ({page}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  const scan = async (screen:string) => {
    const {violations} = await new AxeBuilder({page})
      .withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    for (const issue of violations)
      errors.push(screen+' '+issue.id+' '+issue.nodes[0].target.join(' ')+' '+issue.nodes[0].failureSummary);
  };
  await page.goto('/');
  await page.getByLabel('Workspace name').waitFor();
  await scan('Unlock');
  await seedApp(page);
  for(const name of ['Dashboard','Universities','Guided Research','Tasks','Essays','Tracking','Planner','Backup']){
    await page.getByRole('link',{name,exact:true}).click();
    await page.locator('main h1').waitFor();
    await scan(name);
  }
  await page.getByLabel('Toggle light/night mode').click();
  await page.getByRole('link',{name:'Planner'}).click();
  await page.getByText('Dated items (3)').waitFor();
  await scan('Dark planner');
  expect(errors).toEqual([]);
});
