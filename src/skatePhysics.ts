import * as THREE from 'three';
import { RailSegment } from './citySpot';
import { GRIND_CATALOG, GrindPreset, TrickDefinition } from './physicsConfig';
import { ManualType } from './flick';

export interface SkateInput {
  throttle: number; // -1..1 (левый стик Y)
  steer: number;    // -1..1 (левый стик X)
  crouch: number;   // 0..1  (правый стик присед)
  manual: ManualType;
}

export class SkatePhysicsEngine {
  public pos = new THREE.Vector3(0, 0.08, 14);
  public vel = new THREE.Vector3(0, 0, 0);
  public yaw = 0;               // Направление движения / корпуса
  public boardYawOffset = 0;    // Угол доски относительно корпуса (для пауэрслайда и флипов)
  public boardRoll = 0;         // Крен доски в повороте (карвинг)
  public boardPitch = 0;        // Тангаж (мануал / радиус / приземление)

  public isGrounded = true;
  public isPowersliding = false;
  public landingCompress = 0;   // Амортизация коленей при приземлении (0..1)
  public switchStance = false;  // Обычная или свитч-стойка после 180

  // Состояние трюка в воздухе
  public pendingTrick: TrickDefinition | null = null;
  public flipX = 0;
  public spinY = 0;
  public targetFlipX = 0;
  public targetSpinY = 0;
  public bodyAirSpin = 0;
  public isDarkCatch = false;

  // Состояние грайнда
  public activeRail: RailSegment | null = null;
  public activeGrind: GrindPreset = GRIND_CATALOG[0];
  public railCooldownUntil = 0;
  public grindBalance = 0;      // -1..1 баланс на трубе

  private readonly GRAVITY = -21.5;
  private readonly MAX_SPEED = 19.5;
  private readonly PUSH_ACCEL = 11.5;
  private readonly COAST_DRAG = 0.35; // Реальный долгий накат подшипников!

  public reset() {
    this.pos.set(0, 0.08, 14);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.boardYawOffset = 0;
    this.boardRoll = 0;
    this.boardPitch = 0;
    this.isGrounded = true;
    this.isPowersliding = false;
    this.landingCompress = 0;
    this.switchStance = false;
    this.pendingTrick = null;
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
    this.isDarkCatch = false;
    this.pendingTrick = trick;
    this.flipX = 0;
    this.spinY = 0;
    this.targetFlipX = trick.flipX;
    this.targetSpinY = trick.spinY;
    this.bodyAirSpin = 0;

    // Реальный щелчок тейлом вверх (сохраняем горизонтальную инерцию!)
    this.vel.y = 8.1 * trick.popForce * popMultiplier;
  }

  // Вычисление высоты поверхности (земля, тротуарные плазы, подиум со ступенями, квотерпайпы)
  public sampleGroundHeight(x: number, z: number): { y: number; slopePitch: number } {
    let groundY = 0.0;
    let slopePitch = 0.0;

    // Тротуарные плазы слева и справа (|x| > 8)
    if (Math.abs(x) >= 8.0) {
      groundY = 0.18;
    }

    // Подиум и бэнк на правой плазе (x: 9.5..18.5, z: -23..-7)
    if (x >= 9.5 && x <= 18.5) {
      if (z >= -13.4 && z <= -7.0) {
        const t = (-7.0 - z) / 6.4;
        groundY = 0.18 + t * 1.1;
        slopePitch = 0.17;
      } else if (z >= -23.0 && z < -13.4) {
        groundY = 1.28;
      } else if (z >= -26.8 && z < -23.0) {
        const stepProgress = (-23.0 - z) / 3.8;
        groundY = Math.max(0.18, 1.28 - stepProgress * 1.1);
        slopePitch = -0.26;
      }
    }

    // Квотерпайпы в торцах улицы (|x| <= 7.5)
    if (Math.abs(x) <= 7.5) {
      if (z <= -68.0 && z >= -71.2) {
        const dz = -68.0 - z;
        const angle = (dz / 3.2) * (Math.PI / 2);
        groundY = 3.2 - Math.cos(angle) * 3.2;
        slopePitch = angle;
      } else if (z >= 32.0 && z <= 35.2) {
        const dz = z - 32.0;
        const angle = (dz / 3.2) * (Math.PI / 2);
        groundY = 3.2 - Math.cos(angle) * 3.2;
        slopePitch = -angle;
      }
    }

    return { y: groundY + 0.08, slopePitch };
  }

  public step(
    dt: number,
    input: SkateInput,
    rails: RailSegment[],
    events: {
      onLandTrick: (name: string, pts: number, clean: boolean) => void;
      onBail: () => void;
      onGrindStart: (name: string, pts: number) => void;
      onGrindTick: (pts: number) => void;
      onPump: () => void;
    }
  ) {
    const now = performance.now();
    this.landingCompress = Math.max(0, this.landingCompress - dt * 4.5);

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    // --- 1. РЕЖИМ ГРАЙНДА / СЛАЙДА ---
    if (this.activeRail) {
      const r = this.activeRail;
      const zMin = Math.min(r.zStart, r.zEnd);
      const zMax = Math.max(r.zStart, r.zEnd);

      // Сход с трубы при выезде за край или резком толчке левого стика в сторону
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

      // Скольжение с реальной потерей скорости от трения металла и ускорением на наклоне
      const t = r.zEnd === r.zStart ? 0 : (this.pos.z - r.zStart) / (r.zEnd - r.zStart);
      const railY = r.yStart + (r.yEnd - r.yStart) * t;
      const slopeDeltaY = r.yEnd - r.yStart;
      const railLen = Math.max(0.1, Math.hypot(r.zEnd - r.zStart, slopeDeltaY));
      const slopeAccel = -(slopeDeltaY / railLen) * 14.0;

      const dirSign = this.vel.z <= 0 ? -1 : 1;
      let speedAlongRail = Math.max(2.8, Math.abs(this.vel.z) + (slopeAccel * dirSign - 1.1) * dt);

      this.pos.x = r.x;
      this.pos.y = railY + 0.08;
      this.pos.z += dirSign * speedAlongRail * dt;
      this.vel.set(0, 0, dirSign * speedAlongRail);

      // Баланс на трубе (левый стик стабилизирует)
      this.grindBalance += (input.steer * 1.4 - this.grindBalance * 0.8) * dt;
      this.boardRoll = this.grindBalance * 0.25;
      events.onGrindTick(Math.round(speedAlongRail * 0.5));
      return;
    }

    // --- 2. ДВИЖЕНИЕ ПО ЗЕМЛЕ (Инерция, накат, памп и пауэрслайд) ---
    const { y: groundY, slopePitch } = this.sampleGroundHeight(this.pos.x, this.pos.z);

    if (this.isGrounded) {
      let forwardSpeed = this.vel.dot(forward);
      let lateralSpeed = this.vel.dot(right);

      // Памп на склоне или квотерпайпе (присед + отпускание дает ускорение)
      if (Math.abs(slopePitch) > 0.08 && input.crouch > 0.3 && Math.abs(forwardSpeed) > 3.0) {
        forwardSpeed += Math.sign(forwardSpeed || 1) * 5.5 * dt;
        events.onPump();
      }

      // Пауэрслайд (боковой занос на скорости при резком руле + оттягивании вниз)
      this.isPowersliding = Math.abs(forwardSpeed) > 6.5 && Math.abs(input.steer) > 0.72 && input.throttle < -0.25;

      if (this.isPowersliding) {
        forwardSpeed *= Math.max(0, 1 - 3.6 * dt);
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, Math.sign(input.steer) * (Math.PI / 2), dt * 10);
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -Math.sign(input.steer) * 0.35, dt * 10);
      } else {
        this.boardYawOffset = THREE.MathUtils.lerp(this.boardYawOffset, 0, dt * 12);

        // Разгон и торможение от левого стика
        if (input.throttle > 0.12) {
          forwardSpeed = Math.min(this.MAX_SPEED, forwardSpeed + input.throttle * this.PUSH_ACCEL * dt);
        } else if (input.throttle < -0.12) {
          forwardSpeed = Math.max(-7.5, forwardSpeed + input.throttle * 15.0 * dt);
        } else {
          // Естественный долгий накат подшипников без резкой остановки!
          forwardSpeed *= Math.max(0, 1 - this.COAST_DRAG * dt);
        }

        // Карвинг (поворот с креном деки, зависящим от скорости)
        const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 5.0);
        const turnRate = 2.15 * (0.45 + 0.55 * speedFactor);
        if (Math.abs(input.steer) > 0.06) {
          this.yaw -= input.steer * turnRate * dt;
        }
        this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, -input.steer * 0.28 * speedFactor, dt * 9);
      }

      // Гашение бокового проскальзывания колес (сцепление уретана с асфальтом)
      lateralSpeed *= Math.max(0, 1 - 12.0 * dt);

      const newForward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const newRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      this.vel.x = newForward.x * forwardSpeed + newRight.x * lateralSpeed;
      this.vel.z = newForward.z * forwardSpeed + newRight.z * lateralSpeed;

      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;

      // Проверка отрыва от земли (съезд с подиума/ступеньки или вылет с квотерпайпа)
      const nextGround = this.sampleGroundHeight(this.pos.x, this.pos.z);
      if (this.pos.y - nextGround.y > 0.24) {
        this.isGrounded = false;
        this.vel.y = Math.sin(slopePitch) * Math.abs(forwardSpeed) * 0.65;
      } else {
        this.pos.y = nextGround.y;
        this.vel.y = 0;
        let targetPitch = nextGround.slopePitch;
        if (input.manual === 'MANUAL') targetPitch += 0.25;
        if (input.manual === 'NOSE_MANUAL') targetPitch -= 0.25;
        this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, targetPitch, dt * 12);
      }
    } else {
      // --- 3. ПОЛЕТ В ВОЗДУХЕ ---
      this.vel.y += this.GRAVITY * dt;
      this.pos.addScaledVector(this.vel, dt);

      // Вращение корпуса в воздухе (левый стик)
      if (Math.abs(input.steer) > 0.08) {
        const dSpin = -input.steer * 5.2 * dt;
        this.yaw += dSpin;
        this.bodyAirSpin += dSpin;
      }

      // Вращение доски под ногами (правый стик)
      if (this.pendingTrick && !this.isDarkCatch) {
        this.flipX += (this.targetFlipX - this.flipX) * Math.min(1, dt * 11.5);
        this.spinY += (this.targetSpinY - this.spinY) * Math.min(1, dt * 11.5);
      }

      this.boardRoll = THREE.MathUtils.lerp(this.boardRoll, 0, dt * 6);
      this.boardPitch = THREE.MathUtils.lerp(this.boardPitch, 0, dt * 6);

      // Примагничивание к рейлам и бордюрам при снижении
      if (this.vel.y < 1.2 && now > this.railCooldownUntil) {
        for (const r of rails) {
          const zMin = Math.min(r.zStart, r.zEnd);
          const zMax = Math.max(r.zStart, r.zEnd);
          if (this.pos.z >= zMin && this.pos.z <= zMax) {
            const t = r.zEnd === r.zStart ? 0 : (this.pos.z - r.zStart) / (r.zEnd - r.zStart);
            const railY = r.yStart + (r.yEnd - r.yStart) * t;
            if (Math.abs(this.pos.x - r.x) < 0.55 && Math.abs(this.pos.y - railY) < 0.36) {
              this.activeRail = r;
              this.grindBalance = 0;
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

      // Приземление на поверхность
      const landGround = this.sampleGroundHeight(this.pos.x, this.pos.z);
      if (this.pos.y <= landGround.y && this.vel.y <= 0) {
        const impactSpeed = Math.abs(this.vel.y);
        this.pos.y = landGround.y;
        this.isGrounded = true;
        this.landingCompress = Math.min(1, impactSpeed / 12.0);

        if (this.isDarkCatch) {
          events.onBail();
        } else if (this.pendingTrick) {
          const flipDiff = Math.abs(this.flipX - this.targetFlipX);
          const spinDiff = Math.abs(this.spinY - this.targetSpinY);
          if (flipDiff < 0.8 && spinDiff < 0.8) {
            // Доводка угла корпуса до ближайших 180 градусов (как в консольном движке)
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
        this.flipX = 0;
        this.spinY = 0;
        this.bodyAirSpin = 0;
        this.vel.y = 0;
      }
    }

    // Ограничение ширины улицы, чтобы не уехать в пустоту за здания
    if (this.pos.x < -22) { this.pos.x = -22; this.vel.x = Math.max(0, this.vel.x); }
    if (this.pos.x > 22) { this.pos.x = 22; this.vel.x = Math.min(0, this.vel.x); }
  }

  private selectGrind(steer: number, throttle: number): GrindPreset {
    if (throttle > 0.45) return GRIND_CATALOG[2]; // Nosegrind
    if (throttle < -0.45) return GRIND_CATALOG[1]; // 5-0 Grind
    if (steer < -0.45) return GRIND_CATALOG[3]; // BS Boardslide
    if (steer > 0.45) return GRIND_CATALOG[4]; // FS Lipslide
    return GRIND_CATALOG[Math.floor(Math.random() * GRIND_CATALOG.length)];
  }
}
