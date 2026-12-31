import * as THREE from 'three';
import { SkaterSnapshot } from '../../core/types';
import { SkaterPoseTargets } from '../skaterMotionGraph';

export function evaluateGrabOrOffboardPose(
  snap: SkaterSnapshot,
  elapsedSec: number,
  standEuler: THREE.Euler,
  deckPos: THREE.Vector3
): SkaterPoseTargets {
  const sw = snap.isGoofy === snap.isSwitch;
  const sideSign = sw ? -1 : 1;

  // 1. Эталонный Handplant / Invert / Sad Plant / Eggplant / Miller Flip (RB на коупинге квотера)
  // Корпус перевернут вверх ногами (root.rotation.x = Math.PI):
  // в локальных координатах root ось +Y смотрит вниз к трубе коупинга, а -Y — вверх в небо!
  if (snap.state === 'HANDPLANT') {
    const isSadPlant = snap.handplantName === 'Sad Plant';
    const isInvert = snap.handplantName === 'Invert';
    const isEggplant = snap.handplantName === 'Eggplant';

    // Доска находится вверху над скейтером (deckPos.y = -1.45 в локальных координатах перевернутого root)
    const frontBolt = new THREE.Vector3(0, -0.05, -0.215).applyEuler(standEuler).add(deckPos);
    const backBolt = new THREE.Vector3(0, -0.05, 0.215).applyEuler(standEuler).add(deckPos);

    const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
    const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

    if (isSadPlant) {
      // Одна нога вытянута вбок от доски
      if (sw) footLWorld.set(-0.38, deckPos.y + 0.18, -0.10);
      else footRWorld.set(0.38, deckPos.y + 0.18, -0.10);
    }

    return {
      // Таз на высоте ~0.82м над коупингом (в перевернутом root это y = -0.82)
      pelvisPos: new THREE.Vector3(0.05 * sideSign, -0.82, 0.04),
      pelvisRot: new THREE.Vector3(isInvert ? -0.28 : -0.14, 0.85 * sideSign, 0.16 * sideSign),
      spineRot: new THREE.Vector3(0.18, -0.18 * sideSign, -0.12 * sideSign),
      headRot: new THREE.Vector3(0.42, -0.35 * sideSign, 0),
      footLWorld,
      footRWorld,
      footLYaw: -0.35 * sideSign,
      footRYaw: 0.15 * sideSign,
      // Опорная рука вытянута строго вниз (в локальном +Y) к трубе коупинга, вторая держит край деки вверху!
      armLRot: isEggplant ? new THREE.Vector3(0.08, 0, -0.14) : new THREE.Vector3(-2.75, 0, -0.32),
      elbowLX: isEggplant ? -0.12 : -0.62,
      armRRot: isEggplant ? new THREE.Vector3(-2.75, 0, 0.32) : new THREE.Vector3(0.08, 0, 0.14),
      elbowRX: isEggplant ? -0.62 : -0.12
    };
  }

  // 2. Режим пешком (Off-Board)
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

  // 3. Эталонный Coffin (LT + RT): скейтер лежит спиной на деке, ноги вытянуты над ноузом, руки скрещены на груди
  if (snap.state === 'COFFIN') {
    return {
      pelvisPos: new THREE.Vector3(0, 0.16, 0.06),
      pelvisRot: new THREE.Vector3(-Math.PI / 2 + 0.12, 0, 0),
      spineRot: new THREE.Vector3(0.14, 0, 0),
      headRot: new THREE.Vector3(0.55, 0, 0),
      footLWorld: new THREE.Vector3(-0.085, 0.18, -0.44),
      footRWorld: new THREE.Vector3(0.085, 0.18, -0.44),
      footLYaw: 0,
      footRYaw: 0,
      armLRot: new THREE.Vector3(-0.85, 0.45, 0.42),
      elbowLX: -1.35,
      armRRot: new THREE.Vector3(-0.85, -0.45, -0.42),
      elbowRX: -1.35
    };
  }

  // 4. Все воздушные и наземные грэбы (Indy, Melon, Method, Benihana, Airwalk, Rocket, Christ Air, Nosebone, Tailbone, Stiffy, Seatbelt, Crail)
  const deckYaw = standEuler.y;
  const grabId = snap.activeGrab?.id ?? '';
  const grabPose = snap.activeGrab?.grabPose;
  const tweakMult = snap.isGrabTweaked ? 1.25 : 1.0;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
  const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

  if (grabId === 'T_1FtAir') {
    if (sw) footRWorld.set(0.36, backBolt.y - 0.08, 0.16);
    else footLWorld.set(-0.36, backBolt.y - 0.08, 0.16);
  } else if (grabId === 'GRAB_NO_FOOT_AIR') {
    footLWorld.set(-0.34, frontBolt.y - 0.10, -0.10);
    footRWorld.set(0.34, backBolt.y - 0.10, 0.12);
  } else if (grabId === 'GRAB_BENIHANA') {
    if (sw) footRWorld.set(0.28, frontBolt.y - 0.18, 0.38);
    else footLWorld.set(-0.28, frontBolt.y - 0.18, 0.38);
  } else if (grabId === 'GRAB_CHRIST_AIR') {
    footLWorld.set(-0.24, footRWorld.y - 0.14, 0.32);
  } else if (grabId === 'GRAB_AIRWALK') {
    if (sw) {
      footLWorld.set(-0.14, frontBolt.y + 0.10, -0.38);
      footRWorld.set(0.14, backBolt.y - 0.14, 0.38);
    } else {
      footRWorld.set(0.14, frontBolt.y + 0.10, -0.38);
      footLWorld.set(-0.14, backBolt.y - 0.14, 0.38);
    }
  } else if (grabId === 'ID_TRICK_GRAB_STIFFY') {
    footLWorld.x -= 0.24 * sideSign;
    footRWorld.x -= 0.24 * sideSign;
  } else if (grabId === 'ID_TRICK_GRAB_NOSEBONE') {
    if (sw) footLWorld.z -= 0.10;
    else footRWorld.z -= 0.10;
  } else if (grabId === 'ID_TRICK_GRAB_TAILBONE') {
    if (sw) footRWorld.z += 0.10;
    else footLWorld.z += 0.10;
  }

  const legTuck = (grabPose ? grabPose.legTuck : 0.25) * tweakMult;
  const squat = Math.min(0.38, 0.11 + legTuck);
  const pelvisYaw = 1.22 * sideSign + deckYaw * 0.85;

  const gPitch = grabPose ? grabPose.pitch * tweakMult : 0;
  const gRoll = grabPose ? grabPose.roll * tweakMult : 0;
  const armLift = grabPose ? grabPose.armLift * tweakMult : 0.75;

  const groundGrabDrop = snap.isGrounded ? 0.18 : 0;
  const pelvisPos = new THREE.Vector3(0, 0.82 + deckPos.y - squat + (snap.isGrounded ? 0 : legTuck * 0.58) - groundGrabDrop, 0);
  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.32 + (grabId === 'ID_TRICK_GRAB_METHOD' ? -0.26 : 0),
    pelvisYaw,
    gRoll * 0.35
  );

  const forwardLean = 0.24 + squat * 0.82 + gPitch * 0.34;
  const spineRot = new THREE.Vector3(-forwardLean, -0.24 * sideSign, gRoll * 0.38);
  const headRot = new THREE.Vector3(forwardLean * 0.78 - 0.05, -(pelvisYaw - 0.24 * sideSign), 0);

  const footLYaw = -0.52 * sideSign + deckYaw * 0.25;
  const footRYaw = 0.12 * sideSign + deckYaw * 0.25;

  const armLRot = new THREE.Vector3(0.15, 0, -0.35);
  const armRRot = new THREE.Vector3(-0.15, 0, 0.35);
  let elbowLX = -0.45;
  let elbowRX = -0.45;

  if (grabId === 'ID_TRICK_GRAB_CHRIST_AIR') {
    armLRot.set(0, 0, -1.48);
    armRRot.set(0, 0, 1.48);
    elbowLX = 0;
    elbowRX = 0;
  } else if (grabId === 'ID_TRICK_GRAB_ROCKET_AIR') {
    armLRot.set(-0.92, 0, -0.18);
    armRRot.set(-0.92, 0, 0.18);
    elbowLX = -0.68;
    elbowRX = -0.68;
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
