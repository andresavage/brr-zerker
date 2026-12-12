# Brr-zerker

A browser snowball-fighting game built with [Three.js](https://threejs.org/).

**Play:** https://lmartins18.github.io/brr-zerker/ (press **Quick match** to join whoever is playing, or share the URL, including the `#room`) ·
**Slides:** https://lmartins18.github.io/brr-zerker/presentation/

Contributions welcome: fork the repo and open a pull request against `main`.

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
| `npm test`        | Run the client tests (movement, physics, accounts) |
| `cd server && npm test` | Run the accounts/coins API tests |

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
src/render/              Three.js views: arena, sky + snowfall, snowballs, players
  characters/            Character models from primitives: penguin, bear, snowman, trappers, wearables
src/net/                 Peer-to-peer session, wire protocol, smoothed remote players
src/input/               Keyboard + pointer-locked mouse, or on-screen touch controls -> input frames
src/ui/                  HTML HUD, player name/room/color
src/account/             Optional login (Auth0) + coins: overlay panel, HUD counter, API client
server/                  Accounts + coins API (Node, Hono, node:sqlite); own package.json and Dockerfile
docs/SPEC.md             Game spec
docs/AUTH.md             Accounts setup: Auth0, env vars, running and deploying the API
docs/MULTIPLAYER.md      How multiplayer and matchmaking work
```

## Multiplayer

Peer-to-peer over WebRTC (Trystero), no game server. **Quick match** joins the busiest open match (or starts
one), and **Matches** lists live matches to join; matches are advertised in a shared lobby room. The URL hash is
always the current match, so **Invite** copies a link that drops friends into your room.

How it all works, from signaling to host election and its limits: **[docs/MULTIPLAYER.md](docs/MULTIPLAYER.md)**.

- Needs a secure context (https, or `localhost`). To test from a phone or another computer on your network, run
  `npx vite --host`: it serves **https** with a self-signed certificate (accept the browser warning once), e.g.
  `https://192.168.1.20:5173/#test`. Over plain `http://` the game still runs, but solo.
- Players behind strict NAT need a TURN relay: copy `.env.example` to `.env.local` and fill in `VITE_TURN_*`.
- Two windows on one machine work for testing (e.g. two Safari windows on `http://localhost:5173/`, Quick match in each).

## Accounts

Login is optional: **Quick play** works without an account. Guests earn coins (+1 per snowball hit on another
player) that stay in their browser. **Log in to save progress** (Auth0) stores coins in a small SQLite-backed API in
`server/`, and the first login carries the guest coins over.

To enable it, fill in `.env.local` from `.env.example` and run the API (`cd server && npm install && npm run dev`).
Without those settings, the login button stays hidden. Setup, including the Auth0 dashboard steps and homelab
deploy, is in [docs/AUTH.md](docs/AUTH.md).

## Controls

WASD move · Space jump (hold to bunny hop) · double-tap a direction or Shift to dodge (also off walls) ·
C crouch / slide · click to throw · Esc releases the mouse

Touch (phones and tablets, landscape): left thumb moves (floating stick) · drag on the right half to look ·
Fire (hold to keep throwing, drag to aim) · Jump (hold to bunny hop) · Dodge (the way you move) ·
Crouch (tap to toggle, hold to slide) · ❚❚ pauses

## Stack

- Three.js
- Rapier (WASM collision)
- Trystero (WebRTC peer-to-peer)
- TypeScript
- Vite
- Vitest
- Auth0 (optional login) + a Node/Hono/SQLite coins API

## Ideas / roadmap

See the [game spec](docs/SPEC.md).
