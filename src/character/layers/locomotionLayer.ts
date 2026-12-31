import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

export function evaluateLocomotionPose(
  snap: SkaterSnapshot,
  elapsedSec: number,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const sw = snap.isGoofy === snap.isSwitch;
  const sideSign = sw ? -1 : 1; // +1 Regular, -1 Goofy
  const deckYaw = standEuler.y;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
  const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

  // Фаза толчка (Push): передняя нога остаётся на передних болтах, задняя толкает асфальт
  if (snap.isPushing) {
    const p = snap.pushPhase;
    const strideZ = Math.cos(p * Math.PI * 2) * 0.44;
    const footLift = p < 0.28 ? Math.sin((p / 0.28) * Math.PI) * 0.11 : p > 0.78 ? Math.sin(((p - 0.78) / 0.22) * Math.PI) * 0.13 : 0;
    const pushFootTarget = new THREE.Vector3(0.24 * sideSign, 0.042 + footLift, strideZ);

    if (sw) footRWorld.copy(pushFootTarget);
    else footLWorld.copy(pushFootTarget);

    const pushSquat = p >= 0.28 && p <= 0.78 ? Math.sin(((p - 0.28) / 0.50) * Math.PI) * 0.09 : 0.03;
    const pelvisYaw = 0.26 * sideSign;
    const forwardLean = 0.30 + pushSquat * 0.55;
    const armSwing = Math.sin(p * Math.PI * 2) * 0.62;

    return {
      pelvisPos: new THREE.Vector3(0.05 * sideSign, 0.80 - pushSquat, 0),
      pelvisRot: new THREE.Vector3(0.08, pelvisYaw, 0.05 * sideSign),
      spineRot: new THREE.Vector3(-forwardLean, -0.14 * sideSign, 0),
      headRot: new THREE.Vector3(forwardLean * 0.75, -pelvisYaw * 0.85, 0),
      footLWorld,
      footRWorld,
      footLYaw: sw ? -0.12 : 0,
      footRYaw: sw ? 0 : -0.12,
      armLRot: new THREE.Vector3(sw ? -armSwing : armSwing, 0, -0.24),
      elbowLX: -0.52,
      armRRot: new THREE.Vector3(sw ? armSwing : -armSwing, 0, 0.24),
      elbowRX: -0.52
    };
  }

  // Езда, поворот (Carve), присед (Anticipation) и амортизация приземления
  const idleBreath = snap.speed < 0.4 ? Math.sin(elapsedSec * 2.2) * 0.008 : 0;
  const cruiseBob = snap.speed > 0.6 ? Math.sin(elapsedSec * (5.5 + snap.speed * 0.45)) * 0.012 : 0;
  const squat = 0.09 + snap.crouch * 0.22 + snap.landingCompress * 0.19 + Math.abs(snap.steer) * 0.035;

  // Скейтер стоит боком (~56°), но голова и плечи слегка развёрнуты по направлению движения!
  const pelvisYaw = 0.98 * sideSign + deckYaw * 0.85 + snap.upperBodyYaw * 0.22;
  const pelvisPos = new THREE.Vector3(
    snap.steer * 0.055,
    0.82 - squat + idleBreath + cruiseBob,
    snap.crouchBias * 0.06
  );

  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.45,
    pelvisYaw,
    snap.boardRoll * 0.55 - snap.steer * 0.10
  );

  const forwardLean = 0.16 + squat * 0.68;
  const spineRot = new THREE.Vector3(
    -forwardLean,
    -0.36 * sideSign + snap.upperBodyYaw * 0.68,
    -snap.steer * 0.14
  );

  const headRot = new THREE.Vector3(
    forwardLean * 0.75 - 0.04,
    -(pelvisYaw - 0.36 * sideSign) - snap.upperBodyYaw * 0.55,
    snap.steer * 0.08
  );

  const footLYaw = (sw ? -0.22 : -0.48) + deckYaw * 0.25;
  const footRYaw = (sw ? 0.48 : 0.22) + deckYaw * 0.25;

  const armLRot = new THREE.Vector3(0.24 * sideSign, 0, -0.28);
  const armRRot = new THREE.Vector3(-0.24 * sideSign, 0, 0.28);
  let elbowLX = -0.44;
  let elbowRX = -0.44;

  if (snap.isPowersliding) {
    armLRot.set(0.22, 0, -0.88);
    armRRot.set(-0.22, 0, 0.88);
    elbowLX = -0.32;
    elbowRX = -0.32;
  } else if (snap.crouch > 0.15) {
    const charge = snap.crouch;
    armLRot.set(0.48 * charge, 0, -0.24);
    armRRot.set(0.48 * charge, 0, 0.24);
    elbowLX = -0.48 - charge * 0.38;
    elbowRX = -0.48 - charge * 0.38;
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
