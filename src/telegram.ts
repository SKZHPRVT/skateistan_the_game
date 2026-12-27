import { init, viewport, swipeBehavior, hapticFeedback } from '@tma.js/sdk';

export function initTelegram() {
  try {
    init();
    if (viewport.mount.isAvailable()) {
      viewport.mount();
      viewport.expand();
    }
    if (swipeBehavior.mount.isAvailable()) {
      swipeBehavior.mount();
      if (swipeBehavior.disableVertical.isAvailable()) {
        swipeBehavior.disableVertical();
      }
    }
  } catch (e) {
    console.log('Запуск вне Telegram (режим браузера):', e);
  }
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'medium') {
  try {
    if (hapticFeedback.impactOccurred.isAvailable()) {
      hapticFeedback.impactOccurred(style);
    }
  } catch {
    // ignore in browser
  }
}

export function hapticNotify(type: 'success' | 'warning' | 'error') {
  try {
    if (hapticFeedback.notificationOccurred.isAvailable()) {
      hapticFeedback.notificationOccurred(type);
    }
  } catch {
    // ignore in browser
  }
}
