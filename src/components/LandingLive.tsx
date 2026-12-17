"use client";

// The homepage as it is on the live site (ir-requirement.intern-studio.com, 17 Dec 2026):
// one framed hero with IRis beside the headline, a start / resume bar and four reassurances.
// Its styles are scoped under .lp in landing-live.css.
import localFont from "next/font/local";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FLOW_STEPS } from "@/lib/data";
import { useStartFlow } from "@/lib/useStartFlow";
import { Bloop } from "@/components/Bloop";
import "./landing-live.css";

const lineSeed = localFont({
  variable: "--font-line-seed",
  src: [
    { path: "../fonts/LINESeedSansTH_W_Rg.woff2", weight: "400" },
    { path: "../fonts/LINESeedSansTH_W_Bd.woff2", weight: "700" },
    { path: "../fonts/LINESeedSansTH_W_XBd.woff2", weight: "800" },
  ],
  display: "swap",
});

const ArrowRight = ({ className }: { className?: string }) => (
  <svg className={className} aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
  </svg>
);

const RotateCcw = () => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />
  </svg>
);

function Mini({ done, total }: { done: number; total: number }) {
  return (
    <div className="mini">
      {Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? "d" : undefined} />)}
    </div>
  );
}

// "เริ่มใหม่" asks once before wiping the saved answers.
function ResetPill({ onReset, children }: { onReset: () => void; children: ReactNode }) {
  const [asking, setAsking] = useState(false);
  return asking ? (
    <span className="reset-q" role="alert">
      ลบคำตอบที่บันทึกไว้?
      <button type="button" className="lk danger" onClick={onReset}>ลบและเริ่มใหม่</button>
      <button type="button" className="lk" onClick={() => setAsking(false)}>ยกเลิก</button>
    </span>
  ) : (
    <button type="button" className="reset-pill" onClick={() => setAsking(true)}>
      <RotateCcw />
      {children}
    </button>
  );
}

function Fact({ children }: { children: ReactNode }) {
  return (
    <span className="fact">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="8" />
        <path d="m4.8 8.2 2.1 2.1 4.3-4.5" />
      </svg>
      {children}
    </span>
  );
}

export function LandingLive() {
  const flow = useStartFlow();
  const total = FLOW_STEPS.length;
  const rootRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [docked, setDocked] = useState(false);

  // Scale the hero down (--fit) when the frame is shorter than its content.
  useEffect(() => {
    const wrap = wrapRef.current;
    const frame = wrap?.parentElement;
    if (!wrap || !frame) return;
    const fit = () => {
      const cs = getComputedStyle(frame);
      const f = Math.min(1, (frame.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / Math.max(1, wrap.offsetHeight));
      wrap.style.setProperty("--fit", f.toFixed(3));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(frame);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // Hero text rises in once the first frame is painted (.on starts the .fx / .ln transitions).
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => rootRef.current?.querySelector("#hero")?.classList.add("on"));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // The navbar docks into a pill once the eyebrow scrolls up under it.
  useEffect(() => {
    const eb = rootRef.current?.querySelector("#hero .ebh");
    if (!eb) return;
    const check = () => {
      const top = eb.getBoundingClientRect().top;
      setDocked((was) => !(window.scrollY <= 0) && (was ? top < 104 : top < 96));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  const start = () => (flow.inProgress ? flow.resume() : flow.startNew());
  const label = flow.inProgress ? "ทำต่อ" : "เริ่มเลย";

  return (
    <div ref={rootRef} className={`lp ${lineSeed.variable}`}>
      <nav className={`navbar nb2${docked ? " docked" : ""}`} aria-label="เมนูหลัก">
        <a className="nb-brand" href="#hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ir-plus.svg" alt="IR Plus" />
          <span className="nb-name" aria-hidden={docked}>
            <b>Website Requirement System</b>
            <small>IR Plus by efin</small>
          </span>
        </a>
        <div className="nb-links invisible" aria-hidden="true" />
        <div className="nb-end">
          <button type="button" className="btn btn-ink btn-sm" onClick={start}>{label}</button>
        </div>
      </nav>
      <header className="hero hero-only" id="hero">
        <div className="frame frame-solo">
          <div className="mesh" aria-hidden="true"><i className="m1" /><i className="m2" /><i className="m3" /><i className="m5" /><i className="m4" /></div>
          <div className="gridlines" />
          <div className="grain" />
          <div ref={wrapRef} className="wrap" style={{ position: "relative" }}>
            <div className="ebh fx">
              <span className="brand-chip">IR PLUS</span>
              <span><b>แนวทางดีไซน์</b> สำหรับเว็บไซต์ IR <span className="nw">บริษัทจดทะเบียน</span></span>
            </div>
            <h1>
              <span className="ln" style={{ "--i": 0 } as React.CSSProperties}><span>เว็บไซต์ IR ที่ใช่</span></span>
              <span className="ln ln-bloop" style={{ "--i": 1 } as React.CSSProperties}>
                <span>
                  เริ่มจาก
                  <span className="hero-bloop">
                    <Bloop magnetic decorative greet="สวัสดี! เริ่มกันเลยไหม" phrases="สวัสดี!|ตอบไม่ยากนะ|ประมาณ 20 นาทีเอง|เลือกจากภาพได้เลย" />
                  </span>
                  <em className="gt">คำตอบของคุณ</em>
                </span>
              </span>
            </h1>
            <p className="lead fx" style={{ "--d": ".45s" } as React.CSSProperties}>
              ตอบคำถาม {total} ขั้นจากภาพ <span className="nowrap">ไม่ต้องรู้เรื่องดีไซน์</span> <span className="nowrap">ทีม IR Plus</span>
              <br className="lead-br" /> <span className="nowrap">นำไปออกแบบ</span> <span className="nowrap">และติดต่อกลับภายใน 3 วันทำการ</span>
            </p>
            <div className="pcta fx" style={{ "--d": ".6s" } as React.CSSProperties}>
              <div className="who">
                {flow.inProgress ? (
                  <>
                    <b>{`ขั้นที่ ${flow.step} จาก ${total} · ${flow.stepName}`}</b>
                    <div className="mini-row">
                      <Mini done={flow.step} total={total} />
                      <ResetPill onReset={flow.startNew}>เริ่มใหม่</ResetPill>
                    </div>
                  </>
                ) : (
                  <>
                    <small>แบบฟอร์ม Requirement · ไม่ต้องสมัครสมาชิก</small>
                    <b>{total} ขั้นตอน · ใช้เวลาประมาณ 20 นาที</b>
                  </>
                )}
              </div>
              <button type="button" className="btn btn-go" onClick={start}>
                {label}
                <ArrowRight className="arrow" />
              </button>
            </div>
            <p className="psub fx" style={{ "--d": ".7s" } as React.CSSProperties}>
              <Fact>ไม่ต้องเตรียมเอกสาร</Fact>
              <Fact>ข้อไหนไม่แน่ใจ ให้ AI และทีมเลือกให้ได้</Fact>
              <Fact>ไม่ต้องสมัครสมาชิก</Fact>
              <Fact>บันทึกอัตโนมัติ</Fact>
            </p>
          </div>
        </div>
      </header>
    </div>
  );
}
