import { TRICK_CATALOG, TrickDefinition } from './physicsConfig';

interface Point {
  x: number;
  y: number;
  t: number;
}

export type ManualType = 'NONE' | 'MANUAL' | 'NOSE_MANUAL';

export class FlickController {
  private points: Point[] = [];
  private activeTouchId: number | null = null;
  private isMouseDown = false;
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
      this.dotEl.style.opacity = '0.7';
      return;
    }
    const maxR = 40;
    const dist = Math.hypot(dx * 0.55, dy * 0.55);
    const scale = dist > maxR ? maxR / dist : 1;
    this.dotEl.style.transform = `translate(${dx * 0.55 * scale}px, ${dy * 0.55 * scale}px)`;
    this.dotEl.style.opacity = '1';
  }

  private bindEvents() {
    const start = (x: number, y: number) => {
      this.points = [{ x, y, t: performance.now() }];
      this.updateStickVisual(0, 0, true);

      if (this.callbacks.isAirborne()) {
        this.holdTimer = window.setTimeout(() => {
          if ((this.activeTouchId !== null || this.isMouseDown) && this.points.length <= 4) {
            this.callbacks.onAirAction('DARKCATCH');
          }
        }, 90);
      }
    };

    const move = (x: number, y: number) => {
      const now = performance.now();
      this.points.push({ x, y, t: now });
      if (this.points.length > 48) this.points.shift();

      const first = this.points[0];
      const dx = x - first.x;
      const dy = y - first.y;
      this.updateStickVisual(dx, dy, true);

      if (!this.callbacks.isAirborne()) {
        if (dy > 16 && dy < 48 && Math.abs(dx) < 26) {
          this.callbacks.onManualChange('MANUAL');
        } else if (dy < -16 && dy > -48 && Math.abs(dx) < 26) {
          this.callbacks.onManualChange('NOSE_MANUAL');
        } else {
          this.callbacks.onManualChange('NONE');
        }

        if (dy > 12) {
          this.crouchAmount = Math.min(1, dy / 90);
          this.callbacks.onCrouchChange(this.crouchAmount);
        }
      }
    };

    const end = () => {
      clearTimeout(this.holdTimer);
      this.updateStickVisual(0, 0, false);

      if (this.callbacks.isAirborne()) {
        if (this.points.length >= 3) {
          const p0 = this.points[0];
          const pLast = this.points[this.points.length - 1];
          if (Math.hypot(pLast.x - p0.x, pLast.y - p0.y) > 36) {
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
      if (this.activeTouchId !== null) return;
      const t = e.changedTouches[0];
      this.activeTouchId = t.identifier;
      start(t.clientX, t.clientY);
    }, { passive: false });

    this.zoneEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.activeTouchId) {
          move(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    const onTouchEnd = (e: TouchEvent) => {
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeTouchId) {
          this.activeTouchId = null;
          end();
          break;
        }
      }
    };

    this.zoneEl.addEventListener('touchend', onTouchEnd);
    this.zoneEl.addEventListener('touchcancel', onTouchEnd);

    this.zoneEl.addEventListener('mousedown', (e) => {
      this.isMouseDown = true;
      start(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.isMouseDown) move(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (this.isMouseDown) {
        this.isMouseDown = false;
        end();
      }
    });
  }

  private analyzeGroundGesture() {
    if (this.points.length < 3) return;

    const startPt = this.points[0];
    const endPt = this.points[this.points.length - 1];

    let bottomIdx = 0;
    let topIdx = 0;
    for (let i = 1; i < this.points.length; i++) {
      if (this.points[i].y > this.points[bottomIdx].y) bottomIdx = i;
      if (this.points[i].y < this.points[topIdx].y) topIdx = i;
    }

    const bottomPt = this.points[bottomIdx];
    const topPt = this.points[topIdx];

    // 1. Nollie линейка (вверх -> вниз)
    const pullUpForNollie = startPt.y - topPt.y;
    const flickDownForNollie = endPt.y - topPt.y;
    if (pullUpForNollie > 20 && flickDownForNollie > 34 && topIdx < this.points.length - 1) {
      const flickDx = endPt.x - topPt.x;
      const scoopDx = topPt.x - startPt.x;
      const dt = Math.max(16, endPt.t - topPt.t);
      const speed = flickDownForNollie / dt;
      const popMult = Math.min(1.28, Math.max(0.84, 0.8 + speed * 0.3));
      const hasScoop = Math.abs(scoopDx) > 22;

      let trick = TRICK_CATALOG.NOLLIE;
      if (hasScoop && scoopDx < -22 && flickDx > 16) trick = TRICK_CATALOG.NOLLIE_TRE_FLIP;
      else if (hasScoop && scoopDx > 22 && flickDx < -16) trick = TRICK_CATALOG.NOLLIE_LASER_FLIP;
      else if (hasScoop && Math.abs(flickDx) <= 22) {
        trick = scoopDx < 0 ? TRICK_CATALOG.NOLLIE_FS_SHUVIT : TRICK_CATALOG.NOLLIE_POP_SHUVIT;
      } else if (flickDx < -22) {
        if (scoopDx > 16) trick = TRICK_CATALOG.NOLLIE_HARDFLIP;
        else trick = speed > 1.55 ? TRICK_CATALOG.NOLLIE_DOUBLE_KICKFLIP : TRICK_CATALOG.NOLLIE_KICKFLIP;
      } else if (flickDx > 22) {
        if (scoopDx < -16) trick = TRICK_CATALOG.NOLLIE_INWARD_HEELFLIP;
        else trick = speed > 1.55 ? TRICK_CATALOG.NOLLIE_DOUBLE_HEELFLIP : TRICK_CATALOG.NOLLIE_HEELFLIP;
      }
      this.callbacks.onTrick(trick, popMult);
      return;
    }

    // 2. Стандартная стойка (вниз -> вверх / дуга)
    const pullDown = bottomPt.y - startPt.y;
    const flickUp = bottomPt.y - endPt.y;
    if (flickUp < 30) return;

    const flickDx = endPt.x - bottomPt.x;
    const scoopDx = bottomPt.x - startPt.x;
    const dt = Math.max(16, endPt.t - bottomPt.t);
    const speed = flickUp / dt;
    const popMultiplier = Math.min(1.32, Math.max(0.8, 0.78 + speed * 0.32 + (pullDown / 180) * 0.25));

    const hasScoop = Math.abs(scoopDx) > 20;
    const bigScoop = Math.abs(scoopDx) > 46;
    const angle = Math.atan2(-flickUp, flickDx) * (180 / Math.PI);

    let trick: TrickDefinition = TRICK_CATALOG.OLLIE;

    if (hasScoop && scoopDx < -20 && flickDx > 16) {
      trick = bigScoop ? TRICK_CATALOG.TRE_FLIP : TRICK_CATALOG.VARIAL_KICKFLIP;
    } else if (hasScoop && scoopDx > 20 && flickDx < -16) {
      trick = bigScoop ? TRICK_CATALOG.LASER_FLIP : TRICK_CATALOG.VARIAL_HEELFLIP;
    } else if (hasScoop && Math.abs(flickDx) <= 20) {
      if (scoopDx < 0) trick = bigScoop ? TRICK_CATALOG.SHUVIT_360 : TRICK_CATALOG.POP_SHUVIT;
      else trick = bigScoop ? TRICK_CATALOG.FS_SHUVIT_360 : TRICK_CATALOG.FS_POP_SHUVIT;
    } else if (angle < -104) {
      if (scoopDx > 16) trick = bigScoop ? TRICK_CATALOG.HARDFLIP_360 : TRICK_CATALOG.HARDFLIP;
      else if (speed > 1.85) trick = TRICK_CATALOG.TRIPLE_KICKFLIP;
      else if (speed > 1.35) trick = TRICK_CATALOG.DOUBLE_KICKFLIP;
      else trick = TRICK_CATALOG.KICKFLIP;
    } else if (angle > -76) {
      if (scoopDx < -16) trick = bigScoop ? TRICK_CATALOG.INWARD_HEELFLIP_360 : TRICK_CATALOG.INWARD_HEELFLIP;
      else if (speed > 1.85) trick = TRICK_CATALOG.TRIPLE_HEELFLIP;
      else if (speed > 1.35) trick = TRICK_CATALOG.DOUBLE_HEELFLIP;
      else trick = TRICK_CATALOG.HEELFLIP;
    }

    this.callbacks.onTrick(trick, popMultiplier);
  }
}
