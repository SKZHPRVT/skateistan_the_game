import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

export function evaluateGrabOrOffboardPose(
  snap: SkaterSnapshot,
  elapsedSec: number,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  // Стойка на одной руке на коупинге квотерпайпа (Handplant / Invert / Sad Plant / Miller Flip)
  if (snap.state === 'HANDPLANT') {
    const isSadPlant = snap.handplantName === 'Sad Plant';
    const isInvert = snap.handplantName === 'Invert';
    const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
    const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

    const footLWorld = isSadPlant ? new THREE.Vector3(-0.34, 0.56, 0.12) : backBolt;
    const footRWorld = frontBolt;

    return {
      pelvisPos: new THREE.Vector3(0.06, 0.92, 0.04),
      pelvisRot: new THREE.Vector3(isInvert ? 0.24 : 0.12, 0.85, -0.18),
      spineRot: new THREE.Vector3(-0.22, -0.18, 0.14),
      headRot: new THREE.Vector3(-0.38, -0.45, 0),
      footLWorld,
      footRWorld,
      footLYaw: -0.35,
      footRYaw: 0.15,
      // Левая рука держит деку над головой
      armLRot: new THREE.Vector3(-1.05, 0, -0.25),
      elbowLX: -0.68,
      // Правая рука вытянута к коупингу квотерпайпа для упора
      armRRot: new THREE.Vector3(-2.65, 0, 0.12),
      elbowRX: -0.12
    };
  }

  if (snap.isOffBoard) {
    if (!snap.isGrounded) {
      return {
        pelvisPos: new THREE.Vector3(0, 0.74, 0),
        pelvisRot: new THREE.Vector3(0.14, 0, 0),
        spineRot: new THREE.Vector3(-0.24, 0.12, 0),
        headRot: new THREE.Vector3(0.18, -0.08, 0),
        footLWorld: new THREE.Vector3(-0.11, 0.24, -0.14),
        footRWorld: new THREE.Vector3(0.11, 0.18, 0.12),
        footLYaw: 0,
        footRYaw: 0,
        armLRot: new THREE.Vector3(-0.65, 0, -0.35),
        elbowLX: -0.75,
        armRRot: new THREE.Vector3(0.22, 0, 0.24),
        elbowRX: -0.35
      };
    }
    const swing = Math.sin(snap.walkPhase * Math.PI * 2);
    const lift = Math.abs(Math.cos(snap.walkPhase * Math.PI));
    const moving = snap.speed > 0.3;
    const bounce = moving ? lift * 0.036 : Math.sin(elapsedSec * 2.4) * 0.01;
    const stride = moving ? 0.31 : 0;

    return {
      pelvisPos: new THREE.Vector3(0, 0.81 - bounce, 0),
      pelvisRot: new THREE.Vector3(moving ? 0.08 : 0.02, -swing * 0.08, moving ? swing * 0.05 : 0),
      spineRot: new THREE.Vector3(moving ? -0.18 : -0.05, swing * 0.16, 0),
      headRot: new THREE.Vector3(moving ? 0.14 : 0.04, -swing * 0.10, 0),
      footLWorld: new THREE.Vector3(-0.105, 0.05 + (moving ? Math.max(0, swing) * 0.12 : 0), -swing * stride),
      footRWorld: new THREE.Vector3(0.105, 0.05 + (moving ? Math.max(0, -swing) * 0.12 : 0), swing * stride),
      footLYaw: 0,
      footRYaw: 0,
      armLRot: new THREE.Vector3(-swing * 0.55, 0, -0.22),
      elbowLX: moving ? -0.65 : -0.25,
      armRRot: new THREE.Vector3(0.10 + swing * 0.12, 0, 0.22),
      elbowRX: -0.22
    };
  }

  if (snap.state === 'COFFIN') {
    return {
      pelvisPos: new THREE.Vector3(0, 0.24, 0.04),
      pelvisRot: new THREE.Vector3(0, 0, 0),
      spineRot: new THREE.Vector3(0, 0, 0),
      headRot: new THREE.Vector3(0.35, 0, 0),
      footLWorld: new THREE.Vector3(-0.085, -0.52, -0.15),
      footRWorld: new THREE.Vector3(0.085, -0.52, -0.15),
      footLYaw: 0,
      footRYaw: 0,
      armLRot: new THREE.Vector3(0, 0, -0.14),
      elbowLX: -0.15,
      armRRot: new THREE.Vector3(0, 0, 0.14),
      elbowRX: -0.15
    };
  }

  const deckYaw = standEuler.y;
  const grabId = snap.activeGrab?.id ?? '';
  const grabPose = snap.activeGrab?.grabPose;
  const tweakMult = snap.isGrabTweaked ? 1.25 : 1.0;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = (snap.isGoofy === snap.isSwitch) ? frontBolt.clone() : backBolt.clone();
  const footRWorld = (snap.isGoofy === snap.isSwitch) ? backBolt.clone() : frontBolt.clone();

  if (grabId === 'GRAB_NO_FOOT_AIR') {
    footLWorld.set(-0.28, frontBolt.y - 0.14, -0.10);
    footRWorld.set(0.28, backBolt.y - 0.14, 0.12);
  } else if (grabId === 'GRAB_BENIHANA' || grabId === 'GRAB_CHRIST_AIR') {
    footLWorld.set(-0.26, footRWorld.y - 0.16, 0.36);
  } else if (grabId === 'GRAB_AIRWALK') {
    footLWorld.set(-0.18, frontBolt.y + 0.08, -0.34);
    footRWorld.set(0.18, backBolt.y - 0.12, 0.34);
  }

  const legTuck = (grabPose ? grabPose.legTuck : 0.25) * tweakMult;
  const squat = Math.min(0.38, 0.11 + legTuck);
  const sideSign = (snap.isGoofy === snap.isSwitch) ? -1 : 1;
  const pelvisYaw = 1.22 * sideSign + deckYaw * 0.85;

  const gPitch = grabPose ? grabPose.pitch * tweakMult : 0;
  const gRoll = grabPose ? grabPose.roll * tweakMult : 0;
  const armLift = grabPose ? grabPose.armLift * tweakMult : 0.75;

  const groundGrabDrop = snap.isGrounded ? 0.18 : 0;
  const pelvisPos = new THREE.Vector3(0, 0.82 + deckPos.y - squat + (snap.isGrounded ? 0 : legTuck * 0.58) - groundGrabDrop, 0);
  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.32 + (grabId === 'GRAB_METHOD' ? -0.26 : 0),
    pelvisYaw,
    gRoll * 0.35
  );

  const forwardLean = 0.24 + squat * 0.82 + gPitch * 0.34;
  const spineRot = new THREE.Vector3(-forwardLean, -0.24, gRoll * 0.38);
  const headRot = new THREE.Vector3(forwardLean * 0.78 - 0.05, -(pelvisYaw - 0.24 * sideSign), 0);

  const footLYaw = -0.52 + deckYaw * 0.25;
  const footRYaw = 0.12 + deckYaw * 0.25;

  const armLRot = new THREE.Vector3(0.15, 0, -0.35);
  const armRRot = new THREE.Vector3(-0.15, 0, 0.35);
  let elbowLX = -0.45;
  let elbowRX = -0.45;

  if (grabId === 'GRAB_CHRIST_AIR') {
    armLRot.set(0, 0, -1.48);
    armRRot.set(0, 0, 1.48);
    elbowLX = 0;
    elbowRX = 0;
  } else if (snap.grabSide === 'RT' || snap.grabSide === 'BOTH') {
    armRRot.set(-0.98, 0, 0.20);
    elbowRX = -0.74;
    armLRot.set(0.24, 0, -(0.78 + armLift * 0.65));
    elbowLX = -0.32;
  } else {
    armLRot.set(-0.98, 0, -0.20);
    elbowLX = -0.74;
    armRRot.set(0.24, 0, 0.78 + armLift * 0.65);
    elbowRX = -0.32;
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
