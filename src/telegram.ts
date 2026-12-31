declare global {
  interface Window {
    Telegram?: { WebApp?: any };
    __onTgReady?: () => void;
  }
}

let twaInited = false;

function tg() {
  return window.Telegram?.WebApp || null;
}

function applySafeArea(t: any) {
  const root = document.documentElement;
  try {
    const sa = t.safeAreaInset;
    const csa = t.contentSafeAreaInset;
    if (sa) {
      root.style.setProperty('--tg-safe-area-inset-top', (sa.top || 0) + 'px');
      root.style.setProperty('--tg-safe-area-inset-bottom', (sa.bottom || 0) + 'px');
      root.style.setProperty('--tg-safe-area-inset-left', (sa.left || 0) + 'px');
      root.style.setProperty('--tg-safe-area-inset-right', (sa.right || 0) + 'px');
    }
    if (csa) {
      root.style.setProperty('--tg-content-safe-area-inset-top', (csa.top || 0) + 'px');
      root.style.setProperty('--tg-content-safe-area-inset-bottom', (csa.bottom || 0) + 'px');
      root.style.setProperty('--tg-content-safe-area-inset-left', (csa.left || 0) + 'px');
      root.style.setProperty('--tg-content-safe-area-inset-right', (csa.right || 0) + 'px');
    }
  } catch {
    // ignore
  }
}

export function initTelegram() {
  const setup = () => {
    const t = tg();
    if (!t || twaInited) return;
    twaInited = true;
    t.ready();
    t.expand();
    try { if (t.requestFullscreen) t.requestFullscreen(); } catch {}
    try { if (t.disableVerticalSwipes) t.disableVerticalSwipes(); } catch {}
    try { if (t.setHeaderColor) t.setHeaderColor('#0f172a'); } catch {}
    try { if (t.setBackgroundColor) t.setBackgroundColor('#0f172a'); } catch {}

    if (t.onEvent) {
      t.onEvent('viewportChanged', () => applySafeArea(t));
      t.onEvent('safeAreaChanged', () => applySafeArea(t));
      t.onEvent('contentSafeAreaChanged', () => applySafeArea(t));
    }
    applySafeArea(t);
  };

  window.__onTgReady = setup;
  setup();

  // Повторный запрос фуллскрина при первом тапе (требование некоторых WebView)
  window.addEventListener('pointerdown', () => {
    const t = tg();
    if (t && !t.isFullscreen && t.requestFullscreen) {
      try { t.requestFullscreen(); } catch {}
    }
    try {
      const orient = screen.orientation as any;
      if (orient && orient.lock) orient.lock('landscape').catch(() => {});
    } catch {}
  }, { once: true });
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'medium') {
  try {
    tg()?.HapticFeedback?.impactOccurred(style);
  } catch {}
}

export function hapticNotify(type: 'success' | 'warning' | 'error') {
  try {
    tg()?.HapticFeedback?.notificationOccurred(type);
  } catch {}
}

export function loadBestScore(onLoaded: (best: number) => void) {
  const localBest = Number(localStorage.getItem('skateistan_best') || '0');
  onLoaded(localBest);
  try {
    const cs = tg()?.CloudStorage;
    if (cs && cs.getItem) {
      cs.getItem('skateistan_best', (_err: any, val: string) => {
        const cloudVal = Number(val || '0');
        if (cloudVal > localBest) {
          localStorage.setItem('skateistan_best', String(cloudVal));
          onLoaded(cloudVal);
        }
      });
    }
  } catch {}
}

export function saveBestScore(score: number) {
  const prev = Number(localStorage.getItem('skateistan_best') || '0');
  if (score <= prev) return;
  localStorage.setItem('skateistan_best', String(score));
  try {
    const cs = tg()?.CloudStorage;
    if (cs && cs.setItem) {
      cs.setItem('skateistan_best', String(score));
    }
  } catch {}
}
