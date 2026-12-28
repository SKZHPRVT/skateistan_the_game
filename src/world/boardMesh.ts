import * as THREE from 'three';

export function buildSkateboardMesh(graphicTexture: THREE.Texture) {
  const pivot = new THREE.Group();

  const gripMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const graphicMat = new THREE.MeshLambertMaterial({ map: graphicTexture });
  const plyMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });

  // Создаем геометрию деки с настоящим загибом ноуза (z < -0.24) и тейла (z > 0.24) + поперечным конкейвом
  const deckGeo = new THREE.BoxGeometry(0.225, 0.014, 0.82, 8, 1, 24);
  const pos = deckGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Поперечный конкейв (края деки чуть приподняты)
    const concaveY = Math.pow(Math.abs(x) / 0.1125, 2) * 0.009;

    // Продольный загиб ноуза (z < -0.23) и тейла (z > 0.23)
    let kickY = 0;
    if (z < -0.23) {
      const t = (-0.23 - z) / 0.18;
      kickY = Math.pow(t, 1.45) * 0.056;
    } else if (z > 0.23) {
      const t = (z - 0.23) / 0.18;
      kickY = Math.pow(t, 1.45) * 0.052;
    }

    // Закругление контура ноуза и тейла по ширине X
    let widthScale = 1.0;
    if (Math.abs(z) > 0.24) {
      const t = Math.min(1, (Math.abs(z) - 0.24) / 0.17);
      widthScale = Math.sqrt(Math.max(0.05, 1 - t * t * 0.92));
    }

    pos.setXYZ(i, x * widthScale, y + concaveY + kickY, z);
  }
  deckGeo.computeVertexNormals();

  const deckMesh = new THREE.Mesh(deckGeo, [plyMat, plyMat, gripMat, graphicMat, plyMat, plyMat]);
  deckMesh.castShadow = true;
  pivot.add(deckMesh);

  // Металлические подвески (база + хенгер + кингпин) и 4 уретановых колеса
  const truckMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const bushingMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

  [-0.225, 0.225].forEach((zOff) => {
    const baseplate = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.01, 0.075), truckMat);
    baseplate.position.set(0, -0.011, zOff);
    pivot.add(baseplate);

    const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 8), bushingMat);
    bushing.position.set(0, -0.022, zOff);
    pivot.add(bushing);

    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.21, 8), truckMat);
    hanger.rotation.z = Math.PI / 2;
    hanger.position.set(0, -0.032, zOff);
    pivot.add(hanger);

    [-0.102, 0.102].forEach((xOff) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.032, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(xOff, -0.032, zOff);
      wheel.castShadow = true;
      pivot.add(wheel);
    });
  });

  return { pivot, graphicMat };
}
