(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const coverTide = 'assets/images/宣传片封面.jpg';
  const coverRival = 'assets/images/ChatGPT 图像 2026年12月16日 23_36_36.jpg';
  const galleries = {
    tidebound: {
      title: '澜息 · TIDEBOUND',
      frames: [
        { src: coverTide, alt: '澜息封面：星空下的猫咪信使与背负灯塔的巨鲸' },
        { src: 'assets/images/screenshots/tidebound-world.jpg', alt: '澜息实机：在夕阳下的沉没水城跳跃与射击' },
        { src: 'assets/images/screenshots/tidebound-boss.jpg', alt: '澜息实机：与首领铁锚猫王战斗' },
      ],
    },
    rivaltide: {
      title: '港湾杯 · RIVAL TIDE',
      frames: [
        { src: coverRival, alt: '港湾杯封面：雨夜球场中的蓝金对决' },
        { src: 'assets/images/screenshots/rivaltide-match.jpg', alt: '港湾杯实机：11 对 11 的足球赛场与传球配合' },
        { src: 'assets/images/screenshots/rivaltide-lineup.jpg', alt: '港湾杯实机：球队阵容、首发与球员能力面板' },
      ],
    },
  };
  const videos = {
    double: { title: '双游记 · 澜息 × 港湾杯', src: 'assets/video/double-feature.mp4', poster: coverTide, description: '89 秒双游合辑 · 1080p · 澜息部分无结局剧透' },
    tidebound: { title: '澜息 · 未寄出的信', src: 'assets/video/tidebound-trailer.mp4', poster: coverTide, description: '58 秒独立宣传片 · 1080p · 后半段含故事结局' },
    rivaltide: { title: '港湾杯 · 让热爱，上场', src: 'assets/video/rivaltide-trailer.mp4', poster: coverRival, description: '54 秒独立宣传片 · 1080p · 游戏界面与实机演示' },
  };

  const slides = $$('[data-slide]');
  const slideButtons = $$('[data-select-slide]');
  const spotlight = $('.spotlight');
  const pauseButton = $('#carousel-pause');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let currentSlide = 0;
  let paused = motion.matches;
  let timer;

  function stopRotation() {
    window.clearTimeout(timer);
  }

  function rotationBlocked() {
    return paused || document.hidden || dialog.open ||
      spotlight.matches(':hover') || spotlight.contains(document.activeElement) ||
      $('.carousel-bar').contains(document.activeElement);
  }

  function scheduleRotation() {
    stopRotation();
    if (!rotationBlocked()) {
      timer = window.setTimeout(() => {
        if (!rotationBlocked()) showSlide(currentSlide + 1);
      }, 9000);
    }
  }

  function showSlide(index) {
    currentSlide = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== currentSlide; });
    slideButtons.forEach((button, i) => {
      button.classList.toggle('is-active', i === currentSlide);
      button.setAttribute('aria-pressed', String(i === currentSlide));
    });
    $('#slide-current').textContent = String(currentSlide + 1).padStart(2, '0');
    scheduleRotation();
  }

  function updatePauseControl() {
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.setAttribute('aria-label', paused ? '开启自动轮播' : '暂停自动轮播');
    pauseButton.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
  }

  slideButtons.forEach((button) => button.addEventListener('click', () => showSlide(Number(button.dataset.selectSlide))));
  $('#carousel-prev').addEventListener('click', () => showSlide(currentSlide - 1));
  $('#carousel-next').addEventListener('click', () => showSlide(currentSlide + 1));
  pauseButton.addEventListener('click', () => {
    paused = !paused;
    updatePauseControl();
    scheduleRotation();
  });
  spotlight.addEventListener('pointerenter', stopRotation);
  spotlight.addEventListener('pointerleave', scheduleRotation);
  for (const region of [spotlight, $('.carousel-bar')]) {
    region.addEventListener('focusin', stopRotation);
    region.addEventListener('focusout', () => window.setTimeout(scheduleRotation, 0));
  }
  $('.carousel-tabs').addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? slides.length - 1 :
      currentSlide + (event.key === 'ArrowRight' ? 1 : -1);
    showSlide(next);
    slideButtons[currentSlide].focus();
  });
  let touchStart;
  spotlight.addEventListener('touchstart', (event) => {
    if (event.target.closest('a, button')) return;
    const touch = event.changedTouches[0];
    touchStart = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  spotlight.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) showSlide(currentSlide + (dx < 0 ? 1 : -1));
    touchStart = null;
  }, { passive: true });
  document.addEventListener('visibilitychange', scheduleRotation);
  motion.addEventListener('change', () => {
    paused = motion.matches;
    updatePauseControl();
    scheduleRotation();
  });

  // One native modal handles both video playback and the screenshot lightbox.
  const dialog = $('#media-dialog');
  const player = $('#trailer-player');
  let returnFocus;
  let activeGallery = 'tidebound';
  let activeFrame = 0;

  function openDialog() {
    if (!dialog.open) {
      returnFocus = document.activeElement;
      dialog.showModal();
      document.body.classList.add('modal-open');
      stopRotation();
    }
  }

  function stopVideo() {
    player.pause();
    player.removeAttribute('src');
    player.load();
  }

  function openVideo(key) {
    const video = videos[key];
    if (!video) return;
    stopVideo();
    $('#gallery-panel').hidden = true;
    $('#video-panel').hidden = false;
    $('#media-kicker').textContent = 'NOW PLAYING / THE TRAILER ROOM';
    $('#media-title').textContent = video.title;
    $('#video-description').textContent = video.description;
    $('#video-download').href = video.src;
    $('#video-error').hidden = true;
    player.poster = video.poster;
    player.src = video.src;
    $$('.video-playlist [data-video]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.video === key)));
    openDialog();
    player.play().catch((error) => {
      // Native controls remain usable when the browser blocks automatic playback.
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') $('#video-error').hidden = false;
    });
  }

  function renderGallery() {
    const gallery = galleries[activeGallery];
    activeFrame = (activeFrame + gallery.frames.length) % gallery.frames.length;
    const frame = gallery.frames[activeFrame];
    $('#gallery-image').src = frame.src;
    $('#gallery-image').alt = frame.alt;
    $('#gallery-counter').textContent = `${activeFrame + 1} / ${gallery.frames.length}`;
    $('#media-title').textContent = gallery.title;
  }

  function openGallery(key, index) {
    if (!galleries[key]) return;
    stopVideo();
    activeGallery = key;
    activeFrame = index;
    $('#video-panel').hidden = true;
    $('#gallery-panel').hidden = false;
    $('#media-kicker').textContent = 'A CLOSER LOOK / GAME GALLERY';
    renderGallery();
    openDialog();
  }

  $$('[data-video]').forEach((button) => button.addEventListener('click', () => openVideo(button.dataset.video)));
  $$('[data-gallery]').forEach((button) => button.addEventListener('click', () => openGallery(button.dataset.gallery, Number(button.dataset.frame))));
  $$('[data-preview]').forEach((button) => button.addEventListener('click', () => {
    const key = button.dataset.preview;
    const index = Number(button.dataset.frame);
    const image = $(`#${key}-image`);
    const frame = galleries[key].frames[index];
    image.src = frame.src;
    image.alt = frame.alt;
    const main = image.closest('[data-gallery]');
    main.dataset.frame = String(index);
    main.setAttribute('aria-label', `放大查看：${frame.alt}`);
    $$(`[data-preview="${key}"]`).forEach((thumb) => {
      const selected = thumb === button;
      thumb.classList.toggle('is-active', selected);
      thumb.setAttribute('aria-pressed', String(selected));
    });
  }));
  $('#gallery-prev').addEventListener('click', () => { activeFrame--; renderGallery(); });
  $('#gallery-next').addEventListener('click', () => { activeFrame++; renderGallery(); });
  dialog.addEventListener('keydown', (event) => {
    if ($('#gallery-panel').hidden || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    activeFrame += event.key === 'ArrowRight' ? 1 : -1;
    renderGallery();
  });
  $('[data-close-dialog]').addEventListener('click', () => dialog.close());
  let backdropPointerDown = false;
  dialog.addEventListener('pointerdown', (event) => {
    const bounds = dialog.getBoundingClientRect();
    backdropPointerDown = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  });
  dialog.addEventListener('click', (event) => {
    const bounds = dialog.getBoundingClientRect();
    const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
    if (backdropPointerDown && outside) dialog.close();
    backdropPointerDown = false;
  });
  dialog.addEventListener('close', () => {
    stopVideo();
    document.body.classList.remove('modal-open');
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    scheduleRotation();
  });
  player.addEventListener('error', () => { if (player.hasAttribute('src')) $('#video-error').hidden = false; });

  const navigation = $$('.main-nav a');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        navigation.forEach((link) => {
          const active = link.hash === `#${entry.target.id}`;
          link.classList.toggle('nav-active', active);
          if (active) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      }
    }, { rootMargin: '-15% 0px -55% 0px', threshold: 0 });
    for (const link of navigation) observer.observe($(link.hash));
  }
  $('#year').textContent = String(new Date().getFullYear());
  updatePauseControl();
  scheduleRotation();
})();
