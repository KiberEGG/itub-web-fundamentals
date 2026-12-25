import { Builder, By, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export { By, until, assert };
export const WAIT = Number(process.env.WAIT_MS || 20000);

export async function makeDriver({ pageLoadStrategy = 'eager' } = {}) {
  const options = new chrome.Options()
    .addArguments('--window-size=1440,1000')
    .setPageLoadStrategy(pageLoadStrategy);
  if (process.env.HEADLESS !== '0') options.addArguments('--headless=new');
  if (process.env.CHROME_BINARY) options.setChromeBinaryPath(process.env.CHROME_BINARY);
  if (process.env.CHROME_NO_SANDBOX === '1') options.addArguments('--no-sandbox', '--disable-dev-shm-usage');
  if (process.env.CHROME_PROXY) options.addArguments('--proxy-server=' + process.env.CHROME_PROXY);
  if (process.env.CHROME_ACCEPT_INSECURE_CERTS === '1') options.setAcceptInsecureCerts(true);

  let builder = new Builder().forBrowser('chrome').setChromeOptions(options);
  if (process.env.WEBDRIVER_URL) builder = builder.usingServer(process.env.WEBDRIVER_URL);
  else if (process.env.CHROMEDRIVER) builder = builder.setChromeService(new chrome.ServiceBuilder(process.env.CHROMEDRIVER));
  const driver = await builder.build();
  await driver.manage().setTimeouts({ implicit: 0, pageLoad: 60000, script: 15000 });
  return driver;
}

// Каждому сценарию выделяется отдельная браузерная сессия.
export async function inBrowser(name, scenario, options) {
  const driver = await makeDriver(options);
  try {
    await scenario(driver);
  } catch (error) {
    // Скриншот помогает локализовать реальное отличие от ожидаемого результата.
    try {
      await mkdir('artifacts', { recursive: true });
      await writeFile(resolve('artifacts', name + '.png'), await driver.takeScreenshot(), 'base64');
    } catch { /* Сохраняем исходную ошибку, в том числе при открытом alert. */ }
    throw error;
  } finally {
    await driver.quit();
  }
}

export async function visible(driver, locator, timeout = WAIT) {
  const element = await driver.wait(until.elementLocated(locator), timeout);
  await driver.wait(until.elementIsVisible(element), timeout);
  return element;
}

export async function textIs(driver, locator, expected, timeout = WAIT) {
  return driver.wait(async () => {
    const elements = await driver.findElements(locator);
    for (const element of elements) {
      if (await element.isDisplayed() && (await element.getText()).trim() === expected) return element;
    }
    return false;
  }, timeout, 'Не появился ожидаемый текст: ' + expected);
}

export async function click(driver, locator) {
  const element = await visible(driver, locator);
  await driver.wait(until.elementIsEnabled(element), WAIT);
  await element.click();
  return element;
}

export async function openNewTab(driver, action) {
  const before = await driver.getAllWindowHandles();
  const original = await driver.getWindowHandle();
  await action();
  const newHandle = await driver.wait(async () => {
    const handles = await driver.getAllWindowHandles();
    return handles.find(handle => !before.includes(handle)) || false;
  }, WAIT, 'Новая вкладка не открылась');
  assert.notEqual(newHandle, original);
  await driver.switchTo().window(newHandle);
  return original;
}

// Проверяем не название CSS-класса, а вычисленный браузером цвет.
export function rgb(value) {
  const match = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  assert.ok(match, 'Ожидался RGB-цвет, получено: ' + value);
  return match.slice(1, 4).map(Number);
}
