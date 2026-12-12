import * as THREE from 'three';

const SKY = 0xcfe3f2;
const FLAKE_COUNT = 2000;
const FLAKE_AREA = 70;
const FLAKE_HEIGHT = 30;
const FLAKE_SPEED = 1.5;

/** Soft round dot, so flakes near the camera aren't drawn as squares. */
function flakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.8)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

/** Sky color, fog, lighting and falling snow. */
export function createSky(scene: THREE.Scene) {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 30, 110);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x9ab4c8, 1.4));

  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(20, 40, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -35;
  sun.shadow.camera.right = 35;
  sun.shadow.camera.top = 35;
  sun.shadow.camera.bottom = -35;
  sun.shadow.camera.far = 100;
  scene.add(sun);

  const positions = new Float32Array(FLAKE_COUNT * 3);
  for (let i = 0; i < FLAKE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * FLAKE_AREA;
    positions[i * 3 + 1] = Math.random() * FLAKE_HEIGHT;
    positions[i * 3 + 2] = (Math.random() - 0.5) * FLAKE_AREA;
  }
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  scene.add(
    new THREE.Points(
      flakes,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.2, map: flakeTexture(), transparent: true, depthWrite: false }),
    ),
  );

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
