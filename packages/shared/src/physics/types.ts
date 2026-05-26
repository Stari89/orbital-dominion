/**
 * A massive body that exerts gravitational force (star, planet, moon).
 * Stored in typed arrays for performance, but this interface defines the logical shape.
 */
export interface Body {
  id: number;
  mass: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * A massless particle affected by gravity but exerting none (satellite, missile, ship).
 */
export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuel: number;      // remaining delta-v budget (m/s equivalent in game units)
  maxFuel: number;   // maximum fuel capacity
  active: boolean;   // false = destroyed/despawned, skip in simulation
}

/**
 * Complete simulation state. Bodies and particles stored in parallel arrays.
 */
export interface SimState {
  bodies: {
    count: number;
    id: Float64Array;
    mass: Float64Array;
    x: Float64Array;
    y: Float64Array;
    vx: Float64Array;
    vy: Float64Array;
  };
  particles: {
    count: number;
    maxCount: number;
    id: Float64Array;
    x: Float64Array;
    y: Float64Array;
    vx: Float64Array;
    vy: Float64Array;
    fuel: Float64Array;
    maxFuel: Float64Array;
    active: Uint8Array;
  };
  time: number;
}

/**
 * A thrust command applied to a particle.
 */
export interface ThrustCommand {
  particleIndex: number;
  dvx: number;  // delta-v x component
  dvy: number;  // delta-v y component
}
