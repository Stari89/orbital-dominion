export type Entity = number;

export interface World {
  nextId: Entity;
  entities: Set<Entity>;
  components: Map<string, Map<Entity, unknown>>;
}

export function createWorld(): World {
  return {
    nextId: 1,
    entities: new Set(),
    components: new Map(),
  };
}

export function spawn(world: World): Entity {
  const id = world.nextId++;
  world.entities.add(id);
  return id;
}

export function despawn(world: World, entity: Entity): void {
  world.entities.delete(entity);
  for (const store of world.components.values()) {
    store.delete(entity);
  }
}

export function addComponent<T>(
  world: World,
  entity: Entity,
  name: string,
  data: T,
): void {
  let store = world.components.get(name);
  if (!store) {
    store = new Map();
    world.components.set(name, store);
  }
  store.set(entity, data);
}

export function removeComponent(world: World, entity: Entity, name: string): void {
  world.components.get(name)?.delete(entity);
}

export function getComponent<T>(world: World, entity: Entity, name: string): T | undefined {
  return world.components.get(name)?.get(entity) as T | undefined;
}

export function query(world: World, ...componentNames: string[]): Entity[] {
  const result: Entity[] = [];
  for (const entity of world.entities) {
    let hasAll = true;
    for (const name of componentNames) {
      if (!world.components.get(name)?.has(entity)) {
        hasAll = false;
        break;
      }
    }
    if (hasAll) result.push(entity);
  }
  return result;
}
