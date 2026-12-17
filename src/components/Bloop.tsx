"use client";

// IRis on the live-site layout: now drawn as the style C mascot (Iris.tsx) instead of the
// live site's "Bloop" blob script (18 Dec 2026). Same props and handle as before, so the
// homepage and the guide keep working unchanged.
import { useImperativeHandle, useRef, type Ref } from "react";
import { Iris, IRIS_NAME, type IrisExpression, type IrisHandle } from "@/components/Iris";

export { IRIS_NAME };

export type BloopMood =
  | "happy" | "love" | "surprised" | "sleepy" | "sad" | "angry" | "shy" | "dizzy" | "curious"
  | "thinking" | "writing" | "working" | "searching" | "loading" | "talking";

export type BloopHandle = {
  say: (text: string) => void;
  act: (name: string) => void;
  mood: (name: BloopMood | null, ms?: number) => void;
};

const MOOD: Record<BloopMood, IrisExpression> = {
  happy: "smile", love: "smile", shy: "smile", surprised: "excited", angry: "excited",
  sleepy: "confident", sad: "question", dizzy: "question", curious: "question",
  thinking: "thinking", searching: "thinking", loading: "thinking", writing: "typing", working: "typing",
  talking: "smile",
};

export function Bloop({
  ref, mood = null, phrases, magnetic = false, greet, quiet = false, decorative = false, size,
  label = `${IRIS_NAME} ผู้ช่วยของ IR Plus`, className,
}: {
  ref?: Ref<BloopHandle>;
  mood?: BloopMood | null;
  /** kept for older callers; IRis has one shape */
  shape?: "splat" | "round" | "square";
  phrases?: string;
  magnetic?: boolean;
  greet?: string;
  quiet?: boolean;
  decorative?: boolean;
  size?: number | string;
  label?: string;
  className?: string;
}) {
  const iris = useRef<IrisHandle>(null);
  useImperativeHandle(ref, () => ({
    say: (t) => iris.current?.say(t),
    act: () => iris.current?.hop(),
    mood: (n, ms) => iris.current?.express(n ? MOOD[n] : null, ms),
  }));
  return (
    <Iris ref={iris} expression={mood ? MOOD[mood] : "neutral"} phrases={phrases} magnetic={magnetic} greet={greet}
      quiet={quiet} decorative={decorative} size={size} label={label} className={className} />
  );
}
