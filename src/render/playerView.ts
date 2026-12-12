import * as THREE from 'three';
import { CHARACTERS, type CharacterKind, createCharacterModel, disposeModel } from './characters';
import type { Swing } from './characters/parts';
import type { Outfit } from '../content/cosmetics';

/** What the view needs from a player each frame; `RemotePlayer` provides it. */
export interface PlayerPose {
  readonly visible: boolean;
  readonly position: THREE.Vector3;
  readonly yaw: number;
  readonly crouching: boolean;
  /** Frozen players are hidden until they respawn. */
  readonly frozen: boolean;
}

/** Horizontal speed at which the walk animation reaches full strength, in m/s. */
const FULL_WALK_SPEED = 6;
/** Position jumps bigger than this in one frame are respawns or teleports, not movement. */
const TELEPORT_DISTANCE = 3;
const CROUCH_SCALE = 0.65;
const LABEL_GAP = 0.45;

/** Another player's character model, with a scarf in their color, a name tag, and idle/walk animation. */
export class PlayerView {
  readonly group = new THREE.Group();
  /** Yaw and crouch squash. */
  private readonly body = new THREE.Group();
  private readonly label: THREE.Sprite;
  private readonly color: number;
  private kind: CharacterKind;
  private outfit: Outfit | undefined;
  private model!: THREE.Group;
  private limbs: { pivot: THREE.Object3D; swing: Swing }[] = [];

  private readonly lastPosition = new THREE.Vector3();
  private hasLastPosition = false;
  private lastTime = -1;
  private speed = 0;
  private phase = 0;
  private crouch = 1;
  /** Offsets the idle bob so players standing together don't breathe in sync. */
  private readonly idleOffset = Math.random() * 10;

  constructor(name: string, color: number, kind: CharacterKind, outfit?: Outfit) {
    this.color = color;
    this.kind = kind;
    this.outfit = outfit;
    this.group.add(this.body);

    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
    this.label.scale.set(2, 0.5, 1);
    this.group.add(this.label);
    this.setName(name);
    this.buildModel();
  }

  get character() {
    return this.kind;
  }

  /** Swaps the character model or outfit, keeping the name tag. */
  setCharacter(kind: CharacterKind, outfit?: Outfit) {
    if (kind === this.kind && JSON.stringify(outfit) === JSON.stringify(this.outfit)) return;
    this.kind = kind;
    this.outfit = outfit;
    this.body.remove(this.model);
    disposeModel(this.model);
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

    const { gait } = CHARACTERS[this.kind];
    this.phase = (this.phase + (distance / gait.stride) * Math.PI * 2) % (Math.PI * 2);
    const walk = Math.min(this.speed / FULL_WALK_SPEED, 1);
    const step = Math.sin(this.phase);
    const idle = Math.sin((now + this.idleOffset) * 2.2) * (1 - walk);

    this.crouch = THREE.MathUtils.damp(this.crouch, pose.crouching ? CROUCH_SCALE : 1, 18, dt || 1);
    this.body.scale.y = this.crouch;
    this.label.position.y = CHARACTERS[this.kind].height * this.crouch + LABEL_GAP;

    const model = this.model;
    // Two hops per cycle, one per footfall
    model.position.y = Math.abs(Math.cos(this.phase)) * gait.bounce * walk;
    model.rotation.z = step * gait.roll * walk;
    model.rotation.x = -gait.lean * walk;
    model.scale.set(1 - idle * 0.012, 1 + idle * 0.02, 1 - idle * 0.012);
    for (const { pivot, swing } of this.limbs) {
      pivot.rotation[swing.axis] = step * swing.amount * walk + idle * 0.04 * Math.sign(swing.amount);
    }
  }

  private buildModel() {
    this.model = createCharacterModel(this.kind, this.color, this.outfit);
    this.body.add(this.model);
    this.limbs = [];
    this.model.traverse((object) => {
      const swing = object.userData.swing as Swing | undefined;
      if (swing) this.limbs.push({ pivot: object, swing });
    });
    this.label.position.y = CHARACTERS[this.kind].height * this.crouch + LABEL_GAP;
  }
}
