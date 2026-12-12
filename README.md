# Snowdown

A browser snowball-fighting game built with [Three.js](https://threejs.org/).

> Working title — name not final.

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

## Project layout

```
index.html          Page shell + HUD
src/main.ts         Renderer, camera, input, game loop
src/world.ts        Sky, lighting, ground, falling snow
src/snowballs.ts    Throwing + snowball physics
src/style.css       Full-screen canvas + HUD styles
```

## Stack

- Three.js
- TypeScript
- Vite

## Ideas / roadmap

_TBD_
