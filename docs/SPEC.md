# Brr-zerker — Game Spec

**Status:** Draft v0.2 · **Last updated:** 2026-12-12

**How to read this:** Section 1 is what's been decided. Everything after it is a **proposal** until confirmed. Numbers are starting values for tuning, not final balance. Things that need a decision are collected in [Open questions](#19-open-questions).

---

## 1. Decided so far

- **Name:** Brr-zerker
- **Genre:** Snowball-fighting arena game in the browser
- **Library:** Three.js (TypeScript + Vite)
- **Feel:** Physics and movement like **Quake / Unreal Tournament**: fast, skill-based, modern
- **Characters (switchable):** Penguin, Polar Bear, Snowman
- **Snowman mechanic:** Getting hit by snowballs gives the Snowman **more health and power** as a **short-lived buff**
- **Content:** Unlockables, weapons, cosmetics
- **Visuals:** Doesn't need to look amazing. **Performance in the browser comes first.**
- **Controls:** On-screen buttons for touch devices (mobile/tablet), plus desktop
- **Multiplayer:** Party-game style over the internet. **Players are trusted.** Peer-to-peer WebRTC via Trystero, no game server (see §15.1)
- **Relay:** Optional TURN relay for players who can't connect directly. Configured by env; none deployed yet (lmartins18.com has no TURN server; options in §15.1)
- **Physics:** Own Quake-style movement code, with **Rapier** for collision
- **Camera:** First-person
- **Build order:** Physics/movement first, then multiplayer
- **Accounts:** Optional **Auth0** login; guests can always quick-play. Coins are saved by a small **SQLite** API (see §15.2, [AUTH.md](AUTH.md))

---

## 2. Pitch

A fast, goofy arena shooter where penguins, polar bears and snowmen strafe-jump, dodge and snow-jump around frozen arenas pelting each other with snowballs. Easy to pick up in a browser tab, with a high skill ceiling for movement nerds.

**Pillars**
1. **Movement is the skill.** Air control, strafe-jumping, dodging and snow-jumping reward mastery like Quake/UT.
2. **Instant fun.** Click a link, play in seconds, on desktop or phone.
3. **Runs everywhere.** Low-poly and readable. Frame rate beats fidelity.
4. **Playful, not violent.** Players get *frozen*, not killed.

---

## 3. Core loop

**In a match:** spawn → grab weapons, health and armor pickups → fight → get frozen → respawn in ~2 s → repeat until the score or time limit.

**Between matches:** earn XP and currency → level up → unlock cosmetics → customize character → play again.

**Terminology:** an elimination is a **freeze**. "X froze Y" in the killfeed.

---

## 4. Movement & physics

Quake 3 / UT-derived character movement, written as a custom kinematic controller (no general physics engine for players).

| Mechanic | Behavior | Starting value |
| --- | --- | --- |
| Run speed | Ground max speed | 10 m/s |
| Ground accel / friction | Quake-style accelerate + friction | accel 10, friction 6 |
| Air accel | Quake 1 / Half-Life style: strong air steering, and turning while strafing gains speed (**strafe-jumping / bunny hopping**) | accel 10, air wish-speed cap 1 m/s |
| Gravity | Snappy arcs, not floaty | 25 m/s² |
| Jump | Hold-to-rejump allowed (bhop-friendly) | 8.5 m/s |
| **Dodge** (UT) | Double-tap a direction (or Dodge key + direction) for a horizontal burst + small hop | 15 m/s, 0.35 s cooldown |
| **Wall dodge** (UT) | Dodge off a wall while airborne | Same as dodge |
| **Snow-jump** | Rocket-jump analog: self-knockback from Avalanche Launcher splash | Self-damage at 50% |
| Crouch / slide | Crouch while moving fast to slide briefly | 0.6 s |
| **Ice surfaces** | Map zones with near-zero friction | friction 0.5 |
| Jump pads / teleporters | Map features (snow geysers, ice portals) | n/a |
| Fall damage | None | n/a |

Knockback on hit is important to the feel. Every snowball pushes the target, and splash weapons push hard.

---

## 5. Combat

### 5.1 Health, armor, damage

- **Health:** 100 base (varies per character, see §6). Overheal up to 200, decaying 1/s back to max.
- **Armor ("Layers"):** absorbs 2/3 of incoming damage until depleted. Max 100.
- **Headshots:** only for precision weapons (Icicle Lance), ×1.5.
- **Respawn:** 2 s, with 1.5 s of spawn protection (broken by firing).
- Players start each life with **only the Snowball**. Other weapons are picked up on the map, arena-style.

### 5.2 Weapons

Every weapon has a **primary** and an **alt fire** (UT-style). Weapon switching is near-instant.

| # | Weapon | Role | Primary | Alt fire | Start dmg |
| --- | --- | --- | --- | --- | --- |
| 1 | **Snowball** (default) | All-rounder, infinite ammo | Quick throw, arcing | Hold to pack a harder, faster ball | 20 / up to 45 |
| 2 | **Slushgun** | Close range | Spread of slush pellets | Single slush glob that **slows** the target | 8 × 7 pellets |
| 3 | **Flurry** | Sustained DPS | Rapid snowball stream | Wider spray, more spread | 8 at 10/s |
| 4 | **Icicle Lance** | Long range precision | Very fast icicle, headshots | Zoom | 70 |
| 5 | **Avalanche Launcher** | Splash, snow-jumping | Big snow shell, splash + knockback | Lobbed shell that bursts on a timer | 90 direct / 60 splash |
| 6 | **Snow Bomb** | Area denial | Bouncing bomb | Sticky bomb | 70 splash |

**Status effect, Chill:** some hits slow movement by 30% for 1.5 s. Shown as frost on the screen edges.

### 5.3 Pickups & power-ups

| Pickup | Effect | Respawn |
| --- | --- | --- |
| Hot Cocoa | +25 health (up to max) | 20 s |
| Thermos | +100 health (overheal) | 45 s |
| Scarf | +25 armor | 25 s |
| Parka | +50 armor | 45 s |
| Snow pile | Ammo for held weapons | 15 s |
| **Brr-zerk** | ×3 damage for 20 s (the Quad Damage equivalent) | 90 s |
| Whiteout | Near-invisibility for 20 s | 90 s |
| Sugar Rush | +30% speed, faster fire for 15 s | 60 s |

---

## 6. Characters

Players choose a character before each match (and can switch between lives). Differences stay **small** (±10–20%) so movement and aim skill dominate, as in UT.

| | Penguin | Polar Bear | Snowman |
| --- | --- | --- | --- |
| Role | Agile skirmisher | Tank / area control | Bruiser that feeds on hits |
| Health | 90 | 120 | 100 |
| Speed | +10% | −10% | Base |
| Hitbox | Small | Large | Medium (grows when buffed) |
| Ability | **Belly Slide** (active) | **Ground Slam** (active) | **Pack It On** (passive) |

### Abilities

- **Penguin · Belly Slide** (6 s cooldown): drops onto its belly and slides fast with very low friction and a smaller hitbox. Can throw while sliding. Chains with ice surfaces.
- **Polar Bear · Ground Slam** (10 s cooldown): used in the air. Slams down for area damage (30) and big knockback around the landing point.
- As built (E key / touch Ability button): Belly Slide launches a 15 m/s crouched slide lasting 0.9 s at 0.15 friction; its hitbox stays the same size for now. Ground Slam drops at 28 m/s and hits everyone within 4.5 m of the landing point for 30 damage, with normal hit knockback (the bigger knockback isn't built yet).
- **Snowman · Pack It On** (passive, as decided):
  - Every snowball hit **still deals damage**, but also adds a **Snowpack** stack (max 5).
  - Each stack gives **+10 temporary health** and **+6% damage**.
  - Stacks last **4 s**, and each new hit refreshes the timer. When it expires, all stacks drop at once.
  - The Snowman **visibly grows ~5% per stack**, so a buffed Snowman is a bigger target (counterplay).
  - Damage is applied before the bonus, so focused fire still beats it.
  - As built: temporary health can take the Snowman up to max + 50. When the stacks expire, health is clamped back to max (health below max is kept). The hit that freezes him adds no stack, and frozen or spawn-protected hits add none. The damage bonus applies to snowballs he throws (20 → 26 at 5 stacks). The growth is visual only; the hitbox stays the same size for now.
  - Network: the thrower sends `damage` with each hit, and the victim clamps it to 5–60 (20 when an older client leaves it out). Stack count rides in bits 2–4 of the state packet's flags.

Per-character **health** and **speed** (ground run speed, not air strafing) come from `src/content/characters.ts` and apply when Ready is pressed.

---

## 7. Game modes

| Mode | Description | Phase |
| --- | --- | --- |
| **Free-for-all** | Most freezes wins. 10 min or 25 freezes. | MVP |
| **Team Freeze** | Team deathmatch, 2 teams | v1 |
| **Capture the Carrot** | CTF: steal the enemy snowman's carrot nose | v1 |
| Last Penguin Standing | Elimination rounds, no respawn | Later |
| King of the Igloo | Hold the zone | Later |

**Bots** for single-player practice and to fill matches, with Easy / Normal / Hard / Brr-zerk difficulty.

---

## 8. Maps

Small to medium arenas built for movement: verticality, jump pads, ice patches and long sightlines for the Icicle Lance.

| Map | Theme | Signature feature |
| --- | --- | --- |
| **Igloo Yard** (MVP greybox) | Village of igloos | Rooftop routes, jump pads |
| Frozen Lake | Open ice sheet | Low-friction center, slide combat |
| Ski Lodge | Chalet + slopes | Downhill speed lanes |
| Glacier Fortress | Ice castle | Teleporters, CTF-friendly symmetry |

Built from low-poly modular pieces (glTF). Collision uses simplified meshes.

---

## 9. Progression & unlockables

- **XP** from freezes, assists, objectives, wins and finishing matches.
- **Player level** 1–50. Each level grants a reward (cosmetic or currency).
- **Currency: Snowflakes.** Earned only by playing, spent in a cosmetic shop.
- **Challenges:** daily and weekly (e.g. "Freeze 10 players while sliding").
- **Achievements** unlock specific items (e.g. 100 freezes as Penguin → Golden Beak).
- **Weapons:** the proposal is that all weapons are available in every match for fairness. Unlocks are **weapon skins**, not stronger weapons. *(See open questions.)*
- **Save data / accounts (decided, first cut):** login is **optional**. Guests quick-play and earn coins kept in
  localStorage, marked "not saved". **Log in to save progress** uses **Auth0**, and coins are then stored server-side
  (§15.2). The first login carries guest coins over once (up to 500). For now coins are earned at +1 per snowball
  hit on another player. They are the first step toward Snowflakes; XP, levels and unlocks still come later.

---

## 10. Cosmetics

Shared slots across characters where possible, with per-character attach points.

| Slot | Examples |
| --- | --- |
| Hat | Beanie, earmuffs, top hat, **Viking helmet** |
| Face | Goggles, sunglasses, carrot-nose variants, war paint |
| Neck | Scarves, bandanas |
| Back | Fur cape, backpack, sled |
| Character skin | Emperor penguin, grizzly-dyed bear, coal-button snowman |
| Snowball skin | Glitter, rainbow, coal-studded, golden |
| Splat effect | Confetti, frost burst, sparkles |
| Trail | Dodge / jump trails |
| Emote / victory pose | Dance, flex, belly flop |
| Player card | Banner + title for the scoreboard |

**Theme set idea, "Berserker":** Viking helmet, fur cape and war paint, tying into the name.

---

## 11. Controls

All devices map to the same **actions**, so game code never reads raw keys.

### Desktop (keyboard + mouse, pointer lock)

| Action | Binding |
| --- | --- |
| Move | W A S D |
| Look | Mouse |
| Jump | Space |
| Dodge | Double-tap direction, or Shift + direction |
| Crouch / slide | C (not Ctrl: Ctrl+W closes the browser tab) |
| Primary / alt fire | Left / right mouse |
| Ability | E |
| Melee (Mitten Smack) | Q or middle mouse |
| Weapons | 1–6, mouse wheel, X = last weapon |
| Scoreboard / menu | Tab / Esc |

All bindings are rebindable.

### Gamepad

Standard Gamepad API layout: sticks to move and look, triggers to fire, face buttons for jump, dodge and ability, bumpers to cycle weapons. Light aim assist.

### Touch (on-screen buttons)

- **Landscape only.** Detected with `(pointer: coarse)` / touch events.
- **Left side:** floating virtual joystick for movement.
- **Right side:** drag anywhere to look.
- **Buttons:** Fire (large, can drag-aim while held), Alt fire, Jump, Dodge (or swipe), Ability, Crouch.
- **Weapon bar:** tap icons at the top.
- **Options:** auto-fire when the crosshair is on an enemy, light aim assist, and adjustable button size, opacity and position.

---

## 12. HUD & UI

**In-game HUD:** crosshair, hit markers with sound, damage direction indicator, health and armor, ammo, weapon bar, ability cooldown, buff timers (Snowpack stacks, power-ups), killfeed, announcer text, timer and score, scoreboard (Tab), respawn screen.

**Menus:** main menu, play (mode / map / bots), locker (character + cosmetics), progression / shop, settings.

The HUD and menus are an HTML/CSS overlay on top of the canvas: cheap, crisp at any resolution, and easy to make touch-friendly.

---

## 13. Audio

- **Gameplay-critical:** footsteps (snow crunch, ice squeak), throws, impacts and splats, hit confirmation, pickups, power-up spawn cues. All positional.
- **Announcer (UT-style):** "First Frost!", "Double Freeze!", "Brr-zerk!", "Snowtacular!", "Unfreezable!"
- **Music:** menu theme, optional in-match track.

---

## 14. Art direction & performance

**Look:** low-poly, flat or toon shading, vertex colors, few or no textures. Readable silhouettes and clear team colors over detail.

**Performance targets**
- 60 fps on a mid-range laptop with integrated graphics at 1080p.
- 60 fps target (30 floor) on mid-range phones (iPhone 12 / Pixel 6 class).
- Fewer than 150 draw calls per frame.
- First load under 5 MB.

**Techniques:** instancing for snowballs and particles, object pooling, no per-frame allocations in hot paths, Lambert/Toon materials over Standard, optional shadows, compressed glTF (meshopt/Draco).

**Quality presets:** Low / Medium / High, plus automatic resolution scaling when the frame rate drops.

---

## 15. Technical architecture

- **Stack:** Three.js, TypeScript, Vite (decided). WebGL2 renderer. WebGPU possible later.
- **Simulation separate from rendering.** Gameplay (movement, weapons, damage, rules) lives in DOM-free TS modules on a **fixed 60 Hz tick**, with interpolated rendering. This keeps physics consistent at any frame rate and makes the movement code unit-testable.
- **Movement:** own Quake-style code (accelerate, friction, air strafing, dodge, slide). Pure functions in `sim/`, covered by tests.
- **Collision:** Rapier (`@dimforge/rapier3d-compat`, WASM). The player is a capsule moved by Rapier's kinematic character controller (wall sliding, step-up, slopes, ground snapping). Velocity is clipped to what the controller actually allowed, so running along a wall keeps speed like Quake.
- **Projectiles:** ray casts from the previous to the next position each tick against the Rapier world (later also player capsules).
- **Data-driven content:** characters, weapons, pickups and cosmetics defined in data tables for easy tuning.
- **Proposed layout:**
  ```
  src/
    main.ts
    sim/       movement, weapons, damage, game rules (no DOM / no rendering)
    render/    scene, models, effects, camera
    input/     keyboard-mouse, gamepad, touch → actions
    ui/        HUD + menus (HTML/CSS overlay)
    audio/
    content/   characters, weapons, cosmetics, maps (data)
    net/       peer-to-peer networking
  public/assets/
  docs/
  ```
- **Tooling:** ESLint + Prettier, Vitest for `sim/`, GitHub Actions CI (typecheck, test, build).
- **Hosting:** static hosting (TBD). No game server needed; the only backend is the small accounts API (§15.2).

### 15.1 Multiplayer (peer-to-peer)

Players are trusted, so the design favors simplicity and low latency over cheat resistance.

- **Transport:** WebRTC data channels. Every player connects directly to every other player (full mesh, good up to ~8 players).
- **Library:** [Trystero](https://github.com/dmotz/trystero) for finding peers and setting up connections. Its default signaling uses free public Nostr relays.
- **Two channels per peer:**
  - **Fast channel** (`ordered: false, maxRetransmits: 0`) for position/state updates at ~30 Hz. A lost update is skipped, never waited for. We add this ourselves on the `RTCPeerConnection` Trystero exposes.
  - **Reliable channel** (Trystero's own) for events: hits, freezes, pickups, chat, match state.
- **Who decides what:**
  - Each player **owns their own movement**: simulated locally (instant response), broadcast to others.
  - The **thrower decides hits**: what you see is what you hit, no lag compensation needed.
  - One player is the **host**: score, pickups, timer, bots, match start/end. If the host leaves, the next player (lowest peer ID) takes over.
- **Other players' movement:** rendered ~100 ms in the past and interpolated between updates, so it looks smooth.
- **Joining:** Quick match or the match list (a shared lobby room where each match's host advertises it), or an invite link. Details: [MULTIPLAYER.md](MULTIPLAYER.md).
- **NAT fallback:** an optional **TURN relay** for players who can't connect directly, set with `VITE_TURN_*` in `.env.local` (gitignored). None is deployed yet: lmartins18.com has no TURN server, and its Cloudflare Tunnel can't carry TURN traffic. Options: a hosted TURN service (e.g. Cloudflare TURN, which needs a tiny server-side credential endpoint) or coturn on the homelab with port forwarding and a DNS-only `turn.` record.

### 15.2 Accounts & coins (decided)

Setup and deploy steps: [AUTH.md](AUTH.md).

- **Login:** Auth0 Universal Login via `@auth0/auth0-spa-js` (redirect flow, PKCE). Tokens are cached in
  localStorage with **rotating refresh tokens**, because Safari's ITP blocks iframe silent auth. The `#room` hash
  survives the redirect. The SDK is lazy-loaded, and the login UI is hidden unless `VITE_AUTH0_*` and `VITE_API_URL` are set.
- **Coins API:** `server/` is a small Node service (Hono, built-in `node:sqlite`, `jose` to verify Auth0 access
  tokens against the tenant's JWKS). Tables are `users` (Auth0 `sub`, display name, coins, timestamps) and
  `coin_events` (audit trail). Endpoints: `GET /health`, `GET /me`, `POST /coins`, `GET /leaderboard`.
- **Trust model:** players are trusted (as in §15.1), and the API only guards against client bugs. It allows 1–10
  coins per request, 200 per user per minute, and a single guest-coin claim of up to 500.
- **Client hook:** game code calls `account.awardCoins(1, 'snowball-hit')`. Awards are batched and flushed every 2 s.
- **Hosting:** Docker container on the homelab (Komodo stack), exposed through the Cloudflare Tunnel as
  `brr-zerker-api.lmartins18.com`. The SQLite file lives on a Docker volume.

---

## 16. Settings

Mouse and touch sensitivity, FOV slider (90–120), invert Y, keybinds, crosshair style and color, volume (master / SFX / announcer / music), quality preset, resolution scale, frame-rate counter, touch layout editor, colorblind-friendly team colors.

---

## 17. Milestones

| # | Milestone | Done when |
| --- | --- | --- |
| M0 | Scaffold | ✅ Vite + Three.js + TS project, repo |
| M1 | Movement prototype | First-person Quake-style movement (strafe-jump, dodge, slide) on a greybox Igloo Yard |
| M2 | Multiplayer | Create/join a room by link, see each other move, throw snowballs at each other, across the internet |
| M3 | Combat core | Snowball primary/alt, health, armor, knockback, hit markers, freezes and respawns |
| M4 | Characters | Penguin, Polar Bear, Snowman with abilities and the Snowpack buff |
| M5 | Playable FFA | Bots, pickups, HUD, scoreboard, match flow |
| M6 | Touch controls | On-screen joystick and buttons, playable on a phone |
| M7 | Arsenal | All six weapons, power-ups, Avalanche snow-jumping |
| M8 | Progression | XP, levels, Snowflakes, unlocks, locker, cosmetics |
| M9 | Polish | Audio, announcer, settings, quality presets, more maps |

---

## 18. Out of scope for v1

Real-money purchases, voice chat, map editor, ranked matchmaking, anti-cheat, dedicated game servers, user-generated content, high-fidelity graphics.

---

## 19. Open questions

1. **Snowman:** a selectable character with a passive buff (as written in §6), or a power-up / transformation any character can get?
2. **Character stats:** small stat differences (as proposed), or identical stats with only abilities differing?
3. **Weapons as unlockables:** skins only (as proposed), or unlock actual new weapons through progression?
4. **Monetization:** none / earned-only (as proposed), or optional purchases later?
5. ~~**Accounts:** is local saving fine for now, or are logins and cloud saves needed early?~~ Resolved: optional Auth0 login plus a SQLite coins API (§9, §15.2).
6. **Audience / tone:** family-friendly ("freeze", no gore), as assumed?
7. **Hosting:** where should it be deployed (GitHub Pages, Netlify, Cloudflare Pages, itch.io)?
8. **Touch vs mouse:** should touch players get aim assist when playing against mouse players?

**Resolved:** multiplayer approach (P2P, trusted players; §15.1), camera (first-person), build order (physics, then multiplayer), accounts (optional Auth0 login + SQLite coins API; §15.2).
