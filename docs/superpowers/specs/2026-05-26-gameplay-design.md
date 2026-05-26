# Gameplay Design Spec

> **Status:** Core mechanics defined. Tech tree, economy pacing, AI design, and match pacing TBD.

## Game Type

Faction-based 1v1 RTS with realistic orbital mechanics. Player vs AI (networked multiplayer later).

## Match Flow

1. **Pre-match setup:** Pick faction, configure system (celestial bodies, starting positions), set victory condition (destruction / economic / territorial)
2. **Game start:** Colony on a celestial body (planet, moon, asteroid). Begin mining.
3. **Build phase (continuous):** Launch orbital assets, establish relay network, scout
4. **Combat (continuous):** Contest orbital space, protect infrastructure, attack opponent
5. **Victory:** Achieve selected win condition

Building and combat happen simultaneously — no discrete phases. Pause available for issuing orders.

## Physics: Orbital Mechanics

**Simulation model:** Restricted n-body.

- **Massive bodies** (star, planet, moons): Full gravitational simulation. They orbit each other realistically. Usually 2-3 bodies, up to ~10.
- **Massless objects** (all player units, projectiles): Affected by gravity from all massive bodies but exert no gravity themselves. Hundreds can exist simultaneously.
- **Lagrange points** emerge naturally from the simulation. Players can park assets at L-points for stable positioning.

**Delta-v:** Every unit has a fuel budget. Orbital maneuvers consume delta-v. No fuel = drifting on current trajectory until refueled or destroyed.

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
  - **Drift** — crystallized dark energy. Powers advanced tech. Mined from colony body.
  - **Minerals** — conventional materials. Powers basic structures and units. Mined from colony body.
- **Ground base:** Abstracted. No spatial management on the surface. Colony generates resources and serves as comms/radar hub.
- **Fuel distribution** costs resources (faction-specific, see below).

## Tech Tree

**Structure:** Branching per faction. Cannot unlock everything in one match — forces specialization.

**Details TBD.** To be designed in a follow-up session.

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

| Unit | Role | Description |
|------|------|-------------|
| **Monolith** | Capital combat | All-rounder. High energy pool. Does everything well, nothing spectacularly. The backbone. |
| **Prism** | Energy support | Dual-mode: fires energy beam at enemies (damage) OR at friendlies (recharge). The single most critical unit — without Prisms, fleet dies. |
| **Obelisk** | Sensor/comms | Deployed into stable orbit. Massively extends radar + relay coverage. Immobile after deployment. No weapons. |
| **Lance** | Precision strike | Single devastating long-range shot. Very long cooldown. Fragile. Must be protected. |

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

| Chassis | Base Role | Key Trait |
|---------|-----------|-----------|
| **Frame-A** | Light fighter | Fast, low HP, low damage |
| **Frame-B** | Heavy platform | Slow, high HP, moderate damage |
| **Frame-C** | Utility | Medium speed, no weapons, large mod capacity |
| **Frame-D** | Launcher | Fires unguided/guided munitions. Minimal maneuverability. |
| **Frame-E** | Tanker | Carries fuel. Docks with others to refuel. Slowest. |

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

| Type | Travel | Damage Model | Cost | Counter |
|------|--------|-------------|------|---------|
| **Kinetic** | Ballistic (gravity-affected, must lead target) | Scales with relative closing velocity | Free (unlimited ammo) | Maneuver to reduce closing speed |
| **Energy** | Hitscan (instant, LOS required) | Fixed damage | Drains energy (Hegemony) or module power | Break LOS (get behind a body) |
| **Missile** | Guided (own thrust, gravity-affected, limited fuel) | High fixed damage | Resource cost per missile | Point defense, outmaneuver fuel budget |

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

| Faction | Tank Size | Refuel Range | Speed | Method |
|---------|-----------|-------------|-------|--------|
| **Hegemony** | Tiny (unified energy) | Long (Prism beam) | Slow, 1 unit at a time | Base → Prism → Unit |
| **Collective** | Small | Very short (contact) | Instant at base | Base → fuel-port unit → chain → front |
| **Dominion** | Large | Medium (tanker docking) | Medium | Base → Frame-E tanker → fleet |

## Defense Summary

| Faction | Mechanism | Recharge |
|---------|-----------|----------|
| **Hegemony** | Energy bubble (all-or-nothing, shared with fuel+ammo) | Prism beam only |
| **Collective** | Damage reduction modules (stackable, diminishing returns) | Passive (always active) |
| **Dominion** | No shields. High HP + self-repair overclock mod (risky) | Self-repair mod |

## Still To Be Designed

- [ ] Tech tree structure (branches, unlocks, progression per faction)
- [ ] Economy pacing (mining rates, unit costs, resource scaling over time)
- [ ] AI opponent behavior (difficulty levels, faction-specific AI strategies)
- [ ] Match pacing (early/mid/late game phases, expected match duration)
- [ ] Victory condition details (economic and territorial win conditions)
- [ ] Specific module stats and balance numbers
- [ ] Biome effects on gameplay
- [ ] Colony ground defense details (types, upgradeable?)
