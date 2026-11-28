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
  className?: string;
}

export function AnimatedWordmark({ height = 84, durationMs = 2200, className = "" }: AnimatedWordmarkProps) {
  const shadowRefs = useRef<(SVGPathElement | null)[]>([]);
  const outlineRefs = useRef<(SVGPathElement | null)[]>([]);
  const fillRefs = useRef<(SVGPathElement | null)[]>([]);
  const originRef = useRef<SVGCircleElement | null>(null);
  const beaconRef = useRef<SVGCircleElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const renderFinal = useCallback(() => {
    FLAT_STROKES.forEach((st, idx) => {
      const d = buildRibbonPath(st.segs, st.wFn, 1, 0, st.samples);
      shadowRefs.current[idx]?.setAttribute("d", d);
      outlineRefs.current[idx]?.setAttribute("d", d);
      fillRefs.current[idx]?.setAttribute("d", d);
    });
    originRef.current?.setAttribute("r", "14");
    beaconRef.current?.setAttribute("r", "14");
  }, []);

  const play = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      renderFinal();
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const tOrig = Math.min(1, t / 0.16);
      originRef.current?.setAttribute("r", (tOrig > 0 ? Math.max(0, 14 * easeOutBack(tOrig)) : 0).toFixed(2));

      FLAT_STROKES.forEach((st, idx) => {
        const fillEl = fillRefs.current[idx];
        const outEl = outlineRefs.current[idx];
        const shEl = shadowRefs.current[idx];
        if (!fillEl) return;
        const local = Math.min(1, Math.max(0, (t - st.s0) / Math.max(0.01, st.s1 - st.s0)));
        if (local <= 0) {
          fillEl.setAttribute("d", "");
          outEl?.setAttribute("d", "");
          shEl?.setAttribute("d", "");
          return;
        }
        const prog = t < 1 ? easeInOutCubic(local) : 1;
        const sway = t < 1 ? (1 - local) * 4.2 * Math.sin(local * Math.PI) : 0;
        const d = buildRibbonPath(st.segs, st.wFn, prog, sway, st.samples);
        shEl?.setAttribute("d", d);
        outEl?.setAttribute("d", d);
        fillEl.setAttribute("d", d);
      });

      const tBeac = Math.min(1, Math.max(0, (t - 0.78) / 0.2));
      beaconRef.current?.setAttribute("r", (tBeac > 0 ? Math.max(0, 14 * easeOutBack(tBeac)) : 0).toFixed(2));

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        renderFinal();
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [durationMs, renderFinal]);

  useEffect(() => {
    const timer = window.setTimeout(() => play(), 180);
    return () => {
      window.clearTimeout(timer);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [play]);

  // Expanded comic canvas (-95..995 x -88..308 -> 1090x396) for billowing pop-art puff, halftone halo, curls & stars
  const width = Math.round((height * 1090) / 396);

  // Organic billowing pop-art comic cloud hugging the ashareeri wordmark
  const puffPath =
    "M 62 152 " +
    "C 4 140 -6 72 44 44 " +
    "C 54 -14 142 -36 196 4 " +
    "C 242 -50 352 -58 416 -8 " +
    "C 482 -58 602 -50 650 2 " +
    "C 716 -40 822 -24 854 36 " +
    "C 914 48 930 132 874 166 " +
    "C 892 224 812 266 742 234 " +
    "C 688 274 580 272 532 232 " +
    "C 476 276 364 274 316 232 " +
    "C 254 274 144 268 106 218 " +
    "C 42 224 20 184 62 152 Z";

  return (
    <button
      type="button"
      onClick={play}
      title="ashareeri — click to replay pop-art calligraphy"
      aria-label="ashareeri — replay pop-art wordmark animation"
      className={`group pop-wordmark inline-flex items-center bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="-95 -88 1090 396"
        width={width}
        height={height}
        className="block overflow-visible"
      >
        <title>ashareeri</title>
        <defs>
          <pattern id="ash-benday-dots" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
            <circle cx="11" cy="11" r="4.3" fill="currentColor" />
          </pattern>
          <radialGradient id="ash-halftone-fade" cx="50%" cy="50%" r="50%">
            <stop offset="56%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="86%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <mask id="ash-halftone-mask">
            <ellipse cx="452" cy="114" rx="525" ry="184" fill="url(#ash-halftone-fade)" />
          </mask>
        </defs>

        <g transform="rotate(-2.2 450 118)">
          {/* 1. Radial Ben-Day Comic Halftone Aura */}
          <ellipse
            cx="452"
            cy="114"
            rx="520"
            ry="180"
            fill="url(#ash-benday-dots)"
            mask="url(#ash-halftone-mask)"
            className="pop-halftone"
          />

          {/* 2. Snappy Comic Action Rays Shooting Out Behind Puff */}
          <g className="pop-outer-fill">
            <polygon points="154,18 96,-64 112,-72 172,10" />
            <polygon points="738,6 792,-76 808,-66 754,16" />
            <polygon points="846,192 938,248 928,260 838,204" />
            <polygon points="86,184 -4,232 6,244 96,196" />
          </g>

          {/* 3. Playful Comic Spirals & Curls */}
          <g fill="none" className="pop-outer-stroke" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
            {/* Top-left swirl */}
            <path d="M 46 58 L -18 14 C -48 -6 -76 22 -54 48 C -34 70 0 54 -10 26 C -16 10 -34 12 -36 26" />
            {/* Top-right mini curl */}
            <path d="M 678 -14 C 668 -46 704 -74 732 -54 C 756 -36 738 -4 714 -12 C 698 -18 702 -36 716 -34" />
            {/* Bottom-right swirl */}
            <path d="M 880 214 C 918 206 968 232 946 270 C 924 306 864 294 868 258 C 872 236 902 232 912 248" />
            {/* Bottom-left mini curl */}
            <path d="M 116 244 C 92 276 48 274 44 242 C 42 218 72 206 86 224 C 94 234 86 250 74 248" />
          </g>

          {/* 4. Billowing Dopamine-Yellow Comic Cloud Puff + Hard Black Drop Shadow */}
          <g className="pop-puff-float">
            <path d={puffPath} transform="translate(14, 15)" fill="#0B1016" />
            <path d={puffPath} fill="#FFE600" stroke="#0B1016" strokeWidth="13" strokeLinejoin="round" />
            {/* Playful warm comic highlight & inner puff crease lines */}
            <path
              d="M 122 184 C 194 228 320 236 422 204"
              fill="none"
              stroke="#0B1016"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M 556 218 C 636 234 736 220 792 182"
              fill="none"
              stroke="#0B1016"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M 188 18 C 220 2 264 -2 292 12"
              fill="none"
              stroke="#0B1016"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 548 10 C 584 -4 624 2 648 20"
              fill="none"
              stroke="#0B1016"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </g>

          {/* 5. Pop-Art 3D Calligraphic Wordmark: Solid Black Offset Shadow + Thick Ink Outline + Pure White Fill */}
          <g transform="translate(11, 13)">
            {FLAT_STROKES.map((st, idx) => (
              <path
                key={`sh-${st.key}`}
                ref={(el) => {
                  shadowRefs.current[idx] = el;
                }}
                fill="#0B1016"
                stroke="#0B1016"
                strokeWidth="22"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </g>

          <g>
            {FLAT_STROKES.map((st, idx) => (
              <path
                key={`out-${st.key}`}
                ref={(el) => {
                  outlineRefs.current[idx] = el;
                }}
                fill="#0B1016"
                stroke="#0B1016"
                strokeWidth="20"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </g>

          <g>
            {FLAT_STROKES.map((st, idx) => (
              <path
                key={`fill-${st.key}`}
                ref={(el) => {
                  fillRefs.current[idx] = el;
                }}
                fill="#FFFFFF"
              />
            ))}
          </g>

          {/* Signature Pop-Art 'a' Origin Dot & 'i' Signal Dot */}
          <circle
            ref={originRef}
            cx="116"
            cy="131"
            r="0"
            fill="#FF1E8E"
            stroke="#0B1016"
            strokeWidth="7.5"
          />
          <circle
            ref={beaconRef}
            cx="818"
            cy="55"
            r="0"
            fill="#00E5FF"
            stroke="#0B1016"
            strokeWidth="7.5"
          />

          {/* 6. Pop-Art 5-Point Comic Stars with Burst Lines */}
          <g className="pop-star-a" transform="translate(888, -28) rotate(12)">
            <polygon
              points="0,-38 11,-12 38,-10 17,8 24,35 0,20 -24,35 -17,8 -38,-10 -11,-12"
              transform="translate(7, 7)"
              fill="#0B1016"
            />
            <polygon
              points="0,-38 11,-12 38,-10 17,8 24,35 0,20 -24,35 -17,8 -38,-10 -11,-12"
              fill="#FF1E8E"
              stroke="#0B1016"
              strokeWidth="8.5"
              strokeLinejoin="round"
            />
            <g className="pop-outer-stroke" strokeWidth="5.5" strokeLinecap="round">
              <line x1="20" y1="-44" x2="28" y2="-62" />
              <line x1="48" y1="-22" x2="66" y2="-28" />
              <line x1="48" y1="6" x2="66" y2="12" />
              <line x1="-36" y1="-34" x2="-52" y2="-44" />
            </g>
          </g>

          <g className="pop-star-b" transform="translate(-32, 232) rotate(-14)">
            <polygon
              points="0,-32 9,-10 32,-8 14,7 20,29 0,16 -20,29 -14,7 -32,-8 -9,-10"
              transform="translate(6, 6)"
              fill="#0B1016"
            />
            <polygon
              points="0,-32 9,-10 32,-8 14,7 20,29 0,16 -20,29 -14,7 -32,-8 -9,-10"
              fill="#00E5FF"
              stroke="#0B1016"
              strokeWidth="8"
              strokeLinejoin="round"
            />
            <g className="pop-outer-stroke" strokeWidth="5" strokeLinecap="round">
              <line x1="-42" y1="-16" x2="-58" y2="-22" />
              <line x1="-38" y1="14" x2="-54" y2="20" />
              <line x1="-14" y1="40" x2="-20" y2="54" />
            </g>
          </g>
        </g>
      </svg>
    </button>
  );
}
