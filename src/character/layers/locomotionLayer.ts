import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Слой №1 MotionGraph (Skate 3): Locomotion (49 узлов передвижения по земле)
 * Idle, Cruise, LeftPush, RightPush, PushFromFakie, HardTurn, KickTurn,
 * FakieTurn, LeftSlide/RightSlide (Powerslide), Brake, AutoPump, Revert.
 */
export function evaluateLocomotionPose(
  snap: SkaterSnapshot,
  elapsedSec: number,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const isGoofy = snap.isGoofy !== snap.isSwitch;
  const stanceSign = isGoofy ? 1 : -1;
  const deckYaw = standEuler.y;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  // Единая стойка Goofy: правая нога на переднем болте по центру деки, левая сзади / на дороге
  const footLWorld = backBolt.clone();
  const footRWorld = frontBolt.clone();

  const isIdleOnGround = !snap.isPushing && snap.speed < 0.35 && snap.crouch < 0.15;
  if (isIdleOnGround) {
    // Левая нога на дороге слева (-0.185), правая строго по центру деки на передних болтах (0, 0.052, -0.215)
    footLWorld.set(-0.185, 0.025, 0.06);
    footRWorld.set(0, 0.052, -0.215);
  }

  // T_Antic_Ollie / T_Antic_PopShuv (Skate 3): смещение стоп на край деки при подготовке к флипу/шовиту
  if (snap.crouch > 0.18 && !snap.isPushing) {
    const anticFactor = Math.min(1, snap.crouch);
    const backShiftZ = snap.crouchBias > 0 ? 0.11 * anticFactor : -0.04 * anticFactor; // на край тейла при Ollie, ближе к болтам при Nollie
    const scoopShiftX = -snap.steer * 0.045 * anticFactor;
    if (isGoofy) {
      footLWorld.z += backShiftZ;
      footLWorld.x += scoopShiftX;
      footRWorld.x -= scoopShiftX * 0.7;
    } else {
      footRWorld.z += backShiftZ;
      footRWorld.x += scoopShiftX;
      footLWorld.x -= scoopShiftX * 0.7;
    }
  }

  const speedNorm = Math.min(1, snap.speed / 17.0);
  const isKickturn = snap.speed < 1.35 && Math.abs(snap.steer) > 0.12 && !snap.isPushing;
  const isHardTurn = snap.speed >= 1.35 && Math.abs(snap.steer) > 0.15 && !snap.isPowersliding;
  const isBraking = !snap.isPushing && snap.speed > 0.5 && snap.crouch === 0 && snap.boardPitch < -0.02 && snap.vel.z > 0.1 && false; // резерв под FootBrake

  // Базовая микро-динамика (Idle / Cruise)
  const idleBreath = snap.speed < 0.4 ? Math.sin(elapsedSec * 2.2) * 0.015 : 0;
  const roadVib = snap.speed > 0.8 ? Math.sin(elapsedSec * (16 + speedNorm * 16)) * 0.006 * speedNorm : 0;
  const hardTurnDip = isHardTurn ? Math.pow(Math.abs(snap.steer), 1.3) * 0.085 : 0;
  const powerslideSquat = snap.isPowersliding ? 0.14 : 0;

  // 1. Цикл толчка: LeftPush (Goofy) / RightPush (Regular) / PushFromFakie (Switch)
  let pushCrouch = 0;
  let pushPelvisTurn = 0;
  let pushLeanFwd = 0;
  if (snap.isPushing) {
    const p = snap.pushPhase; // 0..1
    let footZ = 0.21;
    let footY = 0.052;
    const isFootOnGround = p >= 0.26 && p <= 0.74;

    if (p < 0.24) {
      // Фаза 1: вынос ноги вперед (-0.34) с высоким подъемом колена вперед
      const t = p / 0.24;
      footZ = THREE.MathUtils.lerp(0.18, -0.34, t);
      footY = 0.052 + Math.sin(t * Math.PI) * 0.095;
    } else if (p <= 0.74) {
      // Фаза 2: прокат стопы спереди (-0.34) назад (+0.24) — колени смотрят строго вперед (-Z)!
      const t = (p - 0.24) / 0.50;
      footZ = THREE.MathUtils.lerp(-0.34, 0.24, t);
      footY = 0.025;
    } else {
      // Фаза 3: возврат стопы с (+0.24) на тейл (+0.18)
      const t = (p - 0.74) / 0.26;
      footZ = THREE.MathUtils.lerp(0.24, 0.18, t);
      footY = 0.025 + Math.sin(t * Math.PI) * 0.085;
    }

    pushCrouch = isFootOnGround ? Math.sin(((p - 0.24) / 0.50) * Math.PI) * 0.135 : 0.045;
    pushPelvisTurn = 0;
    pushLeanFwd = 0.32 + pushCrouch * 0.95;

    // Левая нога толкается вплотную вдоль края деки (-0.155), без широкого шага наружу
    footLWorld.set(-0.155, footY, footZ);
    // В Regular правая опорная нога ставится на передний болт по центру деки
    if (!isGoofy) {
      footRWorld.copy(frontBolt);
    }
  }

  // 2. Позиция таза (Pelvis): Regular -> грудь направо (-1.22 рад), Goofy -> грудь налево (+1.22 рад)
  // При толчке (isPushing) таз и грудь разворачиваются ЛИЦОМ ВПЕРЕД (-0.28 / +0.28 рад к -Z)!
  const baseSquat = 0.105;
  const squat = Math.min(
    0.36,
    baseSquat + snap.crouch * 0.23 + snap.landingCompress * 0.25 + hardTurnDip + powerslideSquat + pushCrouch + idleBreath + roadVib
  );

  // В покое и при толчке смещаем таз влево (-0.095 / -0.085), чтобы правое бедро было строго над скейтом, а левое над дорогой!
  const standOffShift = isIdleOnGround ? -0.095 : snap.isPushing ? -0.085 : 0;
  const lateralPelvisShift = standOffShift + (snap.isPowersliding
    ? -snap.steer * 0.16
    : snap.steer * (0.06 + speedNorm * 0.055));

  const pelvisPos = new THREE.Vector3(
    lateralPelvisShift,
    0.82 + deckPos.y - squat,
    snap.crouch * snap.crouchBias * 0.09 + (snap.isPushing ? -0.04 : 0)
  );

  const basePelvisYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : stanceSign * 1.15;
  const pelvisYaw = basePelvisYaw + deckYaw * 0.88 + snap.upperBodyYaw * 0.38;
  const pelvisRoll = snap.isPowersliding
    ? snap.steer * 0.34
    : -snap.steer * (0.18 + speedNorm * 0.16);

  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.38 + pushLeanFwd * 0.35,
    pelvisYaw,
    pelvisRoll
  );

  // 3. Торс (Spine) и Голова (Head) — плечи чуть открыты по ходу движения, взгляд строго вперед (-Z)!
  const kickturnLead = isKickturn ? -snap.steer * 0.42 : 0;
  const forwardLean = 0.14 + squat * 0.85 + pushLeanFwd + snap.landingCompress * 0.24 + (snap.isPowersliding ? 0.18 : 0);
  const spineOpenYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : -stanceSign * 0.26;

  const spineRot = new THREE.Vector3(
    -forwardLean,
    spineOpenYaw + snap.upperBodyYaw * 0.72 + kickturnLead,
    snap.isPowersliding ? snap.steer * 0.24 : -snap.steer * (0.14 + speedNorm * 0.12)
  );

  // Голова компенсирует суммарный поворот таза и торса, чтобы смотреть точно вперед по траектории!
  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    -(pelvisYaw + spineOpenYaw) - snap.upperBodyYaw * 0.55 - kickturnLead * 0.6,
    -pelvisRoll * 0.35
  );

  // 4. Углы стоп на деке
  const frontAngle = -stanceSign * 0.62 + deckYaw * 0.25;
  const backAngle = -stanceSign * 0.08 + deckYaw * 0.25;
  const footLYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : backAngle;
  const footRYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : frontAngle;

  // 5. Руки развернуты на 180° в обоих режимах (покой/езда и разгон) и отведены наружу от корпуса
  const cruiseWave = snap.speed > 0.5 ? Math.sin(elapsedSec * 5.2) * 0.08 : Math.sin(elapsedSec * 2.1) * 0.04;
  const armLRot = new THREE.Vector3(0.14 + cruiseWave, Math.PI, 0.34);
  let elbowLX = -0.34;
  const armRRot = new THREE.Vector3(-0.14 - cruiseWave, Math.PI, -0.34);
  let elbowRX = -0.34;

  if (snap.isPushing) {
    const swing = Math.cos(snap.pushPhase * Math.PI * 2);
    const leftPitch = swing * 0.46;
    const rightPitch = -swing * 0.46;
    armLRot.set(leftPitch, Math.PI, 0.34);
    elbowLX = leftPitch > 0 ? -0.44 - leftPitch * 0.35 : -0.16;
    armRRot.set(rightPitch, Math.PI, -0.34);
    elbowRX = rightPitch > 0 ? -0.44 - rightPitch * 0.35 : -0.16;
  } else if (snap.isPowersliding) {
    armLRot.set(0.28, 0, 1.05 + snap.steer * 0.25);
    elbowLX = -0.38;
    armRRot.set(-0.28, 0, -1.05 + snap.steer * 0.25);
    elbowRX = -0.38;
  } else if (snap.crouch > 0.15) {
    // Глубокая подготовка к прыжку: руки опускаются вперед к коленям, готовясь к взмаху вверх!
    const charge = Math.min(1, snap.crouch);
    armLRot.set(-0.55 * charge, 0, 0.22);
    elbowLX = -0.45;
    armRRot.set(-0.55 * charge, 0, -0.22);
    elbowRX = -0.45;
  } else {
    // Активный баланс руками в поворотах и при приземлении
    const carveArm = snap.steer * (0.34 + speedNorm * 0.24);
    const landFlare = snap.landingCompress * 0.95;
    armLRot.z += carveArm + landFlare;
    armRRot.z += carveArm - landFlare;
    armLRot.x += snap.steer * 0.28 + snap.landingCompress * 0.35;
    armRRot.x -= snap.steer * 0.28 - snap.landingCompress * 0.35;
  }

  return {
    pelvisPos,
    pelvisRot,
    spineRot,
    headRot,
    footLWorld,
    footRWorld,
    footLYaw,
    footRYaw,
    armLRot,
    elbowLX,
    armRRot,
    elbowRX
  };
}
