import { World } from './world';

export type System = (world: World, dt: number) => void;

const TICK_RATE = 60;
const TICK_DURATION = 1000 / TICK_RATE;
const MAX_FRAME_SKIP = 5;

export interface GameLoop {
  start(): void;
  stop(): void;
  isRunning(): boolean;
}

export function createGameLoop(
  world: World,
  systems: System[],
  render: (world: World, interpolation: number) => void,
): GameLoop {
  let running = false;
  let animFrameId = 0;
  let previousTime = 0;
  let accumulator = 0;

  function frame(currentTime: number): void {
    if (!running) return;

    const elapsed = currentTime - previousTime;
    previousTime = currentTime;
    accumulator += elapsed;

    let steps = 0;
    while (accumulator >= TICK_DURATION && steps < MAX_FRAME_SKIP) {
      for (const system of systems) {
        system(world, TICK_DURATION / 1000);
      }
      accumulator -= TICK_DURATION;
      steps++;
    }

    const interpolation = accumulator / TICK_DURATION;
    render(world, interpolation);

    animFrameId = requestAnimationFrame(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      previousTime = performance.now();
      accumulator = 0;
      animFrameId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(animFrameId);
    },
    isRunning() {
      return running;
    },
  };
}
