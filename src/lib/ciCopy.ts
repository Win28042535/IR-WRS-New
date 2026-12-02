// ── "Keep the CI" wording, shared by the summary views and the PDF / PNG exports ──────────
// The colours and font are not read from the client's website here, so the summary says
// what the team will do with it (and that it is confirmed later), never that it couldn't
// be fetched. The neutral palette shown meanwhile is labelled as a draft (2 Dec 2026).

const site = (s?: string) => s || "เว็บไซต์ปัจจุบันของคุณ";

export const CI_FROM_SITE = {
  colorTitle: "สีจากเว็บไซต์เดิมของคุณ",
  colorBody: (s?: string) => `ทีมจะเก็บค่าสีจาก ${site(s)} ให้ตรงทุกจุด และยืนยันกับคุณอีกครั้งตอนคุยรายละเอียด`,
  fontTitle: "ฟอนต์จากเว็บไซต์เดิมของคุณ",
  fontBody: (s?: string) => `ทีมจะใช้ฟอนต์ชุดเดียวกับ ${site(s)} · มีไฟล์ฟอนต์หรือคู่มือ CI ส่งให้ทีมภายหลังได้`,
  /** a small tag on the neutral cover / banner, so the grey reads as intentional */
  draftTag: "ร่างโทนกลาง · ใส่สีจริงเมื่อได้ CI ครบ",
};
