# Brr-zerker

A browser snowball-fighting game built with [Three.js](https://threejs.org/).

## Getting started

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

## Scripts

| Command           | What it does                          |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Start the dev server with hot reload  |
| `npm run build`   | Type-check and build to `dist/`       |
| `npm run preview` | Serve the production build locally    |
| `npm test`        | Run the movement/physics tests        |

## Project layout

```
index.html               Page shell, HUD and click-to-play overlay
src/main.ts              Wires everything together; fixed 60 Hz simulation loop
src/sim/                 Gameplay simulation (no rendering, no DOM)
  pmove.ts               Quake-style movement math (friction, accel, air strafing)
  player.ts              Player body on Rapier's character controller (jump, dodge, slide)
  arena.ts               Rapier collision world built from map data
  snowballs.ts           Snowballs in flight (ray-cast so they can't tunnel)
src/content/maps/        Map data (Igloo Yard greybox)
src/render/              Three.js views: arena, sky + snowfall, snowballs
src/input/               Keyboard + pointer-locked mouse -> input frames
src/ui/                  HTML HUD
docs/SPEC.md             Game spec
```

## Controls

WASD move · Space jump (hold to bunny hop) · double-tap a direction or Shift to dodge (also off walls) ·
C crouch / slide · click to throw · Esc releases the mouse

## Stack

- Three.js
- Rapier (WASM collision)
- TypeScript
- Vite
- Vitest

## Ideas / roadmap

See the [game spec](docs/SPEC.md).
