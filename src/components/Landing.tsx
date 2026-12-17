"use client";

import { BackToTop } from "@/components/BackToTop";
import { useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { CONTACT_DAYS, FLOW_STEPS } from "@/lib/data";
import { IconCheck, IconArrowRight } from "@/components/icons";
import { BriefFlow, DemoPanel, HeroFragments, Moodboard, StepGallery } from "@/components/HomeShowcase";
import { useStartFlow } from "@/lib/useStartFlow";
import { HomeContact } from "@/components/HomeContact";
import { IrisHeroBuddy } from "@/components/IrisGuide";
import { FULL_HOME_ENABLED, setHomeMode, useHomeMode, type HomeMode } from "@/lib/useHomeMode";

const balance = { textWrap: "balance" } as CSSProperties;

// ── Homepage: start here ──
// Built for action, not explanation. The first question of the flow (company name) is
// asked right here, and the example website beside it takes the name as it's typed — the
// client sees "their" site before answering anything else, and pressing ต่อไป lands them
// in step 1 with that answer already filled. The highlight beside it is the whole
// deliverable as a moodboard. Below: a preview of every step's screen (what to do, what it
// looks like), then what to prepare and the FAQ, folded.
// Same mood as before: faint grid, lime glow, black pill CTA with the lime arrow disc.

// "ทีมได้รับอะไร" (the transformation machine) is switched off for now; flip to bring it back.
const SHOW_BRIEF = false;

// user test BTS asked how much to prepare: "no documents, unsure answers can be left to the team" sits in the first screen
const REASSURE = ["ไม่ต้องเตรียมเอกสาร", "ข้อไหนไม่แน่ใจ ให้ AI และทีมเลือกให้ได้", "ไม่ต้องสมัครสมาชิก", "บันทึกอัตโนมัติ"];

const STATS = [
  { pre: "ไม่เกิน", n: "20", post: "นาที" },
  { n: String(FLOW_STEPS.length), post: "ขั้นตอน" },
  { pre: "ทีมติดต่อกลับภายใน", n: CONTACT_DAYS.split(" ")[0], post: "วันทำการ" },
];

const PREP = [
  "ชื่อบริษัท และเว็บไซต์ปัจจุบัน (ถ้ามี)",
  "โลโก้บริษัท (ไม่บังคับ)",
  "กลุ่มนักลงทุนที่สำคัญ เช่น รายย่อย สถาบัน นักวิเคราะห์",
  "เว็บไซต์ที่ชอบ (ไม่บังคับ)",
  "ชื่อ ตำแหน่ง และอีเมลของผู้ติดต่อ (เบอร์โทรไม่บังคับ)",
];

const FAQ = [
  { q: "ต้องมีความรู้ด้านการออกแบบไหม", a: "ไม่ต้อง ทุกข้อตอบด้วยการเลือกจากภาพหรือตัวเลือกที่อธิบายไว้ ระบบสรุปเป็นแนวทางการออกแบบให้เอง" },
  { q: "ใครในบริษัทควรเป็นคนกรอก", a: "ผู้ที่ดูแลงานนักลงทุนสัมพันธ์หรือเว็บไซต์ IR เช่น ฝ่าย IR ฝ่ายการตลาด หรือเลขานุการบริษัท · ถ้ามีผู้ร่วมตัดสินใจ ใส่ชื่อไว้ในขั้นส่งมอบได้สูงสุด 2 คน" },
  { q: "ทำไม่เสร็จ ปิดหน้าไปก่อนได้ไหม", a: "ได้ ข้อมูลบันทึกอัตโนมัติในเบราว์เซอร์นี้ กลับมาที่หน้านี้ด้วยเครื่องและเบราว์เซอร์เดิม แล้วกด \"ทำต่อ\"" },
  { q: "ส่งไปแล้ว แก้ไขได้ไหม", a: "ได้ แจ้งทีม IR Plus ตอนที่ทีมติดต่อกลับ ทีมจะปรับให้ก่อนเริ่มออกแบบ" },
];

// variant "classic" = the original hero (/). "demo" = the alternate hero (/v2): headline and
// start form on the left, a simulated run-through of the flow on the right, so the first
// screen already shows the steps and the result (user tests BTS/CBG), with a more formal
// heading face (CBG: the title looked too casual).
export function Landing({ variant = "classic" }: { variant?: "classic" | "demo" }) {
  const demo = variant === "demo";
  const flow = useStartFlow();
  const [company, setCompany] = useState("");
  const shown = flow.inProgress ? flow.company : company;
  const heroOnly = useHomeMode() === "hero";

  // A link with ?mode=… also remembers that mode for the next visit.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("mode");
    if (FULL_HOME_ENABLED && (q === "hero" || q === "full")) setHomeMode(q);
  }, []);

  return (
    // overflow-clip, not hidden: hidden would capture the scroll-motion view() timelines.
    <div className="relative overflow-clip">
      {/* Backdrop — 64px grid fading out from the top, lime glow behind the hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1100px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
        style={{
          backgroundImage: "linear-gradient(var(--color-ir-border-soft) 1px, transparent 1px), linear-gradient(90deg, var(--color-ir-border-soft) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-300px] h-[720px] w-[1200px] -translate-x-1/2 rounded-full"
        style={{ background: "radial-gradient(closest-side, rgba(215,224,39,0.38), rgba(215,224,39,0) 70%)" }}
      />

      {/* ── Hero: the outcome and the first question, nothing competing with the CTA ──
          It fills the first screen (below the 56px header) with the whole CTA in view, so
          nothing needs a scroll to be seen. On phones the /v2 demo panel stacks below. */}
      <section className={`relative isolate mx-auto max-w-[1320px] px-5 sm:px-8 ir-fade-up ${demo ? "grid items-center gap-10 py-6 lg:min-h-[calc(100svh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:text-left text-center" : "flex min-h-[calc(100svh-3.5rem)] flex-col justify-center py-4 sm:py-8 text-center"}`}>
        {!demo && <HeroFragments />}
        <div>
        <span className="inline-flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/80 py-1.5 pl-1.5 pr-4 text-left text-small font-medium leading-snug text-ir-t2 shadow-e1 backdrop-blur">
          <span className="shrink-0 rounded-full bg-ir-dark px-2.5 py-0.5 text-small font-semibold text-white">IR Plus</span>
          <span className="whitespace-nowrap">สำหรับบริษัทจดทะเบียน</span>
        </span>
        <h1 className={demo ? "mx-auto mt-6 max-w-[640px] text-display-lg font-bold leading-[1.25] lg:mx-0" : "mx-auto mt-4 sm:mt-6 max-w-[920px] text-hero font-semibold leading-[1.15] tracking-[-0.035em]"}
          style={demo ? { ...balance, fontFamily: "var(--font-noto-sans-thai), 'Noto Sans Thai', sans-serif" } : balance}>
          <span className="whitespace-nowrap">ออกแบบเว็บไซต์</span>{" "}
          <span className="whitespace-nowrap">นักลงทุนสัมพันธ์</span>{" "}
          <span className="whitespace-nowrap">{!demo && <IrisHeroBuddy />}<span className="ir-grad-text px-[0.02em] py-[0.15em]">ให้ตรงใจองค์กรคุณ</span></span>
        </h1>
        <p className={`mx-auto mt-3 sm:mt-5 max-w-[38rem] text-lead sm:text-title leading-relaxed text-ir-t2 ${demo ? "lg:mx-0" : ""}`} style={balance}>
          ตอบคำถาม {FLOW_STEPS.length} ขั้นจากภาพ ไม่ต้องรู้เรื่องดีไซน์ ทีม IR Plus นำไปออกแบบ และติดต่อกลับภายใน {CONTACT_DAYS}
        </p>

        <div id="hero-cta" className={`mx-auto mt-5 sm:mt-8 max-w-[34rem] text-left ${demo ? "lg:mx-0" : ""}`}>
          {flow.inProgress ? <ResumeCard flow={flow} /> : <StartForm value={company} onChange={setCompany} onStart={flow.startWith} />}
        </div>

        <ul className={`mt-4 sm:mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-body text-ir-t2 ${demo ? "lg:justify-start" : ""}`}>
          {REASSURE.map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <IconCheck width={20} height={20} className="text-ir-accent-text" />
              {t}
            </li>
          ))}
        </ul>
        </div>
        {demo && <DemoPanel />}

      </section>

      {/* back-to-top on every page (19 Nov 2026), whichever homepage mode */}
      <BackToTop />
      {heroOnly ? (
        FULL_HOME_ENABLED && <ModeSwitch mode="hero" />
      ) : (<>
      {/* ── The deliverable, revealed on scroll: centred and large, away from the CTA ── */}
      <section id="example" className="relative mx-auto max-w-[1320px] scroll-mt-20 px-5 sm:px-8 pt-16 sm:pt-20">
        <div className="sc-reveal text-center">
          <h2 className="mx-auto max-w-[24ch] text-display font-semibold leading-[1.18] tracking-[-0.03em]" style={balance}>
            <span className="whitespace-nowrap">ตัวอย่าง</span><span className="ir-grad-text whitespace-nowrap px-[0.02em] py-[0.15em]">สิ่งที่คุณจะได้</span>
          </h2>
          <p className="mx-auto mt-3 max-w-[40rem] text-lead leading-relaxed text-ir-t2" style={balance}>
            ภาพรวมแนวทางการออกแบบที่สรุปจากคำตอบของคุณ: แนวทาง สี ตัวอักษร ภาพ และโครงหน้าหลัก
            {shown.trim() && <> · แสดงด้วยชื่อ <span className="font-semibold text-ir-t1">{shown.trim()}</span></>}
          </p>
        </div>
        <div className="sc-stage mt-10">
          <div className="sc-show"><Moodboard company={shown} /></div>
        </div>
      </section>

      {/* ── Each step, previewed ── */}
      <section id="steps" className="relative mx-auto max-w-[1320px] scroll-mt-20 px-5 sm:px-8 pt-20 sm:pt-24">
        <div className="sc-reveal text-center">
          <h2 className="mx-auto max-w-[24ch] text-display font-semibold leading-[1.18] tracking-[-0.03em]" style={balance}>
            <span className="whitespace-nowrap">{FLOW_STEPS.length} ขั้นตอน</span>{" "}<span className="ir-grad-text whitespace-nowrap px-[0.02em] py-[0.15em]">แต่ละขั้นทำอะไร</span>
          </h2>
          <p className="mt-3 text-body text-ir-t2">หน้าตาจริงของแต่ละขั้น ชื่อตรงกับแถบด้านบนตอนกรอก</p>
        </div>
        <div className="mt-10"><StepGallery /></div>
      </section>

      {/* ── What the team receives — each answer becomes a heading of the Requirement ── */}
      {SHOW_BRIEF && (
        <section id="brief" className="relative mx-auto max-w-[1320px] scroll-mt-20 px-5 sm:px-8 pt-16 sm:pt-20">
          <div className="sc-reveal text-center">
            <h2 className="mx-auto max-w-[22ch] text-display font-semibold leading-[1.18] tracking-[-0.03em]" style={balance}>
              <span className="whitespace-nowrap">ทุกคำตอบ</span>{" "}<span className="ir-grad-text whitespace-nowrap px-[0.02em] py-[0.15em]">กลายเป็นโจทย์</span>{" "}<span className="whitespace-nowrap">ให้นักออกแบบ</span>
            </h2>
            <p className="mx-auto mt-3 max-w-[40rem] text-lead leading-relaxed text-ir-t2" style={balance}>
              ทีม IR Plus ได้รับสรุปความต้องการที่บอกว่าเว็บไซต์ของคุณคุยกับใคร ต้องทำอะไรได้ และควรออกมาแนวไหน พร้อม Moodboard เป็นภาพอ้างอิง
            </p>
          </div>
          <div className="sc-reveal mt-8"><BriefFlow /></div>
        </section>
      )}

      {/* ── More detail, folded — for those who want to read first ── */}
      <section id="faq" className="relative mx-auto max-w-[1320px] scroll-mt-20 px-5 sm:px-8 pt-20 sm:pt-24">
        <div className="sc-reveal text-center">
          <h2 className="mx-auto max-w-[24ch] text-display font-semibold leading-[1.18] tracking-[-0.03em]" style={balance}>
            <span className="whitespace-nowrap">อยากรู้<span className="ir-grad-text px-[0.02em] py-[0.15em]">รายละเอียด</span></span>{" "}<span className="whitespace-nowrap">ก่อนเริ่ม</span>
          </h2>
          <p className="mt-3 text-lead text-ir-t2" style={balance}>คำตอบสั้น ๆ ของคำถามที่ลูกค้าถามบ่อย</p>
        </div>
        {/* One card per question, two columns from lg, so the full width reads as a grid
            rather than one very long accordion. */}
        <div className="sc-reveal mt-10 grid items-start gap-3 lg:grid-cols-2">
          <Fold title="ต้องเตรียมอะไรบ้าง">
            <p className="text-lead text-ir-t2">ไม่ต้องเตรียมเอกสารหรือ Brief แค่รู้ข้อมูลเหล่านี้</p>
            <ul className="mt-3 grid gap-2 pb-5">
              {PREP.map((p) => (
                <li key={p} className="flex items-start gap-2 text-lead text-ir-t1">
                  <IconCheck width={20} height={20} className="mt-0.5 shrink-0 text-ir-accent-text" />{p}
                </li>
              ))}
            </ul>
          </Fold>
          {FAQ.map((f) => (
            <Fold key={f.q} title={f.q}>
              <p className="pb-5 text-lead leading-relaxed text-ir-t2">{f.a}</p>
            </Fold>
          ))}
        </div>
      </section>

      {/* ── Still have a question? Same title DNA as the FAQ; a quiet form below it ── */}
      <section id="contact" className="relative mx-auto max-w-[1320px] scroll-mt-20 px-5 sm:px-8 pt-20 sm:pt-24">
        <div className="sc-reveal text-center">
          <h2 className="mx-auto max-w-[24ch] text-display font-semibold leading-[1.18] tracking-[-0.03em]" style={balance}>
            <span className="whitespace-nowrap">ยังมี<span className="ir-grad-text px-[0.02em] py-[0.15em]">คำถาม?</span></span>
          </h2>
          <p className="mt-3 text-lead text-ir-t2" style={balance}>ฝากเรื่องไว้ ทีม IR Plus ติดต่อกลับโดยเร็ว</p>
        </div>
        <div className="sc-reveal mt-10"><HomeContact /></div>
      </section>

      {/* ── Closing banner — start (or resume) right here, no scrolling back up ── */}
      <section className="relative mx-auto max-w-[1320px] px-5 sm:px-8 pt-16 sm:pt-20 pb-16">
        <div id="final-cta" className="sc-reveal relative overflow-hidden rounded-3xl bg-ir-dark px-6 py-14 sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[-220px] h-[440px] w-[760px] -translate-x-1/2 rounded-full"
            style={{ background: "radial-gradient(closest-side, rgba(215,224,39,0.24), rgba(215,224,39,0) 70%)" }}
          />
          <div className="relative mx-auto max-w-[640px] text-center">
            <h2 className="mt-5 text-display font-semibold leading-[1.2] tracking-[-0.03em] text-white" style={balance}>
              <span className="whitespace-nowrap">พร้อมเริ่มเว็บไซต์ IR</span>{" "}<span className="ir-grad-text-dark whitespace-nowrap px-[0.02em] py-[0.15em]">ใหม่ขององค์กรคุณ</span>
            </h2>
            <p className="mt-4 text-body text-white/75">คำตอบบันทึกอัตโนมัติ ปิดแล้วกลับมาทำต่อจากจุดเดิมได้</p>
            <div className="mx-auto mt-8 max-w-[34rem] text-left">
              {flow.inProgress ? (
                <div className="flex flex-col items-center gap-2">
                  <PrimaryCta onClick={flow.resume} onDark>ทำต่อ · ขั้นที่ {flow.step} {flow.stepName}</PrimaryCta>
                  {flow.company && <p className="text-small text-white/70">{flow.company}</p>}
                </div>
              ) : (
                <StartForm value={company} onChange={setCompany} onStart={flow.startWith} inputId="company-input-bottom" dark />
              )}
            </div>
            <ul className="mt-10 flex flex-wrap items-baseline justify-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-small text-white/70">
              {STATS.map((st) => (
                <li key={st.n} className="inline-flex items-baseline gap-1.5">
                  {st.pre && <span>{st.pre}</span>}
                  <span className="ir-grad-text-dark text-title font-semibold tabular-nums">{st.n}</span>
                  {st.post && <span>{st.post}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-10 text-center text-small text-ir-t3">IR Plus by efin · Website Requirement System</p>
      </section>

      {FULL_HOME_ENABLED && <ModeSwitch mode="full" />}
      <MobileStickyCta flow={flow} company={company} />
      </>)}
    </div>
  );
}

// Switches the homepage between the full page and the hero alone. A quiet pill in the
// bottom-left corner: it's for whoever runs the test, not part of the client's page.
function ModeSwitch({ mode }: { mode: HomeMode }) {
  const opts: { id: HomeMode; label: string }[] = [
    { id: "full", label: "หน้าเต็ม" },
    { id: "hero", label: "Hero อย่างเดียว" },
  ];
  const other = mode === "hero" ? opts[0] : opts[1];
  return (
    <>
    {/* Phones: one small round button (the labelled pill would cover the hero's last line) */}
    <button
      type="button"
      onClick={() => setHomeMode(other.id)}
      aria-label={`รูปแบบหน้าหลัก: สลับเป็น${other.label}`}
      title={`สลับเป็น${other.label}`}
      className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-3 z-30 grid h-10 w-10 place-items-center rounded-full border border-black/10 bg-white/85 text-ir-t2 shadow-e2 backdrop-blur focus-ring sm:hidden print:hidden"
    >
      <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="3" width="16" height="18" rx="2" />
        {mode === "hero" ? <path d="M8 8h8" /> : <path d="M8 8h8M8 12h8M8 16h5" />}
      </svg>
    </button>
    <div role="radiogroup" aria-label="รูปแบบหน้าหลัก" className="fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-3 z-30 hidden rounded-full border border-black/10 bg-white/85 p-1 text-caption font-medium shadow-e2 backdrop-blur sm:flex print:hidden">
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={mode === o.id}
          onClick={() => setHomeMode(o.id)}
          className={`min-h-8 rounded-full px-3 transition-colors focus-ring ${mode === o.id ? "bg-ir-dark text-white" : "text-ir-t2 hover:text-ir-t1"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
    </>
  );
}

// Phones: once the hero's CTA has scrolled away (and until the closing banner's own CTA is
// on screen), the main action stays one thumb-tap away in a bar at the bottom.
function MobileStickyCta({ flow, company }: { flow: ReturnType<typeof useStartFlow>; company: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("hero-cta");
    const end = document.getElementById("final-cta");
    if (!hero || typeof IntersectionObserver === "undefined") return;
    let heroGone = false, endVisible = false;
    const sync = () => setShow(heroGone && !endVisible);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === hero) heroGone = !e.isIntersecting && e.boundingClientRect.top < 0;
        if (e.target === end) endVisible = e.isIntersecting;
      }
      sync();
    });
    io.observe(hero);
    if (end) io.observe(end);
    return () => io.disconnect();
  }, []);
  const label = flow.inProgress ? `ทำต่อ · ขั้นที่ ${flow.step}` : "เริ่มตอบคำถาม";
  return (
    <div
      inert={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.06] bg-ir-bg/90 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3 backdrop-blur-md transition-[translate,opacity] duration-base ease-out md:hidden motion-reduce:transition-none ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
      }`}
    >
      <PrimaryCta block onClick={() => (flow.inProgress ? flow.resume() : flow.startWith(company))}>{label}</PrimaryCta>
    </div>
  );
}

// Appears once the hero is out of view; back to the top in one tap. Smooth unless the
// visitor prefers reduced motion. Hidden copies are inert so they're never tabbed to.
// The flow's first question, asked on the homepage. Enter or ต่อไป starts step 1 with
// the name already filled in.
function StartForm({ value, onChange, onStart, inputId = "company-input", dark }: {
  value: string; onChange: (v: string) => void; onStart: (company: string) => void; inputId?: string; dark?: boolean;
}) {
  // The company name is optional here (step 1 asks for it anyway): nothing stands between
  // a hesitant visitor and the first question.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onStart(value);
  };
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={inputId} className={`block text-body font-semibold ${dark ? "text-white" : "text-ir-t1"}`}>
        ชื่อบริษัทของคุณ <span className={`font-normal ${dark ? "text-white/70" : "text-ir-t3"}`}>(ไม่บังคับ)</span>
      </label>
      <input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="เช่น บริษัท ตัวอย่าง จำกัด (มหาชน)"
        autoComplete="organization"
        className="mt-2 h-[58px] w-full rounded-full border border-black/10 bg-white px-6 text-lead text-ir-t1 shadow-e1 outline-none transition-[border-color,box-shadow] placeholder:text-ir-t3 focus:border-ir-select focus:ring-3 focus:ring-ir-ring/30"
      />
      <div className="mt-3">
        <PrimaryCta type="submit" onDark={dark} block>เริ่มตอบคำถาม</PrimaryCta>
      </div>
      <p className={`mt-2.5 text-center text-body ${dark ? "text-white/75" : "text-ir-t2"}`}>ใช้เวลาประมาณ 15–20 นาที</p>
    </form>
  );
}

// Work in progress: resume where they left off; starting over takes a second tap.
function ResumeCard({ flow }: { flow: ReturnType<typeof useStartFlow> }) {
  const [confirmNew, setConfirmNew] = useState(false);
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-white/85 p-5 shadow-e1 backdrop-blur">
      <p className="text-small text-ir-t3">คุณทำค้างไว้</p>
      <p className="mt-0.5 text-lead font-semibold text-ir-t1">{flow.company || "เว็บไซต์ IR ของคุณ"}</p>
      <div className="mt-3 flex items-center gap-3">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {FLOW_STEPS.map((name, i) => (
            <span key={name} className={`h-1.5 flex-1 rounded-full transition-colors ${i < flow.step ? "ir-grad-fill" : "bg-ir-border"}`} />
          ))}
        </div>
        <span className="shrink-0 text-small text-ir-t2">ขั้นที่ {flow.step}/{FLOW_STEPS.length} · {flow.stepName}</span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <PrimaryCta onClick={flow.resume}>ทำต่อ</PrimaryCta>
        {confirmNew ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-small text-ir-t2">ข้อมูลที่กรอกไว้จะหายไป</span>
            <button type="button" onClick={flow.startNew} className="min-h-11 rounded-full bg-red-600 px-4 text-small font-semibold text-white hover:bg-red-700">ยืนยันเริ่มใหม่</button>
            <button type="button" onClick={() => setConfirmNew(false)} className="min-h-11 rounded-full px-3 text-small font-medium text-ir-t1">ยกเลิก</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmNew(true)} className="min-h-11 px-2 text-small font-medium text-ir-t2 underline underline-offset-4">เริ่มใหม่ตั้งแต่ต้น</button>
        )}
      </div>
    </div>
  );
}

// Black pill with a lime arrow disc (production WRS hero CTA).
function PrimaryCta({ children, onClick, type = "button", onDark, block }: { children: ReactNode; onClick?: () => void; type?: "button" | "submit"; onDark?: boolean; block?: boolean }) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`group inline-flex shrink-0 items-center justify-center gap-3 rounded-full pl-7 pr-2 font-semibold ${block ? "h-[60px] w-full text-lead" : "h-[56px] text-body"} transition-[transform,background-color] duration-fast hover:-translate-y-0.5 focus-ring ${
        onDark ? "ir-grad-fill text-ir-on-accent shadow-glow hover:brightness-105" : "bg-ir-dark text-white shadow-e2 hover:bg-neutral-800"
      }`}
    >
      {children}
      <span className={`grid w-10 h-10 place-items-center rounded-full transition-transform duration-fast group-hover:translate-x-1 ${onDark ? "bg-ir-dark text-ir-accent" : "ir-grad-fill text-ir-on-accent"}`}>
        <IconArrowRight width={24} height={24} />
      </span>
    </button>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-black/[0.06] bg-ir-card px-6 py-1 transition-[border-color,box-shadow] duration-fast open:border-ir-select-soft open:shadow-e2">
      <summary className="-mx-3 flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-md px-3 text-body font-semibold text-ir-t1 transition-colors duration-fast hover:bg-primary-50/60 focus-ring [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="grid w-8 h-8 shrink-0 place-items-center rounded-full bg-ir-muted text-lead text-ir-t2 transition-[rotate,background-color,color] duration-fast group-open:rotate-45 group-open:bg-ir-accent-soft group-open:text-ir-accent-text">+</span>
      </summary>
      {children}
    </details>
  );
}
