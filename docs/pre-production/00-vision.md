# Orbital Dominion — Vision (Gate 1, approved 2026-07-11)

The creative direction approved by the creative director at Gate 1. Every Phase 2
outline and draft must be consistent with this document. Pitches and review
commentary that fed this decision: `notes/phase1-pitches.md`.

## The game in one paragraph

Orbital Dominion is a browser-first real-time strategy game for up to 8 players
in any team composition, played inside one live, mutually gravitating star
system rendered in 8/16-bit pixel art. You do not move units — you **commit
them to trajectories**: every order is a bet on where things will be, when, and
how much delta-v it costs to be there. The map itself is in motion, so the
strategic picture redraws itself every minute. Matches are won by elimination:
destroy every opposing home base.

## Setting: "The Claim"

A fresh strike of **Drift** — crystallized dark-energy ore, immensely valuable,
impossible to divide by treaty — in an unclaimed frontier system. Prospector-
powers scramble to take it. Tone: pulpy, punchy, wry; the register of 8/16-bit
console box-art bombast undercut with gallows humor. The successor-war
direction ("The Throne") was rejected as leaning too hard on fixed sides.

Drift's two fictional properties exist to pay for gameplay:

- **Finite and unsharable** — the reason powers fight instead of trade.
- **Extraction emits a detectable pulse** — mining broadcasts your position.
  This is a core mechanic (adopted from lore into gameplay): economy growth
  fights concealment. Gameplay owns its mechanical detail in Phase 2.

## Scope: the fusion

Macro-RTS structure with kinetic-duel discipline:

- Full economy, expansion, production, and tech — a real strategic map for 8.
- **Fleets in the tens per player (~50–60 ceiling), never hundreds.** This is
  simultaneously the legibility line (ux) and the sim/bandwidth line
  (architect). Unit-count creep is a design violation, not a tuning choice.
- Fast orbital periods (inner bodies ~1–3 min) keep the board dynamic.
- Target match length 25–35 minutes (shorter 1v1, longer at 8 players).

## Physics: mutual gravity (director's call)

Massive bodies (star, planets, moons) **mutually gravitate** — the board
itself is a live n-body system. The creative director chose this over the
architect+gameplay joint recommendation of fixed Keplerian rails, accepting
its costs for the sake of emergent orbital drama among the primaries.
Consequences the team now owns:

- **gameplay** must rework the fairness argument (symmetric spawns do not stay
  symmetric on a divergent board) — fairness must come from mechanisms that
  tolerate board drift.
- **architect** must budget for integration drift, cross-machine determinism
  under mutual gravity, and system-stability tuning (legacy lost comets to
  slingshot ejection); the L4/L5 stability spike is owned by architect.
- **ux** must treat "the board itself evolves" as an onboarding and
  readability problem beyond the moving-board baseline.

Units remain massless: they fly the full live gravity field, coast on rails
between burns, and are exactly predictable while coasting.

## Locked gameplay decisions (Gate 1)

- **Teams: lobby-locked only.** No in-match diplomacy, Vision included.
  Lore's "shifting alliances" register survives as FFA-mode flavor, not
  mechanics. Relationship rendering is static per match (ally/enemy fixed).
- **Time control: hard real-time + planning aids.** No pause, no slow-mo in
  multiplayer, ever. Thinking room comes from tools: trajectory previews,
  transfer-window ETAs, queued burn orders, alerts. Solo/practice may pause.
- **Enemy trajectories: visible while scouted.** A currently-visible coasting
  enemy shows its projected arc, drawn as visibly speculative (dashed/dimmed).
  Commitment cuts both ways; counterplay is mid-course burns, breaking line of
  sight, and (Vision-tier) sensor denial.
- **Elimination: remnant fleets fight on.** Losing your home base kills your
  production; surviving ships keep flying on the fuel they carry — a doomed
  but dangerous last stand — then you spectate. Kingmaking is accepted FFA
  texture, bounded by dwindling fuel.
- **Fuel-as-cargo is a named pillar.** Propellant is mined/refined and
  physically shipped; tankers, depots, and supply-line raiding are real
  gameplay. Gameplay owes it a first-class section with an explicit First
  Playable cut (e.g., depots without tanker micro).
- **Win condition: elimination** — destroy every opposing home base; last
  team standing wins. Home bases are fixed anchors: spawn, economy heart,
  siege target, and the board's persistent visual landmarks.

## Factions

Moderate asymmetry over a shared commander toolkit (same economy, physics,
win condition, UI verbs for everyone). Per-faction identity = a **doctrine
dial** (numeric tuning: thrust, fuel efficiency, mass, sensor range) plus
**one signature verb** each. Factions are data, not code (architect-verified).
**Vision: 4 factions. First Playable: 3.**

| Faction (working name) | Personality | Doctrine |
| --- | --- | --- |
| The austere engineers | Cold, patient, fuel-discipline-as-virtue | Patient / logistics |
| The industrial haulers | Brash, blue-collar, salvage-built | Mass / attrition (cheaper units within the same unit ceiling — never more particles) |
| The Drift-cult | Zealous, luminous, unsettling | High-thrust strike |
| The syndicate (deferred 4th) | Sleek, mercantile, untrustworthy | Precision / sensor-denial (its verb touches netcode trust — deliberately out of First Playable) |

Visual identity at few-pixel scale: **faction = silhouette + sprite palette;
player ownership = a separate per-player color channel** (outline/tint/banner).
Faction palettes never double as the 8 owner colors.

## Aesthetic

2D, 8/16-bit console pixel art. Bold limited palettes, high-contrast readable
silhouettes, dithered celestial bodies; motion carries meaning (orbit
direction/speed read from animation). The gravity field itself must be
visible: L-point markers, dithered gravity-contour rings, transfer-window
indicators. The CRT-radar/command-screen look is discarded.

## Rejected alternatives (logged for the record)

- "The Throne" successor-war setting (fixed-sides pressure).
- Pure macro RTS at fleet-of-hundreds scale (spaghetti trajectories, netcode
  ceiling) and pure Kinetic Duel (thin at 8 players).
- In-match diplomacy as a mechanic (different game, major unmarked scope).
- Pause or slow-mo in multiplayer (impossible/pacing-hostile with 8 live players).
- Bodies on fixed Keplerian rails (team's joint recommendation; overridden by
  director for emergent primary-body drama).
- Legacy's Linux/Mac/PC faction joke and Prism-style single-unit dependency.
- Faction color as ownership color (collides at 8 players + mirror matches).

## Handed to Phase 2 (owned open questions)

- **gameplay:** resource model made explicit (Drift + propellant? refining?),
  extraction-pulse mechanics, fairness-under-drift rework, mass-doctrine
  particle budget, signature verb specs, anti-stall pacing numbers.
- **architect:** networking rebuild (burn-events + keyframes, fog-culled
  interest management — whole-state snapshots are dead), mutual-gravity
  determinism/drift budget, L4/L5 stability spike, projectile-count caps.
- **ux:** moving-and-evolving-board onboarding, selective path display as a
  mechanic, gravity-field visualization, ownership-vs-faction color system,
  aggregate/exception signaling for fuel and altitude state.
- **loremaster:** full naming pass, faction bible depth, Drift canon,
  lobby-locked-teams-compatible fiction (alliances as flavor only).
