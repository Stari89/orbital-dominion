# 03 — Technical Architecture

> **Status:** Living document, last revised 2026-07-12 for the three-faction
> revert (see `notes/faction-revert-brief.md`); conforms to `00-vision.md` and
> the decision log in `decisions.md`. This revision retires the four-faction
> (Trammel/Grubstake/Lambent/Longview) references below and adds two owned
> mandates: the **unit-ceiling spike** (§5.1) and the **modular-ship-construction
> data model** (§4.2). The design is described as one continuous whole, iterated
> on until it's right — not a staged plan: §1–12 are the full technical design,
> §13 lists known gaps and deferred capabilities, §14 the top implementation
> risks, §15 open questions. Cross-references to sibling docs are by section:
> gameplay `02-gameplay-design.md`, ux `04-ux-design.md`, lore `01-lore-bible.md`.

## How to read this document

The architecture exists to make one sentence true and cheap: *up to 8 players
commit units to trajectories on one live, mutually-gravitating board, and every
client sees the same board and the same outcomes.* Three forces set every
decision below — **determinism under mutual gravity**, the **unit-count
ceiling**, and **network bandwidth at 8 players** — and they are named wherever
they bind. The ceiling is no longer a fixed number we can just cite: the
2026-07-12 revert to legacy's three literal faction doctrines (Collective
swarm / Hegemony few / Dominion heavies) re-opened it, under the mandate
*"swarms must feel overwhelming."* **An architect-owned spike (§5.1)** finds
the highest netcode-survivable count and decides uniform vs. per-faction; the
baseline numbers used elsewhere in this document (~50–60/player, ~600 total)
are the **prior provisional planning figures**, kept where the math is
illustrative, and explicitly superseded by the spike's output. Where the
design owes another document a number or takes one from it, the dependency is
called out inline rather than buried; the honest feasibility calls (what we are
*not* sure of yet, and which spike settles it) are collected in §15 (open
questions) and cross-referenced from the sections they gate.

The recurring engineering theme is that **motion in this game is
reconstructable, not streamed.** Units coast on deterministic rails between
discrete burns; kinetic rounds coast between firing and impact; the board itself
evolves from a seed. That single property is what lets a several-hundred-particle,
8-player, real-time simulation fit inside a browser-first bandwidth budget, and
it is the thread that ties netcode, prediction, and the performance budgets
together — and it is also *why* the unit-ceiling spike (§5.1) is worth running
rather than assuming: reconstructable motion is cheap per unit, so the ceiling
is a genuine open question, not a foregone one.

---

## 1. Scope, non-goals, and the driving constraints

This document owns the **simulation** (physics, entity model, combat
resolution), the **netcode** (authority, transport, prediction, interest
management), the **platform** (client and server runtime, rendering
integration), and the **performance budgets** (per-tick CPU, memory, and
per-client/aggregate bandwidth). It also owns the two prototype spikes the
mutual-gravity decision created — the L4/L5 stability spike and the
system-stability validator (§12).

It explicitly does **not** own game balance, economy tuning, faction dial
values, or signature-verb design — those are gameplay `02`. It does not own
visual design, overlay styling, or the readability numbers — those are ux `04`.
It does not own fiction or naming — lore `01`. Where those documents need a
technical guarantee (that factions can be pure data, that the board is bounded,
that a projectile is cheap on the wire), this document supplies it and cites
theirs for the values.

### 1.1 Fixed constraints inherited from the vision

Non-negotiable, restated so the doc is self-contained:

- **Browser-first, authoritative server.** The client renders and predicts; the
  server is the sole source of truth and outcomes.
- **Restricted n-body with mutually-gravitating primaries.** Star, planets, and
  moons gravitate on each other — the board is a live n-body system. Units are
  massless: they feel the full field, exert nothing on it.
- **Up to 8 players, any composition.** 1v1 through 8-way FFA and every team
  split between; teams are lobby-locked, no in-match diplomacy.
- **25–35 minute matches**, elimination win (destroy every opposing home base).
- **Hard real-time, no pause in multiplayer** (solo/practice may pause).
- **A unit ceiling exists and is architect-spiked, not a fixed uniform number.**
  Reverted from the prior "~50–60/player, a design invariant" stance — the
  restored literal faction doctrines (Collective swarm / Hegemony few / Dominion
  heavies) demand genuinely different counts, so the ceiling is set by
  feasibility (§5.1), and may be per-faction rather than uniform.

### 1.2 The mutual-gravity decision and what it costs us

The creative director overrode the architect+gameplay joint
recommendation of fixed Keplerian rails and chose **mutually-gravitating
primaries** (`00-vision.md` §Physics; `decisions.md` 2026-07-11 Physics),
accepting the costs for the sake of emergent primary-body drama. This document
owns the resulting bills and pays each in a named section:

- **Integration drift over a 35-min match** — bounded by a fixed-timestep
  symplectic integrator with fine sub-stepping (§3.2).
- **Cross-machine determinism** — the board can no longer be reconstructed from
  closed-form Kepler elements; it must be *integrated*, and floating-point
  integration is not bit-identical across engines. Resolved pragmatically by
  server authority plus cheap, frequent body-state keyframes (§3.3), with
  bit-exact determinism scoped down to a replay/test tool (§12).
- **System stability** — a mutually-gravitating system can eject or collide
  bodies (legacy lost comets to slingshot ejection). Resolved by tuning to a
  bounded, hierarchical regime and validating every shipped system (§3.4).
- **Preview honesty** — trajectory previews that used to be free from closed-form
  rails now depend on the client's integrated board matching the server's.
  Resolved by keyframe freshness and a bounded preview horizon (§3.6, §7.4, and
  Open Question #1).
- **Lagrange staging** — L-points now move continuously under perturbation, so
  metastable parking is no longer assumable. Downgraded to a spike-gated
  feature (§3.7, §12).

The crucial reframe that makes all of this affordable: **mutual gravity here is
not chaos.** We tune to a bounded, hierarchical regime (well-separated,
low-eccentricity orbits, small satellite mass ratios, no orbit-crossing of
massive bodies) that visibly perturbs — precession, wobble, resonance — but
stays bounded far beyond match length. Divergence from symmetry is slow and
quasi-periodic, not exponential. This is a hard canon guardrail for lore
(`01` §1.3, §7.4 — confirmed with loremaster) and the load-bearing assumption
behind determinism, stability, and preview honesty alike.

## 2. System topology

The end-to-end shape is three process roles and one shared library:

```
   Browser client ─┐                         ┌─ Browser client
   (render +       │   WebSocket (baseline)  │   (render +
    prediction)    ├────────────────────────►│    prediction)
                   │   ◄── fog-culled state   │
        ▲          │                          │
        │          ▼                          │
        │   ┌──────────────────┐              │
        └───│  Game server     │──────────────┘
   intents │  (authoritative   │  per-player state
  (burns,  │   tick, per-match │  (only what each
   orders) │   process)        │   player can see)
           └──────────────────┘
                   ▲
                   │ create / join / seed
           ┌───────┴────────┐
           │ Lobby / room   │  8-player any-composition
           │ service        │  matchmaking, seed issue
           └────────────────┘

   Shared TypeScript simulation package
   (physics + game logic) — imported identically by
   client (prediction) and server (authority).
```

Process boundaries and what crosses each:

- **Client → server:** *intents only* — burn requests, build/queue orders,
  query requests. Never positions or outcomes. Small, sparse, reliable.
- **Server → client:** *fog-culled authoritative state* — burn-events, unit
  keyframes, body-state keyframes, projectile fire/despawn events, and combat
  results, filtered to that player's visible set (§6, §7.3). Binary-encoded.
- **Lobby ↔ server:** room formation, team/faction lock, seed distribution,
  reconnection tokens. Out of the hot path.

### 2.1 The shared-simulation package

The physics and game logic live in **one TypeScript package run on both ends.**
This is the prerequisite for client-side prediction and honest trajectory
previews: the client can only draw the arc the server will fly if it runs the
same integrator over the same board. The server imports it as authority; the
client imports it for prediction and preview.

Any code entering this package must meet the determinism obligations in §3.3:
fixed iteration order, seeded PRNG carried in state, no `Math.random`, no
iteration over `Map`/`Set` insertion order in ways that affect results, no
wall-clock reads. The package is pure with respect to its state and inputs —
given the same state and the same input event, it produces the same next state.
"Same" here means *reproducible per engine* for live play; bit-exact
*cross-engine* reproduction is a stronger property reserved for the replay tool
(§3.3, §12).

## 3. Simulation model

### 3.1 Physics: the mutually-gravitating board + massless units

Two populations with deliberately asymmetric cost:

- **Massive bodies** (star, planets, moons — roughly **15–25** per match)
  integrate under **mutual gravity**: every body pulls on every other. This is
  **O(bodies²)** per step — with ~25 bodies that is ~625 pairwise force terms,
  which is cheap precisely because bodies are few. This population is what makes
  the board a live n-body system.
- **Massless units and projectiles** (up to the total-store ceiling — ~600 at
  the pre-revert Hegemony/Dominion-scale baseline, architect-spiked and
  provisionally ~1,800–2,000 at the Collective-mirror worst case, §5.1) feel
  every body but exert force on nothing — not on bodies, not on each other.
  This is **O(particles × bodies)**, linear in particle count regardless of
  which figure applies (~600 × 25 ≈ 15,000 force terms per step at the
  baseline, ~2,000 × 25 = 50,000 at the worst case — either way cheap because
  the cost is linear, not quadratic, in particle count). Because units don't
  gravitate on each other, there is no O(N²) *physics* cost; the only O(N²)
  cost in the sim is combat targeting (§5), which *is* sensitive to which
  ceiling figure applies (§5.1).

This split is the whole affordability argument for a rich gravity field: the
expensive many-body coupling is confined to the ~25 bodies, and the gameplay
particles — whatever their count, baseline or swarm-scale — ride the field
linearly. It also directly serves fairness:
because no unit ever perturbs a body, **the economy can never move the board**
(a hard canon "no" for lore `01` §1.3, and a determinism/grief protection) — the
board's evolution depends only on the seed, never on play.

### 3.2 Integrator, fixed timestep, and sub-stepping

The board integrates with a **fixed-timestep symplectic-style integrator**
(velocity-Verlet as the baseline; a higher-order symplectic or a
Verlet-with-finer-substep scheme if the micro-benchmark shows drift is too high
near close approaches). Symplectic integration bounds *energy* error over long
runs rather than letting it grow secularly, which is what keeps orbits from
spiralling in or out over a 35-minute match purely from integration artifacts.

The physics **sub-steps finely — on the order of 30–60 sub-steps per second of
sim-time** — decoupled from the network send rate. The lower bound on
sub-stepping is **not CPU, it is slingshot preview honesty**: at a coarse step a
unit whipping close past a body accumulates large integration error, so the
client's coast preview diverges from the server's path and the signature
slingshot play becomes dishonest (the legacy trap was a 60Hz physics constant
run inside a 10Hz server loop — the sub-step and the tick were conflated). Here
they are two separate knobs: sub-step fine for accuracy, tick and send coarse
for cost. Sub-steps are cheap (§3.1), so 30–60/s of sim-time costs little; the
exact number is a micro-benchmark output (§12, Open Question: tick/sub-step
rates).

### 3.3 Determinism and the canonical board

The board is **one canonical evolution**: a seed produces one body layout and
one trajectory for the primaries, and every client must see that same board.
Under closed-form rails this was free; under integration it is not, because
floating-point results differ across CPUs, browsers, and JS engines. We resolve
this in two tiers.

**Live-play tier (the committed approach): server authority + frequent cheap
body-state keyframes.** The server integrates the canonical board. Because the
board is only ~15–25 bodies, its complete state (position + velocity per body)
is tiny — a few hundred bytes even at full float32 precision (§7.5, and see the
precision split there). The server therefore sends the
**full body-state keyframe on every network send** (§7.2), and each client
re-anchors its local board to that authoritative state every send and integrates
forward from it for rendering and preview. This means the client's board is
never more than one send-interval stale, so cross-engine float divergence never
accumulates — it is reset ~10–15 times per second at negligible cost. We do
**not** require bit-exact cross-engine floats for live play; we make the board
so cheap to re-sync that we don't have to.

The determinism *rules* still apply to the shared package (§2.1) because
client-side prediction integrates forward between keyframes and must match the
server's forward integration closely over that short window: fixed iteration
order, seeded PRNG in state, no `Math.random`, no insertion-order iteration
affecting results, no wall-clock in sim. These rules make the *residual*
divergence over a sub-second window small; the keyframes erase it before it
grows.

**Replay/test tier (bit-exact, scoped down): §12.** A replay from
`seed + input-log` that must reproduce a match exactly — for debugging,
balance analysis, and determinism regression tests — is a stronger requirement
than live play needs. Whether we can guarantee bit-exact reproduction on a
*single* controlled engine (very achievable) is separate from cross-engine
bit-exactness (hard, and unnecessary if replays run on the server engine). The
decision to reserve bit-exactness for a controlled-engine replay tool rather
than demand it live is what keeps the netcode pragmatic. (See Open Question:
cross-machine float determinism scope.)

### 3.4 System generation and stability validation

A match system must survive 25–35 minutes with **no ejection and no collision**,
or the board that guarantees fairness instead destroys it. Legacy lost comets to
slingshot ejection; we exclude that failure mode by construction, then verify.

**The regime, by design.** Generation is constrained to the bounded,
hierarchical regime of §1.2: well-separated orbits, low eccentricity, small
satellite-to-primary mass ratios, and **no orbit-crossing of massive bodies**
(the specific thing that put legacy's comets inside a giant's Hill sphere). In
this regime, perturbation shows up as *visible drama* — precession, wobble,
resonance — while the configuration stays bounded far beyond match length.

**The validator.** Every candidate system is run through a **stability
validator**: a headless forward-simulation of the massive-body layout for
**≥2–3× match length** (≥70–105 minutes of sim-time for a 35-minute match) at
full physics sub-step rate, rejecting the candidate if any body **ejects**
(unbinds / exceeds a radius bound), any pair **collides** (approaches within a
sum-of-radii or Hill-sphere threshold), or any orbit **leaves its radius ratio
band** (wanders too far from its initial semi-major axis relative to its
neighbors). For symmetric systems (below) the validator additionally checks that
**C_N symmetry is preserved dynamically** — the N rotated copies remain rotated
copies within tolerance across the horizon — because that preservation *is* the
fairness guarantee. The validator emits pass/fail plus the measured drift
envelope, which gameplay and ux use to know how much the board actually moves.

**Where the validator runs — an honest cost call.** A single validation run is
cheap *relative to real time* (a headless 25-body integration runs many times
faster than realtime), but running it live at match-start, possibly across
several rejected candidates, is a risk to join latency. The committed approach
is therefore **offline-validated seed pools**: the stability-critical skeleton
(the C_N massive-body layout per player count) is drawn from a pool of seeds
validated ahead of time and shipped; per-match variety that does **not** affect
massive-body dynamics — resource placement, biome/skin, non-massive props,
starting fleets — is applied freely at match-start on top of a validated
skeleton. If the micro-benchmark spike (§12) shows validation is fast and
reliable enough to run live within join budget, live generation becomes a later
optimization; we do not depend on it. This keeps match-start cheap and stability
*guaranteed*, not hoped for.

**The committed map class — the N-fold rotational-symmetry generator** (agreed
with gameplay `02` §6.2–6.3). The full massive-body layout has **cyclic C_N
symmetry by player count**: the N home slots are exact rotational images of one
another, so they are dynamically equivalent at t=0 *and stay equivalent as the
board precesses*, because the symmetry is preserved by the dynamics themselves.
This is geometry-guaranteed starting fairness that still visibly evolves —
honoring the mutual-gravity override without sacrificing competitive integrity.
Symmetry must be **rotational (cyclic C_N), not mirror/dihedral**: orbits have
handedness (clockwise vs. counter-clockwise), so a reflection flips orbit
direction and breaks dynamic equivalence. Interface to gameplay: the generator
emits **N equally-spaced, dynamically-equivalent home slots** plus the
C_N-symmetric body field; **team-to-slot assignment (interleaved vs. adjacent,
uneven/FFA placement) is gameplay's lever, not the generator's** (gameplay `02`
§6.2, Open Question 3). Variety within symmetry stays large (body count, sizes,
types, radii, periods, resource/biome placement all vary within the symmetric
layout). This section is the spec gameplay `02` §6.3 cites for
fairness-under-drift.

The **validated-bounded *asymmetric* generator** (variety/casual maps that are
stable but not symmetric) is lower priority — it relies on the
same validator but drops the symmetry check, so starting fairness then leans
entirely on gameplay's force-concentration throttling (`02` §6.4) rather than on
geometry. Do not build it until the symmetric generator is solid.

### 3.5 Burns as discrete impulse events; the Δv fuel model

Burns are **discrete impulse events, not held continuous thrust** — a rule
locked in gameplay `02` §2.1 and load-bearing here for two reasons. First,
legibility: "commit a burn, then coast on rails" is only clean if the coast
between burns is a pure ballistic arc. Second, and critical for this document,
**it is what makes sparse-burn-event networking possible** (§7.2): a unit's
entire future between burns is reconstructable from `(state at last burn, burn
impulse, board)`, so the wire carries the *burn*, not the positions. Continuous
low-thrust would make every unit a per-tick position stream and collapse the
whole netcode model — so continuous thrust is architecturally excluded, not just
a design preference.

A burn is `(unit id, delta-v vector, execution tick)`.

**The Δv fuel model (director-locked 2026-07-12, replaces fuel-as-cargo).**
Fuel is a **per-unit Δv gauge**, and a burn of magnitude |Δv| costs that much
**1:1** — no rocket equation, no mass term. This is not new engineering risk:
legacy already implements exactly this primitive, proven in production —
`packages/shared/src/physics/types.ts` carries per-particle `fuel`/`maxFuel`
(and, separately, `energy`/`maxEnergy` for energy-based units, below) typed
arrays; `physics/delta-v.ts` `applyThrust` clamps a requested Δv to remaining
fuel and deducts 1:1; `ecs/burn.ts` `applyBurn` generalizes this to either pool
via `getBurnBudget`. We adopt this data model and consumption rule unchanged.
**Empty does not destroy the unit:** `applyThrust`/`applyBurn` return `false`
and leave velocity untouched, so an out-of-fuel unit **coasts on its current
trajectory, unable to maneuver** — a drifting, exactly-predictable particle,
not a wreck. This costs nothing new to guarantee: it's the same "massless,
exactly predictable while coasting" invariant (§1.1) already true of every
coasting unit; an out-of-fuel unit is simply one that coasts permanently until
resupplied.

**Fuel-as-cargo is retired.** Fuel is abstract per-unit, not a shipped/stored
resource — there is no propellant cargo hold, no depot inventory, no tanker
"capacity" in the old logistics-pillar sense (economy is Drift + minerals
only; lore/gameplay own that consequence). What replaces it is a **real-time
Δv-sharing mechanic**, per faction, not a stockpile-and-haul mechanic:

- **Home base is the unifying source; factions differ in distribution to the
  front.** All fuel/energy ultimately originates at the home base (§10); the
  three doctrines are three different distribution topologies over the same
  underlying primitive (below).
- **The Collective — peer-to-peer mesh.** Nearby friendly ships transfer Δv to
  each other; reserves relay outward from base through the connected swarm
  emergently — a ship cut off from any base-connected chain is stranded on
  what it's carrying, exactly like an empty-tank unit above.
- **Hegemony Corp — one shared energy pool.** A single `energy` budget per
  unit covers movement *and* weapons/shields — already legacy's proven model
  (`ecs/burn.ts` spends `energy` for thrust when `maxEnergy > 0`;
  `ecs/combat/attack.ts` spends the same pool's `energyCost` for firing —
  "movement and weapons share one pool" is implemented and shipped, not new).
  No self-regen; recharges only at the home base, slowly, at long range, **one
  unit at a time** (§3.5.2 below).
- **The Dominion — dedicated tanker units.** Large mobile Δv reserves transfer
  fuel to other ships on contact and refill at base themselves; overclock
  burns (the faction's signature verb, §4.1) draw extra ("thirsty") fuel.

The Collective's mesh and the Dominion's tankers reduce to **the same
underlying primitive** — a proximity-triggered Δv transfer between two units,
one losing, one gaining — differing only in topology (Collective: any two
nearby friendlies, symmetric-capable; Dominion: concentrated in one dedicated
hull type). That primitive is the one genuinely new sim surface the fuel model
introduces, spec'd next.

#### 3.5.1 The deterministic fuel-transfer primitive (new engineering surface)

A fuel-transfer event fires when two eligible units (per gameplay's faction
rules) are in proximity and gameplay's trigger condition holds. Two
requirements make it deterministic and cheap, both extensions of rules the
shared package already enforces (§2.1), not new ones:

- **Deterministic pairing order.** When more than one candidate partner is in
  range (e.g. three Collective hulls clustered), the rule selecting who
  transfers to whom, and how much, per tick must be a **fixed,
  order-independent function of unit state** — e.g. sort candidate pairs by a
  stable key (unit id, or distance with id as tiebreak), never by whatever
  order the particle store happens to iterate. This is the existing
  "no Map/Set iteration-order dependence" discipline (§2.1) applied to a new
  system, not a new rule.
- **Rate-bounded, not instantaneous-equalization.** A transfer moves a fixed
  amount (rate × dt) per tick, not "equalize both tanks now" — this makes the
  result simple, deterministic per-tick arithmetic (the same clamp-and-deduct
  shape as `applyThrust`) rather than a solve, and keeps a transfer exactly as
  cheap as a burn.

**Mesh connectivity (Collective-specific cost note).** "Relay outward from
base through the connected swarm" is a **reachability** question, not just
pairwise proximity — whether a given hull is topped up depends on whether it
sits on *some* chain of proximate friendlies back to a base-connected source.
Computed naively per tick this is a graph traversal (e.g. BFS from base-linked
seeds through the proximity graph) rather than an O(pairs) check. At the
unit-ceiling spike's provisional Collective envelope (§5.1, up to ~200/player)
this is still cheap — a BFS over a few hundred nodes is a fraction of a
millisecond, dwarfed by targeting (§8) — but it is a **real, if small,
addition to the per-tick cost model**, not folded into the pairwise-transfer
cost above. It is deterministic on the same terms (fixed traversal order,
e.g. by unit id) and does not change the netcode model below: connectivity
determines *whether* a transfer event fires, not how it's transmitted.

**Netcode.** A fuel-transfer event is `(giver id, receiver id, amount, tick)`
— structurally identical to a burn-event (§7.2) and rides the **same sparse,
reliable channel** already anticipated for it (§7.2, §7.6 both already list
fuel transfers alongside burns). No new transport primitive is needed. The
event is what *changes* fuel between corrections; the fuel *value* itself
already rides the existing unit-keyframe `hp`/`fuel` field at its normal
correction cadence (§7.5) — exactly parallel to how a burn-event changes
velocity between position corrections.

**Interaction with fog-culled interest management.** A transfer between two
units both visible to an observer serializes normally (both already in that
player's visible set, §7.3). A transfer involving a unit outside a given
observer's visibility simply isn't sent to them, identical to how any other
off-screen state change is already handled (§6) — no special case.

**Cross-machine determinism scope.** Same tiering as §3.3: live play only
needs each engine's forward computation to match the server's authoritative
value over a short window, because the server is authoritative and fuel rides
the corrected unit-keyframe (§7.5) — a transfer computed slightly differently
client-side for a frame or two self-heals at the next correction, exactly
like any other predicted quantity. Bit-exact cross-engine determinism (for
replay/debugging, §3.3/§12) is guaranteed by the same two rules above (fixed
pairing order, rate-bounded, plus fixed traversal order for mesh
connectivity) — no separate mechanism needed.

**Bandwidth impact.** Negligible, for the same reason burn-events are
negligible (§7.5): a transfer event is ~10 bytes, the same size class as a
burn or fire event, firing only when gameplay's proximity/trigger condition
holds — not every tick for every pair. A Collective swarm relaying fuel
through a chain of N proximate ships in one tick produces at most O(N)
transfer events that tick, bounded by the same "how many pairs can be mutually
proximate" geometry that already bounds combat-target density (§5) — well
inside the existing event-traffic budget line (§7.5's "~0.75–1.5 KB/s" already
has headroom for an additional sparse event type of this size; it does not
change the order of magnitude).

**Feasibility verdict: yes — deterministic and cheap.** This is the one
genuinely new sim surface the fuel model introduces, and it resolves onto the
existing event/keyframe architecture rather than requiring a new one. The one
real (if small) new cost is Collective mesh-connectivity reachability, noted
above, not the transfer arithmetic itself.

#### 3.5.2 Hegemony base recharge — a server-authoritative serialized process

Hegemony energy does not self-regen; it recharges only at the home base,
slowly, at long range, **one unit at a time**. This is a small, explicit state
machine the server owns, not a new simulation subsystem:

- Per home base, the server tracks **one active recharge target** (a unit id,
  or none) — a single mutable field, trivially deterministic since only one
  thing can be true at a time.
- Eligibility and queueing (which waiting unit becomes the next target when
  the current one finishes, tops out, or leaves range) is gameplay's rule to
  define; architecture's guarantee is that whatever the rule, it is
  expressible as a **deterministic function of (base state, eligible-unit set,
  tick)** — e.g. "nearest eligible unit by id-tiebreak distance" — with the
  same fixed-order discipline as §3.5.1.
- The recharge is a **rate-bounded per-tick increment** to the target's
  `energy` field while it remains the active target and in range — the same
  shape as the transfer primitive above (a bounded per-tick add instead of a
  bounded per-tick transfer-between-two-units), drawing from the base's
  effectively-unbounded reservoir rather than another unit's tank, gated
  one-at-a-time.
- **Netcode:** a steady per-tick trickle needs no event type of its own — the
  target's `energy` value already rides the existing unit-keyframe correction
  cadence (§7.5), so this costs nothing beyond what any unit's live-state
  field already costs. If gameplay wants a player-visible start/stop moment
  ("recharge begun/interrupted"), that's a cheap optional sparse event on the
  same channel — not required for correctness.

**Feasibility verdict: no new determinism or bandwidth risk.** Strictly
simpler than §3.5.1 (one recharge stream per base, not pairwise transfers),
server-authoritative by construction, rides existing keyframe correction with
no new event type unless gameplay wants one for UI feedback.

**Confirms: none of this threatens the mutual-gravity determinism budget or
the burn-event/keyframe netcode.** Fuel/energy is a per-unit scalar field,
exactly like hp — it doesn't touch the physics integrator (units still only
interact with the gravity field, §3.1; fuel gates *whether* a burn executes,
it doesn't perturb trajectories) and it travels on the event + keyframe
channels already budgeted in §7. The new work is entirely in the *rules that
update the scalar* (transfer, recharge, connectivity), not in a new transport
or a new physics coupling.

**Feasibility limits gameplay must respect (bounds, not gameplay's numbers):**

- Transfer and recharge rates must be expressed as *rate per tick* (converted
  at the tick rate, §3.2/§7.1) — never "instant equalize" or "instant
  refill" — to preserve the bounded-arithmetic determinism argument above.
  This is architecturally required, not a tuning preference.
- Any per-tick computation choosing among multiple candidate pairs/units must
  use a fixed, order-independent selection rule (stable sort key, e.g. unit
  id) — gameplay designs the rule, architecture requires the property.
- A "continuous fuel beam" design (rather than discrete per-tick transfer
  ticks) would reopen exactly the problem continuous thrust would (this
  section's opening argument) and should be avoided for the same reason —
  bounded, tick-shaped transfers are what keep this cheap and deterministic.

### 3.6 Trajectory prediction and queries (evaluate vs. solve)

Two cost tiers, and the distinction is load-bearing for both CPU and honesty.

**Live / cheap — evaluate.** Coast previews for the player's own units *and* for
currently-scouted enemy arcs (`00-vision.md` §Enemy paths shows scouted enemy
arcs, drawn speculative). These are computed by **integrating the board's future
once per frame and caching it**, then sampling that one cached board-future for
every previewed unit — own and enemy alike. One board integration
(O(bodies²)/step over the horizon) is shared across all previews, so the cost is
per-frame, not per-unit-per-frame. It is cheap **but not drift-free**: the
client's integrated board diverges from the server's over the horizon, so the
**preview horizon is bounded by acceptable divergence and reset by the body
keyframes** (§3.3). This is the mechanism behind the honesty guarantee (§7.4)
and the subject of Open Question #1, resolved in §7.4.

**Throttled / expensive — solve.** *Per-unit* transfer and time-to-intercept
*solves* are search problems: to answer "what burn gets **this unit** to that moon
cheapest, and when," the sim tries many candidate burn vectors and times and
forward-integrates each — tens to hundreds of integrations, tens of milliseconds
per query. These are exposed as **on-demand, player-invoked queries** (gameplay
`02` §2.9's solve half; ux `04` §7's planning-aid toolkit), throttled and
cached, **never recomputed per-tick-per-unit.** This is the single governor on
the "first-class on-demand queries" ambition: reading an ETA for an
already-chosen path is the cheap evaluate tier; *solving* for the path that
produces an intercept is the expensive tier and is rate-limited per player.

**Intermediate tier — ambient body-pair windows.** Between the two sits one more
thing, cheaper than the per-unit solve: "is a cheap A→B transfer geometrically
*open* right now?" is a **board-geometry** question (phase angle between the pair),
not a per-unit burn search, so it is computed per body-pair on a **coarse timer**
(~1–3 s) and stands as an always-on overlay. It approximates (flags an open
window; it does not solve the optimal burn), which is what keeps it cheap. Full
spec and the ux ruling are in §9.2 (iv).

### 3.7 Lagrange points and the L4/L5 stability spike

L-point positions are **recomputed from live body positions each frame** (cheap
closed-form given current body positions) and are owed to ux as addressable
first-class markers (ux `04` §3). But under mutual gravity the L-points **move
continuously** — there is no fixed rotating frame — so whether a unit can *park*
metastably at L4/L5 for a match-length window is genuinely uncertain and depends
on our actual tuned mass ratios plus multi-planet perturbation. The
mutual-gravity decision makes this *harder*, not easier, than the rails case.

This is an **owned prototype spike** (§12). Outcomes:

- **Pass** — a parked unit holds L4/L5 within a "parked" tolerance over match
  length with negligible station-keeping → Lagrange fortresses graduate cleanly
  and gameplay's §2.8 mechanic is included in the design as specified.
- **Partial** — it drifts, but a measured station-keeping delta-v/min holds it →
  the **"Lagrange fortress that slowly bleeds delta-v"** fallback (gameplay
  §2.8), and the spike reports the bleed rate so gameplay can cost it.
- **Fail** — unstable even with heavy station-keeping → Lagrange parking is cut
  from the design; general orbital positioning (high/low orbit, transient
  staging, gravity assists) carries the game regardless.

Lagrange staging is conditional on this spike's outcome; the rest of the
design does not depend on it. Any faction's Lagrange-fortress flavor (gameplay
`02` §2.8, faction TBD post-revert) is explicitly a grace note, not a faction
identity, for the same reason.

## 4. Entity and data model

A **single typed-array particle store** holds every gameplay particle. A
particle's entity index *is* its slot index into a set of parallel component
arrays: `owner`, `faction`, `unitType`, `hp`, `fuel`, `maxFuel`, `energy`,
`maxEnergy`, `posX/posY`, `velX/velY`, `targeting`, `flags`, and so on —
Structure-of-Arrays, pre-allocated to the ceiling, no per-entity object
allocation. This is prior art from legacy's typed-array ECS and is kept on
its merits (it is cache-friendly and GC-quiet — §8.1); legacy's *netcode* is
discarded, its data layout is not. The `fuel`/`energy` split is itself legacy
prior art (§3.5): every unit has a `fuel` budget, and energy-based units
(Hegemony, `maxEnergy > 0`) additionally draw movement *and* weapons from
`energy` instead — both fields exist on every row regardless of faction, kept
uniform for the same no-per-faction-branches reason as §4.1.

**Projectiles are particles distinguished by a type flag**, sharing the same
store and therefore **the same total-store ceiling** as units — a ceiling
that is architect-spiked, not a fixed ≤600 (§5.1 resolves this explicitly;
provisionally ~1,800–2,000 in the match-wide worst case). This unification
means one integration loop, one serialization path, and one memory budget —
and it is why the projectile budget is a real constraint rather than a
free-floating spawn pool (§5.2).

### 4.1 Factions as data (per-unit stat-row model + signature verb) — reverted to high asymmetry

**The three restored factions** (`00-vision.md` §Factions; lore `01` §4.2;
source `legacy/docs/.../2026-05-26-game-setting-design.md`): **the Collective**
(Linux — open-source swarm, modular self-repairing ships, no vulnerable
command ship), **Hegemony Corp** (Mac — premium integrated, few expensive
inflexible ships), **the Dominion** (PC — brute-force variety, overclocking
heavies). This revision retires the four-faction moderate-asymmetry model
(Trammel Guild / Grubstake Haulage / the Lambent / Longview Syndicate)
entirely; nothing below refers to it.

The 2026-07-12 revert also overrides the asymmetry stance: **moderate → high.**
The prior model gave every faction the same toolkit with a doctrine dial
(cost/speed/durability tradeoffs on otherwise-identical units). The restored
literal doctrines are not a dial — they are three different *construction and
combat identities* — which changes what "factions as data" can mean, faction by
faction:

- **Hegemony Corp and the Dominion still fit the pure per-unit stat-row model
  unchanged.** Faction identity is **per-unit tunable parameters** — thrust,
  fuel efficiency, mass, sensor range, cost, hp, weapon-family fit — plus **one
  signature verb** each (Hegemony: small roster of expensive self-contained
  units; Dominion: overclock-for-burst-power at self-damage risk, gameplay `02`
  §5 owns the verb mechanics and numbers). There are **no per-faction branches
  in the hot loops** (physics, targeting, visibility, serialization) for
  either: a unit of theirs is a fixed row of numbers, so the simulation stays
  uniform and fast no matter the matchup, and mirror matches are free. This is
  the architect-verified guarantee behind "factions are data, not code"
  (`00-vision.md` §Factions; gameplay `02` §5.1) for these two factions
  unchanged from the pre-revert model.
- **The Collective's modular construction does not fit the fixed-row model** —
  its units are assembled from player-chosen modules at build time, so "the
  row of numbers" is itself a build-time composition, not a faction constant.
  This is genuinely new engine surface, assessed in full in §4.2. The short
  answer: still data, not code, but a second tier of data (a ship's module
  *loadout*) sits above the per-unit stat row, and the hot loops still take a
  plain per-unit stat row — the composition step happens once, at build time,
  not per-tick.

Stat-row *values* and verb *specs* for Hegemony/Dominion are gameplay `02`
§5.2–5.6; this document guarantees only that they can be expressed as data
over the shared particle store without special-casing the engine. The
Collective's module *catalogue* (which modules exist, their stat deltas, build
costs) is also gameplay's; this document guarantees the *data model* modules
compose into is deterministic and wire-cheap (§4.2).

No faction currently plans a stealth/sensor-denial signature verb (that was
Longview Syndicate's, and Longview is retired with the four-faction model). The
per-client visibility-withholding capability the architecture already supports
(§6.3) remains available as a forward-compatibility note, not a commitment tied
to any of the three restored factions.

### 4.2 Modular ship construction (the Collective) — data model and feasibility

**Mandate (new, per the revert brief):** assess whether "factions as data, not
code" survives the Collective building custom ships from interchangeable
modules, and if so, spec the data model and its determinism/netcode
implications.

**Verdict: yes, still data — with one addition, not an exception.** A modular
ship is not a new kind of engine entity; it is a **normal particle-store row
(§4) whose stat fields are computed once, at build time, by summing module
contributions**, then frozen for that unit's lifetime (repairs and module
loss/replacement recompute it again at that event, not per-tick). The hot loops
— physics, targeting, visibility, serialization — never see modules; they see
the same flat `hp`, `fuel`, `thrust`, `sensorRange`, `weaponFit` fields every
other unit has. This preserves the no-engine-branches guarantee (§4.1) exactly:
modularity is front-loaded into a composition step, not smuggled into the
per-tick simulation.

**The data model.**

- **Module catalogue (gameplay-owned data):** a fixed table of module
  definitions — `{ moduleId, slotType, statDeltas, mass, buildCost, hp }` — no
  different in kind from the per-unit stat-row table Hegemony/Dominion already
  use (§4.1); gameplay owns the catalogue's contents and balance.
- **Hull chassis (gameplay-owned data):** a small set of Collective hull
  frames, each exposing a fixed number of typed **module slots** (e.g.
  propulsion, weapon, sensor, structural). A slot's type constrains which
  modules can fill it; slot count is what bounds build complexity (a hull
  cannot become arbitrarily powerful by stacking unbounded modules).
- **Loadout (the per-ship instance data):** `(hullId, moduleId per slot)` — a
  short, fixed-length list, one entry per slot. This is the *entire*
  additional state a Collective ship needs beyond the standard unit row; it is
  tiny (a handful of small integers) because slot count is bounded by the
  hull.
- **Build-time composition:** at construction, the server (authoritatively)
  sums the chosen modules' `statDeltas` onto the hull's base stats and writes
  the result into that unit's normal particle-store fields. From that instant
  the unit is indistinguishable, to every hot-loop system, from a Hegemony or
  Dominion unit — same fields, same layout, same cost model (§8). The loadout
  itself is retained alongside the unit (a small side table keyed by unit
  index, not in the hot per-tick arrays) purely so damage/repair/UI can
  reference it.

**Determinism.** Composition is pure arithmetic over a fixed catalogue — sum of
`statDeltas`, deterministic order (iterate slots in a fixed hull-defined order,
never map/set iteration, per the §2.1 rules) — so two engines building the
same loadout from the same catalogue produce bit-identical stats. This is
strictly *cheaper* to keep deterministic than the physics integrator, because
it runs once per build event, not every sub-step.

**Netcode.** A build/modify order is an **intent**, exactly like a burn (§7.1,
§11): the client proposes `(hullId, slot→moduleId list)`, the server validates
legality (owned modules, cost, slot compatibility) and, on acceptance, emits a
**build-event** carrying the loadout — the same sparse, reliable channel as
burn-events and fuel transfers (§7.2), not a new stream. The event is small
(hull id + one small int per slot) regardless of how "powerful" the resulting
ship is, because it carries the *recipe*, not the computed stats — the
receiving client (owner and any observer who can see the ship, §7.3) computes
the same summed stats locally from the same catalogue, so **stat data for a
modular ship never crosses the wire** beyond the loadout itself. This keeps a
Collective ship exactly as cheap on the wire as a Hegemony or Dominion one:
the unit keyframe (§7.5) is the same fixed ~12 bytes regardless of faction,
because keyframes carry live state (hp, fuel/energy, position), not the
loadout that produced its stat baseline.

**Self-repair implication (flagged for gameplay).** The Collective's "no
vulnerable command ship, self-repairing" identity implies module-level damage
and in-field repair/replacement — i.e., a loadout can change *mid-match*, not
just at build time. Architecturally this is the same build-event channel
reused for a "reconfigure" event, so it is not a new netcode primitive; the
open item is gameplay's to spec (rates, in-field repair triggers, and any
support requirement — home-base proximity, mesh connectivity, etc., §3.5),
and this document's guarantee — reconfigure is an event, recomposition is
deterministic and cheap — holds for any rate gameplay picks.

**What this does not do.** It does not let the Collective raise the unit-count
ceiling by being "cheaper per unit" — module composition changes a unit's
*stats*, not its footprint in the particle store, targeting cost, or fog cost
(§5.1, §8), each of which is still one row regardless of loadout complexity.
Nor does it reopen "no per-faction branches in the hot loops" (§4.1): the
composition step is a pre-tick build-time cost, off the simulation's critical
path entirely.

## 5. Combat, targeting, and projectiles

Combat is **server-authoritative**: the server owns target selection and hit
resolution and is the sole source of damage outcomes. Kinetic damage scales with
**closing velocity**, which is free to compute because both particles' velocities
are already in state (the relative-velocity dot product at impact). Energy
weapons are hitscan along a line-of-sight test; missiles (a future weapon
class, not yet specified) are guided particles with their own fuel. Target
acquisition is **O(units²)** in the naive form — every unit considering every
candidate — which is comfortable at the Hegemony/Dominion-scale baseline and
is the **first thing that would need spatial partitioning** once counts run
at the Collective's higher provisional cap (§5.1, §8). We do not build the
partitioning by default (§13); §5.1's spike decides whether it must be pulled
forward for the Collective specifically.

### 5.1 The unit-count ceiling — an architect-owned spike (reopened 2026-07-12)

**Mandate (revert brief):** the prior "~50–60/player, ≤~600 total, a design
invariant" stance is retired — Vision now calls it "architect-spiked, no
longer a fixed uniform number." The literal restored doctrines demand it:
Collective swarms must "feel overwhelming," Hegemony fields a deliberately
small elite roster, Dominion sits somewhere heavier-but-fewer than the swarm.
A single uniform N cannot serve "overwhelming swarm" and "small elite roster"
as identities at once — one of them would be reading as a compromise. This
section owns the spike: the methodology, the variables, the provisional
envelope, and a defensible stance gameplay (fairness) and ux (legibility) can
build against now, ahead of the measured result.

**What actually bounds N (the variables, restated from §8/§7 so this section
is self-contained).** Four independent costs converge on the same N, and the
*lowest* of them binds:

1. **Targeting, O(N²)** across the whole match (§8) — the dominant CPU cost,
   and the one most sensitive to N: doubling N quadruples this line.
2. **Fog/visibility, O(players × N × bodies)** (§6) — linear in N but
   multiplied by 8 players and ~25 bodies, so it scales fast with total match
   population.
3. **Per-client bandwidth** — scales with each player's *visible* set, not
   total N (§7.3), but a faction built to swarm will put more of its N in
   front of an observer at once than a faction built to field few, so a swarm
   faction pushes this harder per point of N than an elite faction does.
4. **Local icon/legibility density** (§5.2, ux `04` §11) — the ~150
   concurrent-icon ceiling per contested region. This is ux's line, not
   architect's, but it interacts directly: ux's existing fleet-abstraction
   fallback (§5.2 — "above the ceiling, units collapse to sub-fleet markers")
   is the release valve that lets a swarm faction's *raw* per-player N run
   higher than its *locally rendered* count, so this cost does not have to
   cap N by itself — it caps what's drawn, which ux owns.

**Provisional stance: caps are per-faction, not uniform.** Reasoning: (1) the
vision-mandated identities are incompatible with one shared N by construction;
(2) targeting/fog costs (items 1–2) are driven by the **match-wide total**,
which is a function of the *worst-case faction mix* (an 8-player all-swarm
mirror match), not the average — so a per-faction model lets Hegemony/Dominion
matches run comfortably under budget while the swarm-mirror case is the one
actually benchmarked against the ceiling; (3) a single number set low enough
to survive an 8-way Collective mirror would starve Hegemony/Dominion's design
space for no reason, and a number set high enough to serve Hegemony would
under-deliver "overwhelming" for the Collective. The shared invariant that
**does** survive the revert unmodified: **no faction may exceed its own
assigned cap**, and the match-wide worst case (all 8 players on the
highest-cap faction) is the number every CPU/bandwidth budget in §8/§7 must be
re-derived against, replacing the old flat ~600.

**Provisional envelope (quotable, pending measurement):**

| Faction | Doctrine driver | Provisional per-player cap | Rationale |
| --- | --- | --- | --- |
| **The Collective** | swarm must feel overwhelming | **~120–200** | High end set by "overwhelming"; the binding cost at this end is targeting/fog (items 1–2), which is why the design likely lands nearer 120 (naive O(N²), no partitioning, §8) with room to grow toward 200 only if spatial partitioning (§8, not built by default) is pulled forward specifically to serve this faction. |
| **The Dominion** | heavy, few-dozen overclocking tanks | **~40–60** | Close to the old flat baseline — this faction was never the reason the ceiling reopened. |
| **Hegemony Corp** | deliberately small elite roster | **~15–25** | Bounded from *below* by playability (an elite roster that's too small stops being a strategic army), not from above by cost — this faction is nowhere near any technical ceiling. |

**Match-wide worst case to benchmark:** 8-player all-Collective mirror at the
high end of its range (~1,600 total particles) is the new stress scenario that
replaces the old "~600 total" assumption everywhere in §7/§8's budgets — this
is the number the spike must actually run through the headless harness (§12),
not the mixed-faction average. A Hegemony-heavy match (8 × ~25 ≈ 200 total)
sits far under every line in §8 by comparison; it is not the risk case.

**Resolving the ≤600 store-allocation ceiling — this is a hard "not still
600," stated unambiguously so gameplay `02` can align.** The particle-store
allocation size (§4), the "same ceiling" projectiles share with units (§4,
§5.2), and every "~600" figure elsewhere in this document (§3.1, §8) are the
**pre-revert Hegemony/Dominion-scale baseline**, not a figure that survives the
revert unchanged. The store must be **sized to the spike's confirmed
match-wide worst case**, provisionally **~1,600 units** (8 × ~200 Collective)
**plus projectile headroom on top** — i.e. a provisional total store
allocation on the order of **~1,800–2,000 particles**, not ≤600. This also
means **§5.2's projectile-vs-unit split does not merely shift within a fixed
~600** in a Collective-heavy match: the store itself grows, and §5.2's "global
perf outer bound" derivation (worst-case units against total ceiling, leaving
projectile headroom) must be re-run against the Collective's confirmed N and
its own separately-budgeted projectile headroom, not backed out from 600.
Every other document citing this doc's "≤600 particle ceiling" as fixed is
citing a superseded number.

**Method:**

1. Run the headless sim harness (§12) at the worst-case scenario (8-player
   Collective mirror) sweeping N per player from the current baseline (~50)
   up through ~200, measuring per-tick targeting cost, fog cost, and total
   tick time against the ~50–66 ms tick budget (§8).
2. In parallel, measure per-client bandwidth (§7.5's model, re-run at the
   swept N) for the same scenario, since a swarm clash concentrates units in
   one contested, multi-observer zone — the worst case for both icon density
   and egress simultaneously (§5.2's "three costs peak in the same place"
   argument applies to the Collective specifically).
3. The ceiling for the Collective is the **lower of**: the N where tick time
   exceeds budget, the N where per-client egress exceeds the ~25–50 KB/s
   provisioned ceiling (§7.5), or the N where ux's local icon ceiling forces
   fleet-abstraction so aggressively that "overwhelming swarm" stops reading
   as *units* and starts reading as *fog* (a legibility floor, ux's call —
   architect supplies the icon-count number, ux rules on whether it still
   reads).
4. Hegemony and Dominion do not need the sweep — their provisional caps are
   already comfortably under every line in §8/§7 at the current baseline; the
   spike only needs to confirm the Collective's high end and re-run the §8/§7
   budget tables at the new match-wide worst case.

**Handoff.** Gameplay fits fairness around this — a bounded, elimination RTS
where one faction fields 4–8× another's raw unit count needs a fairness
argument that isn't "equal army size" (gameplay `02`, deferred to architect's
number per the revert brief). Ux fits swarm-scale legibility and
fleet-abstraction thresholds around whichever end of the Collective range the
spike lands on (ux `04`). Neither is blocked from starting: the provisional
envelope above is stable enough to design against, and only the Collective's
exact top end is genuinely unresolved pending the spike.

### 5.2 Projectile budget

Projectiles ride the same particle store and are budgeted against the same
ceiling, with hard **lifetime caps**. This section co-derives the budget with
gameplay `02` §4.2 and ux `04` §11/OQ2; the architect contribution is the
bandwidth and encoding analysis, and it changes where the binding limit sits.

**Note on the numbers below (post-revert).** This math still uses the
pre-spike baseline (~50 units/player, ~600 total) because it holds unmodified
for Hegemony and Dominion combat under the provisional envelope (§5.1) — it is
not a stale carry-over, it is the correct case for two of the three factions.
The harder case — a Collective swarm clash, where per-player N and therefore
local unit-icon density run well above this baseline — is exactly what §5.1's
spike must re-derive this section's local-legibility argument against; the
formula (`firing units in zone × fire rate × flight time`) carries over
unchanged, only the input N changes for that faction.

**Kinetic rounds are fire-events, not streamed.** A kinetic round is fired with
an impulse and then **coasts the gravity field exactly like a unit between
burns.** So on the wire it costs **one spawn-event** `(shooter id, muzzle
velocity, tick)` **plus one despawn event** (hit or expire) — clients integrate
the coast locally, the identical trick to burn-events (§7.2). There is **no
per-tick position streaming for projectiles.** This holds *only if flight time is
short*, so that client/server board divergence over the round's life stays under
the honesty tolerance (§7.4) and the server stays authoritative on the hit. The
consequence is decisive: **bandwidth is not the binding constraint on
projectiles** given a short lifetime cap.

**Three costs that peak in the same place.** Projectiles cluster in the contested
zone, where three costs coincide: frame density (perf), concurrent icon count
(ux legibility), and multi-client egress (bandwidth — the contested zone is
where several players' fog footprints overlap, so a projectile there is
serialized to more clients than one in empty space, §7.3). The
fire-event encoding removes bandwidth from the binding set (it reduces per-round
egress to two events over the round's life, times observer count — where a
round's observer set is inherited from its shooter and target, §6), leaving the
budget set by the **global perf headroom** as an outer bound and the **local
legibility cap** as the realistic binding limit:

- **Global perf outer bound ≈ 200 concurrent projectiles — at the
  Hegemony/Dominion-scale baseline.** Worst case units = 8 players × ~50 = ~400,
  against the ~600 baseline store ceiling, leaves ~200 particle headroom
  system-wide. This binds only if a battle somehow spreads max fire across the
  whole board at once — rare. **This derivation does not carry over to a
  Collective-heavy match unmodified:** at the Collective's provisional ~200/
  player cap, 8-player worst-case units alone (~1,600) already exceed this
  baseline's total store, so the store is sized larger (§4, §5.1) and
  projectile headroom for that scenario must be re-derived against the
  Collective's confirmed N and its own store allocation, not backed out from
  600. Pending that, treat the swarm faction's global projectile headroom as
  an open figure, not this baseline's ~200.
- **Local legibility — the binding limit (locked with ux `04` §11 and gameplay
  `02` §4.2).** Concurrent rounds in a zone ≈ `(firing units in zone) × (fire
  rate) × (flight time)`. ux's per-contested-region legibility ceiling is
  **~150 total concurrent icons = ≤~50 distinct clickable unit icons + ~100
  projectiles** (above that, fleet-abstraction collapses units to sub-fleet
  markers and projectiles read as noise). Gameplay's enforcement levers land the
  worst case exactly there: **kinetic flight-time `T_life` = 4 s** and **per-mount
  fire rate `R_fire` ≈ 0.4 Hz** (1 round / 2.5 s), so each firing mount holds
  `ceil(T_life × R_fire) ≈ 2` live rounds. Force-concentration throttling and
  anti-deathball keep one contested orbit to ~40–60 combatants; ~50 firing →
  **~100 live rounds + ~50 unit icons ≈ 150 concurrent icons** — right at ux's
  ceiling by construction. Units and projectiles share that one local icon budget.

**Bandwidth confirmation for the worst-case zone (architect's ask answered).**
Do ~100 concurrent rounds in a single fog-overlapped contested zone fit egress?
Yes, comfortably. With `T_life` = 4 s, ~100 live rounds means ~25 spawn + ~25
despawn events/s in that zone × ~10 bytes ≈ **~0.5 KB/s of projectile traffic per
observing client**; even if that zone sits in all 8 players' fog at once,
aggregate projectile egress is ~4 KB/s. Against the ~5–15 KB/s per-client budget
(§7.5) this is negligible — the fire-event encoding is what makes it so. So
gameplay's `T_life` = 4 s / `R_fire` = 0.4 Hz are **confirmed to fit**; if
playtest wants denser fire, the levers are gameplay's to loosen up to ux's icon
ceiling, and bandwidth will still not be the wall.

**The levers, owned by gameplay.** Flight-time cap and per-mount fire density are
the two knobs that relieve all three costs at once; capping them caps concurrency
directly, which is why lifetime is the master lever. Energy weapons being
**hitscan produce zero projectile particles**, so gameplay's currently
specified kinetic+energy weapon pair already halves the projectile load for
free (gameplay `02`). Projectiles render as a distinct lightweight visual
class — small, no label, no click target (ux `04` §8) — so they never compete
with units for targeting.

Net: the budget is **locked** — ux's ~150-icon/~100-projectile local ceiling is
the binding number, gameplay's 4 s / 0.4 Hz lands the worst case at it, and the
wire cost stays negligible because rounds are fire-events. (Open Question closed
in favor of these values, pending only playtest tuning within them.)

## 6. Fog of war and per-player visibility

The server computes **per-player visibility every tick** — sensor range plus
**body-occlusion** — and this is both a core gameplay pillar and the mechanism
that makes networking scale (§7.3). It is the single biggest *new* system with
no legacy equivalent (legacy sent everything to everyone).

Cost is **O(players × units × bodies)**: for each player, for each candidate
unit, test sensor range and then whether any body occludes the line of sight. At
8 players × ~400 units × ~25 bodies (the Hegemony/Dominion-scale baseline,
§5.1) that is ~80,000 occlusion tests per tick, each a cheap segment-vs-circle
arithmetic test — affordable at our counts (§8), and the second visibility
cost (after targeting) to need spatial acceleration once the Collective's
higher provisional count is in play.

**Projectiles inherit visibility; they are not occlusion-tested (Minor A2).** A
projectile is included in a player's stream if that player can see **either its
shooter or its target** — both already visibility-tested as units this tick — so
projectile visibility is an **O(projectiles)** lookup over already-computed unit
visibility, *not* an O(projectiles × bodies) occlusion pass. This is why the cost
model above counts only the ~400 units and the §8 fog row is unchanged by the
~200 projectile particles. It is also honest: in a firefight the combatants are
what you scout, so seeing the shooter or the target means the rounds between them
are visible (incoming fire toward a unit you can see reveals itself via the
target); the rare case — a round crossing scouted-but-empty space where you can
see neither combatant — simply isn't shown, which is acceptable. This inheritance
rule is exactly the **observer set** the §5.2 egress claim uses: a round's
observers = the union of its shooter's and target's observers, which is why
contested-zone rounds (where many players' fog overlaps both combatants) are the
multi-client-expensive case and empty-space rounds are nearly free.

### 6.1 Line-of-sight occlusion and sensor coverage

A body blocks sight when the segment from observer to target passes within the
body's radius — a segment-vs-circle test per (observer, target, body). Coverage
is contributed by **units, structures, and relays**, each with a sensor range
from its per-unit stat row (§4.1). Per-player coverage is the union of that player's
emitters; **per-team coverage is a static union** because teams are lobby-locked
(`00-vision.md` §Teams) — team visibility sets don't change composition
mid-match, so team fog can be aggregated once per tick rather than renegotiated.

### 6.2 The Drift extraction pulse

Mining emits a **detectable pulse** that overrides concealment within a radius
(the economy-vs-concealment pillar, `00-vision.md` §Setting; gameplay `02` §3.3
owns radius, duration, and economy scaling; ux `04` §3a/OQ9 owns its two-sided
visualization). Architecturally it is a **sparse visibility event** feeding the
same per-player system, and it is **occlusion-respecting** (confirmed with
gameplay `02` §3.3/§4.6): a pulse reveals the emitter to a player only if that
player has a sensor **both within pulse radius and with unoccluded line of sight**
to the emitter — a body between emitter and observer blocks the pulse exactly as
it blocks ordinary sight (§6.1). This is what makes "mine in a body's shadow to
stay silent to a far-side observer" a real concealment play, and it is *not* an
omnidirectional/occlusion-ignoring reveal (the alternative gameplay explicitly
ruled out). Mechanically it costs nothing extra in the pipeline — the pulse just
marks the emitter a visible source for its duration, and the **occlusion-aware
visibility union already computed each tick** (§6.1) does the rest, then it
decays.

### 6.3 Forward-compatibility for sensor denial (capability, unclaimed)

**Post-revert note:** this was previously written for the Longview Syndicate's
stealth/jamming verb; Longview is retired with the four-faction model, and
none of the three restored factions (Collective / Hegemony / Dominion) currently
carry a stealth signature verb. The capability below is kept as a
forward-compatibility property of the architecture, not a commitment tied to
any faction.

The visibility system is designed so a unit **could later be withheld or
degraded per-client**, if any future mechanic needs it. Because the server
already computes and sends *only* each client's visible set (§7.3),
withholding would be a natural extension of the existing filter. The
genuinely hard part, were it ever built, is **decloak reconciliation against
client prediction**: when a hidden unit becomes visible, the client has no
predicted history for it and must be handed a clean keyframe and interpolated
in without a visible "pop" that leaks information about *when* it decloaked.
That would be real netcode-trust work — **not architecturally precluded**, the
interest-management join/leave path (§7.3) is the same machinery it would
reuse — but nothing in the current three-faction model requires it, so it is
not built and not on the current risk register (§14).

## 7. Netcode and networking

**Whole-state snapshots are dead** (`00-vision.md` §architect open questions;
the legacy 10Hz whole-state JSON approach caps near 2v2 — §7.5). The replacement
is the only approach that reaches 8 players: **burn-events + keyframes +
fog-culled interest management + binary encoding.** Every piece exists to exploit
the same property — motion is reconstructable, so we send events and let clients
integrate, and we send each client only what it can see.

### 7.1 Authority and tick model

The **authoritative server owns the simulation.** The **sim tick (15–30Hz
internal)** is decoupled from the **network send rate (10–15Hz)** and from the
**physics sub-step (30–60/s sim-time, §3.2)** — three separate knobs. Clients
predict and interpolate to present smooth motion above the send rate. **Hard
real-time, no pause in multiplayer** means there is **no distributed
pause-authority to build** — a genuine simplification, since a fair
multiplayer pause is impossible anyway (whose clock stops?). Solo/practice pause
is a client-local sim, no server coordination.

### 7.2 Transport: burn-events, unit keyframes, body-state sync

Three streams, each matched to how its data behaves:

- **Burn-events (sparse, reliable):** `(unit id, delta-v vector, execution
  tick)`. Sent when a unit burns. Between burns the client integrates the coast
  locally, so a coasting unit costs **zero** ongoing traffic. Fuel-transfer and
  fire-events ride this same sparse channel (§3.5, §5.2).
- **Unit keyframes (periodic, drift correction):** position + velocity + light
  state (hp, fuel, energy) for visible units, quantized (§7.5), sent on a rotating
  cadence (illustratively each visible unit corrected ~once or twice per second,
  not every send) to erase prediction drift. This is the safety net under
  prediction, not the primary motion channel.
- **Body-state keyframes (frequent, small):** the full ~15–25-body state on
  **every send.** This is the linchpin of §3.3 — because the board is tiny
  (~425 bytes at full float32 precision — sent unquantized precisely so
  re-anchoring injects no quantization error, §7.5), we can afford to re-anchor
  every client's board
  10–15× per second, which is what keeps the canonical board identical
  everywhere *without* cross-engine bit-determinism, and what bounds the preview
  horizon (§7.4).

Because units coast deterministically and the board is continuously re-anchored,
this replaces per-tick position streaming (the legacy cost) with
**event + keyframe** traffic that scales with *activity and visible count*, not
with total particle count times tick rate.

### 7.3 Interest management (fog-culled)

Each client receives **only what its player can see** (§6). Per-client traffic
therefore scales with the **visible** unit count, not the total unit count — this
is the core reason 8 players fit inside a browser downlink. A player watching a
quiet flank sees little and costs little; the expensive case is a big contested
battle, but even there the visible set is a fraction of the whole board.

**Join/leave of interest.** When an entity enters a player's visible set (crests
a body, comes into sensor range, or fires a detectable pulse), the server sends
it as a **fresh keyframe** so the client can start predicting it immediately;
when it leaves, the client stops receiving updates and freezes/ages its last
known state (ux `04` §3a scouting-freshness decay renders this honestly). This
same path is the machinery the deferred sensor-denial decloak (§6.3) would reuse.

### 7.4 Client prediction, reconciliation, and the honesty guarantee

The client **predicts its own units** by integrating forward from its issued
burns over the continuously-re-anchored board, and **reconciles** against
authoritative unit keyframes. Reconciliation policy: **smooth correction for
small residuals** (blend the predicted state toward the keyframe over a few
frames, so ordinary drift never pops) and **snap for large divergences** (a
correction past a threshold — meaning prediction and authority genuinely
disagreed, e.g. an unforeseen collision or a missed event — jumps rather than
sliding a visible false path).

**Other players' visible units are reconstructed the same way, not interpolated
(Minor A6 / consistency with §7.5).** A visible enemy coaster is rendered by
**forward-integrating it over the same board from its last known state**, applying
its **burn-events as they arrive** (the client receives an enemy's burn the moment
that unit is in interest, §7.3) and correcting against the periodic drift
keyframes. The *only* difference from own-unit prediction is that the client has
no advance knowledge of an enemy's burns, so it cannot pre-compute past the
present: it integrates the enemy's coast forward until a burn-event says
otherwise, then re-integrates from the burn. There is deliberately **no per-send
position stream to interpolate between** — that is exactly the streaming cost
§7.5 removes — so "interpolation between updates" would be the wrong mental model;
the drift keyframes (~1–2/s) are *corrections* to a forward-integrated path, not
frames to tween. (A brief visual tween is still used only to *smooth* a
correction when a keyframe arrives, per the smooth/snap policy above — that is
correction-smoothing, not the motion source.)

**This section resolves the document's Open Question #1 — body-keyframe frequency
vs. preview-horizon divergence.** The honesty guarantee is: *within the preview
horizon, a drawn arc for a coasting unit matches the server's path to within a
tolerance ε.* Two distinct things can break it, and only one is a bug:

1. **Board divergence (client's board ≠ server's board).** This is the one we
   engineer away. Because body-state is tiny, we keyframe the **full board on
   every send** (§7.2), so the client's board is never more than one
   send-interval (~70–100 ms) stale. Forward-integrating a preview from an
   authoritative-fresh board, in the **bounded non-chaotic regime** (§3.4), the
   positional error grows *slowly and quasi-periodically*, not exponentially — so
   over a multi-second horizon it stays under ε. The keyframe rate is therefore
   **not** in tension with bandwidth: the board is so cheap that we send it at
   full send rate, which moves the binding constraint off bandwidth and onto the
   integrator's intrinsic accuracy — which the bounded regime keeps favorable.
   The *concrete* horizon at which residual error exceeds ε is a **micro-benchmark
   output** (§12): we measure the divergence-vs-horizon curve on the shipped
   systems and set the honest preview horizon to the ε-crossing. **How the
   renderer *styles* that boundary is ux's call (ux `04` §5); this doc's contract
   is only *where* the honest horizon sits — the ε-crossing number from the §12
   micro-benchmark — not how the arc is drawn at or past it.** (Keeping the styling
   out of this doc makes it immune to any later change in ux's boundary treatment.)

2. **Contingency (the unit may burn).** A coasting arc is only honest *while the
   unit coasts*. Own units the player is actively planning are shown as
   authoritative because the player controls their burns; **enemy arcs are drawn
   speculative** (styled per ux `04` §5; `00-vision.md` §Enemy paths) because
   the enemy can burn out of the shown path at any moment. This is **honest
   rendering, not divergence** — the speculative styling *is* the truth-telling,
   and it is why enemy-path honesty (ux `04` OQ8) is a rendering contract, not a
   netcode failure.

Net resolution of OQ#1: the tension dissolves because full-board keyframing is
affordable at every send; the preview horizon is then set empirically by the
integrator's accuracy in the bounded regime, and ux's honest-rendering rules
(boundary and enemy-arc styling per ux `04` §5) cover the residue. What
remains for the spike is a *number* (the
ε-crossing horizon), not a *design decision*.

### 7.5 Encoding and the bandwidth budget

State goes over the wire **binary and quantized**, with **one deliberate
precision split**. *Unit* keyframes quantize positions/velocities to 16-bit
fixed-point (ids to 2 bytes with flags, hp/fuel/energy to 8-bit buckets each)
— there are hundreds of them and each is prediction-corrected, so 16-bit is
fine. *Body*
state is different and is sent at **wider precision (float32 positions and
velocities)**, because every client **re-anchors its canonical board to it 10–15×
per second** (§3.3): quantizing the body keyframe would re-inject quantization
error into the shared board every send and propagate it into every preview
integration. At only ~15–25 bodies the extra bytes are trivial (below), so
body-state buys full precision cheaply. The micro-benchmark (§12) confirms the
re-anchor step stays well under the integrator's drift-per-send so re-anchoring
never becomes the dominant preview-error source or a visible arc jitter (Minor
A3). Illustrative per-entity costs: a unit keyframe ≈ **~12–13 bytes** (the
extra byte is the `energy` bucket added alongside `hp`/`fuel` for the fuel
model, §3.5 — negligible against every KB/s line below); a **float32
body-state entry ≈ ~17 bytes** (id + pos x/y + vel x/y); a burn, fire, or
fuel-transfer event ≈ **~10 bytes**.

**The key point before the numbers:** *coasting units are reconstructed from
burn-events regardless of owner.* Once a burn-event for **any** visible unit
arrives, the client integrates that unit's coast forward deterministically —
there is no separate per-send position stream for other-players' units any more
than for the player's own. So the only *constant* per-send cost is the tiny
body-state keyframe plus a rotating trickle of drift-correction keyframes;
everything else is **event traffic that scales with battle intensity** (how often
units burn/fire), not with visible count times send rate. This is why the budget
stays low even in a big fight, and it is the whole reason whole-state streaming is
dead.

**Analytical per-client budget in a heavy battle** (to be confirmed by the
micro-benchmark, §12 — order-of-magnitude, not measured). The line items sum to
the headline; nothing hides in the gap (Minor A1):

- **Body-state, every send (constant):** ~25 bodies × 17 bytes (float32) ≈
  ~425 bytes/send × 12 Hz ≈ **~5.1 KB/s**. Trivial and constant — the one
  always-on stream, and the reason it is the biggest single line.
- **Drift-correction keyframes:** a generous ~150-unit visible set, each
  keyframed ~1–2× per second to bound prediction drift → 150 × 12 bytes × ~1–2/s
  ≈ **~1.8–3.6 KB/s**. A rotating cadence, not a per-send stream.
- **Event traffic (the intensity-dependent variable):** burn-events + fire-events
  + fuel transfers. In furious action, ~150 visible units burning/firing every
  ~1–2 s → ~75–150 events/s × ~10 bytes ≈ **~0.75–1.5 KB/s** (projectile fire +
  despawn events are a subset of this — ~60 concurrent rounds over ~4 s ≈ ~30
  spawns + ~30 despawns/s × ~10 bytes ≈ ~0.6 KB/s). Near zero in quiet play.
- **Join-of-interest keyframe bursts:** when entities crest bodies / enter sensor
  range they are keyframed in (§7.3); in a churny battle, a burst of, say, ~20–40
  joins/s × ~12 bytes ≈ **~0.3–0.5 KB/s**, bursty not steady.
- **Protocol / framing overhead:** WebSocket framing and message headers add
  roughly **~10–20%** on top once messages are batched per send (we coalesce many
  entities per frame, so per-message headers amortize).

Summing the payload lines (~5.1 + ~1.8–3.6 + ~0.75–1.5 + ~0.3–0.5 ≈ **~8–11
KB/s**) plus ~10–20% framing gives a realistic heavy-battle egress of
**~9–13 KB/s per client (~70–105 kbps)**; quiet play is **~5–6 KB/s** (body-state
+ trickle). For provisioning we carry a **conservative ceiling of ~25–50 KB/s per
client** — this is *labeled margin* (covering estimate error, an above-illustrative
keyframe cadence, and burst spikes), not a second estimate; the arithmetic above
is the expectation, and the ceiling is the headroom we size links against.
**Aggregate server egress for 8 players ≈ ~75–105 KB/s expected, ~200–400 KB/s
provisioned** per match — trivial for a single match process (§9.1) and deep
inside browser-first downlinks (multi-Mbps even on modest broadband). The
headroom is the point: even several-fold off, the approach stays within budget.

**Contrast with legacy.** Whole-state JSON at 10Hz, *not* fog-culled: ~600
particles × ~80–150 verbose JSON bytes each = ~60–90 KB/snapshot × 10 Hz ≈
**~600–900 KB/s per client**, ×8 ≈ **~5–7 MB/s aggregate**, and it sends
everything to everyone. That is roughly **one to two orders of magnitude** more
per client than the approach here, and it is why legacy caps around 2v2. The gap
is the whole justification for the rebuild.

### 7.6 Transport substrate

**WebSocket is the baseline** — reliable, ordered, universally available in
browsers, and adequate for burn-events, keyframes, and body-state (all of which
we *want* reliable). It is the transport substrate we build against. The
**reliability split** follows the event-reconstruction model (§7.4/§7.5), and
it is deliberately lopsided toward reliable:

- **Reliable (must not drop):** burn-events, fire-events, fuel transfers, and
  body-state keyframes. These are *state-defining* — a lost burn-event leaves the
  client integrating the wrong coast until the next keyframe, and a lost
  body-state keyframe de-syncs the canonical board. Most of the byte budget is
  here, and it is why WebSocket's reliable/ordered delivery is a good fit rather
  than a compromise.
- **Unreliable-OK (a drop is self-healing):** the periodic **drift-correction
  unit keyframes** (§7.2). Because these only *correct* a path the client is
  already forward-integrating (§7.4), a dropped one is simply superseded by the
  next tick's correction — losing it costs a little accuracy for a fraction of a
  second, never state. Note there is **no separate "other-player position stream"**
  to make unreliable — that stream does not exist in this model (§7.5); the
  drift-correction keyframes are the only genuinely loss-tolerant traffic.

We therefore ship on WebSocket (everything reliable is free) and evaluate
**WebTransport / WebRTC datagrams** only to carry the drift-correction keyframes
unreliably **if** the micro-benchmark shows head-of-line blocking on the reliable
stream materially hurts smoothness at 8-player load. It is an optimization with a
small target surface, not a dependency. (See Open Question: transport substrate.)

## 8. Performance budgets

A per-tick CPU budget at **N ≈ 600** particles and **8 players**, single-threaded
(§9.1). This N is the pre-revert Hegemony/Dominion-scale baseline (§5.1) —
still the right figure for a Hegemony- or Dominion-heavy match, and the
reference point the unit-ceiling spike measures *against*; a match-wide
Collective-mirror worst case runs this table again at the spike's confirmed N
(§5.1, §12). At a 15–20Hz tick the budget per tick is ~50–66 ms; these
analytical figures (confirmed by the §12 micro-benchmark) show the work fits
with headroom:

| System | Cost model | At N≈600, 8p | Notes |
| --- | --- | --- | --- |
| Physics — bodies | O(bodies²) × sub-steps | << 1 ms | ~625 pair-terms × few sub-steps/tick |
| Physics — particles | O(particles × bodies) × sub-steps | ~1 ms | ~15k force-terms × sub-steps; cheap |
| Targeting | O(units²) | ~few ms | ~360k pair-checks; **dominant**, first to need partitioning |
| Per-player fog | O(players × units × bodies) | ~1–2 ms | ~80k occlusion tests; **units only** — projectiles inherit visibility (§6), not occlusion-tested; biggest *new* system |
| Combat resolution | O(active engagements) | ~1 ms | closing-velocity dot products, already in state |
| Serialization / encoding | O(visible set × players) | ~1–2 ms | binary quantized, per-client fog-culled |

Total lands on the order of **~10 ms/tick** at the baseline, leaving
substantial headroom under a 50–66 ms tick budget for GC and spikes at that
scale. The **naive-implementation ceiling is ~600–800 particles at 15–20Hz**;
the baseline sits under it deliberately. The **dominant cost is O(N²)
targeting**, and post-revert **N now does rise for the Collective by design**
(§5.1) — this is exactly why targeting is the **first and only** system this
document expects will need spatial partitioning (a uniform grid or similar),
and why §5.1's spike explicitly asks whether it must be built to serve that
faction, rather than assuming it's unnecessary by default (§13). Fog is the
second cost to watch at a raised N. Everything else is comfortably linear.

### 8.1 Memory and allocation

**Pre-allocated typed-array stores**, sized to whichever ceiling governs the
match — the ~600 baseline for a Hegemony/Dominion-scale game, provisionally
~1,800–2,000 for the Collective-mirror worst case (§5.1) — not a single fixed
constant; **no per-tick allocation in hot loops** — the integration, targeting, visibility, and
serialization passes all operate over the existing arrays and reuse scratch
buffers, so the steady state produces little garbage and GC pauses stay off the
tick. Server memory per match is dominated by the particle store and per-player
visible-set buffers — on the order of **a few MB per match**, so a single host
runs many matches (§9.1). Client memory targets are similar-order: the same
particle store for the visible set plus render buffers, well within a browser
tab. GC-aware patterns (object pools for the sparse event objects, flat arrays
for everything hot) are a determinism aid too — fewer allocation-order surprises.

## 9. Platform and technology stack

Choices justified against the constraints, not inherited from legacy (legacy's
stack is prior art, not a mandate):

- **Client:** browser, **WebGL 2D renderer** drawing pixel-art sprites and the
  gravity-field overlays (contours, L-point markers, transfer-window cues — ux
  `04` §3), consuming the shared sim (§2.1) for prediction and preview. WebGL
  (over Canvas 2D) because the overlays — dithered contour fields, many arcs,
  hundreds of sprites — are drawcall-heavy and want GPU batching to hold frame
  rate at the icon ceiling.
- **Server:** a **fast single-threaded TypeScript runtime** (Node or an
  equivalent V8-class runtime; Bun/Deno evaluated on raw tick throughput and
  WebSocket performance) running the authoritative tick. TypeScript so the
  **shared sim package is literally the same code** on both ends (§2.1) — the
  determinism and prediction story depends on client and server running one
  implementation, and a shared language is the cheapest way to guarantee it.

### 9.1 Server runtime and concurrency

A **single-threaded tick is sufficient per match** at our budgets (§8) — one
match does not need parallelism. Horizontal scale is about **many concurrent
matches**, not one big match: because each match is a few MB and ~10 ms/tick, a
host runs **many matches as independent single-threaded workers/processes**
(one match = one isolated sim, no shared state between matches). Worker threads
or multiple processes per host are a *deployment* concern for match density, not
a *single-match* performance need. (See Open Question: server scale-out.)

### 9.2 Client rendering integration

The renderer consumes **predicted/reconstructed state** and draws the field —
trajectory arcs (boundary styling per ux `04` §5; this doc supplies only the
honest-horizon position, §7.4/§12), L-point markers, and gravity contours —
**without coupling render to sim.** The sim advances on its
own cadence and exposes a read-only interpolatable state; the renderer samples it
per animation frame at display refresh, independent of the 15–30Hz tick. This
decoupling is what lets motion look smooth above the send rate and lets ux own
the visual spec entirely (ux `04` §2, §3, §9, §15) — the sim emits field data
(body positions, L-points, gravity gradient for contours, per-unit predicted
arcs) as a data feed; how it is drawn is ux's.

**Gravity-overlay data contract (answers ux `04` OQ1).** Every gravity overlay
ux needs is **derived client-side from the body array the client already holds**
— there is **no server-emitted field keyframe**, because it would spend bandwidth
on data the client can reconstruct for free from the ~15–25 body positions/masses
it already receives every send (§3.3/§7.2). Three answers:

- **(i) Where the field is sampled — client-side, in the shader.** The net field
  at a point is `Σ_bodies` of that body's contribution; on a 64×64 grid that is
  ~4,096 points × ~25 bodies ≈ 100k evaluations/frame — trivial, and best done in
  a **fragment shader** with the ≤25 body positions/masses passed as uniforms,
  which makes even a 64×64 (or finer) field effectively free and fully off the CPU
  tick. So: client samples it; 32×32 is a safe floor, 64×64 the shader target. No
  server field data required. Sphere-of-influence boundaries derive from the same
  array (`r_SOI ≈ a·(m/M)^{2/5}` per body), and L-points are the per-frame
  recompute from body positions already specified in §3.7.
- **(ii) Which scalar for the contour rings — instantaneous gravitational
  potential `Φ = −Σ GMᵢ/rᵢ`, with a caveat.** Potential gives the clean nested
  iso-loops "contour rings" implies; use **log-spaced levels** so planet/moon
  wells still read against the star-dominated background (linear levels would
  bunch at the star). Important honest constraint: under mutual gravity there is
  **no global rotating frame**, so the classic **effective/Jacobi potential is
  not available** — do not spec contours that assume it. If playtest shows wells
  read poorly as equipotentials, **acceleration-magnitude `|g|`** is the equally
  cheap alternative (it peaks sharply at each body, so local wells pop); it is
  ux's visual call — I confirm both are client-derivable at the same negligible
  cost.
- **(iii) Refresh cadence — continuous is fine, and preferred.** The field drifts
  because bodies move, and showing it drift is a feature (ux `04` §3). Since it is
  shader-computed from uniforms updated every send, continuous per-frame
  re-render costs effectively nothing, so no objection. A throttled
  recompute-every-N-frames is a valid fallback only if a weak GPU forces a
  CPU-side sample; it is not needed in the shader path.
- **(iv) Transfer-window granularity — ruling on ux `04` §3's ambient overlay
  (Minor A8).** ux proposed splitting window cues by granularity, and the split is
  the right one; my earlier "windows are always the expensive solve" wording is
  superseded by this ruling. Two tiers:
  - **Ambient, body-pair windows = always-on overlay, YES.** "Is a cheap A→B
    transfer open right now?" is a function of **board geometry only** — the
    current phase angle between the pair against the transfer's lead angle — *not*
    a per-unit burn search. It is the same for every unit and every player, and
    the client already holds the board, so the client computes it **locally on a
    coarse timer** (every ~1–3 s, cached between refreshes), exactly like the
    gravity field. Cost is O(interesting pairs) — even all-pairs is ~O(bodies²) ≈
    a few hundred light phase-geometry checks at multi-second cadence, negligible;
    no server broadcast needed. So body-pair ambient windows stand as an
    always-on overlay. It is *not* the per-frame field (it refreshes on a coarse
    timer, and it approximates — it flags "a cheap window is open," it does not
    solve the optimal burn), which is why it is affordable without the solve tier.
  - **Per-unit "what burn gets THIS unit into that window" = the throttled solve
    (§3.6), unchanged.** Exactness — the specific burn vector and time for a given
    unit's current state — stays a player-invoked, throttled search (§3.6), because
    that is the O(burn-vectors × forward-integrations) cost. Selection-scoped, not
    always-on.

  Net: ux gets the ambient body-pair overlay always-on (client-computed, coarse
  refresh, approximate), and the precise per-unit intercept remains the on-demand
  solve. This closes ux `04` §3's pending-on-architect flag.

## 10. Lobby, sessions, and match lifecycle

The lobby/room service forms **8-player rooms in any team composition**
(lobby-locked teams, no in-match diplomacy — `00-vision.md`), locks team and
faction picks, and at match start **distributes the seed** (the validated
skeleton id from §3.4 plus the match's variety parameters) so every client and
the server construct the identical starting board. Match start hands each client
a full keyframe of its initial visible set.

**Elimination lifecycle:** losing a home base **kills production** but does not
remove the player's units — **remnant ships fight on** on the fuel/energy they
carry (a doomed, dangerous last stand, `00-vision.md` §Elimination), which is
just the normal sim with that player's production and spawning disabled; a
lost base is also the fuel/energy *source* (§3.5), so remnants are cut off
from mesh relay, base recharge, and tanker refill alike — no special case, the
same "empty tank coasts, doesn't get resupplied" rule (§3.5) already covers
it. When the remnant is gone (or fuel-stranded and destroyed) the player
**transitions to spectator.** No special-case simulation is needed —
elimination is a flag on production, not a change to physics.

**Player count — infrastructure vs. balance validation (reconciled with
gameplay `02`).** The engine supports up to 8 players in any composition
**and is exercised at 8**, because the load-bearing technical risks —
bandwidth under fog-culling, per-player visibility cost, the unit-count
ceiling — only de-risk at full scale; a netcode that only ever ran at 1v1 is
unproven exactly where it is most likely to break. Separately, *balance/design
validation* sequences upward from 1v1 and small symmetric formats. One truth
for an implementer: **build and test for 8; tune from small.**

### 10.1 Reconnection and spectators

**Reconnection** issues a **full keyframe of the reconnecting player's current
visible set** (plus the current board state), from which the client resumes
prediction — the same join-of-interest path as §7.3, applied to the whole visible
set at once. A short server-side grace window holds the slot so a dropped
connection doesn't equal elimination.

**Spectators** raise a bandwidth question, not a simulation one: a
**full-board** spectator view is the most expensive client on the server
(nothing is fog-culled for it), and the spectator pool **grows as players are
eliminated** (`00-vision.md` §Elimination; ux `04` §12). The default is
therefore the cheaper option — **eliminated players spectate their former
team's fog-limited view** (or a delayed/pooled full-board feed if we can
afford it); full-board live spectating remains a costed upgrade whose
bandwidth must be budgeted explicitly before it's enabled. (See §15: spectator
visibility policy.)

## 11. Authority and anti-cheat

Fully **server-authoritative**: clients send **intents** (burns, build/queue
orders, queries); the server **validates ownership and legality at tick time**
(does this player own this unit, is the burn within its remaining delta-v, is the
build affordable and legal) and is the **sole source of outcomes.** A client can
*ask*; it cannot *assert*.

**Fog is enforced server-side** — a client is **never sent what it should not
see** (§7.3). This is the strongest anti-cheat property in the design: a maphack
cannot reveal what never arrived at the client. It is the same mechanism as the
bandwidth optimization — fog-culling is simultaneously *why 8 players fit* and
*why you cannot see through walls* — which is why the sensor-denial extension
(§6.3) is a netcode-trust feature, not a rendering toggle.

## 12. Testing, tooling, and prototype spikes

Standing tooling:

- **Determinism tests** — run the shared sim twice from the same seed+input-log
  on the controlled engine and assert identical state; a regression guard on the
  §3.3 rules.
- **Replay from seed + input-log** — reconstruct a full match for debugging and
  balance analysis (the bit-exact tier of §3.3), running on the server engine so
  cross-engine float variance is out of scope.
- **Headless sim harness** — the sim with no renderer, for the validator, the
  spikes, and load tests at 8-player scale.

Committed early-prototype **spikes** (each gates something and is
cross-referenced from §15):

- **L4/L5 stability spike (§3.7).** *Question:* under our tuned mass ratios plus
  multi-planet perturbation, can a massless unit hold L4/L5 within a "parked"
  tolerance for a 25–35 min window, and if not, what station-keeping delta-v/min
  holds it? *Method:* place a massless test particle at the instantaneous
  (moving) L-point, integrate over match length against the full board, sweep
  mass ratios and perturber configurations, measure drift and the delta-v to
  cancel it. *Outputs:* pass / partial-with-bleed-rate / fail (§3.7), which
  decides whether gameplay's Lagrange mechanic (`02` §2.8) graduates.
- **System-stability validator (§3.4).** Build the validator itself and use it to
  produce the **first offline-validated seed pool** for player counts 2–8,
  confirming the C_N symmetric generator yields ejection/collision/ratio-safe,
  symmetry-preserving systems over ≥2–3× match length — and measure *how long*
  validation takes per candidate, which decides pool-only vs. possible live
  generation.
- **Micro-benchmark spike.** Convert the analytical budgets to **measured**
  numbers on real hardware: per-tick ms per system at N≈600/8p (§8), the
  per-client and aggregate bandwidth (§7.5), and — feeding Open Question #1 — the
  **preview-divergence-vs-horizon curve** on shipped systems, which fixes the
  concrete preview horizon (§7.4) and the tick/sub-step numbers (§3.2).
- **Unit-ceiling spike (§5.1, new — 2026-07-12 revert).** *Question:* what is
  the highest netcode-survivable unit count under mutual gravity + burn-events
  netcode + fog-culled interest management, and are caps per-faction or
  uniform? *Method:* sweep N per player in the worst-case 8-player Collective
  mirror scenario through the headless harness, measuring targeting/fog tick
  cost against the ~50–66 ms budget (§8) and per-client bandwidth against the
  ~25–50 KB/s provisioned ceiling (§7.5); confirm Hegemony/Dominion sit
  comfortably under budget at their provisional caps without a sweep. *Output:*
  the Collective's confirmed per-player cap, whether spatial partitioning is
  pulled forward to reach it, and the re-derived match-wide worst-case budget
  tables (§7, §8) — mandate *"swarms must feel overwhelming"* (`00-vision.md`).

---

## 13. Known gaps and deferred capabilities

Things not currently built, each for a stated reason — folded into the design
as conditional/future items, not staged behind a milestone:

- **Sensor-denial / stealth netcode** including decloak reconciliation (§6.3)
  — a supported capability, not built; no faction currently requires it
  post-revert.
- **Lagrange metastable parking** — conditional on the L4/L5 spike's outcome
  (§3.7).
- **Spatial partitioning** for targeting/visibility — not built by default,
  comfortable at the Hegemony/Dominion baseline (§8); **built specifically for
  the Collective** if the unit-ceiling spike (§5.1) shows naive O(N²)
  targeting caps the swarm below the "overwhelming" bar — a decision the
  spike's output triggers.
- **WebTransport / WebRTC** substrate — adopted only if WebSocket proves
  insufficient under load (§7.6).
- **Advanced reconciliation smoothing** beyond the working smooth/snap
  baseline (§7.4) — an open refinement, not yet specified.
- **Full-board live spectating** (§10.1) — a costed upgrade beyond the
  fog-limited default; not built until its bandwidth is budgeted.
- **The validated asymmetric map generator** (§3.4) — lower priority than the
  symmetric generator; not built until that one is solid.
- **Missiles + point defense** — a future weapon class alongside the current
  kinetic/energy pair, not yet specified (arrives together, gameplay `02`).

## 14. Top implementation risks

The load-bearing risks whose failure would force a redesign, each mapped to a
spike or early vertical slice:

1. **Mutual-gravity determinism/drift at 8 players** — does full-body keyframing
   keep every client's board identical and previews honest at load? → §3.3, §7.4;
   micro-benchmark preview-divergence curve (§12).
2. **Bandwidth under real fog-culling** — does per-client egress actually stay in
   the single-digit-to-low-tens KB/s range (§7.5) at 8-player battle scale, i.e.
   does event-reconstruction really replace position streaming under load? →
   §7.5; micro-benchmark bandwidth measurement (§12).
3. **System-stability tuning** — can we author fun, readable systems that are
   also ejection/collision-free for ≥2–3× match length without over-constraining
   level design? → §3.4; validator spike + first seed pool (§12).
4. **Unit-ceiling for the Collective** — does the swarm faction's per-player
   count land high enough to read as "overwhelming" without breaking the
   targeting/fog/bandwidth budget, and does it need spatial partitioning
   pulled forward to get there? This matters for the whole design, not a later
   slice — all three factions are part of it now, and if the Collective can't
   hit a distinct count, its core identity doesn't land. → §5.1; unit-ceiling
   spike (§12).

A secondary, lower-severity risk is **L4/L5 parking feasibility** — it changes
one specific mechanic (§3.7), not the core design.

## 15. Open questions

Explicit, nothing hidden in prose. Each is owned and, where it blocks another
doc, cross-referenced.

- **[RESOLVED in §7.4] Determinism strategy under mutual gravity —
  body-keyframe frequency vs. preview-horizon divergence.** Resolved: body-state
  is small enough to keyframe on *every* send, so board divergence is erased
  continuously and the binding constraint moves off bandwidth onto integrator
  accuracy, which the bounded regime keeps favorable. The one remaining item is a
  *measured number* — the ε-crossing preview horizon — from the micro-benchmark
  (§12), not a design decision.
- **System-stability tuning (§3.4).** Can we author fun, readable systems that
  are also ejection/collision-free for ≥2–3× match length, or does stability
  over-constrain level design? Depends on gameplay `02` map/economy needs;
  settled empirically by the validator spike (§12).
- **Cross-machine float determinism scope (§3.3).** Server-authority + full-board
  keyframes is sufficient for live play; is single-engine bit-determinism enough
  for replays, or do replays demand a cross-engine bit-exactness we would have to
  engineer for? Leaning single-engine (replays run on the server engine).
- **Tick / sub-step rates (§3.2).** The concrete internal sub-step and network
  send numbers, pending the micro-benchmark (§12).
- **Transport substrate (§7.6).** WebSocket vs. WebTransport datagrams — ship on
  WebSocket; adopt datagrams only if head-of-line blocking hurts at load.
- **Server scale-out (§9.1).** Matches-per-host and the worker/process model for
  many simultaneous games — a deployment concern, distinct from single-match
  cost.
- **L4/L5 stability (§3.7).** The spike outcome and whether Lagrange fortresses
  are included in the design. Blocks the gameplay `02` §2.8 positioning mechanic.
- **[RESOLVED, superseded 2026-07-12] Fuel model.** Fuel-as-cargo is retired;
  replaced by the per-unit Δv gauge + per-faction distribution model (§3.5).
  The fuel-transfer primitive (mesh/tanker, §3.5.1) and base recharge (§3.5.2)
  are both confirmed deterministic and cheap. Open only in the sense that
  gameplay still sets the actual rates/ranges/eligibility rules (`02` §3.4)
  within the bounds §3.5.1/§3.5.2 require (rate-bounded per tick, fixed
  selection order) — not a design-shape question anymore, a tuning one.
- **[NEW, OPEN — architect-owned] Unit-ceiling spike (§5.1).** Re-opened
  2026-07-12: highest netcode-survivable count under mutual gravity + this
  netcode model, and whether caps are per-faction or uniform. Provisional
  stance given now (per-faction; Collective ~120–200/player, Dominion ~40–60,
  Hegemony ~15–25) so gameplay (fairness) and ux (legibility) can build
  against it; the Collective's confirmed high end and whether spatial
  partitioning is pulled forward remain open pending the spike (§12).
- **[NEW, RESOLVED in §4.2] Modular-ship-construction data model.** Can the
  Collective's build-from-modules identity stay "factions as data, not code"?
  Yes: a build-time composition step (loadout → summed stat row) keeps the
  hot loops untouched; the loadout itself is the only new state, and it rides
  the existing sparse event channel on the wire. No open item remains here
  beyond gameplay's module-catalogue balance, which is gameplay `02`'s.
- **[LOCKED in §5.2] Projectile budget number.** Closed with ux and gameplay:
  binding limit is ux's **~150 concurrent icons per contested region (≤~50 unit
  icons + ~100 projectiles)** (ux `04` §11); gameplay's **`T_life` = 4 s /
  `R_fire` = 0.4 Hz** (`02` §4.2) lands the worst case there; wire cost is
  negligible because rounds are fire-events (~0.5 KB/s per observing client for
  ~100 rounds). Only playtest tuning within these values remains.
- **[Data contract set in §9.2 — closes ux `04` OQ1] Gravity-overlay field
  data.** All overlays (contour field, L-points, SOI) are client-derived from the
  body array — no server field keyframe; contour scalar is instantaneous
  potential `Φ` with log-spaced levels (acceleration-magnitude the alternative);
  no Jacobi/effective potential exists under mutual gravity (no rotating frame);
  continuous shader-computed refresh. ux specs the visual to this contract.
- **Spectator visibility policy (§10.1).** Full-board vs. fog-limited, and its
  bandwidth cost as the eliminated-player pool grows. The default is the
  cheaper fog-limited option; full-board remains a costed upgrade.
