import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Слой №3 MotionGraph: Grinds & Manuals (единая левосторонняя стойка +1.22).
 */
export function evaluateGrindManualPose(
  snap: SkaterSnapshot,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const deckYaw = standEuler.y;
  const isGrind = snap.state === 'GRINDING';

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = (snap.isGoofy === snap.isSwitch) ? frontBolt.clone() : backBolt.clone();
  const footRWorld = (snap.isGoofy === snap.isSwitch) ? backBolt.clone() : frontBolt.clone();

  let weightBiasZ = 0;
  let extraSquat = 0.04;
  if (isGrind) {
    const px = snap.activeGrind.pitchX;
    if (px < -0.1) weightBiasZ = -0.095;
    else if (px > 0.1) weightBiasZ = 0.095;
    if (Math.abs(snap.activeGrind.yawY) > 0.8) extraSquat = 0.085;
  } else {
    weightBiasZ = snap.boardPitch > 0 ? 0.09 : -0.09;
    extraSquat = 0.055;
  }

  const balance = isGrind ? snap.grindBalance : snap.manualBalance;
  const squat = 0.115 + extraSquat + Math.abs(balance) * 0.04;

  const sideSign = (snap.isGoofy === snap.isSwitch) ? -1 : 1;
  const pelvisYaw = 1.22 * sideSign + deckYaw * 0.92 + snap.upperBodyYaw * 0.35;
  const pelvisPos = new THREE.Vector3(
    balance * 0.08,
    0.82 + deckPos.y - squat,
    weightBiasZ
  );

  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.42,
    pelvisYaw,
    -balance * 0.28
  );

  const forwardLean = 0.18 + squat * 0.85;
  const spineRot = new THREE.Vector3(
    -forwardLean,
    -0.24 * sideSign + snap.upperBodyYaw * 0.65,
    -balance * 0.42
  );

  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    -(pelvisYaw - 0.24 * sideSign) - snap.upperBodyYaw * 0.5,
    balance * 0.22
  );

  const footLYaw = -0.52 + deckYaw * 0.35;
  const footRYaw = 0.12 + deckYaw * 0.35;

  const armSpread = isGrind ? 0.78 : 0.64;
  const armTilt = balance * 0.42;
  const armLRot = new THREE.Vector3(0.18, Math.PI, armSpread + armTilt);
  const armRRot = new THREE.Vector3(-0.18, Math.PI, -(armSpread + armTilt));
  let elbowLX = -0.36;
  let elbowRX = -0.36;

  if (isGrind && snap.activeGrab) {
    if (snap.grabSide === 'RT' || snap.grabSide === 'BOTH') {
      armRRot.set(-0.92, 0, 0.22);
      elbowRX = -0.72;
      armLRot.set(0.24, 0, -0.95);
    } else {
      armLRot.set(-0.92, 0, -0.22);
      elbowLX = -0.72;
      armRRot.set(0.24, 0, 0.95);
    }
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
