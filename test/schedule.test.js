import { test } from 'node:test';
import { error } from 'selenium-webdriver';
import { By, until, assert, inBrowser, visible, click, openNewTab, WAIT } from '../lib/support.js';

const GROUP = process.env.POLYTECH_GROUP || '251-672';

async function closePromo(driver) {
  // На актуальной главной странице есть необязательное окно с рекламой MAX.
  // Закрываем его штатной кнопкой, не изменяя DOM и не обходя проверки сайта.
  let close;
  try {
    close = await visible(driver, By.id('mp-max-popup-close'), 5000);
  } catch (e) {
    if (!(e instanceof error.TimeoutError)) throw e;
    return;
  }
  await close.click();
  const overlay = await driver.findElement(By.id('mp-max-popup-overlay'));
  await driver.wait(until.elementIsNotVisible(overlay), WAIT);
}

test('6. Политех: поиск группы и цветовое выделение текущего дня', { timeout: 240000 }, async () => {
  await inBrowser('06-schedule', async driver => {
    await driver.get('https://mospolytech.ru/');
    await closePromo(driver);
    // На главной есть видимая ссылка на раздел расписаний.
    const nav = By.css('a.user-nav__item-link[href="/obuchauschimsya/raspisaniya/"]');
    try {
      await click(driver, nav);
    } catch (e) {
      if (!(e instanceof error.ElementClickInterceptedError)) throw e;
      await closePromo(driver);
      await click(driver, nav);
    }
    await driver.wait(until.urlContains('/obuchauschimsya/raspisaniya/'), WAIT);
    console.log('Политех: раздел расписаний открыт');

    const scheduleLink = By.xpath("//a[@href='https://rasp.dmami.ru/' and normalize-space(.)='Смотрите на сайте']");
    const original = await openNewTab(driver, () => click(driver, scheduleLink));
    await driver.wait(until.urlContains('rasp.dmami.ru'), WAIT);
    console.log('Политех: открыта новая вкладка расписания');
    const input = await visible(driver, By.css('input.groups:not(.input-dpo)'), 60000);
    await input.clear();
    await input.sendKeys(GROUP);
    console.log('Политех: введена группа ' + GROUP);
    const found = By.css('.found-groups .group');
    const exact = await driver.wait(async () => {
      const shown = [];
      for (const element of await driver.findElements(found)) {
        if (await element.isDisplayed()) shown.push(element);
      }
      if (shown.length === 1 && (await shown[0].getText()).trim() === GROUP) return shown[0];
      return false;
    }, 60000, 'В результатах должна отображаться только группа ' + GROUP);
    assert.equal((await exact.getText()).trim(), GROUP);
    await exact.click();
    console.log('Политех: найдена единственная группа');

    await driver.wait(until.titleIs('Расписание ' + GROUP), WAIT);
    await visible(driver, By.css('.schedule .schedule-day'), 60000);
    assert.equal(await input.getAttribute('value'), GROUP);
    const today = await visible(driver, By.css('.schedule .schedule-day_today'), WAIT);
    const dayTitle = await today.findElement(By.css('.schedule-day__title'));
    const weekday = await driver.executeScript('return new Date().getDay()');
    const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
    assert.ok((await dayTitle.getText()).startsWith(days[weekday]), 'Выделен не текущий день недели');

    // Сравниваем вычисленные цвета выделенного и обычного дня (не только CSS-класс).
    const other = await visible(driver, By.css('.schedule .schedule-day:not(.schedule-day_today)'));
    const otherTitle = await other.findElement(By.css('.schedule-day__title'));
    const colors = async element => Promise.all(['color','background-color','border-top-color','border-left-color','border-bottom-color','border-right-color'].map(property => element.getCssValue(property)));
    const todayColors = [...await colors(today), ...await colors(dayTitle)];
    const otherColors = [...await colors(other), ...await colors(otherTitle)];
    assert.notDeepEqual(todayColors, otherColors, 'Цвет текущего дня не отличается от обычного');
    await driver.close();
    await driver.switchTo().window(original);
  }, { pageLoadStrategy: 'none' });
});
