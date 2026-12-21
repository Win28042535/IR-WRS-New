"use client";
// Saves the summary sheet as PDF or PNG straight away (no print dialog). The button reports
// the result itself: spinner + "กำลังบันทึก…", then a check + "บันทึกแล้ว" for a few seconds.
// `source` is the draft (deliver step) or the submitted requirement (page after sending);
// `refNo` is given only after sending, and is stamped at the foot of the file.
import { Fragment, useEffect, useRef, useState } from "react";
import { IconCheck } from "@/components/icons";
import { Spinner } from "@/components/Loader";
import { BODY_FONT, sheetData } from "@/lib/sheetData";
import { chosenThaiFont, previewFamily } from "@/lib/fontCatalog";
import { useGoogleFont } from "@/lib/useGoogleFont";
import type { SheetView } from "@/lib/moodboardExport";

// `view` = which summary view the file draws (the one on screen): document or moodboard
/** quiet: small, a soft grey fill, no border (page after sending) */
const QUIET = "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-ir-sunken px-3.5 text-small font-semibold text-ir-t2 transition-colors hover:bg-ir-border-soft hover:text-ir-t1 focus-ring";

/** ghost: no fill, the size of the popup's main button (beside "เสร็จสิ้น") */
const GHOST = "inline-flex h-[52px] items-center justify-center gap-2 rounded-full px-5 text-body font-semibold text-ir-t2 transition-colors hover:bg-ir-sunken hover:text-ir-t1 focus-ring";
const LINK = "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-small font-medium text-ir-t2 transition-colors hover:bg-ir-sunken hover:text-ir-t1 focus-ring";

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
 *  browser can't share files, it saves the PDF instead. quiet="link": text only, no fill
 *  (under the sent popup's file card). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ShareSheetButton({ source, refNo, className = "", quiet = false }: { source: any; refNo?: string; className?: string; quiet?: boolean | "link" | "ghost" }) {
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
      className={`${quiet === "ghost" ? GHOST : quiet === "link" ? LINK : quiet ? QUIET : "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-ir-border bg-white px-4 text-body font-semibold text-ir-t1 transition-colors hover:border-ir-border-hi focus-ring"} ${state === "busy" ? "cursor-wait" : ""} ${className}`}>
      {state === "busy" ? <Spinner size={18} /> : (
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
      )}
      {label}
    </button>
  );
}

const sizeText = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Page after sending (18 Dec 2026): the summary as a file card, as in a chat attachment.
 *  The file is made when the popup opens, so its picture, name and size show first; PDF / PNG
 *  is a two-way switch and "บันทึก" saves the one picked straight away. "บันทึก" is an outline
 *  button: "เสร็จสิ้น" under the card stays the popup's one main button. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function SaveFileCard({ source, refNo, showRef }: { source: any; refNo?: string; showRef?: boolean }) {
  const pick = chosenThaiFont(source);
  useGoogleFont(pick.source === "selected" ? previewFamily(pick.family) : undefined, [400, 500, 600, 700]);
  useGoogleFont(BODY_FONT, [400, 600]);
  const [kind, setKind] = useState<"pdf" | "png">("pdf");
  const [files, setFiles] = useState<{ pdf: Blob; png: Blob; thumb: string; pdfName: string; pngName: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // give the page's web fonts a moment, so the picture uses them
        await new Promise((r) => setTimeout(r, 400));
        await document.fonts.ready;
        const { sheetFiles } = await import("@/lib/moodboardExport");
        const f = await sheetFiles({ ...sheetData(source), refNo });
        if (live) setFiles(f);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => { live = false; };
  // made once per popup
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const name = files ? (kind === "pdf" ? files.pdfName : files.pngName) : "";
  const save = async () => {
    if (!files) return;
    const { download } = await import("@/lib/moodboardExport");
    download(kind === "pdf" ? files.pdf : files.png, name);
    setSaved(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(false), 3000);
  };
  return (
    <div className="overflow-hidden rounded-2xl border border-ir-border-soft bg-white text-left">
    {/* the reference number heads the card (21 Dec 2026): it is printed in the file being
        saved, and it is what the client quotes to follow the work up */}
    {showRef && refNo && (
      <div className="flex gap-3 bg-black/[0.04] px-4 py-3">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-1 size-4 shrink-0 text-ir-t3"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>
        <div className="min-w-0">
          <p className="text-small text-ir-t2">
            เลขอ้างอิง <span className="select-all whitespace-nowrap font-mono text-[17px] font-semibold tracking-wide text-ir-t1">{refNo}</span>
          </p>
          <p className="mt-0.5 text-small leading-relaxed text-ir-t3">
            บันทึกไฟล์นี้ไว้ <span className="whitespace-nowrap">และใช้เลขอ้างอิงนี้</span><span className="whitespace-nowrap">เมื่อสอบถาม</span>หรือ<span className="whitespace-nowrap">ติดตามความคืบหน้า</span>
          </p>
        </div>
      </div>
    )}
    {/* phone: picture + name on top, PDF / PNG and บันทึก across the card under them;
        from sm the controls sit under the name, beside the picture (as in a chat attachment) */}
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-3 sm:p-4">
      <div className="grid h-[92px] w-[69px] shrink-0 place-items-center overflow-hidden rounded-md bg-ir-sunken shadow-e1 ring-1 ring-black/[0.06] sm:row-span-2">
        {files ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={files.thumb} alt="" className="size-full object-cover object-top" />
        ) : failed ? null : <Spinner size={18} />}
      </div>
      <div className="min-w-0 self-center sm:self-start">
        {/* the name breaks only after a dash, never inside the date */}
        <p className="line-clamp-2 text-[17px] font-semibold leading-snug text-ir-t1 sm:text-[18px]">
          {files ? name.split("-").map((part, i, all) => <Fragment key={i}>{part}{i < all.length - 1 && <>-<wbr /></>}</Fragment>) : failed ? "เตรียมไฟล์ไม่สำเร็จ" : "กำลังเตรียมไฟล์…"}
        </p>
        <p className="mt-0.5 text-small text-ir-t3">
          {files ? `${kind.toUpperCase()} · ${sizeText((kind === "pdf" ? files.pdf : files.png).size)}` : failed ? "ลองเปิดหน้านี้ใหม่อีกครั้ง" : "สรุปจากคำตอบของคุณ"}
        </p>
      </div>
        <div className="col-span-2 flex items-center gap-2 sm:col-span-1 sm:col-start-2">
          <div role="radiogroup" aria-label="รูปแบบไฟล์" className="inline-flex rounded-full bg-ir-sunken p-1">
            {(["pdf", "png"] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                className={`h-8 min-w-14 rounded-full px-3.5 text-small font-semibold transition-colors focus-ring ${kind === k ? "bg-white text-ir-t1 shadow-e1" : "text-ir-t3 hover:text-ir-t1"}`}>
                {k.toUpperCase()}
              </button>
            ))}
          </div>
          <button type="button" onClick={save} disabled={!files} aria-live="polite"
            className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-ir-border bg-white px-4 text-small font-semibold text-ir-t1 transition-colors hover:border-ir-border-hi hover:bg-ir-sunken focus-ring disabled:cursor-wait disabled:opacity-50">
            {saved ? <IconCheck width={16} height={16} className="text-ir-accent-text" /> : (
              <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
            )}
            {saved ? "บันทึกแล้ว" : "บันทึก"}
          </button>
        </div>
    </div>
    </div>
  );
}
