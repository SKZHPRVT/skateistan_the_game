import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {
  FrameInput,
  GrindPreset,
  RailSegment,
  SkaterActionState,
  SkaterSnapshot,
  TrickDefinition
} from '../core/types';
import { GRIND_CATALOG, TRICK_CATALOG } from '../tricks/trickCatalog';
import { SK8_CONSTANTS } from './constants';

export interface PhysicsEvents {
  onLandTrick: (name: string, pts: number, clean: boolean) => void;
  onBail: () => void;
  onGrindStart: (name: string, pts: number) => void;
  onGrindTick: (pts: number) => void;
  onPump: () => void;
  onWallride: (isWallie: boolean) => void;
  onPushStep: () => void;
  onRevert: () => void;
  onCatch: () => void;
  onHandplantStart: (name: string, pts: number) => void;
}

export class BoardPhysicsEngine {
  private readonly WHEELBASE = 0.45;

  public spawnPos = new THREE.Vector3(-2, 0.15, 6);
  public parkBounds = { minX: -55, maxX: 55, minZ: -65, maxZ: 65 };
  public pos = new THREE.Vector3(-2, 0.15, 6);
  public vel = new THREE.Vector3(0, 0, 0);
  public yaw = 0;

  private truckSteer = 0;
  private kickturnPitch = 0;
  private boardYawOffset = 0;
  private boardRoll = 0;
  private boardPitch = 0;
  private popSnapPitch = 0;

  public isGoofy = true;
  private switchStance = false;
  private pushPhase = 0;
  private isPushing = false;
  private queuedPushCycles = 0;
  private prevPushPressed = false;
  private shoulderPreWind = 0;
  private upperBodyYaw = 0;
  private manualBalance = 0;
  private manualElapsed = 0;
  private prevManualType: 'NONE' | 'MANUAL' | 'NOSE_MANUAL' = 'NONE';
  private airProgress = 0;
  private airElapsed = 0;
  private expectedAirDuration = 0.72;
  private isCaught = false;

  public isOffBoard = false;
  private walkPhase = 0;

  public activeHandplant: TrickDefinition | null = null;
  private handplantRail: RailSegment | null = null;
  private handplantTimer = 0;
  private handplantDuration = 0.65;
  private handplantEntryYaw = 0;
  private handplantCooldownUntil = 0;

  public isGrounded = true;
  private isVertAir = false;
  private isPowersliding = false;
  private isWallriding = false;
  private wallSide = 0;
  private landingCompress = 0;
  private catchPulse = 0;

  private lastSteerDir = 0;
  private lastSteerTapTime = 0;
  private revertAnimTimer = 0;
  private landingPivotRem = 0;

  public pendingTrick: TrickDefinition | null = null;
  public activeGrab: TrickDefinition | null = null;
  public isGrabTweaked = false;
  public flipX = 0;
  public spinY = 0;
  public targetFlipX = 0;
  public targetSpinY = 0;
  private bodyAirSpin = 0;
  private bodyPitchSpin = 0;
  public isDarkCatch = false;

  public activeRail: RailSegment | null = null;
  private activeGrind: GrindPreset = GRIND_CATALOG.GRIND_FS_50_50;
  private grindElapsed = 0;
  private railCooldownUntil = 0;
  private lastExitedRail: RailSegment | null = null;
  private lastExitedRailUntil = 0;
  private grindBalance = 0;
  private grindSideHoldTime = 0;

  public setParkBounds(bounds: THREE.Box3) {
    this.parkBounds = {
      minX: bounds.min.x + 1.2,
      maxX: bounds.max.x - 1.2,
      minZ: bounds.min.z + 1.2,
      maxZ: bounds.max.z - 1.2
    };
  }

  public setSpawn(p: THREE.Vector3) {
    this.spawnPos.copy(p);
    this.reset();
  }

  public reset() {
    this.pos.copy(this.spawnPos);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.clearTransientState();
  }

  public recoverAt(world: RAPIER.World, p: THREE.Vector3) {
    const safeX = THREE.MathUtils.clamp(p.x, this.parkBounds.minX + 1.0, this.parkBounds.maxX - 1.0);
    const safeZ = THREE.MathUtils.clamp(p.z, this.parkBounds.minZ + 1.0, this.parkBounds.maxZ - 1.0);
    const contact = this.sampleBoardContact(world, safeX, p.y + 1.5, safeZ, this.yaw);
    this.pos.set(safeX, contact.y, safeZ);
    this.vel.set(0, 0, 0);
    this.clearTransientState();
    this.landingCompress = 0.35;
  }

  private clearTransientState() {
    this.truckSteer = 0;
    this.kickturnPitch = 0;
    this.boardYawOffset = 0;
    this.boardRoll = 0;
    this.boardPitch = 0;
    this.popSnapPitch = 0;
    this.pushPhase = 0;
    this.isPushing = false;
    this.queuedPushCycles = 0;
    this.prevPushPressed = false;
    this.shoulderPreWind = 0;
    this.upperBodyYaw = 0;
    this.manualBalance = 0;
    this.manualElapsed = 0;
    this.prevManualType = 'NONE';
    this.airProgress = 0;
    this.airElapsed = 0;
    this.expectedAirDuration = 0.72;
    this.isCaught = false;
    this.isOffBoard = false;
    this.walkPhase = 0;
    this.activeHandplant = null;
    this.handplantRail = null;
    this.handplantTimer = 0;
    this.isGrounded = true;
    this.isVertAir = false;
    this.isPowersliding = false;
    this.isWallriding = false;
    this.wallSide = 0;
    this.landingCompress = 0;
    this.catchPulse = 0;
    this.pendingTrick = null;
    this.activeGrab = null;
    this.isGrabTweaked = false;
    this.flipX = 0;
    this.spinY = 0;
    this.targetFlipX = 0;
    this.targetSpinY = 0;
    this.bodyAirSpin = 0;
    this.bodyPitchSpin = 0;
    this.isDarkCatch = false;
    this.activeRail = null;
    this.grindBalance = 0;
    this.grindSideHoldTime = 0;
    this.revertAnimTimer = 0;
    this.landingPivotRem = 0;
  }

  public isActivelyFlipping(): boolean {
    if (this.isGrounded || this.activeRail || this.isCaught) return false;
    return Math.abs(this.targetFlipX - this.flipX) > 0.25;
  }

  public toggleOffBoard(events: PhysicsEvents): boolean {
    if (this.activeRail) {
      this.activeRail = null;
      this.railCooldownUntil = performance.now() + 350;
    }
    this.activeHandplant = null;
    this.handplantRail = null;

    if (!this.isOffBoard) {
      this.isOffBoard = true;
      this.isPushing = false;
      this.isPowersliding = false;
      this.isWallriding = false;
      this.pendingTrick = null;
      this.activeGrab = null;
      this.boardRoll = 0;
      this.boardPitch = 0;
      this.boardYawOffset = 0;
      this.vel.multiplyScalar(0.55);
      return true;
    } else {
      this.isOffBoard = false;
      this.isGrounded = false;
      this.airElapsed = 0;
      this.airProgress = 0.08;
      this.isCaught = true;
      this.catchPulse = 1.0;
      this.popSnapPitch = 0.25;
      this.vel.y = Math.max(this.vel.y, 4.4);
      this.expectedAirDuration = (2 * this.vel.y) / Math.abs(SK8_CONSTANTS.gravity);
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const runSpeed = Math.max(4.8, this.vel.length() * 1.15);
      this.vel.x = forward.x * runSpeed;
      this.vel.z = forward.z * runSpeed;
      this.pendingTrick = { id: 'CAVEMAN', name: 'Caveman', points: 200, flipX: 0, spinY: 0, popForce: 1.0 };
      events.onCatch();
      return false;
    }
  }

  public triggerOllie(trick: TrickDefinition, popMultiplier: number) {
    if (this.isOffBoard || this.activeHandplant) return;
    if (this.activeRail) {
      const prevRail = this.activeRail;
      this.lastExitedRail = prevRail;
      this.lastExitedRailUntil = performance.now() + 580;
      this.railCooldownUntil = performance.now() + 180;
      this.activeRail = null;
      this.grindSideHoldTime = 0;
      this.boardYawOffset = 0;
      this.boardPitch = 0;
      const hopRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const steerDir = Math.abs(this.truckSteer) > 0.12 ? Math.sign(this.truckSteer) : 0;
      if (steerDir !== 0) {
        this.vel.addScaledVector(hopRight, steerDir * 4.8);
      }
      this.vel.y = Math.max(this.vel.y, 2.4);
    }
    this.isGrounded = false;
    this.isPowersliding = false;
    this.isWallriding = false;
    this.isPushing = false;
    this.queuedPushCycles = 0;
    this.kickturnPitch = 0;
    this.isDarkCatch = false;
    this.activeGrab = null;
    this.isGrabTweaked = false;
    this.pendingTrick = trick;
    this.flipX = 0;
    this.spinY = 0;
    this.targetFlipX = trick.flipX;
    this.targetSpinY = trick.spinY;
    this.bodyAirSpin = 0;
    this.bodyPitchSpin = 0;
    this.manualBalance = 0;
    this.airElapsed = 0;
    this.airProgress = 0.04;
    this.isCaught = false;
    this.popSnapPitch = trick.isNollie ? -0.52 : 0.56;

    if (Math.abs(this.shoulderPreWind) > 0.12) {
      const windImpulse = this.shoulderPreWind * 2.1;
      this.yaw += windImpulse * 0.25;
      this.bodyAirSpin += windImpulse * 0.25;
    }

    const basePop = trick.isNollie ? SK8_CONSTANTS.frontFootForce : SK8_CONSTANTS.rearFootForce;
    this.vel.y = Math.max(this.vel.y, 0) + basePop * trick.popForce * popMultiplier;
    this.expectedAirDuration = Math.max(0.42, (2 * this.vel.y) / Math.abs(SK8_CONSTANTS.gravity));
  }

  public registerAirGrab(grab: TrickDefinition) {
    if (this.isGrounded || this.activeRail || this.isOffBoard || this.activeHandplant) return;
    if (!this.pendingTrick) {
      this.pendingTrick = grab;
    } else if (!this.pendingTrick.name.includes(grab.name)) {
      this.pendingTrick = {
        ...this.pendingTrick,
        name: `${this.pendingTrick.name} + ${grab.name}`,
        points: this.pendingTrick.points + grab.points
      };
    }
  }

  public triggerAirLateFlip(lateTrick: TrickDefinition, isUnderflip = false) {
    if (this.isGrounded || this.activeRail || this.isOffBoard || this.activeHandplant) return;
    this.isCaught = false;

    if (isUnderflip && this.pendingTrick) {
      this.pendingTrick = {
        ...this.pendingTrick,
        name: lateTrick.name,
        points: lateTrick.points
      };
      this.targetFlipX = this.flipX + lateTrick.flipX;
      return;
    }

    const isFingerFlip = this.activeGrab !== null;
    const prefix = isFingerFlip ? 'Fingerflip ' : 'Late ';
    const bonusPts = isFingerFlip ? 350 : lateTrick.points;

    if (!this.pendingTrick) {
      this.pendingTrick = { ...lateTrick, name: `${prefix}${lateTrick.name}`, points: bonusPts };
    } else {
      this.pendingTrick = {
        ...this.pendingTrick,
        name: `${this.pendingTrick.name} + ${prefix}${lateTrick.name}`,
        points: this.pendingTrick.points + bonusPts
      };
    }
    this.targetFlipX += lateTrick.flipX;
    this.targetSpinY += lateTrick.spinY;
  }

  public triggerFootAction(
    steer: number,
    throttle: number,
    rails: RailSegment[],
    onAction: (trick: TrickDefinition) => void
  ) {
    if (this.isOffBoard) {
      if (this.isGrounded) {
        this.isGrounded = false;
        this.vel.y = 5.4;
      }
      return;
    }
    if (this.activeRail || this.activeHandplant) return;

    if (!this.isGrounded) {
      for (const r of rails) {
        const zMin = Math.min(r.zStart, r.zEnd) - 0.5;
        const zMax = Math.max(r.zStart, r.zEnd) + 0.5;
        if (this.pos.z >= zMin && this.pos.z <= zMax && Math.abs(this.pos.x - r.x) < 0.85 && Math.abs(this.pos.y - r.yStart) < 0.85) {
          this.vel.y = 7.8;
          this.pendingTrick = TRICK_CATALOG.FOOTPLANT;
          onAction(TRICK_CATALOG.FOOTPLANT);
          return;
        }
      }
      if (this.activeGrab) {
        const dismountTrick = this.activeGrab.id === 'GRAB_MELON' || this.activeGrab.id === 'ID_TRICK_GRAB_METHOD'
          ? TRICK_CATALOG.GRAB_NO_FOOT_AIR
          : this.activeGrab.id === 'GRAB_INDY'
            ? TRICK_CATALOG.GRAB_CHRIST_AIR
            : TRICK_CATALOG.GRAB_AIRWALK;
        this.activeGrab = dismountTrick;
        this.registerAirGrab(dismountTrick);
        onAction(dismountTrick);
      } else {
        this.activeGrab = TRICK_CATALOG.GRAB_ONE_FOOT_AIR;
        this.registerAirGrab(TRICK_CATALOG.GRAB_ONE_FOOT_AIR);
        onAction(TRICK_CATALOG.GRAB_ONE_FOOT_AIR);
      }
      return;
    }

    const curSpeed = this.vel.length();
    let special = curSpeed > 1.2 ? TRICK_CATALOG.BONELESS : TRICK_CATALOG.HIPPIE_JUMP;
    if (Math.abs(steer) > 0.25) special = TRICK_CATALOG.NO_COMPLY;
    else if (throttle < -0.25) special = TRICK_CATALOG.FASTPLANT;
    else if (throttle > 0.25) special = TRICK_CATALOG.BONELESS;

    this.triggerOllie(special, 1.08);
    this.catchPulse = 1.0;
    onAction(special);
  }

  private resolveHandplant(input: FrameInput): TrickDefinition {
    if (input.ltPressed && input.rtPressed) return TRICK_CATALOG.INVERT;
    if (Math.abs(input.steer) > 0.45) return TRICK_CATALOG.MILLER_FLIP;
    if (input.ltPressed) return TRICK_CATALOG.SAD_PLANT;
    if (input.rtPressed) return TRICK_CATALOG.EGGPLANT;
    if (input.throttle < -0.35) return TRICK_CATALOG.INVERT;
    return TRICK_CATALOG.HANDPLANT;
  }

  private castWheelRay(world: RAPIER.World, x: number, originY: number, z: number, maxReachY: number) {
    const ray = new RAPIER.Ray({ x, y: originY, z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRayAndGetNormal(ray, 12.0, true);
    if (!hit) return null;
    const hitY = originY - hit.timeOfImpact;
    if (hitY > maxReachY) return null;
    return {
      y: hitY,
      normal: new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z).normalize()
    };
  }

  private sampleBoardContact(world: RAPIER.World, x: number, y: number, z: number, yaw: number) {
    const originY = y + 6.5;
    const maxReachY = y + 1.45;
    const halfBase = this.WHEELBASE * 0.5;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);

    const frontHit = this.castWheelRay(world, x + fwdX * halfBase, originY, z + fwdZ * halfBase, maxReachY);
    const rearHit = this.castWheelRay(world, x - fwdX * halfBase, originY, z - fwdZ * halfBase, maxReachY);

    if (!frontHit && !rearHit) {
      return { y: -2.25, slopePitch: 0, isConcaveTransition: false };
    }

    const fy = frontHit ? frontHit.y : rearHit!.y;
    const ry = rearHit ? rearHit.y : frontHit!.y;
    const slopePitch = -Math.atan2(fy - ry, this.WHEELBASE);
    const centerSurfaceY = (fy + ry) * 0.5;
    const isConcaveTransition = (fy - ry) > 0.035;

    return {
      y: centerSurfaceY + 0.08,
      slopePitch: THREE.MathUtils.clamp(slopePitch, -1.15, 1.15),
      isConcaveTransition
    };
  }

  public step(dt: number, world: RAPIER.World, input: FrameInput, rails: RailSegment[], events: PhysicsEvents) {
    const now = performance.now();
    this.landingCompress = Math.max(0, this.landingCompress - dt * 4.5);
    this.catchPulse = Math.max(0, this.catchPulse - dt * 6.0);

    // -1. Фаза Handplant / Invert / Miller Flip на коупинге квотерпайпа (RB)
    if (this.activeHandplant && this.handplantRail) {
      this.handplantTimer += dt;
      const r = this.handplantRail;
      const prog = THREE.MathUtils.clamp(this.handplantTimer / this.handplantDuration, 0, 1);

      this.pos.x = THREE.MathUtils.lerp(this.pos.x, THREE.MathUtils.clamp(this.pos.x, r.xStart! + 0.3, r.xEnd! - 0.3), dt * 14);
      this.pos.z = THREE.MathUtils.lerp(this.pos.z, r.zStart, dt * 18);
      this.pos.y = r.yStart + 0.04;
      this.vel.set(0, 0, 0);

      const targetTurn = this.activeHandplant.id === 'ID_TRICK_LIP_MILLER_FLIP' ? Math.PI * 2 : Math.PI;
      this.yaw = this.handplantEntryYaw + targetTurn * THREE.MathUtils.smoothstep(prog, 0.15, 0.88);
      this.boardPitch = 0;
      this.boardRoll = 0;

      events.onGrindTick(4);
      const releasedEarly = !input.rbPressed && this.handplantTimer > 0.22;
      if (prog >= 1.0 || releasedEarly) {
        const plantTrick = this.activeHandplant;
        this.activeHandplant = null;
        this.handplantRail = null;
        this.handplantCooldownUntil = now + 700;
        this.yaw = this.handplantEntryYaw + Math.PI;
        this.isGrounded = false;
        this.isVertAir = true;
        this.airElapsed = 0;
        this.expectedAirDuration = 0.52;
        this.isCaught = true;
        this.catchPulse = 1.0;

        const backIntoRamp = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        this.pos.addScaledVector(backIntoRamp, 0.55);
        this.vel.set(backIntoRamp.x * 4.2, -1.8, backIntoRamp.z * 4.2);
        this.pendingTrick = plantTrick;
      }
      return;
    }

    // 0. Режим пешком (Off-Board: Walk / RunFast / Jump)
    if (this.isOffBoard) {
      const stickMag = Math.min(1, Math.hypot(input.steer, input.throttle));
      const runSpeed = input.pushHeld ? 6.2 : 3.7;

      if (stickMag > 0.14) {
        const turnRate = input.throttle < -0.45 ? 4.2 : 2.9;
        this.yaw -= input.steer * turnRate * dt;
        const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const dirMult = input.throttle < -0.45 ? 0.55 : 1.0;
        const targetSpeed = stickMag * runSpeed * dirMult;
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, fwd.x * targetSpeed, 1 - Math.exp(-15 * dt));
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, fwd.z * targetSpeed, 1 - Math.exp(-15 * dt));
      } else {
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, 0, 1 - Math.exp(-16 * dt));
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, 0, 1 - Math.exp(-16 * dt));
      }

      const moveLen = Math.hypot(this.vel.x, this.vel.z);
      if (moveLen > 0.05) {
        const dirX = this.vel.x / moveLen;
        const dirZ = this.vel.z / moveLen;
        const perpX = -dirZ * 0.16;
        const perpZ = dirX * 0.16;
        for (const side of [0, -1, 1]) {
          const wallRay = new RAPIER.Ray(
            { x: this.pos.x + perpX * side, y: this.pos.y + 0.42, z: this.pos.z + perpZ * side },
            { x: dirX, y: 0, z: dirZ }
          );
          const wallHit = world.castRayAndGetNormal(wallRay, 0.46, true);
          if (wallHit && Math.abs(wallHit.normal.y) < 0.25) {
            const vn = this.vel.x * wallHit.normal.x + this.vel.z * wallHit.normal.z;
            if (vn < 0) {
              this.vel.x -= wallHit.normal.x * vn;
              this.vel.z -= wallHit.normal.z * vn;
            }
          }
        }
      }

      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;

      const walkRayOrigin = Math.min(this.pos.y + 0.55, 3.5);
      const walkRay = new RAPIER.Ray({ x: this.pos.x, y: walkRayOrigin, z: this.pos.z }, { x: 0, y: -1, z: 0 });
      const walkHit = world.castRay(walkRay, 4.0, true);
      const footFloorY = walkHit ? Math.max(-2.25, walkRayOrigin - walkHit.timeOfImpact + 0.08) : 0.08;

      if (!this.isGrounded) {
        this.vel.y += SK8_CONSTANTS.gravity * dt;
        this.pos.y += this.vel.y * dt;
        if (this.pos.y <= footFloorY && this.vel.y <= 0) {
          this.pos.y = footFloorY;
          this.vel.y = 0;
          this.isGrounded = true;
          this.landingCompress = 0.25;
        }
      } else {
        this.pos.y = footFloorY;
        this.vel.y = 0;
      }

      const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
      if (horizSpeed > 0.3 && this.isGrounded) {
        this.walkPhase = (this.walkPhase + dt * (1.4 + horizSpeed * 0.35)) % 1.0;
      } else {
        this.walkPhase = 0;
      }

      this.boardRoll = 0;
      this.boardPitch = 0;
      this.boardYawOffset = 0;
      this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, -input.steer * 0.2, dt * 10);

      if (this.pos.x < this.parkBounds.minX) { this.pos.x = this.parkBounds.minX; this.vel.x = Math.max(0, this.vel.x); }
      if (this.pos.x > this.parkBounds.maxX) { this.pos.x = this.parkBounds.maxX; this.vel.x = Math.min(0, this.vel.x); }
      if (this.pos.z < this.parkBounds.minZ) { this.pos.z = this.parkBounds.minZ; this.vel.z = Math.max(0, this.vel.z); }
      if (this.pos.z > this.parkBounds.maxZ) { this.pos.z = this.parkBounds.maxZ; this.vel.z = Math.min(0, this.vel.z); }
      return;
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    // 1. Грайнд / Слайд
    if (this.activeRail) {
      this.airProgress = 0;
      this.popSnapPitch = 0;
      this.grindElapsed += dt;
      const r = this.activeRail;
      const isXRail = r.xStart !== undefined && r.xEnd !== undefined && Math.abs(r.xEnd - r.xStart) > Math.abs(r.zEnd - r.zStart);
      if (isXRail) {
        const xMin = Math.min(r.xStart!, r.xEnd!);
        const xMax = Math.max(r.xStart!, r.xEnd!);
        const techDifficulty = Math.max(0.85, this.activeGrind.points / 220);
        const graceFactor = this.grindElapsed < 0.25 ? 0.35 : 1.0;
        const wobble = Math.sin(now * 0.0065) * 0.32 * techDifficulty * graceFactor;
        this.grindBalance += (this.grindBalance * 1.25 * graceFactor + wobble + input.steer * SK8_CONSTANTS.grindBalanceForce) * dt;

        const manualXExit = this.grindElapsed > 0.12 && (Math.abs(input.steer) > 0.65 || Math.abs(input.throttle) > 0.65);
        if (this.pos.x < xMin || this.pos.x > xMax || Math.abs(this.grindBalance) > 1.15 || manualXExit) {
          const hopZ = Math.sign(this.grindBalance || input.steer || 1) * 2.4;
          this.activeRail = null;
          this.railCooldownUntil = now + 420;
          this.vel.z += hopZ;
          this.vel.y = 2.4;
          this.isGrounded = false;
          this.boardYawOffset = 0;
          return;
        }
        const dirX = this.vel.x >= 0 ? 1 : -1;
        const speedX = Math.max(3.2, Math.abs(this.vel.x) - SK8_CONSTANTS.slideFrictionForce * dt);
        this.pos.z = THREE.MathUtils.lerp(this.pos.z, r.zStart, Math.min(1, dt * 26));
        this.pos.y = r.yStart + 0.08;
        this.pos.x += dirX * speedX * dt;
        this.vel.set(dirX * speedX, 0, 0);
        const targetYawX = dirX > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.yaw = THREE.MathUtils.lerp(this.yaw, targetYawX, Math.min(1, dt * 16));
        this.boardRoll = this.grindBalance * 0.30;
        this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, -this.grindBalance * 0.45, dt * 8);
        events.onGrindTick(Math.round(speedX * 0.55));
        return;
      }
      const zMin = Math.min(r.zStart, r.zEnd);
      const zMax = Math.max(r.zStart, r.zEnd);

      const techDifficulty = Math.max(0.85, this.activeGrind.points / 220);
      const graceFactor = this.grindElapsed < 0.25 ? 0.35 : 1.0;
      const wobble = Math.sin(now * 0.0065) * 0.32 * techDifficulty * graceFactor;
      this.grindBalance += (this.grindBalance * 1.25 * graceFactor + wobble + input.steer * SK8_CONSTANTS.grindBalanceForce) * dt;

      if (Math.abs(input.steer) > 0.72) {
        this.grindSideHoldTime += dt;
      } else {
        this.grindSideHoldTime = Math.max(0, this.grindSideHoldTime - dt * 2.5);
      }
      const heldExit = this.grindSideHoldTime >= 0.30;
      if (this.pos.z < zMin || this.pos.z > zMax || Math.abs(this.grindBalance) > 1.18 || heldExit) {
        const hopDir = heldExit ? Math.sign(input.steer) : Math.sign(this.grindBalance || input.steer || 1);
        this.lastExitedRail = r;
        this.lastExitedRailUntil = now + 580;
        this.activeRail = null;
        this.grindSideHoldTime = 0;
        this.railCooldownUntil = now + 320;
        this.vel.x += hopDir * 3.1;
        this.vel.y = 2.5;
        this.isGrounded = false;
        this.boardYawOffset = 0;
        this.boardPitch = 0;
        return;
      }

      const t = r.zEnd === r.zStart ? 0 : (this.pos.z - r.zStart) / (r.zEnd - r.zStart);
      const railY = r.yStart + (r.yEnd - r.yStart) * t;
      const slopeDeltaY = r.yEnd - r.yStart;
      const railLen = Math.max(0.1, Math.hypot(r.zEnd - r.zStart, slopeDeltaY));
      const slopeAccel = -(slopeDeltaY / railLen) * 14.5;

      const dirSign = this.vel.z <= 0 ? -1 : 1;
      const speedAlongRail = Math.max(2.9, Math.abs(this.vel.z) + (slopeAccel * dirSign - SK8_CONSTANTS.slideFrictionForce) * dt);

      this.pos.x = THREE.MathUtils.lerp(this.pos.x, r.x, Math.min(1, dt * 26));
      this.pos.y = railY + 0.08;
      this.pos.z += dirSign * speedAlongRail * dt;
      this.vel.set(0, 0, dirSign * speedAlongRail);

      const targetRailYaw = dirSign < 0 ? 0 : Math.PI;
      this.yaw = THREE.MathUtils.lerp(this.yaw, targetRailYaw, Math.min(1, dt * 16));

      const isSlideTrick = Math.abs(this.activeGrind.yawY) > 0.8;
      if (isSlideTrick && (input.ltPressed || input.rtPressed)) {
        if (!this.activeGrab) {
          this.activeGrab = this.activeGrind.pitchX < 0 ? TRICK_CATALOG.GRAB_NOSEGRAB : TRICK_CATALOG.GRAB_TAILGRAB;
          events.onGrindTick(120);
        }
      } else if (this.activeGrab) {
        this.activeGrab = null;
      }

      this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, this.activeGrind.pitchX, dt * 16);
      this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, this.activeGrind.yawY, dt * 16);
      this.boardRoll = this.grindBalance * 0.30;
      this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, -this.grindBalance * 0.45, dt * 8);
      events.onGrindTick(Math.round(speedAlongRail * 0.55));
      return;
    }

    // 2. Езда по бетону и радиусам квотерпайпов
    const ground = this.sampleBoardContact(world, this.pos.x, this.pos.y, this.pos.z, this.yaw);

    if (this.isGrounded && ground) {
      this.isVertAir = false;
      this.airProgress = 0;
      this.airElapsed = 0;
      this.popSnapPitch = 0;

      let forwardSpeed = this.vel.dot(forward);
      let lateralSpeed = this.vel.dot(right);

      const steerDir = Math.abs(input.steer) > 0.82 ? Math.sign(input.steer) : 0;
      if (steerDir !== 0 && this.lastSteerDir === 0) {
        if (now - this.lastSteerTapTime < 260 && Math.abs(forwardSpeed) > 3.8 && this.revertAnimTimer <= 0) {
          this.yaw += Math.PI * steerDir;
          this.switchStance = !this.switchStance;
          this.revertAnimTimer = 0.28;
          forwardSpeed = -forwardSpeed * 0.88;
          if (input.manual !== 'NONE') {
            const nextMan = input.manual === 'MANUAL' ? 'NOSE_MANUAL' : 'MANUAL';
            this.prevManualType = nextMan;
            events.onLandTrick(nextMan === 'NOSE_MANUAL' ? 'Manual Revert -> Nose Manual' : 'Nose Manual Revert -> Manual', 220, true);
          } else {
            events.onRevert();
          }
        }
        this.lastSteerTapTime = now;
      }
      this.lastSteerDir = steerDir;

      if (this.revertAnimTimer > 0) {
        this.revertAnimTimer = Math.max(0, this.revertAnimTimer - dt);
        this.boardYawOffset = Math.sin((this.revertAnimTimer / 0.28) * Math.PI) * 0.85;
      }
      if (Math.abs(this.landingPivotRem) > 0.005) {
        const stepYaw = this.landingPivotRem * Math.min(1, dt * 18);
        this.yaw += stepYaw;
        this.landingPivotRem -= stepYaw;
      }

      if (ground.slopePitch > 0.03) {
        forwardSpeed += Math.sin(ground.slopePitch) * 16.8 * dt;
      } else if (!input.pushHeld && input.throttle <= 0.58) {
        forwardSpeed += Math.sin(ground.slopePitch) * 3.8 * dt;
      }

      if (Math.abs(ground.slopePitch) > 0.05 && input.crouch > 0.15 && Math.abs(forwardSpeed) > 1.8) {
        const slopeFactor = Math.min(1.65, 0.75 + Math.abs(ground.slopePitch) * 1.8);
        forwardSpeed += Math.sign(forwardSpeed || 1) * SK8_CONSTANTS.pumpForce * slopeFactor * dt;
        events.onPump();
      }

      const stickPush = input.throttle > 0.58 && Math.abs(input.steer) < 0.55;
      const stickBrake = input.throttle < -0.62 && Math.abs(input.steer) < 0.55;
      const pushTrigger = input.pushHeld || stickPush;

      if (pushTrigger && !this.prevPushPressed && input.crouch < 0.25 && input.manual === 'NONE') {
        this.queuedPushCycles = Math.min(2, this.queuedPushCycles + 1);
      }
      this.prevPushPressed = pushTrigger;

      this.isPowersliding = Math.abs(forwardSpeed) > 7.2 && Math.abs(input.steer) > 0.78 && input.throttle < -0.45;

      if (this.isPowersliding) {
        this.isPushing = false;
        this.queuedPushCycles = 0;
        this.kickturnPitch = THREE.MathUtils.lerp(this.kickturnPitch, 0, dt * 12);
        forwardSpeed *= Math.max(0, 1 - SK8_CONSTANTS.powerslideForce * dt);
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, Math.sign(input.steer) * (Math.PI / 2), dt * 10);
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -Math.sign(input.steer) * 0.35, dt * 10);
      } else {
        if (this.revertAnimTimer <= 0) {
          this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, 0, dt * 12);
        }

        const shouldPush = (pushTrigger || this.queuedPushCycles > 0) && input.crouch < 0.25 && input.manual === 'NONE';
        if (shouldPush) {
          if (!this.isPushing) {
            this.isPushing = true;
            this.pushPhase = 0.02;
            if (this.queuedPushCycles > 0) this.queuedPushCycles--;
            events.onPushStep();
          } else {
            const prevPhase = this.pushPhase;
            this.pushPhase += dt * 1.65;
            if (this.pushPhase >= 1.0) {
              if (pushTrigger || this.queuedPushCycles > 0) {
                this.pushPhase %= 1.0;
                if (this.queuedPushCycles > 0) this.queuedPushCycles--;
                events.onPushStep();
              } else {
                this.isPushing = false;
                this.pushPhase = 0;
              }
            } else if (prevPhase < 0.35 && this.pushPhase >= 0.35) {
              events.onPushStep();
            }
          }

          const contactPulse = this.pushPhase >= 0.26 && this.pushPhase <= 0.78
            ? Math.sin(((this.pushPhase - 0.26) / 0.52) * Math.PI) * 1.65
            : 0.08;
          const travelDir = forwardSpeed < -0.5 ? -1 : 1;
          const speedRoom = Math.max(0.18, 1 - Math.abs(forwardSpeed) / SK8_CONSTANTS.maxSpeed);
          const nextAbs = Math.min(
            SK8_CONSTANTS.maxSpeed,
            Math.abs(forwardSpeed) + SK8_CONSTANTS.pushForce * contactPulse * (0.45 + 0.85 * speedRoom) * dt
          );
          forwardSpeed = travelDir * nextAbs;
        } else {
          this.isPushing = false;
          this.pushPhase = THREE.MathUtils.lerp(this.pushPhase, 0, dt * 10);

          if (stickBrake) {
            if (forwardSpeed > 0.1) {
              forwardSpeed = Math.max(0, forwardSpeed - SK8_CONSTANTS.brakeForce * dt);
            } else {
              forwardSpeed = Math.max(-4.5, forwardSpeed - SK8_CONSTANTS.brakeForce * 0.45 * dt);
            }
          } else {
            forwardSpeed *= Math.max(0, 1 - SK8_CONSTANTS.frictionForce * dt);
          }
        }

        const targetTruck = Math.abs(input.steer) > 0.04 ? input.steer : 0;
        this.truckSteer = THREE.MathUtils.lerp(this.truckSteer, targetTruck, 1 - Math.exp(-14 * dt));

        const absSpeed = Math.abs(forwardSpeed);
        if (absSpeed < 1.35 && Math.abs(this.truckSteer) > 0.12 && input.manual === 'NONE') {
          this.kickturnPitch = THREE.MathUtils.lerp(this.kickturnPitch, 0.14 * Math.abs(this.truckSteer), dt * 12);
          this.yaw -= this.truckSteer * 2.15 * dt;
          this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -this.truckSteer * 0.14, dt * 12);
        } else {
          this.kickturnPitch = THREE.MathUtils.lerp(this.kickturnPitch, 0, dt * 14);
          const highSpeedStiffness = 1 / (1 + absSpeed * 0.085);
          const wheelAngle = this.truckSteer * 0.36 * highSpeedStiffness;
          const kinematicYawRate = (Math.abs(forwardSpeed) / this.WHEELBASE) * Math.tan(wheelAngle);
          this.yaw -= kinematicYawRate * dt;

          const speedNorm = Math.min(1, absSpeed / SK8_CONSTANTS.maxSpeed);
          this.boardRoll = THREE.MathUtils.lerp(
            this.boardRoll,
            -this.truckSteer * (0.24 + 0.20 * speedNorm),
            1 - Math.exp(-15 * dt)
          );
        }
      }

      if (input.crouch > 0.15) {
        this.shoulderPreWind = THREE.MathUtils.lerp(this.shoulderPreWind, -input.steer * 0.95, dt * 9);
      } else {
        this.shoulderPreWind = THREE.MathUtils.lerp(this.shoulderPreWind, 0, dt * 10);
      }
      this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, this.shoulderPreWind - this.truckSteer * 0.24, dt * 10);

      const grip = this.isPowersliding ? 4.2 : 11.5;
      lateralSpeed *= Math.max(0, 1 - grip * dt);

      const newForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const newRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      const slopeMoveScale = (ground.slopePitch < -0.04 || ground.slopePitch > 0.03) ? 1.0 : Math.max(0.85, Math.cos(ground.slopePitch));
      this.vel.x = newForward.x * forwardSpeed * slopeMoveScale + newRight.x * lateralSpeed;
      this.vel.z = newForward.z * forwardSpeed * slopeMoveScale + newRight.z * lateralSpeed;

      const skSpd = Math.hypot(this.vel.x, this.vel.z);
      if (skSpd > 0.05 && ground.slopePitch <= 0.06) {
        const sdx = this.vel.x / skSpd;
        const sdz = this.vel.z / skSpd;
        const spx = -sdz * 0.16;
        const spz = sdx * 0.16;
        for (const off of [0, -1, 1]) {
          for (const rayH of [0.36, 0.58]) {
            const bRay = new RAPIER.Ray(
              { x: this.pos.x + spx * off, y: this.pos.y + rayH, z: this.pos.z + spz * off },
              { x: sdx, y: 0, z: sdz }
            );
            const bHit = world.castRayAndGetNormal(bRay, 0.50, true);
            if (bHit && Math.abs(bHit.normal.y) < 0.25) {
              const vn = this.vel.x * bHit.normal.x + this.vel.z * bHit.normal.z;
              if (vn < 0) {
                this.vel.x -= bHit.normal.x * vn;
                this.vel.z -= bHit.normal.z * vn;
                forwardSpeed = Math.max(0, forwardSpeed * 0.65);
              }
            }
          }
        }
      }

      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;

      const nextGround = this.sampleBoardContact(world, this.pos.x, this.pos.y, this.pos.z, this.yaw);
      const aheadVert = this.sampleBoardContact(world, this.pos.x + newForward.x * 1.7, this.pos.y, this.pos.z + newForward.z * 1.7, this.yaw);
      const hasOppositeDownslope = aheadVert.slopePitch > 0.12;

      const reachedVertCoping = !hasOppositeDownslope && ground.slopePitch < -0.20 && Math.abs(forwardSpeed) > 2.4 && this.pos.y > 1.15 && nextGround.slopePitch > -0.18;
      const launchedTransfer = (hasOppositeDownslope || this.pos.y <= 1.25) && ground.slopePitch < -0.12 && Math.abs(forwardSpeed) > 3.2 && this.pos.y > 0.55 && nextGround.slopePitch > -0.12;

      if (reachedVertCoping) {
        if (input.rbPressed && now > this.handplantCooldownUntil) {
          let bestRail: RailSegment | null = null;
          let bestDist = 3.2;
          for (const r of rails) {
            const isXRail = r.xStart !== undefined && r.xEnd !== undefined && Math.abs(r.xEnd - r.xStart) > Math.abs(r.zEnd - r.zStart);
            if (!isXRail) continue;
            const xMin = Math.min(r.xStart!, r.xEnd!) - 0.5;
            const xMax = Math.max(r.xStart!, r.xEnd!) + 0.5;
            if (this.pos.x >= xMin && this.pos.x <= xMax) {
              const d = Math.hypot(this.pos.z - r.zStart, this.pos.y - r.yStart);
              if (d < bestDist) { bestDist = d; bestRail = r; }
            }
          }
          if (bestRail) {
            const plant = this.resolveHandplant(input);
            this.activeHandplant = plant;
            this.handplantRail = bestRail;
            this.handplantTimer = 0;
            this.handplantDuration = plant.id === 'ID_TRICK_LIP_MILLER_FLIP' ? 0.85 : 1.45;
            this.handplantEntryYaw = this.yaw;
            this.activeGrab = null;
            this.isDarkCatch = false;
            this.isGrounded = false;
            this.flipX = 0;
            this.spinY = 0;
            events.onHandplantStart(plant.name, plant.points);
            return;
          }
        }
        this.pos.x -= newForward.x * 0.35;
        this.pos.z -= newForward.z * 0.35;
        this.isGrounded = false;
        this.isVertAir = true;
        this.airElapsed = 0;
        this.vel.y = Math.max(8.8, Math.abs(forwardSpeed) * 1.22);
        this.expectedAirDuration = Math.max(0.78, (2 * this.vel.y) / Math.abs(SK8_CONSTANTS.gravity));
        this.vel.x = 0;
        this.vel.z = 0;
      } else if (launchedTransfer) {
        this.isGrounded = false;
        this.isVertAir = false;
        this.airElapsed = 0;
        this.vel.y = Math.max(5.2, -Math.sin(ground.slopePitch) * Math.abs(forwardSpeed) * 1.15);
        this.expectedAirDuration = Math.max(0.55, (2 * this.vel.y) / Math.abs(SK8_CONSTANTS.gravity));
      } else if (!nextGround.isConcaveTransition && this.pos.y - nextGround.y > 0.58) {
        this.isGrounded = false;
        this.airElapsed = 0;
        this.expectedAirDuration = 0.72;
        this.vel.y = Math.max(0, -Math.sin(ground.slopePitch) * Math.abs(forwardSpeed) * 0.85);
      } else {
        this.pos.y = nextGround.y;
        this.vel.y = 0;

        let targetPitch = -nextGround.slopePitch + this.kickturnPitch;
        if (input.manual !== 'NONE') {
          this.manualElapsed += dt;
          this.prevManualType = input.manual;
          this.manualBalance += (this.manualBalance * 1.2 + Math.sin(now * 0.005) * 0.25 + input.throttle * SK8_CONSTANTS.manualCorrectiveForce) * dt;
          this.manualBalance = THREE.MathUtils.clamp(this.manualBalance, -0.95, 0.95);
          const sign = input.manual === 'MANUAL' ? 1 : -1;
          targetPitch += sign * (0.24 + this.manualBalance * 0.08);
        } else {
          if (this.prevManualType !== 'NONE' && this.manualElapsed > 0.35) {
            const mName = this.prevManualType === 'MANUAL' ? 'Manual' : 'Nose Manual';
            const mPts = Math.min(800, Math.round(100 + this.manualElapsed * 140));
            events.onLandTrick(mName, mPts, true);
          }
          this.prevManualType = 'NONE';
          this.manualElapsed = 0;
          this.manualBalance = THREE.MathUtils.lerp(this.manualBalance, 0, dt * 10);
        }
        this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, targetPitch, dt * 16);
      }
    } else {
      // 3. Полет в воздухе
      this.isGrounded = false;
      this.isPushing = false;
      this.airElapsed += dt;
      this.airProgress = THREE.MathUtils.clamp(this.airElapsed / Math.max(0.35, this.expectedAirDuration), 0.04, 0.98);

      const levelTarget = this.airProgress < 0.25 ? 0.42 : this.airProgress > 0.78 ? -0.14 : 0;
      this.popSnapPitch = THREE.MathUtils.lerp(this.popSnapPitch, levelTarget, dt * 12.0);

      const nearWestWall = this.pos.x < -20.6 && this.vel.length() > 5.0 && this.pos.y > 0.4 && this.pos.y < 2.5;
      const nearEastWall = this.pos.x > 20.6 && this.vel.length() > 5.0 && this.pos.y > 0.4 && this.pos.y < 2.5;

      if ((nearWestWall || nearEastWall) && input.crouch > 0.15) {
        if (!this.isWallriding) {
          this.isWallriding = true;
          this.wallSide = nearWestWall ? -1 : 1;
          events.onWallride(false);
        }
        this.vel.y = Math.max(-0.6, this.vel.y - 4.0 * dt);
        this.boardRoll = this.wallSide * -0.95;
      } else {
        if (this.isWallriding) {
          this.isWallriding = false;
          this.vel.y = 6.8;
          this.vel.x -= this.wallSide * 3.2;
          events.onWallride(true);
        }
        this.vel.y += SK8_CONSTANTS.gravity * dt;
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, 0, dt * 6);
      }

      if (this.isVertAir && this.vel.y < 0) {
        const pullBack = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, pullBack.x * 2.4, dt * 3.5);
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, pullBack.z * 2.4, dt * 3.5);
      }

      const airHoriz = Math.hypot(this.vel.x, this.vel.z);
      if (airHoriz > 0.05) {
        const adx = this.vel.x / airHoriz;
        const adz = this.vel.z / airHoriz;
        const aRay = new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + 0.22, z: this.pos.z }, { x: adx, y: 0, z: adz });
        const aHit = world.castRayAndGetNormal(aRay, 0.45, true);
        if (aHit && Math.abs(aHit.normal.y) < 0.22) {
          const vn = this.vel.x * aHit.normal.x + this.vel.z * aHit.normal.z;
          if (vn < 0) {
            this.vel.x -= aHit.normal.x * vn;
            this.vel.z -= aHit.normal.z * vn;
          }
        }
      }
      this.pos.addScaledVector(this.vel, dt);

      if (this.activeGrab && Math.abs(input.throttle) > 0.38) {
        this.bodyPitchSpin -= input.throttle * 6.4 * dt;
      }

      if (input.crouch > 0.25 && Math.abs(input.steer) > 0.15) {
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, -input.steer * 0.62, dt * 12);
        this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, input.steer * 0.45, dt * 12);
      } else {
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, 0, dt * 10);
        if (Math.abs(input.steer) > 0.08) {
          const spinBoost = 1 + Math.abs(this.shoulderPreWind) * 0.35;
          const dSpin = -input.steer * SK8_CONSTANTS.bodySpinRate * spinBoost * dt;
          this.yaw += dSpin;
          this.bodyAirSpin += dSpin;
          this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, -input.steer * 0.35, dt * 10);
        } else {
          this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, 0, dt * 8);
        }
      }
      this.shoulderPreWind = THREE.MathUtils.lerp(this.shoulderPreWind, 0, dt * 6);

      // Эталонная линейная крутка флипа (19.5 rad/s) с жёстким Catch
      if (this.pendingTrick && !this.isDarkCatch) {
        const stepRad = SK8_CONSTANTS.flipAngularSpeed * dt;
        const flipRem = this.targetFlipX - this.flipX;
        const spinRem = this.targetSpinY - this.spinY;

        if (Math.abs(flipRem) <= stepRad) this.flipX = this.targetFlipX;
        else this.flipX += Math.sign(flipRem) * stepRad;

        if (Math.abs(spinRem) <= stepRad) this.spinY = this.targetSpinY;
        else this.spinY += Math.sign(spinRem) * stepRad;

        if (
          !this.isCaught &&
          this.airProgress > 0.22 &&
          Math.abs(this.targetFlipX - this.flipX) < SK8_CONSTANTS.catchThresholdRad &&
          Math.abs(this.targetSpinY - this.spinY) < SK8_CONSTANTS.catchThresholdRad
        ) {
          this.flipX = this.targetFlipX;
          this.spinY = this.targetSpinY;
          this.isCaught = true;
          this.catchPulse = 1.0;
          events.onCatch();
        }
      }

      this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, this.isVertAir ? (this.vel.y > 0 ? 0.55 : -0.55) : 0, dt * 6);

      // Проверка захвата коупинга квотерпайпа (RB -> Handplant / Invert / Miller Flip)
      if (input.rbPressed && now > this.handplantCooldownUntil && Math.abs(this.vel.y) < 16.0) {
        for (const r of rails) {
          const isXRail = r.xStart !== undefined && r.xEnd !== undefined && Math.abs(r.xEnd - r.xStart) > Math.abs(r.zEnd - r.zStart);
          if (!isXRail) continue;
          const xMin = Math.min(r.xStart!, r.xEnd!);
          const xMax = Math.max(r.xStart!, r.xEnd!);
          if (
            this.pos.x >= xMin &&
            this.pos.x <= xMax &&
            Math.abs(this.pos.z - r.zStart) < 2.25 &&
            Math.abs(this.pos.y - r.yStart) < 2.35
          ) {
            const plant = this.resolveHandplant(input);
            this.activeHandplant = plant;
            this.handplantRail = r;
            this.handplantTimer = 0;
            this.handplantDuration = plant.id === 'ID_TRICK_LIP_MILLER_FLIP' ? 0.85 : 1.35;
            this.handplantEntryYaw = this.yaw;
            this.activeGrab = null;
            this.isDarkCatch = false;
            this.flipX = 0;
            this.spinY = 0;
            if (this.pendingTrick && !this.pendingTrick.isHandplant) {
              events.onLandTrick(this.pendingTrick.name, this.pendingTrick.points, true);
              this.pendingTrick = null;
            }
            events.onHandplantStart(plant.name, plant.points);
            return;
          }
        }
      }

      if (this.vel.y < 1.8 && now > this.railCooldownUntil) {
        for (const r of rails) {
          if (r === this.lastExitedRail && now < this.lastExitedRailUntil) continue;
          const isXRail = r.xStart !== undefined && r.xEnd !== undefined && Math.abs(r.xEnd - r.xStart) > Math.abs(r.zEnd - r.zStart);
          if (isXRail) {
            const boardCrossAngle = Math.abs(Math.sin(this.yaw));
            if (Math.abs(input.steer) <= 0.35 && boardCrossAngle <= 0.72) continue;
            const xMin = Math.min(r.xStart!, r.xEnd!);
            const xMax = Math.max(r.xStart!, r.xEnd!);
            if (this.pos.x >= xMin && this.pos.x <= xMax && Math.abs(this.pos.z - r.zStart) < 0.78 && Math.abs(this.pos.y - r.yStart) < 0.78) {
              this.activeRail = r;
              this.grindBalance = 0;
              this.grindSideHoldTime = 0;
              this.grindElapsed = 0;
              this.activeGrab = null;
              if (Math.abs(input.steer) > 0.25) {
                this.vel.x = Math.sign(input.steer) * Math.max(4.6, Math.abs(this.vel.x));
              } else if (Math.abs(this.vel.x) < 3.4) {
                this.vel.x = (this.truckSteer >= 0 ? 1 : -1) * 4.5;
              }
              if (this.pendingTrick) {
                events.onLandTrick(this.pendingTrick.name, this.pendingTrick.points, true);
                this.pendingTrick = null;
              }
              this.activeGrind = GRIND_CATALOG.GRIND_FS_50_50;
              events.onGrindStart('Coping 50-50 Grind', 300);
              return;
            }
            continue;
          }
          const zMin = Math.min(r.zStart, r.zEnd);
          const zMax = Math.max(r.zStart, r.zEnd);
          if (this.pos.z >= zMin && this.pos.z <= zMax) {
            const t = r.zEnd === r.zStart ? 0 : (this.pos.z - r.zStart) / (r.zEnd - r.zStart);
            const railY = r.yStart + (r.yEnd - r.yStart) * t;
            if (Math.abs(this.pos.x - r.x) < SK8_CONSTANTS.grindAlignForce && Math.abs(this.pos.y - railY) < SK8_CONSTANTS.boardSlideAlignForce) {
              this.activeRail = r;
              this.grindBalance = 0;
              this.grindSideHoldTime = 0;
              this.grindElapsed = 0;
              this.activeGrab = null;
              if (this.pendingTrick) {
                events.onLandTrick(this.pendingTrick.name, this.pendingTrick.points, true);
                this.pendingTrick = null;
              }
              if (this.isDarkCatch) {
                this.isDarkCatch = false;
                this.activeGrind = GRIND_CATALOG.GRIND_BS_DARKSLIDE;
              } else {
                this.activeGrind = this.selectGrind(r, input.steer, input.throttle, input.crouchBias);
              }
              events.onGrindStart(this.activeGrind.name, this.activeGrind.points);
              return;
            }
          }
        }
      }

      const landGround = this.sampleBoardContact(world, this.pos.x, this.pos.y, this.pos.z, this.yaw);
      if (this.pos.y <= landGround.y && this.vel.y <= 0) {
        const impactSpeed = Math.abs(this.vel.y);
        this.pos.y = landGround.y;
        this.isGrounded = true;
        this.airProgress = 0;
        this.popSnapPitch = 0;
        this.isCaught = false;
        this.landingCompress = Math.min(1, impactSpeed / 12.0);
        this.boardPitch = -landGround.slopePitch;

        if (this.isVertAir && Math.abs(landGround.slopePitch) > 0.14) {
          if (landGround.slopePitch < -0.14) {
            this.yaw += Math.PI;
          }
          const exitForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
          const rollOutSpeed = Math.min(SK8_CONSTANTS.maxSpeed, Math.max(7.4, impactSpeed * 0.96));
          this.vel.set(exitForward.x * rollOutSpeed, 0, exitForward.z * rollOutSpeed);
        } else {
          if (landGround.slopePitch > 0.08 && impactSpeed > 1.5) {
            const landForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
            const slopeBoost = Math.sin(landGround.slopePitch) * impactSpeed * SK8_CONSTANTS.speedConservationForce * 0.55;
            this.vel.addScaledVector(landForward, slopeBoost);
            if (this.vel.length() > SK8_CONSTANTS.maxSpeed) {
              this.vel.setLength(SK8_CONSTANTS.maxSpeed);
            }
          }
          this.vel.y = 0;
        }
        this.isVertAir = false;

        const pitchTurns = Math.round(this.bodyPitchSpin / (Math.PI * 2));
        const pitchRem = Math.abs(this.bodyPitchSpin - pitchTurns * Math.PI * 2);

        if (this.isDarkCatch || this.activeGrab !== null || pitchRem > 0.85) {
          events.onBail();
        } else if (this.pendingTrick || Math.abs(pitchTurns) >= 1) {
          const flipDiff = Math.abs(this.flipX - this.targetFlipX);
          const spinDiff = Math.abs(this.spinY - this.targetSpinY);
          if (flipDiff < 0.8 && spinDiff < 0.8) {
            const halfTurns = Math.round(this.bodyAirSpin / Math.PI);
            const snappedSpin = halfTurns * Math.PI;
            const snapDelta = snappedSpin - this.bodyAirSpin;
            if (Math.abs(snapDelta) > 0.91) {
              events.onBail();
              this.pendingTrick = null;
              this.activeGrab = null;
              this.flipX = 0;
              this.spinY = 0;
              this.bodyAirSpin = 0;
              this.bodyPitchSpin = 0;
              return;
            }
            this.landingPivotRem = snapDelta;
            this.upperBodyYaw = -snapDelta * 0.75;

            if (Math.abs(halfTurns) % 2 === 1 && !this.pendingTrick?.isHandplant) {
              this.switchStance = !this.switchStance;
            }
            const deg = this.pendingTrick?.isHandplant ? 0 : Math.abs(halfTurns) * 180;
            const prefix = deg >= 180 ? `${deg} ` : '';
            const baseTrick = this.pendingTrick ?? TRICK_CATALOG.OLLIE;
            const stancePrefix = this.switchStance && !baseTrick.isNollie && !baseTrick.isHandplant ? 'Switch ' : '';
            const flipSuffix = pitchTurns > 0 ? ' + Backflip' : pitchTurns < 0 ? ' + Frontflip' : '';
            const flipBonus = Math.abs(pitchTurns) * 500;
            events.onLandTrick(
              `${stancePrefix}${prefix}${baseTrick.name}${flipSuffix}`,
              baseTrick.points + deg + flipBonus,
              flipDiff < 0.25
            );
          } else {
            events.onBail();
          }
        } else {
          events.onLandTrick('', 0, true);
        }

        this.pendingTrick = null;
        this.activeGrab = null;
        this.isGrabTweaked = false;
        this.flipX = 0;
        this.spinY = 0;
        this.bodyAirSpin = 0;
        this.bodyPitchSpin = 0;
      } else if (this.pos.y < -15) {
        this.reset();
      }
    }

    if (this.pos.x < this.parkBounds.minX) { this.pos.x = this.parkBounds.minX; this.vel.x = Math.max(0, this.vel.x); }
    if (this.pos.x > this.parkBounds.maxX) { this.pos.x = this.parkBounds.maxX; this.vel.x = Math.min(0, this.vel.x); }
    if (this.pos.z < this.parkBounds.minZ) { this.pos.z = this.parkBounds.minZ; this.vel.z = Math.max(0, this.vel.z); }
    if (this.pos.z > this.parkBounds.maxZ) { this.pos.z = this.parkBounds.maxZ; this.vel.z = Math.min(0, this.vel.z); }
  }

  private selectGrind(r: RailSegment, steer: number, throttle: number, crouchBias: number): GrindPreset {
    const dirSign = this.vel.z <= 0 ? -1 : 1;
    const effectiveGoofy = this.isGoofy !== this.switchStance;
    const chestDirX = (effectiveGoofy ? -1 : 1) * (-dirSign);
    const railSideX = r.x >= this.pos.x ? 1 : -1;
    const isFS = chestDirX === railSideX;
    const prefix = isFS ? 'GRIND_FS_' : 'GRIND_BS_';

    const railYaw = dirSign < 0 ? 0 : Math.PI;
    const relYaw = Math.atan2(Math.sin(this.yaw - railYaw), Math.cos(this.yaw - railYaw));
    const isCrossBoard = Math.abs(Math.sin(relYaw)) > 0.58;
    const pitchInput = Math.abs(crouchBias) > 0.2 ? -crouchBias : throttle;

    if (isCrossBoard) {
      if (pitchInput < -0.45 && Math.abs(steer) > 0.45) return GRIND_CATALOG[prefix + 'BLUNT_SLIDE'];
      if (pitchInput > 0.45 && Math.abs(steer) > 0.45) return GRIND_CATALOG[prefix + 'NOSE_BLUNT'];
      if (pitchInput < -0.35) return GRIND_CATALOG[prefix + 'TAIL_SLIDE'];
      if (pitchInput > 0.35) return GRIND_CATALOG[prefix + 'NOSE_SLIDE'];
      const crossedOver = (isFS && relYaw * railSideX > 0) || (!isFS && relYaw * railSideX < 0);
      return GRIND_CATALOG[prefix + (crossedOver ? 'LIP_SLIDE' : 'BOARD_SLIDE')];
    }

    const inwardSteer = steer * railSideX > 0.35;
    const outwardSteer = steer * railSideX < -0.35;

    if (pitchInput > 0.22) {
      if (inwardSteer) return GRIND_CATALOG[prefix + 'CROOKED'];
      if (outwardSteer) return GRIND_CATALOG[prefix + 'OVER_CROOKED'];
      return GRIND_CATALOG[prefix + 'NOSE'];
    }
    if (pitchInput < -0.22) {
      if (inwardSteer) return GRIND_CATALOG[prefix + 'SMITH'];
      if (outwardSteer) return GRIND_CATALOG[prefix + 'FEEBLE'];
      return GRIND_CATALOG[prefix + '5_0'];
    }
    if (inwardSteer) return GRIND_CATALOG[prefix + 'WILLY'];
    if (outwardSteer) return GRIND_CATALOG[prefix + 'SALAD'];

    return GRIND_CATALOG[prefix + '50_50'];
  }

  public getSnapshot(input: FrameInput, isBailing: boolean): SkaterSnapshot {
    const speed = this.vel.length();
    const effectiveGoofy = this.isGoofy !== this.switchStance;
    const grabSide = this.activeHandplant
      ? 'RB'
      : !this.activeGrab
        ? 'NONE'
        : input.ltPressed && input.rtPressed
          ? 'BOTH'
          : input.rtPressed
            ? 'RT'
            : 'LT';

    let state: SkaterActionState = 'IDLE';
    if (isBailing) state = 'BAIL';
    else if (this.activeHandplant) state = 'HANDPLANT';
    else if (input.coffin) state = 'COFFIN';
    else if (this.activeRail) state = 'GRINDING';
    else if (this.isWallriding) state = 'WALLRIDE';
    else if (!this.isGrounded) {
      state = this.isCaught ? 'AIR_CAUGHT' : this.airProgress > 0.35 ? 'AIR_APEX' : 'AIR_ASCENT';
    } else if (input.manual !== 'NONE') state = 'MANUALING';
    else if (this.isPowersliding) state = 'POWERSLIDE';
    else if (input.crouch > 0.15) state = 'CROUCH_ANTICIPATION';
    else if (this.isPushing) state = 'PUSHING';
    else if (speed > 0.6) state = 'CRUISING';

    return {
      pos: this.pos,
      vel: this.vel,
      yaw: this.yaw,
      speed,
      steer: this.truckSteer,
      crouch: input.crouch,
      crouchBias: input.crouchBias,
      pushHeld: input.pushHeld,
      landingCompress: this.landingCompress,
      catchPulse: this.catchPulse,
      state,
      isGrounded: this.isGrounded,
      isPushing: this.isPushing,
      pushPhase: this.pushPhase,
      isGoofy: effectiveGoofy,
      isSwitch: this.switchStance,
      upperBodyYaw: this.upperBodyYaw,
      boardRoll: this.boardRoll,
      boardPitch: this.boardPitch,
      popSnapPitch: this.popSnapPitch,
      flipX: this.flipX,
      spinY: this.spinY,
      boardYawOffset: this.boardYawOffset,
      airProgress: this.airProgress,
      isCaught: this.isCaught,
      activeGrab: this.activeGrab,
      isGrabTweaked: this.isGrabTweaked,
      grabSide,
      activeGrind: this.activeGrind,
      grindBalance: this.grindBalance,
      manualBalance: this.manualBalance,
      isVertAir: this.isVertAir,
      isPowersliding: this.isPowersliding,
      isWallriding: this.isWallriding,
      isOffBoard: this.isOffBoard,
      walkPhase: this.walkPhase,
      airPitchSpin: this.bodyPitchSpin,
      handplantProgress: this.activeHandplant ? THREE.MathUtils.clamp(this.handplantTimer / this.handplantDuration, 0, 1) : 0,
      handplantName: this.activeHandplant?.name ?? ''
    };
  }
}
