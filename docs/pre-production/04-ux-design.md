# 04 — UX / UI Design (Orbital Dominion)

> **Status:** Phase 2b full draft. Conforms to `00-vision.md` (Gate 1, approved
> 2026-07-11); every section stays consistent with it. Owner: ux. Structured per
> the document contract: **Part 1 — Vision** (the full design), **Part 2 — First
> Playable** (the marked MVP cut), **Part 3 — Open Questions**.

**Scope.** This document owns how Orbital Dominion is *seen and operated*: the
camera and spatial model, reading the board (gravity field, motion, time),
trajectories and commands, the HUD and information architecture, identity and
color, the screen inventory and flow, onboarding, and pixel-art readability
direction. It does not own game balance (gameplay `02`), simulation or netcode
(architect `03`), or faction fiction and naming (loremaster `01`); it consumes
their outputs and specifies the presentation layer over all of them.

**The one sentence everything serves.** From `00-vision.md`: *the player commits
units to trajectories on a board that is itself moving and evolving.* The UI's
entire job is to make **"where will things be, and when, and what will it cost"**
legible at a glance rather than computed in the player's head — in hard real-time,
with no pause to lean on, at up to 8 players' worth of state.

**Cross-doc dependencies.** gameplay `02` owns the resource model, fuel-as-cargo
mechanics, signature verbs, and the extraction-pulse mechanic; architect `03`
owns interest management / fog culling, the projectile/particle caps, per-frame
field data, and what the client can compute; loremaster `01` owns faction
silhouettes, material treatments, and naming. Live cross-owned threads carried in
this draft are listed with their status in Part 3.

---

## Part 1 — Vision (the full design)

### 1. Readability philosophy

The whole design serves the one sentence above. The player commits units to
trajectories on a board that is itself moving and evolving, so the interface's
first responsibility is to answer *"where will things be, and when"* by showing
it, not by asking the player to integrate orbits mentally.

Two rules govern every later decision:

- **Show consequence, not raw physics.** Surface predicted future positions,
  delta-v costs, and transfer windows as concrete on-screen cues. The player
  should never have to mentally propagate an orbit; the machine already does it
  for previews, so the UI spends that computation on the player's behalf.
- **Legibility is a design invariant, not a polish pass.** The tens-of-units
  ceiling (`00-vision.md` §Scope), selective path display, fleet abstraction, and
  aggregate-and-exception signaling are all here because a hard-real-time board
  for 8 players collapses into unreadable spaghetti without them. They are
  mechanics and constraints, co-owned with gameplay and architect, not optional
  visual flourishes.

Everything downstream — the camera, the overlays, the HUD, the color system — is
an application of these two rules to a specific readability problem.

### 2. Camera & spatial model

The game is played across **two continuous scales bridged by a single zoom axis**:

- **System view** — the whole star system in frame: the strategic picture, the
  drifting gravity field, home-base landmarks, fronts, and fleet markers. This is
  where the player reads geometry and plans transfers.
- **Tactical view** — a single orbit or engagement: individual clickable units,
  precise burn gestures, combat detail. This is where the player executes.

Zoom is continuous (no hard mode switch), but the *representation* changes with
scale, and that change is load-bearing:

- **Zoom-level fleet abstraction is mandatory, not polish.** At system scale,
  clusters of units collapse into **fleet/count markers**; they resolve into
  individual icons only as the player zooms into a region. This is the
  load-bearing mechanism that keeps the full particle ceiling legible: the board
  can carry up to ~400 units and ~200 projectiles (the illustrative split under
  architect's ≤600 total-particle ceiling; the exact projectile share is the
  co-derived budget in §11 and OQ2) without ever asking the player to parse
  hundreds of individual icons at once. Abstraction is driven by **both zoom and
  local density** — see §11 for the peak-local-icon-density rule that forces
  collapse even at tactical zoom inside a dense siege.
- **The camera is free-roaming and decoupled from unit selection.** In a no-pause
  game a player must be able to look at one front while a fleet coasts elsewhere;
  the camera never yanks to a selected unit. Selection, alerts (§7), and a
  minimap/strategic readout (§9) let the player *jump* attention deliberately
  rather than being dragged.
- **The board has no fixed "up."** Because bodies orbit and the field precesses,
  the camera holds a stable inertial frame (the star-system frame) by default so
  the player builds a persistent mental map; an optional body-locked follow frame
  is available when tracking a unit through a specific orbit.

### 3. Reading the board: gravity-field visualization

The gravity field is the single most important thing on screen, because it
dictates every trajectory — and per `00-vision.md` §Aesthetic it must be *seen*,
not inferred. Three overlay layers render it:

- **Dithered gravity-contour rings.** Concentric dithered bands visualize the
  field's strength around each well, in the 8/16-bit idiom (dither patterns, not
  smooth gradients). They let a player eyeball "cheap here, expensive there" and
  read the shape of a slingshot before committing.
- **L-point markers.** The five Lagrange points of each **significant primary
  pair** are marked, since they are the natural staging and ambush geometry
  (gameplay §2.8). "Significant" provisionally means star–planet pairs plus
  planet–moon pairs above a mass-ratio / separation threshold — rendering all five
  L-points for every body pair would itself be clutter — and the exact threshold is
  handed to architect alongside the OQ1 field-data contract, since it derives from
  the body configuration the generator emits (`03` §3.4). Their metastability
  status is Vision-tier and gated on architect's L4/L5 spike (`03` §3.7); the marker
  renders regardless, because *where* the L-point is remains meaningful even if
  parking there costs station-keeping fuel.
- **Sphere-of-influence boundaries.** A light boundary where one body's pull
  dominates its neighbor's, so the player can read handoffs between wells (the
  moment a transfer "captures" into a moon's influence).

Two properties make this harder than a static legend, and both are first-class:

- **The field itself evolves.** On the mutual-gravity board (`00-vision.md`
  §Physics) the contours, L-points, and cheap-transfer geometry *drift* over the
  match. The overlays are therefore **live and animated**, redrawn as the board
  precesses (continuous per-frame is free — see the data contract below). With the
  rendering now resolved, teaching a player to read a *changing* field is the
  residual hard problem, and it is an onboarding one (§14, OQ1).
- **Transfer-window indicators** turn the invisible "good burn window" into an
  on-screen, time-bound cue: *a cheap transfer to that target is available now /
  opens in N seconds / closes in N seconds*, the visual anchor for the
  timing-window decisions in gameplay §2.5 and what lets a player exploit windows
  without solving orbital mechanics in their head. **Cost reconciliation with
  architect's solve tier:** the *ambient* window overlay is a property of board
  geometry at **body-pair granularity** (when a cheap transfer between body A and
  body B is open), computed once and shared across all of a player's units — it is
  *not* a per-unit solve, so it does not fall under the throttled per-unit intercept
  query of §4/§6 and architect `03` §3.6. The expensive, throttled, player-invoked
  solve is the *per-unit* question "what burn gets **this** unit into that window,"
  which stays on-demand. **Confirmed by architect (`03` §9.2 iv):** the ambient
  body-pair overlay is **always-on**, computed client-side on a coarse ~1–3 s cache
  (a phase-angle read, like the field itself) with no server broadcast — it flags
  that a window is open rather than solving the optimal burn, which is what keeps it
  cheap enough to stand always-on.

**Data dependency (OQ1 — RESOLVED; contract in architect `03` §9.2).** The overlay
is client-derivable for effectively free and costs **no bandwidth**: the client
already holds the ~15–25 body positions and masses (refreshed by the body-state
keyframe on every network send), and the field is computed in a **fragment shader**
with the bodies as uniforms — a 64×64 grid × ~25 bodies is trivial on the GPU and
entirely off the CPU tick (32×32 is the safe floor, 64×64 the target). No server
field feed is needed or wanted. The confirmed contract:

- **Contour scalar: instantaneous gravitational potential** Φ = −Σ GM/r, drawn at
  **log-spaced levels** (linear levels bunch at the star and hide the planet wells).
  If equipotentials read poorly in practice, **acceleration-magnitude |g|** — which
  peaks sharply at each body — is the equally-cheap fallback; both are client-derived
  at the same negligible cost, so it is a visual call settled in playtest.
- **Hard constraint from architect (`03` §9.2):** under mutual gravity there is **no
  global rotating frame**, so the classic effective / Jacobi potential *does not
  exist*. These contours are the **instantaneous** field; nothing in the overlay (or
  the L-point treatment) may imply rotating-frame zero-velocity curves.
- **Sphere-of-influence boundaries** derive from the same body array
  (r_SOI ≈ a·(m/M)^{2/5}); **L-point markers** are the per-frame recompute in
  architect `03` §3.7.
- **Refresh: continuous per-frame**, which is both free (shader fed by
  per-send-updated uniforms) and desirable — showing the field *drift* is a feature,
  not a cost. Throttling is only a weak-GPU fallback if the field is ever sampled
  CPU-side.

### 3a. Sensing, fog of war & the extraction pulse

What the player can *see* is its own readability layer, sitting between the board
and every downstream read (enemy paths in §5, targeting in §11).

- **Sensor coverage** is drawn as a soft owned-coverage region (aggregated per
  player/team; teams are lobby-locked, so team coverage is static per match —
  architect `03` §6.1). The player reads at a glance where they have eyes and
  where they are blind.
- **Body-occluded line-of-sight** matters because celestial bodies block sight
  (architect `03` §6.1): the UI must make "you cannot see behind that moon"
  legible, so that a contact vanishing behind a body reads as *occlusion*, not
  *destruction*.
- **Scouting freshness decays.** A scouted enemy position, and the speculative arc
  drawn from it (§5), must visibly **age** — dimming and growing more tentative as
  the data gets older — so a player never over-trusts a stale contact. This is the
  visual half of enemy-path honesty (OQ8).

The **extraction pulse** (mechanic owned by gameplay `02` §3.3; its visualization
owned here) has **two distinct reads**, because the same event means opposite
things to the two sides:

- **The emitter read** — *your own* "you are loud right now, at this radius"
  feedback. When your extractor is mining, the HUD (§9) and a soft on-board radius
  around the extractor show how far your position is being broadcast, so the
  economy-vs-concealment tradeoff is *felt* while it happens, not discovered after
  a raid. The louder the extraction rate, the larger and more insistent the cue.
- **The detector read** — a contact ping that is unmistakably *distinct from a
  normal sensor contact*. It says "someone is mining over there," not "a unit is
  exactly here": a spatial, time-decaying board cue with a fuzzy position (a
  region, not a crisp icon) that fades as the information ages. Distinctness is
  carried by shape and behavior (a pulsing region vs. a hard unit icon), not by
  hue alone, so it survives the color-vision constraints in §16.

Concrete parameters for both reads — emitter radius vs. extraction rate, detector
ping intensity, decay time, and the exact distinctness treatment — are OQ9,
depending on gameplay `02` §3.3 for the underlying mechanic.

### 4. Reading motion & time

**Motion carries meaning.** Orbit direction and speed, and a unit's burn cadence,
are read directly from animation: a body's spin and the sweep of its moons tell
the player which way and how fast the geometry is turning; a unit's plume tells
the player it just committed delta-v. Motion is also the **faction motion-signature
channel** (§8), a three-way spec co-owned with loremaster `01` and gameplay `02`
(OQ7): the *way* a ship moves is identity, not just physics.

**Time legibility without a time lever.** Because there is no pause or slow-mo in
multiplayer (`00-vision.md` §Time control), the player cannot stop the clock to
think — so the UI delivers time legibility as **on-demand readouts** rather than a
frozen frame:

- **Time-to-intercept** for a chosen path (cheap and live — reading the clock on
  an already-decided trajectory; architect `03` §3.6 confirms this tier is
  per-frame affordable).
- **Window open/close ETAs** on transfer opportunities (§3).
- **Burn-completion times** on queued and in-progress orders.

The player reads the clock instead of freezing it. The *solve* case — searching
for the burn that produces a given intercept — is a throttled, player-invoked
query (gameplay §2.9, architect `03` §3.6), surfaced in the planning-aid toolkit
(§7), not computed continuously per unit.

### 5. Trajectories & selective path display

**Selective path display is a mechanic, not a settings toggle.** Neither "all
paths on" (spaghetti — unreadable at scale) nor "all paths off" (blind) is
acceptable. Instead, an arc is drawn for the units the player is currently *acting
on or attending to*: the unit or group being commanded, hovered, selected, or
actively scouted. This scopes the drawn-path set to what is relevant right now,
which is what keeps the board legible even near the particle ceiling. What
triggers a path to draw:

- **Commanding / previewing** — a unit or fleet you are issuing or staging a burn
  for shows its resulting arc (§6).
- **Selection** — selected own units show their committed coast path.
- **Hover** — hovering a unit or fleet marker reveals its arc transiently, for
  quick inspection without committing selection.
- **Enemy inspection (scouted)** — a *scouted* enemy's speculative arc is available
  on the **same on-demand triggers as own units** (hover, or select / target-
  designate it) — **not** auto-drawn for every visible enemy. Being scouted is an
  *information guarantee* (`00-vision.md` §Enemy paths): while an enemy sits in your
  sensor coverage its arc *can* be shown, but showing it is still gated on the
  player attending to that enemy. This is what keeps a crowded 8-player board from
  filling with dozens of standing dashed arcs — the same anti-spaghetti scoping that
  governs own paths governs enemy paths. (An optional player toggle to auto-draw
  scouted-enemy arcs within the current tactical viewport, density-capped, is a
  convenience deferred to Vision, not a default.)

Two honesty rules govern how arcs are drawn:

- **Own paths are authoritative, fading toward the honest horizon (`03` §7.4).**
  A coasting own unit is exactly predictable (units are massless and fly the
  deterministic field between burns — `00-vision.md` §Physics), so the previewed arc
  *is* the trajectory the sim will fly. Architect resolves the boundary treatment:
  the full body-state is keyframed on **every** network send, so board divergence is
  continuously erased, and the preview horizon is the empirical point where measured
  divergence crosses ε (a micro-benchmark output — architect `03` §7.4/§12).
  **Rendering rule:** own arcs render solid near the unit and **fade toward that
  horizon** rather than ending in a hard, falsely-precise line — the fade *is* the
  honesty signal, telling the player "confidence thins out past here" without a
  misleading crisp endpoint. The horizon distance is architect's number; this fade
  treatment holds at whatever it resolves to.
- **Enemy paths are speculative.** A scouted enemy's projected arc is drawn
  **dashed and dimmed** (`00-vision.md` §Enemy paths), honestly signaling that the
  enemy can burn out of the shown arc at any time — commitment cuts both ways. The
  dashed arc also **ages** with scouting freshness (§3a): the older the contact,
  the more tentative the arc reads, until it decays entirely. Exactly how
  "speculative" is drawn, and its decay curve, is OQ8 (depends on gameplay `02`
  scouting/fog state model).

**The commit-to-trajectory preview is the honest replacement for pause-to-plan.**
The player plans against *predicted future positions* while the sim keeps running:
the preview shows where the target body/enemy/L-point will be at arrival time, and
the resulting own arc, so the player can evaluate a burn against the future board
before committing it. This is the concrete answer to "how do you plan without
pause" — you plan against the predicted future, not the frozen present.

### 6. Commanding units: controls & input

**Browser-first input, no exotic hardware assumed.** The scheme is mouse +
keyboard only; nothing depends on a third mouse button, a gamepad, or a modifier
the browser eats. Core verbs:

- **Select** (click), **box/group-select** (drag a marquee), and **command a
  collapsed fleet marker as a single unit** — so the aggregate layer (§2, §9) is
  commandable, not just viewable. Group-command semantics on collapsed markers are
  co-owned with gameplay `02` §4.4 (what a collapsed fleet can be told to do).
- **Issue a burn by drag-gesture.** The primary command is a directional drag from
  the selected unit/fleet: direction sets the burn vector, drag length sets
  magnitude (delta-v spent), with a live preview arc (§5) and a live cost readout
  (§10) updating as the player drags — so the player sees the consequence *and*
  the price before releasing.
- **Planned transfer** — target a body/orbit/L-point and the UI offers the
  computed transfer (the *solve* query, throttled — §4, gameplay §2.9) as a
  previewed arc to accept or adjust.
- **Deploy-to-rally** — drag a destination from a production source (base/outpost)
  to set where newly-built units go; the rally point is a persistent, editable
  target. This is the build-side companion to the burn gesture and the host for
  the hauler signature verb below.

**Queued / planned burn orders are the primary "thinking room" verb.** In a
no-pause game, skill must live in planning rather than twitch, so the player
**stages orders against future windows** and they execute on their tick. It gets
the same gesture-level definition as the immediate burn:

- **Setting the execution point.** The player picks *where/when* a staged burn
  fires by placing a marker along the unit's predicted coast arc; dragging the
  marker along the arc scrubs the execution point in time, because position along a
  coast maps to time (the arc doubles as a time axis). The marker can also
  **snap to a transfer-window cue** (§3) — dropping it on a window pin sets
  execution to that window's open time.
- **Setting the burn.** At the staged point the player issues the ordinary
  **burn-by-drag** (direction + magnitude), previewed against the unit's *predicted
  future state at that point* — so the staged order shows the onward arc it will
  actually produce, not an arc drawn from the present.
- **Editing.** A staged order renders as a **ghost burn marker** on the arc and is
  editable until it fires: re-drag the ghost vector to change the burn, drag the
  marker along the arc to re-time it, or select-and-delete to cancel and restage.
  Execution time is shown in the per-unit order queue (§9).

This is the single most important input affordance for making hard real-time feel
deliberate rather than frantic.

**Signature-verb inputs reuse the existing grammar (resolved — OQ6).** All three
First Playable signature verbs map onto a gesture already in the grammar above; no
verb forces a new input mode (confirmed with gameplay `02` §5.3–5.5):

- **The Trammel Guild** (engineers) — ***lay a flight-plan*** reuses **planned
  transfer**. The input is the same "transfer to target body/orbit" everyone has;
  the faction difference is that the solver returns a cheaper multi-arc (including a
  slingshot leg) at a fuel discount — a doctrine bonus on the shared verb, not a new
  gesture.
- **Grubstake Haulage** (haulers) — ***dump expendable bodies*** reuses
  **deploy-to-rally**. Same build-and-rally input; the faction difference is
  throughput (cheaper, faster churn within the same unit ceiling).
- **The Lambent** (Drift-cult) — ***rapid powered re-vector*** reuses
  **burn-by-drag** exactly. Same drag-to-burn; the faction difference is a raised
  magnitude cap on a single impulse, with a **heat/risk meter** as feedback.

The **only new visual affordance** any of them needs is the Lambent's heat meter,
which is an exception-style HUD readout and lives in §9 — not a new input mode. The
Longview Syndicate's sensor-denial verb is deferred with the faction (Vision-tier),
so its input cost is out of First Playable.

### 7. Planning aids (the no-pause toolkit)

This is the consolidated set that *replaces pause*, enumerated in one place so the
game is provably playable in hard real-time without a time lever:

1. **Live trajectory preview** (§5) — see the arc before committing.
2. **Transfer-window indicators & ETAs** (§3) — when/where a transfer is cheap
   (ambient overlay at body-pair granularity; per-unit intercept is the throttled
   solve — §3, §4).
3. **Time-to-intercept readouts** (§4) — the clock on a chosen path.
4. **Queued / planned burn orders** (§6) — stage against future windows.
5. **The alert system** (below).

**Alerts surface off-screen consequence** so an 8-player board never demands
omnidirectional attention. An alert fires for events the player would otherwise
miss while looking elsewhere: a unit about to strand (fuel-out on current order),
a base taking fire, a transfer window about to close on a staged plan, a new
extraction-pulse detection, a fleet entering combat. Each alert is
**click-to-jump** (moves the camera to the event) and is ranked so a flood of
low-priority pings never buries a base-under-siege alert. Alert density is itself
a legibility budget: the system pushes *only what needs attention*, consistent
with the aggregate-and-exception philosophy in §9.

### 8. Identity & color system

The identity system resolves the hardest visual constraint in the game: **8
players, any of whom may pick the same faction (mirror matches), all legible at a
few-pixel scale.** The answer, locked in `00-vision.md` §Factions, is that
**identity rides two orthogonal channels**:

- **Faction = silhouette + sprite palette + motion.** *What kind of ship this is*
  is read from its shape, its material treatment, and how it moves — never from
  the ownership hue. loremaster `01` §4.3 owns the silhouettes and material
  treatments; this doc owns how they must behave for legibility.
- **Player ownership = a separate per-player color channel** (outline / tint /
  banner). *Whose ship this is* rides a reserved hue applied to the hull outline
  and banner. **Faction palettes never double as the 8 owner colors** — that
  collision is exactly what breaks at 8 players and in mirror matches, and the
  split is the fix.

How faction reads at few-pixel scale, by example:

- **The Lambent** (Drift-cult) carries a **fixed intrinsic emission** (the sacred
  Drift glow, loremaster `01` §3.4/§7.6) that the ownership tint *never recolors* —
  the glow is a faction signal, the outline still carries ownership. The emission is
  a **cool blue-violet-white core** (locked, loremaster `01` §7.6/§4.3 — biased cool for
  maximum margin from the reddish-purple owner slot): it reads on the *brightness /
  bloom* dimension rather than as a hull hue, which is why it never collides with
  an ownership tint even for the reddish-purple owner — bloom and saturated-outline
  are different visual channels. Reserved out of the 8 ownership hues (OQ4,
  co-decided with loremaster).
- **Grubstake Haulage** (industrial haulers) reads as a **fat, asymmetric
  silhouette with a smoke plume**; grime and detail are close-up rewards only, never
  legibility carriers at icon scale (loremaster `01` §3.3).
- **The Trammel Guild** (austere engineers) reads as a **clean, angular, symmetric
  silhouette** with long efficient coasts (loremaster `01` §3.2).

**Motion-signature spec (§4, three-way lock — OQ7).** Motion is a genuine identity
channel at pixel scale, specified as legibility-testable profiles that unify
loremaster's fiction (`01` §3.2–3.5) with gameplay's doctrine dial (`02` §5.2).
The fiction side is **confirmed by loremaster** (profiles locked in Phase 1); the
dial-consistency check with gameplay rides the doctrine values in `02` §5.2:

| Faction | Coast : burn | Burn / plume | Arc shape | Turn rate | Reads as |
| --- | --- | --- | --- | --- | --- |
| Trammel Guild (engineers, patient/logistics) | mostly coasting | rare, short, clean, cool plume | shallow, efficient | smooth | gliding |
| Grubstake Haulage (haulers, mass/attrition) | coasting w/ frequent tiny corrections | frequent short smoky puffs | ballistic, wallowing | sluggish | lumbering |
| The Lambent (cult, high-thrust strike) | bursty | hard, long, bright emissive plume | sharp, darting | fast re-vector | lunging |
| Longview Syndicate (precision, *Vision*) | mostly holding, sparse precise burns | short, tight, precise | long-range, patient repositioning (repositions late) | deliberate | lurking |

**Relationship layer is static per match.** Because teams are lobby-locked
(`00-vision.md` §Locked decisions), ally / enemy / neutral is a **fixed skin over
ownership color** — e.g., a consistent friendly/hostile framing applied at match
start — not a live-shifting system. This removes an entire category of churn from
the color problem.

**Projectiles are a distinct lightweight visual class** — small, no label, no
click target (§11) — so they never compete with units for legibility or targeting
in the hot zone.

### 9. HUD & information architecture

The organizing principle is **aggregate-and-exception, not per-unit gauges** —
this is *how ~50 units per player stays legible*:

- **Aggregate by default.** The persistent HUD shows fleet-level and empire-level
  summaries: your bases and their status, your economy at a glance (tracking
  gameplay's working resource model — Drift / minerals / propellant stocks and
  flow, pending gameplay `02` §3.1 / their OQ1 resolution of two-vs-three
  resources), your fleet count and overall fuel state, and the alert stack (§7). The
  readout follows whatever the final resource count is; the HUD architecture
  (aggregate stocks + flow per resource) is resource-count-agnostic. The player
  reads the whole situation without opening anything.
- **Drill down on selection.** Selecting a unit or fleet opens a **selected-unit /
  selected-fleet panel**: owner, faction, HP, **delta-v budget remaining**, current
  order and order queue, and (for a fleet) its composition and aggregate fuel. This
  is where per-unit detail lives — pulled on demand, never pushed as 50 permanent
  gauges.
- **Exception signaling pushes only what needs attention.** Low-fuel, stranded,
  and damaged states surface *themselves* as on-board badges and alerts (§7)
  without the player hunting for them. A healthy fleet is quiet; a fleet in trouble
  announces itself. This is the mechanism that keeps a full board from becoming a
  wall of gauges. The **Lambent's heat/risk meter** (feedback for its *rapid
  re-vector* verb, gameplay `02` §5.5) is exactly this kind of readout: a
  faction-specific exception gauge that appears on a Lambent unit only while it is
  hot, reusing the same push-when-relevant treatment — the single new affordance the
  First Playable signature verbs require (§6).
- **Emitter feedback** for the extraction pulse (§3a) lives here: while you are
  mining, the HUD shows your current broadcast loudness/radius, so the
  concealment cost of economy is always visible on your own dashboard.

The **top-level strategic readout** (minimap + empire summary) is the always-on
anchor for the free-roaming camera (§2): it shows the whole system, your assets,
active fronts, and alerts, and is the primary tool for jumping attention across an
8-player board.

### 10. Fuel & logistics readability

**Fuel-as-cargo is a named pillar** (`00-vision.md`; gameplay `02` §3.4), so the UI
must make propellant a **visible, spatial thing**, not a hidden number:

- **Delta-v budget reads before commitment.** The burn gesture (§6) shows, live,
  the delta-v the drag will spend against the unit's remaining budget — so the
  player never commits a burn they cannot afford. A burn that would strand the unit
  is flagged *before* release.
- **"Empty tank = drifting sitting duck" is an unmistakable state.** A stranded
  unit (fuel exhausted, unable to burn) gets a distinct, high-salience state
  (badge + alert), because it is a tactically decisive condition and must never be
  discovered by surprise.
- **Logistics is spatial.** Depot stocks, tanker routes, supply lines, and "this
  fleet is beyond its fuel reach" are shown on the board and in the aggregate HUD
  (§9): a fleet's reachable envelope, a depot's stock and draw, a supply line's
  health. The player manages logistics by reading the map, not a spreadsheet.
- **First Playable cut.** The simplified tier gameplay ships first — forward
  **depots** and shipped propellant, with **full tanker micro deferred** (gameplay
  `02` Part II) — so First Playable visualizes depots and reach envelopes without
  the tanker-routing UI (that is Vision-tier). Exact aggregate/exception scheme for
  fuel and orbital-depth state is OQ5, depending on gameplay `02`'s fuel model.

### 11. Combat readability

Firefights are the **worst-case density** in the game: units and their in-flight
projectiles cluster in one contested orbit, and this is simultaneously where
frame-cost (architect), bandwidth (architect), and icon-legibility (this doc) all
peak — the same hot zone (gameplay `02` §4.2, architect `03` §5.2). This section
owns the legibility budget for that zone and the visual hierarchy that keeps a
siege readable.

**The peak-local-concurrent-icon-density number is the binding legibility
constraint, and it is now co-derived and agreed (OQ2, with gameplay `02` and
architect `03`).** The binding budget is **~150 total concurrent icons in one
contested screen region**, decomposed as **≤~50 distinct clickable unit icons +
~100 lightweight projectiles**. Beyond the ~50-unit share, the mandatory
fleet-abstraction (§2) collapses units into sub-fleet markers *even at tactical
zoom* — which is precisely why gameplay `02` §4.4's command-on-collapsed-markers is
load-bearing rather than polish: in a siege that stacks 100+ units into one orbit,
the player commands sub-fleet clusters, not 100 individual icons.

How the three costs converge on this one number:

- **Legibility (this doc)** sets the ceiling: ~150 total icons/region, ≤~50 of them
  distinct clickable units, is the density a player can still read and command
  without loss.
- **Combat tuning (gameplay `02` §4.2)** lands under it by construction: a kinetic
  lifetime cap of ~4 s and a fire rate of ~0.4 Hz per mount yields ~2 live rounds
  per firing unit, so a worst-case contested zone of ~50 firing units produces
  ~100 concurrent rounds — matching the ~50 units + ~100 projectiles budget. If
  play shows the zone reading as noise, gameplay's lever is to cut fire rate.
- **Bandwidth (architect `03` §5.2)** does not bind here: kinetic rounds are
  fire-events (spawn + despawn; clients integrate the coast locally), not per-tick
  streamed state, so with a short flight-time cap they are cheap on the wire, and
  global headroom is ~200 (the ≤600 particle ceiling minus a 400-unit max at 8
  players). The *local* legibility figure above is therefore the true budget, and
  architect writes `03` §5.2 citing this §11 as its binding input.

First Playable eases the projectile side further: combat is kinetic + energy, and
**only kinetic rounds are particles** — energy is hitscan (gameplay `02` Part II) —
so hot-zone particle pressure is kinetic-only.

**Visual hierarchy in the hot zone** (so density stays legible):

1. **Home base / siege target** — highest salience, never occluded by the swarm.
2. **Own units and selected/commanded units** — clear icons with ownership tint.
3. **Enemy units** — legible but visually subordinate to your own.
4. **Projectiles** — the lightweight class (§8): small, unlabeled, no click target,
   drawn so they read as *volume of fire* rather than as individual objects to
   track.

### 12. Home bases, landmarks & match-state readability

**Home bases are the persistent anchors** on a board that will not hold still.
They are iconic and unmistakable — large, distinctly-shaped, ownership-tinted
landmarks that double as **spawn, economy heart, siege target, and mental-map
reference point** (`00-vision.md` §Win condition). On a drifting field, they are
the fixed things a player navigates by.

**Siege legibility.** The endgame (gameplay `02` §4.7) needs three states to read
clearly: **orbital dominance** (who controls the space around the base),
**low-orbit exposure** (an attacker committed deep in the well to bombard — the
"hole you must climb out of," gameplay §2.6), and **base HP** (siege progress).
These render as unambiguous board and HUD states so a siege is dramatic *and*
readable by both attacker and defender.

**The remnant-fleet last stand** (`00-vision.md` §Elimination) needs its own read:
when a player loses their home base, production dies but surviving ships fight on
using the fuel each still carries (fuel is a **per-unit carried budget** — architect
`03` §3.5). The UI must make this state legible — the fleet is visibly in a
**terminal, no-production** condition, and each ship's dwindling **per-ship delta-v
budget** (§9, §10) reads as the clock running out on the last stand — through to the
**spectate transition** when the last ship is gone. Whether remnant ships can still
refuel at a surviving depot or tanker (extending the stand) is a **gameplay ruling**
(gameplay `02` §6.5 / fuel-as-cargo), not decided here; the UI presents whatever
resupply policy gameplay sets. Spectator hand-off is a clear, non-abrupt screen
change (§13).

### 13. Screens & front-end flow

The full screen inventory and transitions:

- **Lobby.** Team lock (any composition, lobby-locked — `00-vision.md`) and faction
  pick. **Faction pick must telegraph the doctrine dial and signature verb** so the
  choice is informed, using the *same silhouette + motion language* as in-match
  identity (§8): the player previews how the faction looks and moves, not just a
  name. Team assignment to spawn slots is surfaced here (the slot-assignment policy
  is gameplay `02` §6.2 / OQ3; this doc shows it).
- **Match HUD.** The in-game screen: free-roaming camera (§2), overlays (§3),
  selective paths (§5), planning aids (§7), aggregate HUD (§9).
- **Spectator view.** For eliminated players and observers; visibility policy
  (full-board vs. fog-limited) is architect `03` §10.1 — this doc presents whatever
  policy is chosen, with the eliminated player transitioning here after their
  remnant fleet dies (§12).
- **Victory / defeat.** Clear resolution screens; defeat routes through the remnant
  last-stand and spectate flow rather than an abrupt cut.

### 14. Onboarding & teaching

**The moving-and-evolving board is the hardest skill in the game**, so onboarding
teaches *field-reading and predictive planning*, not menus. The player must learn
to (a) read the gravity field and its drift, (b) plan against predicted future
positions, and (c) manage delta-v as a spatial budget — before they can enjoy the
core loop.

- **Teaching happens where the clock can stop.** Solo / practice mode may pause
  (`00-vision.md` §Time control), so the teaching surfaces use pause to let a
  concept land; the live multiplayer game then leans entirely on the planning-aid
  toolkit (§7). This is the honest bridge: learn with pause, play without it.
- **Layered introduction.** Verbs, then overlays, then logistics: first the burn
  gesture and coast (§6), then the gravity field and transfer windows (§3), then
  fuel-as-cargo and sieges (§10, §12). The evolving-field concept is introduced
  last and reinforced, because it is the hardest (OQ1).
- **First Playable scope.** Baseline evolving-field tutorialization ships; the full
  evolving-field teaching suite is Vision-tier (Part 2).

### 15. Pixel-art & art-readability direction

The rules the art must obey so the systems above hold — the discarded CRT-radar /
command-screen look is explicitly replaced (`00-vision.md` §Aesthetic):

- **Bold, limited palette; high-contrast silhouettes.** Faction identity survives
  at few-pixel scale only if silhouettes are high-contrast and distinct (§8); the
  palette is limited in the 8/16-bit idiom.
- **Scale tiers.** Every unit is designed for what it must show at each scale: a
  **~3px system-scale mark** (ownership tint + faction silhouette hint), a
  **tactical-scale icon** (full silhouette + material + ownership outline), and a
  **selected/close-up** treatment (detail, grime, faction material reward). No tier
  may depend on a cue that vanishes at the next tier down.
- **Dithered celestial bodies and field.** Stars, banded gas giants, moons, and the
  gravity-contour rings (§3) all use dither patterns for shading — the era's idiom
  and the field-visualization technique in one.
- **Motion as meaning.** Orbit direction/speed and faction motion-signatures (§8)
  are animated, not static — motion is a legibility channel, not decoration.
- **Ownership set and faction palettes are defined against these rules** (§16, §8),
  co-designed with loremaster `01` for silhouettes and validated for the color
  system.

### 16. Accessibility

**Colorblind-safe by necessity, not courtesy.** The game asks color to carry
ownership across 8 players; if hue is the only channel, the game is unplayable for
common color-vision deficiencies. Therefore **every hue-carried distinction has a
redundant non-hue cue**:

- **The 8 owner colors** (OQ4) are anchored on the **Okabe–Ito colorblind-safe
  categorical set** (the canonical 8-color CVD-safe palette), adapted brighter for a
  dark starfield and dropping pure black (unreadable on space) for a warm-neutral.
  Each owner *also* gets a **redundant banner glyph and a fixed roster slot**, so
  ownership is identifiable without relying on hue at all. Locked candidate set
  (loremaster's faction-palette cross-check complete — `01` §7.6; final values
  pending only an implementation-time range-check against the actual starfield):

  | Slot | Hue | Okabe–Ito base | Dark-bg adapted | Banner glyph |
  | --- | --- | --- | --- | --- |
  | 1 | Orange | `#E69F00` | `#F0A81A` | circle |
  | 2 | Sky blue | `#56B4E9` | `#66C2F2` | triangle |
  | 3 | Bluish green | `#009E73` | `#1FBE93` | square |
  | 4 | Yellow | `#F0E442` | `#F4EC5A` | diamond |
  | 5 | Blue | `#0072B2` | `#2E86D6` | chevron |
  | 6 | Vermillion | `#D55E00` | `#F06A1E` | plus |
  | 7 | Reddish purple | `#CC79A7` | `#E68FBE` | star |
  | 8 | Warm neutral | — (replaces black) | `#CBBBA0` | hexagon |

  The set is co-validated with loremaster `01` so faction sprite palettes never read
  as an owner tint, and the Lambent's hot white-violet emission (§8) stays on the
  brightness/bloom dimension, clear of all eight owner hues — including slot 7,
  which is a saturated outline/banner tint rather than a bloom.
- **Enemy paths** are distinguished by **dashed + dimmed** (§5), a pattern cue, not
  only a color — so the own/enemy distinction survives CVD.
- **The extraction-pulse detector ping** (§3a) is distinguished by **shape and
  behavior** (a pulsing fuzzy region vs. a hard unit icon), not hue.
- **Faction** is silhouette + material + motion (§8) — inherently non-hue-dependent.

Beyond color: **motion-sensitivity options** (reduce non-essential animation while
preserving the load-bearing motion cues), **input remapping** (§6 verbs are
rebindable), and **readable-at-distance text scale** for the HUD.

---

## Part 2 — First Playable (the MVP cut)

The smallest UX that proves the make-or-break loop — *read the evolving field →
commit a trajectory → resolve* — at real scale with three legible factions, without
the netcode-sensitive or high-polish surfaces.

**In scope:**

- **3 factions** — the Trammel Guild (engineers), Grubstake Haulage (haulers), the
  Lambent (cult) — with the silhouette + material + motion identity and the
  ownership-color split (§8), including the motion-signature profiles (§8 table).
- **System ↔ tactical zoom** with basic fleet-marker abstraction (§2), including
  density-driven collapse in the hot zone (§11).
- **Selective path display** (§5): own paths authoritative/solid, enemy paths
  dashed-and-dimmed when scouted, with freshness decay.
- **Core gravity overlay** (§3): L-point markers + one gravity-contour treatment
  (instantaneous potential Φ, log-spaced) + transfer-window cue, live and drifting,
  per architect's confirmed client-side shader field contract (`03` §9.2).
- **Sensing & extraction-pulse reads** (§3a): sensor coverage, occlusion, the
  emitter loudness readout, and the detector ping (at the baseline tier gameplay
  ships).
- **Commit / queue burn gesture** (§6) with live cost + preview; queued orders.
- **Planning-aid readouts** (§7): time-to-intercept + window ETAs + the alert
  system.
- **Aggregate HUD** (§9) with low-fuel / stranded / damaged exception alerts and the
  selected-unit panel.
- **Fuel-as-cargo at the simplified tier** (§10): depots and shipped propellant, no
  tanker-routing UI.
- **Combat readability** (§11) with the co-derived hot-zone budget (~150 icons/
  region: ≤~50 clickable units + ~100 projectiles) and the projectile lightweight
  class (kinetic particles only; energy is hitscan).
- **Signature-verb inputs** (§6) reusing existing gestures — the Trammel Guild on
  planned transfer, Grubstake Haulage on deploy-to-rally, the Lambent on
  burn-by-drag — with the Lambent heat meter as the one added exception readout.
- **Home bases, siege states, remnant last-stand, spectate transition** (§12).
- **Screens:** lobby (team lock + faction pick with doctrine/verb telegraph), match
  HUD, spectator view, victory/defeat (§13).
- **Practice mode with pause** for onboarding (§14); baseline evolving-field
  teaching.
- **Colorblind-safe ownership palette** with redundant cues (§16).

**Deferred to Vision:**

- The **Longview Syndicate** faction and any **sensor-denial UI** (gated with the mechanic,
  netcode-sensitive).
- **Polished multi-tier fleet abstraction** and advanced label declutter beyond the
  basic marker collapse.
- **Rich spectator / replay tooling.**
- **Audio cue layer.**
- **Advanced logistics visualization** (tanker-routing UI).
- **Full evolving-field tutorialization** beyond the baseline.
- **Lagrange metastable-parking UI** affordances beyond the L-point marker (gated on
  architect `03` §3.7 spike).

**Rationale.** This cut proves the core readability bet — that a player can read a
*changing* gravity field, commit a trajectory against the predicted future, and
resolve combat legibly at real scale — with three factions distinguishable by
look, motion, and name, and without the high-polish or netcode-trust surfaces that
add risk without testing the core hypothesis.

---

## Part 3 — Open Questions

Explicit and owned; nothing load-bearing hides in prose. Cross-owned threads note
their current status.

1. **Evolving-field readability (OQ1) — rendering RESOLVED; teaching is the
   residual.** The per-frame field-data contract is settled (architect `03` §9.2,
   folded into §3): a client-side fragment-shader field from body uniforms,
   instantaneous potential Φ at log-spaced levels (|g| fallback), continuous
   per-frame, no rotating-frame Jacobi potential, with SOI + L-points from the same
   body array — all at zero bandwidth cost. What remains is not a data question but
   the **onboarding design** one — teaching a player to *read* a drifting field —
   owned here and addressed in §14 (practice mode, pause-permitted, layered
   introduction); not blocked on anyone.

2. **Peak-local-icon-density + projectile budget (OQ2) — RESOLVED.** The binding
   hot-zone budget is **~150 total concurrent icons per contested screen region
   (≤~50 clickable units + ~100 projectiles)** (§11). Co-derived and agreed with
   gameplay `02` §4.2 (kinetic ~4 s lifetime + ~0.4 Hz/mount fire → ~2 rounds/unit,
   lands under the cap by construction) and architect `03` §5.2 (projectiles are
   fire-events, not bandwidth-bound; the local legibility figure is the true
   budget). *Status: locked; architect has written `03` §5.2 citing this §11
   (~0.5 KB/s per client for ~100 rounds), gameplay `02` §4.2 the fire-rate
   derivation — the number holds as the target, not a floor to drive under.*

3. **Fleet-abstraction thresholds (OQ3).** At what zoom/count do icons collapse into
   markers, and what can a collapsed fleet be commanded to do? **Co-owned with
   gameplay `02` §4.4 for command semantics.** *Status: the density trigger is set by
   OQ2 (collapse past ~50 clickable units/region even at tactical zoom);
   collapsed-fleet command semantics ride gameplay `02` §4.4.*

4. **Ownership color set (OQ4) — RESOLVED (pending only an implementation range-
   check).** Candidate 8-hue hex set locked (§16, Okabe–Ito anchored + dark-bg
   adapted + redundant banner glyphs/roster slots). **Co-designed with loremaster
   `01`** and both cross-checks are done: (a) faction-palette collision cleared —
   loremaster's faction identities are all low-saturation/material-based (Trammel
   pale metal, Longview dark chrome, Lambent dark-crystalline), clearing all 8 owner
   hues; the one near-neighbor, Grubstake's rust material, is held **desaturated
   brown/ochre** and lives on close-up hull-fill only while ownership rides
   outline/banner/glyph at icon scale, so they never compete on the same channel at
   the same scale (loremaster `01` §7.6); (b) Lambent emission locked **cool blue-
   violet-white** (biased cool for max margin), confirmed clear of the two blues and
   the reddish-purple on value + saturation + the bloom dimension. *Remaining: a
   single implementation-time range-check of the 8 hexes against the real starfield;
   if slots 1/6 shift more saturated, re-ping loremaster to re-verify the hauler
   ochre, and if slot 7 shifts, re-verify the cool emission bias.*

5. **Fuel & altitude signaling (OQ5).** The exact aggregate/exception scheme for
   fuel-as-cargo and orbital-depth state at few-pixel scale. **Depends on gameplay
   `02` §3.4 fuel model.**

6. **Signature-verb inputs (OQ6) — RESOLVED (First Playable).** All three FP
   signature verbs reuse an existing gesture, no new input mode: the Trammel Guild's
   *lay-a-flight-plan* on planned transfer, Grubstake Haulage's *dump expendable
   bodies* on deploy-to-rally, the Lambent's *rapid re-vector* on burn-by-drag; the
   only added affordance is the Lambent heat meter, an exception-style HUD readout
   (§6, §9). Confirmed with gameplay `02` §5.3–5.5. *Status: locked for FP; the
   Longview Syndicate verb deferred to Vision with the faction.*

7. **Motion-signature spec (OQ7) — RESOLVED (three-way lock closed).** The §8
   table is confirmed by all three: loremaster `01` §4.3 (fiction; the Longview
   Syndicate row set to patient "lurks at range / repositions late" per their canon)
   and gameplay `02` §5.2 (motion framed as a direct expression of the doctrine
   dial, citing this OQ7 + lore §4.3). *Status: locked and consistent across
   01/02/04.*

8. **Enemy-path honesty (OQ8).** Exactly how "speculative" is drawn so players never
   over-trust a dashed enemy arc, including its decay curve as scouting data ages.
   **Depends on gameplay `02` §4.6 scouting/fog state model.**

9. **Extraction-pulse visualization (OQ9) — occlusion input RESOLVED; concrete
   numbers residual.** The concrete emitter-loudness readout and the detector-ping
   treatment (radius, intensity, time-decay, distinctness from a normal sensor
   contact). **Visualization owned here; mechanic depends on gameplay `02` §3.3.**
   *The gated spec input has landed: the pulse is **range-limited AND
   occlusion-respecting** — a celestial body between emitter and observer blocks it
   exactly as it blocks line-of-sight (gameplay `02` §3.3/§4.6, architect `03` §6.2).
   The detector ping therefore renders only where a friendly sensor is both within
   pulse radius and has unoccluded LOS, and a contact that vanishes as a body drifts
   between it and the observer reads as occlusion (§3a), not silence. Residual is
   balancing-only: the radius-per-rate curve, ping cadence/intensity, decay time, and
   the exact shape/behavior distinctness treatment (§16), all pending gameplay's
   number pass.*

10. **Ambient transfer-window cost (OQ10 — §3, §7) — RESOLVED.** Architect `03`
    §9.2 (iv) confirms the ambient body-pair window overlay is **always-on**,
    computed client-side on a coarse ~1–3 s cache (a phase-angle read, no server
    broadcast), because it flags an open window rather than solving the optimal
    burn; only the per-unit "what burn gets **this** unit into the window" stays on
    the throttled §3.6 solve tier. *Status: locked; the §3 ambient overlay stands as
    specced.*

---

*Dependencies summary — this document relies on: gameplay `02` (resource model,
fuel-as-cargo cut, signature-verb specs, extraction-pulse mechanic,
scouting/fog state, combat clustering); architect `03` (per-frame field data,
projectile/particle caps, interest management, preview-horizon bounds, spectator
visibility policy); loremaster `01` (faction silhouettes/material, cult emission
hue, naming, motion fiction). Cross-references above point to the relevant
sections. Cross-owned numeric threads are tracked in Part 3 with live status.*
