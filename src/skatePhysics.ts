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

  public isGrounded = true;
  public isPowersliding = false;
  public isWallriding = false;
  public wallSide = 0; // -1 слева, 1 справа
  public landingCompress = 0;
  public switchStance = false;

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
    this.boardYawOffset = 0;
    this.boardRoll = 0;
    this.boardPitch = 0;
    this.isGrounded = true;
    this.isPowersliding = false;
    this.isWallriding = false;
    this.wallSide = 0;
    this.landingCompress = 0;
    this.switchStance = false;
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
  }

  public triggerOllie(trick: TrickDefinition, popMultiplier: number) {
    if (this.activeRail) {
      this.railCooldownUntil = performance.now() + 420;
      this.activeRail = null;
    }
    this.isGrounded = false;
    this.isPowersliding = false;
    this.isWallriding = false;
    this.isDarkCatch = false;
    this.activeGrab = null;
    this.isGrabTweaked = false;
    this.pendingTrick = trick;
    this.flipX = 0;
    this.spinY = 0;
    this.targetFlipX = trick.flipX;
    this.targetSpinY = trick.spinY;
    this.bodyAirSpin = 0;

    const basePop = trick.isNollie ? SK8_PHYSICS_TUNING.frontFootForce : SK8_PHYSICS_TUNING.rearFootForce;
    this.vel.y = basePop * trick.popForce * popMultiplier;
  }

  public triggerAirLateFlip(lateTrick: TrickDefinition) {
    if (this.isGrounded || this.activeRail) return;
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

  // Кнопка ноги (LeftAndBottomButton): No Comply, Boneless, Footplant, Hippie Jump
  public triggerFootAction(
    steer: number,
    throttle: number,
    rails: RailSegment[],
    onAction: (trick: TrickDefinition) => void
  ) {
    if (this.activeRail) return;

    // 1. В воздухе рядом с трубой/гранью -> Footplant!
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

    // 2. На земле: выбираем между No Comply 180, Boneless, Fastplant и Hippie Jump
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
    const originY = y + 1.15;
    const ray = new RAPIER.Ray({ x, y: originY, z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRayAndGetNormal(ray, 4.0, true);
    if (!hit) return { y: 0.08, slopePitch: 0 };

    const surfaceY = originY - hit.timeOfImpact;
    const n = hit.normal;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const slopePitch = Math.asin(THREE.MathUtils.clamp(-(n.x * forward.x + n.z * forward.z), -0.85, 0.85));

    return { y: surfaceY + 0.08, slopePitch };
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
    }
  ) {
    const now = performance.now();
    this.landingCompress = Math.max(0, this.landingCompress - dt * 4.5);

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    // 1. Грайнд / Слайд
    if (this.activeRail) {
      const r = this.activeRail;
      const zMin = Math.min(r.zStart, r.zEnd);
      const zMax = Math.max(r.zStart, r.zEnd);

      if (this.pos.z < zMin || this.pos.z > zMax || Math.abs(input.steer) > 0.78) {
        const hopSide = Math.abs(input.steer) > 0.78 ? input.steer * 2.4 : 0;
        this.activeRail = null;
        this.railCooldownUntil = now + 420;
        this.vel.addScaledVector(right, hopSide);
        this.vel.y = 2.1;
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

      this.grindBalance += (input.steer * 1.4 - this.grindBalance * 0.8) * dt;
      this.boardRoll = this.grindBalance * 0.25;
      events.onGrindTick(Math.round(speedAlongRail * 0.5));
      return;
    }

    // 2. Езда по поверхности
    const ground = this.raycastSurface(world, this.pos.x, this.pos.y, this.pos.z);

    if (this.isGrounded && ground) {
      let forwardSpeed = this.vel.dot(forward);
      let lateralSpeed = this.vel.dot(right);

      forwardSpeed -= Math.sin(ground.slopePitch) * 16.5 * dt;

      if (Math.abs(ground.slopePitch) > 0.08 && input.crouch > 0.3 && Math.abs(forwardSpeed) > 2.5) {
        forwardSpeed += Math.sign(forwardSpeed || 1) * SK8_PHYSICS_TUNING.pumpForce * dt;
        events.onPump();
      }

      this.isPowersliding = Math.abs(forwardSpeed) > 6.5 && Math.abs(input.steer) > 0.72 && input.throttle < -0.25;

      if (this.isPowersliding) {
        forwardSpeed *= Math.max(0, 1 - SK8_PHYSICS_TUNING.powerslideForce * dt);
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, Math.sign(input.steer) * (Math.PI / 2), dt * 10);
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -Math.sign(input.steer) * 0.35, dt * 10);
      } else {
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, 0, dt * 12);

        if (input.throttle > 0.12) {
          forwardSpeed = Math.min(SK8_PHYSICS_TUNING.maxSpeed, forwardSpeed + input.throttle * SK8_PHYSICS_TUNING.pushForce * dt);
        } else if (input.throttle < -0.12) {
          forwardSpeed = Math.max(-7.5, forwardSpeed + input.throttle * SK8_PHYSICS_TUNING.brakeForce * dt);
        } else {
          forwardSpeed *= Math.max(0, 1 - SK8_PHYSICS_TUNING.frictionForce * dt);
        }

        const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 5.0);
        const turnRate = SK8_PHYSICS_TUNING.turnRate * (0.45 + 0.55 * speedFactor);
        if (Math.abs(input.steer) > 0.06) {
          this.yaw -= input.steer * turnRate * dt;
        }
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -input.steer * 0.28 * speedFactor, dt * 9);
      }

      lateralSpeed *= Math.max(0, 1 - 12.0 * dt);

      const newForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const newRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      this.vel.x = newForward.x * forwardSpeed + newRight.x * lateralSpeed;
      this.vel.z = newForward.z * forwardSpeed + newRight.z * lateralSpeed;

      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;

      const nextGround = this.raycastSurface(world, this.pos.x, this.pos.y, this.pos.z);
      if (this.pos.y - nextGround.y > 0.28) {
        this.isGrounded = false;
        this.vel.y = Math.sin(ground.slopePitch) * Math.abs(forwardSpeed) * SK8_PHYSICS_TUNING.speedConservationForce;
      } else {
        this.pos.y = nextGround.y;
        this.vel.y = 0;
        let targetPitch = nextGround.slopePitch;
        if (input.manual === 'MANUAL') targetPitch += 0.25;
        if (input.manual === 'NOSE_MANUAL') targetPitch -= 0.25;
        this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, targetPitch, dt * 12);
      }
    } else {
      // 3. Полет в воздухе + Wallride (WallForce)
      this.isGrounded = false;

      // Проверка Wallride по боковым стенам парка (|x| > 20.6) на скорости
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
          // Wallie при выходе со стены!
          this.isWallriding = false;
          this.vel.y = 6.8;
          this.vel.x -= this.wallSide * 3.2;
          events.onWallride(true);
        }
        this.vel.y += SK8_PHYSICS_TUNING.gravity * dt;
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, 0, dt * 6);
      }

      this.pos.addScaledVector(this.vel, dt);

      if (Math.abs(input.steer) > 0.08) {
        const dSpin = -input.steer * SK8_PHYSICS_TUNING.bodySpinRate * dt;
        this.yaw += dSpin;
        this.bodyAirSpin += dSpin;
      }

      if (this.pendingTrick && !this.isDarkCatch) {
        this.flipX += (this.targetFlipX - this.flipX) * Math.min(1, dt * 11.5);
        this.spinY += (this.targetSpinY - this.spinY) * Math.min(1, dt * 11.5);
      }

      this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, 0, dt * 6);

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
        this.isWallriding = false;
        this.landingCompress = Math.min(1, impactSpeed / 12.0);

        if (this.isDarkCatch || this.activeGrab !== null) {
          // Не отпустил граб до приземления -> Bail (как в оригинале!)
          events.onBail();
        } else if (this.pendingTrick) {
          const flipDiff = Math.abs(this.flipX - this.targetFlipX);
          const spinDiff = Math.abs(this.spinY - this.targetSpinY);
          if (flipDiff < 0.8 && spinDiff < 0.8) {
            const halfTurns = Math.round(this.bodyAirSpin / Math.PI);
            const snappedSpin = halfTurns * Math.PI;
            this.yaw += snappedSpin - this.bodyAirSpin;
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
        this.vel.y = 0;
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
