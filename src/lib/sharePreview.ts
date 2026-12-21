// Reads the preview fields a shared summary link carries (see shareLink.ts). No client code
// here: the /s/[id] metadata and the /api/og picture use it on the server.

export type SharePreview = { company: string; title: string; cover: string; coverEnd: string; line: string; swatches: string[] };

const hex = (v: string | null | undefined, fallback: string) => {
  const h = (v ?? "").replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(h) ? `#${h}` : fallback;
};

/** What the link says, read back (anything missing or malformed falls back to the system's look). */
export function readSharePreview(get: (key: string) => string | null | undefined): SharePreview {
  return {
    company: (get("c") ?? "").slice(0, 80),
    title: (get("t") ?? "").slice(0, 90),
    cover: hex(get("k"), "#FAFBE8"),
    coverEnd: hex(get("e"), "#EEF4C2"),
    line: hex(get("l"), "#6E7800"),
    swatches: (get("s") ?? "").split(",").slice(0, 3).map((h) => hex(h, "")).filter(Boolean),
  };
}
