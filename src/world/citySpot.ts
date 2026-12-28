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
 * Процедурная текстура шлифованного бетона / асфальта / щебня без мерцания
 */
function createCleanSurfaceMaterial(
  baseHex: string,
  seamHex: string,
  cols: number,
  rows: number,
  repeatX: number,
  repeatY: number,
  roughness = 0.85,
  vertexColors = false,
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
    for (let i = 0; i < 2600; i++) {
      const gx = (i * 97) % size;
      const gy = (i * 151 + Math.floor(i / 32) * 23) % size;
      ctx.fillStyle = i % 3 === 0 ? '#6b7280' : i % 3 === 1 ? '#e5e7eb' : '#9ca3af';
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
    vertexColors,
    side: THREE.DoubleSide
  });
}

/**
 * Точная аналитическая карта высот бетонной скейт-плазы с ВРЕЗАННЫМ ВГЛУБЬ (y < 0) боулом FK-Ramps!
 * Верхний уровень плазы = 0.0м; дно двухсекционного боула утоплено до y = -2.25м (как на фото 1, 2, 3, 4).
 */
function sampleConcretePlazaHeight(x: number, z: number): number {
  let h = 0;

  // 1. Глубокая секция боула (слева-сзади: X = -25..-6, Z = -52..-32, глубина -2.25м)
  const bowlDeepDistX = Math.max(0, Math.abs(x - -15.5) - 6.8);
  const bowlDeepDistZ = Math.max(0, Math.abs(z - -42.0) - 7.2);
  const dDeep = Math.hypot(bowlDeepDistX, bowlDeepDistZ);
  if (dDeep < 3.2) {
    const t = dDeep / 3.2; // 0 = дно боула (-2.25м), 1 = верхний красный коупинг (0.0м)
    h = Math.min(h, -2.25 * (1 - t * t));
  }

  // 2. Вторая секция боула + полуостров-спайн (центр-сзади: X = -6..+9, Z = -52..-36, глубина -2.10м)
  const bowlRightDistX = Math.max(0, Math.abs(x - 2.0) - 5.2);
  const bowlRightDistZ = Math.max(0, Math.abs(z - -44.0) - 5.5);
  const dRight = Math.hypot(bowlRightDistX, bowlRightDistZ);
  if (dRight < 3.0) {
    const t = dRight / 3.0;
    h = Math.min(h, -2.10 * (1 - t * t));
  }

  // Выступающий полуостров-спайн в центре боула (X = -2..+4, Z = -39..-33, поднимается обратно до 0.0м!)
  const penDistX = Math.max(0, Math.abs(x - 1.0) - 1.4);
  const penDistZ = Math.max(0, Math.abs(z - -35.5) - 2.2);
  const dPen = Math.hypot(penDistX, penDistZ);
  if (dPen < 2.6) {
    const t = dPen / 2.6;
    const penH = -2.10 * (t * t);
    h = Math.max(h, penH);
  }

  // 3. Вытянутый мелководный рукав боула вдоль левого забора (X = -24..-15, Z = -32..-14, глубина -1.55м)
  const armDistX = Math.max(0, Math.abs(x - -19.5) - 2.2);
  const armDistZ = Math.max(0, Math.abs(z - -23.0) - 7.5);
  const dArm = Math.hypot(armDistX, armDistZ);
  if (dArm < 2.6) {
    const t = dArm / 2.6;
    h = Math.min(h, -1.55 * (1 - t * t));
  }

  // 4. Плавный стрит-бэнк (перепад высот плазы на Z = -10..-3, подъем на +0.48м в сторону юга, фото 2, 5, 12, 13)
  if (x > -14 && x < 28 && z > -14 && z < 16) {
    if (z < -6) {
      const bt = THREE.MathUtils.clamp((z - -11) / 5.0, 0, 1);
      h = Math.max(h, 0.48 * (0.5 - 0.5 * Math.cos(bt * Math.PI)));
    } else if (z < 11) {
      h = Math.max(h, 0.48);
    } else {
      const dt = THREE.MathUtils.clamp((16 - z) / 5.0, 0, 1);
      h = Math.max(h, 0.48 * (0.5 - 0.5 * Math.cos(dt * Math.PI)));
    }
  }

  // 5. Разгонный квотер-бэнк справа-сзади (X = +12..+28, Z = -52..-44, подъем до +1.45м, фото 1, 2, 7)
  if (x > 11 && x < 29 && z > -54 && z < -42) {
    const qt = THREE.MathUtils.clamp((-42 - z) / 8.0, 0, 1);
    const sideFade = 1 - Math.pow(Math.max(0, Math.abs(x - 20) - 7.5) / 2.0, 2);
    if (sideFade > 0) {
      h = Math.max(h, 1.85 * (qt * qt) * sideFade);
    }
  }

  return h;
}

/**
 * Непрерывный 3D-рельеф асфальтового памп-трека FK-Ramps (Z = +18 .. +68)
 * с глубокими впадинами, волнами-роллерами и высокими контруклонами (бермами) по периметру!
 */
function samplePumpTrackHeight(x: number, z: number): number {
  const cz = 43.0;
  // Внешняя чаша контруклонов (берм) по периметру памп-трека
  const nx = x / 29.0;
  const nz = (z - cz) / 23.0;
  const radial = Math.hypot(nx, nz);

  let berm = 0;
  if (radial > 0.62 && radial < 1.15) {
    const bt = Math.sin(((radial - 0.62) / 0.53) * Math.PI);
    berm = Math.max(0, bt) * 1.95;
  }

  // Внутренние волны-роллеры (3 продольные ветки памп-трека, как на фото 6–11)
  const waveZ = Math.sin((z - 20) * 0.62) * 0.68 + Math.cos((z - 20) * 0.31) * 0.32;
  const trackLane = Math.cos(x * 0.28) * 0.35 + 0.65;
  const innerFade = THREE.MathUtils.clamp(1 - Math.pow(radial / 0.85, 3), 0, 1);
  const rollers = (waveZ * trackLane + 0.15) * innerFade;

  return berm + rollers;
}

export function buildCityEnvironment(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];

  const concreteSurfaceMat = createCleanSurfaceMaterial('#eef1f5', 'rgba(100,116,139,0.28)', 4, 4, 18, 20, 0.84, true);
  const pumpSurfaceMat = createCleanSurfaceMaterial('#4b5563', 'rgba(17,24,39,0.22)', 2, 2, 14, 14, 0.90, true);
  const darkLedgeMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.84 });
  const gravelMat = createCleanSurfaceMaterial('#9ca3af', '#6b7280', 1, 1, 8, 8, 0.96, false, true);
  const grassMat = new THREE.MeshLambertMaterial({ color: 0x65834a });

  const redCopingMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.65, roughness: 0.24 });
  const blueCopingMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.72, roughness: 0.22 });
  const burgundyPoleMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, metalness: 0.55, roughness: 0.32 });
  const blackFenceMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.6, roughness: 0.4 });
  const woodShelterMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
  const yellowBermMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });

  /**
   * Строит единую бесшовную 3D-поверхность (Mesh + Rapier Trimesh) с Vertex-Color AO затенением глубины!
   */
  function buildHeightfieldTerrain(
    xMin: number, xMax: number, segX: number,
    zMin: number, zMax: number, segZ: number,
    heightFn: (x: number, z: number) => number,
    mat: THREE.Material,
    baseColorHex: number,
    deepColorHex: number,
    ridgeColorHex: number
  ) {
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const cBase = new THREE.Color(baseColorHex);
    const cDeep = new THREE.Color(deepColorHex);
    const cRidge = new THREE.Color(ridgeColorHex);
    const tmpCol = new THREE.Color();

    for (let iz = 0; iz <= segZ; iz++) {
      const tz = iz / segZ;
      const z = THREE.MathUtils.lerp(zMin, zMax, tz);
      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX;
        const x = THREE.MathUtils.lerp(xMin, xMax, tx);
        const y = heightFn(x, z);
        positions.push(x, y, z);
        uvs.push(tx * 14, tz * 16);

        // Затенение глубины (AO): дно боула и впадины темнее, гребни и верхняя плаза светлее!
        if (y < 0) {
          const depthT = THREE.MathUtils.clamp(-y / 1.65, 0, 1);
          tmpCol.copy(cBase).lerp(cDeep, depthT * 0.78);
        } else {
          const ridgeT = THREE.MathUtils.clamp(y / 1.45, 0, 1);
          tmpCol.copy(cBase).lerp(cRidge, ridgeT * 0.45);
        }
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    const rowStride = segX + 1;
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * rowStride + ix;
        const b = a + 1;
        const c = (iz + 1) * rowStride + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);

    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices)).setFriction(0.015),
      rb
    );
  }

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
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.02), rb);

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

  // ============================================================================
  // 1. ОКРУЖАЮЩИЙ ГАЗОН + БЕСШОВНАЯ 3D-ЧАША БЕТОННОЙ ПЛАЗЫ И АСФАЛЬТОВОГО ПАМП-ТРЕКА
  // ============================================================================
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(180, 220).rotateX(-Math.PI / 2), grassMat);
  groundMesh.position.set(0, -1.85, 5);
  scene.add(groundMesh);

  // Бетонная скейт-плаза с врезанным боулом (Z = -58 .. +18, X = -34 .. +34)
  buildHeightfieldTerrain(
    -34, 34, 96,
    -58, 18, 108,
    sampleConcretePlazaHeight,
    concreteSurfaceMat,
    0xdde2e8, // основной светлый бетон
    0x525d6b, // глубокое затенение в чаше боула (-2.25м)
    0xf8fafc  // светлые гребни и верхняя плаза
  );

  // Асфальтовый памп-трек (Z = +18 .. +68, X = -34 .. +34)
  buildHeightfieldTerrain(
    -34, 34, 88,
    18, 68, 72,
    samplePumpTrackHeight,
    pumpSurfaceMat,
    0x4b5563, // асфальт памп-трека
    0x111827, // тени в ложбинах между волнами
    0x9ca3af  // светлые гребни роллеров и берм
  );

  // ============================================================================
  // 2. КРАСНЫЙ ТРУБЧАТЫЙ КОУПИНГ ПО КРОМКЕ ВРЕЗАННОГО БОУЛА (Y = 0.02м, ФОТО 1–4)
  // ============================================================================
  function addRedCopingSegment(x1: number, z1: number, x2: number, z2: number) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, len, 8).rotateX(Math.PI / 2), redCopingMat);
    bar.position.set((x1 + x2) / 2, 0.03, (z1 + z2) / 2);
    bar.rotation.y = angle;
    scene.add(bar);
  }
  // Контур красного коупинга по верхнему краю врезанного боула
  addRedCopingSegment(-25.5, -52.2, 10.2, -52.2);
  addRedCopingSegment(-25.5, -52.2, -25.5, -13.0);
  addRedCopingSegment(-25.5, -13.0, -14.0, -13.0);
  addRedCopingSegment(-14.0, -13.0, -14.0, -32.0);
  addRedCopingSegment(-14.0, -32.0, -2.5, -32.0);
  addRedCopingSegment(-2.5, -32.0, -2.5, -38.8);
  addRedCopingSegment(-2.5, -38.8, 4.5, -38.8);
  addRedCopingSegment(4.5, -38.8, 4.5, -32.0);
  addRedCopingSegment(4.5, -32.0, 10.2, -32.0);
  addRedCopingSegment(10.2, -32.0, 10.2, -52.2);

  // Гранитный ледж с синим уголком на верхней площадке за боулом (фото 1, 2, 14)
  addBox(7.8, 0.48, 1.35, -13.5, 0.24, -54.5, darkLedgeMat, 0, true, ['left', 'right']);

  // ============================================================================
  // 3. СТРИТ-ФИГУРЫ FK-RAMPS С СИНИМ КОУПИНГОМ И КРАСНЫМИ ПЕРИЛАМИ (ФОТО 2–5, 12–13)
  // ============================================================================
  // Левый длинный ледж у ограждения (фото 2, 12)
  addBox(1.15, 0.48, 11.5, -24.5, 0.42, -5.0, darkLedgeMat, 0, true, ['left', 'right']);

  // Центральный кинк-ледж с синим коупингом на стрит-бэнке (фото 2, 4, 12, 13)
  addBox(1.25, 0.46, 5.2, -5.5, 0.71, -3.5, darkLedgeMat, 0, true, ['left', 'right']);
  addBox(1.25, 0.46, 4.8, -5.5, 0.48, -8.4, darkLedgeMat, 0.095, true, ['left', 'right']);

  // Красный рейл с изломом параллельно центральному леджу (5 стоек, фото 2, 4, 12, 13)
  addRedRail(-8.6, 0.92, 0.92, -5.8, -1.2, 3);
  addRedRail(-8.6, 0.52, 0.92, -10.5, -5.8, 3);

  // Длинный красный флэт-рейл на правой части плазы (фото 3, 5)
  addRedRail(12.5, 0.92, 0.92, -4.0, 8.5, 5);

  // Правый длинный бетонный ледж с синим стальным уголком (фото 3, 5, 13)
  addBox(1.35, 0.44, 15.0, 23.5, 0.68, -2.0, darkLedgeMat, 0, true, ['left']);

  // Гравийные островки-клумбы (фото 2, 4, 5, 10)
  addBox(9.2, 0.06, 10.5, 18.0, 0.49, 10.5, gravelMat);
  addBox(5.5, 0.06, 18.0, -7.2, 0.36, 43.0, gravelMat);
  addBox(5.5, 0.06, 18.0, 7.2, 0.36, 43.0, gravelMat);

  // Жёлтые дуги разметки на контруклонах (бермах) памп-трека (фото 6–11)
  const yellowArc1 = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.06, 0.42), yellowBermMat);
  yellowArc1.position.set(0, 1.38, 63.5);
  scene.add(yellowArc1);
  const yellowArc2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 28.0), yellowBermMat);
  yellowArc2.position.set(-26.5, 1.38, 43.0);
  scene.add(yellowArc2);
  const yellowArc3 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 28.0), yellowBermMat);
  yellowArc3.position.set(26.5, 1.38, 43.0);
  scene.add(yellowArc3);

  // ============================================================================
  // 4. ПЕРИМЕТР: ЧЁРНЫЙ ЗАБОР, ДЕРЕВЯННЫЙ НАВЕС, БОРДОВЫЕ МАЧТЫ И ДЕРЕВЬЯ
  // ============================================================================
  addBox(68, 1.35, 0.12, 0, 0.675, -58.2, blackFenceMat);
  addBox(0.12, 1.35, 76, -34.2, 0.675, -20, blackFenceMat);
  addBox(0.12, 1.35, 76, 34.2, 0.675, -20, blackFenceMat);
  addBox(2.8, 2.6, 9.5, 31.8, 1.3, -38, woodShelterMat, 0, true);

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
