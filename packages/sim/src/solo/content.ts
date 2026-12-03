/**
 * Content for the homestead: a site you keep, tuned for a run that goes for days
 * and gets reset on purpose.
 */

import { Y, type Yield } from "../numbers.js";
import { named, THEME, type Shape } from "../theme.js";

/**
 * The two places a site exists in.
 *
 * `outside` is the site you started with — yard, sky, weather. `inside` is what
 * the Convergence opens: the core the `ur_form` burrowed into, which you
 * turn out to have been standing on the whole time. After the fold you own both at once. The outside
 * site keeps producing whether you're looking at it or not, and the inside is a
 * fresh ladder with its own shop, its own land, and its own picture.
 *
 * `SiteState.world` is only ever "which one am I looking at". It has no effect
 * on production — see `currentRate`, which sums the lot.
 *
 * `beyond`, `deep` and `origin` follow the same rules, each opened by a gate
 * at the bottom of the ladder before it (see `WORLD_GATE`): a fresh ladder,
 * its own land, its own picture, and everything behind you keeps producing.
 * So do `void`, `end`, `after`, `above` and `home`, each first rung priced past what a
 * run can earn without the seeds of the generations before it — see `LONG_WAY`. `wild` is the
 * secret one: no gate in the shop, it opens itself on a hundred of every rung before it (`WILD`).
 */
export type World = "outside" | "inside" | "beyond" | "deep" | "origin" | "void" | "end" | "after" | "above" | "home" | "wild";

/**
 * Every world in the order you reach them. `SiteState.depth` is an index into
 * this: everything up to and including it is open.
 */
export const WORLDS: readonly World[] = ["outside", "inside", "beyond", "deep", "origin", "void", "end", "after", "above", "home", "wild"];

/**
 * Where each circle of worlds begins. The first is the whole journey; a secret gate starts the next. A
 * player is shown the circle they're in, never how long it is, and a circle walked to its end as finished.
 */
export const CIRCLE_STARTS: readonly World[] = ["outside", "wild"];

/**
 * The upgrade that opens each world, bought in the world before it. Each is
 * gated on ten of the last rung of the previous ladder and costs about that
 * fleet — the `ur_form`'s shape, repeated.
 */
export const WORLD_GATE: Record<Exclude<World, "outside">, string> = {
  inside: "ur_form",
  beyond: "breach",
  deep: "rift",
  origin: "return",
  void: "before",
  end: "ending",
  after: "afterward",
  above: "upstairs",
  home: "homecoming",
  wild: "everything",
};

export type SoloProducerId =
  | "patch"
  | "hand"
  | "rig"
  | "hauler"
  | "machine"
  | "lab"
  | "refinery"
  | "tower"
  | "airship"
  | "reactor"
  | "orbital"
  | "singularity"
  | "fold"
  | "deephand"
  | "face"
  | "well"
  | "main"
  | "chorus"
  | "heart"
  | "second"
  | "echo"
  | "kin"
  | "grove"
  | "tide"
  | "beacon"
  | "third"
  | "spark"
  | "kith"
  | "loom"
  | "vault"
  | "crown"
  | "fourth"
  | "dawn"
  | "elder"
  | "root"
  | "spring"
  | "hearth"
  | "first"
  | "mote"
  | "wisp"
  | "veil"
  | "nebula"
  | "aeon"
  | "fifth"
  | "ember"
  | "ward"
  | "lull"
  | "relic"
  | "legion"
  | "last"
  | "loam"
  | "drone"
  | "moss"
  | "mire"
  | "kinship"
  | "sixth"
  | "flame"
  | "servant"
  | "lid"
  | "broth"
  | "heirs"
  | "seventh"
  | "crumb"
  | "guest"
  | "grace"
  | "feast"
  | "house"
  | "whole"
  | "flint"
  | "ochre"
  | "cairn"
  | "tusk"
  | "herd"
  | "trail"
  | "moon"
  | "cave"
  | "ancestor"
  | "eighth";

export interface SoloProducer {
  id: SoloProducerId;
  name: string;
  blurb: string;
  /**
   * What a damaged one of these is, and what putting it right is called. A
   * hauler breaks; a hand doesn't, and a chorus of other yous really
   * doesn't. Reads as "2 maimed" and "Patch up Hand".
   */
  hurt: string;
  mend: string;
  /** For the tier blurbs, where name + "s" is wrong. */
  plural?: string;
  /** Yield per second, per unit owned, before any multipliers. */
  baseRate: number;
  baseCost: Yield;
  /** Cost of the Nth unit is baseCost * growth^N. */
  growth: number;
  /**
   * Which of the two sites it stands on. Everything `inside` is hidden and
   * unbuyable until the Convergence, which is enforced in `applySiteCommand`
   * rather than only in the shop — the sim is the authority on what a site is
   * allowed to own.
   */
  world: World;
  /**
   * Rate scales with condition health *as well as* being multiplied by it, so
   * restoring condition is a live decision at the top of the ladder instead of a
   * rounding error. Condition only moves on weather events and purchases, so this
   * leaves the rate piecewise-constant — which is what the whole offline model
   * rests on.
   */
  conditionScaled?: boolean;
  /** Rate scales with `generationBonus`. Every site you handed down is still working. */
  generationScaled?: boolean;
  /**
   * Stretches the gap between weather events, per unit owned, on the same
   * `1-(1-p)^n` shape the land buildings use and under the same clamp. Small:
   * a hundred of these must not zero the weather.
   */
  calmPerUnit?: number;
}

/**
 * Twelve rungs, each 8x the output and ~14-18x the price of the one below.
 *
 * The gap is the pace control for the whole run. Payback climbs from 20s at
 * the bottom rung to many hours at the top, so cheap rungs stay buyable filler
 * while expensive ones are things you save days for. Growth is 1.19 rather
 * than the previous 1.16 — the compounding difference across 50+ units is
 * substantial, and the upper-tier base costs are higher too, keeping a
 * determined player busy for several real-world days before the ladder is
 * cleared. `solo.test.ts` is the check on this curve — retune here, run that.
 */
/**
 * The first rung of the void and the end, the rest of each ladder quoted against it. The void is
 * a first generation's wall; the end is the second's. Past that, seeds clear both in a day.
 */
const VOID_COST = 6e34;
const VOID_STEP = 5.5;
const END_COST = 2.4e39;
const END_STEP = 4;
const VOID_LAND = VOID_COST / 40_000;
const END_LAND = END_COST / 40_000;

/**
 * The three worlds past the end, one ladder each: the rung whose ten open it, first rung's price
 * and output, the climb. A rung's payback is inversely proportional to the seeds behind it: a wall
 * for a short line, a slog for a longer one, a day's walk once the line has outgrown it. The wall
 * is the first rung, which you can see and not reach; the gate in is priced off the ten that
 * unlock it, since a pending gate freezes the shop. `tools/pace.mts` measures it.
 */
const LONG_WAY = {
  after: { ids: ["loam", "drone", "moss", "mire", "kinship", "sixth"] as SoloProducerId[], before: "last" as SoloProducerId, cost: 5e57, rate: 1e36, growth: 1.23 },
  above: { ids: ["flame", "servant", "lid", "broth", "heirs", "seventh"] as SoloProducerId[], before: "sixth" as SoloProducerId, cost: 6e68, rate: 1e42, growth: 1.24 },
  home: { ids: ["crumb", "guest", "grace", "feast", "house", "whole"] as SoloProducerId[], before: "seventh" as SoloProducerId, cost: 1.5e76, rate: 1e46, growth: 1.25 },
};
type LongWorld = keyof typeof LONG_WAY;

const LONG_STEP = 5.5;

/** Each of those ladders has the void's shape, rung for rung: price x5.5, output x3, third calms, fourth wants condition, fifth counts generations. */
function longRungs(world: LongWorld): Shape<SoloProducer>[] {
  const { ids, cost, rate, growth } = LONG_WAY[world];
  return ids.map((id, i) => ({
    id,
    world,
    growth,
    baseRate: rate * 3 ** i,
    baseCost: Y.of(cost * LONG_STEP ** i),
    ...(i === 2 && { calmPerUnit: 0.001 }),
    ...(i === 3 && { conditionScaled: true }),
    ...(i === 4 && { generationScaled: true }),
  }));
}

/**
 * The wild: ten rungs with no wall and no let-up. Each costs `step` times the one below for `rise` times
 * the output, a payback a hundred times longer a rung. That's about what one hand-down from inside buys
 * (`RETURN_FACTOR`, seeds, the wild's perk), so a line stands up one more rung per generation: ten of
 * them to clear it. The first rung is small next to the site that opens the place, so standing it up
 * doesn't flood the rest of the ladder the way the kitchen's does. `tools/pace.mts` measures it.
 */
const WILD = {
  ids: ["flint", "ochre", "cairn", "tusk", "herd", "trail", "moon", "cave", "ancestor", "eighth"] as SoloProducerId[],
  // about two days of the site that opens it, for about a twentieth of its output: a long payback on arrival
  cost: 2e91,
  rate: 6e49,
  step: 300,
  rise: 3,
  growth: 1.3,
};

function wildRungs(): Shape<SoloProducer>[] {
  const { ids, cost, rate, step, rise, growth } = WILD;
  return ids.map((id, i) => ({
    id,
    world: "wild",
    growth,
    baseRate: rate * rise ** i,
    baseCost: Y.of(cost * step ** i),
    ...(i === 2 && { calmPerUnit: 0.001 }),
    ...(i === 4 && { conditionScaled: true }),
    ...(i === 6 && { generationScaled: true }),
  }));
}

const SOLO_PRODUCER_SHAPES: readonly Shape<SoloProducer>[] = [
  {
    id: "patch",
    baseRate: 1,
    baseCost: Y.of(20),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "hand",
    baseRate: 8,
    baseCost: Y.of(280),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "rig",
    baseRate: 60,
    baseCost: Y.of(3_600),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "hauler",
    baseRate: 450,
    baseCost: Y.of(52_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "machine",
    baseRate: 3_400,
    baseCost: Y.of(800_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "lab",
    baseRate: 26_000,
    baseCost: Y.of(12_000_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "refinery",
    baseRate: 200_000,
    baseCost: Y.of(200_000_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "tower",
    baseRate: 1_500_000,
    baseCost: Y.of(3_200_000_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "airship",
    baseRate: 12_000_000,
    baseCost: Y.of(50_000_000_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "reactor",
    baseRate: 90_000_000,
    baseCost: Y.of(800_000_000_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "orbital",
    baseRate: 700_000_000,
    baseCost: Y.of(13_000_000_000_000),
    growth: 1.19,
    world: "outside",
  },
  {
    id: "singularity",
    baseRate: 5_500_000_000,
    baseCost: Y.of(200_000_000_000_000),
    growth: 1.19,
    world: "outside",
  },

  // --- Inside the core -----------------------------------------------------
  //
  // The second site, and the reason the Convergence is worth reaching: a ladder
  // of its own, standing in the core rather than out in the yard, bought with the stock
  // the old site is still turning out while you're down here.
  //
  // It used to be four rungs bolted onto the end of the outside ladder, which
  // made the whole endgame "four more rows in the same shop". Eight now, over
  // the same span from the `singularity` to the `second` — so
  // no rung moved at either end and the run is the length it always was, but the
  // inside is a climb you can spend time on rather than four purchases. Cost
  // steps by ~3.8x and output by ~2.8x per rung, which keeps payback rising the
  // whole way up exactly as the outside ladder's 14x/8x does.
  //
  // The first one is deliberately affordable more or less on arrival. Walking
  // into a new world and being able to buy the bottom of its shop is the point:
  // it's a place you start over in, not a wing of the old site.
  //
  // **The ladder is a descent.** Each rung is further in than the one above it,
  // through four strata of two: the hem you came in at, the packed fleece under
  // it, the seams that hold the whole thing together, and the warm at the
  // middle. That buys three things at once — the shop reads as going somewhere,
  // `insideScene` gets a depth to draw instead of five stripes of the same
  // cream, and buying into a new stratum is a small reveal, which the endgame
  // had none of after the fold.
  {
    id: "fold",
    baseRate: 15_000_000_000,
    baseCost: Y.of(750_000_000_000_000),
    growth: 1.19,
    world: "inside",
    // The one thing at the top of the ladder that feeds back into the land
    // half, which otherwise caps at four buildings and stops mattering.
    //
    // The calming and the production are the same act rather than two facts
    // about one row: you burrow into the hem, the core packs down and pushes
    // the loose down out ahead of you, you gather it — and a core with somebody
    // already settled in it is a core that turns over less. That's the stirring
    // mitigated by the thing that feeds you.
    calmPerUnit: 0.004,
  },
  {
    id: "deephand",
    // The inside's Hand, and deliberately at the same height on the
    // ladder: outside, rung 2 is the first people you hire, and it's most of
    // what makes that site feel worked rather than automated. The inside had no
    // people until the Chorus at rung 6 — three quarters of the way up a ladder
    // that takes days — so for almost the whole descent the place was machinery
    // running in an empty building. Cheap and early is the whole point.
    baseRate: 42_000_000_000,
    baseCost: Y.of(2_800_000_000_000_000),
    growth: 1.19,
    world: "inside",
  },
  {
    id: "face",
    baseRate: 120_000_000_000,
    baseCost: Y.of(10_600_000_000_000_000),
    growth: 1.19,
    world: "inside",
  },
  {
    id: "well",
    baseRate: 340_000_000_000,
    baseCost: Y.of(40_000_000_000_000_000),
    growth: 1.19,
    world: "inside",
    // A well is condition-scaled with the reason drawn on it: it fills from
    // above, and above is the site you left standing on its own ground. Let
    // that condition go and the wells come up short, which is what puts the yard
    // back on the table at the top of the ladder.
    conditionScaled: true,
  },
  {
    id: "main",
    baseRate: 960_000_000_000,
    baseCost: Y.of(150_000_000_000_000_000),
    growth: 1.19,
    world: "inside",
  },
  {
    id: "chorus",
    baseRate: 2_700_000_000_000,
    baseCost: Y.of(560_000_000_000_000_000),
    growth: 1.19,
    world: "inside",
    generationScaled: true,
  },
  {
    id: "heart",
    baseRate: 7_700_000_000_000,
    baseCost: Y.of(2_100_000_000_000_000_000),
    growth: 1.19,
    world: "inside",
  },
  {
    id: "second",
    baseRate: 22_000_000_000_000,
    baseCost: Y.of(8_000_000_000_000_000_000),
    growth: 1.19,
    world: "inside",
  },

  // --- Beyond ------------------------------------------------------------
  //
  // The third site, through the `breach`. Six rungs carrying on the inside's
  // steps (~3.8x cost, ~2.8x output) from where the `second` left off, so the
  // first one is buyable about on arrival and payback keeps rising.
  {
    id: "echo",
    baseRate: 62_000_000_000_000,
    baseCost: Y.of(30_000_000_000_000_000_000),
    growth: 1.19,
    world: "beyond",
  },
  {
    // The beyond's Hand: people, early, so the new place isn't empty.
    id: "kin",
    baseRate: 170_000_000_000_000,
    baseCost: Y.of(115_000_000_000_000_000_000),
    growth: 1.19,
    world: "beyond",
  },
  {
    id: "grove",
    baseRate: 480_000_000_000_000,
    baseCost: Y.of(440_000_000_000_000_000_000),
    growth: 1.19,
    world: "beyond",
    calmPerUnit: 0.003,
  },
  {
    id: "tide",
    baseRate: 1_350_000_000_000_000,
    baseCost: Y.of(1_700_000_000_000_000_000_000),
    growth: 1.19,
    world: "beyond",
    conditionScaled: true,
  },
  {
    id: "beacon",
    baseRate: 3_800_000_000_000_000,
    baseCost: Y.of(6_500_000_000_000_000_000_000),
    growth: 1.19,
    world: "beyond",
    generationScaled: true,
  },
  {
    id: "third",
    baseRate: 10_700_000_000_000_000,
    baseCost: Y.of(25_000_000_000_000_000_000_000),
    growth: 1.19,
    world: "beyond",
  },

  // --- Deep, then origin ---------------------------------------------------
  //
  // Two more ladders of six on the same steps (~3.8x cost, ~2.8x output), each
  // carrying on from the top rung of the world before. Same three twists per
  // world, in the same slots: a calming rung, a condition rung, a generation
  // rung. Past ~1e21 the literals are in exponent form because nobody can
  // count that many underscores.
  {
    id: "spark",
    baseRate: 3e16,
    baseCost: Y.of(9.5e22),
    growth: 1.19,
    world: "deep",
  },
  {
    id: "kith",
    baseRate: 8.4e16,
    baseCost: Y.of(3.6e23),
    growth: 1.19,
    world: "deep",
  },
  {
    id: "loom",
    baseRate: 2.35e17,
    baseCost: Y.of(1.37e24),
    growth: 1.19,
    world: "deep",
    calmPerUnit: 0.0025,
  },
  {
    id: "vault",
    baseRate: 6.6e17,
    baseCost: Y.of(5.2e24),
    growth: 1.19,
    world: "deep",
    conditionScaled: true,
  },
  {
    id: "crown",
    baseRate: 1.85e18,
    baseCost: Y.of(2e25),
    growth: 1.19,
    world: "deep",
    generationScaled: true,
  },
  {
    id: "fourth",
    baseRate: 5.2e18,
    baseCost: Y.of(7.5e25),
    growth: 1.19,
    world: "deep",
  },
  {
    id: "dawn",
    baseRate: 1.45e19,
    baseCost: Y.of(2.85e26),
    growth: 1.19,
    world: "origin",
  },
  {
    id: "elder",
    baseRate: 4.1e19,
    baseCost: Y.of(1.08e27),
    growth: 1.19,
    world: "origin",
  },
  {
    id: "root",
    baseRate: 1.15e20,
    baseCost: Y.of(4.1e27),
    growth: 1.19,
    world: "origin",
    calmPerUnit: 0.002,
  },
  {
    id: "spring",
    baseRate: 3.2e20,
    baseCost: Y.of(1.56e28),
    growth: 1.19,
    world: "origin",
    conditionScaled: true,
  },
  {
    id: "hearth",
    baseRate: 9e20,
    baseCost: Y.of(5.9e28),
    growth: 1.19,
    world: "origin",
    generationScaled: true,
  },
  {
    id: "first",
    baseRate: 2.5e21,
    baseCost: Y.of(2.25e29),
    growth: 1.19,
    world: "origin",
  },

  // --- Void, then end ------------------------------------------------------
  //
  // Steeper than anything before: a huge jump in from the origin, each rung
  // 4-5.5x the price for 3x the output, and per-unit growth of 1.21 then 1.22,
  // so a hundred of anything is most of a run.
  { id: "mote", baseRate: 7.5e24, baseCost: Y.of(VOID_COST), growth: 1.21, world: "void" },
  { id: "wisp", baseRate: 2.25e25, baseCost: Y.of(VOID_COST * VOID_STEP), growth: 1.21, world: "void" },
  { id: "veil", baseRate: 6.75e25, baseCost: Y.of(VOID_COST * VOID_STEP ** 2), growth: 1.21, world: "void", calmPerUnit: 0.0015 },
  { id: "nebula", baseRate: 2e26, baseCost: Y.of(VOID_COST * VOID_STEP ** 3), growth: 1.21, world: "void", conditionScaled: true },
  { id: "aeon", baseRate: 6e26, baseCost: Y.of(VOID_COST * VOID_STEP ** 4), growth: 1.21, world: "void", generationScaled: true },
  { id: "fifth", baseRate: 1.8e27, baseCost: Y.of(VOID_COST * VOID_STEP ** 5), growth: 1.21, world: "void" },
  { id: "ember", baseRate: 5.4e27, baseCost: Y.of(END_COST), growth: 1.22, world: "end" },
  { id: "ward", baseRate: 1.6e28, baseCost: Y.of(END_COST * END_STEP), growth: 1.22, world: "end" },
  { id: "lull", baseRate: 4.8e28, baseCost: Y.of(END_COST * END_STEP ** 2), growth: 1.22, world: "end", calmPerUnit: 0.001 },
  { id: "relic", baseRate: 1.45e29, baseCost: Y.of(END_COST * END_STEP ** 3), growth: 1.22, world: "end", conditionScaled: true },
  { id: "legion", baseRate: 4.3e29, baseCost: Y.of(END_COST * END_STEP ** 4), growth: 1.22, world: "end", generationScaled: true },
  { id: "last", baseRate: 1.3e30, baseCost: Y.of(END_COST * END_STEP ** 5), growth: 1.22, world: "end" },
  ...longRungs("after"),
  ...longRungs("above"),
  ...longRungs("home"),
  ...wildRungs(),
];

export const SOLO_PRODUCERS: readonly SoloProducer[] = named(SOLO_PRODUCER_SHAPES, THEME.soloProducers, "producer");

/** The rungs that stand in one world or the other, in ladder order. */
export function producersIn(world: World): readonly SoloProducer[] {
  return SOLO_PRODUCERS.filter((p) => p.world === world);
}

export const SOLO_PRODUCER_BY_ID: Record<SoloProducerId, SoloProducer> = Object.fromEntries(
  SOLO_PRODUCERS.map((p) => [p.id, p]),
) as Record<SoloProducerId, SoloProducer>;

// ---------------------------------------------------------------------------
// Upgrades — one-time buys, gated on how much of a producer you own.
// ---------------------------------------------------------------------------

export type SoloUpgradeEffect =
  | { kind: "click_mult"; factor: number }
  | { kind: "global_mult"; factor: number }
  | { kind: "producer_mult"; producer: SoloProducerId; factor: number }
  /**
   * Ties clicking to the site you've built: a click is worth this many seconds of
   * production. Without it, clicking is dead weight within the first hour and
   * the game stops having a verb.
   *
   * The seconds are deliberately fractional. This effect is a feedback loop —
   * income scales with the rate it's spent on — so at a whole second per click a
   * player clicking twice a second is worth twice the entire site, and the
   * whole ladder falls over in half an hour. Everything here is meant to sum to
   * a couple of seconds at most, even fully perked.
   */
  | { kind: "click_from_rate"; seconds: number };

export interface SoloUpgrade {
  id: string;
  name: string;
  blurb: string;
  cost: Yield;
  effect: SoloUpgradeEffect;
  /** Hidden until the player owns this many of the producer. */
  requires?: { producer: SoloProducerId; count: number };
  /** From the second generation, bought by itself, out of stock, by any purchase of its producer that finds it reached and affordable. */
  auto?: true;
  /** Also hidden until the site owns this many of every rung in every world before `before`. */
  every?: { count: number; before: World };
  /** A gate the shop never shows: the purchase that unlocks it walks you through. */
  secret?: true;
}

/**
 * What the first `count` of a producer cost, from nothing.
 *
 * Upgrade prices are quoted against this rather than as absolute numbers, so
 * they mean "about what the fleet that unlocked this cost you" at every rung
 * and stay honest when the ladder gets retuned. As flat constants they drifted
 * every time: an upgrade priced for a 170M tier is a giveaway once that tier
 * costs 1.1B, and giveaways are how a day-long run turns into an hour.
 */
function fleetCost(id: SoloProducerId, count: number, share = 1): Yield {
  const prod = SOLO_PRODUCERS.find((p) => p.id === id)!;
  const units = (Math.pow(prod.growth, count) - 1) / (prod.growth - 1);
  return Y.of(Math.ceil(prod.baseCost * units * share));
}

/**
 * Three boosts per tier: one when you have a few, one when you're deep in, and
 * one for the players who go all the way in on a rung.
 *
 * The first is a doubling (x2) gated on owning ten units.
 * The second is a +50% boost (x1.5) gated on fifty units — not another
 * doubling. Stacking two doublings per tier meant every tier self-amplified
 * 4x the moment you were deep in it, which is a big part of why the ladder
 * used to evaporate.
 * The third is a doubling again, gated on **a hundred**. That gate is the whole
 * design: a hundred of anything is a full day of aiming at one rung rather than
 * spreading, so the reward is allowed to be loud — and it's the only upgrade in
 * the game that changes the silhouette of the thing rather than its paint.
 *
 * All three are priced against the fleet you must already own. After the first hand-down they buy
 * themselves: the purchase that reaches the count pays for it if there's stock, and if not it waits in
 * the shop. Before it, every upgrade waits in the shop.
 */
function tierUpgrades(): SoloUpgrade[] {
  const out: SoloUpgrade[] = [];
  for (const prod of SOLO_PRODUCERS) {
    const naming = THEME.soloTierUpgrades[prod.id];
    if (!naming) throw new Error(`theme has no tier upgrade names for "${prod.id}"`);
    const [first, second, third] = naming;
    const many = prod.plural ?? `${prod.name}s`;
    out.push({
      id: `${prod.id}_x2a`,
      name: first,
      blurb: `${many} produce twice as much.`,
      cost: fleetCost(prod.id, 10),
      effect: { kind: "producer_mult", producer: prod.id, factor: 2 },
      requires: { producer: prod.id, count: 10 },
      auto: true,
    });
    out.push({
      id: `${prod.id}_x2b`,
      name: second,
      blurb: `${many} produce 50% more.`,
      cost: fleetCost(prod.id, 50, 0.4),
      effect: { kind: "producer_mult", producer: prod.id, factor: 1.5 },
      requires: { producer: prod.id, count: 50 },
      auto: true,
    });
    out.push({
      id: `${prod.id}_x2c`,
      name: third,
      blurb: `${many} produce twice as much — and stop looking like the old ones.`,
      cost: fleetCost(prod.id, 100, 1.2),
      effect: { kind: "producer_mult", producer: prod.id, factor: 2 },
      requires: { producer: prod.id, count: 100 },
      auto: true,
    });
    for (const m of MILESTONES) {
      out.push({
        id: `${prod.id}_${m.at}`,
        name: `${m.words} ${many}`,
        blurb: m.blurb,
        cost: fleetCost(prod.id, m.at, m.share),
        effect: { kind: "global_mult", factor: m.factor },
        requires: { producer: prod.id, count: m.at },
      });
    }
  }
  return out;
}

/**
 * Past a hundred, a rung's own output stops mattering: five hundred of the bottom rung is a rounding error
 * next to the deepest world. So the reward reaches the whole site. Every rung has both and they stack.
 * Unlike the tier upgrades they don't buy themselves: they wait in the shop, priced at a share of the fleet.
 */
const MILESTONES = [
  { at: 500, words: "Five Hundred", factor: 1.1, share: 0.25, blurb: "Everything produces 10% more." },
  { at: 1000, words: "A Thousand", factor: 1.25, share: 0.25, blurb: "Everything produces 25% more." },
] as const;

/** The counts a milestone sits at, for anything that needs to tell one from a tier upgrade. */
export const MILESTONE_COUNTS: readonly number[] = MILESTONES.map((m) => m.at);

const CLICK_UPGRADE_SHAPES: Shape<SoloUpgrade>[] = [
  {
    id: "tool_1",
    cost: Y.of(100),
    effect: { kind: "click_mult", factor: 3 },
  },
  {
    id: "tool_2",
    cost: fleetCost("hand", 5),
    effect: { kind: "click_mult", factor: 5 },
    requires: { producer: "hand", count: 5 },
  },
  {
    id: "tool_3",
    cost: fleetCost("hauler", 10),
    effect: { kind: "click_mult", factor: 8 },
    requires: { producer: "hauler", count: 10 },
  },
  {
    id: "tool_4",
    cost: fleetCost("lab", 5, 1.5),
    effect: { kind: "click_from_rate", seconds: 0.25 },
    requires: { producer: "lab", count: 5 },
  },
  {
    id: "tool_5",
    cost: fleetCost("tower", 10, 1.5),
    effect: { kind: "click_from_rate", seconds: 0.5 },
    requires: { producer: "tower", count: 10 },
  },
  {
    id: "tool_6",
    cost: fleetCost("orbital", 10, 1.5),
    effect: { kind: "click_from_rate", seconds: 0.75 },
    requires: { producer: "orbital", count: 10 },
  },
];

const CLICK_UPGRADES: SoloUpgrade[] = [...named(CLICK_UPGRADE_SHAPES, THEME.soloClickUpgrades, "upgrade")];

/** A long world's three globals: the gate into it, on ten of the rung before and about what they cost, then a charter and a form as everywhere else. */
function longGlobals(world: LongWorld, charter: string, form: string): Shape<SoloUpgrade>[] {
  const double = { kind: "global_mult", factor: 2 } as const;
  const { ids, before } = LONG_WAY[world];
  const calm = ids[2]!;
  const top = ids[5]!;
  return [
    { id: WORLD_GATE[world], cost: fleetCost(before, 10), effect: double, requires: { producer: before, count: 10 } },
    { id: charter, cost: fleetCost(calm, 25, 5), effect: double, requires: { producer: calm, count: 25 } },
    { id: form, cost: fleetCost(top, 25), effect: double, requires: { producer: top, count: 25 } },
  ];
}

/**
 * Global multipliers deliberately kept modest, and deliberately **dear**.
 *
 * Two separate knobs, and they got out of step. The factor is small — 1.3 to 2,
 * where an early draft had a x2/x3/x5 chain that evaporated a week-long run in
 * an afternoon. But the *price* had drifted down to a few hundred seconds of
 * production, so the thing that permanently lifts every rung of the ladder at
 * once cost less than the rung you were standing on. These are now priced in the
 * thousands of seconds each: a global is something you stop and save for, on
 * roughly the scale the `ur_form` always was, and passing one over to keep
 * climbing has to be a real option.
 *
 * The shares below look arbitrary because they are: each is tuned so the upgrade
 * lands in that band at the moment its gate opens, and the fleet it's quoted
 * against sits at wildly different points on the curve from one rung to the next.
 * `solo.test.ts` holds the floor; `probe` in this package's history is how the
 * band was measured.
 */
const GLOBAL_UPGRADE_SHAPES: Shape<SoloUpgrade>[] = [
  {
    id: "boost_1",
    cost: fleetCost("hand", 15, 340),
    effect: { kind: "global_mult", factor: 1.3 },
    requires: { producer: "hand", count: 15 },
  },
  {
    id: "boost_2",
    cost: fleetCost("rig", 25, 190),
    effect: { kind: "global_mult", factor: 1.3 },
    requires: { producer: "rig", count: 25 },
  },
  {
    id: "boost_3",
    cost: fleetCost("machine", 20, 42),
    effect: { kind: "global_mult", factor: 1.5 },
    requires: { producer: "machine", count: 20 },
  },
  {
    id: "co_op",
    cost: fleetCost("refinery", 25, 14),
    effect: { kind: "global_mult", factor: 1.5 },
    requires: { producer: "refinery", count: 25 },
  },
  {
    id: "charter",
    cost: fleetCost("airship", 25, 5),
    effect: { kind: "global_mult", factor: 1.5 },
    requires: { producer: "airship", count: 25 },
  },
  {
    id: "monopoly",
    cost: fleetCost("reactor", 25, 3),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "reactor", count: 25 },
  },
  {
    id: "habitat",
    cost: fleetCost("orbital", 25, 6),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "orbital", count: 25 },
  },
  /**
   * The Convergence, on a button the player chose to press.
   *
   * Gated at ten Core Singularities rather than twenty-five, which is what
   * pulls the endgame from five days of play to three and puts the fold inside
   * a single dedicated first run — the constraint the whole endgame design is
   * binding on. It still costs about a thousand seconds of production at the
   * moment it's bought, which is the same league as the other late globals and
   * well clear of the sixty-second floor `solo.test.ts` guards.
   */
  {
    id: "ur_form",
    /**
     * The only upgrade in the game that doesn't say what it does.
     *
     * Every other blurb is a price tag's other half — you read the number, you
     * read the multiplier, you decide. This one isn't a decision, and quoting
     * "everything produces x2" next to it puts it back on the same shelf as
     * Fertilizer at the exact moment the game most needs it off that shelf.
     * It still doubles everything; the shop just doesn't lead with it.
     */
    cost: fleetCost("singularity", 10),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "singularity", count: 10 },
  },
  {
    id: "ceiling_rights",
    cost: fleetCost("fold", 25, 5),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "fold", count: 25 },
  },
  {
    id: "deep_rights",
    cost: fleetCost("well", 25, 9),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "well", count: 25 },
  },
  {
    id: "unbroken_line",
    cost: fleetCost("chorus", 25, 2),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "chorus", count: 25 },
  },
  {
    id: "third_form",
    cost: fleetCost("second", 25),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "second", count: 25 },
  },
  // The gates past the first are on `WORLD_GATE`; each sits next to its world's two globals.
  {
    id: "breach",
    cost: fleetCost("second", 10),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "second", count: 10 },
  },
  {
    id: "beyond_rights",
    cost: fleetCost("grove", 25, 5),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "grove", count: 25 },
  },
  {
    id: "last_form",
    cost: fleetCost("third", 25),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "third", count: 25 },
  },
  { id: "rift", cost: fleetCost("third", 10), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "third", count: 10 } },
  {
    id: "deep_charter",
    cost: fleetCost("loom", 25, 5),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "loom", count: 25 },
  },
  {
    id: "fourth_form",
    cost: fleetCost("fourth", 25),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "fourth", count: 25 },
  },
  { id: "return", cost: fleetCost("fourth", 10), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "fourth", count: 10 } },
  {
    id: "origin_charter",
    cost: fleetCost("root", 25, 5),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "root", count: 25 },
  },
  {
    id: "final_form",
    cost: fleetCost("first", 25),
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: "first", count: 25 },
  },
  // Each of these two gates freezes the shop until it's bought (the
  // gate sale screen), from the moment the tenth of the last rung stands — before the
  // site can buy out the rungs below it — so they're priced to take hours from that
  // frozen rate, not days; the weeks are in the ladders.
  { id: "before", cost: fleetCost("first", 10, 30), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "first", count: 10 } },
  { id: "void_charter", cost: fleetCost("veil", 25, 5), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "veil", count: 25 } },
  { id: "fifth_form", cost: fleetCost("fifth", 25), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "fifth", count: 25 } },
  { id: "ending", cost: Y.of(END_COST * 0.3), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "fifth", count: 10 } },
  { id: "end_charter", cost: fleetCost("lull", 25, 5), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "lull", count: 25 } },
  { id: "end_form", cost: fleetCost("last", 25), effect: { kind: "global_mult", factor: 2 }, requires: { producer: "last", count: 25 } },
  ...longGlobals("after", "after_charter", "after_form"),
  ...longGlobals("above", "above_charter", "above_form"),
  ...longGlobals("home", "home_charter", "home_form"),
  // The wild's gate is free and never on sale: it opens itself, see `secret`.
  {
    id: WORLD_GATE.wild,
    cost: Y.zero,
    effect: { kind: "global_mult", factor: 2 },
    requires: { producer: LONG_WAY.home.ids[5]!, count: 100 },
    every: { count: 100, before: "wild" },
    secret: true,
  },
  { id: "wild_charter", cost: fleetCost(WILD.ids[2]!, 25, 5), effect: { kind: "global_mult", factor: 2 }, requires: { producer: WILD.ids[2]!, count: 25 } },
  { id: "wild_form", cost: fleetCost(WILD.ids[9]!, 25), effect: { kind: "global_mult", factor: 2 }, requires: { producer: WILD.ids[9]!, count: 25 } },
];

const GLOBAL_UPGRADES: SoloUpgrade[] = [...named(GLOBAL_UPGRADE_SHAPES, THEME.soloGlobalUpgrades, "upgrade")];

export const SOLO_UPGRADES: readonly SoloUpgrade[] = [
  ...CLICK_UPGRADES,
  ...tierUpgrades(),
  ...GLOBAL_UPGRADES,
];

export const SOLO_UPGRADE_BY_ID: Record<string, SoloUpgrade> = Object.fromEntries(
  SOLO_UPGRADES.map((u) => [u.id, u]),
);

// ---------------------------------------------------------------------------
// Land — permanent infrastructure against the weather.
//
// Most weather lands while the tab is closed, so anything timed would protect
// nothing. These are levelled buildings that just keep working.
//
// Only the deepest open world's four are sold (`landsFor`). They cover the whole
// site, because that world's weather hits the whole site. Earlier worlds' keep
// counting, at half per world back (`LAND_CARRY` in `mitigation`): at full
// strength a few million in windbreaks would cap the game and every deeper
// building would be dead on arrival; at none, a gate wiped your defences.
// ---------------------------------------------------------------------------

export type LandId =
  | "windbreak"
  | "drainage"
  | "pest_control"
  | "insurance"
  | "inner_beds"
  | "inner_calm"
  | "inner_lining"
  | "inner_reclaim"
  | "beyond_beds"
  | "beyond_lining"
  | "beyond_calm"
  | "beyond_reclaim"
  | "deep_beds"
  | "deep_lining"
  | "deep_calm"
  | "deep_reclaim"
  | "origin_beds"
  | "origin_lining"
  | "origin_calm"
  | "origin_reclaim"
  | "void_beds"
  | "void_lining"
  | "void_calm"
  | "void_reclaim"
  | "end_beds"
  | "end_lining"
  | "end_calm"
  | "end_reclaim"
  | `${LongWorld | "wild"}_${"beds" | "lining" | "calm" | "reclaim"}`;

export type LandRole =
  /** Cuts how many units a disaster knocks offline. */
  | "breakage"
  /** Cuts how much condition health a disaster costs you. */
  | "condition"
  /** Stretches the gap between disasters. */
  | "frequency"
  /** Pays out stock when something goes wrong. */
  | "payout";

export interface Land {
  id: LandId;
  name: string;
  blurb: string;
  role: LandRole;
  /**
   * Per-level effectiveness. Levels compound as 1-(1-perLevel)^level, so they
   * stack with diminishing returns and never reach 1 — the weather is a cost of
   * doing business, not something you can buy your way out of.
   */
  perLevel: number;
  baseCost: Yield;
  growth: number;
  /**
   * Which world it belongs to. Sold only while that's the deepest open world
   * (`landsFor`); counts for less with every world opened past it (`mitigation`).
   */
  world: World;
}

/** The same four again, off the gate rather than the first rung, so they're cheap for whoever can just afford it. */
function longLands(world: LongWorld | "wild"): Shape<Land>[] {
  // The wild's gate is free, so its buildings are quoted off its first rung: a few minutes on arrival.
  const price = world === "wild" ? WILD.cost / 500 : fleetCost(LONG_WAY[world].before, 10) / 10_000;
  return [
    { id: `${world}_beds`, role: "breakage", perLevel: 0.12, baseCost: Y.of(price * 0.67), growth: 2.5, world },
    { id: `${world}_lining`, role: "condition", perLevel: 0.12, baseCost: Y.of(price * 1.05), growth: 2.5, world },
    { id: `${world}_calm`, role: "frequency", perLevel: 0.08, baseCost: Y.of(price * 2), growth: 2.7, world },
    { id: `${world}_reclaim`, role: "payout", perLevel: 0.12, baseCost: Y.of(price * 4), growth: 2.5, world },
  ];
}

const LAND_SHAPES: readonly Shape<Land>[] = [
  {
    id: "windbreak",
    role: "breakage",
    perLevel: 0.14,
    baseCost: Y.of(600),
    growth: 1.9,
    world: "outside",
  },
  {
    id: "drainage",
    role: "condition",
    perLevel: 0.14,
    baseCost: Y.of(2_500),
    growth: 1.9,
    world: "outside",
  },
  {
    id: "pest_control",
    role: "frequency",
    perLevel: 0.1,
    baseCost: Y.of(9_000),
    growth: 2.1,
    world: "outside",
  },
  {
    id: "insurance",
    role: "payout",
    perLevel: 0.12,
    baseCost: Y.of(40_000),
    growth: 1.9,
    world: "outside",
  },
  // Inside the core there is no sky, so the four above stop being about
  // weather and the four below are what the second axis gets instead. Same
  // roles, one for one, priced at the scale of the site that can see them: the
  // first level of any of them is a few minutes of production at the moment the
  // world folds.
  {
    id: "inner_beds",
    role: "breakage",
    perLevel: 0.13,
    baseCost: Y.of(500_000_000_000_000),
    growth: 1.9,
    world: "inside",
  },
  {
    id: "inner_lining",
    role: "condition",
    perLevel: 0.13,
    baseCost: Y.of(800_000_000_000_000),
    growth: 1.9,
    world: "inside",
  },
  {
    id: "inner_calm",
    role: "frequency",
    perLevel: 0.09,
    baseCost: Y.of(1_500_000_000_000_000),
    growth: 2.1,
    world: "inside",
  },
  {
    id: "inner_reclaim",
    role: "payout",
    perLevel: 0.12,
    baseCost: Y.of(3_000_000_000_000_000),
    growth: 1.9,
    world: "inside",
  },
  // The same four again, priced at a few minutes of production on arrival beyond.
  {
    id: "beyond_beds",
    role: "breakage",
    perLevel: 0.12,
    baseCost: Y.of(20_000_000_000_000_000_000),
    growth: 1.9,
    world: "beyond",
  },
  {
    id: "beyond_lining",
    role: "condition",
    perLevel: 0.12,
    baseCost: Y.of(32_000_000_000_000_000_000),
    growth: 1.9,
    world: "beyond",
  },
  {
    id: "beyond_calm",
    role: "frequency",
    perLevel: 0.08,
    baseCost: Y.of(60_000_000_000_000_000_000),
    growth: 2.1,
    world: "beyond",
  },
  {
    id: "beyond_reclaim",
    role: "payout",
    perLevel: 0.12,
    baseCost: Y.of(120_000_000_000_000_000_000),
    growth: 1.9,
    world: "beyond",
  },
  // Deep and origin: the same four again, at the same share of each world's first rung.
  { id: "deep_beds", role: "breakage", perLevel: 0.12, baseCost: Y.of(6.365e22), growth: 1.9, world: "deep" },
  { id: "deep_lining", role: "condition", perLevel: 0.12, baseCost: Y.of(9.975e22), growth: 1.9, world: "deep" },
  { id: "deep_calm", role: "frequency", perLevel: 0.08, baseCost: Y.of(1.9e23), growth: 2.1, world: "deep" },
  { id: "deep_reclaim", role: "payout", perLevel: 0.12, baseCost: Y.of(3.8e23), growth: 1.9, world: "deep" },
  { id: "origin_beds", role: "breakage", perLevel: 0.12, baseCost: Y.of(1.91e26), growth: 1.9, world: "origin" },
  { id: "origin_lining", role: "condition", perLevel: 0.12, baseCost: Y.of(2.993e26), growth: 1.9, world: "origin" },
  { id: "origin_calm", role: "frequency", perLevel: 0.08, baseCost: Y.of(5.7e26), growth: 2.1, world: "origin" },
  { id: "origin_reclaim", role: "payout", perLevel: 0.12, baseCost: Y.of(1.14e27), growth: 1.9, world: "origin" },
  // Void and end open on a first rung that takes days, so these are priced off what you earn on arrival, not off
  // that rung: a building that took days too would leave the world undefended for all of them. Steeper.
  { id: "void_beds", role: "breakage", perLevel: 0.12, baseCost: Y.of(VOID_LAND * 0.67), growth: 2.2, world: "void" },
  { id: "void_lining", role: "condition", perLevel: 0.12, baseCost: Y.of(VOID_LAND * 1.05), growth: 2.2, world: "void" },
  { id: "void_calm", role: "frequency", perLevel: 0.08, baseCost: Y.of(VOID_LAND * 2), growth: 2.4, world: "void" },
  { id: "void_reclaim", role: "payout", perLevel: 0.12, baseCost: Y.of(VOID_LAND * 4), growth: 2.2, world: "void" },
  { id: "end_beds", role: "breakage", perLevel: 0.12, baseCost: Y.of(END_LAND * 0.67), growth: 2.5, world: "end" },
  { id: "end_lining", role: "condition", perLevel: 0.12, baseCost: Y.of(END_LAND * 1.05), growth: 2.5, world: "end" },
  { id: "end_calm", role: "frequency", perLevel: 0.08, baseCost: Y.of(END_LAND * 2), growth: 2.7, world: "end" },
  { id: "end_reclaim", role: "payout", perLevel: 0.12, baseCost: Y.of(END_LAND * 4), growth: 2.5, world: "end" },
  ...longLands("after"),
  ...longLands("above"),
  ...longLands("home"),
  ...longLands("wild"),
];

export const LANDS: readonly Land[] = named(LAND_SHAPES, THEME.lands, "land");

/** One world's four buildings. */
export function landsIn(world: World): readonly Land[] {
  return LANDS.filter((l) => l.world === world);
}

export const LAND_BY_ID: Record<LandId, Land> = Object.fromEntries(
  LANDS.map((l) => [l.id, l]),
) as Record<LandId, Land>;

/** However much land you buy, weather still gets through this much. */
export const MAX_MITIGATION = 0.85;

// ---------------------------------------------------------------------------
// Condition, damage, and the cost of putting things right.
// ---------------------------------------------------------------------------

/** Base stock per click, before any multipliers. */
export const SOLO_BASE_CLICK = Y.of(1);

/**
 * Condition health multiplies your whole site and only ever goes down on its own.
 * Nothing brings it back but spending — that's the "force of nature" bargain:
 * the land degrades, and staying productive means paying to hold it steady.
 */
export const MAX_CONDITION = 1;

/** Floor on condition health, so a long time away is a setback and never a wipe. */
export const MIN_CONDITION = 0.25;

/**
 * Restoring condition is priced against your production rate rather than a fixed
 * table, so it stays a real decision at every scale instead of becoming free
 * the moment you out-grow it.
 *
 * The number is a payback time: fresh condition buys back its own price in this
 * many seconds. What it competes with is the next rung of the ladder, and that
 * pays back in one to five minutes for most of a run — so anything much above
 * five minutes here is a button no one should ever press, which is what twenty
 * minutes was. It also has to stay in the same league as `REPAIR_SECONDS`, or
 * the two halves of the same mechanic quote different prices for the same lost
 * unit.
 */
export const CONDITION_RESTORE_SECONDS = 300;

/** Discount on the quoted repair price. See `repairCost` for what's quoted. */
export const SOLO_REPAIR_COST_FRACTION = 0.7;

/**
 * Repairs are billed as this many seconds of the production they give back.
 * The single knob for how much weather actually costs — raise it and damage
 * bites harder without touching how often anything breaks.
 *
 * `SOLO_REPAIR_COST_FRACTION` discounts this, so the real payback is about five
 * minutes: the same league as putting the condition right, and near enough to the
 * ladder's own payback that fixing what broke is usually the better buy.
 */
export const REPAIR_SECONDS = 450;

/** No single disaster can break more than this share of a producer type. */
export const SOLO_MAX_BROKEN_SHARE = 0.5;
