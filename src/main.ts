import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import './style.css';
import { account } from './account'; // [account] first: restores the #room hash after an Auth0 redirect
import { iglooYard } from './content/maps/iglooYard';
import { KeyboardMouse } from './input/keyboardMouse';
import { buildArenaView } from './render/arenaView';
import { createSky } from './render/sky';
import { SnowballView } from './render/snowballView';
import { Arena } from './sim/arena';
import { TICK } from './sim/constants';
import { Player } from './sim/player';
import { Snowballs } from './sim/snowballs';
import { Hud } from './ui/hud';

const HORIZONTAL_FOV = 100;
const MAX_FRAME_TIME = 0.25;

await RAPIER.init();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.querySelector('#app')!.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 300);
camera.rotation.order = 'YXZ';

const sky = createSky(scene);
scene.add(buildArenaView(iglooYard));
const snowballView = new SnowballView(scene);

const arena = new Arena(iglooYard);
const player = new Player(arena, iglooYard.spawns[0]);
const snowballs = new Snowballs(arena);

const hud = new Hud();
account.init(); // [account] coin counter + optional login (hidden without VITE_AUTH0_* config)
const input = new KeyboardMouse(renderer.domElement);
input.yaw = player.yaw;
input.onLockChange = (locked) => hud.setLocked(locked);

function fitToWindow() {
  camera.aspect = window.innerWidth / window.innerHeight;
  // Keep the horizontal FOV fixed, as arena shooters do, so wider screens see more instead of zooming in
  const halfWidth = Math.tan(THREE.MathUtils.degToRad(HORIZONTAL_FOV) / 2);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfWidth / camera.aspect));
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
fitToWindow();
window.addEventListener('resize', fitToWindow);

const eye = player.eye(new THREE.Vector3());
const previousEye = eye.clone();
const aim = new THREE.Vector3();

function aimDirection(yaw: number, pitch: number) {
  const cos = Math.cos(pitch);
  return aim.set(-Math.sin(yaw) * cos, Math.sin(pitch), -Math.cos(yaw) * cos);
}

const timer = new THREE.Timer();
timer.connect(document);
let accumulator = 0;

renderer.setAnimationLoop((time) => {
  timer.update(time);
  const frameTime = Math.min(timer.getDelta(), MAX_FRAME_TIME);

  // Fixed-rate simulation, decoupled from the display's frame rate
  accumulator += frameTime;
  while (accumulator >= TICK) {
    const frame = input.sample();
    previousEye.copy(eye);
    player.tick(frame, TICK);
    player.eye(eye);
    if (frame.fire) snowballs.throw(eye, aimDirection(frame.yaw, frame.pitch), player.collider);
    snowballs.tick(TICK);
    // [account] TODO: when the multiplayer hit callback lands, award +1 coin per snowball hit on another player:
    //   account.awardCoins(1, 'snowball-hit');
    arena.step();
    accumulator -= TICK;
  }

  const alpha = accumulator / TICK;
  camera.position.lerpVectors(previousEye, eye, alpha);
  // Look uses the latest mouse input rather than the last tick, so aiming never lags
  camera.rotation.set(input.pitch, input.yaw, 0);
  sky.update(frameTime);
  snowballView.sync(snowballs.active, alpha * TICK);
  hud.update(frameTime, Math.hypot(player.velocity.x, player.velocity.z));
  renderer.render(scene, camera);
});
