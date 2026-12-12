# Lanternbound — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/aangerk/roguelike-deckbuilder-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/aangerk/roguelike-deckbuilder-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

An original roguelike deckbuilder in a desktop browser: you are the Keeper of a
drowned lighthouse, climbing its twelve floors while the tide rises behind you.
Every room you clear pays gold and offers a card to draft into your deck. Shop
for better cards, rest to mend or upgrade, take your chances at strange events —
and at the top, the Wickwarden is waiting. One seeded generator builds the
whole climb: the same seed always rebuilds the same tower, the same drafts and
the same enemy intents.

See the bounty: https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). No network request, no build step.

- **Map:** click a glowing room to enter it. Battles and elites pay gold and a
  card draft; rests mend or upgrade a card; shops sell cards, a salve and card
  burning; events are gambles. Floor 12 is the Wickwarden.
- **Fight:** click a card (or press `1`–`5`) to play it for its energy cost;
  click an enemy to target it; `Space` ends the turn. You draw 5 cards a turn
  with 3 energy. The enemy's intent banner always shows its next move.
- **Deck:** `D` (or the Deck button) shows every card you own.
- **Seed:** `?seed=N` fixes the run. `?shot=map|combat|reward|victory|defeat`
  stages that moment with the real rules, for screenshots.

## Mechanics

- **Deckbuilding:** a 10-card starter deck grows by one drafted card per
  cleared fight (choose 1 of 3, or skip for gold alone). Rarities, upgrades at
  rests, and burning a card at the shop all shape the deck.
- **Combat:** Block absorbs damage and expires at the start of your next turn.
  Vulnerable targets take 50% more; Weak attackers deal 25% less; Poison ticks
  down at the start of the afflicted's turn. Strength adds damage to every hit.
  Powers (Wax Heart, Quick Hands) persist for the fight.
- **Enemies:** nine original foes — Cinder Imp, Pale Moth, Wax Golem, Bell
  Wraith, Glass Eel, Tallow Brute, the Glass Knight and Wick Matriarch elites,
  and the Wickwarden, who enrages at half health. Each cycles a readable
  intent pattern of attacks, blocks, buffs and debuffs.
- **Potions:** one slot. Fire Flask deals 12 to an enemy; Swift Draught draws
  2. Elites often drop one.
- **Win/lose:** kill the Wickwarden to light the lantern and win; hit 0 HP and
  the tide keeps you. Both end screens report floors, kills, turns, deck size
  and gold, and offer a new run or a replay of the same seed.

## Program

- `main.ts` — the hand-in program (Node 22, standard library only): it checks
  the entry against the kit's caps, copies `game/` and `screenshots/` to
  `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the kit's
  vendored library, byte-identical to what the scorer rebuilds.
- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  - `random.js` — the seeded RNG (mulberry32) and sampling helpers.
  - `cards.js` — the 19-card catalogue, upgrades, draft pools.
  - `enemies.js` — the nine foes and their intent patterns.
  - `engine.js` — the rules with no DOM: map generation, combat, rewards,
    shop, rest, events, potions, win/lose.
  - `render.js` — drawing only: the tower map, fights, cards, HUD, panels.
  - `shots.js` — screenshot staging plus the greedy autopilot that plays the
    real engine forward to each scene.
  - `main.js` — boot and input: clicks, keys 1–5, Space, D, Esc.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny local static server for `game/` (development only).

## Tests

Verified headlessly against the engine (the same code the browser runs):

- The autopilot wins 8 of seeds 1–30 outright (a hard but fair climb for a
  greedy pilot; a careful player blocks and targets better) and loses the
  rest — no run hangs.
- The reckless pilot (never blocks) dies on floor 1: the defeat path works.
- The same seed played twice produces identical results (map, drafts, shops,
  intents, final stats).
- Shop, rest and event rooms are all entered and resolved in autopilot runs.
- `node main.ts` run twice writes byte-identical `dossier.json`; `game/`
  contains no network reference.

## License

MIT — see `LICENSE`. Copyright 2026 aangerk. Game, art, names and text are
original work drawn with canvas paths at runtime; there are no external assets.
