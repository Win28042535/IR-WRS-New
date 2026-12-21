// The preview picture of a shared summary (21 Dec 2026), 1200×630, as Facebook / LINE / X /
// LinkedIn show above a link: the summary's cover band (its colours, the rising line, the
// headline), then the company, three swatches and IR Plus. Everything comes from the link's
// query (see lib/shareLink.ts). Thai needs its own font: IBM Plex Sans Thai, fetched from
// Google Fonts for just the characters drawn.
import { ImageResponse } from "next/og";
import { readSharePreview } from "@/lib/sharePreview";

const PAPER = "#FBFAF6";
const INK = "#171A15";
const MUTED = "#6F6B60";
const LINE_PTS: [number, number][] = [[0, 82], [12, 74], [24, 78], [38, 60], [52, 64], [66, 44], [80, 48], [100, 22]];

async function plexThai(weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@${weight}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const p = readSharePreview((k) => url.searchParams.get(k));
  const title = p.title || "แนวทางเว็บไซต์ IR";
  const label = "สรุปแนวทางเว็บไซต์ IR";
  const brand = "IR Plus · Website Requirement System";
  const text = `${title}${p.company}${label}${brand}`;
  const [semi, regular] = await Promise.all([plexThai(600, text), plexThai(400, text)]);
  const fonts = [
    ...(semi ? [{ name: "Plex Thai", data: semi, weight: 600 as const, style: "normal" as const }] : []),
    ...(regular ? [{ name: "Plex Thai", data: regular, weight: 400 as const, style: "normal" as const }] : []),
  ];
  const W = 1200, BAND = 380;
  const pts = LINE_PTS.map(([x, y]) => `${(560 + (x / 100) * 640).toFixed(0)},${((y / 100) * BAND).toFixed(0)}`).join(" ");
  const big = title.length > 26 ? 60 : 76;

  return new ImageResponse(
    (
      <div style={{ width: W, height: 630, display: "flex", flexDirection: "column", background: PAPER, fontFamily: "Plex Thai", color: INK }}>
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "flex-end", height: BAND, padding: "0 72px 56px", background: `linear-gradient(115deg, ${p.cover} 0%, ${p.cover} 45%, ${p.coverEnd} 100%)` }}>
          <svg width={W} height={BAND} viewBox={`0 0 ${W} ${BAND}`} style={{ position: "absolute", left: 0, top: 0 }}>
            <polyline points={pts} fill="none" stroke={p.line} strokeOpacity={0.55} strokeWidth={4} strokeLinejoin="round" />
          </svg>
          <div style={{ display: "flex", fontSize: 26, color: MUTED }}>{label}</div>
          <div style={{ display: "flex", marginTop: 10, fontSize: big, fontWeight: 600, lineHeight: 1.12, letterSpacing: -1, maxWidth: 1000 }}>{title}</div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between", padding: "0 72px" }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 680 }}>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 600 }}>{p.company || "สรุป Requirement"}</div>
            <div style={{ display: "flex", marginTop: 8, fontSize: 22, color: MUTED }}>{brand}</div>
          </div>
          <div style={{ display: "flex" }}>
            {p.swatches.map((h, i) => (
              <div key={i} style={{ width: 96, height: 96, marginLeft: i ? 14 : 0, borderRadius: 18, background: h, border: "2px solid rgba(0,0,0,0.08)" }} />
            ))}
          </div>
        </div>
      </div>
    ),
    { width: W, height: 630, fonts, headers: { "Cache-Control": "public, max-age=86400, immutable" } },
  );
}
