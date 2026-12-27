import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { CRASH_BONES } from './physicsConfig';
import { hapticImpact } from './telegram';

interface RagdollSegment {
  boneId: string;
  label: string;
  thresholdG: number;
  points: number;
  broken: boolean;
  lastVel: THREE.Vector3;
  body: RAPIER.RigidBody;
  mesh: THREE.Mesh;
}

export class CrashLabSystem {
  public active = false;
  public totalBailPoints = 0;
  public peakGForce = 0;
  public brokenBones: string[] = [];
  private segments: RagdollSegment[] = [];

  public startBail(
    world: RAPIER.World,
    scene: THREE.Scene,
    pos: { x: number; y: number; z: number },
    vel: { x: number; y: number; z: number }
  ) {
    if (this.active) return;
    this.active = true;
    this.totalBailPoints = 0;
    this.peakGForce = 0;
    this.brokenBones = [];

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });

    const layout = [
      { bone: CRASH_BONES[0], geo: new THREE.SphereGeometry(0.13), offY: 1.52, r: 0.13, h: 0.01, mat: skinMat },
      { bone: CRASH_BONES[1], geo: new THREE.CylinderGeometry(0.06, 0.06, 0.12), offY: 1.35, r: 0.06, h: 0.05, mat: skinMat },
      { bone: CRASH_BONES[2], geo: new THREE.CapsuleGeometry(0.16, 0.36), offY: 1.06, r: 0.16, h: 0.18, mat: shirtMat },
      { bone: CRASH_BONES[3], geo: new THREE.BoxGeometry(0.28, 0.24, 0.18), offY: 1.12, r: 0.12, h: 0.1, mat: shirtMat },
      { bone: CRASH_BONES[4], geo: new THREE.BoxGeometry(0.26, 0.16, 0.18), offY: 0.78, r: 0.11, h: 0.08, mat: pantsMat },
      { bone: CRASH_BONES[5], geo: new THREE.CapsuleGeometry(0.07, 0.45), offY: 0.44, r: 0.07, h: 0.22, mat: pantsMat }
    ];

    layout.forEach((item, i) => {
      const initVel = new THREE.Vector3(
        vel.x + (Math.random() - 0.5) * 2.8,
        vel.y + 3.4 + Math.random() * 1.2,
        vel.z - 1.5
      );
      const rb = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(pos.x + (i - 2.5) * 0.06, pos.y + item.offY, pos.z)
          .setLinvel(initVel.x, initVel.y, initVel.z)
          .setAngvel({
            x: (Math.random() - 0.5) * 14,
            y: (Math.random() - 0.5) * 14,
            z: (Math.random() - 0.5) * 14
          })
      );
      world.createCollider(
        RAPIER.ColliderDesc.capsule(item.h, item.r).setRestitution(0.42).setFriction(0.65),
        rb
      );

      const mesh = new THREE.Mesh(item.geo, item.mat.clone());
      mesh.castShadow = true;
      scene.add(mesh);

      this.segments.push({
        boneId: item.bone.id,
        label: item.bone.label,
        thresholdG: item.bone.thresholdG,
        points: item.bone.points,
        broken: false,
        lastVel: initVel,
        body: rb,
        mesh
      });
    });

    hapticImpact('heavy');
  }

  public update(dt: number, onBoneBreak: (boneLabel: string, gForce: number, totalPts: number) => void) {
    if (!this.active || dt <= 0) return;

    for (const seg of this.segments) {
      const t = seg.body.translation();
      const r = seg.body.rotation();
      seg.mesh.position.set(t.x, t.y, t.z);
      seg.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      const v = seg.body.linvel();
      const curVel = new THREE.Vector3(v.x, v.y, v.z);
      const deltaV = curVel.distanceTo(seg.lastVel);
      // Перевод резкого торможения/удара в G-force
      const gForce = Math.round((deltaV / Math.max(dt, 0.016)) / 9.81);
      seg.lastVel.copy(curVel);

      if (gForce > this.peakGForce) {
        this.peakGForce = gForce;
      }

      if (gForce >= seg.thresholdG && !seg.broken) {
        seg.broken = true;
        this.brokenBones.push(seg.label);
        this.totalBailPoints += seg.points + gForce * 25;
        // Подсвечиваем сломанную кость красным как в рентгене Crash Lab
        (seg.mesh.material as THREE.MeshStandardMaterial).color.setHex(0xef4444);
        (seg.mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x7f1d1d);
        hapticImpact('rigid');
        onBoneBreak(seg.label, gForce, this.totalBailPoints);
      }
    }
  }

  public clear(world: RAPIER.World, scene: THREE.Scene) {
    for (const seg of this.segments) {
      world.removeRigidBody(seg.body);
      scene.remove(seg.mesh);
    }
    this.segments = [];
    this.active = false;
  }
}
