// Spinning 3D character preview for the locker. Drag to turn it; it keeps spinning after.

import * as THREE from 'three';
import type { Outfit } from '../content/cosmetics';
import { createCharacterModel, disposeModel } from '../render/characters';
import { createStage } from '../render/characters/stage';
import { MENU_SCARF } from '../render/characters/thumbnails';
import type { CharacterKind } from '../sim/characters';

const SPIN = 0.6; // rad/s
const DRAG = 0.012; // rad per pixel

export interface Preview {
  show(kind: CharacterKind, outfit: Outfit): void;
  start(): void;
  stop(): void;
}

export function createPreview(container: HTMLElement): Preview {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const { scene, camera } = createStage(5.6);
  const turntable = new THREE.Group();
  scene.add(turntable);

  let model: THREE.Group | null = null;
  let shown = '';
  let angle = -0.5;
  let pop = 1; // 0 → 1 after a change, for a little bounce
  let dragX: number | null = null;

  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }).observe(container);

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    angle += (e.clientX - dragX) * DRAG;
    dragX = e.clientX;
  });
  const endDrag = () => (dragX = null);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const timer = new THREE.Timer();

  function frame(time: number) {
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.05);
    if (dragX === null) angle += SPIN * dt;
    pop = Math.min(1, pop + dt * 4);
    turntable.rotation.y = angle;
    turntable.scale.setScalar(1 + Math.sin(pop * Math.PI) * 0.06);
    renderer.render(scene, camera);
  }

  return {
    show(kind, outfit) {
      const key = `${kind}|${outfit.skin}|${outfit.hat}|${outfit.neck}`;
      if (key === shown) return;
      shown = key;
      if (model) {
        turntable.remove(model);
        disposeModel(model);
      }
      model = createCharacterModel(kind, MENU_SCARF, outfit);
      turntable.add(model);
      pop = 0;
    },
    start: () => renderer.setAnimationLoop(frame),
    stop: () => renderer.setAnimationLoop(null),
  };
}
