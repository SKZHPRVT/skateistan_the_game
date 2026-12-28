import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export interface RailSegment {
  x: number;
  yStart: number;
  yEnd: number;
  zStart: number;
  zEnd: number;
}

export function buildCityEnvironment(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];

  function addBox(
    w: number, h: number, d: number,
    x: number, y: number, z: number,
    color: number, rotX = 0, roughness = 0.85, metalness = 0.05, castShadow = false
  ) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    scene.add(mesh);

    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, y, z)
        .setRotation({ x: Math.sin(rotX / 2), y: 0, z: 0, w: Math.cos(rotX / 2) })
    );
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.05), rb);
    return mesh;
  }

  // 1. Асфальтовая дорога и тротуарные плазы
  addBox(16, 1, 220, 0, -0.5, 0, 0x334155);
  addBox(34, 1.18, 220, -25, -0.41, 0, 0xcbd5e1);
  addBox(34, 1.18, 220, 25, -0.41, 0, 0xcbd5e1);

  // Дорожная разметка через InstancedMesh (1 draw call вместо 30!)
  const stripeGeo = new THREE.BoxGeometry(0.22, 0.02, 3.2);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const stripeCount = 28;
  const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < stripeCount; i++) {
    dummy.position.set(0, 0.01, -95 + i * 7);
    dummy.updateMatrix();
    stripes.setMatrixAt(i, dummy.matrix);
  }
  scene.add(stripes);

  // Бордюрные грани по краю дороги
  rails.push({ x: -8.05, yStart: 0.18, yEnd: 0.18, zStart: -90, zEnd: 90 });
  rails.push({ x: 8.05, yStart: 0.18, yEnd: 0.18, zStart: -90, zEnd: 90 });

  // 2. Подиум + Ступени + Наклонный Хэндрейл на правой плазе
  addBox(9, 1.1, 10, 14, 0.73, -18, 0xe2e8f0, 0, 0.85, 0.05, true);
  addBox(9, 1.1, 6.5, 14, 0.22, -10.2, 0xdbeafe, -0.17);

  for (let i = 0; i < 6; i++) {
    const stepH = 1.1 - i * 0.18;
    const stepZ = -23.5 - i * 0.55;
    addBox(6, stepH, 0.6, 12.5, 0.18 + stepH / 2, stepZ, 0xcbd5e1);
  }

  const railZ1 = -22.8;
  const railZ2 = -26.8;
  const railY1 = 1.65;
  const railY2 = 0.62;
  const railLen = Math.hypot(railZ2 - railZ1, railY2 - railY1);
  const railAngle = Math.atan2(railY2 - railY1, railZ2 - railZ1);

  const stairRailGeo = new THREE.CylinderGeometry(0.055, 0.055, railLen, 8);
  stairRailGeo.rotateX(Math.PI / 2);
  const goldMetal = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.25 });
  const stairRail = new THREE.Mesh(stairRailGeo, goldMetal);
  stairRail.position.set(15.2, (railY1 + railY2) / 2, (railZ1 + railZ2) / 2);
  stairRail.rotation.x = -railAngle;
  scene.add(stairRail);
  rails.push({ x: 15.2, yStart: railY1, yEnd: railY2, zStart: railZ1, zEnd: railZ2 });

  // Прямой флэт-рейл прямо перед стартом
  const flatRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 14, 8).rotateX(Math.PI / 2),
    goldMetal
  );
  flatRail.position.set(-3.2, 0.52, -8);
  scene.add(flatRail);
  addBox(0.08, 0.52, 0.08, -3.2, 0.26, -14.4, 0x1e293b);
  addBox(0.08, 0.52, 0.08, -3.2, 0.26, -1.6, 0x1e293b);
  rails.push({ x: -3.2, yStart: 0.52, yEnd: 0.52, zStart: -15, zEnd: -1 });

  // Бетонный ледж слева
  addBox(1.4, 0.55, 12, -12, 0.455, -16, 0x94a3b8);
  const coping = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.05, 12),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  coping.position.set(-11.32, 0.73, -16);
  scene.add(coping);
  rails.push({ x: -11.32, yStart: 0.73, yEnd: 0.73, zStart: -22, zEnd: -10 });

  // 3. Квотерпайпы в торцах улицы
  function addQuarterPipe(x: number, z: number, width: number, dirZ: number) {
    const segments = 5;
    const radius = 3.2;
    for (let i = 0; i < segments; i++) {
      const a1 = (i / segments) * (Math.PI / 2);
      const a2 = ((i + 1) / segments) * (Math.PI / 2);
      const midA = (a1 + a2) / 2;
      const segLen = (Math.PI / 2 / segments) * radius;
      const sy = radius - Math.cos(midA) * radius;
      const sz = Math.sin(midA) * radius * dirZ;
      addBox(width, 0.3, segLen + 0.15, x, sy + 0.05, z + sz, 0xdbeafe, midA * dirZ);
    }
  }
  addQuarterPipe(0, -68, 15, -1);
  addQuarterPipe(0, 32, 15, 1);

  // 4. Оптимизированные здания и деревья (InstancedMesh — 3 draw calls на весь город!)
  const bGeo = new THREE.BoxGeometry(11, 1, 13);
  const bMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
  const buildings = new THREE.InstancedMesh(bGeo, bMat, 20);

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 20);

  const crownGeo = new THREE.DodecahedronGeometry(1.35, 0);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 20);

  let idx = 0;
  for (let z = -80; z <= 80; z += 18) {
    [-1, 1].forEach((side) => {
      if (idx >= 20) return;
      const bx = side * (29 + Math.abs(Math.sin(z)) * 4);
      const bh = 11 + (Math.abs(z * 7) % 14);
      dummy.position.set(bx, bh / 2 + 0.18, z);
      dummy.scale.set(1, bh, 1);
      dummy.updateMatrix();
      buildings.setMatrixAt(idx, dummy.matrix);

      const tx = side * 18.5;
      dummy.scale.set(1, 1, 1);
      dummy.position.set(tx, 1.28, z - 4);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 3.1, z - 4);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
      idx++;
    });
  }
  scene.add(buildings, trunks, crowns);

  return rails;
}
