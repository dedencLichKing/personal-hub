// Live-game integration: serve local hall files at the Pages origin, or set HUB_REMOTE_ONLY=1 after deployment.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const root=process.cwd();const base=process.env.HUB_BASE_URL || 'https://dedenclichking.github.io/personal-hub/';
(async()=>{for(const [engine,mobile] of [[chromium,false],[webkit,true]]){
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true}:{headless:true});
 const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1440,height:1000},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.addInitScript(()=>Object.defineProperty(navigator,'standalone',{get:()=>true}));
 if(process.env.HUB_REMOTE_ONLY !== '1') await context.route(base+'**',async route=>{
  const url=new URL(route.request().url());const rel=decodeURIComponent(url.pathname.slice(new URL(base).pathname.length))||'index.html';const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:'Not found'});
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
  return route.fulfill({status:200,contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
 });
 const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base);await p.locator('[data-slide="0"] .button-primary').click();
 await p.locator('#enter-game:enabled').waitFor({timeout:45000});await p.locator('#enter-game').click();
 const r=p.frameLocator('#game-frame');await r.locator('[data-cmd="choose"]').waitFor();await p.waitForTimeout(1800);
 await r.locator('[data-cmd="choose"]').click();await r.locator('[data-cmd="pick:MCI"]').click();await r.locator('[data-cmd="confirmClub"]').click();
 await r.locator('#field').waitFor({state:'visible'});await p.waitForTimeout(1000);
 if(mobile){const zone=r.locator('#stickZone');if(await zone.isVisible()){const box=await zone.boundingBox();await p.touchscreen.tap(box.x+box.width*.75,box.y+box.height*.5);}}
 else{await r.locator('#field').click({position:{x:400,y:200}});await p.keyboard.down('ArrowRight');await p.waitForTimeout(600);await p.keyboard.up('ArrowRight');}
 assert.equal(new URL(p.url()).pathname,new URL('play.html',base).pathname);assert.equal(context.pages().length,1);
 await p.screenshot({path:`/tmp/hub-real-rival-${engine.name()}.png`});
 await p.locator('#show-toolbar').click();await p.locator('#return-link').click();await p.locator('#confirm-return').click();
 await p.waitForURL(url=>url.pathname===new URL(base).pathname);await p.locator('[data-select-slide="1"]').click();await p.locator('[data-slide="1"] .button-primary').click();
 await p.locator('#enter-game:enabled').waitFor({timeout:45000});await p.locator('#enter-game').click();
 const t=p.frameLocator('#game-frame');await t.getByRole('button',{name:'开始航行',exact:true}).waitFor();await p.waitForTimeout(1800);await t.getByRole('button',{name:'开始航行',exact:true}).click();await t.getByRole('button',{name:/^(跳过序章|继续)$/}).waitFor({timeout:20000});
 const skip=t.getByRole('button',{name:'跳过序章',exact:true});const next=t.getByRole('button',{name:'继续',exact:true});
 if(await skip.isVisible())await skip.click();else if(await next.isVisible())await next.click();
 await t.locator('[data-do="say0"]').click();await t.getByRole('button',{name:'沿海岸出发',exact:true}).click();await t.locator('button.card[data-do]').first().click();await p.waitForTimeout(1000);
 assert.match(await t.locator('body').innerText(),/晴帆港/);assert.equal(new URL(p.url()).pathname,new URL('play.html',base).pathname);assert.equal(context.pages().length,1);
 await p.screenshot({path:`/tmp/hub-real-tide-${engine.name()}.png`});
 assert.deepEqual(errors,[]);console.log(`PASS ${engine.name()}: 在正式 Pages 同源环境加载两款真实公开游戏，港湾杯选队开赛、澜息完成开局进入晴帆港，全程厅内同窗口；${mobile?'iPhone 横屏触控视口':'桌面视口'}无 JS 错误。`);
 await browser.close();
}})().catch(e=>{console.error(e);process.exit(1)});
