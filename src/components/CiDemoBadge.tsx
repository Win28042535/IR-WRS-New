"use client";
import { usePathname } from "next/navigation";
// Demo only: picks up ?ci=fail / ?ci=ok on any client page, and while the "couldn't read
// the CI" case is on, shows a small badge bottom left so whoever presents knows.
import { useEffect } from "react";
import { applyCiDemoParam, useCiDemoCase } from "@/lib/ciDemo";

export function CiDemoBadge() {
  useEffect(() => { applyCiDemoParam(); }, []);
  const ciCase = useCiDemoCase();
  // not on the closed page or a shared summary: nothing there depends on the CI case
  const pathname = usePathname();
  if (pathname === "/done" || pathname.startsWith("/s/")) return null;
  if (ciCase !== "pending") return null;
  return (
    <div className="no-print pointer-events-none fixed bottom-[88px] left-3 z-40 rounded-full bg-ir-dark/90 px-3 py-1.5 text-caption font-semibold text-white shadow-e2">
      เดโม: ดึง CI ไม่ได้
    </div>
  );
}
