import { useCallback, useEffect, useId, useRef } from "react";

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
  lang?: "en" | "ml";
  className?: string;
}

export function AnimatedWordmark({ height = 88, durationMs = 2000, lang = "en", className = "" }: AnimatedWordmarkProps) {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const highlightRefs = useRef<(SVGPathElement | null)[]>([]);
  const fillRefs = useRef<(SVGPathElement | null)[]>([]);
  const originRef = useRef<SVGCircleElement | null>(null);
  const beaconRef = useRef<SVGCircleElement | null>(null);
  const beaconRingRef = useRef<SVGCircleElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const renderFinal = useCallback(() => {
    FLAT_STROKES.forEach((st, idx) => {
      const d = buildRibbonPath(st.segs, st.wFn, 1, 0, st.samples);
      highlightRefs.current[idx]?.setAttribute("d", d);
      fillRefs.current[idx]?.setAttribute("d", d);
    });
    originRef.current?.setAttribute("r", "12.5");
    beaconRef.current?.setAttribute("r", "12.5");
    beaconRingRef.current?.removeAttribute("visibility");
  }, []);

  const play = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isHiddenBreakpoint = svgRef.current ? svgRef.current.getBoundingClientRect().width === 0 : false;
    if (reduced || isHiddenBreakpoint) {
      renderFinal();
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const tOrig = Math.min(1, t / 0.16);
      originRef.current?.setAttribute("r", (tOrig > 0 ? Math.max(0, 12.5 * easeOutBack(tOrig)) : 0).toFixed(2));

      FLAT_STROKES.forEach((st, idx) => {
        const fillEl = fillRefs.current[idx];
        const hiEl = highlightRefs.current[idx];
        if (!fillEl) return;
        const local = Math.min(1, Math.max(0, (t - st.s0) / Math.max(0.01, st.s1 - st.s0)));
        if (local <= 0) {
          fillEl.setAttribute("d", "");
          hiEl?.setAttribute("d", "");
          return;
        }
        const prog = t < 1 ? easeInOutCubic(local) : 1;
        const sway = t < 1 ? (1 - local) * 3.8 * Math.sin(local * Math.PI) : 0;
        const d = buildRibbonPath(st.segs, st.wFn, prog, sway, st.samples);
        hiEl?.setAttribute("d", d);
        fillEl.setAttribute("d", d);
      });

      const tBeac = Math.min(1, Math.max(0, (t - 0.78) / 0.2));
      beaconRef.current?.setAttribute("r", (tBeac > 0 ? Math.max(0, 12.5 * easeOutBack(tBeac)) : 0).toFixed(2));
      if (tBeac <= 0.15) {
        beaconRingRef.current?.setAttribute("visibility", "hidden");
      } else {
        beaconRingRef.current?.removeAttribute("visibility");
      }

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
    const initTimer = window.setTimeout(() => play(), 180);
    // Periodically replay calligraphic brush-stroke write-in so the wordmark stays eye-catching
    const loopInterval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      play();
    }, durationMs + 6800);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(loopInterval);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [durationMs, play]);

  // Expanded comic canvas (-95..995 x -88..308 -> 1090x396) for billowing pop-art puff, halftone halo, curls & stars
  const width = Math.round((height * 1090) / 396);
  const dotsId = `ash-benday-dots-${rawUid}`;
  const fadeId = `ash-halftone-fade-${rawUid}`;
  const maskId = `ash-halftone-mask-${rawUid}`;

  // Organic billowing pop-art comic cloud hugging the ashareeri wordmark with clean inner breathing room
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
      title={lang === "ml" ? "അശരീരി — ആനിമേഷൻ വീണ്ടും കാണാൻ ക്ലിക്ക് ചെയ്യുക" : "ashareeri — click to replay pop-art calligraphy"}
      aria-label={lang === "ml" ? "അശരീരി — ലോഗോ ആനിമേഷൻ വീണ്ടും പ്രവർത്തിപ്പിക്കുക" : "ashareeri — replay pop-art wordmark animation"}
      className={`group pop-wordmark inline-flex items-center bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)] ${className}`}
    >
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="-95 -88 1090 396"
        width={width}
        height={height}
        className="pop-wordmark-svg block overflow-visible"
      >
        <title>ashareeri</title>
        <defs>
          <pattern id={dotsId} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
            <circle cx="11" cy="11" r="4.1" fill="currentColor" />
          </pattern>
          <radialGradient id={fadeId} cx="50%" cy="50%" r="50%">
            <stop offset="56%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="86%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <mask id={maskId}>
            <ellipse cx="452" cy="114" rx="525" ry="184" fill={`url(#${fadeId})`} />
          </mask>
        </defs>

        <g transform="rotate(-2.2 450 118)">
          {/* 1. Radial Ben-Day Comic Halftone Aura */}
          <ellipse
            cx="452"
            cy="114"
            rx="520"
            ry="180"
            fill={`url(#${dotsId})`}
            mask={`url(#${maskId})`}
            className="pop-halftone"
          />

          {/* 2. Snappy Comic Action Rays Shooting Out Behind Puff */}
          <g className="pop-outer-fill pop-rays">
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
          <g>
            <path d={puffPath} transform="translate(13, 14)" fill="#0B1016" />
            <path d={puffPath} fill="#FFE600" stroke="#0B1016" strokeWidth="12" strokeLinejoin="round" />
            {/* Crisp outer puff accent arcs kept well clear of the lettering */}
            <path
              d="M 152 222 C 216 246 312 248 394 228"
              fill="none"
              stroke="#0B1016"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M 578 228 C 652 242 742 234 794 202"
              fill="none"
              stroke="#0B1016"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M 192 8 C 228 -8 272 -10 302 4"
              fill="none"
              stroke="#0B1016"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              d="M 552 2 C 588 -12 628 -6 654 12"
              fill="none"
              stroke="#0B1016"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          </g>

          {/* 5. Razor-Sharp 16.8:1 Contrast Calligraphic Lettering: Crisp White 3D Offset Pop + Pure Jet-Black Fill (wide-open counters!) */}
          <g transform="translate(6, 7)">
            {FLAT_STROKES.map((st, idx) => (
              <path
                key={`hi-${st.key}`}
                ref={(el) => {
                  highlightRefs.current[idx] = el;
                }}
                fill="#FFFFFF"
                stroke="#FFFFFF"
                strokeWidth="4"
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
                fill="#0B1016"
              />
            ))}
          </g>

          {/* Signature Pop-Art 'a' Origin Dot (Hot Magenta) & 'i' Signal Dot (Electric Cyan + Live Broadcast Ping) */}
          <circle
            ref={beaconRingRef}
            cx="818"
            cy="55"
            r="16"
            fill="none"
            stroke="#00E5FF"
            strokeWidth="5"
            visibility="hidden"
            className="pop-beacon-ring"
          />
          <circle
            ref={originRef}
            cx="116"
            cy="131"
            r="0"
            fill="#FF1E8E"
            stroke="#0B1016"
            strokeWidth="4.5"
            className="pop-origin-dot"
          />
          <circle
            ref={beaconRef}
            cx="818"
            cy="55"
            r="0"
            fill="#00B8FF"
            stroke="#0B1016"
            strokeWidth="4.5"
            className="pop-beacon-dot"
          />

          {/* 6. Pop-Art 5-Point Comic Stars (positioned in outer <g> so inner CSS scale never overrides translate!) */}
          <g transform="translate(894, -20) rotate(12)">
            <g className="pop-star-a">
              <polygon
                points="0,-36 10,-11 36,-9 16,8 22,33 0,19 -22,33 -16,8 -36,-9 -10,-11"
                transform="translate(6, 6)"
                fill="#0B1016"
              />
              <polygon
                points="0,-36 10,-11 36,-9 16,8 22,33 0,19 -22,33 -16,8 -36,-9 -10,-11"
                fill="#FF1E8E"
                stroke="#0B1016"
                strokeWidth="8"
                strokeLinejoin="round"
              />
              <g className="pop-outer-stroke" strokeWidth="5.5" strokeLinecap="round">
                <line x1="20" y1="-42" x2="28" y2="-58" />
                <line x1="46" y1="-20" x2="62" y2="-26" />
                <line x1="46" y1="6" x2="62" y2="12" />
                <line x1="-34" y1="-32" x2="-48" y2="-42" />
              </g>
            </g>
          </g>

          <g transform="translate(-26, 224) rotate(-14)">
            <g className="pop-star-b">
              <polygon
                points="0,-30 8,-9 30,-7 13,7 19,27 0,15 -19,27 -13,7 -30,-7 -8,-9"
                transform="translate(5, 5)"
                fill="#0B1016"
              />
              <polygon
                points="0,-30 8,-9 30,-7 13,7 19,27 0,15 -19,27 -13,7 -30,-7 -8,-9"
                fill="#00E5FF"
                stroke="#0B1016"
                strokeWidth="7.5"
                strokeLinejoin="round"
              />
              <g className="pop-outer-stroke" strokeWidth="5" strokeLinecap="round">
                <line x1="-40" y1="-14" x2="-54" y2="-20" />
                <line x1="-36" y1="14" x2="-50" y2="20" />
                <line x1="-14" y1="38" x2="-20" y2="52" />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </button>
  );
}
