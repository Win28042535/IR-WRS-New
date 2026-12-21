// A shared summary link (21 Dec 2026). The page itself is the read-only summary (client side,
// from this browser's requirements); here on the server it gets the title and the preview
// picture the link carries, so Facebook / LINE / X / LinkedIn show a card with the summary.
import type { Metadata } from "next";
import { headers } from "next/headers";
import { SharedSummary } from "@/components/SharedSummary";
import { readSharePreview } from "@/lib/sharePreview";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ [key: string]: string | string[] | undefined }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ id }, sp, h] = await Promise.all([params, searchParams, headers()]);
  const one = (k: string) => { const v = sp[k]; return Array.isArray(v) ? v[0] : v; };
  const p = readSharePreview(one);
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const q = new URLSearchParams();
  for (const k of ["c", "t", "k", "e", "l", "s"]) { const v = one(k); if (v) q.set(k, v); }
  const image = `${proto}://${host}/api/og?${q.toString()}`;
  const title = `สรุปแนวทางเว็บไซต์ IR${p.company ? ` · ${p.company}` : ""}`;
  const description = [p.title, `เลขอ้างอิง ${decodeURIComponent(id)}`, "IR Plus · Website Requirement System"].filter(Boolean).join(" · ");
  return {
    title,
    description,
    openGraph: { type: "website", title, description, siteName: "IR Plus", images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function SharedSummaryPage({ params }: Props) {
  const { id } = await params;
  return <SharedSummary id={decodeURIComponent(id)} />;
}
