"use client";

// Link box, file drop zone and note box as on the live site (17 Dec 2026), shared by
// step 2 (CI links and files) and step 7 (inspiration). Items live in the draft as
// ReferenceItem: links are type "url"; images "image" and PDFs "file" (data-uri).

import { useEffect, useRef, useState, type ReactNode, type SVGProps } from "react";
import { createPortal } from "react-dom";
import type { ReferenceItem } from "@/lib/types";
import { RequiredMark } from "@/components/ui";

export const LINKS_MAX = 8;
export const FILES_MAX = 20;
export const NOTE_MAX = 1000;
const FILE_MAX_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

const newId = () => Math.random().toString(36).slice(2, 10);
export const isFileItem = (r: ReferenceItem) => r.type === "image" || r.type === "file";

// ── icons (lucide paths) ──
const Svg = ({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...p}>{children}</svg>
);
export const IcPlus = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M5 12h14" /><path d="M12 5v14" /></Svg>;
export const IcX = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>;
export const IcCheck = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M20 6 9 17l-5-5" /></Svg>;
const IcLink = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M9 17H7A5 5 0 0 1 7 7h2" /><path d="M15 7h2a5 5 0 1 1 0 10h-2" /><line x1="8" x2="16" y1="12" y2="12" /></Svg>;
const IcImage = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><rect width="18" height="18" x="3" y="3" rx="2" ry="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></Svg>;
const IcFile = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></Svg>;
const IcUpload = (p: SVGProps<SVGSVGElement>) => <Svg {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" x2="12" y1="3" y2="15" /></Svg>;

export function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

/** "www.example.com" → "https://www.example.com/"; "" when it can't be a public web link. */
export function normalizeLink(raw: string): string {
  const v = raw.trim();
  if (!v || /\s/.test(v)) return "";
  try {
    const u = new URL(/^[a-z][a-z\d+\-.]*:\/\//i.test(v) ? v : `https://${v}`);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".")) return "";
    return u.href;
  } catch { return ""; }
}

// ── link preview (cached per url) ──
type Preview = { image?: string; icon?: string; title?: string } | null;
const previews = new Map<string, Promise<Preview>>();
export function loadPreview(url: string): Promise<Preview> {
  let p = previews.get(url);
  if (!p) {
    p = fetch(`/api/link-preview?url=${encodeURIComponent(url)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    previews.set(url, p);
  }
  return p;
}

/** The site's picture: og:image, else its icon, else Google's favicon, else its first letter. */
export function LinkThumb({ url, small = false }: { url: string; small?: boolean }) {
  const host = hostOf(url);
  const [srcs, setSrcs] = useState<{ src: string; kind: "image" | "icon" }[] | null>(null);
  const [n, setN] = useState(0);
  const [fit, setFit] = useState<"cover" | "contain">("cover");
  useEffect(() => {
    let off = false;
    loadPreview(url).then((p) => {
      if (off) return;
      const list: { src: string; kind: "image" | "icon" }[] = [];
      if (p?.image) list.push({ src: p.image, kind: "image" });
      if (p?.icon) list.push({ src: p.icon, kind: "icon" });
      list.push({ src: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`, kind: "icon" });
      setSrcs(list);
      setN(0);
    });
    return () => { off = true; };
  }, [url, host]);
  if (!srcs) return <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-ir-muted" />;
  const cur = srcs[n];
  if (!cur) {
    return <span aria-hidden="true" className={`absolute inset-0 grid place-items-center bg-ir-sunken font-semibold uppercase text-ir-t3 ${small ? "text-small" : "text-[26px]"}`}>{host.charAt(0)}</span>;
  }
  const next = () => setN((x) => x + 1);
  return (
    <span aria-hidden="true" className={`absolute inset-0 grid place-items-center ${cur.kind === "icon" ? "bg-white" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={cur.src} src={cur.src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={next}
        onLoad={(e) => {
          const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
          if (cur.kind === "icon" && w < (small ? 16 : 32)) return next();
          setFit(cur.kind === "image" && w / Math.max(1, h) >= 1.55 ? "cover" : "contain");
        }}
        className={cur.kind === "icon"
          ? (small ? "size-5 rounded-[4px] object-contain" : "size-11 rounded-sm object-contain")
          : fit === "cover" ? "absolute inset-0 h-full w-full object-cover" : `absolute inset-0 h-full w-full bg-white object-contain ${small ? "p-1" : "p-2.5"}`} />
    </span>
  );
}

function FieldLabel({ label, optional }: { label: string; optional?: boolean }) {
  return (
    <p className="text-caption font-semibold text-ir-t2">
      {label}
      {optional ? <span className="ml-1.5 whitespace-nowrap font-normal text-ir-disabled">(ไม่บังคับ)</span> : <RequiredMark />}
    </p>
  );
}

// ── links ──

/** Pasted / typed links, max 8. Without `renderCard` they show as small picture tiles (step 2);
 *  with it, as detail cards (step 7). `onAdded` runs with the new item (step 7 opens its dialog). */
export function LinkField({ items, onChange, label = "เว็บไซต์", optional = false, placeholder = "วางลิงก์เว็บไซต์ที่ชอบ เช่น www.example.com", renderCard, onAdded }: {
  items: ReferenceItem[]; onChange: (next: ReferenceItem[]) => void; label?: string; optional?: boolean; placeholder?: string;
  renderCard?: (item: ReferenceItem, remove: () => void) => ReactNode; onAdded?: (item: ReferenceItem) => void;
}) {
  const links = items.filter((r) => r.type === "url");
  const full = links.length >= LINKS_MAX;
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const add = (raw: string) => {
    if (!raw.trim() || full) return false;
    const url = normalizeLink(raw);
    if (!url) { setError("ลิงก์นี้ไม่ถูกต้อง ลองแบบ www.example.com"); return false; }
    if (links.some((l) => normalizeLink(l.value) === url)) { setError("เพิ่มลิงก์นี้ไปแล้ว"); return false; }
    const item: ReferenceItem = { id: newId(), category: "favorite", type: "url", value: url, label: url };
    onChange([...items, item]);
    setValue("");
    setError("");
    loadPreview(url);
    onAdded?.(item);
    return true;
  };
  const remove = (id: string) => onChange(items.filter((r) => r.id !== id));

  return (
    <div data-iris="links">
      <div className="flex items-center justify-between gap-3">
        <FieldLabel label={label} optional={optional} />
        <span className="shrink-0 rounded-full bg-ir-sunken px-2.5 py-0.5 font-mono text-caption font-semibold text-ir-t2">{links.length}/{LINKS_MAX} ลิงก์</span>
      </div>
      <div onClick={(e) => { if (e.target === e.currentTarget) input.current?.focus(); }}
        className={`mt-2 rounded-xl border bg-white p-3 shadow-e1 transition-[border-color,box-shadow] focus-within:border-ir-select focus-within:shadow-[0_0_0_3px_rgba(215,224,39,0.18)] ${error ? "border-ir-error/40" : "border-ir-border"}`}>
        {links.length > 0 && renderCard && (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 px-1 pb-3 pt-1 sm:grid-cols-2">
            {links.map((l) => <li key={l.id} className="ref-pop min-w-0">{renderCard(l, () => remove(l.id))}</li>)}
          </ul>
        )}
        {links.length > 0 && !renderCard && (
          <ul className="flex flex-wrap gap-2.5 px-1 pb-3 pt-1">
            {links.map((l) => {
              const host = hostOf(l.value);
              return (
                <li key={l.id} className="ref-pop group relative h-[112px] w-[132px] shrink-0 overflow-hidden rounded-md border border-ir-border bg-ir-sunken shadow-e1">
                  <a href={l.value} target="_blank" rel="noreferrer noopener" title={l.value} aria-label={`เปิด ${host} ในแท็บใหม่`}
                    className="absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ir-accent">
                    <span className="absolute inset-x-0 top-0 h-[80px] overflow-hidden"><LinkThumb url={l.value} /></span>
                    <span className="absolute inset-x-0 bottom-0 flex h-8 items-center border-t border-ir-border-soft bg-white px-2.5 text-caption font-semibold text-ir-t1"><span className="truncate">{host}</span></span>
                  </a>
                  <button type="button" aria-label={`นำ ${host} ออก`} onClick={() => remove(l.id)}
                    className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-[opacity,background-color] hover:bg-ir-error focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                    <IcX className="size-3" strokeWidth={2.4} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex items-center gap-2 pl-2">
          {!links.length && <IcLink className="size-4 shrink-0 text-ir-t3" />}
          <input ref={input} value={value} disabled={full} inputMode="url" aria-label={label} aria-invalid={!!error}
            onChange={(e) => { setValue(e.target.value); if (error) setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(value); } }}
            onPaste={(e) => {
              const t = e.clipboardData.getData("text").trim();
              if (!value.trim() && !/\s/.test(t) && normalizeLink(t)) { e.preventDefault(); add(t); }
            }}
            placeholder={full ? "เพิ่มครบ 8 ลิงก์แล้ว" : links.length ? "วางลิงก์ถัดไป แล้วกด Enter" : placeholder}
            className="h-10 min-w-0 flex-1 bg-transparent text-small outline-none placeholder:text-ir-disabled disabled:cursor-not-allowed" />
          <button type="button" disabled={full} onClick={() => (value.trim() ? add(value) : input.current?.focus())}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-caption font-semibold transition-colors disabled:border-transparent disabled:bg-ir-muted disabled:text-ir-disabled ${value.trim() ? "border-ir-dark bg-ir-dark text-white hover:bg-black" : "border-ir-border bg-white text-ir-t1 hover:border-ir-border-hi hover:bg-ir-sunken"}`}>
            <IcPlus className="size-3.5" strokeWidth={2.4} />เพิ่มลิงก์
          </button>
        </div>
      </div>
      {error && <p role="alert" className="mt-1.5 text-caption text-ir-error">{error}</p>}
    </div>
  );
}

// ── files ──

function sizeLabel(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
function dataUriBytes(uri: string) {
  const i = uri.indexOf(",");
  return i < 0 ? 0 : Math.floor(((uri.length - i - 1) * 3) / 4);
}
function readFile(file: File) {
  return new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

/** Drop zone, then a grid of file tiles with "เพิ่มไฟล์". Images and PDFs, 5 MB each, max 20.
 *  `onOpen` (step 7) makes each tile open its details; `onAdded` gets the new items.
 *  `images` (the new-CI step, 21 Dec 2026): pictures only, no PDF, with its own drop text. */
export function FileField({ items, onChange, label = "รูปภาพหรือเอกสาร", optional = true, onOpen, onAdded, images }: {
  items: ReferenceItem[]; onChange: (next: ReferenceItem[]) => void; label?: string; optional?: boolean;
  onOpen?: (item: ReferenceItem) => void; onAdded?: (added: ReferenceItem[]) => void;
  images?: { drop: string; hint: string };
}) {
  const files = items.filter(isFileItem);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  // the latest list, for adds that finish reading after another change
  const latest = useRef(items);
  useEffect(() => { latest.current = items; }, [items]);

  const add = async (list: FileList | File[]) => {
    const all = Array.from(list);
    if (!all.length) return;
    const ok = all.filter((f) => FILE_TYPES.includes(f.type) && (!images || f.type.startsWith("image/")) && f.size <= FILE_MAX_BYTES);
    const names = new Set(files.map((f) => f.label));
    const fresh = ok.filter((f) => !names.has(f.name));
    const room = Math.max(0, FILES_MAX - files.length);
    const take = fresh.slice(0, room);
    setError(ok.length < all.length ? (images ? "บางไฟล์ไม่ได้เพิ่ม รองรับ PNG, JPG และ WEBP ขนาดไม่เกิน 5 MB" : "บางไฟล์ไม่ได้เพิ่ม รองรับ PNG, JPG, WEBP และ PDF ขนาดไม่เกิน 5 MB") : fresh.length > room ? `เพิ่มได้สูงสุด ${FILES_MAX} ไฟล์` : "");
    if (!take.length) return;
    const added: ReferenceItem[] = [];
    for (const f of take) {
      try {
        const value = await readFile(f);
        added.push({ id: newId(), category: "favorite", type: f.type === "application/pdf" ? "file" : "image", value, label: f.name });
      } catch { setError("อ่านไฟล์ไม่สำเร็จ ลองอีกครั้ง"); }
    }
    if (!added.length) return;
    onChange([...latest.current, ...added]);
    onAdded?.(added);
  };
  const remove = (id: string) => { onChange(items.filter((r) => r.id !== id)); setError(""); };
  const isFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const picker = (
    <input type="file" multiple accept={images ? ".jpg,.jpeg,.png,.webp" : ".jpg,.jpeg,.png,.webp,.pdf"} className="sr-only"
      onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
  );

  return (
    <div data-iris="files">
      <FieldLabel label={label} optional={optional} />
      <div data-guide-drop className="relative mt-2"
        onDragEnter={(e) => { if (!isFiles(e)) return; e.preventDefault(); depth.current += 1; setOver(true); }}
        onDragOver={(e) => { if (!isFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
        onDragLeave={(e) => { if (!isFiles(e)) return; depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false); }}
        onDrop={(e) => { if (!isFiles(e)) return; e.preventDefault(); depth.current = 0; setOver(false); add(e.dataTransfer.files); }}>
        {files.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {files.map((f) => {
              const pdf = f.type === "file";
              const hasNote = !!(f.note?.trim() || f.likes?.length);
              return (
                <li key={f.id} className="ref-pop group relative overflow-hidden rounded-md border border-ir-border bg-white">
                  {pdf ? (
                    <span className="grid aspect-[4/3] w-full place-items-center bg-ir-sunken text-ir-disabled"><IcFile className="size-6" strokeWidth={1.5} /></span>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.value} alt={f.label ?? ""} className="aspect-[4/3] w-full bg-ir-sunken object-cover" />
                  )}
                  {onOpen && (
                    <button type="button" onClick={() => onOpen(f)} aria-label={`${hasNote ? "ดูและแก้รายละเอียดของ" : "เพิ่มรายละเอียดให้"} ${f.label}`}
                      className="absolute inset-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ir-accent" />
                  )}
                  <button type="button" aria-label={`นำ ${f.label} ออก`} onClick={() => remove(f.id)}
                    className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-ir-error">
                    <IcX className="size-3.5" />
                  </button>
                  <div className="pointer-events-none relative px-2.5 py-2">
                    <p className="truncate text-caption font-medium leading-4">{f.label}</p>
                    <p className="text-[10px] leading-4 text-ir-disabled">{sizeLabel(dataUriBytes(f.value))}</p>
                    {onOpen && (
                      <p className="mt-1 flex items-center gap-1 text-caption font-medium leading-4 text-ir-accent-text">
                        {hasNote ? <><IcCheck className="size-3" strokeWidth={2.6} />มีรายละเอียดแล้ว</> : <><IcPlus className="size-3" strokeWidth={2.4} />เพิ่มรายละเอียด</>}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
            {files.length < FILES_MAX && (
              <li>
                <label className="flex h-full min-h-36 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-ir-border bg-ir-card px-3 text-center transition-colors hover:border-ir-select-soft hover:bg-ir-accent-soft">
                  {picker}
                  <span className="grid size-9 place-items-center rounded-full bg-ir-accent-soft text-ir-accent-text"><IcPlus className="size-4" /></span>
                  <span className="mt-2 text-caption font-semibold">เพิ่มไฟล์</span>
                  <span className="text-[10px] text-ir-disabled">หรือลากมาวาง · {files.length}/{FILES_MAX}</span>
                </label>
              </li>
            )}
          </ul>
        ) : (
          <label className={`flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-ir-border bg-ir-card px-6 py-5 text-center transition-colors hover:border-ir-select-soft hover:bg-ir-accent-soft ${over ? "invisible" : ""}`}>
            {picker}
            <span className="grid size-11 place-items-center rounded-full bg-ir-accent-soft"><IcImage className="size-5" /></span>
            <span className="mt-3 text-xs font-semibold">{images ? images.drop : "ลากรูปหรือไฟล์ PDF มาวางที่นี่"} หรือ <span className="underline underline-offset-2">เลือกจากเครื่อง</span></span>
            <span className="mt-1 text-[10px] text-ir-t3">{images ? images.hint : "รองรับ PNG, JPG, WEBP และ PDF (ไม่เกิน 5 MB) · เพิ่มได้หลายไฟล์พร้อมกัน"}</span>
          </label>
        )}
        {over && (
          <div className="pointer-events-none absolute inset-0 z-10 flex min-h-40 flex-col items-center justify-center rounded-lg border-2 border-ir-select bg-ir-accent-soft/95 text-center shadow-[0_0_0_4px_rgba(215,224,39,0.15)]">
            <span className="ref-bob grid size-12 place-items-center rounded-full bg-ir-accent text-ir-t1"><IcUpload className="size-5" /></span>
            <span className="mt-3 text-xs font-semibold text-ir-accent-text">ปล่อยเพื่อเพิ่มไฟล์</span>
          </div>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-caption text-ir-error">{error}</p>}
    </div>
  );
}

// ── note ──

export function NoteBox({ label = "หมายเหตุเพิ่มเติม", help, value, onChange, placeholder, id }: {
  label?: string; help?: string; value: string; onChange: (v: string) => void; placeholder?: string; id?: string;
}) {
  return (
    <div id={id}>
      <p className="text-caption font-semibold text-ir-t1">{label} <span className="whitespace-nowrap font-normal text-ir-disabled">(ไม่บังคับ)</span></p>
      {help && <p className="mt-0.5 text-caption leading-4 text-ir-t3">{help}</p>}
      <textarea rows={4} maxLength={NOTE_MAX} aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        className="mt-3 block min-h-28 w-full resize-y rounded-lg border border-ir-border bg-white px-4 py-3 text-caption leading-6 text-ir-t1 outline-none transition-[border-color,box-shadow] placeholder:text-ir-disabled focus:border-ir-select focus:shadow-[0_0_0_3px_rgba(215,224,39,0.18)]" />
      <div className="mt-1.5 flex justify-end text-[10px]"><span className="font-mono text-ir-disabled">{value.length}/{NOTE_MAX}</span></div>
    </div>
  );
}

// ── text input, live style (cM) ──
export const LIVE_INPUT = "h-12 w-full rounded-md border border-ir-border bg-white px-4 text-sm font-medium shadow-e1 outline-none transition-[border-color,box-shadow] placeholder:text-ir-disabled hover:border-ir-border focus-visible:border-ir-select focus-visible:ring-3 focus-visible:ring-ir-accent/20";

// ── step 7: link cards and the detail dialogs (live: "ชอบอะไรในเว็บนี้?") ──

export const LOOK_OPTIONS = ["โทนสี", "ฟอนต์", "การจัดวาง", "ภาพและไอคอน", "ลูกเล่น ภาพเคลื่อนไหว", "ชอบทั้งเว็บ"];
// sections shown first, then the rest behind "+ ส่วนอื่น" (live: commonReferenceSections)
export const COMMON_SECTIONS = ["เมนูหลัก", "Hero Section", "ข้อมูลหลักทรัพย์", "ข้อมูลสำคัญทางการเงิน", "ข่าวสารล่าสุด", "เอกสารสำหรับนักลงทุน", "ปฏิทินกิจกรรม", "เกี่ยวกับบริษัท", "ส่วนท้ายเว็บ"];
export const MORE_SECTIONS = ["ผู้ถือหุ้นใหญ่", "การประชุมผู้ถือหุ้น", "สุขภาพหุ้น", "อีเมลรับข่าวสาร", "สารจากประธานกรรมการ", "ติดต่อนักลงทุนสัมพันธ์", "ประวัติองค์กร", "คณะกรรมการบริษัทและผู้บริหาร", "การพัฒนาที่ยั่งยืน", "การกำกับดูแลกิจการ"];
const CUSTOM_LIKE_MAX = 50;

/** A saved link in step 7: its picture, host, and what was said about it. */
export function LinkCard({ item, onEdit, onRemove }: { item: ReferenceItem; onEdit: () => void; onRemove: () => void }) {
  const host = hostOf(item.value);
  const likes = item.likes ?? [];
  const empty = !likes.length && !item.note?.trim();
  return (
    <div className={`group relative flex h-full items-start gap-2.5 rounded-md border p-2.5 transition-colors ${empty ? "border-dashed border-ir-border bg-white hover:border-ir-select-soft" : "border-ir-border bg-ir-card hover:border-ir-select-soft"}`}>
      <button type="button" onClick={onEdit} aria-label={`${empty ? "เพิ่มรายละเอียด" : "ดูและแก้รายละเอียด"} ${host}`}
        className="absolute inset-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ir-accent" />
      <span className="pointer-events-none relative size-10 shrink-0 overflow-hidden rounded-sm border border-ir-border-soft bg-ir-sunken"><LinkThumb url={item.value} small /></span>
      <span className="pointer-events-none relative min-w-0 flex-1 pr-6 sm:pr-0">
        <span className="block truncate text-caption font-semibold leading-5 text-ir-t1 sm:group-hover:pr-14">{host}</span>
        {empty ? (
          <span className="flex items-center gap-1 text-caption font-medium leading-5 text-ir-accent-text"><IcPlus className="size-3" strokeWidth={2.4} />เพิ่มรายละเอียด</span>
        ) : likes.length ? (
          <span className="mt-0.5 flex min-w-0 items-start gap-1.5 text-caption leading-5 text-ir-accent-text"><span className="line-clamp-2 min-w-0">{likes.join(" · ")}</span></span>
        ) : (
          <span className="mt-0.5 flex items-center gap-1 text-caption font-medium leading-5 text-ir-accent-text"><IcCheck className="size-3" strokeWidth={2.6} />มีรายละเอียดแล้ว</span>
        )}
      </span>
      <span className="absolute right-1.5 top-1.5 flex gap-0.5 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <a href={item.value} target="_blank" rel="noreferrer noopener" aria-label={`เปิด ${host} ในแท็บใหม่`}
          className="hidden size-6 place-items-center rounded-full bg-white/90 text-ir-t3 transition-colors hover:bg-ir-muted hover:text-ir-t1 sm:grid">
          <Svg className="size-3.5"><path d="M7 7h10v10" /><path d="M7 17 17 7" /></Svg>
        </a>
        <button type="button" aria-label={`นำ ${host} ออก`} onClick={onRemove}
          className="grid size-6 place-items-center rounded-full bg-white/90 text-ir-t3 transition-colors hover:bg-ir-error-soft hover:text-ir-error">
          <IcX className="size-3.5" strokeWidth={2.4} />
        </button>
      </span>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-small transition-[background-color,border-color,box-shadow] ${on ? "border-ir-select bg-ir-accent-soft font-semibold text-ir-t1 shadow-[0_0_0_3px_rgba(215,224,39,0.14)]" : "border-ir-border bg-white text-ir-t2 hover:border-ir-select-soft"}`}>
      {on && <IcCheck className="size-3.5" strokeWidth={2.6} />}{children}
    </button>
  );
}

function ChipGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <p className="text-small font-semibold text-ir-t1">{title}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

function Dialog({ titleId, children, onClose }: { titleId: string; children: ReactNode; onClose: () => void }) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div aria-hidden="true" className="fade-in absolute inset-0 bg-ir-dark/40 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="sheet-pop relative flex max-h-[92dvh] w-full max-w-[600px] flex-col rounded-t-2xl bg-ir-card shadow-e2 sm:rounded-2xl">
        {children}
      </div>
    </div>,
    document.body,
  );
}

function DialogHead({ id, title, sub, onClose }: { id: string; title: string; sub: string; onClose: () => void }) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 sm:px-7 sm:pt-6">
      <div>
        <h2 id={id} className="text-title font-semibold leading-8 text-ir-t1">{title}</h2>
        <p className="text-small leading-5 text-ir-t3">{sub}</p>
      </div>
      <button type="button" aria-label="ปิด" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-full text-ir-t2 transition-colors hover:bg-ir-muted"><IcX className="size-4" /></button>
    </div>
  );
}

function DialogFoot({ onSkip, onSave }: { onSkip: () => void; onSave: () => void }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-ir-border-soft px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-4 sm:px-7 sm:pb-4">
      <button type="button" onClick={onSkip} className="inline-flex h-10 items-center rounded-full bg-ir-sunken px-5 text-sm font-medium text-ir-t2 hover:bg-ir-muted"><span className="translate-y-px">ข้ามไปก่อน</span></button>
      <button type="button" onClick={onSave} className="inline-flex h-10 items-center rounded-full bg-ir-dark px-6 text-sm font-medium text-white hover:bg-black"><span className="translate-y-px">บันทึก</span></button>
    </div>
  );
}

const DIALOG_BODY = "scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2 sm:px-7";
const NOTE_AREA = "block min-h-28 w-full resize-y rounded-lg border border-ir-border bg-white px-4 py-3 text-small leading-6 text-ir-t1 outline-none transition-[border-color,box-shadow] placeholder:text-ir-disabled focus:border-ir-select focus:shadow-[0_0_0_3px_rgba(215,224,39,0.18)]";

/** "ชอบอะไรในเว็บนี้?": the link, what they like (look + sections + their own), a note. */
export function LinkDetailDialog({ item, onClose, onSave }: { item: ReferenceItem; onClose: () => void; onSave: (likes: string[], note: string) => void }) {
  const host = hostOf(item.value);
  const [title, setTitle] = useState("");
  const [likes, setLikes] = useState<string[]>(item.likes ?? []);
  const [note, setNote] = useState(item.note ?? "");
  const [more, setMore] = useState(false);
  const [own, setOwn] = useState("");
  useEffect(() => {
    let off = false;
    loadPreview(item.value).then((p) => { if (!off && p?.title) setTitle(p.title); });
    return () => { off = true; };
  }, [item.value]);
  const toggle = (l: string) => setLikes((xs) => (xs.includes(l) ? xs.filter((x) => x !== l) : [...xs, l]));
  const known = [...LOOK_OPTIONS, ...COMMON_SECTIONS, ...MORE_SECTIONS];
  const custom = likes.filter((l) => !known.includes(l));
  const sections = more ? [...COMMON_SECTIONS, ...MORE_SECTIONS, ...custom] : [...COMMON_SECTIONS, ...likes.filter((l) => MORE_SECTIONS.includes(l) || custom.includes(l))];
  const addOwn = () => {
    const v = own.trim().replace(/\s+/g, " ").slice(0, CUSTOM_LIKE_MAX);
    setOwn("");
    if (v) setLikes((xs) => (xs.includes(v) ? xs : [...xs, v]));
  };
  return (
    <Dialog titleId="link-detail-title" onClose={onClose}>
      <DialogHead id="link-detail-title" title="ชอบอะไรในเว็บนี้?" sub="เลือกได้หลายข้อ ทีมจะรู้ว่าควรหยิบส่วนไหนมาใช้" onClose={onClose} />
      <div className={DIALOG_BODY}>
        <div className="mt-5 flex items-center gap-4 rounded-lg border border-ir-border bg-white p-2.5 pr-4">
          <span className="relative h-[72px] w-[116px] shrink-0 overflow-hidden rounded-md border border-ir-border-soft bg-ir-sunken"><LinkThumb url={item.value} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-semibold leading-6 text-ir-t1">{title || host}</span>
            <span className="block truncate text-caption leading-5 text-ir-t3">{host}</span>
          </span>
          <a href={item.value} target="_blank" rel="noreferrer noopener" className="flex shrink-0 items-center gap-1 text-caption font-medium text-ir-t2 underline-offset-4 hover:underline">
            เปิดดูเว็บ<Svg className="size-3.5"><path d="M7 7h10v10" /><path d="M7 17 17 7" /></Svg>
          </a>
        </div>
        <div data-iris="link-options">
          <ChipGroup title="หน้าตาโดยรวม">
            {LOOK_OPTIONS.map((l) => <Chip key={l} on={likes.includes(l)} onClick={() => toggle(l)}>{l}</Chip>)}
          </ChipGroup>
          <ChipGroup title="ส่วนที่อยู่บนหน้าเว็บ">
            {sections.map((l) => <Chip key={l} on={likes.includes(l)} onClick={() => toggle(l)}>{l}</Chip>)}
            {more && (
              <form onSubmit={(e) => { e.preventDefault(); addOwn(); }}
                className="inline-flex h-9 items-center rounded-full border border-dashed border-ir-border-hi bg-white pl-3.5 pr-1 focus-within:border-ir-select">
                <input value={own} onChange={(e) => setOwn(e.target.value)} maxLength={CUSTOM_LIKE_MAX} placeholder="ไม่มีในรายการ? พิมพ์เอง" aria-label="พิมพ์ชื่อส่วนที่ชอบเอง"
                  className="w-44 bg-transparent text-small text-ir-t1 outline-none placeholder:text-ir-disabled" />
                <button type="submit" aria-label="เพิ่ม" disabled={!own.trim()} className="grid size-7 place-items-center rounded-full text-ir-t2 transition-colors hover:bg-ir-muted disabled:opacity-40"><IcPlus className="size-3.5" /></button>
              </form>
            )}
            <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-ir-border-hi bg-white px-3.5 text-small text-ir-t3 transition-colors hover:border-ir-select hover:text-ir-t2">
              {more ? "ย่อรายการ" : <><IcPlus className="size-3.5" />ส่วนอื่น</>}
            </button>
          </ChipGroup>
        </div>
        <div data-iris="link-note" className="mt-6 pb-4">
          <p className="mb-2.5 text-small font-semibold text-ir-t1">อยากบอกทีมเพิ่ม <span className="whitespace-nowrap font-normal text-ir-disabled">(ไม่บังคับ)</span></p>
          <textarea rows={4} maxLength={NOTE_MAX} aria-label="อยากบอกทีมเพิ่ม" value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="เช่น ชอบกราฟราคาหุ้นที่เลื่อนดูย้อนหลังได้ แต่อยากได้โทนสีของเราเอง" className={NOTE_AREA} />
        </div>
      </div>
      <DialogFoot onSkip={onClose} onSave={() => onSave(likes, note.trim())} />
    </Dialog>
  );
}

/** "อยากบอกอะไรเกี่ยวกับไฟล์นี้?": one note per file; the strip on top switches files. */
export function FileDetailDialog({ files, openId, onClose, onSave }: { files: ReferenceItem[]; openId: string; onClose: () => void; onSave: (notes: Record<string, string>) => void }) {
  const [cur, setCur] = useState(openId);
  const [notes, setNotes] = useState<Record<string, string>>(() => Object.fromEntries(files.map((f) => [f.id, f.note ?? ""])));
  const file = files.find((f) => f.id === cur) ?? files[0];
  if (!file) return null;
  return (
    <Dialog titleId="file-note-title" onClose={onClose}>
      <DialogHead id="file-note-title" title="อยากบอกอะไรเกี่ยวกับไฟล์นี้?" sub="เช่น ชอบส่วนไหน หรืออยากให้ทีมใช้ไฟล์นี้ทำอะไร" onClose={onClose} />
      <div className={DIALOG_BODY}>
        {files.length > 1 && (
          <div data-iris="file-strip" className="mt-5 flex gap-2 overflow-x-auto pb-1">
            {files.map((f) => (
              <button key={f.id} type="button" onClick={() => setCur(f.id)} aria-label={f.label} aria-pressed={f.id === cur}
                className={`relative size-14 shrink-0 overflow-hidden rounded-sm border-2 bg-ir-sunken ${f.id === cur ? "border-ir-select" : "border-transparent opacity-70 hover:opacity-100"}`}>
                {f.type === "file"
                  ? <span className="grid h-full w-full place-items-center text-ir-disabled"><IcFile className="size-5" strokeWidth={1.5} /></span>
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={f.value} alt="" className="h-full w-full object-cover" />}
                {notes[f.id]?.trim() && <span aria-hidden="true" className="absolute right-1 top-1 size-2 rounded-full bg-ir-accent ring-2 ring-white" />}
              </button>
            ))}
          </div>
        )}
        <div className="mt-5 overflow-hidden rounded-lg border border-ir-border bg-white">
          {file.type === "file"
            ? <div className="grid h-40 place-items-center bg-ir-sunken text-ir-disabled"><IcFile className="size-8" strokeWidth={1.5} /></div>
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={file.value} alt={file.label ?? ""} className="max-h-64 w-full bg-ir-sunken object-contain" />}
          <p className="truncate border-t border-ir-border-soft px-3.5 py-2 text-caption font-medium text-ir-t1">{file.label}</p>
        </div>
        <div className="mt-6 pb-4">
          <p className="mb-2.5 text-small font-semibold text-ir-t1">อยากบอกทีมเพิ่ม <span className="whitespace-nowrap font-normal text-ir-disabled">(ไม่บังคับ)</span></p>
          <textarea key={file.id} rows={4} maxLength={NOTE_MAX} aria-label="อยากบอกทีมเพิ่ม" value={notes[file.id] ?? ""}
            onChange={(e) => setNotes((n) => ({ ...n, [file.id]: e.target.value }))}
            placeholder="เช่น ชอบการจัดวางกราฟหน้านี้ หรือชอบโทนสีของภาพนี้" className={NOTE_AREA} />
        </div>
      </div>
      <DialogFoot onSkip={onClose} onSave={() => onSave(notes)} />
    </Dialog>
  );
}
