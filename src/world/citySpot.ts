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
 * Генератор процедурных текстур с картой глубины (Bump / Height Map)
 * для бетона, асфальта, кирпичных граней и фанеры верт-рамп.
 */
function createDepthMaterial(
  baseHex: string,
  grainHex: string,
  jointHex: string,
  tileCols: number,
  tileRows: number,
  repeatX: number,
  repeatY: number,
  bumpScale = 0.035,
  roughness = 0.82
): THREE.MeshStandardMaterial {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Зернистость и микрорельеф поверхности (карта глубины)
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % size;
    const y = (i * 137 + Math.floor(i / 40) * 19) % size;
    const dark = i % 2 === 0;
    cCtx.fillStyle = dark ? grainHex : 'rgba(255,255,255,0.07)';
    cCtx.fillRect(x, y, 2, 2);

    bCtx.fillStyle = dark ? '#686868' : '#b8b8b8';
    bCtx.fillRect(x, y, 2, 2);
  }

  // Плиты, швы расширения и рельеф глубины
  cCtx.strokeStyle = jointHex;
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = '#282828';
  bCtx.lineWidth = 3;

  const cellW = size / tileCols;
  const cellH = size / tileRows;
  for (let r = 0; r < tileRows; r++) {
    const offset = (tileCols > 4 && r % 2 === 1) ? cellW * 0.5 : 0;
    for (let c = -1; c <= tileCols; c++) {
      const rx = c * cellW + offset;
      const ry = r * cellH;
      cCtx.strokeRect(rx, ry, cellW, cellH);
      bCtx.strokeRect(rx, ry, cellW, cellH);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale,
    roughness,
    metalness: 0.06,
    side: THREE.DoubleSide
  });
}

export function buildCityEnvironment(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];

  // Материалы с картами глубины (Bump Map)
  const asphaltMat = createDepthMaterial('#334155', 'rgba(15,23,42,0.22)', 'rgba(15,23,42,0.45)', 2, 4, 14, 70, 0.045, 0.88);
  const concreteMat = createDepthMaterial('#cbd5e1', 'rgba(71,85,105,0.16)', 'rgba(100,116,139,0.55)', 4, 4, 12, 32, 0.035, 0.80);
  const plazaSlabMat = createDepthMaterial('#e2e8f0', 'rgba(100,116,139,0.14)', 'rgba(71,85,105,0.50)', 4, 4, 6, 6, 0.04, 0.78);
  const brickLedgeMat = createDepthMaterial('#b45309', 'rgba(69,26,3,0.25)', 'rgba(254,243,199,0.42)', 6, 12, 4, 2, 0.055, 0.84);
  const vertWoodMat = createDepthMaterial('#d97706', 'rgba(120,53,15,0.20)', 'rgba(92,40,10,0.48)', 2, 8, 6, 4, 0.03, 0.72);
  const copingSteelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.85, roughness: 0.18 });
  const goldRailMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.22 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });

  function addBox(
    w: number, h: number, d: number,
    x: number, y: number, z: number,
    mat: THREE.Material,
    rotX = 0,
    castShadow = false,
    grindEdges: ('left' | 'right')[] = []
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
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.04), rb);

    // Автоматический стальной коупинг и грайнд-линия по верхним краям объекта
    for (const edge of grindEdges) {
      const edgeX = edge === 'left' ? x - w / 2 + 0.04 : x + w / 2 - 0.04;
      const halfD = (d / 2) * Math.cos(rotX);
      const deltaY = (d / 2) * Math.sin(rotX);
      const topOffsetY = (h / 2) * Math.cos(rotX);
      const yStart = y + topOffsetY + deltaY;
      const yEnd = y + topOffsetY - deltaY;
      const zStart = z - halfD;
      const zEnd = z + halfD;

      const cLen = Math.hypot(zEnd - zStart, yEnd - yStart);
      const cMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, cLen, 8).rotateX(Math.PI / 2), copingSteelMat);
      cMesh.position.set(edgeX, (yStart + yEnd) / 2, (zStart + zEnd) / 2);
      cMesh.rotation.x = rotX;
      scene.add(cMesh);

      rails.push({ x: edgeX, yStart, yEnd, zStart, zEnd });
    }
    return mesh;
  }

  function addCylinderRail(x: number, yStart: number, yEnd: number, zStart: number, zEnd: number, radius = 0.055) {
    const len = Math.hypot(zEnd - zStart, yEnd - yStart);
    const angle = Math.atan2(yEnd - yStart, zEnd - zStart);
    const geo = new THREE.CylinderGeometry(radius, radius, len, 10).rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, goldRailMat);
    mesh.position.set(x, (yStart + yEnd) / 2, (zStart + zEnd) / 2);
    mesh.rotation.x = -angle;
    mesh.castShadow = true;
    scene.add(mesh);

    // Опорные стойки рейла
    addBox(0.08, yStart, 0.08, x, yStart / 2, zStart + (zEnd > zStart ? 0.25 : -0.25), darkSteelMat);
    addBox(0.08, yEnd, 0.08, x, yEnd / 2, zEnd - (zEnd > zStart ? 0.25 : -0.25), darkSteelMat);

    rails.push({ x, yStart, yEnd, zStart, zEnd });
  }

  /**
   * Гладкий параметрический Верт-Радиус / Квотерпайп / Верт-Рампа
   * с единым Trimesh-коллайдером (0 швов, 0 застреваний в текстурах) и верхним коупингом!
   */
  function addSmoothVertRamp(
    x: number,
    zLip: number,
    width: number,
    height: number,
    radius: number,
    dirZ: -1 | 1, // -1 = подъем в сторону -Z, +1 = подъем в сторону +Z
    deckDepth = 2.6,
    mat: THREE.Material = vertWoodMat
  ) {
    const segs = 24;
    const maxAngle = Math.min(Math.PI * 0.485, Math.acos(Math.max(0.02, 1 - height / radius)));
    const profile: { y: number; z: number }[] = [];

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * maxAngle;
      const py = radius * (1 - Math.cos(a));
      const pz = zLip - dirZ * radius * (Math.sin(maxAngle) - Math.sin(a));
      profile.push({ y: py, z: pz });
    }
    const lipY = profile[profile.length - 1].y;
    const backZ = zLip + dirZ * deckDepth;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const xL = x - width / 2;
    const xR = x + width / 2;

    // Верхняя криволинейная поверхность радиуса + верхняя площадка (deck)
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

    // Задняя стенка и боковые борта (закрытый объем без дыр в геометрии)
    const baseStart = positions.length / 3;
    positions.push(xL, 0, backZ, xR, 0, backZ);
    uvs.push(0, 0, 1, 0);
    const topBackIdx = (surfPts.length - 1) * 2;
    if (dirZ === -1) {
      indices.push(topBackIdx, baseStart, topBackIdx + 1, topBackIdx + 1, baseStart, baseStart + 1);
    } else {
      indices.push(topBackIdx, topBackIdx + 1, baseStart, topBackIdx + 1, baseStart + 1, baseStart);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);

    // Боковые закрывающие стенки верта
    const sideDepth = Math.abs(backZ - profile[0].z);
    const sideCenterZ = (backZ + profile[0].z) / 2;
    const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.18, lipY, sideDepth), darkSteelMat);
    sideWallL.position.set(xL + 0.09, lipY / 2, sideCenterZ);
    scene.add(sideWallL);
    const sideWallR = new THREE.Mesh(new THREE.BoxGeometry(0.18, lipY, sideDepth), darkSteelMat);
    sideWallR.position.set(xR - 0.09, lipY / 2, sideCenterZ);
    scene.add(sideWallR);

    // Точный Trimesh-коллайдер из тех же самых вершин (нулевое расхождение визуала и физики!)
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices)).setFriction(0.03),
      rb
    );

    // Стальной коупинг на верхней кромке (lip) для вылетов и Lip/Coping Grinds
    const copingBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, width, 10).rotateZ(Math.PI / 2), copingSteelMat);
    copingBar.position.set(x, lipY + 0.015, zLip);
    scene.add(copingBar);
  }

  // ============================================================================
  // 1. БАЗОВАЯ ПЛОЩАДКА СКЕЙТПАРКА (280м × 92м) С ТЕКСТУРАМИ ГЛУБИНЫ
  // ============================================================================
  addBox(24, 1, 280, 0, -0.5, -20, asphaltMat);
  addBox(34, 1.18, 280, -29, -0.41, -20, concreteMat);
  addBox(34, 1.18, 280, 29, -0.41, -20, concreteMat);

  // Бордюрные грани по всей длине центральной аллеи
  rails.push({ x: -12.02, yStart: 0.18, yEnd: 0.18, zStart: -150, zEnd: 110 });
  rails.push({ x: 12.02, yStart: 0.18, yEnd: 0.18, zStart: -150, zEnd: 110 });

  // ============================================================================
  // 2. ЗОНА СТАРТА И СТРИТ-ЛИНИЯ (Z = +25 .. -45)
  // ============================================================================
  // Прямой флэт-рейл и низкий мануал-пад прямо по курсу от старта
  addCylinderRail(-3.8, 0.52, 0.52, -16, -2);
  addBox(2.4, 0.28, 11, 3.6, 0.14, -9, plazaSlabMat, 0, true, ['left', 'right']);

  // Двухуровневый мануал-пад + длинный кирпичный ледж слева
  addBox(2.6, 0.26, 14, -16.5, 0.31, -14, plazaSlabMat, 0, true, ['left', 'right']);
  addBox(1.3, 0.56, 14, -18.2, 0.46, -14, brickLedgeMat, 0, true, ['right']);

  // Стрит-подиум со скатом, 6 ступенями и наклонным хэндрейлом справа
  addBox(10, 1.1, 11, 18.5, 0.73, -20, plazaSlabMat, 0, true, ['left']);
  addBox(10, 1.1, 7.6, 18.5, 0.10, -11.2, concreteMat, -0.165);
  for (let i = 0; i < 6; i++) {
    const stepH = 1.1 - i * 0.18;
    const stepZ = -25.8 - i * 0.55;
    addBox(6.5, stepH, 0.6, 17.0, 0.18 + stepH / 2, stepZ, concreteMat);
  }
  addCylinderRail(20.6, 1.65, 0.62, -25.0, -29.2);

  // ============================================================================
  // 3. ЦЕНТРАЛЬНЫЙ A-FRAME ФАНБОКС С КИНК-РЕЙЛОМ И ГРАНЯМИ (Z = -42 .. -64)
  // ============================================================================
  addBox(7.2, 0.85, 6.0, 0, 0.425, -52, plazaSlabMat, 0, true, ['left', 'right']);
  addBox(7.2, 0.85, 6.0, 0, -0.02, -46.2, concreteMat, 0.155, false, ['left', 'right']);
  addBox(7.2, 0.85, 6.0, 0, -0.02, -57.8, concreteMat, -0.155, false, ['left', 'right']);
  // Центральный рейл через весь фанбокс (подъем -> стол -> спуск)
  addCylinderRail(0, 0.42, 1.28, -44.2, -49.0);
  addCylinderRail(0, 1.28, 1.28, -49.0, -55.0);
  addCylinderRail(0, 1.28, 0.42, -55.0, -59.8);

  // ============================================================================
  // 4. БОЛЬШАЯ ВЕРТ-ЗОНА И ХАЛФ-ПАЙП (Z = -75 .. -115)
  // ============================================================================
  // Классический Vert Half-Pipe (высота 4.4м, ширина 18м) для высоких вылетов и грэбов!
  addSmoothVertRamp(0, -108, 18, 4.4, 4.8, -1, 3.2, vertWoodMat);
  addSmoothVertRamp(0, -76, 18, 4.4, 4.8, 1, 3.2, vertWoodMat);

  // Боковые трансфер-квотерпайпы на плазах (высота 3.2м)
  addSmoothVertRamp(-26, -72, 14, 3.2, 3.6, -1, 2.5, concreteMat);
  addSmoothVertRamp(-26, -42, 14, 3.2, 3.6, 1, 2.5, concreteMat);
  addSmoothVertRamp(26, -72, 14, 3.2, 3.6, -1, 2.5, concreteMat);
  addSmoothVertRamp(26, -42, 14, 3.2, 3.6, 1, 2.5, concreteMat);

  // ============================================================================
  // 5. МЕГА-ДРОП И БОЛЬШАЯ СТУПЕНЧАТАЯ СЕКЦИЯ В ЮЖНОЙ ЧАСТИ (Z = +32 .. +95)
  // ============================================================================
  // Стартовый квотерпайп позади спавна (высота 3.6м) для разгона в парк
  addSmoothVertRamp(0, 36, 20, 3.6, 4.0, 1, 3.0, vertWoodMat);

  // Мега-рампа с высоким дропом (высота 6.2м) на дальней плазе (Z = -122 .. -152)
  addSmoothVertRamp(0, -148, 16, 6.2, 6.6, -1, 3.5, vertWoodMat);

  // ============================================================================
  // 6. ОКРУЖЕНИЕ СКЕЙТПАРКА (ФОНАРИ, ОГРАЖДЕНИЯ И ЗДАНИЯ ПО ПЕРИМЕТРУ)
  // ============================================================================
  const dummy = new THREE.Object3D();
  const bGeo = new THREE.BoxGeometry(12, 1, 14);
  const bMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const buildings = new THREE.InstancedMesh(bGeo, bMat, 24);

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.4, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 24);

  const crownGeo = new THREE.DodecahedronGeometry(1.45, 0);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 24);

  let idx = 0;
  for (let z = -140; z <= 80; z += 20) {
    [-1, 1].forEach((side) => {
      if (idx >= 24) return;
      const bx = side * 49;
      const bh = 12 + (Math.abs(z * 7) % 14);
      dummy.position.set(bx, bh / 2, z);
      dummy.scale.set(1, bh, 1);
      dummy.updateMatrix();
      buildings.setMatrixAt(idx, dummy.matrix);

      const tx = side * 40;
      dummy.scale.set(1, 1, 1);
      dummy.position.set(tx, 1.38, z - 4);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 3.3, z - 4);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
      idx++;
    });
  }
  scene.add(buildings, trunks, crowns);

  return rails;
}
