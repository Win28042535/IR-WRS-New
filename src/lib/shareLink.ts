// The shared summary link (21 Dec 2026). Facebook, LINE, X and LinkedIn draw their preview
// card from the page's server-side metadata, but the demo keeps requirements in the browser —
// so the link itself carries the few things the preview needs: company, headline and the
// cover / swatch colours. /s/[id] reads them for its title and /api/og draws the picture.
import { sheetData } from "@/lib/sheetData";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function shareLink(origin: string, source: any, refNo?: string): string {
  const d = sheetData(source);
  const q = new URLSearchParams();
  if (d.company) q.set("c", d.company.slice(0, 80));
  // the cover's own headline rule (moodboardExport): the mapped headline, else the moods
  const title = d.tagline ?? [d.mainMood, ...d.supportMoods].filter(Boolean).join(" · ");
  if (title) q.set("t", title.slice(0, 90));
  q.set("k", d.cover.replace("#", ""));
  q.set("e", d.coverEnd.replace("#", ""));
  q.set("l", d.coverLine.replace("#", ""));
  if (!d.ownPending && d.swatches.length) q.set("s", d.swatches.map((s) => s.hex.replace("#", "")).join(","));
  return `${origin}/s/${encodeURIComponent(refNo ?? "")}?${q.toString()}`;
}
