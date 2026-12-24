"use client";
// The page after sending (24 Dec 2026): the message, "บันทึกเอกสาร" and "แชร์" on the left, the
// summary file's preview on the right. The PDF is made when the page opens, so the preview,
// name and size show without a click.
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { IconCheck } from "@/components/icons";
import { Spinner } from "@/components/Loader";
import { ShareDialog } from "@/components/ShareDialog";
import { BODY_FONT, sheetData } from "@/lib/sheetData";
import { closeSession } from "@/lib/closedSession";
import { CONTACT_DAYS } from "@/lib/data";
import { chosenThaiFont, previewFamily } from "@/lib/fontCatalog";
import { useGoogleFont } from "@/lib/useGoogleFont";
import type { Requirement } from "@/lib/types";

type Files = { pdf: Blob; thumb: string; pdfName: string };

const sizeText = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function SubmittedSummary({ req, children }: { req: Requirement; children: React.ReactNode }) {
  const pick = chosenThaiFont(req);
  useGoogleFont(pick.source === "selected" ? previewFamily(pick.family) : undefined, [400, 500, 600, 700]);
  useGoogleFont(BODY_FONT, [400, 600]);
  const [files, setFiles] = useState<Files | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // give the page's web fonts a moment, so the file uses them
        await new Promise((r) => setTimeout(r, 400));
        await document.fonts.ready;
        const { sheetFiles } = await import("@/lib/moodboardExport");
        const f = await sheetFiles({ ...sheetData(req), refNo: req.id });
        if (live) setFiles(f);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => { live = false; };
  // made once per page, and again on "ลองอีกครั้ง"
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const closeFinish = useCallback(() => setFinishing(false), []);
  const save = async () => {
    if (!files) return;
    const { download } = await import("@/lib/moodboardExport");
    download(files.pdf, files.pdfName);
    setFinishing(true);
  };
  const closeShare = useCallback(() => setSharing(false), []);

  // "อื่นๆ" in the share window: the file itself, where the device can share files
  const shared = files ? { files: [new File([files.pdf], files.pdfName, { type: "application/pdf" })], title: files.pdfName } : null;
  const canShareFile = !!shared && typeof navigator !== "undefined" && !!navigator.canShare?.(shared);

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-18">
      <div className="min-w-0">
        {children}
        <div className="mt-8 flex flex-wrap items-center gap-2.5 max-sm:flex-col max-sm:items-stretch">
          <button type="button" onClick={save} disabled={!files} aria-busy={!files && !failed}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ir-accent px-6 text-body font-semibold text-ir-on-accent transition-colors hover:bg-ir-accent-hi focus-ring disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-ir-accent">
            {files || failed ? (
              <svg className="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /></svg>
            ) : <Spinner size={18} />}
            บันทึกเอกสาร
          </button>
          <button type="button" onClick={() => setSharing(true)} aria-haspopup="dialog" title="แชร์เอกสารสรุป เช่น ทาง LINE, Messenger หรืออีเมล"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-ir-border bg-white px-6 text-body font-semibold text-ir-t1 transition-colors hover:border-ir-select hover:bg-ir-accent-soft focus-ring">
            <svg className="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
            แชร์
          </button>
        </div>
        <p className="mt-4 max-w-[30rem] text-pretty text-small leading-relaxed text-ir-t3">
          กรุณาบันทึกเอกสารที่มีเลขอ้างอิงนี้ไว้ <span className="whitespace-nowrap">เพื่อใช้ติดต่อทีม IR Plus</span> <span className="whitespace-nowrap">และติดตามงานได้สะดวก</span>
        </p>
      </div>

      <section aria-label="เอกสารสรุป" className="min-w-0 overflow-hidden rounded-3xl border border-ir-border-soft bg-ir-sunken">
        <div className="h-72 overflow-hidden lg:h-88">
          {files ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={files.thumb} alt="" className="size-full object-cover object-top" />
          ) : failed ? (
            <span className="grid size-full place-items-center text-ir-disabled">
              <svg className="size-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></svg>
            </span>
          ) : (
            <span className="block size-full bg-ir-muted motion-safe:animate-pulse" />
          )}
        </div>
        <div className="border-t border-ir-border-soft bg-white p-5">
          {/* the name breaks only after a dash, never inside the date */}
          {files && (
            <p className="line-clamp-2 break-words text-body font-semibold text-ir-t1">
              {files.pdfName.split("-").map((part, i, all) => <Fragment key={i}>{part}{i < all.length - 1 && <>-<wbr /></>}</Fragment>)}
            </p>
          )}
          <p role="status" className={`flex items-center gap-1.5 text-small ${failed ? "text-ir-error" : "text-ir-t3"}`}>
            {files ? `PDF · ${sizeText(files.pdf.size)}` : failed ? "เตรียมไฟล์ไม่สำเร็จ" : <><Spinner size={14} />กำลังเตรียมไฟล์…</>}
            {failed && (
              <button type="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }} className="rounded font-semibold text-ir-t1 underline underline-offset-2 focus-ring">ลองอีกครั้ง</button>
            )}
          </p>
        </div>
      </section>

      {sharing && (
        <ShareDialog source={req} refNo={req.id} onClose={closeShare}
          onShareFile={canShareFile ? () => { navigator.share(shared!).catch(() => {}); } : undefined} />
      )}
      {finishing && <FinishDialog req={req} onClose={closeFinish} />}
    </div>
  );
}

/** After saving (not after sharing): thanks, when the team calls back, and "เสร็จสิ้น", which closes the
 *  link and goes to the closed page (replacing this one, so Back can't reopen it).
 *  ✕ / Esc / a click outside goes back to save or share again. */
function FinishDialog({ req, onClose }: { req: Requirement; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [onClose]);
  return createPortal(
    <div className="client-mode fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[rgba(23,25,22,0.45)] p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="finish-title" aria-describedby="finish-text"
        className="rise-in relative w-full max-w-[26rem] rounded-3xl bg-ir-card px-6 pb-6 pt-10 text-center shadow-e2 outline-none sm:px-8 sm:pb-8">
        <button type="button" onClick={onClose} aria-label="ปิด" title="ปิด"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-full text-ir-t3 transition-colors hover:bg-ir-sunken hover:text-ir-t1 focus-ring">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
        <h2 id="finish-title" className="text-heading font-semibold tracking-tight text-ir-t1">ขอบคุณที่ส่งข้อมูลให้เรา</h2>
        <p id="finish-text" className="mt-2 text-body leading-relaxed text-ir-t2">
          ทีมงานจะติดต่อกลับภายใน <span className="whitespace-nowrap">{CONTACT_DAYS}</span>
        </p>
        <Link href="/done" replace onClick={() => closeSession({ id: req.id, company: req.company ?? "" })}
          className="mt-7 inline-flex h-12 w-full items-center justify-center rounded-full bg-ir-accent px-6 text-body font-semibold text-ir-on-accent transition-colors hover:bg-ir-accent-hi focus-ring">
          เสร็จสิ้น
        </Link>
      </div>
    </div>,
    document.body,
  );
}

/** The reference number as a button: a tap copies it (a check for 2 s). Where the clipboard
 *  is blocked, the number is selected so it can be copied by hand. */
export function CopyReference({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const num = e.currentTarget.firstElementChild;
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
    } catch {
      if (num) window.getSelection()?.selectAllChildren(num);
    }
  };
  return (
    <>
      <button type="button" onClick={copy} title="คัดลอกเลขอ้างอิง" aria-label={`คัดลอกเลขอ้างอิง ${id}`}
        className="group relative inline-flex select-text items-center gap-1.5 whitespace-nowrap rounded font-semibold text-ir-t1 after:absolute after:-inset-x-1 after:-inset-y-2.5 focus-ring">
        <span className="font-mono tracking-[0.03em]">{id}</span>
        {copied ? <IconCheck width={14} height={14} className="text-ir-accent-text" /> : (
          <svg className="size-3.5 text-ir-t3 transition-colors group-hover:text-ir-t1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
        )}
      </button>
      <span role="status" className="sr-only">{copied ? "คัดลอกเลขอ้างอิงแล้ว" : ""}</span>
    </>
  );
}
