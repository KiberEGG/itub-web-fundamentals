import { test } from 'node:test';
import { By, until, assert, inBrowser, visible, click, textIs, openNewTab, WAIT } from '../lib/support.js';

const BASE = 'https://the-internet.herokuapp.com';
const timeout = 150000;

async function login(driver, username, password) {
  await driver.get(BASE + '/login');
  await (await visible(driver, By.id('username'))).sendKeys(username);
  await (await visible(driver, By.id('password'))).sendKeys(password);
  await click(driver, By.css('button[type="submit"]'));
}

test('2. Heroku: успешная авторизация', { timeout }, async () => {
  await inBrowser('02-login-success', async driver => {
    await login(driver, 'tomsmith', 'SuperSecretPassword!');
    const flash = await visible(driver, By.id('flash'));
    assert.match(await flash.getText(), /You logged into a secure area!/);
    assert.match(await driver.getCurrentUrl(), /\/secure$/);
    await visible(driver, By.linkText('Logout'));
  });
});

for (const [label, username, password, expected] of [
  ['неверный логин', 'wrong-user', 'SuperSecretPassword!', 'Your username is invalid!'],
  ['неверный пароль', 'tomsmith', 'WrongPassword!', 'Your password is invalid!']
]) {
  test('2. Heroku: ' + label, { timeout }, async () => {
    await inBrowser('02-login-' + (username === 'tomsmith' ? 'password' : 'username'), async driver => {
      await login(driver, username, password);
      const flash = await visible(driver, By.id('flash'));
      assert.ok((await flash.getText()).includes(expected));
      assert.match(await driver.getCurrentUrl(), /\/login$/);
      assert.match(await flash.getAttribute('class'), /error/);
    });
  });
}

test('3. Heroku: переключение на новую вкладку и возврат', { timeout }, async () => {
  await inBrowser('03-windows', async driver => {
    await driver.get(BASE + '/windows');
    await textIs(driver, By.css('h3'), 'Opening a new window');
    const original = await openNewTab(driver, () => click(driver, By.linkText('Click Here')));
    await textIs(driver, By.css('h3'), 'New Window');
    assert.match(await driver.getCurrentUrl(), /\/windows\/new$/);
    await driver.close();
    await driver.switchTo().window(original);
    await textIs(driver, By.css('h3'), 'Opening a new window');
    assert.equal(await driver.getWindowHandle(), original);
    assert.equal((await driver.getAllWindowHandles()).length, 1);
  });
});

test('4. Heroku: Alert, Confirm, Prompt', { timeout }, async () => {
  await inBrowser('04-alerts', async driver => {
    await driver.get(BASE + '/javascript_alerts');
    const result = By.id('result');
    await click(driver, By.xpath("//button[normalize-space()='Click for JS Alert']"));
    let alert = await driver.wait(until.alertIsPresent(), WAIT);
    assert.equal(await alert.getText(), 'I am a JS Alert');
    await alert.accept();
    await textIs(driver, result, 'You successfully clicked an alert');

    await click(driver, By.xpath("//button[normalize-space()='Click for JS Confirm']"));
    alert = await driver.wait(until.alertIsPresent(), WAIT);
    assert.equal(await alert.getText(), 'I am a JS Confirm');
    await alert.accept();
    await textIs(driver, result, 'You clicked: Ok');

    // Дополнительная проверка альтернативной ветви Confirm.
    await click(driver, By.xpath("//button[normalize-space()='Click for JS Confirm']"));
    alert = await driver.wait(until.alertIsPresent(), WAIT);
    await alert.dismiss();
    await textIs(driver, result, 'You clicked: Cancel');

    await click(driver, By.xpath("//button[normalize-space()='Click for JS Prompt']"));
    alert = await driver.wait(until.alertIsPresent(), WAIT);
    assert.equal(await alert.getText(), 'I am a JS prompt');
    await alert.sendKeys('Selenium test');
    await alert.accept();
    await textIs(driver, result, 'You entered: Selenium test');
  });
});

for (const n of [1, 2]) {
  test('5. Heroku: динамический элемент, пример ' + n, { timeout }, async () => {
    await inBrowser('05-dynamic-' + n, async driver => {
      await driver.get(BASE + '/dynamic_loading');
      await click(driver, By.partialLinkText('Example ' + n + ':'));
      await click(driver, By.css('#start button'));
      const finish = await driver.wait(until.elementLocated(By.css('#finish h4')), WAIT);
      await driver.wait(until.elementIsVisible(finish), WAIT);
      await driver.wait(until.elementTextIs(finish, 'Hello World!'), WAIT);
      assert.equal(await finish.getText(), 'Hello World!');
    });
  });
}
