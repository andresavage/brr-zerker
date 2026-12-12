import * as THREE from 'three';
import '../style.css';
import { PlayerView } from '../render/playerView';
import { createSky } from '../render/sky';
import { CARDS } from '../content/characters';
import { CHARACTER_KINDS } from '../sim/characters';

/**
 * Dev-only turntable of every character (open /preview.html on the dev server).
 * ?view=front|side|back|far|hero fixes the angle (default spins), &walk plays the walk cycle, &crouch squashes them.
 */
const params = new URLSearchParams(location.search);
const view = params.get('view') ?? 'turntable';
const walking = params.has('walk');
const crouching = params.has('crouch');

const COLORS = [0xe8453c, 0x2f7de1, 0x35b25a, 0xe8a33a, 0x9b59d0, 0x1fb3b3];
const SPACING = 1.7;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.querySelector('#app')!.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = createSky(scene);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0xf4f8fc }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const far = view === 'far';
const camera = new THREE.PerspectiveCamera(far ? 68 : 30, 1, 0.05, 300);
// Characters face -Z, so the front view looks at them from -Z. The hero view looks from +Z, where the sun is.
const fromBehind = view === 'back' || view === 'hero';
if (far) camera.position.set(0, 1.6, -20);
else if (view === 'hero') camera.position.set(0.6, 1.5, 6.8);
else camera.position.set(0, 1.4, fromBehind ? 11 : -11);
camera.lookAt(0, 0.95, 0);

const yawFor: Record<string, number> = { front: 0, back: 0, side: Math.PI / 2, far: 0.4, hero: Math.PI + 0.3 };

const players = CHARACTER_KINDS.map((kind, i) => {
  const playerView = new PlayerView(CARDS[kind].name, COLORS[i % COLORS.length], kind);
  scene.add(playerView.group);
  // Lists them left to right on screen (seen from -Z, +X is screen left)
  const centred = i - (CHARACTER_KINDS.length - 1) / 2;
  const slot = new THREE.Vector3((fromBehind ? centred : -centred) * SPACING, 0, 0);
  const pose = { visible: true, position: new THREE.Vector3(), yaw: 0, crouching, frozen: false };
  return { playerView, slot, pose };
});

function fitToWindow() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
fitToWindow();
window.addEventListener('resize', fitToWindow);

const timer = new THREE.Timer();
const WALK_SPEED = 5;
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const t = timer.getElapsed();
  const dt = timer.getDelta();
  for (const { playerView, slot, pose } of players) {
    pose.yaw = yawFor[view] ?? t * 0.6;
    // Walk forward in place: feed a moving position to drive the animation, then pin the model to its slot
    if (walking) pose.position.add({ x: -Math.sin(pose.yaw) * WALK_SPEED * dt, y: 0, z: -Math.cos(pose.yaw) * WALK_SPEED * dt });
    else pose.position.copy(slot);
    playerView.update(pose);
    playerView.group.position.copy(slot);
  }
  sky.update(dt);
  renderer.render(scene, camera);
});

Object.assign(window, { brrPreviewReady: true });
