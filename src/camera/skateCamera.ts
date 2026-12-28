import * as THREE from 'three';
import { SkaterSnapshot } from '../core/types';
import { SK8_CONSTANTS } from '../physics/constants';

export class SkateCameraRig {
  public lowCamMode = true;
  private smoothPos = new THREE.Vector3(0, 1.5, 17);
  private smoothLook = new THREE.Vector3(0, 1.0, 14);
  private steerLag = 0;

  public toggleMode(): boolean {
    this.lowCamMode = !this.lowCamMode;
    return this.lowCamMode;
  }

  public snapTo(pos: THREE.Vector3, yaw: number) {
    this.steerLag = 0;
    this.smoothPos.set(
      pos.x + Math.sin(yaw) * 2.5,
      pos.y + 0.95,
      pos.z + Math.cos(yaw) * 2.5
    );
    this.smoothLook.set(pos.x, pos.y + 0.72, pos.z);
  }

  public update(camera: THREE.PerspectiveCamera, snap: SkaterSnapshot, frameDt: number) {
    const dt = Math.min(frameDt, 0.05);
    const speedRatio = Math.min(1, snap.speed / SK8_CONSTANTS.maxSpeed);

    // Плавное отставание камеры в дуге поворота
    this.steerLag = THREE.MathUtils.lerp(this.steerLag, snap.steer * 0.24, 1 - Math.exp(-6.5 * dt));
    const camYaw = snap.yaw + this.steerLag;

    const dist = this.lowCamMode ? 2.4 + speedRatio * 0.45 : 3.45 + speedRatio * 0.65;
    const height = this.lowCamMode
      ? 0.9 + speedRatio * 0.12 - snap.landingCompress * 0.12
      : 1.65 - snap.landingCompress * 0.12;
    const lookY = this.lowCamMode ? 0.72 : 0.88;

    // Вертикальное демпфирование в прыжке (камера не дергается за каждым микро-изменением высоты)
    const desiredPos = new THREE.Vector3(
      snap.pos.x + Math.sin(camYaw) * dist,
      snap.pos.y + height,
      snap.pos.z + Math.cos(camYaw) * dist
    );
    const desiredLook = new THREE.Vector3(snap.pos.x, snap.pos.y + lookY, snap.pos.z);

    const posAlpha = 1 - Math.exp(-(this.lowCamMode ? 14 : 11) * dt);
    const lookAlpha = 1 - Math.exp(-18 * dt);

    this.smoothPos.lerp(desiredPos, posAlpha);
    this.smoothLook.lerp(desiredLook, lookAlpha);

    camera.position.copy(this.smoothPos);
    camera.lookAt(this.smoothLook);

    // Динамический FOV как в Skate 3 на разгоне
    const targetFov = (this.lowCamMode ? 75 : 63) + speedRatio * 6;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      camera.updateProjectionMatrix();
    }
  }
}
