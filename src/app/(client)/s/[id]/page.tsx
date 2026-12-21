"use client";
// The shared summary (21 Dec 2026): what a "แชร์" link opens — the sent summary, read only,
// with no form, popup or buttons. On the live site it would be served for anyone with the
// link; the demo keeps requirements in this browser, so it opens only on the device that sent it.
import { useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { PageLoader } from "@/components/Loader";
import { ProjectOverview } from "@/components/ProjectOverview";

export default function SharedSummaryPage() {
  const params = useParams<{ id: string }>();
  const requirements = useStore((s) => s.requirements);
  // the requirements live in this browser: wait for it before saying "not found"
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  if (!mounted) return <PageLoader title="กำลังเปิดสรุป" />;

  const req = requirements.find((r) => r.id === params.id);
  if (!req) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-title font-semibold text-ir-t1">ไม่พบสรุปนี้</h1>
        <p className="mt-2 text-body leading-relaxed text-ir-t2">
          ลิงก์อาจไม่ถูกต้อง หรือสรุปนี้ยังไม่เปิดให้ดู <span className="whitespace-nowrap">กรุณาสอบถามผู้ที่ส่งลิงก์ให้คุณ</span>
        </p>
        <p className="mt-4 text-small text-ir-t3">เดโม: ลิงก์สรุปเปิดได้เฉพาะเครื่องที่ส่ง Requirement</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[64rem] px-4 pb-16 pt-8 sm:px-6">
      <p className="text-small font-medium text-ir-t3">
        สรุป Requirement เว็บไซต์ IR · <span className="font-mono font-semibold text-ir-t2">{req.id}</span>
      </p>
      <h1 className="mt-1 text-heading font-semibold tracking-tight text-ir-t1">{req.company || "สรุป Requirement"}</h1>
      <div className="mt-5 rounded-2xl bg-ir-dark p-2 shadow-e2 max-sm:-mx-4 max-sm:rounded-none sm:p-2.5">
        <div className="overflow-hidden rounded-lg bg-ir-card">
          <ProjectOverview draft={req} view="doc" />
        </div>
      </div>
    </main>
  );
}
