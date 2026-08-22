import { entityId, type EntityId, type IsoTimestamp } from './contracts';

export interface Clock {
  now(): IsoTimestamp;
}

export class FixedClock implements Clock {
  constructor(private readonly timestamp: IsoTimestamp) {}

  now(): IsoTimestamp {
    return this.timestamp;
  }
}

function fnv1a64(value: string): string {
  let hash = 0xcbf29ce484222325n;

  for (const character of value) {
    hash ^= BigInt(character.codePointAt(0) ?? 0);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }

  return hash.toString(16).padStart(16, '0');
}

export function deterministicId<Entity extends string>(
  namespace: string,
  naturalKey: string,
): EntityId<Entity> {
  const normalizedNamespace = namespace.trim().toLowerCase();
  const normalizedKey = naturalKey.trim().toLowerCase();

  if (normalizedNamespace.length === 0 || normalizedKey.length === 0) {
    throw new TypeError('Deterministic ID inputs must not be empty.');
  }

  const prefix = normalizedNamespace.replace(/[^a-z0-9]+/g, '_');
  return entityId<Entity>(`${prefix}_${fnv1a64(normalizedKey)}`);
}
