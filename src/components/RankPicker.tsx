"use client";
// ── RankPicker: pick and rank (production WRS #story DNA) ───────────────────────────
// Tap a card to pick it; the order you pick in is the rank (the first pick is #1, marked
// "★ สำคัญที่สุด"). Tap a picked card again to drop it; the ranks below move up.
// Re-rank by dragging a picked card toward another picked card: the nearest one is the
// target and every number updates live. Mouse: drag the card or its grip. Touch (any
// screen size): drag the grip (⋮⋮), so the card body still scrolls the page.
// Keyboard: Enter/Space picks or drops; ← / ↑ moves a picked card up a rank, → / ↓ down.
//   idle     — near-white, faint border, icon at 60%, grey title
//   picked   — lime tint, lime border + 2px glow, icon becomes a black numbered disc (pops)
//   #1       — lime ribbon on the top-right corner
//   lifted   — card follows the pointer, tilted and enlarged with a deep shadow; its slot
//              shows a dashed outline; other picked cards fade a little; a light buzz on
//              phones that support it
//   target   — dashed lime ring + "วางที่นี่" on the card it will take the place of
//   dropped  — the card glides back into its slot, glows once, a buzz, and a line under the
//              grid says what moved where (also read out by screen readers)
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type SVGProps } from "react";
import { DUR, EASE } from "@/lib/motion";
import { useDragAutoScroll } from "@/lib/useDragAutoScroll";
import { thaiUnits } from "@/lib/thaiUnits";

export type RankItem = { id: string; label: string; desc?: string; icon?: (p: SVGProps<SVGSVGElement>) => React.JSX.Element };

type Drag = { id: string; dx: number; dy: number; over: string | null };
// A light buzz on phones — only after a real tap (Chrome blocks it otherwise).
export const buzz = (ms: number) => {
  try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch { /* not supported */ }
};

/** How many are picked, said so it's seen (user tests: the small grey "เลือกแล้ว 2/6" went
 *  unnoticed). Three states: none (grey, says how many you may pick), some (lime, bold
 *  number), full (dark, check). `max` only when the list has a real cap: without one
 *  there's no "จาก N", so it doesn't read as "pick them all". */
export function PickCount({ count, max, unit }: { count: number; max?: number; unit: string }) {
  const full = max != null && count >= max;
  const tone = count === 0
    ? "bg-ir-muted text-ir-t2"
    : full ? "bg-ir-dark text-white" : "bg-ir-accent-soft text-ir-accent-text ring-1 ring-ir-select/40";
  const num = <span className="text-body font-bold leading-none">{count}</span>;
  return (
    <span role="status" aria-live="polite"
      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-small font-semibold tabular-nums transition-colors ${tone}`}>
      {count === 0 ? (
        <span className="font-medium">{`ยังไม่ได้เลือก${max != null ? ` · เลือกได้ ${max} ${unit}` : ""}`}</span>
      ) : full ? (
        <>
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7.5" /></svg>
          <span>ครบ {num} {unit}แล้ว</span>
        </>
      ) : (
        <><span>เลือกแล้ว</span>{num}<span>{max != null ? `จาก ${max}` : unit}</span></>
      )}
    </span>
  );
}

export function RankPicker({
  items, selected: rawSelected, onChange, max, title, hint,
  cols = "sm:grid-cols-2", itemClassName, topLabel = "สำคัญที่สุด", unit = "รายการ", hideCount = false,
}: {
  items: RankItem[];
  selected: string[];
  onChange: (next: string[]) => void;
  max?: number;
  title?: string;
  hint?: string;
  cols?: string;
  itemClassName?: (id: string, i: number) => string;
  /** Badge on the #1 card, e.g. "เป้าหมายหลัก". */
  topLabel?: string;
  /** what one pick is called in the count, e.g. "กลุ่ม", "ข้อ" */
  unit?: string;
  /** the step shows the count itself (e.g. inside its suggestion bar) */
  hideCount?: boolean;
}) {
  // Only ids that are on the list count (a stale id in an old draft is ignored).
  const selected = rawSelected.filter((id) => items.some((it) => it.id === id));
  const limit = max ?? items.length;
  const full = selected.length >= limit;
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<{ id: string; x: number; y: number; lastX: number; lastY: number; moved: boolean; touchGrip: boolean; root: ParentNode } | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [flash, setFlash] = useState<string | null>(null);      // card that just landed
  const [moved, setMoved] = useState<string>("");               // "ย้าย … ไปลำดับที่ … แล้ว"
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const label = (id: string) => items.find((it) => it.id === id)?.label ?? id;
  // after any re-rank: glow the card once and say what happened
  const landed = (id: string, next: string[]) => {
    timers.current.forEach(clearTimeout);
    setFlash(id);
    setMoved(`ย้าย “${label(id)}” ไปลำดับที่ ${next.indexOf(id) + 1} แล้ว`);
    timers.current = [setTimeout(() => setFlash(null), 900), setTimeout(() => setMoved(""), 2600)];
  };

  const toggle = (id: string) => {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else if (!full) onChange([...selected, id]);
  };
  // Move `id` to another card's rank (the cards in between shift by one).
  const moveTo = (list: string[], id: string, target: string) => {
    const next = list.filter((x) => x !== id);
    const j = list.indexOf(target);
    if (j < 0) return list;
    next.splice(j, 0, id);
    return next;
  };
  const shift = (id: string, by: number) => {
    const i = selected.indexOf(id), j = i + by;
    if (i < 0 || j < 0 || j >= selected.length) return;
    const next = [...selected];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    landed(id, next);
  };

  const auto = useDragAutoScroll();
  // The lifted card follows the pointer; near the top / bottom edge the page scrolls, and
  // the card's offset includes that scroll so it stays under the finger.
  const track = (clientX: number, clientY: number) => {
    const p = press.current;
    if (!p) return;
    p.lastX = clientX; p.lastY = clientY;
    const dx = clientX - p.x, dy = clientY - p.y + auto.offset();
    if (!p.moved && Math.hypot(dx, dy) < 6) return;
    if (!p.moved) buzz(8);
    p.moved = true;
    auto.move(clientY);
    // The drop target is the nearest other picked card — no need to land exactly on it.
    let over: string | null = null, best = Infinity;
    for (const id of selected) {
      if (id === p.id) continue;
      const r = p.root.querySelector<HTMLElement>(`[data-rank-id="${id}"]`)?.getBoundingClientRect();
      if (!r) continue;
      const d = Math.hypot(clientX - (r.left + r.width / 2), clientY - (r.top + r.height / 2));
      if (d < best) { best = d; over = id; }
    }
    setDrag({ id: p.id, dx, dy, over });
  };
  const onDown = (e: ReactPointerEvent<HTMLElement>, id: string, fromGrip = false) => {
    if (e.button !== 0) return;
    const canDrag = selected.includes(id) && (e.pointerType === "mouse" || fromGrip);
    const root = e.currentTarget.closest("[data-rank-root]") ?? document;
    press.current = { id, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, touchGrip: fromGrip, root };
    if (canDrag) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      auto.begin(e.currentTarget, () => { const q = press.current; if (q?.moved) track(q.lastX, q.lastY); });
    }
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const p = press.current;
    if (!p || !selected.includes(p.id) || !(e.pointerType === "mouse" || p.touchGrip)) return;
    track(e.clientX, e.clientY);
  };
  const onUp = () => {
    const p = press.current;
    press.current = null;
    auto.stop();
    if (!p) return;
    if (p.moved) {
      const el = cardRefs.current[p.id];
      if (el && drag && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.animate(
          [{ transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.04) rotate(1.5deg)` }, { transform: "none" }],
          { duration: DUR.base, easing: EASE.spring },
        );
      }
      if (drag?.over) {
        const next = moveTo(selected, p.id, drag.over);
        onChange(next);
        landed(p.id, next);
        buzz(14);
      }
      setDrag(null);
      return;
    }
    if (!p.touchGrip && !selected.includes(p.id)) toggle(p.id);
  };
  const onCancel = () => { press.current = null; auto.stop(); setDrag(null); };
  const onKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!selected.includes(id)) toggle(id); return; }
    if (!selected.includes(id)) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); toggle(id); return; }
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); shift(id, -1); }
    if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); shift(id, 1); }
  };

  return (
    <div data-rank-root>
      {/* No heading of its own by default: the step's title already asks the question and
          its subtitle says to pick in order (user test CBG: four lines said the same thing). */}
      {!(hideCount && !title && !hint) && <div className="flex items-end justify-between gap-3">
        {(title || hint) && (
          <div className="min-w-0">
            {title && <p className="text-body font-semibold text-ir-t1">{title}</p>}
            {hint && <p className="mt-0.5 text-caption text-ir-t3">{hint}</p>}
          </div>
        )}
        {!hideCount && <span className="ml-auto"><PickCount count={selected.length} max={max} unit={unit} /></span>}
      </div>}

      {/* As on the live site (17 Dec 2026): picked cards first, in rank order, then the rest.
          A picked card has its number, the #1 pill, ⋮⋮ and ×; an open card its icon and +. */}
      <div className={`${hideCount && !title && !hint ? "" : "mt-3 "}grid gap-3 ${cols}`}>
        {[...selected.map((id) => items.find((it) => it.id === id)!), ...items.filter((it) => !selected.includes(it.id))].map((it, i) => {
          const order = drag?.over ? moveTo(selected, drag.id, drag.over) : selected;
          const rank = order.indexOf(it.id) + 1;
          const on = rank > 0;
          const dim = full && !on;
          const dragging = drag?.id === it.id;
          const target = drag?.over === it.id;
          const resting = !!drag && on && !dragging && !target;
          const canDrag = on && selected.length > 1;
          const Icon = it.icon;
          return (
            // The slot: while its card is lifted it shows where the card came from.
            <div key={it.id} className={`relative flex min-w-0 rounded-[18px] ${dragging ? "border-[1.5px] border-dashed border-[#cfd2c9] bg-[#eeefea] shadow-[inset_0_2px_6px_rgba(23,25,22,0.07)]" : ""} ${itemClassName?.(it.id, i) ?? ""}`}>
            <div
              ref={(el) => { cardRefs.current[it.id] = el; }}
              role="button"
              data-rank-id={it.id}
              data-rank-card
              data-selected={on}
              tabIndex={dim ? -1 : 0}
              aria-pressed={on}
              aria-disabled={dim || undefined}
              aria-label={on ? `${it.label} ลำดับที่ ${rank} จาก ${selected.length} กดลูกศรเพื่อย้ายลำดับ Delete เพื่อเอาออก` : `เลือก ${it.label}`}
              onPointerDown={(e) => { if (!dim && !(e.target as HTMLElement).closest("button")) onDown(e, it.id); }}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onCancel}
              onKeyDown={(e) => !dim && onKey(e, it.id)}
              style={dragging ? { transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.03)` } : undefined}
              className={[
                "rk-card group relative flex min-h-[92px] w-full select-none items-center gap-3 rounded-[18px] border px-4 py-3.5 text-left outline-none",
                "focus-visible:ring-2 focus-visible:ring-[#b9e604] focus-visible:ring-offset-2",
                dragging ? "z-30 cursor-grabbing shadow-[0_18px_40px_rgba(23,25,22,0.16)]" : "transition-[background-color,border-color,box-shadow,opacity,transform] duration-200",
                resting ? "opacity-80" : "",
                flash === it.id ? "rk-landed" : "",
                on
                  ? `border-[#a7be42] bg-[#f8fce9] ${dragging ? "" : "shadow-[0_0_0_2px_rgba(185,230,4,0.12)]"} ${canDrag ? "cursor-grab" : ""}`
                  : dim
                    ? "cursor-not-allowed border-[#ececea] bg-[#fcfcfb] opacity-40"
                    : "cursor-pointer border-[#ececea] bg-[#fcfcfb] hover:border-[#c8d58e] hover:bg-white",
                target ? "outline-2 outline-dashed outline-offset-2 outline-[#a7be42]" : "",
              ].join(" ")}
            >
              {target && <span className="rk-drop-hint pointer-events-none absolute -top-3 left-4 z-10 rounded-full bg-[#171916] px-2.5 py-0.5 text-[11px] font-semibold text-[#b9e604]">วางเป็นลำดับที่ {order.indexOf(drag!.id) + 1}</span>}
              <span className="relative grid size-10 shrink-0 place-items-center">
                {on ? (
                  <span key={rank} className="rk-no grid size-10 place-items-center rounded-full bg-[#171916] font-mono text-sm font-bold text-white">{rank}</span>
                ) : (
                  <span className={`transition-opacity duration-200 ${dim ? "opacity-60" : "opacity-60 group-hover:opacity-100"}`}>{Icon && <Icon width={24} height={24} className="text-[#171916]" />}</span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={`text-sm font-semibold leading-5 transition-colors duration-200 ${on ? "text-[#171916]" : `text-[#6b7066] ${dim ? "" : "group-hover:text-[#171916]"}`}`}>{thaiUnits(it.label).map((u, k) => <Fragment key={k}>{k ? <wbr /> : null}<span className="whitespace-nowrap">{u}</span></Fragment>)}</span>
                  {rank === 1 && (
                    <span className="rk-first pointer-events-none inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#b9e604] px-2.5 py-0.5 text-[10px] font-semibold leading-4 text-[#171916]">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-2.5 fill-current"><path d="M11.5 2.3a.55.55 0 0 1 1 0l2.6 5.3 5.8.8a.55.55 0 0 1 .3.95l-4.2 4.1 1 5.8a.55.55 0 0 1-.8.6L12 17.1l-5.2 2.75a.55.55 0 0 1-.8-.6l1-5.8L2.8 9.35a.55.55 0 0 1 .3-.95l5.8-.8Z" /></svg>
                      {topLabel}
                    </span>
                  )}
                </span>
                {it.desc && <span className={`mt-1 block text-[11px] leading-4 transition-colors duration-200 ${on ? "text-[#777c73]" : `text-[#a3a79f] ${dim ? "" : "group-hover:text-[#777c73]"}`}`}>{thaiUnits(it.desc).map((u, k) => <Fragment key={k}>{k ? <wbr /> : null}<span className="whitespace-nowrap">{u}</span></Fragment>)}</span>}
              </span>
              {on ? (
                <span className="-my-3.5 flex shrink-0 items-center gap-0.5 self-stretch">
                  {canDrag && (
                    <span data-drag-handle aria-hidden="true" onPointerDown={(e) => { e.stopPropagation(); onDown(e, it.id, true); }}
                      className="grid size-8 cursor-grab touch-none place-items-center rounded-full text-[#a3a79f] transition-colors group-hover:text-[#697066] pointer-coarse:size-11 pointer-coarse:text-[#697066]">
                      <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="1.6" /><circle cx="15" cy="5" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="19" r="1.6" /><circle cx="15" cy="19" r="1.6" /></svg>
                    </span>
                  )}
                  <span className="-mr-4 flex items-center self-stretch pl-1 pr-2.5">
                    <button type="button" aria-label={`นำ ${it.label} ออก`} onClick={() => toggle(it.id)}
                      className="grid size-9 cursor-pointer place-items-center rounded-full text-[#8e938a] transition-colors hover:bg-white hover:text-[#b42318]">
                      <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                    </button>
                  </span>
                </span>
              ) : (
                <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-full bg-[#f3f4f0] text-[#a3a79f] transition-colors duration-200 ${dim ? "" : "group-hover:bg-[#b9e604] group-hover:text-[#171916]"}`}>
                  <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M5 12h14" /><path d="M12 5v14" /></svg>
                </span>
              )}
            </div>
            </div>
          );
        })}
      </div>

      <p className="mt-4 flex min-h-6 items-center justify-center text-center text-[10px] text-[#858981]" aria-live="polite">
        {moved ? (
          <span key={moved} className="rk-moved inline-flex items-center gap-1.5 rounded-full bg-[#f8fce9] px-3 py-1 text-[11px] font-semibold text-[#171916]">
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-ir-accent-text"><path d="M5 12.5 9.5 17 19 7.5" /></svg>
            {moved}
          </span>
        ) : full && limit < items.length
          ? `เลือกครบ ${limit} แล้ว · กดการ์ดที่เลือกไว้เพื่อเอาออกก่อน ถ้าต้องการเปลี่ยน`
          : selected.length > 1 ? "ลากที่ ⋮⋮ เพื่อสลับลำดับ" : ""}
      </p>
    </div>
  );
}

// A picked card that isn't being dragged can still lift a hair on hover.
const e2 = (dragging: boolean) => (dragging ? "" : "hover:-translate-y-px");
