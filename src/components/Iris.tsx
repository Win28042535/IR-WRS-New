"use client";

// IRis, style C "Abstract Symbol" (concept sheet, 18 Dec 2026): a round white face held in a
// glossy shell that wraps from behind the head round to the front, a leaf on top and a "+"
// on the shell. Drawn in the demo's own yellow-green (ir-accent family), not the concept
// art's dark green. Seven expressions from the sheet: neutral, smile, excited, thinking,
// question, confident, typing. Plain SVG + CSS, no script to load.
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react";

export const IRIS_NAME = "ไอริส";

export type IrisExpression = "neutral" | "smile" | "excited" | "thinking" | "question" | "confident" | "typing";

export type IrisHandle = {
  /** show a speech bubble for a moment */
  say: (text: string, ms?: number) => void;
  /** change the face for `ms` (or until the next change when ms is 0 / missing) */
  express: (e: IrisExpression | null, ms?: number) => void;
  /** a short hop */
  hop: () => void;
};

const INK = "#141613";

export function Iris({
  ref,
  expression = "neutral",
  size,
  magnetic = false,
  greet,
  phrases,
  quiet = false,
  decorative = false,
  label = `${IRIS_NAME} ผู้ช่วยของ IR Plus`,
  className,
}: {
  ref?: Ref<IrisHandle>;
  expression?: IrisExpression;
  /** px, or any CSS width; leave out to fill the parent's width */
  size?: number | string;
  /** eyes follow the pointer */
  magnetic?: boolean;
  /** said once, shortly after it appears */
  greet?: string;
  /** "a|b|c": said in turn on hover / tap */
  phrases?: string;
  /** no idle glances or hops (small icons, busy panels) */
  quiet?: boolean;
  decorative?: boolean;
  label?: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const root = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState<IrisExpression | null>(null);
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null);
  const [blink, setBlink] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [hopKey, setHopKey] = useState(0);
  const timers = useRef<{ face?: number; bubble?: number }>({});
  const phraseIdx = useRef(0);
  const shown = face ?? expression;

  const say = (text: string, ms = 2600) => {
    window.clearTimeout(timers.current.bubble);
    setBubble({ text, key: Date.now() });
    timers.current.bubble = window.setTimeout(() => setBubble(null), ms);
  };
  const express = (e: IrisExpression | null, ms?: number) => {
    window.clearTimeout(timers.current.face);
    setFace(e);
    if (e && ms) timers.current.face = window.setTimeout(() => setFace(null), ms);
  };
  useImperativeHandle(ref, () => ({ say, express, hop: () => setHopKey((k) => k + 1) }));

  // blink every few seconds
  useEffect(() => {
    let t = 0;
    const next = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        window.setTimeout(() => { setBlink(false); next(); }, 120);
      }, 3200 + Math.random() * 3600);
    };
    next();
    return () => window.clearTimeout(t);
  }, []);

  // idle glance (when not following the pointer)
  useEffect(() => {
    if (quiet || magnetic) return;
    let t = 0;
    const go = () => {
      t = window.setTimeout(() => {
        setGaze({ x: (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 2), y: 0 });
        window.setTimeout(() => { setGaze({ x: 0, y: 0 }); go(); }, 700 + Math.random() * 500);
      }, 5000 + Math.random() * 5000);
    };
    go();
    return () => window.clearTimeout(t);
  }, [quiet, magnetic]);

  // eyes follow the pointer
  useEffect(() => {
    if (!magnetic) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = root.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 400);
        setGaze({ x: (dx / d) * 4.5 * k, y: (dy / d) * 3.5 * k });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); if (raf) cancelAnimationFrame(raf); };
  }, [magnetic]);

  // greeting
  useEffect(() => {
    if (!greet) return;
    const t = window.setTimeout(() => { say(greet); express("smile", 2600); setHopKey((k) => k + 1); }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [greet]);

  useEffect(() => () => { window.clearTimeout(timers.current.face); window.clearTimeout(timers.current.bubble); }, []);

  const list = phrases?.split("|").filter(Boolean) ?? [];
  const poke = () => {
    if (!list.length) return;
    say(list[phraseIdx.current % list.length]);
    phraseIdx.current += 1;
    express("smile", 1800);
    setHopKey((k) => k + 1);
  };

  return (
    <div
      ref={root}
      className={["iris-mascot relative inline-block shrink-0 align-middle", className].filter(Boolean).join(" ")}
      style={{ width: size ?? "100%" }}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
      data-expression={shown}
      onPointerEnter={list.length ? poke : undefined}
      onClick={list.length ? poke : undefined}
    >
      <div key={hopKey} className={hopKey ? "iris-hop" : undefined}>
        <div className={quiet ? undefined : "iris-float"}>
          <IrisArt id={uid} expression={shown} blink={blink} gaze={gaze} />
        </div>
      </div>
      {bubble && (
        <span key={bubble.key} aria-live="polite"
          className="iris-say pointer-events-none absolute bottom-[88%] left-[62%] z-10 whitespace-nowrap rounded-2xl rounded-bl-sm bg-ir-dark px-3 py-1.5 text-small font-semibold leading-tight tracking-normal text-white shadow-e2">
          {bubble.text}
        </span>
      )}
    </div>
  );
}

/** The drawing itself (100 × 100). Also used where only a still picture is needed. */
export function IrisArt({ id, expression = "neutral", blink = false, gaze = { x: 0, y: 0 } }: {
  id: string;
  expression?: IrisExpression;
  blink?: boolean;
  gaze?: { x: number; y: number };
}) {
  const gx = gaze.x, gy = gaze.y;
  const L = 41 + gx, R = 61 + gx, Y = 43 + gy;
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" fill="none" overflow="visible" aria-hidden="true" className="block">
      <defs>
        <radialGradient id={`${id}-face`} cx="40%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#F6F7F1" />
          <stop offset="100%" stopColor="#D9DDCB" />
        </radialGradient>
        <linearGradient id={`${id}-shell`} x1="0.1" y1="0" x2="0.75" y2="1">
          <stop offset="0%" stopColor="#EEF46A" />
          <stop offset="38%" stopColor="#D7E027" />
          <stop offset="78%" stopColor="#A9B11A" />
          <stop offset="100%" stopColor="#7C8404" />
        </linearGradient>
        <linearGradient id={`${id}-back`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#BCC416" />
          <stop offset="100%" stopColor="#6E7503" />
        </linearGradient>
        <linearGradient id={`${id}-leaf`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#A9B11A" />
          <stop offset="55%" stopColor="#D7E027" />
          <stop offset="100%" stopColor="#EEF46A" />
        </linearGradient>
        <radialGradient id={`${id}-shade`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#141613" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#141613" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ground shadow */}
      <ellipse cx="52" cy="97" rx="30" ry="3.2" fill={`url(#${id}-shade)`} />

      {/* back of the shell, behind the head */}
      <path d="M36 19 C20 26 9 46 12 65 C15 84 37 96 60 93 C76 90 90 80 93 62 C80 74 60 80 42 74 C30 70 29 40 36 19 Z" fill={`url(#${id}-back)`} />

      {/* leaf */}
      <path d="M53 17 C57 6 72 -1 94 1 C90 14 76 23 53 17 Z" fill={`url(#${id}-leaf)`} />
      <path d="M56 15.5 C66 11 78 7 90 3.5" stroke="#7C8404" strokeOpacity="0.4" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M60 10 C66 5 76 2.5 86 2.5" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />

      {/* face */}
      <circle cx="52" cy="47" r="32" fill={`url(#${id}-face)`} />
      <ellipse cx="38" cy="27" rx="9" ry="4.6" transform="rotate(-30 38 27)" fill="#FFFFFF" opacity="0.95" />

      {/* front of the shell: wraps the lower face from left to right */}
      <path d="M15 46 C22 66 44 79 70 72 C80 69 88 62 94 52 C95 74 82 92 58 95 C36 97 16 84 13 64 C12 57 13 51 15 46 Z" fill={`url(#${id}-shell)`} />
      {/* the shell's rim, catching the light */}
      <path d="M16 48 C24 66 45 77 69 71 C79 68 87 61 93 53" stroke="#F6FA9E" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
      {/* gloss on the shell */}
      <path d="M22 70 C28 81 40 88 54 89" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />

      {/* plus */}
      <g transform="translate(72 79)">
        <rect x="-3.2" y="-9" width="6.4" height="18" rx="2.4" fill="#FFFFFF" />
        <rect x="-9" y="-3.2" width="18" height="6.4" rx="2.4" fill="#FFFFFF" />
      </g>

      <Face expression={expression} blink={blink} L={L} R={R} Y={Y} />
    </svg>
  );
}

function Face({ expression, blink, L, R, Y }: { expression: IrisExpression; blink: boolean; L: number; R: number; Y: number }) {
  const s = { stroke: INK, strokeWidth: 3.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const oval = (x: number, y: number, ry = 7.4) =>
    blink ? <path d={`M${x - 4.4} ${y} H${x + 4.4}`} {...s} />
      : <g key={x}><ellipse cx={x} cy={y} rx="4.4" ry={ry} fill={INK} className="iris-eye" /><circle cx={x + 1.5} cy={y - ry * 0.45} r="1.4" fill="#FFFFFF" /></g>;
  switch (expression) {
    case "smile": // ^ ^
      return <g><path d={`M${L - 5} ${Y + 2} Q${L} ${Y - 6} ${L + 5} ${Y + 2}`} {...s} /><path d={`M${R - 5} ${Y + 2} Q${R} ${Y - 6} ${R + 5} ${Y + 2}`} {...s} /></g>;
    case "excited": // > <  with a little burst
      return (
        <g>
          <path d={`M${L - 4.5} ${Y - 5} L${L + 3.5} ${Y} L${L - 4.5} ${Y + 5}`} {...s} />
          <path d={`M${R + 4.5} ${Y - 5} L${R - 3.5} ${Y} L${R + 4.5} ${Y + 5}`} {...s} />
          <g stroke="#A9B11A" strokeWidth="2.6" strokeLinecap="round" className="iris-burst">
            <path d="M86 18 L91 12" /><path d="M90 26 L97 24" /><path d="M80 13 L81 6" />
          </g>
        </g>
      );
    case "thinking": // eyes up and aside, thought dots
      return (
        <g>
          {oval(L + 2.5, Y - 3, 6.6)}{oval(R + 2.5, Y - 3, 6.6)}
          <circle cx="88" cy="28" r="2.2" fill="#C5C9BD" className="iris-think iris-think-a" />
          <circle cx="94" cy="20" r="3.2" fill="#C5C9BD" className="iris-think iris-think-b" />
        </g>
      );
    case "question": // one eye squints, "?"
      return (
        <g>
          {oval(L, Y + 1, 6.4)}
          <path d={`M${R - 4.5} ${Y + 1} H${R + 4.5}`} {...s} />
          <path d="M84 12 C84 6 93 6 93 12 C93 16 88 16 88 21" stroke="#A9B11A" strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="88" cy="26.5" r="1.8" fill="#A9B11A" />
        </g>
      );
    case "confident": // half-closed, pleased; a sparkle
      return (
        <g>
          <path d={`M${L - 5} ${Y - 1} Q${L} ${Y + 6} ${L + 5} ${Y - 1}`} {...s} />
          <path d={`M${R - 5} ${Y - 1} Q${R} ${Y + 6} ${R + 5} ${Y - 1}`} {...s} />
          <path d="M89 10 L91 16 L97 18 L91 20 L89 26 L87 20 L81 18 L87 16 Z" fill="#D7E027" className="iris-spark" />
        </g>
      );
    case "typing": // ••• in a small bubble beside the face
      return (
        <g>
          {oval(L, Y, 6.8)}{oval(R, Y, 6.8)}
          <rect x="76" y="6" width="22" height="13" rx="6.5" fill="#FFFFFF" stroke="#DADDD3" strokeWidth="1.2" />
          {[81.5, 87, 92.5].map((x, i) => (
            <circle key={x} cx={x} cy="12.5" r="1.7" fill={INK} className="iris-dot" style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </g>
      );
    default:
      return <g>{oval(L, Y)}{oval(R, Y)}</g>;
  }
}
