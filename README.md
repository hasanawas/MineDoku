# MineDoku

A mining logic puzzle. Each mine is a square grid split into pastel-coloured **veins**,
and each vein hides one treasure. Use logic, not luck, to dig them all up.

## Rules

1. Every **row** has exactly one treasure.
2. Every **column** has exactly one treasure.
3. Every **colour** has exactly one treasure.
4. Treasures never **touch**, not even corner to corner.

So when you find a treasure, you can cross out its row, its column, its colour and
the 8 boxes around it. Tap a box once to cross it out, twice to dig, three times to
clear. Every puzzle has one answer you can reach without guessing.

## Treasures

Ten treasures, from common to rare: Silver, Gold, Garnet, Topaz, Fossil and Platinum
from level 1, then Emerald (level 9), Sapphire (21), Ruby (31) and Diamond (41). Each
colour hides one, drawn by rarity, and a treasure is always in the mine on the level
it unlocks. Mythical treasures unlock at levels 50, 75, 100 and 150 (Ancient Treasure
Chest, Golden Pharaoh Mask, Dragon Egg, Crown of the Mountain King) and then keep
turning up: about 1 mine in 3 has a fragment (5 complete a Mythical) and about 1 in 15
a whole one. Completing one pays gold and diamonds and earns stars (Bronze, Silver,
Gold at 1, 3 and 6, each +25% pay); one Mythical a week is in season with more
fragments, and a Lucky lamp ad puts a fragment in the current mine. The Treasure Book
(top bar) shows every treasure, Mythical progress and the two collection sets. When a mine is cleared, dynamite
blasts the way to the next level. See src/core/treasures.js.

## Endless levels

Levels never run out. Level N is always built from the same seed, so everyone gets the
same mine for the same level. The mine has four layers, which take turns (round robin)
once unlocked:

| Layer | Joins at level | Grid | What it needs |
| --- | --- | --- | --- |
| Soft Soil | 1 | 5×5, 6×6 | Last spot left in a line or colour |
| Hard Soil | 9 | 6×6, 7×7 | A colour stuck in one row or column |
| Hard Rock | 21 | 7×7, 8×8 | Testing a spot: would it block a whole line? |
| Solid Rock | 41 | 7×7, 8×8 | Several colours squeezed into the same rows |

Levels are built in a Web Worker (`src/core/worker.js`), and the next one is prepared
while you play. You blast through to the next level with dynamite.

## Screens

- **Landing**: an animated miner slides down the shaft and searches with his headlamp,
  with one button to play the next level (`src/ui/miner.js`).
- **Game**: lives, gold and diamonds, the board, Compass and Treasure Map, and an ad banner.
- **Settings** (gear icon): sound effects, music, auto-cross, and your collection of finds.

## Lives

Each level starts with 3 lives. Digging where nothing is buried costs one. With none left,
the player can watch an ad or pay 1 diamond for another life, or restart the level.

## Sound

Small sounds are synthesised in the browser with the Web Audio API
(`src/services/sound.js`); the bigger effects are generated files in `src/assets/sfx/`.
The background music is a calm public-domain (CC0) cave loop in `src/assets/music/`. Finds play a chime and
show a word of encouragement. Both can be muted in Settings.

## Rewards and power-ups

All numbers live in `src/core/economy.js`.

- Clearing a mine pays gold; Solid Rock also pays a diamond. Levels 1-10 pay double gold
  plus a diamond every other level, and levels 11-20 pay 1.5x, so it's easy at the start
  and harder later. Clearing without power-ups adds a bonus.
- When a mine is cleared, its **Dynamite blasts**. Any loose gold nuggets (+5 gold) or gems
  (+1 diamond) hidden in the 8 boxes around it are collected. Loot is more common early on.
- **Compass** (40 gold): shows your next move and explains it.
- **Treasure Map** (3 diamonds): reveals where one colour's treasure is. Rare on purpose.
- New players get a starter pack (3 Compasses, 1 Treasure Map), gifts at levels 2, 3, 5,
  10, 15 and 20, then every 25 levels, and a 7-day daily chest.

## Ads

`src/services/ads.js` has three slots: rewarded ads (a free Compass, up to 3 a day, or
double gold after a level, up to 5 a day), a between-level ad (never before level 12,
then at most every 3 levels) and a home-screen banner. No ad network is connected yet:
`MODE = 'placeholder'` shows mock ads so the flow can be tried, and `'off'` hides them.

## Run it

No install needed. Requires Node 18 or newer.

```sh
npm start        # play at http://localhost:5173
npm test         # checks levels are unique and solvable by logic, plus the reward rules
```

## Hosting (free)

Pushing to `main` deploys the game to GitHub Pages through `.github/workflows/pages.yml`.
Turn it on once in the repository under **Settings → Pages → Source: GitHub Actions**.

## Accounts and saving

Each phone gets its own account automatically (Supabase, no email or password) with a unique
username, and players can add their name in Settings. Progress is saved on the phone and synced.
Setup steps: [docs/supabase-setup.md](docs/supabase-setup.md).

## Project layout

```
index.html, styles.css     the page
src/core/                  puzzle rules, solver, generator, level schedule, economy (no DOM)
src/ui/                    the game screens and artwork
src/services/              auth, save data (Supabase seam) and ads
scripts/                   local server
tests/                     node:test checks
```

## 3D

The mine, the cart ride between levels and the treasures are drawn in 3D with
[three.js](https://threejs.org) (MIT licence), vendored in `src/vendor/three` so
there is still no build step. Everything is built from code in `src/three`, so
there are no model files. Without WebGL the game falls back to the flat drawings.

## Credits

- The miner's face is the "Infinite" 3D head scan by Lee Perry-Smith, licensed
  CC BY 3.0. Details and the changes made are in `src/assets/miner/CREDITS.md`.
- Music: "Gem" from *Crystal Caverns* by Tsorthan Grove (CC0), see `src/assets/music/CREDITS.md`.

## Android app (Google Play)

`.github/workflows/android.yml` wraps the game with Capacitor 8 (targets Android 16 / API 36) and,
on every push to main, builds a signed release bundle (`.aab`, for Play Console) and a signed `.apk`
(to install on a phone). Download them from the workflow run's Artifacts. Signing uses the repository
secrets `ANDROID_KEYSTORE` (the upload key as base64) and `ANDROID_KEY_PASSWORD` (alias `minedoku`).
Privacy policy: `privacy.html` (served by GitHub Pages).

Ads in the Android app are Google AdMob (`@capacitor-community/admob`, vendored in `src/vendor/admob/`):
rewarded, interstitial and a game-screen banner, with Google's consent form where required.
IDs live in `src/services/ads-config.js` (Google's test IDs until the real ones are set). The website keeps mock ads.
