import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { SkaterSnapshot } from '../core/types';
import { SK8_CONSTANTS } from '../physics/constants';

export class SkateCameraRig {
  public lowCamMode = true;
  private smoothPos = new THREE.Vector3(0, 1.5, 17);
  private smoothLook = new THREE.Vector3(0, 1.0, 14);
  private steerLag = 0;
  private lateralShift = 0.24;
  private trackYaw = 0;

  public toggleMode(): boolean {
    this.lowCamMode = !this.lowCamMode;
    return this.lowCamMode;
  }

  public snapTo(pos: THREE.Vector3, yaw: number) {
    this.steerLag = 0;
    this.trackYaw = yaw;
    this.smoothPos.set(
      pos.x + Math.sin(yaw) * 2.5,
      pos.y + 0.92,
      pos.z + Math.cos(yaw) * 2.5
    );
    this.smoothLook.set(pos.x, pos.y + 0.72, pos.z);
  }

  private shortestAngleDelta(from: number, to: number): number {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
  }

  private clampAboveGeometry(world: RAPIER.World | undefined, x: number, y: number, z: number, minClearance: number): number {
    if (!world) return Math.max(y, minClearance);
    const originY = Math.max(y + 6.0, 8.0);
    const ray = new RAPIER.Ray({ x, y: originY, z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRay(ray, originY + 5.0, true);
    if (!hit) return Math.max(y, minClearance);
    const surfY = originY - hit.timeOfImpact;
    return Math.max(y, surfY + minClearance);
  }

  public update(camera: THREE.PerspectiveCamera, snap: SkaterSnapshot, frameDt: number, world?: RAPIER.World) {
    const dt = Math.min(frameDt, 0.05);
    const speedRatio = Math.min(1, snap.speed / SK8_CONSTANTS.maxSpeed);
    const horizSpeed = Math.hypot(snap.vel.x, snap.vel.z);

    let targetCourseYaw = snap.yaw;
    if (!snap.isOffBoard) {
      if (horizSpeed > 1.2) {
        targetCourseYaw = Math.atan2(-snap.vel.x, -snap.vel.z);
      } else if (!snap.isGrounded) {
        targetCourseYaw = this.trackYaw;
      }
    }

    const yawFollowRate = snap.isGrounded ? 9.5 : 2.2;
    const yawDiff = this.shortestAngleDelta(this.trackYaw, targetCourseYaw);
    this.trackYaw += yawDiff * (1 - Math.exp(-yawFollowRate * dt));

    const targetLag = snap.isGrounded ? snap.steer * 0.22 : 0;
    this.steerLag = THREE.MathUtils.lerp(this.steerLag, targetLag, 1 - Math.exp(-6.5 * dt));
    const camYaw = this.trackYaw + this.steerLag;

    const targetSide = this.lowCamMode ? (snap.isGoofy ? -0.24 : 0.24) : 0;
    this.lateralShift = THREE.MathUtils.lerp(this.lateralShift, targetSide, 1 - Math.exp(-5.0 * dt));

    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    const dist = this.lowCamMode ? 2.45 + speedRatio * 0.45 : 3.55 + speedRatio * 0.65;
    const height = this.lowCamMode
      ? 0.96 + speedRatio * 0.14 - snap.landingCompress * 0.12
      : 1.72 - snap.landingCompress * 0.10;
    const lookY = this.lowCamMode ? 0.72 : 0.90;

    const desiredX = snap.pos.x + Math.sin(camYaw) * dist + rightX * this.lateralShift;
    const desiredZ = snap.pos.z + Math.cos(camYaw) * dist + rightZ * this.lateralShift;
    const rawDesiredY = snap.pos.y + height;
    const safeDesiredY = this.clampAboveGeometry(world, desiredX, rawDesiredY, desiredZ, 0.56);

    const desiredLook = new THREE.Vector3(snap.pos.x, snap.pos.y + lookY, snap.pos.z);

    const xzAlpha = 1 - Math.exp(-(this.lowCamMode ? 14 : 11) * dt);
    const yRate = !snap.isGrounded && snap.vel.y < 0 ? 16.5 : 13.5;
    const yAlpha = 1 - Math.exp(-yRate * dt);
    const lookAlpha = 1 - Math.exp(-20 * dt);

    this.smoothPos.x = THREE.MathUtils.lerp(this.smoothPos.x, desiredX, xzAlpha);
    this.smoothPos.z = THREE.MathUtils.lerp(this.smoothPos.z, desiredZ, xzAlpha);
    this.smoothPos.y = THREE.MathUtils.lerp(this.smoothPos.y, safeDesiredY, yAlpha);
    // Жёсткий барьер: камера НИКОГДА не уходит под геометрию рамп, вертов и подиумов
    this.smoothPos.y = this.clampAboveGeometry(world, this.smoothPos.x, this.smoothPos.y, this.smoothPos.z, 0.52);

    this.smoothLook.lerp(desiredLook, lookAlpha);

    camera.position.copy(this.smoothPos);
    camera.lookAt(this.smoothLook);

    const targetFov = (this.lowCamMode ? 76 : 63) + speedRatio * 6.5;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      camera.updateProjectionMatrix();
    }
  }
}
