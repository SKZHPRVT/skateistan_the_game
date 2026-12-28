import * as THREE from 'three';

export interface TwoBoneLimb {
  rootPivot: THREE.Group;
  midPivot: THREE.Group;
  endPivot: THREE.Group;
  upperLen: number;
  lowerLen: number;
}

export function solveTwoBoneLegIK(
  limb: TwoBoneLimb,
  hipLocal: THREE.Vector3,
  footTargetLocal: THREE.Vector3,
  kneeOutX: number,
  footYawOffset = 0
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
  const kneeBend = Math.PI - Math.acos(cosKnee);

  const cosHip = THREE.MathUtils.clamp(
    (limb.upperLen * limb.upperLen + dist * dist - limb.lowerLen * limb.lowerLen) /
      (2 * limb.upperLen * dist),
    -1,
    1
  );
  const hipFlex = Math.acos(cosHip);

  const dir = toFoot.clone().normalize();
  const pitchToFoot = Math.atan2(-dir.z, -dir.y);
  const rollToFoot = Math.atan2(dir.x, Math.hypot(dir.y, dir.z));

  limb.rootPivot.rotation.set(pitchToFoot - hipFlex, 0, rollToFoot + kneeOutX * 0.14);
  limb.midPivot.rotation.set(kneeBend, 0, 0);
  limb.endPivot.rotation.set(-(pitchToFoot - hipFlex + kneeBend), footYawOffset, -rollToFoot);
}
