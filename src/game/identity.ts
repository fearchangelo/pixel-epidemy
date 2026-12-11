/** Who this browser is online: a random two-word name and an id, kept in localStorage. */
import { isValidName, randomName } from './race';

export interface Identity {
  id: string;
  name: string;
}

const KEY = 'pixel-epidemy.identity';

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `p-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function loadIdentity(): Identity {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Identity> | null;
    if (parsed && typeof parsed.id === 'string' && parsed.id.length >= 8 && isValidName(parsed.name)) {
      return { id: parsed.id, name: parsed.name };
    }
  } catch {
    // Storage blocked or corrupt: make a new identity below.
  }
  const identity = { id: newId(), name: randomName() };
  try {
    localStorage.setItem(KEY, JSON.stringify(identity));
  } catch {
    // Works for this visit only.
  }
  return identity;
}

/** Picks a new random name and saves it. */
export function rerollName(): Identity {
  const identity = { ...loadIdentity(), name: randomName() };
  try {
    localStorage.setItem(KEY, JSON.stringify(identity));
  } catch {
    // Works for this visit only.
  }
  return identity;
}
