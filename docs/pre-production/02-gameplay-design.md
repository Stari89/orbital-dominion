# Orbital Dominion — Gameplay Design (02)

> **Status:** Current. Conforms to `00-vision.md`, reverted to legacy's
> three-faction premise per `notes/faction-revert-brief.md`; every section
> stays consistent with it. Cross-references to the lore bible
> (`01-lore-bible.md`), the architecture doc (`03-technical-architecture.md`),
> and the UX/UI doc (`04-ux-design.md`) are named inline where this document
> depends on them.

This document owns mechanics, economy, combat, win conditions, and
multiplayer/team-composition rules — the whole design, iterated as one
coherent thing rather than staged into milestones. It closes with an **Open
Questions** section for what's still undecided.

Load-bearing constraints inherited from `00-vision.md` that shape everything
below: commit-to-trajectory is the core verb; **mutual gravity** among primaries
(the board itself drifts — `00-vision` §Physics); fleets in the **tens per
player, an architect-owned spike sizes the ceiling and it is no longer uniform
across factions** (`00-vision` §Scope — the prior fixed ~50–60 ceiling is
retired); hard real-time, **no pause**; elimination win; **fuel is a per-unit
delta-v gauge, not cargo** (§2.1 — the prior fuel-as-cargo pillar is retired,
director call 2026-07-12); **high faction asymmetry** — three literal
doctrines (Collective / Hegemony Corp / Dominion), not a shared toolkit with a
doctrine dial, now expressed across construction, roster, combat verb, **and
refueling mechanism** (§5).

**What the faction revert changed.** This document retires the four-faction
moderate-asymmetry model (Trammel Guild / Grubstake Haulage / the Lambent /
Longview Syndicate) and replaces it with legacy's three restored factions at
high asymmetry (§5, wholesale rewrite). Everything the revert brief doesn't
touch stands as before: the three-resource economy model (§3.1), the
extraction pulse (§3.3), contiguous team arcs (§6.2), and the kinetic
weapon-family mechanics (§4.1). The per-faction unit-count budget (§5, §6.3)
and the projectile-budget derivation (§4.2) both depended on an
**architect-owned unit-ceiling spike**, which has since returned a
**provisional envelope** — Collective ~120–200/player, Dominion ~40–60/player,
Hegemony Corp ~15–25/player (architecture doc §5.1); only the Collective's
exact top end is still open (OQ4). Sections that depend on that residual are
marked inline.

### 1. Core Loop

**1.1 The minute-to-minute cycle.** A player is always turning one three-beat
cycle: **read the evolving field → commit burns → contest and resolve when
trajectories intersect** — then read again, because the board has moved. Inner
bodies complete an orbit in ~1–3 minutes (`00-vision` §Scope), so the relative
geometry of home, resource sites, and enemies is never the geometry you last
looked at. The player is continually re-reading which transfers are cheap *right
now* and which windows are opening or closing. This cycle is the whole game;
everything below is machinery that makes each beat legible and consequential.

**1.2 Commit-to-trajectory as the central verb.** The player does not steer
units continuously. They place a bet on where a unit will be and when, spend
delta-v to make it true, and the unit then **coasts on rails** until its next
burn. Skill lives in *planning* — reading the field and choosing the burn — not
in twitch execution. A coasting unit is exactly predictable (it flies the live
gravity field deterministically), which is what makes the preview honest (§2.3)
and the netcode sparse (architecture doc §3.5).

**1.3 The macro loop.** Wrapped around the moment-to-moment is the strategic
cycle: **extract** Drift and minerals from bodies → **produce** units and
structures at the home base → **expand** to new bodies as deposits deplete →
**force the siege** of enemy home bases. Each turn of this loop escalates board
contact: expansion is not optional (deposits are finite, §3.2), so players are
pushed into each other's paths whether or not they seek a fight. The two loops
interlock — the macro loop decides *what forces exist and how far from home
they can operate before refueling matters* (§2.1, §5), the minute-to-minute
loop decides *where they go and who wins the exchange*.

### 2. Orbital Movement & the Command Model

**2.1 Delta-v as master currency (per-unit gauge, director-locked 2026-07-12).**
Every unit type carries a **fixed delta-v budget** — a gauge, not a resource
derived from mass or propellant load. A burn of magnitude `|Δv|` costs exactly
that much, **1:1, no rocket equation, no mass term**: this is deliberately the
simplest possible model, matching what legacy actually shipped and proved out
(`legacy/packages/shared/src/physics/delta-v.ts`, `ecs/burn.ts`, `ecs/units.ts`)
rather than a fuel-mass fantasy legacy never built. Burns are **discrete
impulse events, not held continuous thrust** — a legibility rule (a trajectory
is a sequence of coasts punctuated by instantaneous kicks) and a netcode rule
(sparse burn-events, not streamed positions — architecture doc §3.5, §7.2).
**An empty gauge means the unit coasts on its current trajectory and cannot
maneuver — it is not destroyed** and can still fight with whatever weapons
don't require repositioning (a stationary gun arc, or simply waiting for a
target to come to it). Delta-v is the currency every movement decision is
denominated in: a "cheaper" transfer spends less of the gauge, and a stranded
unit is one that ran its gauge to zero far from where it can refuel. **Fuel is
not cargo, not mined, not refined, and not purchased** — refueling is instead
about **time and positioning**, and it is where the three factions diverge
hardest (§5): the home base is the universal fuel source, and each faction has
its own mechanism for getting a recharge from base to the front.

**2.2 Command grammar.** The verbs a player issues, all of which the UX input
scheme must express (ux `04` §6):

- **Point-burn** — apply an impulse of a chosen direction and magnitude, now.
  The atomic movement order; issued by a drag gesture (drag = direction +
  magnitude) from the selected unit or fleet.
- **Planned transfer** — designate a destination (a body, a target orbit, or a
  Lagrange point) and let the game compute and commit the burn(s) that get there;
  the player chooses among offered solutions by cost and arrival time (§2.4).
- **Queued burn orders** — stage a point-burn or transfer to execute at a future
  *time* or when a *condition* is met (e.g. at periapsis, at window-open). Queued
  orders are the primary mechanism that replaces pause (§2.9, `00-vision` §Time
  control): the player does their thinking ahead of the moment and lets the
  order fire on its tick.

These verbs are uniform across factions; a faction's signature verb (§5) is one
of these gestures with a doctrine-specific effect, never a new input mode.

**2.3 Trajectory previews and the honest-preview rule.** A selected own unit
shows its committed coast path as an **authoritative preview** — the arc drawn is
the arc the simulation will fly, because coasting is deterministic. This honesty
is contingent on cross-machine board agreement, which the architect owns
(architecture doc §3.3, §3.6: the preview horizon is bounded by client/server
board divergence and reset by body keyframes). Enemy arcs are shown **only while
scouted** and drawn **speculative** (dashed/dimmed — ux `04` §5), because an
enemy can burn out of the shown arc at any moment; the preview is honest
computable information, not a promise. This cuts both ways: your committed arc is
equally readable to an enemy who is scouting you, which is the tension that makes
breaking line of sight and mid-course correction meaningful (§2.7, §4.6).

**2.4 Transfer choices as decisions.** Every move is a choice among transfer
shapes with different cost/commitment/predictability trade-offs:

- **Fast direct burn** — expensive in delta-v, but reactive: you arrive soon and
  the enemy has little time to pre-position.
- **Slow efficient transfer** — cheap in delta-v (a Hohmann-like arc timed to a
  window), but you are committed to a long, readable coast for a minute or more.
- **Gravity assist / slingshot** — near-free delta-v by diving past a body, but
  slow *and* highly predictable, so a smart enemy who scouts the setup can
  pre-position to punish the exit.

This three-way trade is the texture of nearly every order. The planned-transfer
verb (§2.2) surfaces the available solutions; choosing among them *is* the
tactical decision.

**2.5 Timing windows.** Because bodies move, the cheap transfer to a given target
opens and closes on the orbital clock. "Launch now to catch the moon on my side
of the planet, or wait forty seconds for a cleaner, cheaper window while the
enemy also drifts" is a real, recurring decision. Transfer-window ETAs (§2.9,
ux `04` §3) turn this from mental orbital mechanics into an on-screen cue, but
the *choice* — spend more now or commit to waiting — stays with the player.

**2.6 Altitude and positional stakes.** Orbital depth is a risk/reward axis.
**High orbit** is safe and cheap to leave but slow to intervene from. **Low
orbit** lets a unit bombard a surface base and reach it quickly, but sits deep in
the gravity well — exposed to ground defenses (§4.7) and expensive in delta-v to
climb back out of. Committing to a siege is committing to a hole you must climb
out of; a fleet that dives to bombard and then must flee an incoming relief force
may not have the budget to do both.

**2.7 Kinetic geometry as a weapon.** Because kinetic damage scales with closing
velocity (§4.1), *how* you arrive matters as much as *that* you arrive. A
**slingshot strike** — diving past a body to gain speed, then striking at the
bottom of the dive — is a signature high-skill play that converts orbital
geometry directly into damage. The counterpart is **delta-v denial**: maneuver to
force an enemy to burn repeatedly (chase, feint, threaten) until their tanks run
dry and they are stranded where you want them. Both are emergent from the
physics, available to every faction, and rewarded rather than scripted.

**2.8 Lagrange staging (design, contingent on a feasibility spike).** Parking a
fleet at a Lagrange point to hold a cheap standing threat near an enemy is part
of the design, **contingent on the architect-owned L4/L5 stability spike**
under mutual gravity (architecture doc §3.7, §12) — a genuine open risk, not a
scheduling choice. **Known risk and its fallback:** if metastable parking
proves infeasible under our mass ratios, the fallback is a **Lagrange fortress
that bleeds station-keeping delta-v** — a fleet can still loiter near an
L-point, it just pays a slow fuel drip to stay there, which is a perfectly good
mechanic in its own right (a standing threat with an ongoing cost), not a
downgrade. Either way, L-point markers are always *visible* field features the
player reads (ux `04` §3), even before parking there is a committed strategy.

**2.9 Planning aids (the pause replacement).** Hard real-time with no pause is
made playable by a toolkit of thinking-room aids, enumerated here and specced for
display by ux `04` §7:

- **Live coast previews** for own units and currently-scouted enemies (§2.3).
- **Transfer-window and time-to-intercept ETAs** — readouts of *when* a chosen
  path arrives or a window opens.
- **Queued burn orders** (§2.2) — the player commits decisions ahead of time.
- **Event alerts** — off-screen consequences (unit stranded, base under fire,
  window closing) are pushed to attention so an 8-player board does not demand
  omnidirectional vigilance.

The **evaluate-vs-solve split** is load-bearing and is a shared contract with the
architect (architecture doc §3.6). *Evaluating* an already-chosen path —
reading its time-to-intercept, its arrival window, its cost — is cheap and live,
updated every frame. *Solving* for the burn that produces a desired intercept (an
inverse problem requiring many forward integrations) is a **throttled,
player-invoked query**, never a per-tick-per-unit computation. The UI must make
this distinction invisible to the player's intent but honest about latency: "show
me the cost of this path" is instant; "find me a path that catches that target"
returns after a short solve.

**2.10 Navigating the evolving board.** Mutual gravity means the map itself
drifts — contours, L-points, and cheap-transfer geometry all move over the match
(bounded and quasi-periodic, never chaotic — architecture doc §3.3, §3.4;
lore `01` §1.3). Reading and anticipating that drift is a skill every player
exercises equally; it is not an advantage handed to anyone, and it is the single
hardest thing a new player must learn. Teaching it is a shared onboarding problem
with ux (`04` §14, the moving-and-evolving-board tutorialization).

### 3. Economy

**3.1 Resource model (two resources — propellant retired 2026-07-12).** The
economy runs on **Drift and minerals only**. The prior three-resource model's
propellant/"slush" resource is **retired outright** along with the fuel-as-cargo
pillar (§2.1): fuel is a per-unit delta-v gauge, not a mined-refined-shipped
commodity, so there is nothing left for a fuel resource to *be*.

- **Drift** — the high-value, contested ore. Finite and unsharable (lore `01`
  §2.1). It gates the advanced edge: advanced unit classes (missiles, point
  defense — §4.1) and faction upgrades (§3.6), including any per-unit
  delta-v-budget upgrades a faction's tech tree offers. **Drift extraction is
  the loud one** — it emits the detectable pulse (§3.3). Drift is scarce and
  concentrated, so its deposits are the map's natural contested objectives.
- **Minerals** — the bulk construction material, mined from many bodies and
  comparatively common. Feeds hull and structure production. **Mineral extraction
  emits no pulse** — the pulse is a property of cracking dark-energy Drift
  specifically (lore `01` §2.1), so a mineral economy is genuinely silent and can
  be grown in concealment. (This is the deliberate design contrast: the *valuable*
  ore is the *loud* one.)

The strategic spine this creates: **you must mine Drift to stay competitive on
tech and unit classes, but mining Drift broadcasts your position.** A quiet
mineral-only economy is survivable but falls behind. Economy growth genuinely
fights concealment. What this model no longer has to do: pay for fuel — with
propellant gone, delta-v is a gauge every unit carries by design (§2.1), and
getting a recharge to the front is a matter of time and positioning (§5), not
an economy output. Residual tuning (deposit sizes and Drift-upgrade costs) is
balancing work, tracked in Open Questions.

**3.2 Extraction and expansion pressure.** Bodies hold a finite number of mine
sites; a player builds an **extractor** on a site to draw the resource, and
deposits **deplete** as they are worked. Because deposits run dry, **expansion to
new bodies is mandatory** — this is the primary engine that forces board contact
and prevents turtling. There is no artificial timer (§7.2); the finite economy
*is* the clock. Expansion means committing extractors and defenders to bodies
farther from home, on transfer paths that pass through contested space, which is
how the macro loop manufactures the encounters the tactical loop resolves.

**3.3 The extraction pulse (economy vs. concealment).** Mining Drift emits a
**detectable pulse**: a sparse visibility event that reveals the emitter's
approximate position to any observer within pulse range *without that observer
needing a scout parked there*. It overrides the normal scouting/sensor-lock
requirement — but it is **not an omnidirectional god-broadcast**. Two limits
define it, and both are inputs to architect's occlusion-aware visibility union
(architecture doc §6.2): it is **range-limited** (radius scales with extraction
rate, below) and **occlusion-respecting** — a celestial body between emitter and
observer **blocks the pulse exactly as it blocks line of sight** (§4.6).
Mechanical detail this section owns:

- **Pulse radius scales with extraction rate.** Mining faster (more extractors on
  a body, or a higher-throughput extractor) makes you louder — a bigger radius,
  reaching more enemy sensors. Throttling extraction is a real lever: mine slow to
  stay quiet, mine fast to bank Drift before an enemy can respond.
- **The pulse is a periodic ping, not a continuous beacon**, and it **time-decays**
  as a detector cue (ux `04` §3a, §9): a contact says "someone was mining *there*
  a moment ago," and ages visibly so players never over-trust a stale reading.
- **It reveals position, not composition.** The pulse tells an enemy *where* an
  extraction is happening, not *what* is defending it — scouting is still required
  to convert the ping into a target. This keeps the pulse a tension generator, not
  a free intel firehose.
- **Occlusion is a concealment play.** Because a body blocks the pulse (above),
  **mining a deposit in a body's shadow relative to an observer stays silent to
  that observer** — the concrete answer to "can I mine behind a moon and go
  unheard by someone on the far side?" is *yes, to that observer*. But the board
  drifts (§2.10): a shadow that hides you now opens later as bodies move, and an
  observer can reposition to buy the angle. Occluded mining buys time and forces
  the enemy to work for line of sight; it is not permanent silence.

None of the three restored factions carry a dedicated sensor-denial doctrine
(the prior Longview Syndicate concept retired with the four-faction model —
`notes/faction-revert-brief.md`); concealment is symmetric across factions and
comes entirely from occlusion and throttled extraction rate, above.

Exact numbers (radius-per-rate curve, ping cadence, decay time) are balancing
work (Open Questions), but the mechanic is fully specified above and its
visualization is owned by ux `04` §3a/§9.

**3.4 Refueling: the home base as fuel source (director-locked 2026-07-12,
replaces the retired fuel-as-cargo pillar).** Fuel is a per-unit delta-v gauge
(§2.1), not a resource, so there is no propellant to mine, refine, ship, store,
or buy. What replaces the old cargo pillar is a **unifying frame plus a
faction fork**: the **home base is the universal fuel/energy source** for
every faction, and the three factions differ entirely in *how* a recharge gets
from base to the front — this is now a first-class asymmetry axis, specced in
full per faction in §5 (§5.3 the Collective's mesh, §5.4 Hegemony Corp's
tethered energy pool, §5.5 the Dominion's tanker rigs). Two consequences follow
for every faction alike:

- **Refueling costs time and positioning, never resources.** There is no
  accounting problem to solve (no fuel to budget against Drift/minerals) — the
  problem is entirely orbital: how close is a unit to whatever its faction's
  delivery mechanism requires (mesh contact, base tether range, a tanker's
  position), and how long does the recharge take.
- **Supply-line raiding is no longer a general pillar — it survives only where
  a faction's mechanism creates a raidable target.** The Dominion's tanker
  rigs are physical units on readable arcs, so hunting one down to strand a
  frontline force is a real, high-value play (§2.7 delta-v denial at the
  logistical scale) — the direct descendant of the old convoy-raiding idea,
  now scoped to one faction rather than the whole economy. The Collective has
  an analogous but distinct vulnerability: picking off the ships that relay
  its mesh can sever a forward detachment from base (§5.3). Hegemony Corp has
  neither a convoy nor a mesh to attack — its vulnerability is structural
  range limitation (§5.4), not a target to raid.

**3.5 Production and construction.** The home base and outposts build units and
structures. Build costs and times are tuned so that fielding **up to a
faction's unit-count ceiling** is the optimal strategy and mass-producing
*beyond* it is impossible, not merely inefficient: the ceiling is a hard
invariant enforced in the entity model (architecture doc §5.1) — for each
faction, not one uniform number (§5.1, `00-vision` §Scope). **The construction
system itself is where the highest-asymmetry faction, the Collective, diverges
from the other two**: Hegemony Corp and the Dominion build fixed-loadout hull
types off a build menu, exactly like a conventional RTS production queue; the
Collective instead **assembles ships from interchangeable modules** at
production time (§5.3) — a genuinely different construction surface, not a
build-menu reskin. Architect has **confirmed the data-model feasibility**
(data-not-code, a build-event on the same channel as burn-events); the starter
module catalog's depth is gameplay's own scoping call (§5.3). Production is
**local** for all three factions: units are built at a structure and must
physically transit to where they are needed, so *where* you build matters as
much as *what*.

**3.6 Tech and upgrades.** Tech gates access to advanced unit classes (missiles,
point defense) and to faction upgrades bought with Drift. With high asymmetry,
upgrades are **faction-specific rather than a shared tree tuned by a dial**:
the Collective's tree unlocks new module types, Hegemony Corp's unlocks
per-hull retrofits on its small roster, and the Dominion's unlocks deeper
overclock tiers (§5.4–5.6) — each faction's tech expresses its own doctrine
rather than climbing a common structure. Tech is part of the design; the
tuning **sequence** balances base rosters and doctrines first, then layers
tech in, so the core loop's balance is validated before tech-tree effects are
added to the picture — an order of tuning effort, not a scope cut. Progression
depth and the upgrade-application model (instant-on-purchase vs. per-unit
retrofit vs. build-forward) are open questions (OQ8).

### 4. Combat

**4.1 Weapon families.** Three families, differentiated by how they interact with
the orbital geometry:

- **Kinetic** — ballistic rounds that are themselves gravity-affected and must be
  **led** against a target that is falling through the field. **Damage scales
  with closing velocity**, so kinetic combat rewards geometry (the slingshot
  strike, §2.7). Rounds are sim particles (§4.2).
- **Missiles** — guided, carry their own thrust and a fuel budget, can chase a
  maneuvering target but can be out-run, out-lasted (fuel exhaustion), or
  intercepted by point defense. Missiles and point defense are a **paired
  system, designed and tuned together** (§4.5) — point defense exists to
  counter missiles, so the two ship as one unit, not staggered.
- **Energy** — hitscan, requires line of sight, deals fixed damage on hit. No
  travel time and no leading, but hard-countered by breaking LOS behind a body
  (§4.6). Not a particle, so it costs nothing against the projectile budget.

Every faction can field every unlocked family — there is no exclusive access —
but each favors one through its construction identity rather than a numeric
dial: the Collective slots weapon modules into its ships (§5.3), so its favored
family is whatever module mix the player builds; Hegemony Corp's few hulls
ship fixed, powerful integrated loadouts (§5.4); the Dominion's overclock verb
(§5.5) burst-boosts whatever family a unit already carries, favoring kinetic
in practice since closing-velocity damage compounds with a burst.

**4.2 Projectiles as particles and the projectile budget (local density cap,
co-derived with architect `03` §5.2 and ux `04` §11; total-particle ceiling
now owned outright by architect).** Projectiles are sim particles sharing a
**match-wide live-particle store with units** (architecture doc §4, §5.1), so
they carry **lifetime and fire-density caps**. **The prior ≤~600 total ceiling
is retired outright**, not merely stale: architect `03` §5.1 now scales the
store to the match-wide worst case rather than a fixed cap — provisionally
**~1,800–2,000 total particles** (8 × ~200 Collective units + projectile
headroom). That figure is architect's, sourced from `03` §5.1; this document
does not assert its own total. Three facts still fix gameplay's part of the
budget:

- **Bandwidth is not the binding constraint** (architect `03` §5.2). A kinetic
  round is a **fire-event, not streamed state**: it costs one spawn-event
  (shooter id, muzzle velocity, tick) and one despawn (hit/expire) event, and
  clients integrate its coast locally exactly as they do a unit between burns.
  This holds *because* the lifetime cap keeps flight short (bounded client/server
  board divergence over the round's life; the server stays authoritative on the
  hit). So a short-lived round is cheap on the wire — architect's §5.2 posts the
  math: ~100 rounds in a contested zone ≈ ~4 KB/s aggregate egress even if that
  zone sits in all 8 players' fog at once, negligible against the ~5–15 KB/s
  per-client budget. **4 s / 0.4 Hz is locked, not proposed** (architect `03`
  §5.2).
- **The match-wide total is architect's to size, not gameplay's** (`03` §5.1,
  provisionally ~1,800–2,000 per above). Architect's unit-ceiling spike has
  returned a **provisional per-faction envelope**: Collective ~120–200/player,
  Dominion ~40–60/player, Hegemony Corp ~15–25/player (§5.1) — only the
  Collective's exact top end (120 vs. 200) is still genuinely open, pending a
  headless-harness sweep. This document fits fairness and legibility around
  that envelope, not around a re-derived total of its own.
- **The binding limit for *this document's* purposes is ux's peak-local
  on-screen render budget, which is a separate thing from the match-wide total
  and still holds** (ux `04` §11, OQ2): in the single most-contested interest
  zone, ux's locked line is **~150 total concurrent icons = ≤~50 clickable unit
  icons + ~100 visible kinetic rounds**, above which fleet-abstraction (§4.4)
  collapses units into sub-fleet markers. This local render cap does not scale
  with the match-wide particle total — it is bounded by what one screen can
  stay legible with, regardless of how many units/particles exist system-wide
  — but it is still the number most exposed to the Collective's high-count
  swarm budget (§5.3) reaching a contested zone faster than ~50 units, and
  stays flagged for ux/gameplay joint recheck once architect's spike lands.

**Gameplay's two levers, tuned to ux's local render budget:** a **kinetic-round
lifetime cap `T_life = 4 s`** (inside architect's 3–5 s guidance; a missed round
decays rather than flying forever) and a **per-mount fire rate `R_fire ≈ 0.4
Hz`** (one round per ~2.5 s), so each firing mount holds `ceil(R_fire × T_life)
≈ 2` live rounds at once. A contested zone at ux's ≤~50-unit abstraction
threshold therefore produces ~100 concurrent rounds — landing exactly on ux's
~100-projectile local cap (≤~50 units + ~100 rounds = ~150 icons total), **as
derived under the retired uniform ceiling.** Whether the ≤~50-unit
contested-cluster target still holds once the Collective (§5.3, budget
~120–200/player) reaches a contested zone is the number ux and gameplay must
recheck jointly now that the envelope has landed; force-concentration
throttling and anti-deathball (§6.4) still bound how much of any faction's
total count can physically mass in one zone, which is the load-bearing
backstop regardless of the top-line number. If playtesting pushes real
clusters higher, fleet-abstraction bites at tactical zoom (ux `04` §2) and/or
`R_fire` drops — the match-wide particle total that architect's `03` §5.1
owns (~1,800–2,000 provisional) is never touched by this local tuning. Of the
three weapon families (§4.1), only kinetic rounds count against this budget —
energy is hitscan and costs nothing, and missiles are separately-simulated
guided entities (§4.5), not fire-event particles. Projectiles render as a
distinct lightweight visual class (small, unlabeled, not click-targetable —
ux `04` §8) so they never compete with units for legibility or targeting.

**4.3 Damage and health model.** Units have simple **HP pools** — no facing,
armor arcs, or damage types beyond the family rules — to keep combat legible at
few-pixel scale. Kinetic damage is `base × f(closing_velocity)` (a monotonic
scaling, curve TBD in balancing); energy and missile damage are fixed per hit.
There are no critical hits or randomness in resolution: the same geometry
produces the same outcome, which the deterministic sim requires and which keeps
the "commit to a trajectory" bet honest. **One faction-specific exception:**
Hegemony Corp ships carry a **shield layer that absorbs damage before hull HP**,
drawn from the same shared energy pool as movement and weapons (§5.4) — this
is the one place damage resolution isn't uniform across factions, and it's a
direct consequence of Hegemony Corp's refueling identity, not a separate combat
system bolted on. Exact HP values and the closing-velocity curve are balancing
work (Open Questions); the shield-vs-hull HP split and its HUD representation
are named dependencies (architect for the data model, ux for the readout —
§5.4, OQ11).

**4.4 Targeting and fleet commands.** Units **auto-target** by a default rule —
**the highest-threat in-range enemy** (the most dangerous target their weapons can
currently reach) — which the player can **override** with an explicit target or a
different priority preference (e.g. nearest, most-damaged, or hold-fire), issued
per-unit or fleet-wide. (The default is highest-threat; the alternatives are the
override menu, and which is default is tunable.) Crucially, group-command semantics must work on
**collapsed fleet markers** at zoomed-out scale (ux `04` §2's mandatory
fleet-abstraction): a player commands a fleet-of-many as one object — "this
marker engages that marker," "this fleet transfers there" — without drilling into
individual units. This aggregate command layer is co-owned with ux (their OQ3,
command semantics for a collapsed fleet); a collapsed fleet can be ordered to
transfer, engage, hold, or refuel, and resolves into individual auto-targeting
when contact is made.

**4.5 Point defense and counters (family counters).** Every family has a
physical counter, so combat is rock-paper-scissors by *geometry*, not by a
stat matrix:

- **Kinetic** is countered by **maneuvering to reduce closing speed** (rob it of
  its velocity-scaled damage) and by simply not being where the led shot goes.
- **Energy** is countered by **breaking LOS behind a body** — the single most
  important use of the celestial geometry as cover.
- **Missiles** are countered by **fuel exhaustion** (out-last them) and by **point
  defense**. *Point defense and missiles are one paired system* — PD exists to
  counter missiles, so they're designed and shipped together, not staggered.

Point defense is available to all factions — no exclusive access (§4.1) —
tuned per faction like every other weapon family.

**4.6 Fog of war, sensors, and LOS.** A player sees only what their sensors
cover; **celestial bodies occlude line of sight** (architecture doc §6.1's
segment-vs-circle test); scouting is mandatory. Sensor coverage comes from units,
structures, and relays, aggregated per player and — because teams are lobby-locked
— shared statically across a team (architecture doc §6.1). A currently-visible
coasting enemy reveals its **speculative** projected arc (§2.3); losing sight
hides both the unit and its arc. The extraction pulse (§3.3) is the one thing that
pierces the *scouting* requirement without a sensor lock — it is *the* reason a
hidden economy cannot stay hidden while it grows — **but it is still subject to
body occlusion** (§3.3), so it is not an exception to the LOS rules, only to the
need-a-scout-there rule. No faction carries a dedicated sensor-denial counter
(§3.3 — the concept retired with the four-faction model); concealment is
symmetric and comes entirely from occlusion and throttled extraction rate. A
pulse is detected if any friendly sensor
is **both** within its radius **and** has unoccluded line of sight to the emitter
— the same occlusion-aware union architect implements (`03` §6.2); visualized by
ux `04` §3a.

**4.7 Siege and home-base assault.** The endgame. A home base is a fixed anchor
(§6.5) with a large HP pool and **ground defenses** — fixed defensive batteries
that reach into low orbit. To destroy it, an attacker must: (1) **win orbital
dominance** over the home body (clear or pin the defending fleet), (2) **suppress
the ground defenses** enough to survive low orbit, and (3) **commit to low orbit**
to bombard the base's HP to zero (§2.6 — a hole they must climb out of). This is
deliberately a **multi-minute, legible, reversible-until-late** process: a defender
can bring a relief fleet, and an attacker who over-commits to the well without
securing their own retreat/fuel can be destroyed at the bottom of it. Ground-defense
strength, bombardment rules, and base HP are tuned so the siege is non-trivial but
not a stalemate (OQ9). Home bases are the board's persistent visual
landmarks (ux `04` §12) and the only win-condition target (§6.5).

### 5. Factions

**5.1 Asymmetry model (high — the doctrine-dial model is retired).** Legacy's
three factions are restored as **player-picked competitive sides** with
genuinely distinct playstyles, per director call (`notes/faction-revert-brief.md`):
**The Collective** (Linux), **Hegemony Corp** (Mac), **The Dominion** (PC). The
prior "moderate asymmetry over a shared commander toolkit / doctrine dial"
model — one numeric dial plus one reskinned verb per faction — is dead. What
still holds every faction to a common frame, so the game stays one game and not
three: the **same economy resources** (§3.1), the **same physics** (mutual
gravity, delta-v, discrete impulse burns), the **same movement command grammar**
(§2.2 — point-burn, planned transfer, queued burn are universal input verbs, not
faction-specific), the **same fuel model** (a per-unit delta-v gauge, §2.1),
and the **same win condition** (§6.5). What is **not** shared — and is exactly
where the high asymmetry lives — is each faction's **construction system,
roster shape, one signature combat mechanic, and refueling mechanism**:

| Faction | Diverges at | This document's section |
| --- | --- | --- |
| The Collective | **construction time** — how ships are built; **and refueling** — peer-to-peer delta-v mesh | §5.3 |
| Hegemony Corp | **roster shape** — how many ships, at what cost; **and refueling** — tethered shared energy pool | §5.4 |
| The Dominion | **combat time** — an activated verb on existing units; **and refueling** — dedicated tanker rigs | §5.5 |

Four different layers, not four positions on one dial, is *why* this is high
rather than moderate asymmetry: no shared parameter table can express "build
custom ships from modules," "few expensive inflexible ships," "overclock for
burst power at self-damage risk," and three unrelated refueling mechanisms as
the same kind of knob. Hard invariants
that still bind all three, carried over because they are good hygiene
independent of the asymmetry model: all factions are **mirror-matchable** (the
balance baseline, §5.7); **no faction may depend on a single irreplaceable unit
type** (legacy's Prism single-point-of-failure stays rejected — lore `01` §3.5,
and is the specific risk Hegemony Corp's small roster must design around, §5.4).
**Unit-count ceilings are no longer uniform across factions** — each faction
gets its own budget, shaped by its doctrine (Collective high-count swarm,
Hegemony Corp low-count elite, Dominion mid-count heavies). Architect's
unit-ceiling spike ("swarms must feel overwhelming" — highest netcode-survivable
count, per-faction or uniform) has returned a **provisional envelope**:
Collective ~120–200/player, Dominion ~40–60/player, Hegemony Corp ~15–25/player
(architecture doc §5.1); only the Collective's exact top end is still open,
pending a headless-harness sweep. §6.3 covers the fairness consequence.

**5.2 What replaces the doctrine dial: fairness is validated at the outcome
level.** With three factions expressed through different systems rather than
shared axes, there is no single numeric table to eyeball for balance. The
fairness target is **mirror parity and pairwise 1v1 win-rate parity across all
three matchups** (Collective-vs-Hegemony, Collective-vs-Dominion, Hegemony-vs-
Dominion), validated by playtesting, not derived from a shared formula — this
is the necessary cost of literal doctrines and is called out here as a balance
risk. Motion signature still reads per faction (ux `04` §4,
lore `01` §4.3): the Collective's many small hulls read as a loose, drifting
swarm; Hegemony Corp's few hulls read as deliberate, minimal-correction glides
(each unit is precious, piloted carefully); the Dominion's heavies read as
lumbering until an overclock burst snaps them into a sudden hard burn.

**5.3 The Collective — modular swarm.** Archetype: Linux.
Personality: communal, adaptive, open (lore `01`). Doctrine: an open-source
swarm — many cheap, self-repairing ships, and deliberately **no vulnerable
command ship** among its fielded units (the home base remains the universal
win-condition anchor, §6.5; this is about the fleet having no flagship whose
loss cripples it). **Signature hook: modular ship construction** — instead of
picking fixed hull types off a build menu, a Collective player assembles a ship
from **interchangeable modules** at a production structure: a chassis plus
slotted weapon, engine, sensor, and armor/repair modules, each an independent
build cost. Recipes can be saved and reused. This is a genuine **construction-
time system**, not a reskinned verb — it is the one place in this document
where a faction's asymmetry is a new UI surface rather than a new number.
Architect has **confirmed the module data model is feasible** (data-not-code,
a build-event on the same channel as burn-events — `notes/faction-revert-
brief.md`; architecture doc). **Starter module catalog (gameplay's scoping
call, now that feasibility is confirmed):** four slot types — weapon, engine,
sensor, armor/repair — with **two variants each at launch** (e.g. a kinetic and
an energy weapon module, a standard and a high-thrust engine module), enough
combinations to make assembly a real choice without an unbounded balance
surface; deeper catalogs are a tech-unlock path (§3.6), not a launch
requirement. **Self-repair**, the doctrine's other named trait, is a passive
HP-regen on damaged (not destroyed) Collective hulls away from active combat —
the Collective's answer to attrition is healing losses back rather than
(Hegemony Corp's approach, §5.4) fielding fewer, tougher targets, or (the
Dominion's, §5.5) burning risk for burst power. **Unit-count budget: ~120–200
per player** (architecture doc §5.1; the top end is the one figure still
open, pending a headless-harness sweep). Named balance risk: a high-count,
self-repairing swarm is the faction most likely to strain ux's
local-legibility cap and the projectile-budget assumptions (§4.2), flagged
there for recheck.

**Refueling: peer-to-peer delta-v mesh.** A Collective ship transfers delta-v
to nearby friendly Collective ships in range; the home base's reserve
**propagates outward through the connected swarm as an emergent relay**, hop
by hop, rather than the player micromanaging any single transfer. The transfer
itself is **rate-bounded, not instant equalization** (a fixed amount per
tick, confirmed feasible by architect `03` §3.5.1) — a newly connected ship
ramps up rather than snapping full, which keeps "how charged is my mesh right
now" a legible, gradual read rather than a step function. This is not a
tanker system — there is no dedicated logistics unit, any ship can relay to
any other in range, which is consistent with the doctrine's "no vulnerable
command ship" trait (no single relay is a point of failure the way a lone
tanker would be). The trade: **a cohesive, connected swarm stays fueled; a
ship that gets cut off from the mesh is stranded** exactly like any other
faction's stranded unit (§2.1), just reached by a different failure mode —
isolation instead of range; "connected" is a reachability question (some
chain of proximate friendlies back to a base-linked source, architect `03`
§3.5.1), not simple pairwise proximity. This gives the Collective a
distinctive vulnerability that mirrors the Dominion's raidable tankers (§3.4,
§5.5): picking off the ships that bridge a forward detachment to the rest of
the mesh can sever its fuel supply without ever touching a dedicated
logistics unit. Mesh transfer range and rate are tuning numbers (OQ11);
architect has already confirmed the underlying transfer-and-reachability
primitive as feasible and cheap (`03` §3.5.1).

**5.4 Hegemony Corp — premium integrated.** Archetype: Mac.
Personality: premium, proud, inflexible (lore `01`). Doctrine: integrated
quality — few expensive, powerful, **self-contained** ships, each a
fixed-loadout build (no field modification, the direct contrast to the
Collective's modularity). **Signature hook: a small roster of high-quality
units** — the doctrine expresses at the **roster-shape layer**: fewer hulls,
each individually stronger and costlier, rather than a new verb or a new
construction system. **Unit-count budget: ~15–25 per player** (architecture
doc §5.1, bounded from *below* by playability rather than from above by cost);
per-unit power/cost scaled up to compensate, so total fielded combat power is
the balance target, not head count (§5.7). **Named balance
risk, and the one this faction must design around explicitly:** a low-count
roster is structurally the closest to the single-irreplaceable-unit trap
(§5.1, legacy's rejected Prism). The mitigation is architectural, not
incidental — Hegemony Corp's roster floor must be **at least two or three
distinct hull roles** (§8) with power spread across them, so that losing any
one ship is a real loss but never a full defeat. This is a hard constraint on
however the ~15–25 budget is finally tuned, not a nice-to-have.

**Refueling: one shared energy pool, tethered to base, no self-regen.** Every
Hegemony Corp ship carries **one energy pool that powers movement, weapons,
and shields simultaneously — a triple triage**, not three separate gauges: a
ship that burned hard to reposition has that much less energy left for
shooting and shielding, and a ship that shielded through an engagement has
that much less delta-v left to disengage. There is **no self-regeneration**
— the pool only refills via a **long-range tether to the home base**, and the
recharge is **serialized: one Hegemony Corp ship at a time**, a deliberate
bottleneck that reads directly off the doctrine (few, precious, individually
maintained ships, never a fleet-wide refuel). This is also why Hegemony Corp
has no logistics chain to raid (§3.4) — there is no convoy or mesh, only a
straight-line dependency on being close enough to base, so the faction's
vulnerability is **structural range limitation**, not a target. The one-pool
model itself is **legacy-proven, not new**: legacy already shipped a single
`energy` field spent by both thrust and weapon fire (`ecs/burn.ts`,
`ecs/combat/attack.ts`) — this design reuses that shape rather than inventing
a new resource split. The serialized recharge queue is architect-confirmed
feasible as a small server-owned state machine (`03` §3.5.2), not a new
simulation subsystem. Recharge rate, tether range, and the one-at-a-time queue
timing are tuning numbers (OQ11); the shield/weapon/movement pool split is a
named dependency with ux (a HUD that reads as one resource under triple
pressure, not three separate bars — §4.3, §5.5's overclock meter is the
nearest existing precedent).

**5.5 The Dominion — overclocking heavies.** Archetype: PC.
Personality: brash, brute-force, maximalist (lore `01`). Doctrine: overwhelming
mixed old-and-new tech, backwards-compatible weapons across a roster that spans
legacy and modern hull types — the Dominion is the faction with the **most
distinct functional roles fielded at once** (§8), the opposite of the
Collective's single modular chassis and Hegemony Corp's minimal set.
**Signature hook: overclocking** — heavy, durable units carry an
**activated burst ability**: push a unit past its safe operating limit for a
temporary boost (candidate axis: thrust, fire rate, or weapon damage — which
axis, or a mix, is a tuning open question) at **two costs, not one**:
**self-damage** (HP loss, temporary system lockout, or both — tuning TBD), and
**an elevated delta-v burn rate** — "engines are thirsty," a director-locked
trait (2026-07-12) that ties the signature verb directly to the faction's
refueling identity below. Both costs echo the shape of the old heat-meter
concept but framed as genuine risk rather than a soft cooldown. **This is the
one faction whose signature hook is a combat-time verb**, not a
construction-time or roster-shape divergence: the player triggers overclock on
a unit or group mid-engagement, and it needs a HUD/exception-signaling
affordance to make the "burn hot and pay for it" trade legible (co-owned with
ux, analogous to the old heat-meter's home in ux's exception-signaling set,
`04` §9) — that affordance now has to read *two* depleting quantities (HP risk
and delta-v burn), not one, which is a slightly heavier ux ask than the
original single-meter concept. **Unit-count budget: ~40–60 per player**
(architecture doc §5.1 — close to the old flat baseline; this faction was
never the reason the ceiling reopened), traded for durability (heavy, tanky
hulls) rather than count. Named balance risk: both costs must be tuned as real
constraints, not a free burst — otherwise the Dominion gets the old Lambent's
"highest raw thrust" identity without its cost, breaking the non-hard-counter
principle (§5.7).

**Refueling: dedicated tanker rigs, big tanks, thirsty engines.** The Dominion
is the **only faction with a dedicated tanker unit** (§8) — a big, mobile
delta-v reserve that transfers charge to frontline ships in the field and
returns to the home base to refill itself; frontline ships may also fly home
directly, the same fallback every faction has. This is faction flavor, not a
game-wide pillar (§3.4) — no other faction has anything like it. The doctrine
runs hot on both ends: **overclocking burns fuel faster than normal operation**
(above), so the Dominion's baseline delta-v budgets skew toward **big tanks**
to compensate, and its tankers exist specifically to keep that thirsty,
overclocking roster topped up far from home. The direct consequence: **Dominion
tankers are high-value, raidable targets** (§3.4, §2.7 delta-v denial at the
logistical scale) — strand a Dominion force by killing its tanker before it
lands, and its self-damage-hungry heavies run dry faster than any other
faction's units would in the same position. The tanker's transfer is the
**same underlying primitive as the Collective's mesh** — a proximity-triggered,
rate-bounded delta-v transfer between two units — architect-confirmed feasible
and cheap (`03` §3.5.1), differing only in topology (Dominion: concentrated in
one dedicated hull; Collective: any two nearby friendlies). Tanker capacity,
transfer rate, and the overclock fuel-burn multiplier are tuning numbers
(OQ11).

**5.6 Faction fairness rules.** Mirror matches are the balance baseline
(identical faction on both sides). Factions must stay **non-hard-countering** —
preference and emergent synergy, not a rock-paper-scissors matrix where one
faction auto-beats another. This is a **live tension under literal doctrines**,
flagged explicitly here as a balance risk: "many cheap
self-repairing hulls," "few expensive powerful hulls," and "durable
tank-with-burst" read, on their face, like exactly the ingredients of a soft RPS
triangle (swarm saturates the few, the few's burst punishes the tank, the
tank's durability shrugs off the swarm's individually weak hits). The mitigation
is the same outcome-level validation as §5.2 — pairwise 1v1 win-rate parity,
playtested, not assumed — and, where a genuine counter-relationship does emerge
from the physics, keeping it **soft** (a real but not automatic advantage,
counterable by play skill and geometry, §2.7) rather than hard. **Fairness is
measured as roughly equal fielded combat power per economy tempo, not equal
head count** — the direct consequence of retiring the uniform unit ceiling
(§5.1): Hegemony Corp's low count times high per-unit power should land near
the Collective's high count times low per-unit power, for the same production
investment, and the Dominion's mid count times durability-plus-burst should
land in the same neighborhood. Ownership color is a **separate per-player
channel** from faction palette (`00-vision` §Factions; ux `04` §8; lore `01`
§4.3) — faction palettes never double as the eight owner colors.

### 6. Multiplayer, Team Composition & Fairness

**6.1 Compositions and teams.** Up to **8 players, any lobby-locked composition**
(1v1, 2v2, 4v4, FFA, 2v2v2, uneven like 2v6). **Teams are fixed at lobby**; there
is no in-match diplomacy (`00-vision` §Locked decisions), and relationships render
static per match (ally/enemy fixed — ux `04` §8). FFA is simply the composition
where every player is their own team. **Building and testing at 8 players is a
technical-validation requirement, not just a balance target**: the netcode/fog/
bandwidth risks (architecture doc) only de-risk at full scale, so matches must
run at 8 from early on; balance tuning then *sequences* upward from 1v1 and
small symmetric comps — an order of tuning effort, not a scope limit.

**6.2 Per-capita economy, spawns, and team-to-slot assignment (resolved —
contiguous team arcs).** Each player owns **one economy and one home body**; **no
team gets a resource bonus for size** — a larger team claims more territory and
must *defend more of it*. Body count and system size scale with player count.
Spawns use **N-fold rotational symmetry by player count**: the map is generated
per match from N, drawn from architect's **offline-validated C_N seed pool** with
a per-match variety overlay (body count/size, orbital radii/periods, resource
placement) — *not* a fixed pool of hand-authored maps, and equally not a raw
runtime roll, but a validated skeleton dressed with variety (architecture doc
§3.4). It places N home bodies as exact rotational images of one another on shared
orbital radii, so every player's start is **dynamically equivalent** (§6.3).

Team composition is a **lobby overlay** on those N equivalent slots, and *which
player gets which slot* is the assignment policy — an owned lever. **Resolved
policy: contiguous team arcs as the competitive default.** Each team occupies a
**contiguous run of adjacent slots** on the ring. Rationale:

- **It preserves symmetry at the team-block level.** For equal comps, contiguous
  arcs keep a coarser rotational symmetry between teams (2v2 on a C4 ring → teams
  on opposite arcs, C2 between them; 2v2v2v2 on C8 → C4; 4v4 on C8 → C2). Inter-team
  fairness is then geometric, not just hoped-for.
- **It never spawns a player surrounded by enemies.** Interleaving would put a
  player between two enemy neighbors at t=0 — a spawn-fairness hazard on a board
  where early position matters. Contiguous arcs give every team a single
  defensible frontier.
- **It makes uneven comps viable.** For 2v6, the small team holds a **short
  contiguous frontier**; combined with force-concentration throttling (§6.4), a
  short front is exactly where a smaller skilled side can defend by defeating the
  larger side *in detail* — winning the local fight the enemy cannot reinforce in
  time. Scattering the small team would rob it of that.

**Within its own arc**, a team's slots are not all equivalent — edge slots face
the enemy frontier, interior slots sit shielded behind teammates — so **a team
assigns its own members to slots within its arc in the lobby** (default:
unspecified / auto order). This edge-vs-interior choice is an **intra-team strategy
lever, not a fairness violation**: opposing equal teams hold mirror-symmetric arcs
with the identical edge/interior structure, so no team is handed an asymmetric
start by it. (This is the surviving piece of an earlier "teammate placement is
a lever" note: team-*block* placement is resolved above; within-block ordering
is the players' call.)

Unequal teams are inherently asymmetric in force; the geometric symmetry guarantee
applies **between equal teams**, and fairness for unequal comps comes from
per-capita economy + force-concentration throttling, not from pretending the
geometry is symmetric. **Interleaved / dispersed placement is retained as an
alternative lobby variety option** (a different, deliberately harder coordination
game), never the competitive default. FFA needs no grouping — each slot is its
own team, so FFA gets the full, clean C_N symmetry.

**6.3 Fairness under board drift (reworked — director's mutual-gravity call).**
The naive "a symmetric board stays symmetric" argument is dead: on a mutually
gravitating board, positions diverge over time. Fairness is rebuilt as a
**two-tier** argument, backed by the architect's stability model:

- **(a) Geometry — a rotationally symmetric system evolves *symmetrically*.** The
  competitive-default map is a **cyclic C_N** system by player count. It is
  **rotational, not mirror**, because orbits have handedness — a reflection would
  flip orbit direction and break equivalence. Under mutual gravity the whole
  configuration **precesses and rotates together**, so the N home bodies stay
  rotational images of each other *by the dynamics themselves*, not merely at t=0.
  Architect confirms mutual gravity here lives in a **bounded regime** (precession,
  wobble, resonance — ejection/chaos is design-excluded), and the **system-stability
  validator** (architecture doc §3.4) simulates every shipped seed over ≥2–3×
  match length and rejects any that ejects, collides, or leaves a bounded ratio
  band. Drift is slow and quasi-periodic, so even the non-default
  varied-asymmetric map class stays a **symmetric-in-expectation shared
  hazard**, not a per-player advantage.
- **(b) Dynamics — force-concentration throttling (§6.4)** is the **fully
  drift-independent backbone**, load-bearing regardless of map class.

Net: **geometry handles starting-position fairness; force-concentration handles
everything after.** This honors the director's call — the board still visibly
evolves; it just evolves *symmetrically* (architecture doc §3.4's symmetric-system
generator + stability validator). The competitive-default map class is the
N-fold rotational-symmetry generator (agreed with architect `03` §3.4).

**6.4 Force-concentration throttling (the drift-independent backbone).** The
load-bearing fairness mechanism survives the physics change untouched because it
depends only on transfers costing **time and fuel**, never on board symmetry: in a
normal RTS, numbers concentrate almost instantly because travel is cheap; here,
**reinforcement is gated by transfer time and delta-v**, so a larger side cannot
mass everywhere at once. A smaller, skilled side can therefore repeatedly win
*local* fights by concentrating where the enemy physically cannot reinforce in
time — **"defeat in detail," enforced by the engine.** This is what makes uneven
compositions viable, and it is *also* the anti-deathball mechanism (with the
local-density cap, §4.2): massing an entire force in one orbit is both physically
slow to assemble and subject to the hot-zone density ceiling, so it is rarely the
optimal play. It needs no symmetric board and no tuning knob to "kick in" — it is
a structural consequence of orbital mechanics.

**6.5 Win condition and remnant fleets.** **Elimination**: destroy every opposing
home base; last team standing wins. Losing your home base **kills your production
and cuts off every faction's refueling mechanism at the root**: the home base is
the universal fuel source (§3.4), so its destruction leaves every faction's
delivery mechanism with nothing left to deliver — **no new units, and no more
delta-v reaching the front**, full stop. **Surviving ships fight on** using
only the delta-v already in their gauge (§2.1) — a doomed, dangerous last
stand that ends when they run dry, after which the player **spectates** (this
carried-charge-only rule is what bounds the last stand; architecture doc §10.
Lore `01` §5.3 and ux `04` §12 deferred the ruling to gameplay; it's ruled
here, and those docs tighten their wording to match). This plays out with a
faction-flavored difference in *how* the last stand winds down, though never
in whether it ends: a Collective swarm's mesh keeps relaying whatever charge
already exists among its connected ships a little longer, since the mesh
itself doesn't need the base once fuel is already in the field, but the
supply is fixed and only drains; a Hegemony Corp ship, already unable to
self-regen, is simply stuck with whatever's left the instant the tether is
cut; a Dominion tanker that survives the base's fall still holds its own
onboard reserve and can keep serving frontline ships until *that* runs dry, a
small, faction-flavored extension of the last stand — but it can no longer
refill itself, so it is a one-way spend, not a reprieve. **Kingmaking** — an
eliminated-but-not-yet-spectating player's remnant fleet tipping a fight
between others — is accepted FFA texture, **bounded by dwindling fuel** (a
remnant cannot sustain a campaign, only a final strike or two). Home bases are
fixed anchors: spawn, economy heart, siege target, and persistent board
landmark (ux `04` §12).

**6.6 FFA vs. team texture.** The same rules produce different *feel* across
compositions. In **team play**, contiguous arcs (§6.2) create shared frontiers and
mutual-defense decisions; force-concentration throttling makes coordinated timing
(hitting one enemy from two teammates' fronts at once) the core team skill. In
**FFA**, the full C_N symmetry means everyone is equidistant from everyone, and the
texture is about *when* to commit and whom to leave alone — the "shifting
alliances" register survives here as **flavor only** (lore `01` §5.1), never a
mechanic (no in-match diplomacy — `00-vision`). Kingmaking (§6.5) is a feature of
this texture, not a bug, and is bounded by fuel.

### 7. Match Arc & Pacing

**7.1 Start → escalate → climax.** **Start:** each player is anchored to a home
body with a starter extractor and a small fleet, and scouts the system geometry
through body-occluded fog (§4.6). **Escalate:** finite deposits force expansion to
new bodies (§3.2) → expansion forces contact at contested Drift sites and transfer
nodes → orbital skirmishes → production and tech ramp → fleets grow and
fronts form at resource moons and Lagrange points. **Climax:** the **siege of home
bases** (§4.7) — the attacker wins orbital dominance, suppresses ground defenses,
and dives to bombard, while the defender races a relief fleet. Because home is a
fixed anchor, the endgame has a clear, dramatic objective.

**7.2 Anti-stall.** **No artificial timer.** Two structural forces prevent stalls:
**finite deposits** force expansion and therefore contact (turtling starves), and
the **evolving board** periodically exposes a previously safe position (the drift
moves cover and cheap-transfer geometry, manufacturing action without a scripted
event). Concrete pacing numbers — deposit sizes, depletion rates, expansion
cadence, and how aggressively the board's exposure events are tuned — are an owned
open question (OQ7) requiring playtesting to set.

**7.3 Match-length targets.** **~25–35 minutes** — shorter for 1v1, longer at 8
players — tuned via **economy pacing** (deposit sizes and depletion rates set how
fast the finite economy drives to a decision), **not a clock.** The lever is §7.2's
numbers: a faster depletion curve shortens matches by forcing expansion and contact
sooner.

### 8. Unit & Structure Roster (functional role names)

The consolidated manifest of what exists, by **functional role name**. Per the
naming-ownership split (lore `01` §7.8): **gameplay owns these role names** —
stable, load-bearing for the tables here; **lore owns the flavor name +
per-faction linguistic skin** layered on top (one role = one gameplay concept,
up to three faction-flavored names, one per restored faction — lore `01` §4.2).

**Economy/production structures are faction-agnostic** (home base, outpost,
extractor — below); with propellant retired (§3.1, §3.4), that's the entire
structure list — **no refinery, no depot**, since there is no cargo for either
to hold. All three factions build the same three structures, tuned only by
cost/build-time. **The tanker is the one exception: a Dominion-only unit**
(§5.5), not part of the shared frame — the Collective and Hegemony Corp field
no tanker-equivalent at all, because their refueling mechanisms (mesh, tether)
don't use one. **Combat unit roles diverge in how each faction expresses them,
not in whether they exist:**

- **Hegemony Corp and the Dominion** field roles as **whole hulls** off a build
  menu — a ship *is* a strike craft or a lance craft, built as such (§5.4, §5.5).
- **The Collective** expresses the same functional roles as **modules** slotted
  into a shared chassis (§5.3) — a role is which module(s) a given hull carries,
  and one hull can combine roles (a kinetic-module-plus-sensor-module hull is
  simultaneously a strike craft and a sensor picket). The role names below are
  therefore the Collective's **module-type vocabulary**, not separate hull
  types.

There is **no one-generic-combatant-per-faction floor** any more than there is a
uniform ceiling: Hegemony Corp's low unit-count budget must still cover **at
least two or three distinct hull roles** (§5.4's hard constraint against
single-point-of-failure), and the Dominion's roster is explicitly the widest
(§5.5, "most distinct functional roles fielded at once"). The Collective's
count is highest but its distinct *role* vocabulary can be narrowest, since
modularity substitutes combinatorial recipes for a long hull list.

| Role | Class | Function |
| --- | --- | --- |
| **home base** | structure | Fixed anchor: spawn, primary production, economy heart, siege target, universal fuel source (§3.4). One per player, the win-condition target (§6.5). |
| **outpost** | structure | Forward production/expansion base on a claimed body; extends production and presence outward (§3.5). |
| **extractor** | structure | Mining installation worked on a single deposit (Drift or minerals); depletes the deposit (§3.2). Distinct from outpost. |
| **tanker** | unit — **Dominion-only** | Big, mobile delta-v reserve; transfers charge to frontline ships and refills at the home base (§5.5). The Collective and Hegemony Corp have no equivalent unit — their refueling mechanisms (mesh, tether) don't use one. |
| **strike craft** | unit (hull for Hegemony/Dominion; module for Collective) | Baseline **kinetic** combatant — closing-velocity ballistics, must lead the target (§4.1). |
| **lance craft** | unit (hull for Hegemony/Dominion; module for Collective) | **Energy/hitscan** combatant — LOS-required, fixed damage, countered by breaking LOS behind a body (§4.1). |
| **sensor picket** | unit (hull for Hegemony/Dominion; module for Collective) | Scout / mobile sensor-coverage unit; extends fog-of-war vision and pulse-detection reach (§4.6). |
| **missile craft** | unit | Guided-missile combatant (§4.1). Ships as one paired system with the interceptor (§4.5). |
| **interceptor (PD craft)** | unit | Point defense vs. missiles; arrives *with* the missile craft (§4.5) — shipping one without the other is pointless. |

**The combat roster is five functional roles**, expressed per faction per the
split above, **plus the Dominion's tanker as a sixth, faction-exclusive
role**. Two of the five shared roles — strike craft and lance craft —
exercise the two signature orbital-combat ideas (lead-the-target vs.
break-LOS) at zero projectile-budget cost beyond the kinetic round itself
(§4.2); missile craft and interceptor add the guided/counter-guided layer as
a paired system. Everything else is the three faction-agnostic structures,
the sensor picket, and the home base.

---

## Open Questions

Explicit; nothing vague hides in prose. Cross-referenced to owners.

1. **Resource model (§3.1) — RESOLVED, revised 2026-07-12.** Two resources
   (Drift high-value+loud, minerals bulk+quiet); the prior third resource,
   propellant, is retired along with the fuel-as-cargo pillar (§2.1, §3.4) —
   fuel is a per-unit delta-v gauge, not a mined/refined/shipped commodity.
   Residual: deposit sizes and Drift-upgrade costs are balancing numbers.
2. **Extraction-pulse mechanics (§3.3).** Mechanic resolved: Drift-only (minerals
   silent), radius scales with extraction rate, periodic + time-decaying, reveals
   position not composition, and **range-limited + occlusion-respecting** (a body
   blocks the pulse like LOS; occluded mining is a real concealment play) —
   matching architect's occlusion-aware visibility union (`03` §6.2). Residual:
   the radius-per-rate curve, ping cadence, and decay-time numbers (balancing).
   Visualization owned by ux `04` §3a/§9.
3. **Fairness-under-drift & team-to-slot (§6.2–6.3) — RESOLVED, spawn geometry
   unaffected by the faction revert.** Bounded-regime mutual gravity + seeds
   validated over architect's horizon (architecture doc §3.4); N-fold
   rotational-symmetry generator (offline-validated C_N seed pool + variety
   overlay) is the competitive default; **team-to-slot = contiguous team
   arcs**, with **within-arc slot ordering the team's own lobby choice** (edge
   vs. interior — a strategy lever, not a fairness gap); interleaved = an
   alternative variety option. No residual blockers. Fairness **between
   factions** (as opposed to between spawn slots) is now a separate,
   unresolved question — tracked in OQ4 below, since it is a consequence of
   the faction revert, not the map geometry.
4. **Per-faction unit-count budgets and cross-faction fairness (§5.1, §5.6,
   §5.7) — MOSTLY RESOLVED, one residual.** Architect's unit-ceiling spike
   ("swarms must feel overwhelming") has returned a **provisional envelope**:
   Collective ~120–200/player, Dominion ~40–60/player, Hegemony Corp
   ~15–25/player (architecture doc §5.1). Only the Collective's exact top end
   (120 vs. 200) remains open, pending a headless-harness sweep. This document
   still owes: the per-unit cost/power scaling that makes "fielded combat
   power per economy tempo" roughly equal across factions (§5.7), and
   validation (playtest-driven, §5.2/§5.6) that the three pairwise 1v1
   matchups don't collapse into a hard-counter triangle. Hegemony Corp's
   ≥2–3-hull-role floor (§5.4) is a hard constraint on however its budget is
   finally tuned within the ~15–25 range.
5. **Signature-hook specs (§5.3–5.5) — RESOLVED for all three factions, with
   named dependencies.** Each hook is specced at the layer the revert brief
   assigns it: Collective → modular construction (a construction-time system;
   architect has **confirmed** the module data-model feasibility, and
   gameplay has set the starter catalog at four slot types × two variants
   each, §5.3); Hegemony Corp → small high-quality roster (a roster-shape
   constraint, self-contained); Dominion → overclocking (a combat-time
   activated verb, **ux-dependent** on an exception-signaling HUD affordance
   analogous to the old heat-meter concept). None violate the
   no-single-unit-dependency rule (§5.1). Residual: the overclock's exact
   boosted axis (thrust / fire-rate / damage / a mix) and self-damage
   severity, and the Collective's top-end unit count (OQ4), are the remaining
   open tuning items.
6. **Projectile budget derivation (§4.2) — mostly resolved, one recheck
   pending.** The prior ≤600 total-particle ceiling is **retired outright** by
   architect (`03` §5.1: the particle store scales to the match-wide worst
   case, provisionally ~1,800–2,000 — architect-owned, not asserted here).
   Architect invariants that still hold: bandwidth is not the binding
   constraint (kinetic rounds are fire-events; ~100 rounds/zone ≈ ~4 KB/s
   aggregate — `03` §5.2). What's still open: ux's ≤~50-unit local-legibility
   line (`04` §11/OQ2, a separate on-screen render budget from the match-wide
   total), tuned against the old roster and most exposed to the Collective's
   ~120–200/player swarm budget. Gameplay's caps (**`T_life = 4 s`,
   `R_fire ≈ 0.4 Hz`**) stay as the current best numbers but are flagged for
   joint recheck with architect and ux once the Collective's top end (OQ4)
   resolves.
7. **Anti-stall pacing numbers (§7.2).** Deposit sizes, depletion/expansion
   cadence, and how the evolving board's exposure events are tuned to hold the
   25–35 min target. Needs playtesting. Gameplay-owned.
8. **Tech scope (§3.6) — inclusion resolved: tech is part of the design.**
   Base rosters and doctrines are tuned first, tech layered in after — a
   tuning sequence, not a scope cut. Residual: progression depth and the
   upgrade-application model (instant / retrofit / build-forward).
9. **Home-base defense model (§4.7).** Ground-defense strength and range,
   bombardment rules, and base HP tuning for a legible but non-trivial multi-minute
   siege. Gameplay-owned; interacts with ux `04` §12 siege readability.
10. **Fuel-as-cargo / tanker routing model — CLOSED (director call, 2026-07-12).**
    The pillar this question depended on is retired outright (§2.1, §3.4): fuel
    is a per-unit delta-v gauge, not shipped cargo, so the three-way fork this
    open question tracked (full tanker micro / automated routes / bulk
    depot-to-depot) **no longer exists** — there is no cargo to route between
    depots that no longer exist either. The Dominion's tanker (§5.5, §8) is a
    faction-specific unit that transfers delta-v directly to ships and refills
    at base; it is fully specced there, not an open fork. Superseded by OQ11.
11. **Fuel-model tuning numbers (§2.1, §3.4, §5.3–5.5) — mechanic RESOLVED
    (director-locked 2026-07-12) and feasibility CONFIRMED, numbers open.**
    The per-unit delta-v gauge and all three per-faction refueling mechanisms
    are specced in full, and architect has already confirmed the underlying
    sim/netcode primitives feasible and cheap — the shared proximity-triggered,
    rate-bounded transfer behind both the Collective's mesh and the Dominion's
    tanker (`03` §3.5.1), and Hegemony Corp's serialized base-recharge queue
    as a small server-owned state machine (`03` §3.5.2). What's left is purely
    tuning: **per-unit-type delta-v budgets**; the **Collective's** mesh
    transfer rate and range between ships; the **Hegemony Corp** shared pool's
    tether recharge rate, tether range, and one-at-a-time queue timing, plus
    how the movement/weapon/shield split is weighted within one pool; the
    **Dominion's** tanker capacity and transfer rate, and the overclock
    fuel-burn multiplier ("thirsty engines," §5.5). ux owns the HUD dependency
    for Hegemony Corp's triple-pool readout (§4.3) and the Dominion's
    two-quantity overclock meter (§5.5).

---

*Dependencies summary — this document relies on: the architecture doc
(`03`: mutual-gravity determinism/drift budget §3.3, system-stability validator +
symmetric generator §3.4, evaluate-vs-solve prediction §3.6, L4/L5 spike §3.7,
**the per-faction unit-ceiling spike (provisional envelope landed, Collective
top end pending — OQ4), the modular-ship-construction data model
(feasibility confirmed — §5.3, OQ5), and the fuel-transfer/base-recharge
primitives (feasibility confirmed, `03` §3.5.1–3.5.2 — OQ11)**, projectile
budget §5.2, fog/visibility §6, networking §7); the UX doc (`04`: zoom-level
fleet abstraction §2, gravity-field and trajectory visualization §3/§5,
extraction-pulse visualization §3a, input grammar §6, HUD/aggregate signaling
§9 (**including the Dominion overclock affordance, pending — §5.5, OQ5**;
**and the Hegemony Corp triple-pool readout and Dominion two-quantity overclock
meter, pending — §4.3, §5.5, OQ11**), fuel readability §10 (**now the
per-faction refueling HUD, not tanker-routing/depot-network UI — §3.4, §5**),
combat/hot-zone density §11, siege readability §12); the lore bible (`01`:
Drift canon §2, faction fiction §3, naming ownership §7.8, the restored
Collective/Hegemony Corp/Dominion identities, and the retired "slush"
propellant fiction — §3.1). Cross-references above point to the relevant
sections.*
