import * as THREE from 'three';
import { SkaterSnapshot } from '../core/types';
import { solveTwoBoneArmIK, solveTwoBoneLegIK, TwoBoneLimb } from './ikSolver';
import { evaluateSkaterMotionGraph, computeDeckTransform } from './skaterMotionGraph';
export { computeDeckTransform };

export class SkaterCharacter {
  public root = new THREE.Group();
  private pelvis = new THREE.Group();
  private lowerSpine = new THREE.Group();
  private chest = new THREE.Group();
  private headGroup = new THREE.Group();
  private legL!: TwoBoneLimb;
  private legR!: TwoBoneLimb;
  public rightHandSocket = new THREE.Group();
  private clavicleL = new THREE.Group();
  private clavicleR = new THREE.Group();
  private armL = new THREE.Group();
  private elbowL = new THREE.Group();
  private armR = new THREE.Group();
  private elbowR = new THREE.Group();

  private curPelvisPos = new THREE.Vector3(0, 0.82, 0);
  private curPelvisRot = new THREE.Vector3(0, 1.22, 0);
  private curSpineRot = new THREE.Vector3(-0.14, -0.24, 0);
  private curHeadRot = new THREE.Vector3(0.08, -0.95, 0);
  private curFootL = new THREE.Vector3(0, 0.05, 0.215);
  private curFootR = new THREE.Vector3(0, 0.05, -0.215);
  private curFootLYaw = -0.52;
  private curFootRYaw = 0.12;
  private curArmLRot = new THREE.Vector3(0.2, 0, -0.35);
  private curArmRRot = new THREE.Vector3(-0.2, 0, 0.35);
  private curElbowLRotX = -0.45;
  private curElbowRRotX = -0.45;

  constructor() {
    this.buildVisualSkeleton();
  }

  private buildVisualSkeleton() {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfa783, roughness: 0.58 });
    const hoodieMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.72 });
    const hoodieDarkMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 });

    // 1. Таз (EA Bone 1: Pelvis)
    this.pelvis.position.copy(this.curPelvisPos);
    const hipMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.128, 0.11, 8, 14), pantsMat);
    hipMesh.rotation.z = Math.PI / 2;
    hipMesh.castShadow = true;
    this.pelvis.add(hipMesh);
    this.root.add(this.pelvis);

    // 2. Позвоночник: LowerSpine (EA Bones 2-3) -> Chest (EA Bones 4-5)
    this.lowerSpine.position.set(0, 0.06, 0);
    const waistMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.128, 0.18, 14), hoodieDarkMat);
    waistMesh.position.set(0, 0.09, 0);
    waistMesh.castShadow = true;
    this.lowerSpine.add(waistMesh);
    this.pelvis.add(this.lowerSpine);

    this.chest.position.set(0, 0.18, 0);
    const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.134, 0.28, 16), hoodieMat);
    torsoMesh.position.set(0, 0.14, 0);
    torsoMesh.scale.set(1.06, 1, 0.78);
    torsoMesh.castShadow = true;
    this.chest.add(torsoMesh);

    const hoodMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), hoodieDarkMat);
    hoodMesh.position.set(0, 0.25, 0.105);
    hoodMesh.scale.set(1.15, 0.72, 0.85);
    this.chest.add(hoodMesh);
    this.lowerSpine.add(this.chest);

    // 3. Шея и голова (EA Bones 6-8: Neck -> Head)
    this.headGroup.position.set(0, 0.30, 0);
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.060, 0.08, 12), skinMat);
    neckMesh.position.set(0, 0.03, 0);
    this.headGroup.add(neckMesh);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.102, 16, 14), skinMat);
    headMesh.position.set(0, 0.13, -0.008);
    headMesh.scale.set(0.92, 1.06, 0.98);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    const noseMesh = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.035, 8), skinMat);
    noseMesh.rotation.x = -Math.PI / 2;
    noseMesh.position.set(0, 0.125, -0.106);
    this.headGroup.add(noseMesh);

    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hairBack.position.set(0, 0.132, 0.005);
    hairBack.rotation.x = 0.22;
    this.headGroup.add(hairBack);

    const capCrown = new THREE.Mesh(new THREE.SphereGeometry(0.107, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
    capCrown.position.set(0, 0.145, -0.005);
    capCrown.rotation.x = -0.12;
    this.headGroup.add(capCrown);

    const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.102, 0.012, 14, 1, false, -Math.PI * 0.38, Math.PI * 0.76), capMat);
    capVisor.position.set(0, 0.155, -0.088);
    capVisor.rotation.x = 0.14;
    capVisor.rotation.y = Math.PI;
    this.headGroup.add(capVisor);
    this.chest.add(this.headGroup);

    // 4. Ключицы и руки (EA Bones 9-16: Clavicle -> UpperArm -> ForeArm -> Hand)
    this.clavicleL.position.set(-0.04, 0.25, 0);
    this.clavicleR.position.set(0.04, 0.25, 0);
    this.chest.add(this.clavicleL, this.clavicleR);

    const buildArm = (clavicle: THREE.Group, side: number, shoulderGroup: THREE.Group, elbowGroup: THREE.Group) => {
      shoulderGroup.position.set(side * 0.145, 0, 0);
      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), hoodieMat);
      shoulderGroup.add(shoulderCap);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.044, 0.24, 10), hoodieMat);
      upperArm.position.set(0, -0.125, 0);
      upperArm.castShadow = true;
      shoulderGroup.add(upperArm);

      elbowGroup.position.set(0, -0.25, 0);
      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), hoodieMat);
      elbowGroup.add(elbowCap);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.032, 0.22, 10), skinMat);
      forearm.position.set(0, -0.11, 0);
      forearm.castShadow = true;
      elbowGroup.add(forearm);

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.078, 0.030), skinMat);
      hand.position.set(0, -0.235, 0);
      elbowGroup.add(hand);
      if (side === 1) {
        this.rightHandSocket.position.set(0, -0.235, 0);
        elbowGroup.add(this.rightHandSocket);
      }

      clavicle.add(shoulderGroup);
      shoulderGroup.add(elbowGroup);
    };

    buildArm(this.clavicleL, -1, this.armL, this.elbowL);
    buildArm(this.clavicleR, 1, this.armR, this.elbowR);

    // 5. Ноги (EA Bones 17-24: Thigh -> Calf -> Foot -> Toe)
    const buildLeg = (): TwoBoneLimb => {
      const rootPivot = new THREE.Group();
      const midPivot = new THREE.Group();
      const endPivot = new THREE.Group();

      const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), pantsMat);
      rootPivot.add(hipJoint);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.060, 0.41, 12), pantsMat);
      thigh.position.set(0, -0.205, 0);
      thigh.castShadow = true;
      rootPivot.add(thigh);

      midPivot.position.set(0, -0.41, 0);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), pantsMat);
      midPivot.add(knee);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.045, 0.41, 12), pantsMat);
      calf.position.set(0, -0.205, 0);
      calf.castShadow = true;
      midPivot.add(calf);

      endPivot.position.set(0, -0.41, 0);
      const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.052, 0.235), shoeMat);
      shoeUpper.position.set(0, -0.022, -0.042);
      shoeUpper.castShadow = true;
      const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.018, 0.242), soleMat);
      shoeSole.position.set(0, -0.048, -0.042);
      endPivot.add(shoeUpper, shoeSole);

      this.pelvis.add(rootPivot);
      rootPivot.add(midPivot);
      midPivot.add(endPivot);

      return { rootPivot, midPivot, endPivot, upperLen: 0.41, lowerLen: 0.41 };
    };

    this.legL = buildLeg();
    this.legR = buildLeg();
  }

  public update(snap: SkaterSnapshot, elapsedSec: number, dt = 0.016) {
    const safeDt = Math.min(dt, 0.05);
    const blend = 1 - Math.exp(-24 * safeDt);
    const fastBlend = 1 - Math.exp(-46 * safeDt);

    this.root.rotation.order = 'YXZ';
    if (snap.isOffBoard) {
      this.root.rotation.set(0, snap.yaw, 0);
    } else if (snap.state === 'HANDPLANT') {
      const sideSign = (snap.isGoofy === snap.isSwitch) ? -1 : 1;
      this.root.rotation.set(0, snap.yaw, Math.PI * sideSign);
    } else if (snap.state === 'COFFIN') {
      this.root.rotation.set(snap.boardPitch, snap.yaw, snap.boardRoll * 0.5);
    } else {
      this.root.rotation.set(snap.airPitchSpin, snap.yaw, snap.boardRoll * 0.65);
    }

    const pose = evaluateSkaterMotionGraph(snap, elapsedSec);

    this.curPelvisPos.lerp(pose.pelvisPos, blend);
    this.curPelvisRot.lerp(pose.pelvisRot, blend);
    this.curSpineRot.lerp(pose.spineRot, blend);
    this.curHeadRot.lerp(pose.headRot, blend);

    this.pelvis.position.copy(this.curPelvisPos);
    this.pelvis.rotation.set(this.curPelvisRot.x, this.curPelvisRot.y, this.curPelvisRot.z);

    // Распределяем сгиб спины на два сегмента позвоночника (EA LowerSpine + Chest)
    this.lowerSpine.rotation.set(this.curSpineRot.x * 0.45, this.curSpineRot.y * 0.45, this.curSpineRot.z * 0.45);
    this.chest.rotation.set(this.curSpineRot.x * 0.55, this.curSpineRot.y * 0.55, this.curSpineRot.z * 0.55);
    this.headGroup.rotation.set(this.curHeadRot.x, this.curHeadRot.y, this.curHeadRot.z);

    // Подвижные ключицы: при грэбах подаются вперёд, помогая кистям дотягиваться до деки
    const reachForward = (pose.handLTarget || pose.handRTarget) ? 0.24 : 0.04;
    this.clavicleL.rotation.y = THREE.MathUtils.lerp(this.clavicleL.rotation.y, pose.handLTarget ? -reachForward : 0, blend);
    this.clavicleR.rotation.y = THREE.MathUtils.lerp(this.clavicleR.rotation.y, pose.handRTarget ? reachForward : 0, blend);

    this.curFootL.lerp(pose.footLWorld, fastBlend);
    this.curFootR.lerp(pose.footRWorld, fastBlend);

    this.curFootLYaw = THREE.MathUtils.lerp(this.curFootLYaw, pose.footLYaw, blend);
    this.curFootRYaw = THREE.MathUtils.lerp(this.curFootRYaw, pose.footRYaw, blend);

    const invPelvis = new THREE.Matrix4().compose(
      this.pelvis.position,
      new THREE.Quaternion().setFromEuler(this.pelvis.rotation),
      new THREE.Vector3(1, 1, 1)
    ).invert();

    const leftLocal = this.curFootL.clone().applyMatrix4(invPelvis);
    const rightLocal = this.curFootR.clone().applyMatrix4(invPelvis);

    const kneeSpread = snap.isOffBoard ? 0.5 : 1.0 + snap.crouch * 0.65;
    solveTwoBoneLegIK(this.legL, new THREE.Vector3(-0.088, -0.02, 0), leftLocal, -kneeSpread, this.curFootLYaw);
    solveTwoBoneLegIK(this.legR, new THREE.Vector3(0.088, -0.02, 0), rightLocal, kneeSpread, this.curFootRYaw);

    this.pelvis.updateMatrix();
    this.lowerSpine.updateMatrix();
    this.chest.updateMatrix();
    this.clavicleL.updateMatrix();
    this.clavicleR.updateMatrix();

    const chestToRoot = new THREE.Matrix4()
      .multiplyMatrices(this.pelvis.matrix, this.lowerSpine.matrix)
      .multiply(this.chest.matrix);

    if (pose.handLTarget) {
      const clavLToRoot = chestToRoot.clone().multiply(this.clavicleL.matrix);
      const handLLocal = pose.handLTarget.clone().applyMatrix4(clavLToRoot.invert());
      solveTwoBoneArmIK(this.armL, this.elbowL, new THREE.Vector3(-0.145, 0, 0), handLLocal, pose.elbowLPoleYaw ?? -0.5, 0.25, 0.24);
    } else {
      this.curArmLRot.lerp(pose.armLRot, blend);
      this.curElbowLRotX = THREE.MathUtils.lerp(this.curElbowLRotX, pose.elbowLX, blend);
      this.armL.rotation.set(this.curArmLRot.x, this.curArmLRot.y, this.curArmLRot.z);
      this.elbowL.rotation.set(this.curElbowLRotX, 0, 0);
    }

    if (pose.handRTarget) {
      const clavRToRoot = chestToRoot.clone().multiply(this.clavicleR.matrix);
      const handRLocal = pose.handRTarget.clone().applyMatrix4(clavRToRoot.invert());
      solveTwoBoneArmIK(this.armR, this.elbowR, new THREE.Vector3(0.145, 0, 0), handRLocal, pose.elbowRPoleYaw ?? 0.5, 0.25, 0.24);
    } else {
      this.curArmRRot.lerp(pose.armRRot, blend);
      this.curElbowRRotX = THREE.MathUtils.lerp(this.curElbowRRotX, pose.elbowRX, blend);
      this.armR.rotation.set(this.curArmRRot.x, this.curArmRRot.y, this.curArmRRot.z);
      this.elbowR.rotation.set(this.curElbowRRotX, 0, 0);
    }
  }
}
