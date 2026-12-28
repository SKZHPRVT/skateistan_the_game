import { ManualType, TrickDefinition } from '../core/types';
import { SK8_CONSTANTS } from '../physics/constants';
import { TRICK_CATALOG } from './trickCatalog';

interface StickSample {
  x: number;
  y: number;
  t: number;
}

export interface FlickCallbacks {
  isAirborne: () => boolean;
  onTrick: (trick: TrickDefinition, popMultiplier: number) => void;
  onManualChange: (manual: ManualType) => void;
  onCrouchChange: (crouch: number, bias: number) => void;
  onAirFlip: (lateTrick: TrickDefinition) => void;
  onDarkcatch: () => void;
  onGrab: (grab: TrickDefinition | null, tweaked: boolean) => void;
}

export class SetTrickAnalyzer {
  private samples: StickSample[] = [];
  private activeTouchId: number | null = null;
  private centerX = 0;
  private centerY = 0;
  private downTime = 0;
  private activeManual: ManualType = 'NONE';
  public ltPressed = false;
  public rtPressed = false;

  constructor(
    private zoneEl: HTMLElement,
    private knobEl: HTMLElement,
    private cb: FlickCallbacks
  ) {
    this.bindTouchEvents();
  }

  private bindTouchEvents() {
    this.zoneEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.activeTouchId !== null) return;
      const t = e.changedTouches[0];
      this.activeTouchId = t.identifier;
      this.centerX = t.clientX;
      this.centerY = t.clientY;
      this.downTime = performance.now();
      this.samples = [{ x: 0, y: 0, t: this.downTime }];
      this.knobEl.style.opacity = '1';
      this.knobEl.style.transform = 'translate(0px, 0px)';
    }, { passive: false });

    this.zoneEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.activeTouchId) {
          const dx = t.clientX - this.centerX;
          const dy = t.clientY - this.centerY;
          const maxR = 46;
          const nx = Math.max(-1, Math.min(1, dx / maxR));
          const ny = Math.max(-1, Math.min(1, -dy / maxR));
          this.samples.push({ x: nx, y: ny, t: performance.now() });

          const dist = Math.hypot(dx * 0.6, dy * 0.6);
          const scale = dist > 40 ? 40 / dist : 1;
          this.knobEl.style.transform = `translate(${dx * 0.6 * scale}px, ${dy * 0.6 * scale}px)`;
          this.evaluateLiveHold(nx, ny);
          break;
        }
      }
    }, { passive: false });

    const onEnd = (e: TouchEvent) => {
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeTouchId) {
          this.activeTouchId = null;
          this.knobEl.style.transform = 'translate(0px, 0px)';
          this.knobEl.style.opacity = '0.7';
          this.cb.onCrouchChange(0, 0);
          if (this.cb.isAirborne()) {
            this.analyzeAirFlick();
            this.cb.onGrab(null, false);
          } else {
            this.analyzeGroundFlick();
          }
          this.samples = [];
          if (this.activeManual !== 'NONE') {
            this.activeManual = 'NONE';
            this.cb.onManualChange('NONE');
          }
          break;
        }
      }
    };

    this.zoneEl.addEventListener('touchend', onEnd);
    this.zoneEl.addEventListener('touchcancel', onEnd);
  }

  private evaluateLiveHold(nx: number, ny: number) {
    const holdMs = performance.now() - this.downTime;

    if (this.cb.isAirborne()) {
      this.cb.onCrouchChange(0, 0);
      if (this.ltPressed || this.rtPressed) {
        const tweaked = Math.hypot(nx, ny) > 0.72;
        const grab = this.resolveGrab(nx, ny, this.ltPressed, this.rtPressed);
        this.cb.onGrab(grab, tweaked);
      } else if (holdMs > 110 && Math.hypot(nx, ny) < 0.25) {
        this.cb.onDarkcatch();
      }
      return;
    }

    // Присед ollie_antici: ny < 0 -> вес на тейле (+1), ny > 0 -> вес на ноузе (-1)
    if (Math.abs(ny) > 0.22) {
      const crouchCharge = Math.min(1, Math.max(0.28, holdMs / SK8_CONSTANTS.anticipationMaxMs));
      const bias = ny < 0 ? 1 : -1;
      this.cb.onCrouchChange(crouchCharge, bias);
    } else {
      this.cb.onCrouchChange(0, 0);
    }

    // manualHoldTimer из эталона: вход в Manual при легком удержании
    if (holdMs > 260) {
      if (ny < -0.26 && ny > -0.64 && Math.abs(nx) < 0.35) {
        this.setManual('MANUAL');
      } else if (ny > 0.26 && ny < 0.64 && Math.abs(nx) < 0.35) {
        this.setManual('NOSE_MANUAL');
      } else {
        this.setManual('NONE');
      }
    }
  }

  private resolveGrab(nx: number, ny: number, lt: boolean, rt: boolean): TrickDefinition {
    if (lt && rt) {
      if (ny > 0.45) return TRICK_CATALOG.GRAB_ROCKET;
      return TRICK_CATALOG.GRAB_CHRIST_AIR;
    }
    if (ny > 0.45) return TRICK_CATALOG.GRAB_NOSEGRAB;
    if (ny < -0.45) return TRICK_CATALOG.GRAB_TAILGRAB;
    if (rt) {
      if (nx < -0.35) return TRICK_CATALOG.GRAB_BENIHANA;
      if (nx > 0.35) return TRICK_CATALOG.GRAB_STALEFISH;
      return TRICK_CATALOG.GRAB_INDY;
    }
    if (nx > 0.35) return TRICK_CATALOG.GRAB_METHOD;
    return TRICK_CATALOG.GRAB_MELON;
  }

  private setManual(next: ManualType) {
    if (this.activeManual !== next) {
      this.activeManual = next;
      this.cb.onManualChange(next);
    }
  }

  private analyzeAirFlick() {
    if (this.samples.length < 2) return;
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    if (Math.hypot(dx, dy) < 0.35) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      this.cb.onAirFlip(dx < 0 ? TRICK_CATALOG.KICKFLIP : TRICK_CATALOG.HEELFLIP);
    } else {
      this.cb.onAirFlip(dx <= 0 ? TRICK_CATALOG.POP_SHUVIT : TRICK_CATALOG.FS_POP_SHUVIT);
    }
  }

  private analyzeGroundFlick() {
    if (this.samples.length < 2) return;

    let minY = 0;
    let maxY = 0;
    let minYIdx = 0;
    let maxYIdx = 0;
    let scoopMinX = 0;
    let scoopMaxX = 0;

    this.samples.forEach((s, idx) => {
      if (s.y < minY) { minY = s.y; minYIdx = idx; }
      if (s.y > maxY) { maxY = s.y; maxYIdx = idx; }
      if (s.x < scoopMinX) scoopMinX = s.x;
      if (s.x > scoopMaxX) scoopMaxX = s.x;
    });

    const last = this.samples[this.samples.length - 1];
    const holdMs = last.t - this.downTime;
    const popMultiplier = Math.min(1.26, Math.max(0.88, 0.88 + (holdMs / SK8_CONSTANTS.anticipationMaxMs) * 0.38));

    if (minY < -0.35 && last.y - minY > 0.55 && minYIdx < this.samples.length - 1) {
      const endX = last.x;
      const hasLeftScoop = scoopMinX < -0.45;
      const hasRightScoop = scoopMaxX > 0.45;

      let trick = TRICK_CATALOG.OLLIE;
      if (hasLeftScoop && endX < -0.28) trick = TRICK_CATALOG.TRE_FLIP;
      else if (hasRightScoop && endX > 0.28) trick = TRICK_CATALOG.LASER_FLIP;
      else if (hasRightScoop && endX < -0.25) trick = TRICK_CATALOG.HARDFLIP;
      else if (hasLeftScoop && endX > 0.25) trick = TRICK_CATALOG.INWARD_HEEL;
      else if (hasLeftScoop && Math.abs(endX) <= 0.28) trick = TRICK_CATALOG.POP_SHUVIT;
      else if (hasRightScoop && Math.abs(endX) <= 0.28) trick = TRICK_CATALOG.FS_POP_SHUVIT;
      else if (endX < -0.3) trick = TRICK_CATALOG.KICKFLIP;
      else if (endX > 0.3) trick = TRICK_CATALOG.HEELFLIP;

      this.cb.onTrick(trick, popMultiplier);
      return;
    }

    if (maxY > 0.35 && maxY - last.y > 0.55 && maxYIdx < this.samples.length - 1) {
      const endX = last.x;
      let trick = TRICK_CATALOG.NOLLIE;
      if (scoopMaxX > 0.45 && endX < -0.25) trick = TRICK_CATALOG.NOLLIE_360_FLIP;
      else if (scoopMinX < -0.45 && endX < -0.25) trick = TRICK_CATALOG.NOLLIE_HARDFLIP;
      else if (endX < -0.3) trick = TRICK_CATALOG.NOLLIE_KICKFLIP;
      else if (endX > 0.3) trick = TRICK_CATALOG.NOLLIE_HEELFLIP;

      this.cb.onTrick(trick, popMultiplier);
    }
  }
}
