import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Слой №1 MotionGraph: передвижение по земле.
 * В обычной стойке (!snap.isSwitch): правая нога впереди (-Z), левая сзади (+Z) и толкается слева (-0.175).
 * В Switch (snap.isSwitch после 180°): левая нога впереди (-Z), правая сзади (+Z) и толкается справа (+0.175).
 * Обе стойки зеркально симметричны, бедра и колени НИКОГДА не перекрещиваются и всегда смотрят вперед по дороге!
 */
export function evaluateLocomotionPose(
  snap: SkaterSnapshot,
  elapsedSec: number,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const deckYaw = standEuler.y;
  const sw = snap.isGoofy === snap.isSwitch;
  const sideSign = sw ? -1 : 1; // +1 = левая сторона толкается / грудь влево; -1 = правая сторона толкается / грудь вправо

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
  const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

  const isIdleOnGround = !snap.isPushing && snap.speed < 0.85;
  if (isIdleOnGround) {
    if (sw) {
      footLWorld.set(0, 0.052, -0.215);
      footRWorld.set(0.21, 0.0, 0.04);
    } else {
      footLWorld.set(-0.21, 0.0, 0.04);
      footRWorld.set(0, 0.052, -0.215);
    }
  }

  if (snap.crouch > 0.18 && !snap.isPushing) {
    const anticFactor = Math.min(1, snap.crouch);
    const backShiftZ = snap.crouchBias > 0 ? 0.10 * anticFactor : -0.04 * anticFactor;
    const scoopShiftX = -snap.steer * 0.04 * anticFactor;
    if (sw) {
      footRWorld.z += backShiftZ;
      footRWorld.x += scoopShiftX;
      footLWorld.x -= scoopShiftX * 0.6;
    } else {
      footLWorld.z += backShiftZ;
      footLWorld.x += scoopShiftX;
      footRWorld.x -= scoopShiftX * 0.6;
    }
  }

  const speedNorm = Math.min(1, snap.speed / 17.0);
  const isKickturn = snap.speed < 1.35 && Math.abs(snap.steer) > 0.12 && !snap.isPushing;
  const isHardTurn = snap.speed >= 1.35 && Math.abs(snap.steer) > 0.15 && !snap.isPowersliding;

  const idleBreath = snap.speed < 0.4 ? Math.sin(elapsedSec * 2.2) * 0.015 : 0;
  const roadVib = snap.speed > 0.8 ? Math.sin(elapsedSec * (16 + speedNorm * 16)) * 0.006 * speedNorm : 0;
  const hardTurnDip = isHardTurn ? Math.pow(Math.abs(snap.steer), 1.3) * 0.085 : 0;
  const powerslideSquat = snap.isPowersliding ? 0.14 : 0;

  let pushCrouch = 0;
  let pushLeanFwd = 0;
  if (snap.isPushing) {
    const p = snap.pushPhase;
    let footZ = 0.18;
    let footY = 0.052;
    const isFootOnGround = p >= 0.24 && p <= 0.74;

    if (p < 0.24) {
      const t = p / 0.24;
      footZ = THREE.MathUtils.lerp(0.18, -0.30, t);
      footY = 0.052 + Math.sin(t * Math.PI) * 0.095;
    } else if (p <= 0.74) {
      const t = (p - 0.24) / 0.50;
      footZ = THREE.MathUtils.lerp(-0.30, 0.26, t);
      footY = 0.025;
    } else {
      const t = (p - 0.74) / 0.26;
      footZ = THREE.MathUtils.lerp(0.26, 0.18, t);
      footY = 0.025 + Math.sin(t * Math.PI) * 0.085;
    }

    pushCrouch = isFootOnGround ? Math.sin(((p - 0.24) / 0.50) * Math.PI) * 0.13 : 0.045;
    pushLeanFwd = 0.30 + pushCrouch * 0.90;

    if (sw) {
      footLWorld.copy(frontBolt);
      footRWorld.set(0.175, footY, footZ);
    } else {
      footLWorld.set(-0.175, footY, footZ);
      footRWorld.copy(frontBolt);
    }
  }

  const baseSquat = 0.105;
  const squat = Math.min(
    0.36,
    baseSquat + snap.crouch * 0.23 + snap.landingCompress * 0.25 + hardTurnDip + powerslideSquat + pushCrouch + idleBreath + roadVib
  );

  const standOffShift = (isIdleOnGround ? -0.105 : snap.isPushing ? -0.095 : 0) * sideSign;
  const lateralPelvisShift = standOffShift + (snap.isPowersliding
    ? -snap.steer * 0.16
    : snap.steer * (0.06 + speedNorm * 0.055));

  const pelvisPos = new THREE.Vector3(
    lateralPelvisShift,
    0.82 + deckPos.y - squat,
    snap.crouch * snap.crouchBias * 0.09 + (snap.isPushing ? -0.04 : 0)
  );

  const basePelvisYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : 1.18 * sideSign;
  const pelvisYaw = basePelvisYaw + deckYaw * 0.88 + snap.upperBodyYaw * 0.38;
  const pelvisRoll = snap.isPowersliding
    ? snap.steer * 0.34
    : -snap.steer * (0.18 + speedNorm * 0.16);

  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.38 + pushLeanFwd * 0.35,
    pelvisYaw,
    pelvisRoll
  );

  const kickturnLead = isKickturn ? -snap.steer * 0.42 : 0;
  const forwardLean = 0.14 + squat * 0.85 + pushLeanFwd + snap.landingCompress * 0.24 + (snap.isPowersliding ? 0.18 : 0);
  const spineOpenYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : -0.22 * sideSign;

  const spineRot = new THREE.Vector3(
    -forwardLean,
    spineOpenYaw + snap.upperBodyYaw * 0.72 + kickturnLead,
    snap.isPowersliding ? snap.steer * 0.24 : -snap.steer * (0.14 + speedNorm * 0.12)
  );

  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    -(pelvisYaw + spineOpenYaw) - snap.upperBodyYaw * 0.55 - kickturnLead * 0.6,
    -pelvisRoll * 0.35
  );

  const frontFootYaw = -0.52 * sideSign + deckYaw * 0.25;
  const backFootYaw = 0.12 * sideSign + deckYaw * 0.25;
  const footLYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : (sw ? frontFootYaw : backFootYaw);
  const footRYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : (sw ? backFootYaw : frontFootYaw);

  const cruiseWave = snap.speed > 0.5 ? Math.sin(elapsedSec * 5.2) * 0.07 : Math.sin(elapsedSec * 2.1) * 0.03;
  const armLRot = new THREE.Vector3(0.24 * sideSign + cruiseWave, Math.PI, 0.28);
  let elbowLX = -0.36;
  const armRRot = new THREE.Vector3(-0.28 * sideSign - cruiseWave, Math.PI, -0.28);
  let elbowRX = -0.46;

  if (snap.isPushing) {
    const swing = Math.cos(snap.pushPhase * Math.PI * 2) * sideSign;
    const leftPitch = -swing * 0.44;
    const rightPitch = swing * 0.44;
    armLRot.set(leftPitch, Math.PI, 0.28);
    elbowLX = leftPitch < 0 ? -0.45 + leftPitch * 0.35 : -0.16;
    armRRot.set(rightPitch, Math.PI, -0.28);
    elbowRX = rightPitch < 0 ? -0.45 + rightPitch * 0.35 : -0.16;
  } else if (snap.isPowersliding) {
    armLRot.set(0.22, Math.PI, 0.88 - snap.steer * 0.22);
    elbowLX = -0.35;
    armRRot.set(-0.22, Math.PI, -0.88 - snap.steer * 0.22);
    elbowRX = -0.35;
  } else if (snap.crouch > 0.15) {
    const charge = Math.min(1, snap.crouch);
    armLRot.set(-0.48 * charge, Math.PI, 0.22);
    elbowLX = -0.42;
    armRRot.set(-0.48 * charge, Math.PI, -0.22);
    elbowRX = -0.42;
  } else {
    const carveArm = snap.steer * (0.28 + speedNorm * 0.20);
    const landFlare = snap.landingCompress * 0.75;
    armLRot.z += carveArm + landFlare;
    armRRot.z += carveArm - landFlare;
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
