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
 * Генератор текстуры уличного граффити для внешних стен скейтпарка (как на рендерах 3ddd)
 */
function createGraffitiTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, h);

  const palette = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#ec4899', '#facc15', '#22d3ee'];
  for (let i = 0; i < 65; i++) {
    const cx = ((i * 173) % (w - 80)) + 40;
    const cy = ((i * 89) % (h - 60)) + 30;
    const rx = 26 + (i % 5) * 14;
    const ry = 18 + (i % 4) * 11;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = palette[i % palette.length];
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
  }

  // Яркие теги и обводки поверх заливки
  ctx.font = '900 54px sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#090d16';
  const tags = ['SKATE', 'FLOW', '3DDD', 'BELGOROD', 'VERT', 'OLLIE'];
  tags.forEach((tag, idx) => {
    const tx = 40 + idx * 165;
    const ty = 145 + (idx % 2 === 0 ? -18 : 22);
    ctx.strokeText(tag, tx, ty);
    ctx.fillStyle = palette[(idx * 2 + 1) % palette.length];
    ctx.fillText(tag, tx, ty);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Чистая архитектурная текстура бетонных плит / тротуарной плитки без мерцания
 */
function createArchitecturalConcrete(
  baseHex: string,
  seamHex: string,
  cols: number,
  rows: number,
  repeatX: number,
  repeatY: number,
  vertexColors = false
): THREE.MeshStandardMaterial {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = seamHex;
  ctx.lineWidth = 2;
  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.strokeRect(c * cw, r * ch, cw, ch);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;

  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.85,
    metalness: 0.04,
    vertexColors,
    side: THREE.DoubleSide
  });
}

export function buildCityEnvironment(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];

  // Материалы 1-в-1 как на 3D-рендерах:
  const lightDeckConcrete = createArchitecturalConcrete('#d1d5db', 'rgba(107,114,128,0.32)', 4, 4, 16, 16, false);
  const poolConcreteMat = createArchitecturalConcrete('#e5e7eb', 'rgba(107,114,128,0.28)', 4, 4, 10, 10, true);
  const darkSlopeConcrete = createArchitecturalConcrete('#6b7280', 'rgba(55,65,81,0.42)', 4, 4, 8, 8, false);
  const tileWalkwayMat = createArchitecturalConcrete('#9ca3af', 'rgba(55,65,81,0.48)', 8, 8, 22, 22, false);
  const graffitiMat = new THREE.MeshStandardMaterial({ map: createGraffitiTexture(), roughness: 0.78 });

  const yellowSteelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.45, roughness: 0.28 });
  const blackSteelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.65, roughness: 0.35 });
  const treeFoliageMat = new THREE.MeshLambertMaterial({ color: 0x2f5d27 });
  const planterSoilMat = new THREE.MeshLambertMaterial({ color: 0x4b3621 });

  function addBox(
    w: number, h: number, d: number,
    x: number, y: number, z: number,
    mat: THREE.Material,
    rotX = 0,
    castShadow = true,
    yellowEdges: ('left' | 'right')[] = []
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

    // Фирменный жёлтый стальной кант по краям фигур (как на рендерах)
    for (const edge of yellowEdges) {
      const edgeX = edge === 'left' ? x - w / 2 + 0.04 : x + w / 2 - 0.04;
      const halfD = (d / 2) * Math.cos(rotX);
      const deltaY = (d / 2) * Math.sin(rotX);
      const topOffsetY = (h / 2) * Math.cos(rotX);
      const yStart = y + topOffsetY + deltaY;
      const yEnd = y + topOffsetY - deltaY;
      const zStart = z - halfD;
      const zEnd = z + halfD;

      const cLen = Math.hypot(zEnd - zStart, yEnd - yStart);
      const angleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, cLen), yellowSteelMat);
      angleMesh.position.set(edgeX, (yStart + yEnd) / 2, (zStart + zEnd) / 2);
      angleMesh.rotation.x = rotX;
      scene.add(angleMesh);

      rails.push({ x: edgeX, yStart, yEnd, zStart, zEnd });
    }
    return mesh;
  }

  function addYellowRail(x: number, yStart: number, yEnd: number, zStart: number, zEnd: number, posts = 3) {
    const len = Math.hypot(zEnd - zStart, yEnd - yStart);
    const angle = Math.atan2(yEnd - yStart, zEnd - zStart);
    const geo = new THREE.CylinderGeometry(0.052, 0.052, len, 10).rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, yellowSteelMat);
    mesh.position.set(x, (yStart + yEnd) / 2, (zStart + zEnd) / 2);
    mesh.rotation.x = -angle;
    mesh.castShadow = true;
    scene.add(mesh);

    for (let i = 0; i < posts; i++) {
      const t = posts === 1 ? 0.5 : 0.06 + (i / (posts - 1)) * 0.88;
      const pz = THREE.MathUtils.lerp(zStart, zEnd, t);
      const py = THREE.MathUtils.lerp(yStart, yEnd, t);
      addBox(0.055, py, 0.055, x, py / 2, pz, yellowSteelMat);
    }

    rails.push({ x, yStart, yEnd, zStart, zEnd });
  }

  function addQuarterPipe(
    x: number,
    zLip: number,
    width: number,
    height: number,
    radius: number,
    dirZ: -1 | 1,
    deckDepth = 2.2,
    yBase = 0
  ) {
    const segs = 28;
    const effectiveR = Math.max(radius, height * 1.45);
    const maxAngle = Math.min(Math.PI * 0.35, Math.acos(Math.max(0.08, 1 - height / effectiveR)));
    const profile: { y: number; z: number }[] = [];

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * maxAngle;
      const py = yBase + effectiveR * (1 - Math.cos(a)) - 0.01;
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

    const mesh = new THREE.Mesh(geom, darkSlopeConcrete);
    mesh.receiveShadow = true;
    scene.add(mesh);

    const sideDepth = Math.abs(backZ - profile[0].z) - 0.08;
    const sideCenterZ = (backZ + profile[0].z) / 2;
    const wallH = lipY - yBase - 0.05;
    if (wallH > 0.1) {
      addBox(0.22, wallH, sideDepth, xL - 0.12, yBase + wallH / 2, sideCenterZ, darkSlopeConcrete, 0, false);
      addBox(0.22, wallH, sideDepth, xR + 0.12, yBase + wallH / 2, sideCenterZ, darkSlopeConcrete, 0, false);
      addBox(width - 0.06, wallH, Math.max(0.5, deckDepth - 0.1), x, yBase + wallH / 2, zLip + dirZ * (deckDepth / 2), darkSlopeConcrete, 0, false);
    }

    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices)).setFriction(0.012),
      rb
    );

    const copingBar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, width, 10).rotateZ(Math.PI / 2), yellowSteelMat);
    copingBar.position.set(x, lipY + 0.02, zLip);
    scene.add(copingBar);
  }

  // ============================================================================
  // 1. ВНЕШНИЙ ТРОТУАР ИЗ ПЛИТКИ + ОСНОВНАЯ БЕТОННАЯ АРЕНА (64м × 64м)
  // ============================================================================
  addBox(96, 0.4, 96, 0, -0.25, -16, tileWalkwayMat, 0, false);
  addBox(64, 0.6, 64, 0, -0.30, -16, lightDeckConcrete, 0, false);

  // ============================================================================
  // 2. ВЕРХНИЙ ПОДИУМ С ВРЕЗАННЫМ ПУЛОМ-БОУЛОМ («ФАСОЛИНА» С ЖЁЛТЫМ КОУПИНГОМ)
  //    Расположен справа-сзади (X = +2..+30, Z = -46..-14, высота подиума +2.6м)
  // ============================================================================
  const poolXMin = 2, poolXMax = 30, poolZMin = -46, poolZMax = -14;
  const segX = 56, segZ = 64;
  const pPos: number[] = [];
  const pUvs: number[] = [];
  const pCols: number[] = [];
  const pIdx: number[] = [];
  const cTop = new THREE.Color(0xd1d5db);
  const cBottom = new THREE.Color(0x6b7280);
  const tmpC = new THREE.Color();

  function sampleUpperPool(x: number, z: number): number {
    // Плавный пул в форме фасолины внутри подиума y = 2.6м (глубина пула до y = 0.65м)
    const d1 = Math.hypot((x - 13.5) / 5.2, (z - -28.0) / 6.2);
    const d2 = Math.hypot((x - 20.5) / 4.5, (z - -35.5) / 5.5);
    const dMin = Math.min(d1, d2);
    if (dMin < 1.0) {
      const t = dMin;
      return 0.65 + 1.95 * (t * t);
    }
    return 2.60;
  }

  for (let iz = 0; iz <= segZ; iz++) {
    const tz = iz / segZ;
    const z = THREE.MathUtils.lerp(poolZMin, poolZMax, tz);
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      const x = THREE.MathUtils.lerp(poolXMin, poolXMax, tx);
      const y = sampleUpperPool(x, z);
      pPos.push(x, y, z);
      pUvs.push(tx * 8, tz * 8);
      const depthT = THREE.MathUtils.clamp((2.60 - y) / 1.95, 0, 1);
      tmpC.copy(cTop).lerp(cBottom, depthT * 0.75);
      pCols.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }
  const stride = segX + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = (iz + 1) * stride + ix;
      const d = c + 1;
      pIdx.push(a, c, b, b, c, d);
    }
  }
  const poolGeom = new THREE.BufferGeometry();
  poolGeom.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  poolGeom.setAttribute('uv', new THREE.Float32BufferAttribute(pUvs, 2));
  poolGeom.setAttribute('color', new THREE.Float32BufferAttribute(pCols, 3));
  poolGeom.setIndex(pIdx);
  poolGeom.computeVertexNormals();
  const poolMesh = new THREE.Mesh(poolGeom, poolConcreteMat);
  poolMesh.receiveShadow = true;
  scene.add(poolMesh);

  const poolRb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pPos), new Uint32Array(pIdx)).setFriction(0.015), poolRb);

  // Внешние стены подиума с ярким граффити (по периметру X=30 и Z=-46) и бетонная перегородка внутри
  addBox(0.3, 2.6, 32, 30.05, 1.3, -30, graffitiMat);
  addBox(28, 2.6, 0.3, 16, 1.3, -46.05, graffitiMat);
  addBox(0.3, 2.6, 32, 2.0, 1.3, -30, darkSlopeConcrete);

  // Большой спуск-бэнк с подиума (+2.6м -> 0.0м) в центральную плазу + вмонтированный волл-ледж!
  addQuarterPipe(16, -14.0, 28, 2.6, 3.8, -1, 0.4, 0);
  addBox(6.8, 0.45, 1.1, 18.0, 1.55, -12.6, lightDeckConcrete, 0, true, ['left', 'right']);

  // ============================================================================
  // 3. СТРИТ-ПЛАЗА С ЖЁЛТЫМИ ПЕРИЛАМИ, ПИРАМИДОЙ, СТУПЕНЯМИ И КВОТЕРПАЙПАМИ
  // ============================================================================
  // Дальняя стена из квотерпайпов вдоль Z = -44 (слева от подиума, X = -30 .. +2)
  addQuarterPipe(-14, -44.0, 32, 2.6, 3.8, -1, 2.0, 0);

  // Подиум со ступенями (5 ступеней) и двумя жёлтыми хэндрейлами (слева-сзади, X = -14, Z = -28)
  addBox(8.5, 0.95, 9.0, -14.0, 0.475, -31.0, lightDeckConcrete, 0, true, ['left', 'right']);
  for (let i = 0; i < 5; i++) {
    const sh = 0.95 - i * 0.19;
    addBox(4.8, sh, 0.45, -14.0, sh / 2, -26.2 + i * 0.45, darkSlopeConcrete, 0, false);
  }
  addYellowRail(-16.2, 1.35, 0.42, -26.4, -24.0, 2);
  addYellowRail(-11.8, 1.35, 0.42, -26.4, -24.0, 2);

  // Кинк-ледж с жёлтым кантом вдоль левого борта (X = -26, Z = -34..-20)
  addBox(1.2, 0.55, 6.0, -26.5, 0.55, -32.0, darkSlopeConcrete, 0, true, ['right']);
  addBox(1.2, 0.55, 5.5, -26.5, 0.28, -26.4, darkSlopeConcrete, -0.09, true, ['right']);
  addYellowRail(-23.2, 0.52, 0.52, -33.0, -26.0, 3);

  // Центральная A-Frame Пирамида с жёлтым кинк-рейлом и наклонным Hubba-леджем (X = -4, Z = -6)
  addBox(6.8, 0.95, 3.4, -4.0, 0.475, -6.0, darkSlopeConcrete, 0, true, ['left', 'right']);
  addBox(6.8, 0.95, 4.8, -4.0, -0.02, -10.0, darkSlopeConcrete, 0.195, false);
  addBox(6.8, 0.95, 4.8, -4.0, -0.02, -2.0, darkSlopeConcrete, -0.195, false);
  // Hubba-ледж и жёлтый кинк-рейл на пирамиде
  addBox(1.1, 0.42, 4.6, -1.2, 0.72, -10.0, lightDeckConcrete, 0.195, true, ['left', 'right']);
  addBox(1.1, 0.42, 3.4, -1.2, 1.15, -6.0, lightDeckConcrete, 0, true, ['left', 'right']);
  addYellowRail(-6.4, 0.48, 1.38, -12.0, -7.8, 2);
  addYellowRail(-6.4, 1.38, 1.38, -7.8, -4.2, 2);
  addYellowRail(-6.4, 1.38, 0.48, -4.2, 0.0, 2);

  // Вторая пирамида с выносным жёлтым трамплином-леджем перед подиумом (X = +14, Z = -4)
  addBox(6.4, 1.05, 3.6, 14.0, 0.525, -4.0, darkSlopeConcrete, 0, true);
  addBox(6.4, 1.05, 4.8, 14.0, -0.02, -8.0, darkSlopeConcrete, 0.215, false);
  addBox(6.4, 1.05, 4.8, 14.0, -0.02, 0.0, darkSlopeConcrete, -0.215, false);
  addBox(1.4, 0.22, 3.2, 11.2, 1.12, -5.2, lightDeckConcrete, 0, true, ['left', 'right']);

  // Прямой жёлтый флэт-рейл, мануал-пад и низкий жёлтый слайд-бар на передней плазе (Z = +6 .. +12)
  addYellowRail(4.5, 0.48, 0.48, 1.0, 9.5, 3);
  addBox(1.3, 0.44, 9.0, 21.0, 0.22, 7.5, darkSlopeConcrete, 0, true, ['left', 'right']);
  addBox(4.5, 0.26, 7.5, -18.0, 0.13, 8.0, lightDeckConcrete, 0, true, ['left', 'right']);
  // Округлый жёлтый слайд-бар (polejam / curb)
  const yellowCurb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6.2, 12).rotateX(Math.PI / 2), yellowSteelMat);
  yellowCurb.position.set(12.5, 0.12, 8.5);
  scene.add(yellowCurb);
  rails.push({ x: 12.5, yStart: 0.26, yEnd: 0.26, zStart: 5.4, zEnd: 11.6 });

  // Передний квотерпайп и граффити-стена вдоль Z = +16
  addQuarterPipe(-10, 14.0, 36, 1.85, 3.2, 1, 2.0, 0);
  addBox(64, 1.85, 0.3, 0, 0.925, 16.05, graffitiMat);

  // ============================================================================
  // 4. ПЕРИМЕТР: ЧЁРНЫЕ СЕКЦИОННЫЕ ЗАБОРЫ, Г-ОБРАЗНЫЕ ФОНАРИ, СКАМЕЙКИ И ДЕРЕВО НА ПОДИУМЕ
  // ============================================================================
  function addFenceLine(x1: number, z1: number, x2: number, z2: number, yBase: number) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), blackSteelMat);
    topRail.position.set((x1 + x2) / 2, yBase + 1.25, (z1 + z2) / 2);
    topRail.rotation.y = angle;
    scene.add(topRail);

    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), blackSteelMat);
    botRail.position.set((x1 + x2) / 2, yBase + 0.12, (z1 + z2) / 2);
    botRail.rotation.y = angle;
    scene.add(botRail);

    const steps = Math.max(2, Math.floor(len / 0.42));
    const barGeo = new THREE.BoxGeometry(0.03, 1.25, 0.03);
    const bars = new THREE.InstancedMesh(barGeo, blackSteelMat, steps + 1);
    const d = new THREE.Object3D();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      d.position.set(THREE.MathUtils.lerp(x1, x2, t), yBase + 0.625, THREE.MathUtils.lerp(z1, z2, t));
      d.updateMatrix();
      bars.setMatrixAt(i, d.matrix);
    }
    scene.add(bars);
  }

  // Заборы наверху подиума (+2.6м) и по периметру арены
  addFenceLine(2.0, -45.9, 29.9, -45.9, 2.6);
  addFenceLine(29.9, -45.9, 29.9, -14.2, 2.6);
  addFenceLine(-31.8, -45.9, 2.0, -45.9, 2.6);
  addFenceLine(-31.8, 15.9, 31.8, 15.9, 1.85);

  // Дерево в белой клумбе + 2 скамейки на верхнем подиуме (как на рендерах 3ddd!)
  addBox(3.4, 0.45, 2.2, 24.5, 2.82, -41.5, lightDeckConcrete, 0, true);
  addBox(3.0, 0.48, 1.8, 24.5, 2.84, -41.5, planterSoilMat, 0, false);
  const treeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.4, 8), planterSoilMat);
  treeTrunk.position.set(24.5, 4.1, -41.5);
  scene.add(treeTrunk);
  const treeCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 1), treeFoliageMat);
  treeCrown.position.set(24.5, 5.9, -41.5);
  treeCrown.castShadow = true;
  scene.add(treeCrown);

  // Современные чёрные Г-образные фонари и скамейки вдоль внешнего тротуара
  const lightCoords: [number, number, number][] = [
    [-34.5, -40, 1], [-34.5, -22, 1], [-34.5, -4, 1], [-34.5, 14, 1],
    [34.5, -40, -1], [34.5, -22, -1], [34.5, -4, -1], [34.5, 14, -1]
  ];
  for (const [lx, lz, dirX] of lightCoords) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8), blackSteelMat);
    mast.position.set(lx, 3.1, lz);
    scene.add(mast);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.16), blackSteelMat);
    arm.position.set(lx + dirX * 0.65, 6.15, lz);
    scene.add(arm);

    // Парковая скамейка у фонаря
    addBox(0.65, 0.45, 2.2, lx - dirX * 1.4, 0.225, lz + 3.5, blackSteelMat, 0, true);
  }

  return rails;
}


/**
 * Пресет №2: Стрит + Верт-Халфпайп Арена (большой 4.6м халфпайп, боул со спайном, A-Frame фанбокс и 8 ступеней)
 */
export function buildVertArenaPark(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];
  const concreteMat = createArchitecturalConcrete('#cbd5e1', 'rgba(71,85,105,0.45)', 4, 4, 18, 24, false);
  const darkMat = createArchitecturalConcrete('#475569', 'rgba(30,41,59,0.5)', 4, 4, 8, 8, false);
  const woodMat = createArchitecturalConcrete('#d97706', 'rgba(120,53,15,0.45)', 2, 8, 8, 5, false);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.22 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.85, roughness: 0.18 });

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rx = 0, edges: ('left' | 'right')[] = []) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.receiveShadow = true;
    scene.add(mesh);
    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation({ x: Math.sin(rx / 2), y: 0, z: 0, w: Math.cos(rx / 2) })
    );
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.02), rb);
    for (const e of edges) {
      const ex = e === 'left' ? x - w / 2 + 0.04 : x + w / 2 - 0.04;
      const hd = (d / 2) * Math.cos(rx);
      const dy = (d / 2) * Math.sin(rx);
      const ty = (h / 2) * Math.cos(rx);
      rails.push({ x: ex, yStart: y + ty + dy, yEnd: y + ty - dy, zStart: z - hd, zEnd: z + hd });
    }
  };

  const rail = (x: number, ys: number, ye: number, zs: number, ze: number) => {
    const len = Math.hypot(ze - zs, ye - ys);
    const ang = Math.atan2(ye - ys, ze - zs);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, len, 10).rotateX(Math.PI / 2), goldMat);
    mesh.position.set(x, (ys + ye) / 2, (zs + ze) / 2);
    mesh.rotation.x = -ang;
    scene.add(mesh);
    box(0.07, ys, 0.07, x, ys / 2, zs + (ze > zs ? 0.2 : -0.2), darkMat);
    box(0.07, ye, 0.07, x, ye / 2, ze - (ze > zs ? 0.2 : -0.2), darkMat);
    rails.push({ x, yStart: ys, yEnd: ye, zStart: zs, zEnd: ze });
  };

  const qp = (x: number, zLip: number, w: number, h: number, r: number, dirZ: -1 | 1, mat: THREE.Material) => {
    const segs = 28;
    const effR = Math.max(r, h * 1.45);
    const maxA = Math.min(Math.PI * 0.35, Math.acos(Math.max(0.08, 1 - h / effR)));
    const pts: { y: number; z: number }[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * maxA;
      pts.push({ y: effR * (1 - Math.cos(a)) - 0.01, z: zLip - dirZ * effR * (Math.sin(maxA) - Math.sin(a)) });
    }
    const lipY = pts[pts.length - 1].y;
    const backZ = zLip + dirZ * 2.4;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const surf = [...pts, { y: lipY, z: backZ }];
    for (let i = 0; i < surf.length; i++) {
      pos.push(x - w / 2, surf[i].y, surf[i].z, x + w / 2, surf[i].y, surf[i].z);
      uvs.push(0, i / 4, w / 3, i / 4);
      if (i > 0) {
        const b = (i - 1) * 2, c = i * 2;
        if (dirZ === -1) idx.push(b, c, b + 1, b + 1, c, c + 1);
        else idx.push(b, b + 1, c, b + 1, c + 1, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    scene.add(m);
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx)).setFriction(0.012), rb);
    const cop = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, w, 10).rotateZ(Math.PI / 2), steelMat);
    cop.position.set(x, lipY + 0.02, zLip);
    scene.add(cop);
  };

  box(84, 1, 120, 0, -0.5, -25, concreteMat);
  rail(-3.6, 0.5, 0.5, -14, -2);
  box(1.5, 0.48, 12, 3.8, 0.24, -8, darkMat, 0, ['left', 'right']);
  // A-Frame Фанбокс с кинк-рейлом
  box(7.4, 0.9, 5.6, 0, 0.45, -30, concreteMat, 0, ['left', 'right']);
  box(7.4, 0.9, 6.2, 0, -0.02, -24.3, concreteMat, 0.155);
  box(7.4, 0.9, 6.2, 0, -0.02, -35.7, concreteMat, -0.155);
  rail(0, 0.44, 1.32, -21.8, -27.2);
  rail(0, 1.32, 1.32, -27.2, -32.8);
  rail(0, 1.32, 0.44, -32.8, -38.2);
  // Верт-халфпайп 4.2м
  qp(0, -68, 20, 4.2, 5.0, -1, woodMat);
  qp(0, -46, 20, 4.2, 5.0, 1, woodMat);
  qp(0, 22, 22, 3.4, 4.2, 1, woodMat);
  // Левый боул со спайном
  qp(-20, -52, 15, 3.4, 4.0, -1, concreteMat);
  qp(-20, -29.2, 15, 2.4, 3.0, 1, concreteMat);
  qp(-20, -28.8, 15, 2.4, 3.0, -1, concreteMat);
  qp(-20, -6, 15, 3.4, 4.0, 1, concreteMat);
  // Правый подиум со ступенями и хэндрейлом
  box(11, 1.2, 10, 18, 0.6, -18, concreteMat, 0, ['left']);
  box(11, 1.2, 7.6, 18, -0.02, -9.6, concreteMat, -0.165);
  for (let i = 0; i < 7; i++) {
    const sh = 1.2 - i * 0.17;
    box(7, sh, 0.54, 16.5, sh / 2, -23.3 - i * 0.5, concreteMat);
  }
  rail(20.4, 1.65, 0.52, -23.0, -27.2);
  return rails;
}

/**
 * Пресет №3: Самый первый классический стрит-спот (флэт-рейл, мануал-пад, подиум со ступенями и 2 квотерпайпа)
 */
export function buildClassicFirstSpot(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];
  const asphaltMat = createArchitecturalConcrete('#334155', 'rgba(15,23,42,0.4)', 2, 4, 10, 40, false);
  const concreteMat = createArchitecturalConcrete('#cbd5e1', 'rgba(71,85,105,0.45)', 4, 4, 10, 25, false);
  const darkMat = createArchitecturalConcrete('#475569', 'rgba(30,41,59,0.5)', 4, 4, 6, 6, false);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.22 });

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rx = 0, edges: ('left' | 'right')[] = []) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.receiveShadow = true;
    scene.add(mesh);
    const rb = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation({ x: Math.sin(rx / 2), y: 0, z: 0, w: Math.cos(rx / 2) })
    );
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(0.02), rb);
    for (const e of edges) {
      const ex = e === 'left' ? x - w / 2 + 0.04 : x + w / 2 - 0.04;
      const hd = (d / 2) * Math.cos(rx);
      const dy = (d / 2) * Math.sin(rx);
      const ty = (h / 2) * Math.cos(rx);
      rails.push({ x: ex, yStart: y + ty + dy, yEnd: y + ty - dy, zStart: z - hd, zEnd: z + hd });
    }
  };

  box(16, 1, 180, 0, -0.5, -40, asphaltMat);
  box(26, 1.18, 180, -21, -0.41, -40, concreteMat);
  box(26, 1.18, 180, 21, -0.41, -40, concreteMat);
  rails.push({ x: -8.02, yStart: 0.18, yEnd: 0.18, zStart: -120, zEnd: 40 });
  rails.push({ x: 8.02, yStart: 0.18, yEnd: 0.18, zStart: -120, zEnd: 40 });

  // Центральный флэт-рейл + мануал-пад
  const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 13, 10).rotateX(Math.PI / 2), goldMat);
  rMesh.position.set(-2.5, 0.52, -10);
  scene.add(rMesh);
  box(0.08, 0.52, 0.08, -2.5, 0.26, -3.8, darkMat);
  box(0.08, 0.52, 0.08, -2.5, 0.26, -16.2, darkMat);
  rails.push({ x: -2.5, yStart: 0.52, yEnd: 0.52, zStart: -16.5, zEnd: -3.5 });

  box(2.2, 0.28, 10, 2.5, 0.14, -10, darkMat, 0, ['left', 'right']);

  // Подиум со скатом и 6 ступенями + наклонный хэндрейл
  box(8, 1.1, 10, 12.5, 0.73, -24, darkMat, 0, ['left']);
  box(8, 1.1, 6.5, 12.5, 0.10, -16.2, concreteMat, -0.165);
  for (let i = 0; i < 6; i++) {
    const sh = 1.1 - i * 0.18;
    box(5.5, sh, 0.6, 11.2, 0.18 + sh / 2, -29.3 - i * 0.55, concreteMat);
  }
  const hrLen = Math.hypot(3.8, 0.95);
  const hrAng = Math.atan2(-0.95, -3.8);
  const hrMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, hrLen, 10).rotateX(Math.PI / 2), goldMat);
  hrMesh.position.set(14.5, 1.15, -30.9);
  hrMesh.rotation.x = -hrAng;
  scene.add(hrMesh);
  rails.push({ x: 14.5, yStart: 1.62, yEnd: 0.68, zStart: -29.0, zEnd: -32.8 });

  // Два квотерпайпа в торцах
  box(16, 2.4, 4.5, 0, 0.85, -48, darkMat, 0.38);
  box(16, 2.4, 4.5, 0, 0.85, 24, darkMat, -0.38);

  return rails;
}
