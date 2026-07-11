# 03 — Technical Architecture (Outline)

> **Status:** Phase 2a outline (heading tree + intent per section). Conforms to
> `00-vision.md` (Gate 1, approved 2026-07-11). Structured per the document
> contract: **Part 1 — Vision** (full technical design), **Part 2 — First
> Playable** (the MVP cut), **Part 3 — Open Questions**. Cross-references to
> sibling docs are by section: gameplay `02-gameplay-design.md`, ux
> `04-ux-design.md`, lore `01-lore-bible.md`.

## How to read this document

The architecture exists to make one sentence true and cheap: *up to 8 players
commit units to trajectories on one live, mutually-gravitating board, and every
client sees the same board and the same outcomes.* Three forces set every
decision below — determinism under mutual gravity, the ~50–60-units/player
ceiling, and network bandwidth at 8 players — and they are called out wherever
they bind.

---

# Part 1 — Vision (full technical design)

## 1. Scope, non-goals, and the driving constraints

Defines what this document owns (simulation, netcode, platform, performance
budgets) and what it explicitly does not (game balance → gameplay `02`; visual
design → ux `04`). States the three hard constraints that dominate the design:
mutual-gravity determinism, the unit-count ceiling, and 8-player bandwidth.

### 1.1 Fixed constraints inherited from the vision
One-line restatement of the non-negotiables (browser-first, authoritative
server, restricted n-body with mutually-gravitating primaries, up to 8 players
any composition, 25–35 min matches) so the doc is self-contained.

### 1.2 The mutual-gravity decision and what it costs us
The director chose mutually-gravitating primaries over the architect+gameplay
rails recommendation (`00-vision.md` §Physics); this section owns the resulting
bills: integration-drift budget, cross-machine determinism, and system-stability
tuning. Names them here and points to the sections that pay each.

## 2. System topology

The end-to-end shape: browser clients ↔ authoritative game server, a lobby/room
service for 8-player any-composition matchmaking, and a shared TypeScript
simulation package consumed identically by client (prediction) and server
(authority). Diagram of process boundaries and what crosses each.

### 2.1 The shared-simulation package
The physics + game logic live in one package run on both ends; this is the
prerequisite for client-side prediction and honest trajectory previews. Defines
the determinism obligations any code entering this package must meet.

## 3. Simulation model

### 3.1 Physics: the mutually-gravitating board + massless units
Massive bodies (star/planets/moons) integrate under mutual gravity —
O(bodies²), cheap because bodies are few (~15–25). Massless units feel every
body but exert none — O(units × bodies), linear; this split is what keeps a
rich gravity field affordable.

### 3.2 Integrator, fixed timestep, and sub-stepping
Fixed-timestep symplectic-style integration (velocity-Verlet or better) for
bounded energy error over a 35-min match. Physics sub-steps finely (~30–60/s of
sim-time) for slingshot accuracy near bodies, decoupled from the network send
rate — the tick rate's *lower* bound is preview honesty, not CPU.

### 3.3 Determinism and the canonical board
The board is one canonical evolution (seed → identical bodies for every client);
determinism rules are fixed iteration order, seeded PRNG in state, no Map/Set
order or `Math.random` in sim code. The pragmatic cross-machine answer under
mutual gravity: server authority + **frequent cheap body-state keyframes** (only
~15–25 bodies) keep every client's board identical without demanding bit-exact
cross-engine floats; full bit-determinism is scoped as a replay/test tool
(§12), not a live-play requirement.

### 3.4 System generation and stability validation
Match systems must survive 25–35 min without ejection or collision (legacy lost
comets to slingshot ejection). Defines a stability validator that simulates each
candidate system for **≥2–3× match length** and rejects any that eject, collide,
or leave a bounded orbital-radius **ratio band** before it ships, constraining
generation to validated-stable configurations — an architecture requirement
created directly by the mutual-gravity decision. This is the spec gameplay `02`
§6.3 cites for fairness-under-drift. **First Playable map class = the N-fold
rotational-symmetry generator** (agreed with gameplay `02` §6.3): the full
massive-body layout has cyclic C_N symmetry by player count, so the N home slots
are exact rotational images of each other and stay dynamically equivalent as the
board precesses — geometry-guaranteed fairness that still evolves. Symmetry is
rotational, not mirror, because orbits have handedness (a reflection flips orbit
direction). Interface: the generator emits N equally-spaced, dynamically-
equivalent home slots; **team-to-slot assignment is gameplay's lever, not the
generator's.** The validated-bounded *asymmetric* generator (variety/casual
maps) is Vision-tier, lower priority.

### 3.5 Burns as discrete impulse events; delta-v and fuel
Burns are discrete impulse events (not held continuous thrust) — the rule that
makes both "coast on rails between burns" legible and sparse-burn-event
networking possible. Fuel is a consumed per-unit budget; fuel-as-cargo
logistics (tankers/depots) is modeled as proximity transfer events (mechanical
detail → gameplay `02` fuel-as-cargo section).

### 3.6 Trajectory prediction and queries (evaluate vs. solve)
Two cost tiers, and the distinction is load-bearing. **Live/cheap:** coast
previews for own units *and* currently-scouted enemy arcs, computed by
integrating the board once per frame and caching it (shared across all previews)
— cheap but not drift-free, so preview horizon is bounded by client/server board
divergence and reset by body keyframes. **Throttled:** transfer-window /
time-to-intercept *solves* are search problems (many forward integrations),
exposed as on-demand player-invoked queries, never per-tick-per-unit.

### 3.7 Lagrange points and the L4/L5 stability spike
L-point positions are recomputed from live body positions each frame (cheap) but
they move under mutual gravity. Whether a unit can *park* metastably at L4/L5
under our actual mass ratios + multi-planet perturbation is an owned prototype
spike (§12); if it fails, the fallback is a delta-v-bleeding "Lagrange fortress."
Lagrange staging is Vision-tier, gated on this spike.

## 4. Entity and data model

Single typed-array particle store: a unit's entity index is its particle index,
with parallel component arrays (owner, faction, unit-type, hp, fuel, targeting,
etc.). Projectiles are particles distinguished by type — so they draw from the
same ≤600 ceiling as units.

### 4.1 Factions as data (doctrine dial + signature verb)
Faction identity is per-unit tunable parameters (thrust, fuel efficiency, mass,
sensor range) plus one signature verb — no per-faction branches in hot loops, so
the sim stays uniform and fast. Cross-ref gameplay `02` for the dial values and
verb specs; the syndicate's sensor-denial verb is deferred (see §6.3).

## 5. Combat, targeting, and projectiles

Server-authoritative targeting and hit resolution; kinetic damage scales with
closing velocity (both velocities already in state). Targeting is O(units²)
naive — comfortable at the unit ceiling but the first thing needing spatial
partitioning if counts ever grew.

### 5.1 The unit-count ceiling as a hard invariant
~50–60 units/player, ≤~600 total live particles, is a shared perf/legibility
line; **no faction may raise N** (haulers win by cheaper/faster churn, not more
simultaneous units). This invariant is what makes every CPU and bandwidth budget
below hold.

### 5.2 Projectile budget
Projectiles ride the same particle store and are budgeted separately with hard
lifetime caps. The binding limit is a local density cap in the contested
(most-observed) zone — where frame-density, icon-legibility, and multi-client
bandwidth all peak together — co-derived with gameplay `02` and ux `04`.

## 6. Fog of war and per-player visibility

Server computes per-player visibility each tick — sensor range plus
body-occlusion (segment-vs-circle) — O(players × units × bodies), affordable at
our counts and the single biggest *new* system with no legacy equivalent. This
is both a gameplay pillar and the mechanism that makes networking scale (§7.3).

### 6.1 Line-of-sight occlusion and sensor coverage
Celestial bodies block sight; coverage comes from units, structures, and relays.
Defines the visibility test and how coverage is aggregated per player/team
(teams are lobby-locked, so team visibility sets are static per match).

### 6.2 The Drift extraction pulse
Mining emits a detectable pulse that overrides concealment within range — a
sparse visibility event feeding the same per-player system. Mechanical detail
(range, duration, economy tie-in) is gameplay `02`.

### 6.3 Forward-compatibility for sensor denial (deferred)
The visibility system is designed so a unit can later be *withheld or degraded*
per-client (syndicate stealth/jamming), including decloak reconciliation against
client prediction — genuine netcode-trust work, deliberately out of First
Playable but not architecturally precluded.

## 7. Netcode and networking

Whole-state snapshots are dead (`00-vision.md` §architect open questions). The
replacement is burn-events + keyframes + fog-culled interest management + binary
encoding — the only approach that reaches 8 players.

### 7.1 Authority and tick model
Authoritative server owns the simulation; sim tick (15–30Hz internal) is
decoupled from network send rate (10–15Hz). Hard real-time, no pause in
multiplayer (solo/practice may pause) — so no distributed pause-authority is
needed for MP.

### 7.2 Transport: burn-events, unit keyframes, body-state sync
Clients receive sparse burn-events (id, dv, tick) and integrate coasts locally;
periodic unit keyframes correct drift; frequent small body-state keyframes keep
the board canonical (§3.3). Because units coast deterministically, this replaces
per-tick position streaming with event + keyframe traffic.

### 7.3 Interest management (fog-culled)
Each client receives only what its player can see (§6), so per-client traffic
scales with *visible* units, not total units — the core reason 8 players fit.
Defines join/leave-of-interest handling and how newly-visible entities are
keyframed in.

### 7.4 Client prediction, reconciliation, and interpolation
Client predicts its own units from issued burns and reconciles against
authoritative keyframes; other entities are interpolated between snapshots.
Defines the reconciliation policy (smooth correction vs. snap) and the honesty
guarantee that a drawn arc matches the server within the preview horizon.

### 7.5 Encoding and the bandwidth budget
Binary, quantized fields (positions/velocities to 16-bit, etc.) over the wire.
States the per-client and aggregate 8-player egress budget and shows it sits
well within browser-first downlinks once fog-culled — contrasted with the
legacy JSON whole-state cost that caps near 2v2.

### 7.6 Transport substrate
WebSocket baseline; evaluates WebTransport/WebRTC datagrams for unreliable
low-latency delivery of interpolatable state. Names the reliability split
(reliable for burn-events/keyframes, unreliable-OK for interpolated deltas).

## 8. Performance budgets

A per-tick millisecond budget across systems (physics, targeting, visibility,
combat, serialization) at N≈600 and 8 players, with headroom for GC. Establishes
the naive-implementation ceiling (~600–800 particles at 15–20Hz) and the point
at which spatial partitioning would be required.

### 8.1 Memory and allocation
Pre-allocated typed-array stores, no per-tick allocation in hot loops, GC-aware
patterns. States server memory per match and client memory targets.

## 9. Platform and technology stack

Client: browser, WebGL 2D renderer (pixel-art sprites, gravity-field overlays)
consuming the shared sim. Server: a fast TS runtime running the authoritative
tick. Each choice is justified against the constraints, not inherited from
legacy — legacy's stack is prior art, not a mandate.

### 9.1 Server runtime and concurrency
Single-threaded tick is sufficient at our budgets; documents whether/when Worker
threads or multiple match processes per host are needed for horizontal scale
(many concurrent matches), distinct from single-match cost.

### 9.2 Client rendering integration
How the renderer consumes interpolated/predicted state and draws the field
(trajectory arcs, L-point markers, gravity contours) without coupling render to
sim. Detailed visual spec is ux `04`.

## 10. Lobby, sessions, and match lifecycle

8-player rooms supporting any team composition (lobby-locked teams, no in-match
diplomacy), match start/seed distribution, reconnection, and spectators.
Elimination lifecycle: losing a home base kills production but remnant units
fight on until fuel runs out, then the player transitions to spectator.

### 10.1 Reconnection and spectators
Rejoin gets a full keyframe of the visible set; spectator visibility policy
(full board vs. fog-limited) is defined here with its bandwidth implication
(spectators grow as players are eliminated).

## 11. Authority and anti-cheat

Server-authoritative model: clients send intents (burns, build/queue orders),
server validates ownership/legality at tick time and is the sole source of
outcomes. Fog is enforced server-side (a client is never sent what it shouldn't
see), which is both anti-cheat and the bandwidth mechanism.

## 12. Testing, tooling, and prototype spikes

Determinism tests, replay from seed+input-log, a headless sim harness, and the
system-stability validator (§3.4). Lists the pre-production/early prototype
spikes this doc commits to — chiefly the **L4/L5 stability spike** and a
**micro-benchmark** converting the analytical budgets (targeting, visibility,
bandwidth) into measured numbers.

---

# Part 2 — First Playable (the MVP cut)

The smallest build that proves the core loop end-to-end for real players, with
every deferral marked. In scope and explicitly out of scope, per subsystem.

## 2.1 In scope
Authoritative mutual-gravity sim with the canonical-board + body-keyframe model;
3 factions via doctrine dial + signature verb; burn-events/keyframes networking
with fog-culled interest management and binary encoding; per-player occlusion
fog; kinetic + basic combat; fuel-as-cargo at a reduced cut (e.g. depots without
full tanker micro — align with gameplay `02`); elimination with remnant fleets.

**Player count — infrastructure vs. balance validation (reconciled with gameplay
`02` Part II).** First Playable's *engine* supports up to 8 players in any
composition and is exercised at 8, because the load-bearing technical risks
(bandwidth under fog-culling, per-player visibility cost, the unit-count ceiling)
only de-risk at full scale — a netcode that only ever ran at 1v1 is unproven
where it matters. Separately, *balance/design validation* sequences upward from
1v1 and small symmetric team/FFA formats before full-8 play is tuning-guaranteed.
One truth for an implementer: **build and test for 8; tune from small.**

## 2.2 Deferred to post-MVP / Vision
Syndicate faction and sensor-denial/stealth netcode (§6.3); Lagrange metastable
parking (pending the spike, §3.7); spatial partitioning for targeting/visibility
(unneeded at the ceiling); WebTransport substrate if WebSocket suffices;
advanced reconciliation smoothing beyond a working baseline.

## 2.3 First Playable risk register
The load-bearing risks whose failure would force a redesign: mutual-gravity
determinism/drift at 8 players, bandwidth under real fog-culling, and
system-stability tuning. Each maps to a §12 spike or an early vertical slice.

---

# Part 3 — Open Questions

Explicit, nothing hidden in prose. Each is owned and, where it blocks another
doc, cross-referenced.

- **Determinism strategy under mutual gravity:** body-keyframe frequency vs.
  acceptable preview-horizon divergence — what keyframe rate keeps arcs honest
  without blowing the bandwidth budget? (Blocks §3.3/§7.2 numbers.)
- **System-stability tuning:** can we author fun, readable systems that are also
  ejection/collision-free for 35 min, or does stability over-constrain level
  design? (Depends on gameplay `02` map/economy needs.)
- **Cross-machine float determinism scope:** is server-authority + keyframes
  enough for live play, reserving bit-determinism for replays — or do replays
  themselves demand bit-exactness we must engineer for? 
- **Tick/sub-step rates:** the concrete internal sub-step and network send
  numbers, pending the micro-benchmark spike (§12).
- **Transport substrate:** WebSocket vs. WebTransport datagrams — decision
  criteria and fallback. 
- **Server scale-out:** matches-per-host and the concurrency model for running
  many simultaneous games (distinct from single-match cost).
- **L4/L5 stability:** the spike outcome and whether Lagrange fortresses
  graduate from Vision-tier (§3.7). Blocks a gameplay `02` positioning mechanic.
- **Projectile budget number:** the concrete local-density cap, co-derived with
  gameplay `02` and ux `04`.
- **Spectator visibility policy:** full board vs. fog-limited, and its bandwidth
  cost as the eliminated-player pool grows.
