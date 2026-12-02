/**
 * Home: the top of the hill. The front of a house at dusk, clapboard and a lit window with somebody
 * moving past it, and a porch with a light left on. Doormats down the steps, the Full Bowl by the
 * door, the Height Chart up the frame, the House Cat on the rail, the Porch Lights with their moths,
 * and on the top mat, looking at the door, the Good Dog. The door comes open a little further the
 * more of them there are.
 *
 * And the first time past, the somebody in the window stops, puts their hands up, comes through the
 * glass, and takes the cat off the sill. It's a moment: tap the window while it's happening and they
 * drop the cat, which lands back on the sill, and they back off into the room.
 */

import type { PackZone } from "./pack.js";
import type { Sprite } from "./pixel.js";
import { LongScene, type Spot } from "./longScene.js";
import { SCENE_W, clamp, mix, rgba } from "./millScene.js";

type PorchId = "crumb" | "guest" | "grace" | "feast" | "house" | "whole";

const SKY_TOP = "#2a2a5a";
const SKY_LOW = "#e08a6a";
const BOARD = "#d8c8a8";
const BOARD_DARK = "#b0a080";
const BOARD_SHABBY = "#8a8478";
const SHADE = "#3a3048";
const ROOF = "#4a3440";
const TRIM = "#f4ecd8";
const DOOR = "#7a2a2a";
const DOOR_LOW = "#5a1e22";
const STEP = "#a89888";
const STEP_LOW = "#7a6c62";
const PATH = "#6e5e56";
const LAWN = "#3a5a3a";
const LAWN_LOW = "#22402e";
const WARM = "#ffd890";
const FIREFLY = "#e8f080";
const ROOM_DARK = "#241e30";
const FIGURE_DARK = "#140f1a";
const GLASS = "#f2deaa";
const GLASS_EDGE = "#c8a870";

/** The snatch, in seconds from the moment they stop: hands up, through the glass, the cat, gone. */
const ARMS_UP = 1.2;
const BREAK = 2.0;
const GRAB = 2.8;
const LIFTED = 3.6;
const GONE = 5.0;
/** Caught: how long the cat takes to land back on the sill. */
const DROP = 0.5;
const SNATCH_X = 26;

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  ground: number;
  down: boolean;
}

export class PorchScene extends LongScene<PorchId> {
  protected readonly first = "crumb" as const;

  protected zone(): PackZone {
    return { left: 2, right: SCENE_W - 2, back: Math.max(this.stripTop + 6, this.deck + 36), front: this.sh - 3, door: { x: 2, y: this.stripTop + 10 }, calm: 0.3 };
  }

  private deck = 200;
  private doorRect = { x: 70, y: 100, w: 36, h: 100 };
  private moths: { a: number; r: number; light: number }[] = [];
  private flies: (Spot & { phase: number })[] = [];
  /** When they stopped at the window, in scene time; null until they do. Kept across resizes. */
  private snatchAt: number | null = null;
  /** When somebody tapped the window mid-snatch, in scene time. */
  private caughtAt: number | null = null;
  private now = 0;
  private shards: Shard[] = [];
  /** The cat on the left sill, as last drawn: what gets carried off. */
  private sillCat: Sprite | null = null;

  protected layOut(r: () => number): void {
    const sh = this.sh;
    const deck = (this.deck = Math.round(sh * 0.56));
    const h = 44;
    this.doorRect = { x: 76, y: deck - h, w: 24, h };
    const step = (i: number) => deck + 3 + i * 8;
    this.spots = {
      crumb: [{ x: 88, y: deck + 2 }, { x: 88, y: step(1) }, { x: 88, y: step(2) }, { x: 88, y: step(3) }],
      guest: [{ x: 32, y: deck - 12 }, { x: 150, y: deck - 12 }],
      grace: [{ x: 68, y: deck - h + 4 }, { x: 108, y: deck - h + 4 }],
      feast: [{ x: 58, y: deck + 1 }, { x: 118, y: deck + 1 }],
      house: [{ x: 72, y: deck - 3 }, { x: 104, y: deck - 3 }, { x: 104, y: deck - 24 }],
      whole: [{ x: 88, y: deck }],
    };
    this.moths = [];
    for (let i = 0; i < 6; i++) this.moths.push({ a: r() * 6.28, r: 3 + r() * 7, light: i % 2 });
    this.flies = [];
    for (let i = 0; i < 12; i++) this.flies.push({ x: 8 + r() * 160, y: deck + 8 + r() * (sh - deck - 12), phase: r() * 6 });
  }

  protected backdrop(ctx: CanvasRenderingContext2D, condition: number): void {
    const { sh, deck, doorRect: d } = this;
    const top = Math.round(sh * 0.07);
    const eaves = top + 16;
    for (let y = 0; y < sh; y++) {
      ctx.fillStyle = mix(SKY_TOP, SKY_LOW, clamp(y / (top + 70), 0, 1));
      ctx.fillRect(0, y, SCENE_W, 1);
    }
    // Clapboard: every board a line, shabbier the less it's kept.
    const shabby = clamp((1 - condition) * 1.2, 0, 1);
    ctx.fillStyle = mix(BOARD, BOARD_SHABBY, shabby);
    ctx.fillRect(6, eaves, SCENE_W - 12, deck - eaves);
    ctx.fillStyle = mix(BOARD_DARK, BOARD_SHABBY, shabby * 0.7);
    for (let y = eaves + 3; y < deck; y += 5) ctx.fillRect(6, y, SCENE_W - 12, 1);
    // The porch roof's shade falling on the wall.
    ctx.fillStyle = rgba(SHADE, 0.35);
    ctx.fillRect(6, eaves, SCENE_W - 12, 14);
    // Roof and posts.
    ctx.fillStyle = ROOF;
    ctx.fillRect(0, top, SCENE_W, 16);
    ctx.fillStyle = "#6a4a54";
    for (let y = top; y < eaves; y += 3) ctx.fillRect(0, y, SCENE_W, 1);
    ctx.fillStyle = TRIM;
    ctx.fillRect(0, eaves, SCENE_W, 3);
    ctx.fillRect(4, eaves + 3, 4, deck - eaves - 3);
    ctx.fillRect(SCENE_W - 8, eaves + 3, 4, deck - eaves - 3);
    // Upstairs: three windows, and somebody has gone to bed in one of them.
    for (const [i, wx] of [22, 78, 134].entries()) {
      ctx.fillStyle = TRIM;
      ctx.fillRect(wx - 2, eaves + 12, 24, 26);
      ctx.fillStyle = i === 2 ? "#4a4868" : WARM;
      ctx.fillRect(wx, eaves + 14, 20, 22);
      ctx.fillStyle = TRIM;
      ctx.fillRect(wx + 9, eaves + 14, 2, 22);
    }
    // Two windows, lit.
    for (const wx of [18, 126]) {
      ctx.fillStyle = TRIM;
      ctx.fillRect(wx - 2, deck - 52, 36, 36);
      ctx.fillStyle = WARM;
      ctx.fillRect(wx, deck - 50, 32, 32);
      ctx.fillStyle = TRIM;
      ctx.fillRect(wx + 15, deck - 50, 2, 32);
      ctx.fillRect(wx, deck - 35, 32, 2);
    }
    // The rail either side of the steps.
    ctx.fillStyle = TRIM;
    ctx.fillRect(8, deck - 11, 44, 2);
    ctx.fillRect(124, deck - 11, 44, 2);
    for (let x = 12; x < 52; x += 6) ctx.fillRect(x, deck - 10, 2, 10);
    for (let x = 126; x < 168; x += 6) ctx.fillRect(x, deck - 10, 2, 10);
    // The door frame; the door itself swings, so it's in `scene`.
    ctx.fillStyle = TRIM;
    ctx.fillRect(d.x - 4, d.y - 4, d.w + 8, d.h + 4);
    // Deck and steps, widening to the lawn.
    ctx.fillStyle = STEP;
    ctx.fillRect(0, deck, SCENE_W, 3);
    ctx.fillStyle = STEP_LOW;
    ctx.fillRect(0, deck + 3, SCENE_W, 3);
    ctx.fillStyle = LAWN;
    ctx.fillRect(0, deck + 6, SCENE_W, sh - deck - 6);
    ctx.fillStyle = LAWN_LOW;
    for (let y = deck + 8; y < sh; y += 3) for (let x = (y * 7) % 11; x < SCENE_W; x += 11) ctx.fillRect(x, y, 2, 1);
    for (let i = 0; i < 3; i++) {
      const y = deck + 6 + i * 8;
      ctx.fillStyle = STEP;
      ctx.fillRect(62 - i * 4, y, 52 + i * 8, 5);
      ctx.fillStyle = STEP_LOW;
      ctx.fillRect(62 - i * 4, y + 5, 52 + i * 8, 3);
    }
    // The garden path, on down off the bottom.
    ctx.fillStyle = PATH;
    for (let y = deck + 30; y < sh; y++) {
      const left = Math.round(64 - (y - deck - 30) * 0.5);
      ctx.fillRect(left, y, (88 - left) * 2, 1);
    }
  }

  /** Tapped during the snatch, anywhere on the window or the cat: they let go. */
  catchAt(x: number, y: number): boolean {
    if (this.snatchAt === null || this.caughtAt !== null) return false;
    const since = this.now - this.snatchAt;
    if (since < 0 || since >= GONE) return false;
    const top = this.deck - 50;
    if (x < 10 || x > 58 || y < top - 6 || y > this.deck + 4) return false;
    this.caughtAt = this.now;
    return true;
  }

  /** How far into the snatch it got: it stops where it was caught. */
  private reached(t: number): number {
    if (this.snatchAt === null) return -1;
    const since = t - this.snatchAt;
    return this.caughtAt === null ? since : Math.min(since, this.caughtAt - this.snatchAt);
  }

  protected scene(t: number): void {
    this.now = t;
    this.drawWindowShadow(t);
    this.drawDoor();
    this.each("house", (spot, _, __, s) => this.stand(s, spot.x, spot.y));
    this.each("crumb", (spot, _, __, s) => this.stand(s, spot.x, spot.y));
    this.each("feast", (spot, _, __, s) => this.stand(s, spot.x, spot.y));
    this.sillCat = null;
    this.each("guest", (spot, i, broken, s) => {
      if (i === 0) {
        if (!broken) this.sillCat = s;
        const dropping = this.caughtAt !== null && t - this.caughtAt < DROP;
        if (this.reached(t) >= GRAB && (this.caughtAt === null || dropping)) return;
      }
      this.stand(s, spot.x, spot.y - (!broken && Math.sin(t * 0.4 + i * 3) > 0.92 ? 1 : 0));
    });
    this.drawCarried(t);
    this.drawLights(t);
    this.drawDog(t);
    this.drawFlies(t);
    this.drawShards();
  }

  /** Somebody in the room, going past the window, not hurrying. Behind the glass: the bars go back on top. */
  private drawWindowShadow(t: number): void {
    const ctx = this.ctx;
    const top = this.deck - 50;
    const walked = (t * 5) % 120;
    if (this.snatchAt === null && this.sillCat && walked >= SNATCH_X - 8 && walked <= 40) {
      this.snatchAt = t;
      this.shards = [];
    }
    const since = this.reached(t);
    if (since >= BREAK && this.shards.length === 0) this.shatter();
    const broken = since >= BREAK;
    // Caught: they let go and back off into the room, faster than they came.
    const retreat = this.caughtAt === null ? 0 : (t - this.caughtAt) * 40;
    const going = this.caughtAt === null ? since < GONE : retreat < 40;

    ctx.save();
    ctx.beginPath();
    ctx.rect(18, top, 32, 32);
    ctx.clip();
    if (broken) {
      ctx.fillStyle = ROOM_DARK;
      ctx.fillRect(18, top, 32, 32);
    }
    if (since < 0 && walked <= 40) this.figure(Math.round(8 + walked), top, 0, false, 0);
    else if (since >= 0 && going) {
      const free = this.caughtAt === null;
      const up = free ? clamp((since - ARMS_UP) / (BREAK - ARMS_UP), 0, 1) : 0;
      const reach = free && since >= BREAK && since < GRAB ? Math.sin(((since - BREAK) / (GRAB - BREAK)) * Math.PI) : 0;
      const walk = clamp((since - LIFTED) / (GONE - LIFTED), 0, 1);
      this.figure(Math.round(SNATCH_X - walk * 34 - retreat), top + Math.round(reach * 4), broken ? 0 : up, broken, reach);
    }
    ctx.restore();

    if (broken) this.teeth(top);
    else {
      ctx.fillStyle = TRIM;
      ctx.fillRect(33, top, 2, 32);
      ctx.fillRect(18, top + 15, 32, 2);
    }
  }

  /** One flat colour, so nothing overlaps darker. `up` raises the hands; `reach` sends them down to the sill. */
  private figure(x: number, top: number, up: number, dark: boolean, reach: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = dark ? FIGURE_DARK : mix(WARM, "#6a4a30", 0.55);
    ctx.fillRect(x + 2, top + 5, 4, 1);
    ctx.fillRect(x + 1, top + 6, 6, 4);
    ctx.fillRect(x + 2, top + 10, 4, 1);
    ctx.fillRect(x + 3, top + 11, 2, 1);
    ctx.fillRect(x + 1, top + 12, 6, 1);
    ctx.fillRect(x, top + 13, 8, 19);
    if (up > 0) {
      // Hands up to the glass: arms out from the shoulders and climbing.
      const lift = Math.round(up * 9);
      ctx.fillRect(x - 2, top + 14 - lift, 2, 6 + lift);
      ctx.fillRect(x + 8, top + 14 - lift, 2, 6 + lift);
    }
    if (reach > 0) {
      ctx.fillRect(x - 1, top + 14, 2, Math.round(10 + reach * 10));
      ctx.fillRect(x + 7, top + 14, 2, Math.round(10 + reach * 10));
    }
  }

  /** What's left in the frame: a ring of jagged glass round a dark hole. */
  private teeth(top: number): void {
    const ctx = this.ctx;
    const edge = [3, 1, 4, 2, 0, 5, 2, 1, 3, 0, 2, 4, 1, 0, 3, 2];
    for (let i = 0; i < 32; i += 2) {
      const n = edge[i / 2]!;
      const m = edge[(i / 2 + 5) % 16]!;
      ctx.fillStyle = GLASS;
      ctx.fillRect(18 + i, top, 2, n);
      ctx.fillRect(18 + i, top + 32 - m, 2, m);
      ctx.fillRect(18, top + i, m, 2);
      ctx.fillRect(50 - n, top + i, n, 2);
      ctx.fillStyle = GLASS_EDGE;
      if (n) ctx.fillRect(18 + i, top + n - 1, 1, 1);
      if (m) ctx.fillRect(18 + m - 1, top + i, 1, 1);
    }
  }

  /** The glass goes out onto the deck and the lawn, and stays there. */
  private shatter(): void {
    const top = this.deck - 50;
    for (let i = 0; i < 30; i++) {
      const x = 18 + Math.random() * 32;
      const y = top + Math.random() * 32;
      this.shards.push({
        x,
        y,
        vx: (x - 34) * 2.2 + (Math.random() - 0.5) * 30,
        vy: -10 - Math.random() * 35,
        w: 1 + Math.floor(Math.random() * (i < 8 ? 5 : 3)),
        h: 1 + Math.floor(Math.random() * (i < 8 ? 4 : 2)),
        ground: this.deck + 2 + Math.random() * Math.min(40, this.sh - this.deck - 6),
        down: false,
      });
    }
  }

  private drawShards(): void {
    const ctx = this.ctx;
    for (const g of this.shards) {
      if (!g.down) {
        g.vy += 140 * this.dt;
        g.x += g.vx * this.dt;
        g.y += g.vy * this.dt;
        if (g.vy > 0 && g.y >= g.ground) {
          g.y = g.ground;
          g.down = true;
        }
      }
      ctx.fillStyle = GLASS;
      ctx.fillRect(Math.round(g.x), Math.round(g.y), g.w, g.down ? Math.max(1, g.h - 1) : g.h);
      if (g.w > 1) {
        ctx.fillStyle = GLASS_EDGE;
        ctx.fillRect(Math.round(g.x) + g.w - 1, Math.round(g.y), 1, 1);
      }
    }
  }

  /** The cat, off the sill and up into their arms, and away with them into the dark. */
  private drawCarried(t: number): void {
    if (this.snatchAt === null || !this.sillCat) return;
    const sill0 = this.spots.guest[0]!;
    const heart = this.caughtAt === null ? 9 : t - this.caughtAt;
    if (heart < 1.4) this.heart(sill0.x, sill0.y - 14 - heart * 10, 1 - heart / 1.4);
    const since = this.reached(t);
    if (since < GRAB || since >= GONE) return;
    const ctx = this.ctx;
    const top = this.deck - 50;
    const sill = this.spots.guest[0]!;
    const lift = clamp((since - GRAB) / (LIFTED - GRAB), 0, 1);
    const walk = clamp((since - LIFTED) / (GONE - LIFTED), 0, 1);
    let x = mix1(sill.x, SNATCH_X + 4, lift) - walk * 34;
    let y = mix1(sill.y, top + 26, lift);
    if (this.caughtAt !== null) {
      // Let go: back down to the sill in a hop, and a heart for whoever caught it.
      const k = clamp((t - this.caughtAt) / DROP, 0, 1);
      if (k >= 1) return;
      x = mix1(x, sill.x, k);
      y = mix1(y, sill.y, k) - Math.sin(k * Math.PI) * 6;
      this.stand(this.sillCat, x, y);
      return;
    }
    ctx.save();
    if (walk > 0) {
      ctx.beginPath();
      ctx.rect(18, top, 32, 32);
      ctx.clip();
    }
    this.stand(this.sillCat, x, y);
    // Arms round it.
    ctx.fillStyle = FIGURE_DARK;
    ctx.fillRect(Math.round(x - 5), Math.round(y - 4), 10, 2);
    ctx.restore();
  }

  private heart(x: number, y: number, alpha: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = rgba("#e8506a", alpha);
    const cx = Math.round(x);
    const cy = Math.round(y);
    ctx.fillRect(cx - 3, cy, 2, 2);
    ctx.fillRect(cx + 1, cy, 2, 2);
    ctx.fillRect(cx - 3, cy + 1, 6, 2);
    ctx.fillRect(cx - 2, cy + 3, 4, 1);
    ctx.fillRect(cx - 1, cy + 4, 2, 1);
  }


  /** It opens with the fleet, inward, and the hall light comes out across the deck. */
  private drawDoor(): void {
    const ctx = this.ctx;
    const d = this.doorRect;
    const open = clamp(Math.log2(this.owned("whole") + 1) / 6, 0, 1);
    ctx.fillStyle = "#fff0c8";
    ctx.fillRect(d.x, d.y, d.w, d.h);
    const w = Math.round(d.w * (1 - open * 0.8));
    ctx.fillStyle = DOOR;
    ctx.fillRect(d.x, d.y, w, d.h);
    ctx.fillStyle = DOOR_LOW;
    for (const py of [d.y + 8, d.y + Math.round(d.h * 0.55)]) ctx.fillRect(d.x + Math.round(w * 0.16), py, Math.round(w * 0.68), Math.round(d.h * 0.32));
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(d.x + w - 4, d.y + Math.round(d.h * 0.52), 2, 2);
    if (open <= 0) return;
    ctx.fillStyle = rgba(WARM, 0.25 * open);
    for (let i = 0; i < 26; i++) ctx.fillRect(d.x + w - i, this.deck + i, d.w - w + i * 2, 1);
  }

  private drawLights(t: number): void {
    const ctx = this.ctx;
    this.each("grace", (spot, i, broken, s) => {
      if (!broken) this.glow(spot.x, spot.y + 2, 16, WARM, 0.14 + 0.02 * Math.sin(t * 3 + i));
      this.stand(s, spot.x, spot.y);
      if (broken) return;
      for (const m of this.moths) {
        if (m.light !== i) continue;
        m.a += this.dt * 2.4;
        ctx.fillStyle = "#e8d8c0";
        ctx.fillRect(Math.round(spot.x + Math.cos(m.a) * m.r), Math.round(spot.y + 3 + Math.sin(m.a * 1.3) * m.r * 0.6), 1, 1);
      }
    });
  }

  /** You. The tail goes. */
  private drawDog(t: number): void {
    this.each("whole", (spot, _, broken, s) => {
      if (!broken) this.glow(spot.x, spot.y - 7, 11, WARM, 0.12);
      this.stand(s, spot.x, spot.y);
      if (broken) return;
      this.ctx.fillStyle = "#c98b4b";
      this.ctx.fillRect(spot.x + 6 + Math.round(Math.sin(t * 12)), spot.y - 5, 1, 2);
    });
  }

  private drawFlies(t: number): void {
    const ctx = this.ctx;
    for (const f of this.flies) {
      const on = Math.sin(t * 1.4 + f.phase);
      if (on < 0.2) continue;
      ctx.fillStyle = rgba(FIREFLY, on);
      ctx.fillRect(Math.round(f.x + Math.sin(t * 0.3 + f.phase) * 6), Math.round(f.y + Math.cos(t * 0.4 + f.phase) * 3), 1, 1);
    }
  }
}

function mix1(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}
