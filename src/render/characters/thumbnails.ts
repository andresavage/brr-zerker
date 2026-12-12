import * as THREE from 'three';
import type { Outfit } from '../../content/cosmetics';
import type { CharacterKind } from '../../sim/characters';
import { createCharacterModel, disposeModel } from './index';

/** Every thumbnail uses the same framing, so the penguin looks small next to the bear. */
const FRAME_HEIGHT = 1.95;
const WIDTH = 160;
const HEIGHT = 180;
/** Scarf colour for menu pictures, before the player has a colour of their own. */
export const MENU_SCARF = 0xe8453c;

let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null | undefined;
const cache = new Map<string, string>();

function openStudio() {
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(WIDTH, HEIGHT, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9ab4c8, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(-3, 6, -6);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(30, WIDTH / HEIGHT, 0.1, 50);
    const distance = (FRAME_HEIGHT * 0.56) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, FRAME_HEIGHT * 0.55, -distance);
    camera.lookAt(0, FRAME_HEIGHT * 0.5, 0);
    return { renderer, scene, camera };
  } catch {
    return null;
  }
}

/**
 * A PNG data URL of the character in a three-quarter view from the front, for menu cards. Rendered once per
 * look and cached. Returns null if WebGL isn't available.
 */
export function characterThumbnail(kind: CharacterKind, outfit: Outfit): string | null {
  const key = `${kind}|${outfit.skin}|${outfit.hat}|${outfit.neck}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (studio === undefined) studio = openStudio();
  if (!studio) return null;

  const model = createCharacterModel(kind, MENU_SCARF, outfit);
  model.rotation.y = -0.45;
  studio.scene.add(model);
  studio.renderer.render(studio.scene, studio.camera);
  const url = studio.renderer.domElement.toDataURL('image/png');
  studio.scene.remove(model);
  disposeModel(model);
  cache.set(key, url);
  return url;
}
