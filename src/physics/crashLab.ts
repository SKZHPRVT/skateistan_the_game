import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { SK8_CONSTANTS } from './constants';

const CRASH_BONES = [
  { id: 'SKULL', label: 'Череп', thresholdG: 14, points: 450 },
  { id: 'SPINE', label: 'Позвоночник', thresholdG: 12, points: 400 },
  { id: 'PELVIS', label: 'Таз', thresholdG: 11, points: 320 },
  { id: 'FEMUR', label: 'Бедро', thresholdG: 10, points: 280 },
  { id: 'RIB', label: 'Ребра', thresholdG: 9, points: 240 }
];

interface RagdollPart {
  name: string;
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  prevVel: THREE.Vector3;
}

export class CrashLabSystem {
  public active = false;
  private parts: RagdollPart[] = [];
  private brokenBones = new Set<string>();
  public crashScore = 0;
  private elapsed = 0;
  private lastPosition = new THREE.Vector3();

  public startBail(world: RAPIER.World, scene: THREE.Scene, pos: THREE.Vector3, vel: THREE.Vector3) {
    this.clear(world, scene);
    this.active = true;
    this.elapsed = 0;
    this.brokenBones.clear();
    this.crashScore = 0;
    this.lastPosition.copy(pos);

    const specs = [
      { id: 'SKULL', size: [0.24, 0.24, 0.24], offset: [0, 1.45, 0], color: 0xfdba74 },
      { id: 'SPINE', size: [0.34, 0.56, 0.22], offset: [0, 0.95, 0], color: 0x1e293b },
      { id: 'PELVIS', size: [0.32, 0.24, 0.22], offset: [0, 0.58, 0], color: 0x3b82f6 },
      { id: 'FEMUR', size: [0.16, 0.52, 0.16], offset: [-0.14, 0.28, 0], color: 0x2563eb },
      { id: 'RIB', size: [0.16, 0.52, 0.16], offset: [0.14, 0.28, 0], color: 0x2563eb },
      { id: 'DECK', size: [0.24, 0.04, 0.82], offset: [0, 0.04, 0], color: 0xf59e0b }
    ];

    for (const s of specs) {
      const rbDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x + s.offset[0], Math.max(0.2, pos.y + s.offset[1]), pos.z + s.offset[2])
        .setLinvel(
          vel.x * 0.85 + (Math.random() - 0.5) * 2.5,
          Math.max(2.2, Math.abs(vel.y) * 0.45 + 2.4),
          vel.z * 0.85 + (Math.random() - 0.5) * 2.5
        )
        .setAngvel({
          x: (Math.random() - 0.5) * 8,
          y: (Math.random() - 0.5) * 8,
          z: (Math.random() - 0.5) * 8
        });

      const body = world.createRigidBody(rbDesc);
      const colDesc = RAPIER.ColliderDesc.cuboid(s.size[0] / 2, s.size[1] / 2, s.size[2] / 2)
        .setRestitution(0.32)
        .setFriction(0.75);
      world.createCollider(colDesc, body);

      const geo = new THREE.BoxGeometry(s.size[0], s.size[1], s.size[2]);
      const mat = new THREE.MeshLambertMaterial({ color: s.color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      scene.add(mesh);

      this.parts.push({
        name: s.id,
        mesh,
        body,
        prevVel: new THREE.Vector3(vel.x, vel.y, vel.z)
      });
    }
  }

  public update(
    dt: number,
    onFracture: (boneLabel: string, gForce: number, points: number) => void,
    onAutoRecover?: (recoverPos: THREE.Vector3) => void
  ) {
    if (!this.active) return;
    this.elapsed += dt;
    let totalSpeed = 0;

    for (const p of this.parts) {
      const t = p.body.translation();
      const r = p.body.rotation();
      const lv = p.body.linvel();

      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      if (p.name === 'PELVIS') {
        this.lastPosition.set(t.x, Math.max(0.15, t.y), t.z);
      }

      const curVel = new THREE.Vector3(lv.x, lv.y, lv.z);
      totalSpeed += curVel.length();

      const dv = curVel.distanceTo(p.prevVel);
      const gForce = dv / (Math.max(dt, 0.008) * 9.81);

      const bone = CRASH_BONES.find((b) => b.id === p.name);
      if (bone && gForce >= bone.thresholdG && !this.brokenBones.has(bone.id)) {
        this.brokenBones.add(bone.id);
        this.crashScore += bone.points;
        (p.mesh.material as THREE.MeshLambertMaterial).color.setHex(0xef4444);
        onFracture(bone.label, Math.round(gForce * 10) / 10, bone.points);
      }

      p.prevVel.copy(curVel);
    }

    if ((this.elapsed > 1.2 && totalSpeed < 1.8) || this.elapsed > SK8_CONSTANTS.autoRecoverDelaySec) {
      if (onAutoRecover) {
        onAutoRecover(this.lastPosition.clone());
      }
    }
  }

  public clear(world: RAPIER.World, scene: THREE.Scene) {
    for (const p of this.parts) {
      scene.remove(p.mesh);
      world.removeRigidBody(p.body);
    }
    this.parts = [];
    this.active = false;
    this.elapsed = 0;
  }
}
