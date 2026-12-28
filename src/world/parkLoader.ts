import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { RailSegment } from '../core/types';

export interface LoadedPark {
  root: THREE.Group;
  rails: RailSegment[];
  spawnPoint: THREE.Vector3;
  bounds: THREE.Box3;
}

export async function loadGlbSkatepark(
  url: string,
  world: RAPIER.World,
  scene: THREE.Scene
): Promise<LoadedPark | null> {
  const loader = new GLTFLoader();

  try {
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;

    // 1. Сохраняем реальный масштаб 1:1, если парк уже в метрах (35..160м), иначе нормализуем к 85м
    const rawBox = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    rawBox.getSize(size);
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const scaleFactor = (maxHoriz >= 35 && maxHoriz <= 160) ? 1.0 : (85 / maxHoriz);
    root.scale.setScalar(scaleFactor);
    root.updateMatrixWorld(true);

    // Ставим нижнюю точку парка на y = 0 и центрируем по X/Z
    const scaledBox = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    root.position.set(-center.x, -scaledBox.min.y, -center.z);
    root.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(root);
    const rails: RailSegment[] = [];

    // 2. Собираем единый Trimesh-коллайдер для Rapier3D (исключая листву, деревья и мелкие пропсы)
    const allPositions: number[] = [];
    const allIndices: number[] = [];
    let vertexOffset = 0;

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;

      obj.receiveShadow = true;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((m: any) => {
        if (!m) return;
        if ('envMapIntensity' in m) m.envMapIntensity = 0.65;
        if (m.map) {
          m.map.anisotropy = 8;
          m.map.minFilter = THREE.LinearMipmapLinearFilter;
        }
        m.side = THREE.DoubleSide;
      });

      const lowerName = obj.name.toLowerCase();
      const isNonSolidProp = /tree|leaf|leaves|foliage|bush|basketball|sky|cloud|bird|lamp_glass|bulb/.test(lowerName);
      if (isNonSolidProp) return;

      const geom = obj.geometry;
      const posAttr = geom.attributes.position;
      if (!posAttr) return;

      const v = new THREE.Vector3();
      const meshVerts: THREE.Vector3[] = [];
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
        allPositions.push(v.x, v.y, v.z);
        meshVerts.push(v.clone());
      }

      if (geom.index) {
        const idxArr = geom.index.array;
        for (let i = 0; i < idxArr.length; i++) {
          allIndices.push(idxArr[i] + vertexOffset);
        }
      } else {
        for (let i = 0; i < posAttr.count; i++) {
          allIndices.push(i + vertexOffset);
        }
      }
      vertexOffset += posAttr.count;

      // 3. Точное извлечение прямых и наклонных рейлов, коупингов и граней леджей
      const meshBox = new THREE.Box3().setFromObject(obj);
      const mSize = new THREE.Vector3();
      meshBox.getSize(mSize);
      const isNamedRail = /rail|ledge|coping|curb|pipe|grind|bar|trim_ramps_tops/.test(lowerName);
      const isElongatedEdge = mSize.z > 2.2 && mSize.x < 0.85 && mSize.y < 2.2 && meshBox.max.y > 0.25;

      if ((isNamedRail || isElongatedEdge) && mSize.z > 1.4) {
        // Определяем высоту в начале (zMin) и в конце (zMax) для наклонных перил и Hubba-леджей
        let yAtMinZ = meshBox.max.y;
        let yAtMaxZ = meshBox.max.y;
        if (mSize.y > 0.14 && meshVerts.length > 0) {
          let topMinZ = -Infinity;
          let topMaxZ = -Infinity;
          const zSpan = Math.max(0.2, mSize.z * 0.18);
          for (const mv of meshVerts) {
            if (mv.z <= meshBox.min.z + zSpan && mv.y > topMinZ) topMinZ = mv.y;
            if (mv.z >= meshBox.max.z - zSpan && mv.y > topMaxZ) topMaxZ = mv.y;
          }
          if (topMinZ > -Infinity) yAtMinZ = topMinZ;
          if (topMaxZ > -Infinity) yAtMaxZ = topMaxZ;
        }

        if (mSize.x >= 0.65 && mSize.x <= 4.5) {
          // Широкий ледж/бокс: добавляем грайнд-линии по обоим верхним краям
          rails.push({
            x: meshBox.min.x + 0.06,
            yStart: yAtMinZ,
            yEnd: yAtMaxZ,
            zStart: meshBox.min.z,
            zEnd: meshBox.max.z
          });
          rails.push({
            x: meshBox.max.x - 0.06,
            yStart: yAtMinZ,
            yEnd: yAtMaxZ,
            zStart: meshBox.min.z,
            zEnd: meshBox.max.z
          });
        } else if (mSize.x < 0.65) {
          const mCenter = new THREE.Vector3();
          meshBox.getCenter(mCenter);
          rails.push({
            x: mCenter.x,
            yStart: yAtMinZ,
            yEnd: yAtMaxZ,
            zStart: meshBox.min.z,
            zEnd: meshBox.max.z
          });
        }
      }
    });

    if (allPositions.length > 0 && allIndices.length > 0) {
      const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      const trimesh = RAPIER.ColliderDesc.trimesh(
        new Float32Array(allPositions),
        new Uint32Array(allIndices)
      ).setFriction(0.02);
      world.createCollider(trimesh, rb);
      world.step();
    }

    scene.add(root);

    // Ищем безопасную точку спавна над центральной площадкой парка
    let spawnY = finalBox.min.y + 1.8;
    for (const [sx, sz] of [[0, 0], [0, 6], [-4, 0], [4, -4]]) {
      const spawnRay = new RAPIER.Ray({ x: sx, y: finalBox.max.y + 5, z: sz }, { x: 0, y: -1, z: 0 });
      const spawnHit = world.castRay(spawnRay, finalBox.max.y + 12, true);
      if (spawnHit) {
        spawnY = finalBox.max.y + 5 - spawnHit.timeOfImpact + 0.14;
        return {
          root,
          rails,
          spawnPoint: new THREE.Vector3(sx, spawnY, sz),
          bounds: finalBox
        };
      }
    }

    return {
      root,
      rails,
      spawnPoint: new THREE.Vector3(0, spawnY, 0),
      bounds: finalBox
    };
  } catch {
    return null;
  }
}
