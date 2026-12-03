# CLAUDE.md

Two clicker games that are one game underneath. `apps/potatoes` is Small
Potatoes (a farm, then the potato's whole journey to the table and back); `apps/puppies` is Puppy Mill (a kennel, then the
dogs getting out of it and getting home). They share `packages/sim` outright: same numbers, same
cost curves, same balance. What differs is every word and every pixel. Vite +
React + TypeScript, no backend. `npm run dev` (potatoes, :5173) /
`dev:puppies` (:5174) / `test` / `typecheck` / `build`.

## The split

| You want to change | Edit | Affects |
| --- | --- | --- |
| Balance, cost curves, mechanics, offline model | `packages/sim` | both games |
| What something is *called* | `apps/<game>/src/theme.ts` | one game |
| Art, scenes, layout, colour, copy | `apps/<game>/src/` | one game |

If a change lands in two places, it's probably in the wrong place. The point of
the monorepo is that retuning a rung is one edit.

## Map

| Want to change… | File |
| --- | --- |
| Number formatting, tier coins, the `Yield` brand | `packages/sim/src/numbers.ts` (drawn by `components/Coin.tsx`, art in `render/coin.ts`) |
| Seeded randomness | `packages/sim/src/rng.ts` |
| Theme seam, `named()` | `packages/sim/src/theme.ts` (tests use `reference-theme.ts`) |
| Worlds, their order, gates, rungs, lands, upgrades | `packages/sim/src/solo/content.ts` |
| Which worlds the strip shows: circles, and what a line has seen | `CIRCLE_STARTS` in `content.ts`, `knownCircles` in `economy.ts` |
| Rates, prices | `packages/sim/src/solo/economy.ts` |
| What a caught moment pays, how often they come (`momentReward`, `momentGap`) | `economy.ts`; the clock and the golden ball/potato are `components/Moment.tsx` (`?moment` for one every few seconds) |
| A scene's own catchable moment (the porch snatch) | `catchAt` on the scene, e.g. puppies `render/porchScene.ts` |
| Every sound, vibration, mute | `apps/<game>/src/sound.ts` (synthesised, no files) |
| Time, commands, whether a gate is pending (`advance`, `applySiteCommand`, `gatePending`) | `packages/sim/src/solo/site.ts`, types in `state.ts` |
| Weather | `packages/sim/src/solo/weather.ts` |
| Heirlooms and perks | `packages/sim/src/solo/prestige.ts` |
| Save/load, old-id migrations | `packages/sim/src/solo/persist.ts` |
| Headless player for tuning | `packages/sim/src/solo/sim.ts` |
| How long the long game takes | `tools/pace.mts` |
| Screens, the homestead, door strip, arrival cuts, dev back room | `apps/<game>/src/App.tsx` |
| Per-world words: door, shop subtitle, gate line, cut | `apps/<game>/src/worlds.ts` |
| Game loop, autosave | `apps/<game>/src/useFarm.ts` / `useMill.ts` |
| Shop, gate sale screen, upkeep, seeds | `components/FarmShop.tsx` / `MillShop.tsx` |
| The outside world's picture | `render/farmScene.ts` / `millScene.ts` |
| The other worlds' pictures | potatoes: `render/<place>Scene.ts` (store … heap, then `andesScene.ts`, the New World). puppies: `insideScene.ts` (the tunnel), then `back`, `cut`, `fire`, `hill`, `bridge`, `park`, `walk`, `porch`, `steppe` (long ago) |
| What the potato worlds share: the floor, the front-left pile, carriers | potatoes `render/longScene.ts` (puppies has its own for its last three) |
| The people in the larder, kitchen and table, and how tall everything near them is | potatoes `render/figures.ts` (`ADULT`) |
| The pack: the dogs you hold, drawn in every puppy world past the mill | puppies `render/pack.ts` (long ago they're wolves: `Wolves` in `steppeScene.ts`) |
| Which engine world is which puppy place, and every per-world word | `apps/puppies/src/worlds.ts` |
| Every world of a game side by side | `tools/sheet.mjs` |
| Which engine world is which potato place, and every per-world word | `apps/potatoes/src/worlds.ts` |
| Which scene draws | `components/FarmScene.tsx` / `MillScene.tsx` |
| The fall half of an arrival cut | `render/crossing.ts`, `components/CutFall.tsx` |
| Sprites and icons | `render/art.ts` (char grids), `render/pixel.ts` |
| Producer art changing with upgrades | `apps/<game>/src/marks.ts` |
| Screenshot a seeded save | `tools/shot.mts` |

Worlds are `WORLDS` in `solo/content.ts`, one depth: `SiteState.depth` indexes
it, and everything up to it is open and producing. Each world past the first
opens with the gate upgrade `WORLD_GATE` names, bought at the bottom of the
ladder before it. From the void on, each world's first rung is priced past
what a run earns without enough seeds behind it, so which generation reaches
which world is set by price alone (`tools/pace.mts`). The wild is the exception:
its gate is `secret` (free, never in the shop) and opens on the purchase that
brings every earlier rung to a hundred; it starts a new circle, and each
hand-down made from inside it (`returns`) makes its rungs stronger. Adding a world is engine content, a `worlds.ts` entry
and a scene per app.

## Theming

`packages/sim` speaks neutral vocabulary (`stock`, `condition`, `patch`,
`hauler`, `machine`) and owns the ids, numbers and mechanics. Each app's
`src/theme.ts` supplies the words, reached through the `@clickers/theme` alias
in its `vite.config.ts` and `tsconfig.json`; that alias is the only thing that
makes a build one game rather than the other. Adding a rung is an engine change
plus one line per theme; retuning is engine only. A theme that falls behind
throws at startup (`named()`) rather than showing a player `undefined`.

## The games are allowed to diverge

Scenes, components, styles and copy are per-game, and the two pictures are
different on purpose (the farm is a landscape, the mill a building). The scenes
agree only on the producer ids they switch on.

## Gotchas

- The world strip shows only what `knownCircles` says the line has seen. Anything
  a player sees that maps over `WORLDS` gives away how many worlds there are, and
  that the wild exists.
- The app shells are copies, not shared: `App.tsx`, the shop and the hooks
  exist once per game, so a behaviour fix there usually belongs in both.
- `depth` (this run, back to 0 on a hand-down), `reached` (deepest any
  generation got) and `world` (where you're looking) are easy to mix up.
- Reusing an id retired in `OLD_IDS` (`persist.ts`) hands old saves something
  they never bought.
- The engine's world ids are just slots in both games: `inside` is the potato
  store and the puppy tunnel, `void` the supermarket and the hill. Name scenes
  and art after the place, and look the slot up in the header of the app's
  `worlds.ts`, or you'll draw a void in the supermarket.
- Puppy scenes past the tunnel size the pack against their world's first rung
  (`first` on the scene). Point it at the wrong rung and the strip is empty or
  always full, and spending stops moving it.
- The larder, kitchen and table are drawn at the size of the family sat at the table, not at the
  farm's. A rung sprite from `art.ts` stood in one of them is a shop icon next to a door: a waiter
  the size of a dinner plate. People there come from `figures.ts`, and doors, worktops and table legs
  are multiples of its `ADULT`.
- Only the deepest open world's four buildings are sold (`landsFor`); earlier
  worlds' count at half per gate past them (`LAND_CARRY`), so a site's defences
  thin at every gate. Pricing a world's buildings so the first level isn't cheap
  on arrival leaves that world thinly defended.
