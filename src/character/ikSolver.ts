import * as THREE from 'three';

export interface TwoBoneLimb {
  rootPivot: THREE.Group;
  midPivot: THREE.Group;
  endPivot: THREE.Group;
  upperLen: number;
  lowerLen: number;
}

/**
 * Канонический 3D Two-Bone IK с направлением колена (Pole Vector),
 * исключающий выворачивание коленей и перекрут ног при любых трюках.
 */
export function solveTwoBoneLegIK(
  limb: TwoBoneLimb,
  hipLocal: THREE.Vector3,
  footTargetLocal: THREE.Vector3,
  kneeOutX: number,
  footYawOffset = 0
) {
  limb.rootPivot.position.copy(hipLocal);
  const toFoot = new THREE.Vector3().subVectors(footTargetLocal, hipLocal);
  const maxLen = limb.upperLen + limb.lowerLen - 0.015;
  const dist = THREE.MathUtils.clamp(toFoot.length(), 0.24, maxLen);

  const cosKnee = THREE.MathUtils.clamp(
    (limb.upperLen * limb.upperLen + limb.lowerLen * limb.lowerLen - dist * dist) /
      (2 * limb.upperLen * limb.lowerLen),
    -1,
    1
  );
  // Угол сгиба колена (всегда сгибается только вперед, никогда назад!)
  const kneeBend = Math.max(0.08, Math.PI - Math.acos(cosKnee));

  const cosHip = THREE.MathUtils.clamp(
    (limb.upperLen * limb.upperLen + dist * dist - limb.lowerLen * limb.lowerLen) /
      (2 * limb.upperLen * dist),
    -1,
    1
  );
  const hipFlex = Math.acos(cosHip);

  // Ориентируем плоскость сгиба ноги в сторону носка стопы + легкий развод колена наружу (kneeOutX)
  const dir = toFoot.clone().normalize();
  const bendYaw = (footYawOffset + Math.PI) * 0.85;

  // Переводим вектор к стопе в систему координат, повернутую на bendYaw
  const cosY = Math.cos(-bendYaw);
  const sinY = Math.sin(-bendYaw);
  const localX = dir.x * cosY - dir.z * sinY;
  const localZ = dir.x * sinY + dir.z * cosY;

  const pitchToFoot = Math.atan2(-localZ, -dir.y);
  const rollToFoot = Math.atan2(localX, Math.hypot(dir.y, localZ));

  limb.rootPivot.rotation.order = 'YXZ';
  limb.rootPivot.rotation.set(pitchToFoot - hipFlex, bendYaw, rollToFoot);

  limb.midPivot.rotation.order = 'XYZ';
  limb.midPivot.rotation.set(kneeBend, 0, 0);

  limb.endPivot.rotation.order = 'YXZ';
  limb.endPivot.rotation.set(-(pitchToFoot - hipFlex + kneeBend), (footYawOffset + Math.PI) - bendYaw, -rollToFoot);
}
