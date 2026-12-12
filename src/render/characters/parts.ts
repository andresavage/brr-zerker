import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type Vec3 = [number, number, number];

const flat = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

/** Shared by every character model, so many players cost no extra materials. */
export const MAT = {
  snow: flat(0xf6faff),
  fur: flat(0xf7f0de),
  furLight: flat(0xfffbf2),
  furShade: flat(0xdccfb4),
  black: flat(0x1f252d),
  coal: flat(0x202020),
  white: flat(0xffffff),
  orange: flat(0xffa21f),
  carrot: flat(0xff7a1a),
  stick: flat(0x6b4426),
};

/** Unit shapes, scaled per part. Low segment counts plus flat shading give the faceted low-poly look. */
export const GEO = {
  sphere: new THREE.SphereGeometry(1, 14, 10),
  ball: new THREE.SphereGeometry(1, 8, 6),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.3, 6, 16),
};

const scarfMaterials = new Map<number, THREE.MeshLambertMaterial>();

/** One material per player color, shared by everyone with that color. */
export function scarfMaterial(color: number) {
  let material = scarfMaterials.get(color);
  if (!material) scarfMaterials.set(color, (material = flat(color)));
  return material;
}

export function part(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: Vec3,
  scale: number | Vec3,
  rotation: Vec3 = [0, 0, 0],
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Mirrors a part across the model's center line: call with x for the right side, gets -x on the left. */
export function pair(build: (side: 1 | -1) => void) {
  build(1);
  build(-1);
}

export interface Swing {
  /** Axis the pivot rotates around as the character walks. */
  axis: 'x' | 'z';
  /** Peak angle in radians; opposite signs make limbs alternate. */
  amount: number;
}

/** A pivot (hip or shoulder) for a limb that swings while walking. Build the limb's meshes inside it. */
export function limb(parent: THREE.Object3D, pivot: Vec3, swing: Swing) {
  const group = new THREE.Group();
  group.position.set(...pivot);
  group.userData.swing = swing;
  parent.add(group);
  return group;
}

/**
 * Neck scarf in the player's color: a ring plus a hanging tail on the chest, so team color reads from the front,
 * side and back.
 */
export function scarf(parent: THREE.Object3D, color: number, y: number, radius: number, tailLength: number) {
  const material = scarfMaterial(color);
  const tube = radius * 0.3;
  part(parent, GEO.torus, material, [0, y, 0], [radius, radius, radius * 1.25], [Math.PI / 2, 0, 0]);
  const knotX = radius * 0.45;
  const knotZ = -radius * 0.85;
  part(parent, GEO.ball, material, [knotX, y - tube * 0.2, knotZ - tube * 0.4], [tube * 1.3, tube * 1.2, tube]);
  part(
    parent,
    GEO.box,
    material,
    [knotX + tailLength * 0.12, y - tailLength / 2, knotZ - tube * 0.5],
    [tube * 2.2, tailLength, tube * 0.6],
    [-0.12, 0, 0.18],
  );
}

/**
 * Merges the meshes that share a material within each group (the body, each limb) into one mesh, so a character
 * costs ~6-12 draw calls instead of ~20-25. The merged geometry belongs to this model: free it with `disposeModel`.
 */
export function mergeByMaterial(root: THREE.Object3D) {
  const containers: THREE.Object3D[] = [];
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) containers.push(object);
  });
  for (const container of containers) {
    const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
    for (const child of container.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const list = byMaterial.get(child.material) ?? [];
      list.push(child);
      byMaterial.set(child.material, list);
    }
    for (const [material, meshes] of byMaterial) {
      if (meshes.length < 2) continue;
      const geometries = meshes.map((mesh) => {
        mesh.updateMatrix();
        return mesh.geometry.clone().applyMatrix4(mesh.matrix);
      });
      const merged = new THREE.Mesh(mergeGeometries(geometries), material);
      for (const geometry of geometries) geometry.dispose();
      merged.castShadow = true;
      merged.userData.ownsGeometry = true;
      container.remove(...meshes);
      container.add(merged);
    }
  }
}

/** Frees the geometry `mergeByMaterial` created. Shared unit shapes and materials are kept. */
export function disposeModel(root: THREE.Object3D) {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && object.userData.ownsGeometry) object.geometry.dispose();
  });
}

// ---- Rugged-look helpers: skin colours, shaggy fur, scowls ----
// These models are drawn facing +Z inside a rig() that turns them to face -Z like the rest.

/** The group a rugged model is drawn in: designed facing +Z, turned around and scaled to game size. */
export function rig(model: THREE.Group, scale: number) {
  const group = new THREE.Group();
  group.rotation.y = Math.PI;
  group.scale.setScalar(scale);
  model.add(group);
  return group;
}

const tints = new Map<string, THREE.MeshLambertMaterial>();

/** Flat material for a skin colour ('#rrggbb'), shared by every model that uses it. */
export function tint(color: string, doubleSided = false) {
  const key = `${color}|${doubleSided}`;
  let material = tints.get(key);
  if (!material) {
    material = flat(new THREE.Color(color).getHex());
    if (doubleSided) material.side = THREE.DoubleSide;
    tints.set(key, material);
  }
  return material;
}

/** Seeded random, so fur comes out the same on every client. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Unit sphere with lumps pushed in and out. Matching corners move together so there are no cracks. */
function lumpy(detail: number, amount: number, seed: number) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const position = geometry.attributes.position;
  const rand = rng(seed);
  const pushed = new Map<string, number>();
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let k = pushed.get(key);
    if (k === undefined) pushed.set(key, (k = 1 + (rand() - 0.5) * 2 * amount));
    position.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  // Indexed like the other shapes, so mergeByMaterial can combine them
  const indexed = mergeVertices(geometry);
  geometry.dispose();
  indexed.computeVertexNormals();
  return indexed;
}

/** Shared lumpy shapes: shaggy fur clumps, plus smoother lumps for packed snow and coal. */
export const LUMPS = {
  fur: [1, 2, 3, 4, 5].map((seed) => lumpy(0, 0.35, seed)),
  snow: [6, 7, 8].map((seed) => lumpy(2, 0.05, seed)),
  coal: lumpy(0, 0.2, 9),
};

/** More shared unit shapes for the rugged models. */
export const SHAPES = {
  /** Thin ring for straps, belts and cords. */
  strap: new THREE.TorusGeometry(1, 0.08, 6, 28),
  /** Top half of a sphere: caps, helmets, hair. */
  dome: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  /** Coat body, flaring towards the hem. */
  coat: new THREE.CylinderGeometry(0.68, 1, 1, 20),
  /** Open half-cylinder hanging down the back. */
  cape: new THREE.CylinderGeometry(1, 1.26, 1, 18, 1, true, Math.PI / 2, Math.PI),
};

export interface FurRing {
  y: number;
  radius: number;
  count: number;
  size: number;
  material: THREE.Material;
  seed: number;
  /** Fraction of a full circle, centred on the back. Default: full ring. */
  arc?: number;
  squash?: number;
}

/** A ring of shaggy fur clumps: collars, cuffs, hems, pelts. */
export function furRing(parent: THREE.Object3D, o: FurRing) {
  const rand = rng(o.seed);
  const arc = (o.arc ?? 1) * Math.PI * 2;
  for (let i = 0; i < o.count; i++) {
    // Angle 0 is the front (+Z in the rig), π the back
    const a = o.arc ? Math.PI + (i / Math.max(1, o.count - 1) - 0.5) * arc : (i / o.count) * arc;
    const r = o.radius * (0.94 + rand() * 0.12);
    const s = o.size * (0.8 + rand() * 0.45);
    part(
      parent,
      LUMPS.fur[i % LUMPS.fur.length],
      o.material,
      [Math.sin(a) * r, o.y + (rand() - 0.5) * o.size * 0.6, Math.cos(a) * r],
      [s, s * (o.squash ?? 1), s],
      [rand() * 3, rand() * 3, rand() * 3],
    );
  }
}

/** Two eyes under heavy, angled brows: inner ends low, for a scowl. `z` is the front of the eyes (rig frame). */
export function sternEyes(
  parent: THREE.Object3D,
  o: { y: number; z: number; spread: number; r: number; brow: THREE.Material; whites?: boolean },
) {
  pair((side) => {
    const x = side * o.spread;
    if (o.whites) part(parent, GEO.ball, MAT.white, [x, o.y, o.z - o.r * 0.6], o.r * 1.7);
    part(parent, GEO.ball, MAT.coal, [x, o.y, o.z], o.r);
    part(parent, GEO.box, o.brow, [x, o.y + o.r * 2.1, o.z + o.r * 0.2], [o.r * 4.2, o.r * 1.1, o.r * 1.4], [0, 0, side * 0.38]);
  });
}

/** Where a hat or chest item attaches, in the rig frame: centre point and the width to scale to. */
export interface Anchor {
  pos: Vec3;
  w: number;
}

/** A finished model plus the rig and attach points that wearables need. */
export interface Built {
  model: THREE.Group;
  rig: THREE.Group;
  head: Anchor;
  chest: Anchor;
}

/**
 * The player-colour scarf for a rugged model, in the rig frame (front is +Z): a ring fitted to the neck's
 * width and depth, a knot, and a tail hanging down the chest.
 */
export function rigScarf(rig: THREE.Object3D, color: number, y: number, rx: number, rz: number, tail: number) {
  const material = scarfMaterial(color);
  const tube = Math.min(rx, rz) * 0.28;
  part(rig, GEO.torus, material, [0, y, 0], [rx, rz, tube / 0.3], [Math.PI / 2, 0, 0]);
  const knotX = rx * 0.45;
  const knotZ = rz * 0.88;
  part(rig, GEO.ball, material, [knotX, y - tube * 0.2, knotZ + tube * 0.4], [tube * 1.3, tube * 1.2, tube]);
  part(rig, GEO.box, material, [knotX + tail * 0.12, y - tail / 2, knotZ + tube * 0.5], [tube * 2.2, tail, tube * 0.6], [0.12, 0, 0.18]);
}
