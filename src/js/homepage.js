export function bindHomepageSlideshow(hero, urls) {
  const media = hero.querySelector('.archive-hero-media');
  const control = hero.querySelector('.archive-slideshow-control');
  const toggle = control.querySelector('.archive-slideshow-toggle');
  const tooltip = control.querySelector('.archive-slideshow-tooltip');
  let current = media.querySelector('img');
  if (urls.length < 2) return;
  if (current.getAttribute('src') !== urls[0]) current.src = urls[0];

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !motion.matches;
  let inView = true;
  let nextIndex = 1;
  let timer;
  let advancing = false;
  let pending;
  let fade;

  function preloadNext() {
    if (pending) return;
    const image = new Image();
    image.className = 'archive-hero-image';
    image.alt = '';
    image.decoding = 'async';
    image.fetchPriority = 'low';
    image.src = urls[nextIndex];
    pending = image.decode().then(() => image, () => null);
  }

  function canPlay() {
    return playing && inView && !document.hidden;
  }

  function schedule() {
    clearTimeout(timer);
    if (!canPlay() || advancing) return;
    preloadNext();
    timer = setTimeout(advance, 5000);
  }

  async function advance() {
    if (!canPlay()) return;
    advancing = true;
    const incoming = await pending;
    if (canPlay()) {
      pending = null;
      nextIndex = (nextIndex + 1) % urls.length;

      if (incoming) {
        incoming.classList.add('is-incoming');
        media.append(incoming);
        if (!motion.matches && current.naturalWidth) {
          fade = incoming.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 720,
            easing: 'ease-in-out'
          });
          await fade.finished;
          fade = null;
        }
        incoming.classList.replace('is-incoming', 'is-current');
        current.remove();
        current = incoming;
      }
    }
    advancing = false;
    schedule();
  }

  function updateControl() {
    const label = playing ? 'Pause slideshow' : 'Resume slideshow';
    toggle.querySelector('i').className = playing ? 'bi bi-pause-fill' : 'bi bi-play-fill';
    toggle.setAttribute('aria-label', label);
    tooltip.textContent = label;
  }

  control.hidden = false;
  updateControl();
  toggle.addEventListener('click', () => {
    playing = !playing;
    updateControl();
    schedule();
  });

  function restoreTooltip() {
    control.removeAttribute('data-tooltip-dismissed');
  }
  control.addEventListener('pointerenter', restoreTooltip);
  toggle.addEventListener('focus', restoreTooltip);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (control.matches(':hover') || toggle.matches(':focus-visible'))) {
      control.setAttribute('data-tooltip-dismissed', '');
    }
  });

  motion.addEventListener('change', () => {
    if (motion.matches) {
      playing = false;
      fade?.finish();
    }
    updateControl();
    schedule();
  });

  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }).observe(hero);
  schedule();
}

export function bindHomepageNavigation() {
  const drawer = document.getElementById('offcanvasNavbar');
  const toggle = document.querySelector('[aria-controls="offcanvasNavbar"]');
  drawer.addEventListener('shown.bs.offcanvas', () => toggle.setAttribute('aria-expanded', 'true'));
  drawer.addEventListener('hidden.bs.offcanvas', () => toggle.setAttribute('aria-expanded', 'false'));

  // Bootstrap's dismiss data attribute cancels the default action on anchors.
  drawer.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', () => window.bootstrap?.Offcanvas.getInstance(drawer)?.hide());
  });
}

export function renderHomepageStatistic(id, count) {
  const value = document.getElementById(id);
  value.textContent = count === null ? 'Unavailable' : count.toLocaleString();
  value.classList.toggle('is-unavailable', count === null);
}
