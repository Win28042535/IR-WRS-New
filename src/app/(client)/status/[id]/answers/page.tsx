"use client";
// "ดูคำตอบของคุณ" (24 Dec 2026): the sent answers, read only, with the live site's notice bar
// and the way back. The live site walks through the eight form steps; the demo shows the
// summary of them on one page.
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { PageLoader } from "@/components/Loader";
import { ProjectOverview } from "@/components/ProjectOverview";
import { SentFrame } from "@/components/SentFrame";
import { sentDate } from "@/lib/sentDates";

export default function SentAnswersPage() {
  const { id } = useParams<{ id: string }>();
  const requirements = useStore((s) => s.requirements);
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  if (!mounted) return <PageLoader title="กำลังเปิดคำตอบ" />;

  const req = requirements.find((r) => r.id === id);
  if (!req) {
    return (
      <SentFrame>
        <div className="px-6 py-24 text-center">
          <h1 className="text-title font-semibold text-ir-t1">ไม่พบ Requirement</h1>
          <Link href="/" className="mt-2 inline-block text-body text-ir-accent-text underline">กลับหน้าหลัก</Link>
        </div>
      </SentFrame>
    );
  }

  const notice = (
    <div role="status" className="no-print mx-5 flex shrink-0 items-start gap-2.5 rounded-lg bg-ir-accent-soft px-4 py-2.5 text-small text-ir-t1 sm:mx-8 sm:items-center lg:mx-10">
      <svg className="mt-0.5 size-4 shrink-0 sm:mt-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
      <p className="min-w-0">
        <span className="font-semibold">ดูได้อย่างเดียว · ส่งแล้ว {sentDate(req)}</span>{" "}
        <span className="inline-block">เลขอ้างอิง <span className="whitespace-nowrap font-mono">{req.id}</span></span>{" "}
        <span className="inline-block">ต้องการแก้ไข ติดต่อทีม IR Plus</span>
      </p>
      <Link href={`/status/${encodeURIComponent(req.id)}`} className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full font-semibold underline-offset-4 hover:underline focus-ring">
        <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>
        <span>กลับ<span className="hidden sm:inline">หน้าส่งเรียบร้อย</span></span>
      </Link>
    </div>
  );

  return (
    <SentFrame notice={notice}>
      <div className="mx-auto w-full max-w-[64rem] px-3 pb-10 pt-5 sm:px-8">
        <h1 className="sr-only">คำตอบของคุณ</h1>
        <div className="rounded-2xl bg-ir-dark p-2 shadow-e2 sm:p-2.5">
          <div className="overflow-hidden rounded-lg bg-ir-card">
            <ProjectOverview draft={req} view="doc" />
          </div>
        </div>
      </div>
    </SentFrame>
  );
}
