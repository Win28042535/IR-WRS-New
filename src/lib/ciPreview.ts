// ── Preview of the two "keep the CI" outcomes on the summary (2 Dec 2026) ──────────────────
// Reading colours and font from the client's website will work for some sites and not for
// others. Until it exists, the deliver step has a switch ("ดึงข้อมูลได้ / ไม่ได้", shown only
// on "ใช้ CI เดิม") that shows the summary either way with sample data. It only changes
// what is shown (and saved as PDF / PNG): the draft itself is never touched.
import type { CiFound } from "@/lib/types";

export type CiCase = "found" | "pending";

/** sample read result: a red / navy brand with Kanit, far from any Direction's palette */
export const CI_SAMPLE: CiFound = { colors: ["#C8102E", "#1F2A44", "#F7F5F2"], font: "Kanit" };

/** the draft as shown for a case: "found" uses what was read, else the sample */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- drafts are loosely typed in the flow page
export function withCiCase<T extends Record<string, any>>(draft: T, ciCase: CiCase): T {
  return { ...draft, ciFound: ciCase === "found" ? (draft.ciFound ?? CI_SAMPLE) : undefined };
}
