import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export interface RailSegment {
  x: number;
  yStart: number;
  yEnd: number;
  zStart: number;
  zEnd: number;
}

/**
 * Чистые архитектурные текстуры без пиксельного шума и мерцания
 * (шлифованный бетон, тёмный асфальт памп-трека и щебёночная отсыпка).
 */
function createCleanSurfaceMaterial(
  baseHex: string,
  seamHex: string,
  cols: number,
  rows: number,
  repeatX: number,
  repeatY: number,
  roughness = 0.85,
  addGravelSpecks = false
): THREE.MeshStandardMaterial {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (addGravelSpecks) {
    for (let i = 0; i < 2400; i++) {
      const gx = (i * 97) % size;
      const gy = (i * 151 + Math.floor(i / 32) * 23) % size;
      ctx.fillStyle = i % 3 === 0 ? '#6b7280' : i % 3 === 1 ? '#d1d5db' : '#9ca3af';
      ctx.fillRect(gx, gy, 3, 3);
    }
  } else {
    ctx.strokeStyle = seamHex;
    ctx.lineWidth = 2;
    const cw = size / cols;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.strokeRect(c * cw, r * ch, cw, ch);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;

  return new THREE.MeshStandardMaterial({
    map,
    roughness,
    metalness: 0.04,
    side: THREE.DoubleSide
  });
}

export function buildCityEnvironment(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];

  // Палитра 1-в-1 по фотографиям скейтпарка FK-Ramps:
  const lightConcreteMat = createCleanSurfaceMaterial('#d8dde3', 'rgba(100,116,139,0.34)', 4, 4, 16, 18, 0.84);
  const darkConcreteSideMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85, side: THREE.DoubleSide });
  const asphaltPumpMat = createCleanSurfaceMaterial('#374151', 'rgba(17,24,39,0.25)', 2, 2, 12, 12, 0.90);
  const gravelMat = createCleanSurfaceMaterial('#9ca3af', '#6b7280', 1, 1, 8, 8, 0.96, true);
  const grassMat = new THREE.MeshLambertMaterial({ color: 0x65834a });

  // Фирменные цвета металла FK-Ramps с фото:
  const redCopingMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.65, roughness: 0.25 });
  const blueCopingMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.22 });
  const burgundyPoleMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, metalness: 0.55, roughness: 0.32 });
  const blackFenceMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.6, roughness: 0.4 });
  const woodShelterMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
  const yellowStripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });

  function addBox(
    w: number, h: number, d: number,
    x: number, y: number, z: number,
    mat: THREE.Material,
    rotX = 0,
    castShadow = false,
    blueEdges: ('left' | 'right')[] = []
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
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
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.025), rb);

    // Фирменный синий стальной уголок FK-Ramps по краям бетонных граней
    for (const edge of blueEdges) {
      const edgeX = edge === 'left' ? x - w / 2 + 0.035 : x + w / 2 - 0.035;
      const halfD = (d / 2) * Math.cos(rotX);
      const deltaY = (d / 2) * Math.sin(rotX);
      const topOffsetY = (h / 2) * Math.cos(rotX);
      const yStart = y + topOffsetY + deltaY;
      const yEnd = y + topOffsetY - deltaY;
      const zStart = z - halfD;
      const zEnd = z + halfD;

      const cLen = Math.hypot(zEnd - zStart, yEnd - yStart);
      const angleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, cLen), blueCopingMat);
      angleMesh.position.set(edgeX, (yStart + yEnd) / 2, (zStart + zEnd) / 2);
      angleMesh.rotation.x = rotX;
      scene.add(angleMesh);

      rails.push({ x: edgeX, yStart, yEnd, zStart, zEnd });
    }
    return mesh;
  }

  /**
   * Красный трубчатый рейл FK-Ramps на стойках (как на фото 1, 2, 3, 4, 12, 13)
   */
  function addRedRail(x: number, yStart: number, yEnd: number, zStart: number, zEnd: number, posts = 4) {
    const len = Math.hypot(zEnd - zStart, yEnd - yStart);
    const angle = Math.atan2(yEnd - yStart, zEnd - zStart);
    const geo = new THREE.CylinderGeometry(0.048, 0.048, len, 10).rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, redCopingMat);
    mesh.position.set(x, (yStart + yEnd) / 2, (zStart + zEnd) / 2);
    mesh.rotation.x = -angle;
    mesh.castShadow = true;
    scene.add(mesh);

    for (let i = 0; i < posts; i++) {
      const t = posts === 1 ? 0.5 : 0.06 + (i / (posts - 1)) * 0.88;
      const pz = THREE.MathUtils.lerp(zStart, zEnd, t);
      const py = THREE.MathUtils.lerp(yStart, yEnd, t);
      addBox(0.055, py, 0.055, x, py / 2, pz, redCopingMat);
    }

    rails.push({ x, yStart, yEnd, zStart, zEnd });
  }

  /**
   * Плавный бетонный радиус боула с фирменным красным трубчатым коупингом (без Z-fighting)
   */
  function addBowlTransition(
    x: number,
    zLip: number,
    width: number,
    height: number,
    radius: number,
    dirZ: -1 | 1,
    deckDepth = 2.8,
    addRedLip = true
  ) {
    const segs = 28;
    const effectiveR = Math.max(radius, height * 1.45);
    const maxAngle = Math.min(Math.PI * 0.35, Math.acos(Math.max(0.08, 1 - height / effectiveR)));
    const profile: { y: number; z: number }[] = [];

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * maxAngle;
      const py = effectiveR * (1 - Math.cos(a)) - 0.012;
      const pz = zLip - dirZ * effectiveR * (Math.sin(maxAngle) - Math.sin(a));
      profile.push({ y: py, z: pz });
    }
    const lipY = profile[profile.length - 1].y;
    const backZ = zLip + dirZ * deckDepth;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const xL = x - width / 2;
    const xR = x + width / 2;

    const surfPts = [...profile, { y: lipY, z: backZ }];
    for (let i = 0; i < surfPts.length; i++) {
      const p = surfPts[i];
      positions.push(xL, p.y, p.z, xR, p.y, p.z);
      uvs.push(0, i / 4, width / 3, i / 4);
      if (i > 0) {
        const b = (i - 1) * 2;
        const c = i * 2;
        if (dirZ === -1) {
          indices.push(b, c, b + 1, b + 1, c, c + 1);
        } else {
          indices.push(b, b + 1, c, b + 1, c + 1, c);
        }
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, lightConcreteMat);
    mesh.receiveShadow = true;
    scene.add(mesh);

    const sideDepth = Math.abs(backZ - profile[0].z) - 0.08;
    const sideCenterZ = (backZ + profile[0].z) / 2;
    addBox(0.22, lipY - 0.06, sideDepth, xL - 0.12, (lipY - 0.06) / 2, sideCenterZ, darkConcreteSideMat);
    addBox(0.22, lipY - 0.06, sideDepth, xR + 0.12, (lipY - 0.06) / 2, sideCenterZ, darkConcreteSideMat);
    addBox(width - 0.06, lipY - 0.06, Math.max(0.5, deckDepth - 0.1), x, (lipY - 0.06) / 2, zLip + dirZ * (deckDepth / 2), darkConcreteSideMat);

    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices)).setFriction(0.012),
      rb
    );

    if (addRedLip) {
      const copingBar = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, width, 10).rotateZ(Math.PI / 2), redCopingMat);
      copingBar.position.set(x, lipY + 0.02, zLip);
      scene.add(copingBar);
    }
  }

  /**
   * Асфальтовый роллер / волна памп-трека с плавной косинусоидой и точным Trimesh-коллайдером
   */
  function addPumpRoller(x: number, zCenter: number, width: number, length: number, height: number, yellowStripe = false) {
    const segs = 22;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const xL = x - width / 2;
    const xR = x + width / 2;

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pz = zCenter - length / 2 + t * length;
      const py = height * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)) - 0.01;
      positions.push(xL, py, pz, xR, py, pz);
      uvs.push(0, t * 2, width / 3, t * 2);
      if (i > 0) {
        const b = (i - 1) * 2;
        const c = i * 2;
        indices.push(b, c, b + 1, b + 1, c, c + 1);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, asphaltPumpMat);
    mesh.receiveShadow = true;
    scene.add(mesh);

    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices)).setFriction(0.015),
      rb
    );

    if (yellowStripe) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.32, length * 0.65).rotateX(-Math.PI / 2), yellowStripeMat);
      stripe.position.set(x + width * 0.34, height * 0.62, zCenter);
      scene.add(stripe);
    }
  }

  // ============================================================================
  // 1. ОКРУЖАЮЩИЙ ГАЗОН ПАРКА + ОСНОВАНИЕ БЕТОННОЙ ПЛАЗЫ И АСФАЛЬТОВОГО ПАМП-ТРЕКА
  // ============================================================================
  addBox(160, 0.6, 200, 0, -0.35, 5, grassMat);
  // Бетонная скейт-плаза (Z = -58 .. +18, X = -34 .. +34)
  addBox(68, 1.0, 76, 0, -0.5, -20, lightConcreteMat);
  // Асфальтовый памп-трек (Z = +18 .. +72, X = -36 .. +36)
  addBox(72, 1.0, 54, 0, -0.5, 45, asphaltPumpMat);

  // ============================================================================
  // 2. ДВУХСЕКЦИОННЫЙ БЕТОННЫЙ БОУЛ С ПОЛУОСТРОВОМ И КРАСНЫМ КОУПИНГОМ (ФОТО 1, 2, 14)
  // ============================================================================
  // Дальний радиус боула (Z = -52) + гранитный верхний ледж с синим уголком за боулом
  addBowlTransition(-8, -52, 32, 2.35, 3.6, -1, 3.2, true);
  addBox(7.5, 0.52, 1.3, -12, 2.58, -54.2, darkConcreteSideMat, 0, true, ['left', 'right']);

  // Полуостров-спайн в центре боула (выступает из правой части боула, фото 1, 2, 13, 14)
  addBowlTransition(3, -38, 12, 2.15, 3.3, -1, 1.8, true);
  addBowlTransition(3, -36.2, 12, 2.15, 3.3, 1, 1.8, true);
  // Верхний мини-ледж на полуострове боула (фото 2, 13)
  addBox(3.8, 0.35, 1.4, 3, 2.28, -37.1, darkConcreteSideMat, 0, true, ['left', 'right']);

  // Ближний радиус боула с красным коупингом (Z = -24)
  addBowlTransition(-14, -24, 18, 1.95, 3.2, 1, 2.4, true);

  // ============================================================================
  // 3. СТРИТ-СЕКЦИЯ С КРАСНЫМИ ПЕРИЛАМИ И СИНИМИ ГРАНЯМИ FK-RAMPS (ФОТО 2, 3, 4, 5, 12, 13)
  // ============================================================================
  // Левый длинный наклонный/прямой ледж с синим коупингом у ограждения (фото 2, 12)
  addBox(1.15, 0.46, 11.5, -24.5, 0.23, -8, darkConcreteSideMat, 0, true, ['left', 'right']);
  // Пологий разгон с синим уголком вдоль левого забора (фото 12)
  addBox(4.8, 0.55, 11.0, -28.5, 0.08, -8, lightConcreteMat, 0.055, false, ['right']);

  // Центральный кинк-ледж с синим коупингом + красный рейл с изломом рядом (фото 2, 4, 12, 13)
  addBox(1.25, 0.48, 5.2, -5.5, 0.24, -14.5, darkConcreteSideMat, 0, true, ['left', 'right']);
  addBox(1.25, 0.48, 4.6, -5.5, 0.05, -9.8, darkConcreteSideMat, -0.085, true, ['left', 'right']);

  // Красный рейл (прямой + наклонный участок, 5 стоек, фото 2, 4, 12, 13)
  addRedRail(-8.6, 0.46, 0.46, -16.8, -12.2, 3);
  addRedRail(-8.6, 0.46, 0.24, -12.2, -7.8, 3);

  // Длинный прямой красный флэт-рейл на правой плазе (фото 3, 5)
  addRedRail(12.5, 0.45, 0.45, -18.5, -5.5, 5);

  // Длинный бетонный ледж с синим стальным уголком вдоль правой стороны плазы (фото 3, 5, 13)
  addBox(1.4, 0.44, 16.0, 23.5, 0.22, -24, darkConcreteSideMat, 0, true, ['left']);
  addBox(1.2, 0.36, 9.0, 23.5, 0.18, 2.0, darkConcreteSideMat, 0, true, ['left']);

  // Гравийные островки-клумбы в бетонных нишах (точно как на фото 2, 4, 5, 10)
  addBox(9.5, 0.04, 11.0, 17.5, 0.02, 11.5, gravelMat);
  addBox(6.5, 0.04, 5.5, -18.0, 0.02, 13.5, gravelMat);

  // ============================================================================
  // 4. АСФАЛЬТОВЫЙ ПАМП-ТРЕК С ЖЁЛТЫМИ ВИРАЖАМИ И ЩЕБЁНКОЙ (ФОТО 6–11)
  // ============================================================================
  // Три параллельные линии волн-роллеров (можно прокачивать скорость через присед/памп!)
  for (let i = 0; i < 4; i++) {
    const rz = 25 + i * 9.5;
    addPumpRoller(-14, rz, 7.5, 7.2, 0.72, i === 1);
    addPumpRoller(0, rz + 2.2, 7.5, 7.2, 0.78, i === 2);
    addPumpRoller(14, rz, 7.5, 7.2, 0.72, i === 1);
  }

  // Высокие контруклоны (бермы) памп-трека с жёлтой разметкой на концах трека (Z = +66)
  addBowlTransition(-10, 66, 22, 1.85, 3.2, 1, 1.8, false);
  addBowlTransition(12, 66, 22, 1.85, 3.2, 1, 1.8, false);
  const yellowArcL = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.06, 0.38), yellowStripeMat);
  yellowArcL.position.set(-10, 1.72, 65.8);
  scene.add(yellowArcL);
  const yellowArcR = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.06, 0.38), yellowStripeMat);
  yellowArcR.position.set(12, 1.72, 65.8);
  scene.add(yellowArcR);

  // Островки светло-серого щебня между линиями памп-трека (фото 6, 9, 10, 11)
  addBox(3.4, 0.04, 18.0, -7.0, 0.02, 42, gravelMat);
  addBox(3.8, 0.04, 22.0, 7.0, 0.02, 44, gravelMat);

  // ============================================================================
  // 5. ПЕРИМЕТР FK-RAMPS: ЧЁРНЫЙ ЗАБОР, ДЕРЕВЯННЫЙ НАВЕС, БОРДОВЫЕ МАЧТЫ И ДЕРЕВЬЯ
  // ============================================================================
  // Чёрное металлическое ограждение по периметру бетонной плазы
  addBox(68, 1.35, 0.12, 0, 0.675, -58.2, blackFenceMat);
  addBox(0.12, 1.35, 76, -34.2, 0.675, -20, blackFenceMat);
  addBox(0.12, 1.35, 76, 34.2, 0.675, -20, blackFenceMat);

  // Деревянный навес-пергола со скамейками справа (фото 1, 2, 12, 13)
  addBox(2.8, 2.6, 9.5, 31.8, 1.3, -38, woodShelterMat, 0, true);

  // Бордовые мачты освещения FK-Ramps (фото 2, 4, 6, 8, 9)
  const poleCoords: [number, number][] = [
    [-33.5, -56], [-33.5, -26], [-33.5, 4],
    [33.5, -56], [33.5, -26], [33.5, 4],
    [-34, 34], [34, 34], [0, 69]
  ];
  for (const [px, pz] of poleCoords) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.5, 8), burgundyPoleMat);
    pole.position.set(px, 3.75, pz);
    scene.add(pole);
  }

  // Парковые деревья вокруг комплекса (InstancedMesh — 2 draw calls)
  const dummy = new THREE.Object3D();
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.2, 7);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 28);

  const crownGeo = new THREE.DodecahedronGeometry(2.3, 1);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x2e6f28 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 28);

  let idx = 0;
  for (let z = -66; z <= 74; z += 14) {
    [-1, 1].forEach((side) => {
      if (idx >= 28) return;
      const tx = side * 41;
      dummy.position.set(tx, 1.6, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 4.4, z);
      dummy.scale.set(1.15, 1.0, 1.15);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
      idx++;
    });
  }
  scene.add(trunks, crowns);

  return rails;
}
