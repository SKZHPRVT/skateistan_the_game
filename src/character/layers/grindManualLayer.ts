import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Слой №3 MotionGraph (Skate 3): Grinds & Manuals (26 узлов)
 * Учитывает смещение веса вперед (Nosegrind / Crooked / Noseslide / Nose Manual)
 * или назад (5-0 / Smith / Feeble / Tailslide / Bluntslide / Manual) и живой баланс.
 */
export function evaluateGrindManualPose(
  snap: SkaterSnapshot,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const isGoofy = snap.isGoofy !== snap.isSwitch;
  const stanceSign = isGoofy ? -1 : 1;
  const deckYaw = standEuler.y;
  const isGrind = snap.state === 'GRINDING';

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = isGoofy ? backBolt.clone() : frontBolt.clone();
  const footRWorld = isGoofy ? frontBolt.clone() : backBolt.clone();

  // Определяем продольное смещение центра тяжести (на ноуз или на тейл)
  let weightBiasZ = 0;
  let extraSquat = 0.04;
  if (isGrind) {
    const px = snap.activeGrind.pitchX;
    if (px < -0.1) weightBiasZ = -0.095; // Nosegrind / Crooked / Overcrook / Noseslide / Noseblunt
    else if (px > 0.1) weightBiasZ = 0.095; // 5-0 / Smith / Feeble / Tailslide / Bluntslide
    if (Math.abs(snap.activeGrind.yawY) > 0.8) extraSquat = 0.085; // Глубокий упор на Boardslide / Lipslide
  } else {
    // Manual / Nose Manual
    weightBiasZ = snap.boardPitch > 0 ? 0.09 : -0.09;
    extraSquat = 0.055;
  }

  const balance = isGrind ? snap.grindBalance : snap.manualBalance;
  const squat = 0.115 + extraSquat + Math.abs(balance) * 0.04;

  const pelvisYaw = stanceSign * 1.28 + deckYaw * 0.92 + snap.upperBodyYaw * 0.35;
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
    -stanceSign * 0.26 + snap.upperBodyYaw * 0.65,
    -balance * 0.42
  );

  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    -pelvisYaw + stanceSign * 0.26 - snap.upperBodyYaw * 0.5,
    balance * 0.22
  );

  const frontAngle = -stanceSign * 0.62 + deckYaw * 0.35;
  const backAngle = -stanceSign * 0.08 + deckYaw * 0.35;
  const footLYaw = isGoofy ? backAngle : frontAngle;
  const footRYaw = isGoofy ? frontAngle : backAngle;

  // Активная балансировка руками или хват деки при GrindGrab (T_BluntGrindGrab)
  const armSpread = isGrind ? 0.88 : 0.74;
  const armTilt = balance * 0.48;
  const armLRot = new THREE.Vector3(0.18, 0, armSpread + armTilt);
  const armRRot = new THREE.Vector3(-0.18, 0, -armSpread + armTilt);
  let elbowLX = -0.36;
  let elbowRX = -0.36;

  if (isGrind && snap.activeGrab) {
    if (snap.grabSide === 'RT' || snap.grabSide === 'BOTH') {
      armRRot.set(-0.92, 0, -0.22);
      elbowRX = -0.72;
      armLRot.set(0.24, 0, 1.05);
    } else {
      armLRot.set(-0.92, 0, 0.22);
      elbowLX = -0.72;
      armRRot.set(0.24, 0, -1.05);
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
