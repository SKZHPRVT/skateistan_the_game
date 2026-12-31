import * as THREE from 'three';

export interface TwoBoneLimb {
  rootPivot: THREE.Group;
  midPivot: THREE.Group;
  endPivot: THREE.Group;
  upperLen: number;
  lowerLen: number;
}

/**
 * Точный 3D Two-Bone IK для ног:
 * - колено (midPivot) всегда сгибается строго в плоскости (hip -> foot) + poleDir (направление колена наружу/вперёд)
 * - стопа (endPivot) сохраняет заданный угол рысканья footYawLocal и плотно прилегает к деке/земле.
 */
export function solveTwoBoneLegIK(
  limb: TwoBoneLimb,
  hipLocal: THREE.Vector3,
  footTargetLocal: THREE.Vector3,
  kneeOutX: number,
  footYawLocal = 0
) {
  limb.rootPivot.position.copy(hipLocal);
  const toFoot = new THREE.Vector3().subVectors(footTargetLocal, hipLocal);
  const maxLen = limb.upperLen + limb.lowerLen - 0.012;
  const dist = THREE.MathUtils.clamp(toFoot.length(), 0.22, maxLen);

  const cosKnee = THREE.MathUtils.clamp(
    (limb.upperLen * limb.upperLen + limb.lowerLen * limb.lowerLen - dist * dist) /
      (2 * limb.upperLen * limb.lowerLen),
    -1,
    1
  );
  const kneeBend = Math.max(0.06, Math.PI - Math.acos(cosKnee));

  const cosHip = THREE.MathUtils.clamp(
    (limb.upperLen * limb.upperLen + dist * dist - limb.lowerLen * limb.lowerLen) /
      (2 * limb.upperLen * dist),
    -1,
    1
  );
  const hipFlex = Math.acos(cosHip);

  const dir = toFoot.clone().normalize();
  // Плоскость сгиба колена ориентирована по направлению стопы + лёгкий развод колена наружу (kneeOutX)
  const bendYaw = footYawLocal + Math.sign(kneeOutX) * Math.min(0.32, Math.abs(kneeOutX) * 0.16);

  const cosY = Math.cos(-bendYaw);
  const sinY = Math.sin(-bendYaw);
  const localX = dir.x * cosY - dir.z * sinY;
  const localZ = dir.x * sinY + dir.z * cosY;

  const pitchToFoot = Math.atan2(-localZ, -dir.y);
  const rollToFoot = Math.atan2(localX, Math.hypot(dir.y, localZ));

  limb.rootPivot.rotation.order = 'YXZ';
  limb.rootPivot.rotation.set(pitchToFoot + hipFlex, bendYaw, rollToFoot);

  limb.midPivot.rotation.order = 'XYZ';
  limb.midPivot.rotation.set(-kneeBend, 0, 0);

  limb.endPivot.rotation.order = 'YXZ';
  limb.endPivot.rotation.set(-(pitchToFoot + hipFlex - kneeBend), footYawLocal - bendYaw, -rollToFoot);
}

/**
 * 3D Two-Bone IK для рук (плечо -> локоть -> кисть):
 * Позволяет кисти точно хвататься за край скейтборда (Indy, Melon, Method, Nosegrab, Tailgrab, DBLGrab),
 * скрещиваться на груди (Coffin) или упираться ладонью точно в трубу коупинга (RB Handplant / Invert)!
 */
export function solveTwoBoneArmIK(
  shoulder: THREE.Group,
  elbow: THREE.Group,
  shoulderLocal: THREE.Vector3,
  handTargetLocal: THREE.Vector3,
  elbowPoleYaw: number,
  upperLen = 0.25,
  lowerLen = 0.24
) {
  shoulder.position.copy(shoulderLocal);
  const toHand = new THREE.Vector3().subVectors(handTargetLocal, shoulderLocal);
  const maxLen = upperLen + lowerLen - 0.01;
  const dist = THREE.MathUtils.clamp(toHand.length(), 0.14, maxLen);

  const cosElbow = THREE.MathUtils.clamp(
    (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen),
    -1,
    1
  );
  // Локоть сгибается ВПЕРЁД (отрицательный угол вокруг X)
  const elbowBend = Math.max(0.05, Math.PI - Math.acos(cosElbow));

  const cosShoulder = THREE.MathUtils.clamp(
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
    -1,
    1
  );
  const shoulderOffset = Math.acos(cosShoulder);

  const dir = toHand.clone().normalize();
  const cosY = Math.cos(-elbowPoleYaw);
  const sinY = Math.sin(-elbowPoleYaw);
  const localX = dir.x * cosY - dir.z * sinY;
  const localZ = dir.x * sinY + dir.z * cosY;

  const pitchToHand = Math.atan2(-localZ, -dir.y);
  const rollToHand = Math.atan2(localX, Math.hypot(dir.y, localZ));

  shoulder.rotation.order = 'YXZ';
  // Отводим плечо чуть назад (-shoulderOffset), чтобы локоть сгибался вперёд (+elbowBend -> -elbowBend) к цели!
  shoulder.rotation.set(pitchToHand - shoulderOffset, elbowPoleYaw, rollToHand);

  elbow.rotation.order = 'XYZ';
  elbow.rotation.set(-elbowBend, 0, 0);
}
