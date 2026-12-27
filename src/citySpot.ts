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
    color: number, rotX = 0, roughness = 0.85, metalness = 0.05
  ) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness, metalness })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);

    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(x, y, z)
        .setRotation({ x: Math.sin(rotX / 2), y: 0, z: 0, w: Math.cos(rotX / 2) })
    );
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.14), rb);
    return mesh;
  }

  // 1. Асфальтовая дорога в центре и тротуарные плазы по бокам
  addBox(16, 1, 220, 0, -0.5, 0, 0x334155, 0, 0.92);
  // Дорожная разметка
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  for (let z = -95; z <= 95; z += 7) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 3.2), stripeMat);
    stripe.position.set(0, 0.01, z);
    stripe.receiveShadow = true;
    scene.add(stripe);
  }

  // Левая и правая бетонные набережные / скейт-плазы (приподняты на 0.18м — идеальные бордюры для грайндов!)
  addBox(34, 1.18, 220, -25, -0.41, 0, 0xcbd5e1, 0, 0.84);
  addBox(34, 1.18, 220, 25, -0.41, 0, 0xcbd5e1, 0, 0.84);

  // Бордюрные грани по краю дороги
  rails.push({ x: -8.05, yStart: 0.18, yEnd: 0.18, zStart: -90, zEnd: 90 });
  rails.push({ x: 8.05, yStart: 0.18, yEnd: 0.18, zStart: -90, zEnd: 90 });

  // 2. Центральный стрит-спот на правой плазе: Подиум + Ступени + Наклонный Хэндрейл + Ледж
  // Верхняя площадка подиума
  addBox(9, 1.1, 10, 14, 0.73, -18, 0xe2e8f0);
  // Заезд (бэнк) на подиум спереди
  addBox(9, 1.1, 6.5, 14, 0.22, -10.2, 0xdbeafe, -0.17);

  // 6 ступенек вниз с подиума (в сторону -Z)
  for (let i = 0; i < 6; i++) {
    const stepH = 1.1 - i * 0.18;
    const stepZ = -23.5 - i * 0.55;
    addBox(6, stepH, 0.6, 12.5, 0.18 + stepH / 2, stepZ, 0xcbd5e1);
  }

  // Наклонный металлический хэндрейл вдоль ступенек!
  const railZ1 = -22.8;
  const railZ2 = -26.8;
  const railY1 = 1.65;
  const railY2 = 0.62;
  const railLen = Math.hypot(railZ2 - railZ1, railY2 - railY1);
  const railAngle = Math.atan2(railY2 - railY1, railZ2 - railZ1);

  const stairRailGeo = new THREE.CylinderGeometry(0.055, 0.055, railLen, 12);
  stairRailGeo.rotateX(Math.PI / 2);
  const goldMetal = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.22 });
  const stairRail = new THREE.Mesh(stairRailGeo, goldMetal);
  stairRail.position.set(15.2, (railY1 + railY2) / 2, (railZ1 + railZ2) / 2);
  stairRail.rotation.x = -railAngle;
  stairRail.castShadow = true;
  scene.add(stairRail);

  rails.push({ x: 15.2, yStart: railY1, yEnd: railY2, zStart: railZ1, zEnd: railZ2 });

  // Классический прямой флэт-рейл на дороге перед стартом
  const flatRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 14, 12).rotateX(Math.PI / 2),
    goldMetal
  );
  flatRail.position.set(-3.2, 0.52, -10);
  flatRail.castShadow = true;
  scene.add(flatRail);
  addBox(0.08, 0.52, 0.08, -3.2, 0.26, -16.4, 0x1e293b);
  addBox(0.08, 0.52, 0.08, -3.2, 0.26, -3.6, 0x1e293b);
  rails.push({ x: -3.2, yStart: 0.52, yEnd: 0.52, zStart: -17, zEnd: -3 });

  // Бетонный вощеный ледж с металлическим уголком слева на плазе
  addBox(1.4, 0.55, 12, -12, 0.455, -16, 0x94a3b8);
  const coping = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.05, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.85, roughness: 0.2 })
  );
  coping.position.set(-11.32, 0.73, -16);
  scene.add(coping);
  rails.push({ x: -11.32, yStart: 0.73, yEnd: 0.73, zStart: -22, zEnd: -10 });

  // 3. Квотерпайпы (радиусы) в конце и начале улицы для разгона и вылетов
  function addQuarterPipe(x: number, z: number, width: number, dirZ: number) {
    const segments = 6;
    const radius = 3.2;
    for (let i = 0; i < segments; i++) {
      const a1 = (i / segments) * (Math.PI / 2);
      const a2 = ((i + 1) / segments) * (Math.PI / 2);
      const midA = (a1 + a2) / 2;
      const segLen = (Math.PI / 2 / segments) * radius;
      const sy = radius - Math.cos(midA) * radius;
      const sz = Math.sin(midA) * radius * dirZ;
      addBox(width, 0.3, segLen + 0.15, x, sy + 0.05, z + sz, 0xdbeafe, midA * dirZ, 0.75);
    }
  }
  addQuarterPipe(0, -68, 15, -1);
  addQuarterPipe(0, 32, 15, 1);

  // 4. Городская застройка, фонари и деревья по краям улицы (декор без лишней нагрузки на физику)
  const buildingPalette = [0x94a3b8, 0x64748b, 0xb45309, 0x475569, 0xd97706, 0x78716c];
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.18,
    roughness: 0.2
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });

  for (let z = -85; z <= 85; z += 18) {
    [-1, 1].forEach((side) => {
      const bx = side * (29 + Math.abs(Math.sin(z)) * 5);
      const bh = 10 + ((Math.abs(z * 7) % 14));
      const bw = 11;
      const bd = 13;
      const bColor = buildingPalette[Math.abs(z) % buildingPalette.length];

      const bMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.85 })
      );
      bMesh.position.set(bx, bh / 2 + 0.18, z);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      scene.add(bMesh);

      // Полосы окон на фасаде
      for (let wy = 2.5; wy < bh - 1.5; wy += 2.6) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.1, bd * 0.72), windowMat);
        win.position.set(bx - side * (bw / 2 + 0.02), wy, z);
        scene.add(win);
      }

      // Уличные фонари вдоль тротуара
      const lx = side * 9.2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 8), poleMat);
      pole.position.set(lx, 2.78, z + 4);
      pole.castShadow = true;
      scene.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), poleMat);
      arm.position.set(lx - side * 0.45, 5.3, z + 4);
      scene.add(arm);

      // Городские деревья
      const tx = side * 18.5;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 8), trunkMat);
      trunk.position.set(tx, 1.28, z - 4);
      trunk.castShadow = true;
      scene.add(trunk);

      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), leafMat);
      crown.position.set(tx, 3.1, z - 4);
      crown.castShadow = true;
      scene.add(crown);
    });
  }

  return rails;
}
