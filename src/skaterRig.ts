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
  airProgress: number;       // 0..1 прогресс полета
  popSnapPitch: number;      // Задир носа деки при щелчке тейлом
  isCaught: boolean;         // Доска поймана ногами в воздухе
  grabId: string;            // ID активного грэба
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

interface LegLimb {
  hipPivot: THREE.Group;
  kneePivot: THREE.Group;
  anklePivot: THREE.Group;
}

export class SkaterRig {
  public root = new THREE.Group();
  private pelvis = new THREE.Group();
  private spine = new THREE.Group();
  private headGroup = new THREE.Group();
  private armL = new THREE.Group();
  private elbowL = new THREE.Group();
  private armR = new THREE.Group();
  private elbowR = new THREE.Group();
  private legFront: LegLimb;
  private legBack: LegLimb;

  private readonly THIGH_LEN = 0.41;
  private readonly SHIN_LEN = 0.41;

  constructor() {
    this.root.add(this.pelvis);

    const hoodieMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfdba74 });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const soleMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });

    const hipsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.15, 0.21), pantsMat);
    hipsMesh.castShadow = true;
    this.pelvis.add(hipsMesh);

    this.spine.position.set(0, 0.08, 0);
    this.pelvis.add(this.spine);

    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.35, 4, 10), hoodieMat);
    chest.position.set(0, 0.25, 0);
    chest.castShadow = true;
    this.spine.add(chest);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.23), stripeMat);
    stripe.position.set(0, 0.21, 0);
    this.spine.add(stripe);

    this.headGroup.position.set(0, 0.54, 0);
    this.spine.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 12), skinMat);
    head.position.set(0, 0.11, 0);
    head.castShadow = true;
    this.headGroup.add(head);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.123, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
    cap.position.set(0, 0.12, 0);
    this.headGroup.add(cap);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.095), capMat);
    visor.position.set(0, 0.135, 0.115);
    visor.rotation.x = 0.2;
    this.headGroup.add(visor);

    this.armL.position.set(-0.195, 0.43, 0);
    this.spine.add(this.armL);
    this.buildArm(this.armL, this.elbowL, hoodieMat, skinMat);

    this.armR.position.set(0.195, 0.43, 0);
    this.spine.add(this.armR);
    this.buildArm(this.armR, this.elbowR, hoodieMat, skinMat);

    this.legFront = this.buildLeg(pantsMat, shoeMat, soleMat);
    this.legBack = this.buildLeg(pantsMat, shoeMat, soleMat);
  }

  private buildArm(shoulder: THREE.Group, elbow: THREE.Group, sleeveMat: THREE.Material, handMat: THREE.Material) {
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.21, 4, 8), sleeveMat);
    upper.position.set(0, -0.125, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.19, 4, 8), sleeveMat);
    lower.position.set(0, -0.115, 0);
    lower.castShadow = true;
    elbow.add(lower);

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), handMat);
    fist.position.set(0, -0.23, 0);
    elbow.add(fist);
  }

  private buildLeg(pantsMat: THREE.Material, shoeMat: THREE.Material, soleMat: THREE.Material): LegLimb {
    const hipPivot = new THREE.Group();
    this.pelvis.add(hipPivot);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.29, 4, 8), pantsMat);
    thigh.position.set(0, -this.THIGH_LEN / 2, 0);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -this.THIGH_LEN, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.29, 4, 8), pantsMat);
    shin.position.set(0, -this.SHIN_LEN / 2, 0);
    shin.castShadow = true;
    kneePivot.add(shin);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -this.SHIN_LEN, 0);
    kneePivot.add(anklePivot);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.062, 0.22), shoeMat);
    shoe.position.set(0, -0.024, -0.035);
    shoe.castShadow = true;
    anklePivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.109, 0.018, 0.224), soleMat);
    sole.position.set(0, -0.052, -0.035);
    anklePivot.add(sole);

    return { hipPivot, kneePivot, anklePivot };
  }

  private solveLegIK(
    limb: LegLimb,
    hipLocal: THREE.Vector3,
    footTargetLocal: THREE.Vector3,
    kneeOutX: number,
    footYawOffset = 0
  ) {
    limb.hipPivot.position.copy(hipLocal);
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

    limb.hipPivot.rotation.set(pitchToFoot - hipFlex, 0, rollToFoot + kneeOutX * 0.14);
    limb.kneePivot.rotation.set(kneeBend, 0, 0);
    limb.anklePivot.rotation.set(-(pitchToFoot - hipFlex + kneeBend), footYawOffset, -rollToFoot);
  }

  public update(state: SkaterPoseState) {
    const sideSign = state.isGoofy ? -1 : 1;

    if (state.isCoffin) {
      this.root.position.set(0, 0.16, 0.04);
      this.root.rotation.set(-Math.PI / 2.08, sideSign * (Math.PI * 0.45), 0);
      this.pelvis.position.set(0, 0.72, 0);
      this.spine.rotation.set(0, 0, 0);
      this.headGroup.rotation.set(0.35, 0, 0);
      this.solveLegIK(this.legFront, new THREE.Vector3(-0.085, -0.04, 0), new THREE.Vector3(-0.09, -0.76, -0.15), -1);
      this.solveLegIK(this.legBack, new THREE.Vector3(0.085, -0.04, 0), new THREE.Vector3(0.09, -0.76, -0.15), 1);
      return;
    }

    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, state.boardRoll * 0.72);

    // 1. Живой баланс на месте (Idle) и микро-вибрация коленей на скорости
    const idleBob = state.isGrounded && state.speed < 0.4 ? Math.sin(state.time * 2.4) * 0.015 : 0;
    const roadVib = state.isGrounded && state.speed > 1.0 ? Math.sin(state.time * 22.0) * 0.008 * Math.min(1, state.speed / 12) : 0;

    // 2. Пофазный присед и поджатие коленей в прыжке (Pop Snap -> Apex Tuck -> Catch -> Landing)
    const baseCrouch = 0.085;
    let airTuck = 0;
    if (!state.isGrounded) {
      if (state.airProgress < 0.14) {
        // Фаза щелчка тейлом: задняя нога выпрямляется для удара об асфальт
        airTuck = 0.04;
      } else if (!state.isCaught) {
        // Пик полета: колени высоко подтянуты к груди
        airTuck = Math.sin(Math.min(1, (state.airProgress - 0.14) / 0.65) * Math.PI) * 0.28;
      } else {
        // Доска поймана (Catch): ноги готовы к приземлению
        airTuck = 0.11;
      }
    }

    const squat = Math.min(
      0.34,
      baseCrouch + state.crouch * 0.22 + state.landingCompress * 0.22 + airTuck + idleBob + roadVib
    );

    const pelvisY = 0.82 - squat + airTuck * 0.72;
    this.pelvis.position.set(state.steer * 0.065, pelvisY, 0);

    // Боковая скейтерская стойка: в покое ~75°, при толчке ногой таз разворачивается вперед (~35°)
    const pushPelvisTurn = state.isPushing ? -sideSign * 0.62 : 0;
    const stancePelvisYaw = sideSign * 1.28 + pushPelvisTurn;
    this.pelvis.rotation.set(
      state.boardPitch * 0.35 + (state.grabId === 'GRAB_METHOD' ? -0.25 : 0),
      stancePelvisYaw + state.upperBodyYaw * 0.35,
      -state.steer * 0.2 + (state.isGrinding ? -state.grindBalance * 0.25 : 0)
    );

    // 3. Торс и голова: плечи работают на баланс, голова смотрит строго вперед по траектории
    const forwardLean = 0.13 + squat * 0.8 + (state.isPushing ? 0.24 : 0) + state.grabPitch * 0.32;
    this.spine.rotation.set(
      forwardLean,
      -sideSign * 0.25 + state.upperBodyYaw * 0.65,
      state.grabRoll * 0.35 + (state.isGrinding ? -state.grindBalance * 0.35 : 0)
    );
    this.headGroup.rotation.set(
      -forwardLean * 0.72,
      -stancePelvisYaw + sideSign * 0.25 - state.upperBodyYaw * 0.5,
      0
    );

    // 4. Позиции кед на деке (внутри ширины деки, с правильным разворотом носков)
    const frontBoltWorld = new THREE.Vector3(0, 0.068, -0.21);
    const backBoltWorld = new THREE.Vector3(0, 0.068, 0.22);

    if (!state.isGrounded) {
      if (state.airProgress < 0.14) {
        // Щелчок тейлом: передняя нога тянется вверх, задняя бьет вниз по тейлу
        frontBoltWorld.y += 0.14;
        backBoltWorld.y -= 0.02;
      } else {
        // В полете ступни поднимаются вслед за декой
        const lift = airTuck * 0.82;
        frontBoltWorld.y += lift;
        backBoltWorld.y += lift;
      }

      // Особые позы ног на грэбах (Benihana, Christ Air, Judo, Madonna)
      if (state.grabId === 'GRAB_BENIHANA' || state.grabId === 'GRAB_CHRIST_AIR') {
        backBoltWorld.set(sideSign * 0.24, frontBoltWorld.y - 0.18, 0.34);
      } else if (state.grabId === 'GRAB_JUDO' || state.grabId === 'GRAB_MADONNA') {
        frontBoltWorld.set(-sideSign * 0.26, backBoltWorld.y - 0.14, -0.32);
      }
    }

    if (state.isPushing) {
      // Реальный цикл толчка ногой (Push / Mongo Push в Switch)
      const swing = Math.sin(state.pushPhase * Math.PI * 2);
      const pushSideX = sideSign * 0.23;
      if (state.isSwitch) {
        // Mongo Push передней ногой
        frontBoltWorld.set(pushSideX, 0.03 + Math.max(0, swing) * 0.11, -0.14 - swing * 0.36);
      } else {
        // Классический толчок задней ногой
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

    // Передний кед развернут на ~35° вперед по ходу движения, задний поперек деки
    const frontFootYaw = state.isPushing ? -sideSign * 0.9 : -sideSign * 0.42;
    const backFootYaw = 0;

    this.solveLegIK(this.legFront, new THREE.Vector3(-0.085, -0.04, 0), frontTargetLocal, -1, frontFootYaw);
    this.solveLegIK(this.legBack, new THREE.Vector3(0.085, -0.04, 0), backTargetLocal, 1, backFootYaw);

    // 5. Руки (IK захват деки на грэбах, баланс на грайнде и отмашка при толчке)
    if (state.grabId === 'GRAB_CHRIST_AIR' || state.grabId === 'GRAB_SUPERDUDE') {
      this.armL.rotation.set(0, 0, 1.48);
      this.elbowL.rotation.set(0, 0, 0);
      this.armR.rotation.set(0, 0, -1.48);
      this.elbowR.rotation.set(0, 0, 0);
    } else if (state.grabSide !== 'NONE') {
      if (state.grabSide === 'RT' || state.grabSide === 'BOTH') {
        this.armR.rotation.set(-0.92, 0, -0.22);
        this.elbowR.rotation.set(-0.68, 0, 0);
        this.armL.rotation.set(0.22, 0, 0.72 + state.armLift * 0.65);
        this.elbowL.rotation.set(-0.32, 0, 0);
      } else {
        this.armL.rotation.set(-0.92, 0, 0.22);
        this.elbowL.rotation.set(-0.68, 0, 0);
        this.armR.rotation.set(0.22, 0, -0.72 - state.armLift * 0.65);
        this.elbowR.rotation.set(-0.32, 0, 0);
      }
    } else if (state.isPushing) {
      const swing = Math.sin(state.pushPhase * Math.PI * 2);
      this.armL.rotation.set(swing * 0.68, 0, 0.24);
      this.elbowL.rotation.set(-0.58, 0, 0);
      this.armR.rotation.set(-swing * 0.68, 0, -0.24);
      this.elbowR.rotation.set(-0.58, 0, 0);
    } else {
      const grindSwing = state.isGrinding ? state.grindBalance * 0.35 : 0;
      const balanceSpread = state.isGrinding ? 0.78 : !state.isGrounded ? 0.58 : 0.2 + squat * 0.55;
      this.armL.rotation.set(0.12, 0, balanceSpread + grindSwing);
      this.elbowL.rotation.set(-0.42, 0, 0);
      this.armR.rotation.set(-0.12, 0, -balanceSpread + grindSwing);
      this.elbowR.rotation.set(-0.42, 0, 0);
    }
  }
}
