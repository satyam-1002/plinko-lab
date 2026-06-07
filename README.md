# 🎯 Plinko Lab — Provably Fair

A fully provably-fair Plinko game built for the **Daphnis Labs Full-Stack Developer Intern** take-home assignment.

## Live Links

| Resource | URL |
|----------|-----|
| **Live App** | https://plinko-lab.vercel.app *(deploy to update)* |
| **Verifier** | https://plinko-lab.vercel.app/verify |
| **Example Round** | https://plinko-lab.vercel.app/verify?serverSeed=b2a5f3f32a4d9c6ee7a8c1d33456677890abcdeffedcba0987654321ffeeddcc&clientSeed=candidate-hello&nonce=42&dropColumn=6 |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Push database schema
npx prisma db push

# 3. Generate Prisma client
npx prisma generate

# 4. Start dev server
npm run dev
# → http://localhost:3000

# 5. Run tests
npm test
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | SQLite or PostgreSQL connection string | `file:./dev.db` |

For PostgreSQL: `DATABASE_URL="postgresql://user:pass@host:5432/plinko"`

---

## Architecture

```
plinko-lab/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── rounds/
│   │   │   │   ├── commit/route.ts   POST: create round + commit
│   │   │   │   ├── route.ts          GET:  recent rounds
│   │   │   │   └── [id]/
│   │   │   │       ├── route.ts      GET:  round details
│   │   │   │       ├── start/        POST: run game with clientSeed
│   │   │   │       └── reveal/       POST: reveal serverSeed
│   │   │   └── verify/route.ts       GET:  deterministic recompute
│   │   ├── verify/page.tsx           Public verifier page
│   │   ├── layout.tsx
│   │   ├── page.tsx                  Game entry
│   │   └── globals.css
│   ├── components/
│   │   ├── PlinkoGame.tsx            Root game component + state
│   │   ├── PlinkoBoard.tsx           Canvas animation
│   │   ├── GameControls.tsx          Commit/start controls
│   │   ├── RoundLog.tsx              Session history
│   │   └── VerifierClient.tsx        Verifier UI
│   └── lib/
│       ├── crypto.ts                 SHA-256, xorshift32, commit-reveal
│       ├── engine.ts                 Peg map, path, payout
│       └── db.ts                     Prisma singleton
├── prisma/schema.prisma
└── __tests__/engine.test.ts
```

**Data flow per round:**
1. `POST /api/rounds/commit` → server picks `serverSeed` + `nonce`, stores secretly, returns `commitHex`
2. Player picks `clientSeed`, `betCents`, `dropColumn`
3. `POST /api/rounds/:id/start` → server computes `combinedSeed`, runs deterministic engine, returns `binIndex` + path (serverSeed still hidden)
4. Animation plays on client
5. `POST /api/rounds/:id/reveal` → `serverSeed` now revealed; player can verify

---

## Fairness Specification

### Commit-Reveal Protocol

```
commitHex    = SHA256(serverSeed + ":" + nonce)
combinedSeed = SHA256(serverSeed + ":" + clientSeed + ":" + nonce)
```

- `serverSeed`: 32 random bytes (hex), generated server-side before round
- `nonce`: random integer, also server-side
- `clientSeed`: free-form string from the player — their contribution
- `commitHex` is published **before** play; `serverSeed` revealed **after** play
- Player can verify no manipulation occurred: pre-committed seed cannot retroactively change after they provide clientSeed

### Hash / PRNG Details

| Property | Value |
|----------|-------|
| Hash function | **SHA-256** via Node.js `crypto` module |
| PRNG algorithm | **xorshift32** |
| PRNG seed | First 4 bytes of `combinedSeed` interpreted big-endian as `uint32` |
| PRNG output | `state / 2^32` → uniform `[0, 1)` |

**xorshift32 algorithm:**
```
x ^= x << 13
x ^= x >>> 17
x ^= x << 5
return x >>> 0    // unsigned
rand() = x / 0x100000000
```

### Peg Map Generation

- 12 rows; row `r` has `r+1` pegs
- `leftBias[r][p] = round(0.5 + (rand() - 0.5) * 0.2, 6 dp)`
- Biases naturally fall in `[0.4, 0.6]`
- `pegMapHash = SHA256(JSON.stringify(pegMap.rows))`
- PRNG stream: peg map first, then row decisions — **same order every time**

### Path Computation

```
adj = (dropColumn - floor(12/2)) * 0.01
bias' = clamp(leftBias[r][min(pos, r)] + adj, 0, 1)
rnd = rand()
if rnd < bias' → Left; else → Right, pos++
```

`binIndex = final pos (count of Right moves)`

### Rounding

All `leftBias` values rounded to **6 decimal places** via `parseFloat(raw.toFixed(6))` before JSON serialization, ensuring `pegMapHash` is stable across independent runs.

---

## Test Vectors

The following reference inputs are validated in unit tests:

```
serverSeed  = b2a5f3f32a4d9c6ee7a8c1d33456677890abcdeffedcba0987654321ffeeddcc
nonce       = 42
clientSeed  = candidate-hello
dropColumn  = 6

commitHex   = bb9acdc67f3f18f3345236a01f0e5072596657a9005c7d8a22cff061451a6b34  ✅
combinedSeed= e1dddf77de27d395ea2be2ed49aa2a59bd6bf12ee8d350c16c008abd406c07e0  ✅

First 5 rand() values:
  0.1106166649  ✅
  0.7625129214  ✅
  0.0439292176  ✅
  0.4578678815  ✅
  0.3438999297  ✅

Row 0:  [0.422123]           ✅
Row 1:  [0.552503, 0.408786] ✅
Row 2:  [0.491574, 0.468780, 0.436540] ✅

Final binIndex (col 6, center): 6  ✅
```

Run tests: `npm test`

---

## Payout Table

Symmetric, edge-heavy multipliers for bins 0–12:

| Bin | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|-----|---|---|---|---|---|---|---|---|---|---|----|----|----|
| **Mult** | 16x | 9x | 4x | 2x | 1.5x | 1.2x | 1x | 1.2x | 1.5x | 2x | 4x | 9x | 16x |

---

## Easter Eggs

| Shortcut | Effect |
|----------|--------|
| `T` key | **TILT mode** — board rocks ±5° with vintage arcade filter |
| Type `open sesame` | **Dungeon theme** — torchlight radial vignette + warm amber palette for one session |
| Three consecutive center (bin 6) hits | **Golden Ball** — next ball uses golden gradient trail |
| *(Debug grid `G` — planned, not shipped)* | |

---

## AI Usage

### Where AI Was Used

**1. Initial architecture planning (Claude Sonnet)**
- Prompt: *"Design a commit-reveal fairness protocol for Plinko using SHA-256 and xorshift32. The spec says: [pasted assignment]. Outline the data flow."*
- Used: Overall flow of commit → start → reveal, API endpoint structure
- Changed: Decided to keep it as 3 separate POST calls rather than combining start+reveal, for clearer auditability

**2. xorshift32 implementation verification**
- Prompt: *"Implement xorshift32 in TypeScript seeded from the first 4 bytes (big-endian) of a hex string. Verify against these test vectors: [spec values]."*
- Used: Core algorithm; verified bit-for-bit against spec
- Changed: Added zero-seed guard (`|| 1`) since xorshift32 has a fixed point at 0

**3. Canvas animation scaffolding**
- Prompt: *"Write a requestAnimationFrame loop that animates a ball along waypoints on a 520x560 canvas. Include radial gradient for ball, confetti particles."*
- Used: Basic loop structure and particle system
- Changed: Rewrote waypoint generation to correctly follow the discrete peg positions matching the deterministic engine

**4. CSS design system**
- Prompt: *"Create a dark arcade game CSS theme with CSS variables, Space Mono font, amber accent color."*
- Used: Color palette foundation
- Changed: Added dungeon/tilt theme classes, refined spacing

**5. Unit test structure**
- Prompt: *"Write Jest tests for this engine verifying the official spec test vectors."*
- Used: Test structure and most assertions
- Changed: Added additional determinism tests, zero-seed guard test, edge symmetry test

### Summary

AI saved ~3 hours on boilerplate (Canvas animation scaffolding, CSS variables, test structure). All cryptographic primitives were hand-verified against the spec test vectors. The deterministic engine path was written manually to ensure correctness.

---

## Time Log

| Phase | Time |
|-------|------|
| Reading spec + architecture design | 45 min |
| `crypto.ts` + `engine.ts` + test vectors | 90 min |
| API routes (commit/start/reveal/verify) | 60 min |
| Prisma schema + DB wiring | 30 min |
| Canvas board + animation | 90 min |
| Game controls + keyboard UX | 45 min |
| Verifier page | 45 min |
| Easter eggs + polish | 30 min |
| README + cleanup | 30 min |
| **Total** | **~8 hours** |

### What I'd Do Next

1. **True physics**: Integrate Matter.js for realistic ball bounce while keeping discrete decisions authoritative
2. **WebSocket real-time log**: Push new rounds to all connected clients
3. **CSV export**: Downloadable round hash log
4. **Multiplayer mode**: Shared session where multiple players watch the same ball drop
5. **PostgreSQL + connection pooling**: Production-ready with PgBouncer or Neon
6. **E2E tests**: Playwright test covering commit → play → verify flow

---

## Scripts Reference

```bash
npm run dev          # Start development server
npm run build        # Production build
npm run start        # Start production server
npm test             # Run unit tests
npm run db:push      # Push schema to DB
npm run db:generate  # Generate Prisma client
npm run db:studio    # Open Prisma Studio
```

---

*Built with Next.js 14, TypeScript, Prisma + SQLite, Canvas API*
