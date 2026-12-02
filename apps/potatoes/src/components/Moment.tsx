// Moments: every so often something worth catching crosses the picture. Here it's a golden ball
// hopping over whichever world you're in; scenes can also run their own (`catchAt` on the scene),
// and both pay through the same `catch` command. The clock lives here, not in the save: a moment is
// only for somebody watching.

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { solo } from "@clickers/sim";

import { ICONS } from "../render/art.js";
import { artUrl } from "../render/pixel.js";

export interface LiveMoment {
  n: number;
  /** Which way it crosses, and how high it bounces (0..1 down the picture). */
  dir: 1 | -1;
  lane: number;
}

/** Schedules the potato. `enabled` holds it back while a sheet or a cut is covering the picture. */
export function useMoments(enabled: boolean): { live: LiveMoment | null; done(): void } {
  const [live, setLive] = useState<LiveMoment | null>(null);
  const nextAt = useRef(performance.now() + solo.MOMENT_FIRST_MS);
  const n = useRef(0);
  // `?moment` brings one every few seconds, for looking at it.
  const eager = useRef(new URLSearchParams(location.search).has("moment"));

  const done = useCallback(() => {
    setLive(null);
    nextAt.current = performance.now() + (eager.current ? 3000 : solo.momentGap(Math.random()));
  }, []);

  useEffect(() => {
    if (eager.current) nextAt.current = performance.now() + 1500;
  }, []);

  useEffect(() => {
    if (live) {
      const id = setTimeout(done, solo.MOMENT_WINDOW_MS);
      return () => clearTimeout(id);
    }
    const id = setInterval(() => {
      if (!enabled || document.hidden || performance.now() < nextAt.current) return;
      setLive({ n: n.current++, dir: Math.random() < 0.5 ? 1 : -1, lane: 0.35 + Math.random() * 0.35 });
    }, 400);
    return () => clearInterval(id);
  }, [live, enabled, done]);

  return { live, done };
}

/** The potato itself. A tap anywhere on it catches it; the scene underneath never hears about it. */
export function MomentBall({ live, onCatch }: { live: LiveMoment; onCatch(at: { x: number; y: number }): void }) {
  const [caught, setCaught] = useState(false);
  const tap = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (caught) return;
    setCaught(true);
    onCatch({ x: e.clientX, y: e.clientY });
  };
  return (
    <div
      className={`moment-run ${live.dir < 0 ? "rtl" : ""} ${caught ? "caught" : ""}`}
      style={{ top: `${live.lane * 100}%`, animationDuration: `${solo.MOMENT_WINDOW_MS}ms` }}
    >
      <button className="moment-ball" onPointerDown={tap} aria-label="Catch it">
        <img src={artUrl(ICONS.golden)} alt="" />
      </button>
    </div>
  );
}

/** The prize, floating up from where it was caught. */
export function MomentPrize({ at, children }: { at: { x: number; y: number }; children: React.ReactNode }) {
  return (
    <div className="moment-prize" style={{ left: at.x, top: at.y }}>
      {children}
    </div>
  );
}
