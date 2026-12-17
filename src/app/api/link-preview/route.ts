// Link preview for the reference link cards (steps 2 and 7), as on the live site: reads a
// public page's og:image, icon and title. Only public http(s) hosts; reads at most 256 KB.

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?|\[?f[cd][0-9a-f]{2}:)/i;

function attr(tag: string, name: string): string {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return (m?.[2] ?? m?.[3] ?? "").trim();
}

function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url") ?? "";
  let target: URL;
  try { target = new URL(raw); } catch { return Response.json(null, { status: 400 }); }
  if (!["http:", "https:"].includes(target.protocol) || PRIVATE_HOST.test(target.hostname)) return Response.json(null, { status: 400 });

  try {
    const res = await fetch(target, {
      redirect: "follow",
      signal: AbortSignal.timeout(5000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)", accept: "text/html" },
    });
    if (!res.ok || !res.body || !(res.headers.get("content-type") ?? "").includes("html")) return Response.json(null, { headers: cache });
    // read the head only
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < 256 * 1024) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.length;
      if (new TextDecoder().decode(value).includes("</head>")) break;
    }
    reader.cancel().catch(() => {});
    const html = new TextDecoder().decode(Buffer.concat(chunks));
    const base = res.url || target.href;
    const abs = (u: string) => { try { return u ? new URL(decode(u), base).href : ""; } catch { return ""; } };

    let image = "", icon = "", title = "";
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      const key = (attr(tag, "property") || attr(tag, "name")).toLowerCase();
      if (!image && (key === "og:image" || key === "twitter:image" || key === "og:image:url")) image = abs(attr(tag, "content"));
      if (!title && key === "og:title") title = decode(attr(tag, "content"));
    }
    for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
      const rel = attr(tag, "rel").toLowerCase();
      if (rel.includes("apple-touch-icon")) { icon = abs(attr(tag, "href")); break; }
      if (!icon && rel.split(/\s+/).includes("icon")) icon = abs(attr(tag, "href"));
    }
    if (!title) title = decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() ?? "");
    return Response.json({ image, icon, title }, { headers: cache });
  } catch {
    return Response.json(null, { headers: cache });
  }
}

const cache = { "cache-control": "public, max-age=86400, s-maxage=86400" };
