import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

export function evaluateLocomotionPose(
  snap: SkaterSnapshot,
  elapsedSec: number,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const deckYaw = standEuler.y;
  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = backBolt.clone();
  const footRWorld = frontBolt.clone();

  const isIdleOnGround = !snap.isPushing && snap.speed < 0.85;
  if (isIdleOnGround) {
    if (snap.isSwitch) {
      footLWorld.set(0, 0.052, 0.215);
      footRWorld.set(0.21, 0.0, -0.04);
    } else {
      footLWorld.set(-0.21, 0.0, 0.04);
      footRWorld.set(0, 0.052, -0.215);
    }
  }

  if (snap.crouch > 0.18 && !snap.isPushing) {
    const anticFactor = Math.min(1, snap.crouch);
    const backShiftZ = snap.crouchBias > 0 ? 0.10 * anticFactor : -0.04 * anticFactor;
    const scoopShiftX = -snap.steer * 0.04 * anticFactor;
    footLWorld.z += backShiftZ;
    footLWorld.x += scoopShiftX;
    footRWorld.x -= scoopShiftX * 0.6;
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

    if (snap.isSwitch) {
      footLWorld.copy(backBolt);
      footRWorld.set(0.175, footY, -footZ);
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

  // В покое и при толчке смещаем таз влево (-0.105 / -0.095), чтобы правое бедро было строго над скейтом, а левое — над дорогой!
  const swSide = snap.isSwitch ? -1 : 1;
  const standOffShift = (isIdleOnGround ? -0.105 : snap.isPushing ? -0.095 : 0) * swSide;
  const lateralPelvisShift = standOffShift + (snap.isPowersliding
    ? -snap.steer * 0.16
    : snap.steer * (0.06 + speedNorm * 0.055));

  const pelvisPos = new THREE.Vector3(
    lateralPelvisShift,
    0.82 + deckPos.y - squat,
    snap.crouch * snap.crouchBias * 0.09 + (snap.isPushing ? -0.04 : 0)
  );

  // При толчке и в покое таз и колени смотрят СТРОГО ВПЕРЕД НА ДОРОГУ (-Z -> 0.0 рад)!
  // При езде корпус в естественной боковой стойке (+1.18 рад влево -X)
  const basePelvisYaw = snap.isSwitch
    ? ((snap.isPushing || isIdleOnGround) ? Math.PI : Math.PI - 1.18)
    : ((snap.isPushing || isIdleOnGround) ? 0.0 : 1.18);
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
  const spineOpenYaw = (snap.isPushing || isIdleOnGround) ? 0.0 : (snap.isSwitch ? 0.22 : -0.22);

  const spineRot = new THREE.Vector3(
    -forwardLean,
    spineOpenYaw + snap.upperBodyYaw * 0.72 + kickturnLead,
    snap.isPowersliding ? snap.steer * 0.24 : -snap.steer * (0.14 + speedNorm * 0.12)
  );

  const headWorldYaw = snap.isSwitch ? Math.PI : 0;
  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    headWorldYaw - (pelvisYaw + spineOpenYaw) - snap.upperBodyYaw * 0.55 - kickturnLead * 0.6,
    -pelvisRoll * 0.35
  );

  const footLYaw = snap.isSwitch
    ? ((snap.isPushing || isIdleOnGround) ? Math.PI : Math.PI + 0.52 + deckYaw * 0.25)
    : ((snap.isPushing || isIdleOnGround) ? 0.0 : 0.12 + deckYaw * 0.25);
  const footRYaw = snap.isSwitch
    ? ((snap.isPushing || isIdleOnGround) ? Math.PI : Math.PI - 0.12 + deckYaw * 0.25)
    : ((snap.isPushing || isIdleOnGround) ? 0.0 : -0.52 + deckYaw * 0.25);

  const cruiseWave = snap.speed > 0.5 ? Math.sin(elapsedSec * 5.2) * 0.07 : Math.sin(elapsedSec * 2.1) * 0.03;
  const armLRot = new THREE.Vector3(0.24 + cruiseWave, Math.PI, 0.28);
  let elbowLX = -0.36;
  const armRRot = new THREE.Vector3(-0.28 - cruiseWave, Math.PI, -0.28);
  let elbowRX = -0.46;

  if (snap.isPushing) {
    const swing = Math.cos(snap.pushPhase * Math.PI * 2);
    const leftPitch = -swing * 0.44;
    const rightPitch = swing * 0.44;
    armLRot.set(leftPitch, Math.PI, 0.28);
    elbowLX = leftPitch < 0 ? -0.45 + leftPitch * 0.35 : -0.16;
    armRRot.set(rightPitch, Math.PI, -0.28);
    elbowRX = rightPitch < 0 ? -0.45 + rightPitch * 0.35 : -0.16;
  } else if (snap.isPowersliding) {
    armLRot.set(0.22, 0, -0.88 + snap.steer * 0.22);
    elbowLX = -0.35;
    armRRot.set(-0.22, 0, 0.88 + snap.steer * 0.22);
    elbowRX = -0.35;
  } else if (snap.crouch > 0.15) {
    const charge = Math.min(1, snap.crouch);
    armLRot.set(-0.48 * charge, 0, -0.22);
    elbowLX = -0.42;
    armRRot.set(-0.48 * charge, 0, 0.22);
    elbowRX = -0.42;
  } else {
    const carveArm = snap.steer * (0.28 + speedNorm * 0.20);
    const landFlare = snap.landingCompress * 0.75;
    armLRot.z -= carveArm + landFlare;
    armRRot.z -= carveArm - landFlare;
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
