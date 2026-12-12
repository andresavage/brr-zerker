import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
