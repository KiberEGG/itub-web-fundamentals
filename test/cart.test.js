import { test } from 'node:test';
import { By, until, assert, inBrowser, click, visible, textIs, WAIT } from '../lib/support.js';

test('7. Demoblaze: Laptops, Next, MacBook air, добавление в корзину', { timeout: 180000 }, async () => {
  await inBrowser('07-cart', async driver => {
    await driver.get('https://www.demoblaze.com/');
    await click(driver, By.linkText('Laptops'));
    // Ожидаем завершения именно загрузки категории, а не случайные прежние карточки.
    await visible(driver, By.linkText('Sony vaio i5'));
    const next = await visible(driver, By.id('next2'));
    await next.click();

    const macbook = await visible(driver, By.linkText('MacBook air'));
    const card = await macbook.findElement(By.xpath('./ancestor::div[contains(@class,"card-block")]'));
    assert.equal((await card.findElement(By.css('h5')).getText()).trim(), '$700');
    await macbook.click();
    await textIs(driver, By.css('.name'), 'MacBook air');
    const price = await visible(driver, By.css('.price-container'));
    assert.match(await price.getText(), /^\$700\b/);
    await click(driver, By.linkText('Add to cart'));
    const alert = await driver.wait(until.alertIsPresent(), WAIT);
    assert.equal(await alert.getText(), 'Product added');
    await alert.accept();
    // После закрытия alert снова доступна карточка товара.
    await textIs(driver, By.css('.name'), 'MacBook air');
  });
});
