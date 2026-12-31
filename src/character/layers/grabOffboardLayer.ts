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

  // 1. HANDPLANT / INVERT / SAD PLANT / EGGPLANT / MILLER FLIP (RB на коупинге)
  // root НЕ переворачивается под землю! Все координаты строго над трубой коупинга (y >= 0):
  // - ладонь опорной руки касается трубы на y = 0.02
  // - грудная клетка и таз перевернуты на y = 0.45..0.82
  // - доска находится наверху над ногами на y = 1.44!
  if (snap.state === 'HANDPLANT') {
    const isSadPlant = snap.handplantName === 'Sad Plant';
    const isInvert = snap.handplantName === 'Invert';
    const isEggplant = snap.handplantName === 'Eggplant';

    const frontBolt = new THREE.Vector3(0, -0.04, -0.215).applyEuler(standEuler).add(deckPos);
    const backBolt = new THREE.Vector3(0, -0.04, 0.215).applyEuler(standEuler).add(deckPos);

    const footLWorld = sw ? frontBolt.clone() : backBolt.clone();
    const footRWorld = sw ? backBolt.clone() : frontBolt.clone();

    if (isSadPlant) {
      if (sw) footLWorld.set(-0.34, deckPos.y - 0.16, -0.08);
      else footRWorld.set(0.34, deckPos.y - 0.16, -0.08);
    }

    const supportLeft = isEggplant;
    return {
      pelvisPos: new THREE.Vector3(0.04 * sideSign, 0.84, 0.02),
      pelvisRot: new THREE.Vector3(isInvert ? 0.20 : 0.08, 0.78 * sideSign, Math.PI * sideSign),
      spineRot: new THREE.Vector3(0.14, -0.15 * sideSign, 0.08 * sideSign),
      headRot: new THREE.Vector3(0.42, -0.35 * sideSign, 0),
      footLWorld,
      footRWorld,
      footLYaw: -0.35 * sideSign,
      footRYaw: 0.15 * sideSign,
      // В перевернутом теле (+Math.PI по Z) armRot.x = 0 опускает опорную руку строго вниз к коупингу (y=0),
      // а armRot.x = 2.75 поднимает вторую руку вверх к краю доски (y=1.44)!
      armLRot: supportLeft ? new THREE.Vector3(0.04, 0, -0.14) : new THREE.Vector3(2.75, 0, -0.22),
      elbowLX: supportLeft ? -0.06 : -0.45,
      armRRot: supportLeft ? new THREE.Vector3(2.75, 0, 0.22) : new THREE.Vector3(0.04, 0, 0.14),
      elbowRX: supportLeft ? -0.45 : -0.06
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

  // 3. COFFIN (EA GroundGrabs/Coffin.xml)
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
      armLRot: new THREE.Vector3(0.92, 0.42, 0.45),
      elbowLX: -1.35,
      armRRot: new THREE.Vector3(0.92, -0.42, -0.45),
      elbowRX: -1.35
    };
  }

  // 4. ВСЕ ГРЭБЫ (EA FSGrab / BSGrab / DBLGrab / Dismounts)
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
  } else if (grabId === 'ID_TRICK_GRAB_CHRIST_AIR') {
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

  const legTuck = (grabPose ? grabPose.legTuck : 0.26) * tweakMult;
  const squat = Math.min(0.40, 0.14 + legTuck);
  const pelvisYaw = 1.15 * sideSign + deckYaw * 0.85;

  const gPitch = grabPose ? grabPose.pitch * tweakMult : 0;
  const gRoll = grabPose ? grabPose.roll * tweakMult : 0;
  const armLift = grabPose ? grabPose.armLift * tweakMult : 0.90;

  const groundGrabDrop = snap.isGrounded ? 0.18 : 0;
  const pelvisPos = new THREE.Vector3(0, 0.80 + deckPos.y - squat + (snap.isGrounded ? 0 : legTuck * 0.52) - groundGrabDrop, 0);
  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.32 + (grabId === 'ID_TRICK_GRAB_METHOD' ? -0.30 : 0),
    pelvisYaw,
    gRoll * 0.35
  );

  // Глубокий наклон и доворот грудной клетки к скейту, чтобы рука реально доставала до края/ноуза/тейла!
  const reachTwist = snap.grabSide === 'RT' ? -0.38 : snap.grabSide === 'LT' ? 0.38 : 0;
  const forwardLean = 0.38 + squat * 0.85 + gPitch * 0.34;
  const spineRot = new THREE.Vector3(-forwardLean, -0.22 * sideSign + reachTwist, gRoll * 0.42);
  const headRot = new THREE.Vector3(forwardLean * 0.78 - 0.05, -(pelvisYaw - 0.22 * sideSign + reachTwist), 0);

  const footLYaw = -0.52 * sideSign + deckYaw * 0.25;
  const footRYaw = 0.12 * sideSign + deckYaw * 0.25;

  const armLRot = new THREE.Vector3(0, 0, 0);
  const armRRot = new THREE.Vector3(0, 0, 0);
  let elbowLX = -0.45;
  let elbowRX = -0.45;

  if (grabId === 'ID_TRICK_GRAB_SUPERMAN') {
    return {
      pelvisPos: new THREE.Vector3(0, 0.72 + deckPos.y, 0.18),
      pelvisRot: new THREE.Vector3(1.38, 0, 0),
      spineRot: new THREE.Vector3(0.18, 0, 0),
      headRot: new THREE.Vector3(-0.95, 0, 0),
      footLWorld: new THREE.Vector3(-0.10, 0.76 + deckPos.y, 0.88),
      footRWorld: new THREE.Vector3(0.10, 0.76 + deckPos.y, 0.88),
      footLYaw: 0,
      footRYaw: 0,
      armLRot: new THREE.Vector3(2.85, 0, -0.14),
      elbowLX: -0.12,
      armRRot: new THREE.Vector3(2.85, 0, 0.14),
      elbowRX: -0.12
    };
  }

  if (grabId === 'ID_TRICK_GRAB_CHRIST_AIR') {
    armLRot.set(0, 0, -1.52);
    armRRot.set(0, 0, 1.52);
    elbowLX = 0;
    elbowRX = 0;
  } else if (grabId === 'ID_TRICK_GRAB_ROCKET_AIR') {
    armLRot.set(1.24, 0, -0.14);
    armRRot.set(1.24, 0, 0.14);
    elbowLX = -0.76;
    elbowRX = -0.76;
  } else if (snap.grabSide === 'BOTH' || grabId === 'GROUND_DOUBLE_GRAB' || grabId === 'T_BoardDoubleGrabs') {
    // DBLGrab (LT + RT): обе руки обхватывают оба края деки
    armLRot.set(1.12, 0, -0.20);
    armRRot.set(1.12, 0, 0.20);
    elbowLX = -0.80;
    elbowRX = -0.80;
  } else if (snap.grabSide === 'RT') {
    // RT: правая рука тянется к деке, левая взлетает высоко вверх в противовес
    armRRot.set(1.16, 0, 0.16);
    elbowRX = -0.82;
    armLRot.set(-0.48, 0, -(1.05 + armLift * 0.45));
    elbowLX = -0.35;
  } else {
    // LT: левая рука тянется к деке, правая взлетает высоко вверх в противовес
    armLRot.set(1.16, 0, -0.16);
    elbowLX = -0.82;
    armRRot.set(-0.48, 0, 1.05 + armLift * 0.45);
    elbowRX = -0.35;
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
