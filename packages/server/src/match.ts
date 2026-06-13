import type { SerializedSimState } from '@orbital-dominion/shared';
import {
  addBody,
  applyBurn,
  BODY_KIND,
  createGameState,
  DT,
  Faction,
  findParticleIndexById,
  G,
  OWNER_PLAYER1,
  OWNER_PLAYER2,
  processAttacks,
  spawnEntity,
  spawnProjectiles,
  stepSimulation,
  TICK_RATE,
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
  onSnapshot: ((state: SerializedSimState) => void) | null;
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
    // Owner constants line up with player slots (OWNER_PLAYER1 === 1, OWNER_PLAYER2 === 2).
    if (match.state.owner[idx] !== cmd.slot) continue;
    if (match.state.unitType[idx]! >= UnitType.Projectile) continue;
    applyBurn(match.state, idx, cmd.dvx, cmd.dvy);
  }
  match.pendingCommands.length = 0;
}

export function createMatch(): Match {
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

  // Hegemony fleet near planet (r ~ 90-110 from star)
  // Monolith 1: slightly ahead of planet in orbit
  spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Monolith, x: planetR + 5, y: 3, vx: 0, vy: planetV });

  // Monolith 2: slightly behind planet
  spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Monolith, x: planetR - 5, y: -3, vx: 0, vy: planetV });

  // Prism: near planet
  spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Prism, x: planetR, y: 8, vx: 0, vy: planetV });

  // Obelisk: stable orbit slightly further out
  spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Obelisk, x: planetR + 15, y: 0, vx: 0, vy: planetV });

  // Dominion fleet — positioned close to Hegemony for immediate combat testing
  // Frame-A positioned within Monolith range (50 units)
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.FrameA, x: planetR + 40, y: 10, vx: 0, vy: planetV });

  // More Frame-A spread nearby
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.FrameA, x: planetR + 35, y: -5, vx: 0, vy: planetV });
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.FrameA, x: planetR + 20, y: 15, vx: 0, vy: planetV });
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.FrameA, x: planetR + 25, y: -10, vx: 0, vy: planetV });

  // 2 Frame-B close by
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.FrameB, x: planetR + 30, y: 5, vx: 0, vy: planetV });
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.FrameB, x: planetR + 28, y: -8, vx: 0, vy: planetV });

  // 1 Frame-E tanker further back
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.FrameE, x: planetR + 50, y: 0, vx: 0, vy: planetV });

  // Set up players
  state.players = [
    { id: 1, faction: Faction.Hegemony, minerals: 500, drift: 200, alive: true },
    { id: 2, faction: Faction.Dominion, minerals: 800, drift: 50, alive: true },
  ];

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

  return { state, paused: false, pausedBy: 0, pendingCommands: [], onSnapshot: null };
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

  // Combat systems
  updateTargeting(match.state);
  const spawns = processAttacks(match.state, DT);
  if (spawns.length > 0) {
    spawnProjectiles(match.state, spawns);
  }
  tickProjectiles(match.state, DT);

  match.state.tick++;

  if (match.onSnapshot) {
    match.onSnapshot(serializeState(match));
  }
}

export function startMatchLoop(match: Match): () => void {
  const interval = setInterval(() => {
    tickMatch(match);
  }, 1000 / TICK_RATE);
  return () => {
    clearInterval(interval);
  };
}
