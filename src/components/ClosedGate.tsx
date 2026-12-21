"use client";
// Once the link is closed (closedSession), any other client page sends to /done and shows
// nothing meanwhile — the form can't be reopened by Back or by typing a path. A refresh
// clears it (in memory only).
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { closedSession } from "@/lib/closedSession";

export function ClosedGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const blocked = !!closedSession() && pathname !== "/done" && !pathname.startsWith("/s/"); // a shared summary link still opens
  useEffect(() => {
    if (blocked) router.replace("/done");
  }, [blocked, router]);
  return blocked ? null : <>{children}</>;
}
