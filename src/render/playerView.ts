import * as THREE from 'three';
import type { RemotePlayer } from '../net/remotePlayer';

const SNOW = new THREE.MeshLambertMaterial({ color: 0xffffff });
const COAL = new THREE.MeshLambertMaterial({ color: 0x222222 });
const CARROT = new THREE.MeshLambertMaterial({ color: 0xff8a1f });

/** Placeholder snowman body for other players, with a scarf in their color and a name tag. */
export class PlayerView {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly label: THREE.Sprite;

  constructor(name: string, color: number) {
    const part = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number, z = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(0, y, z);
      mesh.castShadow = true;
      this.body.add(mesh);
      return mesh;
    };
    part(new THREE.SphereGeometry(0.5, 16, 12), SNOW, 0.5);
    part(new THREE.SphereGeometry(0.38, 16, 12), SNOW, 1.15);
    part(new THREE.SphereGeometry(0.27, 16, 12), SNOW, 1.55);
    const scarf = part(new THREE.TorusGeometry(0.27, 0.08, 8, 16), new THREE.MeshLambertMaterial({ color }), 1.38);
    scarf.rotation.x = Math.PI / 2;
    // Faces -Z, matching the camera's forward direction at yaw 0
    const nose = part(new THREE.ConeGeometry(0.06, 0.3, 8), CARROT, 1.55, -0.4);
    nose.rotation.x = -Math.PI / 2;
    for (const x of [-0.1, 0.1]) part(new THREE.SphereGeometry(0.04, 8, 6), COAL, 1.62, -0.24).position.x = x;
    this.group.add(this.body);

    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
    this.label.position.y = 2.2;
    this.label.scale.set(2, 0.5, 1);
    this.group.add(this.label);
    this.setName(name);
  }

  setName(name: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(16, 36, 56, 0.85)';
    ctx.strokeText(name, 128, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, 128, 32);
    const material = this.label.material;
    material.map?.dispose();
    material.map = new THREE.CanvasTexture(canvas);
    material.needsUpdate = true;
  }

  update(remote: RemotePlayer) {
    this.group.visible = remote.visible && !remote.frozen;
    this.group.position.copy(remote.position);
    this.body.rotation.y = remote.yaw;
    this.body.scale.y = remote.crouching ? 0.65 : 1;
  }
}
