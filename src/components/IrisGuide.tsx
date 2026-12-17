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
import { Bloop, type BloopHandle } from "@/components/Bloop";
import { useStore } from "@/lib/store";
import { SUGGESTED_AUDIENCES, SUGGESTED_GOALS } from "@/lib/data";

export { IRIS_NAME } from "@/components/Bloop";
import { IRIS_NAME } from "@/components/Bloop";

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

// ── Tips per step, worded as on the live site (17 Dec 2026). `when` reads the draft, so the
// tips say what is already there (company typed, CI picked, links attached …). Targets are
// ids / data-iris marks inside the step. ─

interface GuideCtx {
  hasCompany: boolean; hasWebsite: boolean; ci: "" | "existing" | "new";
  audienceEdited: boolean; goalsEdited: boolean;
  brandingLinks: boolean; brandingFiles: boolean; inspirationLinks: boolean; inspirationFiles: boolean;
}
interface Tip { target: string; title: string; body: string; when?: (c: GuideCtx) => boolean }

const refTips = (kind: "branding" | "inspiration", only: (c: GuideCtx) => boolean, links: (c: GuideCtx) => boolean, files: (c: GuideCtx) => boolean): Tip[] => {
  const b = kind === "branding";
  return [
    { target: '[data-iris="links"]', when: (c) => only(c) && !links(c), title: b ? "มีลิงก์ CI ไหม" : "มีเว็บที่ชอบไหม",
      body: b ? "วางลิงก์โลโก้ คู่มือ CI หรือโฟลเดอร์ Google Drive แล้วกด Enter เพิ่มได้หลายลิงก์" : "วางลิงก์เว็บที่ชอบแล้วกด Enter หน้าต่างให้ใส่รายละเอียดจะเปิดขึ้นเอง" },
    { target: '[data-iris="links"]', when: (c) => only(c) && links(c), title: b ? "ลิงก์ CI ที่คุณแนบไว้" : "เว็บที่คุณแนบไว้",
      body: b ? "อยากเพิ่มลิงก์ วางในช่องด้านล่างแล้วกด Enter กด × เพื่อเอาออก" : "กดที่กล่องเพื่อดูหรือแก้รายละเอียดที่บอกไว้ อยากเพิ่มลิงก์ วางในช่องด้านล่างแล้วกด Enter" },
    { target: '[data-iris="files"]', when: (c) => only(c) && !files(c), title: b ? "มีไฟล์โลโก้หรือคู่มือไหม" : "มีภาพหรือเอกสารไหม",
      body: b ? "ลากไฟล์โลโก้ คู่มือ CI หรือชุดสีมาวาง แนบหลายไฟล์พร้อมกันได้" : "ลากภาพหน้าจอ รายงานประจำปี หรือเอกสารมาวาง แนบหลายไฟล์พร้อมกันได้" },
    { target: '[data-iris="files"]', when: (c) => only(c) && files(c), title: b ? "ไฟล์ CI ที่คุณแนบไว้" : "ไฟล์ที่คุณแนบไว้",
      body: b ? "แนบเพิ่มได้ด้วยการลากมาวาง กด × เพื่อเอาออก" : "กดที่ไฟล์เพื่อเขียนหรือแก้รายละเอียด แนบเพิ่มได้ด้วยการลากมาวาง" },
  ];
};
const ciNone = (c: GuideCtx) => c.ci === "";
const ciNew = (c: GuideCtx) => c.ci === "new";

const TIPS: Record<number, Tip[]> = {
  1: [
    { target: "#company-field", when: (c) => !c.hasCompany, title: "เริ่มจากชื่อบริษัท", body: "พิมพ์ชื่อบริษัทหรือองค์กรของคุณ ข้อนี้ข้อเดียวที่ต้องกรอกในขั้นนี้" },
    { target: "#company-field", when: (c) => c.hasCompany, title: "ชื่อบริษัทของคุณ", body: "ตรวจหรือแก้ชื่อได้ตรงนี้ ข้อนี้ข้อเดียวที่ต้องกรอกในขั้นนี้" },
    { target: "#website-field", when: (c) => !c.hasWebsite, title: "มีเว็บไซต์อยู่แล้วไหม", body: "ใส่ลิงก์เว็บไซต์ปัจจุบันไว้ได้เลย ระบบจะอ่านสีและฟอนต์ของแบรนด์ให้เอง ไม่มีก็ข้ามได้" },
    { target: "#website-field", when: (c) => c.hasWebsite, title: "เว็บไซต์ปัจจุบัน", body: "ระบบอ่านสีและฟอนต์ของแบรนด์จากลิงก์นี้ เปลี่ยนลิงก์แล้วระบบอ่านใหม่ให้เอง" },
    { target: '[data-iris="next"]', title: "ไปขั้นถัดไป", body: "คำตอบบันทึกให้อัตโนมัติ ปิดหน้าไปแล้วกลับมาทำต่อได้" },
  ],
  2: [
    { target: '[data-iris="ci-choice"]', when: ciNone, title: "แบบที่ 1: ใช้ CI เดิม", body: "ใช้สี ฟอนต์ และโลโก้แบบเดิมของบริษัท ระบบอ่านจากเว็บไซต์ปัจจุบันให้เอง (ต้องใส่ลิงก์เว็บไซต์ไว้ก่อน)" },
    { target: '[data-iris="ci-choice"]', when: (c) => c.ci === "existing", title: "คุณเลือกใช้ CI เดิม", body: "ระบบใช้สี ฟอนต์ และโลโก้แบบเดิมของบริษัท อ่านจากเว็บไซต์ปัจจุบันหรือโลโก้ในระบบให้เอง" },
    { target: '[data-iris="ci-extra"]', when: (c) => c.ci === "existing", title: "อยากปรับจาก CI เดิมตรงไหน", body: "เขียนบอกทีมออกแบบได้ เช่น อยากให้สีสดขึ้น หรือเปลี่ยนฟอนต์หัวข้อ ไม่บังคับ" },
    { target: '[data-iris="ci-choice"]', when: ciNone, title: "แบบที่ 2: ใช้ CI ใหม่", body: "อยากให้เว็บต่างจาก CI เดิม จะปรับบางส่วนหรือทั้งหมดก็ได้ แนบลิงก์หรือไฟล์ CI ที่มีให้ทีมดู" },
    { target: '[data-iris="ci-choice"]', when: ciNew, title: "คุณเลือกใช้ CI ใหม่", body: "แนบลิงก์หรือไฟล์ CI ที่มีให้ทีมดูด้านล่าง มีอะไรอยากบอกเพิ่ม เขียนในหมายเหตุ ไม่บังคับทุกข้อ" },
    ...refTips("branding", ciNew, (c) => c.brandingLinks, (c) => c.brandingFiles),
    { target: '[data-iris="ci-note"]', when: ciNew, title: "เขียนบอกทีมเพิ่ม", body: "หากมีโทนสีหรือฟอนต์ในใจ หรืออยากบอกว่าลิงก์และไฟล์ที่แนบคืออะไร เขียนไว้ตรงนี้ได้เลย" },
    { target: '[data-iris="ci-choice"]', when: ciNone, title: "ถึงตาคุณแล้ว", body: "เลือกแบบที่ต้องการได้เลย ถ้าใส่ลิงก์เว็บไซต์ไว้ ระบบเลือก “ใช้ CI เดิม” ให้ก่อนแล้ว" },
    { target: '[data-iris="ci-choice"]', when: (c) => c.ci !== "", title: "เปลี่ยนแบบได้ทุกเมื่อ", body: "กดเลือกอีกแบบได้เลย สิ่งที่แนบไว้ยังอยู่ ไม่หายไปไหน" },
  ],
  3: [
    { target: '[data-iris="suggested"]', when: (c) => !c.audienceEdited, title: "AI เลือกไว้ให้แล้ว", body: "นี่คือกลุ่มผู้ชมที่เว็บ IR ส่วนใหญ่ให้ความสำคัญ เห็นด้วยก็กด “ใช้ชุดนี้” ได้เลย" },
    { target: '[data-iris="suggested"]', when: (c) => c.audienceEdited, title: "นี่คือลำดับที่คุณจัดไว้", body: "การ์ดแรกคือกลุ่มที่สำคัญที่สุด อยากกลับไปใช้ชุดที่ AI เลือกให้ กดปุ่มทางขวาได้" },
    { target: "#audience-field", title: "เพิ่ม สลับ หรือเอาออก", body: "กดการ์ดเพื่อเพิ่ม (ต่อท้ายลำดับ) ลากการ์ดเพื่อสลับลำดับ กด × เพื่อเอาออก การ์ดแรกคือกลุ่มที่สำคัญที่สุด" },
    { target: '[data-iris="next"]', title: "เห็นด้วยแล้วไปต่อ", body: "กด “ใช้ชุดนี้” หรือ “ถัดไป” เมื่อเรียงเสร็จ" },
  ],
  4: [
    { target: '[data-iris="suggested"]', when: (c) => !c.goalsEdited, title: "เป้าหมายที่ AI แนะนำ", body: "เลือกได้สูงสุด 4 ข้อ เป้าหมายอันดับ 1 ใช้สรุปแนวทางเว็บไซต์ในหน้าสุดท้าย" },
    { target: '[data-iris="suggested"]', when: (c) => c.goalsEdited, title: "นี่คือเป้าหมายที่คุณจัดไว้", body: "เป้าหมายอันดับ 1 ใช้สรุปแนวทางเว็บไซต์ในหน้าสุดท้าย อยากกลับไปใช้ชุดที่ AI แนะนำ กดปุ่มทางขวาได้" },
    { target: "#goals-field", title: "เพิ่ม สลับ หรือเอาออก", body: "กดการ์ดเพื่อเพิ่ม (ต่อท้ายลำดับ) ลากการ์ดเพื่อสลับลำดับ กด × เพื่อเอาออก" },
    { target: '[data-iris="next"]', title: "เห็นด้วยแล้วไปต่อ", body: "กด “ใช้ชุดนี้” หรือ “ถัดไป” เมื่อเรียงเสร็จ" },
  ],
  5: [
    { target: "#quiz-options", title: "เลือกจากภาพ 5 ข้อ", body: "ดูสองแบบแล้วกดแบบที่ใกล้กับเว็บที่อยากได้มากกว่า ไม่มีถูกหรือผิด เปลี่ยนใจได้ก่อนกดข้อถัดไป" },
    { target: '[data-iris="next"]', title: "แล้วค่อยกดข้อถัดไป", body: "ตอบครบ 5 ข้อ ระบบจะสรุปแนวทางและจัดหน้าหลักให้ในขั้นถัดไป" },
  ],
  6: [
    { target: '[data-iris="outline"]', title: "หน้าหลักที่ AI จัดให้", body: "เรียงจากบนลงล่างตามที่เว็บ IR ส่วนใหญ่ใช้ ลากที่ ⋮⋮ เพื่อสลับ หรือกด × เพื่อเอาออก" },
    { target: '[data-iris="section-board"]', title: "อยากได้ส่วนอื่นเพิ่ม", body: "เลื่อนดูได้ทั้งหมด กดการ์ดเพื่อเพิ่มลงหน้าหลัก (สูงสุด 8 ส่วน) อยากเอาออกกด × ในกล่องหน้าหลัก" },
    { target: '[data-iris="next"]', title: "ใช้หน้าหลักนี้", body: "พอใจแล้วกดได้เลย ทีมออกแบบจะคุยรายละเอียดกับคุณอีกครั้ง" },
  ],
  7: [
    ...refTips("inspiration", () => true, (c) => c.inspirationLinks, (c) => c.inspirationFiles),
    { target: "#inspiration-note", title: "เขียนบอกทีมเพิ่ม", body: "มีสไตล์ที่ชอบ หรืออยากบอกอะไรทีมออกแบบเพิ่ม เขียนไว้ตรงนี้ได้เลย ไม่บังคับ" },
    { target: '[data-iris="next"]', when: (c) => !c.inspirationLinks && !c.inspirationFiles, title: "ไม่มีก็ข้ามได้", body: "กด “ข้ามไปดูสรุป” เพื่อดูสรุปแนวทางเว็บไซต์ของคุณ" },
    { target: '[data-iris="next"]', when: (c) => c.inspirationLinks || c.inspirationFiles, title: "ไปดูสรุป", body: "แนบครบแล้วกดไปต่อ สิ่งที่แนบจะอยู่ในสรุปที่ส่งให้ทีม" },
  ],
  8: [
    { target: '[data-iris="summary-tabs"]', title: "แบบที่ 1: เอกสาร", body: "สรุปคำตอบทั้งหมดเป็นหน้าเอกสาร อ่านง่าย ส่งต่อให้ทีมในบริษัทดูได้" },
    { target: '[data-iris="summary-tabs"]', title: "แบบที่ 2: Moodboard", body: "ดูสี ฟอนต์ และภาพรวมของเว็บไซต์ในหน้าเดียว บันทึกเป็น PDF หรือ PNG ได้" },
    { target: '[data-iris="contact"]', title: "ใส่ช่องทางติดต่อแล้วส่ง", body: "กรอกชื่อ ตำแหน่ง และอีเมล แล้วกดส่ง ทีม IR Plus จะติดต่อกลับภายใน 3 วันทำการ" },
  ],
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function guideCtx(d: any): GuideCtx {
  const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  const aud = [d?.primaryAudience, ...(d?.secondaryAudiences ?? [])].filter(Boolean);
  const refs: any[] = d?.references ?? [];
  const ci: any[] = d?.ciAssets ?? [];
  const isFile = (r: any) => r?.type === "image" || r?.type === "file";
  return {
    hasCompany: !!d?.company?.trim(),
    hasWebsite: !!d?.website?.trim(),
    ci: d?.ciPicked ? (d?.hasCorporateIdentity === "yes" ? "existing" : "new") : "",
    audienceEdited: aud.length > 0 && !sameList(aud, SUGGESTED_AUDIENCES),
    goalsEdited: (d?.businessGoals?.length ?? 0) > 0 && !sameList(d.businessGoals, SUGGESTED_GOALS),
    brandingLinks: ci.some((r) => !isFile(r)),
    brandingFiles: ci.some(isFile),
    inspirationLinks: refs.some((r) => !isFile(r)),
    inspirationFiles: refs.some(isFile),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const ArrowR = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>;
const ArrowL = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>;

// ── Welcome dialog (live: "อยากให้ช่วยแนะนำไหม?" with two picture cards) ─────

function ChoicePicture({ guided }: { guided: boolean }) {
  return (
    <span aria-hidden="true" className="relative block h-[76px] overflow-hidden rounded-[14px] bg-[#f3f4f0] px-4 py-3 sm:h-[96px] sm:py-3.5">
      <span className="block h-1.5 w-[46%] rounded-full bg-[#c9ccc3]" />
      <span className={`mt-2 flex h-5 items-center rounded-[7px] border border-[#e3e5df] bg-white px-2 text-[10px] text-[#171916] sm:mt-2.5 ${guided ? "ring-2 ring-[#b9e604]" : ""}`}>บริษัท ตัวอย่าง</span>
      <span className="mt-2 block h-5 rounded-[7px] border border-[#e3e5df] bg-white sm:mt-2.5" />
      {guided ? (
        <span className="absolute left-[46px] top-[29px] sm:top-[33px]">
          <svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 3.2v15.6l4.1-3.9 2.7 6.1 2.6-1.1-2.7-6h5.6z" fill="#171916" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          <span className="absolute left-3.5 top-[17px] whitespace-nowrap rounded-full bg-[#b9e604] px-1.5 py-0.5 text-[9px] font-semibold text-[#171916]">ตัวอย่าง</span>
        </span>
      ) : (
        <span className="absolute bottom-2.5 right-3.5 grid size-[26px] place-items-center rounded-full bg-[#171916] text-white sm:bottom-3">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
        </span>
      )}
    </span>
  );
}

const CHOICES = [
  { id: "guided" as const, title: "ทำไปพร้อมคำแนะนำ", text: `${IRIS_NAME}ชี้ให้ดูทีละจุด ว่าต้องทำอะไรและกดตรงไหน`, badge: "แนะนำ" },
  { id: "self" as const, title: "ทำเอง", text: "ข้ามคำแนะนำ เปิดดูทีหลังได้ที่มุมบนขวา" },
];

function IrisWelcome({ onChoose }: { onChoose: (m: "guided" | "self") => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  return createPortal(
    <div className="fixed inset-0 z-[10002] grid place-items-center overflow-y-auto bg-[rgba(23,25,22,0.45)] p-4 backdrop-blur-[2px]">
      <div role="dialog" aria-modal="true" aria-labelledby="iris-welcome-title"
        className="iris-pop w-full max-w-[36rem] rounded-[28px] bg-[#fdfdfc] p-5 text-center shadow-[0_30px_80px_rgba(23,25,22,0.3)] sm:p-8">
        <div className="flex justify-center"><Bloop size={84} magnetic greet={`สวัสดี! เราชื่อ${IRIS_NAME}`} /></div>
        <h2 id="iris-welcome-title" className="mt-3 text-[22px] font-semibold tracking-[-0.01em] text-[#171916]">อยากให้ช่วยแนะนำไหม?</h2>
        <p className="mt-1.5 text-balance text-[14px] leading-6 text-[#767b72]">เลือกได้ว่าจะให้{IRIS_NAME}พาทำทีละขั้น หรือทำเองเลย ขอคำแนะนำเพิ่มได้ตลอดที่มุมบนขวา</p>
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
          {CHOICES.map((c, i) => (
            <button key={c.id} ref={i === 0 ? first : undefined} type="button" onClick={() => onChoose(c.id)}
              className="group flex flex-col gap-3 rounded-[20px] border border-[#e3e5df] bg-white p-2.5 pb-4 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#c6c9c1] hover:shadow-[0_12px_28px_rgba(23,25,22,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#171916] focus-visible:ring-offset-2 sm:gap-3.5">
              <ChoicePicture guided={c.id === "guided"} />
              <span className="block px-1.5">
                <span className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold text-[#171916]">{c.title}</span>
                  {c.badge && <span className="inline-flex items-center gap-1 rounded-full bg-[#eef6c4] px-2 py-0.5 text-[10px] font-semibold leading-4 text-[#566000]">✦ {c.badge}</span>}
                </span>
                <span className="mt-1 block text-[13px] leading-5 text-[#767b72]">{c.text}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ── Step tips: spotlight + card ──────────────────────────────────────────

interface Box { top: number; left: number; width: number; height: number }

function IrisCoach({ tips, allTips, onDone, onOff }: { tips: Tip[]; allTips: Tip[]; onDone: () => void; onOff?: () => void }) {
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? allTips : tips;
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [cardH, setCardH] = useState(180);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const bloop = useRef<BloopHandle>(null);
  const tip = list[Math.min(i, list.length - 1)];
  const last = i >= list.length - 1;

  // find the target, bring it into view, then follow it on scroll / resize
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(tip.target);
    if (!el) { const r = requestAnimationFrame(() => setBox(null)); return () => cancelAnimationFrame(r); }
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
  }, [tip.target]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [i]);
  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
    const len = tip.title.length + tip.body.length;
    const t = setTimeout(() => bloop.current?.mood("talking", Math.min(3600, Math.max(1400, 45 * len))), 250);
    return () => clearTimeout(t);
  }, [i, showAll, tip.title, tip.body]);

  const next = () => (last ? onDone() : setI(i + 1));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pad = 6;
  const vw = typeof window === "undefined" ? 1024 : window.innerWidth;
  const vh = typeof window === "undefined" ? 768 : window.innerHeight;
  const cardW = Math.min(392, vw - 24);
  let cardStyle: CSSProperties = { width: cardW, left: (vw - cardW) / 2, top: vh - cardH - 16 };
  if (box) {
    const left = Math.min(Math.max(12, box.left + box.width / 2 - cardW / 2), vw - cardW - 12);
    const below = box.top + box.height + pad + 14;
    const above = box.top - pad - 14 - cardH;
    if (below + cardH <= vh - 12) cardStyle = { width: cardW, left, top: below };
    else if (above >= 12) cardStyle = { width: cardW, left, top: above };
  }

  return createPortal(
    <div className="fixed inset-0 z-[10002]">
      <div className="absolute inset-0" aria-hidden="true" />
      {box ? (
        <div aria-hidden="true" className="pointer-events-none fixed rounded-[18px] shadow-[0_0_0_9999px_rgba(23,25,22,0.58)] ring-2 ring-[#b9e604] transition-[top,left,width,height] duration-300"
          style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }} />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-[rgba(23,25,22,0.58)]" />
      )}
      <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby="iris-tip-title" aria-describedby="iris-tip-body"
        className="absolute overflow-hidden rounded-[22px] bg-white shadow-[0_24px_60px_rgba(23,25,22,0.28)] transition-[top,left] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none" style={cardStyle}>
        <button type="button" onClick={onDone} aria-label="ข้ามคำแนะนำขั้นนี้" title="ข้ามคำแนะนำขั้นนี้"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-[#8a8f86] transition-colors hover:bg-[#f3f4f0] hover:text-[#171916]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
        <div className="flex items-start gap-3 px-[18px] pt-[18px]">
          <Bloop ref={bloop} size={60} className="shrink-0" quiet decorative />
          <div className="min-w-0 flex-1 pr-6 pt-0.5">
            <p id="iris-tip-title" className="text-[17px] font-semibold leading-6 text-[#171916]">{tip.title}</p>
            <p id="iris-tip-body" className="mt-1 text-[15px] leading-6 text-[#5d6259]">{tip.body}</p>
          </div>
        </div>
        <div className={`flex items-center gap-1 px-[18px] pt-3.5 ${onOff ? "" : "pb-[18px]"}`}>
          <span className="mr-auto flex items-center gap-[5px]" role="img" aria-label={`ข้อที่ ${i + 1} จาก ${list.length}`}>
            {list.map((_, n) => <i key={n} className={`block h-1.5 rounded-full transition-[width,background-color] duration-300 ${n === i ? "w-[18px] bg-[#171916]" : "w-1.5 bg-[#d6d9d1]"}`} />)}
          </span>
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-[#5d6259] transition-colors hover:bg-[#f3f4f0] hover:text-[#171916]">
              <ArrowL />ย้อนกลับ
            </button>
          )}
          <button ref={nextRef} type="button" onClick={next}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#171916] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b9e604] focus-visible:ring-offset-2">
            {last ? "เข้าใจแล้ว" : <>ถัดไป<ArrowR /></>}
          </button>
        </div>
        {last && allTips.length > tips.length && !showAll && (
          <div className={`px-[18px] ${onOff ? "pt-2" : "-mt-2 pb-[18px]"}`}>
            <button type="button" onClick={() => { setShowAll(true); setI(0); }}
              className="text-[13px] font-medium text-[#5d6259] underline underline-offset-4 transition-colors hover:text-[#171916]">ดูคำแนะนำทั้งหมดตั้งแต่ต้น</button>
          </div>
        )}
        {onOff && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#eeefea] bg-[#f6f7f3] px-[18px] py-2">
            <button type="button" onClick={onOff}
              className="-ml-2 inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[12px] font-semibold text-[#c4321f] transition-colors hover:bg-[#fdecea] hover:text-[#912018] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a29a]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" /><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /><path d="m2 2 20 20" /></svg>
              ปิดคำแนะนำทุกขั้น
            </button>
            <span className="text-[11px] text-[#a3a79f]">เปิดดูเองได้ที่มุมบนขวา</span>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Welcome dialog on the first visit, then this step's tips (once per step in guided mode). */
export function IrisFlowGuide({ step, sub = 0 }: { step: number; sub?: number }) {
  const s = useIris();
  const draft = useStore((st) => st.draft);
  const all = TIPS[step] ?? [];

  // guided mode: open each step's tips once, after the step has slid in
  useEffect(() => {
    if (!s.loaded || s.mode !== "guided" || s.off || s.open !== null || s.seen.includes(step) || !all.length || sub > 0) return;
    const t = setTimeout(() => iris.openTips(step), 500);
    return () => clearTimeout(t);
  }, [s.loaded, s.mode, s.off, s.open, s.seen, step, sub, all.length]);

  const done = useCallback(() => iris.closeTips(step), [step]);
  if (!s.loaded) return null;
  if (s.mode === null) return <IrisWelcome onChoose={(m) => iris.choose(m)} />;
  if (s.open === step && all.length) {
    const ctx = guideCtx(draft);
    const tips = all.filter((t) => !t.when || t.when(ctx));
    return <IrisCoach key={step} tips={tips.length ? tips : all} allTips={all} onDone={done} onOff={s.mode === "guided" && !s.off ? iris.turnOff : undefined} />;
  }
  return null;
}

/** Header, top right: opens this step's tips again. */
export function IrisHelpButton({ step }: { step: number }) {
  const s = useIris();
  if (!(TIPS[step]?.length)) return null;
  return (
    <button type="button" onClick={() => iris.openTips(step)} aria-label={`ให้${IRIS_NAME}แนะนำขั้นนี้`}
      aria-pressed={s.open === step}
      className="-mr-2 flex items-center gap-1.5 rounded-full p-1 text-[12px] font-semibold text-[#4e534b] transition-colors hover:bg-[#f0f1ed] hover:text-[#171916] sm:pr-3.5">
      <Bloop size={32} quiet decorative />
      <span className="hidden sm:inline">ให้{IRIS_NAME}แนะนำ</span>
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
