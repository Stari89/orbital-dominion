# Phase 1 Vision Pitches (working notes — not part of the spec pack)

Verbatim pitches from loremaster and gameplay, recorded for the Phase 1 review
fan-out and Gate 1 provenance. The distilled, approved direction lives in
`../00-vision.md` after Gate 1.

---

## Pitch 1: Lore (loremaster)

# Orbital Dominion — Lore Vision Pitch (Phase 1)

*From loremaster. This is a pitch, not a locked bible. I've opened an asymmetry-alignment thread with gameplay; faction mechanical distinctness is their call — below I describe personality only.*

## The problem the fiction must solve

Every match lives inside ONE star system — that's mandated by the single gravity field and orbital mechanics. So the lore's first job is to answer: **why do up to 8 powers converge on one system, and why can they fight in *any* alignment** (1v1, 4v4, free-for-all, 2v2v2)? A rigid three-faction war (the legacy Linux/Mac/PC joke) can't do this — it presupposes fixed sides and enemy waves. What survives from legacy on its own merits: a single, immensely valuable, *un-shareable* resource concentrated in one system is the cleanest engine for many-sided conflict. I keep that idea and rebuild around it.

**The resource — "Drift":** crystallized dark-energy ore. Two properties, both chosen because they pay for gameplay, not flavor:
- It can't be split by treaty — it's here, in this system, in finite veins. Reason to fight rather than trade.
- Extracting it emits a detectable pulse — mining *broadcasts your position*. This directly justifies fog-of-war, scouting, and the tension between growing your economy and staying hidden (see gameplay doc's fog/comms sections). Keep the name; it also puns on orbital drift/coasting.

## Two viable setting directions

**Direction A — "The Claim" (frontier gold-rush).** An unclaimed system, a fresh Drift strike, a scramble of prospector-powers. Default posture is everyone-for-themselves; alliances are marriages of convenience that form and shatter — which is *exactly* what "any team composition" wants. Tone: scrappy, pulpy, opportunistic, gallows humor (inherits legacy's frontier optimism). Best fit for free-for-all and shifting-alliance play; factions read as rival outfits of roughly peer capability.

**Direction B — "The Throne" (successor war over a fallen crown-system).** An interstellar polity collapsed; this system was its jewel (old shipyard-world / capital). Heirs, splinter admirals, and cults converge to seize it. Tone: operatic, tragic, baroque. Supports deeper, more identity-driven factions and richer personalities — but leans "sides" harder, so it's a slightly worse fit for arbitrary team comps (successor states allying and betraying still covers most of it).

**My recommendation: Direction A**, with the option to borrow B's gravitas for individual factions. A gives us the loosest justification for any-alignment play, the tone matches an 8/16-bit pulp aesthetic best, and it doesn't lock players into a story-mandated side. If gameplay wants strong asymmetry and distinct doctrines, we tilt toward B's identity richness without adopting its fixed-sides framing.

## Four faction personalities (identity, not mechanics)

Deliberately spaced across a personality gamut so each reads instantly through color + silhouette (the only identity carriers at orbital scale — see tone note). Final count/asymmetry pending gameplay.

1. **The austere engineers** — disciplined, patient, orbital-mechanics purists who consider fuel discipline a moral virtue. Cold, quiet, precise. Palette: cold blue/white, clean geometric sprites.
2. **The industrial haulers** — brash, blue-collar, quantity-over-quality; they weld fleets out of salvage and drown problems in mass. Loud, wry, working-class. Palette: rust/amber, chunky smoke-belching sprites.
3. **The Drift-cult** — zealots who venerate the ore as sacred; fatalistic, luminous, unsettling. They mine like a sacrament. Palette: violet/glowing, asymmetric organic silhouettes.
4. **The syndicate** — mercantile opportunists, smugglers and deal-makers who treat war as leverage and economy as a weapon. Sleek, charming, untrustworthy. Palette: green/gold, mismatched fast sprites.

Any subset works. I explicitly *dropped* the legacy Linux/Mac/PC joke: it was built for three PvE enemy waves, doesn't survive the shift to 8-player symmetric-eligible PvP, and "legacy did it" isn't a rationale.

## Tone & how it expresses in pixel art

A real production constraint drives the tone: at the system-wide orbital view, a ship is a **handful of pixels**. Faction identity therefore has to live in **palette + simple silhouette + motion**, not detail. That pushes us toward the era's strengths — bold limited palettes, high-contrast readable shapes, dithered celestial bodies (glowing stars, banded gas giants) rather than the discarded green CRT-wireframe. Tone: pulpy, punchy, a touch wry — the register of 8/16-bit console box-art bombast, undercut with gallows humor. Names follow suit: short, evocative, pronounceable (Drift; the system and factions get punchy one/two-word names in the full naming pass).

## What I need to finalize

- **Gameplay**: target on the symmetry axis + faction count (thread already open). Drives whether factions are fixed picks or cosmetic banners over a common toolkit.
- **UX/art**: confirmation that faction identity must survive at few-pixel scale (color + silhouette) — this constrains my naming and visual-identity choices.
- **Director gate**: pick a direction (A / B / A-with-B-gravitas). I recommend A.

Ready to expand the chosen direction into the full bible outline on your signal.

---

## Pitch 2: Gameplay (gameplay)

# Orbital Dominion — Gameplay Vision Pitch (Phase 1)

*Owner: gameplay. Faction specifics are pending loremaster's reply (I've messaged them); everything below stands on its own and slots any 3-4 faction identities into fixed mechanical roles.*

## The one-sentence thesis
You do not move units — you **commit them to trajectories**. Every action is a bet placed on a live, moving gravity field: where a thing will be, when, and how much fuel it took to get it there. The map is in motion, so the strategic map redraws itself every minute. That single fact — commitment plus a moving board — is the whole game.

## (a) The core loop, minute to minute
A player is always doing three things on a rolling cycle:
1. **Read the field.** Bodies orbit continuously (inner bodies complete an orbit in ~1-3 minutes, a deliberate tuning knob). So the relative geometry of home, resource sites, and enemies is never static. You are constantly re-reading which transfers are cheap *right now* and which windows are about to open or close.
2. **Commit burns.** You issue a burn (or a planned transfer) and the unit then **coasts on rails** until its next burn. A live trajectory preview (the legacy sim already supports deterministic path prediction) shows the coasting path before you commit — so skill lives in *planning*, not twitch. Delta-v is the master currency: every burn spends it, and a unit with an empty tank is a drifting sitting duck.
3. **Contest and resolve.** Trajectories intersect → combat. You fight while both sides are still on their arcs, leading kinetic shots against a target that is itself falling through gravity.

The macro layer wrapped around this: extract resources from bodies, ship **propellant to the front** (fuel is a physical cargo you must move, not a global pool — logistics is itself an orbital-mechanics problem), build production, expand to new bodies, tech up.

## (b) How orbital mechanics create the decisions
The physics is the decision space, not flavor. Concretely, every engagement is built from real trade-offs:
- **Transfer choice:** fast direct burn (expensive, reactive) vs. slow efficient transfer (cheap, but you're committed for a minute) vs. **gravity assist** (nearly free, but slow *and* your path is predictable, so a smart enemy pre-positions to punish it).
- **Timing windows:** launch now to catch the target moon near your side of the planet, or wait for a cleaner, cheaper window — while the enemy's position also drifts.
- **Altitude stakes:** high orbit is safe but slow to intervene from; **low orbit** lets you bombard a surface base but is deep in the gravity well — exposed to ground defenses and expensive to leave. Committing to a siege is committing to a hole you must climb out of.
- **Lagrange staging:** park a fleet at a stable L-point to hold a cheap standing threat near the enemy — but it's visible, and it can be pre-empted.
- **Delta-v denial as a weapon:** force an enemy to burn repeatedly and you strand them. Kinetic damage scales with closing velocity, so a **slingshot strike** — diving past a body to gain speed, then hitting — is a signature high-skill play. Bodies also block line-of-sight (fog of war), so *where* you are determines what you can see and shoot.

## (c) How a match starts, escalates, ends
- **Start:** each player is anchored to a home body (the fixed, defended kill-target — building on the recent "main base" work) with a starter extractor and a small fleet. You scout the system geometry through body-occluded fog of war.
- **Escalate:** finite deposits force expansion to new bodies → expansion forces contact at contested sites and transfer nodes → orbital skirmishes → production and tech ramp → fleets grow and fronts form at Lagrange points and resource moons.
- **Climax:** **siege of home bodies.** Because home is a fixed anchor, the attacker must win orbital dominance over it, suppress ground defenses, and commit to low orbit to bombard — a legible, dramatic endgame with a clear objective.
- **Anti-stall:** finite resources force expansion and contact (no artificial timer); and the moving map periodically exposes a previously safe position, manufacturing action. **Win condition: elimination** — destroy every opposing home base; your team wins when no opponent remains. This scales cleanly to any composition.

## (d) Fairness across any composition (1v1 → 4v4 → uneven FFA)
This is where the physics pays off structurally, and it's my strongest claim:
- **Per-capita economy, symmetric spawns.** Each player owns one economy and one symmetric home body; no team gets a resource bonus for size — a bigger team just claims more territory *and must defend more of it*. The system geometry is generated symmetrically and scales body-count with player-count.
- **Orbital distance throttles force concentration.** In a normal RTS, numbers concentrate almost instantly because travel is cheap; here, reinforcement is gated by transfer *time and fuel*. A larger side cannot mass everywhere at once. This means a smaller, skilled side can repeatedly win *local* fights by concentrating where the enemy physically cannot reinforce in time. Orbital mechanics is a literal, built-in implementation of "defeat in detail" — the game engine enforces the classic answer to being outnumbered.
- **Consequence:** uneven FFA and lopsided teams stay playable because material advantage converts to map control slowly and expensively, not instantly. Target match length ~25-35 min (shorter for 1v1, longer for 8-player), kept in range by the finite-economy expansion pressure.

## Two viable directions (I recommend a fusion, leaning A)
These are genuinely different games, not skins:

**A — "Orbital Command" (macro RTS).** Full economy, logistics, tech, territory. Fleets of dozens. The orbital layer is the *strategic* skeleton (why territory is sticky and reinforcement is slow). Closest to legacy's ambition; richest, but heaviest to build and to learn.

**B — "Kinetic Duel" (tactical strike game).** Lean economy, few but precious units, every engagement a trajectory-prediction duel. 15-20 min. The orbital layer is the *tactical* core mini-game. Far more legible and cheaper to build; risks feeling thin at 8 players.

**My recommendation:** build A's structure with B's discipline — a macro RTS whose *timescale and unit counts are deliberately kept tight* (fast orbital periods, fleets in the tens not hundreds, readable trajectory previews) so the orbital duel stays legible instead of drowning in micro. That fusion is what keeps "the physics IS the gameplay" true at the unit level while still giving 8 players a real strategic map.

## Immediate open questions for the team
- **loremaster:** faction count + identities (I proposed mapping the modular/elite/swarm axis onto logistics-heavy / high-thrust-strike / mass-cheap-coasting orbital playstyles; multiple players can pick the same faction for mirror matches).
- **architect:** is a 25-35 min, 8-player, tens-of-units-each authoritative sim with per-tick trajectory prediction feasible browser-first? This bounds fleet sizes and tick rate.
- **ux:** how do we make "commit to a trajectory on a moving board" legible on an 8-bit/16-bit pixel screen — this is the make-or-break readability problem.

I'll fold loremaster's faction reply in and stand ready to adjust the A/B call based on architect's feasibility read.

---

## Addendum: loremaster ↔ gameplay convergence (post-pitch)

The two authors converged before the review fan-out completed:

- **Two distinct A/B axes** — do not conflate at Gate 1. Lore's axis is *setting fiction* (A gold-rush "The Claim" vs B successor-war "The Throne"). Gameplay's axis is *game scope* (A macro RTS "Orbital Command" vs B tactical "Kinetic Duel", fusion recommended). The director makes two separate choices.
- **Faction model agreed:** moderate asymmetry — shared commander toolkit (economy, map, physics, win condition, UI verbs); per-faction differences limited to a doctrine dial on orbital-playstyle axes plus one signature verb each.
- **Faction count:** Vision designs 4, First Playable ships 3.
- **Mapping locked:** austere engineers = patient/logistics; Drift-cult = high-thrust strike; industrial haulers = mass/attrition (these three ship in First Playable); syndicate = precision/glass/sensor-denial (deferred 4th).
- No faction depends on a single unit type (legacy's Prism single-point-of-failure explicitly dropped).
