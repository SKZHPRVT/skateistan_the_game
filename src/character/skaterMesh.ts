import * as THREE from 'three';
import { SkaterSnapshot } from '../core/types';
import { solveTwoBoneLegIK, TwoBoneLimb } from './ikSolver';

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

export class SkaterCharacter {
  public root = new THREE.Group();
  private pelvis = new THREE.Group();
  private spine = new THREE.Group();
  private headGroup = new THREE.Group();
  private armL = new THREE.Group();
  private elbowL = new THREE.Group();
  private armR = new THREE.Group();
  private elbowR = new THREE.Group();
  private legFront: TwoBoneLimb;
  private legBack: TwoBoneLimb;

  private readonly THIGH_LEN = 0.41;
  private readonly SHIN_LEN = 0.41;

  private curPelvisPos = new THREE.Vector3(0, 0.75, 0);
  private curPelvisRot = new THREE.Vector3(0, 1.25, 0);
  private curSpineRot = new THREE.Vector3(0.15, -0.25, 0);
  private curHeadRot = new THREE.Vector3(-0.1, -1.0, 0);
  private curArmLRot = new THREE.Vector3(0.12, 0, 0.25);
  private curElbowLRotX = -0.45;
  private curArmRRot = new THREE.Vector3(-0.12, 0, -0.25);
  private curElbowRRotX = -0.45;
  private curFrontFoot = new THREE.Vector3(0, 0.06, -0.21);
  private curBackFoot = new THREE.Vector3(0, 0.06, 0.22);
  private curFrontFootYaw = -0.42;
  private curBackFootYaw = 0;

  constructor() {
    this.root.add(this.pelvis);

    const hoodieMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const hoodieDarkMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const accentMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const jeansMat = new THREE.MeshLambertMaterial({ color: 0x2b4c7e });
    const beltMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf2c29b });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const soleMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

    // Таз + поясной ремень
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.165, 0.19, 14), jeansMat);
    hips.scale.set(1.06, 1, 0.78);
    hips.castShadow = true;
    this.pelvis.add(hips);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.153, 0.153, 0.032, 14), beltMat);
    belt.position.set(0, 0.075, 0);
    belt.scale.set(1.06, 1, 0.79);
    this.pelvis.add(belt);

    // Торс (V-образный силуэт с плечами, карманом худи и капюшоном)
    this.spine.position.set(0, 0.08, 0);
    this.pelvis.add(this.spine);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.155, 0.49, 14), hoodieMat);
    torso.position.set(0, 0.25, 0);
    torso.scale.set(1.12, 1, 0.74);
    torso.castShadow = true;
    this.spine.add(torso);

    // Нижняя резинка худи
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.158, 0.06, 14), hoodieDarkMat);
    hem.position.set(0, 0.03, 0);
    hem.scale.set(1.1, 1, 0.77);
    this.spine.add(hem);

    // Карман-кенгуру спереди
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.13, 0.045), hoodieDarkMat);
    pocket.position.set(0, 0.13, -0.115);
    this.spine.add(pocket);

    // Полоса на груди + шнурки капюшона
    const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.178, 0.055, 14), accentMat);
    chestStripe.position.set(0, 0.28, 0);
    chestStripe.scale.set(1.12, 1, 0.75);
    this.spine.add(chestStripe);

    [-0.035, 0.035].forEach((xOff) => {
      const stringMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), soleMat);
      stringMesh.position.set(xOff, 0.39, -0.135);
      stringMesh.rotation.x = -0.14;
      this.spine.add(stringMesh);
    });

    // Объемный капюшон на спине
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), hoodieDarkMat);
    hood.position.set(0, 0.45, 0.095);
    hood.scale.set(1.08, 0.72, 0.88);
    this.spine.add(hood);

    // Шея, голова и скейтерская бейсболка (козырек направлен вперед по -Z в локальных координатах после разворота головы)
    this.headGroup.position.set(0, 0.51, 0);
    this.spine.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.064, 0.09, 10), skinMat);
    neck.position.set(0, 0.03, 0);
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 14), skinMat);
    head.position.set(0, 0.14, 0);
    head.scale.set(0.95, 1.05, 1.02);
    head.castShadow = true;
    this.headGroup.add(head);

    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.121, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capMat
    );
    capCrown.position.set(0, 0.15, 0);
    this.headGroup.add(capCrown);

    const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.015, 0.095), capMat);
    capVisor.position.set(0, 0.165, -0.12);
    capVisor.rotation.x = -0.16;
    this.headGroup.add(capVisor);

    // Руки с бесшовными плечевыми и локтевыми суставами
    this.armL.position.set(-0.225, 0.44, 0);
    this.spine.add(this.armL);
    this.buildSeamlessArm(this.armL, this.elbowL, hoodieMat, hoodieDarkMat, skinMat);

    this.armR.position.set(0.225, 0.44, 0);
    this.spine.add(this.armR);
    this.buildSeamlessArm(this.armR, this.elbowR, hoodieMat, hoodieDarkMat, skinMat);

    // Ноги с бесшовными коленями и детализированными скейт-кедами
    this.legFront = this.buildSeamlessLeg(jeansMat, shoeMat, soleMat);
    this.legBack = this.buildSeamlessLeg(jeansMat, shoeMat, soleMat);
  }

  private buildSeamlessArm(
    shoulder: THREE.Group,
    elbow: THREE.Group,
    sleeveMat: THREE.Material,
    cuffMat: THREE.Material,
    skinMat: THREE.Material
  ) {
    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), sleeveMat);
    shoulder.add(shoulderJoint);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.055, 0.25, 10), sleeveMat);
    upperArm.position.set(0, -0.125, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), sleeveMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.20, 10), sleeveMat);
    forearm.position.set(0, -0.10, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.035, 10), cuffMat);
    cuff.position.set(0, -0.21, 0);
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.082, 0.068), skinMat);
    hand.position.set(0, -0.26, 0);
    elbow.add(hand);
  }

  private buildSeamlessLeg(
    pantsMat: THREE.Material,
    shoeMat: THREE.Material,
    soleMat: THREE.Material
  ): TwoBoneLimb {
    const rootPivot = new THREE.Group();
    this.pelvis.add(rootPivot);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.086, 10, 10), pantsMat);
    rootPivot.add(hipJoint);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, this.THIGH_LEN, 12), pantsMat);
    thigh.position.set(0, -this.THIGH_LEN / 2, 0);
    thigh.castShadow = true;
    rootPivot.add(thigh);

    const midPivot = new THREE.Group();
    midPivot.position.set(0, -this.THIGH_LEN, 0);
    rootPivot.add(midPivot);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), pantsMat);
    midPivot.add(kneeJoint);

    // Широкие скейтерские штанины (чуть расклешенные к кедам)
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.084, this.SHIN_LEN, 12), pantsMat);
    shin.position.set(0, -this.SHIN_LEN / 2, 0);
    shin.castShadow = true;
    midPivot.add(shin);

    const endPivot = new THREE.Group();
    endPivot.position.set(0, -this.SHIN_LEN, 0);
    midPivot.add(endPivot);

    // Скейтерский кед (основной корпус, белый мысок, шнуровка, язычок и белая подошва)
    const upperShoe = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.054, 0.21), shoeMat);
    upperShoe.position.set(0, -0.022, -0.032);
    upperShoe.castShadow = true;
    endPivot.add(upperShoe);

    const toeCap = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.036, 0.065), soleMat);
    toeCap.position.set(0, -0.032, -0.115);
    endPivot.add(toeCap);

    const laces = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.012, 0.075), soleMat);
    laces.position.set(0, 0.006, -0.055);
    laces.rotation.x = 0.22;
    endPivot.add(laces);

    const whiteSole = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.022, 0.232), soleMat);
    whiteSole.position.set(0, -0.05, -0.035);
    endPivot.add(whiteSole);

    return {
      rootPivot,
      midPivot,
      endPivot,
      upperLen: this.THIGH_LEN,
      lowerLen: this.SHIN_LEN
    };
  }

  public update(snap: SkaterSnapshot, elapsedSec: number, dt = 0.016) {
    const sideSign = snap.isGoofy ? -1 : 1;
    const grabPose = snap.activeGrab?.grabPose;
    const tweakMult = snap.isGrabTweaked ? 1.25 : 1.0;
    const grabId = snap.activeGrab?.id ?? '';

    const blend = 1 - Math.exp(-18 * Math.min(dt, 0.05));
    const fastBlend = 1 - Math.exp(-32 * Math.min(dt, 0.05));

    if (snap.isOffBoard) {
      this.root.position.set(0, 0, 0);
      this.root.rotation.set(0, 0, 0);

      const walkSwing = Math.sin(snap.walkPhase * Math.PI * 2);
      const walkLift = Math.abs(Math.cos(snap.walkPhase * Math.PI));
      const isMoving = snap.speed > 0.3;
      const bounce = isMoving ? walkLift * 0.035 : Math.sin(elapsedSec * 2.4) * 0.01;

      this.pelvis.position.set(0, 0.81 - bounce, 0);
      this.pelvis.rotation.set(0.05, 0, isMoving ? walkSwing * 0.05 : 0);
      this.spine.rotation.set(isMoving ? 0.14 : 0.06, -walkSwing * 0.14, 0);
      this.headGroup.rotation.set(isMoving ? -0.10 : -0.04, walkSwing * 0.10, 0);

      // Шаг левой и правой ноги в противофазе
      const stride = isMoving ? 0.28 : 0;
      const footL = new THREE.Vector3(
        -0.11,
        0.05 + (isMoving ? Math.max(0, walkSwing) * 0.11 : 0),
        -walkSwing * stride
      );
      const footR = new THREE.Vector3(
        0.11,
        0.05 + (isMoving ? Math.max(0, -walkSwing) * 0.11 : 0),
        walkSwing * stride
      );

      const invPelvis = new THREE.Matrix4().compose(
        this.pelvis.position,
        new THREE.Quaternion().setFromEuler(this.pelvis.rotation),
        new THREE.Vector3(1, 1, 1)
      ).invert();

      solveTwoBoneLegIK(this.legFront, new THREE.Vector3(-0.085, -0.02, 0), footL.applyMatrix4(invPelvis), -1, 0);
      solveTwoBoneLegIK(this.legBack, new THREE.Vector3(0.085, -0.02, 0), footR.applyMatrix4(invPelvis), 1, 0);

      // Левая рука машет при беге, правая несет деку вдоль бедра
      this.armL.rotation.set(-walkSwing * 0.45, 0, 0.18);
      this.elbowL.rotation.set(isMoving ? -0.55 : -0.25, 0, 0);
      this.armR.rotation.set(0.12 + walkSwing * 0.12, 0, -0.22);
      this.elbowR.rotation.set(-0.32, 0, 0);
      return;
    }

    if (snap.state === 'COFFIN') {
      this.root.position.set(0, 0.16, 0.04);
      this.root.rotation.set(-Math.PI / 2.08, sideSign * (Math.PI * 0.45), 0);
      this.pelvis.position.set(0, 0.72, 0);
      this.spine.rotation.set(0, 0, 0);
      this.headGroup.rotation.set(0.35, 0, 0);
      solveTwoBoneLegIK(this.legFront, new THREE.Vector3(-0.085, -0.02, 0), new THREE.Vector3(-0.09, -0.76, -0.15), -1);
      solveTwoBoneLegIK(this.legBack, new THREE.Vector3(0.085, -0.02, 0), new THREE.Vector3(0.09, -0.76, -0.15), 1);
      return;
    }

    this.root.position.set(0, 0, 0);
    this.root.rotation.set(snap.airPitchSpin, 0, snap.boardRoll * 0.65);

    const idleBob = snap.isGrounded && snap.speed < 0.4 ? Math.sin(elapsedSec * 2.4) * 0.015 : 0;
    const roadVib = snap.isGrounded && snap.speed > 1.0 ? Math.sin(elapsedSec * 22.0) * 0.008 * Math.min(1, snap.speed / 12) : 0;

    const baseCrouch = 0.095;
    let airTuck = 0;
    if (!snap.isGrounded) {
      if (snap.airProgress < 0.14) {
        airTuck = 0.04;
      } else if (!snap.isCaught) {
        airTuck = Math.sin(Math.min(1, (snap.airProgress - 0.14) / 0.65) * Math.PI) * 0.28;
      } else {
        airTuck = 0.11 - snap.catchPulse * 0.05;
      }
    }

    const squat = Math.min(
      0.35,
      baseCrouch + snap.crouch * 0.23 + snap.landingCompress * 0.24 + airTuck + idleBob + roadVib
    );

    const deckTf = computeDeckTransform(snap);
    const targetPelvisPos = new THREE.Vector3(
      snap.steer * 0.068,
      0.82 + deckTf.pos.y - squat + airTuck * 0.55,
      snap.crouch * snap.crouchBias * 0.085
    );
    this.curPelvisPos.lerp(targetPelvisPos, blend);
    this.pelvis.position.copy(this.curPelvisPos);

    // Убираем быстрое вращение флипа (flipX / spinY) из позы стоп, но сохраняем pitch, yaw, roll, airLift и grab-наклон деки!
    const standEuler = new THREE.Euler(
      deckTf.euler.x - snap.flipX,
      deckTf.euler.y - snap.spinY,
      deckTf.euler.z,
      'YXZ'
    );
    const deckYaw = standEuler.y;
    const pushPelvisTurn = snap.isPushing ? -sideSign * 0.62 : 0;
    const stancePelvisYaw = sideSign * 1.26 + pushPelvisTurn + deckYaw * 0.85;
    const targetPelvisRot = new THREE.Vector3(
      snap.boardPitch * 0.35 + (grabId === 'GRAB_METHOD' ? -0.25 : 0),
      stancePelvisYaw + snap.upperBodyYaw * 0.35,
      -snap.steer * 0.22 + (snap.state === 'GRINDING' ? -snap.grindBalance * 0.25 : 0)
    );
    this.curPelvisRot.lerp(targetPelvisRot, blend);
    this.pelvis.rotation.set(this.curPelvisRot.x, this.curPelvisRot.y, this.curPelvisRot.z);

    const gPitch = grabPose ? grabPose.pitch * tweakMult : 0;
    const gRoll = grabPose ? grabPose.roll * tweakMult : 0;
    const armLift = grabPose ? grabPose.armLift * tweakMult : 0;

    const forwardLean = 0.14 + squat * 0.85 + (snap.isPushing ? 0.24 : 0) + gPitch * 0.32 + snap.landingCompress * 0.22;
    const targetSpineRot = new THREE.Vector3(
      forwardLean,
      -sideSign * 0.26 + snap.upperBodyYaw * 0.65,
      gRoll * 0.35 + (snap.state === 'GRINDING' ? -snap.grindBalance * 0.35 : 0)
    );
    this.curSpineRot.lerp(targetSpineRot, blend);
    this.spine.rotation.set(this.curSpineRot.x, this.curSpineRot.y, this.curSpineRot.z);

    const targetHeadRot = new THREE.Vector3(
      -forwardLean * 0.72 + 0.08,
      -stancePelvisYaw + sideSign * 0.26 - snap.upperBodyYaw * 0.5,
      0
    );
    this.curHeadRot.lerp(targetHeadRot, blend);
    this.headGroup.rotation.set(this.curHeadRot.x, this.curHeadRot.y, this.curHeadRot.z);


    // Точные мировые позиции переднего и заднего болтов прямо из матрицы деки (0% рассинхрона!)
    const frontBoltWorld = new THREE.Vector3(0, 0.052, -0.215).applyEuler(standEuler).add(deckTf.pos);
    const backBoltWorld = new THREE.Vector3(0, 0.052, 0.215).applyEuler(standEuler).add(deckTf.pos);

    if (!snap.isGrounded) {
      // Во время крутки флипа (до Catch) ноги чуть приподняты над вращающейся декой, после Catch — прилипают к болтам
      const flipClearance = !snap.isCaught && (Math.abs(snap.flipX) > 0.1 || Math.abs(snap.spinY) > 0.1) ? 0.14 : 0;
      frontBoltWorld.y += flipClearance;
      backBoltWorld.y += flipClearance;

      if (grabId === 'GRAB_BENIHANA' || grabId === 'GRAB_CHRIST_AIR') {
        backBoltWorld.set(sideSign * 0.26, frontBoltWorld.y - 0.16, 0.36);
      }
    }

    if (snap.isPushing) {
      const swing = Math.sin(snap.pushPhase * Math.PI * 2);
      const pushSideX = sideSign * 0.23;
      if (snap.isSwitch) {
        frontBoltWorld.set(pushSideX, 0.03 + Math.max(0, swing) * 0.11, -0.14 - swing * 0.36);
      } else {
        backBoltWorld.set(pushSideX, 0.03 + Math.max(0, swing) * 0.11, 0.12 - swing * 0.36);
      }
    }

    // Когда ноги на деке (не в толчке) — привязываем к болтам без отставания!
    if (snap.isPushing) {
      this.curFrontFoot.lerp(frontBoltWorld, fastBlend);
      this.curBackFoot.lerp(backBoltWorld, fastBlend);
    } else {
      this.curFrontFoot.copy(frontBoltWorld);
      this.curBackFoot.copy(backBoltWorld);
    }

    const invPelvis = new THREE.Matrix4().compose(
      this.pelvis.position,
      new THREE.Quaternion().setFromEuler(this.pelvis.rotation),
      new THREE.Vector3(1, 1, 1)
    ).invert();

    const frontTargetLocal = this.curFrontFoot.clone().applyMatrix4(invPelvis);
    const backTargetLocal = this.curBackFoot.clone().applyMatrix4(invPelvis);

    const targetFrontYaw = (snap.isPushing ? -sideSign * 0.9 : -sideSign * 0.42) + deckYaw * 0.25;
    this.curFrontFootYaw = THREE.MathUtils.lerp(this.curFrontFootYaw, targetFrontYaw, blend);
    this.curBackFootYaw = THREE.MathUtils.lerp(this.curBackFootYaw, 0, blend);

    const kneeSpread = 1 + squat * 1.1;
    solveTwoBoneLegIK(this.legFront, new THREE.Vector3(-0.085, -0.02, 0), frontTargetLocal, -kneeSpread, this.curFrontFootYaw);
    solveTwoBoneLegIK(this.legBack, new THREE.Vector3(0.085, -0.02, 0), backTargetLocal, kneeSpread, this.curBackFootYaw);

    const targetArmL = new THREE.Vector3(0.12, 0, 0.24);
    const targetArmR = new THREE.Vector3(-0.12, 0, -0.24);
    let targetElbowL = -0.45;
    let targetElbowR = -0.45;

    if (grabId === 'GRAB_CHRIST_AIR') {
      targetArmL.set(0, 0, 1.48);
      targetArmR.set(0, 0, -1.48);
      targetElbowL = 0;
      targetElbowR = 0;
    } else if (snap.grabSide !== 'NONE') {
      if (snap.grabSide === 'RT' || snap.grabSide === 'BOTH') {
        targetArmR.set(-0.92, 0, -0.22);
        targetElbowR = -0.68;
        targetArmL.set(0.22, 0, 0.72 + armLift * 0.65);
        targetElbowL = -0.32;
      } else {
        targetArmL.set(-0.92, 0, 0.22);
        targetElbowL = -0.68;
        targetArmR.set(0.22, 0, -0.72 - armLift * 0.65);
        targetElbowR = -0.32;
      }
    } else if (snap.isPushing) {
      const swing = Math.sin(snap.pushPhase * Math.PI * 2);
      targetArmL.set(swing * 0.68, 0, 0.24);
      targetElbowL = -0.58;
      targetArmR.set(-swing * 0.68, 0, -0.24);
      targetElbowR = -0.58;
    } else if (snap.isGrounded && snap.crouch > 0.15) {
      targetArmL.set(-0.28, 0, 0.14);
      targetArmR.set(-0.28, 0, -0.14);
      targetElbowL = -0.35;
      targetElbowR = -0.35;
    } else {
      const isGrinding = snap.state === 'GRINDING';
      const grindSwing = isGrinding ? snap.grindBalance * 0.35 : 0;
      const popSwing = !snap.isGrounded && snap.airProgress < 0.28 ? 0.35 : 0;
      const balanceSpread = isGrinding
        ? 0.82
        : !snap.isGrounded
          ? 0.56 + popSwing
          : 0.2 + snap.landingCompress * 0.65;
      targetArmL.set(0.12, 0, balanceSpread + grindSwing);
      targetArmR.set(-0.12, 0, -balanceSpread + grindSwing);
      targetElbowL = -0.45;
      targetElbowR = -0.45;
    }

    this.curArmLRot.lerp(targetArmL, blend);
    this.curArmRRot.lerp(targetArmR, blend);
    this.curElbowLRotX = THREE.MathUtils.lerp(this.curElbowLRotX, targetElbowL, blend);
    this.curElbowRRotX = THREE.MathUtils.lerp(this.curElbowRRotX, targetElbowR, blend);

    this.armL.rotation.set(this.curArmLRot.x, this.curArmLRot.y, this.curArmLRot.z);
    this.elbowL.rotation.set(this.curElbowLRotX, 0, 0);
    this.armR.rotation.set(this.curArmRRot.x, this.curArmRRot.y, this.curArmRRot.z);
    this.elbowR.rotation.set(this.curElbowRRotX, 0, 0);
  }
}
