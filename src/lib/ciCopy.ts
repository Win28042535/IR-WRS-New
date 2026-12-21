// ── "Keep the CI" wording, shared by the summary views and the PDF / PNG exports ──────────
// The colours and font are not read from the client's website here, so the summary says
// what the team will do with it (and that it is confirmed later), never that it couldn't
// be fetched (2 Dec 2026).

const site = (s?: string) => s || "เว็บไซต์ปัจจุบันของคุณ";

export const CI_FROM_SITE = {
  colorTitle: "ใช้สีจากเว็บไซต์เดิม",
  colorBody: (s?: string) => `ทีมจะเก็บค่าสีจาก ${site(s)} ให้ตรงทุกจุด และยืนยันกับคุณอีกครั้งตอนคุยรายละเอียด`,
  fontTitle: "ใช้ฟอนต์จากเว็บไซต์เดิม",
  fontBody: (s?: string) => `ทีมจะใช้ฟอนต์ชุดเดียวกับ ${site(s)} · มีไฟล์ฟอนต์หรือคู่มือ CI ส่งให้ทีมภายหลังได้`,
  // ── read from the site (ciFound): the real colours / font show, marked as checked later ──
  colorFound: (s?: string) => `สีจากเว็บไซต์ของคุณ (${site(s)}) · ทีมจะตรวจให้ตรงอีกครั้งก่อนเริ่มงาน`,
  fontFound: (s?: string) => `ฟอนต์จากเว็บไซต์ของคุณ (${site(s)}) · ทีมจะตรวจอีกครั้งก่อนเริ่มงาน`,
  fontFoundSource: "จากเว็บไซต์ของคุณ",
  /** step 2, after the keep-CI pick */
  linkPending: (host: string) => `รับลิงก์แล้ว · ทีมจะเก็บสี ฟอนต์ และโลโก้จาก ${host} ให้เอง ไม่ต้องเตรียมไฟล์เพิ่ม`,
  linkFound: (host: string) => `พบสีและฟอนต์จาก ${host} แล้ว · ดูได้ในหน้าสรุป ทีมจะตรวจอีกครั้ง`,
  // ── not read yet: one small card at the end of the summary (18 Dec 2026; it stood in place
  // of the สี / ตัวอักษร sections and pushed the real content down) ──
  pendingTitle: (color: boolean, font: boolean) => (color && font ? "สีและฟอนต์จากเว็บไซต์เดิม" : color ? "สีจากเว็บไซต์เดิม" : "ฟอนต์จากเว็บไซต์เดิม"),
  // 21 Dec 2026: no site name in it
  pendingBody: (color: boolean, font: boolean) =>
    `ทีมออกแบบจะตรวจสอบ${color && font ? "สีและฟอนต์" : color ? "สี" : "ฟอนต์"}จากเว็บไซต์เดิมให้ หากมีไฟล์ CI หรือคู่มือแบรนด์ สามารถส่งเพิ่มเติมภายหลังได้`,
};
