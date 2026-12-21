/**
 * แบบประเมินลูกค้า IR Plus Website
 * สร้าง Google Form ลูกค้า 3 ตอน + ฟอร์มภายใน + Google Sheet ที่คำนวณ KPI และเกรดให้อัตโนมัติ
 *
 * วิธีใช้ (ทำครั้งเดียว):
 *   1. เปิด https://script.google.com แล้วกด "โปรเจ็กต์ใหม่"
 *   2. ลบโค้ดเดิม วางไฟล์นี้ทั้งไฟล์ แล้วกดบันทึก
 *   3. เลือกฟังก์ชัน setup ด้านบน แล้วกด "เรียกใช้" (Run) และกดอนุญาตสิทธิ์
 *   4. เปิดโฟลเดอร์ "IR Plus Website · แบบประเมินลูกค้า" ใน Google Drive
 *
 * ตัวเลขทุกตัว (เป้าหมาย น้ำหนัก เกณฑ์เกรด) ตรงกับเอกสาร
 * "แนวทางประเมินผลและ KPI จากลูกค้า IR Plus Website"
 */

const CFG = {
  folderName: 'IR Plus Website · แบบประเมินลูกค้า',
  sheetTitle: 'KPI แบบประเมินลูกค้า IR Plus Website',
  part1Sheet: 'คำตอบตอน1',
  part2Sheet: 'คำตอบตอน2',
  part3Sheet: 'คำตอบตอน3',
  internalSheet: 'คำตอบภายใน',
  internalTab: 'ประเมินภายใน',
  companySheet: 'รายบริษัท',
  kpiSheet: 'KPI',
  linkSheet: 'ส่งลิงก์',
  feedbackSheet: 'ข้อเสนอแนะ',
  rows: 200, // จำนวนบริษัทสูงสุดที่ชีตรายบริษัทรองรับ
  linkRows: 100,
  placeholder: '__COMPANY__',
  // ตรงกับ 8 หน้าในระบบ (FLOW_STEPS ใน src/lib/data.ts)
  stages: ['1 ทำความเข้าใจ', '2 สีและฟอนต์ของแบรนด์', '3 กลุ่มเป้าหมาย', '4 กำหนดเป้าหมาย',
    '5 สำรวจแนวทาง', '6 จัดข้อมูลบนหน้าหลัก', '7 เพิ่มเติมแรงบันดาลใจ', '8 ส่งมอบ', 'ไม่มี ผ่านได้ทุกหน้า'],
  minCompanies: 5, // ต่ำกว่านี้แสดงเป็นผลนำร่อง ไม่ให้เกรด (ทดสอบรอบ 2 มี 3 บริษัท)
  navy: '#1F3A5F',
  input: '#FFF4CC',
  soft: '#EEF3F8',
};

// อ้างอิงช่วงวันที่ที่ใช้คำนวณ (อยู่ในชีต KPI)
// ชีตคำตอบตอนที่ 3A/3B รุ่นก่อน (รวมเป็นตอนที่ 3 ฟอร์มเดียวแล้ว) ใช้ใน mergePart3
const OLD_PART3 = ['คำตอบตอน3A', 'คำตอบตอน3B'];

const START = 'KPI!$B$4';
const END = 'KPI!$B$5';

function setup() {
  const folder = DriveApp.createFolder(CFG.folderName);

  const p1 = buildPart1();
  const p2 = buildPart2();

  const ss = SpreadsheetApp.create(CFG.sheetTitle);
  const ssId = ss.getId();
  ss.getSheets()[0].setName(CFG.kpiSheet);

  // ผูกฟอร์มเข้ากับชีตทีละตัว แล้วเปลี่ยนชื่อชีตคำตอบที่เพิ่งเกิด
  p1.form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId);
  nameNewResponseSheet(ssId, CFG.part1Sheet);
  p2.form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId);
  nameNewResponseSheet(ssId, CFG.part2Sheet);
  addPart2Position(p2.form);

  const book = SpreadsheetApp.openById(ssId);
  const url1 = prefilledUrl(p1.form, p1.company);
  const url2 = prefilledUrl(p2.form, p2.company);

  buildCompanySheet(book);
  buildKpiSheet(book);
  buildFeedbackSheet(book);
  buildLinkSheet(book, p1.form, p2.form, url1, url2);
  arrangeSheets(book);

  [ssId, p1.form.getId(), p2.form.getId()].forEach(id => DriveApp.getFileById(id).moveTo(folder));

  addPart3(book);
  addInternal(SpreadsheetApp.openById(ssId));
  organizeFolders(SpreadsheetApp.openById(ssId));
  addGuide(SpreadsheetApp.openById(ssId));
  addLiveLinks(SpreadsheetApp.openById(ssId));

  Logger.log('โฟลเดอร์: ' + folder.getUrl());
  Logger.log('ชีต KPI: ' + book.getUrl());
  Logger.log('ฟอร์มตอนที่ 1 (ส่งลูกค้า): ' + p1.form.getPublishedUrl());
  Logger.log('ฟอร์มตอนที่ 2 (ส่งลูกค้า): ' + p2.form.getPublishedUrl());
}

/* ---------------- ฟอร์ม ---------------- */

function baseForm(title, description) {
  const f = FormApp.create(title);
  f.setDescription(description);
  f.setConfirmationMessage('ขอบคุณที่สละเวลาตอบแบบประเมิน คำตอบทั้งหมดใช้ภายในทีม IR Plus เท่านั้น');
  f.setShowLinkToRespondAgain(false);
  f.setAllowResponseEdits(false);
  f.setCollectEmail(false);
  return f;
}

function scale(f, title, lo, hi, loLabel, hiLabel, required, help) {
  const item = f.addScaleItem().setTitle(title).setBounds(lo, hi)
    .setLabels(loLabel, hiLabel).setRequired(required);
  if (help) item.setHelpText(help);
  return item;
}

function buildPart1() {
  const f = baseForm('แบบประเมินลูกค้า IR Plus Website · ตอนที่ 1',
    'ขอบคุณที่ใช้ระบบวางแผนเว็บไซต์กับ IR Plus\n' +
    'คำตอบของคุณช่วยให้ทีมปรับปรุงระบบและงานออกแบบให้ดีขึ้น');

  f.addSectionHeaderItem().setTitle(RESPONDENT[0]).setHelpText(RESPONDENT[1]);
  const company = f.addTextItem().setTitle('ชื่อบริษัท').setRequired(true);
  f.addTextItem().setTitle('ชื่อ-นามสกุล');
  f.addTextItem().setTitle('ตำแหน่ง');

  f.addSectionHeaderItem().setTitle('การใช้งานระบบ').setHelpText('ถามถึงระบบที่คุณเพิ่งใช้กรอกความต้องการเว็บไซต์');
  scale(f, '1.1 โดยรวมคุณพอใจกับการใช้ระบบนี้มากแค่ไหน', 1, 5, 'ไม่พอใจมาก', 'พอใจมาก', true);
  scale(f, '1.2 การกรอกความต้องการเว็บไซต์ในระบบนี้ทำได้ง่าย', 1, 7, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  scale(f, '1.3 คุณมั่นใจว่าสิ่งที่เลือกในระบบสะท้อนตัวตนของบริษัทคุณ', 1, 7, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  scale(f, '1.4 คำแนะนำจาก AI ในระบบช่วยให้คุณตัดสินใจได้ง่ายขึ้น', 1, 5, 'ไม่ช่วยเลย', 'ช่วยมาก', false,
    'ถ้าไม่ได้ใช้คำแนะนำจาก AI ข้ามข้อนี้ได้');
  f.addMultipleChoiceItem().setTitle('1.5 หน้าไหนที่คุณลังเลหรือใช้เวลานานที่สุด')
    .setChoiceValues(CFG.stages).setRequired(true);
  f.addParagraphTextItem().setTitle('1.6 อยากบอกอะไรเพิ่มเติมกับทีม (ไม่บังคับ)');

  return { form: f, company: company };
}

// ตอน 2 ช่องตำแหน่งเพิ่มหลังผูกฟอร์มกับชีต คอลัมน์ในชีตจึงต่อท้าย (H) และสูตรเดิม (B, D–G) ไม่เลื่อน
function buildPart2() {
  const f = baseForm('แบบประเมินลูกค้า IR Plus Website · ตอนที่ 2',
    'แบบประเมินนี้ถามหลังคุณได้เห็นดีไซน์รอบแรก');

  f.addSectionHeaderItem().setTitle(RESPONDENT[0]).setHelpText(RESPONDENT[1]);
  const company = f.addTextItem().setTitle('ชื่อบริษัท').setRequired(true);
  f.addTextItem().setTitle('ชื่อ-นามสกุล');

  f.addSectionHeaderItem().setTitle('ดีไซน์รอบแรกที่คุณได้รับ').setHelpText('ดูดีไซน์ได้จากลิงก์ในข้อความที่ทีมส่งให้');
  scale(f, '2.1 ดีไซน์รอบแรกตรงกับสิ่งที่คุณเลือกไว้ในระบบ', 1, 5, 'ไม่ตรงเลย', 'ตรงมาก', true);
  f.addMultipleChoiceItem().setTitle('2.2 คุณต้องอธิบายความต้องการซ้ำกับทีมมากแค่ไหน')
    .setChoiceValues(['ไม่ต้องเลย', 'นิดหน่อย', 'มาก']).setRequired(true);
  scale(f, '2.3 คุณจะแนะนำ IR Plus ให้บริษัทอื่นมากแค่ไหน', 0, 10, 'ไม่แนะนำเลย', 'แนะนำแน่นอน', true);
  f.addParagraphTextItem().setTitle('2.4 อยากให้ทีมปรับปรุงอะไร (ไม่บังคับ)');

  return { form: f, company: company };
}

// เพิ่มช่องตำแหน่งต่อจากชื่อ (เรียกหลังผูกฟอร์มกับชีตแล้ว) ไม่ทำซ้ำถ้ามีอยู่แล้ว
function addPart2Position(form) {
  const items = form.getItems();
  if (items.some(it => it.getTitle() === 'ตำแหน่ง')) return;
  const name = items.find(it => it.getTitle() === 'ชื่อ-นามสกุล' || it.getTitle() === 'ชื่อผู้ตอบ');
  const pos = form.addTextItem().setTitle('ตำแหน่ง');
  if (name) form.moveItem(pos.getIndex(), name.getIndex() + 1);
}

// ลิงก์ที่กรอกชื่อบริษัทไว้ให้แล้ว ชื่อจะตรงกันทั้งสองตอนและนับเป็นบริษัทเดียวกัน
function prefilledUrl(form, companyItem) {
  return form.createResponse()
    .withItemResponse(companyItem.createResponse(CFG.placeholder))
    .toPrefilledUrl();
}

function nameNewResponseSheet(ssId, name) {
  SpreadsheetApp.flush();
  const known = [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet, CFG.internalSheet].concat(OLD_PART3);
  for (let i = 0; i < 10; i++) {
    const sheet = SpreadsheetApp.openById(ssId).getSheets()
      .find(s => s.getFormUrl() && known.indexOf(s.getName()) === -1);
    if (sheet) {
      sheet.setName(name).setFrozenRows(1);
      return;
    }
    Utilities.sleep(1000);
  }
  throw new Error('ไม่พบชีตคำตอบสำหรับ ' + name);
}

/* ---------------- ชีตรายบริษัท ---------------- */

// คอลัมน์ในชีตคำตอบ
// ตอน 1: A เวลา, B บริษัท, C ชื่อ, D ตำแหน่ง, E 1.1, F 1.2, G 1.3, H 1.4, I 1.5, J 1.6
// ตอน 2: A เวลา, B บริษัท, C ชื่อ, D 2.1, E 2.2, F 2.3, G 2.4
// อ้างทั้งคอลัมน์ เพราะ Google Forms แทรกแถวใหม่ทุกครั้งที่มีคำตอบ ช่วงแบบ $B$2:$B จะถูกเลื่อนจนข้อมูลหลุด
// แถวหัวตารางไม่ถูกนับ เพราะทุกสูตรกรองด้วยช่วงวันที่ และหัวตารางไม่ใช่วันที่
function col(sheet, letter) {
  return "'" + sheet + "'!$" + letter + ':$' + letter;
}

function inRange(sheet) {
  const t = col(sheet, 'A');
  return t + ',">="&' + START + ',' + t + ',"<"&(' + END + '+1)';
}

function buildCompanySheet(book) {
  const sh = book.insertSheet(CFG.companySheet);
  const p1 = CFG.part1Sheet, p2 = CFG.part2Sheet;
  sh.getRange(1, 1, 1, 10).setValues([[
    'บริษัท', 'ผู้ตอบตอน 1', '1.1 CSAT (สัดส่วน 4–5)', '1.2 CES (เฉลี่ย)', '1.3 ความมั่นใจ (เฉลี่ย)',
    '1.4 คำแนะนำ (เฉลี่ย)', 'ผู้ตอบตอน 2', '2.1 ดีไซน์ตรง (เฉลี่ย)', '2.2 ไม่ต้องอธิบายซ้ำ (0–100)', '2.3 NPS',
  ]]);

  const names = '{' + col(p1, 'B') + ';' + col(p2, 'B') + '}';
  const times = '{' + col(p1, 'A') + ';' + col(p2, 'A') + '}';
  sh.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER(' + names + ',' + names + '<>"",' +
    times + '>=' + START + ',' + times + '<(' + END + '+1)))),"")');

  const rows = [];
  for (let r = 2; r <= CFG.rows + 1; r++) {
    const a = '$A' + r;
    const c1 = col(p1, 'B') + ',' + a + ',' + inRange(p1);
    const c2 = col(p2, 'B') + ',' + a + ',' + inRange(p2);
    const blank1 = 'OR(' + a + '="",$B' + r + '=0)';
    const blank2 = 'OR(' + a + '="",$G' + r + '=0)';
    rows.push([
      '=IF(' + a + '="","",COUNTIFS(' + c1 + '))',
      '=IF(' + blank1 + ',"",IFERROR(COUNTIFS(' + c1 + ',' + col(p1, 'E') + ',">=4")/COUNTIFS(' + c1 + ',' + col(p1, 'E') + ',"<>"),""))',
      '=IF(' + blank1 + ',"",IFERROR(AVERAGEIFS(' + col(p1, 'F') + ',' + c1 + '),""))',
      '=IF(' + blank1 + ',"",IFERROR(AVERAGEIFS(' + col(p1, 'G') + ',' + c1 + '),""))',
      '=IF(' + blank1 + ',"",IFERROR(AVERAGEIFS(' + col(p1, 'H') + ',' + c1 + '),""))',
      '=IF(' + a + '="","",COUNTIFS(' + c2 + '))',
      '=IF(' + blank2 + ',"",IFERROR(AVERAGEIFS(' + col(p2, 'D') + ',' + c2 + '),""))',
      '=IF(' + blank2 + ',"",IFERROR((COUNTIFS(' + c2 + ',' + col(p2, 'E') + ',"ไม่ต้องเลย")*100+COUNTIFS(' + c2 + ',' +
        col(p2, 'E') + ',"นิดหน่อย")*50)/COUNTIFS(' + c2 + ',' + col(p2, 'E') + ',"<>"),""))',
      '=IF(' + blank2 + ',"",IFERROR((COUNTIFS(' + c2 + ',' + col(p2, 'F') + ',">=9")-COUNTIFS(' + c2 + ',' +
        col(p2, 'F') + ',"<=6"))/COUNTIFS(' + c2 + ',' + col(p2, 'F') + ',"<>")*100,""))',
    ]);
  }
  sh.getRange(2, 2, CFG.rows, 9).setFormulas(rows);

  const last = CFG.rows + 1;
  sh.getRange('C2:C' + last).setNumberFormat('0%');
  sh.getRange('D2:F' + last).setNumberFormat('0.00');
  sh.getRange('H2:H' + last).setNumberFormat('0.00');
  sh.getRange('I2:I' + last).setNumberFormat('0');
  sh.getRange('J2:J' + last).setNumberFormat('+0;-0;0');
  styleHeader(sh.getRange(1, 1, 1, 10));
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 220);
  sh.setColumnWidths(2, 9, 150);
}

/* ---------------- ชีต KPI ---------------- */

// เกรดคิดจากงานของทีมออกแบบและ IR Plus เท่านั้น ไม่รวมงานฝั่ง IT (ระบบ AI)
const LABEL_14 = 'คำแนะนำจาก AI (ไม่คิดคะแนน · ดูเป็นข้อมูล)';
const NOTE_14 = 'ข้อ 1.4 ไม่คิดคะแนน (งานฝั่ง IT) น้ำหนักที่เหลือปรับให้รวมเป็น 100% เอง';

function buildKpiSheet(book) {
  const sh = book.getSheetByName(CFG.kpiSheet);
  const co = "'" + CFG.companySheet + "'!";
  const last = CFG.rows + 1;

  sh.getRange('A1').setValue('KPI จากแบบประเมินลูกค้า IR Plus Website').setFontSize(16).setFontWeight('bold');
  sh.getRange('A2').setValue('คำนวณจากคำตอบลูกค้าเท่านั้น · เฉลี่ยรายบริษัทก่อน แล้วเฉลี่ยรวม · แก้ได้เฉพาะช่องสีเหลือง')
    .setFontColor('#5F6B7A');

  const now = new Date();
  const qStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  const qEnd = new Date(qStart.getFullYear(), qStart.getMonth() + 3, 0);
  sh.getRange('A4:B7').setValues([
    ['วันเริ่ม', qStart],
    ['วันสิ้นสุด', qEnd],
    ['บริษัทที่ตอบตอนที่ 1', ''],
    ['บริษัทที่ตอบตอนที่ 2', ''],
  ]);
  sh.getRange('B4:B5').setNumberFormat('d mmm yyyy').setBackground(CFG.input);
  sh.getRange('B6').setFormula('=COUNTIF(' + co + 'B2:B' + last + ',">0")');
  sh.getRange('B7').setFormula('=COUNTIF(' + co + 'G2:G' + last + ',">0")');
  sh.getRange('A4:A7').setFontWeight('bold');

  sh.getRange('A9:H9').setValues([[
    'ข้อ', 'ตัวชี้วัด', 'ค่าที่ได้', 'เป้าหมาย', 'คะแนน (0–100)', 'น้ำหนัก',
    'คะแนน × น้ำหนัก', 'น้ำหนักที่ใช้จริง (ข้อที่ยังไม่มีคำตอบ = 0)',
  ]]);
  styleHeader(sh.getRange('A9:H9'));

  const metrics = [
    ['1.1', 'ความพอใจ (CSAT สัดส่วนที่ตอบ 4–5)', 'C', 0.8, 0.15],
    ['1.2', 'ความง่าย (CES เฉลี่ยจาก 7)', 'D', 5.5, 0.15],
    ['1.3', 'ความมั่นใจในสิ่งที่เลือก (เฉลี่ยจาก 7)', 'E', 5.5, 0.15],
    // 1.4 คำแนะนำจาก AI เป็นงานฝั่ง IT ไม่คิดคะแนน (น้ำหนัก 0) แสดงไว้ดูเป็นข้อมูล
    ['1.4', LABEL_14, 'F', 4, 0],
    ['2.1', 'ดีไซน์ตรงกับที่เลือก (เฉลี่ยจาก 5)', 'H', 4, 0.20],
    ['2.2', 'ไม่ต้องอธิบายซ้ำ (0–100)', 'I', 70, 0.15],
    ['2.3', 'การแนะนำต่อ (NPS)', 'J', 30, 0.15],
  ];
  metrics.forEach((m, i) => {
    const r = 10 + i;
    sh.getRange(r, 1, 1, 2).setValues([[m[0], m[1]]]);
    sh.getRange(r, 3).setFormula('=IFERROR(AVERAGE(' + co + m[2] + '2:' + m[2] + last + '),"")');
    sh.getRange(r, 4).setValue(m[3]);
    sh.getRange(r, 5).setFormula('=IF(C' + r + '="","",MAX(0,MIN(100,C' + r + '/D' + r + '*100)))');
    sh.getRange(r, 6).setValue(m[4]);
    sh.getRange(r, 7).setFormula('=IF(E' + r + '="",0,E' + r + '*F' + r + ')');
    sh.getRange(r, 8).setFormula('=IF(E' + r + '="",0,F' + r + ')');
  });
  sh.getRange('A17:B17').setValues([['', 'รวมน้ำหนัก']]);
  sh.getRange('F17').setFormula('=SUM(F10:F16)');
  sh.getRange('A17:H17').setFontWeight('bold').setBackground(CFG.soft);

  sh.getRange('C10:D10').setNumberFormat('0%');
  sh.getRange('C11:D14').setNumberFormat('0.00');
  sh.getRange('C15:D15').setNumberFormat('0');
  sh.getRange('C16:D16').setNumberFormat('+0;-0;0');
  sh.getRange('E10:E16').setNumberFormat('0.0');
  sh.getRange('F10:F17').setNumberFormat('0%');
  sh.getRange('G10:H16').setNumberFormat('0.00');
  sh.getRange('D10:D16').setBackground(CFG.input);
  sh.getRange('F10:F16').setBackground(CFG.input);
  sh.getRange('A10:A16').setHorizontalAlignment('center');

  // ผลรวม: ถ้าข้อไหนยังไม่มีคำตอบ น้ำหนักที่เหลือจะถูกปรับให้รวมเป็น 100% เอง
  sh.getRange('A19:C19').setValues([['ผลลัพธ์', 'คะแนน', 'เกรด']]);
  styleHeader(sh.getRange('A19:C19'));
  sh.getRange('A20').setValue('KPI รวม').setFontWeight('bold');
  sh.getRange('B20').setFormula('=IF(SUM(H10:H16)=0,"",SUM(G10:G16)/SUM(H10:H16))');
  sh.getRange('C20').setFormula(gradeFormula('B20'));
  sh.getRange('B20').setNumberFormat('0.00');
  sh.getRange('B20:C20').setFontSize(14).setFontWeight('bold');
  sh.getRange('C20').setHorizontalAlignment('center').setFontWeight('bold');

  sh.getRange('A24:C24').setValues([['คะแนน', 'เกรด', 'ความหมาย']]);
  styleHeader(sh.getRange('A24:C24'));
  sh.getRange('A25:C28').setValues([
    ['85 ขึ้นไป', 'A', 'ลูกค้าได้ผลตามเป้า'],
    ['70–84', 'B', 'ดี มีจุดต้องปรับ'],
    ['55–69', 'C', 'ต่ำกว่าเป้า ต้องมีแผนแก้'],
    ['ต่ำกว่า 55', 'D', 'ต้องทบทวนการออกแบบและระบบใหม่'],
  ]);
  sh.getRange('B25:B28').setHorizontalAlignment('center');
  sh.getRange('A30').setValue('ให้เกรดเมื่อมีบริษัทตอบตอนที่ 1 อย่างน้อย ' + CFG.minCompanies +
    ' บริษัท · ' + NOTE_14).setFontColor('#5F6B7A');

  const grades = sh.getRange('C20');
  const rules = [['A', '#D9EAD3'], ['B', '#DDEBF7'], ['C', '#FFF2CC'], ['D', '#F4CCCC']].map(g =>
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(g[0]).setBackground(g[1]).setRanges([grades]).build());
  sh.setConditionalFormatRules(rules);

  sh.setColumnWidth(1, 160);
  sh.setColumnWidth(2, 280);
  sh.setColumnWidths(3, 8, 110);
  sh.setFrozenRows(0);
}

function gradeFormula(cell, countCell) {
  return '=IF(' + cell + '="","",IF(' + (countCell || '$B$6') + '<' + CFG.minCompanies + ',"ผลนำร่อง "&' + (countCell || '$B$6') + '&" บริษัท · ยังไม่ให้เกรด (ต้องมี ' + CFG.minCompanies +
    ' บริษัท)",IFS(' + cell + '>=85,"A",' + cell + '>=70,"B",' + cell + '>=55,"C",TRUE,"D")))';
}

/* ---------------- ชีตข้อเสนอแนะ (ไม่คิดคะแนน) ---------------- */

function buildFeedbackSheet(book) {
  const sh = book.insertSheet(CFG.feedbackSheet);
  const p1 = CFG.part1Sheet, p2 = CFG.part2Sheet;

  sh.getRange('A1:B1').setValues([['หน้าที่ลูกค้าลังเลหรือใช้เวลานานที่สุด (ข้อ 1.5)', 'จำนวนคำตอบ']]);
  CFG.stages.forEach((s, i) => {
    const r = 2 + i;
    sh.getRange(r, 1).setValue(s);
    sh.getRange(r, 2).setFormula('=COUNTIFS(' + col(p1, 'I') + ',$A' + r + ',' + inRange(p1) + ')');
  });

  sh.getRange('D1:E1').setValues([['บริษัท', 'ความเห็นเพิ่มเติม (ข้อ 1.6)']]);
  sh.getRange('D2').setFormula('=IFERROR(FILTER({' + col(p1, 'B') + ',' + col(p1, 'J') + '},' + col(p1, 'J') + '<>"",' +
    col(p1, 'A') + '>=' + START + ',' + col(p1, 'A') + '<(' + END + '+1)),"ยังไม่มีความเห็น")');

  sh.getRange('G1:H1').setValues([['บริษัท', 'สิ่งที่อยากให้ปรับปรุง (ข้อ 2.4)']]);
  sh.getRange('G2').setFormula('=IFERROR(FILTER({' + col(p2, 'B') + ',' + col(p2, 'G') + '},' + col(p2, 'G') + '<>"",' +
    col(p2, 'A') + '>=' + START + ',' + col(p2, 'A') + '<(' + END + '+1)),"ยังไม่มีความเห็น")');

  [sh.getRange('A1:B1'), sh.getRange('D1:E1'), sh.getRange('G1:H1')].forEach(styleHeader);
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 200);
  sh.setColumnWidth(4, 180);
  sh.setColumnWidth(5, 360);
  sh.setColumnWidth(7, 180);
  sh.setColumnWidth(8, 360);
  sh.getRange('E:E').setWrap(true);
  sh.getRange('H:H').setWrap(true);
}

/* ---------------- ชีตส่งลิงก์ ---------------- */

function buildLinkSheet(book, form1, form2, url1, url2) {
  const sh = book.insertSheet(CFG.linkSheet);
  sh.getRange('A1').setValue('พิมพ์ชื่อบริษัทในคอลัมน์ A แล้วคัดลอกลิงก์ไปส่งลูกค้า ชื่อบริษัทจะกรอกไว้ให้ในฟอร์ม')
    .setFontColor('#5F6B7A');
  sh.getRange('A3:C3').setValues([['บริษัท', 'ลิงก์ตอนที่ 1 (ส่งหลังกดส่งความต้องการ)', 'ลิงก์ตอนที่ 2 (ส่ง 2–3 วันทำการหลังเห็นดีไซน์รอบแรก)']]);
  styleHeader(sh.getRange('A3:C3'));

  const rows = [];
  for (let r = 4; r < 4 + CFG.linkRows; r++) {
    rows.push([
      '=IF($A' + r + '="","",SUBSTITUTE("' + url1 + '","' + CFG.placeholder + '",ENCODEURL(TRIM($A' + r + '))))',
      '=IF($A' + r + '="","",SUBSTITUTE("' + url2 + '","' + CFG.placeholder + '",ENCODEURL(TRIM($A' + r + '))))',
    ]);
  }
  sh.getRange(4, 2, CFG.linkRows, 2).setFormulas(rows);
  sh.getRange(4, 1, CFG.linkRows, 1).setBackground(CFG.input);

  sh.getRange('E3:F3').setValues([['ไฟล์', 'ลิงก์']]);
  styleHeader(sh.getRange('E3:F3'));
  sh.getRange('E4:F7').setValues([
    ['ฟอร์มตอนที่ 1 (สำหรับลูกค้า)', form1.getPublishedUrl()],
    ['ฟอร์มตอนที่ 1 (แก้ไขคำถาม/ธีม)', form1.getEditUrl()],
    ['ฟอร์มตอนที่ 2 (สำหรับลูกค้า)', form2.getPublishedUrl()],
    ['ฟอร์มตอนที่ 2 (แก้ไขคำถาม/ธีม)', form2.getEditUrl()],
  ]);

  sh.setFrozenRows(3);
  sh.setColumnWidth(1, 220);
  sh.setColumnWidths(2, 2, 320);
  sh.setColumnWidth(5, 220);
  sh.setColumnWidth(6, 320);
}

/* ---------------- ทั่วไป ---------------- */

function styleHeader(range) {
  range.setBackground(CFG.navy).setFontColor('#FFFFFF').setFontWeight('bold')
    .setVerticalAlignment('middle').setWrap(true);
}

function arrangeSheets(book) {
  const order = [CFG.kpiSheet, CFG.linkSheet, CFG.feedbackSheet, CFG.companySheet, CFG.part1Sheet, CFG.part2Sheet];
  order.forEach((name, i) => {
    const sh = book.getSheetByName(name);
    book.setActiveSheet(sh);
    book.moveActiveSheet(i + 1);
  });
  book.getSheetByName(CFG.companySheet).setTabColor('#9AA7B5');
  book.getSheetByName(CFG.part1Sheet).setTabColor('#9AA7B5');
  book.getSheetByName(CFG.part2Sheet).setTabColor('#9AA7B5');
  book.getSheetByName(CFG.kpiSheet).setTabColor(CFG.navy);
  book.setActiveSheet(book.getSheetByName(CFG.kpiSheet));
}

/* ---------------- ทดสอบ (ใช้ก่อนส่งลูกค้าจริงเท่านั้น) ---------------- */

// ใส่ ID ของชีต KPI ที่ setup สร้าง (อยู่ใน URL ของชีต) ก่อนรัน testSubmit, testSubmitPart3, testSubmitInternal, mergePart3, rebuildPart3, updateWordingV2, updateWordingV3, rebuildInternal, addGuide, upgradeAddInternal, organizeFolders, deleteTestRows หรือ clearTestData
const TEST_SHEET_ID = '';

function testForms() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  return [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet, CFG.internalSheet].map(n => book.getSheetByName(n)).filter(Boolean)
    .map(sh => FormApp.openByUrl(sh.getFormUrl()));
}

function answer(form, values) {
  const skip = [FormApp.ItemType.SECTION_HEADER, FormApp.ItemType.PAGE_BREAK];
  const items = form.getItems().filter(i => skip.indexOf(i.getType()) === -1);
  let r = form.createResponse();
  values.forEach((v, i) => {
    if (v === null || v === '') return;
    const it = items[i];
    switch (it.getType()) {
      case FormApp.ItemType.TEXT: r = r.withItemResponse(it.asTextItem().createResponse(v)); break;
      case FormApp.ItemType.PARAGRAPH_TEXT: r = r.withItemResponse(it.asParagraphTextItem().createResponse(v)); break;
      case FormApp.ItemType.SCALE: r = r.withItemResponse(it.asScaleItem().createResponse(v)); break;
      case FormApp.ItemType.MULTIPLE_CHOICE: r = r.withItemResponse(it.asMultipleChoiceItem().createResponse(v)); break;
      case FormApp.ItemType.GRID: r = r.withItemResponse(it.asGridItem().createResponse(v)); break;
    }
  });
  r.submit();
}

// ส่งคำตอบทดสอบ 5 บริษัท (ชื่อขึ้นต้นด้วย "ทดสอบ")
function testSubmit() {
  const [f1, f2] = testForms();
  const s = CFG.stages;
  [
    ['ทดสอบ A', 'ผู้ทดสอบ 1', 'IR Manager', 5, 6, 6, 4, s[1], 'ทดสอบความเห็น'],
    ['ทดสอบ A', 'ผู้ทดสอบ 2', 'CFO', 3, 4, 5, null, s[4], ''],
    ['ทดสอบ B', 'ผู้ทดสอบ 3', 'IR Manager', 4, 5, 6, 3, s[8], ''],
    ['ทดสอบ C', 'ผู้ทดสอบ 4', 'Marketing', 5, 6, 7, 5, s[5], ''],
    ['ทดสอบ D', 'ผู้ทดสอบ 5', 'CEO', 4, 5, 5, null, s[1], ''],
    ['ทดสอบ E', 'ผู้ทดสอบ 6', 'IR Manager', 2, 3, 4, 2, s[5], ''],
  ].forEach(v => answer(f1, v));
  [
    ['ทดสอบ A', 'ผู้ทดสอบ 1', 'IR Manager', 4, 'ไม่ต้องเลย', 9, 'ทดสอบข้อเสนอแนะ'],
    ['ทดสอบ B', 'ผู้ทดสอบ 3', 'IR Manager', 5, 'นิดหน่อย', 10, ''],
    ['ทดสอบ C', 'ผู้ทดสอบ 4', 'Marketing', 4, 'ไม่ต้องเลย', 8, ''],
    ['ทดสอบ D', 'ผู้ทดสอบ 5', 'CEO', 3, 'มาก', 6, ''],
    ['ทดสอบ E', 'ผู้ทดสอบ 6', 'IR Manager', 4, 'นิดหน่อย', 7, ''],
  ].forEach(v => answer(f2, v));
}

// สร้างชีตรายบริษัท ข้อเสนอแนะ และสูตรในชีต KPI ใหม่ (ใช้กับชีตที่สร้างจากสคริปต์รุ่นก่อนแก้ col)
// ช่วงวันที่ เป้าหมาย และน้ำหนักในชีต KPI จะกลับเป็นค่าเริ่มต้น
function rebuildCalcSheets() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  [CFG.companySheet, CFG.feedbackSheet].forEach(n => {
    const sh = book.getSheetByName(n);
    if (sh) book.deleteSheet(sh);
  });
  buildCompanySheet(book);
  buildKpiSheet(book);
  buildFeedbackSheet(book);
  arrangeSheets(book);
}

// ลบคำตอบทั้งหมดในฟอร์มและแถวคำตอบในชีต ใช้หลังทดสอบเสร็จ ก่อนส่งลูกค้าจริง
function clearTestData() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  testForms().forEach(f => f.deleteAllResponses());
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet, CFG.internalSheet].forEach(n => {
    const sh = book.getSheetByName(n);
    if (sh && sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
  });
  book.getSheetByName(CFG.linkSheet).getRange('A4:A' + (3 + CFG.linkRows)).clearContent();
}

/* ---------------- ตอนที่ 3: Art Director (ส่งครั้งเดียวหลังเว็บขึ้นจริง) ---------------- */

const TIMING = ['ตรงเวลา', 'ช้าเล็กน้อย', 'ช้ามาก'];
const WITHIN = ['ไม่เกินที่ตกลง', 'เกินที่ตกลง'];
// หัวข้อหน้าแรกของฟอร์มลูกค้าทุกตอน
const RESPONDENT = ['ผู้ตอบแบบประเมิน', 'กรอกชื่อและตำแหน่งของคุณ ชื่อบริษัทกรอกไว้ให้แล้ว'];
const LIVE = ['เปิดใช้งานแล้ว', 'ยังไม่เปิด (งานจบที่แนวทางการออกแบบหรือเว็บเดโม)'];
const ROUNDS = ['อยู่ในจำนวนที่ตกลงไว้', 'เกินจำนวนที่ตกลงไว้', 'ไม่แน่ใจ']; // "ไม่แน่ใจ" ไม่นับในคะแนน
const DEMO_HEADER = 'ลิงก์เว็บเดโมหรือไฟล์นำเสนอ (ทีมวางเอง)';

// ตอน 3: A เวลา, B บริษัท, C ชื่อ-นามสกุล, D ตำแหน่ง,
// ส่วนที่ 1 แนวทางการออกแบบ: E 3.1, F 3.2, G 3.3, H 3.4
// I สถานะเว็บ (เปิดใช้งานแล้ว / ยังไม่เปิด ถ้ายังไม่เปิด ฟอร์มข้ามส่วนที่ 2)
// ส่วนที่ 2 เว็บไซต์ที่เปิดใช้งานแล้ว: J 3.5, K 3.6, L 3.7, M 3.8
// ส่วนที่ 3 การทำงานร่วมกับทีม: N 3.9, O 3.10, P 3.11, Q 3.12 (ข้อเสนอแนะ)
function buildPart3() {
  const f = baseForm('แบบประเมินลูกค้า IR Plus Website · ตอนที่ 3 ประเมินงานออกแบบ',
    'ขอบคุณที่ทำเว็บไซต์กับ IR Plus\n' +
    'แบบประเมินนี้มี 3 ส่วน ส่วนที่ 1 ถามถึงตอนที่ทีมนำเสนอแนวทางการออกแบบ ' +
    'ส่วนที่ 2 ถามถึงเว็บไซต์ที่เปิดใช้งานแล้ว และส่วนที่ 3 ถามถึงการทำงานร่วมกับทีม\n' +
    'คำตอบใช้ประเมินและพัฒนาทีมออกแบบ');
  f.addSectionHeaderItem().setTitle(RESPONDENT[0]).setHelpText(RESPONDENT[1]);
  const company = f.addTextItem().setTitle('ชื่อบริษัท').setRequired(true);
  f.addTextItem().setTitle('ชื่อ-นามสกุล');
  f.addTextItem().setTitle('ตำแหน่ง');

  f.addPageBreakItem().setTitle('ส่วนที่ 1 · ตอนที่ทีมนำเสนอแนวทางการออกแบบ')
    .setHelpText('ย้อนนึกถึงตอนที่ทีมนำเสนอแนวทางการออกแบบ ก่อนเริ่มทำเว็บจริง ' +
      'ดูเว็บเดโมหรือไฟล์นำเสนอได้จากลิงก์ในข้อความที่ทีมส่งให้');
  scale(f, '3.1 แนวทางการออกแบบสะท้อนตัวตนของบริษัทคุณ', 1, 7, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  scale(f, '3.2 แนวทางการออกแบบดูน่าเชื่อถือ ได้มาตรฐานของบริษัทจดทะเบียน', 1, 5, 'ไม่น่าเชื่อถือ', 'น่าเชื่อถือมาก', true);
  scale(f, '3.3 ทีมเข้าใจโจทย์และสิ่งที่คุณต้องการ', 1, 5, 'ไม่เข้าใจเลย', 'เข้าใจมาก', true);
  scale(f, '3.4 การนำเสนอและคำแนะนำของทีม ช่วยให้คุณตัดสินใจได้ง่ายขึ้น', 1, 5, 'ไม่ช่วยเลย', 'ช่วยมาก', true);
  const live = f.addMultipleChoiceItem().setTitle('ตอนนี้เว็บไซต์ของคุณเปิดใช้งานแล้วหรือยัง').setRequired(true)
    .setHelpText('ถ้ายังไม่เปิด ฟอร์มจะข้ามส่วนที่ 2 ไปส่วนที่ 3 ให้เอง');

  const page2 = f.addPageBreakItem().setTitle('ส่วนที่ 2 · เว็บไซต์ที่เปิดใช้งานแล้ว')
    .setHelpText('ประเมินจากเว็บไซต์ที่เปิดใช้งานแล้ว');
  scale(f, '3.5 เว็บไซต์ที่ออกมาจริง ตรงกับแนวทางการออกแบบที่คุณเลือกไว้', 1, 5, 'ไม่ตรงเลย', 'ตรงมาก', true);
  scale(f, '3.6 เว็บไซต์ใช้งานบนมือถือได้สะดวก', 1, 5, 'ใช้ยากมาก', 'ใช้ง่ายมาก', true);
  scale(f, '3.7 นักลงทุนหาข้อมูลสำคัญได้ง่าย เช่น ราคาหุ้น งบการเงิน เอกสารประชุม', 1, 5, 'ยากมาก', 'ง่ายมาก', true);
  scale(f, '3.8 คุณภูมิใจที่จะให้นักลงทุนเห็นเว็บไซต์นี้มากแค่ไหน', 0, 10, 'ไม่ภูมิใจเลย', 'ภูมิใจมาก', true);

  const page3 = f.addPageBreakItem().setTitle('ส่วนที่ 3 · การทำงานร่วมกับทีม')
    .setHelpText('ตั้งแต่นำเสนอแนวทางการออกแบบจนจบงาน');
  scale(f, '3.9 เมื่อคุณขอแก้ไข ทีมปรับงานให้ตามที่ขอ และงานยังคงแนวคิดหลักไว้', 1, 5, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  f.addMultipleChoiceItem().setTitle('3.10 ทีมส่งงานตามเวลาที่ตกลงกันไว้หรือไม่')
    .setChoiceValues(TIMING).setRequired(true);
  f.addMultipleChoiceItem().setTitle('3.11 จำนวนรอบที่คุณขอแก้ดีไซน์')
    .setChoiceValues(ROUNDS).setRequired(true);
  f.addParagraphTextItem().setTitle('3.12 อยากบอกอะไรเพิ่มเติมกับทีมออกแบบ (ไม่บังคับ)');
  live.setChoices([live.createChoice(LIVE[0], page2), live.createChoice(LIVE[1], page3)]);
  return { form: f, company: company };
}

// สร้างฟอร์มตอนที่ 3 แล้วผูกเข้ากับชีต: รายบริษัทคอลัมน์ K–V, KPI ของ Art Director (แถว 32–53),
// ข้อเสนอแนะ (คอลัมน์ J–T) และลิงก์ในแท็บส่งลิงก์ (คอลัมน์ D, ตารางไฟล์ G–H)
function addPart3(book) {
  const ssId = book.getId();
  const p3 = buildPart3();
  p3.form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId);
  nameNewResponseSheet(ssId, CFG.part3Sheet);
  book = SpreadsheetApp.openById(ssId);
  const url3 = prefilledUrl(p3.form, p3.company);
  const s3 = CFG.part3Sheet;
  const all = [CFG.part1Sheet, CFG.part2Sheet, s3];
  const last = CFG.rows + 1;

  // รายบริษัท
  const co = book.getSheetByName(CFG.companySheet);
  const names = '{' + all.map(n => col(n, 'B')).join(';') + '}';
  const times = '{' + all.map(n => col(n, 'A')).join(';') + '}';
  co.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER(' + names + ',' + names + '<>"",' +
    times + '>=' + START + ',' + times + '<(' + END + '+1)))),"")');
  co.getRange('K1:X' + last).clear();
  co.getRange('K1:V1').setValues([[
    'ผู้ตอบตอน 3', '3.1 ตัวตนบริษัท', '3.2 น่าเชื่อถือ', '3.3 เข้าใจโจทย์', '3.4 นำเสนอและคำแนะนำ',
    '3.5 ตรงแนวทาง', '3.6 มือถือ', '3.7 หาข้อมูลง่าย', '3.8 ความภูมิใจ',
    '3.9 ปรับตาม feedback', '3.10 ตรงเวลา (0–100)', '3.11 ไม่เกินรอบ (%)',
  ]]);
  const rows = [];
  for (let r = 2; r <= last; r++) {
    const a = '$A' + r;
    const c = col(s3, 'B') + ',' + a + ',' + inRange(s3);
    const blank = 'OR(' + a + '="",$K' + r + '=0)';
    const avg = l => '=IF(' + blank + ',"",IFERROR(AVERAGEIFS(' + col(s3, l) + ',' + c + '),""))';
    const cnt = (l, v) => 'COUNTIFS(' + c + ',' + col(s3, l) + ',"' + v + '")';
    rows.push([
      '=IF(' + a + '="","",COUNTIFS(' + c + '))',
      avg('E'), avg('F'), avg('G'), avg('H'),
      avg('J'), avg('K'), avg('L'),
      '=IF(' + blank + ',"",IFERROR((' + cnt('M', '>=9') + '-' + cnt('M', '<=6') + ')/' + cnt('M', '<>') + '*100,""))',
      avg('N'),
      '=IF(' + blank + ',"",IFERROR((' + cnt('O', TIMING[0]) + '*100+' + cnt('O', TIMING[1]) + '*50)/' + cnt('O', '<>') + ',""))',
      '=IF(' + blank + ',"",IFERROR(' + cnt('P', ROUNDS[0]) + '/(' + cnt('P', ROUNDS[0]) + '+' + cnt('P', ROUNDS[1]) + ')*100,""))',
    ]);
  }
  co.getRange(2, 11, CFG.rows, 12).setFormulas(rows);
  co.getRange('K2:K' + last).setNumberFormat('0');
  co.getRange('L2:R' + last).setNumberFormat('0.00');
  co.getRange('S2:S' + last).setNumberFormat('+0;-0;0');
  co.getRange('T2:T' + last).setNumberFormat('0.00');
  co.getRange('U2:V' + last).setNumberFormat('0');
  styleHeader(co.getRange('K1:V1'));
  co.setColumnWidths(11, 12, 140);

  // KPI ของ Art Director
  const k = book.getSheetByName(CFG.kpiSheet);
  const coRef = "'" + CFG.companySheet + "'!";
  k.getRange('A32:J53').clear();
  k.getRange('A32').setValue('ส่วน B · เกรด Art Director (ตอนที่ 3)')
    .setFontSize(14).setFontWeight('bold');
  k.getRange('A33').setValue('บริษัทที่ตอบตอนที่ 3').setFontWeight('bold');
  k.getRange('B33').setFormula('=COUNTIF(' + coRef + 'K2:K' + last + ',">0")');
  k.getRange('A36:H36').setValues([[
    'ข้อ', 'ตัวชี้วัด', 'ค่าที่ได้', 'เป้าหมาย', 'คะแนน (0–100)', 'น้ำหนัก',
    'คะแนน × น้ำหนัก', 'น้ำหนักที่ใช้จริง (ข้อที่ยังไม่มีคำตอบ = 0)',
  ]]);
  styleHeader(k.getRange('A36:H36'));
  const avgFmt = '0.00', intFmt = '0', npsFmt = '+0;-0;0';
  const metrics = [
    ['3.1', 'แนวทางสะท้อนตัวตนบริษัท (เฉลี่ยจาก 7)', 'L', 5.5, 0.15, avgFmt],
    ['3.2', 'ความน่าเชื่อถือ (เฉลี่ยจาก 5)', 'M', 4, 0.10, avgFmt],
    ['3.3', 'เข้าใจโจทย์ (เฉลี่ยจาก 5)', 'N', 4, 0.075, avgFmt],
    ['3.4', 'การนำเสนอและคำแนะนำ (เฉลี่ยจาก 5)', 'O', 4, 0.10, avgFmt],
    ['3.5', 'เว็บจริงตรงแนวทาง (เฉลี่ยจาก 5)', 'P', 4, 0.10, avgFmt],
    ['3.6', 'ใช้งานบนมือถือ (เฉลี่ยจาก 5)', 'Q', 4, 0.075, avgFmt],
    ['3.7', 'นักลงทุนหาข้อมูลง่าย (เฉลี่ยจาก 5)', 'R', 4, 0.075, avgFmt],
    ['3.8', 'ความภูมิใจ (แบบ NPS)', 'S', 30, 0.10, npsFmt],
    ['3.9', 'ปรับตาม feedback (เฉลี่ยจาก 5)', 'T', 4, 0.05, avgFmt],
    ['3.10', 'ตรงเวลาตลอดโปรเจกต์ (0–100)', 'U', 80, 0.075, intFmt],
    ['3.11', 'รอบแก้ไม่เกินที่ตกลง (% ของบริษัท ไม่นับ "ไม่แน่ใจ")', 'V', 80, 0.10, intFmt],
  ];
  k.getRange(37, 1, metrics.length, 1).setNumberFormat('@'); // กัน "3.10" กลายเป็นตัวเลข 3.1
  metrics.forEach((m, i) => {
    const r = 37 + i;
    k.getRange(r, 1, 1, 2).setValues([[m[0], m[1]]]);
    k.getRange(r, 3).setFormula('=IFERROR(AVERAGE(' + coRef + m[2] + '2:' + m[2] + last + '),"")');
    k.getRange(r, 4).setValue(m[3]);
    k.getRange(r, 5).setFormula('=IF(C' + r + '="","",MAX(0,MIN(100,C' + r + '/D' + r + '*100)))');
    k.getRange(r, 6).setValue(m[4]);
    k.getRange(r, 7).setFormula('=IF(E' + r + '="",0,E' + r + '*F' + r + ')');
    k.getRange(r, 8).setFormula('=IF(E' + r + '="",0,F' + r + ')');
    k.getRange(r, 3, 1, 2).setNumberFormat(m[5]);
  });
  const lastM = 36 + metrics.length; // แถว 47 (แถว 48 ว่างไว้)
  k.getRange('B49').setValue('รวมน้ำหนัก');
  k.getRange('F49').setFormula('=SUM(F37:F48)');
  k.getRange('A49:H49').setFontWeight('bold').setBackground(CFG.soft);
  k.getRange('E37:E' + lastM).setNumberFormat('0.0');
  k.getRange('F37:F49').setNumberFormat('0.0%');
  k.getRange('G37:G' + lastM).setNumberFormat('0.00');
  k.getRange('H37:H' + lastM).setNumberFormat('0.0%');
  k.getRange('D37:D' + lastM).setBackground(CFG.input);
  k.getRange('F37:F' + lastM).setBackground(CFG.input);
  k.getRange('A37:A' + lastM).setHorizontalAlignment('center');

  k.getRange('A51:C51').setValues([['ผลลัพธ์', 'คะแนน', 'เกรด']]);
  styleHeader(k.getRange('A51:C51'));
  k.getRange('A52').setValue('Art Director').setFontWeight('bold');
  k.getRange('B52').setFormula('=IF(SUM(H37:H48)=0,"",SUM(G37:G48)/SUM(H37:H48))').setNumberFormat('0.00');
  k.getRange('C52').setFormula(gradeFormula('B52', '$B$33'));
  k.getRange('B52:C52').setFontSize(14).setFontWeight('bold');
  k.getRange('C52').setHorizontalAlignment('center');
  k.getRange('A53').setValue('ข้อ 3.12 ไม่คิดคะแนน ดูในแท็บข้อเสนอแนะ').setFontColor('#5F6B7A');

  const rules = k.getConditionalFormatRules().filter(rule => rule.getRanges().every(g => g.getRow() < 32));
  [['A', '#D9EAD3'], ['B', '#DDEBF7'], ['C', '#FFF2CC'], ['D', '#F4CCCC']].forEach(g => rules.push(
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(g[0]).setBackground(g[1])
      .setRanges([k.getRange('C52')]).build()));
  k.setConditionalFormatRules(rules);
  k.setColumnWidth(9, 110);

  // ข้อเสนอแนะ
  const fb = book.getSheetByName(CFG.feedbackSheet);
  fb.getRange('J1:U' + (CFG.rows + 1)).clear();
  fb.getRange('J1:K1').setValues([['บริษัท', 'ข้อเสนอแนะงานออกแบบ (ข้อ 3.12)']]);
  fb.getRange('J2').setFormula('=IFERROR(FILTER({' + col(s3, 'B') + ',' + col(s3, 'Q') + '},' + col(s3, 'Q') + '<>"",' +
    col(s3, 'A') + '>=' + START + ',' + col(s3, 'A') + '<(' + END + '+1)),"ยังไม่มีความเห็น")');
  const counts = (colLetter, firstCol, title, values) => {
    fb.getRange(1, firstCol, 1, 2).setValues([[title, 'จำนวนคำตอบ']]);
    styleHeader(fb.getRange(1, firstCol, 1, 2));
    values.forEach((v, i) => {
      const r = 2 + i;
      fb.getRange(r, firstCol).setValue(v);
      fb.getRange(r, firstCol + 1).setFormula('=COUNTIFS(' + col(s3, colLetter) + ',' +
        fb.getRange(r, firstCol).getA1Notation() + ',' + inRange(s3) + ')');
    });
  };
  counts('O', 13, 'ได้งานตามเวลา (ข้อ 3.10)', TIMING);
  counts('P', 16, 'รอบแก้เทียบที่ตกลง (ข้อ 3.11)', ROUNDS);
  counts('I', 19, 'เว็บเปิดใช้งานแล้วหรือยัง', LIVE);
  styleHeader(fb.getRange('J1:K1'));
  fb.setColumnWidth(10, 180);
  fb.setColumnWidth(11, 360);
  fb.setColumnWidth(13, 200);
  fb.setColumnWidth(16, 200);
  fb.setColumnWidth(19, 260);
  fb.getRange('K:K').setWrap(true);

  layoutLinks(book, url3);

  // ย้ายฟอร์มเข้าโฟลเดอร์เดียวกับชีต และจัดแท็บ
  const parents = DriveApp.getFileById(ssId).getParents();
  if (parents.hasNext()) DriveApp.getFileById(p3.form.getId()).moveTo(parents.next());
  const sh3 = book.getSheetByName(s3);
  book.setActiveSheet(sh3);
  book.moveActiveSheet(book.getNumSheets());
  sh3.setTabColor('#9AA7B5');
  book.setActiveSheet(k);

  Logger.log('ฟอร์มตอนที่ 3 (ส่งลูกค้า): ' + p3.form.getPublishedUrl());
  Logger.log('ฟอร์มตอนที่ 3 (แก้ไข): ' + p3.form.getEditUrl());
}

// แท็บส่งลิงก์: A บริษัท, B–D ลิงก์ตอนที่ 1–3, E ลิงก์ดีไซน์/เว็บเดโม/ไฟล์นำเสนอ (ทีมวางเอง),
// F–G ข้อความพร้อมส่งตอนที่ 2 และ 3, I–J ตารางไฟล์ · ลิงก์ในคอลัมน์ E เก็บไว้เมื่อจัดใหม่
function layoutLinks(book, url3) {
  const ln = book.getSheetByName(CFG.linkSheet);
  const lastLink = 3 + CFG.linkRows;
  let files = [];
  for (const c of [9, 7, 5]) {
    const found = ln.getRange(4, c, 27, 2).getValues().filter(r => String(r[1]).indexOf('http') === 0);
    if (found.length) { files = found; break; }
  }
  const forms12 = files.filter(r => /ตอนที่ [12] /.test(String(r[0])));
  const internal = files.filter(r => String(r[0]).indexOf('ฟอร์มประเมินภายใน') === 0);
  const part3 = FormApp.openByUrl(book.getSheetByName(CFG.part3Sheet).getFormUrl());
  const demos = ln.getRange('E3').getValue() === DEMO_HEADER ? ln.getRange('E4:E' + lastLink).getValues() : null;
  ln.getRange('D3:K' + lastLink).clear();
  ln.getRange('D3:G3').setValues([['ลิงก์ตอนที่ 3 (ส่ง 3–5 วันทำการหลังจบงาน)', DEMO_HEADER,
    'ข้อความพร้อมส่ง ตอนที่ 2 (คัดลอกไปส่งทาง LINE หรืออีเมล)', 'ข้อความพร้อมส่ง ตอนที่ 3 (คัดลอกไปส่งทาง LINE หรืออีเมล)']]);
  styleHeader(ln.getRange('D3:G3'));
  if (demos) ln.getRange('E4:E' + lastLink).setValues(demos);
  ln.getRange('E4:E' + lastLink).setBackground(CFG.input);
  const rows = [];
  for (let r = 4; r <= lastLink; r++) {
    rows.push([
      '=IF($A' + r + '="","",SUBSTITUTE("' + url3 + '","' + CFG.placeholder + '",ENCODEURL(TRIM($A' + r + '))))',
      '=IF($C' + r + '="","","รบกวนประเมินดีไซน์รอบแรก: "&$C' + r +
        '&IF($E' + r + '="","",CHAR(10)&"ดูดีไซน์รอบแรกได้ที่: "&$E' + r + '))',
      '=IF($D' + r + '="","","รบกวนประเมินงานออกแบบ: "&$D' + r +
        '&IF($E' + r + '="","",CHAR(10)&"ดูงานที่ทีมนำเสนอประกอบได้ที่: "&$E' + r + '))',
    ]);
  }
  ln.getRange(4, 4, CFG.linkRows, 1).setFormulas(rows.map(x => [x[0]]));
  ln.getRange(4, 6, CFG.linkRows, 2).setFormulas(rows.map(x => [x[1], x[2]])).setWrap(true);
  ln.getRange('I3:J3').setValues([['ไฟล์', 'ลิงก์']]);
  styleHeader(ln.getRange('I3:J3'));
  const table = forms12.concat([
    ['ฟอร์มตอนที่ 3 (สำหรับลูกค้า)', part3.getPublishedUrl()],
    ['ฟอร์มตอนที่ 3 (แก้ไขคำถาม/ธีม)', part3.getEditUrl()],
  ], internal);
  ln.getRange(4, 9, table.length, 2).setValues(table);
  ln.setColumnWidth(4, 320);
  ln.setColumnWidth(5, 260);
  ln.setColumnWidths(6, 2, 340);
  ln.setColumnWidth(8, 24);
  ln.setColumnWidth(9, 220);
  ln.setColumnWidth(10, 320);
}

// ใช้กับชีตที่มีฟอร์มตอนที่ 3A/3B: ถอดฟอร์มเดิมออกไปไว้โฟลเดอร์เก็บถาวร แล้วสร้างฟอร์มตอนที่ 3 ฟอร์มเดียวแทน
// หยุดทันทีถ้าฟอร์มเดิมมีคำตอบจริง (ไม่ได้ขึ้นต้นด้วย "ทดสอบ") เพื่อไม่ให้ข้อมูลหาย
function mergePart3() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  if (book.getSheetByName(CFG.part3Sheet)) throw new Error('ชีตนี้มีฟอร์มตอนที่ 3 แล้ว');
  const old = OLD_PART3.map(n => book.getSheetByName(n)).filter(Boolean);
  const forms = old.map(sh => FormApp.openByUrl(sh.getFormUrl()));
  forms.forEach(form => {
    const companyItem = form.getItems(FormApp.ItemType.TEXT)[0];
    const real = form.getResponses().filter(r => {
      const ir = r.getResponseForItem(companyItem);
      return !ir || String(ir.getResponse()).trim().indexOf('ทดสอบ') !== 0;
    });
    if (real.length) throw new Error(form.getTitle() + ' มีคำตอบจริง ' + real.length + ' รายการ ยกเลิกเพื่อไม่ให้ข้อมูลหาย');
  });
  const root = DriveApp.getFileById(book.getId()).getParents().next();
  const archive = subFolder(root, FOLDERS.archive);
  forms.forEach((form, i) => {
    form.removeDestination();
    form.setAcceptingResponses(false);
    DriveApp.getFileById(form.getId()).moveTo(archive);
    book.deleteSheet(old[i]);
  });
  addPart3(SpreadsheetApp.openById(TEST_SHEET_ID));
  organizeFolders(SpreadsheetApp.openById(TEST_SHEET_ID));
}

// สร้างฟอร์มตอนที่ 3 ใหม่ตามคำถามล่าสุด (ฟอร์มเดิมย้ายไปโฟลเดอร์เก็บถาวรและปิดรับคำตอบ)
// หยุดทันทีถ้าฟอร์มเดิมมีคำตอบจริง (ไม่ได้ขึ้นต้นด้วย "ทดสอบ") เพื่อไม่ให้ข้อมูลหาย
function rebuildPart3() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const sh = book.getSheetByName(CFG.part3Sheet);
  if (!sh) throw new Error('ไม่พบชีต ' + CFG.part3Sheet);
  const form = FormApp.openByUrl(sh.getFormUrl());
  const companyItem = form.getItems(FormApp.ItemType.TEXT)[0];
  const real = form.getResponses().filter(r => {
    const ir = r.getResponseForItem(companyItem);
    return !ir || String(ir.getResponse()).trim().indexOf('ทดสอบ') !== 0;
  });
  if (real.length) throw new Error('ฟอร์มตอนที่ 3 มีคำตอบจริง ' + real.length + ' รายการ ยกเลิกเพื่อไม่ให้ข้อมูลหาย');
  const root = DriveApp.getFileById(book.getId()).getParents().next();
  form.removeDestination();
  form.setAcceptingResponses(false);
  DriveApp.getFileById(form.getId()).moveTo(subFolder(root, FOLDERS.archive));
  book.deleteSheet(sh);
  addPart3(SpreadsheetApp.openById(TEST_SHEET_ID));
  organizeFolders(SpreadsheetApp.openById(TEST_SHEET_ID));
  addLiveLinks(SpreadsheetApp.openById(TEST_SHEET_ID));
}

// ส่งคำตอบทดสอบตอนที่ 3 (6 คำตอบ ชื่อขึ้นต้นด้วย "ทดสอบ") บริษัท E งานจบที่แนวทางการออกแบบ ไม่ตอบส่วนที่ 2
function testSubmitPart3() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const f = FormApp.openByUrl(book.getSheetByName(CFG.part3Sheet).getFormUrl());
  [
    ['ทดสอบ A', 'ผู้ทดสอบ 1', 'IR Manager', 6, 4, 5, 4, LIVE[0], 4, 4, 5, 9, 4, 'ตรงเวลา', ROUNDS[0], 'ทดสอบความเห็นตอน 3'],
    ['ทดสอบ A', 'ผู้ทดสอบ 2', 'CFO', 5, 4, 4, 4, LIVE[0], 4, 4, 4, 8, 4, 'ช้าเล็กน้อย', ROUNDS[2], ''],
    ['ทดสอบ B', 'ผู้ทดสอบ 3', 'IR Manager', 7, 5, 5, 5, LIVE[0], 5, 5, 4, 10, 5, 'ตรงเวลา', ROUNDS[0], ''],
    ['ทดสอบ C', 'ผู้ทดสอบ 4', 'Marketing', 5, 3, 4, 3, LIVE[0], 3, 4, 4, 6, 3, 'ช้ามาก', ROUNDS[1], ''],
    ['ทดสอบ D', 'ผู้ทดสอบ 5', 'CEO', 6, 4, 4, 5, LIVE[0], 4, 4, 5, 9, 4, 'ตรงเวลา', ROUNDS[0], ''],
    ['ทดสอบ E', 'ผู้ทดสอบ 6', 'IR Manager', 4, 4, 3, 4, LIVE[1], null, null, null, null, 4, 'ตรงเวลา', ROUNDS[0], ''],
  ].forEach(v => answer(f, v));
}

/* ---------------- ประเมินภายใน (IR Plus, Web Designer, หัวหน้างาน) ---------------- */
// ข้อมูลประกอบ ไม่นับในเกรดทางการ (เกรดทางการมาจากลูกค้าเท่านั้น)

const ROLES = ['IR Plus', 'Web Designer', 'หัวหน้างาน'];
const ON_TIME = ['ก่อนนัด', 'ทันนัด', 'ช้ากว่านัด']; // คะแนน 100 / 80 / 0
const BOUNCE = ['0 ครั้ง', '1–2 ครั้ง', '3 ครั้งขึ้นไป'];
// ตารางตรวจ ผ่าน/ไม่ผ่าน/ไม่เกี่ยวข้อง แบบเดียวกับ H.1/H.2
const I1_ROWS = ['ตรงกับกลุ่มเป้าหมายของลูกค้า', 'ใส่ข้อมูลที่ IR Plus ส่งไปครบ', 'โทนและภาพลักษณ์ตามที่ลูกค้าต้องการ',
  'ไม่ต้องอธิบาย brief ซ้ำ'];
const I2_ROWS = ['ลูกค้าเข้าใจแนวทางได้ทันทีที่เห็น', 'เห็นจุดเด่นที่ต่างจากเว็บเดิมของลูกค้า', 'ใช้นำเสนอได้โดยไม่ต้องแก้ก่อน',
  'ลูกค้าตอบรับหรือไปขั้นต่อไป'];
// Web Designer รับคอนเซปต์ แนวทาง และ wireframe/draft จาก Art Director ไปออกแบบต่อ
// W.1 ข้อ 1 คู่กับ I.1 (ข้อมูลส่งต่อครบ) · W.1 ข้อ 3 คู่กับ H.2 ข้อ 4 (style guide) · W.2 ข้อ 2 คู่กับ H.1 ข้อ 1 (ตรงกับ WRS)
const W1_ROWS = ['brief และคำตอบใน WRS ของลูกค้า', 'คอนเซปต์และเหตุผลของแนวทาง (mood คำสำคัญ เว็บอ้างอิง)',
  'สี ฟอนต์ และ style guide', 'สิ่งที่ลูกค้าเห็นชอบแล้ว กับสิ่งที่ยังเปิดให้ปรับได้',
  'รูป โลโก้ และเนื้อหาที่ต้องใช้ หรือบอกว่าจะได้จากไหน'];
const W2_ROWS = ['มีครบทุกหน้าที่ต้องออกแบบ หรือบอกว่าหน้าไหนใช้โครงเดียวกัน', 'ลำดับส่วนบนหน้าหลักตรงกับที่ลูกค้าเลือกใน WRS',
  'มีแนวทางสำหรับมือถือ', 'ไฟล์จัดเป็นระเบียบ เปิดทำต่อได้ทันที', 'ทำต่อได้จริง ไม่มีลูกเล่นที่ทำไม่ได้หรือหนักเกินไป'];
const HANDOFF_TIME = ['ก่อนกำหนด', 'ตามกำหนด', 'ช้ากว่ากำหนด']; // คะแนน 100 / 80 / 0 เหมือน I.3
const REWORK = ['ไม่ต้อง', 'แก้บางส่วน', 'รื้อใหม่']; // คะแนน 100 / 50 / 0
const CHECKLIST_URL = 'https://docs.google.com/spreadsheets/d/1oNIYwRGCRvEsIYFLmLX3NWo7JMekiU9GbC-qTAM7n0s/edit#gid=1253735978';
// H.1/H.2 ตรวจทีละข้อในฟอร์ม ย่อจากแท็บ Checklist ในชีต Job Description (H.1 = Q1, Q2, Q3, Q4, Q8 · H.2 = U1, U4–U5, U3, U9–U11, U12)
const CHECK = ['ผ่าน', 'ไม่ผ่าน', 'ไม่เกี่ยวข้อง'];
const H1_ROWS = ['ตรงกับ brief และคำตอบใน WRS', 'สีและฟอนต์ตาม CI ของลูกค้า', 'ข้อมูลสำคัญของนักลงทุนเห็นได้ในหน้าจอแรก',
  'จัดวางเป็นระเบียบ สม่ำเสมอทุกหน้า', 'ดูน่าเชื่อถือระดับบริษัทจดทะเบียน'];
const H2_ROWS = ['มีดีไซน์ทั้ง Desktop และมือถือ', 'ตัวอักษรอ่านง่าย สีตัวอักษรกับพื้นหลังตัดกันชัด', 'ปุ่มและลิงก์กดง่ายบนมือถือ',
  'ใช้ส่วนประกอบเดิมซ้ำ และมี style guide ให้ Web Designer', 'หาราคาหุ้น งบการเงิน และติดต่อ IR ได้ภายใน 2 คลิก'];

// คอลัมน์ในชีตคำตอบภายใน: A เวลา, B โปรเจกต์ (ชื่อบริษัทลูกค้า), C ผู้ประเมิน, D บทบาท,
// IR Plus: E–H I.1 (4 ข้อ), I–L I.2 (4 ข้อ), M I.3, N I.4
// Web Designer: O–S W.1 (5 ข้อ), T–X W.2 (5 ข้อ), Y W.3, Z W.4, AA W.5, AB W.6, AC W.7
// หัวหน้างาน: AD–AH H.1 (5 ข้อ), AI–AM H.2 (5 ข้อ), AN H.3, AO H.4, AP H.5, AQ H.6, AR H.7
const checkGrid = (f, title, rows, help) => f.addGridItem().setTitle(title).setRows(rows).setColumns(CHECK).setRequired(true)
  .setHelpText(help || 'ตอบทีละข้อ · เลือก "ไม่เกี่ยวข้อง" ถ้าข้อนั้นไม่มีในงานนี้');
function buildInternalForm() {
  const f = baseForm('แบบประเมินภายใน IR Plus Website · งาน Art Director',
    'สำหรับทีมภายในเท่านั้น ห้ามส่งให้ลูกค้า\nผลใช้ประกอบการพัฒนางาน ไม่นับในเกรดทางการ');
  f.setConfirmationMessage('บันทึกแล้ว ขอบคุณครับ');
  f.addTextItem().setTitle('ชื่อโปรเจกต์ (ชื่อบริษัทลูกค้า)').setRequired(true)
    .setHelpText('เช่น RPC, BTS (ให้สะกดตรงกับที่ส่งให้ลูกค้า)');
  f.addTextItem().setTitle('ชื่อ-นามสกุล').setRequired(true);
  const role = f.addMultipleChoiceItem().setTitle('บทบาทของคุณ').setRequired(true);

  const pIR = f.addPageBreakItem().setTitle('IR Plus');
  checkGrid(f, 'I.1 Art Director ตีโจทย์จาก brief ที่ IR Plus ส่งต่อ ได้แม่นยำและครบถ้วนแค่ไหน', I1_ROWS);
  checkGrid(f, 'I.2 แนวทางการออกแบบหรือเว็บเดโมช่วยปิดการขายหรือโน้มน้าวลูกค้าได้', I2_ROWS);
  f.addMultipleChoiceItem().setTitle('I.3 งานนำเสนอพร้อมเมื่อเทียบกับวันนัดลูกค้า').setChoiceValues(ON_TIME).setRequired(true);
  f.addParagraphTextItem().setTitle('I.4 ความเห็นเพิ่มเติม (ไม่บังคับ)');

  const pWD = f.addPageBreakItem().setTitle('Web Designer').setGoToPage(FormApp.PageNavigationType.SUBMIT)
    .setHelpText('ถามถึงงานที่ Art Director ส่งต่อให้คุณออกแบบต่อ (คอนเซปต์ แนวทาง wireframe หรือ draft)');
  checkGrid(f, 'W.1 สิ่งที่ Art Director ส่งต่อมา ครบพอเริ่มงานได้', W1_ROWS);
  checkGrid(f, 'W.2 wireframe หรือ draft ที่ส่งต่อ ใช้ทำงานต่อได้', W2_ROWS,
    'ตอบทีละข้อ · เลือก "ไม่เกี่ยวข้อง" ถ้างานนี้ไม่มี wireframe หรือ draft');
  f.addMultipleChoiceItem().setTitle('W.3 ได้รับงานส่งต่อเมื่อเทียบกับวันที่ตกลงไว้').setChoiceValues(HANDOFF_TIME).setRequired(true);
  f.addMultipleChoiceItem().setTitle('W.4 ต้องกลับไปถาม Art Director เพิ่มกี่ครั้งก่อนเริ่มงานได้').setChoiceValues(BOUNCE).setRequired(true);
  f.addMultipleChoiceItem().setTitle('W.5 หลังเริ่มทำ ต้องรื้อหรือเปลี่ยนแนวทาง เพราะข้อมูลที่ส่งต่อไม่ชัดไหม')
    .setChoiceValues(REWORK).setRequired(true);
  f.addParagraphTextItem().setTitle('W.6 สิ่งที่ขาด หรืออยากให้ส่งมาด้วยครั้งหน้า (ไม่บังคับ)');
  f.addParagraphTextItem().setTitle('W.7 สิ่งที่ทำได้ดีในงานนี้ (ไม่บังคับ)');

  const pHead = f.addPageBreakItem().setTitle('หัวหน้างาน').setGoToPage(FormApp.PageNavigationType.SUBMIT);
  checkGrid(f, 'H.1 คุณภาพงาน', H1_ROWS, 'ดูงานของโปรเจกต์นี้แล้วตอบทีละข้อ · เลือก "ไม่เกี่ยวข้อง" ถ้าข้อนั้นไม่มีในงานนี้');
  checkGrid(f, 'H.2 มาตรฐาน UX/UI', H2_ROWS, 'เลือก "ไม่เกี่ยวข้อง" ถ้าข้อนั้นไม่มีในงานนี้ เช่น งานที่จบแค่แนวทางการออกแบบ');
  scale(f, 'H.3 บริหารเวลาได้ดีเมื่อมีหลายโปรเจกต์พร้อมกัน', 1, 5, 'ไม่ดีเลย', 'ดีมาก', false, 'ไม่บังคับ');
  scale(f, 'H.4 ตรวจงานของผู้ออกแบบคนอื่นในทีมก่อนส่งลูกค้า', 1, 5, 'ไม่ดีเลย', 'ดีมาก', false,
    'ข้ามได้ถ้างานนี้ไม่มีผู้ออกแบบคนอื่นร่วมทำ');
  scale(f, 'H.5 งานนี้ใช้เป็นผลงาน (portfolio) ของบริษัทได้', 1, 5, 'ไม่ได้เลย', 'ได้แน่นอน', true);
  scale(f, 'H.6 นำแนวคิดและเทรนด์ใหม่มาใช้ในงาน', 1, 5, 'ไม่ทันเลย', 'ทันมาก', false, 'ไม่บังคับ');
  f.addParagraphTextItem().setTitle('H.7 ความเห็นเพิ่มเติม (ไม่บังคับ)');

  const pages = [pIR, pWD, pHead];
  role.setChoices(ROLES.map((r, i) => role.createChoice(r, pages[i])));
  return f;
}

// เพิ่มฟอร์มภายใน แท็บ "ประเมินภายใน" และคะแนนจากภายในในแท็บ KPI (แถว 55–56)
function addInternal(book) {
  const ssId = book.getId();
  const form = buildInternalForm();
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId);
  nameNewResponseSheet(ssId, CFG.internalSheet);
  book = SpreadsheetApp.openById(ssId);
  const R = CFG.internalSheet;
  const d = inRange(R);
  const cnt = (l, v) => 'COUNTIFS(' + col(R, l) + ',"' + v + '",' + d + ')';
  const avg = l => '=IFERROR(AVERAGEIFS(' + col(R, l) + ',' + d + '),"")';
  // ตัวเลือก 3 ระดับ: ข้อแรก 100, ข้อกลาง = mid, ข้อสุดท้าย 0
  const three = (l, opts, mid) => '=IFERROR((' + cnt(l, opts[0]) + '*100+' + cnt(l, opts[1]) + '*' + (mid || 50) + ')/' + cnt(l, '<>') + ',"")';
  // % ผ่านของตารางตรวจ (ไม่นับ "ไม่เกี่ยวข้อง")
  const pass = cols => { const s = v => cols.map(l => cnt(l, v)).join('+'); return '=IFERROR((' + s(CHECK[0]) + ')/(' + s(CHECK[0]) + '+' + s(CHECK[1]) + ')*100,"")'; };

  const sh = book.insertSheet(CFG.internalTab);
  sh.getRange('A1').setValue('ประเมินภายใน: งาน Art Director').setFontSize(16).setFontWeight('bold');
  sh.getRange('A2').setValue('ข้อมูลประกอบ ไม่นับในเกรดทางการ · ใช้ช่วงวันที่เดียวกับแท็บ KPI · แก้ได้เฉพาะช่องสีเหลือง')
    .setFontColor('#5F6B7A');
  sh.getRange('A4:F4').setValues([['บทบาท', 'ข้อ', 'ตัวชี้วัด', 'ค่าที่ได้', 'เป้าหมาย', 'คะแนน (0–100)']]);
  styleHeader(sh.getRange('A4:F4'));
  const avgFmt = '0.00', intFmt = '0';
  const metrics = [
    ['IR Plus', 'I.1', 'ตีโจทย์จาก brief (% ผ่าน จาก 4 ข้อ)', pass(['E', 'F', 'G', 'H']), 80, intFmt],
    ['IR Plus', 'I.2', 'ช่วยปิดการขาย (% ผ่าน จาก 4 ข้อ)', pass(['I', 'J', 'K', 'L']), 80, intFmt],
    ['IR Plus', 'I.3', 'พร้อมก่อนหรือทันนัด (ก่อน 100 · ทัน 80 · ช้า 0)', three('M', ON_TIME, 80), 80, intFmt],
    ['Web Designer', 'W.1', 'สิ่งที่ส่งต่อครบ (% ผ่าน จาก 5 ข้อ)', pass(['O', 'P', 'Q', 'R', 'S']), 80, intFmt],
    ['Web Designer', 'W.2', 'wireframe/draft ใช้ต่อได้ (% ผ่าน จาก 5 ข้อ)', pass(['T', 'U', 'V', 'W', 'X']), 80, intFmt],
    ['Web Designer', 'W.3', 'ได้รับงานตามกำหนด (ก่อน 100 · ตาม 80 · ช้า 0)', three('Y', HANDOFF_TIME, 80), 80, intFmt],
    ['Web Designer', 'W.4', 'ไม่ต้องถามเพิ่ม (0–100)', three('Z', BOUNCE), 80, intFmt],
    ['Web Designer', 'W.5', 'ไม่ต้องรื้องาน (ไม่ต้อง 100 · บางส่วน 50 · รื้อ 0)', three('AA', REWORK), 80, intFmt],
    ['หัวหน้างาน', 'H.1', 'คุณภาพงาน (% ผ่าน จาก 5 ข้อ)', pass(['AD', 'AE', 'AF', 'AG', 'AH']), 80, intFmt],
    ['หัวหน้างาน', 'H.2', 'มาตรฐาน UX/UI (% ผ่าน จาก 5 ข้อ)', pass(['AI', 'AJ', 'AK', 'AL', 'AM']), 80, intFmt],
    ['หัวหน้างาน', 'H.3', 'บริหารเวลา (เฉลี่ยจาก 5)', avg('AN'), 4, avgFmt],
    ['หัวหน้างาน', 'H.4', 'ตรวจงานผู้ออกแบบคนอื่น (เฉลี่ยจาก 5)', avg('AO'), 4, avgFmt],
    ['หัวหน้างาน', 'H.5', 'ใช้เป็น portfolio ได้ (เฉลี่ยจาก 5)', avg('AP'), 4, avgFmt],
    ['หัวหน้างาน', 'H.6', 'ทันเทรนด์ (เฉลี่ยจาก 5)', avg('AQ'), 4, avgFmt],
  ];
  metrics.forEach((m, i) => {
    const r = 5 + i;
    sh.getRange(r, 1, 1, 3).setValues([[m[0], m[1], m[2]]]);
    sh.getRange(r, 4).setFormula(m[3]).setNumberFormat(m[5]);
    sh.getRange(r, 5).setValue(m[4]).setNumberFormat(m[5]).setBackground(CFG.input);
    sh.getRange(r, 6).setFormula('=IF(D' + r + '="","",MAX(0,MIN(100,D' + r + '/E' + r + '*100)))').setNumberFormat('0.0');
  });

  // สรุปตามบทบาท
  sh.getRange('H4:J4').setValues([['บทบาท', 'จำนวนผู้ประเมิน', 'คะแนน (0–100)']]);
  styleHeader(sh.getRange('H4:J4'));
  const roleRows = ['F5:F7', 'F8:F12', 'F13:F18'];
  ROLES.forEach((role, i) => {
    const r = 5 + i;
    sh.getRange(r, 8).setValue(role);
    sh.getRange(r, 9).setFormula('=' + cnt('D', role));
    sh.getRange(r, 10).setFormula('=IFERROR(AVERAGE(' + roleRows[i] + '),"")');
  });
  // คะแนนรวมอยู่ที่ J10 เหมือนเดิม (แท็บ KPI ช่อง B55 อ้างถึง)
  sh.getRange('H10:J10').setValues([['คะแนนจากภายใน', '', '']]);
  sh.getRange('J10').setFormula('=IFERROR(AVERAGE(J5:J7),"")');
  sh.getRange('H10:J10').setFontWeight('bold').setBackground(CFG.soft);
  sh.getRange('J5:J10').setNumberFormat('0.00');
  sh.getRange('J10').setFontSize(14);

  // เรื่องเดียวกันจากหลายบทบาท: ต้นทางกับ Web Designer ที่รับงานต่อ ถ้าต่างกันมากใช้เป็นจุดเริ่มคุยกัน
  sh.getRange('H12').setValue('เรื่องเดียวกันจากหลายบทบาท (0–100)').setFontWeight('bold');
  sh.getRange('H13:K13').setValues([['เรื่อง', 'ต้นทาง', 'Web Designer', 'ต่างกัน']]);
  styleHeader(sh.getRange('H13:K13'));
  const pairs = [
    ['ข้อมูลส่งต่อครบ (IR Plus: I.1 ข้อ 2, 4 · WD: W.1 ข้อ 1)', pass(['F', 'H']), pass(['O'])],
    ['style guide (หัวหน้างาน: H.2 ข้อ 4 · WD: W.1 ข้อ 3)', pass(['AL']), pass(['Q'])],
    ['ตรงกับคำตอบใน WRS (หัวหน้างาน: H.1 ข้อ 1 · WD: W.2 ข้อ 2)', pass(['AD']), pass(['U'])],
    ['ส่งงานตามกำหนด (IR Plus: I.3 · WD: W.3)', three('M', ON_TIME, 80), three('Y', HANDOFF_TIME, 80)],
  ];
  pairs.forEach((p, i) => {
    const r = 14 + i;
    sh.getRange(r, 8).setValue(p[0]);
    sh.getRange(r, 9).setFormula(p[1]);
    sh.getRange(r, 10).setFormula(p[2]);
    sh.getRange(r, 11).setFormula('=IF(OR(I' + r + '="",J' + r + '=""),"",J' + r + '-I' + r + ')');
  });
  sh.getRange('I14:K17').setNumberFormat('0');
  sh.getRange('H14:H17').setWrap(true);
  sh.getRange('H18').setValue('ติดลบมาก = Web Designer ได้รับไม่ครบ ทั้งที่ต้นทางเห็นว่าครบ').setFontColor('#5F6B7A');

  // ความเห็น
  sh.getRange('A23:D23').setValues([['โปรเจกต์', 'ผู้ประเมิน', 'บทบาท', 'ความเห็น']]);
  styleHeader(sh.getRange('A23:D23'));
  const text = 'TRIM(' + ['N', 'AB', 'AC', 'AR'].map(l => col(R, l)).join('&" "&') + ')';
  sh.getRange('A24').setFormula('=IFERROR(FILTER({' + col(R, 'B') + ',' + col(R, 'C') + ',' + col(R, 'D') + ',' + text + '},' +
    'LEN(' + text + ')>0,' + col(R, 'A') + '>=' + START + ',' + col(R, 'A') + '<(' + END + '+1)),"ยังไม่มีความเห็น")');
  sh.getRange('D:D').setWrap(true);
  sh.setColumnWidth(1, 140);
  sh.setColumnWidth(2, 90);
  sh.setColumnWidth(3, 260);
  sh.setColumnWidth(4, 260);
  sh.setColumnWidths(5, 2, 110);
  sh.setColumnWidth(7, 24);
  sh.setColumnWidth(8, 200);
  sh.setColumnWidths(9, 3, 110);

  // คะแนนจากภายในในแท็บ KPI วางใต้เกรด AD
  const k = book.getSheetByName(CFG.kpiSheet);
  k.getRange('A55').setValue('คะแนนจากภายใน').setFontWeight('bold');
  k.getRange('B55').setFormula("='" + CFG.internalTab + "'!J10").setNumberFormat('0.00').setFontWeight('bold');
  k.getRange('C55').setValue('ข้อมูลประกอบ ไม่นับเกรด').setFontColor('#5F6B7A');
  k.getRange('A56').setValue('ถ้าคะแนนจากลูกค้าและจากภายในต่างกันมาก ใช้เป็นจุดเริ่มคุยกัน รายละเอียดอยู่ในแท็บ "ประเมินภายใน"')
    .setFontColor('#5F6B7A');

  // ลิงก์
  const ln = book.getSheetByName(CFG.linkSheet);
  const nextRow = 4 + ln.getRange('I4:I30').getValues().filter(v => v[0] !== '').length;
  ln.getRange(nextRow, 9, 2, 2).setValues([
    ['ฟอร์มประเมินภายใน (สำหรับทีม ห้ามส่งลูกค้า)', form.getPublishedUrl()],
    ['ฟอร์มประเมินภายใน (แก้ไขคำถาม/ธีม)', form.getEditUrl()],
  ]);

  // ย้ายฟอร์มเข้าโฟลเดอร์เดียวกับชีต และจัดแท็บ
  const parents = DriveApp.getFileById(ssId).getParents();
  if (parents.hasNext()) DriveApp.getFileById(form.getId()).moveTo(parents.next());
  book.setActiveSheet(sh);
  book.moveActiveSheet(4);
  sh.setTabColor('#7A5C99');
  const resp = book.getSheetByName(R);
  book.setActiveSheet(resp);
  book.moveActiveSheet(book.getNumSheets());
  resp.setTabColor('#9AA7B5');
  book.setActiveSheet(k);

  Logger.log('ฟอร์มประเมินภายใน (ส่งทีม): ' + form.getPublishedUrl());
  Logger.log('ฟอร์มประเมินภายใน (แก้ไข): ' + form.getEditUrl());
}

// สร้างฟอร์มภายในใหม่ตามคำถามล่าสุด (ฟอร์มเดิมย้ายไปโฟลเดอร์เก็บถาวรและปิดรับคำตอบ ลิงก์จะเปลี่ยน)
// หยุดทันทีถ้าฟอร์มเดิมมีคำตอบจริง (ไม่ได้ขึ้นต้นด้วย "ทดสอบ") เพื่อไม่ให้ข้อมูลหาย
function rebuildInternal() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const sh = book.getSheetByName(CFG.internalSheet);
  if (!sh) throw new Error('ไม่พบชีต ' + CFG.internalSheet);
  const form = FormApp.openByUrl(sh.getFormUrl());
  const nameItem = form.getItems(FormApp.ItemType.TEXT)[0];
  const real = form.getResponses().filter(r => {
    const ir = r.getResponseForItem(nameItem);
    return !ir || String(ir.getResponse()).trim().indexOf('ทดสอบ') !== 0;
  });
  if (real.length) throw new Error('ฟอร์มภายในมีคำตอบจริง ' + real.length + ' รายการ ยกเลิกเพื่อไม่ให้ข้อมูลหาย');
  const root = DriveApp.getFileById(book.getId()).getParents().next();
  form.removeDestination();
  form.setAcceptingResponses(false);
  DriveApp.getFileById(form.getId()).moveTo(subFolder(root, FOLDERS.archive));
  book.deleteSheet(sh);
  const tab = book.getSheetByName(CFG.internalTab);
  if (tab) book.deleteSheet(tab);
  book.getSheetByName(CFG.kpiSheet).getRange('A55:C56').clearContent();
  const ln = book.getSheetByName(CFG.linkSheet);
  ln.getRange('I4:J30').getValues().forEach((r, i) => {
    if (String(r[0]).indexOf('ฟอร์มประเมินภายใน') === 0) ln.getRange(4 + i, 9, 1, 2).clearContent();
  });
  addInternal(SpreadsheetApp.openById(TEST_SHEET_ID));
  organizeFolders(SpreadsheetApp.openById(TEST_SHEET_ID));
  addLiveLinks(SpreadsheetApp.openById(TEST_SHEET_ID));
  noteChecklistSelfCheck();
}

// แท็บ Checklist ในชีต Job Description: ใช้ตรวจงานตัวเองก่อนส่ง ฟอร์มภายในข้อ H.1/H.2 ใช้ 10 ข้อหลักจากรายการนี้
function noteChecklistSelfCheck() {
  const ck = SpreadsheetApp.openByUrl(CHECKLIST_URL).getSheetByName('Checklist');
  if (!ck) return;
  ck.getRange('A2').setValue('ทำสำเนาแท็บนี้ 1 แท็บต่อ 1 โปรเจกต์ · ผู้ออกแบบใช้ตรวจงานตัวเองก่อนส่งลูกค้า · ' +
    'ข้อ H.1 และ H.2 ในฟอร์มประเมินภายในใช้ 10 ข้อหลักจากรายการนี้ (H.1: Q1, Q2, Q3, Q4, Q8 · H.2: U1, U4–U5, U3, U9–U11, U12)');
  ck.getRange('D5:D6').setValues([['คุณภาพงาน (Q1–Q10)'], ['มาตรฐาน UX/UI (U1–U13)']]);
  ck.getRange('F4').setValue('คะแนน (1–5)');
}

// ใช้กับชีตที่สร้างไปแล้วก่อนมีฟอร์มภายใน (รันครั้งเดียว)
function upgradeAddInternal() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  if (book.getSheetByName(CFG.internalSheet)) throw new Error('ชีตนี้มีฟอร์มภายในแล้ว');
  addInternal(book);
}

// ส่งคำตอบทดสอบฟอร์มภายใน ทุกบทบาท
function testSubmitInternal() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const f = FormApp.openByUrl(book.getSheetByName(CFG.internalSheet).getFormUrl());
  const blank = n => Array(n).fill(null);
  const row = (company, name, role, ir, wd, h) => [company, name, role]
    .concat(ir || blank(4), wd || blank(7), h || blank(7));
  [
    row('ทดสอบ A', 'ผู้ทดสอบ IR Plus 1', 'IR Plus',
      [['ผ่าน', 'ผ่าน', 'ผ่าน', 'ไม่ผ่าน'], ['ผ่าน', 'ผ่าน', 'ไม่เกี่ยวข้อง', 'ผ่าน'], 'ก่อนนัด', 'ทดสอบความเห็น IR Plus']),
    row('ทดสอบ B', 'ผู้ทดสอบ IR Plus 2', 'IR Plus',
      [['ผ่าน', 'ไม่ผ่าน', 'ผ่าน', 'ผ่าน'], ['ไม่ผ่าน', 'ผ่าน', 'ผ่าน', 'ไม่เกี่ยวข้อง'], 'ทันนัด', null]),
    row('ทดสอบ A', 'ผู้ทดสอบ Web Designer', 'Web Designer', null,
      [['ผ่าน', 'ผ่าน', 'ไม่ผ่าน', 'ผ่าน', 'ผ่าน'], ['ผ่าน', 'ผ่าน', 'ผ่าน', 'ไม่ผ่าน', 'ผ่าน'], 'ตามกำหนด', '1–2 ครั้ง',
        'แก้บางส่วน', 'ทดสอบสิ่งที่ขาด', 'ทดสอบจุดดี']),
    row('ทดสอบ B', 'ผู้ทดสอบ Web Designer 2', 'Web Designer', null,
      [['ผ่าน', 'ผ่าน', 'ผ่าน', 'ผ่าน', 'ไม่ผ่าน'], ['ไม่เกี่ยวข้อง', 'ไม่เกี่ยวข้อง', 'ไม่เกี่ยวข้อง', 'ไม่เกี่ยวข้อง', 'ไม่เกี่ยวข้อง'],
        'ช้ากว่ากำหนด', '0 ครั้ง', 'ไม่ต้อง', null, null]),
    row('ทดสอบ A', 'ผู้ทดสอบ หัวหน้า', 'หัวหน้างาน', null, null,
      [['ผ่าน', 'ผ่าน', 'ผ่าน', 'ไม่ผ่าน', 'ผ่าน'], ['ผ่าน', 'ไม่เกี่ยวข้อง', 'ผ่าน', 'ไม่ผ่าน', 'ผ่าน'], 4, null, 4, 4, null]),
  ].forEach(v => answer(f, v));
}

/* ---------------- ปรับภาษาฟอร์มที่ใช้งานอยู่ (ไม่สร้างใหม่ ลิงก์เดิม) ---------------- */

// ใช้กับชีตที่สร้างก่อนปรับภาษาตอนที่ 1, 2 และฟอร์มภายใน รันซ้ำได้ ข้อที่ปรับแล้วจะข้ามไป
function updateWordingV2() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const open = n => FormApp.openByUrl(book.getSheetByName(n).getFormUrl());
  const log = [];
  const apply = (form, map) => form.getItems().forEach(it => {
    const m = map[it.getTitle()];
    if (!m) return;
    if (m.title) it.setTitle(m.title);
    if (m.help !== undefined) it.setHelpText(m.help);
    if (m.choices) it.asMultipleChoiceItem().setChoiceValues(m.choices);
    log.push(form.getTitle().slice(-10) + ': ' + (m.title || it.getTitle()));
  });

  const f1 = open(CFG.part1Sheet);
  apply(f1, {
    'ข้อมูลผู้ตอบ': { title: 'ข้อมูลของคุณ' },
    'บริษัท': { help: 'กรอกไว้ให้แล้ว' },
    'ชื่อผู้ตอบ': { title: 'ชื่อ-นามสกุล' },
    'การใช้งานระบบ': { help: 'ถามถึงระบบที่คุณเพิ่งใช้กรอกความต้องการเว็บไซต์' },
    '1.1 โดยรวมคุณพอใจกับการใช้ระบบนี้แค่ไหน': { title: '1.1 โดยรวมคุณพอใจกับการใช้ระบบนี้มากแค่ไหน' },
    '1.2 การกำหนดความต้องการเว็บไซต์ครั้งนี้ทำได้ง่าย': { title: '1.2 การกรอกความต้องการเว็บไซต์ในระบบนี้ทำได้ง่าย' },
    '1.3 ฉันมั่นใจว่าสิ่งที่เลือกสะท้อนตัวตนบริษัท': { title: '1.3 คุณมั่นใจว่าสิ่งที่เลือกในระบบสะท้อนตัวตนของบริษัทคุณ' },
    '1.4 คำแนะนำในระบบช่วยให้ตัดสินใจได้ดีขึ้นไหม': { title: '1.4 คำแนะนำจาก AI ในระบบช่วยให้คุณตัดสินใจได้ง่ายขึ้น', help: 'ถ้าไม่ได้ใช้คำแนะนำจาก AI ข้ามข้อนี้ได้' },
    '1.5 ขั้นตอนไหนที่คุณลังเลหรือติดที่สุด': { title: '1.5 หน้าไหนที่คุณลังเลหรือใช้เวลานานที่สุด', choices: CFG.stages },
    '1.6 อยากบอกอะไรเพิ่มเติม (ไม่บังคับ)': { title: '1.6 อยากบอกอะไรเพิ่มเติมกับทีม (ไม่บังคับ)' },
  });

  const f2 = open(CFG.part2Sheet);
  f2.setDescription('แบบประเมินนี้ถามหลังคุณได้เห็นดีไซน์รอบแรก');
  apply(f2, {
    'ข้อมูลผู้ตอบ': { title: 'ข้อมูลของคุณ' },
    'บริษัท': { help: 'กรอกไว้ให้แล้ว' },
    'ชื่อผู้ตอบ': { title: 'ชื่อ-นามสกุล' },
    'ผลงานที่ได้รับ': { title: 'ดีไซน์รอบแรกที่คุณได้รับ', help: 'ดูดีไซน์ได้จากลิงก์ในข้อความที่ทีมส่งให้' },
    '2.1 ดีไซน์ที่ได้ตรงกับสิ่งที่เลือกไว้ในระบบแค่ไหน': { title: '2.1 ดีไซน์รอบแรกตรงกับสิ่งที่คุณเลือกไว้ในระบบ' },
    '2.2 คุณต้องอธิบายความต้องการซ้ำกับทีมไหม': { title: '2.2 คุณต้องอธิบายความต้องการซ้ำกับทีมมากแค่ไหน', choices: ['ไม่ต้องเลย', 'นิดหน่อย', 'มาก'] },
    '2.4 สิ่งที่อยากให้ปรับปรุง (ไม่บังคับ)': { title: '2.4 อยากให้ทีมปรับปรุงอะไร (ไม่บังคับ)' },
  });
  addPart2Position(f2);
  // ฟอร์มภายในไม่ปรับที่นี่แล้ว ใช้ rebuildInternal สร้างใหม่ตามคำถามล่าสุด

  // ชีต: ตารางข้อ 1.5 ตามชื่อหน้าใหม่, แท็บส่งลิงก์
  const fb = book.getSheetByName(CFG.feedbackSheet);
  const p1 = CFG.part1Sheet;
  fb.getRange('A1:B12').clearContent();
  fb.getRange('A1:B1').setValues([['หน้าที่ลูกค้าลังเลหรือใช้เวลานานที่สุด (ข้อ 1.5)', 'จำนวนคำตอบ']]);
  CFG.stages.forEach((s, i) => {
    const r = 2 + i;
    fb.getRange(r, 1).setValue(s);
    fb.getRange(r, 2).setFormula('=COUNTIFS(' + col(p1, 'I') + ',$A' + r + ',' + inRange(p1) + ')');
  });
  const part3 = FormApp.openByUrl(book.getSheetByName(CFG.part3Sheet).getFormUrl());
  const company3 = part3.getItems(FormApp.ItemType.TEXT)[0].asTextItem();
  layoutLinks(book, prefilledUrl(part3, company3));
  Logger.log('ปรับแล้ว ' + log.length + ' ข้อ: ' + log.join(' | '));
}

// ปรับฟอร์มลูกค้าตอนที่ 1–3 ในฟอร์มเดิม: หัวข้อผู้ตอบ, ชื่อช่องบริษัท, ตัดข้อความเวลาที่ใช้,
// และเปลี่ยนคำว่า คอนเซ็ปต์ เป็น แนวทาง ในชีต KPI และแท็บงาน (ชีต JD) รันซ้ำได้
function updateWordingV3() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const log = [];
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet].forEach(n => {
    const f = FormApp.openByUrl(book.getSheetByName(n).getFormUrl());
    const d = f.getDescription(), nd = d.replace(/ ใช้เวลา(ไม่เกิน 1|ประมาณ 3) นาที/g, '');
    if (nd !== d) { f.setDescription(nd); log.push(n + ': คำอธิบาย'); }
    f.getItems().forEach(it => {
      const t = it.getTitle();
      if (t === 'ข้อมูลของคุณ' || t === 'ข้อมูลผู้ตอบ') { it.setTitle(RESPONDENT[0]).setHelpText(RESPONDENT[1]); log.push(n + ': หัวข้อ'); }
      if (t === 'บริษัท' && it.getType() === FormApp.ItemType.TEXT) { it.setTitle('ชื่อบริษัท').setHelpText(''); log.push(n + ': ชื่อบริษัท'); }
    });
  });
  book.getSheetByName(CFG.companySheet).getRange('P1').setValue('3.5 ตรงแนวทาง');
  const k = book.getSheetByName(CFG.kpiSheet);
  if (String(k.getRange('B37').getValue()).indexOf('คอนเซ็ปต์') !== -1) k.getRange('B37').setValue('แนวทางสะท้อนตัวตนบริษัท (เฉลี่ยจาก 7)');
  if (String(k.getRange('B41').getValue()).indexOf('คอนเซ็ปต์') !== -1) k.getRange('B41').setValue('เว็บจริงตรงแนวทาง (เฉลี่ยจาก 5)');
  const part3 = FormApp.openByUrl(book.getSheetByName(CFG.part3Sheet).getFormUrl());
  layoutLinks(book, prefilledUrl(part3, part3.getItems(FormApp.ItemType.TEXT)[0].asTextItem()));
  // แท็บงานในชีต JD: ตัวเลือก งานจบที่
  const jobs = SpreadsheetApp.openByUrl(CHECKLIST_URL).getSheetByName('งาน');
  if (jobs) {
    const rule = SpreadsheetApp.newDataValidation().requireValueInList(['แนวทาง', 'เดโม', 'ดีไซน์', 'ให้คำปรึกษา', 'เว็บจริง'], true)
      .setAllowInvalid(false).build();
    const rng = jobs.getRange(1, 10, jobs.getMaxRows(), 1);
    const vals = rng.getValues(), rules = rng.getDataValidations();
    vals.forEach((r, i) => {
      const cell = jobs.getRange(i + 1, 10);
      if (rules[i][0]) cell.setDataValidation(rule);
      if (r[0] === 'คอนเซ็ปต์') cell.setValue('แนวทาง');
    });
    log.push('แท็บงาน: ตัวเลือกงานจบที่');
  }
  Logger.log(log.join(' | '));
}

/* ---------------- แท็บวิธีใช้ และกล่องสรุปในแท็บ KPI ---------------- */

const OVERVIEW_URL = 'https://claude.ai/artifact/Uwog4dmbNdSne5ZhJa5Bqb';

// สร้างแท็บ "วิธีใช้" เป็นแท็บแรก เพิ่มกล่องสรุปผล 3 ชุดในแท็บ KPI และหัวข้อส่วน A/B/C รันซ้ำได้ (ไม่เปลี่ยนวิธีคำนวณ)
function addGuide(book) {
  book = (book && book.getId) ? book : SpreadsheetApp.openById(TEST_SHEET_ID);
  const old = book.getSheetByName('วิธีใช้');
  if (old) book.deleteSheet(old);
  const g = book.insertSheet('วิธีใช้', 0);
  g.getRange('A1').setValue('วิธีใช้ชีตนี้').setFontSize(16).setFontWeight('bold');
  g.getRange('A2').setFormula('=HYPERLINK("' + OVERVIEW_URL + '","ภาพรวมทั้งระบบ: เปิดเอกสารภาพรวมการประเมินผล")');
  const head = (r, vals) => { g.getRange(r, 1, 1, vals.length).setValues([vals]); styleHeader(g.getRange(r, 1, 1, vals.length)); };
  g.getRange('A4').setValue('ส่งแบบประเมิน').setFontSize(13).setFontWeight('bold');
  head(5, ['ขั้น', 'ทำอะไร', 'ที่ไหน']);
  g.getRange(6, 1, 6, 3).setValues([
    ['1', 'พิมพ์ชื่อบริษัทลูกค้า ระบบสร้างลิงก์ตอนที่ 1–3 ที่กรอกชื่อบริษัทไว้ให้', 'แท็บ ส่งลิงก์ · คอลัมน์ A'],
    ['2', 'วางลิงก์ดีไซน์ เว็บเดโม หรือไฟล์นำเสนอของบริษัทนั้น (ใช้กับตอนที่ 2 และ 3)', 'แท็บ ส่งลิงก์ · คอลัมน์ E'],
    ['3', 'คัดลอกลิงก์หรือข้อความพร้อมส่งไปให้ลูกค้าทาง LINE หรืออีเมล\nตอนที่ 1: หลังลูกค้ากดส่งความต้องการ\nตอนที่ 2: 2–3 วันทำการหลังเห็นดีไซน์รอบแรก\nตอนที่ 3: 3–5 วันทำการหลังจบงาน', 'แท็บ ส่งลิงก์ · คอลัมน์ B (ตอนที่ 1), F (ตอนที่ 2), G (ตอนที่ 3)'],
    ['4', 'หลังจบงาน ส่งฟอร์มภายในให้ IR Plus, Web Designer และหัวหน้างาน (ห้ามส่งลูกค้า)', 'แท็บ ส่งลิงก์ · ตารางไฟล์ คอลัมน์ I–J'],
    ['5', 'ตั้งช่วงวันที่ที่ต้องการดูผล เช่น รายไตรมาส', 'แท็บ KPI · ช่อง B4–B5'],
    ['6', 'ดูผล: กล่องสรุปมุมขวาบน แล้วดูรายข้อในส่วน A, B, C', 'แท็บ KPI'],
  ]);
  g.getRange('A13').setValue('แท็บในชีตนี้').setFontSize(13).setFontWeight('bold');
  head(14, ['แท็บ', 'มีอะไร', 'แก้ได้ไหม']);
  g.getRange(15, 1, 6, 3).setValues([
    ['KPI', 'กล่องสรุปผล 3 ชุด และรายข้อ: ส่วน A เกรดระบบ WRS และทีม (ตอนที่ 1–2), ส่วน B เกรด Art Director (ตอนที่ 3), ส่วน C คะแนนจากภายใน', 'แก้ได้เฉพาะช่องสีเหลือง (ช่วงวันที่ เป้าหมาย และน้ำหนัก)'],
    ['ส่งลิงก์', 'ลิงก์ฟอร์มรายบริษัท ข้อความพร้อมส่ง และลิงก์ฟอร์มทั้งหมด', 'แก้ได้คอลัมน์ A และ E'],
    ['ประเมินภายใน', 'คะแนนรายข้อจากทีมภายใน และความเห็น', 'แก้ได้เฉพาะช่องสีเหลือง (เป้าหมาย)'],
    ['ข้อเสนอแนะ', 'ความเห็นลูกค้า และจำนวนคำตอบของข้อที่ไม่คิดคะแนน', 'ห้ามแก้'],
    ['รายบริษัท', 'ค่าเฉลี่ยของแต่ละบริษัท ใช้คำนวณแท็บ KPI', 'ห้ามแก้'],
    ['คำตอบตอน1–3, คำตอบภายใน', 'คำตอบดิบจากฟอร์ม', 'ห้ามแก้ ถ้าแก้หัวคอลัมน์หรือลำดับคอลัมน์ สูตรจะเพี้ยน'],
  ]);
  g.getRange('A22').setValue('อ่านเกรด').setFontSize(13).setFontWeight('bold');
  head(23, ['คะแนน', 'เกรด', 'หมายความว่า']);
  g.getRange(24, 1, 4, 3).setValues([
    ['85 ขึ้นไป', 'A', 'ได้ผลตามเป้า'], ['70–84', 'B', 'ดี มีจุดต้องปรับ'],
    ['55–69', 'C', 'ต่ำกว่าเป้า ต้องมีแผนแก้'], ['ต่ำกว่า 55', 'D', 'ต้องทบทวนแนวทางใหม่'],
  ]);
  g.getRange('A28').setValue('เกรดขึ้นเมื่อมีลูกค้าตอบอย่างน้อย ' + CFG.minCompanies + ' บริษัทในช่วงวันที่ที่เลือก · ' +
    'คะแนนแต่ละข้อ = ค่าที่ได้ ÷ เป้าหมาย × 100 (สูงสุด 100) แล้วรวมตามน้ำหนัก').setFontColor('#5F6B7A');
  g.getRange('A6:C27').setVerticalAlignment('top').setWrap(true);
  g.getRange('A6:A11').setHorizontalAlignment('center');
  g.getRange('B24:B27').setHorizontalAlignment('center');
  g.setColumnWidth(1, 150);
  g.setColumnWidth(2, 460);
  g.setColumnWidth(3, 320);
  g.setTabColor(CFG.navy);

  // แท็บ KPI: หัวข้อส่วน, หัวคอลัมน์ที่อ่านง่าย, กล่องสรุป
  const k = book.getSheetByName(CFG.kpiSheet);
  k.getRange('A2').setValue('อ่านวิธีใช้ในแท็บ "วิธีใช้" · คำนวณจากคำตอบลูกค้า เฉลี่ยรายบริษัทก่อน แล้วเฉลี่ยรวม · แก้ได้เฉพาะช่องสีเหลือง');
  k.getRange('A8').setValue('ส่วน A · เกรดระบบ WRS และทีม (ตอนที่ 1–2)').setFontSize(14).setFontWeight('bold');
  k.getRange('A32').setValue('ส่วน B · เกรด Art Director (ตอนที่ 3)').setFontSize(14).setFontWeight('bold');
  k.getRange('A54').setValue('ส่วน C · คะแนนจากภายใน (ไม่นับเกรด)').setFontSize(14).setFontWeight('bold');
  k.getRange('H9').setValue('น้ำหนักที่ใช้จริง (ข้อที่ยังไม่มีคำตอบ = 0)');
  k.getRange('H36').setValue('น้ำหนักที่ใช้จริง (ข้อที่ยังไม่มีคำตอบ = 0)');
  k.getRange('A30').setValue('ให้เกรดเมื่อมีบริษัทตอบตอนที่ 1 อย่างน้อย ' + CFG.minCompanies + ' บริษัท · ' + NOTE_14).setFontColor('#5F6B7A');
  k.getRange('L3:N10').clear();
  k.getRange('L3').setValue('สรุปผล (ตามช่วงวันที่ B4–B5)').setFontSize(14).setFontWeight('bold');
  k.getRange('L4:N4').setValues([['ผลลัพธ์', 'คะแนน', 'เกรด']]);
  styleHeader(k.getRange('L4:N4'));
  k.getRange('L5:L7').setValues([['เกรดระบบ WRS และทีม'], ['เกรด Art Director'], ['คะแนนจากภายใน']]);
  k.getRange('M5:N7').setFormulas([['=B20', '=C20'], ['=B52', '=C52'], ['=B55', '="ไม่นับเกรด"']]);
  k.getRange('M5:M7').setNumberFormat('0.00');
  k.getRange('L5:L6').setFontWeight('bold');
  k.getRange('N5:N7').setHorizontalAlignment('center');
  k.getRange('L8').setValue('ส่วน A อยู่แถว 8 · ส่วน B แถว 32 · ส่วน C แถว 54 · รายบริษัท L11').setFontColor('#5F6B7A');
  k.getRange('L4:N7').setBorder(true, true, true, true, true, true, '#C9D3DE', SpreadsheetApp.BorderStyle.SOLID);
  const rules = k.getConditionalFormatRules().filter(r => r.getRanges().every(x => x.getColumn() < 12));
  [['A', '#D9EAD3'], ['B', '#DDEBF7'], ['C', '#FFF2CC'], ['D', '#F4CCCC']].forEach(x => rules.push(
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(x[0]).setBackground(x[1]).setRanges([k.getRange('N5:N6'), k.getRange('N13:N' + (12 + CFG.rows))]).build()));
  k.setConditionalFormatRules(rules);
  addCompanyScores(k);
  k.setColumnWidth(11, 24);
  k.setColumnWidth(12, 200);
  k.setColumnWidth(13, 90);
  k.setColumnWidth(14, 250);
}

/* ---------------- จัดโฟลเดอร์ ---------------- */

const FOLDERS = {
  live: '0. ลิงก์ทำแบบประเมิน (ใช้งานจริง)',
  customer: '1. ฟอร์มลูกค้า (ไฟล์แก้ไขคำถาม)',
  internal: '2. ฟอร์มภายใน (ไฟล์แก้ไขคำถาม · ห้ามส่งลูกค้า)',
  archive: '3. เก็บถาวร (เลิกใช้แล้ว)',
};
// ชื่อโฟลเดอร์รุ่นก่อน เปลี่ยนเป็นชื่อใหม่ให้เองใน renameOldFolders
const OLD_FOLDERS = { customer: '1. ฟอร์มลูกค้า', internal: '2. ฟอร์มภายใน (ห้ามส่งลูกค้า)' };

function subFolder(parent, name) {
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

function renameOldFolders(root) {
  Object.keys(OLD_FOLDERS).forEach(k => {
    const old = root.getFoldersByName(OLD_FOLDERS[k]);
    if (old.hasNext() && !root.getFoldersByName(FOLDERS[k]).hasNext()) old.next().setName(FOLDERS[k]);
  });
}

// ชีตรายการลิงก์ (สร้างใหม่หรือเขียนทับไฟล์เดิมชื่อเดียวกันในโฟลเดอร์)
function writeLinkSheet(folder, name, note, rows) {
  const found = folder.getFilesByName(name);
  let ss;
  if (found.hasNext()) ss = SpreadsheetApp.openById(found.next().getId());
  else {
    ss = SpreadsheetApp.create(name);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
  }
  const sh = ss.getSheets()[0];
  sh.clear();
  sh.setName('ลิงก์');
  sh.getRange('A1').setValue(name).setFontSize(16).setFontWeight('bold');
  sh.getRange('A2').setValue(note).setFontColor('#5F6B7A');
  sh.getRange('A4:C4').setValues([['แบบประเมิน', 'ส่งเมื่อไร', 'ลิงก์ (กดเปิด หรือคัดลอกไปส่ง)']]);
  styleHeader(sh.getRange('A4:C4'));
  rows.forEach((r, i) => {
    sh.getRange(5 + i, 1, 1, 2).setValues([[r[0], r[1]]]);
    sh.getRange(5 + i, 3).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(r[2]).setLinkUrl(r[2]).build());
  });
  sh.getRange(5, 1, rows.length, 3).setVerticalAlignment('top').setWrap(true);
  sh.setColumnWidth(1, 240);
  sh.setColumnWidth(2, 280);
  sh.setColumnWidth(3, 520);
  sh.setFrozenRows(4);
  return ss;
}

// โฟลเดอร์ "0. ลิงก์ทำแบบประเมิน" มีชีตลิงก์สำหรับทำแบบประเมินจริง แยกลูกค้ากับทีมภายใน รันซ้ำได้
function addLiveLinks(book) {
  book = (book && book.getId) ? book : SpreadsheetApp.openById(TEST_SHEET_ID);
  const root = DriveApp.getFileById(book.getId()).getParents().next();
  renameOldFolders(root);
  const live = subFolder(root, FOLDERS.live);
  const url = n => {
    const sh = book.getSheetByName(n);
    return sh && sh.getFormUrl() ? FormApp.openByUrl(sh.getFormUrl()).getPublishedUrl() : '';
  };
  const linkTab = book.getSheetByName(CFG.linkSheet);
  writeLinkSheet(live, 'ลิงก์ส่งลูกค้า · ตอนที่ 1–3',
    'ลิงก์ทำแบบประเมินจริง ส่งให้ลูกค้าทาง LINE หรืออีเมล · ลิงก์นี้ลูกค้าต้องพิมพ์ชื่อบริษัทเอง ' +
    'ถ้าต้องการลิงก์ที่กรอกชื่อบริษัทไว้ให้แล้ว ใช้แถวสุดท้าย (แท็บ ส่งลิงก์ ในชีต KPI)', [
      ['ตอนที่ 1', 'หลังลูกค้ากดส่งความต้องการ', url(CFG.part1Sheet)],
      ['ตอนที่ 2', '2–3 วันทำการหลังลูกค้าเห็นดีไซน์รอบแรก', url(CFG.part2Sheet)],
      ['ตอนที่ 3 · ประเมินงานออกแบบ', '3–5 วันทำการหลังจบงาน', url(CFG.part3Sheet)],
      ['ลิงก์รายบริษัท (กรอกชื่อบริษัทให้แล้ว)', 'ใช้แทนลิงก์ด้านบน', book.getUrl() + '#gid=' + linkTab.getSheetId()],
    ]);
  writeLinkSheet(live, 'ลิงก์ส่งทีมภายใน (ห้ามส่งลูกค้า)',
    'ลิงก์ทำแบบประเมินภายในจริง ส่งให้ทีมเท่านั้น ห้ามส่งลูกค้า', [
      ['ฟอร์มประเมินภายใน', 'หลังจบงาน ส่งให้ IR Plus, Web Designer และหัวหน้างาน', url(CFG.internalSheet)],
    ]);
  Logger.log('โฟลเดอร์ลิงก์ใช้งานจริง: ' + live.getUrl());
}

// แยกฟอร์มลูกค้าและฟอร์มภายในไว้คนละโฟลเดอร์ ชีต KPI อยู่ที่โฟลเดอร์หลัก รันซ้ำได้ ไม่สร้างโฟลเดอร์ซ้ำ
function organizeFolders(book) {
  book = (book && book.getId) ? book : SpreadsheetApp.openById(TEST_SHEET_ID);
  const root = DriveApp.getFileById(book.getId()).getParents().next();
  renameOldFolders(root);
  const target = {};
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet].forEach(n => { target[n] = FOLDERS.customer; });
  target[CFG.internalSheet] = FOLDERS.internal;
  Object.keys(target).forEach(n => {
    const sh = book.getSheetByName(n);
    if (!sh || !sh.getFormUrl()) return;
    const file = DriveApp.getFileById(FormApp.openByUrl(sh.getFormUrl()).getId());
    file.moveTo(subFolder(root, target[n]));
    Logger.log(target[n] + ' ← ' + file.getName());
  });
}

// ลบเฉพาะคำตอบทดสอบ (ชื่อบริษัทขึ้นต้นด้วย "ทดสอบ") ทั้งในฟอร์มและในชีต คำตอบจริงไม่ถูกแตะ
function deleteTestRows() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const isTest = v => String(v).trim().indexOf('ทดสอบ') === 0;
  let sheetRows = 0, formResponses = 0;
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet, CFG.internalSheet].forEach(n => {
    const sh = book.getSheetByName(n);
    if (!sh) return;
    const form = FormApp.openByUrl(sh.getFormUrl());
    const companyItem = form.getItems(FormApp.ItemType.TEXT)[0];
    form.getResponses().forEach(r => {
      const ir = r.getResponseForItem(companyItem);
      if (ir && isTest(ir.getResponse())) {
        form.deleteResponse(r.getId());
        formResponses++;
      }
    });
    // กันกรณีลบจนไม่เหลือแถวว่าง (Sheets ไม่ยอมให้ลบแถวที่ไม่ได้ตรึงจนหมด)
    if (sh.getMaxRows() <= sh.getLastRow()) sh.insertRowAfter(sh.getMaxRows());
    const values = sh.getRange(1, 2, sh.getLastRow(), 1).getValues();
    for (let i = values.length - 1; i >= 1; i--) {
      if (isTest(values[i][0])) {
        sh.deleteRow(i + 1);
        sheetRows++;
      }
    }
  });
  Logger.log('ลบแถวในชีต ' + sheetRows + ' แถว, ลบคำตอบในฟอร์ม ' + formResponses + ' รายการ');
}

// เปลี่ยนชื่อชุดแบบประเมินเป็น "IR Plus Website" (WRS เป็นแค่ระบบกรอกความต้องการ ไม่ใช่ชื่อทั้งโปรเจกต์)
// เปลี่ยนเฉพาะชื่อและข้อความ ลิงก์และคำตอบเดิมไม่เปลี่ยน รันซ้ำได้
function renameToWebsite() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const fix = t => t.replace('IR Plus WRS', 'IR Plus Website').replace(/IR Plus ·/, 'IR Plus Website ·');
  const log = [];
  const root = DriveApp.getFileById(book.getId()).getParents().next();
  if (root.getName() !== CFG.folderName) { log.push('โฟลเดอร์: ' + root.getName() + ' → ' + CFG.folderName); root.setName(CFG.folderName); }
  if (book.getName() !== CFG.sheetTitle) { log.push('ชีต: ' + book.getName() + ' → ' + CFG.sheetTitle); book.rename(CFG.sheetTitle); }
  book.getSheetByName(CFG.kpiSheet).getRange('A1').setValue('KPI จากแบบประเมินลูกค้า IR Plus Website');
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet, CFG.internalSheet].forEach(n => {
    const sh = book.getSheetByName(n);
    if (!sh || !sh.getFormUrl()) return;
    const form = FormApp.openByUrl(sh.getFormUrl());
    const file = DriveApp.getFileById(form.getId());
    const title = fix(form.getTitle()), name = fix(file.getName());
    if (title !== form.getTitle()) { log.push('ฟอร์ม: ' + form.getTitle() + ' → ' + title); form.setTitle(title); }
    if (name !== file.getName()) file.setName(name);
  });
  addGuide(book); // หัวข้อ "เกรดระบบ WRS และทีม" ในแท็บ KPI และแท็บวิธีใช้
  Logger.log(log.length ? log.join('\n') : 'ชื่อเป็นชุดใหม่อยู่แล้ว');
}

// ตัดเกรดทีมพัฒนา (IT) ออกจากชีตที่ใช้งานอยู่ และเลิกคิดคะแนนข้อ 1.4
// ไม่แตะฟอร์ม ลิงก์ หรือคำตอบ รันซ้ำได้
function removeDevTeam() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const k = book.getSheetByName(CFG.kpiSheet);
  k.getRange('I9:J17').clear();
  k.getRange('B13').setValue(LABEL_14);
  k.getRange('F13').setValue(0);
  k.getRange('A21:C22').clear();
  k.getRange('I36:I49').clear();
  k.getRange('A53').setValue('ข้อ 3.12 ไม่คิดคะแนน ดูในแท็บข้อเสนอแนะ');
  addGuide(book);
  Logger.log('ส่วน A: ' + k.getRange('B20').getDisplayValue() + ' ' + k.getRange('C20').getDisplayValue() +
    ' · รวมน้ำหนัก ' + k.getRange('F17').getDisplayValue() + ' · กล่องสรุป ' +
    JSON.stringify(k.getRange('L5:N7').getDisplayValues()));
}

// ชื่อบริษัทที่พิมพ์เองอาจมีช่องว่างหน้า/หลัง (เช่น " CBG ") ทำให้จับคู่ข้ามตอนไม่ได้
// ตัวนี้ทำงานเองทุกครั้งที่มีคนส่งฟอร์ม (ติดตั้งด้วย cleanupResponses)
function trimCompanyOnSubmit(e) {
  const cell = e.range.getSheet().getRange(e.range.getRow(), 2);
  const v = cell.getValue();
  if (typeof v === 'string' && v !== v.trim()) cell.setValue(v.trim());
}

// คำตอบที่ทีมทดลองกรอกเองก่อนมีลูกค้าจริง (ไม่ได้ขึ้นต้นด้วย "ทดสอบ" deleteTestRows จึงไม่ลบ)
const SELF_TEST_COMPANIES = ['ออนไลน์แอสเซ็ท'];

// ลบคำตอบทดลองของทีม (SELF_TEST_COMPANIES) ทั้งในฟอร์มและชีต, ตัดช่องว่างหน้า/หลังชื่อบริษัททุกแถว
// และติดตั้งตัวตัดช่องว่างอัตโนมัติตอนส่งฟอร์ม รันซ้ำได้
function cleanupResponses() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const isSelfTest = v => SELF_TEST_COMPANIES.indexOf(String(v).trim()) >= 0;
  const log = [];
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet, CFG.internalSheet].forEach(n => {
    const sh = book.getSheetByName(n);
    if (!sh || !sh.getFormUrl()) return;
    const form = FormApp.openByUrl(sh.getFormUrl());
    const companyItem = form.getItems(FormApp.ItemType.TEXT)[0];
    form.getResponses().forEach(r => {
      const ir = r.getResponseForItem(companyItem);
      if (ir && isSelfTest(ir.getResponse())) { form.deleteResponse(r.getId()); log.push(n + ': ลบคำตอบในฟอร์ม ' + ir.getResponse()); }
    });
    if (sh.getMaxRows() <= sh.getLastRow()) sh.insertRowAfter(sh.getMaxRows());
    const values = sh.getRange(1, 2, sh.getLastRow(), 1).getValues();
    for (let i = values.length - 1; i >= 1; i--) {
      const v = values[i][0];
      if (isSelfTest(v)) { sh.deleteRow(i + 1); log.push(n + ': ลบแถว ' + v); }
      else if (typeof v === 'string' && v !== v.trim()) {
        sh.getRange(i + 1, 2).setValue(v.trim());
        log.push(n + ': ตัดช่องว่าง "' + v + '" → "' + v.trim() + '"');
      }
    }
  });
  const has = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'trimCompanyOnSubmit');
  if (!has) {
    ScriptApp.newTrigger('trimCompanyOnSubmit').forSpreadsheet(book).onFormSubmit().create();
    log.push('ติดตั้งตัวตัดช่องว่างตอนส่งฟอร์มแล้ว');
  }
  Logger.log(log.length ? log.join('\n') : 'ไม่มีอะไรต้องแก้');
}

// ทดสอบรอบ 2 (14 ธ.ค. 2026): คิดผลจากผู้ทดสอบ 3 บริษัท
const ROUND2 = {
  start: new Date(2026, 11, 14),
  companies: ['CBG', 'AOT', 'PTG'], // พี่เมจิ, โน่, พี่สิต
  rename: { PT: 'PTG' }, // ชื่อที่ผู้ทดสอบพิมพ์เอง ให้ตรงกับแท็บส่งลิงก์
  // ลูกค้าที่เผลอตอบฟอร์มภายใน (ฟอร์มภายในสำหรับทีมเท่านั้น)
  notInternal: [{ company: 'AOT', name: 'นายธีรดนย์ ศรีวารี' }],
};

// ตั้งชีตให้คิดผลจากผู้ทดสอบรอบ 2: เกณฑ์ให้เกรด CFG.minCompanies บริษัท, ช่วงวันที่เริ่มวันทดสอบ,
// ใส่ชื่อบริษัทในแท็บส่งลิงก์ และลบคำตอบของลูกค้าที่อยู่ในฟอร์มภายใน รันซ้ำได้
function applyRound2() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const log = [];
  const k = book.getSheetByName(CFG.kpiSheet);
  k.getRange('B4').setValue(ROUND2.start);
  k.getRange('C20').setFormula(gradeFormula('B20'));
  k.getRange('C52').setFormula(gradeFormula('B52', '$B$33'));
  addGuide(book); // หมายเหตุเกณฑ์ใน KPI A30 และแท็บวิธีใช้
  log.push('เกณฑ์ให้เกรด ' + CFG.minCompanies + ' บริษัท · ช่วงวันที่ ' + k.getRange('B4').getDisplayValue() + ' – ' + k.getRange('B5').getDisplayValue());

  const links = book.getSheetByName(CFG.linkSheet);
  const colA = links.getRange(1, 1, links.getMaxRows(), 1).getValues().map(r => String(r[0]).trim());
  const head = colA.indexOf('บริษัท');
  ROUND2.companies.filter(c => colA.indexOf(c) < 0).forEach(c => {
    let r = head + 1;
    while (colA[r] !== '') r++;
    colA[r] = c;
    links.getRange(r + 1, 1).setValue(c);
    log.push('ส่งลิงก์: เพิ่ม ' + c + ' แถว ' + (r + 1));
  });

  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3Sheet, CFG.internalSheet].forEach(n => {
    const s = book.getSheetByName(n);
    if (!s || s.getLastRow() < 2) return;
    const b = s.getRange(2, 2, s.getLastRow() - 1, 1);
    const names = b.getValues();
    let changed = false;
    names.forEach(row => {
      const to = ROUND2.rename[String(row[0]).trim()];
      if (to) { log.push(n + ': เปลี่ยนชื่อ ' + row[0] + ' เป็น ' + to); row[0] = to; changed = true; }
    });
    if (changed) b.setValues(names);
  });

  const sh = book.getSheetByName(CFG.internalSheet);
  const form = FormApp.openByUrl(sh.getFormUrl());
  const items = form.getItems(FormApp.ItemType.TEXT);
  const hit = (company, name) => ROUND2.notInternal.some(x => x.company === String(company).trim() && x.name === String(name).trim());
  form.getResponses().forEach(r => {
    const c = r.getResponseForItem(items[0]), n = r.getResponseForItem(items[1]);
    if (c && n && hit(c.getResponse(), n.getResponse())) { form.deleteResponse(r.getId()); log.push('ฟอร์มภายใน: ลบคำตอบ ' + n.getResponse()); }
  });
  if (sh.getMaxRows() <= sh.getLastRow()) sh.insertRowAfter(sh.getMaxRows());
  const v = sh.getRange(1, 2, sh.getLastRow(), 2).getValues();
  for (let i = v.length - 1; i >= 1; i--) {
    if (hit(v[i][0], v[i][1])) { sh.deleteRow(i + 1); log.push('คำตอบภายใน: ลบแถว ' + v[i][1]); }
  }
  Logger.log(log.join('\n') + '\nเกรดส่วน A: ' + k.getRange('B20').getDisplayValue() + ' ' + k.getRange('C20').getDisplayValue());
}

// คะแนนส่วน A รายบริษัท (KPI L11:N212) ใช้เป้าหมายและน้ำหนักเดียวกับตาราง KPI ส่วน A
// ช่วยดูว่าเกรดรวมมาจากบริษัทไหน โดยเฉพาะตอนผู้ตอบยังน้อย (ผลนำร่อง)
function addCompanyScores(k) {
  const co = "'" + CFG.companySheet + "'!";
  const last = CFG.rows + 1;
  const end = 12 + CFG.rows;
  const rng = x => co + x + '2:' + x + last;
  // คอลัมน์ในแท็บรายบริษัท คู่กับแถวของข้อนั้นในตาราง KPI
  const map = [['C', 10], ['D', 11], ['E', 12], ['F', 13], ['H', 14], ['I', 15], ['J', 16]];
  const pts = map.map(([x, r]) => 'IF(' + rng(x) + '="",0,IF(' + rng(x) + '<0,0,IF(' + rng(x) + '/$D$' + r + '>1,100,' +
    rng(x) + '/$D$' + r + '*100)))*$F$' + r).join('+');
  const wts = map.map(([x, r]) => 'IF(' + rng(x) + '="",0,$F$' + r + ')').join('+');
  k.getRange('L11:N' + end).clear();
  k.getRange('L11').setValue('คะแนนส่วน A รายบริษัท (ผลนำร่อง ดูประกอบเกรดรวม)').setFontWeight('bold');
  k.getRange('L12:N12').setValues([['บริษัท', 'คะแนน', 'เกรด (ถ้าคิดบริษัทเดียว)']]);
  styleHeader(k.getRange('L12:N12'));
  k.getRange('L13').setFormula('=IFERROR(FILTER({' + rng('A') + ',ARRAYFORMULA(IFERROR((' + pts + ')/(' + wts + '),""))},' +
    rng('A') + '<>""),"")');
  const m = 'M13:M' + end;
  k.getRange('N13').setFormula('=ARRAYFORMULA(IF(' + m + '="","",IF(' + m + '>=85,"A",IF(' + m + '>=70,"B",IF(' + m +
    '>=55,"C","D")))))');
  k.getRange(m).setNumberFormat('0.00');
  k.getRange('N13:N' + end).setHorizontalAlignment('center');
}

// มุมมองผลนำร่อง: เกรดรวมกลับไปใช้เกณฑ์ CFG.minCompanies (5 บริษัท) ระหว่างนี้แสดงคะแนนเป็นผลนำร่อง
// และเพิ่มตารางคะแนนรายบริษัทในแท็บ KPI รันซ้ำได้
function showPilot() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const k = book.getSheetByName(CFG.kpiSheet);
  const used = k.getRange('L11:N' + (12 + CFG.rows)).getValues().some(r => r.some(v => v !== ''));
  if (used && k.getRange('L12').getValue() !== 'บริษัท') throw new Error('KPI L11:N มีข้อมูลอื่นอยู่ ไม่เขียนทับ');
  k.getRange('C20').setFormula(gradeFormula('B20'));
  k.getRange('C52').setFormula(gradeFormula('B52', '$B$33'));
  addGuide(book); // หมายเหตุเกณฑ์, กล่องสรุป และตารางรายบริษัท
  SpreadsheetApp.flush();
  const rows = k.getRange('L13:N20').getDisplayValues().filter(r => r[0] !== '');
  Logger.log('ส่วน A: ' + k.getRange('B20').getDisplayValue() + ' · ' + k.getRange('C20').getDisplayValue() + '\n' +
    rows.map(r => r.join(' ')).join('\n'));
}
