/**
 * Gravitational constant scaled for game units.
 * Real G = 6.674e-11 m³/(kg·s²)
 * We use game units where 1 unit = ~1000 km, mass in arbitrary units.
 * Tuned so that a planet-moon system produces reasonable orbital periods.
 */
export const G = 1.0;

/**
 * Minimum distance squared to prevent division by zero in gravity calculations.
 * Objects closer than this are treated as being at this distance.
 */
export const MIN_DIST_SQ = 0.01;

/**
 * Server simulation tick rate (ticks per second).
 * Deliberately slow — orbital mechanics don't need high frequency.
 * Client interpolates between server ticks at its own refresh rate.
 */
export const TICK_RATE = 10;

/**
 * Fixed timestep in seconds (server tick interval).
 */
export const DT = 1 / TICK_RATE;
