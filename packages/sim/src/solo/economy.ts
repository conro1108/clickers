// Rates and prices for the homestead: pure functions of SiteState. Time integration lives in site.ts.

import { Y, ms, rate as asRate, type Millis, type Yield, type Rate } from "../numbers.js";
import {
  LAND_BY_ID,
  landsIn,
  MAX_MITIGATION,
  MIN_CONDITION,
  REPAIR_SECONDS,
  CONDITION_RESTORE_SECONDS,
  SOLO_BASE_CLICK,
  SOLO_PRODUCERS,
  SOLO_PRODUCER_BY_ID,
  SOLO_REPAIR_COST_FRACTION,
  SOLO_UPGRADE_BY_ID,
  SOLO_UPGRADES,
  type Land,
  type LandId,
  type LandRole,
  type SoloProducerId,
  type SoloUpgrade,
  type World,
  CIRCLE_STARTS,
  WORLDS,
} from "./content.js";
import { MULT_PER_UNSPENT_HEIRLOOM, OLD_LINE_FACTOR, PERK_BY_ID, WILD_YIELD_FACTOR } from "./prestige.js";
import type { SiteState } from "./state.js";

function ownedUpgrades(f: SiteState): SoloUpgrade[] {
  return f.upgrades.map((id) => SOLO_UPGRADE_BY_ID[id]).filter((u): u is SoloUpgrade => !!u);
}

export function perkLevel(f: SiteState, id: keyof typeof PERK_BY_ID): number {
  return f.perks[id] ?? 0;
}

export function landLevel(f: SiteState, id: LandId): number {
  return f.land[id] ?? 0;
}

/** Where the last circle of worlds starts: its rungs grow with `returns` and the `wild_yield` perk. */
const LAST_CIRCLE = WORLDS.indexOf(CIRCLE_STARTS.at(-1)!);

/** What each hand-down from inside the last circle multiplies its rungs by. */
export const RETURN_FACTOR = 4;

export function globalMultiplier(f: SiteState): number {
  let m = 1;
  for (const u of ownedUpgrades(f)) {
    if (u.effect.kind === "global_mult") m *= u.effect.factor;
  }
  return m * heirloomMultiplier(f);
}

/** Seeds held, and the perks that multiply every rung. */
function heirloomMultiplier(f: SiteState): number {
  return (
    (1 + MULT_PER_UNSPENT_HEIRLOOM * f.heirlooms) *
    (1 + 0.15 * perkLevel(f, "knack")) *
    (1 + 0.4 * perkLevel(f, "core_tithe")) *
    OLD_LINE_FACTOR ** perkLevel(f, "old_line")
  );
}

/** What a generation-scaled rung is worth over a plain one. A root, or the rung soon outruns the whole ladder above and below it. */
export function generationBonus(f: SiteState): number {
  return Math.sqrt(Math.max(1, f.generation));
}

/** Before condition. */
export function producerMultiplier(f: SiteState, id: SoloProducerId): number {
  const prod = SOLO_PRODUCER_BY_ID[id];
  let m = globalMultiplier(f);
  for (const u of ownedUpgrades(f)) {
    if (u.effect.kind === "producer_mult" && u.effect.producer === id) m *= u.effect.factor;
  }
  if (prod.generationScaled) m *= generationBonus(f);
  if (prod.world !== "outside") m *= 1 + perkLevel(f, "ur_yield");
  if (WORLDS.indexOf(prod.world) >= LAST_CIRCLE) {
    m *= WILD_YIELD_FACTOR ** perkLevel(f, "wild_yield") * RETURN_FACTOR ** f.returns;
  }
  return m;
}

// Kept out of producerMultiplier: cleanRate and repairCost are quoted at full condition.
function conditionScale(f: SiteState, id: SoloProducerId): number {
  return SOLO_PRODUCER_BY_ID[id].conditionScaled ? f.condition : 1;
}

export function producerRateEach(f: SiteState, id: SoloProducerId): number {
  return SOLO_PRODUCER_BY_ID[id].baseRate * producerMultiplier(f, id) * conditionScale(f, id) * f.condition;
}

export function workingCount(f: SiteState, id: SoloProducerId): number {
  return Math.max(0, (f.producers[id] ?? 0) - (f.broken[id] ?? 0));
}

export function brokenCount(f: SiteState, id: SoloProducerId): number {
  return Math.min(f.broken[id] ?? 0, f.producers[id] ?? 0);
}

export function producerRate(f: SiteState, id: SoloProducerId): Rate {
  return asRate(
    workingCount(f, id) *
      SOLO_PRODUCER_BY_ID[id].baseRate *
      producerMultiplier(f, id) *
      conditionScale(f, id),
  );
}

/** Constant until the next weather event or purchase — no timers in solo. */
export function currentRate(f: SiteState): Rate {
  let total = 0;
  for (const prod of SOLO_PRODUCERS) total += producerRate(f, prod.id);
  return asRate(total * f.condition);
}

/** Nothing broken, condition at full. */
export function cleanRate(f: SiteState): Rate {
  let total = 0;
  for (const prod of SOLO_PRODUCERS) {
    total += (f.producers[prod.id] ?? 0) * SOLO_PRODUCER_BY_ID[prod.id].baseRate *
      producerMultiplier(f, prod.id);
  }
  return asRate(total);
}

export function brokenRate(f: SiteState): Rate {
  let total = 0;
  for (const prod of SOLO_PRODUCERS) {
    total += brokenCount(f, prod.id) * prod.baseRate * producerMultiplier(f, prod.id) *
      conditionScale(f, prod.id);
  }
  return asRate(total * f.condition);
}

/** Not `rate * (1 - condition)`: the `well` scales with condition twice, so it loses `1 - condition²`. */
export function conditionLossRate(f: SiteState): Rate {
  let lost = 0;
  for (const prod of SOLO_PRODUCERS) {
    const clean = workingCount(f, prod.id) * prod.baseRate * producerMultiplier(f, prod.id);
    lost += clean - clean * conditionScale(f, prod.id) * f.condition;
  }
  return asRate(lost);
}

export function clickYield(f: SiteState): Yield {
  let flat = SOLO_BASE_CLICK as number;
  let seconds = 0;
  for (const u of ownedUpgrades(f)) {
    if (u.effect.kind === "click_mult") flat *= u.effect.factor;
    else if (u.effect.kind === "click_from_rate") seconds += u.effect.seconds;
  }
  const back = 1 + 0.1 * perkLevel(f, "strong_click");
  return Y.of((flat + seconds * currentRate(f)) * back);
}

// --- Moments: something in the picture worth catching ---
// Only while somebody's watching, so the app keeps the clock and nothing here is timed: a catch is a
// lump sum, and offline still resolves exactly.

/** The first one comes soon, so a new player finds out they exist. */
export const MOMENT_FIRST_MS = ms(25_000);
/** How long one stays catchable once it's on screen. */
export const MOMENT_WINDOW_MS = ms(6_000);

/** The wait after one, from a roll in [0, 1): a minute to two and a half. */
export function momentGap(roll: number): Millis {
  return ms(60_000 + roll * 90_000);
}

/** What five minutes of tapping with four fingers twice a second would get you; a lucky one, three
 * times that, a rare one, sixteen. Or that much of output, if it's more. */
export const MOMENT_TAPS = 5 * 60 * 2 * 4;

export function momentReward(f: SiteState, roll: number): { amount: Yield; tier: 0 | 1 | 2 } {
  const tier = roll < 0.01 ? 2 : roll < 0.08 ? 1 : 0;
  const seconds = [75, 240, 1200][tier]!;
  const taps = MOMENT_TAPS * [1, 3, 16][tier]!;
  return { amount: Y.max(Y.of(seconds * currentRate(f)), Y.mul(clickYield(f), taps)), tier };
}

// --- Weather mitigation ---

/** The buildings for sale: the deepest open world's, the same world whose weather is blowing. */
export function landsFor(f: SiteState): readonly Land[] {
  return landsIn(WORLDS[f.depth] ?? "outside");
}

/** How much of a building's protection survives each gate past its world. */
export const LAND_CARRY = 0.5;

/**
 * 0..MAX_MITIGATION; levels compound with diminishing returns. Every open world's buildings count,
 * an earlier world's at `LAND_CARRY` per world back (in its share of damage let through), so a gate
 * thins your defences rather than wiping them, and the new world's first level still adds on top.
 */
export function mitigation(f: SiteState, role: LandRole): number {
  let through = 1;
  for (let w = 0; w <= f.depth && w < WORLDS.length; w++) {
    const weight = Math.pow(LAND_CARRY, f.depth - w);
    for (const land of landsIn(WORLDS[w]!)) {
      if (land.role !== role) continue;
      through *= Math.pow(1 - land.perLevel, landLevel(f, land.id) * weight);
    }
  }
  if (role === "condition" || role === "breakage") {
    through *= Math.pow(1 - 0.08, perkLevel(f, "deep_condition"));
  }
  if (role === "frequency") {
    // calming producers share the clamp — two hundred of them must not zero the weather
    for (const prod of SOLO_PRODUCERS) {
      if (!prod.calmPerUnit) continue;
      through *= Math.pow(1 - prod.calmPerUnit, f.producers[prod.id] ?? 0);
    }
    through *= Math.pow(1 - 0.1, perkLevel(f, "dormancy"));
  }
  return Math.min(MAX_MITIGATION, 1 - through);
}

/** What `role` would read after one more level of `id`. */
export function mitigationAfter(f: SiteState, id: LandId): number {
  const next = { ...f, land: { ...f.land, [id]: landLevel(f, id) + 1 } };
  return mitigation(next, LAND_BY_ID[id].role);
}

// --- What a site is allowed to own --- enforced here, not just in the shop, against hand-edited saves

/** Whether a site can stand in a world: everything up to `depth`. */
export function isWorldOpen(f: SiteState, world: World): boolean {
  return WORLDS.indexOf(world) <= f.depth;
}

/** The worlds a site can stand in, in order. */
export function openWorlds(f: SiteState): readonly World[] {
  return WORLDS.slice(0, f.depth + 1);
}

export interface KnownCircle {
  /** The circle's worlds this line has been to, open this run or not, in order. */
  worlds: readonly World[];
  /** There's a world after these in the same circle nobody has reached yet. */
  more: boolean;
  /** Walked to the end, and there's a circle after it. */
  done: boolean;
}

/** What a line knows of the worlds: the circles it has reached, and how far into each. */
export function knownCircles(f: SiteState): KnownCircle[] {
  const reach = Math.max(f.reached, f.depth);
  const starts = CIRCLE_STARTS.map((w) => WORLDS.indexOf(w));
  return starts.flatMap((start, c) => {
    if (start > reach) return [];
    const end = (starts[c + 1] ?? WORLDS.length) - 1;
    const seen = Math.min(end, reach);
    return [{ worlds: WORLDS.slice(start, seen + 1), more: seen < end, done: seen === end && starts[c + 1] !== undefined }];
  });
}

export function isProducerAvailable(f: SiteState, id: SoloProducerId): boolean {
  return isWorldOpen(f, SOLO_PRODUCER_BY_ID[id].world);
}

export function isLandAvailable(f: SiteState, id: LandId): boolean {
  return landsFor(f).includes(LAND_BY_ID[id]);
}

/** Past this, another level would buy nothing, so it isn't for sale. */
export function isLandMaxed(f: SiteState, id: LandId): boolean {
  return mitigation(f, LAND_BY_ID[id].role) >= MAX_MITIGATION;
}

export function isPerkAvailable(f: SiteState, id: keyof typeof PERK_BY_ID): boolean {
  return f.reached >= (PERK_BY_ID[id].reached ?? 0);
}

// --- Prices ---

export function producerCost(f: SiteState, id: SoloProducerId, qty = 1): Yield {
  const { baseCost, growth } = SOLO_PRODUCER_BY_ID[id];
  const owned = f.producers[id] ?? 0;
  const geometric = (Math.pow(growth, qty) - 1) / (growth - 1);
  return Y.of(Math.ceil(baseCost * Math.pow(growth, owned) * geometric));
}

export function landCost(f: SiteState, id: LandId): Yield {
  const land = LAND_BY_ID[id];
  return Y.of(Math.ceil(land.baseCost * Math.pow(land.growth, landLevel(f, id))));
}

export function upgradeCost(_f: SiteState, u: SoloUpgrade): Yield {
  return u.cost;
}

/** Priced on output restored, not the cost curve: both ends of 1.15^n give nonsense answers. */
export function repairCost(f: SiteState, id: SoloProducerId): Yield {
  const broken = brokenCount(f, id);
  if (broken <= 0) return Y.zero;
  const restored = broken * SOLO_PRODUCER_BY_ID[id].baseRate * producerMultiplier(f, id);
  const discount = SOLO_REPAIR_COST_FRACTION * Math.pow(0.9, perkLevel(f, "salvage"));
  return Y.of(Math.ceil(restored * REPAIR_SECONDS * discount));
}

export function totalRepairCost(f: SiteState): Yield {
  let total = 0;
  for (const prod of SOLO_PRODUCERS) total += repairCost(f, prod.id);
  return Y.of(total);
}

/** Every repair plus condition. Order-independent: both are quoted off the clean rate. */
export function upkeepBill(f: SiteState): Yield {
  return Y.add(totalRepairCost(f), conditionRestoreCost(f));
}

/** Lost production over a fixed window, so the bill grows with the site. */
export function conditionRestoreCost(f: SiteState): Yield {
  const missing = Math.max(0, 1 - f.condition);
  if (missing <= 1e-9) return Y.zero;
  return Y.of(Math.ceil(cleanRate(f) * missing * CONDITION_RESTORE_SECONDS));
}

export function affordableCount(f: SiteState, id: SoloProducerId, budget: Yield): number {
  let qty = 0;
  while (qty < 5000 && Y.gte(budget, producerCost(f, id, qty + 1))) qty++;
  return qty;
}

export function isUnlocked(f: SiteState, u: SoloUpgrade): boolean {
  if (u.requires && (f.producers[u.requires.producer] ?? 0) < u.requires.count) return false;
  if (u.every) {
    const before = WORLDS.indexOf(u.every.before);
    const { count } = u.every;
    if (SOLO_PRODUCERS.some((p) => WORLDS.indexOf(p.world) < before && (f.producers[p.id] ?? 0) < count)) return false;
  }
  return true;
}

/**
 * A producer's `auto` upgrades its count has reached and the site doesn't hold yet, cheapest first. None in
 * the first generation: until the first hand-down, every upgrade is a thing you choose to buy.
 */
export function autoUpgradesFor(f: SiteState, id: SoloProducerId): SoloUpgrade[] {
  if (f.generation <= 1) return [];
  return SOLO_UPGRADES.filter((u) => u.auto && u.requires?.producer === id && !f.upgrades.includes(u.id) && isUnlocked(f, u));
}

export { MIN_CONDITION };
