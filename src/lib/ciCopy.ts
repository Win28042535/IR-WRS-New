// ── "Keep the CI" wording, shared by the summary views and the PDF / PNG exports ──────────
// The colours and font are not read from the client's website here, so the summary says
// what the team will do with it (and that it is confirmed later), never that it couldn't
// be fetched (2 Dec 2026).

const site = (s?: string) => s || "เว็บไซต์ปัจจุบันของคุณ";

export const CI_FROM_SITE = {
  colorTitle: "สีจากเว็บไซต์เดิมของคุณ",
  colorBody: (s?: string) => `ทีมจะเก็บค่าสีจาก ${site(s)} ให้ตรงทุกจุด และยืนยันกับคุณอีกครั้งตอนคุยรายละเอียด`,
  fontTitle: "ฟอนต์จากเว็บไซต์เดิมของคุณ",
  fontBody: (s?: string) => `ทีมจะใช้ฟอนต์ชุดเดียวกับ ${site(s)} · มีไฟล์ฟอนต์หรือคู่มือ CI ส่งให้ทีมภายหลังได้`,
  // ── read from the site (ciFound): the real colours / font show, marked as checked later ──
  colorFound: (s?: string) => `สีจากเว็บไซต์ของคุณ (${site(s)}) · ทีมจะตรวจให้ตรงอีกครั้งก่อนเริ่มงาน`,
  fontFound: (s?: string) => `ฟอนต์จากเว็บไซต์ของคุณ (${site(s)}) · ทีมจะตรวจอีกครั้งก่อนเริ่มงาน`,
  fontFoundSource: "จากเว็บไซต์ของคุณ",
  /** step 2, after the keep-CI pick */
  linkPending: (host: string) => `รับลิงก์แล้ว · ทีมจะเก็บสี ฟอนต์ และโลโก้จาก ${host} ให้เอง ไม่ต้องเตรียมไฟล์เพิ่ม`,
  linkFound: (host: string) => `พบสีและฟอนต์จาก ${host} แล้ว · ดูได้ในหน้าสรุป ทีมจะตรวจอีกครั้ง`,
};
