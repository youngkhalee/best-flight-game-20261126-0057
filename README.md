[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/youngkhalee/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/youngkhalee/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Aurora Run — Dawn Patrol over Solace Bay

An original chase-view flight game for the browser, built for make.fun's
**best-flight-game-20261126-0057** bounty. Plain Canvas and ES modules — no
engine, no build step, no network requests. The terrain, aircraft, rings,
sounds and names are all made in code for this game.

## The game

You are the dawn patrol over **Solace Bay**, flying a scarlet prop plane with
a lit instrument HUD — altitude, speed, heading, vertical speed, fuel,
throttle and damage — through three sorties:

- **Sortie 1 — Bay Rings:** thread 8 golden rings over the bay. Each ring pays
  score, six seconds and a splash of fuel.
- **Sortie 2 — Canyon Thread:** 10 rings thread Ember Canyon, low between the
  rock walls, where a lazy turn is a scrape and a scrape is damage.
- **Sortie 3 — Dawn Approach:** 6 rings home, then a real landing on the
  Solace runway — slow, low, wings level, nose on the centreline. Grease it
  for the full landing bonus.

Flying rewards discipline: throttle burns fuel, banking bleeds speed, flying
slow and steep stalls the wing, and the clock never stops. Synthesised Web
Audio gives you an engine hum that follows the throttle, a chime for every
ring, and a thud you will not enjoy.

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Pitch and bank (mouse also steers) |
| Shift / Q | Throttle up / down |
| Touch | Left/right half banks, top/bottom pitches |
| Enter / click | Start, confirm, restart |
| P / Esc | Pause |
| M | Mute |
| R | Restart the patrol |

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `index.html`.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored `vendor/makefun-game.ts` library, unchanged
from the competition kit.

## Layout

- `game/index.html` — the page and its styles
- `game/src/config.js` — tuning, palette and the three sortie definitions
- `game/src/world.js` — the flight simulation: terrain, rings, fuel, damage, landings
- `game/src/render.js` — the chase camera, terrain renderer, aircraft, instruments and screens
- `game/src/input.js` — keyboard, mouse and touch, in one controls object
- `game/src/audio.js` — synthesised engine, ring, scrape and crash sounds (Web Audio)
- `game/src/random.js` — the seeded RNG and small math helpers
- `game/src/shots.js` — deterministic `?shot=` scenes for the screenshots
- `game/src/main.js` — boot, the fixed-step loop and the screen flow

Screenshots in `screenshots/` are real renders of the running game, captured
headlessly from the `?shot=` scenes listed in `shots.json`.

SPDX-License-Identifier: MIT — see `LICENSE`.
