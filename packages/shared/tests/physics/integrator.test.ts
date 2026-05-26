import { describe, it, expect } from 'vitest';
import { G, DT } from '../../src/physics/constants';
import { stepSimulation } from '../../src/physics/integrator';
import { SimState } from '../../src/physics/types';

function createSimState(
  bodyCount: number,
  particleCount: number = 0
): SimState {
  return {
    bodies: {
      count: bodyCount,
      id: new Float64Array(bodyCount),
      mass: new Float64Array(bodyCount),
      x: new Float64Array(bodyCount),
      y: new Float64Array(bodyCount),
      vx: new Float64Array(bodyCount),
      vy: new Float64Array(bodyCount),
    },
    particles: {
      count: particleCount,
      maxCount: particleCount,
      id: new Float64Array(particleCount),
      x: new Float64Array(particleCount),
      y: new Float64Array(particleCount),
      vx: new Float64Array(particleCount),
      vy: new Float64Array(particleCount),
      fuel: new Float64Array(particleCount),
      maxFuel: new Float64Array(particleCount),
      active: new Uint8Array(particleCount),
    },
    time: 0,
  };
}

describe('Velocity Verlet Integrator', () => {
  describe('Circular orbit stability', () => {
    it('should maintain circular orbit radius within 1% over 1000 ticks', () => {
      const state = createSimState(1, 1);

      // Central body: mass = 1, position (0, 0), velocity (0, 0)
      state.bodies.id[0] = 1;
      state.bodies.mass[0] = 1.0;
      state.bodies.x[0] = 0;
      state.bodies.y[0] = 0;
      state.bodies.vx[0] = 0;
      state.bodies.vy[0] = 0;

      // Particle in circular orbit: r = 1
      const orbitRadius = 1.0;
      const orbitalVelocity = Math.sqrt(G * state.bodies.mass[0]! / orbitRadius);

      state.particles.id[0] = 101;
      state.particles.x[0] = orbitRadius;
      state.particles.y[0] = 0;
      state.particles.vx[0] = 0;
      state.particles.vy[0] = orbitalVelocity;
      state.particles.active[0] = 1;

      const initialRadius = Math.sqrt(
        state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2
      );

      // Run for 1000 ticks
      for (let i = 0; i < 1000; i++) {
        stepSimulation(state, DT);
      }

      const finalRadius = Math.sqrt(
        state.particles.x[0]! ** 2 + state.particles.y[0]! ** 2
      );

      // Verify radius stays within 1% of initial
      const radiusError = Math.abs(finalRadius - initialRadius) / initialRadius;
      expect(radiusError).toBeLessThan(0.01);
    });
  });

  describe('Energy conservation', () => {
    it('should conserve total energy within 0.1% over 1000 ticks', () => {
      const state = createSimState(1, 1);

      // Central body
      state.bodies.id[0] = 1;
      state.bodies.mass[0] = 1.0;
      state.bodies.x[0] = 0;
      state.bodies.y[0] = 0;
      state.bodies.vx[0] = 0;
      state.bodies.vy[0] = 0;

      // Particle in circular orbit
      const orbitRadius = 1.0;
      const orbitalVelocity = Math.sqrt(G * state.bodies.mass[0]! / orbitRadius);

      state.particles.id[0] = 101;
      state.particles.x[0] = orbitRadius;
      state.particles.y[0] = 0;
      state.particles.vx[0] = 0;
      state.particles.vy[0] = orbitalVelocity;
      state.particles.active[0] = 1;

      function calculateTotalEnergy(): number {
        let energy = 0;

        // Kinetic energy of bodies
        for (let i = 0; i < state.bodies.count; i++) {
          const vSq = state.bodies.vx[i]! ** 2 + state.bodies.vy[i]! ** 2;
          energy += 0.5 * state.bodies.mass[i]! * vSq;
        }

        // Kinetic energy of particles (unit mass)
        for (let i = 0; i < state.particles.count; i++) {
          if (!state.particles.active[i]) continue;
          const vSq =
            state.particles.vx[i]! ** 2 + state.particles.vy[i]! ** 2;
          energy += 0.5 * vSq;
        }

        // Potential energy: particles to bodies
        for (let i = 0; i < state.particles.count; i++) {
          if (!state.particles.active[i]) continue;
          for (let b = 0; b < state.bodies.count; b++) {
            const dx = state.bodies.x[b]! - state.particles.x[i]!;
            const dy = state.bodies.y[b]! - state.particles.y[i]!;
            const r = Math.sqrt(dx * dx + dy * dy);
            energy -= (G * state.bodies.mass[b]!) / r;
          }
        }

        // Potential energy: body-to-body interactions
        for (let i = 0; i < state.bodies.count; i++) {
          for (let j = i + 1; j < state.bodies.count; j++) {
            const dx = state.bodies.x[j]! - state.bodies.x[i]!;
            const dy = state.bodies.y[j]! - state.bodies.y[i]!;
            const r = Math.sqrt(dx * dx + dy * dy);
            energy -= (G * state.bodies.mass[i]! * state.bodies.mass[j]!) / r;
          }
        }

        return energy;
      }

      const initialEnergy = calculateTotalEnergy();

      // Run for 1000 ticks
      for (let i = 0; i < 1000; i++) {
        stepSimulation(state, DT);
      }

      const finalEnergy = calculateTotalEnergy();

      // Verify energy is conserved within 0.1%
      const energyError = Math.abs(finalEnergy - initialEnergy) / Math.abs(initialEnergy);
      expect(energyError).toBeLessThan(0.001);
    });
  });

  describe('Two-body mutual orbit', () => {
    it('should conserve momentum with two equal-mass orbiting bodies', () => {
      const state = createSimState(2);

      // Two equal-mass bodies at equal distance from origin
      const separation = 2.0;
      const mass = 1.0;

      state.bodies.id[0] = 1;
      state.bodies.mass[0] = mass;
      state.bodies.x[0] = -separation / 2;
      state.bodies.y[0] = 0;

      // Circular orbit velocity for binary: v = sqrt(G * m / (2r)) for each
      const orbitalVelocity = Math.sqrt(G * mass / separation);
      state.bodies.vx[0] = 0;
      state.bodies.vy[0] = orbitalVelocity;

      state.bodies.id[1] = 2;
      state.bodies.mass[1] = mass;
      state.bodies.x[1] = separation / 2;
      state.bodies.y[1] = 0;
      state.bodies.vx[1] = 0;
      state.bodies.vy[1] = -orbitalVelocity;

      function calculateTotalMomentum(): [number, number] {
        let px = 0;
        let py = 0;

        for (let i = 0; i < state.bodies.count; i++) {
          px += state.bodies.mass[i]! * state.bodies.vx[i]!;
          py += state.bodies.mass[i]! * state.bodies.vy[i]!;
        }

        return [px, py];
      }

      const [initialPx, initialPy] = calculateTotalMomentum();

      // Run for 1000 ticks
      for (let i = 0; i < 1000; i++) {
        stepSimulation(state, DT);
      }

      const [finalPx, finalPy] = calculateTotalMomentum();

      // Momentum should be conserved (essentially zero)
      expect(Math.abs(finalPx)).toBeLessThan(1e-6);
      expect(Math.abs(finalPy)).toBeLessThan(1e-6);
      expect(Math.abs(finalPx - initialPx)).toBeLessThan(1e-10);
      expect(Math.abs(finalPy - initialPy)).toBeLessThan(1e-10);
    });
  });

  describe('Stationary body with no acceleration', () => {
    it('should not move when no other bodies are nearby', () => {
      const state = createSimState(1);

      state.bodies.id[0] = 1;
      state.bodies.mass[0] = 1.0;
      state.bodies.x[0] = 5.0;
      state.bodies.y[0] = 5.0;
      state.bodies.vx[0] = 0;
      state.bodies.vy[0] = 0;

      const initialX = state.bodies.x[0]!;
      const initialY = state.bodies.y[0]!;

      // Run for 100 ticks
      for (let i = 0; i < 100; i++) {
        stepSimulation(state, DT);
      }

      // Body should not move
      expect(state.bodies.x[0]).toBe(initialX);
      expect(state.bodies.y[0]).toBe(initialY);
      expect(state.bodies.vx[0]).toBe(0);
      expect(state.bodies.vy[0]).toBe(0);
    });
  });

  describe('Determinism', () => {
    it('should produce identical results from the same initial state', () => {
      // Run scenario 1
      const state1 = createSimState(2, 1);

      state1.bodies.id[0] = 1;
      state1.bodies.mass[0] = 1.0;
      state1.bodies.x[0] = 0;
      state1.bodies.y[0] = 0;
      state1.bodies.vx[0] = 0;
      state1.bodies.vy[0] = 0;

      state1.bodies.id[1] = 2;
      state1.bodies.mass[1] = 0.5;
      state1.bodies.x[1] = 2.0;
      state1.bodies.y[1] = 0;
      state1.bodies.vx[1] = 0;
      state1.bodies.vy[1] = 1.0;

      state1.particles.id[0] = 101;
      state1.particles.x[0] = 1.0;
      state1.particles.y[0] = 0.5;
      state1.particles.vx[0] = 0.5;
      state1.particles.vy[0] = 0.2;
      state1.particles.active[0] = 1;

      // Run scenario 2 with identical initial state
      const state2 = createSimState(2, 1);

      state2.bodies.id[0] = 1;
      state2.bodies.mass[0] = 1.0;
      state2.bodies.x[0] = 0;
      state2.bodies.y[0] = 0;
      state2.bodies.vx[0] = 0;
      state2.bodies.vy[0] = 0;

      state2.bodies.id[1] = 2;
      state2.bodies.mass[1] = 0.5;
      state2.bodies.x[1] = 2.0;
      state2.bodies.y[1] = 0;
      state2.bodies.vx[1] = 0;
      state2.bodies.vy[1] = 1.0;

      state2.particles.id[0] = 101;
      state2.particles.x[0] = 1.0;
      state2.particles.y[0] = 0.5;
      state2.particles.vx[0] = 0.5;
      state2.particles.vy[0] = 0.2;
      state2.particles.active[0] = 1;

      // Run both for 100 ticks
      for (let i = 0; i < 100; i++) {
        stepSimulation(state1, DT);
        stepSimulation(state2, DT);
      }

      // Results should be identical (bit-for-bit)
      expect(state1.time).toBe(state2.time);

      // Bodies
      for (let i = 0; i < state1.bodies.count; i++) {
        expect(state1.bodies.x[i]).toBe(state2.bodies.x[i]);
        expect(state1.bodies.y[i]).toBe(state2.bodies.y[i]);
        expect(state1.bodies.vx[i]).toBe(state2.bodies.vx[i]);
        expect(state1.bodies.vy[i]).toBe(state2.bodies.vy[i]);
      }

      // Particles
      for (let i = 0; i < state1.particles.count; i++) {
        expect(state1.particles.x[i]).toBe(state2.particles.x[i]);
        expect(state1.particles.y[i]).toBe(state2.particles.y[i]);
        expect(state1.particles.vx[i]).toBe(state2.particles.vx[i]);
        expect(state1.particles.vy[i]).toBe(state2.particles.vy[i]);
      }
    });
  });

  describe('Particle inactivity', () => {
    it('should not process inactive particles', () => {
      const state = createSimState(1, 2);

      state.bodies.id[0] = 1;
      state.bodies.mass[0] = 1.0;
      state.bodies.x[0] = 0;
      state.bodies.y[0] = 0;
      state.bodies.vx[0] = 0;
      state.bodies.vy[0] = 0;

      // Active particle
      state.particles.id[0] = 101;
      state.particles.x[0] = 1.0;
      state.particles.y[0] = 0;
      state.particles.vx[0] = 0;
      state.particles.vy[0] = 1.0;
      state.particles.active[0] = 1;

      // Inactive particle
      state.particles.id[1] = 102;
      state.particles.x[1] = 10.0;
      state.particles.y[1] = 10.0;
      state.particles.vx[1] = 5.0;
      state.particles.vy[1] = 5.0;
      state.particles.active[1] = 0;

      const inactiveX = state.particles.x[1]!;
      const inactiveY = state.particles.y[1]!;
      const inactiveVx = state.particles.vx[1]!;
      const inactiveVy = state.particles.vy[1]!;

      // Run for 10 ticks
      for (let i = 0; i < 10; i++) {
        stepSimulation(state, DT);
      }

      // Active particle should have moved
      expect(state.particles.x[0]).not.toBe(1.0);

      // Inactive particle should not change
      expect(state.particles.x[1]).toBe(inactiveX);
      expect(state.particles.y[1]).toBe(inactiveY);
      expect(state.particles.vx[1]).toBe(inactiveVx);
      expect(state.particles.vy[1]).toBe(inactiveVy);
    });
  });
});
