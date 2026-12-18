"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { nextStepText, fmtDate } from "@/components/requirement";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { LumaChip } from "@/components/AIMascot";
import { PageLoader } from "@/components/Loader";
import { CONTACT_DAYS } from "@/lib/data";
import { BackToTop } from "@/components/BackToTop";
import { SaveSheetButton, ShareSheetButton, SaveFileCard } from "@/components/SaveSheetButton";
import { ProjectOverview } from "@/components/ProjectOverview";

// The page after sending: the sent summary (read only) with a popup on top — title, thanks
// with the company name, the reference number, share / download the summary PDF, "เสร็จสิ้น".
// ✕ closes the popup to read the summary; the bar at the bottom finishes or reopens it.
// The earlier layout (dark header, four detail fields, "สิ่งที่จะเกิดขึ้นต่อจากนี้", email line)
// stays behind SHOW_DETAIL_LAYOUT.
const SHOW_DETAIL_LAYOUT = false;

// ── Requirement Submitted clean success/confirmation page only ──
export default function SubmittedPage() {
  const params = useParams<{ id: string }>();
  const [mounted, setMounted] = useState(false);
  const requirements = useStore((s) => s.requirements);
  // round-2 follow-up: the "sent" card is a popup over the sent summary; ✕ closes it so the
  // summary can be read without finishing, and it opens again from the bar at the bottom
  const [open, setOpen] = useState(true);

  useEffect(() => setMounted(true), []);
  if (!mounted) return <PageLoader title="กำลังเตรียมข้อมูล" />;

  const req = requirements.find((r) => r.id === params.id);
  if (!req) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <div className="flex items-center justify-center mb-4">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden>
            <rect x="3" y="3" width="42" height="42" rx="11" fill="#A0A3AB" fillOpacity="0.1" />
            <rect x="3" y="3" width="42" height="42" rx="11" stroke="#A0A3AB" strokeOpacity="0.28" strokeWidth="1.5" />
            <line x1="17" y1="17" x2="31" y2="31" stroke="#A0A3AB" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="31" y1="17" x2="17" y2="31" stroke="#A0A3AB" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
        <h2 className="text-title font-medium text-ir-t2 mb-2">ไม่พบ Requirement</h2>
        <Link href="/" className="text-ir-accent-text text-body underline">กลับหน้าหลัก</Link>
      </div>
    );
  }

  const frozen = req.status === "frozen";

  if (!SHOW_DETAIL_LAYOUT) {
    return (
      <>
        <SentSummary req={req} onShowRef={() => setOpen(true)} />
        {open && <SentDialog req={req} frozen={frozen} onClose={() => setOpen(false)} />}
      </>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10">
      <BackToTop threshold={600} />
      {/* success header */}
      {/* overflow-clip, not hidden: hidden would capture the scroll-motion view() timelines inside. */}
      <div className="bg-ir-card border border-ir-border rounded-3xl overflow-clip shadow-e1 mb-6">
        <div className="relative text-center px-8 py-10 bg-ir-dark">
          {/* LUMA squircle success badge — scales down on narrow screens instead of
              staying a fixed 80px, which read as oversized relative to the card on mobile */}
          <div className="relative w-14 h-14 sm:w-20 sm:h-20 mx-auto mb-4 sm:mb-5">
            <div className="absolute inset-0 rounded-md sm:rounded-xl bg-ir-accent/20 motion-safe:animate-ping" style={{ animationDuration: "2s" }} />
            <div className="relative w-14 h-14 sm:w-20 sm:h-20 rounded-md sm:rounded-xl bg-ir-accent flex items-center justify-center" style={{ boxShadow: "0 0 0 6px rgba(215,224,39,0.15)" }}>
              <IconCheck width={22} height={22} className="text-ir-on-accent sm:w-8 sm:h-8" />
            </div>
          </div>
          <h1 className="text-white text-heading font-semibold mb-2">
            {frozen ? "โครงการพร้อมเริ่มต้นแล้ว 🚀" : "ส่งข้อมูลสำเร็จแล้ว!"}
          </h1>
          <p className="text-white/80 text-lead max-w-sm mx-auto mb-6 leading-relaxed">
            ทีมจะติดต่อกลับภายใน {CONTACT_DAYS}
          </p>
          <CopyRef id={req.id} />
        </div>

        {/* info */}
        <div className="p-6 md:p-8">
          <div className="sc-reveal grid sm:grid-cols-2 gap-2.5 mb-5">
            <Field k="บริษัท / องค์กร" v={req.company || "-"} />
            <Field k="ผู้ติดต่อ" v={req.name || "-"} />
            <Field k="วันที่ส่ง" v={fmtDate(req.createdAt)} />
            <Field k="ประเภทโครงการ" v={req.projectType || "Corporate Website"} />
          </div>

          {/* What happens next: who, when, how — in plain words */}
          <div className="sc-reveal rounded-xl border border-ir-select-soft bg-primary-50 px-5 py-5 mb-6">
            <div className="flex items-center gap-2.5">
              <LumaChip type="celebrate" size={16} />
              <h2 className="text-lead font-semibold text-ir-t1">สิ่งที่จะเกิดขึ้นต่อจากนี้</h2>
            </div>
            {req.status !== "submitted" && <p className="mt-1 text-body text-ir-t2 leading-relaxed">{nextStepText(req.status)}</p>}
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                ["ใครจะติดต่อ", "ผู้ดูแลโครงการจากทีม IR Plus"],
                ["เมื่อไร", `ภายใน ${CONTACT_DAYS}`],
                ["ทางไหน", (() => { const ways = req.callbackOk !== true ? [req.email] : [req.phone, req.lineId && `LINE ${req.lineId}`, req.email]; return ways.filter(Boolean).join(" · ") || "ข้อมูลติดต่อที่ให้ไว้"; })()],
              ].map(([k, v]) => (
                <div key={k} className="rounded-md bg-white px-4 py-3">
                  <dt className="text-small text-ir-t3">{k}</dt>
                  <dd className="mt-0.5 text-body font-semibold text-ir-t1 break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

        </div>
      </div>

      {/* actions — keep a copy of the summary sheet (stamped with the reference number and
          the download time), or go home */}
      {/* phones: the two save buttons side by side, home below; from sm up all in one row */}
      <div className="no-print flex flex-col items-center justify-center gap-3 sm:flex-row">
        <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
          <SaveSheetButton source={req} kind="pdf" refNo={req.id} className="w-full sm:w-auto" />
          <SaveSheetButton source={req} kind="png" refNo={req.id} className="w-full sm:w-auto" />
        </div>
        <Link href="/" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-ir-muted px-8 text-lead font-medium text-ir-t1 transition-colors hover:bg-ir-border sm:w-auto">
          กลับหน้าหลัก
        </Link>
      </div>
      <div className="text-center mt-4">
        <p className="text-ir-t3 text-body">มีคำถาม? ติดต่อทีม IR Plus ได้ที่ <span className="text-ir-accent-text">hello@irplus.co.th</span></p>
      </div>
    </div>
  );
}

// The reference number as a button: a tap copies it (a check + "คัดลอกแล้ว" for 2 s).
// Where the clipboard is blocked, the number is selected so it can be copied by hand.
function CopyRef({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const numRef = useRef<HTMLSpanElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = numRef.current;
      if (el) { const range = document.createRange(); range.selectNodeContents(el); const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range); }
    }
  };
  return (
    <button type="button" onClick={copy} aria-label={`คัดลอกหมายเลขอ้างอิง ${id}`}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] py-1.5 pl-3.5 pr-3 transition-colors hover:bg-white/[0.14] focus-ring">
      <span className="text-small text-white/70">หมายเลขอ้างอิง</span>
      <span ref={numRef} className="font-mono text-body font-medium tracking-wider text-white">{id}</span>
      <span aria-live="polite" className={`inline-flex items-center gap-1 text-small font-medium ${copied ? "text-ir-accent" : "text-white/70"}`}>
        {copied ? (
          <><IconCheck width={16} height={16} />คัดลอกแล้ว</>
        ) : (
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
        )}
      </span>
    </button>
  );
}

// The reference number in a pill with a copy button inside it (2 s "คัดลอกแล้ว"). Where the
// clipboard is blocked, the number is selected so it can be copied by hand.
// The summary that was sent, read only (no edit, no send), with a bar to finish or to see
// the reference number again.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SentSummary({ req, onShowRef }: { req: any; onShowRef: () => void }) {
  return (
    <div className="mx-auto w-full max-w-[64rem] px-4 pb-32 pt-8 sm:px-6">
      <p className="text-small font-medium text-ir-t3">ส่งแล้ว · เลขอ้างอิง <span className="font-mono font-semibold text-ir-t2">{req.id}</span></p>
      <h1 className="mt-1 text-heading font-semibold tracking-tight text-ir-t1">สรุปที่ส่งให้ทีม IR Plus</h1>
      <div className="mt-5 rounded-2xl bg-ir-dark p-2 shadow-e2 max-sm:-mx-4 max-sm:rounded-none sm:p-2.5">
        <div className="overflow-hidden rounded-lg bg-ir-card">
          <ProjectOverview draft={req} view="doc" />
        </div>
      </div>
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-ir-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[64rem] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button type="button" onClick={onShowRef}
            className="inline-flex h-10 items-center rounded-full px-3 text-small font-semibold text-ir-t2 transition-colors hover:bg-ir-sunken hover:text-ir-t1 focus-ring">
            ดูเลขอ้างอิง
          </button>
          <FinishLink />
        </div>
      </div>
    </div>
  );
}

function FinishLink() {
  return (
    <Link href="/" className="group inline-flex h-[52px] items-center gap-3 rounded-full bg-ir-dark pl-6 pr-2 text-lead font-semibold text-white transition-colors hover:bg-neutral-800 focus-ring">
      เสร็จสิ้น
      <span className="grid h-9 w-9 place-items-center rounded-full bg-ir-accent text-ir-on-accent transition-transform duration-fast group-hover:translate-x-0.5">
        <IconArrowRight width={22} height={22} />
      </span>
    </Link>
  );
}

// The "sent" card as a popup: ✕ top right (also Esc / a click outside) closes it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SentDialog({ req, frozen, onClose }: { req: any; frozen: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); html.style.overflow = prev; };
  }, [onClose]);
  const rise = (ms: number) => ({ animationDelay: `${ms}ms` });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[rgba(23,25,22,0.58)] px-4 py-8"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="sent-title"
        className="rise-in relative w-full max-w-[520px] rounded-3xl bg-ir-card px-6 py-8 shadow-e2 outline-none sm:px-10 sm:py-10">
        <button type="button" onClick={onClose} aria-label="ปิด" title="ปิด"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-full text-ir-t3 transition-colors hover:bg-ir-sunken hover:text-ir-t1 focus-ring">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
        <div className="flex flex-col items-center text-center">
          <span aria-hidden="true" className="rise-in grid h-14 w-14 place-items-center rounded-full bg-ir-accent text-ir-on-accent" style={{ ...rise(120), boxShadow: "0 0 0 8px rgba(215,224,39,0.18)" }}>
            <IconCheck width={26} height={26} />
          </span>
          <h2 id="sent-title" className="rise-in mt-5 text-heading font-semibold tracking-tight text-ir-t1" style={{ ...rise(200), textWrap: "balance" }}>
            {frozen ? "โครงการพร้อมเริ่มต้นแล้ว" : "ส่ง Requirement เรียบร้อย"}
          </h2>
          <p className="rise-in mt-2 max-w-[400px] text-lead leading-relaxed text-ir-t2" style={{ ...rise(260), textWrap: "balance" }}>
            ขอบคุณที่ส่งข้อมูลให้เรา <span className="whitespace-nowrap">ทีม IR Plus ได้รับ</span> Requirement ของ{" "}
            {req.company ? <span className="font-semibold text-ir-t1">{req.company}</span> : "คุณ"} แล้ว
            <span className="mt-1 block">ทีมจะติดต่อกลับภายใน <span className="whitespace-nowrap">{CONTACT_DAYS}</span></span>
          </p>
        </div>

        {/* the reference number as a soft note (18 Dec 2026), the same build as the summary's
            "not read yet" card: grey fill, no rules. It says what the number is for, so it
            reads as something to keep, not a stray code */}
        <div role="note" className="rise-in mt-7 flex gap-3 rounded-md bg-black/[0.04] px-4 py-3.5 text-left" style={rise(340)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-[3px] size-4 shrink-0 text-ir-t3"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>
          <div className="min-w-0 text-small leading-relaxed">
            <p className="font-semibold text-ir-t1">
              เลขอ้างอิง <span className="select-all whitespace-nowrap font-mono tracking-wide">{req.id}</span>
            </p>
            <p className="text-ir-t3">เก็บเลขนี้ไว้ สำหรับใช้แจ้งทีม IR Plus <span className="whitespace-nowrap">เมื่อติดต่อสอบถาม</span>หรือ<span className="whitespace-nowrap">ติดตามความคืบหน้าด้วย</span></p>
          </div>
        </div>

        {/* the summary as a file card (18 Dec 2026): PDF / PNG, then "บันทึก" (the deliver
            step's word). Under it, the bottom row: "แชร์" a plain secondary button bottom
            left, "เสร็จสิ้น" the one main button bottom right */}
        <div className="rise-in no-print mt-5" style={rise(420)}>
          <SaveFileCard source={req} refNo={req.id} />
        </div>
        <div className="rise-in no-print mt-5 flex items-center justify-between gap-2" style={rise(480)}>
          <ShareSheetButton source={req} refNo={req.id} quiet="ghost" />
          <FinishLink />
        </div>
      </div>
    </div>
  );
}


function Field({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="bg-ir-bg border border-ir-border rounded-sm px-3.5 py-2.5">
      <div className="text-small uppercase tracking-wide text-ir-t3 mb-0.5">{k}</div>
      <div className={`text-body font-medium ${accent ? "text-ir-accent-text" : "text-ir-t1"}`}>{v || "-"}</div>
    </div>
  );
}
