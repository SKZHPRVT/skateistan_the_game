import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export interface ScannedSpot {
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  railLine: { x: number; y: number; zMin: number; zMax: number };
}

export function scanSpotFromPhoto(
  file: File,
  world: RAPIER.World,
  scene: THREE.Scene,
  spawnPos: { x: number; y: number; z: number },
  onComplete: (spot: ScannedSpot) => void
) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      // Строим карту высот и текстуру на основе фото спота
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, size, size);
      const imgData = ctx.getImageData(0, 0, size, size).data;

      // Считаем среднюю высоту/контраст верхней кромки для авто-подбора габаритов грани
      let edgeEnergy = 0;
      for (let i = 0; i < imgData.length; i += 4) {
        const lum = (imgData[i] * 0.299 + imgData[i + 1] * 0.587 + imgData[i + 2] * 0.114) / 255;
        edgeEnergy += lum;
      }
      const normEnergy = edgeEnergy / (size * size);

      // Габариты отсканированной уличной грани / фанбокса
      const width = 1.6 + normEnergy * 1.4;
      const height = 0.45 + (1 - normEnergy) * 0.45;
      const length = 5.5 + normEnergy * 4.0;

      const tex = new THREE.Texture(img);
      tex.needsUpdate = true;
      tex.colorSpace = THREE.SRGBColorSpace;

      const sideMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
      const copingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

      const geo = new THREE.BoxGeometry(width, height, length);
      const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);

      const posX = spawnPos.x;
      const posY = height / 2;
      const posZ = spawnPos.z - length / 2 - 4.5;

      mesh.position.set(posX, posY, posZ);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Металлический уголок (коупинг) на кромке отсканированного спота для грайндов
      const coping = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, length), copingMat);
      coping.position.set(-width / 2 + 0.04, height / 2 + 0.01, 0);
      mesh.add(coping);

      scene.add(mesh);

      const rb = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(posX, posY, posZ)
      );
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(width / 2, height / 2, length / 2).setFriction(0.12),
        rb
      );

      onComplete({
        mesh,
        body: rb,
        railLine: {
          x: posX - width / 2 + 0.04,
          y: height,
          zMin: posZ - length / 2,
          zMax: posZ + length / 2
        }
      });
    };
    img.src = reader.result as string;
  };
  reader.readAsDataURL(file);
}
