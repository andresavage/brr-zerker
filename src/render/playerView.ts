import * as THREE from 'three';
import { buildCharacter, disposeCharacter, type Look } from './characters';
import { packScale } from '../sim/snowpack'; // [abilities]

/** What the view needs from a player each frame; `RemotePlayer` provides it. */
export interface PlayerPose {
  readonly visible: boolean;
  readonly position: THREE.Vector3;
  readonly yaw: number;
  readonly crouching: boolean;
  /** Frozen players are hidden until they respawn. */
  readonly frozen: boolean;
  /** [abilities] Snowman Snowpack stacks: the whole player grows with each one. */
  readonly stacks?: number;
}

/** Horizontal speed at which the walk animation reaches full strength, in m/s. */
const FULL_WALK_SPEED = 6;
/** Position jumps bigger than this in one frame are respawns or teleports, not movement. */
const TELEPORT_DISTANCE = 3;
const CROUCH_SCALE = 0.65;
const LABEL_GAP = 0.45;
/** One walk cycle per this many meters, with a hop per footfall. */
const GAIT = { stride: 1.1, bounce: 0.07, roll: 0.06, lean: 0.1 };

const sameLook = (a: Look, b: Look) =>
  a.character === b.character && a.skin === b.skin && a.hat === b.hat && a.neck === b.neck;

/** Another player's character, wearing their loadout, with a name tag and idle/walk animation. */
export class PlayerView {
  readonly group = new THREE.Group();
  /** Yaw and crouch squash. */
  private readonly body = new THREE.Group();
  private readonly label: THREE.Sprite;
  private look: Look;
  private model!: THREE.Group;
  private height = 1.8;

  private readonly lastPosition = new THREE.Vector3();
  private hasLastPosition = false;
  private lastTime = -1;
  private speed = 0;
  private phase = 0;
  private crouch = 1;
  /** Offsets the idle bob so players standing together don't breathe in sync. */
  private readonly idleOffset = Math.random() * 10;
  private growth = 1; // [abilities]

  constructor(name: string, look: Look) {
    this.look = look;
    this.group.add(this.body);

    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
    this.label.scale.set(2, 0.5, 1);
    this.group.add(this.label);
    this.setName(name);
    this.buildModel();
  }

  /** Swaps the model when the player changes character, skin or cosmetics. */
  setLook(look: Look) {
    if (sameLook(look, this.look)) return;
    this.look = look;
    this.body.remove(this.model);
    disposeCharacter(this.model);
    this.buildModel();
  }

  setName(name: string) {
    const canvas = document.createElement('canvas');
    // Drawn at 2x so the tag stays crisp up close
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.font = 'bold 60px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(16, 36, 56, 0.85)';
    ctx.strokeText(name, 256, 64, 496);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, 256, 64, 496);
    const material = this.label.material;
    material.map?.dispose();
    material.map = new THREE.CanvasTexture(canvas);
    material.needsUpdate = true;
  }

  update(pose: PlayerPose) {
    this.group.visible = pose.visible && !pose.frozen;
    this.group.position.copy(pose.position);
    this.body.rotation.y = pose.yaw;

    const now = performance.now() / 1000;
    const dt = this.lastTime < 0 ? 0 : Math.min(now - this.lastTime, 0.1);
    this.lastTime = now;

    // Walk speed from how far the smoothed position moved since the last frame
    let distance = 0;
    if (this.hasLastPosition) {
      distance = Math.hypot(pose.position.x - this.lastPosition.x, pose.position.z - this.lastPosition.z);
      if (distance > TELEPORT_DISTANCE) distance = 0;
    }
    this.lastPosition.copy(pose.position);
    this.hasLastPosition = pose.visible;
    if (dt > 0) this.speed = THREE.MathUtils.damp(this.speed, distance / dt, 10, dt);

    this.phase = (this.phase + (distance / GAIT.stride) * Math.PI * 2) % (Math.PI * 2);
    const walk = Math.min(this.speed / FULL_WALK_SPEED, 1);
    const idle = Math.sin((now + this.idleOffset) * 2.2) * (1 - walk);

    this.crouch = THREE.MathUtils.damp(this.crouch, pose.crouching ? CROUCH_SCALE : 1, 18, dt || 1);
    this.body.scale.y = this.crouch;
    this.label.position.y = this.height * this.crouch + LABEL_GAP;

    const model = this.model;
    // Two hops per cycle, one per footfall
    model.position.y = Math.abs(Math.cos(this.phase)) * GAIT.bounce * walk;
    model.rotation.z = Math.sin(this.phase) * GAIT.roll * walk;
    model.rotation.x = -GAIT.lean * walk;
    model.scale.set(1 - idle * 0.012, 1 + idle * 0.02, 1 - idle * 0.012);

    // [abilities] Snowpack growth, eased; scales about the feet, name tag included
    this.growth = THREE.MathUtils.damp(this.growth, packScale(pose.stacks ?? 0), 8, dt || 1);
    this.group.scale.setScalar(this.growth);
  }

  private buildModel() {
    this.model = buildCharacter(this.look);
    this.body.add(this.model);
    this.height = new THREE.Box3().setFromObject(this.model).max.y || 1.8;
    this.label.position.y = this.height * this.crouch + LABEL_GAP;
  }
}
