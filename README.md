# Pixel Epidemy

A TypeScript port of Pixel Epidemy, a flood-fill puzzle game originally written for Android in 2011.
The original Java source is kept in [`java/src`](java/src).

## How to play

Make the whole 10×10 board a single color. Pick a color at the bottom, then tap any tile:
that tile and every tile of its color touching it (not diagonally) turn into the picked color.
Each stage gives you a limited number of plays and 90 seconds.

- **Puzzle**: 15 hand-made stages, then endless random boards.
- **Quick Play**: a random board with 22 plays.

Keyboard: `1`–`6` pick a color, `R` restarts the stage, `Enter`/`Space` continues after a result, `Esc` goes back to the menu.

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
| `src/game/` | Rules with no drawing code: board and flood fill, game session (plays, timer, stage progression), stage data |
| `src/render/` | Canvas drawing and the 480×800 layout, using the original's screen proportions |
| `src/screens/` | Splash, menu, tutorial and game screens |
| `src/main.ts` | Canvas setup, game loop, input and screen switching |
| `java/src/` | The original 2011 Android source (decompiled) |

## Differences from the original

- **Art**: the original PNG images and the Molot font were not in the source, so tiles, frames and
  buttons are drawn in code and text uses the free Russo One font.
- **Tutorial**: the original was three images; it is now three drawn pages covering the same rules.
- **Random boards**: the original meant to clump colors together but had a bug that left random
  boards as pure noise. The port does the clumping (see `Board.blur`).
- **Menu button and keyboard**: the original used Android's Back button; there is now an on-screen
  Menu button. The Quit button is gone, since a web page can't close itself.
- **Timer**: the timer pauses while the tab is hidden.
