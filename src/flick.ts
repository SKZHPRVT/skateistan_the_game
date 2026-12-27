import { TRICK_CATALOG, TrickDefinition } from './physicsConfig';

interface Point {
  x: number;
  y: number;
  t: number;
}

export type ManualType = 'NONE' | 'MANUAL' | 'NOSE_MANUAL';

export class FlickController {
  private points: Point[] = [];
  private isTracking = false;
  private holdTimer: number | undefined;
  public crouchAmount = 0;

  constructor(
    private zoneEl: HTMLElement,
    private dotEl: HTMLElement,
    private callbacks: {
      onTrick: (trick: TrickDefinition, popMultiplier: number) => void;
      onAirAction: (action: 'DARKCATCH' | 'UNDERFLIP') => void;
      onManualChange: (manual: ManualType) => void;
      onCrouchChange: (amount: number) => void;
      isAirborne: () => boolean;
    }
  ) {
    this.bindEvents();
  }

  private updateStickVisual(dx: number, dy: number, active: boolean) {
    if (!active) {
      this.dotEl.style.transform = 'translate(0px, 0px)';
      this.dotEl.style.opacity = '0.65';
      return;
    }
    const maxR = 40;
    const dist = Math.hypot(dx * 0.55, dy * 0.55);
    const scale = dist > maxR ? maxR / dist : 1;
    const clampedX = dx * 0.55 * scale;
    const clampedY = dy * 0.55 * scale;
    this.dotEl.style.transform = `translate(${clampedX}px, ${clampedY}px)`;
    this.dotEl.style.opacity = '1';
  }

  private bindEvents() {
    const start = (x: number, y: number) => {
      this.isTracking = true;
      this.points = [{ x, y, t: performance.now() }];
      this.updateStickVisual(0, 0, true);

      // Если скейтер уже в воздухе — быстрый тап делает DarkCatch (фишка симулятора!)
      if (this.callbacks.isAirborne()) {
        this.holdTimer = window.setTimeout(() => {
          if (this.isTracking && this.points.length <= 4) {
            this.callbacks.onAirAction('DARKCATCH');
          }
        }, 90);
      }
    };

    const move = (x: number, y: number) => {
      if (!this.isTracking) return;
      const now = performance.now();
      this.points.push({ x, y, t: now });
      if (this.points.length > 48) this.points.shift();

      const first = this.points[0];
      const dx = x - first.x;
      const dy = y - first.y;
      this.updateStickVisual(dx, dy, true);

      if (!this.callbacks.isAirborne()) {
        // Легкое удержание вниз = Manual, легкое удержание вверх = Nose Manual
        if (dy > 18 && dy < 52 && Math.abs(dx) < 25) {
          this.callbacks.onManualChange('MANUAL');
        } else if (dy < -18 && dy > -52 && Math.abs(dx) < 25) {
          this.callbacks.onManualChange('NOSE_MANUAL');
        } else {
          this.callbacks.onManualChange('NONE');
        }

        if (dy > 12) {
          this.crouchAmount = Math.min(1, dy / 95);
          this.callbacks.onCrouchChange(this.crouchAmount);
        }
      }
    };

    const end = () => {
      if (!this.isTracking) return;
      this.isTracking = false;
      clearTimeout(this.holdTimer);
      this.updateStickVisual(0, 0, false);

      if (this.callbacks.isAirborne()) {
        // Если в воздухе сделали резкий флик -> Underflip
        if (this.points.length >= 3) {
          const p0 = this.points[0];
          const pLast = this.points[this.points.length - 1];
          if (Math.hypot(pLast.x - p0.x, pLast.y - p0.y) > 40) {
            this.callbacks.onAirAction('UNDERFLIP');
          }
        }
      } else {
        this.analyzeGroundGesture();
      }

      this.crouchAmount = 0;
      this.callbacks.onCrouchChange(0);
      this.points = [];
    };

    this.zoneEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      start(t.clientX, t.clientY);
    }, { passive: false });

    this.zoneEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      move(t.clientX, t.clientY);
    }, { passive: false });

    this.zoneEl.addEventListener('touchend', end);

    this.zoneEl.addEventListener('mousedown', (e) => start(e.clientX, e.clientY));
    window.addEventListener('mousemove', (e) => move(e.clientX, e.clientY));
    window.addEventListener('mouseup', end);
  }

  private analyzeGroundGesture() {
    if (this.points.length < 3) return;

    const startPt = this.points[0];
    const endPt = this.points[this.points.length - 1];

    // Ищем экстремумы по Y: самая нижняя (Ollie) и самая верхняя (Nollie)
    let bottomIdx = 0;
    let topIdx = 0;
    for (let i = 1; i < this.points.length; i++) {
      if (this.points[i].y > this.points[bottomIdx].y) bottomIdx = i;
      if (this.points[i].y < this.points[topIdx].y) topIdx = i;
    }

    const bottomPt = this.points[bottomIdx];
    const topPt = this.points[topIdx];

    // Проверка на Nollie (сначала потянули вверх к ноузу, потом резко щелкнули вниз)
    const pullUpForNollie = startPt.y - topPt.y;
    const flickDownForNollie = endPt.y - topPt.y;
    if (pullUpForNollie > 22 && flickDownForNollie > 38 && topIdx < this.points.length - 1) {
      const dx = endPt.x - topPt.x;
      const dt = Math.max(16, endPt.t - topPt.t);
      const speedMult = Math.min(1.25, Math.max(0.85, 0.8 + (flickDownForNollie / dt) * 0.3));
      let trick = TRICK_CATALOG.NOLLIE;
      if (dx < -28) trick = TRICK_CATALOG.NOLLIE_KICKFLIP;
      else if (dx > 28) trick = TRICK_CATALOG.NOLLIE_HEELFLIP;
      this.callbacks.onTrick(trick, speedMult);
      return;
    }

    // Стандартная стойка (Ollie / Flip / Scoop)
    const pullDown = bottomPt.y - startPt.y;
    const flickUp = bottomPt.y - endPt.y;
    if (flickUp < 34) return;

    const flickDx = endPt.x - bottomPt.x;
    const scoopDx = bottomPt.x - startPt.x;
    const dt = Math.max(16, endPt.t - bottomPt.t);
    const speed = flickUp / dt;
    const popMultiplier = Math.min(1.32, Math.max(0.8, 0.78 + speed * 0.32 + (pullDown / 180) * 0.25));
    const isSuperFast = speed > 1.55;

    const hasScoop = Math.abs(scoopDx) > 24;
    const angle = Math.atan2(-flickUp, flickDx) * (180 / Math.PI); // -90 ровно вверх

    let trick: TrickDefinition = TRICK_CATALOG.OLLIE;

    if (hasScoop && scoopDx < -24 && flickDx > 18) {
      trick = TRICK_CATALOG.TRE_FLIP;
    } else if (hasScoop && scoopDx > 24 && flickDx < -18) {
      trick = TRICK_CATALOG.LASER_FLIP;
    } else if (hasScoop && Math.abs(flickDx) <= 24) {
      trick = scoopDx < 0 ? TRICK_CATALOG.POP_SHUVIT : TRICK_CATALOG.FS_POP_SHUVIT;
    } else if (angle < -106) {
      if (scoopDx > 18) trick = TRICK_CATALOG.HARDFLIP;
      else trick = isSuperFast ? TRICK_CATALOG.DOUBLE_KICKFLIP : TRICK_CATALOG.KICKFLIP;
    } else if (angle > -74) {
      if (scoopDx < -18) trick = TRICK_CATALOG.INWARD_HEELFLIP;
      else trick = isSuperFast ? TRICK_CATALOG.DOUBLE_HEELFLIP : TRICK_CATALOG.HEELFLIP;
    }

    this.callbacks.onTrick(trick, popMultiplier);
  }
}
