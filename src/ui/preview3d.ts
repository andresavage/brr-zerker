// Spinning 3D character preview. Drag to turn it; it keeps spinning after.

import * as THREE from 'three';
import { buildCharacter, disposeCharacter, type Look } from '../render/characters';
import { createStage, createStageRenderer } from '../render/characters/stage';

const SPIN = 0.6; // rad/s
const DRAG = 0.012; // rad per pixel

export interface Preview {
  setLook(look: Look): void;
  start(): void;
  stop(): void;
}

export function createPreview(container: HTMLElement): Preview {
  const renderer = createStageRenderer();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const { scene, camera } = createStage(7.4);
  const turntable = new THREE.Group();
  scene.add(turntable);

  let model: THREE.Group | null = null;
  let lookKey = '';
  let angle = 0.5;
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
    setLook(look) {
      const key = JSON.stringify(look);
      if (key === lookKey) return;
      lookKey = key;
      if (model) {
        turntable.remove(model);
        disposeCharacter(model);
      }
      model = buildCharacter(look);
      turntable.add(model);
      pop = 0;
    },
    start: () => renderer.setAnimationLoop(frame),
    stop: () => renderer.setAnimationLoop(null),
  };
}
