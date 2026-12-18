"use client";
// ── Demo only: which "ใช้ CI เดิม" outcome the demo shows ─────────────────────────────────
// The demo doesn't read colours / font from the client's website. Since 18 Dec 2026 it
// starts on the "couldn't read" case; the summary's switch, or ?ci=ok, shows the "read"
// case (sample CI, see ciPreview), and ?ci=fail goes back. The choice is kept for
// the tab (sessionStorage), so the whole flow, the PDF / PNG and the sent summary match.
import { useSyncExternalStore } from "react";
import type { CiCase } from "@/lib/ciPreview";

const KEY = "wrs-ci-demo";
const listeners = new Set<() => void>();

function read(): CiCase {
  try {
    return sessionStorage.getItem(KEY) === "found" ? "found" : "pending";
  } catch {
    return "pending";
  }
}

/** Reads ?ci=fail / ?ci=ok from the address once, remembers it for the tab. */
export function applyCiDemoParam() {
  if (typeof window === "undefined") return;
  const v = new URLSearchParams(window.location.search).get("ci");
  if (v !== "fail" && v !== "ok") return;
  try {
    if (v === "ok") sessionStorage.setItem(KEY, "found");
    else sessionStorage.removeItem(KEY);
  } catch { /* private mode: stays on the normal case */ }
  listeners.forEach((l) => l());
}

/** The summary's demo switch (18 Dec 2026): same store as the ?ci= links. */
export function setCiDemoCase(c: CiCase) {
  try {
    if (c === "found") sessionStorage.setItem(KEY, "found");
    else sessionStorage.removeItem(KEY);
  } catch { /* private mode: stays on the normal case */ }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** "pending" (normal link) or "found" (the switch, or ?ci=ok). */
export function useCiDemoCase(): CiCase {
  return useSyncExternalStore(subscribe, read, () => "pending");
}

/** For code outside React (the send handler). */
export function ciDemoCase(): CiCase {
  return typeof window === "undefined" ? "pending" : read();
}
