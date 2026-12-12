import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import './style.css';
import { account } from './account'; // [account] first: restores the #room hash after an Auth0 redirect
import { iglooYard } from './content/maps/iglooYard';
import type { InputDevice } from './input/device';
import { KeyboardMouse } from './input/keyboardMouse';
import { isTouchDevice, TouchControls } from './input/touch';
import { decodeState, encodeState } from './net/protocol';
import { RemotePlayer } from './net/remotePlayer';
import { Session } from './net/session';
import { buildArenaView } from './render/arenaView';
import { PlayerView } from './render/playerView';
import { createSky } from './render/sky';
import { SnowballView } from './render/snowballView';
import { Arena } from './sim/arena';
import { COMBAT, Combat, hitDamage } from './sim/combat'; // [abilities] hitDamage
import { getCharacter } from './content/characters'; // [abilities]
import { ABILITY, abilityFor, slamHit } from './sim/abilities'; // [abilities]
import { TICK } from './sim/constants';
import { Player } from './sim/player';
import { Snowballs } from './sim/snowballs';
import { Hud } from './ui/hud';
import { lookFromLoadout, parseLook } from './content/look';
import { roomFromUrl } from './ui/identity';
import { loadLoadout } from './ui/loadout';
import { createMenus } from './ui/menus';
import { loadName, saveName } from './ui/playerName';
import { Footsteps } from './audio/footsteps'; // [fx]
import { sfx } from './audio/sfx'; // [fx]
import { SplatView } from './render/splatView'; // [fx]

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
const splats = new SplatView(scene); // [fx]

const arena = new Arena(iglooYard);
const randomSpawn = () => iglooYard.spawns[Math.floor(Math.random() * iglooYard.spawns.length)];
const player = new Player(arena, randomSpawn());
const snowballs = new Snowballs(arena);
const combat = new Combat();

const hud = new Hud();
const footsteps = new Footsteps(sfx); // [fx]
sfx.onMuteChange = (muted) => hud.feed(muted ? 'Sound off (M)' : 'Sound on (M)'); // [fx]
account.init(); // [account] coin counter + optional login (hidden without VITE_AUTH0_* config)
// Input device: on-screen touch controls on phones and tablets, keyboard + mouse everywhere else
const input: InputDevice = isTouchDevice() ? new TouchControls(renderer.domElement) : new KeyboardMouse(renderer.domElement);
input.yaw = player.yaw;
let inputActive = false;
input.onActiveChange = (active) => (inputActive = active);

// Multiplayer: everyone with the same link joins the same peer-to-peer room
// Name and loadout come from the start screen and locker; these are the saved ones until Play is pressed
let name = loadName();
// Save a first-visit random name so the start screen shows the same one
saveName(name);
let look = lookFromLoadout(loadLoadout());
const roomId = roomFromUrl();
hud.showRoom(roomId, location.href);

const remotes = new Map<string, { remote: RemotePlayer; view: PlayerView }>();
const colliderOwners = new Map<number, string>();
/** Freezes per player, counted by every client from freeze events. The local player is keyed 'me'. */
const scores = new Map<string, number>([['me', 0]]);

function addFreeze(byPeerId: string) {
  const key = byPeerId === session.selfId ? 'me' : byPeerId;
  scores.set(key, (scores.get(key) ?? 0) + 1);
  showScores();
}

function showScores() {
  const rows = [...scores].map(([key, score]) => ({
    name: key === 'me' ? name : (remotes.get(key)?.remote.name ?? 'Someone'),
    score,
    me: key === 'me',
  }));
  hud.setScores(rows.sort((a, b) => b.score - a.score));
}
/** Peers whose first hello we've seen; later hellos are character changes. */
const greeted = new Set<string>();

function remoteFor(peerId: string) {
  let entry = remotes.get(peerId);
  if (!entry) {
    const remote = new RemotePlayer(peerId, 'Player', arena);
    const view = new PlayerView(remote.name, parseLook(null));
    scene.add(view.group);
    colliderOwners.set(remote.collider.handle, peerId);
    remotes.set(peerId, (entry = { remote, view }));
  }
  return entry;
}

/** [fx] Snow flying off whatever a snowball hit, and the sound of it. */
function splatFx(collider: RAPIER.Collider, point: THREE.Vector3, normal: THREE.Vector3) {
  sfx.splat(point);
  if (collider === player.collider) return; // hit us: the hurt sound and HUD flash cover it
  if (colliderOwners.has(collider.handle)) splats.puff(point, normal);
  else splats.impact(point, normal);
}

const nameOf = (peerId: string) => (peerId === session.selfId ? 'you' : (remotes.get(peerId)?.remote.name ?? 'Someone'));

if (!window.isSecureContext) {
  hud.feed('Multiplayer needs https: open the https:// address (or localhost) to play with others');
}

const session = new Session(
  roomId,
  { name, look },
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
      scores.delete(peerId);
      showScores();
      greeted.delete(peerId);
      hud.setPlayerCount(remotes.size + 1);
    },
    onHello(peerId, hello) {
      const { remote, view } = remoteFor(peerId);
      remote.name = hello.name.slice(0, 20);
      view.setName(remote.name);
      view.setLook(parseLook(hello.look));
      // Later hellos are name or loadout changes, not new arrivals
      if (!greeted.has(peerId)) hud.feed(`${remote.name} joined`);
      if (!greeted.has(peerId)) sfx.joined(); // [fx]
      greeted.add(peerId);
      if (!scores.has(peerId)) scores.set(peerId, 0);
      showScores();
    },
    onState(peerId, data) {
      const state = decodeState(data);
      if (state) remoteFor(peerId).remote.receive(state, performance.now());
    },
    onThrow(peerId, event) {
      const owner = remotes.get(peerId)?.remote.collider ?? null;
      snowballs.throw(new THREE.Vector3(...event.origin), new THREE.Vector3(...event.aim), owner, false);
      sfx.throw({ x: event.origin[0], y: event.origin[1], z: event.origin[2] }); // [fx]
    },
    onHit(peerId, event) {
      if (event.target !== session.selfId) return;
      const result = combat.takeHit(hitDamage(event.damage)); // [abilities] thrower's damage, clamped; 20 from older clients
      if (result === 'ignored') return;
      hud.hurt();
      sfx.hurt(); // [fx]
      player.knockback(new THREE.Vector3(...event.direction), COMBAT.knockbackSpeed, COMBAT.knockbackLift);
      hud.setHealth(combat.health);
      if (result === 'frozen') {
        session.sendFreeze({ by: peerId });
        addFreeze(peerId);
        hud.feed(`${nameOf(peerId)} froze you!`);
        hud.showFrozen(nameOf(peerId));
        sfx.frozen(); // [fx]
      }
    },
    onFreeze(peerId, event) {
      addFreeze(event.by);
      const by = event.by === session.selfId ? 'You' : nameOf(event.by);
      hud.feed(`${by} froze ${nameOf(peerId)}`);
      sfx.otherFrozen(remotes.get(peerId)?.remote.position); // [fx]
    },
  },
);

hud.setHealth(combat.health);
showScores();
const menus = createMenus({
  onPlay(chosenName, loadout) {
    name = chosenName;
    look = lookFromLoadout(loadout);
    // [abilities] per-character max health and run speed; the Snowman gets Pack It On
    const character = getCharacter(loadout.character);
    combat.setCharacter(character.health, character.id === 'snowman');
    player.speedScale = character.speed;
    player.ability = abilityFor(character.id);
    hud.setHealth(combat.health, combat.maxHealth);
    session.sendHello({ name, look });
    showScores();
    sfx.unlock(); // [fx] the Ready click is the user gesture Safari needs before audio can start
    // Called from the Ready click/tap, so pointer lock and fullscreen are allowed
    input.activate();
  },
  onParty: (button) => hud.copyInvite(button),
});

// Lets automated browser tests inspect the multiplayer state; stripped from production builds
// [visualfix] input lets test scripts turn the local player (dev builds only)
if (import.meta.env.DEV) Object.assign(window, { brr: { remotes, player, session, combat, input } });
if (import.meta.env.DEV) Object.assign(window, { brrFx: { sfx, splats, snowballs, input } }); // [fx]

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

const ORBIT_RADIUS = 22;
const ORBIT_SPEED = 0.08;
let orbitAngle = 0;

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

    // Frozen players can still look around, but can't move or throw
    const sampled = input.sample();
    const frame = combat.frozen
      ? { ...sampled, moveX: 0, moveZ: 0, jump: false, crouch: false, dodge: null, fire: false, ability: false } // [abilities] ability
      : sampled;
    if (combat.tick(TICK)) {
      player.respawn(randomSpawn());
      input.yaw = player.yaw;
      input.pitch = 0;
      player.eye(eye);
      hud.setHealth(combat.health);
      hud.hideFrozen();
      sfx.respawn(); // [fx]
    }
    previousEye.copy(eye);
    player.tick(frame, TICK);
    player.eye(eye);
    // [abilities] Bear Ground Slam: hit everyone near the landing point
    if (player.consumeSlam()) {
      for (const { remote } of remotes.values()) {
        const direction = remote.frozen ? null : slamHit(player.position, remote.position);
        if (!direction) continue;
        session.sendHit({ target: remote.id, direction, damage: ABILITY.slam.damage });
        hud.hitConfirmed(++hits);
      }
    }
    sfx.movement(player.events); // [fx]
    footsteps.tickLocal(player.velocity, player.grounded && !player.sliding, arena.isOnIce(player.position), TICK); // [fx]
    footsteps.tickRemotes(remotes.values(), TICK); // [fx]
    if (frame.fire) {
      combat.onFire();
      aimDirection(frame.yaw, frame.pitch);
      snowballs.throw(eye, aim, player.collider, true);
      sfx.throw(); // [fx]
      session.sendThrow({ origin: [eye.x, eye.y, eye.z], aim: [aim.x, aim.y, aim.z] });
    }
    snowballs.tick(TICK, (ball, collider, point, normal) => {
      splatFx(collider, point, normal); // [fx]
      const target = colliderOwners.get(collider.handle);
      if (!ball.mine || !target || remotes.get(target)?.remote.frozen) return;
      const { x, y, z } = ball.velocity;
      session.sendHit({ target, direction: [x, y, z], damage: combat.throwDamage }); // [abilities] damage incl. Snowpack bonus
      hud.hitConfirmed(++hits);
      sfx.hitConfirm(); // [fx]
      account.awardCoins(1, 'snowball-hit'); // [account] +1 coin per hit on another player
    });
    arena.step();

    if (++tickCount % STATE_SEND_INTERVAL === 0) {
      session.sendState(
        encodeState(
          now,
          player.position,
          player.velocity,
          player.yaw,
          player.pitch,
          player.crouching,
          combat.frozen,
          combat.health,
          combat.snowpack.stacks, // [abilities]
        ),
      );
    }
    accumulator -= TICK;
  }

  const alpha = accumulator / TICK;
  hud.setLocked(inputActive || menus.open);
  hud.setVisible(!menus.open);
  if (menus.open) {
    // Slow orbit over the arena behind the start screen and locker
    orbitAngle += ORBIT_SPEED * frameTime;
    camera.position.set(Math.sin(orbitAngle) * ORBIT_RADIUS, 9, Math.cos(orbitAngle) * ORBIT_RADIUS);
    camera.lookAt(0, 1.5, 0);
  } else {
    camera.position.lerpVectors(previousEye, eye, alpha);
    // Look uses the latest mouse input rather than the last tick, so aiming never lags
    camera.rotation.set(input.pitch, input.yaw, 0);
  }
  const now = performance.now();
  for (const { remote, view } of remotes.values()) {
    remote.sample(now);
    view.update(remote);
  }
  sky.update(frameTime);
  sfx.setListener(camera.position, camera.rotation.y); // [fx]
  splats.update(frameTime); // [fx]
  snowballView.sync(snowballs.active, alpha * TICK);
  hud.update(frameTime, Math.hypot(player.velocity.x, player.velocity.z));
  hud.setHealth(combat.health, combat.maxHealth); // [abilities] catches Snowpack expiry; no-op when unchanged
  hud.setPack(combat.snowpack.stacks, combat.snowpack.fraction); // [abilities]
  hud.setAbility(player.ability && ABILITY[player.ability].name, player.abilityCooldown); // [abilities]
  renderer.render(scene, camera);
});
