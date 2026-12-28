import * as THREE from 'three';
import { SkaterSnapshot } from '../core/types';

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

  return {
    pos: new THREE.Vector3(0, airLiftDeck + (grabPose ? 0.12 * tweakMult : 0), 0),
    euler: new THREE.Euler(
      snap.flipX + snap.boardPitch + snap.popSnapPitch + snap.airPitchSpin + gPitch,
      snap.spinY + snap.boardYawOffset + gYaw,
      snap.boardRoll + gRoll,
      'YXZ'
    )
  };
}

/**
 * Молекулярный решатель поз MotionGraph (Skate 3: SkaterBodyPres)
 * Учитывает стойку Regular / Goofy без скрещивания ног, фазы Antic -> Pop -> InAir -> Catch -> Landing,
 * HardTurn карвинг, LeftPush / RightPush и Off-Board Walk/Run.
 */
export function evaluateSkaterMotionGraph(snap: SkaterSnapshot, elapsedSec: number): SkaterPoseTargets {
  const isGoofy = snap.isGoofy;
  // В Regular грудь смотрит вправо (+X, pelvisYaw = +1.35), в Goofy влево (-X, pelvisYaw = -1.35)
  const stanceSign = isGoofy ? -1 : 1;

  // 1. Режим Off-Board (ходьба / бег с декой в правой руке)
  if (snap.isOffBoard) {
    const swing = Math.sin(snap.walkPhase * Math.PI * 2);
    const lift = Math.abs(Math.cos(snap.walkPhase * Math.PI));
    const moving = snap.speed > 0.3;
    const bounce = moving ? lift * 0.036 : Math.sin(elapsedSec * 2.4) * 0.01;
    const stride = moving ? 0.31 : 0;

    return {
      pelvisPos: new THREE.Vector3(0, 0.81 - bounce, 0),
      pelvisRot: new THREE.Vector3(moving ? 0.08 : 0.02, -swing * 0.08, moving ? swing * 0.05 : 0),
      spineRot: new THREE.Vector3(moving ? 0.16 : 0.05, swing * 0.16, 0),
      headRot: new THREE.Vector3(moving ? -0.11 : -0.03, -swing * 0.10, 0),
      footLWorld: new THREE.Vector3(-0.105, 0.05 + (moving ? Math.max(0, swing) * 0.12 : 0), -swing * stride),
      footRWorld: new THREE.Vector3(0.105, 0.05 + (moving ? Math.max(0, -swing) * 0.12 : 0), swing * stride),
      footLYaw: 0,
      footRYaw: 0,
      armLRot: new THREE.Vector3(-swing * 0.55, 0, 0.16),
      elbowLX: moving ? -0.65 : -0.25,
      armRRot: new THREE.Vector3(0.10 + swing * 0.12, 0, -0.14),
      elbowRX: -0.22
    };
  }

  // 2. Режим Coffin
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
      armLRot: new THREE.Vector3(0, 0, 0.12),
      elbowLX: -0.15,
      armRRot: new THREE.Vector3(0, 0, -0.12),
      elbowRX: -0.15
    };
  }

  const deckTf = computeDeckTransform(snap);
  const standEuler = new THREE.Euler(
    deckTf.euler.x - snap.flipX,
    deckTf.euler.y - snap.spinY,
    deckTf.euler.z,
    'YXZ'
  );
  const deckYaw = standEuler.y;

  // Передний и задний болты деки в локальных координатах доски
  const frontBolt = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckTf.pos);
  const backBolt = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckTf.pos);

  // Распределяем левую и правую ногу строго по стойке (Regular: L=front, R=back; Goofy: R=front, L=back)
  const footLWorld = isGoofy ? backBolt.clone() : frontBolt.clone();
  const footRWorld = isGoofy ? frontBolt.clone() : backBolt.clone();

  // Фазы анимации (Idle, Cruise, HardTurn, Antic, InAir, Catch, Landing)
  const idleBob = snap.isGrounded && snap.speed < 0.4 ? Math.sin(elapsedSec * 2.3) * 0.014 : 0;
  const roadVib = snap.isGrounded && snap.speed > 1.0 ? Math.sin(elapsedSec * 24.0) * 0.007 * Math.min(1, snap.speed / 12) : 0;
  const carveDip = snap.isGrounded ? Math.abs(snap.steer) * 0.065 : 0;

  let airTuck = 0;
  if (!snap.isGrounded) {
    if (snap.airProgress < 0.14) {
      // Pop Snap: передняя нога скребет вверх к ноузу, задняя щелкает тейлом
      airTuck = 0.05;
      if (isGoofy) {
        footRWorld.y += 0.14;
        footLWorld.y -= 0.03;
      } else {
        footLWorld.y += 0.14;
        footRWorld.y -= 0.03;
      }
    } else if (!snap.isCaught) {
      // InAir Apex: поджатие коленей к груди + зазор над вращающейся декой
      airTuck = Math.sin(Math.min(1, (snap.airProgress - 0.14) / 0.65) * Math.PI) * 0.26;
      const flipClearance = (Math.abs(snap.flipX) > 0.1 || Math.abs(snap.spinY) > 0.1) ? 0.13 : 0;
      footLWorld.y += flipClearance;
      footRWorld.y += flipClearance;
    } else {
      // Catch: упругая ловля доски ногами
      airTuck = Math.max(0.04, 0.12 - snap.catchPulse * 0.07);
    }
  }

  // Грэбы с отведением задней ноги (Benihana / Christ Air)
  const grabId = snap.activeGrab?.id ?? '';
  if (!snap.isGrounded && (grabId === 'GRAB_BENIHANA' || grabId === 'GRAB_CHRIST_AIR')) {
    if (isGoofy) {
      footLWorld.set(-0.26, footRWorld.y - 0.16, 0.36);
    } else {
      footRWorld.set(0.26, footLWorld.y - 0.16, 0.36);
    }
  }

  // Цикл толчка (LeftPush в Goofy, RightPush в Regular — канон Skate 3!)
  if (snap.isPushing) {
    const swing = Math.sin(snap.pushPhase * Math.PI * 2);
    const footLift = Math.max(0, swing) * 0.11;
    if (isGoofy) {
      // Толчок левой ногой слева от деки
      footLWorld.set(-0.23, 0.03 + footLift, 0.10 - swing * 0.38);
    } else {
      // Толчок правой ногой справа от деки
      footRWorld.set(0.23, 0.03 + footLift, 0.10 - swing * 0.38);
    }
  }

  const baseSquat = 0.105;
  const squat = Math.min(
    0.37,
    baseSquat + snap.crouch * 0.24 + snap.landingCompress * 0.24 + carveDip + airTuck + idleBob + roadVib
  );

  // Позиция и поворот таза (Pelvis)
  const pushTurn = snap.isPushing ? -stanceSign * 0.68 : 0;
  const pelvisYaw = stanceSign * 1.28 + pushTurn + deckYaw * 0.85 + snap.upperBodyYaw * 0.35;

  const pelvisPos = new THREE.Vector3(
    snap.steer * 0.085,
    0.82 + deckTf.pos.y - squat + airTuck * 0.56,
    snap.crouch * snap.crouchBias * 0.09
  );

  const grabPose = snap.activeGrab?.grabPose;
  const tweakMult = snap.isGrabTweaked ? 1.25 : 1.0;
  const gPitch = grabPose ? grabPose.pitch * tweakMult : 0;
  const gRoll = grabPose ? grabPose.roll * tweakMult : 0;
  const armLift = grabPose ? grabPose.armLift * tweakMult : 0;

  const pelvisRot = new THREE.Vector3(
    snap.boardPitch * 0.35 + (grabId === 'GRAB_METHOD' ? -0.25 : 0),
    pelvisYaw,
    -snap.steer * 0.26 + (snap.state === 'GRINDING' ? -snap.grindBalance * 0.25 : 0)
  );

  // Поворот торса (Spine) и головы (Head) — взгляд всегда вперед по траектории!
  const forwardLean = 0.15 + squat * 0.82 + (snap.isPushing ? 0.24 : 0) + gPitch * 0.32 + snap.landingCompress * 0.22;
  const spineRot = new THREE.Vector3(
    forwardLean,
    -stanceSign * 0.28 + snap.upperBodyYaw * 0.68,
    gRoll * 0.35 - snap.steer * 0.16 + (snap.state === 'GRINDING' ? -snap.grindBalance * 0.35 : 0)
  );

  const headRot = new THREE.Vector3(
    -forwardLean * 0.72 + 0.06,
    -pelvisYaw + stanceSign * 0.28 - snap.upperBodyYaw * 0.52,
    0
  );

  // Естественные углы стоп на деке (передняя нога под углом 25°, задняя 85° поперек тейла)
  const frontAngle = -stanceSign * 0.44 + deckYaw * 0.25;
  const backAngle = -stanceSign * 1.48 + deckYaw * 0.25;
  const footLYaw = isGoofy ? backAngle : (snap.isPushing ? 0 : frontAngle);
  const footRYaw = isGoofy ? (snap.isPushing ? 0 : frontAngle) : backAngle;

  // Естественная скейтерская постановка рук (Lead Arm вперед по курсу, Trail Arm назад за бедро)
  let armLRot = new THREE.Vector3(0.28, 0, 0.32);
  let elbowLX = -0.58;
  let armRRot = new THREE.Vector3(-0.24, 0, -0.32);
  let elbowRX = -0.52;

  if (isGoofy) {
    // В Goofy правая рука — передняя (вынесена вперед), левая — задняя (отведена назад)
    armRRot.set(0.28, 0, -0.32);
    elbowRX = -0.58;
    armLRot.set(-0.24, 0, 0.32);
    elbowLX = -0.52;
  }

  if (grabId === 'GRAB_CHRIST_AIR') {
    armLRot.set(0, 0, 1.48);
    armRRot.set(0, 0, -1.48);
    elbowLX = 0;
    elbowRX = 0;
  } else if (snap.grabSide !== 'NONE') {
    if (snap.grabSide === 'RT' || snap.grabSide === 'BOTH') {
      armRRot.set(-0.95, 0, -0.22);
      elbowRX = -0.72;
      armLRot.set(0.22, 0, 0.74 + armLift * 0.65);
      elbowLX = -0.34;
    } else {
      armLRot.set(-0.95, 0, 0.22);
      elbowLX = -0.72;
      armRRot.set(0.22, 0, -0.74 - armLift * 0.65);
      elbowRX = -0.34;
    }
  } else if (snap.isPushing) {
    // Мах руками в противофазе толчковой ноге (LeftPush / RightPush)
    const swing = Math.sin(snap.pushPhase * Math.PI * 2) * stanceSign;
    armLRot.set(swing * 0.72, 0, 0.26);
    elbowLX = -0.62;
    armRRot.set(-swing * 0.72, 0, -0.26);
    elbowRX = -0.62;
  } else if (snap.isGrounded && snap.crouch > 0.15) {
    // AnticInto / AnticCyc: руки собраны перед коленями перед взмахом на олли
    armLRot.set(-0.34, 0, 0.16);
    armRRot.set(-0.34, 0, -0.16);
    elbowLX = -0.42;
    elbowRX = -0.42;
  } else if (snap.state === 'GRINDING') {
    // Баланс на периле (Grinding)
    const bal = snap.grindBalance * 0.38;
    armLRot.set(0.15, 0, 0.85 + bal);
    armRRot.set(-0.15, 0, -0.85 + bal);
    elbowLX = -0.35;
    elbowRX = -0.35;
  } else if (!snap.isGrounded) {
    // Взмах рук при щелчке (Pop) и удержание баланса в воздухе (InAir)
    const popFlare = snap.airProgress < 0.26 ? 0.38 : 0.15;
    armLRot.set(0.18, 0, 0.56 + popFlare);
    armRRot.set(-0.18, 0, -0.56 - popFlare);
    elbowLX = -0.44;
    elbowRX = -0.44;
  } else {
    // HardTurn / Cruise / Landing: руки реагируют на крен карва и сжатие при приземлении
    const carveArm = snap.steer * 0.26;
    const landFlare = snap.landingCompress * 0.65;
    armLRot.z += carveArm + landFlare;
    armRRot.z += carveArm - landFlare;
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
