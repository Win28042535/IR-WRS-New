"use client";
// Saves the summary sheet as PDF or PNG straight away (no print dialog). The button reports
// the result itself: spinner + "กำลังบันทึก…", then a check + "บันทึกแล้ว" for a few seconds.
// `source` is the draft (deliver step) or the submitted requirement (page after sending);
// `refNo` is given only after sending, and is stamped at the foot of the file.
import { useEffect, useRef, useState } from "react";
import { IconCheck } from "@/components/icons";
import { Spinner } from "@/components/Loader";
import { BODY_FONT, sheetData } from "@/lib/sheetData";
import { chosenThaiFont, previewFamily } from "@/lib/fontCatalog";
import { useGoogleFont } from "@/lib/useGoogleFont";
import type { SheetView } from "@/lib/moodboardExport";

// `view` = which summary view the file draws (the one on screen): document or moodboard
/** quiet: small, a soft grey fill, no border (page after sending) */
const QUIET = "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-ir-sunken px-3.5 text-small font-semibold text-ir-t2 transition-colors hover:bg-ir-border-soft hover:text-ir-t1 focus-ring";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function SaveSheetButton({ source, kind, refNo, view = "doc", className = "", text, quiet = false }: { source: any; kind: "pdf" | "png"; refNo?: string; view?: SheetView; className?: string; text?: string; quiet?: boolean }) {
  // a font picked from the catalog has to be loaded on this page too, or the sheet falls back
  const pick = chosenThaiFont(source);
  useGoogleFont(pick.source === "selected" ? previewFamily(pick.family) : undefined, [400, 500, 600, 700]);
  useGoogleFont(BODY_FONT, [400, 600]); // the moodboard's body font, drawn into the file
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const name = kind === "pdf" ? "PDF" : "PNG";
  const save = async () => {
    if (state === "busy") return;
    setState("busy");
    try {
      const { saveMoodboard } = await import("@/lib/moodboardExport");
      await saveMoodboard({ ...sheetData(source), refNo }, kind, view);
      setState("done");
    } catch {
      setState("error");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 3000);
  };
  const label = state === "busy" ? "กำลังบันทึก…" : state === "done" ? "บันทึกแล้ว" : state === "error" ? "บันทึกไม่สำเร็จ ลองอีกครั้ง" : text ?? `บันทึก ${name}`;
  return (
    <button type="button" onClick={save} aria-busy={state === "busy"} aria-live="polite"
      className={quiet ? `${QUIET} ${state === "busy" ? "cursor-wait" : ""} ${state === "error" ? "text-ir-error" : ""} ${className}` : `inline-flex h-11 items-center justify-center gap-2 rounded-full border px-4 ${className} text-body font-semibold transition-colors focus-ring ${
        state === "done" ? "border-ir-select bg-primary-50 text-ir-t1"
          : state === "error" ? "border-red-300 bg-red-50 text-red-700"
          : "border-ir-border bg-white text-ir-t1 hover:border-ir-border-hi"
      } ${state === "busy" ? "cursor-wait" : ""}`}>
      {state === "busy" ? (
        <Spinner size={18} />
      ) : state === "done" ? (
        <IconCheck width={18} height={18} className="text-ir-accent-text" />
      ) : (
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
      )}
      {label}
    </button>
  );
}

const SAVE_OPTIONS = [
  { kind: "pdf" as const, label: "บันทึก PDF", hint: "เหมาะกับแนบอีเมลหรือพิมพ์" },
  { kind: "png" as const, label: "บันทึก PNG", hint: "เหมาะกับส่งในแชทหรือใส่ในสไลด์" },
];

/** The summary card's "บันทึก": opens a PDF / PNG menu (as on the live site). The file is
 *  always the document view; the Moodboard view is gone. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function SaveSheetMenu({ source, refNo }: { source: any; refNo?: string }) {
  const pick = chosenThaiFont(source);
  useGoogleFont(pick.source === "selected" ? previewFamily(pick.family) : undefined, [400, 500, 600, 700]);
  useGoogleFont(BODY_FONT, [400, 600]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const save = async (kind: "pdf" | "png") => {
    setOpen(false);
    setBusy(true);
    setFailed(false);
    try {
      const { saveMoodboard } = await import("@/lib/moodboardExport");
      await saveMoodboard({ ...sheetData(source), refNo }, kind, "doc");
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };
  const label = "บันทึก";
  return (
    <div ref={box} className="relative ml-auto flex shrink-0 items-center gap-2">
      {failed && <span className="hidden text-caption text-[#ff8f84] min-[819px]:inline" role="alert">บันทึกไม่สำเร็จ ลองอีกครั้ง</span>}
      <button type="button" aria-haspopup="menu" aria-expanded={open} disabled={busy} onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border border-ir-border bg-white pl-3 pr-2.5 text-caption font-semibold text-ir-t1 transition-colors hover:border-ir-select hover:bg-ir-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ir-accent disabled:cursor-wait disabled:opacity-60 ${open ? "border-ir-select bg-ir-accent-soft" : ""}`}>
        {busy ? <Spinner size={16} /> : (
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /></svg>
        )}
        <span className="hidden min-[819px]:inline">{busy ? "กำลังบันทึก…" : label}</span>
        <span className="sr-only min-[819px]:hidden">{label}</span>
        <svg className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div role="menu" aria-label="เลือกรูปแบบไฟล์"
          className="absolute right-0 top-full z-30 mt-2 w-[300px] rounded-2xl border border-ir-border bg-white p-1.5 shadow-e2">
          {SAVE_OPTIONS.map((o) => (
            <button key={o.kind} type="button" role="menuitem" onClick={() => save(o.kind)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-ir-accent-soft focus-visible:bg-ir-accent-soft focus-visible:outline-none">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ir-sunken text-ir-t1">
                <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {o.kind === "pdf"
                    ? <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8M16 13H8M16 17H8" /></>
                    : <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" /></>}
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-caption font-semibold text-ir-t1">{o.label}</span>
                <span className="block text-caption text-ir-t3">{o.hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Page after sending: shares the summary PDF through the device's share sheet. Where a
 *  browser can't share files, it saves the PDF instead. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ShareSheetButton({ source, refNo, className = "", quiet = false }: { source: any; refNo?: string; className?: string; quiet?: boolean }) {
  const pick = chosenThaiFont(source);
  useGoogleFont(pick.source === "selected" ? previewFamily(pick.family) : undefined, [400, 500, 600, 700]);
  useGoogleFont(BODY_FONT, [400, 600]);
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const share = async () => {
    if (state === "busy") return;
    setState("busy");
    let next: "idle" | "saved" | "error" = "idle";
    try {
      const { moodboardPdfFile, saveMoodboard } = await import("@/lib/moodboardExport");
      const d = { ...sheetData(source), refNo };
      const file = await moodboardPdfFile(d, "doc");
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "สรุป Requirement เว็บไซต์ IR" });
        } catch (e) {
          if ((e as Error)?.name !== "AbortError") throw e; // closing the share sheet is fine
        }
      } else {
        await saveMoodboard(d, "pdf", "doc");
        next = "saved";
      }
    } catch {
      next = "error";
    }
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    if (next !== "idle") timer.current = setTimeout(() => setState("idle"), 3000);
  };
  const label = state === "busy" ? "กำลังเตรียม…" : state === "saved" ? "บันทึกไฟล์แล้ว" : state === "error" ? "แชร์ไม่สำเร็จ" : "แชร์";
  return (
    <button type="button" onClick={share} aria-busy={state === "busy"} aria-live="polite"
      className={`${quiet ? QUIET : "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ir-border bg-white px-4 text-body font-semibold text-ir-t1 transition-colors hover:border-ir-border-hi focus-ring"} ${state === "busy" ? "cursor-wait" : ""} ${className}`}>
      {state === "busy" ? <Spinner size={18} /> : (
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
      )}
      {label}
    </button>
  );
}
