import { Application, Container } from 'pixi.js';
import {
  createSimState, addBody, addParticle, stepSimulation, G, DT,
} from '@the-game/shared';
import {
  createCamera, createGrid, updateGrid,
  createBodyVisual, updateBodyVisual,
  createParticleVisual, updateParticleVisual, setParticleSelected,
  createInterpolationState, pushSnapshot, setAlpha,
  getBodyPosition, getParticlePosition,
  screenToWorld,
  applyBloom,
} from './renderer';
import type { BodyVisual, ParticleVisual } from './renderer';
import { createInputState, bindInputHandlers } from './input';
import { createHud, updateHud } from './ui';
import { COLORS } from './style/theme';

async function boot(): Promise<void> {
  // 1. Init Pixi
  const app = new Application();
  await app.init({
    resizeTo: window,
    backgroundColor: COLORS.background,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });
  document.body.appendChild(app.canvas);

  // 2. Create demo simulation
  const sim = createSimState({ maxBodies: 10, maxParticles: 200 });

  // Star at center
  addBody(sim, { id: 0, mass: 50000, x: 0, y: 0, vx: 0, vy: 0 });

  // Planet orbiting star at r=100
  const planetR = 100;
  const planetV = Math.sqrt(G * 50000 / planetR);
  addBody(sim, { id: 1, mass: 1000, x: planetR, y: 0, vx: 0, vy: planetV });

  // Moon orbiting planet at r=20 from planet
  const moonR = 20;
  const moonV = Math.sqrt(G * 1000 / moonR);
  addBody(sim, {
    id: 2, mass: 10,
    x: planetR + moonR, y: 0,
    vx: 0, vy: planetV + moonV,
  });

  // Satellites in various orbits around the star
  const sat1R = 40;
  const sat1V = Math.sqrt(G * 50000 / sat1R);
  addParticle(sim, { id: 100, x: sat1R, y: 0, vx: 0, vy: sat1V, fuel: 50, maxFuel: 50 });

  const sat2R = 60;
  const sat2V = Math.sqrt(G * 50000 / sat2R);
  addParticle(sim, { id: 101, x: 0, y: sat2R, vx: -sat2V, vy: 0, fuel: 30, maxFuel: 30 });

  const sat3R = 130;
  const sat3V = Math.sqrt(G * 50000 / sat3R);
  addParticle(sim, { id: 102, x: -sat3R, y: 0, vx: 0, vy: -sat3V, fuel: 80, maxFuel: 80 });

  // 3. Set up renderer objects
  const camera = createCamera();
  camera.zoom = 3; // start zoomed out to see the system

  const worldContainer = new Container();
  app.stage.addChild(worldContainer);

  // Grid
  const grid = createGrid();
  worldContainer.addChild(grid);

  // Body visuals
  const bodyNames = ['Sol', 'Varek-7', 'Kael'];
  const bodyVisuals: BodyVisual[] = [];
  for (let i = 0; i < sim.bodies.count; i++) {
    const vis = createBodyVisual(sim.bodies.id[i]!, sim.bodies.mass[i]!, bodyNames[i]);
    worldContainer.addChild(vis.container);
    bodyVisuals.push(vis);
  }

  // Particle visuals
  const particleVisuals: ParticleVisual[] = [];
  for (let i = 0; i < sim.particles.count; i++) {
    const vis = createParticleVisual(sim.particles.id[i]!);
    worldContainer.addChild(vis.container);
    particleVisuals.push(vis);
  }

  // Apply CRT glow effect
  applyBloom(worldContainer);

  // 4. Interpolation
  const interp = createInterpolationState(sim);

  // 5. Input
  const inputState = createInputState();
  const getScreenSize = () => ({ w: app.screen.width, h: app.screen.height });
  bindInputHandlers(app.canvas as HTMLCanvasElement, camera, inputState, getScreenSize);

  // Left-click selection
  (app.canvas as HTMLCanvasElement).addEventListener('click', (e: MouseEvent) => {
    if (e.button !== 0) return;
    const { w, h } = getScreenSize();
    const world = screenToWorld(camera, e.clientX, e.clientY, w, h);

    // Find nearest particle within threshold
    let bestDist = 5 / camera.zoom; // 5 pixels in world units
    let bestIdx: number | null = null;

    for (let i = 0; i < sim.particles.count; i++) {
      if (!sim.particles.active[i]) continue;
      const dx = sim.particles.x[i]! - world.wx;
      const dy = sim.particles.y[i]! - world.wy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    // Update selection
    if (inputState.selectedParticle !== null) {
      setParticleSelected(particleVisuals[inputState.selectedParticle]!, false);
    }
    inputState.selectedParticle = bestIdx;
    if (bestIdx !== null) {
      setParticleSelected(particleVisuals[bestIdx]!, true);
    }
  });

  // 6. HUD
  const hudRoot = createHud();

  // 7. Game loop
  let simAccumulator = 0;
  let lastTime = performance.now();
  let frameCount = 0;
  let fpsTimer = 0;
  let currentFps = 0;

  app.ticker.add(() => {
    const now = performance.now();
    const frameDt = (now - lastTime) / 1000; // seconds
    lastTime = now;

    // FPS counter
    frameCount++;
    fpsTimer += frameDt;
    if (fpsTimer >= 1) {
      currentFps = frameCount;
      frameCount = 0;
      fpsTimer -= 1;
    }

    // Fixed-step simulation
    if (!inputState.paused) {
      simAccumulator += frameDt;
      while (simAccumulator >= DT) {
        pushSnapshot(interp, sim);
        stepSimulation(sim, DT);
        simAccumulator -= DT;
      }
    }

    // Interpolation alpha
    setAlpha(interp, simAccumulator / DT);

    const screenW = app.screen.width;
    const screenH = app.screen.height;

    // Update grid
    updateGrid(grid, camera, screenW, screenH);

    // Update body visuals
    for (let i = 0; i < sim.bodies.count; i++) {
      const pos = getBodyPosition(interp, i);
      updateBodyVisual(bodyVisuals[i]!, pos.x, pos.y, camera, screenW, screenH);
    }

    // Update particle visuals
    for (let i = 0; i < sim.particles.count; i++) {
      const pos = getParticlePosition(interp, i);
      const active = sim.particles.active[i]! === 1;
      updateParticleVisual(particleVisuals[i]!, pos.x, pos.y, active, camera, screenW, screenH);
    }

    // Update HUD
    const sel = inputState.selectedParticle;
    updateHud(hudRoot, {
      time: sim.time,
      paused: inputState.paused,
      selectedId: sel !== null ? sim.particles.id[sel]! : null,
      selectedFuel: sel !== null ? sim.particles.fuel[sel]! : null,
      selectedMaxFuel: sel !== null ? sim.particles.maxFuel[sel]! : null,
      fps: currentFps,
    });
  });
}

boot();
