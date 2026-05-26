export interface Point2D {
  x: number;
  y: number;
}

/**
 * Compute L1 point (between the two bodies, closer to the smaller one).
 * Uses iterative Newton's method to solve the quintic equation.
 */
export function computeL1(
  m1: number, x1: number, y1: number,
  m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);
  const mu = m2 / (m1 + m2);

  // L1 is between m1 and m2. Find distance r from m2 toward m1 using Newton's method.
  // Initial guess: r ≈ R * (mu/3)^(1/3) for a good starting point.
  let r = R * Math.cbrt(mu / 3);

  for (let i = 0; i < 50; i++) {
    const rr = R - r;
    if (rr <= 0 || r <= 0) break; // Guard against invalid states
    
    // Balance equation: (1-mu)/(R-r)^2 = mu/r^2
    const f = (1 - mu) / (rr * rr) - mu / (r * r);
    const fp = 2 * (1 - mu) / (rr * rr * rr) + 2 * mu / (r * r * r);
    
    const delta = f / fp;
    r -= delta;
    
    if (Math.abs(delta) < 1e-14) break;
  }

  // Ensure r is positive and less than R
  r = Math.max(1e-10, Math.min(r, R - 1e-10));

  const ux = dx / R;
  const uy = dy / R;
  return {
    x: x1 + ux * (R - r),
    y: y1 + uy * (R - r),
  };
}

/**
 * Compute L2 point (beyond m2, away from m1).
 */
export function computeL2(
  m1: number, x1: number, y1: number,
  m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);
  const mu = m2 / (m1 + m2);

  // L2 is beyond m2, away from m1. Find distance r from m2 using Newton's method.
  let r = R * Math.cbrt(mu / 3);

  for (let i = 0; i < 50; i++) {
    const rr = R + r;
    
    // Balance equation: (1-mu)/(R+r)^2 = mu/r^2
    const f = (1 - mu) / (rr * rr) - mu / (r * r);
    const fp = -2 * (1 - mu) / (rr * rr * rr) + 2 * mu / (r * r * r);
    
    const delta = f / fp;
    r -= delta;
    
    if (Math.abs(delta) < 1e-14) break;
  }

  // Ensure r is positive
  r = Math.max(1e-10, r);

  const ux = dx / R;
  const uy = dy / R;
  return {
    x: x2 + ux * r,
    y: y2 + uy * r,
  };
}

/**
 * Compute L3 point (beyond m1, opposite side from m2).
 */
export function computeL3(
  m1: number, x1: number, y1: number,
  m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);
  const mu = m2 / (m1 + m2);

  let r = R * (1 - 7 * mu / 12);

  for (let i = 0; i < 10; i++) {
    const f = (1 - mu) / (r * r) - mu / ((R + r) * (R + r)) - (1 - mu - r / R);
    const fp = -2 * (1 - mu) / (r * r * r) + 2 * mu / ((R + r) * (R + r) * (R + r)) + 1 / R;
    const delta = f / fp;
    r -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }

  const ux = dx / R;
  const uy = dy / R;
  return {
    x: x1 - ux * r,
    y: y1 - uy * r,
  };
}

/**
 * Compute L4 point (equilateral triangle, leading).
 * Exactly at distance R from both bodies, 60° ahead of m2.
 */
export function computeL4(
  _m1: number, x1: number, y1: number,
  _m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);

  const cos60 = 0.5;
  const sin60 = Math.sqrt(3) / 2;
  const ux = dx / R;
  const uy = dy / R;

  return {
    x: x1 + R * (ux * cos60 - uy * sin60),
    y: y1 + R * (ux * sin60 + uy * cos60),
  };
}

/**
 * Compute L5 point (equilateral triangle, trailing).
 * Exactly at distance R from both bodies, 60° behind m2.
 */
export function computeL5(
  _m1: number, x1: number, y1: number,
  _m2: number, x2: number, y2: number,
): Point2D {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const R = Math.sqrt(dx * dx + dy * dy);

  const cos60 = 0.5;
  const sin60 = Math.sqrt(3) / 2;
  const ux = dx / R;
  const uy = dy / R;

  return {
    x: x1 + R * (ux * cos60 + uy * sin60),
    y: y1 + R * (-ux * sin60 + uy * cos60),
  };
}
