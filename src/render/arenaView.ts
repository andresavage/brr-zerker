import * as THREE from 'three';
import type { MapData } from '../content/maps/types';

const ICE = 0xbfe6ff;
const JUMP_PAD = 0x4fc3f7;

/** Meshes for a map's level geometry and special zones. */
export function buildArenaView(map: MapData): THREE.Group {
  const group = new THREE.Group();
  const materials = new Map<number, THREE.Material>();
  const material = (color: number) => {
    let m = materials.get(color);
    if (!m) materials.set(color, (m = new THREE.MeshLambertMaterial({ color })));
    return m;
  };

  const box = new THREE.BoxGeometry(1, 1, 1);
  for (const block of map.blocks) {
    const mesh = new THREE.Mesh(box, material(block.color));
    mesh.position.set(...block.pos);
    mesh.scale.set(...block.size);
    if (block.rot) mesh.rotation.set(...block.rot);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  for (const dome of map.domes) {
    const geometry = new THREE.SphereGeometry(dome.radius, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material(dome.color));
    mesh.position.set(...dome.pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const ice = new THREE.MeshPhongMaterial({ color: ICE, shininess: 90, specular: 0xffffff });
  for (const zone of map.ice) {
    const [w, d] = [zone.max[0] - zone.min[0], zone.max[1] - zone.min[1]];
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ice);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(zone.min[0] + w / 2, 0.01, zone.min[1] + d / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const pad = new THREE.MeshLambertMaterial({ color: JUMP_PAD, emissive: 0x0b4f6c });
  for (const jumpPad of map.jumpPads) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(jumpPad.radius, jumpPad.radius, 0.1, 24), pad);
    mesh.position.set(jumpPad.pos[0], jumpPad.pos[1] + 0.05, jumpPad.pos[2]);
    group.add(mesh);
  }

  return group;
}
