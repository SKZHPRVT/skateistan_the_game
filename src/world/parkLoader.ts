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

    // 1. Нормализуем масштаб: подгоняем типичный парк под ~70 метров в длину
    const rawBox = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    rawBox.getSize(size);
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const targetSpan = 75;
    const scaleFactor = targetSpan / maxHoriz;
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

    // 2. Собираем единый Trimesh-коллайдер для Rapier3D и ищем рейлы/грани по именам и геометрии
    const allPositions: number[] = [];
    const allIndices: number[] = [];
    let vertexOffset = 0;

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;

      obj.receiveShadow = true;
      // Оптимизируем тяжелые PBR-шейдеры под мобильный WebView
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => { if ('envMapIntensity' in m) (m as any).envMapIntensity = 0.6; });
      } else if (obj.material && 'envMapIntensity' in obj.material) {
        (obj.material as any).envMapIntensity = 0.6;
      }

      const geom = obj.geometry;
      const posAttr = geom.attributes.position;
      if (!posAttr) return;

      const v = new THREE.Vector3();
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
        allPositions.push(v.x, v.y, v.z);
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

      // Авто-определение грайнд-рейлов и леджей по имени меша или вытянутой форме
      const meshBox = new THREE.Box3().setFromObject(obj);
      const mSize = new THREE.Vector3();
      meshBox.getSize(mSize);
      const lowerName = obj.name.toLowerCase();
      const isNamedRail = /rail|ledge|coping|curb|pipe|grind|bar/.test(lowerName);
      const isElongatedEdge = mSize.z > 2.5 && mSize.x < 0.7 && mSize.y < 1.8 && meshBox.max.y > 0.25;

      if (isNamedRail || isElongatedEdge) {
        const mCenter = new THREE.Vector3();
        meshBox.getCenter(mCenter);
        rails.push({
          x: mCenter.x,
          yStart: meshBox.max.y,
          yEnd: meshBox.max.y,
          zStart: meshBox.min.z,
          zEnd: meshBox.max.z
        });
      }
    });

    if (allPositions.length > 0 && allIndices.length > 0) {
      const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      const trimesh = RAPIER.ColliderDesc.trimesh(
        new Float32Array(allPositions),
        new Uint32Array(allIndices)
      ).setFriction(0.05);
      world.createCollider(trimesh, rb);
      world.step();
    }

    scene.add(root);

    // Ищем безопасную точку спавна над центром парка
    const spawnRay = new RAPIER.Ray({ x: 0, y: finalBox.max.y + 5, z: 4 }, { x: 0, y: -1, z: 0 });
    const spawnHit = world.castRay(spawnRay, finalBox.max.y + 10, true);
    const spawnY = spawnHit ? (finalBox.max.y + 5 - spawnHit.timeOfImpact + 0.12) : 0.5;

    return {
      root,
      rails,
      spawnPoint: new THREE.Vector3(0, spawnY, 4),
      bounds: finalBox
    };
  } catch {
    return null;
  }
}
