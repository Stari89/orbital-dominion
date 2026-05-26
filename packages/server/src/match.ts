import {
  createSimState, addBody, addParticle, stepSimulation,
  applyThrust, G, DT, TICK_RATE,
} from '@the-game/shared';
import type { SimState, ThrustCommand } from '@the-game/shared';
import type { SerializedSimState } from './network/protocol';

export interface Match {
  sim: SimState;
  tick: number;
  paused: boolean;
  pendingCommands: ThrustCommand[];
  onSnapshot: ((state: SerializedSimState) => void) | null;
}

export function createMatch(): Match {
  const sim = createSimState({ maxBodies: 10, maxParticles: 200 });

  // Demo scenario
  addBody(sim, { id: 0, mass: 50000, x: 0, y: 0, vx: 0, vy: 0 });

  const planetR = 100;
  const planetV = Math.sqrt(G * 50000 / planetR);
  addBody(sim, { id: 1, mass: 1000, x: planetR, y: 0, vx: 0, vy: planetV });

  const moonR = 20;
  const moonV = Math.sqrt(G * 1000 / moonR);
  addBody(sim, { id: 2, mass: 10, x: planetR + moonR, y: 0, vx: 0, vy: planetV + moonV });

  const sat1R = 40;
  const sat1V = Math.sqrt(G * 50000 / sat1R);
  addParticle(sim, { id: 100, x: sat1R, y: 0, vx: 0, vy: sat1V, fuel: 50, maxFuel: 50 });

  const sat2R = 60;
  const sat2V = Math.sqrt(G * 50000 / sat2R);
  addParticle(sim, { id: 101, x: 0, y: sat2R, vx: -sat2V, vy: 0, fuel: 30, maxFuel: 30 });

  const sat3R = 130;
  const sat3V = Math.sqrt(G * 50000 / sat3R);
  addParticle(sim, { id: 102, x: -sat3R, y: 0, vx: 0, vy: -sat3V, fuel: 80, maxFuel: 80 });

  return { sim, tick: 0, paused: false, pendingCommands: [], onSnapshot: null };
}

export function serializeState(match: Match): SerializedSimState {
  const { sim, tick } = match;
  return {
    bodies: {
      count: sim.bodies.count,
      id: Array.from(sim.bodies.id.subarray(0, sim.bodies.count)),
      mass: Array.from(sim.bodies.mass.subarray(0, sim.bodies.count)),
      x: Array.from(sim.bodies.x.subarray(0, sim.bodies.count)),
      y: Array.from(sim.bodies.y.subarray(0, sim.bodies.count)),
      vx: Array.from(sim.bodies.vx.subarray(0, sim.bodies.count)),
      vy: Array.from(sim.bodies.vy.subarray(0, sim.bodies.count)),
    },
    particles: {
      count: sim.particles.count,
      maxCount: sim.particles.maxCount,
      id: Array.from(sim.particles.id.subarray(0, sim.particles.count)),
      x: Array.from(sim.particles.x.subarray(0, sim.particles.count)),
      y: Array.from(sim.particles.y.subarray(0, sim.particles.count)),
      vx: Array.from(sim.particles.vx.subarray(0, sim.particles.count)),
      vy: Array.from(sim.particles.vy.subarray(0, sim.particles.count)),
      fuel: Array.from(sim.particles.fuel.subarray(0, sim.particles.count)),
      maxFuel: Array.from(sim.particles.maxFuel.subarray(0, sim.particles.count)),
      active: Array.from(sim.particles.active.subarray(0, sim.particles.count)),
    },
    time: sim.time,
    tick,
  };
}

export function tickMatch(match: Match): void {
  if (match.paused) return;

  // Process pending commands
  for (const cmd of match.pendingCommands) {
    applyThrust(match.sim, cmd);
  }
  match.pendingCommands.length = 0;

  // Step simulation
  stepSimulation(match.sim, DT);
  match.tick++;

  // Broadcast snapshot
  if (match.onSnapshot) {
    match.onSnapshot(serializeState(match));
  }
}

export function startMatchLoop(match: Match): () => void {
  const interval = setInterval(() => tickMatch(match), 1000 / TICK_RATE);
  return () => clearInterval(interval);
}
