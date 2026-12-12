// Still images of characters for menu tiles, rendered once and cached.

import * as THREE from 'three';
import { buildCharacter, disposeCharacter, type Look } from '../render/characters';
import { createStage, createStageRenderer } from '../render/characters/stage';

const SIZE = 160; // px; tiles show these at ≤80 CSS px, so 2× for sharp phones
const cache = new Map<string, string>();
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;

export function thumbnail(look: Look): string {
  const key = JSON.stringify(look);
  const hit = cache.get(key);
  if (hit) return hit;

  if (!studio) {
    const renderer = createStageRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(SIZE, SIZE, false);
    studio = { renderer, ...createStage(4.9) };
  }

  const model = buildCharacter(look);
  model.rotation.y = 0.45; // three-quarter view
  studio.scene.add(model);
  studio.renderer.render(studio.scene, studio.camera);
  const url = studio.renderer.domElement.toDataURL('image/png');
  studio.scene.remove(model);
  disposeCharacter(model);

  cache.set(key, url);
  return url;
}
