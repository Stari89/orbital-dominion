import { UnitType } from './types';

export interface UnitStats {
  unitType: UnitType;
  name: string;
  hp: number;
  maxEnergy: number; // 0 if unit doesn't use energy
  fuel: number; // delta-v budget
  mass: number; // affects thrust calculations
  sensorRange: number;
  cost: { minerals: number; drift: number };
}

const STATS_ARRAY: readonly UnitStats[] = [
  // Generic
  {
    unitType: UnitType.Probe,
    name: 'Probe',
    hp: 10,
    maxEnergy: 0,
    fuel: 30,
    mass: 1,
    sensorRange: 80,
    cost: { minerals: 50, drift: 0 },
  },
  {
    unitType: UnitType.Base,
    name: 'Base',
    hp: 1000,
    maxEnergy: 0,
    fuel: 0,
    mass: 0,
    sensorRange: 100,
    cost: { minerals: 0, drift: 0 },
  },
  // Hegemony (energy-based — fuel: 0, they use energy for movement)
  {
    unitType: UnitType.Monolith,
    name: 'Monolith',
    hp: 200,
    maxEnergy: 100,
    fuel: 0,
    mass: 10,
    sensorRange: 40,
    cost: { minerals: 300, drift: 100 },
  },
  {
    unitType: UnitType.Prism,
    name: 'Prism',
    hp: 80,
    maxEnergy: 150,
    fuel: 0,
    mass: 5,
    sensorRange: 50,
    cost: { minerals: 250, drift: 150 },
  },
  {
    unitType: UnitType.Obelisk,
    name: 'Obelisk',
    hp: 120,
    maxEnergy: 50,
    fuel: 0,
    mass: 8,
    sensorRange: 200,
    cost: { minerals: 200, drift: 50 },
  },
  {
    unitType: UnitType.Lance,
    name: 'Lance',
    hp: 60,
    maxEnergy: 80,
    fuel: 0,
    mass: 4,
    sensorRange: 30,
    cost: { minerals: 350, drift: 200 },
  },
  // Dominion (fuel-based, no energy)
  {
    unitType: UnitType.FrameA,
    name: 'Frame-A',
    hp: 80,
    maxEnergy: 0,
    fuel: 60,
    mass: 3,
    sensorRange: 30,
    cost: { minerals: 80, drift: 0 },
  },
  {
    unitType: UnitType.FrameB,
    name: 'Frame-B',
    hp: 200,
    maxEnergy: 0,
    fuel: 40,
    mass: 12,
    sensorRange: 25,
    cost: { minerals: 150, drift: 20 },
  },
  {
    unitType: UnitType.FrameC,
    name: 'Frame-C',
    hp: 100,
    maxEnergy: 0,
    fuel: 50,
    mass: 6,
    sensorRange: 30,
    cost: { minerals: 100, drift: 10 },
  },
  {
    unitType: UnitType.FrameD,
    name: 'Frame-D',
    hp: 60,
    maxEnergy: 0,
    fuel: 30,
    mass: 5,
    sensorRange: 25,
    cost: { minerals: 120, drift: 30 },
  },
  {
    unitType: UnitType.FrameE,
    name: 'Frame-E',
    hp: 150,
    maxEnergy: 0,
    fuel: 80,
    mass: 15,
    sensorRange: 20,
    cost: { minerals: 100, drift: 0 },
  },
  // Collective (base stats for custom ships — actual stats computed from modules)
  {
    unitType: UnitType.CustomShip,
    name: 'Custom Ship',
    hp: 50,
    maxEnergy: 0,
    fuel: 40,
    mass: 5,
    sensorRange: 30,
    cost: { minerals: 0, drift: 0 },
  },
] as const;

/** Registry of all unit stats, keyed by UnitType value */
const UNIT_STATS_MAP = new Map<number, UnitStats>(STATS_ARRAY.map((s) => [s.unitType, s]));

export function getUnitStats(unitType: UnitType): UnitStats | undefined {
  return UNIT_STATS_MAP.get(unitType);
}
