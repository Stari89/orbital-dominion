/**
 * Pause-menu permission and text helpers. Pure functions, kept separate from
 * the DOM below so they can be unit-tested in a node environment.
 *
 * `pausedBy`: 1/2 = the pausing player's slot; 0 = ownership released (the
 * pauser disconnected while paused — any player may resume).
 */
export function canResume(localSlot: number, pausedBy: number): boolean {
  return localSlot > 0 && (pausedBy === 0 || pausedBy === localSlot);
}

export function pauseInfoText(pausedBy: number): string {
  return pausedBy === 0 ? 'Pause released — any player may resume' : `Paused by Player ${pausedBy}`;
}

export function resumeHint(localSlot: number, pausedBy: number): string | null {
  if (canResume(localSlot, pausedBy)) return null;
  if (localSlot === 0) return 'Spectators cannot resume';
  return `Only Player ${pausedBy} can resume`;
}
