// The framed page around the two screens after sending (24 Dec 2026, as on the live site):
// the same frame as the form, a header with the logo only, and the content scrolling inside.
import Link from "next/link";
import { reopenSession } from "@/lib/closedSession";

export function SentFrame({ notice, children }: { notice?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="h-dvh overflow-hidden bg-ir-bg p-2.5 text-ir-t1 sm:p-4 print:h-auto print:overflow-visible print:p-0">
      <section className="mx-auto flex h-full max-w-[97.5rem] flex-col overflow-hidden rounded-2xl border border-ir-border bg-ir-card sm:rounded-3xl print:h-auto print:overflow-visible print:border-0">
        <header className="no-print flex h-18 shrink-0 items-center px-5 sm:px-8 lg:px-10">
          <Link href="/" onClick={reopenSession} aria-label="กลับหน้าแรก" className="group flex min-w-0 items-center gap-3 rounded-xl focus-ring">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ir-plus.svg" alt="IR Plus" width={73} height={101} className="h-9 w-auto shrink-0 object-contain sm:h-10" />
            <span className="hidden min-w-0 lg:grid">
              <span className="text-small font-semibold text-ir-t1 transition-colors group-hover:text-ir-accent-text">Website Requirement System</span>
              <span className="text-caption text-ir-t3">IR Plus by efin</span>
            </span>
          </Link>
        </header>
        {notice}
        <div className="scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain print:overflow-visible">{children}</div>
      </section>
    </div>
  );
}
