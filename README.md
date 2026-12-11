# Holiday Glitch: Repair the Lights
<img width="1508" height="747" alt="Screenshot 2026-12-11 at 12 50 37" src="https://github.com/user-attachments/assets/764a1256-ceb0-450c-b1e6-0f9c228fc49a" />

A Frontend Queens holiday challenge built with TypeScript, Effect UI, and Effect. The North Pole workshop has gone dark. Remember its light patterns to bring all five circuits back online.

## Run locally

Use Node.js 22.12+ (or Node.js 24 LTS).

```sh
npm ci
npm run dev
```

`npm run build` type-checks and builds the static site to `dist/`. Run `npm run preview` to serve that build locally. There’s no backend, account, or API key.

## Deploy to GitHub Pages

In the repository’s **Settings → Pages**, set the source to **GitHub Actions**. The deployment workflow builds and publishes `dist/` on pushes to `main`. Production builds use the `/holiday-glitch/` base path, so the app is served at [violinapopova.github.io/holiday-glitch/](https://violinapopova.github.io/holiday-glitch/).

## How to play

1. Select **Start repair** and watch the bulbs flash. The first pattern has three flashes. The same bulb can flash twice in a row.
2. When **Your turn** appears, click or tap the bulbs in order. With focus inside the game, you can also press **1–4**, or use **Tab** and **Enter**.
3. If you miss a step, **Retry pattern** replays the same round. After a successful round, **Next circuit** adds one flash. Complete all five rounds to restore the workshop.

After a win, the summary shows your repaired circuits, longest pattern, and missed guesses. Choose **View workshop** or press **Escape** to keep looking at the lit workshop. **Play again** starts a fresh pattern, and **Reset** returns to the start even in the middle of playback.

Each bulb has a distinct symbol as well as a color; the game doesn’t require sound and honors reduced motion.

## Implementation and tests

Effect UI renders the board and owns the schema-typed model and messages. The rules are pure transitions. An Effect UI Command backed by Effect `Random` generates the sequence; a keyed Subscription runs the Effect Stream that plays it. Leaving playback cancels the subscription, and the model rejects messages from older runs.

Effect UI is pinned to [snapshot `9a74c82`](https://github.com/Effect-TS/ui/tree/9a74c82) with Effect `4.1.6`.

```sh
npm test                       # Effect UI Play harness, fixed patterns, and TestClock
npx playwright install chromium
npm run test:browser           # Desktop keyboard and mobile touch in Chromium
```

To use an installed Google Chrome instead of Playwright’s Chromium, run `PLAYWRIGHT_CHROME=1 npm run test:browser`.
