// Thai word units that must not be split across lines (26 Nov 2026).
// Intl.Segmenter (and the browser's own line breaker) split compounds into their parts —
// "ความรับผิดชอบ" → ความ|รับ|ผิดชอบ, "น่าเชื่อถือ" → น่า|เชื่อ|ถือ — so a line could end mid-word.
// thaiUnits() joins the segmenter's words back into the compounds below; callers break lines
// only between units (canvas: line fitting; screen: <wbr> between nowrap spans).

const COMPOUNDS = [
  "ความรับผิดชอบ", "รับผิดชอบ", "น่าเชื่อถือ", "เชื่อถือ", "ความน่าเชื่อถือ", "สิ่งแวดล้อม",
  "ผลการดำเนินงาน", "การดำเนินงาน", "ดำเนินงาน", "ดำเนินธุรกิจ", "ตรวจสอบ", "นักลงทุน",
  "นักลงทุนสัมพันธ์", "ผลประกอบการ", "ประกอบการ", "การเติบโต", "เติบโต", "วิสัยทัศน์",
  "ภาพลักษณ์", "กำกับดูแล", "การกำกับดูแล", "ธรรมาภิบาล", "เทคโนโลยี", "ทันสมัย", "เป็นระบบ",
  "เป็นทางการ", "เข้าถึง", "เข้าใจ", "ครบถ้วน", "ทิศทาง", "ยั่งยืน", "ความยั่งยืน", "โปร่งใส",
  "ความโปร่งใส", "ผู้ถือหุ้น", "หมวดหมู่", "ศักยภาพ", "มาตรฐาน", "ดิจิทัล", "ปรับตัว", "จดจำ",
  "เรื่องราว", "ข้อมูล", "องค์กร", "ธุรกิจ", "สังคม", "การรับรู้", "แบรนด์", "สื่อสาร",
  "พื้นที่ว่าง", "โดดเด่น", "เคลื่อนไหว", "นักวิเคราะห์", "ผู้กำกับดูแล", "สถาบัน", "รายย่อย", "เป้าหมาย", "งบการเงิน", "การเงิน",
  // UI words split on phones (responsive audit, 18 Dec 2026: "หน้า|หลัก", "อย่าง|น้อย", "ส่วน|อื่น")
  "หน้าหลัก", "อย่างน้อย", "ส่วนอื่น", "เพิ่มส่วนอื่น", "เว็บไซต์", "แนวทาง", "แรงบันดาลใจ", "เพิ่มเติม", "ช่องทาง",
  "ติดต่อ", "กลุ่มเป้าหมาย", "ผู้ชม", "ทำความเข้าใจ", "ส่งมอบ", "ค่าแนะนำ", "ลำดับ", "รายการ",
  "สูงสุด", "ต้องการ", "เลือกได้", "จัดให้", "ส่วนใหญ่", "ด้านบน", "ล่วงหน้า", "ความคืบหน้า",
];
const SET = new Set(COMPOUNDS);
const MAX_PARTS = 5;

const words = (s: string): string[] =>
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter("th", { granularity: "word" }).segment(s), (x) => x.segment)
    : [s];

/** The text as units that may not be broken: segmenter words, with known compounds joined. */
export function thaiUnits(s: string): string[] {
  const w = words(s);
  const out: string[] = [];
  for (let i = 0; i < w.length; ) {
    let take = 1;
    for (let k = Math.min(MAX_PARTS, w.length - i); k > 1; k--) {
      if (SET.has(w.slice(i, i + k).join(""))) { take = k; break; }
    }
    out.push(w.slice(i, i + take).join(""));
    i += take;
  }
  // an opening quote or bracket goes with the word after it, a closing one with the word
  // before, so a line never ends on “ or starts with ” (18 Dec 2026)
  const glued: string[] = [];
  let lead = "";
  for (const u of out) {
    if (/^[“‘(\["']+$/.test(u)) { lead += u; continue; }
    if (/^[”’)\]"',.:;!?…]+$/.test(u) && glued.length && !lead) { glued[glued.length - 1] += u; continue; }
    glued.push(lead + u);
    lead = "";
  }
  if (lead) glued.push(lead);
  return glued;
}
