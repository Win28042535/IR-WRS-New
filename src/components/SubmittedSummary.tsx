"use client";
// The page after sending, laid out as on the live site (24 Dec 2026): the message and the two
// buttons on the left, the summary file with a large preview on the right. The PDF and PNG are
// made when the page opens, so the preview, name and size show without a click.
import { Fragment, useEffect, useState } from "react";
import { IconCheck } from "@/components/icons";
import { Spinner } from "@/components/Loader";
import { ShareDialog } from "@/components/ShareDialog";
import { BODY_FONT, sheetData } from "@/lib/sheetData";
import { chosenThaiFont, previewFamily } from "@/lib/fontCatalog";
import { useGoogleFont } from "@/lib/useGoogleFont";
import type { Requirement } from "@/lib/types";

type Kind = "pdf" | "png";
type Files = { pdf: Blob; png: Blob; thumb: string; pdfName: string; pngName: string };

const KINDS: { kind: Kind; hint: string }[] = [
  { kind: "pdf", hint: "แนบอีเมลหรือพิมพ์" },
  { kind: "png", hint: "ส่งในแชทหรือใส่สไลด์" },
];

const OUTLINE = "inline-flex items-center justify-center rounded-full border border-ir-border bg-white font-semibold text-ir-t1 transition-colors hover:border-ir-select hover:bg-ir-accent-soft focus-ring disabled:cursor-not-allowed disabled:opacity-50";

const sizeText = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function SubmittedSummary({ req, action, footnote, children }: { req: Requirement; action: React.ReactNode; footnote?: string; children: React.ReactNode }) {
  const pick = chosenThaiFont(req);
  useGoogleFont(pick.source === "selected" ? previewFamily(pick.family) : undefined, [400, 500, 600, 700]);
  useGoogleFont(BODY_FONT, [400, 600]);
  const [kind, setKind] = useState<Kind>("pdf");
  const [files, setFiles] = useState<Files | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);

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

  const blob = files?.[kind];
  const name = files ? (kind === "pdf" ? files.pdfName : files.pngName) : "";
  const save = async () => {
    if (!blob) return;
    const { download } = await import("@/lib/moodboardExport");
    download(blob, name);
  };

  // "อื่นๆ" in the share window: the file itself, where the device can share files
  const shared = blob ? { files: [new File([blob], name, { type: blob.type })], title: name } : null;
  const canShareFile = !!shared && typeof navigator !== "undefined" && !!navigator.canShare?.(shared);

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-18">
      <div className="min-w-0">
        {children}
        <div className="mt-8 flex flex-wrap items-center gap-2.5 max-sm:flex-col max-sm:items-stretch">
          {action}
          <button type="button" onClick={() => setSharing(true)} aria-haspopup="dialog" title="แชร์เอกสารสรุป เช่น ทาง LINE, Messenger หรืออีเมล"
            className={`${OUTLINE} h-12 gap-2 px-6 text-body`}>
            <svg className="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
            แชร์
          </button>
        </div>
        {footnote && <p className="mt-4 text-small text-ir-t3 max-sm:text-center">{footnote}</p>}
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
              {name.split("-").map((part, i, all) => <Fragment key={i}>{part}{i < all.length - 1 && <>-<wbr /></>}</Fragment>)}
            </p>
          )}
          <p role="status" className={`flex items-center gap-1.5 text-small ${failed ? "text-ir-error" : "text-ir-t3"}`}>
            {blob ? `${kind.toUpperCase()} · ${sizeText(blob.size)}` : failed ? "เตรียมไฟล์ไม่สำเร็จ" : <><Spinner size={14} />กำลังเตรียมไฟล์…</>}
            {failed && (
              <button type="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }} className="rounded font-semibold text-ir-t1 underline underline-offset-2 focus-ring">ลองอีกครั้ง</button>
            )}
          </p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <div role="radiogroup" aria-label="ชนิดไฟล์" className="inline-flex gap-0.5 rounded-full bg-ir-muted p-0.5">
              {KINDS.map((k) => (
                <button key={k.kind} type="button" role="radio" aria-checked={kind === k.kind} title={k.hint} onClick={() => setKind(k.kind)}
                  className={`h-9 rounded-full px-4 text-small font-semibold transition-colors focus-ring ${kind === k.kind ? "bg-white text-ir-t1 shadow-e1" : "text-ir-t3 hover:text-ir-t1"}`}>
                  {k.kind.toUpperCase()}
                </button>
              ))}
            </div>
            <button type="button" onClick={save} disabled={!blob} className={`${OUTLINE} h-10 gap-1.5 px-4 text-small`}>
              <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /></svg>
              บันทึก
            </button>
          </div>
        </div>
      </section>

      {sharing && (
        <ShareDialog source={req} refNo={req.id} onClose={() => setSharing(false)}
          onShareFile={canShareFile ? () => { navigator.share(shared!).catch(() => {}); } : undefined} />
      )}
    </div>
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
