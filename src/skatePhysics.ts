import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { RailSegment } from './citySpot';
import { GRIND_CATALOG, GrindPreset, SK8_PHYSICS_TUNING, TRICK_CATALOG, TrickDefinition } from './physicsConfig';
import { ManualType } from './flick';

export interface SkateInput {
  throttle: number;
  steer: number;
  crouch: number;
  manual: ManualType;
  coffin: boolean;
}

export class SkatePhysicsEngine {
  public spawnPos = new THREE.Vector3(0, 0.3, 14);
  public pos = new THREE.Vector3(0, 0.3, 14);
  public vel = new THREE.Vector3(0, 0, 0);
  public yaw = 0;
  public boardYawOffset = 0;
  public boardRoll = 0;
  public boardPitch = 0;

  // Биомеханика и фазы трюка
  public isGoofy = false;
  public switchStance = false;
  public pushPhase = 0;
  public isPushing = false;
  public shoulderPreWind = 0;
  public upperBodyYaw = 0;
  public manualBalance = 0;
  public airProgress = 0;
  public popSnapPitch = 0;
  public isCaught = false;
  private airElapsed = 0;

  public isGrounded = true;
  public isVertAir = false;
  public isPowersliding = false;
  public isWallriding = false;
  public wallSide = 0;
  public landingCompress = 0;

  private lastSteerDir = 0;
  private lastSteerTapTime = 0;
  private revertAnimTimer = 0;

  public pendingTrick: TrickDefinition | null = null;
  public activeGrab: TrickDefinition | null = null;
  public isGrabTweaked = false;
  public flipX = 0;
  public spinY = 0;
  public targetFlipX = 0;
  public targetSpinY = 0;
  public bodyAirSpin = 0;
  public isDarkCatch = false;

  public activeRail: RailSegment | null = null;
  public activeGrind: GrindPreset = GRIND_CATALOG[0];
  public railCooldownUntil = 0;
  public grindBalance = 0;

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
    const safeX = THREE.MathUtils.clamp(p.x, -19.5, 19.5);
    const safeZ = THREE.MathUtils.clamp(p.z, -40.0, 32.0);
    const ground = this.raycastSurface(world, safeX, p.y + 1.5, safeZ);
    this.pos.set(safeX, ground.y, safeZ);
    this.vel.set(0, 0, 0);
    this.clearTransientState();
    this.landingCompress = 0.4;
  }

  private clearTransientState() {
    this.boardYawOffset = 0;
    this.boardRoll = 0;
    this.boardPitch = 0;
    this.pushPhase = 0;
    this.isPushing = false;
    this.shoulderPreWind = 0;
    this.upperBodyYaw = 0;
    this.manualBalance = 0;
    this.airProgress = 0;
    this.popSnapPitch = 0;
    this.isCaught = false;
    this.airElapsed = 0;
    this.isGrounded = true;
    this.isVertAir = false;
    this.isPowersliding = false;
    this.isWallriding = false;
    this.wallSide = 0;
    this.landingCompress = 0;
    this.pendingTrick = null;
    this.activeGrab = null;
    this.isGrabTweaked = false;
    this.flipX = 0;
    this.spinY = 0;
    this.targetFlipX = 0;
    this.targetSpinY = 0;
    this.bodyAirSpin = 0;
    this.isDarkCatch = false;
    this.activeRail = null;
    this.grindBalance = 0;
    this.revertAnimTimer = 0;
  }

  public triggerOllie(trick: TrickDefinition, popMultiplier: number) {
    if (this.activeRail) {
      this.railCooldownUntil = performance.now() + 420;
      this.activeRail = null;
    }
    this.isGrounded = false;
    this.isPowersliding = false;
    this.isWallriding = false;
    this.isPushing = false;
    this.isDarkCatch = false;
    this.activeGrab = null;
    this.isGrabTweaked = false;
    this.pendingTrick = trick;
    this.flipX = 0;
    this.spinY = 0;
    this.targetFlipX = trick.flipX;
    this.targetSpinY = trick.spinY;
    this.bodyAirSpin = 0;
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

    const basePop = trick.isNollie ? SK8_PHYSICS_TUNING.frontFootForce : SK8_PHYSICS_TUNING.rearFootForce;
    this.vel.y = Math.max(this.vel.y, 0) + basePop * trick.popForce * popMultiplier;
  }

  public triggerAirLateFlip(lateTrick: TrickDefinition) {
    if (this.isGrounded || this.activeRail) return;
    this.isCaught = false;
    if (!this.pendingTrick) {
      this.pendingTrick = lateTrick;
    } else {
      this.pendingTrick = {
        ...this.pendingTrick,
        name: `${this.pendingTrick.name} Late ${lateTrick.name}`,
        points: this.pendingTrick.points + lateTrick.points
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
    if (this.activeRail) return;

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
      return;
    }

    let special = TRICK_CATALOG.HIPPIE_JUMP;
    if (Math.abs(steer) > 0.35) {
      special = TRICK_CATALOG.NO_COMPLY;
    } else if (throttle > 0.35) {
      special = TRICK_CATALOG.BONELESS;
    } else if (throttle < -0.35) {
      special = TRICK_CATALOG.FASTPLANT;
    }

    this.triggerOllie(special, 1.0);
    onAction(special);
  }

  private raycastSurface(world: RAPIER.World, x: number, y: number, z: number) {
    const originY = y + 1.25;
    const ray = new RAPIER.Ray({ x, y: originY, z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRayAndGetNormal(ray, 5.0, true);
    if (!hit) return { y: 0.08, slopePitch: 0, normal: new THREE.Vector3(0, 1, 0) };

    const surfaceY = originY - hit.timeOfImpact;
    const n = new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z).normalize();
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const slopePitch = Math.asin(THREE.MathUtils.clamp(-(n.x * forward.x + n.z * forward.z), -0.92, 0.92));

    return { y: surfaceY + 0.08, slopePitch, normal: n };
  }

  public step(
    dt: number,
    world: RAPIER.World,
    input: SkateInput,
    rails: RailSegment[],
    events: {
      onLandTrick: (name: string, pts: number, clean: boolean) => void;
      onBail: () => void;
      onGrindStart: (name: string, pts: number) => void;
      onGrindTick: (pts: number) => void;
      onPump: () => void;
      onWallride: (isWallie: boolean) => void;
      onPushStep: () => void;
      onRevert: () => void;
      onCatch: () => void;
    }
  ) {
    const now = performance.now();
    this.landingCompress = Math.max(0, this.landingCompress - dt * 4.5);

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    // 1. Грайнд / Слайд
    if (this.activeRail) {
      this.airProgress = 0;
      this.popSnapPitch = 0;
      const r = this.activeRail;
      const zMin = Math.min(r.zStart, r.zEnd);
      const zMax = Math.max(r.zStart, r.zEnd);

      const wobble = Math.sin(now * 0.006) * 0.35;
      this.grindBalance += (this.grindBalance * 1.4 + wobble + input.steer * SK8_PHYSICS_TUNING.grindBalanceForce) * dt;

      if (this.pos.z < zMin || this.pos.z > zMax || Math.abs(this.grindBalance) > 1.15) {
        const hopSide = Math.sign(this.grindBalance || input.steer) * 2.3;
        this.activeRail = null;
        this.railCooldownUntil = now + 420;
        this.vel.addScaledVector(right, hopSide);
        this.vel.y = 2.0;
        this.isGrounded = false;
        this.boardYawOffset = 0;
        return;
      }

      const t = r.zEnd === r.zStart ? 0 : (this.pos.z - r.zStart) / (r.zEnd - r.zStart);
      const railY = r.yStart + (r.yEnd - r.yStart) * t;
      const slopeDeltaY = r.yEnd - r.yStart;
      const railLen = Math.max(0.1, Math.hypot(r.zEnd - r.zStart, slopeDeltaY));
      const slopeAccel = -(slopeDeltaY / railLen) * 14.0;

      const dirSign = this.vel.z <= 0 ? -1 : 1;
      const speedAlongRail = Math.max(2.8, Math.abs(this.vel.z) + (slopeAccel * dirSign - SK8_PHYSICS_TUNING.slideFrictionForce) * dt);

      this.pos.x = r.x;
      this.pos.y = railY + 0.08;
      this.pos.z += dirSign * speedAlongRail * dt;
      this.vel.set(0, 0, dirSign * speedAlongRail);

      this.boardRoll = this.grindBalance * 0.32;
      this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, -this.grindBalance * 0.45, dt * 8);
      events.onGrindTick(Math.round(speedAlongRail * 0.5));
      return;
    }

    // 2. Езда по земле и радиусам квотерпайпов
    const ground = this.raycastSurface(world, this.pos.x, this.pos.y, this.pos.z);

    if (this.isGrounded && ground) {
      this.isVertAir = false;
      this.airProgress = 0;
      this.airElapsed = 0;
      this.popSnapPitch = 0;

      let forwardSpeed = this.vel.dot(forward);
      let lateralSpeed = this.vel.dot(right);

      // Revert 180°
      const steerDir = Math.abs(input.steer) > 0.78 ? Math.sign(input.steer) : 0;
      if (steerDir !== 0 && this.lastSteerDir === 0) {
        if (now - this.lastSteerTapTime < 280 && Math.abs(forwardSpeed) > 4.2 && this.revertAnimTimer <= 0) {
          this.yaw += Math.PI * steerDir;
          this.switchStance = !this.switchStance;
          this.revertAnimTimer = 0.28;
          forwardSpeed = -forwardSpeed * 0.88;
          events.onRevert();
        }
        this.lastSteerTapTime = now;
      }
      this.lastSteerDir = steerDir;

      if (this.revertAnimTimer > 0) {
        this.revertAnimTimer = Math.max(0, this.revertAnimTimer - dt);
        this.boardYawOffset = Math.sin((this.revertAnimTimer / 0.28) * Math.PI) * 0.85;
      }

      forwardSpeed += Math.sin(ground.slopePitch) * 18.5 * dt;

      if (Math.abs(ground.slopePitch) > 0.08 && input.crouch > 0.25 && Math.abs(forwardSpeed) > 2.2) {
        forwardSpeed += Math.sign(forwardSpeed || 1) * SK8_PHYSICS_TUNING.pumpForce * 1.25 * dt;
        events.onPump();
      }

      this.isPowersliding = Math.abs(forwardSpeed) > 6.5 && Math.abs(input.steer) > 0.72 && input.throttle < -0.25;

      if (this.isPowersliding) {
        this.isPushing = false;
        forwardSpeed *= Math.max(0, 1 - SK8_PHYSICS_TUNING.powerslideForce * dt);
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, Math.sign(input.steer) * (Math.PI / 2), dt * 10);
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -Math.sign(input.steer) * 0.35, dt * 10);
      } else {
        if (this.revertAnimTimer <= 0) {
          this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, 0, dt * 12);
        }

        if (input.throttle > 0.14 && input.crouch < 0.25 && input.manual === 'NONE') {
          if (!this.isPushing) {
            this.isPushing = true;
            this.pushPhase = 0.32;
            events.onPushStep();
          } else {
            const prevPhase = this.pushPhase;
            this.pushPhase = (this.pushPhase + dt * 1.9) % 1.0;
            if (prevPhase < 0.32 && this.pushPhase >= 0.32) {
              events.onPushStep();
            }
          }

          const pulse = this.pushPhase >= 0.25 && this.pushPhase <= 0.78
            ? 0.72 + 0.88 * Math.sin(((this.pushPhase - 0.25) / 0.53) * Math.PI)
            : 0.4;

          forwardSpeed = Math.min(
            SK8_PHYSICS_TUNING.maxSpeed,
            forwardSpeed + input.throttle * SK8_PHYSICS_TUNING.pushForce * pulse * dt
          );
        } else {
          this.isPushing = false;
          this.pushPhase = THREE.MathUtils.lerp(this.pushPhase, 0, dt * 8);

          if (input.throttle < -0.14) {
            forwardSpeed = Math.max(-7.5, forwardSpeed + input.throttle * SK8_PHYSICS_TUNING.brakeForce * dt);
          } else {
            // Долгий скейтерский накат (как на качественных подшипниках!)
            forwardSpeed *= Math.max(0, 1 - 0.14 * dt);
          }
        }

        const speedNorm = Math.min(1, Math.abs(forwardSpeed) / SK8_PHYSICS_TUNING.maxSpeed);
        const turnCurve = 1.25 - 0.62 * speedNorm;
        const turnRate = SK8_PHYSICS_TUNING.turnRate * turnCurve;
        if (Math.abs(input.steer) > 0.05) {
          this.yaw -= input.steer * turnRate * dt;
        }
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -input.steer * (0.24 + 0.18 * speedNorm), dt * 10);
      }

      if (input.crouch > 0.15) {
        this.shoulderPreWind = THREE.MathUtils.lerp(this.shoulderPreWind, -input.steer * 0.95, dt * 9);
      } else {
        this.shoulderPreWind = THREE.MathUtils.lerp(this.shoulderPreWind, 0, dt * 10);
      }
      this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, this.shoulderPreWind - input.steer * 0.22, dt * 10);

      lateralSpeed *= Math.max(0, 1 - (this.isPowersliding ? 4.5 : 10.5) * dt);

      const newForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const newRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      const cosSlope = Math.max(0.35, Math.cos(ground.slopePitch));
      this.vel.x = newForward.x * forwardSpeed * cosSlope + newRight.x * lateralSpeed;
      this.vel.z = newForward.z * forwardSpeed * cosSlope + newRight.z * lateralSpeed;

      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;

      const nextGround = this.raycastSurface(world, this.pos.x, this.pos.y, this.pos.z);

      const climbedVert = ground.slopePitch < -0.32 && forwardSpeed > 4.5 && (this.pos.y > 2.6 || nextGround.slopePitch > -0.1);
      if (climbedVert) {
        this.isGrounded = false;
        this.isVertAir = true;
        this.airElapsed = 0;
        this.vel.y = Math.abs(forwardSpeed) * 0.92;
        this.vel.x *= 0.18;
        this.vel.z *= 0.18;
      } else if (this.pos.y - nextGround.y > 0.34) {
        this.isGrounded = false;
        this.airElapsed = 0;
        this.vel.y = Math.max(0, -Math.sin(ground.slopePitch) * Math.abs(forwardSpeed) * 0.85);
      } else {
        this.pos.y = nextGround.y;
        this.vel.y = 0;

        let targetPitch = -nextGround.slopePitch;
        if (input.manual !== 'NONE') {
          this.manualBalance += (this.manualBalance * 1.2 + Math.sin(now * 0.005) * 0.25 + input.throttle * 1.6) * dt;
          this.manualBalance = THREE.MathUtils.clamp(this.manualBalance, -0.95, 0.95);
          const sign = input.manual === 'MANUAL' ? 1 : -1;
          targetPitch += sign * (0.24 + this.manualBalance * 0.08);
        } else {
          this.manualBalance = THREE.MathUtils.lerp(this.manualBalance, 0, dt * 10);
        }
        this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, targetPitch, dt * 14);
      }
    } else {
      // 3. Полет в воздухе (Pop Snap -> Flip/Grab -> Catch)
      this.isGrounded = false;
      this.isPushing = false;
      this.airElapsed += dt;
      this.airProgress = THREE.MathUtils.clamp(this.airElapsed / 0.72, 0.04, 0.98);

      // Затухание начального задира носа деки после щелчка тейлом
      this.popSnapPitch = THREE.MathUtils.lerp(this.popSnapPitch, 0, dt * 8.5);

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
        this.vel.y += SK8_PHYSICS_TUNING.gravity * dt;
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, 0, dt * 6);
      }

      if (this.isVertAir && this.vel.y < 0) {
        const pullBack = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        this.vel.x = THREE.MathUtils.lerp(this.vel.x, pullBack.x * 3.8, dt * 3.5);
        this.vel.z = THREE.MathUtils.lerp(this.vel.z, pullBack.z * 3.8, dt * 3.5);
      }

      this.pos.addScaledVector(this.vel, dt);

      if (Math.abs(input.steer) > 0.08) {
        const spinBoost = 1 + Math.abs(this.shoulderPreWind) * 0.35;
        const dSpin = -input.steer * SK8_PHYSICS_TUNING.bodySpinRate * spinBoost * dt;
        this.yaw += dSpin;
        this.bodyAirSpin += dSpin;
        this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, -input.steer * 0.35, dt * 10);
      } else {
        this.upperBodyYaw = THREE.MathUtils.lerp(this.upperBodyYaw, 0, dt * 8);
      }
      this.shoulderPreWind = THREE.MathUtils.lerp(this.shoulderPreWind, 0, dt * 6);

      if (this.pendingTrick && !this.isDarkCatch) {
        this.flipX += (this.targetFlipX - this.flipX) * Math.min(1, dt * 13.5);
        this.spinY += (this.targetSpinY - this.spinY) * Math.min(1, dt * 13.5);

        // Ловля доски ногами в воздухе (Catch) как только оборот завершен
        const flipRem = Math.abs(this.targetFlipX - this.flipX);
        const spinRem = Math.abs(this.targetSpinY - this.spinY);
        if (!this.isCaught && this.airProgress > 0.28 && flipRem < 0.16 && spinRem < 0.16) {
          this.flipX = this.targetFlipX;
          this.spinY = this.targetSpinY;
          this.isCaught = true;
          events.onCatch();
        }
      }

      this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, this.isVertAir ? (this.vel.y > 0 ? 0.55 : -0.55) : 0, dt * 6);

      if (this.vel.y < 1.2 && now > this.railCooldownUntil) {
        for (const r of rails) {
          const zMin = Math.min(r.zStart, r.zEnd);
          const zMax = Math.max(r.zStart, r.zEnd);
          if (this.pos.z >= zMin && this.pos.z <= zMax) {
            const t = r.zEnd === r.zStart ? 0 : (this.pos.z - r.zStart) / (r.zEnd - r.zStart);
            const railY = r.yStart + (r.yEnd - r.yStart) * t;
            if (Math.abs(this.pos.x - r.x) < SK8_PHYSICS_TUNING.grindAlignForce && Math.abs(this.pos.y - railY) < SK8_PHYSICS_TUNING.boardSlideAlignForce) {
              this.activeRail = r;
              this.grindBalance = 0;
              this.activeGrab = null;
              if (this.pendingTrick) {
                events.onLandTrick(this.pendingTrick.name, this.pendingTrick.points, true);
                this.pendingTrick = null;
              }
              if (this.isDarkCatch) {
                this.isDarkCatch = false;
                this.activeGrind = { name: 'BS Darkslide', points: 400, pitchX: 0, yawY: Math.PI / 2, rollZ: Math.PI };
              } else {
                this.activeGrind = this.selectGrind(input.steer, input.throttle);
              }
              events.onGrindStart(this.activeGrind.name, this.activeGrind.points);
              return;
            }
          }
        }
      }

      const landGround = this.raycastSurface(world, this.pos.x, this.pos.y, this.pos.z);
      if (this.pos.y <= landGround.y && this.vel.y <= 0) {
        const impactSpeed = Math.abs(this.vel.y);
        this.pos.y = landGround.y;
        this.isGrounded = true;
        this.airProgress = 0;
        this.popSnapPitch = 0;
        this.isCaught = false;
        this.landingCompress = Math.min(1, impactSpeed / 12.0);

        if (this.isVertAir && Math.abs(landGround.slopePitch) > 0.15) {
          this.yaw += Math.PI;
          const exitForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
          const rollOutSpeed = Math.min(SK8_PHYSICS_TUNING.maxSpeed, Math.max(6.5, impactSpeed * 0.9));
          this.vel.set(exitForward.x * rollOutSpeed, 0, exitForward.z * rollOutSpeed);
        } else {
          this.vel.y = 0;
        }
        this.isVertAir = false;

        if (this.isDarkCatch || this.activeGrab !== null) {
          events.onBail();
        } else if (this.pendingTrick) {
          const flipDiff = Math.abs(this.flipX - this.targetFlipX);
          const spinDiff = Math.abs(this.spinY - this.targetSpinY);
          if (flipDiff < 0.8 && spinDiff < 0.8) {
            const halfTurns = Math.round(this.bodyAirSpin / Math.PI);
            const snappedSpin = halfTurns * Math.PI;
            const snapDelta = snappedSpin - this.bodyAirSpin;
            this.yaw += snapDelta;
            this.upperBodyYaw = -snapDelta * 0.65;

            if (Math.abs(halfTurns) % 2 === 1) {
              this.switchStance = !this.switchStance;
            }
            const deg = Math.abs(halfTurns) * 180;
            const prefix = deg >= 180 ? `${deg} ` : '';
            const stancePrefix = this.switchStance && !this.pendingTrick.isNollie ? 'Switch ' : '';
            events.onLandTrick(
              `${stancePrefix}${prefix}${this.pendingTrick.name}`,
              this.pendingTrick.points + deg,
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
      } else if (this.pos.y < -15) {
        this.reset();
      }
    }

    if (this.pos.x < -21.2) { this.pos.x = -21.2; this.vel.x = Math.max(0, this.vel.x); }
    if (this.pos.x > 21.2) { this.pos.x = 21.2; this.vel.x = Math.min(0, this.vel.x); }
  }

  private selectGrind(steer: number, throttle: number): GrindPreset {
    if (throttle > 0.45) return GRIND_CATALOG[2];
    if (throttle < -0.45) return GRIND_CATALOG[1];
    if (steer < -0.45) return GRIND_CATALOG[3];
    if (steer > 0.45) return GRIND_CATALOG[4];
    return GRIND_CATALOG[Math.floor(Math.random() * GRIND_CATALOG.length)];
  }
}
