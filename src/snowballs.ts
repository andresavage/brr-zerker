import * as THREE from 'three';

const RADIUS = 0.2;
const SPEED = 22;
const GRAVITY = 9.8;
const MAX_AGE = 5;

interface Snowball {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  age: number;
}

const geometry = new THREE.SphereGeometry(RADIUS, 16, 12);
const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });

export class Snowballs {
  private active: Snowball[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  throw(origin: THREE.Vector3, direction: THREE.Vector3) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.active.push({ mesh, velocity: direction.clone().normalize().multiplyScalar(SPEED), age: 0 });
  }

  update(dt: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const ball = this.active[i];
      ball.velocity.y -= GRAVITY * dt;
      ball.mesh.position.addScaledVector(ball.velocity, dt);
      ball.age += dt;
      if (ball.mesh.position.y <= RADIUS || ball.age > MAX_AGE) {
        this.scene.remove(ball.mesh);
        this.active.splice(i, 1);
      }
    }
  }
}
