import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Слой №2 MotionGraph: полет и флипы (единая стойка: правая спереди, левая сзади, грудь и колени влево +1.22).
 */
export function evaluateAirTrickPose(
  snap: SkaterSnapshot,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const deckYaw = standEuler.y;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = (snap.isGoofy === snap.isSwitch) ? frontBolt.clone() : backBolt.clone();
  const footRWorld = (snap.isGoofy === snap.isSwitch) ? backBolt.clone() : frontBolt.clone();

  let airTuck = 0;
  if (snap.airProgress < 0.15) {
    airTuck = 0.08;
    footRWorld.y += 0.16;
    footLWorld.y -= 0.03;
  } else if (!snap.isCaught) {
    airTuck = Math.sin(Math.min(1, (snap.airProgress - 0.15) / 0.65) * Math.PI) * 0.28;
    const flipClearance = (Math.abs(snap.flipX) > 0.1 || Math.abs(snap.spinY) > 0.1) ? 0.12 : 0;
    footLWorld.y += airTuck * 0.52 + flipClearance;
    footRWorld.y += airTuck * 0.52 + flipClearance;
  } else {
    airTuck = Math.max(0.04, 0.10 - snap.catchPulse * 0.06);
  }

  const squat = Math.min(0.38, 0.11 + airTuck);
  const sideSign = (snap.isGoofy === snap.isSwitch) ? -1 : 1;
  const pelvisYaw = 1.22 * sideSign + deckYaw * 0.85 + snap.upperBodyYaw * 0.35;

  const pelvisPos = new THREE.Vector3(
    snap.steer * 0.06,
    0.81 + deckPos.y - squat * 0.65,
    0
  );

  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.32,
    pelvisYaw,
    -snap.steer * 0.18
  );

  const forwardLean = 0.18 + squat * 0.78;
  const spineRot = new THREE.Vector3(
    -forwardLean,
    -0.24 * sideSign + snap.upperBodyYaw * 0.68,
    -snap.steer * 0.14
  );

  const headRot = new THREE.Vector3(
    forwardLean * 0.78 - 0.05,
    -(pelvisYaw - 0.24 * sideSign) - snap.upperBodyYaw * 0.52,
    0
  );

  const footLYaw = -0.52 + deckYaw * 0.25;
  const footRYaw = 0.12 + deckYaw * 0.25;

  const popArc = Math.sin(Math.min(1, snap.airProgress / 0.55) * Math.PI);
  const armSpread = 0.56 + popArc * 0.44;
  const armFwd = -0.22 + popArc * 0.38;
  const armLRot = new THREE.Vector3(armFwd, Math.PI, armSpread);
  const armRRot = new THREE.Vector3(armFwd * 0.6, Math.PI, -armSpread);
  const elbowBend = -0.56 + popArc * 0.22;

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
    elbowLX: elbowBend,
    armRRot,
    elbowRX: elbowBend
  };
}
