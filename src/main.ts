import * as THREE from 'three';
import './style.css';
import { createWorld } from './world';
import { Snowballs } from './snowballs';
import { createStartScreen } from './ui/startScreen';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.querySelector('#app')!.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
const PLAY_CAMERA = new THREE.Vector3(0, 4, 14);
camera.position.copy(PLAY_CAMERA);
camera.lookAt(0, 1, 0);

const world = createWorld(scene);
const snowballs = new Snowballs(scene);

const hint = document.querySelector<HTMLElement>('#hint')!;
hint.hidden = true;

const menu = createStartScreen(document.body, {
  onPlay() {
    camera.position.copy(PLAY_CAMERA);
    camera.lookAt(0, 1, 0);
    hint.hidden = false;
  },
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !menu.visible) {
    hint.hidden = true;
    menu.show();
  }
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (menu.visible) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  snowballs.throw(camera.position, raycaster.ray.direction);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const timer = new THREE.Timer();
timer.connect(document);

// Slow orbit behind the start screen
const ORBIT_RADIUS = 16;
const ORBIT_SPEED = 0.08; // rad/s
let orbitAngle = 0;

renderer.setAnimationLoop((time) => {
  timer.update(time);
  // Clamp so a backgrounded tab doesn't teleport everything on return
  const dt = Math.min(timer.getDelta(), 0.05);

  if (menu.visible) {
    orbitAngle += ORBIT_SPEED * dt;
    camera.position.set(Math.sin(orbitAngle) * ORBIT_RADIUS, 5, Math.cos(orbitAngle) * ORBIT_RADIUS);
    camera.lookAt(0, 1.5, 0);
  }

  world.update(dt);
  snowballs.update(dt);
  renderer.render(scene, camera);
});
