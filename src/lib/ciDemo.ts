"use client";
// ── Demo only: which "ใช้ CI เดิม" outcome the demo shows ─────────────────────────────────
// The demo doesn't read colours / font from the client's website. The normal link shows
// the "read" case (sample CI, see ciPreview); a separate link shows the "couldn't read"
// case: https://ir-wrs-new.vercel.app/?ci=fail (back with ?ci=ok). The choice is kept for
// the tab (sessionStorage), so the whole flow, the PDF / PNG and the sent summary match.
import { useSyncExternalStore } from "react";
import type { CiCase } from "@/lib/ciPreview";

const KEY = "wrs-ci-demo";
const listeners = new Set<() => void>();

function read(): CiCase {
  try {
    return sessionStorage.getItem(KEY) === "pending" ? "pending" : "found";
  } catch {
    return "found";
  }
}

/** Reads ?ci=fail / ?ci=ok from the address once, remembers it for the tab. */
export function applyCiDemoParam() {
  if (typeof window === "undefined") return;
  const v = new URLSearchParams(window.location.search).get("ci");
  if (v !== "fail" && v !== "ok") return;
  try {
    if (v === "fail") sessionStorage.setItem(KEY, "pending");
    else sessionStorage.removeItem(KEY);
  } catch { /* private mode: stays on the normal case */ }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** "found" (normal link) or "pending" (the ?ci=fail link). */
export function useCiDemoCase(): CiCase {
  return useSyncExternalStore(subscribe, read, () => "found");
}

/** For code outside React (the send handler). */
export function ciDemoCase(): CiCase {
  return typeof window === "undefined" ? "found" : read();
}
