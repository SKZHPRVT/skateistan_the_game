import * as THREE from 'three';

export interface SkaterPoseState {
  speed: number;
  steer: number;
  crouch: number;
  landingCompress: number;
  isGrounded: boolean;
  isPushing: boolean;
  pushPhase: number;
  isGoofy: boolean;
  upperBodyYaw: number;
  boardRoll: number;
  boardPitch: number;
  airProgress: number;     // 0..1 прогресс прыжка (поджатие коленей + catch)
  grabSide: 'NONE' | 'LT' | 'RT' | 'BOTH';
  grabPitch: number;
  grabRoll: number;
  armLift: number;
  isCoffin: boolean;
  isGrinding: boolean;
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

  private readonly THIGH_LEN = 0.42;
  private readonly SHIN_LEN = 0.42;

  constructor() {
    this.root.add(this.pelvis);

    const hoodieMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfdba74 });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const soleMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });

    // Таз / шорты-джинсы
    const hipsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.22), pantsMat);
    hipsMesh.castShadow = true;
    this.pelvis.add(hipsMesh);

    // Торс (худи)
    this.spine.position.set(0, 0.08, 0);
    this.pelvis.add(this.spine);

    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 4, 10), hoodieMat);
    chest.position.set(0, 0.26, 0);
    chest.castShadow = true;
    this.spine.add(chest);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.06, 0.24), stripeMat);
    stripe.position.set(0, 0.22, 0);
    this.spine.add(stripe);

    // Голова и кепка козырьком назад/вбок
    this.headGroup.position.set(0, 0.56, 0);
    this.spine.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), skinMat);
    head.position.set(0, 0.11, 0);
    head.castShadow = true;
    this.headGroup.add(head);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
    cap.position.set(0, 0.12, 0);
    this.headGroup.add(cap);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.1), capMat);
    visor.position.set(0, 0.14, 0.12);
    visor.rotation.x = 0.2;
    this.headGroup.add(visor);

    // Руки с локтями
    this.armL.position.set(-0.2, 0.44, 0);
    this.spine.add(this.armL);
    this.buildArm(this.armL, this.elbowL, hoodieMat, skinMat);

    this.armR.position.set(0.2, 0.44, 0);
    this.spine.add(this.armR);
    this.buildArm(this.armR, this.elbowR, hoodieMat, skinMat);

    // Ноги с 2-костным IK (Бедро -> Колено -> Голень -> Кед)
    this.legFront = this.buildLeg(pantsMat, shoeMat, soleMat);
    this.legBack = this.buildLeg(pantsMat, shoeMat, soleMat);
  }

  private buildArm(shoulder: THREE.Group, elbow: THREE.Group, sleeveMat: THREE.Material, handMat: THREE.Material) {
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 4, 8), sleeveMat);
    upper.position.set(0, -0.13, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);

    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.2, 4, 8), sleeveMat);
    lower.position.set(0, -0.12, 0);
    lower.castShadow = true;
    elbow.add(lower);

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), handMat);
    fist.position.set(0, -0.24, 0);
    elbow.add(fist);
  }

  private buildLeg(pantsMat: THREE.Material, shoeMat: THREE.Material, soleMat: THREE.Material): LegLimb {
    const hipPivot = new THREE.Group();
    this.pelvis.add(hipPivot);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 4, 8), pantsMat);
    thigh.position.set(0, -this.THIGH_LEN / 2, 0);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -this.THIGH_LEN, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.3, 4, 8), pantsMat);
    shin.position.set(0, -this.SHIN_LEN / 2, 0);
    shin.castShadow = true;
    kneePivot.add(shin);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -this.SHIN_LEN, 0);
    kneePivot.add(anklePivot);

    // Скейтерский кед
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.23), shoeMat);
    shoe.position.set(0, -0.025, -0.04);
    shoe.castShadow = true;
    anklePivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.02, 0.234), soleMat);
    sole.position.set(0, -0.055, -0.04);
    anklePivot.add(sole);

    return { hipPivot, kneePivot, anklePivot };
  }

  // Аналитический 2-костный IK от таза до точки на деке (колено всегда сгибается естественным образом)
  private solveLegIK(limb: LegLimb, hipLocal: THREE.Vector3, footTargetLocal: THREE.Vector3, kneeOutX: number) {
    limb.hipPivot.position.copy(hipLocal);
    const toFoot = new THREE.Vector3().subVectors(footTargetLocal, hipLocal);
    const maxLen = this.THIGH_LEN + this.SHIN_LEN - 0.015;
    const dist = THREE.MathUtils.clamp(toFoot.length(), 0.22, maxLen);

    // Угол сгиба колена по теореме косинусов
    const cosKnee = THREE.MathUtils.clamp(
      (this.THIGH_LEN * this.THIGH_LEN + this.SHIN_LEN * this.SHIN_LEN - dist * dist) /
        (2 * this.THIGH_LEN * this.SHIN_LEN),
      -1,
      1
    );
    const kneeBend = Math.PI - Math.acos(cosKnee); // > 0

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

    limb.hipPivot.rotation.set(pitchToFoot - hipFlex, 0, rollToFoot + kneeOutX * 0.12);
    limb.kneePivot.rotation.set(kneeBend, 0, 0);
    // Выравниваем кед параллельно деке
    limb.anklePivot.rotation.set(-(pitchToFoot - hipFlex + kneeBend), 0, -rollToFoot);
  }

  public update(state: SkaterPoseState) {
    const sideSign = state.isGoofy ? -1 : 1; // Regular: стоим лицом вправо (+X), Goofy: влево (-X)

    if (state.isCoffin) {
      this.root.position.set(0, 0.18, 0.05);
      this.root.rotation.set(-Math.PI / 2.08, sideSign * (Math.PI * 0.45), 0);
      this.pelvis.position.set(0, 0.72, 0);
      this.spine.rotation.set(0, 0, 0);
      this.headGroup.rotation.set(0.35, 0, 0);
      this.solveLegIK(this.legFront, new THREE.Vector3(-0.09, -0.04, 0), new THREE.Vector3(-0.1, -0.78, -0.15), -1);
      this.solveLegIK(this.legBack, new THREE.Vector3(0.09, -0.04, 0), new THREE.Vector3(0.1, -0.78, -0.15), 1);
      return;
    }

    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, state.boardRoll * 0.75);

    // 1. Высота таза (естественный полуприсед скейтера + присед перед щелчком + амортизация)
    const baseCrouch = 0.09; // В скейтбординге колени всегда чуть согнуты
    const airTuck = !state.isGrounded ? Math.sin(state.airProgress * Math.PI) * 0.24 : 0;
    const squat = Math.min(0.34, baseCrouch + state.crouch * 0.22 + state.landingCompress * 0.2 + airTuck);

    const pelvisY = 0.84 - squat + airTuck * 0.65;
    this.pelvis.position.set(state.steer * 0.06, pelvisY, 0);

    // Разворот таза боком по деке (~72°), как у настоящего скейтера!
    const stancePelvisYaw = sideSign * 1.25;
    this.pelvis.rotation.set(
      state.boardPitch * 0.4,
      stancePelvisYaw + state.upperBodyYaw * 0.35,
      -state.steer * 0.18
    );

    // 2. Торс и голова: плечи чуть развернуты вперед, голова смотрит строго по ходу движения (-Z)
    const forwardLean = 0.14 + squat * 0.85 + (state.isPushing ? 0.22 : 0) + state.grabPitch * 0.35;
    this.spine.rotation.set(
      forwardLean,
      -sideSign * 0.28 + state.upperBodyYaw * 0.65,
      state.grabRoll * 0.35
    );
    // Голова компенсирует разворот корпуса и смотрит вперед по траектории!
    this.headGroup.rotation.set(
      -forwardLean * 0.7,
      -stancePelvisYaw + sideSign * 0.28 - state.upperBodyYaw * 0.5,
      0
    );

    // 3. Целевые точки ступней (в системе координат таза)
    // В локальных координатах повернутого таза передний и задний болты деки:
    const frontBoltWorld = new THREE.Vector3(0, 0.075, -0.22);
    const backBoltWorld = new THREE.Vector3(0, 0.075, 0.23);

    if (!state.isGrounded) {
      // В воздухе ноги поджимаются вверх вместе с доской (Ollie / Flip / Grab Tuck)
      frontBoltWorld.y += airTuck * 0.75;
      backBoltWorld.y += airTuck * 0.75;
    }

    if (state.isPushing) {
      // Цикл толчка ногой (Push Cycle): задняя нога сходит с деки вбок и толкает асфальт
      const swing = Math.sin(state.pushPhase * Math.PI * 2);
      backBoltWorld.set(sideSign * 0.26, 0.04 + Math.max(0, swing) * 0.12, 0.12 - swing * 0.38);
    }

    const invPelvis = new THREE.Matrix4().compose(
      this.pelvis.position,
      new THREE.Quaternion().setFromEuler(this.pelvis.rotation),
      new THREE.Vector3(1, 1, 1)
    ).invert();

    const frontTargetLocal = frontBoltWorld.clone().applyMatrix4(invPelvis);
    const backTargetLocal = backBoltWorld.clone().applyMatrix4(invPelvis);

    this.solveLegIK(this.legFront, new THREE.Vector3(-0.09, -0.04, 0), frontTargetLocal, -1);
    this.solveLegIK(this.legBack, new THREE.Vector3(0.09, -0.04, 0), backTargetLocal, 1);

    // 4. Руки (баланс при езде + захват доски при грэбах)
    if (state.grabSide !== 'NONE') {
      if (state.grabSide === 'RT' || state.grabSide === 'BOTH') {
        this.armR.rotation.set(-0.85, 0, -0.25);
        this.elbowR.rotation.set(-0.65, 0, 0);
        this.armL.rotation.set(0.2, 0, 0.65 + state.armLift * 0.6);
        this.elbowL.rotation.set(-0.35, 0, 0);
      } else {
        this.armL.rotation.set(-0.85, 0, 0.25);
        this.elbowL.rotation.set(-0.65, 0, 0);
        this.armR.rotation.set(0.2, 0, -0.65 - state.armLift * 0.6);
        this.elbowR.rotation.set(-0.35, 0, 0);
      }
    } else if (state.isPushing) {
      const swing = Math.sin(state.pushPhase * Math.PI * 2);
      this.armL.rotation.set(swing * 0.65, 0, 0.25);
      this.elbowL.rotation.set(-0.55, 0, 0);
      this.armR.rotation.set(-swing * 0.65, 0, -0.25);
      this.elbowR.rotation.set(-0.55, 0, 0);
    } else {
      const balanceSpread = state.isGrinding ? 0.72 : !state.isGrounded ? 0.55 : 0.22 + squat * 0.6;
      this.armL.rotation.set(0.12, 0, balanceSpread);
      this.elbowL.rotation.set(-0.42, 0, 0);
      this.armR.rotation.set(-0.12, 0, -balanceSpread);
      this.elbowR.rotation.set(-0.42, 0, 0);
    }
  }
}
