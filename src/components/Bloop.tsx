"use client";

// IRis as the live site draws her: the "Bloop" blob from /public/bloop (a self-contained
// script + stylesheet, loaded once on first use). Ported from ir-requirement.intern-studio.com,
// 17 Dec 2026.
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export const IRIS_NAME = "ไอริส";

export type BloopMood =
  | "happy" | "love" | "surprised" | "sleepy" | "sad" | "angry" | "shy" | "dizzy" | "curious"
  | "thinking" | "writing" | "working" | "searching" | "loading" | "talking";

type MascotApi = {
  init: (root: ParentNode) => void;
  destroy: (el: HTMLElement) => void;
  mood: (name: BloopMood | null, ms: number | undefined, el: HTMLElement) => void;
  act: (name: string, el: HTMLElement) => void;
  say: (text: string, el: HTMLElement) => void;
};

export type BloopHandle = {
  say: (text: string) => void;
  act: (name: string) => void;
  mood: (name: BloopMood | null, ms?: number) => void;
};

declare global {
  interface Window { Mascot?: MascotApi }
}

let loading: Promise<MascotApi> | null = null;

function loadMascot(): Promise<MascotApi> {
  if (window.Mascot) return Promise.resolve(window.Mascot);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    if (!document.querySelector("link[data-bloop]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/bloop/mascot.css";
      link.dataset.bloop = "";
      document.head.appendChild(link);
    }
    const s = document.createElement("script");
    s.src = "/bloop/mascot.js";
    s.async = true;
    s.onload = () => (window.Mascot ? resolve(window.Mascot) : reject(new Error("Bloop ไม่พร้อม")));
    s.onerror = () => {
      loading = null;
      reject(new Error("โหลด Bloop ไม่สำเร็จ"));
    };
    document.body.appendChild(s);
  });
  return loading;
}

export function Bloop({
  ref,
  mood = null,
  shape = "splat",
  phrases,
  magnetic = false,
  greet,
  quiet = false,
  decorative = false,
  size,
  label = `${IRIS_NAME} ผู้ช่วยของ IR Plus`,
  className,
}: {
  ref?: Ref<BloopHandle>;
  mood?: BloopMood | null;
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
  const el = useRef<HTMLDivElement>(null);
  const api = useRef<MascotApi | null>(null);
  const moodRef = useRef(mood);

  useImperativeHandle(ref, () => ({
    say: (t) => { if (el.current) api.current?.say(t, el.current); },
    act: (n) => { if (el.current) api.current?.act(n, el.current); },
    mood: (n, ms) => { if (el.current) api.current?.mood(n, ms, el.current); },
  }));

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let gone = false;
    let greetTimer = 0;
    loadMascot()
      .then((m) => {
        if (gone) return;
        api.current = m;
        m.init(node.parentElement ?? document);
        if (moodRef.current) m.mood(moodRef.current, 0, node);
        if (greet) greetTimer = window.setTimeout(() => m.say(greet, node), 700);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      window.clearTimeout(greetTimer);
      api.current?.destroy(node);
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    moodRef.current = mood;
    if (el.current && api.current) api.current.mood(mood, 0, el.current);
  }, [mood]);

  return (
    <div
      ref={el}
      className={["mascot", className].filter(Boolean).join(" ")}
      data-mascot="deco"
      data-colour="lime"
      data-shape={shape}
      data-bubble="black"
      data-magnetic={magnetic ? "true" : "false"}
      data-phrases={phrases}
      data-quiet={quiet ? "true" : undefined}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : label}
      role={decorative ? undefined : "img"}
      style={size ? { width: size } : undefined}
    />
  );
}
