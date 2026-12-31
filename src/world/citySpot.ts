import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export interface RailSegment {
  x: number;
  xStart?: number;
  xEnd?: number;
  yStart: number;
  yEnd: number;
  zStart: number;
  zEnd: number;
}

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

  ctx.font = '900 54px sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#090d16';
  const tags = ['SKATE', 'FLOW', 'GRIND', 'STYLE', 'VERT', 'OLLIE'];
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

function createParkHelpers(world: RAPIER.World, scene: THREE.Scene, rails: RailSegment[]) {
  /**
   * В Three.js при повороте вокруг X:
   * rotX < 0 поднимает передний (-Z) край вверх (подъем при движении вперед в -Z).
   * rotX > 0 опускает передний (-Z) край вниз (спуск при движении вперед в -Z).
   */
  function addBox(
    w: number, h: number, d: number,
    x: number, y: number, z: number,
    mat: THREE.Material,
    rotX = 0,
    castShadow = true,
    edgeMat?: THREE.Material,
    edges: ('left' | 'right')[] = []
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

    if (edgeMat && edges.length > 0) {
      for (const edge of edges) {
        const edgeX = edge === 'left' ? x - w / 2 + 0.04 : x + w / 2 - 0.04;
        const halfD = (d / 2) * Math.cos(rotX);
        const deltaY = -(d / 2) * Math.sin(rotX);
        const topOffsetY = (h / 2) * Math.cos(rotX);
        const yFront = y + topOffsetY + deltaY; // на z - halfD
        const yBack = y + topOffsetY - deltaY;  // на z + halfD
        const zFront = z - halfD;
        const zBack = z + halfD;

        const cLen = Math.hypot(zBack - zFront, yBack - yFront);
        const angleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, cLen), edgeMat);
        angleMesh.position.set(edgeX, (yFront + yBack) / 2, (zFront + zBack) / 2);
        angleMesh.rotation.x = rotX;
        scene.add(angleMesh);

        rails.push({ x: edgeX, yStart: yFront, yEnd: yBack, zStart: zFront, zEnd: zBack });
      }
    }
    return mesh;
  }

  /**
   * Плавный клин-пандус от пола y = 0 до высоты topH без ступеньки на входе!
   * dirZ = -1: подъем при движении в сторону -Z (от zBase к zBase - length).
   * dirZ = +1: подъем при движении в сторону +Z (от zBase к zBase + length).
   */
  function addWedgeRamp(
    w: number,
    topH: number,
    length: number,
    x: number,
    zStartAtFloor: number,
    dirZ: -1 | 1,
    mat: THREE.Material,
    edgeMat?: THREE.Material,
    edges: ('left' | 'right')[] = []
  ) {
    const zEndAtTop = zStartAtFloor + dirZ * length;
    const zMin = Math.min(zStartAtFloor, zEndAtTop);
    const zMax = Math.max(zStartAtFloor, zEndAtTop);
    const yAtZMin = dirZ === -1 ? topH : 0;
    const yAtZMax = dirZ === -1 ? 0 : topH;

    const xL = x - w / 2;
    const xR = x + w / 2;

    // Вершины замкнутой призмы-клина (верхний скат + боковые стенки + задняя стенка)
    const positions = new Float32Array([
      // Верхний скат (0..3)
      xL, yAtZMin, zMin,
      xR, yAtZMin, zMin,
      xL, yAtZMax, zMax,
      xR, yAtZMax, zMax,
      // Нижняя опора под высоким краем (4..5)
      xL, 0, dirZ === -1 ? zMin : zMax,
      xR, 0, dirZ === -1 ? zMin : zMax
    ]);

    const indices = dirZ === -1
      ? new Uint32Array([
          0, 2, 1, 1, 2, 3, // верхний скат
          0, 1, 4, 1, 5, 4, // вертикальный торец сзади
          0, 4, 2,          // левый треугольник
          1, 3, 5           // правый треугольник
        ])
      : new Uint32Array([
          0, 2, 1, 1, 2, 3, // верхний скат
          2, 4, 3, 3, 4, 5, // вертикальный торец сзади
          0, 2, 4,          // левый треугольник
          1, 5, 3           // правый треугольник
        ]);

    const uvs = new Float32Array([
      0, 0,  w / 3, 0,
      0, length / 3,  w / 3, length / 3,
      0, 0,  w / 3, 0
    ]);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setIndex(new THREE.BufferAttribute(indices, 1));
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);

    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.trimesh(positions, indices).setFriction(0.015), rb);

    if (edgeMat && edges.length > 0) {
      const slopeAngle = Math.atan2(yAtZMax - yAtZMin, zMax - zMin);
      const cLen = Math.hypot(zMax - zMin, yAtZMax - yAtZMin);
      for (const edge of edges) {
        const ex = edge === 'left' ? xL + 0.04 : xR - 0.04;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, cLen), edgeMat);
        bar.position.set(ex, (yAtZMin + yAtZMax) / 2 + 0.015, (zMin + zMax) / 2);
        bar.rotation.x = -slopeAngle;
        scene.add(bar);
        rails.push({ x: ex, yStart: yAtZMin, yEnd: yAtZMax, zStart: zMin, zEnd: zMax });
      }
    }
  }

  function addCylinderRail(
    x: number,
    yStart: number,
    yEnd: number,
    zStart: number,
    zEnd: number,
    railMat: THREE.Material,
    postMat: THREE.Material,
    posts = 3
  ) {
    const len = Math.hypot(zEnd - zStart, yEnd - yStart);
    const angle = Math.atan2(yEnd - yStart, zEnd - zStart);
    const geo = new THREE.CylinderGeometry(0.05, 0.05, len, 10).rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, railMat);
    mesh.position.set(x, (yStart + yEnd) / 2, (zStart + zEnd) / 2);
    mesh.rotation.x = -angle;
    mesh.castShadow = true;
    scene.add(mesh);

    for (let i = 0; i < posts; i++) {
      const t = posts === 1 ? 0.5 : 0.06 + (i / (posts - 1)) * 0.88;
      const pz = THREE.MathUtils.lerp(zStart, zEnd, t);
      const py = THREE.MathUtils.lerp(yStart, yEnd, t);
      addBox(0.055, py, 0.055, x, py / 2, pz, postMat, 0, false);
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
    mat: THREE.Material,
    sideMat: THREE.Material,
    copingMat: THREE.Material,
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

    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);

    const sideDepth = Math.abs(backZ - profile[0].z) - 0.08;
    const sideCenterZ = (backZ + profile[0].z) / 2;
    const wallH = lipY - yBase - 0.05;
    if (wallH > 0.1) {
      addBox(0.22, wallH, sideDepth, xL - 0.12, yBase + wallH / 2, sideCenterZ, sideMat, 0, false);
      addBox(0.22, wallH, sideDepth, xR + 0.12, yBase + wallH / 2, sideCenterZ, sideMat, 0, false);
      addBox(width - 0.06, wallH, Math.max(0.5, deckDepth - 0.1), x, yBase + wallH / 2, zLip + dirZ * (deckDepth / 2), sideMat, 0, false);
    }

    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(new Float32Array(positions), new Uint32Array(indices)).setFriction(0.012),
      rb
    );

    const copingBar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, width, 10).rotateZ(Math.PI / 2), copingMat);
    copingBar.position.set(x, lipY + 0.02, zLip);
    scene.add(copingBar);
    // Регистрируем сам желтый/стальной верхний коупинг квотерпайпа как поперечную грайнд-трубу!
    rails.push({ x, xStart: x - width / 2, xEnd: x + width / 2, yStart: lipY + 0.02, yEnd: lipY + 0.02, zStart: zLip, zEnd: zLip });
  }

  /**
   * Закруглённый / дуговой рейл из плавных сегментов (каждый сегмент регистрируется в rails для скольжения по дуге!)
   */
  function addCurvedRail(
    xCenter: number,
    zStart: number,
    zEnd: number,
    arcOffsetX: number,
    yHeight: number,
    railMat: THREE.Material,
    postMat: THREE.Material,
    segments = 6
  ) {
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const z0 = THREE.MathUtils.lerp(zStart, zEnd, t0);
      const z1 = THREE.MathUtils.lerp(zStart, zEnd, t1);
      const x0 = xCenter + Math.sin(t0 * Math.PI) * arcOffsetX;
      const x1 = xCenter + Math.sin(t1 * Math.PI) * arcOffsetX;

      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      const yawAng = Math.atan2(dx, dz);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, segLen + 0.04, 10).rotateX(Math.PI / 2), railMat);
      mesh.position.set((x0 + x1) / 2, yHeight, (z0 + z1) / 2);
      mesh.rotation.y = yawAng;
      mesh.castShadow = true;
      scene.add(mesh);

      if (i % 2 === 0 || i === segments - 1) {
        addBox(0.055, yHeight, 0.055, x1, yHeight / 2, z1, postMat, 0, false);
      }
      rails.push({ x: (x0 + x1) / 2, yStart: yHeight, yEnd: yHeight, zStart: z0, zEnd: z1 });
    }
  }

  /**
   * Объёмный автомобиль / автобус с грайнд-рейлом на крыше и двумя трамплинами-заездами для перелёта!
   */
  function addJumpVehicle(
    x: number,
    z: number,
    isBus: boolean,
    bodyMat: THREE.Material,
    rampMat: THREE.Material,
    trimMat: THREE.Material
  ) {
    const w = isBus ? 2.5 : 2.0;
    const h = isBus ? 1.55 : 0.95;
    const d = isBus ? 5.6 : 4.2;
    // Кузов и кабина (сплошные объёмы без сквозных текстур)
    addBox(w, h, d, x, h / 2, z, bodyMat, 0, true, trimMat, ['left', 'right']);
    if (!isBus) {
      addBox(w * 0.88, 0.52, d * 0.52, x, h + 0.26, z, bodyMat, 0, true, trimMat, ['left', 'right']);
    }
    // Колёса по бокам
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    for (const wz of [-d * 0.32, d * 0.32]) {
      for (const wx of [-w / 2 - 0.05, w / 2 + 0.05]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 12).rotateZ(Math.PI / 2), wheelMat);
        wh.position.set(x + wx, 0.36, z + wz);
        scene.add(wh);
      }
    }
    // Два встречных трамплина спереди и сзади для перелёта через крышу!
    const rampH = isBus ? 1.38 : 0.98;
    const rampLen = isBus ? 6.4 : 5.2;
    addWedgeRamp(w + 1.0, rampH, rampLen, x, z + d / 2 + rampLen + 0.4, -1, rampMat, trimMat, ['left', 'right']);
    addWedgeRamp(w + 1.0, rampH, rampLen, x, z - d / 2 - rampLen - 0.4, 1, rampMat, trimMat, ['left', 'right']);
  }

  return { addBox, addWedgeRamp, addCylinderRail, addQuarterPipe, addCurvedRail, addJumpVehicle };
}

/**
 * ПАРК №1 (Основной): Архитектурная Граффити-Плаза + Верхний Пул-Боул + Двойные Пирамиды + Жёлтые Рейлы
 */
export function buildCityEnvironment(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];
  const { addBox, addWedgeRamp, addCylinderRail, addQuarterPipe } = createParkHelpers(world, scene, rails);

  const lightDeckConcrete = createArchitecturalConcrete('#d1d5db', 'rgba(107,114,128,0.32)', 4, 4, 16, 16, false);
  const poolConcreteMat = createArchitecturalConcrete('#e5e7eb', 'rgba(107,114,128,0.28)', 4, 4, 10, 10, true);
  const darkSlopeConcrete = createArchitecturalConcrete('#6b7280', 'rgba(55,65,81,0.42)', 4, 4, 8, 8, false);
  const tileWalkwayMat = createArchitecturalConcrete('#9ca3af', 'rgba(55,65,81,0.48)', 8, 8, 22, 22, false);
  const graffitiMat = new THREE.MeshStandardMaterial({ map: createGraffitiTexture(), roughness: 0.78 });

  const yellowSteelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.45, roughness: 0.28 });
  const blackSteelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.65, roughness: 0.35 });
  const treeFoliageMat = new THREE.MeshLambertMaterial({ color: 0x2f5d27 });
  const planterSoilMat = new THREE.MeshLambertMaterial({ color: 0x4b3621 });

  // Тротуар и бетонная арена (64м × 64м)
  addBox(96, 0.4, 96, 0, -0.25, -16, tileWalkwayMat, 0, false);
  addBox(64, 0.6, 64, 0, -0.30, -16, lightDeckConcrete, 0, false);

  // Верхний подиум (+2.6м) с врезанным пулом-боулом («фасолина»)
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
    const d1 = Math.hypot((x - 13.5) / 5.8, (z - -27.5) / 6.8);
    const d2 = Math.hypot((x - 20.5) / 5.0, (z - -35.5) / 6.0);
    const dMin = Math.min(d1, d2);
    if (dMin < 1.0) {
      return 1.15 + 1.45 * (dMin * dMin);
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
      pIdx.push(a, b, c, b, d, c);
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
  const doublePoolIdx: number[] = [...pIdx];
  for (let i = 0; i < pIdx.length; i += 3) {
    doublePoolIdx.push(pIdx[i], pIdx[i + 2], pIdx[i + 1]);
  }
  world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pPos), new Uint32Array(doublePoolIdx)).setFriction(0.015), poolRb);

  // Жёлтый трубчатый коупинг по периметру пула на подиуме (y = 2.62м)
  const poolRimPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    const rx = 16.5 + Math.cos(ang) * 7.8;
    const rz = -31.0 + Math.sin(ang) * 8.6;
    poolRimPts.push(new THREE.Vector3(rx, 2.62, rz));
  }
  const poolRimCurve = new THREE.CatmullRomCurve3(poolRimPts, true);
  const poolRimMesh = new THREE.Mesh(new THREE.TubeGeometry(poolRimCurve, 64, 0.055, 8, true), yellowSteelMat);
  scene.add(poolRimMesh);
  rails.push({ x: 16.5, xStart: 9.0, xEnd: 24.0, yStart: 2.62, yEnd: 2.62, zStart: -22.5, zEnd: -22.5 });
  rails.push({ x: 16.5, xStart: 9.0, xEnd: 24.0, yStart: 2.62, yEnd: 2.62, zStart: -39.5, zEnd: -39.5 });

  // Внешние стены подиума с граффити
  addBox(0.3, 2.6, 32, 30.05, 1.3, -30, graffitiMat);
  addBox(28, 2.6, 0.3, 16, 1.3, -46.05, graffitiMat);
  addBox(0.3, 2.6, 32, 2.0, 1.3, -30, darkSlopeConcrete, 0, true, yellowSteelMat, ['left', 'right']);

  // Спуск-квотер с подиума (+2.6м -> 0.0м) в центральную плазу + вмонтированный волл-ледж
  addQuarterPipe(16, -14.0, 28, 2.6, 3.8, -1, darkSlopeConcrete, darkSlopeConcrete, yellowSteelMat, 0.4, 0);
  addBox(6.8, 0.45, 1.1, 18.0, 1.55, -12.6, lightDeckConcrete, 0, true, yellowSteelMat, ['left', 'right']);

  // Дальняя стена из квотерпайпов вдоль Z = -44
  addQuarterPipe(-14, -44.0, 32, 2.6, 3.8, -1, darkSlopeConcrete, darkSlopeConcrete, yellowSteelMat, 2.0, 0);

  // Подиум со ступенями (5 ступеней) и двумя жёлтыми хэндрейлами
  addBox(8.5, 0.95, 9.0, -14.0, 0.475, -31.0, lightDeckConcrete, 0, true, yellowSteelMat, ['left', 'right']);
  for (let i = 0; i < 5; i++) {
    const sh = 0.95 - i * 0.19;
    addBox(4.8, sh, 0.45, -14.0, sh / 2, -26.2 + i * 0.45, darkSlopeConcrete, 0, false);
  }
  addCylinderRail(-16.2, 1.35, 0.42, -26.4, -24.0, yellowSteelMat, yellowSteelMat, 2);
  addCylinderRail(-11.8, 1.35, 0.42, -26.4, -24.0, yellowSteelMat, yellowSteelMat, 2);

  // Кинк-ледж с жёлтым кантом вдоль левого борта (исправленный уклон спуска кпереди!)
  addBox(1.2, 0.55, 6.0, -26.5, 0.275, -32.0, darkSlopeConcrete, 0, true, yellowSteelMat, ['right']);
  addWedgeRamp(1.2, 0.55, 5.5, -26.5, -23.5, -1, darkSlopeConcrete, yellowSteelMat, ['right']);
  addCylinderRail(-23.2, 0.52, 0.52, -33.0, -26.0, yellowSteelMat, yellowSteelMat, 3);

  // Центральная A-Frame Пирамида с правильными клин-заездами (подъем спереди и сзади без переворота!)
  addBox(6.8, 0.95, 3.4, -4.0, 0.475, -6.0, darkSlopeConcrete, 0, true, yellowSteelMat, ['left', 'right']);
  addWedgeRamp(6.8, 0.95, 4.8, -4.0, 0.5, -1, darkSlopeConcrete);   // Заезд с юга (+0.5 -> -4.3 вверх!)
  addWedgeRamp(6.8, 0.95, 4.8, -4.0, -12.5, 1, darkSlopeConcrete);  // Съезд на север (-12.5 -> -7.7 вверх!)
  // Hubba-ледж и жёлтый кинк-рейл на пирамиде
  addWedgeRamp(1.1, 0.42, 4.6, -1.2, -12.3, 1, lightDeckConcrete, yellowSteelMat, ['left', 'right']);
  addBox(1.1, 0.42, 3.4, -1.2, 1.15, -6.0, lightDeckConcrete, 0, true, yellowSteelMat, ['left', 'right']);
  addCylinderRail(-6.4, 0.48, 1.38, -12.0, -7.8, yellowSteelMat, yellowSteelMat, 2);
  addCylinderRail(-6.4, 1.38, 1.38, -7.8, -4.2, yellowSteelMat, yellowSteelMat, 2);
  addCylinderRail(-6.4, 1.38, 0.48, -4.2, 0.0, yellowSteelMat, yellowSteelMat, 2);

  // Вторая пирамида с правильными клин-заездами + выносной жёлтый ледж
  addBox(6.4, 1.05, 3.6, 14.0, 0.525, -4.0, darkSlopeConcrete, 0, true, yellowSteelMat, ['left', 'right']);
  addWedgeRamp(6.4, 1.05, 4.8, 14.0, 2.6, -1, darkSlopeConcrete);
  addWedgeRamp(6.4, 1.05, 4.8, 14.0, -10.6, 1, darkSlopeConcrete);
  addBox(1.4, 0.22, 3.2, 11.2, 1.12, -5.2, lightDeckConcrete, 0, true, yellowSteelMat, ['left', 'right']);

  // Прямой жёлтый флэт-рейл, мануал-пад и низкий жёлтый слайд-бар на передней плазе
  addCylinderRail(4.5, 0.48, 0.48, 1.0, 9.5, yellowSteelMat, yellowSteelMat, 3);
  addBox(1.3, 0.44, 9.0, 21.0, 0.22, 7.5, darkSlopeConcrete, 0, true, yellowSteelMat, ['left', 'right']);
  addBox(4.5, 0.26, 7.5, -18.0, 0.13, 8.0, lightDeckConcrete, 0, true, yellowSteelMat, ['left', 'right']);
  const yellowCurb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6.2, 12).rotateX(Math.PI / 2), yellowSteelMat);
  yellowCurb.position.set(12.5, 0.12, 8.5);
  scene.add(yellowCurb);
  rails.push({ x: 12.5, yStart: 0.26, yEnd: 0.26, zStart: 5.4, zEnd: 11.6 });

  // Передний квотерпайп и граффити-стена вдоль Z = +16
  addQuarterPipe(-10, 14.0, 36, 1.85, 3.2, 1, darkSlopeConcrete, darkSlopeConcrete, yellowSteelMat, 2.0, 0);
  addBox(64, 1.85, 0.3, 0, 0.925, 16.05, graffitiMat);

  // Периметр: заборы, дерево на подиуме, фонари и скамейки
  const addFenceLine = (x1: number, z1: number, x2: number, z2: number, yBase: number) => {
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
  };

  addFenceLine(2.0, -45.9, 29.9, -45.9, 2.6);
  addFenceLine(29.9, -45.9, 29.9, -14.2, 2.6);
  addFenceLine(-31.8, -45.9, 2.0, -45.9, 2.6);
  addFenceLine(-31.8, 15.9, 31.8, 15.9, 1.85);
  addFenceLine(-31.8, -45.9, -31.8, 15.9, 0.0);
  addFenceLine(31.8, -14.2, 31.8, 15.9, 0.0);

  addBox(3.4, 0.45, 2.2, 24.5, 2.82, -41.5, lightDeckConcrete, 0, true, yellowSteelMat, ['left', 'right']);
  addBox(3.0, 0.48, 1.8, 24.5, 2.84, -41.5, planterSoilMat, 0, false);
  const treeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.4, 8), planterSoilMat);
  treeTrunk.position.set(24.5, 4.1, -41.5);
  scene.add(treeTrunk);
  const treeCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 1), treeFoliageMat);
  treeCrown.position.set(24.5, 5.9, -41.5);
  treeCrown.castShadow = true;
  scene.add(treeCrown);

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
    addBox(0.65, 0.45, 2.2, lx - dirX * 1.4, 0.225, lz + 3.5, blackSteelMat, 0, true);
  }

  return rails;
}

/**
 * ПАРК №2: Стрит + Верт-Халфпайп Арена (с правильными клин-заездами на фанбокс и подиум, халфпайпом 4.2м и боулом со спайном)
 */

function createArtFloorMaterial(theme: 'neon' | 'venice'): THREE.MeshStandardMaterial {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (theme === 'neon') {
    // Яркий многоцветный арт-бетон кибер-арены: графит + неоновые дуги, геометрические треугольники и полосы разгона
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, size, size);

    const colors = ['#06b6d4', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6'];
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc((i * 197) % size, (i * 263) % size, 70 + (i % 4) * 45, 0, Math.PI * 2);
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.22;
      ctx.fill();
    }
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 10;
    for (let s = 0; s < 6; s++) {
      ctx.strokeStyle = colors[s % colors.length];
      ctx.beginPath();
      ctx.moveTo(0, 120 + s * 165);
      ctx.bezierCurveTo(size * 0.33, 40 + s * 165, size * 0.66, 220 + s * 165, size, 120 + s * 165);
      ctx.stroke();
    }
  } else {
    // Солнечный арт-пол Венис-Бич: тёплый песок, бирюзовые волны океана и знаменитые калифорнийские радужные круги
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(0, 0, size, size);

    const veniceColors = ['#0ea5e9', '#f43f5e', '#f97316', '#10b981', '#a855f7', '#eab308'];
    for (let c = 0; c < 10; c++) {
      const cx = ((c * 241) % (size - 160)) + 80;
      const cy = ((c * 313) % (size - 160)) + 80;
      for (let r = 4; r >= 1; r--) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * 28, 0, Math.PI * 2);
        ctx.fillStyle = veniceColors[(c + r) % veniceColors.length];
        ctx.globalAlpha = 0.36;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 96, size);
    ctx.fillRect(size - 96, 0, 96, size);
  }
  ctx.globalAlpha = 1.0;

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 4);
  map.anisotropy = 8;
  map.minFilter = THREE.LinearMipmapLinearFilter;

  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.82,
    metalness: 0.05,
    side: THREE.DoubleSide
  });
}

export function buildVertArenaPark(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];
  const { addBox, addWedgeRamp, addCylinderRail, addQuarterPipe, addCurvedRail, addJumpVehicle } = createParkHelpers(world, scene, rails);

  // Палитра Парка №2 («Неон-Арена»): глубокий тёмно-синий бетон, бирюзовые радиусы, неон-циан и маджента!
  const arenaFloorMat = createArtFloorMaterial('neon');
  const tealRampMat = createArchitecturalConcrete('#0f766e', 'rgba(45,212,191,0.35)', 2, 8, 8, 6, false);
  const darkSlateMat = createArchitecturalConcrete('#0f172a', 'rgba(51,65,85,0.55)', 4, 4, 8, 8, false);
  const neonCyanMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.2 });
  const neonPinkMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.2 });

  addBox(76, 1, 92, 0, -0.5, -24, arenaFloorMat, 0, false);

  // Стартовая стрит-секция перед халфпайпом
  addCylinderRail(-4.5, 0.50, 0.50, -16.0, -2.0, neonPinkMat, darkSlateMat, 3);
  addBox(2.6, 0.26, 12.0, 4.5, 0.13, -9.0, darkSlateMat, 0, true, neonCyanMat, ['left', 'right']);
  addBox(1.3, 0.52, 12.0, 6.2, 0.26, -9.0, tealRampMat, 0, true, neonCyanMat, ['left']);

  // Гигантский бирюзовый верт-халфпайп по центру (высота 3.8м с пологим радиусом для легкого заезда)
  addQuarterPipe(0, -60, 22, 3.8, 5.4, -1, tealRampMat, darkSlateMat, neonCyanMat, 2.8, 0);
  addQuarterPipe(0, -36, 22, 3.8, 5.4, 1, tealRampMat, darkSlateMat, neonCyanMat, 2.8, 0);

  // Левый двойной боул со спайном и неоново-розовым коупингом
  addQuarterPipe(-23, -56, 16, 3.0, 4.2, -1, tealRampMat, darkSlateMat, neonPinkMat, 2.4, 0);
  addQuarterPipe(-23, -31.2, 16, 2.1, 3.2, 1, tealRampMat, darkSlateMat, neonPinkMat, 0.45, 0);
  addQuarterPipe(-23, -30.8, 16, 2.1, 3.2, -1, tealRampMat, darkSlateMat, neonPinkMat, 0.45, 0);
  addQuarterPipe(-23, -6, 16, 3.0, 4.2, 1, tealRampMat, darkSlateMat, neonPinkMat, 2.4, 0);

  // Правый мега-бэнк + пирамида с неоновыми перилами
  addBox(12, 1.25, 11, 22, 0.625, -22, darkSlateMat, 0, true, neonCyanMat, ['left', 'right']);
  addWedgeRamp(12, 1.25, 8.4, 22, -8.2, -1, tealRampMat);
  addWedgeRamp(12, 1.25, 8.4, 22, -35.8, 1, tealRampMat);
  addCylinderRail(15.2, 0.52, 1.35, -8.2, -16.6, neonPinkMat, darkSlateMat, 3);
  addCylinderRail(15.2, 1.35, 0.52, -27.4, -35.8, neonPinkMat, darkSlateMat, 3);

  // Передний квотерпайп за спавном + 4-уровневые трибуны с шагом 1.35м (удобно перепрыгивать с яруса на ярус!)
  addQuarterPipe(0, 18, 36, 3.2, 4.6, 1, tealRampMat, darkSlateMat, neonCyanMat, 2.4, 0);
  for (let t = 0; t < 4; t++) {
    addBox(1.4, 0.48 + t * 0.44, 56, 31.8 + t * 1.35, (0.48 + t * 0.44) / 2, -24, darkSlateMat, 0, true, neonCyanMat, ['left']);
  }

  // Закруглённый дуговой рейл + спорткар с пологими трамплинами для перелёта (Car Gap)
  addCurvedRail(-11.5, 10.0, -14.0, -2.4, 0.52, neonPinkMat, darkSlateMat, 7);
  addJumpVehicle(11.5, -20.0, false, neonPinkMat, tealRampMat, neonCyanMat);

  // Разноцветные арт-стены, неоновые арки стадиона и грузовой контейнер с трамплином (Парк №2)
  const graffitiWallMat = new THREE.MeshStandardMaterial({ map: createGraffitiTexture(), roughness: 0.78 });
  const neonLimeMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x4d7c0f, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.25 });
  const neonPurpleMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.25 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.3, metalness: 0.7, roughness: 0.2 });
  addBox(74, 2.4, 0.4, 0, 1.2, -68.8, graffitiWallMat, 0, false);
  addBox(0.4, 2.4, 90, -36.8, 1.2, -24, graffitiWallMat, 0, false);

  // Светящиеся неоновые порталы-арки над центральным халфпайпом
  for (const archZ of [-60, -36]) {
    addBox(0.45, 7.2, 0.45, -11.4, 3.6, archZ, neonCyanMat, 0, false);
    addBox(0.45, 7.2, 0.45, 11.4, 3.6, archZ, neonPinkMat, 0, false);
    addBox(23.2, 0.45, 0.45, 0, 7.2, archZ, goldTrimMat, 0, false);
  }

  // Морской скейт-контейнер слева на старте (с заездом по трамплину на крышу и грайндами по краям!)
  addBox(2.8, 1.45, 7.5, -22.5, 0.725, 8.0, neonPurpleMat, 0, true, neonLimeMat, ['left', 'right']);
  addWedgeRamp(2.8, 1.45, 5.4, -22.5, 17.2, -1, tealRampMat, neonLimeMat, ['left', 'right']);
  addCylinderRail(-16.5, 0.55, 0.55, 4.0, 16.0, neonLimeMat, darkSlateMat, 3);
  addBox(2.4, 0.34, 8.0, 18.5, 0.17, 6.0, neonPurpleMat, 0, true, neonCyanMat, ['left', 'right']);

  // Сплошной 4-сторонний периметр стадиона
  addBox(76, 2.2, 0.8, 0, 1.1, -69.5, darkSlateMat, 0, true, neonCyanMat, ['left', 'right']);
  addBox(76, 2.2, 0.8, 0, 1.1, 21.5, darkSlateMat, 0, true, neonCyanMat, ['left', 'right']);
  addBox(0.8, 2.2, 92, -37.5, 1.1, -24, darkSlateMat, 0, true);
  addBox(0.8, 2.2, 92, 37.5, 1.1, -24, darkSlateMat, 0, true);

  return rails;
}

export function buildClassicFirstSpot(world: RAPIER.World, scene: THREE.Scene): RailSegment[] {
  const rails: RailSegment[] = [];
  const { addBox, addWedgeRamp, addCylinderRail, addCurvedRail, addJumpVehicle } = createParkHelpers(world, scene, rails);

  // Палитра Парка №3 («Солнечный Венис-Бич»): тёплый песчаный бетон, бирюзовые рейлы, терракота и пальмы!
  const warmSandMat = createArtFloorMaterial('venice');
  const boardwalkMat = createArchitecturalConcrete('#fed7aa', 'rgba(194,65,12,0.32)', 4, 4, 14, 30, false);
  const terracottaMat = createArchitecturalConcrete('#ea580c', 'rgba(124,45,18,0.45)', 6, 12, 6, 3, false);
  const turquoiseMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, metalness: 0.65, roughness: 0.25 });
  const coralPinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, metalness: 0.45, roughness: 0.30 });
  const sunGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.78, roughness: 0.20 });

  // Солнечная набережная: центральная песчано-бетонная аллея + приподнятые терракотово-кремовые тротуары
  addBox(16, 1, 110, 0, -0.5, -18, warmSandMat, 0, false);
  addBox(20, 1.18, 110, -18, -0.41, -18, boardwalkMat, 0, false);
  addBox(20, 1.18, 110, 18, -0.41, -18, boardwalkMat, 0, false);
  rails.push({ x: -8.02, yStart: 0.18, yEnd: 0.18, zStart: -70, zEnd: 34 });
  rails.push({ x: 8.02, yStart: 0.18, yEnd: 0.18, zStart: -70, zEnd: 34 });

  // 1. БУЛЬВАРНЫЙ БИРЮЗОВЫЙ РЕЙЛ + КОРАЛЛОВЫЙ МАНУАЛ-ПАД + EURO-GAP
  addCylinderRail(-2.6, 0.50, 0.50, -14.0, -2.0, turquoiseMat, terracottaMat, 3);
  addBox(2.2, 0.26, 10.5, 2.6, 0.13, -8.0, coralPinkMat, 0, true, sunGoldMat, ['left', 'right']);
  addWedgeRamp(5.2, 0.85, 4.8, 0, -34.0, -1, terracottaMat);
  addBox(5.2, 1.05, 5.5, 0, 0.525, -42.5, coralPinkMat, 0, true, sunGoldMat, ['left', 'right']);
  addCylinderRail(4.2, 0.55, 1.05, -35.0, -42.5, turquoiseMat, terracottaMat, 2);

  // 2. ПРАВЫЙ ПЛЯЖНЫЙ ПОДИУМ СО СТУПЕНЯМИ И БИРЮЗОВЫМИ ПЕРИЛАМИ
  addBox(9.5, 1.15, 10.5, 13.5, 0.75, -24.0, terracottaMat, 0, true, sunGoldMat, ['left']);
  addWedgeRamp(9.5, 1.32, 7.2, 13.5, -11.5, -1, boardwalkMat);
  for (let i = 0; i < 7; i++) {
    const sh = 1.15 - i * 0.16;
    addBox(6.4, sh, 0.56, 12.2, 0.18 + sh / 2, -29.5 - i * 0.54, boardwalkMat, 0, false);
  }
  addCylinderRail(15.6, 1.68, 0.62, -29.2, -33.2, turquoiseMat, terracottaMat, 3);

  // 3. ЛЕВЫЙ ДВУХУРОВНЕВЫЙ ЛЕДЖ + ПЛЯЖНОЕ КАФЕ-ПАВИЛЬОН СО СКАМЬЕЙ
  addBox(2.4, 0.28, 15.0, -12.5, 0.32, -16.0, coralPinkMat, 0, true, sunGoldMat, ['left', 'right']);
  addBox(1.2, 0.58, 15.0, -14.3, 0.47, -16.0, terracottaMat, 0, true, sunGoldMat, ['right']);
  addBox(2.6, 2.7, 7.5, -21.5, 1.53, -8.0, coralPinkMat, 0, true);
  addBox(0.8, 0.44, 6.5, -19.6, 0.40, -8.0, turquoiseMat, 0, true, sunGoldMat, ['right']);

  // 4. ПЛЯЖНЫЙ АВТОБУС С ПОЛОГИМИ ТРАМПЛИНАМИ (BUS GAP) + ЗАКРУГЛЁННЫЙ РЕЙЛ
  addJumpVehicle(0, -18.0, true, turquoiseMat, boardwalkMat, sunGoldMat);
  addCurvedRail(-11.2, 6.0, -12.0, -2.1, 0.62, turquoiseMat, terracottaMat, 6);

  // 5. РАЗГОННЫЕ БЭНКИ В ТОРЦАХ НАБЕРЕЖНОЙ + СПЛОШНОЙ 4-СТОРОННИЙ ПЕРИМЕТР И ПАЛЬМЫ
  addWedgeRamp(16, 2.0, 7.0, 0, -52.0, -1, terracottaMat, sunGoldMat, ['left', 'right']);
  addBox(56, 2.0, 14.0, 0, 1.0, -65.5, boardwalkMat, 0, true, sunGoldMat, ['left', 'right']);
  addWedgeRamp(16, 2.0, 7.0, 0, 22.0, 1, terracottaMat, sunGoldMat, ['left', 'right']);
  addBox(56, 2.0, 10.0, 0, 1.0, 33.5, boardwalkMat, 0, true, sunGoldMat, ['left', 'right']);

  addBox(56, 2.6, 0.8, 0, 2.4, -72.0, terracottaMat, 0, true);
  addBox(56, 2.6, 0.8, 0, 2.4, 38.0, terracottaMat, 0, true);
  addBox(0.8, 2.6, 110, -27.8, 1.3, -17, terracottaMat, 0, true);
  addBox(0.8, 2.6, 110, 27.8, 1.3, -17, terracottaMat, 0, true);

  // Океанский берег, пляж, спасательная вышка Венис-Бич, мятные/сиреневые рейлы и граффити (Парк №3)
  const veniceGraffitiMat = new THREE.MeshStandardMaterial({ map: createGraffitiTexture(), roughness: 0.78 });
  const mintMat = new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.55, roughness: 0.25 });
  const violetMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, metalness: 0.55, roughness: 0.25 });
  const oceanWaterMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.35 });
  const beachSandMat = new THREE.MeshLambertMaterial({ color: 0xfde047 });

  // Пляж и бирюзовый океан вдоль правого борта набережной
  addBox(36, 0.4, 160, 46, -0.35, -18, beachSandMat, 0, false);
  addBox(60, 0.3, 180, 92, -0.45, -18, oceanWaterMat, 0, false);

  // Знаменитая голубая спасательная вышка Venice Beach Lifeguard Tower на пляже
  addBox(3.6, 2.8, 3.6, 33.5, 1.4, -22.0, turquoiseMat, 0, true);
  addBox(4.4, 0.35, 4.4, 33.5, 2.95, -22.0, sunGoldMat, 0, true);

  addBox(0.4, 2.4, 108, -27.2, 1.2, -17, veniceGraffitiMat, 0, false);
  addBox(0.4, 2.4, 108, 27.2, 1.2, -17, veniceGraffitiMat, 0, false);
  addCylinderRail(11.2, 0.54, 0.54, 6.0, 18.0, mintMat, terracottaMat, 3);
  addBox(2.2, 0.32, 8.5, -13.5, 0.34, 6.5, violetMat, 0, true, sunGoldMat, ['left', 'right']);

  // Пальмы вдоль пляжной набережной
  const dummy = new THREE.Object3D();
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 4.4, 7), new THREE.MeshLambertMaterial({ color: 0x92400e }), 18);
  const crowns = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.75, 1), new THREE.MeshLambertMaterial({ color: 0x16a34a }), 18);
  let idx = 0;
  for (let z = -64; z <= 32; z += 12) {
    [-1, 1].forEach((side) => {
      if (idx >= 18) return;
      dummy.position.set(side * 24.5, 2.38, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(side * 24.5, 4.8, z);
      dummy.scale.set(1.25, 0.55, 1.25);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
      idx++;
    });
  }
  scene.add(trunks, crowns);

  return rails;
}
