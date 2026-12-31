import { TrickDefinition } from '../core/types';
import { TRICK_CATALOG } from './trickCatalog';

export interface FlickCallbacks {
  isAirborne?: () => boolean;
  isFlippingInAir?: () => boolean;
  onOllie?: (trick: TrickDefinition, popMultiplier: number) => void;
  onTrick?: (trick: TrickDefinition, popMultiplier: number) => void;
  onAirGrab?: (grab: TrickDefinition | null) => void;
  onGrab?: (grab: TrickDefinition | null, tweaked: boolean) => void;
  onDarkcatch?: () => void;
  onAirFlip: (lateTrick: TrickDefinition, isUnderflip?: boolean) => void;
  onManualChange: (manual: 'NONE' | 'MANUAL' | 'NOSE_MANUAL') => void;
  onCrouchChange: (crouch: number, bias: number) => void;
}

export class SetTrickAnalyzer {
  private zoneEl: HTMLElement;
  private knobEl: HTMLElement;
  private cb: FlickCallbacks;

  private activeTouchId: number | null = null;
  private isMouseDown = false;
  private centerX = 0;
  private centerY = 0;
  private radius = 52;

  private points: { x: number; y: number; t: number }[] = [];
  private crouchStart = 0;
  private crouchDirection: 'NONE' | 'TAIL' | 'NOSE' = 'NONE';
  private isCrouching = false;
  private peakY = 0;
  private peakTime = 0;
  private flickPoints: { x: number; y: number; t: number }[] = [];

  public ltPressed = false;
  public rtPressed = false;
  public rbPressed = false;
  public isGoofyStance = () => true;
  public isAirborne: () => boolean = () => false;
  public isFlippingInAir: () => boolean = () => false;

  private trailSvg: SVGSVGElement | null = null;
  private trailPath: SVGPathElement | null = null;
  private trailFadeTimer: number | null = null;

  constructor(zoneEl: HTMLElement, knobEl: HTMLElement, cb: FlickCallbacks) {
    this.zoneEl = zoneEl;
    this.knobEl = knobEl;
    this.cb = cb;
    if (cb.isAirborne) this.isAirborne = cb.isAirborne;
    if (cb.isFlippingInAir) this.isFlippingInAir = cb.isFlippingInAir;
    this.initTrailSvg();
    this.bindEvents();
  }

  private initTrailSvg() {
    const ns = 'http://w3.org';
    const svg = document.createElementNS('http://' + 'www.w3.org/2000/svg', 'svg') as SVGSVGElement;
    svg.setAttribute('viewBox', '0 0 120 120');
    Object.assign(svg.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      overflow: 'visible'
    });
    const path = document.createElementNS('http://' + 'www.w3.org/2000/svg', 'path') as SVGPathElement;
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#a3e635');
    path.setAttribute('stroke-width', '4.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.style.filter = 'drop-shadow(0 0 6px rgba(163, 230, 53, 0.85))';
    svg.appendChild(path);
    this.zoneEl.appendChild(svg);
    this.trailSvg = svg;
    this.trailPath = path;
  }

  private renderTrail(fadeOut = false) {
    if (!this.trailPath) return;
    if (this.trailFadeTimer) {
      window.clearTimeout(this.trailFadeTimer);
      this.trailFadeTimer = null;
    }
    if (this.points.length < 2) {
      this.trailPath.setAttribute('d', '');
      return;
    }
    const recent = this.points.slice(-16);
    const d = recent
      .map((p, idx) => {
        const px = 60 + p.x * 46;
        const py = 60 + p.y * 46;
        return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(' ');
    this.trailPath.style.transition = 'none';
    this.trailPath.style.opacity = '1';
    this.trailPath.setAttribute('d', d);

    if (fadeOut) {
      this.trailFadeTimer = window.setTimeout(() => {
        if (!this.trailPath) return;
        this.trailPath.style.transition = 'opacity 0.28s ease-out';
        this.trailPath.style.opacity = '0';
      }, 60);
    }
  }

  private bindEvents() {
    this.zoneEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.activeTouchId !== null) return;
      const t = e.changedTouches[0];
      this.activeTouchId = t.identifier;
      this.beginGesture(t.clientX, t.clientY);
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.activeTouchId) {
          this.moveGesture(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    const endTouch = (e: TouchEvent) => {
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeTouchId) {
          this.activeTouchId = null;
          this.endGesture();
          break;
        }
      }
    };
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);

    this.zoneEl.addEventListener('mousedown', (e) => {
      this.isMouseDown = true;
      this.beginGesture(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.isMouseDown) return;
      this.moveGesture(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (!this.isMouseDown) return;
      this.isMouseDown = false;
      this.endGesture();
    });
  }

  private beginGesture(clientX: number, clientY: number) {
    const rect = this.zoneEl.getBoundingClientRect();
    this.centerX = rect.left + rect.width / 2;
    this.centerY = rect.top + rect.height / 2;
    this.radius = rect.width * 0.42;
    this.points = [];
    this.crouchDirection = 'NONE';
    this.isCrouching = false;
    this.moveGesture(clientX, clientY);
  }

  private moveGesture(clientX: number, clientY: number) {
    const rawDx = clientX - this.centerX;
    const rawDy = clientY - this.centerY;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, this.radius);
    const angle = Math.atan2(rawDy, rawDx);

    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;
    this.knobEl.style.transform = `translate(${knobX}px, ${knobY}px)`;

    const nx = knobX / this.radius;
    const ny = knobY / this.radius;
    const now = performance.now();
    this.points.push({ x: nx, y: ny, t: now });
    if (this.points.length > 28) this.points.shift();
    this.renderTrail(false);

    const airborne = this.isAirborne();

    // В воздухе при зажатом LT или RT декодируем точные 45°-сектора EA (graph_084..087)
    if (airborne && (this.ltPressed || this.rtPressed)) {
      const grab = this.resolveAirGrab(nx, ny);
      this.cb.onAirGrab?.(grab);
      this.cb.onGrab?.(grab, Math.hypot(nx, ny) > 0.72);
      if (this.ltPressed && this.rtPressed && Math.abs(ny) < 0.25 && Math.abs(nx) < 0.25) this.cb.onDarkcatch?.();
      return;
    }

    if (airborne) return;

    if (!this.isCrouching && Math.abs(ny) > 0.28) {
      this.isCrouching = true;
      this.crouchStart = now;
      this.crouchDirection = ny > 0 ? 'TAIL' : 'NOSE';
      this.peakY = ny;
      this.peakTime = now;
      this.flickPoints = [{ x: nx, y: ny, t: now }];
    }

    if (this.isCrouching) {
      if (this.crouchDirection === 'TAIL' && ny >= this.peakY) {
        this.peakY = ny;
        this.peakTime = now;
        this.flickPoints = [{ x: nx, y: ny, t: now }];
      } else if (this.crouchDirection === 'NOSE' && ny <= this.peakY) {
        this.peakY = ny;
        this.peakTime = now;
        this.flickPoints = [{ x: nx, y: ny, t: now }];
      } else {
        this.flickPoints.push({ x: nx, y: ny, t: now });
      }

      const holdMs = now - this.crouchStart;
      const charge = Math.min(1, holdMs / 470);
      this.cb.onCrouchChange(charge, this.crouchDirection === 'NOSE' ? -1 : 1);

      if (holdMs > 340 && Math.abs(nx) < 0.35) {
        if (this.crouchDirection === 'TAIL' && ny > 0.36 && ny < 0.78) {
          this.cb.onManualChange('MANUAL');
        } else if (this.crouchDirection === 'NOSE' && ny < -0.36 && ny > -0.78) {
          this.cb.onManualChange('NOSE_MANUAL');
        } else {
          this.cb.onManualChange('NONE');
        }
      }

      const flickElapsed = now - this.peakTime;
      const flickDy = ny - this.peakY;

      if (this.crouchDirection === 'TAIL' && flickDy < -0.50 && flickElapsed < 480) {
        const popMult = 0.78 + Math.min(1, holdMs / 470) * 0.46;
        const pts = this.flickPoints.length >= 2 ? this.flickPoints : this.points;
        const trick = this.classifySwipe(pts, false) ?? TRICK_CATALOG.OLLIE;
        this.cb.onOllie?.(trick, popMult);
        this.cb.onTrick?.(trick, popMult);
        this.resetStick();
      } else if (this.crouchDirection === 'NOSE' && flickDy > 0.50 && flickElapsed < 480) {
        const popMult = 0.76 + Math.min(1, holdMs / 470) * 0.44;
        const pts = this.flickPoints.length >= 2 ? this.flickPoints : this.points;
        const trick = this.classifySwipe(pts, true) ?? TRICK_CATALOG.OLLIE;
        this.cb.onOllie?.(trick, popMult);
        this.cb.onTrick?.(trick, popMult);
        this.resetStick();
      }
    }
  }

  private endGesture() {
    if (this.isAirborne() && this.points.length >= 3 && !this.ltPressed && !this.rtPressed) {
      const first = this.points[0];
      const last = this.points[this.points.length - 1];
      const d = Math.hypot(last.x - first.x, last.y - first.y);
      const dt = last.t - first.t;
      if (d > 0.65 && dt < 280) {
        const isUp = last.y < first.y;
        const late = this.classifySwipe(this.points, !isUp);
        const isUnderflip = this.isFlippingInAir();
        if (isUnderflip) {
          const underName = late.flipX < 0 ? 'Kickflip Underflip' : 'Heelflip Underflip';
          this.cb.onAirFlip({
            ...late,
            id: 'ID_TRICK_FLIP_UNDERFLIP',
            name: underName,
            points: 320,
            flipX: -late.flipX
          }, true);
        } else {
          this.cb.onAirFlip(late, false);
        }
      }
    }
    this.resetStick();
  }

  private resetStick() {
    this.renderTrail(true);
    this.knobEl.style.transform = 'translate(0px, 0px)';
    this.points = [];
    this.isCrouching = false;
    this.crouchDirection = 'NONE';
    this.cb.onCrouchChange(0, 0);
    this.cb.onManualChange('NONE');
  }

  /**
   * Точные сектора правого стика из EA ActionGraphIncludes (BoardAdjustDown/Up/Left/Right.xml):
   * - Down (|angle| <= 45° от низа): NoseGrab / CrailGrab / RocketAir
   * - Up (|angle| >= 135°): TailGrab / SeatbeltGrab / Superman
   * - Left / Right: Method, Melon, Stalefish, Mute, Indy, DBLGrab
   */
  public resolveAirGrab(nx: number, ny: number): TrickDefinition {
    const lt = this.ltPressed;
    const rt = this.rtPressed;
    const mag = Math.hypot(nx, ny);
    // Угол относительно строго вниз (ny = +1 -> 0 rad, ny = -1 -> PI rad)
    const angleFromDown = Math.abs(Math.atan2(nx, ny));

    if (lt && rt) {
      if (mag > 0.35 && angleFromDown >= 2.355) return TRICK_CATALOG.SPECIAL_SUPERMAN;
      if (mag > 0.35 && angleFromDown <= 0.785) return TRICK_CATALOG.GRAB_ROCKET_AIR;
      if (nx < -0.35) return TRICK_CATALOG.GRAB_AIRWALK;
      if (nx > 0.35) return TRICK_CATALOG.GRAB_ONE_FOOT_AIR;
      return TRICK_CATALOG.GROUND_DOUBLE_GRAB;
    }

    const isBsHand = this.isGoofyStance() ? lt : rt;

    if (isBsHand) {
      if (mag > 0.35 && angleFromDown <= 0.785) return TRICK_CATALOG.GRAB_NOSEGRAB;
      if (mag > 0.35 && angleFromDown >= 2.355) return TRICK_CATALOG.GRAB_SEATBELT;
      if (nx < -0.35 && ny > 0.15) return TRICK_CATALOG.GRAB_MUTE;
      if (nx > 0.35 && ny > 0.15) return TRICK_CATALOG.GRAB_STALEFISH;
      if (nx > 0.35 && ny < -0.15) return TRICK_CATALOG.GRAB_BENIHANA;
      return TRICK_CATALOG.GRAB_INDY;
    }

    if (mag > 0.35 && angleFromDown <= 0.785) return TRICK_CATALOG.GRAB_CRAIL;
    if (mag > 0.35 && angleFromDown >= 2.355) return TRICK_CATALOG.GRAB_TAILGRAB;
    if (nx < -0.35 && ny < -0.15) return TRICK_CATALOG.GRAB_METHOD;
    if (nx > 0.35 && ny < -0.15) return TRICK_CATALOG.GRAB_NOSEBONE;
    if (nx > 0.35 && ny > 0.15) return TRICK_CATALOG.GRAB_TAILBONE;
    return TRICK_CATALOG.GRAB_MELON;
  }

  private classifySwipe(pts: { x: number; y: number; t: number }[], isNollie: boolean): TrickDefinition {
    const start = pts[0];
    const end = pts[pts.length - 1];
    const mid = pts[Math.floor(pts.length * 0.45)];

    let minX = start.x;
    let maxX = start.x;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
    }

    const dx = end.x - start.x;
    const midDx = mid.x - start.x;
    const endSign = Math.abs(dx) > 0.24 ? Math.sign(dx) : 0;

    if (!isNollie) {
      if (minX < -0.32 && endSign > 0) return TRICK_CATALOG.LASER_FLIP;
      if (maxX > 0.32 && endSign < 0) return TRICK_CATALOG.TRE_FLIP;
      if (Math.abs(midDx) > 0.34 && endSign === 0) {
        return midDx < 0 ? TRICK_CATALOG.SHUVIT_360 : TRICK_CATALOG.FS_SHUVIT_360;
      }
      if (Math.abs(midDx) > 0.24 && endSign === 0) {
        return midDx < 0 ? TRICK_CATALOG.POP_SHUVIT : TRICK_CATALOG.FS_POP_SHUVIT;
      }
      if (endSign < 0 && midDx < -0.18 && start.y > 0.55) return TRICK_CATALOG.HARDFLIP;
      if (endSign > 0 && midDx > 0.18 && start.y > 0.55) return TRICK_CATALOG.INWARD_HEEL;
      if (endSign < 0 && midDx < -0.10) return TRICK_CATALOG.VARIAL_KICKFLIP;
      if (endSign > 0 && midDx > 0.10) return TRICK_CATALOG.VARIAL_HEELFLIP;
      if (endSign < 0) return TRICK_CATALOG.KICKFLIP;
      if (endSign > 0) return TRICK_CATALOG.HEELFLIP;
      return TRICK_CATALOG.OLLIE;
    } else {
      if (minX < -0.32 && endSign > 0) return TRICK_CATALOG.NOLLIE_LASER_FLIP;
      if (maxX > 0.32 && endSign < 0) return TRICK_CATALOG.NOLLIE_360_FLIP;
      if (Math.abs(midDx) > 0.24 && endSign === 0) {
        return midDx < 0 ? TRICK_CATALOG.NOLLIE_POP_SHUVIT : TRICK_CATALOG.NOLLIE_FS_POP_SHUVIT;
      }
      if (endSign < 0 && midDx < -0.18) return TRICK_CATALOG.NOLLIE_HARDFLIP;
      if (endSign > 0 && midDx > 0.18) return TRICK_CATALOG.NOLLIE_INWARD_HEEL;
      if (endSign < 0) return TRICK_CATALOG.NOLLIE_KICKFLIP;
      if (endSign > 0) return TRICK_CATALOG.NOLLIE_HEELFLIP;
      return TRICK_CATALOG.NOLLIE;
    }
  }
}
