# Spec: Race mode and Daily Puzzle

Status: shipped (milestones 1–6 done; live at https://d2aakn1vwas6fx.cloudfront.net). This spec covers the online features added to the
browser game, and the AWS stack that hosts them.

## Goals

1. **Race:** 2–4 players get the same random board and race to flood it. Anyone with the link
   can watch live.
2. **Daily Puzzle:** one seeded board per UTC day, the same for everyone, with a global
   leaderboard ranked by fewest plays.
3. **Live demo, near-zero cost:** fully serverless, with nothing running when nobody is playing.
   The whole stack should cost cents a month at portfolio traffic.
4. **One set of rules:** the server checks every play with the same `src/game` code the browser
   runs. Nobody can claim a solve they didn't make.

Out of scope for now: accounts, chat, power-ups in races, ranked matchmaking with strangers,
and replays in the UI (move lists are stored, so replays can come later).

## Player experience

### Race

- **Menu → Race → Create room** makes a room with a 4-letter code (e.g. `KQZT`) and shows a
  lobby: the code, a **Copy invite link** button (`…/?room=KQZT`) and the players who joined.
- Opening an invite link, or **Menu → Race → Join with code**, joins the lobby. Each player
  gets a random two-word name (e.g. "Brisk Otter"), kept in the browser for next time.
- A room holds up to **4 players**. Anyone who joins a full room or a race already in
  progress becomes a **spectator** (up to 8 per room).
- The **host** (the room's creator; if they leave, the next player who joined) presses
  **Start**. A 3-second countdown runs, then everyone gets the same 12×12 board.
- **Rules:** the usual flood-fill tap, 25 plays, 90 seconds, no undo, no power-ups.
- While racing, each player sees their own board on top and the other players' boards
  live, in miniature, under the color picker, with their play counts. Spectators see all
  boards side by side.
- A player is **finished** when their board is solved, or when they run out of plays or time.
  The race ends when everyone has finished or the 90 seconds are up.
- **Ranking:** solved players first, by fewest plays, then by quickest finish. Then the
  unsolved, by most tiles in their largest region.
- The host can start a **Rematch** (new board, same room).

### Daily Puzzle

- **Menu → Daily Puzzle**: a 14×14 board seeded by the UTC date, 30 plays, untimed, with undo.
- On a solve, the client sends the play list. The server replays it, and if it solves the
  board, it records the score: fewest plays, with ties going to whoever got there first.
  A player's better score replaces their older one.
- After a solve the screen shows the top 10 and the player's own rank.

## Architecture

```
 Browser (Vite + Canvas)
   │  static files                      │  wss://  JSON messages
   ▼                                    ▼
 CloudFront ─► S3 (private, OAC)     API Gateway WebSocket API
                                        │ $connect / $disconnect / $default
                                        ▼
                                     Lambda (Node 22, one function, esbuild bundle)
                                        │  imports src/game (shared rules)
                                        ▼
                                     DynamoDB (single table, on-demand, TTL)
```

- **One Lambda** handles all three routes. The handler works only through two interfaces,
  `Store` (DynamoDB) and `Sender` (`postToConnection`), so its logic is unit-tested with
  in-memory fakes.
- **No server timers.** The server stamps each race with `startsAt`. The 90-second limit is
  enforced lazily: a play that arrives after `startsAt + 90s + 2s grace` is rejected. Clients
  run the clock themselves, corrected by the server time each message carries. Ending a race
  needs no scheduler: each client can tell when everyone has finished or time is up, and a
  rematch is allowed once that is true.
- **Why WebSockets here (when arc-philosophy chose polling):** races last 90 seconds, update
  several times a second, and every player needs every other player's board. Polling would
  mean either lag or a lot of requests. WebSockets push each move once to the few
  connections in a room, and API Gateway charges only per message and per connected minute.

### DynamoDB (single table `pk`/`sk`, TTL attribute `ttl`)

| Item           | pk                | sk                 | Holds                                                     | TTL     |
| -------------- | ----------------- | ------------------ | --------------------------------------------------------- | ------- |
| Room           | `ROOM#KQZT`       | `META`             | status, seed, size, plays, startsAt, hostId, playerCount   | 6 h     |
| Room member    | `ROOM#KQZT`       | `MEMBER#<connId>`  | name, role (player/spectator), joinedAt, moves, state     | 6 h     |
| Connection     | `CONN#<connId>`   | `CONN`             | room code (for `$disconnect`)                              | 6 h     |
| Daily score    | `DAILY#2026-12-11`| `PLAYER#<playerId>`| name, plays, moves, at                                    | 40 days |

The daily top 10 is a query of the day's partition, sorted in the Lambda. A day holds at most a
few thousand items at demo traffic. If that ever grows, a GSI on `plays` is the next step.

Concurrency: joining checks `playerCount < 4` on the room item atomically. Each play is a
conditional update (`size(moves) = :expected`), so duplicate or reordered sends can't
double-count.

### Protocol (JSON over the WebSocket, `action` field routes in `$default`)

Client → server:

| action        | fields                         |
| ------------- | ------------------------------ |
| `create`      | `name`                         |
| `join`        | `room`, `name`                 |
| `start`       | (host only)                    |
| `play`        | `x`, `y`, `color`, `n` (play index) |
| `leave`       |                                |
| `dailySubmit` | `day`, `playerId`, `name`, `moves` |
| `dailyTop`    | `day`, `playerId`              |
| `ping`        |                                |

Server → client: `room` (full room snapshot: code, status, seed, startsAt, members with their
board rows and play counts), `progress` (one member's new rows/plays/state), `error`
(`code`, `message`), `daily` (top 10 + your rank), `pong`. Every message carries `now`
(server ms) for clock sync.

Boards travel as row strings (`"RYGBKW…"`), 144 characters for 12×12, so a full room snapshot
stays far under the 32 KB WebSocket frame limit.

### Abuse and cost guardrails

- API Gateway stage throttling: 20 req/s steady, burst 50, across the API.
- Messages over 4 KB are rejected. Names come from a fixed word list, and the server
  checks them against it. Room codes use 4 letters with no vowels (no accidental words),
  20⁴ = 160,000 codes.
- Rooms, members and connections expire through TTL, so nothing piles up.
- Daily submissions are re-verified by replay. A score can't beat what the play list proves.
- A $5/month AWS Budget on the account (one exists already) emails at 80%.

## Code layout

| Path                    | What                                                          |
| ----------------------- | ------------------------------------------------------------- |
| `src/game/race.ts`      | Pure rules shared by client and server: seeded boards, replay, ranking, daily seed |
| `src/net/protocol.ts`   | Message types (shared)                                        |
| `src/net/client.ts`     | Browser WebSocket client with reconnect and clock offset      |
| `src/screens/race*.ts`  | Race lobby, race and spectate screens                         |
| `src/screens/daily.ts`  | Daily Puzzle screen + leaderboard                             |
| `server/`               | Lambda handler, `Store` (DynamoDB) and `Sender` implementations, tests |
| `infra/`                | AWS CDK app: S3 + CloudFront site, WebSocket API, Lambda, DynamoDB |

The deployed site reads `config.json` (written by the CDK deploy) to find the WebSocket URL.
`npm run dev` uses `VITE_WS_URL` instead.

## Milestones

1. Shared race rules + tests.
2. Server handler + in-memory tests (create/join/start/play/leave/daily).
3. CDK stack, deployed. Smoke test with two scripted clients.
4. Race screens in the client. Play a real race in two tabs.
5. Daily Puzzle + leaderboard.
6. README: live link, GIF, architecture diagram, tradeoffs.
