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
  const sideSign = sw ? -1 : 1; // +1 Regular, -1 Goofy

  // 1. HANDPLANT / INVERT / SAD PLANT / EGGPLANT / MILLER FLIP (RB на коупинге квотера)
  if (snap.state === 'HANDPLANT') {
    const isSadPlant = snap.handplantName === 'Sad Plant';
    const isInvert = snap.handplantName === 'Invert';
    const isEggplant = snap.handplantName === 'Eggplant';

    const frontBolt = new THREE.Vector3(0, -0.04, -0.215).applyEuler(standEuler).add(deckPos);
    const backBolt = new THREE.Vector3(0, -0.04, 0.215).applyEuler(standEuler).add(deckPos);
    const deckRailGrab = new THREE.Vector3(0.11 * sideSign, -0.02, -0.04).applyEuler(standEuler).add(deckPos);

    const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
    const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

    if (isSadPlant) {
      if (sw) footLWorld.set(-0.34, deckPos.y - 0.16, -0.08);
      else footRWorld.set(0.34, deckPos.y - 0.16, -0.08);
    }

    // Опорная ладонь стоит РОВНО на трубе коупинга (y = 0.02), вторая кисть держит край деки наверху!
    const copingHand = new THREE.Vector3(0, 0.02, 0);
    const supportLeft = isEggplant;

    return {
      pelvisPos: new THREE.Vector3(0.04 * sideSign, 0.80, 0.02),
      pelvisRot: new THREE.Vector3(Math.PI + (isInvert ? 0.22 : 0.10), 0.78 * sideSign, 0.12 * sideSign),
      spineRot: new THREE.Vector3(-0.16, -0.15 * sideSign, 0.08 * sideSign),
      headRot: new THREE.Vector3(-0.45, -0.35 * sideSign, 0),
      footLWorld,
      footRWorld,
      footLYaw: -0.35 * sideSign,
      footRYaw: 0.15 * sideSign,
      armLRot: new THREE.Vector3(0, 0, 0),
      elbowLX: 0,
      armRRot: new THREE.Vector3(0, 0, 0),
      elbowRX: 0,
      handLTarget: supportLeft ? copingHand : deckRailGrab,
      handRTarget: supportLeft ? deckRailGrab : copingHand,
      elbowLPoleYaw: -0.4,
      elbowRPoleYaw: 0.4
    };
  }

  // 2. РЕЖИМ ПЕШКОМ (OFF-BOARD)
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
        armLRot: new THREE.Vector3(0.65, 0, -0.35),
        elbowLX: -0.75,
        armRRot: new THREE.Vector3(-0.22, 0, 0.24),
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
      armLRot: new THREE.Vector3(swing * 0.55, 0, -0.22),
      elbowLX: moving ? -0.65 : -0.25,
      armRRot: new THREE.Vector3(-0.10 - swing * 0.12, 0, 0.22),
      elbowRX: -0.22
    };
  }

  // 3. COFFIN (EA ActionGraph_OnBoard -> Coffin):
  // Скейтер лежит спиной на деке, ноги вытянуты над ноузом, кисти скрещены на груди!
  if (snap.state === 'COFFIN') {
    return {
      pelvisPos: new THREE.Vector3(0, 0.15, 0.08),
      pelvisRot: new THREE.Vector3(-Math.PI / 2 + 0.08, 0, 0),
      spineRot: new THREE.Vector3(0.14, 0, 0),
      headRot: new THREE.Vector3(0.55, 0, 0),
      footLWorld: new THREE.Vector3(-0.085, 0.16, -0.44),
      footRWorld: new THREE.Vector3(0.085, 0.16, -0.44),
      footLYaw: 0,
      footRYaw: 0,
      armLRot: new THREE.Vector3(0, 0, 0),
      elbowLX: 0,
      armRRot: new THREE.Vector3(0, 0, 0),
      elbowRX: 0,
      handLTarget: new THREE.Vector3(0.07, 0.30, -0.18),
      handRTarget: new THREE.Vector3(-0.07, 0.30, -0.18),
      elbowLPoleYaw: -0.9,
      elbowRPoleYaw: 0.9
    };
  }

  // 4. ВСЕ ГРЭБЫ (LT, RT, DBLGrab, Christ Air, Rocket Air, Method, Benihana, Airwalk, Stiffy, Nosebone, Tailbone)
  const deckYaw = standEuler.y;
  const grabId = snap.activeGrab?.id ?? '';
  const grabPose = snap.activeGrab?.grabPose;
  const tweakMult = snap.isGrabTweaked ? 1.25 : 1.0;

  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckPos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckPos);

  const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
  const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

  if (grabId === 'T_1FtAir') {
    if (sw) footRWorld.set(0.32, backBolt.y - 0.06, 0.15);
    else footLWorld.set(-0.32, backBolt.y - 0.06, 0.15);
  } else if (grabId === 'GRAB_NO_FOOT_AIR') {
    footLWorld.set(-0.32, frontBolt.y - 0.08, -0.10);
    footRWorld.set(0.32, backBolt.y - 0.08, 0.12);
  } else if (grabId === 'GRAB_BENIHANA') {
    if (sw) footRWorld.set(0.21, frontBolt.y - 0.10, 0.27);
    else footLWorld.set(-0.21, frontBolt.y - 0.10, 0.27);
  } else if (grabId === 'GRAB_CHRIST_AIR') {
    footLWorld.set(-0.22, footRWorld.y - 0.12, 0.28);
  } else if (grabId === 'GRAB_AIRWALK') {
    if (sw) {
      footLWorld.set(-0.14, frontBolt.y + 0.10, -0.34);
      footRWorld.set(0.14, backBolt.y - 0.12, 0.34);
    } else {
      footRWorld.set(0.14, frontBolt.y + 0.10, -0.34);
      footLWorld.set(-0.14, backBolt.y - 0.12, 0.34);
    }
  } else if (grabId === 'ID_TRICK_GRAB_STIFFY') {
    footLWorld.x -= 0.22 * sideSign;
    footRWorld.x -= 0.22 * sideSign;
  } else if (grabId === 'ID_TRICK_GRAB_NOSEBONE') {
    if (sw) footLWorld.z -= 0.09;
    else footRWorld.z -= 0.09;
  } else if (grabId === 'ID_TRICK_GRAB_TAILBONE') {
    if (sw) footRWorld.z += 0.09;
    else footLWorld.z += 0.09;
  }

  const legTuck = (grabPose ? grabPose.legTuck : 0.25) * tweakMult;
  const squat = Math.min(0.38, 0.12 + legTuck);
  const pelvisYaw = 1.18 * sideSign + deckYaw * 0.85;

  const gPitch = grabPose ? grabPose.pitch * tweakMult : 0;
  const gRoll = grabPose ? grabPose.roll * tweakMult : 0;
  const armLift = grabPose ? grabPose.armLift * tweakMult : 0.85;

  const groundGrabDrop = snap.isGrounded ? 0.18 : 0;
  const pelvisPos = new THREE.Vector3(0, 0.82 + deckPos.y - squat + (snap.isGrounded ? 0 : legTuck * 0.56) - groundGrabDrop, 0);
  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.32 + (grabId === 'ID_TRICK_GRAB_METHOD' ? -0.28 : 0),
    pelvisYaw,
    gRoll * 0.35
  );

  const forwardLean = 0.26 + squat * 0.82 + gPitch * 0.32;
  const spineRot = new THREE.Vector3(-forwardLean, -0.22 * sideSign, gRoll * 0.38);
  const headRot = new THREE.Vector3(forwardLean * 0.78 - 0.05, -(pelvisYaw - 0.22 * sideSign), 0);

  const footLYaw = -0.52 * sideSign + deckYaw * 0.25;
  const footRYaw = 0.12 * sideSign + deckYaw * 0.25;

  // Точные точки хвата на 3D-деке (в мировых координатах относительно root)
  const leftEdgeGrab = new THREE.Vector3(-0.115, 0.01, 0.0).applyEuler(standEuler).add(deckPos);
  const rightEdgeGrab = new THREE.Vector3(0.115, 0.01, 0.0).applyEuler(standEuler).add(deckPos);
  const noseTipGrab = new THREE.Vector3(0, 0.04, -0.38).applyEuler(standEuler).add(deckPos);
  const tailTipGrab = new THREE.Vector3(0, 0.04, 0.38).applyEuler(standEuler).add(deckPos);

  let targetDeckPoint = snap.grabSide === 'RT' ? rightEdgeGrab : leftEdgeGrab;
  if (grabId.includes('NOSE') || grabId.includes('CRAIL') || grabId.includes('SEATBELT')) {
    targetDeckPoint = noseTipGrab;
  } else if (grabId.includes('TAIL') || grabId.includes('BENIHANA')) {
    targetDeckPoint = tailTipGrab;
  }

  const armLRot = new THREE.Vector3(0, 0, 0);
  const armRRot = new THREE.Vector3(0, 0, 0);
  const elbowLX = -0.45;
  const elbowRX = -0.45;
  let handLTarget: THREE.Vector3 | undefined;
  let handRTarget: THREE.Vector3 | undefined;

  if (grabId === 'ID_TRICK_GRAB_CHRIST_AIR') {
    // Christ Air: обе руки широко распахнуты в стороны
    armLRot.set(0, 0, -1.52);
    armRRot.set(0, 0, 1.52);
  } else if (grabId === 'ID_TRICK_GRAB_ROCKET_AIR') {
    // Rocket Air: обе руки держат ноуз деки!
    handLTarget = noseTipGrab.clone().add(new THREE.Vector3(-0.07, 0, 0));
    handRTarget = noseTipGrab.clone().add(new THREE.Vector3(0.07, 0, 0));
  } else if (snap.grabSide === 'BOTH' || grabId === 'GROUND_DOUBLE_GRAB' || grabId === 'T_BoardDoubleGrabs') {
    // DBLGrab (LT + RT): левая рука держит левый край доски, правая — правый край доски!
    handLTarget = leftEdgeGrab;
    handRTarget = rightEdgeGrab;
  } else if (snap.grabSide === 'RT') {
    // RT: правая кисть точно на деке, левая рука отведена назад-вверх для баланса!
    handRTarget = targetDeckPoint;
    armLRot.set(-0.45, 0, -(0.95 + armLift * 0.45));
  } else {
    // LT: левая кисть точно на деке, правая рука отведена назад-вверх для баланса!
    handLTarget = targetDeckPoint;
    armRRot.set(-0.45, 0, 0.95 + armLift * 0.45);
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
    elbowRX,
    handLTarget,
    handRTarget,
    elbowLPoleYaw: -0.55,
    elbowRPoleYaw: 0.55
  };
}
