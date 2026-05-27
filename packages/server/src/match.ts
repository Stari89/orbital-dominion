import { addBody, applyThrust, DT, G, stepSimulation, TICK_RATE } from '@the-game/shared';
import { createGameState } from '@the-game/shared/src/ecs/game-state';
import { spawnEntity } from '@the-game/shared/src/ecs/spawn';
import { OWNER_PLAYER1, OWNER_PLAYER2, UnitType } from '@the-game/shared/src/ecs/types';
import type { ThrustCommand } from '@the-game/shared';

type MatchState = ReturnType<typeof createGameState>;
import type { SerializedSimState } from './network/protocol';

export interface Match {
  state: MatchState;
  paused: boolean;
  pendingCommands: ThrustCommand[];
  onSnapshot: ((state: SerializedSimState) => void) | null;
}

export function createMatch(): Match {
  const state = createGameState({ maxBodies: 10, maxParticles: 200 });

  addBody(state.sim, { id: 0, mass: 50000, x: 0, y: 0, vx: 0, vy: 0 });

  const planetR = 100;
  const planetV = Math.sqrt(G * 50000 / planetR);
  addBody(state.sim, { id: 1, mass: 1000, x: planetR, y: 0, vx: 0, vy: planetV });

  const moonR = 20;
  const moonV = Math.sqrt(G * 1000 / moonR);
  addBody(state.sim, { id: 2, mass: 10, x: planetR + moonR, y: 0, vx: 0, vy: planetV + moonV });

  const sat1R = 40;
  const sat1V = Math.sqrt(G * 50000 / sat1R);
  spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Probe, x: sat1R, y: 0, vx: 0, vy: sat1V });

  const sat2R = 60;
  const sat2V = Math.sqrt(G * 50000 / sat2R);
  spawnEntity(state, { owner: OWNER_PLAYER1, unitType: UnitType.Probe, x: 0, y: sat2R, vx: -sat2V, vy: 0 });

  const sat3R = 130;
  const sat3V = Math.sqrt(G * 50000 / sat3R);
  spawnEntity(state, { owner: OWNER_PLAYER2, unitType: UnitType.Probe, x: -sat3R, y: 0, vx: 0, vy: -sat3V });

  return { state, paused: false, pendingCommands: [], onSnapshot: null };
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

  for (const cmd of match.pendingCommands) {
    applyThrust(match.state.sim, cmd);
  }
  match.pendingCommands.length = 0;

  stepSimulation(match.state.sim, DT);
  match.state.tick++;

  if (match.onSnapshot) {
    match.onSnapshot(serializeState(match));
  }
}

export function startMatchLoop(match: Match): () => void {
  const interval = setInterval(() => tickMatch(match), 1000 / TICK_RATE);
  return () => clearInterval(interval);
}
