import * as THREE from 'three';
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

  public update(camera: THREE.PerspectiveCamera, snap: SkaterSnapshot, frameDt: number) {
    const dt = Math.min(frameDt, 0.05);
    const speedRatio = Math.min(1, snap.speed / SK8_CONSTANTS.maxSpeed);
    const horizSpeed = Math.hypot(snap.vel.x, snap.vel.z);

    // Канон Skate 3: в воздухе камера оператора НЕ крутится на 360/540 вместе со скейтером,
    // а летит вдоль вектора скорости (vel) и плавно доворачивает уже после приземления!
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

    const dist = this.lowCamMode ? 2.38 + speedRatio * 0.45 : 3.45 + speedRatio * 0.65;
    const height = this.lowCamMode
      ? 0.88 + speedRatio * 0.12 - snap.landingCompress * 0.14
      : 1.65 - snap.landingCompress * 0.12;
    const lookY = this.lowCamMode ? 0.70 : 0.88;

    const desiredPos = new THREE.Vector3(
      snap.pos.x + Math.sin(camYaw) * dist + rightX * this.lateralShift,
      snap.pos.y + height,
      snap.pos.z + Math.cos(camYaw) * dist + rightZ * this.lateralShift
    );
    const desiredLook = new THREE.Vector3(snap.pos.x, snap.pos.y + lookY, snap.pos.z);

    const xzAlpha = 1 - Math.exp(-(this.lowCamMode ? 14 : 11) * dt);
    const yAlpha = 1 - Math.exp(-(!snap.isGrounded ? 8.5 : 13.5) * dt);
    const lookAlpha = 1 - Math.exp(-18 * dt);

    this.smoothPos.x = THREE.MathUtils.lerp(this.smoothPos.x, desiredPos.x, xzAlpha);
    this.smoothPos.z = THREE.MathUtils.lerp(this.smoothPos.z, desiredPos.z, xzAlpha);
    this.smoothPos.y = THREE.MathUtils.lerp(this.smoothPos.y, desiredPos.y, yAlpha);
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
