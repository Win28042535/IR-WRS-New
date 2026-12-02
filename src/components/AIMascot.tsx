"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { GuideMode } from "./AIJourneyGuide";

// ── IRis, style C "Abstract Symbol" (28×28 SVG viewBox) ──────────────────
// A round white face sitting in a yellow-green shell that wraps the lower
// half, a leaf on top and a "+" on the shell. Colours are the IR Plus CI
// yellow-green (primary-500/600/700), not the dark green of the concept art.
// Face circle: cx 14, cy 14.6, r 11.2 · eye centres cx 10.9 / 16.7 · mouth y≈17

export type MascotMood = GuideMode | "typing";

interface FaceSpec {
  eyeRy:   number;   // eye vertical radius; collapses to 0.08 on blink
  eyeCy:   number;   // eye centre Y
  eyeRx:   number;   // eye horizontal radius
  lookX:   number;   // resting gaze offset (thinking looks up and aside)
  arcEyes: boolean;  // celebrate uses happy-arc eyes instead of ovals
  mouth:   "none" | "smile" | "open" | "grin" | "dots";
}

const FACE: Record<MascotMood, FaceSpec> = {
  tip:       { eyeRy: 2.15, eyeCy: 13.0, eyeRx: 1.45, lookX: 0,   arcEyes: false, mouth: "smile" },
  insight:   { eyeRy: 2.15, eyeCy: 12.2, eyeRx: 1.45, lookX: 0.9, arcEyes: false, mouth: "open"  },
  recommend: { eyeRy: 1.5,  eyeCy: 13.2, eyeRx: 1.55, lookX: 0,   arcEyes: false, mouth: "smile" },
  celebrate: { eyeRy: 0,    eyeCy: 13.4, eyeRx: 1.6,  lookX: 0,   arcEyes: true,  mouth: "grin"  },
  typing:    { eyeRy: 2.15, eyeCy: 12.8, eyeRx: 1.45, lookX: 0,   arcEyes: false, mouth: "dots"  },
};

const INK = "#151823";
const EYE_L = 10.9;
const EYE_R = 16.7;

// ── Mouth renderer ────────────────────────────────────────────────────────

function Mouth({ kind, dx = 0 }: { kind: FaceSpec["mouth"]; dx?: number }) {
  const s = dx * 0.3; // slight mouth follow on gaze
  switch (kind) {
    case "smile":
      return (
        <path d={`M${12.4 + s} 16.9 Q${13.8 + s} 18.1 ${15.2 + s} 16.9`}
          stroke={INK} strokeWidth="1.1" fill="none" strokeLinecap="round" />
      );
    case "open":
      return <ellipse cx={14.3 + s} cy={17.3} rx={0.85} ry={0.75} fill={INK} opacity={0.8} />;
    case "grin":
      return (
        <path d={`M${11.8 + s} 16.5 Q${13.8 + s} 19.2 ${15.8 + s} 16.5 Z`}
          fill={INK} stroke={INK} strokeWidth="0.6" strokeLinejoin="round" />
      );
    case "dots":
      // "…" typing: three dots that pulse in turn (iris-dot in globals.css)
      return (
        <g>
          {[12.3, 13.8, 15.3].map((x, i) => (
            <circle key={x} cx={x + s} cy={17.3} r={0.62} fill={INK}
              className="iris-dot" style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </g>
      );
    default:
      return null;
  }
}

// ── Shared body parts (shell, leaf, plus) ─────────────────────────────────

const SHELL = "M3.5 9.2 C2.3 19.6 8.2 26.7 14.6 26.7 C21.2 26.7 25.9 22.1 25.6 16.4 C21.4 20.2 14.4 21 9.8 18.8 C6.6 17.2 4.5 13.8 3.5 9.2 Z";
const LEAF  = "M14.6 4.6 C15.8 1.4 20.6 0.3 25.2 1.5 C24.1 5.4 19.6 7.3 14.6 4.6 Z";

function BodyDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-face`} cx="38%" cy="30%" r="75%">
        <stop offset="0%"   stopColor="#FFFFFF" />
        <stop offset="70%"  stopColor="#F7F8F1" />
        <stop offset="100%" stopColor="#E4E7D6" />
      </radialGradient>
      <linearGradient id={`${id}-shell`} x1="0.15" y1="0.1" x2="0.8" y2="1">
        <stop offset="0%"   stopColor="#E3EB3C" />
        <stop offset="55%"  stopColor="#BCC416" />
        <stop offset="100%" stopColor="#8F9705" />
      </linearGradient>
      <linearGradient id={`${id}-leaf`} x1="0" y1="1" x2="1" y2="0">
        <stop offset="0%"   stopColor="#BCC416" />
        <stop offset="100%" stopColor="#E3EB3C" />
      </linearGradient>
    </defs>
  );
}

// ── LUMA Design Language shared type system ────────────────────────────

export type LumaType = "insight" | "recommendation" | "reasoning" | "gap" | "tip" | "celebrate";

const LUMA_COLOR: Record<LumaType, string> = {
  insight:        "#BCC416",
  recommendation: "#0D6EFD",
  reasoning:      "#6366F1",
  gap:            "#F59E0B",
  tip:            "#A0A3AB",
  celebrate:      "#34C759",
};

// Tiny IRis mark (round body + leaf, no face) as an inline AI-origin marker.
// At 14–20 px the full face and "+" turn to mush, so the chip keeps only the silhouette.
export function LumaChip({
  type  = "insight",
  size  = 14,
}: {
  type?: LumaType;
  size?: number;
}) {
  const color = LUMA_COLOR[type];
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden className="shrink-0">
      <circle cx="13.6" cy="15.4" r="11.2" fill={color} />
      <path d={LEAF} fill={color} />
      <path d="M6.5 11.5 A7.5 7.5 0 0 1 12.5 7.2" stroke="white" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

// IRis loading state replaces bare loading text on AI-flow pages
export function LumaLoader({ label = "กำลังเตรียมข้อมูล..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 px-6" role="status" aria-label={label}>
      <AIMascot mood="typing" size={40} />
      <p className="text-caption text-ir-t3" aria-hidden>{label}</p>
    </div>
  );
}

// ── Component ────────────────────────────────────────────────────────────

export function AIMascot({
  mood    = "tip",
  size    = 28,
  className = "",
  fluid   = false,
}: {
  mood?:      MascotMood;
  size?:      number;
  className?: string;
  /** 1em square: scales with the surrounding text (the landing headline) */
  fluid?:     boolean;
}) {
  const uid    = useId().replace(/:/g, "");
  const gradId = `mg-${uid}`;

  const [live,     setLive]   = useState<MascotMood>(mood);
  const [blinking, setBlink]  = useState(false);
  const [gazeX,    setGazeX]  = useState(0);
  const blinkRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gazeRef  = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => { setLive(mood); }, [mood]);

  // Blink every 3.5–7 s
  useEffect(() => {
    const sched = () => {
      blinkRef.current = setTimeout(() => {
        setBlink(true);
        setTimeout(() => { setBlink(false); sched(); }, 110);
      }, 3500 + Math.random() * 3500);
    };
    sched();
    return () => clearTimeout(blinkRef.current);
  }, []);

  // Gaze glance every 5–10 s
  useEffect(() => {
    const go = () => {
      gazeRef.current = setTimeout(() => {
        const off = (Math.random() > 0.5 ? 1 : -1) * (0.7 + Math.random() * 0.8);
        setGazeX(off);
        setTimeout(() => { setGazeX(0); go(); }, 650 + Math.random() * 450);
      }, 5000 + Math.random() * 5000);
    };
    go();
    return () => clearTimeout(gazeRef.current);
  }, []);

  const f      = FACE[live];
  const eyeRy  = blinking ? 0.08 : f.eyeRy;
  const isArc  = f.arcEyes;
  const isCel  = live === "celebrate";
  const gx     = gazeX * 0.6 + f.lookX; // smaller face than the old squircle, so a smaller glance
  const small  = !fluid && size < 24;   // below this the "+" on the shell is noise
  const dim    = fluid ? "1em" : size;

  return (
    <div
      aria-hidden
      data-mood={live}
      data-mascot="iris"
      className={["mascot-float-wrap shrink-0", className].filter(Boolean).join(" ")}
      style={{ width: dim, height: dim }}
    >
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 28 28"
        fill="none"
        overflow="visible"
        className="mascot-svg"
      >
        <BodyDefs id={gradId} />

        {/* ── Celebrate ring halo expands and fades on repeat ── */}
        {isCel && (
          <circle cx="14" cy="14.6" r="11.2" fill="none" stroke="#BCC416" strokeWidth="1.4" className="mascot-halo" />
        )}

        {/* ── Leaf (behind the head), face, shell, "+" ── */}
        <path d={LEAF} fill={`url(#${gradId}-leaf)`} />
        <path d="M15.6 4.4 C18.4 3.4 21.4 2.6 24.4 2" stroke="#8F9705" strokeOpacity="0.45" strokeWidth="0.55" strokeLinecap="round" />
        <circle cx="14" cy="14.6" r="11.2" fill={`url(#${gradId}-face)`} stroke="#D9DCC8" strokeWidth="0.5" />
        <ellipse cx="9.2" cy="8.6" rx="3" ry="1.6" transform="rotate(-28 9.2 8.6)" fill="white" opacity="0.9" />
        <path d={SHELL} fill={`url(#${gradId}-shell)`} />
        <path d="M5.2 18.6 C7.8 22.4 11.4 24.4 15.2 24.7" stroke="white" strokeOpacity="0.35" strokeWidth="0.9" strokeLinecap="round" fill="none" />
        {!small && (
          <g fill="white">
            <rect x="18.15" y="20.1" width="1.5" height="5" rx="0.6" />
            <rect x="16.4"  y="21.85" width="5" height="1.5" rx="0.6" />
          </g>
        )}

        {/* ── Eyes ── */}
        {isArc ? (
          // Happy arc eyes (^ ^) for celebrate
          <g transform={`translate(${gx}, 0)`}>
            {blinking ? (
              <>
                <line x1={EYE_L - 1.5} y1={13.4} x2={EYE_L + 1.5} y2={13.4} stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
                <line x1={EYE_R - 1.5} y1={13.4} x2={EYE_R + 1.5} y2={13.4} stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d={`M ${EYE_L - 1.6} 13.9 A 1.6 1.6 0 0 1 ${EYE_L + 1.6} 13.9`} stroke={INK} strokeWidth="1.4" fill="none" strokeLinecap="round" />
                <path d={`M ${EYE_R - 1.6} 13.9 A 1.6 1.6 0 0 1 ${EYE_R + 1.6} 13.9`} stroke={INK} strokeWidth="1.4" fill="none" strokeLinecap="round" />
              </>
            )}
          </g>
        ) : (
          // Tall oval eyes for tip / insight / recommend / typing
          <>
            <ellipse cx={EYE_L + gx} cy={f.eyeCy} rx={f.eyeRx} ry={eyeRy} fill={INK} className="mascot-eye" />
            <ellipse cx={EYE_R + gx} cy={f.eyeCy} rx={f.eyeRx} ry={eyeRy} fill={INK} className="mascot-eye" />
            {/* Specular highlights */}
            <circle cx={EYE_L + 0.5 + gx} cy={f.eyeCy - 0.9} r="0.5" fill="white" opacity="0.8" className="mascot-hl" />
            <circle cx={EYE_R + 0.5 + gx} cy={f.eyeCy - 0.9} r="0.5" fill="white" opacity="0.8" className="mascot-hl" />
          </>
        )}

        {/* ── Mouth ── */}
        <Mouth kind={f.mouth} dx={gx} />

        {/* ── Celebrate sparkles twinkling around the head ── */}
        {isCel && (
          <>
            <circle cx="3.2"  cy="6"    r="1.2" fill="#D7E027" className="mascot-spark mascot-spark-a" />
            <circle cx="26"   cy="9.5"  r="1.1" fill="#D7E027" className="mascot-spark mascot-spark-b" />
            <circle cx="2.4"  cy="20.5" r="1"   fill="#BCC416" className="mascot-spark mascot-spark-c" />
            <circle cx="26.4" cy="23.5" r="1"   fill="#BCC416" className="mascot-spark mascot-spark-d" />
          </>
        )}
      </svg>
    </div>
  );
}
