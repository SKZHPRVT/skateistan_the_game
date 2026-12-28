import * as THREE from 'three';

export interface SkaterPoseState {
  time: number;
  speed: number;
  steer: number;
  crouch: number;
  landingCompress: number;
  isGrounded: boolean;
  isPushing: boolean;
  pushPhase: number;
  isGoofy: boolean;
  isSwitch: boolean;
  upperBodyYaw: number;
  boardRoll: number;
  boardPitch: number;
  airProgress: number;
  popSnapPitch: number;
  isCaught: boolean;
  grabId: string;
  grabSide: 'NONE' | 'LT' | 'RT' | 'BOTH';
  grabPitch: number;
  grabRoll: number;
  armLift: number;
  isTweaked: boolean;
  isCoffin: boolean;
  isGrinding: boolean;
  grindBalance: number;
  isPowersliding: boolean;
}

export class SkaterRig {
  public root = new THREE.Group();
  private bones: THREE.Bone[] = [];
  private pelvisBone!: THREE.Bone;
  private spineBone!: THREE.Bone;
  private headBone!: THREE.Bone;
  private armLBone!: THREE.Bone;
  private elbowLBone!: THREE.Bone;
  private armRBone!: THREE.Bone;
  private elbowRBone!: THREE.Bone;
  private hipFBone!: THREE.Bone;
  private kneeFBone!: THREE.Bone;
  private ankleFBone!: THREE.Bone;
  private hipBBone!: THREE.Bone;
  private kneeBBone!: THREE.Bone;
  private ankleBBone!: THREE.Bone;

  private readonly THIGH_LEN = 0.41;
  private readonly SHIN_LEN = 0.41;

  constructor() {
    this.buildSkinnedCharacter();
  }

  private createBone(name: string, parent: THREE.Bone | null, x: number, y: number, z: number): THREE.Bone {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    this.bones.push(b);
    return b;
  }

  private buildSkinnedCharacter() {
    // 0: pelvis
    this.pelvisBone = this.createBone('pelvis', null, 0, 0.84, 0);
    // 1: spine
    this.spineBone = this.createBone('spine', this.pelvisBone, 0, 0.1, 0);
    // 2: head
    this.headBone = this.createBone('head', this.spineBone, 0, 0.52, 0);

    // 3, 4: left arm
    this.armLBone = this.createBone('armL', this.spineBone, -0.2, 0.44, 0);
    this.elbowLBone = this.createBone('elbowL', this.armLBone, 0, -0.26, 0);

    // 5, 6: right arm
    this.armRBone = this.createBone('armR', this.spineBone, 0.2, 0.44, 0);
    this.elbowRBone = this.createBone('elbowR', this.armRBone, 0, -0.26, 0);

    // 7, 8, 9: front leg
    this.hipFBone = this.createBone('hipF', this.pelvisBone, -0.09, -0.02, 0);
    this.kneeFBone = this.createBone('kneeF', this.hipFBone, 0, -this.THIGH_LEN, 0);
    this.ankleFBone = this.createBone('ankleF', this.kneeFBone, 0, -this.SHIN_LEN, 0);

    // 10, 11, 12: back leg
    this.hipBBone = this.createBone('hipB', this.pelvisBone, 0.09, -0.02, 0);
    this.kneeBBone = this.createBone('kneeB', this.hipBBone, 0, -this.THIGH_LEN, 0);
    this.ankleBBone = this.createBone('ankleB', this.kneeBBone, 0, -this.SHIN_LEN, 0);

    // Собираем единый цельный скин-меш с плавными суставами (без разрывов и торчащих шаров)
    const positions: number[] = [];
    const colors: number[] = [];
    const skinIndices: number[] = [];
    const skinWeights: number[] = [];
    const indices: number[] = [];

    const addTube = (
      rings: { center: [number, number, number]; rx: number; rz: number; color: number; b0: number; b1: number; w1: number }[],
      segs = 14
    ) => {
      const baseVert = positions.length / 3;
      const cTmp = new THREE.Color();
      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r];
        cTmp.setHex(ring.color);
        for (let s = 0; s <= segs; s++) {
          const a = (s / segs) * Math.PI * 2;
          const vx = ring.center[0] + Math.cos(a) * ring.rx;
          const vy = ring.center[1];
          const vz = ring.center[2] + Math.sin(a) * ring.rz;
          positions.push(vx, vy, vz);
          colors.push(cTmp.r, cTmp.g, cTmp.b);
          skinIndices.push(ring.b0, ring.b1, 0, 0);
          skinWeights.push(1 - ring.w1, ring.w1, 0, 0);
        }
      }
      const stride = segs + 1;
      for (let r = 0; r < rings.length - 1; r++) {
        for (let s = 0; s < segs; s++) {
          const a = baseVert + r * stride + s;
          const b = a + 1;
          const c = baseVert + (r + 1) * stride + s;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
    };

    const HOODIE = 0x1e293b;
    const STRIPE = 0xf59e0b;
    const JEANS = 0x334155;
    const SKIN = 0xf1c27d;
    const CAP = 0xdc2626;
    const SHOE = 0xf8fafc;

    // 1. Цельный торс + таз (плавный переход от пояса джинсов к худи и плечам)
    addTube([
      { center: [0, 0.78, 0], rx: 0.145, rz: 0.105, color: JEANS, b0: 0, b1: 1, w1: 0.0 },
      { center: [0, 0.88, 0], rx: 0.16, rz: 0.115, color: JEANS, b0: 0, b1: 1, w1: 0.25 },
      { center: [0, 0.96, 0], rx: 0.17, rz: 0.125, color: HOODIE, b0: 0, b1: 1, w1: 0.65 },
      { center: [0, 1.12, 0], rx: 0.18, rz: 0.13, color: STRIPE, b0: 1, b1: 1, w1: 0.0 },
      { center: [0, 1.32, 0], rx: 0.195, rz: 0.135, color: HOODIE, b0: 1, b1: 1, w1: 0.0 },
      { center: [0, 1.44, 0], rx: 0.13, rz: 0.095, color: HOODIE, b0: 1, b1: 2, w1: 0.5 },
      { center: [0, 1.48, 0], rx: 0.06, rz: 0.06, color: SKIN, b0: 2, b1: 2, w1: 0.0 }
    ]);

    // 2. Голова и кепка
    addTube([
      { center: [0, 1.47, 0], rx: 0.065, rz: 0.065, color: SKIN, b0: 2, b1: 2, w1: 0 },
      { center: [0, 1.54, 0], rx: 0.112, rz: 0.118, color: SKIN, b0: 2, b1: 2, w1: 0 },
      { center: [0, 1.62, 0], rx: 0.118, rz: 0.125, color: CAP, b0: 2, b1: 2, w1: 0 },
      { center: [0, 1.68, 0], rx: 0.09, rz: 0.095, color: CAP, b0: 2, b1: 2, w1: 0 },
      { center: [0, 1.71, 0], rx: 0.01, rz: 0.01, color: CAP, b0: 2, b1: 2, w1: 0 }
    ]);

    // 3. Цельная левая рука с плавным локтем и манжетой
    addTube([
      { center: [-0.2, 1.38, 0], rx: 0.062, rz: 0.062, color: HOODIE, b0: 1, b1: 3, w1: 0.6 },
      { center: [-0.2, 1.24, 0], rx: 0.056, rz: 0.056, color: HOODIE, b0: 3, b1: 3, w1: 0 },
      { center: [-0.2, 1.12, 0], rx: 0.052, rz: 0.052, color: HOODIE, b0: 3, b1: 4, w1: 0.5 },
      { center: [-0.2, 0.98, 0], rx: 0.046, rz: 0.046, color: HOODIE, b0: 4, b1: 4, w1: 0 },
      { center: [-0.2, 0.91, 0], rx: 0.036, rz: 0.042, color: SKIN, b0: 4, b1: 4, w1: 0 },
      { center: [-0.2, 0.86, 0], rx: 0.015, rz: 0.02, color: SKIN, b0: 4, b1: 4, w1: 0 }
    ]);

    // 4. Цельная правая рука с плавным локтем и манжетой
    addTube([
      { center: [0.2, 1.38, 0], rx: 0.062, rz: 0.062, color: HOODIE, b0: 1, b1: 5, w1: 0.6 },
      { center: [0.2, 1.24, 0], rx: 0.056, rz: 0.056, color: HOODIE, b0: 5, b1: 5, w1: 0 },
      { center: [0.2, 1.12, 0], rx: 0.052, rz: 0.052, color: HOODIE, b0: 5, b1: 6, w1: 0.5 },
      { center: [0.2, 0.98, 0], rx: 0.046, rz: 0.046, color: HOODIE, b0: 6, b1: 6, w1: 0 },
      { center: [0.2, 0.91, 0], rx: 0.036, rz: 0.042, color: SKIN, b0: 6, b1: 6, w1: 0 },
      { center: [0.2, 0.86, 0], rx: 0.015, rz: 0.02, color: SKIN, b0: 6, b1: 6, w1: 0 }
    ]);

    // 5. Цельная передняя нога (бедро -> колено -> широкая штанина -> кед)
    addTube([
      { center: [-0.09, 0.82, 0], rx: 0.082, rz: 0.082, color: JEANS, b0: 0, b1: 7, w1: 0.65 },
      { center: [-0.09, 0.62, 0], rx: 0.076, rz: 0.076, color: JEANS, b0: 7, b1: 7, w1: 0 },
      { center: [-0.09, 0.41, 0], rx: 0.072, rz: 0.072, color: JEANS, b0: 7, b1: 8, w1: 0.5 },
      { center: [-0.09, 0.2, 0], rx: 0.068, rz: 0.068, color: JEANS, b0: 8, b1: 8, w1: 0 },
      { center: [-0.09, 0.06, -0.02], rx: 0.058, rz: 0.11, color: SHOE, b0: 9, b1: 9, w1: 0 },
      { center: [-0.09, 0.01, -0.03], rx: 0.06, rz: 0.115, color: SHOE, b0: 9, b1: 9, w1: 0 }
    ]);

    // 6. Цельная задняя нога (бедро -> колено -> широкая штанина -> кед)
    addTube([
      { center: [0.09, 0.82, 0], rx: 0.082, rz: 0.082, color: JEANS, b0: 0, b1: 10, w1: 0.65 },
      { center: [0.09, 0.62, 0], rx: 0.076, rz: 0.076, color: JEANS, b0: 10, b1: 10, w1: 0 },
      { center: [0.09, 0.41, 0], rx: 0.072, rz: 0.072, color: JEANS, b0: 10, b1: 11, w1: 0.5 },
      { center: [0.09, 0.2, 0], rx: 0.068, rz: 0.068, color: JEANS, b0: 11, b1: 11, w1: 0 },
      { center: [0.09, 0.06, -0.02], rx: 0.058, rz: 0.11, color: SHOE, b0: 12, b1: 12, w1: 0 },
      { center: [0.09, 0.01, -0.03], rx: 0.06, rz: 0.115, color: SHOE, b0: 12, b1: 12, w1: 0 }
    ]);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const skinnedMesh = new THREE.SkinnedMesh(geo, mat);
    skinnedMesh.castShadow = true;
    skinnedMesh.frustumCulled = false;

    const skeleton = new THREE.Skeleton(this.bones);
    skinnedMesh.add(this.pelvisBone);
    skinnedMesh.bind(skeleton);
    this.root.add(skinnedMesh);
  }

  private solveLegIK(
    hip: THREE.Bone,
    knee: THREE.Bone,
    ankle: THREE.Bone,
    hipLocal: THREE.Vector3,
    footTargetLocal: THREE.Vector3,
    kneeOutX: number,
    footYawOffset = 0
  ) {
    hip.position.copy(hipLocal);
    const toFoot = new THREE.Vector3().subVectors(footTargetLocal, hipLocal);
    const maxLen = this.THIGH_LEN + this.SHIN_LEN - 0.012;
    const dist = THREE.MathUtils.clamp(toFoot.length(), 0.22, maxLen);

    const cosKnee = THREE.MathUtils.clamp(
      (this.THIGH_LEN * this.THIGH_LEN + this.SHIN_LEN * this.SHIN_LEN - dist * dist) /
        (2 * this.THIGH_LEN * this.SHIN_LEN),
      -1,
      1
    );
    const kneeBend = Math.PI - Math.acos(cosKnee);

    const cosHip = THREE.MathUtils.clamp(
      (this.THIGH_LEN * this.THIGH_LEN + dist * dist - this.SHIN_LEN * this.SHIN_LEN) /
        (2 * this.THIGH_LEN * dist),
      -1,
      1
    );
    const hipFlex = Math.acos(cosHip);

    const dir = toFoot.clone().normalize();
    const pitchToFoot = Math.atan2(-dir.z, -dir.y);
    const rollToFoot = Math.atan2(dir.x, Math.hypot(dir.y, dir.z));

    hip.rotation.set(pitchToFoot - hipFlex, 0, rollToFoot + kneeOutX * 0.14);
    knee.rotation.set(kneeBend, 0, 0);
    ankle.rotation.set(-(pitchToFoot - hipFlex + kneeBend), footYawOffset, -rollToFoot);
  }

  public update(state: SkaterPoseState) {
    const sideSign = state.isGoofy ? -1 : 1;

    if (state.isCoffin) {
      this.root.position.set(0, 0.16, 0.04);
      this.root.rotation.set(-Math.PI / 2.08, sideSign * (Math.PI * 0.45), 0);
      this.pelvisBone.position.set(0, 0.72, 0);
      this.spineBone.rotation.set(0, 0, 0);
      this.headBone.rotation.set(0.35, 0, 0);
      this.solveLegIK(this.hipFBone, this.kneeFBone, this.ankleFBone, new THREE.Vector3(-0.09, -0.02, 0), new THREE.Vector3(-0.09, -0.76, -0.15), -1);
      this.solveLegIK(this.hipBBone, this.kneeBBone, this.ankleBBone, new THREE.Vector3(0.09, -0.02, 0), new THREE.Vector3(0.09, -0.76, -0.15), 1);
      return;
    }

    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, state.boardRoll * 0.72);

    const idleBob = state.isGrounded && state.speed < 0.4 ? Math.sin(state.time * 2.4) * 0.015 : 0;
    const roadVib = state.isGrounded && state.speed > 1.0 ? Math.sin(state.time * 22.0) * 0.008 * Math.min(1, state.speed / 12) : 0;

    const baseCrouch = 0.09;
    let airTuck = 0;
    if (!state.isGrounded) {
      if (state.airProgress < 0.14) {
        airTuck = 0.04;
      } else if (!state.isCaught) {
        airTuck = Math.sin(Math.min(1, (state.airProgress - 0.14) / 0.65) * Math.PI) * 0.28;
      } else {
        airTuck = 0.11;
      }
    }

    const squat = Math.min(
      0.34,
      baseCrouch + state.crouch * 0.22 + state.landingCompress * 0.22 + airTuck + idleBob + roadVib
    );

    const pelvisY = 0.82 - squat + airTuck * 0.72;
    this.pelvisBone.position.set(state.steer * 0.065, pelvisY, 0);

    const pushPelvisTurn = state.isPushing ? -sideSign * 0.62 : 0;
    const stancePelvisYaw = sideSign * 1.28 + pushPelvisTurn;
    this.pelvisBone.rotation.set(
      state.boardPitch * 0.35 + (state.grabId === 'GRAB_METHOD' ? -0.25 : 0),
      stancePelvisYaw + state.upperBodyYaw * 0.35,
      -state.steer * 0.2 + (state.isGrinding ? -state.grindBalance * 0.25 : 0)
    );

    const forwardLean = 0.13 + squat * 0.8 + (state.isPushing ? 0.24 : 0) + state.grabPitch * 0.32;
    this.spineBone.rotation.set(
      forwardLean,
      -sideSign * 0.25 + state.upperBodyYaw * 0.65,
      state.grabRoll * 0.35 + (state.isGrinding ? -state.grindBalance * 0.35 : 0)
    );
    this.headBone.rotation.set(
      -forwardLean * 0.72,
      -stancePelvisYaw + sideSign * 0.25 - state.upperBodyYaw * 0.5,
      0
    );

    const frontBoltWorld = new THREE.Vector3(0, 0.055, -0.21);
    const backBoltWorld = new THREE.Vector3(0, 0.055, 0.22);

    if (!state.isGrounded) {
      if (state.airProgress < 0.14) {
        frontBoltWorld.y += 0.14;
        backBoltWorld.y -= 0.02;
      } else {
        const lift = airTuck * 0.82;
        frontBoltWorld.y += lift;
        backBoltWorld.y += lift;
      }

      if (state.grabId === 'GRAB_BENIHANA' || state.grabId === 'GRAB_CHRIST_AIR') {
        backBoltWorld.set(sideSign * 0.24, frontBoltWorld.y - 0.18, 0.34);
      } else if (state.grabId === 'GRAB_JUDO' || state.grabId === 'GRAB_MADONNA') {
        frontBoltWorld.set(-sideSign * 0.26, backBoltWorld.y - 0.14, -0.32);
      }
    }

    if (state.isPushing) {
      const swing = Math.sin(state.pushPhase * Math.PI * 2);
      const pushSideX = sideSign * 0.23;
      if (state.isSwitch) {
        frontBoltWorld.set(pushSideX, 0.03 + Math.max(0, swing) * 0.11, -0.14 - swing * 0.36);
      } else {
        backBoltWorld.set(pushSideX, 0.03 + Math.max(0, swing) * 0.11, 0.12 - swing * 0.36);
      }
    }

    const invPelvis = new THREE.Matrix4().compose(
      this.pelvisBone.position,
      new THREE.Quaternion().setFromEuler(this.pelvisBone.rotation),
      new THREE.Vector3(1, 1, 1)
    ).invert();

    const frontTargetLocal = frontBoltWorld.clone().applyMatrix4(invPelvis);
    const backTargetLocal = backBoltWorld.clone().applyMatrix4(invPelvis);

    const frontFootYaw = state.isPushing ? -sideSign * 0.9 : -sideSign * 0.42;
    this.solveLegIK(this.hipFBone, this.kneeFBone, this.ankleFBone, new THREE.Vector3(-0.09, -0.02, 0), frontTargetLocal, -1, frontFootYaw);
    this.solveLegIK(this.hipBBone, this.kneeBBone, this.ankleBBone, new THREE.Vector3(0.09, -0.02, 0), backTargetLocal, 1, 0);

    if (state.grabId === 'GRAB_CHRIST_AIR' || state.grabId === 'GRAB_SUPERDUDE') {
      this.armLBone.rotation.set(0, 0, 1.48);
      this.elbowLBone.rotation.set(0, 0, 0);
      this.armRBone.rotation.set(0, 0, -1.48);
      this.elbowRBone.rotation.set(0, 0, 0);
    } else if (state.grabSide !== 'NONE') {
      if (state.grabSide === 'RT' || state.grabSide === 'BOTH') {
        this.armRBone.rotation.set(-0.92, 0, -0.22);
        this.elbowRBone.rotation.set(-0.68, 0, 0);
        this.armLBone.rotation.set(0.22, 0, 0.72 + state.armLift * 0.65);
        this.elbowLBone.rotation.set(-0.32, 0, 0);
      } else {
        this.armLBone.rotation.set(-0.92, 0, 0.22);
        this.elbowLBone.rotation.set(-0.68, 0, 0);
        this.armRBone.rotation.set(0.22, 0, -0.72 - state.armLift * 0.65);
        this.elbowRBone.rotation.set(-0.32, 0, 0);
      }
    } else if (state.isPushing) {
      const swing = Math.sin(state.pushPhase * Math.PI * 2);
      this.armLBone.rotation.set(swing * 0.68, 0, 0.24);
      this.elbowLBone.rotation.set(-0.58, 0, 0);
      this.armRBone.rotation.set(-swing * 0.68, 0, -0.24);
      this.elbowRBone.rotation.set(-0.58, 0, 0);
    } else {
      const grindSwing = state.isGrinding ? state.grindBalance * 0.35 : 0;
      const balanceSpread = state.isGrinding ? 0.78 : !state.isGrounded ? 0.58 : 0.2 + squat * 0.55;
      this.armLBone.rotation.set(0.12, 0, balanceSpread + grindSwing);
      this.elbowLBone.rotation.set(-0.42, 0, 0);
      this.armRBone.rotation.set(-0.12, 0, -balanceSpread + grindSwing);
      this.elbowRBone.rotation.set(-0.42, 0, 0);
    }
  }
}
