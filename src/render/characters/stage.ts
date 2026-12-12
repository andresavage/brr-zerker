// A small lit "photo studio" for showing characters in menus.

import * as THREE from 'three';

export function createStage(distance: number) {
  const scene = new THREE.Scene();

  scene.add(new THREE.HemisphereLight('#e4f2ff', '#4f5d6b', 1.3));
  const key = new THREE.DirectionalLight('#fff1dc', 2.4);
  key.position.set(2.5, 4, 4);
  scene.add(key);
  // Strong cool rim light from behind picks out the fur silhouettes.
  const rim = new THREE.DirectionalLight('#a6d8ff', 3);
  rim.position.set(-3, 3, -4);
  scene.add(rim);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 32),
    new THREE.MeshBasicMaterial({ color: '#12304a', transparent: true, opacity: 0.18, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 1.3, distance);
  camera.lookAt(0, 1.08, 0);

  return { scene, camera };
}

export function createStageRenderer(opts: THREE.WebGLRendererParameters = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, ...opts });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  return renderer;
}
