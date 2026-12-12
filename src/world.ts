import * as THREE from 'three';

const SKY = 0xcfe3f2;
const FLAKE_COUNT = 2000;
const FLAKE_AREA = 60;
const FLAKE_HEIGHT = 30;
const FLAKE_SPEED = 1.5;

export function createWorld(scene: THREE.Scene) {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 20, 80);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x9ab4c8, 1.2));

  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(10, 20, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const positions = new Float32Array(FLAKE_COUNT * 3);
  for (let i = 0; i < FLAKE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * FLAKE_AREA;
    positions[i * 3 + 1] = Math.random() * FLAKE_HEIGHT;
    positions[i * 3 + 2] = (Math.random() - 0.5) * FLAKE_AREA;
  }
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  scene.add(new THREE.Points(flakes, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12 })));

  return {
    update(dt: number) {
      for (let i = 1; i < positions.length; i += 3) {
        positions[i] -= FLAKE_SPEED * dt;
        if (positions[i] < 0) positions[i] += FLAKE_HEIGHT;
      }
      flakes.attributes.position.needsUpdate = true;
    },
  };
}
