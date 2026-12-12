import * as THREE from 'three';
import { CHARACTER_KINDS, type CharacterKind } from '../../sim/characters';
import { createCharacterModel, disposeModel } from './index';

/** Every thumbnail uses the same framing, so the penguin looks small next to the bear. */
const FRAME_HEIGHT = 1.9;

/**
 * Renders each character once into a PNG data URL for the character picker, using a throwaway WebGL context.
 * Returns null if WebGL isn't available.
 */
export function renderCharacterThumbnails(width: number, height: number, scarfColor: number): Record<CharacterKind, string> | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9ab4c8, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-3, 6, -6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 50);
  const distance = (FRAME_HEIGHT * 0.56) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  const urls = {} as Record<CharacterKind, string>;
  for (const kind of CHARACTER_KINDS) {
    const model = createCharacterModel(kind, scarfColor);
    // Three-quarter view from the front (-Z)
    model.rotation.y = -0.45;
    scene.add(model);
    camera.position.set(0, FRAME_HEIGHT * 0.55, -distance);
    camera.lookAt(0, FRAME_HEIGHT * 0.5, 0);
    renderer.render(scene, camera);
    urls[kind] = renderer.domElement.toDataURL('image/png');
    scene.remove(model);
    disposeModel(model);
  }

  renderer.dispose();
  renderer.forceContextLoss();
  return urls;
}
