// Optional authoring dependency: playwright (with its FFmpeg recorder installed).
// PLAYWRIGHT_MODULE may point to an existing installation outside the project.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..');
const output = process.env.TOUR_WORK_DIR || '/tmp/personal-hub-tour';
fs.mkdirSync(output, { recursive: true });

async function record() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: output, size: { width: 1920, height: 1080 } },
  });
  // This graphics package exists only in the recording context; site files are untouched.
  await context.addInitScript(() => {
    window.tourCaption = (chapter, title, text, color = '#afeac1') => {
      let layer = document.getElementById('tour-graphics');
      if (!layer) {
        layer = document.createElement('div');
        layer.id = 'tour-graphics';
        layer.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;';
        layer.innerHTML = '<div id="tour-chapter"></div><div id="tour-bottom"><div id="tour-title"></div><div id="tour-copy"></div><div id="tour-brand">DEDENC LAB / PLAY SOMETHING NEW</div></div><div id="tour-cursor"></div>';
        const style = document.createElement('style');
        style.textContent = '#tour-chapter{position:absolute;top:24px;left:50%;transform:translateX(-50%);padding:9px 20px;border:1px solid #ffffff33;border-radius:30px;background:#0b1516db;color:#e8f2e9;font:12px/1.5 monospace;letter-spacing:3px;backdrop-filter:blur(15px)}#tour-bottom{position:absolute;bottom:0;left:0;right:0;padding:34px 76px 33px;background:linear-gradient(transparent,#091310f5 35%);color:#fff}#tour-title{font-size:32px;font-weight:650;letter-spacing:2px;padding-left:17px;border-left:4px solid var(--tour-color);line-height:1.4}#tour-copy{font-size:19px;letter-spacing:1px;color:#d4dfd6;margin:10px 0 0 21px;line-height:1.7}#tour-brand{position:absolute;right:62px;bottom:42px;color:#a3b6a8;font:10px monospace;letter-spacing:2px}#tour-cursor{position:absolute;width:20px;height:20px;left:-100px;border-radius:50%;background:#fff5;border:2px solid #fff;box-shadow:0 0 0 6px #fff1;transform:translate(-50%,-50%)}';
        layer.append(style);
        document.documentElement.append(layer);
        document.addEventListener('pointermove', e => {
          const cursor = document.getElementById('tour-cursor');
          cursor.style.left = e.clientX + 'px'; cursor.style.top = e.clientY + 'px';
        });
        document.addEventListener('pointerdown', () => {
          const cursor = document.getElementById('tour-cursor');
          cursor.animate([{boxShadow:'0 0 0 0px #afeac1bb'},{boxShadow:'0 0 0 28px #afeac100'}],{duration:650});
        });
      }
      layer.style.setProperty('--tour-color', color);
      document.getElementById('tour-chapter').textContent = chapter;
      document.getElementById('tour-title').textContent = title;
      document.getElementById('tour-copy').textContent = text;
    };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  const epoch = Date.now();
  const shots = [];
  const seconds = () => (Date.now() - epoch) / 1000;
  const hold = ms => page.waitForTimeout(ms);
  const caption = (chapter, title, text, color) => page.evaluate(args => window.tourCaption(...args), [chapter, title, text, color]);
  async function shot(name, action) {
    const start = seconds();
    await action();
    shots.push({ name, start, end: seconds() });
    fs.writeFileSync(path.join(output, 'shots.json'), JSON.stringify(shots, null, 2));
    console.log('Recorded:', name);
  }
  async function click(locator) {
    const box = await locator.boundingBox();
    if (box) { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 24 }); await hold(300); }
    await locator.click();
  }
  const home = pathToFileURL(path.join(root, 'index.html')).href;
  await page.goto(home);
  await page.evaluate(async () => {
    document.querySelectorAll('img').forEach(i => i.loading = 'eager');
    await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
  });
  await page.locator('#carousel-pause').click();
  await shot('01-discover', async () => {
    await caption('01 / THE GAME NOOK', '把灵感，玩成一个世界。', '欢迎来到洛北有雨的游戏小窝。两款全新作品，现在出发。');
    await hold(5300);
  });
  await shot('02-spotlight', async () => {
    await caption('01 / THE GAME NOOK', '热血球场，或是一片星海。', '新品轮播、实机截图与宣传片，先找到让你心动的那个世界。');
    await click(page.locator('[data-select-slide="1"]')); await hold(2000);
    await click(page.locator('[data-select-slide="0"]')); await hold(2000);
  });
  await shot('03-enter-rival', async () => {
    await caption('02 / RIVAL TIDE', '第一站，港湾杯。', '点击「即刻开球」，从游戏小窝直达你的主场。', '#f1ce73');
    const link = page.locator('[data-slide="0"] .button-primary');
    await link.evaluate(a => a.removeAttribute('target'));
    await hold(1000); await click(link);
  });
  await page.locator('[data-cmd="choose"]').waitFor(); await hold(2200);
  await shot('04-rival-title', async () => {
    await caption('02 / RIVAL TIDE', '港湾杯 · 让热爱，上场。', '11 对 11 的足球比赛，键盘、触控和手柄都能加入。', '#f1ce73');
    await hold(3600); await click(page.locator('[data-cmd="choose"]')); await hold(700);
  });
  await shot('05-rival-clubs', async () => {
    await caption('02 / RIVAL TIDE', '你的主队，由你决定。', '36 支俱乐部自由选择，电脑从其他球队中随机匹配对手。', '#f1ce73');
    await hold(1800); await click(page.locator('[data-cmd="pick:MCI"]')); await hold(2200);
    await click(page.locator('#matchPreview [data-cmd="squad"]')); await hold(500);
  });
  await shot('06-rival-lineup', async () => {
    await caption('02 / RIVAL TIDE', '排出你的理想首发。', '查看中文球员名单与能力面板，调整阵型，安排首发和替补。', '#f1ce73');
    await hold(5000); await click(page.locator('[data-cmd="back"]').first());
    await click(page.locator('[data-cmd="start"]').first());
  });
  await page.locator('#field').waitFor({ state: 'visible' }); await hold(1800);
  await shot('07-rival-match', async () => {
    await caption('02 / RIVAL TIDE', '从一脚妙传，到一次突破。', '移动、冲刺、短传与蓄力射门，把每一次触球变成机会。', '#f1ce73');
    await page.keyboard.down('ArrowRight'); await hold(1500);
    await page.keyboard.down('Shift'); await hold(900); await page.keyboard.up('Shift');
    await page.keyboard.up('ArrowRight'); await page.keyboard.press('j'); await hold(1800);
    await page.keyboard.down('ArrowUp'); await hold(700); await page.keyboard.up('ArrowUp');
    await page.keyboard.down('k'); await hold(650); await page.keyboard.up('k'); await hold(2000);
    await page.screenshot({ path: path.join(output, 'rival-gameplay.png') });
  });
  await page.goto(home); await hold(600);
  await page.locator('#carousel-pause').click();
  await page.locator('[data-select-slide="1"]').click();
  await shot('08-enter-tide', async () => {
    await caption('03 / TIDEBOUND', '换一片世界，去远方送一封信。', '第二站，澜息。点击「即刻启程」，走进猫咪信使的像素冒险。');
    await hold(2200);
    const link = page.locator('[data-slide="1"] .button-primary');
    await link.evaluate(a => a.removeAttribute('target')); await click(link);
  });
  await page.getByRole('button', { name: '开始航行', exact: true }).waitFor(); await hold(1500);
  await shot('09-tide-title', async () => {
    await caption('03 / TIDEBOUND', '澜息 · 一封没有地址的信。', '做一只披着红围巾的猫咪信使，跟着潮汐，寻找回家的路。');
    await hold(3800); await click(page.getByRole('button', { name: '开始航行', exact: true })); await hold(1300);
  });
  await shot('10-tide-story', async () => {
    await caption('03 / TIDEBOUND', '在战斗之外，也有值得停留的故事。', '从邮局门口的两下灯火开始，阿汐背起邮包，踏上旅程。');
    await click(page.getByRole('button', { name: '跳过序章', exact: true })); await hold(2500);
    await click(page.locator('[data-do="say0"]')); await hold(1200);
    await click(page.getByRole('button', { name: '沿海岸出发', exact: true })); await hold(600);
  });
  console.log('Tide departure UI:', (await page.locator('body').innerText()).slice(0,1800));
  await page.screenshot({path:path.join(output,'tide-departure.png')});
  // Preserve the real choice screen before proceeding into the first level.
  await shot('11-tide-build', async () => {
    await caption('03 / TIDEBOUND', '选一枚邮票，开始自己的航程。', '邮票赋予不同能力；在每次冒险中，尝试新的搭配。');
    const choices = page.locator('button.card[data-do]');
    await hold(2500);
    if (await choices.count()) await click(choices.first());
    else if (await page.locator('[data-do="skip"]').isVisible()) await click(page.locator('[data-do="skip"]'));
    await hold(1400);
  });
  await shot('12-tide-play', async () => {
    await caption('03 / TIDEBOUND', '跳跃、冲刺，穿过海港与潮汐。', '横版动作、关卡探索和角色成长，在像素世界里一路前行。');
    await page.keyboard.down('d'); await page.keyboard.down('j'); await hold(1600);
    await page.keyboard.press('Space'); await hold(900); await page.keyboard.press('k'); await hold(800);
    await page.keyboard.press('Space'); await hold(700); await page.keyboard.up('d'); await hold(1500);
    await page.keyboard.up('j'); await hold(1500);
    await page.screenshot({path:path.join(output,'tide-gameplay.png')});
  });
  await page.goto(home); await hold(400); await page.locator('#carousel-pause').click();
  await shot('13-game-details', async () => {
    await caption('04 / MORE TO DISCOVER', '想多了解一点？慢慢往下看。', '两款新作的玩法介绍、实机画廊和独立宣传片，都在这里。');
    await page.locator('#rivaltide').evaluate(e => e.scrollIntoView({behavior:'smooth',block:'start'})); await hold(2100);
    await page.locator('#tidebound').evaluate(e => e.scrollIntoView({behavior:'smooth',block:'start'})); await hold(2300);
  });
  await shot('14-classics', async () => {
    await caption('04 / MORE TO DISCOVER', '也收藏着，那些最初的快乐。', '修仙、魔塔、卡牌和横版射击。喜欢哪一个，就点进去玩一会儿。');
    await page.locator('#classics').evaluate(e=>e.scrollIntoView({behavior:'smooth',block:'center'})); await hold(5000);
  });
  await shot('15-end', async () => {
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'smooth'})); await hold(900);
    await caption('DEDENC LAB / SEE YOU IN THE GAME', '选一个喜欢的世界，今天就出发。', '洛北有雨 · 游戏小窝　｜　dedenclichking.github.io/personal-hub/');
    await page.mouse.move(1840,520,{steps:20}); await hold(5000);
    await page.screenshot({path:path.join(output,'poster.png')});
  });
  await context.close();
  await page.video().saveAs(path.join(output,'website-tour-raw.webm'));
  await browser.close();
  console.log('Finished recording:', output);
}
record().catch(e=>{console.error(e);process.exit(1)});
