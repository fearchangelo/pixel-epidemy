/** Saved progress and settings. Lives in localStorage; everything here tolerates it being unavailable. */
export interface Progress {
  /** Highest puzzle stage reached (1 = nothing beaten yet). Stages below it are beaten. */
  furthestStage: number;
  /** Fewest plays that solved a Quick Play board, or null if none solved yet. */
  quickBest: number | null;
  /** Draw a distinct symbol on each color, for players who can't tell some colors apart. */
  symbols: boolean;
}

const KEY = 'pixel-epidemy.progress';

const DEFAULTS: Progress = { furthestStage: 1, quickBest: null, symbols: false };

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // some browsers throw on access when storage is blocked
  }
}

export function loadProgress(): Progress {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULTS };
    const p = parsed as Partial<Record<keyof Progress, unknown>>;
    return {
      furthestStage: typeof p.furthestStage === 'number' && p.furthestStage >= 1 ? Math.floor(p.furthestStage) : 1,
      quickBest: typeof p.quickBest === 'number' && p.quickBest >= 1 ? Math.floor(p.quickBest) : null,
      symbols: p.symbols === true,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveProgress(progress: Progress): void {
  try {
    storage()?.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Private mode or quota: the game still works, it just forgets.
  }
}

/** Applies a change to the saved progress and returns the result. */
export function updateProgress(change: (current: Progress) => Progress): Progress {
  const next = change(loadProgress());
  saveProgress(next);
  return next;
}
