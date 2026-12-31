import * as THREE from 'three';
import { SkaterSnapshot } from '../core/types';
import { solveTwoBoneLegIK, solveTwoBoneArmIK, TwoBoneLimb } from './ikSolver';
import { computeDeckTransform, evaluateSkaterMotionGraph } from './skaterMotionGraph';

export { computeDeckTransform };

export class SkaterCharacter {
  public root = new THREE.Group();
  // Сокет правой кисти (SkaterRightHandPres в Skate 3) для ношения деки в режиме Off-Board
  public rightHandSocket = new THREE.Group();

  private pelvis = new THREE.Group();
  private spine = new THREE.Group();
  private headGroup = new THREE.Group();
  private armL = new THREE.Group();
  private elbowL = new THREE.Group();
  private armR = new THREE.Group();
  private elbowR = new THREE.Group();
  private legL: TwoBoneLimb;
  private legR: TwoBoneLimb;

  private readonly THIGH_LEN = 0.41;
  private readonly SHIN_LEN = 0.41;

  private curPelvisPos = new THREE.Vector3(0, 0.75, 0);
  private curPelvisRot = new THREE.Vector3(0, 1.28, 0);
  private curSpineRot = new THREE.Vector3(0.15, -0.28, 0);
  private curHeadRot = new THREE.Vector3(-0.1, -1.0, 0);
  private curArmLRot = new THREE.Vector3(0.28, 0, 0.32);
  private curElbowLRotX = -0.58;
  private curArmRRot = new THREE.Vector3(-0.24, 0, -0.32);
  private curElbowRRotX = -0.52;
  private curFootL = new THREE.Vector3(0, 0.052, -0.215);
  private curFootR = new THREE.Vector3(0, 0.052, 0.215);
  private curFootLYaw = -0.44;
  private curFootRYaw = -1.48;

  constructor() {
    this.root.rotation.order = 'YXZ';
    this.pelvis.rotation.order = 'YXZ';
    this.spine.rotation.order = 'YXZ';
    this.headGroup.rotation.order = 'YXZ';
    this.armL.rotation.order = 'YXZ';
    this.armR.rotation.order = 'YXZ';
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

    // Естественные человеческие пропорции таза, талии и грудной клетки
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.19, 14), jeansMat);
    hips.scale.set(1.04, 1, 0.78);
    hips.castShadow = true;
    this.pelvis.add(hips);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.147, 0.147, 0.03, 14), beltMat);
    belt.position.set(0, 0.075, 0);
    belt.scale.set(1.04, 1, 0.79);
    this.pelvis.add(belt);

    this.spine.position.set(0, 0.08, 0);
    this.pelvis.add(this.spine);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.146, 0.48, 14), hoodieMat);
    torso.position.set(0, 0.245, 0);
    torso.scale.set(1.05, 1, 0.74);
    torso.castShadow = true;
    this.spine.add(torso);

    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.148, 0.055, 14), hoodieDarkMat);
    hem.position.set(0, 0.03, 0);
    hem.scale.set(1.04, 1, 0.77);
    this.spine.add(hem);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.04), hoodieDarkMat);
    pocket.position.set(0, 0.13, -0.105);
    this.spine.add(pocket);

    const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.153, 0.05, 14), accentMat);
    chestStripe.position.set(0, 0.27, 0);
    chestStripe.scale.set(1.05, 1, 0.75);
    this.spine.add(chestStripe);

    [-0.035, 0.035].forEach((xOff) => {
      const stringMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), soleMat);
      stringMesh.position.set(xOff, 0.39, -0.135);
      stringMesh.rotation.x = -0.14;
      this.spine.add(stringMesh);
    });

    // Чистый воротник свитшота без выступающего капюшона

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

    this.armL.position.set(-0.182, 0.435, 0);
    this.spine.add(this.armL);
    this.buildSeamlessArm(this.armL, this.elbowL, hoodieMat, hoodieDarkMat, skinMat);

    this.armR.position.set(0.182, 0.435, 0);
    this.spine.add(this.armR);
    this.buildSeamlessArm(this.armR, this.elbowR, hoodieMat, hoodieDarkMat, skinMat);

    this.rightHandSocket.position.set(0.045, -0.265, 0);
    this.rightHandSocket.rotation.set(Math.PI / 2 - 0.10, 0, -Math.PI / 2, 'YXZ');
    this.elbowR.add(this.rightHandSocket);

    // Честные левая (legL) и правая (legR) ноги без скрещивания при смене стойки!
    this.legL = this.buildSeamlessLeg(jeansMat, shoeMat, soleMat);
    this.legR = this.buildSeamlessLeg(jeansMat, shoeMat, soleMat);
  }

  private buildSeamlessArm(
    shoulder: THREE.Group,
    elbow: THREE.Group,
    sleeveMat: THREE.Material,
    cuffMat: THREE.Material,
    skinMat: THREE.Material
  ) {
    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), sleeveMat);
    shoulder.add(shoulderJoint);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.24, 10), sleeveMat);
    upperArm.position.set(0, -0.125, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), sleeveMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.20, 10), sleeveMat);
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

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.084, this.SHIN_LEN, 12), pantsMat);
    shin.position.set(0, -this.SHIN_LEN / 2, 0);
    shin.castShadow = true;
    midPivot.add(shin);

    const endPivot = new THREE.Group();
    endPivot.position.set(0, -this.SHIN_LEN, 0);
    midPivot.add(endPivot);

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
    const safeDt = Math.min(dt, 0.05);
    const blend = 1 - Math.exp(-22 * safeDt);
    const fastBlend = 1 - Math.exp(-44 * safeDt);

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
    this.spine.rotation.set(this.curSpineRot.x, this.curSpineRot.y, this.curSpineRot.z);
    this.headGroup.rotation.set(this.curHeadRot.x, this.curHeadRot.y, this.curHeadRot.z);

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

    const kneeSpread = snap.isOffBoard ? 1.0 : 1.05 + snap.crouch * 0.85;
    solveTwoBoneLegIK(this.legL, new THREE.Vector3(-0.088, -0.02, 0), leftLocal, -kneeSpread, this.curFootLYaw);
    solveTwoBoneLegIK(this.legR, new THREE.Vector3(0.088, -0.02, 0), rightLocal, kneeSpread, this.curFootRYaw);

    this.pelvis.updateMatrix();
    this.spine.updateMatrix();
    const spineToRoot = new THREE.Matrix4().multiplyMatrices(this.pelvis.matrix, this.spine.matrix);
    const rootToSpine = spineToRoot.clone().invert();

    if (pose.handLTarget) {
      const handLLocal = pose.handLTarget.clone().applyMatrix4(rootToSpine);
      solveTwoBoneArmIK(this.armL, this.elbowL, new THREE.Vector3(-0.182, 0.435, 0), handLLocal, pose.elbowLPoleYaw ?? -0.5, 0.25, 0.24);
    } else {
      this.curArmLRot.lerp(pose.armLRot, blend);
      this.curElbowLRotX = THREE.MathUtils.lerp(this.curElbowLRotX, pose.elbowLX, blend);
      this.armL.rotation.set(this.curArmLRot.x, this.curArmLRot.y, this.curArmLRot.z);
      this.elbowL.rotation.set(this.curElbowLRotX, 0, 0);
    }

    if (pose.handRTarget) {
      const handRLocal = pose.handRTarget.clone().applyMatrix4(rootToSpine);
      solveTwoBoneArmIK(this.armR, this.elbowR, new THREE.Vector3(0.182, 0.435, 0), handRLocal, pose.elbowRPoleYaw ?? 0.5, 0.25, 0.24);
    } else {
      this.curArmRRot.lerp(pose.armRRot, blend);
      this.curElbowRRotX = THREE.MathUtils.lerp(this.curElbowRRotX, pose.elbowRX, blend);
      this.armR.rotation.set(this.curArmRRot.x, this.curArmRRot.y, this.curArmRRot.z);
      this.elbowR.rotation.set(this.curElbowRRotX, 0, 0);
    }
  }
}
