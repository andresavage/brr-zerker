import * as THREE from 'three';

/** A small lit "photo studio" for the locker's spinning character. Characters face -Z, so the camera is there. */
export function createStage(distance: number) {
  const scene = new THREE.Scene();

  scene.add(new THREE.HemisphereLight(0xe4f2ff, 0x4f5d6b, 1.5));
  const key = new THREE.DirectionalLight(0xfff1dc, 1.8);
  key.position.set(2.5, 4, -4);
  scene.add(key);
  // Cool rim light from behind picks out the fur silhouettes
  const rim = new THREE.DirectionalLight(0xa6d8ff, 2.2);
  rim.position.set(-3, 3, 4);
  scene.add(rim);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 32),
    new THREE.MeshBasicMaterial({ color: 0x12304a, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 1.15, -distance);
  camera.lookAt(0, 0.95, 0);
  return { scene, camera };
}
