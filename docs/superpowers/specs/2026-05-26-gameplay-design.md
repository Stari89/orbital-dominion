# Gameplay Design Spec

> **Status:** Core mechanics defined. Tech tree, economy pacing, AI design, and match pacing TBD.

## Game Type

Faction-based 1v1 RTS with realistic orbital mechanics. Player vs AI (networked multiplayer later).

## Match Flow

1. **Pre-match setup:** Pick faction, configure system (celestial bodies, starting positions)
2. **Game start:** Colony on a celestial body (planet, moon, asteroid). Begin mining.
3. **Build phase (continuous):** Launch orbital assets, establish relay network, scout
4. **Combat (continuous):** Contest orbital space, protect infrastructure, attack opponent
5. **Victory:** Total annihilation — destroy all enemy outposts and main colony. Player can surrender at any time.

Building and combat happen simultaneously — no discrete phases. Pause available for issuing orders.

## Physics: Orbital Mechanics

**Simulation model:** Restricted n-body.

- **Massive bodies** (star, planet, moons): Full gravitational simulation. They orbit each other realistically. Usually 2-3 bodies, up to ~10.
- **Massless objects** (all player units, projectiles): Affected by gravity from all massive bodies but exert no gravity themselves. Hundreds can exist simultaneously.
- **Lagrange points** emerge naturally from the simulation. Players can park assets at L-points for stable positioning.

**Delta-v:** Every unit has a fuel budget. Orbital maneuvers consume delta-v. No fuel = drifting on current trajectory until refueled or destroyed.

**Determinism:** The simulation is fully deterministic — given identical inputs, the output is bit-for-bit identical across runs and machines. Rules:

- No `Math.random()` in simulation code; all randomness uses a seeded PRNG carried in game state.
- Fixed iteration order over all entities (array-index order).
- No dependency on `Map`/`Set` iteration order in simulation paths.
- Floating-point operations are ordered consistently (no parallel reductions that reorder additions).
- Fixed timestep (never variable dt in simulation).

## View & UI

- **Primary view:** Orbital radar / command screen — shows the full system (all bodies, all visible units)
- **Detail view:** Selecting a unit opens a windowed close-up showing stats, module loadout, status
- **Aesthetic:** Minimalist/retro, terminal-green CRT feel, clean geometric shapes
- **Time control:** Real-time with pause for order issuing

## Fog of War & Communications

- **Full fog of war.** You see only what your sensors cover.
- **Coverage sources:** Colony radar (limited range) + relay satellites
- **LOS occlusion:** Celestial bodies block line-of-sight. A unit behind the planet is invisible without relay coverage.
- **Communications:** Units without LOS to colony (directly or via relay chain) go autonomous — they follow last orders but can't receive new ones.
- **Strategic implication:** Destroying enemy relays blinds them. Relay networks are high-value infrastructure.

## Economy

- **Two resources:**
  - **Drift** — crystallized dark energy. Powers advanced tech and high-tier modules/units.
  - **Minerals** — conventional materials. Powers basic structures, low-tier units, and outpost construction.

### Mines & Outposts

- Celestial bodies (asteroids, moons, rocky planets) have multiple **mine sites** with finite deposits.
- Each mine has a specific amount of Drift and minerals (varies by body type and biome).
- Mine locations are hidden — requires scouting to discover. Exception: starting mine is known and pre-built.
- To extract from a mine, build an **outpost** on it. One outpost per mine.
- Outpost = expensive one-time investment, then produces until the mine depletes.
- Extraction speed is upgradeable via tech tree.
- Depleted outposts still function as mini-colonies (radar, comms hub, refuel point, fallback base).

### Resource Flow

- Resources from outposts flow instantly to player's global pool — IF the outpost is in comms range (relay chain to main colony).
- Outposts out of radio contact go to "autopilot" — resources accumulate locally but are unavailable to the player until contact is re-established.
- If the main colony is destroyed, an outpost in contact becomes the new main colony.

### Expansion Pressure

- Starting mine WILL deplete. Expansion to new mines is mandatory for sustained income.
- Expanding means: scouting bodies for deposits, establishing transfer orbits to reach them, building outposts, and defending/connecting them via relay network.
- Each outpost is a strategic commitment (expensive, needs defending, needs comms link).

### Costs

- Unit and structure costs are faction-specific (Hegemony expensive, Dominion cheap, Collective varies by module composition).
- Fuel distribution costs resources (faction-specific rates).

## Tech Tree

**Research mechanic:** Costs resources (Drift and/or minerals) AND takes time. Can research unlimited items in parallel if you can afford them.

**Upgrade application (faction-specific):**

| Faction        | Upgrade Model                                                                   | Analogy                             |
| -------------- | ------------------------------------------------------------------------------- | ----------------------------------- |
| **Collective** | No upgrades to launched units. New builds use latest modules. Old units frozen. | Compile once, deploy, no patches.   |
| **Hegemony**   | Research = instant OTA update to ALL existing units                             | iOS update pushed fleet-wide        |
| **Dominion**   | New mods can be applied to existing units in the field (stacking risk)          | Hot-plugging hardware while running |

**Branching constraint:** Later-tier nodes cost exponentially more. You cannot research everything in a single match — forces specialization.

---

### Hegemony Corp Tech Tree

4 unit upgrade tracks + 1 general track. Each track has 3 tiers. All upgrades apply to existing units immediately.

**Monolith Track:**

- T1: Reinforced Hull — +30% HP
- T2: Integrated PD — gains point defense capability
- T3: Overcharge Protocol — can temporarily double fire rate (drains energy 3x faster while active)

**Prism Track:**

- T1: Extended Beam — +50% recharge range
- T2: Split Beam — can recharge 2 units simultaneously (at reduced rate each)
- T3: Weaponized Prism — damage beam mode deals 2x damage

**Obelisk Track:**

- T1: Deep Scan — +50% sensor range
- T2: Hardened Comms — relay signal can't be jammed
- T3: Targeting Uplink — all friendly units in Obelisk range gain +20% accuracy

**Lance Track:**

- T1: Rapid Cycling — cooldown reduced by 30%
- T2: Piercing Shot — ignores energy bubble shields
- T3: Orbital Cannon — can target enemy colony directly from extreme range

**General Track:**

- T1: Efficient Cells — all units gain +20% energy capacity
- T2: Regenerative Shielding — shields passively regen 1% energy/sec
- T3: Unity Protocol — all units within Obelisk range share energy pools

---

### Collective Tech Tree

Web/graph structure. Organized into module families. Cross-links between families unlock powerful combo modules. Prerequisites can come from multiple paths.

**Propulsion family:**

- Chemical Rockets (starter) → High-Thrust Motors → Cluster Engines
- Ion Drives (starter) → Hall Thrusters → Magnetoplasma Drive
- Cross-link: High-Thrust Motors + Ion Drives → Hybrid Propulsion (switchable high/low thrust mode)

**Weapons family:**

- Light Cannon (starter) → Rotary Cannon → Mass Driver (railgun, extreme velocity-damage)
- Flak Battery (starter) → Proximity Mines → Minefield Deployer
- Missile Rack → Guided Missiles → Swarm Missiles (many small, overwhelm PD)
- Cross-link: Rotary Cannon + Flak Battery → Point Defense Array

**Defense family:**

- Light Shield (starter, -15% dmg) → Medium Shield (-25%) → Heavy Shield (-35%)
- Armor Plating (flat HP) → Reactive Armor (extra vs kinetic) → Composite Hull (HP + reduction)
- Cross-link: Heavy Shield + Composite Hull → Fortress Module (massive HP/reduction, very heavy)

**Comms/Sensor family:**

- Basic Antenna (starter) → Relay Array (longer range) → Network Hub (extends comms to all nearby)
- Short Sensor (starter) → Deep Radar → Stealth Detector
- Cross-link: Relay Array + Deep Radar → AWACS Module (massive sensor + target sharing)

**Utility family:**

- Fuel Port (starter) → Fast Transfer (quicker refueling) → Fuel Synthesis (generates fuel, heavy)
- Repair Drone → Repair Swarm → Nanite Cloud (area repair)
- Cross-link: Fast Transfer + Repair Swarm → Logistics Hub (refuel + repair simultaneously)

---

### Dominion Tech Tree

Shallow and wide. Organized into mod groups (compatibility families). Researching within a group makes other mods in that group cheaper. Each group has a gateway research to unlock.

**Speed Group** (gateway: Thruster Fundamentals)

- Turbo Thruster — 2x speed, engine blowout risk
- Afterburner — 3x speed burst (5 sec), massive fuel drain + overheat
- Lightweight Frame — -30% mass, -20% HP
- Drift Stabilizer — improved turning, minor fuel efficiency, low risk

**Firepower Group** (gateway: Weapons Calibration)

- Overcharged Cannon — 3x kinetic damage, heat → explosion risk
- Rapid Fire — 2x fire rate, -40% accuracy
- Heavy Warhead — 2x missile damage, -30% missile speed
- Targeting Computer — +50% accuracy, small chance of locking friendlies

**Durability Group** (gateway: Hull Reinforcement)

- Doubled Hull — 2x HP, +50% mass
- Self-Repair — slow HP regen, repair failure chance
- Ablative Coating — first 3 hits deal 0 damage, then gone
- Emergency Vent — below 25% HP, jettisons mods to flee faster

**Fuel Group** (gateway: Fuel Systems)

- Doubled Fuel Tank — 2x delta-v, leak chance
- Fuel Injector — 50% more efficient burns, catastrophic failure risk
- Reserve Tank — hidden secondary tank when primary empty
- Tanker Upgrade — Frame-E refuels 2x faster, half capacity

**Wildcard Group** (gateway: Experimental Tech)

- RGB Cooling — reduces malfunction chance of all mods by 30%
- Overclocked Overclock — +50% all mod effects, 2x malfunction rate
- Dead Man's Switch — massive area damage on destruction
- Stealth Plating — invisible until firing, -25% HP

**Chassis Research** (base upgrades to frames):

- Frame-A+: HP and speed buff
- Frame-B+: HP buff, one free mod slot (no malfunction)
- Frame-C+: Gains a basic weapon mount
- Frame-D+: Missiles gain partial guidance
- Frame-E+: Light armor and speed buff

## Factions

### The Collective (Linux Archetype)

**Identity:** Fully modular. No preset unit types. Build spacecraft from individual modules.

**Unit construction:**

- Free-form composition — no hull/chassis requirement
- Total mass of modules determines physics behavior (thrust-to-weight, etc.)
- Any combination is valid. A fuel tank + engine = valid (it's a booster). A single sensor module = valid (it's a probe).
- Player can save designs as reusable templates, or modify before each launch

**Module categories (examples, not exhaustive):**

- Propulsion: rocket motor, ion drive, RCS thrusters
- Weapons: kinetic cannon, flak battery, point defense turret
- Defense: shield module (damage reduction %, stackable with diminishing returns)
- Fuel: fuel tank (various sizes)
- Comms: relay antenna, sensor array
- Utility: fuel transfer port, repair drone bay

**Refueling:**

- Module-based: unit must have "fuel transfer port" module to give/receive fuel
- Short range (near-contact)
- Units with fuel transfer port get instant full refuel when very close to colony base
- Strategy: bucket-brigade relay chains from base to front lines

**Shields:**

- Shield module = flat damage reduction percentage
- Stackable with diminishing returns (exact curve TBD during balancing)
- Always active, no recharging needed

**Weapons:** Primarily kinetic (gravity-affected projectiles, velocity-dependent damage). Some missile options available.

**Targeting AI default:** Swarm focus — nearby units converge fire on the same target.

---

### Hegemony Corp (Mac Archetype)

**Identity:** 4 fixed premium units. No customization. Elegant, expensive, integrated.

**Units:**

| Unit         | Role             | Description                                                                                                                               |
| ------------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Monolith** | Capital combat   | All-rounder. High energy pool. Does everything well, nothing spectacularly. The backbone.                                                 |
| **Prism**    | Energy support   | Dual-mode: fires energy beam at enemies (damage) OR at friendlies (recharge). The single most critical unit — without Prisms, fleet dies. |
| **Obelisk**  | Sensor/comms     | Deployed into stable orbit. Massively extends radar + relay coverage. Immobile after deployment. No weapons.                              |
| **Lance**    | Precision strike | Single devastating long-range shot. Very long cooldown. Fragile. Must be protected.                                                       |

**Energy system (unified resource per unit):**

- Each unit has ONE energy pool that serves as:
  - Fuel (delta-v for maneuvers)
  - Shield (absorbs all damage until depleted, then pops — unit takes hull damage)
  - Ammo (energy weapons drain from the same pool)
- **Implication:** Firing weakens shields AND reduces mobility. Every action has triple cost.
- **Recharge:** ONLY via Prism beam (long range, LOS required, one unit at a time, slow recharge rate)

**Refueling:** Same as shields — energy is recharged by Prism.

**Shields:**

- All-or-nothing bubble (blocks all damage while energy remains)
- Pops when energy hits zero — hull is now exposed
- Only recharges via Prism beam

**Weapons:** Primarily energy (hitscan, drains energy pool). The Lance may be an exception (kinetic railgun slug — one-shot, no energy cost, just long cooldown).

**Targeting AI default:** Focus highest-value target.

---

### The Dominion (PC Archetype)

**Identity:** 5 generic chassis + stackable overclock mods. Cheap, numerous, risky.

**Chassis types:**

| Chassis     | Base Role      | Key Trait                                                 |
| ----------- | -------------- | --------------------------------------------------------- |
| **Frame-A** | Light fighter  | Fast, low HP, low damage                                  |
| **Frame-B** | Heavy platform | Slow, high HP, moderate damage                            |
| **Frame-C** | Utility        | Medium speed, no weapons, large mod capacity              |
| **Frame-D** | Launcher       | Fires unguided/guided munitions. Minimal maneuverability. |
| **Frame-E** | Tanker         | Carries fuel. Docks with others to refuel. Slowest.       |

**Overclock mods:**

- Each mod boosts one stat dramatically but introduces a malfunction chance or tradeoff
- Stack limit: more mods = higher compound malfunction rate
- Examples:
  - Turbo Thruster — 2x speed, engine blowout risk
  - Overcharged Cannon — 3x damage, heat buildup → explosion risk
  - Doubled Fuel Tank — 2x delta-v, fuel leak chance
  - RGB Cooling — reduces malfunction chance of other mods
  - Self-Repair — slow HP regen, chance of repair failure (loses HP instead)

**Refueling:**

- Dedicated tankers (Frame-E) dock with units to refuel
- Short-to-medium range docking
- Medium refuel speed
- Can also return to base
- Compensation: Dominion units have the LARGEST fuel tanks of any faction

**Shields:** None. High raw HP + self-repair overclock mod (risky).

**Weapons:** Primarily missiles (guided, gravity-affected, limited fuel for corrections, interceptable by PD). Some chassis have basic kinetic secondary.

**Targeting AI default:** Nearest target (chaotic spray, overwhelming in aggregate).

---

## Combat Mechanics

### Weapon Types

| Type        | Travel                                              | Damage Model                          | Cost                                     | Counter                                |
| ----------- | --------------------------------------------------- | ------------------------------------- | ---------------------------------------- | -------------------------------------- |
| **Kinetic** | Ballistic (gravity-affected, must lead target)      | Scales with relative closing velocity | Free (unlimited ammo)                    | Maneuver to reduce closing speed       |
| **Energy**  | Hitscan (instant, LOS required)                     | Fixed damage                          | Drains energy (Hegemony) or module power | Break LOS (get behind a body)          |
| **Missile** | Guided (own thrust, gravity-affected, limited fuel) | High fixed damage                     | Resource cost per missile                | Point defense, outmaneuver fuel budget |

### Point Defense

- All factions can have PD capability
- Collective: PD module (attach to any ship)
- Hegemony: Built into certain units (Monolith has integrated PD)
- Dominion: PD overclock mod on any frame
- PD auto-targets incoming missiles within short range

### Damage Model

- Simple HP pool. Damage reduces HP, 0 HP = destroyed.
- Kinetic damage multiplied by relative closing velocity (faster approach = more damage)
- Energy damage is fixed regardless of velocity
- Missile damage is high fixed value on impact

### Targeting

- Auto-target with faction-specific AI defaults (see each faction section)
- Player can override with priority rules: focus weakest / nearest / highest threat / specific unit
- Per-unit or fleet-wide priority setting

### Colony Attack (Destruction Victory)

- Transfer fleet to orbit around enemy body
- Colony has ground-based defenses (AA guns, missile batteries) that engage units in low orbit
- Units in low orbit can bombard the colony
- Colony has its own HP pool — reduce to zero for destruction victory

## Refueling Summary

| Faction        | Tank Size             | Refuel Range            | Speed                  | Method                                |
| -------------- | --------------------- | ----------------------- | ---------------------- | ------------------------------------- |
| **Hegemony**   | Tiny (unified energy) | Long (Prism beam)       | Slow, 1 unit at a time | Base → Prism → Unit                   |
| **Collective** | Small                 | Very short (contact)    | Instant at base        | Base → fuel-port unit → chain → front |
| **Dominion**   | Large                 | Medium (tanker docking) | Medium                 | Base → Frame-E tanker → fleet         |

## Defense Summary

| Faction        | Mechanism                                                 | Recharge                |
| -------------- | --------------------------------------------------------- | ----------------------- |
| **Hegemony**   | Energy bubble (all-or-nothing, shared with fuel+ammo)     | Prism beam only         |
| **Collective** | Damage reduction modules (stackable, diminishing returns) | Passive (always active) |
| **Dominion**   | No shields. High HP + self-repair overclock mod (risky)   | Self-repair mod         |

## AI Opponent

### Architecture

Two-layer hybrid (inspired by StarCraft 2):

**Strategic layer (goal-oriented):**

- Sets macro goals: expand, research, attack, defend, harass
- Adapts goals based on scouting info (only what it can legitimately see — plays by same fog of war rules)
- Difficulty controls prioritization quality and planning depth

**Tactical layer (behavior trees):**

- Controls individual units: engagement, retreat, maneuvering, fuel management
- Difficulty controls reaction speed and micro quality

### Adaptation

- Tracks player investments (heavy PD → AI shifts away from missiles)
- Identifies weak points in player's relay coverage → targets gaps
- Adjusts aggression level based on relative fleet strength
- No cheating: AI uses only information available through its own sensor coverage

### Difficulty Levels (3)

| Level      | Strategic Planning                       | Reaction Speed | Early Game                                     | Adaptation                        |
| ---------- | ---------------------------------------- | -------------- | ---------------------------------------------- | --------------------------------- |
| **Easy**   | Short-term, sometimes suboptimal choices | Slow           | Passive, gives player breathing room           | Slow to adapt                     |
| **Medium** | Competent, mirrors player pace           | Moderate       | Responds proportionally to player's aggression | Adapts within 1-2 waves           |
| **Hard**   | Optimal prioritization, plans ahead      | Fast           | Immediate pressure, early scouting/harassment  | Adapts quickly, exploits openings |

### Faction Tendencies

AI has faction-influenced preferences but adapts away from them when countered:

- **Collective AI:** Prefers swarming, distributed attacks, relay disruption
- **Hegemony AI:** Prefers precise strikes on high-value targets, turtling behind Obelisk coverage
- **Dominion AI:** Prefers overwhelming rushes, expendable probes, quantity over quality

### Information

- AI telegraphs nothing beyond visible unit movements
- No announcements, no hints — pure information warfare
- Player must scout to know what AI is doing

## Match Pacing

**Target match duration:** 45-60 minutes. Front-loaded buildup, fast resolution once combat begins.

### Phases

| Phase     | Duration   | Focus                                                                  | Transition trigger                       |
| --------- | ---------- | ---------------------------------------------------------------------- | ---------------------------------------- |
| **Early** | ~20 min    | Scouting, economy, relay networks, research. No combat.                | First fleet contact                      |
| **Mid**   | ~15 min    | Fleet clashes, relay warfare, contested mine sites, tech advantages.   | One side gains fleet superiority         |
| **Late**  | ~10-15 min | Siege. Grind through orbital + colony defenses. Outcome usually clear. | Colony destroyed / victory condition met |

### Anti-Stall

No artificial timer. Finite mine deposits → forces expansion → forces contact → forces combat. The economy design inherently prevents turtling.

### Pacing Feel

Long strategic buildup with meaningful scouting/expansion decisions, then accelerating conflict once fleets meet. Endgame siege is inevitable and relatively quick once the tipping point is reached.

## Biomes

Each celestial body has a biome type that affects resource distribution, colony defenses, and orbital conditions.

### Rocky Planets

| Biome        | Resource Bias            | Colony Defense Effect                           | Orbital Effect                                       |
| ------------ | ------------------------ | ----------------------------------------------- | ---------------------------------------------------- |
| **Volcanic** | High minerals, low Drift | Lava vents power turrets (stronger defenses)    | Ash clouds in low orbit — reduced sensor range       |
| **Tundra**   | Balanced                 | Standard defenses                               | Clear orbits — no penalties                          |
| **Jungle**   | High Drift, low minerals | Overgrowth weakens base sensors                 | Dense atmosphere — energy weapons -20% in low orbit  |
| **Desert**   | Low per-site, many sites | Solar-powered defenses (high fire rate)         | No atmosphere — clean orbits, kinetic more effective |
| **Ocean**    | Moderate both            | Aquatic base — -25% incoming bombardment damage | Periodic storms disrupt low-orbit comms              |

### Moons

| Biome              | Resource Bias                                   | Colony Defense Effect                                | Orbital Effect                                            |
| ------------------ | ----------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------- |
| **Cratered**       | High minerals (exposed veins)                   | Underground bunkers — colony -50% bombardment damage | Low gravity — less delta-v for orbit changes near surface |
| **Tidally Locked** | Split: Drift on hot side, minerals on cold side | Strong on one hemisphere, weak on the other          | Permanent shadow on dark side — stealth zone              |
| **Icy**            | High Drift (frozen under surface)               | Weak ground defenses (unstable surface)              | Ice geysers — minor random debris hazard in low orbit     |

### Asteroids

| Biome              | Resource Bias                     | Colony Defense Effect           | Orbital Effect                                            |
| ------------------ | --------------------------------- | ------------------------------- | --------------------------------------------------------- |
| **Metallic**       | Very high minerals, zero Drift    | Minimal defenses (tiny surface) | Negligible gravity — units hover freely, easy to approach |
| **Carbonaceous**   | Moderate Drift, low minerals      | No meaningful defenses          | Microgravity — fuel-cheap maneuvers, easy to attack       |
| **Captured Comet** | Moderate both, depletes very fast | No defenses                     | Outgassing trail — partial concealment in one direction   |

## Still To Be Designed

- [x] Tech tree structure (branches, unlocks, progression per faction)
- [x] Economy pacing (mining rates, unit costs, resource scaling over time)
- [x] AI opponent behavior (difficulty levels, faction-specific AI strategies)
- [x] Match pacing (early/mid/late game phases, expected match duration)
- [x] Victory condition details (total annihilation + surrender)
- [ ] Specific module stats and balance numbers
- [x] Biome effects on gameplay
- [x] Colony ground defense details (types, upgradeable?)

## Colony & Outpost Infrastructure

Ground-based systems follow faction identity. Each outpost has **defenses** and **communications**.

### Hegemony Corp

- **Defenses:** Fixed package per outpost (AA laser battery + shield projector). Upgraded via tech tree — updates apply to ALL outposts instantly (OTA).
- **Comms:** Integrated suite in every outpost (radar + relay). Same tier across all bases. Clean and uniform.
- **Philosophy:** Every base is equally defended/connected at your current upgrade tier. No per-base decisions.

### The Collective

- **Defenses:** Modular — choose which modules to install at each outpost (missile turret, flak cannon, sensor array, shield module). Each outpost can have a unique loadout. Must be individually built and paid for.
- **Comms:** Separate module installs — choose antenna size (range vs cost), radar sensitivity, jammer capability. An outpost can be a pure relay node, a radar station, or a comms-silent stealth outpost.
- **Philosophy:** Maximum flexibility, maximum management overhead.

### The Dominion

- **Defenses:** Standard turret package (cheap, basic) included with every outpost. Can apply overclock mods (higher fire rate + malfunction, bigger blast + overheat, etc.). Each outpost can be differently modded.
- **Comms:** Basic comms included in standard package. Can be overclocked for extended range (signal instability risk) or modded with jammers (disrupts own sensors too, sometimes).
- **Philosophy:** Cheap baseline, gamble for more.
