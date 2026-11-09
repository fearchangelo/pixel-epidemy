/** The six tile colors, as single letters (matches the stage data format). */
export type Color = 'R' | 'Y' | 'G' | 'B' | 'K' | 'W';

/** Same order as the original EnumTileColors, which is also the color picker order. */
export const COLORS: readonly Color[] = ['R', 'Y', 'G', 'B', 'K', 'W'];

export const COLOR_NAMES: Record<Color, string> = {
  R: 'Red',
  Y: 'Yellow',
  G: 'Green',
  B: 'Blue',
  K: 'Black',
  W: 'White',
};

export function isColor(value: string): value is Color {
  return (COLORS as readonly string[]).includes(value);
}
