const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const motionToggle = document.querySelector('.motion-toggle');
const motionRoot = document.documentElement;

if (motionToggle) {
  let paused = false;
  try {
    paused = localStorage.getItem('makadam-effects-paused') === 'true';
  } catch {
    // The control remains available when browser storage is restricted.
  }

  function updateMotionControl() {
    motionRoot.classList.toggle('motion-paused', paused);
    motionToggle.hidden = motionPreference.matches;
    motionToggle.setAttribute('aria-pressed', String(paused));
    motionToggle.textContent = paused ? 'Resume effects' : 'Pause effects';
  }

  motionToggle.addEventListener('click', () => {
    paused = !paused;
    updateMotionControl();
    try {
      localStorage.setItem('makadam-effects-paused', String(paused));
    } catch {
      // The current page still honors the selection.
    }
    document.dispatchEvent(new Event('makadam-motion-change'));
  });
  motionPreference.addEventListener('change', updateMotionControl);
  updateMotionControl();
}

const gallery = document.querySelector('.gallery');
if (gallery) {
  const main = gallery.querySelector('.gallery-main');
  const thumbnails = [...gallery.querySelectorAll('[data-photo]')];
  const count = gallery.querySelector('.gallery-count');
  const roomName = document.querySelector('h1').textContent;
  let current = 0;
  let touchStart;

  function selectPhoto(index) {
    current = (index + thumbnails.length) % thumbnails.length;
    main.src = thumbnails[current].dataset.photo;
    main.alt = roomName + ', photo ' + (current + 1);
    count.textContent = (current + 1) + ' / ' + thumbnails.length;
    thumbnails.forEach((button, position) => {
      button.setAttribute('aria-pressed', String(position === current));
    });
  }

  gallery.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    selectPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });

  main.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    touchStart = { x: event.clientX, y: event.clientY };
  });
  main.addEventListener('pointercancel', () => { touchStart = null; });
  main.addEventListener('pointerup', (event) => {
    if (!touchStart || !event.isPrimary) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      selectPhoto(current + (dx > 0 ? -1 : 1));
    }
  });

  gallery.addEventListener('click', (event) => {
    const thumbnail = event.target.closest('[data-photo]');
    const control = event.target.closest('[data-step]');
    if (thumbnail) selectPhoto(thumbnails.indexOf(thumbnail));
    if (control) selectPhoto(current + Number(control.dataset.step));
  });
}

const rooms = document.querySelector('.room-carousel');
if (rooms) {
  const track = rooms.querySelector('.room-slides');
  const slides = [...track.children];
  const count = rooms.querySelector('.room-count');
  const previous = rooms.querySelector('[data-room-step="-1"]');
  const next = rooms.querySelector('[data-room-step="1"]');
  const motionDisabled = () => motionPreference.matches || motionRoot.classList.contains('motion-paused');
  const ornaments = slides.map((slide) => slide.querySelector('.ornament-suspension'));
  const jingles = new WeakMap();
  let active = -1;
  let scrollTimer;
  let frame;

  function centerOffset(slide) {
    const viewport = track.getBoundingClientRect();
    const bounds = slide.getBoundingClientRect();
    return bounds.left + bounds.width / 2 - (viewport.left + track.clientWidth / 2);
  }

  function jingle(index, direction, strength, delay = 0) {
    const ornament = ornaments[index];
    if (!ornament || motionDisabled()) return;
    const rotation = Number.parseFloat(getComputedStyle(ornament).rotate) || 0;
    jingles.get(ornament)?.cancel();
    const swing = direction * strength;
    const animation = ornament.animate([
      { rotate: rotation + 'deg', offset: 0 },
      { rotate: swing + 'deg', offset: .16 },
      { rotate: (-swing * .68) + 'deg', offset: .36 },
      { rotate: (swing * .43) + 'deg', offset: .55 },
      { rotate: (-swing * .22) + 'deg', offset: .72 },
      { rotate: (swing * .09) + 'deg', offset: .86 },
      { rotate: '0deg', offset: 1 },
    ].map((keyframe) => ({ ...keyframe, easing: 'ease-in-out' })), {
      duration: 1050,
      delay,
      fill: 'backwards',
    });
    jingles.set(ornament, animation);
  }

  function cancelJinglesIfPaused() {
    if (motionDisabled()) ornaments.forEach((ornament) => jingles.get(ornament)?.cancel());
  }
  motionPreference.addEventListener('change', cancelJinglesIfPaused);
  document.addEventListener('makadam-motion-change', cancelJinglesIfPaused);

  ornaments.forEach((ornament, index) => {
    ornament.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') jingle(index, index % 2 ? -1 : 1, 10);
    });
  });

  function highlightCenter() {
    let closest = 0;
    for (let index = 1; index < slides.length; index++) {
      if (Math.abs(centerOffset(slides[index])) < Math.abs(centerOffset(slides[closest]))) {
        closest = index;
      }
    }
    if (active === closest) return;
    const previousIndex = active;
    slides[previousIndex]?.classList.remove('is-centered');
    active = closest;
    if (previousIndex >= 0) {
      const direction = Math.sign(closest - previousIndex);
      jingle(active, direction, 17);
      jingle(active - 1, -direction, 8, 45);
      jingle(active + 1, -direction, 8, 90);
    }
    slides[active].classList.add('is-centered');
  }

  function updateRoomControls() {
    highlightCenter();
    const title = slides[active].querySelector('h3').textContent;
    count.textContent = (active + 1) + ' of ' + slides.length;
    count.setAttribute('aria-label', title + ', room ' + count.textContent);
    previous.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === slides.length - 1));
  }

  function centerRoom(index, behavior) {
    track.scrollBy({ left: centerOffset(slides[index]), behavior });
  }

  function moveRoom(direction) {
    const target = active + direction;
    if (target < 0 || target >= slides.length) return;
    centerRoom(target, motionDisabled() ? 'instant' : 'smooth');
  }

  previous.addEventListener('click', () => moveRoom(-1));
  next.addEventListener('click', () => moveRoom(1));
  track.addEventListener('keydown', (event) => {
    if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    moveRoom(event.key === 'ArrowLeft' ? -1 : 1);
  });
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(highlightCenter);
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(updateRoomControls, 120);
  }, { passive: true });
  centerRoom(1, 'instant');
  updateRoomControls();
  new ResizeObserver(updateRoomControls).observe(track);
}

const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#nav-links');
if (menu && nav) {
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.firstElementChild.textContent = open ? '×' : '☰';
    if (open) nav.querySelector('a')?.focus();
  }

  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
}

const photoTree = document.querySelector('.hero-tree-panel .photo-tree');
if (photoTree) {
  const treeObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    photoTree.classList.add('tree-arrived');
    treeObserver.disconnect();
  }, { threshold: .2 });
  treeObserver.observe(photoTree);
}

const holidayIntro = document.querySelector('.holiday-intro');
if (holidayIntro?.showModal && !location.hash &&
    !motionPreference.matches && !motionRoot.classList.contains('motion-paused')) {
  const introTree = holidayIntro.querySelector('.photo-tree');
  holidayIntro.showModal();
  introTree.classList.add('tree-arrived');
  const introTimer = setTimeout(() => {
    holidayIntro.classList.add('intro-leaving');
    setTimeout(() => holidayIntro.close(), 350);
  }, 2100);

  holidayIntro.querySelector('.intro-skip').addEventListener('click', () => holidayIntro.close());
  holidayIntro.addEventListener('close', () => {
    clearTimeout(introTimer);
    holidayIntro.classList.remove('intro-leaving');
    document.querySelector('main')?.focus({ preventScroll: true });
  }, { once: true });
}

const cookieBanner = document.querySelector('.cookie-banner');
const cookieSettings = document.querySelector('.cookie-settings');
if (cookieBanner?.showModal && cookieSettings) {
  const preferenceKey = 'makadam-cookie-choice';
  let choice;
  try {
    choice = localStorage.getItem(preferenceKey);
  } catch {
    // Preferences still apply for the current page.
  }

  cookieSettings.hidden = false;
  const showBanner = () => { if (!cookieBanner.open) cookieBanner.showModal(); };
  cookieSettings.addEventListener('click', showBanner);
  cookieBanner.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cookie-choice]');
    if (!button) return;
    try {
      localStorage.setItem(preferenceKey, button.dataset.cookieChoice);
    } catch {
      // The banner can still be dismissed.
    }
    cookieBanner.close();
  });

  if (choice !== 'essential' && choice !== 'accepted') {
    if (holidayIntro?.open) holidayIntro.addEventListener('close', showBanner, { once: true });
    else showBanner();
  }
}

const envelope = document.querySelector('.holiday-envelope');
if (envelope) {
  const letter = envelope.querySelector('.envelope-letter');
  let pendingFrame = null;

  function updateLetter() {
    pendingFrame = null;
    const viewportHeight = window.innerHeight;
    const top = envelope.getBoundingClientRect().top;
    const progress = Math.max(0, Math.min(1, (.78 * viewportHeight - top) / (.7 * viewportHeight)));
    const tucked = 83 * (1 - progress) ** 1.4;
    letter.style.setProperty('--letter-tuck', tucked + '%');
  }

  function scheduleLetterUpdate() {
    if (pendingFrame === null) pendingFrame = requestAnimationFrame(updateLetter);
  }

  window.addEventListener('scroll', scheduleLetterUpdate, { passive: true });
  window.addEventListener('resize', scheduleLetterUpdate);
  updateLetter();
}
