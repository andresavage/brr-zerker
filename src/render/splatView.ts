import * as THREE from 'three';

const MAX_CHUNKS = 400;
const CHUNK_RADIUS = 0.055;
const CHUNK_GRAVITY = 14;
const CHUNK_LIFE = 0.5;

const MAX_DECALS = 48;
const DECAL_RADIUS = 0.42;
const DECAL_LIFE = 5;
/** Decals pop to full size this fast, then shrink away over their last FADE seconds. */
const DECAL_GROW = 0.07;
const DECAL_FADE = 1.2;
/** Lifted off the surface so it doesn't z-fight. */
const DECAL_LIFT = 0.015;

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD_Z = new THREE.Vector3(0, 0, 1);

// Scratch objects, so bursts and per-frame updates don't allocate
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const spin = new THREE.Quaternion();
const euler = new THREE.Euler();
const random = new THREE.Vector3();

/**
 * Snowball impact effects: bursts of snow chunks that fly out, fall and shrink away, and short-lived splat
 * marks on walls and floors. Each is one instanced mesh with fixed-size pools; new effects reuse the oldest slots.
 */
export class SplatView {
  private readonly chunks: THREE.InstancedMesh;
  private readonly decals: THREE.InstancedMesh;

  // Chunk state as flat arrays: position, velocity, rotation, and age/life/size/floor height
  private readonly chunkPos = new Float32Array(MAX_CHUNKS * 3);
  private readonly chunkVel = new Float32Array(MAX_CHUNKS * 3);
  private readonly chunkRot = new Float32Array(MAX_CHUNKS * 4);
  private readonly chunkAge = new Float32Array(MAX_CHUNKS);
  /** 0 marks a free slot. */
  private readonly chunkLife = new Float32Array(MAX_CHUNKS);
  private readonly chunkSize = new Float32Array(MAX_CHUNKS);
  private readonly chunkFloor = new Float32Array(MAX_CHUNKS);
  private nextChunk = 0;
  private liveChunks = 0;

  private readonly decalPos = new Float32Array(MAX_DECALS * 3);
  private readonly decalRot = new Float32Array(MAX_DECALS * 4);
  private readonly decalAge = new Float32Array(MAX_DECALS);
  private readonly decalLife = new Float32Array(MAX_DECALS);
  private readonly decalSize = new Float32Array(MAX_DECALS);
  private nextDecal = 0;
  private liveDecals = 0;

  constructor(scene: THREE.Scene) {
    this.chunks = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(CHUNK_RADIUS, 0),
      // Emissive lift keeps chunks reading as bright snow rather than grey rocks on their shaded side
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a96a6 }),
      MAX_CHUNKS,
    );
    this.decals = new THREE.InstancedMesh(
      splatGeometry(),
      new THREE.MeshLambertMaterial({
        color: 0xffffff,
        emissive: 0x55606c,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      MAX_DECALS,
    );
    for (const mesh of [this.chunks, this.decals]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
  }

  /** A snowball hit a wall or the floor: snow flies off the surface and leaves a splat mark. */
  impact(point: THREE.Vector3, normal: THREE.Vector3) {
    this.burst(point, normal, 12, 3.2, 1.6, 1, normal.y > 0.7 ? point.y : -Infinity);
    this.decal(point, normal);
  }

  /** A snowball hit a player: a rounder puff of snow, no mark. */
  puff(point: THREE.Vector3, normal: THREE.Vector3) {
    this.burst(point, normal, 16, 1.8, 2.6, 1.1, -Infinity);
  }

  /** Advance and draw. Call once per rendered frame. */
  update(dt: number) {
    if (this.liveChunks > 0) this.updateChunks(dt);
    if (this.liveDecals > 0) this.updateDecals(dt);
  }

  private burst(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    count: number,
    speed: number,
    spread: number,
    size: number,
    floor: number,
  ) {
    for (let n = 0; n < count; n++) {
      const i = this.nextChunk;
      this.nextChunk = (i + 1) % MAX_CHUNKS;
      if (this.chunkLife[i] === 0) this.liveChunks++;
      randomUnit(random);
      const outward = speed * (0.4 + Math.random() * 0.6);
      this.chunkPos[i * 3] = point.x + normal.x * 0.06;
      this.chunkPos[i * 3 + 1] = point.y + normal.y * 0.06;
      this.chunkPos[i * 3 + 2] = point.z + normal.z * 0.06;
      this.chunkVel[i * 3] = normal.x * outward + random.x * spread;
      this.chunkVel[i * 3 + 1] = normal.y * outward + random.y * spread + 1.6;
      this.chunkVel[i * 3 + 2] = normal.z * outward + random.z * spread;
      quaternion.setFromEuler(euler.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3));
      quaternion.toArray(this.chunkRot, i * 4);
      this.chunkAge[i] = 0;
      this.chunkLife[i] = CHUNK_LIFE * (0.7 + Math.random() * 0.6);
      this.chunkSize[i] = size * (0.55 + Math.random() * 0.9);
      this.chunkFloor[i] = floor;
    }
  }

  private decal(point: THREE.Vector3, normal: THREE.Vector3) {
    const i = this.nextDecal;
    this.nextDecal = (i + 1) % MAX_DECALS;
    if (this.decalLife[i] === 0) this.liveDecals++;
    this.decalPos[i * 3] = point.x + normal.x * DECAL_LIFT;
    this.decalPos[i * 3 + 1] = point.y + normal.y * DECAL_LIFT;
    this.decalPos[i * 3 + 2] = point.z + normal.z * DECAL_LIFT;
    // Face the surface normal, at a random spin so repeated splats don't look stamped
    quaternion.setFromUnitVectors(FORWARD_Z, normal);
    spin.setFromAxisAngle(FORWARD_Z, Math.random() * Math.PI * 2);
    quaternion.multiply(spin).toArray(this.decalRot, i * 4);
    this.decalAge[i] = 0;
    this.decalLife[i] = DECAL_LIFE;
    this.decalSize[i] = DECAL_RADIUS * (0.75 + Math.random() * 0.5);
  }

  private updateChunks(dt: number) {
    const pos = this.chunkPos;
    const vel = this.chunkVel;
    let drawn = 0;
    for (let i = 0; i < MAX_CHUNKS; i++) {
      const life = this.chunkLife[i];
      if (life === 0) continue;
      const age = (this.chunkAge[i] += dt);
      if (age >= life) {
        this.chunkLife[i] = 0;
        this.liveChunks--;
        continue;
      }
      const t = age / life;
      const s = this.chunkSize[i] * (1 - t * t);
      vel[i * 3 + 1] -= CHUNK_GRAVITY * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      // Settle on the floor they were thrown from, rather than sinking through it
      const floor = this.chunkFloor[i] + CHUNK_RADIUS * s;
      if (pos[i * 3 + 1] < floor) {
        pos[i * 3 + 1] = floor;
        vel[i * 3] *= 0.5;
        vel[i * 3 + 1] *= -0.25;
        vel[i * 3 + 2] *= 0.5;
      }
      position.fromArray(pos, i * 3);
      quaternion.fromArray(this.chunkRot, i * 4);
      scale.setScalar(s);
      this.chunks.setMatrixAt(drawn++, matrix.compose(position, quaternion, scale));
    }
    this.chunks.count = drawn;
    this.chunks.instanceMatrix.needsUpdate = true;
  }

  private updateDecals(dt: number) {
    let drawn = 0;
    for (let i = 0; i < MAX_DECALS; i++) {
      const life = this.decalLife[i];
      if (life === 0) continue;
      const age = (this.decalAge[i] += dt);
      if (age >= life) {
        this.decalLife[i] = 0;
        this.liveDecals--;
        continue;
      }
      const grow = Math.min(1, age / DECAL_GROW);
      const fade = Math.min(1, (life - age) / DECAL_FADE);
      const s = this.decalSize[i] * (0.4 + 0.6 * grow) * fade;
      position.fromArray(this.decalPos, i * 3);
      quaternion.fromArray(this.decalRot, i * 4);
      scale.set(s, s, 1);
      this.decals.setMatrixAt(drawn++, matrix.compose(position, quaternion, scale));
    }
    this.decals.count = drawn;
    this.decals.instanceMatrix.needsUpdate = true;
  }
}

/** A random direction, biased upward a little so bursts read as snow kicked up. */
function randomUnit(out: THREE.Vector3) {
  out.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
  if (out.lengthSq() < 1e-4) out.copy(UP);
  return out.normalize();
}

/** A flat, lumpy disc in the XY plane facing +Z, with a few droplets around it. */
function splatGeometry(): THREE.BufferGeometry {
  const segments = 14;
  const positions: number[] = [];
  const ring: [number, number][] = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const r = 0.7 + 0.3 * Math.abs(Math.sin(angle * 3.3 + 1)) + (i % 3 === 0 ? 0.15 : 0);
    ring.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  for (let i = 0; i < segments; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % segments];
    positions.push(0, 0, 0, ax, ay, 0, bx, by, 0);
  }
  // Droplets: small triangles just outside the rim
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    const r = 1.25 + (i % 2) * 0.2;
    const cx = Math.cos(angle) * r;
    const cy = Math.sin(angle) * r;
    const d = 0.12;
    positions.push(cx, cy + d, 0, cx - d, cy - d, 0, cx + d, cy - d, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
