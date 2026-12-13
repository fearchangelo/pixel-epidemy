<h1 align="center">Pixel Epidemy</h1>

<p align="center">
  <b>A flood-fill puzzle game from 2011, rebuilt for the browser, with live multiplayer races<br/>
  and a global Daily Puzzle on a fully serverless AWS backend.</b>
</p>

<p align="center">
  <a href="https://d2aakn1vwas6fx.cloudfront.net"><b>▶ Play it live</b></a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#decisions-and-tradeoffs">Decisions</a> ·
  <a href="#development">Run it locally</a>
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" />
  <img alt="AWS CDK" src="https://img.shields.io/badge/AWS%20CDK-232F3E?logo=amazonwebservices&logoColor=white" />
  <img alt="Lambda" src="https://img.shields.io/badge/Lambda-FF9900?logo=awslambda&logoColor=white" />
  <img alt="DynamoDB" src="https://img.shields.io/badge/DynamoDB-4053D6?logo=amazondynamodb&logoColor=white" />
  <img alt="WebSockets" src="https://img.shields.io/badge/WebSockets-live-010101" />
  <img alt="Tests: Vitest" src="https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white" />
</p>

<p align="center">
  <img src="docs/screenshots/menu.png" width="200" alt="Main menu: Puzzle, Quick Play, Daily Puzzle, Race and Tutorial" />
  <img src="docs/screenshots/quick-play.png" width="200" alt="Quick Play: a 16 by 16 board with bomb and swap power-ups, 30 plays and a 90-second timer" />
  <img src="docs/screenshots/daily-puzzle.png" width="200" alt="Daily Puzzle: the same 14 by 14 board for everyone today, with a global top 10" />
</p>
<p align="center">
  <img src="docs/screenshots/race-lobby.png" width="200" alt="Race lobby with a room code and two players" />
  <img src="docs/screenshots/race.png" width="200" alt="A race in progress, with the opponent's board in miniature" />
  <img src="docs/screenshots/race-results.png" width="200" alt="Race results" />
</p>

## Highlights

- **Live races for up to 4 players.** Everyone gets the same board and watches the others' boards
  fill in, in miniature, as they play. Anyone with the link can spectate. To try it alone, open
  **Race → Create room** and paste the invite link into a second window.
- **A Daily Puzzle with a global top 10.** One board per UTC day, the same for everyone.
- **Scores can't be faked.** The server replays every play with the same rules code the browser
  runs, so a solve only counts if the play list really solves the board.
- **Costs close to nothing when idle.** CloudFront, API Gateway WebSockets, one Lambda and one
  DynamoDB table, all pay-per-use and deployed as one CDK app.
- **Tested end to end without a browser.** 195 Vitest tests cover the rules, the server against
  an in-memory store, the layout, the drawing code and every screen, and prove each stage solvable.
- **The original lives on.** The 2011 Android Java source is kept in [`java/src`](java/src), and
  the 15 original stages are reproduced exactly.

## How to play

Make the whole 10×10 board a single color. Pick a color at the bottom, then tap any tile:
that tile and every tile of its color touching it (not diagonally) turn into the picked color.
Each stage gives you a limited number of plays. You can take back your last play once.

- **Puzzle**: 30 hand-made stages, untimed, then endless random boards. Pick any stage from the
  stage select screen; beaten stages are checked.
- **Quick Play**: a 16×16 random board with 30 plays, 90 seconds and two power-ups:
  **Bomb** (×2, the 3×3 square around the tapped tile plus one tile out from each side takes your color) and **Swap** (×1, every
  tile of the tapped tile's color becomes your color). Tap a power-up to arm it, then a tile; a
  use costs a play like any other tap. Each board shows a **par** (the plays a greedy bot needs
  on it without power-ups); your best is remembered.

- **Daily Puzzle**: one 14×14 board per UTC day, the same for everyone, 30 plays, untimed. Solve
  it and your play count goes on the global top 10.
- **Race**: up to 4 players get the same 12×12 board: 25 plays, 90 seconds, no undo. You see the
  other players' boards live, in miniature. Share the room code or invite link. Anyone who joins
  a full room or a race in progress watches. Ranking: solved first by fewest plays, then by who
  finished first; then the unsolved, by how much of the board they flooded.

Progress and settings are saved in the browser. With a mouse, hovering a tile outlines the group
a click would repaint. **Color symbols** (menu toggle) puts a distinct shape on every color for
players who can't tell some colors apart.

Keyboard: `1`–`6` pick a color, `B`/`S` arm bomb/swap, `Z`/`Backspace` undoes, `R` restarts the
stage, `Enter`/`Space` continues after a result, `Esc` disarms or goes back, `S` on the menu
toggles color symbols.

## Architecture

![AWS architecture: players load the game from Amazon CloudFront backed by a private S3 bucket, and open a WebSocket to an API Gateway WebSocket API. One Lambda function handles connections and messages, replays every play with the shared rules, stores rooms, connections and daily scores in a DynamoDB single table with TTL, and pushes accepted plays back to every player through API Gateway. CloudWatch Logs and AWS Budgets cover monitoring and cost.](docs/architecture.png)

The diagram is drawn in [`docs/architecture/diagram.html`](docs/architecture/diagram.html): update it when
`infra/` changes, then re-render it with `node docs/architecture/render.mjs`.

Everything is pay-per-use, with no always-on compute, so the idle cost is close to $0. The
whole stack is one CDK app in [`infra/`](infra). The design, the protocol and the data model are
in [`docs/SPEC-online.md`](docs/SPEC-online.md).

## Decisions and tradeoffs

- **The server replays every play with the browser's own rules.** `src/game` has no DOM code,
  so the Lambda bundles the same `Board` and flood fill. Each race play is re-applied
  server-side, and a daily score only counts if its full play list solves that day's board.
  The browser can't claim a solve it didn't make, and nobody wrote the rules twice.
- **Seeds, not boards.** A race or daily board is just a 32-bit seed. Every client generates the
  same board locally, so the start message is a few bytes. After that, each play sends the
  board as 12 row strings, small enough to send in full on every play.
- **Optimistic local play.** Your own taps paint immediately. The server confirms each one with
  a play index (`n`), so duplicated or reordered sends can't double-count. If the server refuses
  a play, the client snaps back to the server's board.
- **No timers on the server.** A race stores `startsAt`. The 90-second limit is enforced lazily
  (late plays are refused), and "race over" is derived from state on both sides. Nothing has to
  wake up when a race ends, so no scheduler or step function is needed.
- **WebSockets here, polling elsewhere.** A race updates several times a second and every player
  needs every other player's moves, which suits push. API Gateway bills per message and per
  connected minute, so idle lobbies cost almost nothing. (For a chat app with slow traffic I chose
  short polling instead; the right answer depends on the update rate.)
- **Single-table DynamoDB with conditional writes.** Joins check the room's capacity atomically.
  Each play is appended only if the stored play count matches (`size(moves) = :n`). Rooms,
  members and connections expire by TTL, so there's no cleanup job.
- **Guardrails for a public demo:** stage throttling, a 4 KB message cap, names picked from fixed
  word lists (no free text to moderate), vowel-free room codes (no accidental words), and an
  AWS Budget alarm on the account.

## Development

Needs Node.js 22 or newer. For `npm run dev` against a deployed server, put `VITE_WS_URL=wss://…/live` in `.env.development.local`.

```sh
npm install
npm run dev        # play at http://localhost:5173
npm test           # 195 tests: rules, server, layout, drawing and screens (Vitest)
npm run build      # typecheck + production build into dist/
npm run deploy     # build, then deploy the CDK stack (needs AWS credentials)
npm run smoke -- wss://…/live   # two bots race against a deployed server
npm run stages     # regenerate stage data: stagesOriginal.ts from the Java, stagesExtra.ts from patterns
```

## Layout

| Path | What it is |
| --- | --- |
| `src/game/` | Rules with no drawing code: board and flood fill, game session (plays, timer, stage progression), stage data, saved progress, and a solver that the tests use to prove every stage is solvable within its budget |
| `src/render/` | Canvas drawing and the 480×800 layout, using the original's screen proportions |
| `src/screens/` | Splash, menu, stage select, tutorial and game screens |
| `src/game/race.ts` | Online rules shared with the server: seeded boards, replay checks, ranking, names and room codes |
| `src/net/` | Message protocol (shared) and the browser WebSocket client |
| `src/main.ts` | Canvas setup, game loop, input and screen switching |
| `server/` | Lambda handler: room and daily logic behind `Store`/`Sender` interfaces, DynamoDB store, tests with an in-memory store |
| `src/testing/` | Test fakes: a recording canvas, storage and a navigator, so screens are tested without a browser |
| `infra/` | AWS CDK app: S3 + CloudFront, WebSocket API, Lambda, DynamoDB |
| `java/src/` | The original 2011 Android source (decompiled) |

## Stages

Stages 1–15 are the 2011 originals (10×10). Stages 16–30 are new, generated from patterns in
`scripts/generate-extra-stages.mjs`, on 10×10, 12×12 and 14×14 boards. Fewest plays needed per
stage, from `src/game/solver.ts` (budget in parentheses where it differs):

- 1–15: 1, 2, 3, 4, 4, 4, 3, 3, 4, 5 (7), 5, 6 (7), 3 (4), 4, 3
- 16–30: 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 8, 9 (10), 9 (10)

`solver.test.ts` checks these numbers, so a stage can't quietly become impossible.

## Differences from the original

- **Art**: the original PNG images and the Molot font were not in the source, so tiles, frames and
  buttons are drawn in code and text uses the free Russo One font. Colors are the same hues,
  toned down, and tiles are flat with a small gap so same-color groups read as shapes.
- **Timer**: only random boards are timed. The original ran a 90-second clock on every stage,
  including puzzles that must be solved perfectly.
- **New**: saved progress and stage select, one-step undo, par on random boards, hover preview,
  feedback for a tap that changes nothing, color symbols. The original forgot everything on exit.
- **Quick Play** is now 16×16 with power-ups and 30 plays. Puzzle mode's endless stages after
  stage 15 keep the original's 10×10 board and 22 plays, without power-ups.
- **Tutorial**: the original was three images; it is now three drawn pages covering the same rules.
- **Random boards**: the original meant to clump colors together but had a bug that left random
  boards as pure noise. The port does the clumping (see `Board.blur`).
- **Menu button and keyboard**: the original used Android's Back button; there is now an on-screen
  Menu button. The Quit button is gone, since a web page can't close itself.
- **Timer**: pauses while the tab is hidden.

## License

[MIT](LICENSE), including the original 2011 Java source. The Russo One font is loaded from Google Fonts
under the SIL Open Font License.
