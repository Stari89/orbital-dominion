# 04 — UX / UI Design (Orbital Dominion)

> **Status:** Current as of 2026-07-12, reflecting the three-faction revert
> (see `notes/faction-revert-brief.md`). Conforms to `00-vision.md`; every
> section stays consistent with it. Owner: ux. This document describes one
> coherent design, iterated on directly rather than staged — see numbered
> sections below, and **Open Questions** at the end for what's still unsettled.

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

**Cross-doc dependencies.** gameplay `02` owns the resource model, the per-unit
Δv fuel model and its three faction-specific refueling mechanisms, signature
verbs, and the extraction-pulse mechanic; architect `03`
owns interest management / fog culling, the projectile/particle caps, per-frame
field data, and what the client can compute; loremaster `01` owns faction
silhouettes, material treatments, and naming. Live cross-owned threads carried in
this draft are listed with their status in Open Questions.

---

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
- **Legibility is a design invariant, not a polish pass.** The unit ceiling
  (`00-vision.md` §Scope) is no longer a fixed uniform number: architect `03`
  §5.1's unit-count spike (an architect-owned investigation, ongoing) has
  landed a **provisional per-faction envelope** — the
  Collective ~120–200/player, the Dominion ~40–60/player, Hegemony Corp
  ~15–25/player, with an 8-player all-Collective mirror (~1,600 units) as the
  match-wide stress case — and only the Collective's exact top end awaits the
  headless-harness sweep. Selective path display, fleet abstraction, and
  aggregate-and-exception signaling are all here because a hard-real-time board
  for 8 players collapses into unreadable spaghetti without them. They are
  mechanics and constraints, co-owned with gameplay and architect, not optional
  visual flourishes. With three factions of genuinely different scale — a
  Collective swarm at up to 8–13× Hegemony Corp's roster — the legibility
  mechanisms below are built to **hold across that whole range**, not tuned to
  one assumed number: architect's own case for fleet abstraction (§2) is that it
  is the release valve that lets raw per-player N run far above what is ever
  locally rendered, which is exactly the property this design leans on.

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
  load-bearing mechanism that keeps the full particle ceiling legible under
  architect `03` §5.1's **per-faction** provisional envelope (Collective
  ~120–200/player, Dominion ~40–60, Hegemony Corp ~15–25 — only the Collective's
  exact top end is still spike-pending). Because raw per-player N is now
  asymmetric by design, **the abstraction/collapse threshold must itself be
  per-faction**: a Collective swarm needs to start collapsing into sub-fleet
  markers far sooner (as a fraction of its own roster) than a Hegemony Corp
  formation does, so that the **rendered** local icon count stays at the same
  legibility ceiling regardless of which faction is on screen (§8a, §11). Zoom
  is only half the trigger — see §11 for the peak-local-icon-density rule that
  forces collapse even at tactical zoom inside a dense siege, which is the rule
  doing the real work for a swarm faction. **A single collapse tier (raw units
  → one sub-fleet marker) is the core mechanism this design needs.** Deeper,
  multi-tier abstraction (sub-fleet markers themselves clustering into
  higher-order markers at very high counts or very far zoom, plus finer label
  decluttering) is a natural extension of the same mechanism if the
  Collective's confirmed top end or actual play density calls for it — it
  isn't a different design, just another layer of the same collapse rule
  applied recursively.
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
  the body configuration the generator emits (`03` §3.4). Whether a unit can
  actually **park** at an L-point (metastable station-keeping, not just pass
  through it) is gated on architect's L4/L5 stability spike (`03` §3.7) — the
  marker itself renders regardless, because *where* the L-point is remains
  meaningful even if parking there costs station-keeping fuel; UI affordances
  for metastable parking specifically (beyond the marker) wait on that spike's
  result.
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
  target. This is the build-side companion to the burn gesture.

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

**Signature-verb inputs: two reuse the existing grammar, one is genuinely new
(reopened — OQ6).** The revert moved asymmetry from moderate to **high**
(`notes/faction-revert-brief.md`): the three doctrine hooks are literal
construction/combat identities, not a shared toolkit with a bonus dial, so unlike
the retired model, not every verb can be assumed to fit an existing gesture.
Interim UX treatment, pending gameplay `02`'s doctrine-hook specs:

- **Hegemony Corp** (few, expensive, powerful, inflexible units) — **no new
  verb.** The hook is roster composition (a production/economy lever gameplay
  owns), not a distinct input. It reuses the full grammar above unchanged.
  Consequence for this doc: because each unit is rarer and costs more, the
  **selected-unit panel (§9)** and stranding/loss feedback carry more weight per
  unit for this faction — worth deliberate juice (a more emphatic loss cue) when
  gameplay's per-unit cost figures land, but not a new affordance.
- **The Dominion** (overclocking tanks) — ***overclock*** is a **new verb**: a
  toggle/hold input on a selected heavy unit or group, triggered mid-engagement,
  that trades a temporary burst (candidate axis: thrust, fire rate, or weapon
  damage — gameplay `02` §5.5 leaves the exact axis an open tuning question, its
  OQ5) for a rising **self-damage risk** (HP loss, temporary lockout, or both,
  also gameplay's tuning call). Structurally this reuses the pattern the retired
  model used for its heat-gated verb: a HUD **exception readout** (§9) that
  appears on a unit only while overclocked, tracking risk climbing toward
  self-damage — explicitly co-owned with gameplay (`02` §5.5). This doc commits
  to the feedback *pattern* regardless of which axis and cost gameplay lands on.
- **The Collective** (modular ship construction) — **genuinely new UI, not a
  gesture reuse.** Gameplay `02` §5.3 confirms this independently: "a genuine
  construction-time system, not a reskinned verb — the one place ... where a
  faction's asymmetry is a new UI surface rather than a new number." It needs
  its own surface: a **module-assembly interface** reached from the production
  flow (alongside deploy-to-rally, §13) where the player attaches modules
  (chassis + weapon/engine/sensor/armor slots, gameplay `02` §5.3) to a hull
  frame before committing a build order, with saved/reusable recipes. This is
  the one signature verb this document adds net-new screen real estate for, and
  its readability at few-pixel scale is addressed in §8a below. The module
  catalog, slot rules, and per-module stats are gameplay `02`'s to specify, and
  the data-model feasibility (how many slot types, client-side recipe
  validation) is an explicit architect `03` dependency (gameplay `02` OQ5); this
  doc owns only the assembly interaction and how the resulting ship reads once
  built.

Status: this replaces the old fully-resolved OQ6. It is **reopened** because the
prior "all three verbs reuse existing grammar" finding no longer holds under high
asymmetry — see OQ6 below.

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
with the aggregate-and-exception philosophy in §9. Alerts are specified here as
a visual system; an audio layer on top of the same event stream is a natural
complement (off-screen alerts are exactly what audio is good at) but audio
design is outside this document's scope and isn't specified here.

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

How faction reads at few-pixel scale, by example (the legacy Linux/Mac/PC
computing-culture aesthetics, per `notes/faction-revert-brief.md`):

- **The Collective** (Linux) reads as a **mismatched, bolted-together
  silhouette** — visibly distinct hull segments joined at odd angles, never a
  single smooth profile, the direct visual expression of "many cheap, modular,
  self-repairing ships, no vulnerable command ship." It carries a **fixed
  intrinsic green terminal-glow emission** that the ownership tint *never
  recolors* — the faction signal is the glow, the outline still carries
  ownership. This is the tightest computing-culture-palette-vs-owner-color
  collision in the set: green is also **owner slot 3** (bluish green,
  `#009E73`/`#1FBE93`). **Canon-locked by loremaster (`01` §4.3/§7.6):** "dim,
  desaturated CRT-phosphor green, bloom-only, never a saturated hull-fill" —
  the exact hex/value is this doc's implementation call, not lore's. It reads
  on the **brightness/bloom dimension** (restricted to seams and vents), not as
  a saturated hull-fill hue, so it never competes with the saturated,
  high-contrast owner-3 outline on the same channel. **Fallbacks, both
  canon-acceptable per loremaster, ux's pick if playtest still reads a
  collision:** reserve owner slot 3 out of Collective matches, or bias the
  terminal-glow toward amber/cyan instead of green.
- **Hegemony Corp** (Mac) reads as a **seamless, symmetric, high-key
  white/silver silhouette** — no visible seams, no material collision risk,
  because achromatic hulls sit outside all 8 saturated owner hues by
  construction. The one legibility note: a light hull needs the ownership
  **outline** to carry real contrast against white, so Hegemony hulls always
  render the owner-color outline at full saturation and a heavier stroke weight
  than on darker-hulled factions (owner slot 4, yellow, and slot 8, warm
  neutral, are the closest-in-value pair and get the redundant banner
  glyph — §16 — as the primary tell on this hull).
- **The Dominion** (PC) reads as a **chunky, oversized silhouette** — bulky
  weapon housings and visible cooling-fan detail — with **animated RGB-lit
  accents** (a cycling glow on fan blades and weapon housings, never on the
  outline). This is the second computing-culture-vs-owner-color collision:
  cycling RGB by definition sweeps through every owner hue in turn. The fix
  reuses the design system's existing rule that **motion, not hue, carries a
  contested signal** (§4, §16): the Dominion's RGB is identified by its
  **animation** (a slow cycling pulse, confined to small accent details) while
  ownership stays a **static, non-animating solid hue** on the outline and
  banner — a moving color reads as Dominion material, a still color reads as
  who owns it, and the two never have to agree at any single instant.
  **Adopted as canon outright by loremaster (`01` §4.3/§7.6), no fallback
  needed:** the Dominion's rig is specified there as "always changing... never
  a single held hue" — the same fix arrived at independently from the fiction
  side, now locked rather than merely converged on.

**Modular-ship and swarm-scale legibility are addressed together in §8a**,
immediately below, since both are consequences of the Collective's doctrine.

**Motion-signature spec (§4 — three-way re-lock, OQ7).** Motion is a genuine
identity channel at pixel scale, specified as legibility-testable profiles that
unify loremaster's fiction (`01` §4.3) with gameplay's doctrine hooks (`02` §5.3,
§5.4, §5.5). Both parallel rewrites have landed and agree with this doc's
legibility framing; the table below folds loremaster's fiction language in
directly rather than inventing separate wording:

| Faction | Coast : burn | Burn / plume | Arc shape | Turn rate | Reads as (loremaster `01` §4.3) |
| --- | --- | --- | --- | --- | --- |
| The Collective (swarm, modular, self-repairing) | mostly coasting, constant small per-hull corrections | frequent, small, green-tinged puffs, staggered across the swarm | shallow, slightly ragged (not perfectly aligned) | uneven, unit-to-unit | "fluid, school-of-fish swarm in aggregate" |
| Hegemony Corp (few, expensive, powerful) | long, minimal-correction coasts | rare, precise, bright-white plume | shallow, efficient | smooth | "moves like it's already solved" |
| The Dominion (overclocking, brute-force) | steady coasting, punctuated by overclock surges | normal burns short; **overclocked** burns hard, long, sparking, occasional stutter/backfire | ballistic, then a sudden hard vector on overclock | sluggish normally, jarring on overclock | "aggressive high-variance burns; visible strain" |

Status: re-closed. loremaster `01` §4.3 supplies the fiction-read column
independently (its own three-faction motion table), gameplay `02` §5.3–5.5
supplies the doctrine ties (self-repair/modular, premium/few, overclock/burst),
and this doc's Coast:burn/plume/arc/turn-rate columns are the pixel-legible
expression of both — all three agree without contradiction, closing OQ7 the
same way the retired table closed it.

**Relationship layer is static per match.** Because teams are lobby-locked
(`00-vision.md` §Locked decisions), ally / enemy / neutral is a **fixed skin over
ownership color** — e.g., a consistent friendly/hostile framing applied at match
start — not a live-shifting system. This removes an entire category of churn from
the color problem.

**Projectiles are a distinct lightweight visual class** — small, no label, no
click target (§11) — so they never compete with units for legibility or targeting
in the hot zone.

### 8a. Swarm-scale and modular-ship legibility

The Collective's doctrine — many cheap, modular, self-repairing ships, no
vulnerable command ship — creates two readability problems the other two
factions don't have, both handed to ux by the revert brief.

**Swarm-scale legibility.** The Collective is the faction expected to field the
most units at once — architect `03` §5.1's provisional envelope puts it at
**~120–200/player** against the Dominion's ~40–60 and Hegemony Corp's ~15–25,
with an 8-player Collective mirror (~1,600 units) as the match-wide stress case
— which makes it the stress case for every mechanism §2 and §11 already specify:

- **Fleet abstraction (§2) is the load-bearing answer, not a new one.** A
  Collective swarm collapses into fleet/count markers at system zoom and
  density-collapses into sub-fleet clusters even at tactical zoom inside a
  siege (§11), exactly like any other faction's units — the mechanism does not
  change per faction, only **how much sooner, as a fraction of its own
  roster,** a Collective swarm has to trigger it to keep the same rendered
  count on screen as any other faction.
- **The legibility-floor ruling (architect `03` §5.1 asks ux to make this
  call).** Does a Collective swarm collapsed this aggressively still read as
  *units* rather than dissolve into ambient *fog*? Ruling: yes, provided two
  things hold regardless of how far collapse goes — (1) a collapsed marker
  always carries a **live, ticking count** (so attrition — "was 47, now 31" —
  is visible even without individually rendered icons), and (2) the marker
  remains **individually click-targetable and commandable** (gameplay `02`
  §4.4 / OQ3). A swarm reading as "a shrinking number in a moving cluster" is a
  legitimate and even thematically apt read of "overwhelming" — it does not
  require every one of 200 hulls to be a separate icon. The floor that *would*
  break this is losing either property (an uncountable blob, or a marker that
  can't be commanded); the marker design already specified (§2, §9) carries
  both, so no new affordance is required — only the collapse
  *threshold* is per-faction, not the marker's own behavior.
- **What else changes: the silhouette must read as "swarm" in aggregate, not just
  individually.** Because Collective hulls are individually mismatched and
  bolted-together (§8), a loose formation of them must still cohere into a
  recognizable *Collective mass* at a glance, distinct from a Hegemony or
  Dominion formation of the same size — the green terminal-glow (§8) is the
  primary aggregate tell here: many small dim green points read as "Collective
  swarm" as a group texture even when no single hull is individually resolved.
- **Residual, genuinely pending architect:** only the Collective's exact
  per-player top end (120 vs. 200, architect `03` §5.1's headless-harness
  sweep) is unresolved — see OQ2. The legibility mechanism above does not wait
  on that number to close.

**Modular-ship readability at few-pixel scale.** A player-assembled Collective
ship (§6) cannot render its literal chosen modules at icon scale — there aren't
enough pixels — so modular identity resolves in **tiers**, following the same
scale-tier rule already used for every faction (§15):

- **System/tactical scale:** modules snap to a **fixed, small library of visual
  "block" shapes** (a thruster block, a weapon block, a cargo block, etc.), each
  with a distinct silhouette bump, regardless of what the module does
  mechanically. Any player's custom loadout therefore still resolves into the
  same recognizable "lumpy, visibly bolted-segments" Collective silhouette
  family at a glance — the player reads "that's a Collective ship, roughly this
  size/role" without needing to parse the specific build. **The block library
  stays bounded even if gameplay's module catalog is large or grows over
  time:** many mechanically distinct modules can share one visual block (a
  block reads as "weapon slot," not as which specific weapon module is
  socketed) — this is a permanent legibility rule, not a size cap on the
  catalog itself. Gameplay `02` §5.3 scopes the initial catalog to a small
  starter set for the same reason from its side (manageable build-order
  complexity); either way, the visual-block count this doc renders against
  stays small and fixed.
- **Selected/close-up scale:** the actual module loadout becomes legible —
  which specific modules are attached, their individual detail and any
  distro-name flavor (loremaster) — as a close-up reward, never a legibility
  carrier at smaller scales. This reuses the same "detail rewards close
  inspection, never blocks glance-legibility" pattern already applied to every
  faction's material treatment (§8, §15).
- **Cross-doc dependency.** This tiering only works if the module→visual-block
  mapping is stable and enumerable, which depends on architect `03`'s
  modular-ship-construction data model having a fixed, finite module catalog
  rather than fully free-form parts. Flagged as an open question (OQ11) rather
  than assumed.

### 9. HUD & information architecture

The organizing principle is **aggregate-and-exception, not per-unit gauges** —
this is *how a fleet of tens of units per player stays legible*, whatever the
exact ceiling architect's spike lands on (§1, §2):

- **Aggregate by default.** The persistent HUD shows fleet-level and empire-level
  summaries: your bases and their status, your economy at a glance (Drift and
  minerals stocks and flow, per gameplay `02` §3.1 — propellant is retired from
  the resource model along with fuel-as-cargo), your fleet count and aggregate
  Δv health (§10), and the alert stack (§7). The HUD architecture (aggregate
  stocks + flow per resource) is resource-count-agnostic. The player reads the
  whole situation without opening anything.
- **Drill down on selection.** Selecting a unit or fleet opens a **selected-unit /
  selected-fleet panel**: owner, faction, HP, **delta-v budget remaining**, current
  order and order queue, and (for a fleet) its composition and aggregate fuel. This
  is where per-unit detail lives — pulled on demand, never pushed as 50 permanent
  gauges.
- **Exception signaling pushes only what needs attention.** Low-fuel, stranded,
  and damaged states surface *themselves* as on-board badges and alerts (§7)
  without the player hunting for them. A healthy fleet is quiet; a fleet in trouble
  announces itself. This is the mechanism that keeps a full board from becoming a
  wall of gauges. The **Dominion's overclock/self-damage-risk meter** (feedback
  for its *overclock* verb, gameplay `02` to spec — §6) is exactly this kind of
  readout: a faction-specific exception gauge that appears on a Dominion unit
  only while it is overclocked, reusing the same push-when-relevant treatment —
  one of the new affordances the signature verbs require (§6; the Collective's
  module-assembly interface, §6/§8a, is the other, but it lives in the
  production flow, §13, not the in-match exception HUD).
- **Emitter feedback** for the extraction pulse (§3a) lives here: while you are
  mining, the HUD shows your current broadcast loudness/radius, so the
  concealment cost of economy is always visible on your own dashboard.

The **top-level strategic readout** (minimap + empire summary) is the always-on
anchor for the free-roaming camera (§2): it shows the whole system, your assets,
active fronts, and alerts, and is the primary tool for jumping attention across an
8-player board.

### 10. Fuel readability: the Δv gauge and faction refueling

**Fuel is a per-unit Δv gauge, not cargo** (`00-vision.md` §Locked gameplay
decisions; the fuel-as-cargo pillar is retired). Every ship carries a delta-v
reserve, spent 1:1 by its burns; empty means it coasts on its current
trajectory, unable to maneuver, until refueled. There is no depot network, no
shipped propellant, and no universal tanker-routing UI — refueling is instead
**a faction identity**, visualized three different ways below. Economy is
Drift + minerals (gameplay `02`); it no longer funds a fuel commodity.

**The core gauge and burn preview (all factions, baseline).**

- **The selected-unit panel (§9) shows the Δv gauge as a plain number** —
  e.g. `Δv 30.0` — next to HP and the order queue. No units-of-cargo framing,
  no icon implying a physical tank: it's a budget, read the same way a mana or
  stamina bar reads in other genres, just numeric rather than a bar (so
  precise values are legible at a glance, which matters for planning burns
  against an exact cost).
- **The burn gesture (§6) previews the spend live.** While dragging a burn,
  the readout updates continuously as a **before → after** pair — e.g.
  `Δv 3.2 → 26.8 after` — so the player sees the exact cost and the resulting
  balance before releasing. A drag that would leave the gauge at zero or
  below is flagged before release, the same "don't let the player accidentally
  strand themselves" rule the old cargo model had.
- **"Empty gauge = drifting sitting duck" is an unmistakable state.** A unit at
  zero Δv (unable to burn, still able to shoot) gets a distinct, high-salience
  badge + alert (§7) — a tactically decisive condition that must never be
  discovered by surprise.
- **Aggregate/exception signaling still applies at the fleet level (§9).** The
  aggregate HUD shows fleet-wide Δv health (e.g., "12 units low, 3 stranded")
  rather than 200 individual gauges; exception badges surface only the units
  that need attention, per the same aggregate-and-exception doctrine as fuel
  had under the retired cargo model.

**Three faction-specific refueling visualizations.** The home base is the fuel
source for all three; what differs is how reserve reaches the front — and each
needs its own legible read, distinct from the other two and from the
owner-color channel:

- **The Collective — peer-to-peer mesh.** Ships relay Δv to their neighbors;
  reserve flows out from base through the connected swarm, and a ship cut off
  from the mesh is **stranded** even with allies nearby. Visualized as thin
  connective **mesh links** between in-range ships, carrying a slow animated
  pulse in the direction reserve is flowing (base outward) so "supply is
  reaching me" reads as motion, not a static line. **Legible at swarm scale
  without clutter:** literal link-by-link rendering across a 120–200-unit
  roster (architect `03` §5.1's provisional envelope) would be exactly the
  spaghetti this document exists to prevent, so mesh links render only for the
  unit(s) currently selected/hovered (reusing the selective-path-display
  precedent, §5) — at system/fleet-marker scale, a collapsed marker instead
  shows an aggregate **connectivity read** (e.g., a marker dims or gets a
  broken-link badge once some fraction of its member ships are stranded),
  the same collapse-preserves-a-live-signal pattern §8a already establishes
  for attrition counts. A **stranded ship** gets its own high-salience badge
  (broken-link icon), on the same footing as the empty-gauge badge above.
  **Color:** mesh links and the flow pulse render in the Collective's own
  fixed green terminal-glow (§8) — the bloom/brightness dimension, not a
  saturated hull hue — so the mesh reads as Collective *material*, never as
  or competing with any of the 8 owner hues on the same ships.
- **Hegemony Corp — one shared pool, triple draw, tethered recharge.** A
  single energy pool per unit covers move, shoot, *and* shield — the player
  triages three uses of one bar — and it does **not self-regenerate**;
  recharge only happens on a long-range tether to the home base, **one unit at
  a time**. Visualized as: (1) **the pool itself** rendered like the Δv gauge
  above but with three small use-icons (burn/weapon/shield) beside it that
  highlight whichever draw is currently active, so a player triaging "can I
  still shield after this burn" reads it in the same glance as the number;
  (2) **the recharge tether** — a visible beam from the home base to whichever
  unit is currently charging, rendered as a neutral white/grey pulse (matching
  Hegemony's achromatic, no-emission material identity, §8 — never a colored
  or owner-hued beam); (3) **the charge queue** — since recharge is
  strictly one-at-a-time, the base shows a short queue readout (who's
  charging now, how many are waiting, roughly how long) so a player with
  several low-pool units gets an at-a-glance answer to "when is my fleet
  whole again," not just a per-unit mystery. This level of per-unit and
  per-queue detail is affordable specifically *because* Hegemony Corp's
  roster is small (~15–25/player, architect's envelope) — the same
  legibility-budget-matches-faction-scale principle §8a uses for the
  Collective in reverse: a small roster earns a richer, more literal readout
  where a swarm needs an aggregated one.
- **The Dominion — dedicated tankers, thirsty overclock.** Mobile tanker units
  top up frontline ships directly; the Dominion is the only faction with
  tankers. Visualized as a transient **transfer beam** between a tanker and
  the ship it's fueling, rendered as a neutral bright utility-beam effect (the
  same "not owner-colored, not faction-RGB'd" treatment already established
  for projectiles, §8 — a distinct third visual class: units, ownership-tinted;
  faction material, its own fixed treatment; utility beams/projectiles,
  neutral) with the receiving ship's Δv gauge ticking up live as transfer
  happens. **Overclock's drain is shown alongside the existing overclock
  affordance (§6, §9):** overclocking already renders a self-damage-risk
  exception meter on the unit; that same readout gains a second element for
  the accelerated Δv drain while overclocked, so a player sees both costs of
  "burn hot" — self-damage risk *and* a fuel gauge falling faster than
  normal — on one already-established piece of HUD real estate, not a new
  affordance.

**Numbers are gameplay's.** Mesh relay range/rate, the pool's per-use draw
split, recharge time and tether range, and tanker transfer rate/range are all
gameplay `02`'s to tune; this section specifies what each is visualized *as*,
not the values. See OQ5.

### 11. Combat readability

Firefights are the **worst-case density** in the game: units and their in-flight
projectiles cluster in one contested orbit, and this is simultaneously where
frame-cost (architect), bandwidth (architect), and icon-legibility (this doc) all
peak — the same hot zone (gameplay `02` §4.2, architect `03` §5.2). This section
owns the legibility budget for that zone and the visual hierarchy that keeps a
siege readable.

**The peak-local-concurrent-icon-density number is the binding legibility
constraint, and it STAYS LOCKED as a rendering target — what's new is that it is
now faction-agnostic by design, not faction-derived.** The budget is still **~150
total concurrent icons in one contested screen region (≤~50 distinct clickable
unit icons + ~100 lightweight projectiles)** (confirmed still standing by
architect `03` §5.2, which cites this figure directly for the Hegemony/Dominion
baseline case). The change the revert forces is upstream of this number, not to
it: **raw per-player unit counts are now asymmetric** (architect `03` §5.1's
provisional envelope — Collective ~120–200/player, Dominion ~40–60, Hegemony
Corp ~15–25), so the mandatory fleet-abstraction (§2, §8a) must collapse a
Collective swarm into sub-fleet markers **far sooner, as a fraction of its own
roster,** than it collapses a Hegemony Corp formation, precisely so this ~150
rendered ceiling holds regardless of which faction is on screen. This is why
gameplay `02` §4.4's command-on-collapsed-markers is load-bearing rather than
polish: in a Collective siege that concentrates 100+ raw units in one orbit, the
player commands sub-fleet clusters, not every individual icon.

How the three costs converge on this number (unchanged in form; architect's §5.2
re-confirms the ratio, only the Collective's raw input N differs):

- **Legibility (this doc)** sets the ceiling: ~150 total icons/region, ≤~50 of
  them distinct clickable units, is the density a player can still read and
  command without loss, for any faction.
- **Combat tuning (gameplay `02` §4.2, REOPENED pending re-derivation)** lands
  under it by construction for the Hegemony/Dominion baseline: a kinetic
  lifetime cap of ~4 s and a fire rate of ~0.4 Hz per mount yields ~2 live rounds
  per firing unit, so ~50 firing units produce ~100 concurrent rounds — matching
  the budget. Gameplay flags this as the **Collective's specific recheck**: a
  swarm clash concentrates far more firing units in one zone, so the same ratio
  against a higher raw N is what gameplay must re-derive (its levers are cutting
  fire rate or leaning harder on fleet abstraction to reduce simultaneously
  *firing* units below the raw roster count).
- **Bandwidth (architect `03` §5.2)** does not bind here: kinetic rounds are
  fire-events, not per-tick streamed state, so a short flight-time cap keeps them
  cheap on the wire even at the new match-wide worst case (~1,600 units for an
  8-player Collective mirror; architect `03` §5.1's particle-store total for
  this scenario, including projectile headroom, is ~1,800–2,000) — architect's
  own confirmation that ~100 concurrent rounds in one fog-overlapped zone costs
  ~0.5 KB/s per observing
  client, negligible against the ~5–15 KB/s per-client budget.

**Design commitment:** the ~150-icon rendering ceiling does not move; only the
Collective's exact per-player top end (OQ2) and gameplay's Collective-specific
fire-rate re-derivation remain open, and neither blocks the mechanism above.

Combat's two weapon types keep the projectile side bounded further: **only
kinetic rounds are particles** — energy weapons are hitscan (gameplay `02`) —
so hot-zone particle pressure is kinetic-only. **Known risk if a third,
guided-missile weapon type is added later** (mentioned but not specified by
architect `03`): a guided particle with its own fuel would add a third
particle class to this budget, and the ~150-icon/~100-projectile math above
would need re-checking against it — flagged here so it isn't silently missed
if that weapon type gets specified.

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
using the Δv each still carries (fuel is a **per-unit gauge** — §10). The UI must
make this state legible — the fleet is visibly in a **terminal, no-production**
condition, and each ship's dwindling **Δv gauge** (§9, §10) reads as the clock
running out on the last stand — through to the **spectate transition** when the
last ship is gone. Since the home base is each faction's refueling source (§10),
losing it plausibly ends **Hegemony Corp's** tethered recharge outright (no base
to tether to) and may cut **the Collective's** mesh off from new reserve at the
root (though ships already relaying to each other might keep redistributing what's
left); **the Dominion's** tankers, being separate mobile units, could keep
supplying a remnant fleet if the tankers themselves survive. Whether and how each
mechanism degrades after base loss is a **gameplay ruling** (gameplay `02` §6.5),
not decided here; the UI presents whatever per-faction resupply policy gameplay
sets, using the same visualizations §10 already specifies (mesh links, recharge
tether, tanker beam) rather than a new affordance for the last-stand case.
Spectator hand-off is a clear, non-abrupt screen change (§13).

### 13. Screens & front-end flow

The full screen inventory and transitions:

- **Lobby.** Team lock (any composition, lobby-locked — `00-vision.md`) and faction
  pick among **The Collective / Hegemony Corp / The Dominion**. **Faction pick must
  telegraph the doctrine and signature hook** so the choice is informed, using the
  *same silhouette + material + motion language* as in-match identity (§8): the
  player previews how the faction looks and moves, not just a name. Because the
  Collective's hook is literally "you build your own ships," its pick preview is
  the odd one out — a static silhouette doesn't sell "modular construction," so its
  preview shows a module snapping onto a hull (a small loop of the §6/§8a assembly
  interaction), not just a still ship image, while Hegemony Corp and the Dominion
  preview as a silhouette + motion loop like any faction. Team assignment to spawn
  slots is surfaced here (the slot-assignment policy is gameplay `02` §6.2 / OQ3;
  this doc shows it).
- **Match HUD.** The in-game screen: free-roaming camera (§2), overlays (§3),
  selective paths (§5), planning aids (§7), aggregate HUD (§9).
- **Spectator view.** For eliminated players and observers; visibility policy
  (full-board vs. fog-limited) is architect `03` §10.1 — this doc presents whatever
  policy is chosen, with the eliminated player transitioning here after their
  remnant fleet dies (§12). A live spectator view (camera, HUD read-only) is
  what this document specifies in depth; richer replay tooling (scrubbing back
  through a finished match, saved replays) is a natural extension of the same
  screen but isn't detailed here.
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
- **Layered introduction.** Verbs, then overlays, then fuel and sieges: first
  the burn gesture and coast (§6), then the gravity field and transfer windows
  (§3), then the Δv gauge and faction refueling and sieges (§10, §12). The
  evolving-field concept is introduced last and reinforced, because it is the
  hardest (OQ1).
- **A single practice-mode scenario is the fallback if the fuller teaching
  suite doesn't land.** Teaching a player to read a field that keeps *changing*
  is a genuinely hard design problem (OQ1) that will need iteration — richer
  layers (multiple scenarios, a staged curriculum across several practice
  sessions) are the target, but a single well-built practice scenario covering
  the three layered-introduction steps above is a complete, self-sufficient
  design on its own if the richer suite doesn't converge in time.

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
  ownership is identifiable without relying on hue at all. The hex values below
  are unchanged by the revert; **the faction-palette cross-check against them is
  reopened (OQ4)** — it was run against the retired
  Trammel/Grubstake/Lambent/Longview materials and must be redone against the
  Collective/Hegemony Corp/Dominion palettes (§8):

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

  The set is being re-validated with loremaster `01` so the Collective's
  terminal-glow and the Dominion's cycling rig never read as an owner tint
  (§8, OQ4) — the mitigations (bloom dimension for the glow, animation for the
  cycling rig) are agreed on both sides; only the exact values are pending.
- **Enemy paths** are distinguished by **dashed + dimmed** (§5), a pattern cue, not
  only a color — so the own/enemy distinction survives CVD.
- **The extraction-pulse detector ping** (§3a) is distinguished by **shape and
  behavior** (a pulsing fuzzy region vs. a hard unit icon), not hue.
- **Faction** is silhouette + material + motion (§8) — inherently non-hue-dependent.

Beyond color: **motion-sensitivity options** (reduce non-essential animation while
preserving the load-bearing motion cues), **input remapping** (§6 verbs are
rebindable), and **readable-at-distance text scale** for the HUD.

---

## Open Questions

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

2. **Peak-local-icon-density + projectile budget (OQ2) — RE-CONFIRMED for the
   rendering ceiling; residual is the Collective's exact top end.** The ~150
   total concurrent icons / ≤~50 clickable units + ~100 projectiles budget (§11)
   is re-confirmed, not retired — architect `03` §5.2 cites it directly as still
   correct for the Hegemony/Dominion baseline. What the revert changes is
   upstream: architect `03` §5.1's provisional per-faction envelope (Collective
   ~120–200/player, Dominion ~40–60, Hegemony Corp ~15–25) means the
   fleet-abstraction collapse *threshold* is now per-faction so this same
   rendered ceiling holds for all three (§8a, §11). *Status: the mechanism and
   the ~150-icon target are locked. Residual, genuinely open: (a) architect's
   headless-harness sweep confirming the Collective's exact per-player top end
   (120 vs. 200); (b) gameplay `02` §4.2's Collective-specific fire-rate
   re-derivation for a swarm clash's simultaneously-firing-unit count. Neither
   blocks the mechanism.*

3. **Fleet-abstraction thresholds (OQ3).** At what zoom/count do icons collapse into
   markers, and what can a collapsed fleet be commanded to do? **Co-owned with
   gameplay `02` §4.4 for command semantics.** *Status: the density trigger is
   per-faction (OQ2) rather than uniform — a Collective swarm must trigger
   collapse at a lower fraction of its own roster than Hegemony Corp or the
   Dominion, so the rendered ~150-icon ceiling holds across all three (§8a's
   legibility-floor ruling); collapsed-fleet command semantics still ride
   gameplay `02` §4.4 and are unaffected by the revert.*

4. **Ownership color set (OQ4) — mitigations RESOLVED and canon-locked by
   loremaster; residual is ux's own implementation-time value-pinning.**
   Candidate 8-hue hex set (§16, Okabe–Ito anchored + dark-bg adapted +
   redundant banner glyphs/roster slots) is unchanged and still the working
   set. The prior faction-palette cross-check was against the retired
   Trammel/Grubstake/Lambent/Longview materials and needed redoing against the
   **Collective (green terminal-glow), Hegemony Corp (white/silver), the
   Dominion (cycling RGB rig)** palettes; loremaster `01` §4.3/§7.6 has now
   closed its side: (a) the Collective's green glow vs. owner slot 3 (bluish
   green) — canon commits to "dim, desaturated CRT-phosphor green,
   bloom-only," with both of this doc's fallbacks (amber/cyan bias, or
   reserving slot 3 out of Collective matches) canon-acceptable if playtest
   still reads a collision; (b) the Dominion's cycling rig vs. all 8 owner
   hues — **adopted as canon outright**, no fallback needed: animation, not
   hue, carries the signal. Hegemony Corp's achromatic white/silver clears all
   8 hues by construction. *Status: design approach and fiction-level
   commitment locked on both sides; the only residual is this doc's own
   implementation pass (exact hex/bloom-intensity values) against the real
   starfield, not a cross-doc dependency any longer.*

5. **Fuel & altitude signaling (OQ5) — REOPENED for the new Δv fuel model.**
   The fuel half of this OQ is rewritten: the fuel-as-cargo aggregate/exception
   scheme is retired along with the pillar (§10). What's now open is the
   **numeric tuning behind the three faction refueling visualizations** §10
   specifies — mesh relay range/rate and the stranded-threshold (the
   Collective), the pool's per-use draw split and recharge time/tether range
   (Hegemony Corp), tanker transfer rate/range (the Dominion) — all **gameplay
   `02`'s to set**; this doc's visualizations (mesh pulse, triple-draw bar +
   tether + queue, transfer beam) hold regardless of the exact values. The
   orbital-depth half is unrelated to fuel and unaffected: the exact
   aggregate/exception scheme for siege low-orbit-exposure state (§12) still
   depends on gameplay `02`'s siege model.

6. **Signature-verb inputs (OQ6) — REOPENED under high asymmetry.** The retired
   "all three verbs reuse an existing gesture" finding no longer holds: high
   asymmetry (`notes/faction-revert-brief.md`) means the three doctrine hooks are
   not a shared toolkit with a bonus dial. This doc's interim treatment (§6):
   Hegemony Corp needs no new verb; the Dominion's *overclock* reuses the
   exception-HUD-readout pattern (a new verb, familiar feedback shape); the
   Collective's *modular ship construction* needs a genuinely new
   module-assembly UI, not a gesture reuse. **Blocked on gameplay `02`'s
   doctrine-hook specs** (what overclock actually bursts, the module catalog and
   slot rules) to firm up beyond this doc's interim commitments. *Status: not
   locked; §6 states what this doc commits to regardless of gameplay's numbers.*

7. **Motion-signature spec (OQ7) — REOPENED, three-way lock broken.** The §8
   table is a **placeholder** built from the three literal doctrines alone, not
   yet confirmed by loremaster's faction fiction (pending its rewrite) or
   gameplay's doctrine-hook framing (pending its rewrite). *Status: not locked;
   re-close once both parallel rewrites land, following the same three-way
   pattern the retired table used.*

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
    specced.* Unaffected by the faction revert.

11. **Modular-ship data model & computing-culture palette lock (OQ11 — new,
    §6, §8, §8a) — the palette half is CLOSED; the data-model half remains
    open.** Two threads opened by the revert: (a) §8a's module→visual-block
    silhouette tiering only works if architect `03`'s modular-ship-construction
    data model (gameplay `02` OQ5, architect dependency confirmed) resolves to a
    **fixed, finite module catalog** — gameplay `02` already commits to starting
    with "a limited starter module set," which is compatible with this doc's
    fixed-block-library approach, but the exact count and whether the catalog
    stays finite as it grows is still architect `03`'s to confirm; (b)
    **loremaster has now locked the fiction-level commitment for both emission
    signatures** (`01` §4.3/§7.6 — Collective: dim desaturated CRT-phosphor
    green, bloom-only; Dominion: cycling rig, adopted outright), closing the
    cross-doc half of this thread — see OQ4. What remains for (b) is purely this
    doc's own implementation-time value-pinning (exact hex/bloom-intensity
    against the real starfield), not a lore dependency. **Blocked on architect
    `03` only, for thread (a).** *Status: (a) not locked, pending architect;
    (b) closed as a cross-doc dependency.*

---

*Dependencies summary — this document relies on: gameplay `02` (resource model,
the per-unit Δv fuel model and its three faction refueling mechanisms'
numeric tuning, doctrine-hook specs for overclock/modular-construction/roster
composition, extraction-pulse mechanic, scouting/fog state, combat clustering);
architect `03` (per-frame field data, the per-faction unit-ceiling envelope,
projectile/particle caps, interest management, preview-horizon bounds, spectator
visibility policy, modular-ship-construction data model — the sole remaining
architect dependency for OQ11); loremaster `01` (Collective/Hegemony/Dominion
faction silhouettes and materials, motion fiction, naming — role flavor-names
locked `01` §4.2 if needed for HUD/UI labels; **the two emission-signature
commitments are now canon-locked**, closing loremaster's side of OQ4/OQ11).
Cross-references above point to the relevant sections. Cross-owned numeric
threads are tracked in Open Questions with live status as of the 2026-07-12
revert:
**OQ2** re-confirmed (rendering ceiling locked, Collective top end residual),
**OQ3** re-derived per-faction, **OQ4** mitigations resolved and canon-locked
(residual is ux's own value-pinning pass, no longer cross-doc), **OQ6** reopened
(high asymmetry breaks the old all-gestures-reuse finding), **OQ7** re-closed
(three-way lock restored with the new factions), **OQ11** half-closed (palette
side locked; module-data-model side pending architect only).*
