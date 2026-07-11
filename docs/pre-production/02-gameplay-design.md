# Orbital Dominion — Gameplay Design (02)

> **Status:** Phase 2 outline (heading tree + intent per section). Not yet a
> full draft. Conforms to `00-vision.md` (Gate 1, approved 2026-07-11); every
> section below must stay consistent with it. Cross-references: the lore bible
> (loremaster), the architecture doc (architect), and the UX/UI doc (ux) are
> named inline where this document depends on them.

This document owns mechanics, economy, combat, win conditions, and
multiplayer/team-composition rules. It is organized per the document contract:
**Part I — Vision** (the full design), **Part II — First Playable** (the marked
MVP cut), **Part III — Open Questions**.

Load-bearing constraints inherited from `00-vision.md` that shape everything
below: commit-to-trajectory is the core verb; **mutual gravity** among primaries
(the board itself drifts — §00-vision "Physics"); fleets in the **tens per
player (~50–60 ceiling), never hundreds**; hard real-time, **no pause**;
elimination win; fuel-as-cargo is a named pillar; moderate faction asymmetry.

---

## Part I — Vision

### 1. Core Loop

**1.1 The minute-to-minute cycle.** Read the evolving field → commit burns →
contest and resolve when trajectories intersect; repeat as the board redraws
itself every orbit (~1–3 min inner-body periods).

**1.2 Commit-to-trajectory as the central verb.** A player does not steer units
continuously; they place a bet on where a unit will be and when, then the unit
coasts on rails until its next burn — planning, not twitch, is the skill.

**1.3 The macro loop.** Wrapped around the moment-to-moment: extract resources →
refine and ship propellant to the front → produce and expand → tech up → force
the siege. Each turn of this loop escalates board contact.

### 2. Orbital Movement & the Command Model

**2.1 Delta-v as master currency.** Every unit carries a finite delta-v budget;
every burn spends it; an empty tank is a drifting, near-helpless unit. Burns are
**discrete impulse events, not held continuous thrust** (legibility + netcode:
enables sparse burn-event broadcasting — see architecture doc, networking).

**2.2 Command grammar.** The verbs a player issues: point-burn, planned transfer
to a body/orbit/point, and queued burn orders that execute at future times or
positions (queued orders are part of how we replace pause — §00-vision "Time
control").

**2.3 Trajectory previews and the honest-preview rule.** Own units show their
committed coast path as **authoritative** — the previewed arc is the arc the sim
will fly, contingent on cross-machine determinism (architect owns the
mutual-gravity determinism/drift budget). Enemy arcs are shown only while
scouted and drawn speculative (§2.10, §4.6).

**2.4 Transfer choices as decisions.** Fast direct burn (expensive, reactive)
vs. slow efficient transfer (cheap, committal) vs. **gravity assist / slingshot**
(near-free, but slow and predictable — a smart enemy pre-positions to punish
it). This trade is the texture of every move.

**2.5 Timing windows.** Because bodies move, the cheap transfer to a target
opens and closes; launching "now vs. in 40 seconds" is a real decision, and the
enemy's position is drifting too.

**2.6 Altitude and positional stakes.** High orbit is safe but slow to intervene
from; **low orbit** enables surface bombardment but sits deep in the gravity
well — exposed to ground defenses and expensive to leave. A siege is a hole you
must climb out of.

**2.7 Kinetic geometry as a weapon.** Closing velocity matters (see §4.1), so a
slingshot strike — diving past a body to gain speed before impact — is a
signature high-skill play; delta-v denial (forcing an enemy to burn until
stranded) is another.

**2.8 Lagrange staging (Vision-tier, gated).** Parking a fleet at an L-point for
a cheap standing threat is a Vision aspiration, **gated on the architect-owned
L4/L5 stability spike** under mutual gravity; First Playable does not depend on
it (§Part II). Even if stable parking fails, "an L-point fortress that bleeds
station-keeping delta-v" is a fallback mechanic.

**2.9 Planning aids (the pause replacement).** Catalogue of thinking-room tools
that make hard real-time playable: live coast previews, transfer-window and
time-to-intercept ETAs, queued orders, and event alerts. The **evaluate-vs-solve
split**: reading time-to-intercept for an already-chosen path is cheap and live;
*solving* for the burn that produces an intercept is a throttled,
player-invoked query (see architecture doc, prediction cost).

**2.10 Navigating the evolving board.** Mutual gravity means the map itself
drifts; reading and anticipating that drift is a skill every player exercises
equally, and it is an onboarding problem shared with ux (see UX doc,
moving-and-evolving-board onboarding).

### 3. Economy

**3.1 Resource model (to be made explicit).** Working model: **Drift**
(high-value, powers advanced tech/units) + **minerals** (bulk construction) +
**propellant** (the fuel resource, physically shipped). Whether propellant is
refined from Drift/minerals or mined directly is an open question (§Part III).

**3.2 Extraction and expansion pressure.** Bodies hold finite mine sites; you
build outposts to extract; deposits deplete, so expansion to new bodies is
mandatory — this is the primary engine that forces board contact and prevents
turtling.

**3.3 The extraction pulse (economy vs. concealment).** Mining broadcasts your
position (adopted from lore — §00-vision "Setting"); growing your economy fights
staying hidden. Gameplay owns the mechanical detail: pulse radius, how it scales
with extraction rate, and how it interacts with fog of war (§4.6).

**3.4 Fuel-as-cargo (named pillar).** Propellant is mined/refined and
**physically shipped** across the system: tankers ferry it, depots cache it
forward, and supply-line raiding is real gameplay. Getting fuel to the front is
itself an orbital-mechanics problem, not a global resource pool. This section is
first-class and owes an explicit First Playable cut (§Part II).

**3.5 Production and construction.** The home base and outposts build units and
structures; build costs and times are tuned so that fielding the **tens-ceiling**
is optimal and mass-producing beyond it is a losing strategy (the ceiling is a
design invariant, not a soft target — §00-vision "Scope").

**3.6 Tech and upgrades.** A shared-shape tech progression (all factions use the
same structure; doctrine tunes the numbers — §5). Depth, upgrade-application
model, and whether tech is First Playable or deferred are open (§Part III).

### 4. Combat

**4.1 Weapon families.** Kinetic (ballistic, gravity-affected, must lead the
target, **damage scales with closing velocity**); missiles (guided, own thrust,
fuel-limited, interceptable); energy (hitscan, LOS-required, fixed damage).
Factions favor families via the doctrine dial, not exclusive access.

**4.2 Projectiles as particles and the projectile budget.** Projectiles are
sim particles sharing the ≤~600 total-live ceiling with units, so they carry
**lifetime and fire-density caps**. The budget is derived as a lifetime-capped
*local* density cap in the contested zone (co-derived with architect for
bandwidth and ux for icon legibility — all three costs peak in the same hot
zone). Projectiles render as a distinct lightweight visual class.

**4.3 Damage and health model.** Simple HP pools; kinetic damage multiplied by
relative closing velocity, energy/missile fixed. Exact numbers deferred to
balancing (§Part III).

**4.4 Targeting and fleet commands.** Auto-target with player-overridable
priority rules, issued per-unit or fleet-wide; group-command semantics must work
on **collapsed fleet markers** at zoomed-out scale (the aggregate command layer
that pairs with ux's mandatory zoom-level fleet abstraction).

**4.5 Point defense and counters.** Every family has a counter: maneuver to
reduce closing speed (kinetic), break LOS behind a body (energy), point defense
and fuel-exhaustion (missiles). PD is available to all factions via the shared
toolkit.

**4.6 Fog of war, sensors, and LOS.** You see only what your sensors cover;
celestial bodies occlude line-of-sight; scouting is mandatory. A currently-
visible coasting enemy reveals its speculative projected arc (§2.3); losing
sight (or Vision-tier sensor denial) hides it. Sensor/relay coverage detail and
how it interacts with the extraction pulse live here.

**4.7 Siege and home-base assault.** The endgame: win orbital dominance over an
enemy home body, suppress its ground defenses, and commit to low orbit to
bombard the base's HP to zero. Legible and dramatic because home bases are fixed
anchors (§6.5).

### 5. Factions

**5.1 Asymmetry model.** Moderate asymmetry over a shared commander toolkit
(same economy, physics, win condition, UI verbs for all); per-faction identity =
a **doctrine dial** plus **one signature verb**. Factions are data, not code
(architect-verified). All factions are mirror-matchable, and **no faction may
depend on another faction or on a single irreplaceable unit type**.

**5.2 The doctrine dial.** The numeric axes tuned per faction: thrust, fuel
efficiency, mass, sensor range (and their downstream effects on cost, HP,
weapon-family fit). Identity lives in tuning + one mechanic, never a separate
subsystem.

**5.3 The austere engineers — patient / logistics.** Delta-v ascetics: large
reserves, superior fuel efficiency, best at reading and exploiting the field.
Signature verb (working): *lay a flight-plan* — commit units to a highly
efficient pre-computed transfer/slingshot arc at near-zero fuel. (Identity leans
on efficient-transfer mastery, not Lagrange fortresses — §2.8.)

**5.4 The industrial haulers — mass / attrition.** Cheap, salvage-built,
expendable hulls. Crucially **economic mass, not numeric**: they sit under the
**same uniform per-player particle ceiling** as everyone (raising N would raise
every client's cost — hard invariant), winning by cheaper units, faster
replacement, and attrition throughput. Signature verb (working): *dump
expendable bodies* — rapid cheap deployment. Anti-deathball incentives (§6.4,
and ux peak-local-density) prevent one-orbit stacking.

**5.5 The Drift-cult — high-thrust strike.** Highest raw thrust in the game via
volatile refined-Drift burns, at a cost (instability/heat, and loud on sensors —
ties to §3.3). Signature verb (working): *rapid powered re-vector* — a
high-thrust course change others cannot match, at a risk/heat cost.

**5.6 The syndicate — precision / sensor-denial (deferred 4th, Vision).**
Fragile, surgical, information-warfare doctrine. Its signature (area sensor
denial / extreme-range strike) is **deliberately out of First Playable** because
it touches netcode trust; and by design its disruption stays **local and
physical** (a jamming zone you fly around; parasitism requiring proximity you
can punish), never a global/remote disable.

**5.7 Faction fairness rules.** Mirror matches must be balanced; the doctrine
dial must keep factions non-hard-countering (they express preference and create
emergent alliance synergy, not a rock-paper-scissors matrix). Ownership color is
a separate per-player channel from faction palette (§00-vision "Factions").

### 6. Multiplayer, Team Composition & Fairness

**6.1 Compositions and teams.** Up to 8 players, any lobby-locked composition
(1v1, 2v2, 4v4, FFA, 2v2v2, uneven). **Teams are fixed at lobby**, no in-match
diplomacy (§00-vision "Locked decisions"); relationships render static per match.

**6.2 Per-capita economy and spawns.** Each player owns one economy and one home
body; no team gets a resource bonus for size — a larger team claims more
territory and must defend more of it. Body-count and system size scale with
player count. Spawns use **N-fold rotational symmetry by player count** (§6.3):
home bodies equally spaced on shared orbital radii so every player's start is
dynamically equivalent, with team composition applied as a lobby overlay on top.
Teammate placement on the ring — adjacent (clustered mutual defense) vs.
dispersed/interleaved — is itself a fairness and strategy lever, and it matters
most for uneven comps (2v6, 2v2v2v2); the assignment policy is an owned decision
(§Open Question 3). The map is generated per match from the player count N (a
parameterized C_N family, not a fixed map pool — the lobby passes N at
generation time).

**6.3 Fairness under board drift (reworked — director's mutual-gravity call).**
The naive "symmetric board stays symmetric" argument is dead: on a mutually
gravitating board, spawns diverge. But architect confirmed mutual gravity here
lives in a **bounded regime** (precession, wobble, resonance — the ejection/chaos
case is design-excluded), with a stability generator that simulates every shipped
seed over architect's validation horizon (architecture doc §3.4) and rejects any
that ejects, collides, or leaves a ratio band. Fairness is then two-tier: (a) **geometry — an N-fold rotationally
symmetric system (cyclic C_N by player count — rotational, *not* mirror, because
orbits have handedness and a reflection would flip orbit direction and break
equivalence) precesses and rotates *together*, keeping every home body
equivalent by the dynamics themselves, not merely at t=0.** This
is the strongest lever and the competitive default; drift is slow and
quasi-periodic, so even the varied-asymmetric map class (Vision-only, for map
variety) stays a symmetric-in-expectation shared hazard rather than a per-player
advantage. (b) **dynamics — force-concentration throttling (§6.4)** is the
load-bearing, fully drift-independent backbone regardless of map class. Net:
geometry handles starting-position fairness, force-concentration handles
everything after. This also honors the director's call — the board still visibly
evolves, it just evolves *symmetrically* (architecture doc: system-stability
validator + symmetric-system generator).

**6.4 Force-concentration throttling (the drift-independent backbone).** The
load-bearing fairness mechanism survives the physics change untouched because it
depends only on transfers costing **time and fuel**, not on board symmetry:
orbital distance throttles how fast any side can mass force, so a smaller skilled
team can win local fights where the enemy physically cannot reinforce in time —
"defeat in detail," enforced by the engine. This is what makes uneven
compositions viable, and it needs no symmetric board.

**6.5 Win condition and remnant fleets.** Elimination: destroy every opposing
home base; last team standing wins. Losing your home kills production, but
**surviving ships fight on** using the fuel they carry — a doomed, dangerous last
stand — then you spectate. Kingmaking is accepted FFA texture, bounded by
dwindling fuel.

**6.6 FFA vs. team texture.** How the same rules feel across FFA and team play;
shifting-alliance fiction is FFA flavor only, never a mechanic (§00-vision).

### 7. Match Arc & Pacing

**7.1 Start → escalate → climax.** Anchored spawn with a starter extractor and
small fleet → finite deposits force expansion → contact at contested sites and
transfer nodes → fleet clashes and supply-line war → siege of home bases.

**7.2 Anti-stall.** No artificial timer; finite deposits force expansion and
contact, and the evolving board periodically exposes previously safe positions.
Concrete pacing numbers (deposit sizes, depletion rates, expansion cadence) are
an owned open question (§Part III).

**7.3 Match-length targets.** ~25–35 minutes, shorter for 1v1 and longer at 8
players; tuned via economy pacing, not a clock.

---

## Part II — First Playable (MVP cut)

The smallest version that proves the core: commit-to-trajectory combat on a
live gravity board with fuel logistics and elimination. Marked in/out per system.

- **Movement & commands (IN):** delta-v, impulse burns, coast-on-rails, planned
  transfers, gravity assists, live coast previews, transfer-window/intercept
  ETAs, queued orders. **Deferred:** Lagrange-point parking (gated on architect
  spike — §2.8).
- **Economy (IN):** Drift + minerals + propellant, mine sites/outposts,
  depletion-driven expansion, the extraction pulse. **Resource-model detail**
  resolved before draft (§3.1).
- **Fuel-as-cargo (PARTIAL — explicit cut):** forward **depots** and shipped
  propellant IN; **full tanker micro deferred** (depots without tanker
  micromanagement first), per §00-vision "Locked decisions."
- **Combat (IN):** **kinetic (closing-velocity ballistics) + energy (hitscan,
  LOS-required)** — decided. This pair exercises both signature orbital-combat
  ideas (lead-the-target vs. break-LOS-behind-a-body) at zero extra
  projectile-budget cost, since energy is hitscan and only kinetic rounds are
  particles. Includes projectile-budget caps on kinetic rounds, fog of war +
  LOS, scouted speculative enemy arcs, and siege/home-base assault. **Deferred
  to Vision:** missiles and point defense (they arrive together — PD needs
  missiles to counter).
- **Factions (IN):** 3 — engineers, haulers, Drift-cult — with doctrine dials
  and their signature verbs. **Deferred:** the syndicate and all sensor-denial.
- **Tech (DEFERRED):** decided — no tech tree in First Playable. Doctrine dials
  plus base units carry FP balance, so the core loop is validated without
  tech-tree confounds. Tech progression is a Vision feature (§3.6).
- **Compositions (IN):** **build and test for 8, tune from small** (shared
  one-truth with the architecture doc). First Playable *exercises* up to 8
  players in any lobby-locked composition — running 8-player matches is a
  technical-validation requirement, since the netcode/fog/bandwidth risks only
  de-risk at full scale (architecture doc). Gameplay balance-validation then
  *sequences* tuning from 1v1 and small symmetric comps upward to 8 — an order
  of tuning effort, not a scope exclusion.
- **Maps (IN):** N-fold rotationally-symmetric systems (guaranteed-fair,
  dynamically-equivalent starts). Validated-bounded *asymmetric* maps deferred to
  Vision (variety layer); variety within symmetry (body count/size, orbital
  radii/periods, resource placement) is available in First Playable.
- **Time control (IN):** hard real-time + the planning-aid set above; solo
  practice may pause.

## Part III — Open Questions

Explicit list; nothing vague hides in prose. Cross-referenced to owners.

1. **Resource model (§3.1).** Two resources or three? Is propellant mined or
   refined, and from what? Bounds the whole economy and the fuel pillar.
2. **Extraction-pulse mechanics (§3.3).** Pulse radius, scaling with extraction
   rate, interaction with fog and sensor denial. (Touches ux visualization.)
3. **Fairness-under-drift validation (§6.3).** Largely resolved by architect:
   bounded-regime mutual gravity, seeds validated over architect's validation
   horizon (architecture doc §3.4), and an **N-fold rotational-symmetry
   generator** adopted as the competitive default.
   Remaining Phase 2b items: team-to-position assignment for uneven/FFA comps
   (interleaved vs. adjacent), and confirming the First Playable map class.
   (Was a blocking dependency; now unblocked.)
4. **Mass-doctrine particle budget (§5.4).** The exact uniform per-player unit
   cap and hauler cost/replacement tuning within it. Co-owned with architect.
5. **Signature verb specs (§5.3–5.6).** Turn the working verbs into concrete
   mechanics with numbers; confirm none violate the no-single-unit-dependency
   rule or the netcode-trust boundary (syndicate).
6. **Projectile budget derivation (§4.2).** The co-derived local-density cap
   (with architect for bandwidth, ux for legibility) → per-unit fire density ×
   flight time.
7. **Anti-stall pacing numbers (§7.2).** Deposit sizes, depletion/expansion
   cadence, and how the evolving board's exposure events are tuned.
8. **Tech scope (§3.6).** First Playable inclusion resolved: **deferred** (no FP
   tech tree). Remaining Vision-tier: progression depth and the
   upgrade-application model.
9. **Home-base defense model (§4.7).** Ground defenses, bombardment rules, and
   HP tuning for a legible but non-trivial siege.
10. **Fuel-as-cargo full cut (§3.4).** The tanker-micro layer deferred from First
    Playable — its Vision-tier design.

---

*Dependencies summary — this document relies on: the architecture doc
(mutual-gravity determinism/drift budget, networking rebuild, L4/L5 spike,
projectile/particle caps); the UX doc (zoom-level fleet abstraction,
gravity-field and trajectory visualization, evolving-board onboarding,
ownership-vs-faction color); the lore bible (faction fiction, Drift canon,
naming). Cross-references above point to the relevant sections.*
