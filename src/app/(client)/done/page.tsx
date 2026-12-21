"use client";
// The closed page (21 Dec 2026), as on the live site: after "เสร็จสิ้น" the link has been
// used, so this is all it shows. It says only the final state and what can still be done —
// the popup before it already gave the contact time and the file to keep.
// Opened fresh (a refresh, or typed in) there is nothing closed, so it goes back to the start.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { closedSession } from "@/lib/closedSession";

export default function DonePage() {
  const router = useRouter();
  const closed = closedSession();
  useEffect(() => {
    if (!closed) router.replace("/");
  }, [closed, router]);
  if (!closed) return null;

  return (
    <main className="grid min-h-[75dvh] place-items-center bg-ir-bg px-4 py-10">
      <section aria-labelledby="done-title" className="w-full max-w-[560px] rounded-3xl border border-ir-border-soft bg-ir-card px-6 py-8 shadow-e1 sm:px-10 sm:py-10">
        {/* no logo in the card: the site header above already carries it */}
        <span aria-hidden="true" className="grid size-14 place-items-center rounded-2xl bg-ir-accent-soft text-ir-t1">
          <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg>
        </span>
        {closed.company && <p className="mt-6 text-body font-semibold text-ir-t3">{closed.company}</p>}
        <h1 id="done-title" className="mt-1 text-display font-semibold leading-tight tracking-tight text-ir-t1" style={{ textWrap: "balance" }}>
          ส่ง Requirement เรียบร้อยแล้ว
        </h1>
        <p className="mt-3 text-lead leading-relaxed text-ir-t2">
          ลิงก์นี้ส่งได้ครั้งเดียว หากต้องการแก้ไขคำตอบ <span className="whitespace-nowrap">กรุณาติดต่อทีม IR Plus</span> <span className="whitespace-nowrap">เพื่อขอเปิดรอบใหม่</span>
        </p>
        <p className="mt-7 flex flex-wrap items-baseline gap-x-3 rounded-2xl bg-ir-sunken px-5 py-4 text-body">
          <span className="text-ir-t3">เลขอ้างอิง</span>
          <span className="select-all whitespace-nowrap font-mono font-semibold tracking-wide text-ir-t1">{closed.id}</span>
        </p>
      </section>
    </main>
  );
}
