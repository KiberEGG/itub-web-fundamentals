import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { By, assert, inBrowser, visible, textIs, click, rgb, WAIT } from '../lib/support.js';

const count = By.css('header p span');
const allDone = 'All tasks completed! Great work!';
const rows = By.css('ul li.todo-item');

async function checkRemaining(driver, remaining, total) {
  await textIs(driver, count, `You have ${remaining} of ${total} tasks remaining.`);
}

async function checkCompleted(driver) {
  const status = await textIs(driver, count, allDone);
  const [r, g, b] = rgb(await status.getCssValue('color'));
  assert.ok(g > r && g > b, 'Сообщение о завершении должно быть зелёным');
}

async function checkStrike(driver, name, checked) {
  const box = await visible(driver, By.name(name));
  const label = await visible(driver, By.css(`li:has(input[name="${name}"]) > span`));
  await driver.wait(async () => {
    const decoration = await label.getCssValue('text-decoration-line');
    return (decoration.includes('line-through') === checked) && (await box.isSelected() === checked);
  }, WAIT, 'Неверное состояние элемента ' + name);
  return box;
}

test('1. To-Do: завершение пяти задач, добавление шестой и завершение', { timeout: 180000 }, async () => {
  await inBrowser('01-todo', async driver => {
    await driver.get(pathToFileURL(resolve('fixtures/sample-to-do-app.html')).href);
    await textIs(driver, By.css('h1'), 'Sample To-Do App');
    await checkRemaining(driver, 5, 5);
    assert.equal((await driver.findElements(rows)).length, 5);
    for (let i = 1; i <= 5; i++) {
      const box = await checkStrike(driver, 'li' + i, false);
      await box.click();
      await checkStrike(driver, 'li' + i, true);
      if (i < 5) await checkRemaining(driver, 5 - i, 5);
      else await checkCompleted(driver);
    }
    const task = 'Prepare Selenium lab';
    await (await visible(driver, By.id('sampletodotext'))).sendKeys(task);
    await click(driver, By.id('addbutton'));
    await textIs(driver, By.css('li:has(input[name="li6"]) > span'), task);
    assert.equal((await driver.findElements(rows)).length, 6);
    const newBox = await checkStrike(driver, 'li6', false);
    await checkRemaining(driver, 1, 6);
    await newBox.click();
    await checkStrike(driver, 'li6', true);
    await checkCompleted(driver);
  });
});
