// Optional authoring dependency; the deployed site has no package dependencies.
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.env.HUB_BASE_URL || 'http://127.0.0.1:8001/personal-hub/';
const sample = '<!doctype html><html><head><meta charset="UTF-8"></head><body style="margin:0;background:#163425;color:white"><main id="menu"><h1>游戏测试画面</h1><button id="touch" onclick="this.textContent=\'已响应操作\'">开始试玩</button></main></body></html>';
const gameURL = /https:\/\/dedenclichking\.github\.io\/(RivalTide|Tidebound)-pages\/.*/;

async function check(engine, mobile) {
  const browser = await engine.launch(engine === chromium ? {
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  } : { headless: true });
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  });
  await context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true }));
  await context.route(gameURL, route => route.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: sample }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base);
  assert.equal(await page.locator('[data-install-banner]').isHidden(), true);
  const manifest = await (await context.request.get(base + 'manifest.webmanifest')).json();
  assert.equal(manifest.display, 'standalone');
  assert.equal(new URL(manifest.scope, base).pathname, new URL(base).pathname);
  for (const icon of manifest.icons) assert.equal((await context.request.get(new URL(icon.src, base).href)).status(), 200);
  for (const [index, game] of ['rivaltide', 'tidebound'].entries()) {
    await page.locator(`[data-select-slide="${index}"]`).click();
    const link = page.locator(`[data-slide="${index}"] .button-primary`);
    assert.equal(await link.getAttribute('target'), null);
    await link.click();
    await page.locator('#enter-game:enabled').waitFor();
    assert.equal(new URL(page.url()).pathname, new URL('play.html', base).pathname);
    assert.equal(new URL(page.url()).searchParams.get('game'), game);
    assert.equal(context.pages().length, 1);
    await page.locator('#enter-game').click();
    assert.equal(await page.locator('body').evaluate(b => b.classList.contains('immersive')), true);
    assert.equal(await page.locator('.hall-toolbar').isHidden(), true);
    const input = page.frameLocator('#game-frame').getByRole('button', { name: '开始试玩' });
    if (mobile) await input.tap(); else await input.click();
    assert.equal(await page.frameLocator('#game-frame').getByRole('button', { name: '已响应操作' }).count(), 1);
    for (const viewport of mobile ? [{ width: 390, height: 844 }, { width: 844, height: 390 }] : [{ width: 1440, height: 1000 }]) {
      await page.setViewportSize(viewport);
      const bounds = await page.locator('#game-frame').boundingBox();
      assert.ok(Math.abs(bounds.height - viewport.height) < 1, 'game fills the viewport without the hall toolbar');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.locator('#show-toolbar').click();
    assert.equal(await page.locator('.hall-toolbar').isVisible(), true);
    await page.locator('#return-link').click();
    assert.equal(await page.locator('#leave-dialog').evaluate(d => d.open), true);
    await page.locator('#keep-playing').click();
    assert.equal(await page.locator('#leave-dialog').evaluate(d => d.open), false);
    await page.locator('#return-link').click();
    await page.locator('#confirm-return').click();
    await page.waitForURL(url => !url.pathname.endsWith('play.html'));
    assert.ok(new URL(page.url()).pathname.startsWith(new URL(base).pathname));
    assert.equal(page.frames().length, 1);
  }
  await page.goto(base + 'play.html?game=__proto__');
  assert.equal(await page.locator('#game-choices').isVisible(), true);
  assert.equal(await page.locator('#game-frame').getAttribute('src'), null);
  await page.goto(base + 'play.html?game=https://example.com');
  assert.equal(await page.locator('#game-frame').getAttribute('src'), null);
  assert.deepEqual(errors, []);
  console.log(`PASS ${engine.name()} ${mobile ? 'iPhone 触控视口' : '桌面'}: manifest、图标、同窗口厅内路由、两款游戏框架交互、横竖屏、收起展开、返回确认、无弹出标签、非法参数。`);
  await browser.close();
}

async function failuresAndCache() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(base);
  assert.equal(await page.locator('[data-install-banner]').isVisible(), true);
  await page.locator('[data-install]').first().click();
  assert.equal(await page.locator('#install-title').isVisible(), true);
  await page.locator('[data-install-close]').click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cached = await page.evaluate(async () => {
    const cache = await caches.open('personal-hub-shell-v1');
    return (await cache.keys()).map(r => r.url);
  });
  assert.ok(cached.some(url => url.endsWith('/play.html')));
  assert.ok(!cached.some(url => url.endsWith('.mp4') || /RivalTide-pages|Tidebound-pages/.test(url)));
  await context.setOffline(true);
  await page.goto(base + 'play.html?game=rivaltide');
  assert.match(await page.locator('#load-status').innerText(), /离线/);
  assert.equal(await page.locator('#retry-game').isVisible(), true);
  assert.equal(await page.locator('#game-frame').getAttribute('src'), null);
  await context.setOffline(false);
  let broken = true;
  await context.route(gameURL, route => route.fulfill({ status: broken ? 404 : 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: broken ? '<title>404 Page not found</title>' : sample }));
  await page.locator('#retry-game').click();
  await page.waitForFunction(() => !document.querySelector('#retry-game').hidden);
  assert.match(await page.locator('#load-status').innerText(), /不可用|没有加载成功/);
  broken = false;
  await page.locator('#retry-game').click();
  await page.locator('#enter-game:enabled').waitFor();
  assert.equal(await page.locator('#retry-game').isHidden(), true);
  assert.match(await page.locator('#direct-game').getAttribute('href'), /^https:\/\/dedenclichking.github.io\/RivalTide-pages\/$/);
  console.log('PASS: 安装说明、仅缓存厅内资源、断网回退、404 提示、重试恢复、明确的直达备用入口。');
  await browser.close();
}

(async () => {
  await check(chromium, false);
  await check(webkit, true);
  await failuresAndCache();
})().catch(error => { console.error(error); process.exit(1); });
