"use client";
// "แชร์" (21 Dec 2026), after YouTube's share window, in our own look: a row of round app
// tiles (scrolls sideways, with arrows where it overflows), then the link with "คัดลอก".
// Apps that post or chat (LINE, Facebook, X, LinkedIn) take a link, not a file, so they share
// the read-only summary page /s/<ref>. "บันทึกรูป" is for posts that need a picture
// (Instagram and the like); "อื่นๆ" is the device's own share menu with the PDF, only where
// the device can share files. Phones get a sheet from the bottom, wider screens a dialog.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconCheck } from "@/components/icons";
import { Spinner } from "@/components/Loader";
import { sheetData } from "@/lib/sheetData";

type Tile = { key: string; label: string; bg: string; fg: string; icon: React.ReactNode; href?: string; run?: () => Promise<void> };

const enc = encodeURIComponent;

const LineMark = (
  <svg viewBox="0 0 24 24" className="size-8" aria-hidden="true">
    <path fill="currentColor" d="M12 3.2c-5.1 0-9.3 3.4-9.3 7.6 0 3.8 3.3 6.9 7.8 7.5.6.1.6.5.5 1.2l-.2 1.2c-.1.4.2.6.6.4 3.6-2 9.9-5.9 9.9-10.3 0-4.2-4.2-7.6-9.3-7.6Z" />
    <text x="12" y="13.4" textAnchor="middle" fontSize="5.4" fontWeight="800" fontFamily="Arial, sans-serif" fill="#06C755">LINE</text>
  </svg>
);
const FacebookMark = (
  <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true"><path fill="currentColor" d="M13.6 21v-7.6h2.6l.4-3.1h-3V8.4c0-.9.3-1.5 1.5-1.5h1.6V4.2c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.3H7.9v3.1h2.6V21h3.1Z" /></svg>
);
const XMark = (
  <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3l-6.6 7.6L22 21h-6.1l-4.8-6.3L5.6 21h-3l7.1-8.1L2.2 3h6.2l4.3 5.7L17.8 3Zm-1 16.2h1.7L7.3 4.7H5.5l11.3 14.5Z" /></svg>
);
const LinkedInMark = (
  <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true"><path fill="currentColor" d="M6.9 8.7H4V20h2.9V8.7ZM5.4 4A1.7 1.7 0 1 0 5.4 7.4 1.7 1.7 0 0 0 5.4 4Zm4.4 4.7V20h2.9v-5.6c0-1.5.3-2.9 2.1-2.9s1.8 1.7 1.8 3V20H19.5v-6.2c0-3-.7-5.3-4.1-5.3-1.7 0-2.8.9-3.2 1.8V8.7H9.8Z" /></svg>
);
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const MailMark = <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true" {...stroke}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
const ImageMark = <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true" {...stroke}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-9 9" /></svg>;
const MoreMark = <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true" fill="currentColor"><circle cx="5.5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="18.5" cy="12" r="1.8" /></svg>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ShareDialog({ source, refNo, onClose }: { source: any; refNo?: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  // opened only after a click, so the browser is there to ask
  const [link] = useState(() => `${window.location.origin}/s/${refNo ?? ""}`);
  const [canShareFiles] = useState(() => {
    try {
      const probe = new File([new Blob(["x"], { type: "application/pdf" })], "x.pdf", { type: "application/pdf" });
      return typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
    } catch { return false; }
  });
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [edge, setEdge] = useState({ start: true, end: true });

  const company: string = source?.company || "";
  const title = `สรุปแนวทางเว็บไซต์ IR${company ? ` ของ ${company}` : ""}`;

  // Esc closes this window only, not the popup under it
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); prev?.focus?.(); };
  }, [onClose]);

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, canShareFiles]);

  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(""), 2600); };

  const files = async () => {
    await document.fonts.ready;
    const { sheetFiles } = await import("@/lib/moodboardExport");
    return sheetFiles({ ...sheetData(source), refNo });
  };
  const withBusy = (key: string, fn: () => Promise<void>) => async () => {
    if (busy) return;
    setBusy(key);
    try { await fn(); } catch (e) { if ((e as Error)?.name !== "AbortError") flash("ทำรายการไม่สำเร็จ ลองอีกครั้ง"); }
    setBusy(null);
  };

  const tiles: Tile[] = [
    { key: "line", label: "LINE", bg: "#06C755", fg: "#fff", icon: LineMark, href: `https://social-plugins.line.me/lineit/share?url=${enc(link)}&text=${enc(title)}` },
    { key: "facebook", label: "Facebook", bg: "#1877F2", fg: "#fff", icon: FacebookMark, href: `https://www.facebook.com/sharer/sharer.php?u=${enc(link)}` },
    { key: "x", label: "X", bg: "#0F1419", fg: "#fff", icon: XMark, href: `https://x.com/intent/post?text=${enc(title)}&url=${enc(link)}` },
    { key: "linkedin", label: "LinkedIn", bg: "#0A66C2", fg: "#fff", icon: LinkedInMark, href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(link)}` },
    {
      key: "email", label: "อีเมล", bg: "var(--color-ir-sunken, #EFEEEA)", fg: "currentColor", icon: MailMark,
      href: `mailto:?subject=${enc(`สรุป Requirement เว็บไซต์ IR${refNo ? ` · ${refNo}` : ""}`)}&body=${enc(`${title}\n${link}${refNo ? `\n\nเลขอ้างอิง ${refNo}` : ""}`)}`,
    },
    {
      key: "image", label: "บันทึกรูป", bg: "var(--color-ir-sunken, #EFEEEA)", fg: "currentColor", icon: ImageMark,
      run: async () => {
        const f = await files();
        const png = new File([f.png], f.pngName, { type: "image/png" });
        if (typeof navigator.canShare === "function" && navigator.canShare({ files: [png] })) {
          await navigator.share({ files: [png], title });
        } else {
          const { download } = await import("@/lib/moodboardExport");
          download(f.png, f.pngName);
          flash("บันทึกรูปแล้ว นำไปโพสต์ได้เลย");
        }
      },
    },
    ...(canShareFiles ? [{
      key: "more", label: "อื่นๆ", bg: "var(--color-ir-sunken, #EFEEEA)", fg: "currentColor", icon: MoreMark,
      run: async () => {
        const f = await files();
        await navigator.share({ files: [new File([f.pdf], f.pdfName, { type: "application/pdf" })], title, text: link });
      },
    }] : []),
  ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = box.current?.querySelector<HTMLInputElement>("input[data-link]");
      input?.select();
    }
  };

  const nudge = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * 220, behavior: "smooth" });

  return createPortal(
    <div className="client-mode fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(23,25,22,0.45)] sm:items-center sm:px-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="share-title"
        className="rise-in relative w-full max-w-[520px] rounded-t-3xl bg-ir-card px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 shadow-e2 outline-none sm:rounded-3xl sm:px-8 sm:py-8">
        <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-ir-border sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <h2 id="share-title" className="text-title font-semibold tracking-tight text-ir-t1">แชร์สรุป Requirement</h2>
          <button type="button" onClick={onClose} aria-label="ปิด" title="ปิด"
            className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-ir-t3 transition-colors hover:bg-ir-sunken hover:text-ir-t1 focus-ring">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        </div>

        {/* the app tiles: scroll sideways; arrows show where there is more */}
        <div className="relative mt-5">
          <div ref={row} onScroll={measure} className="-mx-1 flex overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tiles.map((t) => {
              const face = (
                <>
                  <span className="grid size-14 place-items-center rounded-full transition-transform duration-fast group-hover:scale-105" style={{ background: t.bg, color: t.fg }}>
                    {busy === t.key ? <Spinner size={20} /> : t.icon}
                  </span>
                  <span className="text-small font-medium text-ir-t2 group-hover:text-ir-t1">{t.label}</span>
                </>
              );
              const cls = "group flex w-[72px] shrink-0 flex-col items-center gap-2 rounded-2xl py-2 focus-ring";
              return t.href ? (
                <a key={t.key} href={t.href} target={t.key === "email" ? undefined : "_blank"} rel="noopener noreferrer" className={cls}>{face}</a>
              ) : (
                <button key={t.key} type="button" onClick={withBusy(t.key, t.run!)} aria-busy={busy === t.key} className={cls}>{face}</button>
              );
            })}
          </div>
          {!edge.start && (
            <button type="button" onClick={() => nudge(-1)} aria-label="เลื่อนไปทางซ้าย"
              className="absolute -left-3 top-[30px] hidden size-9 place-items-center rounded-full border border-ir-border-soft bg-white text-ir-t1 shadow-e1 hover:bg-ir-sunken focus-ring sm:grid">
              <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
            </button>
          )}
          {!edge.end && (
            <button type="button" onClick={() => nudge(1)} aria-label="เลื่อนไปทางขวา"
              className="absolute -right-3 top-[30px] hidden size-9 place-items-center rounded-full border border-ir-border-soft bg-white text-ir-t1 shadow-e1 hover:bg-ir-sunken focus-ring sm:grid">
              <svg width="18" height="18" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          )}
        </div>

        {/* the link, as in YouTube: one field, "คัดลอก" at its end */}
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-ir-border-soft bg-ir-bg p-1.5 pl-4">
          <input data-link readOnly value={link} aria-label="ลิงก์สรุป" onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 bg-transparent text-body text-ir-t1 outline-none" />
          <button type="button" onClick={copy} aria-live="polite"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ir-dark px-4 text-body font-semibold text-white transition-colors hover:bg-neutral-800 focus-ring">
            {copied ? <><IconCheck width={16} height={16} />คัดลอกแล้ว</> : "คัดลอก"}
          </button>
        </div>
        <p className="mt-2.5 text-small leading-relaxed text-ir-t3" aria-live="polite">
          {note || <>ทุกคนที่มีลิงก์นี้จะเปิดดูสรุปได้ · <span className="whitespace-nowrap">เดโม: เปิดได้เฉพาะเครื่องนี้</span></>}
        </p>
      </div>
    </div>,
    document.body,
  );
}
