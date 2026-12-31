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
  isFlippingInAir: () => boolean;
  onTrick: (trick: TrickDefinition, popMultiplier: number) => void;
  onManualChange: (manual: ManualType) => void;
  onCrouchChange: (crouch: number, bias: number) => void;
  onAirFlip: (lateTrick: TrickDefinition, isUnderflip: boolean) => void;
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
  private trailPathEl: SVGPathElement | null = null;
  private trailFadeTimer: number | undefined;
  public ltPressed = false;
  public rtPressed = false;
  public rbPressed = false;
  public isGoofyStance = () => true;

  constructor(
    private zoneEl: HTMLElement,
    private knobEl: HTMLElement,
    private cb: FlickCallbacks
  ) {
    this.mountTrailSvg();
    this.bindTouchEvents();
  }

  private mountTrailSvg() {
    const pad = this.knobEl.parentElement;
    if (!pad) return;
    const ns = 'http://w3.org';
    const svg = document.createElementNS(ns, 'svg') as SVGSVGElement;
    if (!svg) return;
    svg.setAttribute('viewBox', '-58 -58 116 116');
    svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;');
    const path = document.createElementNS(ns, 'path') as SVGPathElement;
    if (!path) return;
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#fde047');
    path.setAttribute('stroke-width', '4');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('opacity', '0');
    svg.appendChild(path);
    pad.insertBefore(svg, this.knobEl);
    this.trailPathEl = path;
  }

  private renderTrail(color = '#fde047', keepMs = 0) {
    if (!this.trailPathEl) return;
    clearTimeout(this.trailFadeTimer);
    if (this.samples.length < 2) {
      this.trailPathEl.setAttribute('opacity', '0');
      return;
    }
    const d = this.samples
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${(s.x * 42).toFixed(1)} ${(-s.y * 42).toFixed(1)}`)
      .join(' ');
    this.trailPathEl.setAttribute('d', d);
    this.trailPathEl.setAttribute('stroke', color);
    this.trailPathEl.setAttribute('opacity', '0.92');
    if (keepMs > 0) {
      this.trailFadeTimer = window.setTimeout(() => {
        if (this.trailPathEl) this.trailPathEl.setAttribute('opacity', '0');
      }, keepMs);
    }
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
      this.renderTrail();
    }, { passive: false });

    this.zoneEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.activeTouchId) {
          const dx = t.clientX - this.centerX;
          const dy = t.clientY - this.centerY;
          const maxR = 44;
          const nx = Math.max(-1, Math.min(1, dx / maxR));
          const ny = Math.max(-1, Math.min(1, -dy / maxR));
          this.samples.push({ x: nx, y: ny, t: performance.now() });
          this.renderTrail('#fde047', 0);

          const dist = Math.hypot(dx * 0.62, dy * 0.62);
          const scale = dist > 40 ? 40 / dist : 1;
          this.knobEl.style.transform = `translate(${dx * 0.62 * scale}px, ${dy * 0.62 * scale}px)`;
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
          let matched = false;
          if (this.cb.isAirborne()) {
            matched = this.analyzeAirFlick();
            if (!this.ltPressed && !this.rtPressed) {
              this.cb.onGrab(null, false);
            }
          } else {
            matched = this.analyzeGroundFlick();
          }
          this.renderTrail(matched ? '#4ade80' : '#94a3b8', 320);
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
      } else if (holdMs > 120 && Math.hypot(nx, ny) < 0.25) {
        this.cb.onDarkcatch();
      }
      return;
    }

    if (Math.abs(ny) > 0.18) {
      const crouchCharge = Math.min(1, Math.max(0.28, holdMs / SK8_CONSTANTS.anticipationMaxMs));
      const bias = ny < 0 ? 1 : -1;
      this.cb.onCrouchChange(crouchCharge, bias);
    } else {
      this.cb.onCrouchChange(0, 0);
    }

    if (holdMs > 260) {
      if (ny < -0.24 && Math.abs(nx) < 0.38) {
        this.setManual('MANUAL');
      } else if (ny > 0.24 && Math.abs(nx) < 0.38) {
        this.setManual('NOSE_MANUAL');
      } else {
        this.setManual('NONE');
      }
    }
  }

  public resolveGrab(nx: number, ny: number, lt: boolean, rt: boolean): TrickDefinition {
    // LT + RT (Double Grabs: ROCKET_AIR, CHRIST_AIR, STIFFY, AIRWALK, NO_FOOT_AIR)
    if (lt && rt) {
      if (ny > 0.42) return TRICK_CATALOG.GRAB_ROCKET;
      if (ny < -0.42) return TRICK_CATALOG.GRAB_STIFFY;
      if (nx < -0.35) return TRICK_CATALOG.GRAB_AIRWALK;
      if (nx > 0.55) return TRICK_CATALOG.GRAB_NO_FOOT_AIR;
      if (nx > 0.25) return TRICK_CATALOG.GRAB_ONE_FOOT_AIR;
      return TRICK_CATALOG.GROUND_DOUBLE_GRAB;
    }
    const isBsHand = this.isGoofyStance() ? lt : rt;
    // Backside-hand grabs (Indy, Mute, Stalefish, Benihana, Nosegrab, Tailgrab, Tuck Knee, Seatbelt)
    if (isBsHand) {
      if (ny > 0.48 && nx < -0.25) return TRICK_CATALOG.GRAB_MUTE;
      if (ny > 0.48 && nx > 0.25) return TRICK_CATALOG.GRAB_SEATBELT;
      if (ny > 0.45) return TRICK_CATALOG.GRAB_NOSEGRAB;
      if (ny < -0.45) return TRICK_CATALOG.GRAB_TAILGRAB;
      if (nx < -0.38) return TRICK_CATALOG.GRAB_BENIHANA;
      if (nx > 0.38) return TRICK_CATALOG.GRAB_STALEFISH;
      if (Math.abs(nx) > 0.18 && ny < -0.18) return TRICK_CATALOG.GRAB_TUCK_KNEE;
      return TRICK_CATALOG.GRAB_INDY;
    }
    // Frontside-hand grabs (Melon, Method, Japan, Nosebone, Tailbone, Crail, Cross Bone)
    if (ny > 0.48 && nx > 0.25) return TRICK_CATALOG.GRAB_JAPAN;
    if (ny > 0.48 && nx < -0.25) return TRICK_CATALOG.GRAB_CRAIL;
    if (ny > 0.45) return TRICK_CATALOG.GRAB_NOSEBONE;
    if (ny < -0.45) return TRICK_CATALOG.GRAB_TAILBONE;
    if (nx > 0.35) return TRICK_CATALOG.GRAB_METHOD;
    if (nx < -0.35) return TRICK_CATALOG.GRAB_CROSS_BONE;
    return TRICK_CATALOG.GRAB_MELON;
  }

  private setManual(next: ManualType) {
    if (this.activeManual !== next) {
      this.activeManual = next;
      this.cb.onManualChange(next);
    }
  }

  private analyzeAirFlick(): boolean {
    if (this.samples.length < 2) return false;
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    if (Math.hypot(dx, dy) < 0.32) return false;

    // Underflip: если доска уже крутит флип, а игрок резко бьёт стиком в горизонталь
    if (this.cb.isFlippingInAir() && Math.abs(dx) > 0.42 && Math.abs(dy) < 0.35) {
      this.cb.onAirFlip(dx < 0 ? TRICK_CATALOG.UNDERFLIP_KICK : TRICK_CATALOG.UNDERFLIP_HEEL, true);
      return true;
    }

    // Late Backfoot Flips при свайпе вниз-вбок в воздухе
    if (dy < -0.32 && Math.abs(dx) > 0.26) {
      this.cb.onAirFlip(dx < 0 ? TRICK_CATALOG.LATE_BACKFOOT_KICKFLIP : TRICK_CATALOG.LATE_BACKFOOT_HEELFLIP, false);
      return true;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      this.cb.onAirFlip(dx < 0 ? TRICK_CATALOG.LATE_KICKFLIP : TRICK_CATALOG.LATE_HEELFLIP, false);
    } else {
      this.cb.onAirFlip(dx <= 0 ? TRICK_CATALOG.LATE_SHUVIT : TRICK_CATALOG.LATE_FS_SHUVIT, false);
    }
    return true;
  }

  private analyzeGroundFlick(): boolean {
    if (this.samples.length < 2) return false;

    let minY = 0;
    let maxY = 0;
    let minYIdx = 0;
    let maxYIdx = 0;
    let bottomScoopMinX = 0;
    let bottomScoopMaxX = 0;
    let topScoopMinX = 0;
    let topScoopMaxX = 0;

    this.samples.forEach((s, idx) => {
      if (s.y < minY) { minY = s.y; minYIdx = idx; }
      if (s.y > maxY) { maxY = s.y; maxYIdx = idx; }
      if (s.y < -0.15) {
        if (s.x < bottomScoopMinX) bottomScoopMinX = s.x;
        if (s.x > bottomScoopMaxX) bottomScoopMaxX = s.x;
      }
      if (s.y > 0.15) {
        if (s.x < topScoopMinX) topScoopMinX = s.x;
        if (s.x > topScoopMaxX) topScoopMaxX = s.x;
      }
    });

    const last = this.samples[this.samples.length - 1];
    const prev = this.samples[Math.max(0, this.samples.length - 2)];
    const endHoldMs = last.t - prev.t;
    const isDoubleFlipHold = endHoldMs > 125;

    const holdMs = Math.max(SK8_CONSTANTS.anticipationMinMs, last.t - this.downTime);
    const chargeT = Math.min(1, (holdMs - SK8_CONSTANTS.anticipationMinMs) / (SK8_CONSTANTS.anticipationMaxMs - SK8_CONSTANTS.anticipationMinMs));
    const popMultiplier = 0.86 + chargeT * 0.42;

    // 1. Классический щелчок (вниз -> вверх)
    if (minY < -0.26 && last.y - minY > 0.44 && minYIdx < this.samples.length - 1) {
      const endX = last.x;
      const leftScoopDepth = -bottomScoopMinX;
      const rightScoopDepth = bottomScoopMaxX;

      let trick = TRICK_CATALOG.OLLIE;

      if (leftScoopDepth > 0.88 && endX > 0.35) {
        trick = TRICK_CATALOG.FLIP_540;
      } else if (leftScoopDepth > 0.72 && endX > 0.22) {
        trick = TRICK_CATALOG.TRE_FLIP;
      } else if (rightScoopDepth > 0.72 && endX < -0.22) {
        trick = TRICK_CATALOG.LASER_FLIP;
      } else if (leftScoopDepth > 0.36 && endX > 0.22) {
        trick = TRICK_CATALOG.VARIAL_KICKFLIP;
      } else if (rightScoopDepth > 0.36 && endX < -0.22) {
        trick = TRICK_CATALOG.VARIAL_HEELFLIP;
      } else if (rightScoopDepth > 0.68 && endX > 0.24) {
        trick = TRICK_CATALOG.HARDFLIP_360;
      } else if (leftScoopDepth > 0.68 && endX < -0.24) {
        trick = TRICK_CATALOG.INWARD_HEEL_360;
      } else if (rightScoopDepth > 0.35 && endX > 0.24) {
        trick = TRICK_CATALOG.HARDFLIP;
      } else if (leftScoopDepth > 0.35 && endX < -0.24) {
        trick = TRICK_CATALOG.INWARD_HEEL;
      } else if (leftScoopDepth > 0.74 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.SHUVIT_360;
      } else if (rightScoopDepth > 0.74 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.FS_SHUVIT_360;
      } else if (leftScoopDepth > 0.36 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.POP_SHUVIT;
      } else if (rightScoopDepth > 0.36 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.FS_POP_SHUVIT;
      } else if (endX < -0.26) {
        trick = isDoubleFlipHold ? TRICK_CATALOG.DOUBLE_KICKFLIP : TRICK_CATALOG.KICKFLIP;
      } else if (endX > 0.26) {
        trick = isDoubleFlipHold ? TRICK_CATALOG.DOUBLE_HEELFLIP : TRICK_CATALOG.HEELFLIP;
      }

      this.cb.onTrick(trick, popMultiplier);
      return true;
    }

    // 2. Нолли-щелчок (вверх -> вниз)
    if (maxY > 0.26 && maxY - last.y > 0.44 && maxYIdx < this.samples.length - 1) {
      const endX = last.x;
      const rightTopDepth = topScoopMaxX;
      const leftTopDepth = -topScoopMinX;

      let trick = TRICK_CATALOG.NOLLIE;

      if (rightTopDepth > 0.72 && endX < -0.22) {
        trick = TRICK_CATALOG.NOLLIE_360_FLIP;
      } else if (leftTopDepth > 0.72 && endX > 0.22) {
        trick = TRICK_CATALOG.NOLLIE_LASER_FLIP;
      } else if (rightTopDepth > 0.36 && endX < -0.22) {
        trick = TRICK_CATALOG.NOLLIE_VARIAL_KICKFLIP;
      } else if (leftTopDepth > 0.36 && endX > 0.22) {
        trick = TRICK_CATALOG.NOLLIE_VARIAL_HEELFLIP;
      } else if (leftTopDepth > 0.35 && endX < -0.24) {
        trick = TRICK_CATALOG.NOLLIE_HARDFLIP;
      } else if (rightTopDepth > 0.35 && endX > 0.24) {
        trick = TRICK_CATALOG.NOLLIE_INWARD_HEEL;
      } else if (rightTopDepth > 0.74 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.NOLLIE_360_SHUVIT;
      } else if (leftTopDepth > 0.74 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.NOLLIE_FS_360_SHUVIT;
      } else if (rightTopDepth > 0.36 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.NOLLIE_POP_SHUVIT;
      } else if (leftTopDepth > 0.36 && Math.abs(endX) <= 0.24) {
        trick = TRICK_CATALOG.NOLLIE_FS_POP_SHUVIT;
      } else if (endX < -0.26) {
        trick = isDoubleFlipHold ? TRICK_CATALOG.NOLLIE_DOUBLE_KICKFLIP : TRICK_CATALOG.NOLLIE_KICKFLIP;
      } else if (endX > 0.26) {
        trick = isDoubleFlipHold ? TRICK_CATALOG.NOLLIE_DOUBLE_HEELFLIP : TRICK_CATALOG.NOLLIE_HEELFLIP;
      }

      this.cb.onTrick(trick, popMultiplier);
      return true;
    }

    return false;
  }
}
