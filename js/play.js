(() => {
  'use strict';
  const games = {
    rivaltide: { title: '港湾杯', url: 'https://dedenclichking.github.io/RivalTide-pages/', cover: 'assets/images/ChatGPT 图像 2026年12月16日 23_36_36.jpg' },
    tidebound: { title: '澜息', url: 'https://dedenclichking.github.io/Tidebound-pages/', cover: 'assets/images/宣传片封面.jpg' },
  };
  const $ = selector => document.querySelector(selector);
  const key = new URLSearchParams(location.search).get('game');
  const game = Object.hasOwn(games, key) ? games[key] : null;
  const frame = $('#game-frame');
  const panel = $('#launch-panel');
  const status = $('#load-status');
  const enter = $('#enter-game');
  const retry = $('#retry-game');
  const leaveDialog = $('#leave-dialog');
  let loaded = false;
  let playing = false;
  let timeout;
  let probe;
  let attempt = 0;
  let toastTimeout;

  function message(text) {
    $('#hall-message').textContent = text;
    $('#hall-message').hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => { $('#hall-message').hidden = true; }, 4500);
  }

  function immersive(enabled) {
    document.body.classList.toggle('immersive', enabled);
    $('#show-toolbar').hidden = !enabled;
    $('#show-toolbar').setAttribute('aria-expanded', String(!enabled));
    if (enabled && loaded) frame.contentWindow?.focus();
    else $('#hide-toolbar').focus();
  }

  function failure(text) {
    clearTimeout(timeout);
    loaded = false;
    enter.disabled = true;
    enter.textContent = '等待游戏加载';
    status.textContent = text;
    retry.hidden = false;
    if (!playing) panel.hidden = false;
    else message(text);
  }

  function ready() {
    clearTimeout(timeout);
    loaded = true;
    enter.disabled = false;
    enter.textContent = '进入游戏';
    status.textContent = '游戏画面已加载。准备好后，就出发吧。';
    retry.hidden = true;
  }

  frame.addEventListener('load', () => {
    if (!game || !frame.hasAttribute('src')) return;
    try {
      const doc = frame.contentDocument;
      if (doc?.URL === 'about:blank') return;
      if (doc && /404|page not found|site not found/i.test(doc.title)) {
        failure('游戏暂时没有加载成功，请重试，或使用下方的直接打开入口。');
        return;
      }
      // Published games share the Pages origin. Ignore their intermediate launchers.
      if (doc && !doc.querySelector('#lobby, #menu, canvas')) return;
    } catch {
      // Local previews have a different origin; readiness is verified by gameplay tests.
    }
    ready();
  });

  function loadGame() {
    if (!game) return;
    clearTimeout(timeout);
    probe?.abort();
    const id = ++attempt;
    probe = new AbortController();
    loaded = false;
    playing = false;
    panel.hidden = false;
    enter.disabled = true;
    enter.textContent = '正在加载…';
    retry.hidden = true;
    status.textContent = '正在连接游戏，首次进入可能需要一点时间…';
    if (!navigator.onLine) {
      failure('当前处于离线状态，请联网后点击重新加载。');
      return;
    }
    frame.hidden = false;
    frame.src = game.url;
    timeout = setTimeout(() => {
      if (!loaded) failure('加载时间有点长，请检查网络后重试，也可以直接打开游戏。');
      probe.abort();
    }, 25000);
    // iframe load alone cannot distinguish a successful load from an HTTP error.
    fetch(game.url, { method: 'HEAD', credentials: 'omit', signal: probe.signal }).then(response => {
      if (id === attempt && !response.ok) failure('游戏暂时不可用，请稍后重试或直接打开。');
    }).catch(() => {
      if (id === attempt && !navigator.onLine) failure('网络已断开，请联网后重新加载。');
    });
  }

  if (!game) {
    document.title = '选择游戏 · 游戏小窝';
    $('#launch-title').textContent = '今天想去哪个世界？';
    status.textContent = '请选择港湾杯或澜息，留在游戏厅里开始游玩。';
    $('.launch-actions').hidden = true;
    $('#game-choices').hidden = false;
    $('#launch-note').hidden = true;
  } else {
    document.title = `${game.title} · 游戏小窝`;
    $('#game-name').textContent = game.title;
    $('#launch-title').textContent = game.title;
    frame.title = `${game.title} · 厅内游戏画面`;
    panel.style.setProperty('--game-cover', `url("${game.cover}")`);
    $('#direct-game').href = game.url;
    $('#direct-game').hidden = false;
    $('#return-link').href = `./#${key}`;
    $('#confirm-return').href = `./#${key}`;
    loadGame();
  }

  enter.addEventListener('click', () => {
    if (!loaded) return;
    playing = true;
    panel.hidden = true;
    immersive(true);
  });
  retry.addEventListener('click', loadGame);
  $('#hide-toolbar').addEventListener('click', () => immersive(true));
  $('#show-toolbar').addEventListener('click', () => immersive(false));
  $('#return-link').addEventListener('click', event => {
    if (!playing) return;
    event.preventDefault();
    leaveDialog.showModal();
  });
  $('#keep-playing').addEventListener('click', () => leaveDialog.close());
  $('#confirm-return').addEventListener('click', () => { frame.src = 'about:blank'; });
  window.addEventListener('online', () => {
    if (!loaded) status.textContent = '网络已恢复，点击重新加载即可继续。';
  });

  const fullscreen = $('#fullscreen-button');
  fullscreen.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        await (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement);
      }
    } catch {
      message('当前设备不允许网页全屏。添加游戏厅到主屏幕后，体验会更完整。');
    }
  });
})();
