# How multiplayer works

Brr-zerker has **no game server**. Players' browsers talk to each other directly over WebRTC, using the
[Trystero](https://github.com/dmotz/trystero) library (v0.27). The only third parties involved are public Nostr
relays, and only for the first introduction between two browsers.

Code: `src/net/session.ts` (a match), `src/net/lobby.ts` (finding matches), `src/net/protocol.ts` (the messages),
`src/net/remotePlayer.ts` (smoothing other players), and `src/main.ts` (wiring it into the game).

## 1. Finding each other: signaling through Nostr relays

Two browsers can't open a WebRTC connection until they've swapped connection details (an "offer" and an "answer"
with their network addresses). Something has to carry those first few messages. Trystero's default uses **public
Nostr relays**: free WebSocket servers anyone can post short messages to.

- Every room has a topic derived from our app id (`brr-zerker.lmartins18.com`) and the room name.
- Each browser posts "I'm here" on that topic. Browsers that see each other exchange encrypted offers through the
  relays, then connect directly.
- After that, **no game data touches the relays**. Signaling is also why joining takes a few seconds.

## 2. The direct mesh

Every player in a match connects directly to **every** other player (a full mesh). Eight players means each
browser keeps seven connections. There's no host relaying traffic, so latency is one hop. The upload cost grows
with the player count, which is why matches are capped at **8**.

## 3. Two channels per player

| Channel | Used for | Settings |
| --- | --- | --- |
| **Fast** (our own data channel, id 101) | Movement: position, velocity, look, crouch, frozen, health, 30 times a second | `ordered: false, maxRetransmits: 0`: a lost packet is skipped, never waited for |
| **Reliable** (Trystero actions) | Events: `hello` (name and character), `throw`, `hit`, `freeze` | Ordered and retransmitted, so events always arrive |

We add the fast channel ourselves on the `RTCPeerConnection` Trystero exposes. It's "pre-negotiated" (both sides
create it with the same id), so it costs no extra signaling. Until it opens, movement falls back to the reliable
channel.

## 4. Who decides what

Players are trusted, so the design favors simplicity and zero input lag over cheat resistance.

- **You own your movement.** Your browser simulates you instantly and broadcasts the result. Nobody corrects you.
- **The thrower decides hits.** Snowballs are simulated on every screen. When *your* snowball hits someone on
  *your* screen, you send `hit` to that player. What you see is what you hit, so no lag compensation is needed.
- **The victim applies their own damage.** On `hit`, the target loses health and gets knocked back. If that
  freezes them, they announce `freeze` (with who froze them) to everyone.
- **Scores are counted by everyone** from the `freeze` events, so every scoreboard agrees.

## 5. Smooth movement: 100 ms in the past

Movement packets arrive 30 times a second, unevenly. Each remote player is drawn **100 ms behind** real time and
interpolated between the two packets around that moment, so they glide instead of stuttering. If packets stop
briefly, we extrapolate a little from their last velocity. Your own player is never delayed.

## 6. The lobby and matchmaking

A match is just a Trystero room with a random id (e.g. `k3f9xa`). To find matches without a server, there is one
more well-known room, the **lobby** (`lobby-v1`), used only to advertise matches.

- **Advertising.** Each match is advertised by exactly one member, its **host**: the player with the lowest peer
  id in the match. Every 2 s the host sends `{ room, players, hostName, map, max: 8 }` to everyone in the lobby
  (and immediately to anyone who just joined it).
- **Listening.** Players in the menus join the lobby and keep a list of matches. A listing that isn't repeated for
  **6 s** disappears (its host left).
- **Host re-election.** When the host leaves, the next lowest peer id becomes host and starts advertising. The
  **standby** (second lowest) and the **reserve** (third) stay connected to the lobby, so the handover is instant,
  even when two hosts leave in a row. If the host vanishes
  without saying goodbye (crash, lost Wi-Fi), the standby starts advertising as soon as the host has been quiet
  for 3.5 s, before WebRTC even notices the host is gone. So the listing never lapses.
- **Keeping the lobby small.** The lobby is a mesh too, so not everyone stays in it. In a match, only the host,
  standby and reserve stay (at most 3 per match). Everyone else leaves 5 s after closing the menus, and rejoins when they open them again.
- **Quick match** (the start screen's main button) goes Locker → Ready and then joins the open match with the
  **most players** that isn't full. Ties go to the lower room id, so simultaneous searchers pick the same match.
  If nothing shows up within ~4 s of listening, it starts a new match. Two players who press Quick match at the
  same moment can each start a match. If you're alone in a Quick match match and another open match exists, you
  move into it (equal-sized matches resolve by room id, so two players never swap).
- **Matches** lists live matches with the host's name, `players/8` and **Join**, plus **Create match**.
- **Invite links still work.** The URL hash always shows the current match (`…/brr-zerker/#k3f9xa`), so **Invite**
  copies a link that drops a friend straight into your room. Opening an invite link makes the main button **Play**,
  which joins that room.
- Switching matches leaves the old room completely: other players, their colliders, scores and snowballs in the
  air are cleared.

## 7. Limits

- **Secure context required.** WebRTC and Trystero's crypto only work over **https** or on `localhost`. Over plain
  http on a LAN address the game runs solo. For LAN or phone testing, `npx vite --host` serves https with a
  self-signed certificate.
- **No TURN relay yet.** Most home and phone networks connect directly. Strict NATs (some corporate, campus or
  carrier networks) can't, and those players won't see each other. Set `VITE_TURN_*` in `.env.local` to add a
  relay (see [SPEC.md §15.1](SPEC.md)).
- **~8 players per match** because of the full mesh. The lobby mesh grows with the number of people browsing
  menus or hosting, which is fine at hackathon scale but would need a different presence mechanism for thousands.
- **Public relays can be slow.** Joining usually takes 2–10 s, sometimes more.
- **Trust.** Any client can lie (teleport, fake hits). That's accepted for a casual game.

## 8. Testing it

- **Two windows:** run `npm run dev`, open `http://localhost:5173/` in two Safari windows (or Safari plus Chrome).
  Press **Quick match** in the first, then in the second: the second should land in the first's match. Open
  **Matches** in a third window to see it listed with its player count.
- **Phone:** run `npx vite --host`, open the printed `https://<your-ip>:5173/` on the phone (accept the
  certificate warning), and Quick match from both devices. Or use the deployed site,
  https://lmartins18.github.io/brr-zerker/.
- **Debugging:** dev builds expose `window.brr` (`session`, `lobby`, `remotes`, `player`, `combat`).
  `brr.lobby.live()` shows the listings this browser sees. `brr.session.peerIds` shows who you're connected to.

## Players who go quiet

A player we haven't received a movement update from for **5 seconds** is treated as gone: hidden, unhittable, left
out of the player count, the scoreboard and the lobby's player count. This covers crashed tabs and dropped Wi-Fi,
which WebRTC can take a long time to report, plus background tabs (browsers pause the game loop there). They
reappear as soon as updates resume. A clean exit (closing the tab) is still reported straight away.

## Testing without joining real matches

In dev builds (`npm run dev` / `npx vite --host`), add `?app=<anything>` to the URL, e.g.
`https://192.168.1.20:5173/?app=mytest#room1`. That client uses its own network namespace (rooms and lobby), so
automated or experimental clients never appear in, or Quick-match into, real players' matches. Production builds
ignore the parameter.
