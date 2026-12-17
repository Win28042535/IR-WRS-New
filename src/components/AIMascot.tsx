"use client";
import type { GuideMode } from "./AIJourneyGuide";
import { Iris, type IrisExpression } from "./Iris";

// IRis, style C: drawn by Iris.tsx. This file keeps the older names (AIMascot, LumaChip,
// LumaLoader) used around the app.

export type MascotMood = GuideMode | "typing";

// the leaf on top of the head, for the small coloured chip below
const LEAF = "M14.6 4.6 C15.8 1.4 20.6 0.3 25.2 1.5 C24.1 5.4 19.6 7.3 14.6 4.6 Z";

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

// Drawn by Iris.tsx since 18 Dec 2026 (style C, seven expressions); this keeps the older
// mood names working for the guide panel, loader and status page.
const EXPRESSION: Record<MascotMood, IrisExpression> = {
  tip: "neutral", insight: "thinking", recommend: "confident", celebrate: "excited", typing: "typing",
};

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
  return (
    <Iris expression={EXPRESSION[mood]} size={fluid ? "1em" : size} quiet={!fluid && size < 48} decorative
      className={["shrink-0", className].filter(Boolean).join(" ")} />
  );
}
