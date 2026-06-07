/**
 * Gravitational constant scaled for game units. Orbital periods are tuned via
 * each body's mass + orbit radius (see createMatch), not via G.
 */
export const G = 0.1;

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
