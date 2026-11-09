import { EXTRA_STAGES } from './stagesExtra';
import { ORIGINAL_STAGES } from './stagesOriginal';

export interface StageDef {
  name: string;
  number: number;
  plays: number;
  /** One string per board row, top to bottom; boards are square. */
  rows: string[];
}

/**
 * All hand-made stages: 1–15 from the 2011 game, 16–30 added in the port.
 * Every stage is proven solvable within its play budget by solver.test.ts.
 */
export const STAGES: readonly StageDef[] = [...ORIGINAL_STAGES, ...EXTRA_STAGES];
