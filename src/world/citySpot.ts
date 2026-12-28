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
 * Процедурный PBR-генератор поверхностей с картой глубины (Bump Map)
 * для бетонных плит боулов, фанерных верт-рамп, кирпичных леджей и асфальта.
 */
function createDepthMaterial(
  baseHex: string,
  grainHex: string,
  jointHex: string,
  tileCols: number,
  tileRows: number,
  repeatX: number,
  repeatY: number,
  bumpScale = 0.006,
  roughness = 0.80
): THREE.MeshStandardMaterial {
  const size = 512;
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
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Мягкий плавный градиент поверхности без пиксельного шума и мерцания
  const grad = cCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.04)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.02)');
  grad.addColorStop(1, 'rgba(255,255,255,0.04)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  cCtx.strokeStyle = jointHex;
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = '#1e1e1e';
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
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  bumpMap.anisotropy = 8;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale,
    roughness,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
}

export function buildCityEnvironment(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];

  const plazaConcreteMat = createDepthMaterial('#cbd5e1', 'rgba(51,65,85,0.18)', 'rgba(71,85,105,0.52)', 4, 4, 18, 24, 0.015, 0.88);
  const bowlConcreteMat = createDepthMaterial('#e2e8f0', 'rgba(71,85,105,0.15)', 'rgba(100,116,139,0.48)', 3, 6, 8, 6, 0.014, 0.84);
  const vertWoodMat = createDepthMaterial('#d97706', 'rgba(120,53,15,0.22)', 'rgba(92,40,10,0.50)', 2, 8, 8, 5, 0.014, 0.80);
  const brickLedgeMat = createDepthMaterial('#b45309', 'rgba(69,26,3,0.25)', 'rgba(254,243,199,0.45)', 6, 12, 4, 2, 0.022, 0.86);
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
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.03), rb);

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

    addBox(0.08, yStart, 0.08, x, yStart / 2, zStart + (zEnd > zStart ? 0.25 : -0.25), darkSteelMat);
    addBox(0.08, yEnd, 0.08, x, yEnd / 2, zEnd - (zEnd > zStart ? 0.25 : -0.25), darkSteelMat);

    rails.push({ x, yStart, yEnd, zStart, zEnd });
  }

  /**
   * Гладкий 28-сегментный Верт-Радиус / Халфпайп с нулевым порожком на въезде (y = -0.02м)
   * и сплошными закрытыми боковыми стенками.
   */
  function addSmoothVertRamp(
    x: number,
    zLip: number,
    width: number,
    height: number,
    radius: number,
    dirZ: -1 | 1,
    deckDepth = 2.6,
    mat: THREE.Material = vertWoodMat
  ) {
    const segs = 28;
    const maxAngle = Math.min(Math.PI * 0.44, Math.acos(Math.max(0.05, 1 - height / radius)));
    const profile: { y: number; z: number }[] = [];

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * maxAngle;
      const py = radius * (1 - Math.cos(a)) - 0.02; // плавное касание земли без ступеньки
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

    // Сплошные боковые стенки рампы
    const sideDepth = Math.abs(backZ - profile[0].z);
    const sideCenterZ = (backZ + profile[0].z) / 2;
    addBox(0.24, lipY - 0.04, sideDepth - 0.06, xL - 0.12, (lipY - 0.04) / 2, sideCenterZ, darkSteelMat);
    addBox(0.24, lipY - 0.04, sideDepth - 0.06, xR + 0.12, (lipY - 0.04) / 2, sideCenterZ, darkSteelMat);

    // Двусторонний набор треугольников для Rapier Trimesh (гарантированный hit луча под любым углом)
    const doubleIndices: number[] = [...indices];
    for (let i = 0; i < indices.length; i += 3) {
      doubleIndices.push(indices[i], indices[i + 2], indices[i + 1]);
    }
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(doubleIndices)).setFriction(0.02),
      rb
    );
    // Сплошная опорная плита под задней площадкой верта (исключает проезд сквозь тыльную стену)
    addBox(width, lipY, Math.max(0.6, deckDepth), x, lipY / 2, zLip + dirZ * (deckDepth / 2), darkSteelMat);

    const copingBar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, width, 10).rotateZ(Math.PI / 2), copingSteelMat);
    copingBar.position.set(x, lipY + 0.02, zLip);
    scene.add(copingBar);
  }

  // ============================================================================
  // 1. БЕТОННАЯ АРЕНА СКЕЙТПАРКА (92м × 135м) С КАРТОЙ ГЛУБИНЫ
  // ============================================================================
  addBox(92, 1, 135, 0, -0.5, -35, plazaConcreteMat);

  // ============================================================================
  // 2. ЦЕНТРАЛЬНАЯ ЛИНИЯ ПРЯМО ПЕРЕД СТАРТОМ (Z = +6 .. -72)
  // ============================================================================
  // Флэт-рейл и длинный кирпичный ледж прямо перед глазами на старте
  addCylinderRail(-3.6, 0.50, 0.50, -14, -2);
  addBox(1.5, 0.48, 12, 3.8, 0.24, -8, brickLedgeMat, 0, true, ['left', 'right']);

  // Центральный A-Frame Фанбокс с плавными заездами, гранями и кинк-рейлом (Z = -20 .. -40)
  addBox(7.4, 0.90, 5.6, 0, 0.45, -30, bowlConcreteMat, 0, true, ['left', 'right']);
  addBox(7.4, 0.90, 6.2, 0, -0.02, -24.3, plazaConcreteMat, 0.155, false, ['left', 'right']);
  addBox(7.4, 0.90, 6.2, 0, -0.02, -35.7, plazaConcreteMat, -0.155, false, ['left', 'right']);
  addCylinderRail(0, 0.44, 1.32, -21.8, -27.2);
  addCylinderRail(0, 1.32, 1.32, -27.2, -32.8);
  addCylinderRail(0, 1.32, 0.44, -32.8, -38.2);

  // Большой Верт-Халфпайп сразу за фанбоксом (Z = -48 .. -76, высота 4.6м, ширина 20м)
  addSmoothVertRamp(0, -76, 20, 4.6, 5.2, -1, 3.0, vertWoodMat);
  addSmoothVertRamp(0, -48, 20, 4.6, 5.2, 1, 3.0, vertWoodMat);

  // ============================================================================
  // 3. ЛЕВАЯ ЗОНА: БЕТОННЫЙ БОУЛ И СПАЙН-ТРАНСФЕР (X = -20, Z = -6 .. -56)
  // ============================================================================
  addSmoothVertRamp(-20, -54, 16, 3.6, 4.2, -1, 2.4, bowlConcreteMat);
  // Спайн (двухсторонний радиус для Spine Transfer и Spine Stall/Grind)
  addSmoothVertRamp(-20, -29.2, 16, 2.6, 3.2, 1, 0.35, bowlConcreteMat);
  addSmoothVertRamp(-20, -28.8, 16, 2.6, 3.2, -1, 0.35, bowlConcreteMat);
  addSmoothVertRamp(-20, -6, 16, 3.6, 4.2, 1, 2.4, bowlConcreteMat);

  // ============================================================================
  // 4. ПРАВАЯ ЗОНА: СТРИТ-ПЛАЗА СО СТУПЕНЯМИ, ХЭНДРЕЙЛОМ, HUBBA И EURO-GAP (X = +18)
  // ============================================================================
  // Разгонный подиум + 8 ступеней + наклонный хэндрейл + Hubba-ледж
  addBox(12, 1.25, 10, 18, 0.625, -18, bowlConcreteMat, 0, true, ['left']);
  addBox(12, 1.25, 7.8, 18, -0.02, -9.4, plazaConcreteMat, -0.165);
  for (let i = 0; i < 8; i++) {
    const stepH = 1.25 - i * 0.155;
    const stepZ = -23.4 - i * 0.52;
    addBox(7.2, stepH, 0.56, 16.5, stepH / 2, stepZ, plazaConcreteMat);
  }
  addCylinderRail(20.6, 1.72, 0.54, -23.0, -27.6);
  // Hubba-ледж рядом со ступенями
  addBox(1.1, 0.65, 5.2, 12.6, 1.15, -25.2, brickLedgeMat, -0.24, true, ['right']);

  // Приземляющий квотерпайп в конце правой плазы
  addSmoothVertRamp(18, -52, 16, 3.8, 4.4, -1, 2.6, bowlConcreteMat);

  // ============================================================================
  // 5. СТАРТОВЫЙ РАЗГОННЫЙ КВОТЕРПАЙП ПОЗАДИ СПАВНА (Z = +26)
  // ============================================================================
  addSmoothVertRamp(0, 26, 24, 3.8, 4.4, 1, 2.8, vertWoodMat);

  // ============================================================================
  // 6. ОКРУЖЕНИЕ ПО ПЕРИМЕТРУ АРЕНЫ (БЕЗ ПОПАДАНИЯ В ЗОНУ КАТАНИЯ)
  // ============================================================================
  const dummy = new THREE.Object3D();
  const bGeo = new THREE.BoxGeometry(12, 1, 14);
  const bMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const buildings = new THREE.InstancedMesh(bGeo, bMat, 16);

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.4, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 16);

  const crownGeo = new THREE.DodecahedronGeometry(1.45, 0);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 16);

  let idx = 0;
  for (let z = -90; z <= 30; z += 18) {
    [-1, 1].forEach((side) => {
      if (idx >= 16) return;
      const bx = side * 56;
      const bh = 12 + (Math.abs(z * 7) % 14);
      dummy.position.set(bx, bh / 2, z);
      dummy.scale.set(1, bh, 1);
      dummy.updateMatrix();
      buildings.setMatrixAt(idx, dummy.matrix);

      const tx = side * 48;
      dummy.scale.set(1, 1, 1);
      dummy.position.set(tx, 1.2, z - 4);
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
