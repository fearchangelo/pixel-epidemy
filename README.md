# Pixel Epidemy

A TypeScript port of Pixel Epidemy, a flood-fill puzzle game originally written for Android in 2011.
The original Java source is kept in [`java/src`](java/src).

## How to play

Make the whole 10×10 board a single color. Pick a color at the bottom, then tap any tile:
that tile and every tile of its color touching it (not diagonally) turn into the picked color.
Each stage gives you a limited number of plays. You can take back your last play once.

- **Puzzle**: 15 hand-made stages, untimed, then endless random boards. Pick any stage you
  have reached from the stage select screen.
- **Quick Play**: a random board with 22 plays and 90 seconds. Each board shows a **par**
  (the plays a greedy bot needs on it); your best is remembered.

Progress and settings are saved in the browser. With a mouse, hovering a tile outlines the group
a click would repaint. **Color symbols** (menu toggle) puts a distinct shape on every color for
players who can't tell some colors apart.

Keyboard: `1`–`6` pick a color, `Z`/`Backspace` undoes, `R` restarts the stage, `Enter`/`Space`
continues after a result, `Esc` goes back, `S` on the menu toggles color symbols.

## Development

Needs Node.js 20 or newer.

```sh
npm install
npm run dev        # play at http://localhost:5173
npm test           # game rule tests (Vitest)
npm run build      # typecheck + production build into dist/
npm run stages     # regenerate src/game/stages.ts from the Java stage data
```

## Layout

| Path | What it is |
| --- | --- |
| `src/game/` | Rules with no drawing code: board and flood fill, game session (plays, timer, stage progression), stage data, saved progress, and a solver that the tests use to prove every stage is solvable within its budget |
| `src/render/` | Canvas drawing and the 480×800 layout, using the original's screen proportions |
| `src/screens/` | Splash, menu, stage select, tutorial and game screens |
| `src/main.ts` | Canvas setup, game loop, input and screen switching |
| `java/src/` | The original 2011 Android source (decompiled) |

## Stages

Fewest plays needed per stage, from `src/game/solver.ts` (budget in parentheses where it differs):
1, 2, 3, 4, 4, 4, 3, 3, 4, 5 (7), 5, 6 (7), 3 (4), 4, 3. Twelve of the fifteen stages must be
solved perfectly.

## Differences from the original

- **Art**: the original PNG images and the Molot font were not in the source, so tiles, frames and
  buttons are drawn in code and text uses the free Russo One font. Colors are the same hues,
  toned down, and tiles are flat with a small gap so same-color groups read as shapes.
- **Timer**: only random boards are timed. The original ran a 90-second clock on every stage,
  including puzzles that must be solved perfectly.
- **New**: saved progress and stage select, one-step undo, par on random boards, hover preview,
  feedback for a tap that changes nothing, color symbols. The original forgot everything on exit.
- **Tutorial**: the original was three images; it is now three drawn pages covering the same rules.
- **Random boards**: the original meant to clump colors together but had a bug that left random
  boards as pure noise. The port does the clumping (see `Board.blur`).
- **Menu button and keyboard**: the original used Android's Back button; there is now an on-screen
  Menu button. The Quit button is gone, since a web page can't close itself.
- **Timer**: pauses while the tab is hidden.
