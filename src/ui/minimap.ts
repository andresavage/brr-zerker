// HUD minimap: north-up, the whole arena always in view. The arena is only 60×60 m, so a fixed map
// keeps landmarks where players learned them; your arrow turns instead of the world.
// The map art is drawn once to an offscreen canvas; each frame blits it and draws the moving bits.

import { Euler, Vector3 } from 'three';
import { PICKUPS, type PickupDef } from '../content/pickups';
import type { MapData } from '../content/maps/types';
import type { Pickups } from '../sim/pickups';
import './minimap.css';

interface Remote {
  position: { x: number; z: number };
  frozen: boolean;
  /** Set by the Whiteout power-up when present. */
  invisible?: boolean;
}

/** Tallest block height the tint scale goes up to (tower tops). */
const TINT_TOP = 6;
const GROUP_COLOR: Record<PickupDef['group'], string> = {
  weapon: '#e8a33a',
  health: '#e0524a',
  armor: '#2f7fd8',
  ammo: '#8aa3b8',
  powerup: '#b43cf0',
};

export class Minimap {
  private readonly box = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly base = document.createElement('canvas');
  private readonly map: MapData;
  private readonly min = { x: 0, z: 0 };
  private span = 1;
  private px = 0;
  private time = 0;

  constructor(parent: HTMLElement, map: MapData) {
    this.map = map;
    this.box.id = 'minimap';
    this.box.append(this.canvas);
    parent.append(this.box);
    this.fitBounds();
  }

  /** Call once per rendered frame. */
  update(dt: number, me: { x: number; z: number; yaw: number }, remotes: Iterable<Remote>, pickups: Pickups) {
    this.time += dt;
    if (!this.resize()) return;
    const c = this.ctx;
    const s = this.px / this.span;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.px, this.px);
    c.drawImage(this.base, 0, 0);
    c.setTransform(s, 0, 0, s, -this.min.x * s, -this.min.z * s);

    pickups.spots.forEach((spot, i) => {
      if (pickups.available(i)) this.drawPickup(spot.pos[0], spot.pos[2], PICKUPS[spot.kind].group);
    });

    for (const r of remotes) {
      if (r.frozen || r.invisible) continue;
      this.dot(r.position.x, r.position.z, 1.5, '#d23c34');
    }

    // You: an arrow pointing where you face (yaw 0 looks toward -z, which is up)
    c.save();
    c.translate(me.x, me.z);
    c.rotate(-me.yaw);
    c.beginPath();
    c.moveTo(0, -3.2);
    c.lineTo(2.2, 2.3);
    c.lineTo(0, 1.1);
    c.lineTo(-2.2, 2.3);
    c.closePath();
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#0b6fa8';
    c.lineWidth = 0.9;
    c.lineJoin = 'round';
    c.stroke();
    c.fill();
    c.restore();
  }

  private drawPickup(x: number, z: number, group: PickupDef['group']) {
    const c = this.ctx;
    const color = GROUP_COLOR[group];
    if (group === 'powerup') {
      // Pulsing halo so power-ups stand out from everything else
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
      c.beginPath();
      c.arc(x, z, 2.4 + pulse * 1.2, 0, Math.PI * 2);
      c.fillStyle = `rgba(180, 60, 240, ${0.22 + pulse * 0.2})`;
      c.fill();
      this.star(x, z, 2.3, color);
    } else if (group === 'weapon') {
      this.diamond(x, z, 1.7, color);
    } else if (group === 'health') {
      c.fillStyle = color;
      c.fillRect(x - 0.55, z - 1.5, 1.1, 3);
      c.fillRect(x - 1.5, z - 0.55, 3, 1.1);
    } else {
      this.dot(x, z, group === 'armor' ? 1.2 : 0.95, color);
    }
  }

  private dot(x: number, z: number, r: number, fill: string) {
    const c = this.ctx;
    c.beginPath();
    c.arc(x, z, r, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 0.4;
    c.fill();
    c.stroke();
  }

  private diamond(x: number, z: number, r: number, fill: string) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x, z - r);
    c.lineTo(x + r, z);
    c.lineTo(x, z + r);
    c.lineTo(x - r, z);
    c.closePath();
    c.fillStyle = fill;
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 0.35;
    c.fill();
    c.stroke();
  }

  private star(x: number, z: number, r: number, fill: string) {
    const c = this.ctx;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const k = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * k, z + Math.sin(a) * k);
    }
    c.closePath();
    c.fillStyle = fill;
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 0.35;
    c.fill();
    c.stroke();
  }

  /** Matches the canvas to its CSS size. Returns false while hidden (zero size). */
  private resize(): boolean {
    const css = this.canvas.clientWidth;
    if (!css) return false;
    const px = Math.round(css * Math.min(window.devicePixelRatio || 1, 2));
    if (px !== this.px) {
      this.px = this.canvas.width = this.canvas.height = this.base.width = this.base.height = px;
      this.drawBase();
    }
    return true;
  }

  private fitBounds() {
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (const b of this.map.blocks) {
      for (const [x, , z] of footprint(b.pos, b.size, b.rot)) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    }
    this.span = Math.max(maxX - minX, maxZ - minZ, 1);
    this.min.x = (minX + maxX) / 2 - this.span / 2;
    this.min.z = (minZ + maxZ) / 2 - this.span / 2;
  }

  /** The map art: ground, ice, blocks tinted by height, igloos, jump pads. */
  private drawBase() {
    const c = this.base.getContext('2d')!;
    const s = this.px / this.span;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#eef4f9';
    c.fillRect(0, 0, this.px, this.px);
    c.setTransform(s, 0, 0, s, -this.min.x * s, -this.min.z * s);

    c.fillStyle = 'rgba(140, 210, 245, 0.55)';
    for (const ice of this.map.ice) {
      c.fillRect(ice.min[0], ice.min[1], ice.max[0] - ice.min[0], ice.max[1] - ice.min[1]);
    }

    // Lowest first so towers draw over ramps and the floor
    const blocks = this.map.blocks
      .map((b) => {
        const pts = footprint(b.pos, b.size, b.rot);
        return { pts, top: Math.max(...pts.map((p) => p[1])) };
      })
      .filter((b) => b.top > 0.05) // the floor itself is the background
      .sort((a, b) => a.top - b.top);
    for (const b of blocks) {
      const hull = convexHull(b.pts.map(([x, , z]) => [x, z] as [number, number]));
      const t = Math.min(1, b.top / TINT_TOP);
      c.beginPath();
      hull.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
      c.closePath();
      c.fillStyle = `rgb(${mix(196, 64, t)}, ${mix(214, 102, t)}, ${mix(230, 140, t)})`;
      c.strokeStyle = 'rgba(18, 48, 74, 0.35)';
      c.lineWidth = 0.25;
      c.fill();
      c.stroke();
    }

    for (const d of this.map.domes) {
      c.beginPath();
      c.arc(d.pos[0], d.pos[2], d.radius, 0, Math.PI * 2);
      c.fillStyle = '#ffffff';
      c.strokeStyle = 'rgba(18, 48, 74, 0.35)';
      c.lineWidth = 0.3;
      c.fill();
      c.stroke();
    }

    for (const pad of this.map.jumpPads) {
      c.beginPath();
      c.arc(pad.pos[0], pad.pos[2], pad.radius, 0, Math.PI * 2);
      c.strokeStyle = '#1f7fc4';
      c.lineWidth = 0.45;
      c.stroke();
      c.beginPath();
      c.arc(pad.pos[0], pad.pos[2], pad.radius * 0.35, 0, Math.PI * 2);
      c.fillStyle = '#1f7fc4';
      c.fill();
    }
  }
}

const mix = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

/** The 8 corners of a (possibly rotated) box, in world space. */
function footprint(pos: number[], size: number[], rot?: number[]): [number, number, number][] {
  const euler = new Euler(...((rot ?? [0, 0, 0]) as [number, number, number]));
  const v = new Vector3();
  const out: [number, number, number][] = [];
  for (const sx of [-0.5, 0.5])
    for (const sy of [-0.5, 0.5])
      for (const sz of [-0.5, 0.5]) {
        v.set(sx * size[0], sy * size[1], sz * size[2]).applyEuler(euler);
        out.push([pos[0] + v.x, pos[1] + v.y, pos[2] + v.z]);
      }
  return out;
}

/** Monotone-chain convex hull: the outline of a rotated box seen from above. */
function convexHull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const pt of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], pt) <= 0) out.pop();
      out.push(pt);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())];
}
