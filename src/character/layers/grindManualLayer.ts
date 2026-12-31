import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Эталонный MotionGraph для 36 FS/BS грайндов, слайдов и мануалов:
 * - На слайдах (Boardslide / Lipslide / Bluntslide) плечи остаются развёрнуты вдоль рейла,
 *   а скручивается только таз и доска.
 * - На Bluntslide / Noseblunt / Tailslide / Noseslide обе стопы сдвигаются на конец деки.
 */
export function evaluateGrindManualPose(
  snap: SkaterSnapshot,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const sw = snap.isGoofy === snap.isSwitch;
  const sideSign = sw ? -1 : 1;
  const deckYaw = standEuler.y;
  const isGrind = snap.state === 'GRINDING';

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
  const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

  let weightBiasZ = 0;
  let extraSquat = 0.04;
  const isCrossSlide = isGrind && Math.abs(snap.activeGrind.yawY) > 0.8;

  if (isGrind) {
    const px = snap.activeGrind.pitchX;
    const gName = snap.activeGrind.name;
    if (gName.includes('Blunt') && !gName.includes('Noseblunt')) {
      // Bluntslide: обе стопы на тейле
      const tailZone = new THREE.Vector3(0, 0.065, 0.27).applyEuler(standEuler).add(deckPos);
      footLWorld.copy(tailZone).add(new THREE.Vector3(-0.04, 0, -0.06).applyEuler(standEuler));
      footRWorld.copy(tailZone).add(new THREE.Vector3(0.04, 0, 0.05).applyEuler(standEuler));
      weightBiasZ = 0.14;
      extraSquat = 0.11;
    } else if (gName.includes('Noseblunt')) {
      // Noseblunt: обе стопы на ноузе
      const noseZone = new THREE.Vector3(0, 0.065, -0.27).applyEuler(standEuler).add(deckPos);
      footLWorld.copy(noseZone).add(new THREE.Vector3(-0.04, 0, -0.05).applyEuler(standEuler));
      footRWorld.copy(noseZone).add(new THREE.Vector3(0.04, 0, 0.06).applyEuler(standEuler));
      weightBiasZ = -0.14;
      extraSquat = 0.11;
    } else {
      if (px < -0.1) weightBiasZ = -0.095;
      else if (px > 0.1) weightBiasZ = 0.095;
      if (isCrossSlide) extraSquat = 0.085;
    }
  } else {
    weightBiasZ = snap.boardPitch > 0 ? 0.095 : -0.095;
    extraSquat = 0.055;
  }

  const balance = isGrind ? snap.grindBalance : snap.manualBalance;
  const squat = 0.115 + extraSquat + Math.abs(balance) * 0.045;

  // На слайдах таз следует за доской частично, а корпус компенсирует угол, глядя вдоль рейла!
  const pelvisYawFollow = isCrossSlide ? 0.45 : 0.88;
  const pelvisYaw = 1.22 * sideSign + deckYaw * pelvisYawFollow + snap.upperBodyYaw * 0.35;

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
  const counterShoulderYaw = isCrossSlide ? -deckYaw * 0.38 : 0;
  const spineRot = new THREE.Vector3(
    -forwardLean,
    -0.24 * sideSign + counterShoulderYaw + snap.upperBodyYaw * 0.65,
    -balance * 0.42
  );

  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    -(pelvisYaw - 0.24 * sideSign + counterShoulderYaw) - snap.upperBodyYaw * 0.5,
    balance * 0.22
  );

  const footLYaw = -0.52 * sideSign + deckYaw * 0.35;
  const footRYaw = 0.12 * sideSign + deckYaw * 0.35;

  const armSpread = isGrind ? 0.82 : 0.64;
  const armTilt = balance * 0.45;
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
