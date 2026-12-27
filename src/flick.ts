import { TRICK_CATALOG, TrickDefinition } from './physicsConfig';

interface Point {
  x: number;
  y: number;
  t: number;
}

export type ManualType = 'NONE' | 'MANUAL' | 'NOSE_MANUAL';
export type StanceWindup = 'NONE' | 'TAIL' | 'NOSE';

export class FlickController {
  private points: Point[] = [];
  private activeTouchId: number | null = null;
  private isMouseDown = false;
  private holdTimer: number | undefined;
  public crouchAmount = 0;
  public windup: StanceWindup = 'NONE';
  public ltPressed = false;
  public rtPressed = false;

  constructor(
    private zoneEl: HTMLElement,
    private dotEl: HTMLElement,
    private callbacks: {
      onTrick: (trick: TrickDefinition, popMultiplier: number) => void;
      onGrab: (grab: TrickDefinition | null, tweaked: boolean) => void;
      onAirFlip: (lateTrick: TrickDefinition) => void;
      onDarkcatch: () => void;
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
      this.dotEl.style.opacity = '0.72';
      this.dotEl.style.background = 'rgba(253, 224, 71, 0.9)';
      return;
    }
    const maxR = 40;
    const dist = Math.hypot(dx * 0.58, dy * 0.58);
    const scale = dist > maxR ? maxR / dist : 1;
    this.dotEl.style.transform = `translate(${dx * 0.58 * scale}px, ${dy * 0.58 * scale}px)`;
    this.dotEl.style.opacity = '1';

    if (this.windup === 'NOSE') {
      this.dotEl.style.background = 'rgba(56, 189, 248, 0.98)'; // Голубой = Nollie Stance
    } else if (this.windup === 'TAIL') {
      this.dotEl.style.background = 'rgba(250, 204, 21, 0.98)'; // Золотой = Ollie Stance
    }
  }

  private bindEvents() {
    const start = (x: number, y: number) => {
      this.points = [{ x, y, t: performance.now() }];
      this.windup = 'NONE';
      this.updateStickVisual(0, 0, true);

      if (this.callbacks.isAirborne() && !this.ltPressed && !this.rtPressed) {
        this.holdTimer = window.setTimeout(() => {
          if ((this.activeTouchId !== null || this.isMouseDown) && this.points.length <= 4) {
            this.callbacks.onDarkcatch();
          }
        }, 95);
      }
    };

    const move = (x: number, y: number) => {
      const now = performance.now();
      this.points.push({ x, y, t: now });
      if (this.points.length > 56) this.points.shift();

      const first = this.points[0];
      const dx = x - first.x;
      const dy = y - first.y;

      // Определяем фазу загрузки тейла (Ollie) или ноуза (Nollie)
      if (!this.callbacks.isAirborne()) {
        if (dy > 14 && this.windup !== 'NOSE') {
          this.windup = 'TAIL';
        } else if (dy < -14 && this.windup !== 'TAIL') {
          this.windup = 'NOSE';
        }

        // Мануал / Ноуз-мануал при легком удержании стика без резкого щелчка
        if (dy > 15 && dy < 44 && Math.abs(dx) < 28) {
          this.callbacks.onManualChange('MANUAL');
        } else if (dy < -15 && dy > -44 && Math.abs(dx) < 28) {
          this.callbacks.onManualChange('NOSE_MANUAL');
        } else {
          this.callbacks.onManualChange('NONE');
        }

        if (Math.abs(dy) > 12) {
          this.crouchAmount = Math.min(1, Math.abs(dy) / 85);
          this.callbacks.onCrouchChange(this.crouchAmount);
        }
      } else if (this.ltPressed || this.rtPressed) {
        // В воздухе с триггером LT/RT: 8 направлений правого стика = ГРАБЫ + TWEAK
        const grab = this.resolveAirGrab(dx, dy);
        const tweaked = Math.hypot(dx, dy) > 46;
        this.callbacks.onGrab(grab, tweaked);
      }

      this.updateStickVisual(dx, dy, true);
    };

    const end = () => {
      clearTimeout(this.holdTimer);

      if (this.callbacks.isAirborne()) {
        if (this.ltPressed || this.rtPressed) {
          this.callbacks.onGrab(null, false);
        } else {
          this.analyzeAirLateFlip();
        }
      } else {
        this.analyzeGroundGesture();
      }

      this.windup = 'NONE';
      this.crouchAmount = 0;
      this.callbacks.onCrouchChange(0);
      this.points = [];
      this.updateStickVisual(0, 0, false);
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

  private resolveAirGrab(dx: number, dy: number): TrickDefinition | null {
    const dist = Math.hypot(dx, dy);
    if (dist < 14) return null;
    const deg = Math.atan2(dy, dx) * (180 / Math.PI); // -90 вверх, 90 вниз, 0 вправо, 180 влево

    // BothTriggers (LT + RT): Christ Air / Miracle Whip / Superdude
    if (this.ltPressed && this.rtPressed) {
      if (deg < -45 && deg > -135) return TRICK_CATALOG.GRAB_SUPERDUDE;
      if (deg > 45 && deg < 135) return TRICK_CATALOG.GRAB_MIRACLE_WHIP;
      return TRICK_CATALOG.GRAB_CHRIST_AIR;
    }

    // Правый триггер (RT) или Левый триггер (LT) — 8 секторов
    if (this.rtPressed) {
      if (deg >= -22.5 && deg < 22.5) return TRICK_CATALOG.GRAB_INDY;
      if (deg >= 22.5 && deg < 67.5) return TRICK_CATALOG.GRAB_STIFFY;
      if (deg >= 67.5 && deg < 112.5) return TRICK_CATALOG.GRAB_TAILGRAB;
      if (deg >= 112.5 && deg < 157.5) return TRICK_CATALOG.GRAB_BENIHANA;
      if (deg >= 157.5 || deg < -157.5) return TRICK_CATALOG.GRAB_STALEFISH;
      if (deg >= -157.5 && deg < -112.5) return TRICK_CATALOG.GRAB_MADONNA;
      if (deg >= -112.5 && deg < -67.5) return TRICK_CATALOG.GRAB_NOSEGRAB;
      return TRICK_CATALOG.GRAB_CRAIL;
    } else {
      if (deg >= -22.5 && deg < 22.5) return TRICK_CATALOG.GRAB_MUTE;
      if (deg >= 22.5 && deg < 67.5) return TRICK_CATALOG.GRAB_SEATBELT;
      if (deg >= 67.5 && deg < 112.5) return TRICK_CATALOG.GRAB_ROCKET;
      if (deg >= 112.5 && deg < 157.5) return TRICK_CATALOG.GRAB_JUDO;
      if (deg >= 157.5 || deg < -157.5) return TRICK_CATALOG.GRAB_MELON;
      if (deg >= -157.5 && deg < -112.5) return TRICK_CATALOG.GRAB_METHOD;
      if (deg >= -112.5 && deg < -67.5) return TRICK_CATALOG.GRAB_NOSEGRAB;
      return TRICK_CATALOG.GRAB_CRAIL;
    }
  }

  private analyzeAirLateFlip() {
    if (this.points.length < 3) return;
    const p0 = this.points[0];
    const p1 = this.points[this.points.length - 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    if (Math.hypot(dx, dy) < 34) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      this.callbacks.onAirFlip(dx < 0 ? TRICK_CATALOG.KICKFLIP : TRICK_CATALOG.HEELFLIP);
    } else {
      this.callbacks.onAirFlip(dy < 0 ? TRICK_CATALOG.POP_SHUVIT : TRICK_CATALOG.NOLLIE_POP_SHUVIT);
    }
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

    // --- ВЕТКА 1: NOLLIE ЛИНЕЙКА (фаза WINDUP === 'NOSE' или точка разворота наверху) ---
    const flickDown = endPt.y - topPt.y;
    const pullUp = startPt.y - topPt.y;
    if ((this.windup === 'NOSE' || pullUp > 14) && flickDown > 26 && topIdx < this.points.length - 1) {
      const flickDx = endPt.x - topPt.x;
      const scoopDx = topPt.x - startPt.x;
      const dt = Math.max(16, endPt.t - topPt.t);
      const speed = flickDown / dt;
      const popMult = Math.min(1.28, Math.max(0.84, 0.82 + speed * 0.28 + (pullUp / 160) * 0.2));

      const hasScoop = Math.abs(scoopDx) > 18;
      const bigScoop = Math.abs(scoopDx) > 42;
      const angle = Math.atan2(flickDown, flickDx) * (180 / Math.PI); // 90 ровно вниз

      let trick = TRICK_CATALOG.NOLLIE;

      if (hasScoop && scoopDx < -18 && flickDx > 14) {
        trick = bigScoop ? TRICK_CATALOG.NOLLIE_TRE_FLIP : TRICK_CATALOG.NOLLIE_VARIAL_KICKFLIP;
      } else if (hasScoop && scoopDx > 18 && flickDx < -14) {
        trick = bigScoop ? TRICK_CATALOG.NOLLIE_LASER_FLIP : TRICK_CATALOG.NOLLIE_VARIAL_HEELFLIP;
      } else if (hasScoop && Math.abs(flickDx) <= 18) {
        if (scoopDx < 0) trick = bigScoop ? TRICK_CATALOG.NOLLIE_FS_360_SHUVIT : TRICK_CATALOG.NOLLIE_FS_SHUVIT;
        else trick = bigScoop ? TRICK_CATALOG.NOLLIE_360_SHUVIT : TRICK_CATALOG.NOLLIE_POP_SHUVIT;
      } else if (angle > 104) {
        if (scoopDx > 14) trick = bigScoop ? TRICK_CATALOG.NOLLIE_360_HARDFLIP : TRICK_CATALOG.NOLLIE_HARDFLIP;
        else if (speed > 2.2) trick = TRICK_CATALOG.NOLLIE_QUAD_KICKFLIP;
        else if (speed > 1.75) trick = TRICK_CATALOG.NOLLIE_TRIPLE_KICKFLIP;
        else if (speed > 1.3) trick = TRICK_CATALOG.NOLLIE_DOUBLE_KICKFLIP;
        else trick = TRICK_CATALOG.NOLLIE_KICKFLIP;
      } else if (angle < 76) {
        if (scoopDx < -14) trick = bigScoop ? TRICK_CATALOG.NOLLIE_360_INWARD_HEELFLIP : TRICK_CATALOG.NOLLIE_INWARD_HEELFLIP;
        else if (speed > 2.2) trick = TRICK_CATALOG.NOLLIE_QUAD_HEELFLIP;
        else if (speed > 1.75) trick = TRICK_CATALOG.NOLLIE_TRIPLE_HEELFLIP;
        else if (speed > 1.3) trick = TRICK_CATALOG.NOLLIE_DOUBLE_HEELFLIP;
        else trick = TRICK_CATALOG.NOLLIE_HEELFLIP;
      }

      this.callbacks.onTrick(trick, popMult);
      return;
    }

    // --- ВЕТКА 2: OLLIE ЛИНЕЙКА (фаза WINDUP === 'TAIL' или щелчок вниз -> вверх) ---
    const pullDown = bottomPt.y - startPt.y;
    const flickUp = bottomPt.y - endPt.y;
    if (flickUp < 26) return;

    const flickDx = endPt.x - bottomPt.x;
    const scoopDx = bottomPt.x - startPt.x;
    const dt = Math.max(16, endPt.t - bottomPt.t);
    const speed = flickUp / dt;
    const popMultiplier = Math.min(1.32, Math.max(0.82, 0.8 + speed * 0.3 + (pullDown / 160) * 0.24));

    const hasScoop = Math.abs(scoopDx) > 18;
    const bigScoop = Math.abs(scoopDx) > 42;
    const angle = Math.atan2(-flickUp, flickDx) * (180 / Math.PI); // -90 ровно вверх

    let trick: TrickDefinition = TRICK_CATALOG.OLLIE;

    if (hasScoop && scoopDx < -18 && flickDx > 14) {
      trick = bigScoop ? TRICK_CATALOG.TRE_FLIP : TRICK_CATALOG.VARIAL_KICKFLIP;
    } else if (hasScoop && scoopDx > 18 && flickDx < -14) {
      trick = bigScoop ? TRICK_CATALOG.LASER_FLIP : TRICK_CATALOG.VARIAL_HEELFLIP;
    } else if (hasScoop && Math.abs(flickDx) <= 18) {
      if (scoopDx < 0) trick = bigScoop ? TRICK_CATALOG.SHUVIT_360 : TRICK_CATALOG.POP_SHUVIT;
      else trick = bigScoop ? TRICK_CATALOG.FS_SHUVIT_360 : TRICK_CATALOG.FS_POP_SHUVIT;
    } else if (angle < -104) {
      if (scoopDx > 14) trick = bigScoop ? TRICK_CATALOG.HARDFLIP_360 : TRICK_CATALOG.HARDFLIP;
      else if (speed > 2.2) trick = TRICK_CATALOG.QUAD_KICKFLIP;
      else if (speed > 1.75) trick = TRICK_CATALOG.TRIPLE_KICKFLIP;
      else if (speed > 1.3) trick = TRICK_CATALOG.DOUBLE_KICKFLIP;
      else trick = TRICK_CATALOG.KICKFLIP;
    } else if (angle > -76) {
      if (scoopDx < -14) trick = bigScoop ? TRICK_CATALOG.INWARD_HEELFLIP_360 : TRICK_CATALOG.INWARD_HEELFLIP;
      else if (speed > 2.2) trick = TRICK_CATALOG.QUAD_HEELFLIP;
      else if (speed > 1.75) trick = TRICK_CATALOG.TRIPLE_HEELFLIP;
      else if (speed > 1.3) trick = TRICK_CATALOG.DOUBLE_HEELFLIP;
      else trick = TRICK_CATALOG.HEELFLIP;
    }

    this.callbacks.onTrick(trick, popMultiplier);
  }
}
