export interface Position {
  x: number;
  y: number;
}

export interface Velocity {
  x: number;
  y: number;
}

export interface Renderable {
  shape: 'circle' | 'rect' | 'triangle';
  color: string;
  size: number;
}

export interface Health {
  current: number;
  max: number;
}

export interface Team {
  id: 'player' | 'enemy';
}

export interface Selectable {
  selected: boolean;
}

export interface MoveTarget {
  x: number;
  y: number;
}

export interface AttackTarget {
  entity: number;
}

export interface Attacker {
  damage: number;
  range: number;
  cooldown: number;
  cooldownRemaining: number;
}
