# Orbital Dominion — Vision

The creative direction for the game. This is a living document — we iterate on
it until the director is satisfied, and every other document in the pack stays
consistent with it. The faction model reflects the 2026-07-12 revert to legacy's
three-faction premise (see `notes/faction-revert-brief.md`). Early pitches and
review commentary that fed the direction: `notes/phase1-pitches.md`.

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
  fights concealment. Gameplay owns its mechanical detail.

## Scope: the fusion

Macro-RTS structure with kinetic-duel discipline:

- Full economy, expansion, production, and tech — a real strategic map for 8.
- **Unit ceiling: architect-spiked, no longer a fixed uniform number.** The
  original ~50–60 uniform ceiling is retired (see Factions, below). Because the
  literal faction doctrines demand swarms, **architect owns a spike** —
  mandate *"swarms must feel overwhelming"* — to find the highest
  netcode-survivable unit count and decide whether caps are per-faction.
  Legibility (ux) and fairness (gameplay) are fit around architect's result, not
  the reverse. A ceiling still exists; it is simply set by feasibility, not
  assumed.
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

## Locked gameplay decisions

- **Teams: lobby-locked only.** No in-match diplomacy, ever.
  Lore's "shifting alliances" register survives as FFA-mode flavor, not
  mechanics. Relationship rendering is static per match (ally/enemy fixed).
- **Time control: hard real-time + planning aids.** No pause, no slow-mo in
  multiplayer, ever. Thinking room comes from tools: trajectory previews,
  transfer-window ETAs, queued burn orders, alerts. Solo/practice may pause.
- **Enemy trajectories: visible while scouted.** A currently-visible coasting
  enemy shows its projected arc, drawn as visibly speculative (dashed/dimmed).
  Commitment cuts both ways; counterplay is mid-course burns, breaking line of
  sight, and sensor denial.
- **Elimination: remnant fleets fight on.** Losing your home base kills your
  production; surviving ships keep flying on the fuel they carry — a doomed
  but dangerous last stand — then you spectate. Kingmaking is accepted FFA
  texture, bounded by dwindling fuel.
- **Fuel is a per-unit Δv budget.** Every ship carries a delta-v reserve, spent
  1:1 by its burns; empty means it coasts on its current trajectory until
  refueled. Fuel is not cargo and not an economy resource — **refueling is a
  faction identity**: the Collective relays Δv ship-to-ship across its connected
  swarm; Hegemony Corp recharges one unit at a time on a long-range tether to its
  home base (one shared energy pool per ship covers moving, firing, and
  shielding); the Dominion runs dedicated tanker rigs out to its thirsty,
  overclocking hulls. The home base is the fuel source; factions differ in how it
  reaches the front. (Fuel-as-cargo was considered and rejected as a pillar.)
- **Win condition: elimination** — destroy every opposing home base; last
  team standing wins. Home bases are fixed anchors: spawn, economy heart,
  siege target, and the board's persistent visual landmarks.

## Factions

**High asymmetry**: three factions with genuinely distinct playstyles, restored
from legacy's Linux/Mac/PC computing-culture premise (see
`notes/faction-revert-brief.md`; source `legacy/docs/.../2026-05-26-game-setting-design.md`).
They share the same economy, physics, and win condition, but **not** a common
toolkit — each has its own construction and combat identity. The prior "moderate
asymmetry over a shared commander toolkit / doctrine dial" model is retired.
Factions remain **data, not code** where feasible (architect to confirm the
modular-construction data model). **Three factions.** With
3 factions and up to 8 players, mirror matches occur (owner-color-vs-faction-
color system handles it).

| Faction | Archetype | Personality | Doctrine & signature gameplay hook |
| --- | --- | --- | --- |
| **The Collective** | Linux | Communal, adaptive, open | Open-source swarm — many cheap, self-repairing ships. Hook: **modular ship construction** (build custom ships from interchangeable modules). No vulnerable command ship. |
| **Hegemony Corp** | Mac | Premium, proud, inflexible | Integrated quality — few expensive, powerful, self-contained ships. Hook: **small roster of high-quality units**. |
| **The Dominion** | PC | Brash, brute-force, maximalist | Overwhelming mixed old+new tech. Hook: **overclocking tanks** — heavy durable units overclock past safe limits for burst power, at risk of self-damage. |

Visual identity at few-pixel scale: **faction = silhouette + sprite palette;
player ownership = a separate per-player color channel** (outline/tint/banner).
Faction palettes never double as the 8 owner colors. Legacy aesthetics carry
over: Collective mismatched green-glow hulls, Hegemony seamless white/silver,
Dominion chunky RGB-lit with visible cooling fans.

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
- Faction color as ownership color (collides at 8 players + mirror matches).
- *(Rejected 2026-07-12)* Fuel-as-cargo (mined/refined/shipped propellant,
  tankers/depots/supply-line raiding as a game-wide pillar) — collapsed to a
  per-unit Δv budget with faction-specific refueling; the "slush" propellant
  resource retired with it (economy is Drift + minerals).
- *(Reversed 2026-07-12)* The prior rejection of legacy's Linux/Mac/PC faction
  joke — the director reinstated it as the game's three-faction model. The
  four-faction moderate-asymmetry model (Trammel/Grubstake/Lambent/Longview) it
  briefly replaced is now itself retired.

## Open questions (by owner)

- **gameplay:** resource model settled at **Drift + minerals** (fuel is a
  per-unit Δv budget, not a resource — slush retired), extraction-pulse mechanics, fairness-under-drift rework **now with asymmetric
  unit counts**, the three faction hooks specced (Collective modular
  construction, Hegemony high-quality few, Dominion overclocking), signature verb
  specs, anti-stall pacing numbers. Unit-count budget defers to architect's
  spike.
- **architect:** networking rebuild (burn-events + keyframes, fog-culled
  interest management — whole-state snapshots are dead), mutual-gravity
  determinism/drift budget, L4/L5 stability spike, projectile-count caps, **the
  unit-ceiling spike ("swarms must feel overwhelming" — highest survivable count,
  per-faction or uniform), and the modular-ship-construction data model.**
- **ux:** moving-and-evolving-board onboarding, selective path display as a
  mechanic, gravity-field visualization, ownership-vs-faction color system,
  **swarm-scale legibility and modular-ship readability at few-pixel scale**,
  aggregate/exception signaling for fuel and altitude state.
- **loremaster:** full naming pass, faction bible depth for the three restored
  factions (Collective/Hegemony/Dominion, Linux/Mac/PC premise), Drift canon,
  lobby-locked-teams-compatible fiction (alliances as flavor only).
