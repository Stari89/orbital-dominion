import type { FactionChoice, SerializedSimState } from '@orbital-dominion/shared';
import {
  addBody,
  applyAnchors,
  applyBurn,
  BODY_KIND,
  createGameState,
  DT,
  Faction,
  findParticleIndexById,
  G,
  processAttacks,
  spawnBase,
  spawnProjectiles,
  stepSimulation,
  tickProjectiles,
  UnitType,
  updateTargeting,
} from '@orbital-dominion/shared';

type MatchState = ReturnType<typeof createGameState>;

/** A queued burn command awaiting validation + application at tick time. */
export interface PendingBurn {
  entityId: number;
  dvx: number;
  dvy: number;
  /** Player slot that issued the command (1 or 2; spectators are filtered at the socket). */
  slot: number;
}

export interface Match {
  state: MatchState;
  paused: boolean;
  /** Slot that paused (1/2); 0 = not paused, or ownership released after the pauser disconnected. */
  pausedBy: number;
  pendingCommands: PendingBurn[];
}

/** One player's launch configuration for a match. */
export interface RosterEntry {
  ownerId: number;
  faction: Faction;
  minerals?: number;
  drift?: number;
}

/** Default 1v1 roster — reproduces the original hardcoded Hegemony vs Dominion setup. */
export const DEFAULT_ROSTER: readonly RosterEntry[] = [
  { ownerId: 1, faction: Faction.Hegemony, minerals: 500, drift: 200 },
  { ownerId: 2, faction: Faction.Dominion, minerals: 800, drift: 50 },
];

/** Factions a player may pick (the Collective uses modular ships — not yet selectable). */
export const SELECTABLE_FACTIONS: readonly Faction[] = [Faction.Hegemony, Faction.Dominion];

/** Resolve a faction choice; "random" picks from the selectable set via rng. */
export function resolveFaction(choice: FactionChoice, rng: () => number = Math.random): Faction {
  if (choice === 'random') {
    const idx = Math.min(SELECTABLE_FACTIONS.length - 1, Math.floor(rng() * SELECTABLE_FACTIONS.length));
    return SELECTABLE_FACTIONS[idx]!;
  }
  return choice as Faction;
}

/**
 * Validate and apply all queued burns, then clear the queue. Resolution
 * happens at tick time (not enqueue time) so a despawn between enqueue and
 * tick cannot redirect a command to a reused particle slot.
 */
export function applyPendingBurns(match: Match): void {
  for (const cmd of match.pendingCommands) {
    const idx = findParticleIndexById(match.state.sim, cmd.entityId);
    if (idx === -1) continue;
    // Player slots are 1-based owner ids; cmd.slot carries the issuing player's ownerId.
    if (match.state.owner[idx] !== cmd.slot) continue;
    if (match.state.unitType[idx]! >= UnitType.Projectile) continue;
    if (match.state.anchorBody[idx]! >= 0) continue; // anchored units (bases) can't maneuver
    applyBurn(match.state, idx, cmd.dvx, cmd.dvy);
  }
  match.pendingCommands.length = 0;
}

export function createMatch(roster: readonly RosterEntry[] = DEFAULT_ROSTER): Match {
  const state = createGameState({ maxBodies: 18, maxParticles: 200 });

  const STAR_MASS = 3_900_000;
  const PLANET_MASS = 66_600;
  addBody(state.sim, { id: 0, mass: STAR_MASS, x: 0, y: 0, vx: 0, vy: 0, radius: 90, kind: BODY_KIND.Star });

  const planetR = 900;
  const planetV = Math.sqrt((G * STAR_MASS) / planetR);
  addBody(state.sim, {
    id: 1,
    mass: PLANET_MASS,
    x: planetR,
    y: 0,
    vx: 0,
    vy: planetV,
    radius: 18,
    kind: BODY_KIND.Planet,
  });

  const moonR = 70;
  const moonV = Math.sqrt((G * PLANET_MASS) / moonR);
  addBody(state.sim, {
    id: 2,
    mass: 50,
    x: planetR + moonR,
    y: 0,
    vx: 0,
    vy: planetV + moonV,
    radius: 6.25,
    kind: BODY_KIND.Moon,
  });

  // --- Inner rocky world (desert), fast ---
  const desertR = 450;
  addBody(state.sim, {
    id: 3,
    mass: 500,
    x: desertR,
    y: 0,
    vx: 0,
    vy: Math.sqrt((G * STAR_MASS) / desertR),
    radius: 11,
    kind: BODY_KIND.Desert,
  });

  // --- Gas giant (heaviest planet), far out, with 4 moons ---
  const GAS_GIANT_MASS = 150_000;
  const ggR = 2400;
  const ggV = Math.sqrt((G * STAR_MASS) / ggR);
  addBody(state.sim, {
    id: 4,
    mass: GAS_GIANT_MASS,
    x: ggR,
    y: 0,
    vx: 0,
    vy: ggV,
    radius: 42,
    kind: BODY_KIND.GasGiant,
  });
  const ggMoonDist = [65, 125, 185, 245];
  ggMoonDist.forEach((md, i) => {
    const ang = (i * Math.PI) / 2; // stagger at 0/90/180/270 deg around the giant
    const mv = Math.sqrt((G * GAS_GIANT_MASS) / md);
    addBody(state.sim, {
      id: 5 + i,
      mass: 40,
      x: ggR + md * Math.cos(ang),
      y: md * Math.sin(ang),
      vx: -Math.sin(ang) * mv,
      vy: ggV + Math.cos(ang) * mv,
      radius: 5,
      kind: BODY_KIND.Moon,
    });
  });

  // --- Cold outer world (icy), slow ---
  const icyR = 3800;
  addBody(state.sim, {
    id: 9,
    mass: 500,
    x: icyR,
    y: 0,
    vx: 0,
    vy: Math.sqrt((G * STAR_MASS) / icyR),
    radius: 10,
    kind: BODY_KIND.Ice,
  });

  // --- 3 comets on eccentric orbits (placed at aphelion, vis-viva tangential velocity, CCW) ---
  // Aphelia kept below ~1800 so the comets stay inside the gas giant's orbital
  // danger zone (ggR 2400 ± Hill ~560 → ~1840-2960); otherwise the giant
  // slingshots them onto escape trajectories within a few minutes of play.
  const comets = [
    { id: 10, peri: 200, aph: 1700, deg: 30 },
    { id: 11, peri: 250, aph: 1500, deg: 160 },
    { id: 12, peri: 150, aph: 1750, deg: 255 },
  ];
  for (const cm of comets) {
    const aSemi = (cm.peri + cm.aph) / 2;
    const vAph = Math.sqrt(G * STAR_MASS * (2 / cm.aph - 1 / aSemi));
    const th = (cm.deg * Math.PI) / 180;
    addBody(state.sim, {
      id: cm.id,
      mass: 1,
      x: cm.aph * Math.cos(th),
      y: cm.aph * Math.sin(th),
      vx: -Math.sin(th) * vAph,
      vy: Math.cos(th) * vAph,
      radius: 2.5,
      kind: BODY_KIND.Ice,
    });
  }

  // Each player starts with a single main base anchored to a body it can host:
  // player 1 on the planet (Varek-7, body index 1), player 2 on the moon
  // (Kael, body index 2). Both are valid placeable kinds and sit near each other.
  const BASE_BODY_INDEX = [1, 2];
  for (const entry of roster) {
    const bodyIndex = BASE_BODY_INDEX[entry.ownerId - 1];
    if (bodyIndex === undefined) throw new Error(`createMatch: no base body for ownerId ${entry.ownerId}`);
    spawnBase(state, { ownerId: entry.ownerId, bodyIndex });
  }

  state.players = roster.map((entry) => ({
    id: entry.ownerId,
    faction: entry.faction,
    minerals: entry.minerals ?? 500,
    drift: entry.drift ?? 100,
    alive: true,
  }));

  // Pin the system: cancel the net momentum of the massive bodies so the
  // barycenter stays put. Without this the star/planet/moon have non-zero
  // total momentum and the whole system slowly drifts off-screen. Shift the
  // (massless) units by the same velocity so they keep co-moving with the planet.
  const { bodies, particles } = state.sim;
  let momX = 0;
  let momY = 0;
  let totalMass = 0;
  for (let i = 0; i < bodies.count; i++) {
    momX += bodies.mass[i]! * bodies.vx[i]!;
    momY += bodies.mass[i]! * bodies.vy[i]!;
    totalMass += bodies.mass[i]!;
  }
  const vcx = momX / totalMass;
  const vcy = momY / totalMass;
  for (let i = 0; i < bodies.count; i++) {
    bodies.vx[i] = bodies.vx[i]! - vcx;
    bodies.vy[i] = bodies.vy[i]! - vcy;
  }
  for (let i = 0; i < particles.count; i++) {
    particles.vx[i] = particles.vx[i]! - vcx;
    particles.vy[i] = particles.vy[i]! - vcy;
  }

  return { state, paused: false, pausedBy: 0, pendingCommands: [] };
}

export function serializeState(match: Match): SerializedSimState {
  const { state } = match;
  const sim = state.sim;
  const particleCount = sim.particles.count;

  return {
    bodies: {
      count: sim.bodies.count,
      id: Array.from(sim.bodies.id.subarray(0, sim.bodies.count)),
      mass: Array.from(sim.bodies.mass.subarray(0, sim.bodies.count)),
      x: Array.from(sim.bodies.x.subarray(0, sim.bodies.count)),
      y: Array.from(sim.bodies.y.subarray(0, sim.bodies.count)),
      vx: Array.from(sim.bodies.vx.subarray(0, sim.bodies.count)),
      vy: Array.from(sim.bodies.vy.subarray(0, sim.bodies.count)),
      radius: Array.from(sim.bodies.radius.subarray(0, sim.bodies.count)),
      kind: Array.from(sim.bodies.kind.subarray(0, sim.bodies.count)),
    },
    particles: {
      count: particleCount,
      maxCount: sim.particles.maxCount,
      id: Array.from(sim.particles.id.subarray(0, particleCount)),
      x: Array.from(sim.particles.x.subarray(0, particleCount)),
      y: Array.from(sim.particles.y.subarray(0, particleCount)),
      vx: Array.from(sim.particles.vx.subarray(0, particleCount)),
      vy: Array.from(sim.particles.vy.subarray(0, particleCount)),
      fuel: Array.from(sim.particles.fuel.subarray(0, particleCount)),
      maxFuel: Array.from(sim.particles.maxFuel.subarray(0, particleCount)),
      active: Array.from(sim.particles.active.subarray(0, particleCount)),
    },
    owner: Array.from(state.owner.subarray(0, particleCount)),
    unitType: Array.from(state.unitType.subarray(0, particleCount)),
    hp: Array.from(state.hp.subarray(0, particleCount)),
    maxHp: Array.from(state.maxHp.subarray(0, particleCount)),
    energy: Array.from(state.energy.subarray(0, particleCount)),
    maxEnergy: Array.from(state.maxEnergy.subarray(0, particleCount)),
    target: Array.from(state.target.subarray(0, particleCount)),
    cooldown: Array.from(state.cooldown.subarray(0, particleCount)),
    weaponType: Array.from(state.weaponType.subarray(0, particleCount)),
    projectileSource: Array.from(state.projectileSource.subarray(0, particleCount)),
    projectileDamage: Array.from(state.projectileDamage.subarray(0, particleCount)),
    projectileLifetime: Array.from(state.projectileLifetime.subarray(0, particleCount)),
    projectileTarget: Array.from(state.projectileTarget.subarray(0, particleCount)),
    anchorBody: Array.from(state.anchorBody.subarray(0, particleCount)),
    anchorDx: Array.from(state.anchorDx.subarray(0, particleCount)),
    anchorDy: Array.from(state.anchorDy.subarray(0, particleCount)),
    time: sim.time,
    tick: state.tick,
    players: state.players.map((player) => ({
      id: player.id,
      faction: player.faction,
      minerals: player.minerals,
      drift: player.drift,
      alive: player.alive,
    })),
  };
}

export function tickMatch(match: Match): void {
  if (match.paused) return;

  applyPendingBurns(match);

  stepSimulation(match.state.sim, DT);
  applyAnchors(match.state);

  // Combat systems
  updateTargeting(match.state);
  const spawns = processAttacks(match.state, DT);
  if (spawns.length > 0) {
    spawnProjectiles(match.state, spawns);
  }
  tickProjectiles(match.state, DT);

  match.state.tick++;
}
