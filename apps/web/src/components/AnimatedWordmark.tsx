import { useCallback, useEffect, useRef } from "react";

type Pt = readonly [number, number];
type CubicSeg = readonly [Pt, Pt, Pt, Pt];
type WidthFn = (u: number, prog: number) => number;

interface StrokeDef {
  segs: readonly CubicSeg[];
  wFn: WidthFn;
  samples: number;
}

interface LetterDef {
  id: string;
  t0: number;
  t1: number;
  strokes: readonly StrokeDef[];
}

function shiftSegs(segs: readonly CubicSeg[], ox: number): CubicSeg[] {
  return segs.map(([p0, p1, p2, p3]) => [
    [p0[0] + ox, p0[1]],
    [p1[0] + ox, p1[1]],
    [p2[0] + ox, p2[1]],
    [p3[0] + ox, p3[1]],
  ]);
}

function wCallig(base: number, swell: number, power = 0.85): WidthFn {
  return (u, prog) => {
    const w = base + swell * Math.pow(Math.sin(Math.PI * u), power);
    if (prog < 0.999) {
      const loc = u / Math.max(prog, 0.001);
      if (loc > 0.78) return w * Math.max(0.35, 1 - ((loc - 0.78) / 0.22) * 0.65);
    }
    return w;
  };
}

function wTaper(w0: number, w1: number): WidthFn {
  return (u, prog) => {
    const w = w0 + (w1 - w0) * u;
    if (prog < 0.999) {
      const loc = u / Math.max(prog, 0.001);
      if (loc > 0.78) return w * Math.max(0.35, 1 - ((loc - 0.78) / 0.22) * 0.65);
    }
    return w;
  };
}

function glyphA(ox: number): StrokeDef[] {
  return [
    {
      segs: shiftSegs(
        [
          [[80, 126], [78, 78], [12, 78], [8, 130]],
          [[8, 130], [4, 182], [64, 186], [80, 140]],
        ],
        ox,
      ),
      wFn: wCallig(12.2, 6.6, 0.8),
      samples: 18,
    },
    {
      segs: shiftSegs([[[80, 92], [80, 130], [80, 168], [93, 174]]], ox),
      wFn: wTaper(14.5, 12.2),
      samples: 10,
    },
  ];
}

function glyphS(ox: number): StrokeDef[] {
  return [
    {
      segs: shiftSegs(
        [
          [[66, 98], [52, 80], [16, 80], [16, 106]],
          [[16, 106], [16, 128], [72, 128], [72, 154]],
          [[72, 154], [72, 180], [26, 184], [10, 166]],
        ],
        ox,
      ),
      wFn: wCallig(12.2, 5.8, 0.85),
      samples: 20,
    },
  ];
}

function glyphH(ox: number): StrokeDef[] {
  return [
    {
      segs: shiftSegs([[[12, 38], [11, 88], [11, 134], [12, 175]]], ox),
      wFn: wCallig(13.5, 3.0, 0.9),
      samples: 10,
    },
    {
      segs: shiftSegs(
        [
          [[13, 120], [22, 82], [74, 80], [76, 126]],
          [[76, 126], [77, 150], [77, 166], [82, 175]],
        ],
        ox,
      ),
      wFn: wCallig(12.2, 5.5, 0.8),
      samples: 16,
    },
  ];
}

function glyphR(ox: number): StrokeDef[] {
  return [
    {
      segs: shiftSegs([[[12, 89], [12, 120], [12, 150], [12, 175]]], ox),
      wFn: wTaper(14.5, 13.0),
      samples: 8,
    },
    {
      segs: shiftSegs([[[13, 122], [20, 86], [44, 83], [57, 92]]], ox),
      wFn: wCallig(12.0, 4.5, 0.8),
      samples: 10,
    },
  ];
}

function glyphE(ox: number): StrokeDef[] {
  return [
    {
      segs: shiftSegs([[[12, 133], [38, 131], [62, 126], [75, 118]]], ox),
      wFn: wTaper(11.0, 12.6),
      samples: 8,
    },
    {
      segs: shiftSegs(
        [
          [[76, 118], [76, 78], [14, 78], [10, 130]],
          [[10, 130], [6, 180], [54, 184], [75, 166]],
        ],
        ox,
      ),
      wFn: wCallig(12.2, 6.2, 0.85),
      samples: 18,
    },
  ];
}

function glyphI(ox: number): StrokeDef[] {
  return [
    {
      segs: shiftSegs([[[12, 91], [12, 124], [12, 154], [15, 175]]], ox),
      wFn: wTaper(14.5, 13.0),
      samples: 8,
    },
  ];
}

const SHIFT_X = 28;
const LETTERS: readonly LetterDef[] = [
  { id: "a1", t0: 0.08, t1: 0.24, strokes: glyphA(44 + SHIFT_X) },
  { id: "s",  t0: 0.17, t1: 0.33, strokes: glyphS(154 + SHIFT_X) },
  { id: "h",  t0: 0.25, t1: 0.42, strokes: glyphH(247 + SHIFT_X) },
  { id: "a2", t0: 0.34, t1: 0.50, strokes: glyphA(348 + SHIFT_X) },
  { id: "r1", t0: 0.43, t1: 0.56, strokes: glyphR(457 + SHIFT_X) },
  { id: "e1", t0: 0.50, t1: 0.65, strokes: glyphE(521 + SHIFT_X) },
  { id: "e2", t0: 0.59, t1: 0.74, strokes: glyphE(616 + SHIFT_X) },
  { id: "r2", t0: 0.67, t1: 0.80, strokes: glyphR(712 + SHIFT_X) },
  { id: "i",  t0: 0.74, t1: 0.86, strokes: glyphI(778 + SHIFT_X) },
];

const FLAT_STROKES = LETTERS.flatMap((l) =>
  l.strokes.map((st, j) => ({
    key: `${l.id}-${j}`,
    segs: st.segs,
    wFn: st.wFn,
    samples: st.samples,
    s0: l.t0 + j * (l.t1 - l.t0) * 0.34,
    s1: l.t1 - (l.strokes.length - 1 - j) * (l.t1 - l.t0) * 0.16,
  })),
);

function evalPoly(segs: readonly CubicSeg[], ug: number) {
  const s = Math.min(Math.max(ug, 0), 1) * segs.length;
  const idx = Math.min(Math.floor(s), segs.length - 1);
  const seg = segs[idx]!;
  const [p0, p1, p2, p3] = seg;
  const t = s - idx;
  const u = 1 - t;
  return {
    x: u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    y: u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    dx: 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    dy: 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
  };
}

function buildRibbonPath(segs: readonly CubicSeg[], wFn: WidthFn, maxU: number, swayAmp: number, samples: number): string {
  if (maxU <= 0.018) return "";
  const n = Math.max(8, Math.round(samples * maxU));
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * maxU;
    const p = evalPoly(segs, u);
    const len = Math.hypot(p.dx, p.dy) || 1e-6;
    const nx = -p.dy / len;
    const ny = p.dx / len;
    const sw = swayAmp * Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI);
    const hw = wFn(u, maxU) / 2;
    left.push([p.x + nx * (hw + sw), p.y + ny * (hw + sw)]);
    right.push([p.x + nx * (-hw + sw), p.y + ny * (-hw + sw)]);
  }
  const rev = right.slice().reverse();
  const rEnd = Math.max(1.2, wFn(maxU, maxU) / 2);
  const rStart = Math.max(1.2, wFn(0, maxU) / 2);
  const segCmd = (pts: [number, number][]) =>
    pts
      .slice(1)
      .map((pt) => `L ${pt[0].toFixed(1)} ${pt[1].toFixed(1)}`)
      .join(" ");
  return `M ${left[0]![0].toFixed(1)} ${left[0]![1].toFixed(1)} ${segCmd(left)} A ${rEnd.toFixed(1)} ${rEnd.toFixed(1)} 0 0 0 ${rev[0]![0].toFixed(1)} ${rev[0]![1].toFixed(1)} ${segCmd(rev)} A ${rStart.toFixed(1)} ${rStart.toFixed(1)} 0 0 0 ${left[0]![0].toFixed(1)} ${left[0]![1].toFixed(1)} Z`;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

interface AnimatedWordmarkProps {
  height?: number;
  durationMs?: number;
  /** Calm pause duration (ms) on the completed logo before gently looping again; 0 disables looping */
  loopHoldMs?: number;
  className?: string;
  inkColor?: string;
  /** Optional die-cut contour color wrapping strictly around the letter shapes (e.g. dopamine yellow #FFE600) */
  stickerBorderColor?: string;
}

export function AnimatedWordmark({
  height = 34,
  durationMs = 4200,
  loopHoldMs = 3600,
  className = "",
  inkColor = "var(--ink-primary)",
  stickerBorderColor,
}: AnimatedWordmarkProps) {
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const rimRefs = useRef<(SVGPathElement | null)[]>([]);
  const stickerRefs = useRef<(SVGPathElement | null)[]>([]);
  const originRef = useRef<SVGCircleElement | null>(null);
  const originStickerRef = useRef<SVGCircleElement | null>(null);
  const beaconRef = useRef<SVGCircleElement | null>(null);
  const beaconStickerRef = useRef<SVGCircleElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);

  const renderFinal = useCallback(() => {
    FLAT_STROKES.forEach((st, idx) => {
      const d = buildRibbonPath(st.segs, st.wFn, 1, 0, st.samples);
      pathRefs.current[idx]?.setAttribute("d", d);
      stickerRefs.current[idx]?.setAttribute("d", d);
      rimRefs.current[idx]?.setAttribute("d", d);
    });
    originRef.current?.setAttribute("r", "11.8");
    originStickerRef.current?.setAttribute("r", "26");
    beaconRef.current?.setAttribute("r", "11.8");
    beaconStickerRef.current?.setAttribute("r", "26");
  }, []);

  const play = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      renderFinal();
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const tOrig = Math.min(1, t / 0.16);
      const origR = tOrig > 0 ? Math.max(0, 11.8 * easeOutBack(tOrig)) : 0;
      originRef.current?.setAttribute("r", origR.toFixed(2));
      originStickerRef.current?.setAttribute("r", (origR > 0 ? origR + 14.5 : 0).toFixed(2));

      FLAT_STROKES.forEach((st, idx) => {
        const el = pathRefs.current[idx];
        const stEl = stickerRefs.current[idx];
        const rimEl = rimRefs.current[idx];
        if (!el) return;
        const local = Math.min(1, Math.max(0, (t - st.s0) / Math.max(0.01, st.s1 - st.s0)));
        if (local <= 0) {
          el.setAttribute("d", "");
          stEl?.setAttribute("d", "");
          rimEl?.setAttribute("d", "");
          return;
        }
        const prog = t < 1 ? easeInOutCubic(local) : 1;
        const sway = t < 1 ? (1 - local) * 3.8 * Math.sin(local * Math.PI) : 0;
        const d = buildRibbonPath(st.segs, st.wFn, prog, sway, st.samples);
        el.setAttribute("d", d);
        stEl?.setAttribute("d", d);
        rimEl?.setAttribute("d", d);
      });

      const tBeac = Math.min(1, Math.max(0, (t - 0.78) / 0.2));
      const beacR = tBeac > 0 ? Math.max(0, 11.8 * easeOutBack(tBeac)) : 0;
      beaconRef.current?.setAttribute("r", beacR.toFixed(2));
      beaconStickerRef.current?.setAttribute("r", (beacR > 0 ? beacR + 14.5 : 0).toFixed(2));

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        renderFinal();
        rafRef.current = null;
        if (loopHoldMs > 0) {
          holdTimerRef.current = window.setTimeout(() => {
            play();
          }, loopHoldMs);
        }
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [durationMs, loopHoldMs, renderFinal]);

  useEffect(() => {
    // Delay initial reveal slightly after first paint so the slow calligraphic draw is clearly visible
    const timer = window.setTimeout(() => play(), 320);
    return () => {
      window.clearTimeout(timer);
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [play]);

  const width = Math.round((height * 880) / 224);

  return (
    <button
      type="button"
      onClick={play}
      onMouseEnter={play}
      title="ashareeri — click or hover to replay calligraphic stroke"
      aria-label="ashareeri — replay calligraphic wordmark animation"
      className={`group inline-flex items-center bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="20 0 880 224"
        width={width}
        height={height}
        className="block overflow-visible"
        style={
          stickerBorderColor
            ? { filter: "drop-shadow(0 3px 6px rgba(7, 13, 24, 0.45))" }
            : undefined
        }
      >
        <title>ashareeri</title>

        {/* Layer 1: Optional crisp outer hairline silhouette behind the dopamine-yellow die-cut wrap */}
        {stickerBorderColor &&
          FLAT_STROKES.map((st, idx) => (
            <path
              key={`rim-${st.key}`}
              ref={(el) => {
                rimRefs.current[idx] = el;
              }}
              fill="#0b131e"
              stroke="#0b131e"
              strokeWidth="44"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

        {/* Layer 2: Playful dopamine-yellow die-cut border wrapping strictly around each alphabet glyph */}
        {stickerBorderColor && (
          <>
            {FLAT_STROKES.map((st, idx) => (
              <path
                key={`sticker-${st.key}`}
                ref={(el) => {
                  stickerRefs.current[idx] = el;
                }}
                fill={stickerBorderColor}
                stroke={stickerBorderColor}
                strokeWidth="34"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            <circle ref={originStickerRef} cx="116" cy="131" r="0" fill={stickerBorderColor} stroke="#0b131e" strokeWidth="5" />
            <circle ref={beaconStickerRef} cx="818" cy="55" r="0" fill={stickerBorderColor} stroke="#0b131e" strokeWidth="5" />
          </>
        )}

        {/* Layer 3: Crisp calligraphic alphabet letterforms */}
        {FLAT_STROKES.map((st, idx) => (
          <path
            key={st.key}
            ref={(el) => {
              pathRefs.current[idx] = el;
            }}
            fill={inkColor}
          />
        ))}
        {/* Living ambient beacon halos on 'a' origin dot & 'i' signal dot */}
        <circle cx="116" cy="131" r="11.8" fill="none" stroke="#ea580c" strokeWidth="6" className="wordmark-pulse-a" />
        <circle ref={originRef} cx="116" cy="131" r="0" fill="#ea580c" />
        <circle cx="818" cy="55" r="11.8" fill="none" stroke="#0891b2" strokeWidth="6" className="wordmark-pulse-i" />
        <circle ref={beaconRef} cx="818" cy="55" r="0" fill="#0891b2" />
      </svg>
    </button>
  );
}
