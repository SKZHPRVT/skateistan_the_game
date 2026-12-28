import * as THREE from 'three';
import { SkaterSnapshot } from '../core/types';
import { evaluateAirTrickPose } from './layers/airTrickLayer';
import { evaluateGrabOrOffboardPose } from './layers/grabOffboardLayer';
import { evaluateGrindManualPose } from './layers/grindManualLayer';
import { evaluateLocomotionPose } from './layers/locomotionLayer';

export interface SkaterPoseTargets {
  pelvisPos: THREE.Vector3;
  pelvisRot: THREE.Vector3;
  spineRot: THREE.Vector3;
  headRot: THREE.Vector3;
  footLWorld: THREE.Vector3;
  footRWorld: THREE.Vector3;
  footLYaw: number;
  footRYaw: number;
  armLRot: THREE.Vector3;
  elbowLX: number;
  armRRot: THREE.Vector3;
  elbowRX: number;
}

export function computeDeckTransform(snap: SkaterSnapshot) {
  const grabPose = snap.activeGrab?.grabPose;
  const tweakMult = snap.isGrabTweaked ? 1.25 : 1.0;

  if (snap.state === 'GRINDING') {
    return {
      pos: new THREE.Vector3(0, 0, 0),
      euler: new THREE.Euler(
        snap.activeGrind.pitchX,
        snap.activeGrind.yawY,
        snap.activeGrind.rollZ + snap.boardRoll,
        'YXZ'
      )
    };
  }

  const airLiftDeck = !snap.isGrounded ? Math.sin(snap.airProgress * Math.PI) * 0.19 : 0;
  const gPitch = grabPose ? grabPose.pitch * 0.55 * tweakMult : 0;
  const gRoll = grabPose ? grabPose.roll * 0.55 * tweakMult : 0;
  const gYaw = grabPose ? grabPose.yaw * 0.55 * tweakMult : 0;

  // В Three.js дека вытянута вдоль оси Z, поэтому Kickflip / Heelflip — это бочка по оси Z (snap.flipX -> rollZ),
  // с легким скейтерским наклоном ноуза во время крутки!
  const isFlipping = Math.abs(snap.flipX) > 0.05;
  const flipRocketPitch = isFlipping && !snap.isCaught ? Math.sin(snap.airProgress * Math.PI) * 0.22 : 0;

  return {
    pos: new THREE.Vector3(0, airLiftDeck + (grabPose ? 0.12 * tweakMult : 0), 0),
    euler: new THREE.Euler(
      snap.boardPitch + snap.popSnapPitch + flipRocketPitch + snap.airPitchSpin + gPitch,
      snap.spinY + snap.boardYawOffset + gYaw,
      snap.flipX + snap.boardRoll + gRoll,
      'YXZ'
    )
  };
}

/**
 * Центральный маршрутизатор MotionGraph (SkaterPresentationDB в Skate 3).
 * Делегирует расчет биомеханики в 4 специализированных слоя по состоянию персонажа.
 */
export function evaluateSkaterMotionGraph(snap: SkaterSnapshot, elapsedSec: number): SkaterPoseTargets {
  const deckTf = computeDeckTransform(snap);
  const standEuler = new THREE.Euler(
    deckTf.euler.x - snap.flipX,
    deckTf.euler.y - snap.spinY,
    deckTf.euler.z,
    'YXZ'
  );

  // 1. Off-Board (Walk / Run), Coffin или Air Grab + Tweak
  if (snap.isOffBoard || snap.state === 'COFFIN' || snap.activeGrab !== null) {
    return evaluateGrabOrOffboardPose(snap, elapsedSec, standEuler, deckTf.pos);
  }

  // 2. Grinds (33 FS/BS вариации) & Manuals
  if (snap.state === 'GRINDING' || snap.state === 'MANUALING') {
    return evaluateGrindManualPose(snap, standEuler, deckTf.pos);
  }

  // 3. Полет и флипы (Pop Snap -> InAir -> Catch)
  if (!snap.isGrounded) {
    return evaluateAirTrickPose(snap, standEuler, deckTf.pos);
  }

  // 4. Передвижение по земле (Idle, Cruise, LeftPush, RightPush, HardTurn, KickTurn, Powerslide, Landing)
  return evaluateLocomotionPose(snap, elapsedSec, standEuler, deckTf.pos);
}
