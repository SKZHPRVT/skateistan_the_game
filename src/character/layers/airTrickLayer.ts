import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

/**
 * Слой №2 MotionGraph (Skate 3): Air & Flips (55 узлов полета, щелчка и ловли)
 * Pop Snap -> InAir -> InAirApex -> Catch -> Descent.
 */
export function evaluateAirTrickPose(
  snap: SkaterSnapshot,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const isGoofy = snap.isGoofy;
  const stanceSign = isGoofy ? -1 : 1;
  const deckYaw = standEuler.y;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = isGoofy ? backBolt.clone() : frontBolt.clone();
  const footRWorld = isGoofy ? frontBolt.clone() : backBolt.clone();

  let airTuck = 0;
  if (snap.airProgress < 0.15) {
    // Фаза щелчка (Pop Snap): передняя нога скребет вверх к ноузу, задняя щелкает тейлом
    airTuck = 0.08;
    if (isGoofy) {
      footRWorld.y += 0.16;
      footLWorld.y -= 0.03;
    } else {
      footLWorld.y += 0.16;
      footRWorld.y -= 0.03;
    }
  } else if (!snap.isCaught) {
    // Фаза полета (InAir / Apex): колени реально сгибаются и подтягивают ноги к груди!
    airTuck = Math.sin(Math.min(1, (snap.airProgress - 0.15) / 0.65) * Math.PI) * 0.28;
    const flipClearance = (Math.abs(snap.flipX) > 0.1 || Math.abs(snap.spinY) > 0.1) ? 0.12 : 0;
    footLWorld.y += airTuck * 0.52 + flipClearance;
    footRWorld.y += airTuck * 0.52 + flipClearance;
  } else {
    // Фаза ловли (Catch): ноги распрямляются и впечатывают деку в воздух
    airTuck = Math.max(0.04, 0.10 - snap.catchPulse * 0.06);
  }

  const squat = Math.min(0.38, 0.11 + airTuck);
  const pelvisYaw = stanceSign * 1.28 + deckYaw * 0.85 + snap.upperBodyYaw * 0.35;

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
    forwardLean,
    -stanceSign * 0.28 + snap.upperBodyYaw * 0.68,
    -snap.steer * 0.14
  );

  const headRot = new THREE.Vector3(
    -forwardLean * 0.72 + 0.06,
    -pelvisYaw + stanceSign * 0.28 - snap.upperBodyYaw * 0.52,
    0
  );

  const frontAngle = -stanceSign * 0.42 + deckYaw * 0.25;
  const backAngle = -stanceSign * 1.48 + deckYaw * 0.25;
  const footLYaw = isGoofy ? backAngle : frontAngle;
  const footRYaw = isGoofy ? frontAngle : backAngle;

  // Взмах рук при щелчке и стабилизация в полете
  const popFlare = snap.airProgress < 0.26 ? 0.42 : 0.18;
  const armLRot = new THREE.Vector3(0.20, 0, 0.54 + popFlare);
  const armRRot = new THREE.Vector3(-0.20, 0, -0.54 - popFlare);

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
    elbowLX: -0.44,
    armRRot,
    elbowRX: -0.44
  };
}
