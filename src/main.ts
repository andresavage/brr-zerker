import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import './style.css';
import { iglooYard } from './content/maps/iglooYard';
import { KeyboardMouse } from './input/keyboardMouse';
import { decodeState, encodeState } from './net/protocol';
import { RemotePlayer } from './net/remotePlayer';
import { Session } from './net/session';
import { buildArenaView } from './render/arenaView';
import { PlayerView } from './render/playerView';
import { createSky } from './render/sky';
import { SnowballView } from './render/snowballView';
import { Arena } from './sim/arena';
import { parseCharacterKind } from './sim/characters';
import { TICK } from './sim/constants';
import { Player } from './sim/player';
import { Snowballs } from './sim/snowballs';
import { CharacterSelect } from './ui/characterSelect';
import { Hud } from './ui/hud';
import { playerColor, playerName, roomFromUrl } from './ui/identity';

const HORIZONTAL_FOV = 100;
const MAX_FRAME_TIME = 0.25;
/** Send movement every other tick (30 Hz). */
const STATE_SEND_INTERVAL = 2;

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
const spawn = iglooYard.spawns[Math.floor(Math.random() * iglooYard.spawns.length)];
const player = new Player(arena, spawn);
const snowballs = new Snowballs(arena);

const hud = new Hud();
const input = new KeyboardMouse(renderer.domElement);
input.yaw = player.yaw;
input.onLockChange = (locked) => hud.setLocked(locked);

// Multiplayer: everyone with the same link joins the same peer-to-peer room
const name = playerName();
const roomId = roomFromUrl();
hud.showRoom(roomId, location.href);
const characterSelect = new CharacterSelect(document.querySelector('#character-select')!);

const remotes = new Map<string, { remote: RemotePlayer; view: PlayerView }>();
const colliderOwners = new Map<number, string>();
/** Peers whose first hello we've seen; later hellos are character changes. */
const greeted = new Set<string>();

function remoteFor(peerId: string) {
  let entry = remotes.get(peerId);
  if (!entry) {
    const remote = new RemotePlayer(peerId, 'Player', arena);
    const view = new PlayerView(remote.name, playerColor(peerId), 'snowman');
    scene.add(view.group);
    colliderOwners.set(remote.collider.handle, peerId);
    remotes.set(peerId, (entry = { remote, view }));
  }
  return entry;
}

const nameOf = (peerId: string) => (peerId === session.selfId ? 'you' : (remotes.get(peerId)?.remote.name ?? 'Someone'));

const session = new Session(
  roomId,
  { name, character: characterSelect.kind },
  {
    onPeerJoin(peerId) {
      remoteFor(peerId);
      hud.setPlayerCount(remotes.size + 1);
    },
    onPeerLeave(peerId) {
      const entry = remotes.get(peerId);
      if (!entry) return;
      hud.feed(`${entry.remote.name} left`);
      scene.remove(entry.view.group);
      colliderOwners.delete(entry.remote.collider.handle);
      entry.remote.dispose(arena);
      for (const ball of snowballs.active) if (ball.owner === entry.remote.collider) ball.owner = null;
      remotes.delete(peerId);
      greeted.delete(peerId);
      hud.setPlayerCount(remotes.size + 1);
    },
    onHello(peerId, hello) {
      const { remote, view } = remoteFor(peerId);
      remote.name = hello.name.slice(0, 20);
      view.setName(remote.name);
      view.setCharacter(parseCharacterKind(hello.character));
      if (!greeted.has(peerId)) hud.feed(`${remote.name} joined`);
      greeted.add(peerId);
    },
    onState(peerId, data) {
      const state = decodeState(data);
      if (state) remoteFor(peerId).remote.receive(state, performance.now());
    },
    onThrow(peerId, event) {
      const owner = remotes.get(peerId)?.remote.collider ?? null;
      snowballs.throw(new THREE.Vector3(...event.origin), new THREE.Vector3(...event.aim), owner, false);
    },
    onHit(peerId, event) {
      if (event.target === session.selfId) {
        hud.hurt();
        hud.feed(`${nameOf(peerId)} splatted you!`);
      } else {
        hud.feed(`${nameOf(peerId)} splatted ${nameOf(event.target)}`);
      }
    },
  },
);

characterSelect.onChange = (character) => session.sendHello({ name, character });

// Lets automated browser tests inspect the multiplayer state; stripped from production builds
if (import.meta.env.DEV) Object.assign(window, { brr: { remotes, player, session } });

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
let hits = 0;
let tickCount = 0;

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
    const now = performance.now();
    for (const { remote } of remotes.values()) remote.sample(now);

    const frame = input.sample();
    previousEye.copy(eye);
    player.tick(frame, TICK);
    player.eye(eye);
    if (frame.fire) {
      aimDirection(frame.yaw, frame.pitch);
      snowballs.throw(eye, aim, player.collider, true);
      session.sendThrow({ origin: [eye.x, eye.y, eye.z], aim: [aim.x, aim.y, aim.z] });
    }
    snowballs.tick(TICK, (ball, collider) => {
      const target = colliderOwners.get(collider.handle);
      if (!ball.mine || !target) return;
      session.sendHit({ target });
      hud.hitConfirmed(++hits);
      hud.feed(`You splatted ${nameOf(target)}`);
    });
    arena.step();

    if (++tickCount % STATE_SEND_INTERVAL === 0) {
      session.sendState(encodeState(now, player.position, player.velocity, player.yaw, player.pitch, player.crouching));
    }
    accumulator -= TICK;
  }

  const alpha = accumulator / TICK;
  camera.position.lerpVectors(previousEye, eye, alpha);
  // Look uses the latest mouse input rather than the last tick, so aiming never lags
  camera.rotation.set(input.pitch, input.yaw, 0);
  const now = performance.now();
  for (const { remote, view } of remotes.values()) {
    remote.sample(now);
    view.update(remote);
  }
  sky.update(frameTime);
  snowballView.sync(snowballs.active, alpha * TICK);
  hud.update(frameTime, Math.hypot(player.velocity.x, player.velocity.z));
  renderer.render(scene, camera);
});
