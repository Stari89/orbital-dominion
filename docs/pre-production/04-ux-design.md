# 04 — UX / UI Design (OUTLINE)

**Status:** Phase 2a outline — heading tree + intent per section. Full draft in
Phase 2b. Conforms to `00-vision.md` (Gate 1). Owner: ux.

**Scope:** camera and spatial model, reading the board (gravity field, motion,
time), trajectories and commands, HUD and information architecture, identity and
color, screens and flow, onboarding, and pixel-art readability direction.

**Cross-doc dependencies (resolved in Phase 2b):** gameplay `02` owns resource
model, fuel-as-cargo mechanics, signature verbs, extraction-pulse; architect
`03` owns interest management / fog culling, projectile caps, and whether the
zoom LOD and overlays are computable client-side; loremaster `01` owns faction
silhouettes/naming. This doc owns how all of it is seen and operated.

---

## Part 1 — Vision (the full design)

### 1. Readability philosophy
- The whole design serves one sentence from `00-vision`: the player commits units
  to trajectories on a board that is itself moving and evolving, so the UI's first
  job is to make "where will things be, and when" legible at a glance rather than
  computed in the player's head.
- Guiding rule: show consequence, not raw physics — surface predicted future
  positions, costs, and windows; never ask the player to integrate orbits mentally.

### 2. Camera & spatial model
- Two continuous scales bridged by zoom: a **system view** (whole star system,
  strategic picture, home-base landmarks) and a **tactical view** (a single orbit
  or engagement, individual clickable units).
- **Zoom-level fleet abstraction is mandatory, not polish** (per the ≤600-particle
  ceiling): at system scale, clusters collapse to fleet/count markers and only
  resolve into individual icons as the player zooms into a region — this is the
  load-bearing mechanism that keeps the full particle ceiling legible (an
  illustrative ~400 units + ~200 projectiles — the split is still the co-derived,
  open projectile-budget question; see OQ2 and gameplay `02` / architect `03`).

### 3. Reading the board: gravity-field visualization
- The gravity field must be *seen*, not inferred (`00-vision` Aesthetic): dithered
  gravity-contour rings, L-point markers, and sphere-of-influence boundaries render
  the field that dictates every trajectory.
- **The field itself evolves** (mutual-gravity board, `00-vision` Physics): contours,
  L-points, and cheap-transfer geometry drift over the match, so these overlays are
  live and animated, and teaching players to read a *changing* field is a first-class
  readability problem, not a static legend.
- Transfer-window indicators show *when and where* a transfer is cheap right now,
  turning the invisible "good burn window" into an on-screen, time-bound cue.

### 3a. Sensing, fog of war & the extraction pulse
- What you can *see* is its own readability layer: sensor coverage, body-occluded
  line-of-sight, and scouting freshness all need a legible read, since enemy-path
  visibility (§5) and combat targeting depend on it.
- **The extraction pulse has two distinct reads** (mechanic owned by gameplay `02`
  §3.3; its visualization is owned here): the *emitter* read — your own "you are
  loud right now, at this radius" feedback, so the economy-vs-concealment tradeoff
  is felt, not guessed — and the *detector* read — a contact ping that is clearly
  distinct from a normal sensor contact (it says "someone is mining over there,"
  not "a unit is here"). Emitter feedback surfaces in the HUD (§9); the detector
  ping is a spatial, time-decaying board cue.
- Scouting freshness decays: a scouted position (and the speculative enemy arc in
  §5) must visibly age so players never over-trust stale contact.

### 4. Reading motion & time
- Motion carries meaning: orbit direction, speed, and burn cadence are read from
  animation (also the faction motion-signature channel — co-specced with loremaster
  `01` and gameplay `02`).
- Because there is **no pause or slow-mo in multiplayer** (`00-vision` Time control),
  time legibility is delivered by on-demand readouts: time-to-intercept, window
  open/close ETAs, and burn-completion times — the player reads the clock instead
  of freezing it.

### 5. Trajectories & selective path display
- **Selective path display is a mechanic, not a settings toggle** (owned open
  question): an arc is drawn for the unit/group you are commanding, hovering,
  selecting, or actively scouting — never "all paths on" (spaghetti) or "all off"
  (blind).
- **Own paths are authoritative** (coasting is exactly predictable, so the preview
  *is* the trajectory); **enemy paths are speculative** and drawn dashed/dimmed per
  `00-vision`, honestly signaling they can burn out of the shown arc.
- The commit-to-trajectory preview: plan against *predicted future* positions while
  the sim runs, then commit — the honest replacement for pause-to-plan.

### 6. Commanding units: controls & input
- Browser-first input scheme (mouse + keyboard, no assumption of extra buttons):
  select, box/group-select, issue a burn by drag-gesture, and command a collapsed
  fleet marker as a unit.
- **Queued / planned burn orders** are the primary "thinking room" verb in a
  no-pause game: the player stages orders against future windows and they execute
  on their tick, so skill lives in planning, not twitch.
- Signature-verb inputs (gameplay `02`) must reuse the existing gesture/visual
  grammar rather than inventing new ones; any that can't will be flagged here.

### 7. Planning aids (the no-pause toolkit)
- The consolidated set that replaces pause: live trajectory preview, transfer-window
  ETAs, time-to-intercept, queued burns, and an alert system — enumerated here as a
  single coherent toolkit so the game stays playable in hard real-time.
- Alerts surface off-screen consequence (unit stranded, base under fire, window
  about to close) so an 8-player board doesn't demand omnidirectional attention.

### 8. Identity & color system
- **Faction = silhouette + sprite palette; player ownership = a separate per-player
  color channel** (outline/tint/banner); faction palettes never double as the 8
  owner colors (`00-vision` Factions). This split is the answer to 8 players +
  mirror matches.
- Faction reads at few-pixel scale via silhouette + material (cult = fixed emissive
  glow the ownership tint never recolors; haulers = fat asymmetric silhouette +
  smoke plume, grime reserved for close-up); the ownership hue lives on hull/outline.
- **Relationship layer is static per match** (lobby-locked teams, `00-vision`):
  ally/enemy/neutral is a fixed skin over ownership color, not a live-shifting system.
- **Projectiles are a distinct lightweight visual class** (small, no label, no click
  target) so they never compete with units for legibility or targeting in the hot zone.

### 9. HUD & information architecture
- Aggregate-and-exception, not per-unit gauges: fleet-level summaries by default,
  drill-down on selection, and exception signaling (low-fuel, stranded, damaged)
  that pushes only what needs attention — the way ~50 units/player stays legible.
- Selected-unit panel (owner, faction, hp, delta-v budget, current order) and a
  top-level strategic readout (your bases, economy, alerts).

### 10. Fuel & logistics readability
- **Fuel-as-cargo is a named pillar** (`00-vision`): the UI must make propellant a
  visible, spatial thing — depot stocks, tanker routes, supply lines, and "this
  fleet is beyond its fuel reach" — legible without spreadsheet micro.
- "Empty tank = drifting sitting duck": a stranded unit needs an unmistakable state,
  and delta-v budget must read before the player commits a burn they can't afford.
- Depends on gameplay `02` fuel-as-cargo section (including its First Playable cut,
  e.g. depots without tanker micro).

### 11. Combat readability
- Firefights are the worst-case density (units + their in-flight projectiles cluster
  in one contested orbit); this section owns the hot-zone budget and the visual
  hierarchy that keeps a siege legible.
- The **peak-local-concurrent-icon-density** number is the binding legibility
  constraint, co-derived with gameplay `02` and architect `03`.

### 12. Home bases, landmarks & match-state readability
- Home bases are the persistent anchors on a board that won't hold still: iconic,
  unmistakable, and doubling as spawn, economy heart, siege target, and mental-map
  landmark (`00-vision` Win condition).
- Siege legibility (orbital dominance, low-orbit exposure, base hp) and the
  **remnant-fleet last-stand** state (production dead, ships flying on carried fuel)
  each need a clear read, through to the spectate transition.

### 13. Screens & front-end flow
- Lobby (team lock + faction pick), match HUD, spectator view, and victory/defeat —
  the full screen inventory and transitions.
- Faction pick must telegraph the doctrine dial and signature verb so the choice is
  informed, using the same silhouette/motion language as in-match identity.

### 14. Onboarding & teaching
- The **moving-and-evolving board is the hardest skill in the game**; onboarding
  explicitly teaches field-reading and predictive planning, not menus.
- Solo/practice mode may pause (`00-vision`), so teaching happens where the clock can
  stop; the live game then leans on the planning-aid toolkit. Layered introduction of
  verbs, gravity overlays, and fuel logistics.

### 15. Pixel-art & art-readability direction
- Rules the art must obey for legibility: bold limited palette, high-contrast
  silhouettes, scale tiers (what a unit shows at 3px vs zoomed), dithered bodies,
  motion as meaning — the discarded CRT-radar look explicitly replaced.
- Ownership-color set and faction palettes defined against these rules; co-designed
  with loremaster `01` (silhouettes) and validated for the color system in §8.

### 16. Accessibility
- **Colorblind-safe by necessity, not courtesy:** 8 owner colors + faction palettes +
  dashed/dimmed enemy paths must survive common color-vision deficiencies via
  redundant cues (shape, pattern, banner, label), not hue alone.
- Motion sensitivity, input remapping, and readable-at-distance text scale.

---

## Part 2 — First Playable (the MVP cut)

- **In:** 3 factions (engineers, haulers, cult) with silhouette + ownership-color
  split; system↔tactical zoom with basic fleet-marker abstraction; selective path
  display (own authoritative, enemy dashed-when-scouted); core gravity overlay
  (L-points + one gravity-contour treatment + transfer-window cue); commit/queue burn
  gesture; time-to-intercept + window ETA readouts; aggregate HUD with low-fuel /
  stranded exception alerts; fuel-as-cargo at the simplified tier gameplay ships
  (e.g. depots, no tanker micro); lobby + match + victory/defeat screens; practice
  mode with pause for onboarding; colorblind-safe ownership palette.
- **Deferred to Vision:** the syndicate and any sensor-denial UI; polished
  multi-tier fleet abstraction and label declutter; rich spectator/replay tooling;
  audio cue layer; advanced logistics visualization (tanker routing UI); full
  evolving-field tutorialization beyond the baseline.
- **Rationale:** proves the make-or-break loop (read the evolving field → commit a
  trajectory → resolve) at real scale with three legible factions, without the
  netcode-sensitive or high-polish surfaces.

---

## Part 3 — Open Questions

1. **Evolving-field readability** — how do we teach and continuously render a gravity
   field whose L-points and contours *drift* during the match? (owned; hardest item;
   depends on architect `03` for what field data the sim can emit each frame.)
2. **Peak-local-icon-density number** — the concrete hot-zone budget (units +
   projectiles in one screen region) that bounds legibility. (co-owned with gameplay
   `02`, architect `03`.)
3. **Fleet-abstraction thresholds** — at what zoom/count do icons collapse into
   markers, and what can a collapsed fleet be commanded to do? (co-owned with
   gameplay `02` for command semantics.)
4. **Ownership color set** — the specific 8-color, colorblind-safe palette and how
   faction palette + ownership tint + static relationship layer stack without
   muddying. (co-designed with loremaster `01`.)
5. **Fuel & altitude signaling** — the exact aggregate/exception scheme for
   fuel-as-cargo and orbital-depth state at few-pixel scale. (depends on gameplay
   `02` fuel model.)
6. **Signature-verb inputs** — can all faction signature verbs reuse existing
   gestures/visual grammar, or do any force new input modes? (depends on gameplay
   `02` verb specs.)
7. **Motion-signature spec** — the per-faction velocity/burn-cadence profiles that
   serve identity + doctrine + fiction at once. (three-way lock with loremaster `01`,
   gameplay `02`.)
8. **Enemy-path honesty** — exactly how "speculative" is drawn so players never
   over-trust a dashed enemy arc, including how it decays as scouting data ages.
   (depends on gameplay `02` scouting/fog state model.)
9. **Extraction-pulse visualization** — the concrete emitter-loudness readout and
   the detector-ping treatment (radius, intensity, time-decay, distinctness from a
   normal sensor contact) that make the mine-broadcasts-your-position tradeoff
   legible on both ends. (visualization owned here; mechanic depends on gameplay
   `02` §3.3 extraction-pulse.)
