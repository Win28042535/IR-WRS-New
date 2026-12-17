"use client";
// IRis, the IR Plus helper, placed the way the reference build places its mascot (2 Dec 2026):
//   IrisHeroBuddy  — small IRis inside the landing headline, with a speech bubble
//   IrisFlowGuide  — on the form: the welcome dialog ("guide me" / "on my own") and the
//                    step tips (spotlight on a field + a card with IRis, dots, next)
//   IrisHelpButton — top right of the step bar: opens this step's tips again
// The summary loader's big IRis lives in Loader.tsx (PageLoader `big`).
// Choice, "tips off" and which steps were already shown are kept in localStorage.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AIMascot, type MascotMood } from "@/components/AIMascot";

export const IRIS_NAME = "IRis";

// ── Store ────────────────────────────────────────────────────────────────

type Mode = "guided" | "self" | null;
interface IrisState { mode: Mode; off: boolean; seen: number[]; open: number | null; loaded: boolean }

const KEY = "wrs-iris-guide-v1";
const EMPTY: IrisState = { mode: null, off: false, seen: [], open: null, loaded: false };
let state: IrisState = EMPTY;
const listeners = new Set<() => void>();

function load() {
  if (state.loaded || typeof window === "undefined") return;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    state = { mode: saved.mode ?? null, off: !!saved.off, seen: Array.isArray(saved.seen) ? saved.seen : [], open: null, loaded: true };
  } catch {
    state = { ...EMPTY, loaded: true };
  }
}
function set(patch: Partial<IrisState>) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify({ mode: state.mode, off: state.off, seen: state.seen })); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  load();
  listeners.add(l);
  queueMicrotask(l); // the first client read happens after load()
  return () => { listeners.delete(l); };
}

export const iris = {
  choose: (mode: "guided" | "self") => set({ mode, off: mode === "self" }),
  openTips: (step: number) => set({ open: step }),
  closeTips: (step: number) => set({ open: null, seen: state.seen.includes(step) ? state.seen : [...state.seen, step] }),
  turnOff: () => set({ open: null, off: true }),
};

export function useIris(): IrisState {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

// ── Tips per step (targets are ids / data-iris marks inside the step card) ─

interface Tip { target: string; title: string; body: string }

const TIPS: Record<number, Tip[]> = {
  1: [
    { target: "#company-field", title: "เริ่มจากชื่อบริษัท", body: "พิมพ์ชื่อบริษัทหรือองค์กร ชื่อย่อก็ได้ แก้ทีหลังได้เสมอ" },
    { target: "#website-field", title: "เว็บไซต์ปัจจุบัน (ถ้ามี)", body: "ทีมใช้ดูสี ฟอนต์ และเนื้อหาเดิมของบริษัท ยังไม่มีก็ข้ามได้" },
    { target: '[data-iris="next"]', title: "กด “ถัดไป” เมื่อพร้อม", body: "คำตอบบันทึกอัตโนมัติ ปิดหน้าแล้วกลับมาทำต่อจากจุดเดิมได้" },
  ],
  2: [
    { target: '[data-iris="ci-choice"]', title: "ใช้ CI เดิม หรือ CI ใหม่", body: "CI เดิม คือใช้สี ฟอนต์ และโลโก้จากเว็บไซต์ปัจจุบัน ส่วน CI ใหม่ ทีมจะเสนอให้ แนบสิ่งที่มีอยู่ไว้ได้" },
    { target: '[data-iris="next"]', title: "ไม่แน่ใจก็ไปต่อได้", body: "ทีมออกแบบตรวจ CI ให้อีกครั้งก่อนเริ่มงาน" },
  ],
  3: [
    { target: '[data-iris="suggested"]', title: "AI เลือกกลุ่มผู้ชมไว้ให้แล้ว", body: "เรียงตามที่เว็บ IR ส่วนใหญ่ใช้ ถ้าเห็นด้วย กด “ถัดไป” ได้เลย" },
    { target: "#audience-field", title: "ปรับเองได้", body: "กดการ์ดเพื่อเพิ่มหรือเอาออก และจัดลำดับจากกลุ่มที่สำคัญที่สุด" },
  ],
  4: [
    { target: '[data-iris="suggested"]', title: "AI เลือกเป้าหมายไว้ให้แล้ว", body: "เป็นเป้าหมายที่เว็บ IR ส่วนใหญ่ใช้ ถ้าเห็นด้วย กด “ถัดไป” ได้เลย" },
    { target: "#goals-field", title: "ปรับเองได้", body: "กดการ์ดเพื่อเพิ่มหรือเอาออก และเรียงจากเรื่องที่สำคัญที่สุด" },
  ],
  5: [
    { target: "#quiz-options", title: "เลือกภาพที่ใกล้กับที่ชอบ", body: "ไม่มีถูกหรือผิด เลือกจากความรู้สึกแรก ระบบสรุปเป็นแนวทางดีไซน์ให้" },
  ],
  6: [
    { target: "#structure-field", title: "จัดส่วนบนหน้าหลัก", body: "ส่วนที่ AI แนะนำใส่ไว้ให้แล้ว เพิ่ม เอาออก หรือสลับลำดับได้" },
    { target: '[data-iris="next"]', title: "ใช้ตามที่แนะนำก็ได้", body: "ถ้าเห็นด้วยกับลำดับนี้ กดไปขั้นถัดไปได้เลย" },
  ],
  7: [
    { target: '[data-iris="inspiration"]', title: "แนบเว็บหรือภาพที่ชอบ", body: "วางลิงก์หรือแนบรูป ทีมใช้ดูว่าคุณชอบแนวไหน ขั้นนี้ไม่บังคับ" },
    { target: "#inspiration-note", title: "อยากบอกอะไรเพิ่ม", body: "เขียนสิ่งที่ชอบหรือไม่ชอบไว้ตรงนี้ได้" },
  ],
  8: [
    { target: "#deliver-summary", title: "นี่คือสรุปแนวทางเว็บไซต์ของคุณ", body: "ตรวจคำตอบทั้งหมดในหน้าเดียว ถ้าอยากแก้ ย้อนกลับไปขั้นก่อนหน้าได้" },
    { target: '[data-iris="next"]', title: "กรอกข้อมูลติดต่อแล้วส่ง", body: "ทีม IR Plus จะติดต่อกลับเพื่อคุยรายละเอียด" },
  ],
};

// ── Welcome dialog ───────────────────────────────────────────────────────

function IrisWelcome({ onGuided, onSelf }: { onGuided: () => void; onSelf: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  return createPortal(
    <div className="fixed inset-0 z-[10002] grid place-items-center bg-ir-dark/45 px-4 backdrop-blur-[2px]"
      onKeyDown={(e) => { if (e.key === "Escape") onSelf(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="iris-welcome-title"
        className="iris-pop w-full max-w-[420px] rounded-2xl bg-ir-card p-6 text-center shadow-e3 sm:p-7">
        <div className="flex justify-center"><AIMascot mood="tip" size={84} /></div>
        <p className="mt-3 text-small font-semibold text-ir-accent-text">สวัสดี! เราชื่อ {IRIS_NAME}</p>
        <h2 id="iris-welcome-title" className="mt-1 text-heading font-semibold tracking-tight text-ir-t1">อยากให้ช่วยแนะนำไหม?</h2>
        <p className="mt-2 text-body leading-relaxed text-ir-t2">เลือกได้ว่าจะให้ {IRIS_NAME} พาทำทีละขั้น หรือทำเองเลย ขอคำแนะนำได้ตลอดที่มุมบนขวา</p>
        <div className="mt-5 grid gap-2.5 text-left">
          <button ref={first} type="button" onClick={onGuided}
            className="rounded-xl border border-ir-accent bg-primary-50 p-4 text-left transition-colors hover:bg-primary-100 focus-ring">
            <span className="flex items-center gap-2 text-lead font-semibold text-ir-t1">
              ทำไปพร้อมคำแนะนำ
              <span className="rounded-full bg-ir-accent px-2 py-px text-caption font-semibold text-ir-on-accent">แนะนำ</span>
            </span>
            <span className="mt-1 block text-small text-ir-t2">{IRIS_NAME} ชี้ให้ดูทีละจุด ว่าต้องทำอะไรและกดตรงไหน</span>
          </button>
          <button type="button" onClick={onSelf}
            className="rounded-xl border border-ir-border bg-ir-card p-4 text-left transition-colors hover:bg-ir-muted focus-ring">
            <span className="block text-lead font-semibold text-ir-t1">ทำเอง</span>
            <span className="mt-1 block text-small text-ir-t2">ข้ามคำแนะนำ เปิดดูทีหลังได้ที่มุมบนขวา</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ── Step tips: spotlight + card ──────────────────────────────────────────

interface Box { top: number; left: number; width: number; height: number }

function IrisCoach({ tips, onDone, onOff }: { tips: Tip[]; onDone: () => void; onOff: () => void }) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [cardH, setCardH] = useState(180);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const tip = tips[i];
  const last = i === tips.length - 1;

  // find the target, bring it into view, then follow it on scroll / resize
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(tip.target);
    if (!el) { setTimeout(() => (last ? onDone() : setI((n) => n + 1)), 0); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
      });
    };
    measure();
    const t = setTimeout(measure, 450); // after the smooth scroll settles
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [tip.target, last, onDone]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [i]);
  useEffect(() => { nextRef.current?.focus({ preventScroll: true }); }, [i]);

  const next = () => (last ? onDone() : setI(i + 1));
  const pad = 6;
  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  const cardW = Math.min(380, vw - 32);
  let cardStyle: CSSProperties = { width: cardW, left: (vw - cardW) / 2, bottom: 16 };
  if (box) {
    const left = Math.min(Math.max(16, box.left + box.width / 2 - cardW / 2), vw - cardW - 16);
    const below = box.top + box.height + pad + 14;
    const above = box.top - pad - 14 - cardH;
    if (below + cardH <= vh - 12) cardStyle = { width: cardW, left, top: below };
    else if (above >= 12) cardStyle = { width: cardW, left, top: above };
  }

  return createPortal(
    <div className="fixed inset-0 z-[10002]" onKeyDown={(e) => { if (e.key === "Escape") onDone(); }}>
      {/* dimmed page with a hole over the target (the hole itself is not clickable while the tip shows) */}
      {box ? (
        <div aria-hidden="true" className="iris-spot pointer-events-none fixed rounded-xl ring-2 ring-ir-accent"
          style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2, boxShadow: "0 0 0 9999px rgba(21,24,35,0.45)" }} />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-ir-dark/45" />
      )}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />
      <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby="iris-tip-title" aria-describedby="iris-tip-body"
        key={i} className="iris-pop fixed overflow-hidden rounded-2xl bg-ir-card shadow-e3" style={cardStyle}>
        <div className="flex gap-3 p-4 pb-3">
          <AIMascot mood={(last ? "recommend" : "tip") as MascotMood} size={56} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2">
              <p id="iris-tip-title" className="flex-1 text-lead font-semibold leading-snug text-ir-t1">{tip.title}</p>
              <button type="button" onClick={onDone} aria-label="ปิดคำแนะนำขั้นนี้"
                className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-ir-t3 hover:bg-ir-muted hover:text-ir-t1 focus-ring">✕</button>
            </div>
            <p id="iris-tip-body" className="mt-1 text-small leading-relaxed text-ir-t2">{tip.body}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 pb-4">
          <span className="flex items-center gap-1.5" aria-label={`ข้อที่ ${i + 1} จาก ${tips.length}`}>
            {tips.map((_, n) => (
              <span key={n} aria-hidden="true" className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-ir-dark" : "w-1.5 bg-ir-border"}`} />
            ))}
          </span>
          <button ref={nextRef} type="button" onClick={next}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ir-dark px-4 text-small font-semibold text-white hover:bg-black focus-ring">
            {last ? "เข้าใจแล้ว" : "ถัดไป →"}
          </button>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-ir-border bg-ir-muted/60 px-4 py-2.5">
          <button type="button" onClick={onOff} className="text-caption font-semibold text-red-700 hover:underline focus-ring">ปิดคำแนะนำทุกขั้น</button>
          <span className="text-caption text-ir-t3">เปิดดูเองได้ที่มุมบนขวา</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Welcome dialog on the first visit, then this step's tips (once per step in guided mode). */
export function IrisFlowGuide({ step, sub = 0 }: { step: number; sub?: number }) {
  const s = useIris();
  const tips = TIPS[step] ?? [];

  // guided mode: open each step's tips once, after the step card has slid in
  useEffect(() => {
    if (!s.loaded || s.mode !== "guided" || s.off || s.open !== null || s.seen.includes(step) || !tips.length || sub > 0) return;
    const t = setTimeout(() => iris.openTips(step), 650);
    return () => clearTimeout(t);
  }, [s.loaded, s.mode, s.off, s.open, s.seen, step, sub, tips.length]);

  const done = useCallback(() => iris.closeTips(step), [step]);
  if (!s.loaded) return null;
  if (s.mode === null) return <IrisWelcome onGuided={() => iris.choose("guided")} onSelf={() => iris.choose("self")} />;
  if (s.open === step && tips.length) return <IrisCoach key={step} tips={tips} onDone={done} onOff={iris.turnOff} />;
  return null;
}

/** Top right of the step bar: opens this step's tips again. */
export function IrisHelpButton({ step }: { step: number }) {
  const s = useIris();
  if (!(TIPS[step]?.length)) return null;
  return (
    <button type="button" onClick={() => iris.openTips(step)} aria-label={`ให้ ${IRIS_NAME} แนะนำขั้นนี้`} title={`ให้ ${IRIS_NAME} แนะนำขั้นนี้`}
      aria-pressed={s.open === step}
      className="flex items-center gap-1.5 rounded-full p-1 text-small font-semibold text-ir-t2 transition-colors hover:bg-ir-muted hover:text-ir-t1 sm:pr-3 focus-ring">
      <AIMascot mood="tip" size={30} />
      <span className="hidden sm:inline">ให้ {IRIS_NAME} แนะนำ</span>
    </button>
  );
}

// ── Landing: small IRis inside the headline ──────────────────────────────

const PHRASES = ["สวัสดี!", "ตอบไม่ยากนะ", "ประมาณ 15–20 นาที", "เลือกจากภาพได้เลย"];

export function IrisHeroBuddy() {
  const [n, setN] = useState(0);
  const [mood, setMood] = useState<MascotMood>("tip");
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setN((x) => (x + 1) % PHRASES.length), 2800);
    return () => clearInterval(t);
  }, []);
  return (
    // decorative: the bubble's words are not part of the heading for screen readers. The
    // bubble sits to IRis's left (above would cover the headline's first line); phones hide it.
    <span aria-hidden="true" className="iris-hero relative mx-[0.12em] inline-block align-[-0.12em]"
      onMouseEnter={() => setMood("celebrate")} onMouseLeave={() => setMood("tip")}>
      <AIMascot mood={mood} fluid className="inline-block" />
      <span key={n}
        className="iris-bubble pointer-events-none absolute right-full top-[18%] mr-[0.15em] hidden whitespace-nowrap rounded-full rounded-tr-sm bg-ir-dark px-3 py-1.5 text-[14px] font-semibold leading-none tracking-normal text-white shadow-e2 sm:block">
        {PHRASES[n]}
      </span>
    </span>
  );
}
