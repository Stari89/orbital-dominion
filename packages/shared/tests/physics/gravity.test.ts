import { describe, it, expect } from 'vitest';
import { computeBodyAccelerations, computeParticleAccelerations } from '../../src/physics/gravity';
import { G } from '../../src/physics/constants';

describe('computeBodyAccelerations', () => {
  it('computes mutual gravitational acceleration between two bodies', () => {
    const mass = new Float64Array([1.0, 1.0]);
    const x = new Float64Array([0.0, 1.0]);
    const y = new Float64Array([0.0, 0.0]);
    const ax = new Float64Array(2);
    const ay = new Float64Array(2);

    computeBodyAccelerations(2, mass, x, y, ax, ay);

    expect(ax[0]).toBeCloseTo(G, 10);
    expect(ay[0]).toBeCloseTo(0, 10);
    expect(ax[1]).toBeCloseTo(-G, 10);
    expect(ay[1]).toBeCloseTo(0, 10);
  });

  it('handles three bodies (triangle configuration)', () => {
    const mass = new Float64Array([1.0, 1.0, 1.0]);
    const x = new Float64Array([0.0, 1.0, 0.5]);
    const y = new Float64Array([0.0, 0.0, Math.sqrt(3) / 2]);
    const ax = new Float64Array(3);
    const ay = new Float64Array(3);

    computeBodyAccelerations(3, mass, x, y, ax, ay);

    const mag0 = Math.sqrt(ax[0]! * ax[0]! + ay[0]! * ay[0]!);
    const mag1 = Math.sqrt(ax[1]! * ax[1]! + ay[1]! * ay[1]!);
    const mag2 = Math.sqrt(ax[2]! * ax[2]! + ay[2]! * ay[2]!);

    expect(mag0).toBeCloseTo(mag1, 10);
    expect(mag1).toBeCloseTo(mag2, 10);
    expect(mag0).toBeGreaterThan(0);
  });
});

describe('computeParticleAccelerations', () => {
  it('computes acceleration on a particle from a single body', () => {
    const bodyCount = 1;
    const bodyMass = new Float64Array([1.0]);
    const bodyX = new Float64Array([0.0]);
    const bodyY = new Float64Array([0.0]);

    const particleCount = 1;
    const px = new Float64Array([1.0]);
    const py = new Float64Array([0.0]);
    const active = new Uint8Array([1]);
    const ax = new Float64Array(1);
    const ay = new Float64Array(1);

    computeParticleAccelerations(
      bodyCount, bodyMass, bodyX, bodyY,
      particleCount, px, py, active, ax, ay,
    );

    expect(ax[0]).toBeCloseTo(-G, 10);
    expect(ay[0]).toBeCloseTo(0, 10);
  });

  it('skips inactive particles', () => {
    const bodyMass = new Float64Array([1.0]);
    const bodyX = new Float64Array([0.0]);
    const bodyY = new Float64Array([0.0]);

    const px = new Float64Array([1.0]);
    const py = new Float64Array([0.0]);
    const active = new Uint8Array([0]);
    const ax = new Float64Array(1);
    const ay = new Float64Array(1);

    computeParticleAccelerations(1, bodyMass, bodyX, bodyY, 1, px, py, active, ax, ay);

    expect(ax[0]).toBe(0);
    expect(ay[0]).toBe(0);
  });

  it('sums forces from multiple bodies', () => {
    const bodyMass = new Float64Array([1.0, 1.0]);
    const bodyX = new Float64Array([-1.0, 1.0]);
    const bodyY = new Float64Array([0.0, 0.0]);

    const px = new Float64Array([0.0]);
    const py = new Float64Array([0.0]);
    const active = new Uint8Array([1]);
    const ax = new Float64Array(1);
    const ay = new Float64Array(1);

    computeParticleAccelerations(2, bodyMass, bodyX, bodyY, 1, px, py, active, ax, ay);

    expect(ax[0]).toBeCloseTo(0, 10);
    expect(ay[0]).toBeCloseTo(0, 10);
  });
});
