(() => {
  'use strict';
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const installButtons = [...document.querySelectorAll('[data-install]')];
  let installPrompt;
  let installDialog;

  function updateMode() {
    document.documentElement.classList.toggle('standalone', standalone());
    document.querySelectorAll('[data-install-banner]').forEach(banner => { banner.hidden = standalone(); });
    document.dispatchEvent(new Event('appmodechange'));
  }

  function explainInstall() {
    if (!installDialog) {
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      installDialog = document.createElement('dialog');
      installDialog.className = 'app-dialog';
      installDialog.setAttribute('aria-labelledby', 'install-title');
      installDialog.innerHTML = '<h2 id="install-title">把游戏小窝添加到主屏幕</h2>' +
        (apple ? '<ol><li>在 Safari 中点击「分享」。也可以先打开页面菜单，再选择「分享」。</li><li>选择「添加到主屏幕」，若有「作为网页 App 打开」，请开启。</li><li>从手机桌面的「游戏小窝」图标进入，再选择港湾杯或澜息。</li></ol>' :
          '<ol><li>打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。</li><li>按提示完成添加。</li><li>从新增的「游戏小窝」图标进入，再选择游戏。</li></ol>') +
        '<p class="app-note">从桌面图标进入，才能获得独立游戏厅体验。首次进入游戏需要联网；系统状态栏和手势条由设备管理。已有旧快捷方式时，可移除后重新添加。</p>' +
        '<button class="button button-primary" type="button" data-install-close>知道了</button>';
      document.body.append(installDialog);
      installDialog.querySelector('[data-install-close]').addEventListener('click', () => installDialog.close());
    }
    installDialog.showModal();
  }

  installButtons.forEach(button => button.addEventListener('click', async () => {
    if (!installPrompt) return explainInstall();
    const prompt = installPrompt;
    installPrompt = null;
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { explainInstall(); }
  }));
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; });
  window.addEventListener('appinstalled', () => { installPrompt = null; updateMode(); });
  for (const mode of ['standalone', 'fullscreen']) {
    window.matchMedia(`(display-mode: ${mode})`).addEventListener('change', updateMode);
  }
  updateMode();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
        // Installation and online play still work if shell caching is unavailable.
      });
    });
  }
})();
