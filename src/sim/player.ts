import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import type { SpawnPoint } from '../content/maps/types';
import type { Arena } from './arena';
import { ABILITY, type AbilityKind } from './abilities';
import { MOVE, PLAYER } from './constants';
import type { InputFrame } from './input';
import { accelerate, airAccelerate, applyFriction, wishDirection } from './pmove';

const CAPSULE_HALF_HEIGHT = PLAYER.height / 2 - PLAYER.radius;
const GROUND_NORMAL_Y = 0.7;
const WALL_NORMAL_Y = 0.3;
const SNAP_DISTANCE = 0.3;

const wish = new Vector3();
const dodgeDir = new Vector3();
const normal = new Vector3();

/** A player's body: Quake-style movement on top of Rapier's kinematic character controller. */
export class Player {
  /** Feet position. */
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  readonly collider: RAPIER.Collider;
  yaw = 0;
  pitch = 0;
  grounded = false;
  crouching = false;
  sliding = false;
  eyeHeight: number = PLAYER.eyeHeight;
  /** Character speed multiplier on the ground max speed (SPEC §6). Air strafing is unaffected. */
  speedScale = 1;
  /** The character's active ability (E), if it has one. */
  ability: AbilityKind | null = null;
  abilityCooldown = 0;
  /** Seconds left of a Penguin Belly Slide. */
  bellySlide = 0;
  /** Bear Ground Slam on its way down. */
  slamming = false;
  private slamLanded = false;
  /** [abilityanim] Seconds left of the slam's landing pose, so other players see the impact. */
  slamImpact = 0;
  /** [abilityanim] What the ability key did this tick: used, or refused and why. Null when not pressed. */
  abilityResult: 'used' | 'cooldown' | 'air' | 'ground' | null = null;
  /** [fx] What happened during the last tick(), for sound effects. Cleared at the start of every tick. */
  readonly events = { jumped: false, dodged: false, padLaunched: false, landed: false, landingSpeed: 0 };

  private readonly arena: Arena;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly wallNormal = new Vector3();
  private sinceWallTouch = Infinity;
  private dodgeCooldown = 0;
  private slideTimer = 0;

  constructor(arena: Arena, spawn: SpawnPoint) {
    this.arena = arena;
    this.collider = arena.world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, PLAYER.radius));
    this.controller = arena.world.createCharacterController(0.02);
    this.controller.enableAutostep(0.4, 0.2, false);
    this.controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((50 * Math.PI) / 180);
    this.respawn(spawn);
  }

  respawn(spawn: SpawnPoint) {
    this.position.set(...spawn.pos);
    this.velocity.set(0, 0, 0);
    this.yaw = spawn.yaw;
    this.pitch = 0;
    this.grounded = false;
    this.bellySlide = 0;
    this.slamming = false;
    this.slamLanded = false;
    this.slamImpact = 0; // [abilityanim]
    this.syncCollider();
  }

  /** [abilityanim] Sent to other players as the slam flag: diving, or the landing pose just after. */
  get slamShown() {
    return this.slamming || this.slamImpact > 0;
  }

  /** True once after a Ground Slam lands; the caller deals the area damage. */
  consumeSlam(): boolean {
    const landed = this.slamLanded;
    this.slamLanded = false;
    return landed;
  }

  /** Push from a hit. Clears grounded so this tick's ground friction doesn't swallow the push. */
  knockback(direction: Vector3, speed: number, lift: number) {
    const length = Math.hypot(direction.x, direction.z) || 1;
    this.velocity.x += (direction.x / length) * speed;
    this.velocity.z += (direction.z / length) * speed;
    this.velocity.y = Math.max(this.velocity.y, lift);
    this.grounded = false;
  }

  eye(out: Vector3): Vector3 {
    return out.set(this.position.x, this.position.y + this.eyeHeight, this.position.z);
  }

  tick(input: InputFrame, dt: number) {
    const velocity = this.velocity;
    const events = this.events; // [fx]
    events.jumped = events.dodged = events.padLaunched = events.landed = false; // [fx]
    this.yaw = input.yaw;
    this.pitch = input.pitch;
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.slideTimer = Math.max(0, this.slideTimer - dt);
    this.sinceWallTouch += dt;
    this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    this.bellySlide = Math.max(0, this.bellySlide - dt);
    this.slamImpact = Math.max(0, this.slamImpact - dt); // [abilityanim]
    this.abilityResult = null; // [abilityanim]

    const strength = wishDirection(input.moveX, input.moveZ, this.yaw, wish);
    if (input.ability) this.tryAbility(strength);
    const horizontalSpeed = Math.hypot(velocity.x, velocity.z);
    if (input.crouch && !this.crouching && this.grounded && horizontalSpeed > MOVE.slideMinSpeed) {
      this.slideTimer = MOVE.slideTime;
    }
    this.crouching = input.crouch || this.bellySlide > 0;
    if (!this.crouching) this.slideTimer = 0;
    this.sliding = this.slideTimer > 0;

    // Leaving the ground this tick skips friction, which is what lets bunny hopping keep its speed
    let leftGround = false;
    if (this.grounded && input.jump) {
      velocity.y = MOVE.jumpSpeed;
      leftGround = true;
      events.jumped = true; // [fx]
    }
    if (input.dodge && this.tryDodge(input.dodge)) leftGround = true;
    const pad = this.arena.jumpPadAt(this.position);
    if (pad) {
      velocity.set(...pad.launch);
      leftGround = true;
      events.padLaunched = true; // [fx]
    }

    if (this.grounded && !leftGround) {
      const onIce = this.arena.isOnIce(this.position);
      const slideFriction = this.bellySlide > 0 ? ABILITY.slide.friction : MOVE.slideFriction;
      applyFriction(velocity, this.sliding ? slideFriction : onIce ? MOVE.iceFriction : MOVE.friction, dt);
      if (!this.sliding) {
        const maxSpeed = (this.crouching ? MOVE.crouchSpeed : MOVE.runSpeed) * this.speedScale;
        accelerate(velocity, wish, maxSpeed * strength, onIce ? MOVE.iceAccel : MOVE.groundAccel, dt);
      }
    } else {
      airAccelerate(velocity, wish, MOVE.runSpeed * strength, dt);
    }
    velocity.y -= MOVE.gravity * dt;

    const wasAirborne = !this.grounded; // [fx]
    const fallSpeed = -velocity.y; // [fx]
    this.move(dt, leftGround);
    if (this.slamming && this.grounded) {
      this.slamming = false;
      this.slamLanded = true;
      this.slamImpact = ABILITY.slam.impactTime; // [abilityanim]
    }
    if (wasAirborne && this.grounded) events.landed = true; // [fx]
    if (events.landed) events.landingSpeed = Math.max(0, fallSpeed); // [fx]

    const targetEye = this.crouching ? PLAYER.crouchEyeHeight : PLAYER.eyeHeight;
    const eyeStep = PLAYER.eyeSpeed * dt;
    this.eyeHeight += Math.max(-eyeStep, Math.min(eyeStep, targetEye - this.eyeHeight));

    if (this.position.y < this.arena.map.killY) this.respawn(this.arena.map.spawns[0]);
  }

  private tryAbility(strength: number) {
    if (!this.ability) return;
    // [abilityanim] the HUD explains a refused press
    if (this.abilityCooldown > 0) return void (this.abilityResult = 'cooldown');
    if (this.ability === 'slide' ? !this.grounded : this.grounded) return void (this.abilityResult = this.grounded ? 'ground' : 'air');
    this.abilityResult = 'used';
    if (this.ability === 'slide') {
      // Slide where the player is steering, or straight ahead
      if (strength === 0) wish.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const speed = Math.max(ABILITY.slide.speed, wish.x * this.velocity.x + wish.z * this.velocity.z);
      this.velocity.x = wish.x * speed;
      this.velocity.z = wish.z * speed;
      this.bellySlide = ABILITY.slide.time;
      this.slideTimer = ABILITY.slide.time;
      this.abilityCooldown = ABILITY.slide.cooldown;
    } else {
      this.velocity.x *= 0.3;
      this.velocity.z *= 0.3;
      this.velocity.y = Math.min(this.velocity.y, -ABILITY.slam.speed);
      this.slamming = true;
      this.abilityCooldown = ABILITY.slam.cooldown;
    }
  }

  /** UT-style dodge: a burst in the given local direction, from the ground or off a wall touched just before. */
  private tryDodge(local: { x: number; z: number }): boolean {
    if (this.dodgeCooldown > 0) return false;
    if (wishDirection(local.x, local.z, this.yaw, dodgeDir) === 0) return false;
    const wallDodge =
      !this.grounded && this.sinceWallTouch < MOVE.wallDodgeWindow && dodgeDir.dot(this.wallNormal) > 0.3;
    if (!this.grounded && !wallDodge) return false;

    // Never slow down a player already moving faster in the dodge direction
    const speed = Math.max(MOVE.dodgeSpeed, dodgeDir.x * this.velocity.x + dodgeDir.z * this.velocity.z);
    this.velocity.x = dodgeDir.x * speed;
    this.velocity.z = dodgeDir.z * speed;
    this.velocity.y = Math.max(this.velocity.y, MOVE.dodgeUpSpeed);
    this.dodgeCooldown = MOVE.dodgeCooldown;
    this.events.dodged = true; // [fx]
    return true;
  }

  private move(dt: number, leftGround: boolean) {
    const velocity = this.velocity;
    const wasGrounded = this.grounded;
    const desired = { x: velocity.x * dt, y: velocity.y * dt, z: velocity.z * dt };
    this.controller.computeColliderMovement(this.collider, desired);
    const moved = this.controller.computedMovement();
    this.position.x += moved.x;
    this.position.y += moved.y;
    this.position.z += moved.z;
    this.syncCollider();

    // Drop the part of the velocity that pushed into what we hit, so running along a wall keeps its speed
    // (Quake's PM_ClipVelocity). Wall hits that didn't block us, like stepping up a ledge, are ignored.
    const blockedHorizontally = Math.hypot(moved.x, moved.z) < Math.hypot(desired.x, desired.z) * 0.95;
    for (let i = 0; i < this.controller.numComputedCollisions(); i++) {
      const hit = this.controller.computedCollision(i);
      if (!hit) continue;
      normal.set(hit.normal1.x, hit.normal1.y, hit.normal1.z);
      if (normal.y > GROUND_NORMAL_Y) {
        if (velocity.y < 0) velocity.y = 0;
        continue;
      }
      if (Math.abs(normal.y) < WALL_NORMAL_Y) {
        this.wallNormal.copy(normal);
        this.sinceWallTouch = 0;
        if (!blockedHorizontally) continue;
      }
      const into = velocity.dot(normal);
      if (into < 0) velocity.addScaledVector(normal, -into);
    }

    // Rapier still reports ground contact right after a push upward; moving up always counts as airborne
    this.grounded = !leftGround && velocity.y <= 0 && this.controller.computedGrounded();
    if (wasGrounded && !leftGround && !this.grounded && velocity.y <= 0) this.snapToGround();
    if (this.grounded && velocity.y < 0) velocity.y = 0;
  }

  /** Keep contact when running down ramps. Rapier's built-in snap let a resting player sink into the floor. */
  private snapToGround() {
    this.controller.computeColliderMovement(this.collider, { x: 0, y: -SNAP_DISTANCE, z: 0 });
    if (!this.controller.computedGrounded()) return;
    this.position.y += this.controller.computedMovement().y;
    this.syncCollider();
    this.grounded = true;
  }

  private syncCollider() {
    this.collider.setTranslation({ x: this.position.x, y: this.position.y + PLAYER.height / 2, z: this.position.z });
  }
}
