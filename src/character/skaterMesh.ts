import * as THREE from 'three';
import { SkaterSnapshot } from '../core/types';
import { solveTwoBoneLegIK, TwoBoneLimb } from './ikSolver';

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

  constructor() {
    this.root.add(this.pelvis);

    const hoodieMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const hoodTrimMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const jeansMat = new THREE.MeshLambertMaterial({ color: 0x2b4c7e });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf2c29b });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const soleMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

    // Таз (пояс джинсов)
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.18, 14), jeansMat);
    hips.scale.set(1.05, 1, 0.78);
    hips.castShadow = true;
    this.pelvis.add(hips);

    // Торс (цельный худи с капюшоном на спине)
    this.spine.position.set(0, 0.08, 0);
    this.pelvis.add(this.spine);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.48, 14), hoodieMat);
    torso.position.set(0, 0.25, 0);
    torso.scale.set(1.08, 1, 0.76);
    torso.castShadow = true;
    this.spine.add(torso);

    const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.176, 0.06, 14), hoodTrimMat);
    chestStripe.position.set(0, 0.24, 0);
    chestStripe.scale.set(1.08, 1, 0.77);
    this.spine.add(chestStripe);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), hoodieMat);
    hood.position.set(0, 0.46, 0.08);
    hood.scale.set(1.05, 0.75, 0.85);
    this.spine.add(hood);

    // Шея, голова и скейтерская бейсболка
    this.headGroup.position.set(0, 0.51, 0);
    this.spine.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.09, 10), skinMat);
    neck.position.set(0, 0.03, 0);
    this.headGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 14), skinMat);
    head.position.set(0, 0.14, 0);
    head.castShadow = true;
    this.headGroup.add(head);

    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.123, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      capMat
    );
    capCrown.position.set(0, 0.15, 0);
    this.headGroup.add(capCrown);

    const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.095), capMat);
    capVisor.position.set(0, 0.165, 0.12);
    capVisor.rotation.x = 0.18;
    this.headGroup.add(capVisor);

    // Левая и правая руки с бесшовными плечевыми и локтевыми суставами
    this.armL.position.set(-0.205, 0.44, 0);
    this.spine.add(this.armL);
    this.buildSeamlessArm(this.armL, this.elbowL, hoodieMat, skinMat);

    this.armR.position.set(0.205, 0.44, 0);
    this.spine.add(this.armR);
    this.buildSeamlessArm(this.armR, this.elbowR, hoodieMat, skinMat);

    // Ноги с бесшовными коленными суставами и 2-костным IK
    this.legFront = this.buildSeamlessLeg(jeansMat, shoeMat, soleMat);
    this.legBack = this.buildSeamlessLeg(jeansMat, shoeMat, soleMat);
  }

  private buildSeamlessArm(
    shoulder: THREE.Group,
    elbow: THREE.Group,
    sleeveMat: THREE.Material,
    skinMat: THREE.Material
  ) {
    // Плечевой шар в цвет рукава (никаких разрывов)
    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), sleeveMat);
    shoulder.add(shoulderJoint);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.25, 10), sleeveMat);
    upperArm.position.set(0, -0.125, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Локтевой сустав в цвет рукава (убраны торчащие коричневые шары!)
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), sleeveMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.22, 10), sleeveMat);
    forearm.position.set(0, -0.11, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Кисть руки строго на конце манжеты
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.085, 0.068), skinMat);
    hand.position.set(0, -0.255, 0);
    elbow.add(hand);
  }

  private buildSeamlessLeg(
    pantsMat: THREE.Material,
    shoeMat: THREE.Material,
    soleMat: THREE.Material
  ): TwoBoneLimb {
    const rootPivot = new THREE.Group();
    this.pelvis.add(rootPivot);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), pantsMat);
    rootPivot.add(hipJoint);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, this.THIGH_LEN, 12), pantsMat);
    thigh.position.set(0, -this.THIGH_LEN / 2, 0);
    thigh.castShadow = true;
    rootPivot.add(thigh);

    // Коленный сустав в цвет джинсов — при любом сгибе нет разрывов
    const midPivot = new THREE.Group();
    midPivot.position.set(0, -this.THIGH_LEN, 0);
    rootPivot.add(midPivot);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), pantsMat);
    midPivot.add(kneeJoint);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, this.SHIN_LEN, 12), pantsMat);
    shin.position.set(0, -this.SHIN_LEN / 2, 0);
    shin.castShadow = true;
    midPivot.add(shin);

    const endPivot = new THREE.Group();
    endPivot.position.set(0, -this.SHIN_LEN, 0);
    midPivot.add(endPivot);

    // Скейтерский кед (темный верх + белая подошва)
    const upperShoe = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.056, 0.22), shoeMat);
    upperShoe.position.set(0, -0.022, -0.035);
    upperShoe.castShadow = true;
    endPivot.add(upperShoe);

    const whiteSole = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.02, 0.224), soleMat);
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

  public update(snap: SkaterSnapshot, elapsedSec: number) {
    const sideSign = snap.isGoofy ? -1 : 1;
    const grabPose = snap.activeGrab?.grabPose;
    const tweakMult = snap.isGrabTweaked ? 1.25 : 1.0;
    const grabId = snap.activeGrab?.id ?? '';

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
    this.root.rotation.set(0, 0, snap.boardRoll * 0.72);

    const idleBob = snap.isGrounded && snap.speed < 0.4 ? Math.sin(elapsedSec * 2.4) * 0.015 : 0;
    const roadVib = snap.isGrounded && snap.speed > 1.0 ? Math.sin(elapsedSec * 22.0) * 0.008 * Math.min(1, snap.speed / 12) : 0;

    const baseCrouch = 0.09;
    let airTuck = 0;
    if (!snap.isGrounded) {
      if (snap.airProgress < 0.14) {
        airTuck = 0.04;
      } else if (!snap.isCaught) {
        airTuck = Math.sin(Math.min(1, (snap.airProgress - 0.14) / 0.65) * Math.PI) * 0.28;
      } else {
        airTuck = 0.11;
      }
    }

    const squat = Math.min(
      0.34,
      baseCrouch + snap.crouch * 0.22 + snap.landingCompress * 0.22 + airTuck + idleBob + roadVib
    );

    const pelvisY = 0.82 - squat + airTuck * 0.72;
    this.pelvis.position.set(snap.steer * 0.065, pelvisY, 0);

    const pushPelvisTurn = snap.isPushing ? -sideSign * 0.62 : 0;
    const stancePelvisYaw = sideSign * 1.28 + pushPelvisTurn;
    this.pelvis.rotation.set(
      snap.boardPitch * 0.35 + (grabId === 'GRAB_METHOD' ? -0.25 : 0),
      stancePelvisYaw + snap.upperBodyYaw * 0.35,
      -snap.steer * 0.2 + (snap.state === 'GRINDING' ? -snap.grindBalance * 0.25 : 0)
    );

    const gPitch = grabPose ? grabPose.pitch * tweakMult : 0;
    const gRoll = grabPose ? grabPose.roll * tweakMult : 0;
    const armLift = grabPose ? grabPose.armLift * tweakMult : 0;

    const forwardLean = 0.13 + squat * 0.8 + (snap.isPushing ? 0.24 : 0) + gPitch * 0.32;
    this.spine.rotation.set(
      forwardLean,
      -sideSign * 0.25 + snap.upperBodyYaw * 0.65,
      gRoll * 0.35 + (snap.state === 'GRINDING' ? -snap.grindBalance * 0.35 : 0)
    );
    this.headGroup.rotation.set(
      -forwardLean * 0.72,
      -stancePelvisYaw + sideSign * 0.25 - snap.upperBodyYaw * 0.5,
      0
    );

    const frontBoltWorld = new THREE.Vector3(0, 0.06, -0.21);
    const backBoltWorld = new THREE.Vector3(0, 0.06, 0.22);

    if (!snap.isGrounded) {
      if (snap.airProgress < 0.14) {
        frontBoltWorld.y += 0.14;
        backBoltWorld.y -= 0.02;
      } else {
        const lift = airTuck * 0.82;
        frontBoltWorld.y += lift;
        backBoltWorld.y += lift;
      }

      if (grabId === 'GRAB_BENIHANA' || grabId === 'GRAB_CHRIST_AIR') {
        backBoltWorld.set(sideSign * 0.24, frontBoltWorld.y - 0.18, 0.34);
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

    const invPelvis = new THREE.Matrix4().compose(
      this.pelvis.position,
      new THREE.Quaternion().setFromEuler(this.pelvis.rotation),
      new THREE.Vector3(1, 1, 1)
    ).invert();

    const frontTargetLocal = frontBoltWorld.clone().applyMatrix4(invPelvis);
    const backTargetLocal = backBoltWorld.clone().applyMatrix4(invPelvis);

    const frontFootYaw = snap.isPushing ? -sideSign * 0.9 : -sideSign * 0.42;
    solveTwoBoneLegIK(this.legFront, new THREE.Vector3(-0.085, -0.02, 0), frontTargetLocal, -1, frontFootYaw);
    solveTwoBoneLegIK(this.legBack, new THREE.Vector3(0.085, -0.02, 0), backTargetLocal, 1, 0);

    if (grabId === 'GRAB_CHRIST_AIR') {
      this.armL.rotation.set(0, 0, 1.48);
      this.elbowL.rotation.set(0, 0, 0);
      this.armR.rotation.set(0, 0, -1.48);
      this.elbowR.rotation.set(0, 0, 0);
    } else if (snap.grabSide !== 'NONE') {
      if (snap.grabSide === 'RT' || snap.grabSide === 'BOTH') {
        this.armR.rotation.set(-0.92, 0, -0.22);
        this.elbowR.rotation.set(-0.68, 0, 0);
        this.armL.rotation.set(0.22, 0, 0.72 + armLift * 0.65);
        this.elbowL.rotation.set(-0.32, 0, 0);
      } else {
        this.armL.rotation.set(-0.92, 0, 0.22);
        this.elbowL.rotation.set(-0.68, 0, 0);
        this.armR.rotation.set(0.22, 0, -0.72 - armLift * 0.65);
        this.elbowR.rotation.set(-0.32, 0, 0);
      }
    } else if (snap.isPushing) {
      const swing = Math.sin(snap.pushPhase * Math.PI * 2);
      this.armL.rotation.set(swing * 0.68, 0, 0.24);
      this.elbowL.rotation.set(-0.58, 0, 0);
      this.armR.rotation.set(-swing * 0.68, 0, -0.24);
      this.elbowR.rotation.set(-0.58, 0, 0);
    } else {
      const isGrinding = snap.state === 'GRINDING';
      const grindSwing = isGrinding ? snap.grindBalance * 0.35 : 0;
      const balanceSpread = isGrinding ? 0.78 : !snap.isGrounded ? 0.58 : 0.2 + squat * 0.55;
      this.armL.rotation.set(0.12, 0, balanceSpread + grindSwing);
      this.elbowL.rotation.set(-0.42, 0, 0);
      this.armR.rotation.set(-0.12, 0, -balanceSpread + grindSwing);
      this.elbowR.rotation.set(-0.42, 0, 0);
    }
  }
}
