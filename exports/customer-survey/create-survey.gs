/**
 * แบบประเมินลูกค้า IR Plus WRS
 * สร้าง Google Form 2 ตอน + Google Sheet ที่คำนวณ KPI และเกรดให้อัตโนมัติ
 *
 * วิธีใช้ (ทำครั้งเดียว):
 *   1. เปิด https://script.google.com แล้วกด "โปรเจ็กต์ใหม่"
 *   2. ลบโค้ดเดิม วางไฟล์นี้ทั้งไฟล์ แล้วกดบันทึก
 *   3. เลือกฟังก์ชัน setup ด้านบน แล้วกด "เรียกใช้" (Run) และกดอนุญาตสิทธิ์
 *   4. เปิดโฟลเดอร์ "IR Plus WRS · แบบประเมินลูกค้า" ใน Google Drive
 *
 * ตัวเลขทุกตัว (เป้าหมาย น้ำหนัก เกณฑ์เกรด) ตรงกับเอกสาร
 * "แนวทางประเมินผลและ KPI จากลูกค้า IR Plus WRS"
 */

const CFG = {
  folderName: 'IR Plus WRS · แบบประเมินลูกค้า',
  sheetTitle: 'KPI แบบประเมินลูกค้า IR Plus WRS',
  part1Sheet: 'คำตอบตอน1',
  part2Sheet: 'คำตอบตอน2',
  part3aSheet: 'คำตอบตอน3A',
  part3bSheet: 'คำตอบตอน3B',
  internalSheet: 'คำตอบภายใน',
  internalTab: 'ประเมินภายใน',
  companySheet: 'รายบริษัท',
  kpiSheet: 'KPI',
  linkSheet: 'ส่งลิงก์',
  feedbackSheet: 'ข้อเสนอแนะ',
  rows: 200, // จำนวนบริษัทสูงสุดที่ชีตรายบริษัทรองรับ
  linkRows: 100,
  placeholder: '__COMPANY__',
  stages: ['ข้อมูลบริษัท', 'ผู้อ่านหลัก', 'โครงสร้างหลัก', 'โครงหน้าแรก',
    'สีและฟอนต์', 'แนวทางดีไซน์', 'สรุป', 'ไม่ติดเลย'],
  minCompanies: 5,
  navy: '#1F3A5F',
  input: '#FFF4CC',
  soft: '#EEF3F8',
};

// อ้างอิงช่วงวันที่ที่ใช้คำนวณ (อยู่ในชีต KPI)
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

  const book = SpreadsheetApp.openById(ssId);
  const url1 = prefilledUrl(p1.form, p1.company);
  const url2 = prefilledUrl(p2.form, p2.company);

  buildCompanySheet(book);
  buildKpiSheet(book);
  buildFeedbackSheet(book);
  buildLinkSheet(book, p1.form, p2.form, url1, url2);
  arrangeSheets(book);

  [ssId, p1.form.getId(), p2.form.getId()].forEach(id => DriveApp.getFileById(id).moveTo(folder));

  addArtDirector(book);
  addInternal(SpreadsheetApp.openById(ssId));
  organizeFolders(SpreadsheetApp.openById(ssId));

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
  const f = baseForm('แบบประเมินลูกค้า IR Plus · ตอนที่ 1',
    'ขอบคุณที่ใช้ระบบวางแผนเว็บไซต์กับ IR Plus\n' +
    'คำตอบของคุณช่วยให้ทีมปรับปรุงระบบและงานออกแบบให้ดีขึ้น ใช้เวลาไม่เกิน 1 นาที');

  f.addSectionHeaderItem().setTitle('ข้อมูลผู้ตอบ');
  const company = f.addTextItem().setTitle('บริษัท').setRequired(true);
  f.addTextItem().setTitle('ชื่อผู้ตอบ');
  f.addTextItem().setTitle('ตำแหน่ง');

  f.addSectionHeaderItem().setTitle('การใช้งานระบบ');
  scale(f, '1.1 โดยรวมคุณพอใจกับการใช้ระบบนี้แค่ไหน', 1, 5, 'ไม่พอใจมาก', 'พอใจมาก', true);
  scale(f, '1.2 การกำหนดความต้องการเว็บไซต์ครั้งนี้ทำได้ง่าย', 1, 7, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  scale(f, '1.3 ฉันมั่นใจว่าสิ่งที่เลือกสะท้อนตัวตนบริษัท', 1, 7, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  scale(f, '1.4 คำแนะนำในระบบช่วยให้ตัดสินใจได้ดีขึ้นไหม', 1, 5, 'ไม่ช่วยเลย', 'ช่วยมาก', false,
    'ถ้าไม่ได้ใช้คำแนะนำในระบบ ข้ามข้อนี้ได้');
  f.addMultipleChoiceItem().setTitle('1.5 ขั้นตอนไหนที่คุณลังเลหรือติดที่สุด')
    .setChoiceValues(CFG.stages).setRequired(true);
  f.addParagraphTextItem().setTitle('1.6 อยากบอกอะไรเพิ่มเติม (ไม่บังคับ)');

  return { form: f, company: company };
}

function buildPart2() {
  const f = baseForm('แบบประเมินลูกค้า IR Plus · ตอนที่ 2',
    'ตอนนี้ถามหลังคุณได้เห็นดีไซน์รอบแรก ใช้เวลาไม่เกิน 1 นาที');

  f.addSectionHeaderItem().setTitle('ข้อมูลผู้ตอบ');
  const company = f.addTextItem().setTitle('บริษัท').setRequired(true);
  f.addTextItem().setTitle('ชื่อผู้ตอบ');

  f.addSectionHeaderItem().setTitle('ผลงานที่ได้รับ');
  scale(f, '2.1 ดีไซน์ที่ได้ตรงกับสิ่งที่เลือกไว้ในระบบแค่ไหน', 1, 5, 'ไม่ตรงเลย', 'ตรงมาก', true);
  f.addMultipleChoiceItem().setTitle('2.2 คุณต้องอธิบายความต้องการซ้ำกับทีมไหม')
    .setChoiceValues(['ไม่ต้องเลย', 'นิดหน่อย', 'เยอะ']).setRequired(true);
  scale(f, '2.3 คุณจะแนะนำ IR Plus ให้บริษัทอื่นมากแค่ไหน', 0, 10, 'ไม่แนะนำเลย', 'แนะนำแน่นอน', true);
  f.addParagraphTextItem().setTitle('2.4 สิ่งที่อยากให้ปรับปรุง (ไม่บังคับ)');

  return { form: f, company: company };
}

// ลิงก์ที่กรอกชื่อบริษัทไว้ให้แล้ว ชื่อจะตรงกันทั้งสองตอนและนับเป็นบริษัทเดียวกัน
function prefilledUrl(form, companyItem) {
  return form.createResponse()
    .withItemResponse(companyItem.createResponse(CFG.placeholder))
    .toPrefilledUrl();
}

function nameNewResponseSheet(ssId, name) {
  SpreadsheetApp.flush();
  const known = [CFG.part1Sheet, CFG.part2Sheet, CFG.part3aSheet, CFG.part3bSheet, CFG.internalSheet];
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

function buildKpiSheet(book) {
  const sh = book.getSheetByName(CFG.kpiSheet);
  const co = "'" + CFG.companySheet + "'!";
  const last = CFG.rows + 1;

  sh.getRange('A1').setValue('KPI จากแบบประเมินลูกค้า IR Plus WRS').setFontSize(16).setFontWeight('bold');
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

  sh.getRange('A9:J9').setValues([[
    'ข้อ', 'ตัวชี้วัด', 'ค่าที่ได้', 'เป้าหมาย', 'คะแนน (0–100)', 'น้ำหนัก',
    'คะแนน × น้ำหนัก', 'น้ำหนักที่ใช้', 'ทีมออกแบบ', 'ทีมพัฒนา',
  ]]);
  styleHeader(sh.getRange('A9:J9'));

  const metrics = [
    ['1.1', 'ความพอใจ (CSAT สัดส่วนที่ตอบ 4–5)', 'C', 0.8, 0.15, 1, 1],
    ['1.2', 'ความง่าย (CES เฉลี่ยจาก 7)', 'D', 5.5, 0.15, 1, 1],
    ['1.3', 'ความมั่นใจในสิ่งที่เลือก (เฉลี่ยจาก 7)', 'E', 5.5, 0.15, 1, 0],
    ['1.4', 'คำแนะนำในระบบ (เฉลี่ยจาก 5)', 'F', 4, 0.05, 0, 1],
    ['2.1', 'ดีไซน์ตรงกับที่เลือก (เฉลี่ยจาก 5)', 'H', 4, 0.20, 1, 0],
    ['2.2', 'ไม่ต้องอธิบายซ้ำ (0–100)', 'I', 70, 0.15, 1, 1],
    ['2.3', 'การแนะนำต่อ (NPS)', 'J', 30, 0.15, 1, 1],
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
    sh.getRange(r, 9, 1, 2).setValues([[m[5], m[6]]]);
  });
  sh.getRange('A17:B17').setValues([['', 'รวมน้ำหนัก']]);
  sh.getRange('F17').setFormula('=SUM(F10:F16)');
  sh.getRange('A17:J17').setFontWeight('bold').setBackground(CFG.soft);

  sh.getRange('C10:D10').setNumberFormat('0%');
  sh.getRange('C11:D14').setNumberFormat('0.00');
  sh.getRange('C15:D15').setNumberFormat('0');
  sh.getRange('C16:D16').setNumberFormat('+0;-0;0');
  sh.getRange('E10:E16').setNumberFormat('0.0');
  sh.getRange('F10:F17').setNumberFormat('0%');
  sh.getRange('G10:H16').setNumberFormat('0.00');
  sh.getRange('D10:D16').setBackground(CFG.input);
  sh.getRange('F10:F16').setBackground(CFG.input);
  sh.getRange('I10:J16').setBackground(CFG.input).setHorizontalAlignment('center');
  sh.getRange('A10:A16').setHorizontalAlignment('center');

  // ผลรวม: ถ้าข้อไหนยังไม่มีคำตอบ น้ำหนักที่เหลือจะถูกปรับให้รวมเป็น 100% เอง
  sh.getRange('A19:C19').setValues([['ผลลัพธ์', 'คะแนน', 'เกรด']]);
  styleHeader(sh.getRange('A19:C19'));
  sh.getRange('A20:A22').setValues([['KPI รวม'], ['ทีมออกแบบ'], ['ทีมพัฒนา']]).setFontWeight('bold');
  sh.getRange('B20').setFormula('=IF(SUM(H10:H16)=0,"",SUM(G10:G16)/SUM(H10:H16))');
  sh.getRange('B21').setFormula('=IF(SUMPRODUCT(H10:H16,I10:I16)=0,"",SUMPRODUCT(G10:G16,I10:I16)/SUMPRODUCT(H10:H16,I10:I16))');
  sh.getRange('B22').setFormula('=IF(SUMPRODUCT(H10:H16,J10:J16)=0,"",SUMPRODUCT(G10:G16,J10:J16)/SUMPRODUCT(H10:H16,J10:J16))');
  ['B20', 'B21', 'B22'].forEach(cell => {
    sh.getRange('C' + cell.slice(1)).setFormula(gradeFormula(cell));
  });
  sh.getRange('B20:B22').setNumberFormat('0.00');
  sh.getRange('B20:C20').setFontSize(14).setFontWeight('bold');
  sh.getRange('C20:C22').setHorizontalAlignment('center').setFontWeight('bold');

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
    ' บริษัท · ช่องสีเหลืองคอลัมน์ I–J: 1 = นับในเกรดของทีมนั้น').setFontColor('#5F6B7A');

  const grades = sh.getRange('C20:C22');
  const rules = [['A', '#D9EAD3'], ['B', '#DDEBF7'], ['C', '#FFF2CC'], ['D', '#F4CCCC']].map(g =>
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(g[0]).setBackground(g[1]).setRanges([grades]).build());
  sh.setConditionalFormatRules(rules);

  sh.setColumnWidth(1, 160);
  sh.setColumnWidth(2, 280);
  sh.setColumnWidths(3, 8, 110);
  sh.setFrozenRows(0);
}

function gradeFormula(cell, countCell) {
  return '=IF(' + cell + '="","",IF(' + (countCell || '$B$6') + '<' + CFG.minCompanies + ',"ยังไม่ให้เกรด (ตอบไม่ถึง ' + CFG.minCompanies +
    ' บริษัท)",IFS(' + cell + '>=85,"A",' + cell + '>=70,"B",' + cell + '>=55,"C",TRUE,"D")))';
}

/* ---------------- ชีตข้อเสนอแนะ (ไม่คิดคะแนน) ---------------- */

function buildFeedbackSheet(book) {
  const sh = book.insertSheet(CFG.feedbackSheet);
  const p1 = CFG.part1Sheet, p2 = CFG.part2Sheet;

  sh.getRange('A1:B1').setValues([['ขั้นตอนที่ลูกค้าติด (ข้อ 1.5)', 'จำนวนคำตอบ']]);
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

// ใส่ ID ของชีต KPI ที่ setup สร้าง (อยู่ใน URL ของชีต) ก่อนรัน testSubmit, testSubmitPart3AB, testSubmitInternal, migrateToPart3AB, upgradeAddInternal, organizeFolders, deleteTestRows หรือ clearTestData
const TEST_SHEET_ID = '';

function testForms() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  return [CFG.part1Sheet, CFG.part2Sheet, CFG.part3aSheet, CFG.part3bSheet, CFG.internalSheet].map(n => book.getSheetByName(n)).filter(Boolean)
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
    }
  });
  r.submit();
}

// ส่งคำตอบทดสอบ 5 บริษัท (ชื่อขึ้นต้นด้วย "ทดสอบ")
function testSubmit() {
  const [f1, f2] = testForms();
  [
    ['ทดสอบ A', 'ผู้ทดสอบ 1', 'IR Manager', 5, 6, 6, 4, 'สีและฟอนต์', 'ทดสอบความเห็น'],
    ['ทดสอบ A', 'ผู้ทดสอบ 2', 'CFO', 3, 4, 5, null, 'แนวทางดีไซน์', ''],
    ['ทดสอบ B', 'ผู้ทดสอบ 3', 'IR Manager', 4, 5, 6, 3, 'ไม่ติดเลย', ''],
    ['ทดสอบ C', 'ผู้ทดสอบ 4', 'Marketing', 5, 6, 7, 5, 'โครงหน้าแรก', ''],
    ['ทดสอบ D', 'ผู้ทดสอบ 5', 'CEO', 4, 5, 5, null, 'สีและฟอนต์', ''],
    ['ทดสอบ E', 'ผู้ทดสอบ 6', 'IR Manager', 2, 3, 4, 2, 'โครงสร้างหลัก', ''],
  ].forEach(v => answer(f1, v));
  [
    ['ทดสอบ A', 'ผู้ทดสอบ 1', 4, 'ไม่ต้องเลย', 9, 'ทดสอบข้อเสนอแนะ'],
    ['ทดสอบ B', 'ผู้ทดสอบ 3', 5, 'นิดหน่อย', 10, ''],
    ['ทดสอบ C', 'ผู้ทดสอบ 4', 4, 'ไม่ต้องเลย', 8, ''],
    ['ทดสอบ D', 'ผู้ทดสอบ 5', 3, 'เยอะ', 6, ''],
    ['ทดสอบ E', 'ผู้ทดสอบ 6', 4, 'นิดหน่อย', 7, ''],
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
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3aSheet, CFG.part3bSheet, CFG.internalSheet].forEach(n => {
    const sh = book.getSheetByName(n);
    if (sh && sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
  });
  book.getSheetByName(CFG.linkSheet).getRange('A4:A' + (3 + CFG.linkRows)).clearContent();
}

/* ---------------- ตอนที่ 3A/3B: Art Director ---------------- */

const TIMING = ['ตรงเวลา', 'ช้าเล็กน้อย', 'ช้ามาก'];
const WITHIN = ['ไม่เกินที่ตกลง', 'เกินที่ตกลง'];

// ตอน 3A: A เวลา, B บริษัท, C ชื่อ, D 3A.1, E 3A.2, F 3A.3, G 3A.4, H 3A.5, I 3A.6, J 3A.7
function buildPart3A() {
  const f = baseForm('แบบประเมินลูกค้า IR Plus · ตอนที่ 3A',
    'ตอนนี้ถามหลังทีมนำเสนอคอนเซ็ปต์และแนวทางดีไซน์ให้คุณ ใช้เวลาไม่เกิน 1 นาที');
  f.addSectionHeaderItem().setTitle('ข้อมูลผู้ตอบ');
  const company = f.addTextItem().setTitle('บริษัท').setRequired(true);
  f.addTextItem().setTitle('ชื่อผู้ตอบ');
  f.addSectionHeaderItem().setTitle('คอนเซ็ปต์และการนำเสนอ');
  scale(f, '3A.1 คอนเซ็ปต์สะท้อนตัวตนบริษัทได้ดี', 1, 7, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  scale(f, '3A.2 แนวทางดีไซน์ดูน่าเชื่อถือในระดับบริษัทจดทะเบียน', 1, 5, 'ไม่น่าเชื่อถือ', 'น่าเชื่อถือมาก', true);
  scale(f, '3A.3 ทีมเข้าใจโจทย์และความต้องการของคุณ', 1, 5, 'ไม่เข้าใจเลย', 'เข้าใจมาก', true);
  scale(f, '3A.4 การนำเสนอชัดเจนและเป็นมืออาชีพ', 1, 5, 'ไม่ชัดเลย', 'ชัดมาก', true);
  scale(f, '3A.5 คำแนะนำด้านดีไซน์ช่วยให้คุณตัดสินใจได้', 1, 5, 'ไม่ช่วยเลย', 'ช่วยมาก', true);
  f.addMultipleChoiceItem().setTitle('3A.6 คุณได้รับงานตามเวลาที่ตกลงไว้ไหม')
    .setChoiceValues(TIMING).setRequired(true);
  f.addParagraphTextItem().setTitle('3A.7 ข้อเสนอแนะเพิ่มเติม (ไม่บังคับ)');
  return { form: f, company: company };
}

// ตอน 3B: A เวลา, B บริษัท, C ชื่อ, D 3B.1, E 3B.2, F 3B.3, G 3B.4, H 3B.5, I 3B.6, J 3B.7
function buildPart3B() {
  const f = baseForm('แบบประเมินลูกค้า IR Plus · ตอนที่ 3B',
    'ตอนนี้ถามหลังเว็บไซต์ของคุณขึ้นใช้งานจริง ใช้เวลาไม่เกิน 1 นาที');
  f.addSectionHeaderItem().setTitle('ข้อมูลผู้ตอบ');
  const company = f.addTextItem().setTitle('บริษัท').setRequired(true);
  f.addTextItem().setTitle('ชื่อผู้ตอบ');
  f.addSectionHeaderItem().setTitle('เว็บไซต์ที่ใช้งานจริง');
  scale(f, '3B.1 เว็บจริงตรงกับคอนเซ็ปต์ที่อนุมัติไว้', 1, 5, 'ไม่ตรงเลย', 'ตรงมาก', true);
  scale(f, '3B.2 ใช้งานบนมือถือได้ดี', 1, 5, 'ใช้ยากมาก', 'ใช้ง่ายมาก', true);
  scale(f, '3B.3 นักลงทุนหาข้อมูลสำคัญได้ง่าย', 1, 5, 'ยากมาก', 'ง่ายมาก', true);
  scale(f, '3B.4 ทีมปรับงานตาม feedback ของคุณ โดยยังคงแนวคิดหลักไว้', 1, 5, 'ไม่เห็นด้วยอย่างยิ่ง', 'เห็นด้วยอย่างยิ่ง', true);
  scale(f, '3B.5 คุณภูมิใจที่จะให้นักลงทุนเห็นเว็บนี้แค่ไหน', 0, 10, 'ไม่ภูมิใจเลย', 'ภูมิใจมาก', true);
  f.addMultipleChoiceItem().setTitle('3B.6 จำนวนรอบที่ขอแก้ดีไซน์ เทียบกับที่ตกลงไว้ในสัญญา')
    .setChoiceValues(WITHIN).setRequired(true);
  f.addParagraphTextItem().setTitle('3B.7 ข้อเสนอแนะเพิ่มเติม (ไม่บังคับ)');
  return { form: f, company: company };
}

// สร้างฟอร์ม 3A และ 3B แล้วผูกเข้ากับชีต: รายบริษัทคอลัมน์ K–X, KPI ของ Art Director (แถว 32–53),
// ข้อเสนอแนะ (คอลัมน์ J–T) และลิงก์ในแท็บส่งลิงก์
function addArtDirector(book) {
  const ssId = book.getId();
  const pa = buildPart3A();
  const pb = buildPart3B();
  pa.form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId);
  nameNewResponseSheet(ssId, CFG.part3aSheet);
  pb.form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId);
  nameNewResponseSheet(ssId, CFG.part3bSheet);
  book = SpreadsheetApp.openById(ssId);
  const urlA = prefilledUrl(pa.form, pa.company);
  const urlB = prefilledUrl(pb.form, pb.company);
  const sa = CFG.part3aSheet, sb = CFG.part3bSheet;
  const all = [CFG.part1Sheet, CFG.part2Sheet, sa, sb];
  const last = CFG.rows + 1;

  // รายบริษัท
  const co = book.getSheetByName(CFG.companySheet);
  const names = '{' + all.map(n => col(n, 'B')).join(';') + '}';
  const times = '{' + all.map(n => col(n, 'A')).join(';') + '}';
  co.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER(' + names + ',' + names + '<>"",' +
    times + '>=' + START + ',' + times + '<(' + END + '+1)))),"")');
  co.getRange('K1:X1').setValues([[
    'ผู้ตอบตอน 3A', '3A.1 ตัวตนบริษัท', '3A.2 น่าเชื่อถือ', '3A.3 เข้าใจโจทย์', '3A.4 การนำเสนอ',
    '3A.5 คำแนะนำ', '3A.6 ตรงเวลา (0–100)', 'ผู้ตอบตอน 3B', '3B.1 ตรงคอนเซ็ปต์', '3B.2 มือถือ',
    '3B.3 หาข้อมูลง่าย', '3B.4 ปรับตาม feedback', '3B.5 ความภูมิใจ', '3B.6 ไม่เกินรอบ (%)',
  ]]);
  const rows = [];
  for (let r = 2; r <= last; r++) {
    const a = '$A' + r;
    const ca = col(sa, 'B') + ',' + a + ',' + inRange(sa);
    const cb = col(sb, 'B') + ',' + a + ',' + inRange(sb);
    const blankA = 'OR(' + a + '="",$K' + r + '=0)';
    const blankB = 'OR(' + a + '="",$R' + r + '=0)';
    const avgA = l => '=IF(' + blankA + ',"",IFERROR(AVERAGEIFS(' + col(sa, l) + ',' + ca + '),""))';
    const avgB = l => '=IF(' + blankB + ',"",IFERROR(AVERAGEIFS(' + col(sb, l) + ',' + cb + '),""))';
    const cnt = (c, sheet, l, v) => 'COUNTIFS(' + c + ',' + col(sheet, l) + ',"' + v + '")';
    rows.push([
      '=IF(' + a + '="","",COUNTIFS(' + ca + '))',
      avgA('D'), avgA('E'), avgA('F'), avgA('G'), avgA('H'),
      '=IF(' + blankA + ',"",IFERROR((' + cnt(ca, sa, 'I', TIMING[0]) + '*100+' + cnt(ca, sa, 'I', TIMING[1]) + '*50)/' +
        cnt(ca, sa, 'I', '<>') + ',""))',
      '=IF(' + a + '="","",COUNTIFS(' + cb + '))',
      avgB('D'), avgB('E'), avgB('F'), avgB('G'),
      '=IF(' + blankB + ',"",IFERROR((' + cnt(cb, sb, 'H', '>=9') + '-' + cnt(cb, sb, 'H', '<=6') + ')/' +
        cnt(cb, sb, 'H', '<>') + '*100,""))',
      '=IF(' + blankB + ',"",IFERROR(' + cnt(cb, sb, 'I', WITHIN[0]) + '/' + cnt(cb, sb, 'I', '<>') + '*100,""))',
    ]);
  }
  co.getRange(2, 11, CFG.rows, 14).setFormulas(rows);
  co.getRange('L2:P' + last).setNumberFormat('0.00');
  co.getRange('Q2:Q' + last).setNumberFormat('0');
  co.getRange('S2:V' + last).setNumberFormat('0.00');
  co.getRange('W2:W' + last).setNumberFormat('+0;-0;0');
  co.getRange('X2:X' + last).setNumberFormat('0');
  co.getRange('K2:K' + last).setNumberFormat('0');
  co.getRange('R2:R' + last).setNumberFormat('0');
  styleHeader(co.getRange('K1:X1'));
  co.setColumnWidths(11, 14, 140);

  // KPI ของ Art Director
  const k = book.getSheetByName(CFG.kpiSheet);
  const coRef = "'" + CFG.companySheet + "'!";
  k.getRange('A32').setValue('KPI ของ Art Director (ตอนที่ 3A หลังนำเสนอคอนเซ็ปต์ · 3B หลังเว็บขึ้นจริง)')
    .setFontSize(14).setFontWeight('bold');
  k.getRange('A33:A34').setValues([['บริษัทที่ตอบตอนที่ 3A'], ['บริษัทที่ตอบตอนที่ 3B']]).setFontWeight('bold');
  k.getRange('B33').setFormula('=COUNTIF(' + coRef + 'K2:K' + last + ',">0")');
  k.getRange('B34').setFormula('=COUNTIF(' + coRef + 'R2:R' + last + ',">0")');
  k.getRange('A36:I36').setValues([[
    'ข้อ', 'ตัวชี้วัด', 'ค่าที่ได้', 'เป้าหมาย', 'คะแนน (0–100)', 'น้ำหนัก',
    'คะแนน × น้ำหนัก', 'น้ำหนักที่ใช้', 'ทีมพัฒนา',
  ]]);
  styleHeader(k.getRange('A36:I36'));
  const avgFmt = '0.00', intFmt = '0', npsFmt = '+0;-0;0';
  const metrics = [
    ['3A.1', 'คอนเซ็ปต์สะท้อนตัวตนบริษัท (เฉลี่ยจาก 7)', 'L', 5.5, 0.15, 0, avgFmt],
    ['3A.2', 'ความน่าเชื่อถือ (เฉลี่ยจาก 5)', 'M', 4, 0.10, 0, avgFmt],
    ['3A.3', 'เข้าใจโจทย์ (เฉลี่ยจาก 5)', 'N', 4, 0.075, 0, avgFmt],
    ['3A.4', 'การนำเสนอ (เฉลี่ยจาก 5)', 'O', 4, 0.05, 0, avgFmt],
    ['3A.5', 'คำแนะนำด้านดีไซน์ (เฉลี่ยจาก 5)', 'P', 4, 0.05, 0, avgFmt],
    ['3A.6', 'ตรงเวลา (0–100)', 'Q', 80, 0.075, 0, intFmt],
    ['3B.1', 'เว็บจริงตรงคอนเซ็ปต์ (เฉลี่ยจาก 5)', 'S', 4, 0.10, 1, avgFmt],
    ['3B.2', 'ใช้งานบนมือถือ (เฉลี่ยจาก 5)', 'T', 4, 0.075, 0, avgFmt],
    ['3B.3', 'นักลงทุนหาข้อมูลง่าย (เฉลี่ยจาก 5)', 'U', 4, 0.075, 0, avgFmt],
    ['3B.4', 'ปรับตาม feedback (เฉลี่ยจาก 5)', 'V', 4, 0.05, 0, avgFmt],
    ['3B.5', 'ความภูมิใจ (แบบ NPS)', 'W', 30, 0.10, 0, npsFmt],
    ['3B.6', 'รอบแก้ไม่เกินที่ตกลง (% ของบริษัท)', 'X', 80, 0.10, 0, intFmt],
  ];
  metrics.forEach((m, i) => {
    const r = 37 + i;
    k.getRange(r, 1, 1, 2).setValues([[m[0], m[1]]]);
    k.getRange(r, 3).setFormula('=IFERROR(AVERAGE(' + coRef + m[2] + '2:' + m[2] + last + '),"")');
    k.getRange(r, 4).setValue(m[3]);
    k.getRange(r, 5).setFormula('=IF(C' + r + '="","",MAX(0,MIN(100,C' + r + '/D' + r + '*100)))');
    k.getRange(r, 6).setValue(m[4]);
    k.getRange(r, 7).setFormula('=IF(E' + r + '="",0,E' + r + '*F' + r + ')');
    k.getRange(r, 8).setFormula('=IF(E' + r + '="",0,F' + r + ')');
    k.getRange(r, 9).setValue(m[5]);
    k.getRange(r, 3, 1, 2).setNumberFormat(m[6]);
  });
  k.getRange('B49').setValue('รวมน้ำหนัก');
  k.getRange('F49').setFormula('=SUM(F37:F48)');
  k.getRange('A49:I49').setFontWeight('bold').setBackground(CFG.soft);
  k.getRange('E37:E48').setNumberFormat('0.0');
  k.getRange('F37:F49').setNumberFormat('0.0%');
  k.getRange('G37:G48').setNumberFormat('0.00');
  k.getRange('H37:H48').setNumberFormat('0.0%');
  k.getRange('D37:D48').setBackground(CFG.input);
  k.getRange('F37:F48').setBackground(CFG.input);
  k.getRange('I37:I48').setBackground(CFG.input).setHorizontalAlignment('center');
  k.getRange('A37:A48').setHorizontalAlignment('center');

  k.getRange('A51:C51').setValues([['ผลลัพธ์', 'คะแนน', 'เกรด']]);
  styleHeader(k.getRange('A51:C51'));
  k.getRange('A52').setValue('Art Director').setFontWeight('bold');
  k.getRange('B52').setFormula('=IF(SUM(H37:H48)=0,"",SUM(G37:G48)/SUM(H37:H48))').setNumberFormat('0.00');
  k.getRange('C52').setFormula(gradeFormula('B52', '$B$33'));
  k.getRange('B52:C52').setFontSize(14).setFontWeight('bold');
  k.getRange('C52').setHorizontalAlignment('center');
  k.getRange('A53').setValue('ถ้ายังไม่มีคำตอบตอน 3B คิดจาก 3A อย่างเดียว · ข้อ 3B.1 นับในเกรดทีมพัฒนาด้วย (คอลัมน์ I = 1) · ' +
    'ข้อ 3A.7 และ 3B.7 ไม่คิดคะแนน ดูในแท็บข้อเสนอแนะ').setFontColor('#5F6B7A');

  // เกรดทีมพัฒนา: รวมข้อ 3B.1 เข้าไปด้วย
  const devW = 'SUMPRODUCT(H10:H16,J10:J16)+SUMPRODUCT(H37:H48,I37:I48)';
  const devS = 'SUMPRODUCT(G10:G16,J10:J16)+SUMPRODUCT(G37:G48,I37:I48)';
  k.getRange('B22').setFormula('=IF(' + devW + '=0,"",(' + devS + ')/(' + devW + '))');

  const rules = k.getConditionalFormatRules().filter(rule => rule.getRanges().every(g => g.getRow() < 32));
  [['A', '#D9EAD3'], ['B', '#DDEBF7'], ['C', '#FFF2CC'], ['D', '#F4CCCC']].forEach(g => rules.push(
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(g[0]).setBackground(g[1])
      .setRanges([k.getRange('C52')]).build()));
  k.setConditionalFormatRules(rules);
  k.setColumnWidth(9, 110);

  // ข้อเสนอแนะ
  const fb = book.getSheetByName(CFG.feedbackSheet);
  const comments = (sheet, cell) => fb.getRange(cell).setFormula('=IFERROR(FILTER({' + col(sheet, 'B') + ',' + col(sheet, 'J') +
    '},' + col(sheet, 'J') + '<>"",' + col(sheet, 'A') + '>=' + START + ',' + col(sheet, 'A') + '<(' + END + '+1)),"ยังไม่มีความเห็น")');
  fb.getRange('J1:K1').setValues([['บริษัท', 'ข้อเสนอแนะหลังนำเสนอคอนเซ็ปต์ (ข้อ 3A.7)']]);
  comments(sa, 'J2');
  fb.getRange('M1:N1').setValues([['บริษัท', 'ข้อเสนอแนะหลังเว็บขึ้นจริง (ข้อ 3B.7)']]);
  comments(sb, 'M2');
  const counts = (sheet, colLetter, firstCol, title, values) => {
    fb.getRange(1, firstCol, 1, 2).setValues([[title, 'จำนวนคำตอบ']]);
    styleHeader(fb.getRange(1, firstCol, 1, 2));
    values.forEach((v, i) => {
      const r = 2 + i;
      fb.getRange(r, firstCol).setValue(v);
      fb.getRange(r, firstCol + 1).setFormula('=COUNTIFS(' + col(sheet, colLetter) + ',' +
        fb.getRange(r, firstCol).getA1Notation() + ',' + inRange(sheet) + ')');
    });
  };
  counts(sa, 'I', 16, 'ได้งานตามเวลา (ข้อ 3A.6)', TIMING);
  counts(sb, 'I', 19, 'รอบแก้เทียบที่ตกลง (ข้อ 3B.6)', WITHIN);
  [fb.getRange('J1:K1'), fb.getRange('M1:N1')].forEach(styleHeader);
  fb.setColumnWidth(10, 180);
  fb.setColumnWidth(11, 320);
  fb.setColumnWidth(13, 180);
  fb.setColumnWidth(14, 320);
  fb.setColumnWidth(16, 200);
  fb.setColumnWidth(19, 200);
  fb.getRange('K:K').setWrap(true);
  fb.getRange('N:N').setWrap(true);

  // ส่งลิงก์: คอลัมน์ D–E เป็นลิงก์ 3A/3B, ตารางลิงก์ฟอร์มย้ายไปคอลัมน์ G–H
  const ln = book.getSheetByName(CFG.linkSheet);
  const lastLink = 3 + CFG.linkRows;
  const forms12 = ln.getRange('E4:F7').getValues();
  ln.getRange('D3:I' + lastLink).clear();
  ln.getRange('D3:E3').setValues([['ลิงก์ตอนที่ 3A (ส่ง 2–3 วันทำการหลังนำเสนอคอนเซ็ปต์)',
    'ลิงก์ตอนที่ 3B (ส่ง 3–5 วันทำการหลังเว็บขึ้นจริง)']]);
  styleHeader(ln.getRange('D3:E3'));
  const links = [];
  for (let r = 4; r <= lastLink; r++) {
    links.push([urlA, urlB].map(u => '=IF($A' + r + '="","",SUBSTITUTE("' + u + '","' + CFG.placeholder +
      '",ENCODEURL(TRIM($A' + r + '))))'));
  }
  ln.getRange(4, 4, CFG.linkRows, 2).setFormulas(links);
  ln.getRange('G3:H3').setValues([['ไฟล์', 'ลิงก์']]);
  styleHeader(ln.getRange('G3:H3'));
  ln.getRange('G4:H11').setValues(forms12.concat([
    ['ฟอร์มตอนที่ 3A (สำหรับลูกค้า)', pa.form.getPublishedUrl()],
    ['ฟอร์มตอนที่ 3A (แก้ไขคำถาม/ธีม)', pa.form.getEditUrl()],
    ['ฟอร์มตอนที่ 3B (สำหรับลูกค้า)', pb.form.getPublishedUrl()],
    ['ฟอร์มตอนที่ 3B (แก้ไขคำถาม/ธีม)', pb.form.getEditUrl()],
  ]));
  ln.setColumnWidths(4, 2, 320);
  ln.setColumnWidth(6, 24);
  ln.setColumnWidth(7, 220);
  ln.setColumnWidth(8, 320);

  // ย้ายฟอร์มเข้าโฟลเดอร์เดียวกับชีต และจัดแท็บ
  const parents = DriveApp.getFileById(ssId).getParents();
  if (parents.hasNext()) {
    const folder = parents.next();
    [pa.form, pb.form].forEach(f => DriveApp.getFileById(f.getId()).moveTo(folder));
  }
  [sa, sb].forEach(n => {
    const sh = book.getSheetByName(n);
    book.setActiveSheet(sh);
    book.moveActiveSheet(book.getNumSheets());
    sh.setTabColor('#9AA7B5');
  });
  book.setActiveSheet(k);

  Logger.log('ฟอร์มตอนที่ 3A (ส่งลูกค้า): ' + pa.form.getPublishedUrl());
  Logger.log('ฟอร์มตอนที่ 3A (แก้ไข): ' + pa.form.getEditUrl());
  Logger.log('ฟอร์มตอนที่ 3B (ส่งลูกค้า): ' + pb.form.getPublishedUrl());
  Logger.log('ฟอร์มตอนที่ 3B (แก้ไข): ' + pb.form.getEditUrl());
}

// ใช้กับชีตที่มีฟอร์มตอนที่ 3 รุ่นเดิม (ฟอร์มเดียว): ถอดฟอร์มเดิมออก (ย้ายไปถังขยะ) แล้วสร้าง 3A/3B แทน
// หยุดทันทีถ้าฟอร์มเดิมมีคำตอบ เพื่อไม่ให้ข้อมูลหาย
function migrateToPart3AB() {
  let book = SpreadsheetApp.openById(TEST_SHEET_ID);
  if (book.getSheetByName(CFG.part3aSheet)) throw new Error('ชีตนี้มีตอนที่ 3A แล้ว');
  const old = book.getSheetByName('คำตอบตอน3');
  if (old) {
    const form = FormApp.openByUrl(old.getFormUrl());
    if (form.getResponses().length) throw new Error('ฟอร์มตอนที่ 3 เดิมมีคำตอบอยู่ ยกเลิกเพื่อไม่ให้ข้อมูลหาย');
    form.removeDestination();
    book.deleteSheet(old);
    DriveApp.getFileById(form.getId()).setTrashed(true);
  }
  book.getSheetByName(CFG.kpiSheet).getRange('A32:J60').clear();
  book.getSheetByName(CFG.feedbackSheet).getRange('J1:U20').clear();
  addArtDirector(SpreadsheetApp.openById(TEST_SHEET_ID));
}

// ส่งคำตอบทดสอบตอนที่ 3A (5 บริษัท) และ 3B (3 บริษัท)
function testSubmitPart3AB() {
  const book = SpreadsheetApp.openById(TEST_SHEET_ID);
  const fa = FormApp.openByUrl(book.getSheetByName(CFG.part3aSheet).getFormUrl());
  const fb = FormApp.openByUrl(book.getSheetByName(CFG.part3bSheet).getFormUrl());
  [
    ['ทดสอบ A', 'ผู้ทดสอบ 1', 6, 4, 5, 4, 4, 'ตรงเวลา', 'ทดสอบความเห็น 3A'],
    ['ทดสอบ A', 'ผู้ทดสอบ 2', 5, 4, 4, 3, 4, 'ช้าเล็กน้อย', ''],
    ['ทดสอบ B', 'ผู้ทดสอบ 3', 7, 5, 5, 5, 5, 'ตรงเวลา', ''],
    ['ทดสอบ C', 'ผู้ทดสอบ 4', 5, 3, 4, 4, 3, 'ช้ามาก', ''],
    ['ทดสอบ D', 'ผู้ทดสอบ 5', 6, 4, 4, 5, 4, 'ตรงเวลา', ''],
    ['ทดสอบ E', 'ผู้ทดสอบ 6', 4, 4, 3, 4, 4, 'ตรงเวลา', ''],
  ].forEach(v => answer(fa, v));
  [
    ['ทดสอบ A', 'ผู้ทดสอบ 1', 4, 4, 5, 4, 9, 'ไม่เกินที่ตกลง', 'ทดสอบความเห็น 3B'],
    ['ทดสอบ B', 'ผู้ทดสอบ 3', 5, 5, 4, 5, 10, 'ไม่เกินที่ตกลง', ''],
    ['ทดสอบ C', 'ผู้ทดสอบ 4', 3, 4, 4, 3, 6, 'เกินที่ตกลง', ''],
  ].forEach(v => answer(fb, v));
}

/* ---------------- ประเมินภายใน (Sales, PM, Dev, หัวหน้างาน, ผู้ออกแบบ) ---------------- */
// ข้อมูลประกอบ ไม่นับในเกรดทางการ (เกรดทางการมาจากลูกค้าเท่านั้น)

const ROLES = ['Sales', 'PM', 'Dev', 'หัวหน้างาน', 'ผู้ออกแบบ (ประเมินตัวเอง)'];
const ON_TIME = ['ทันทุกครั้ง', 'ช้าบางครั้ง', 'ช้าบ่อย'];
const REPEAT = ['มี', 'ไม่มี', 'ยังไม่ทราบ'];
const BOUNCE = ['0 ครั้ง', '1–2 ครั้ง', '3 ครั้งขึ้นไป'];

// คอลัมน์ในชีตคำตอบภายใน: A เวลา, B บริษัท/โปรเจกต์, C ผู้ประเมิน, D บทบาท,
// E–I S.1–S.5, J–M P.1–P.4, N–Q D.1–D.4, R–X H.1–H.7, Y–Z X.1–X.2
function buildInternalForm() {
  const f = baseForm('แบบประเมินภายใน IR Plus · งาน Art Director',
    'สำหรับทีมภายในเท่านั้น ห้ามส่งให้ลูกค้า\nผลใช้ประกอบการพัฒนางาน ไม่นับในเกรดทางการ');
  f.setConfirmationMessage('บันทึกแล้ว ขอบคุณครับ');
  f.addTextItem().setTitle('บริษัทหรือโปรเจกต์').setRequired(true)
    .setHelpText('ใช้ชื่อเดียวกับที่ส่งให้ลูกค้า · หัวหน้างานที่ประเมินรายไตรมาสพิมพ์ "ภาพรวมไตรมาส"');
  f.addTextItem().setTitle('ชื่อผู้ประเมิน').setRequired(true);
  const role = f.addMultipleChoiceItem().setTitle('บทบาทของคุณ').setRequired(true);

  const pSales = f.addPageBreakItem().setTitle('Sales');
  scale(f, 'S.1 AD เข้าใจ brief ที่ Sales ส่งต่อ', 1, 5, 'ไม่เข้าใจเลย', 'เข้าใจมาก', true);
  scale(f, 'S.2 คอนเซ็ปต์หรือเดโมช่วยในการขายหรือโน้มน้าวลูกค้า', 1, 5, 'ไม่ช่วยเลย', 'ช่วยมาก', true);
  f.addMultipleChoiceItem().setTitle('S.3 งานนำเสนอพร้อมทันนัดลูกค้า').setChoiceValues(ON_TIME).setRequired(true);
  f.addMultipleChoiceItem().setTitle('S.4 ลูกค้าเดิมกลับมาใช้บริการหรือชมงานดีไซน์').setChoiceValues(REPEAT).setRequired(true);
  f.addParagraphTextItem().setTitle('S.5 ความเห็น (ไม่บังคับ)');

  const pPM = f.addPageBreakItem().setTitle('PM').setGoToPage(FormApp.PageNavigationType.SUBMIT);
  f.addMultipleChoiceItem().setTitle('P.1 ส่งงานตาม timeline').setChoiceValues(TIMING).setRequired(true);
  f.addMultipleChoiceItem().setTitle('P.2 รอบแก้ดีไซน์เทียบกับที่ตกลง').setChoiceValues(WITHIN).setRequired(true);
  scale(f, 'P.3 ประสานงานกับ PC และทีม Content', 1, 5, 'ไม่ดีเลย', 'ดีมาก', true);
  f.addParagraphTextItem().setTitle('P.4 ความเห็น (ไม่บังคับ)');

  const pDev = f.addPageBreakItem().setTitle('Dev').setGoToPage(FormApp.PageNavigationType.SUBMIT);
  scale(f, 'D.1 ไฟล์ handoff ครบและใช้งานได้', 1, 5, 'ไม่ครบเลย', 'ครบมาก', true);
  scale(f, 'D.2 ดีไซน์พัฒนาได้จริงโดยไม่ต้องปรับมาก', 1, 5, 'ต้องปรับมาก', 'ทำได้ตามดีไซน์', true);
  f.addMultipleChoiceItem().setTitle('D.3 ตีกลับให้แก้ดีไซน์กี่ครั้ง').setChoiceValues(BOUNCE).setRequired(true);
  f.addParagraphTextItem().setTitle('D.4 ความเห็น (ไม่บังคับ)');

  const pHead = f.addPageBreakItem().setTitle('หัวหน้างาน').setGoToPage(FormApp.PageNavigationType.SUBMIT);
  scale(f, 'H.1 คุณภาพงานผ่าน checklist รีวิวภายใน', 1, 5, 'ไม่ผ่าน', 'ผ่านครบ', true);
  scale(f, 'H.2 มาตรฐาน UX/UI (Responsive, Accessibility, Design System)', 1, 5, 'ไม่ได้มาตรฐาน', 'ได้มาตรฐานครบ', true);
  scale(f, 'H.3 บริหารเวลาเมื่อมีหลายโปรเจกต์', 1, 5, 'ไม่ดีเลย', 'ดีมาก', true);
  scale(f, 'H.4 Review, approve และพัฒนางานของน้องในทีม', 1, 5, 'ไม่ดีเลย', 'ดีมาก', true);
  scale(f, 'H.5 งานใช้เป็น portfolio ของบริษัทได้', 1, 5, 'ไม่ได้เลย', 'ได้แน่นอน', true);
  scale(f, 'H.6 อัปเดตแนวคิด creative ให้ทันเทรนด์', 1, 5, 'ไม่ทันเลย', 'ทันมาก', true);
  f.addParagraphTextItem().setTitle('H.7 ความเห็น (ไม่บังคับ)');

  const pSelf = f.addPageBreakItem().setTitle('ผู้ออกแบบ (ประเมินตัวเอง)')
    .setHelpText('ส่วนนี้ไม่มีคะแนน').setGoToPage(FormApp.PageNavigationType.SUBMIT);
  f.addParagraphTextItem().setTitle('X.1 อุปสรรคหรือสิ่งที่ต้องการความช่วยเหลือ');
  f.addParagraphTextItem().setTitle('X.2 สิ่งที่ทำได้ดีในงานนี้');

  const pages = [pSales, pPM, pDev, pHead, pSelf];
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
  const three = (l, opts) => '=IFERROR((' + cnt(l, opts[0]) + '*100+' + cnt(l, opts[1]) + '*50)/' + cnt(l, '<>') + ',"")';
  const share = (l, yes, no) => '=IFERROR(' + cnt(l, yes) + '/(' + (no ? cnt(l, yes) + '+' + cnt(l, no) : cnt(l, '<>')) + ')*100,"")';

  const sh = book.insertSheet(CFG.internalTab);
  sh.getRange('A1').setValue('ประเมินภายใน: งาน Art Director').setFontSize(16).setFontWeight('bold');
  sh.getRange('A2').setValue('ข้อมูลประกอบ ไม่นับในเกรดทางการ · ใช้ช่วงวันที่เดียวกับแท็บ KPI · แก้ได้เฉพาะช่องสีเหลือง')
    .setFontColor('#5F6B7A');
  sh.getRange('A4:F4').setValues([['บทบาท', 'ข้อ', 'ตัวชี้วัด', 'ค่าที่ได้', 'เป้าหมาย', 'คะแนน (0–100)']]);
  styleHeader(sh.getRange('A4:F4'));
  const avgFmt = '0.00', intFmt = '0';
  const metrics = [
    ['Sales', 'S.1', 'เข้าใจ brief (เฉลี่ยจาก 5)', avg('E'), 4, avgFmt],
    ['Sales', 'S.2', 'ช่วยการขาย (เฉลี่ยจาก 5)', avg('F'), 4, avgFmt],
    ['Sales', 'S.3', 'ทันนัดลูกค้า (0–100)', three('G', ON_TIME), 80, intFmt],
    ['Sales', 'S.4', 'ลูกค้าเดิมกลับมาหรือชม (%)', share('H', REPEAT[0], REPEAT[1]), 50, intFmt],
    ['PM', 'P.1', 'ตรง timeline (0–100)', three('J', TIMING), 80, intFmt],
    ['PM', 'P.2', 'รอบแก้ไม่เกินที่ตกลง (%)', share('K', WITHIN[0]), 80, intFmt],
    ['PM', 'P.3', 'ประสานงาน PC/Content (เฉลี่ยจาก 5)', avg('L'), 4, avgFmt],
    ['Dev', 'D.1', 'ไฟล์ handoff (เฉลี่ยจาก 5)', avg('N'), 4, avgFmt],
    ['Dev', 'D.2', 'พัฒนาได้จริง (เฉลี่ยจาก 5)', avg('O'), 4, avgFmt],
    ['Dev', 'D.3', 'ไม่ต้องตีกลับ (0–100)', three('P', BOUNCE), 80, intFmt],
    ['หัวหน้างาน', 'H.1', 'คุณภาพตาม checklist (เฉลี่ยจาก 5)', avg('R'), 4, avgFmt],
    ['หัวหน้างาน', 'H.2', 'มาตรฐาน UX/UI (เฉลี่ยจาก 5)', avg('S'), 4, avgFmt],
    ['หัวหน้างาน', 'H.3', 'บริหารเวลา (เฉลี่ยจาก 5)', avg('T'), 4, avgFmt],
    ['หัวหน้างาน', 'H.4', 'ดูแลงานน้องในทีม (เฉลี่ยจาก 5)', avg('U'), 4, avgFmt],
    ['หัวหน้างาน', 'H.5', 'ใช้เป็น portfolio ได้ (เฉลี่ยจาก 5)', avg('V'), 4, avgFmt],
    ['หัวหน้างาน', 'H.6', 'ทันเทรนด์ (เฉลี่ยจาก 5)', avg('W'), 4, avgFmt],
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
  const roleRows = [['F5:F8'], ['F9:F11'], ['F12:F14'], ['F15:F20']];
  ROLES.forEach((role, i) => {
    const r = 5 + i;
    sh.getRange(r, 8).setValue(role);
    sh.getRange(r, 9).setFormula('=' + cnt('D', role));
    sh.getRange(r, 10).setFormula(i < 4 ? '=IFERROR(AVERAGE(' + roleRows[i][0] + '),"")' : '="ไม่คิดคะแนน"');
  });
  sh.getRange('H10:J10').setValues([['คะแนนจากภายใน', '', '']]);
  sh.getRange('J10').setFormula('=IFERROR(AVERAGE(J5:J8),"")');
  sh.getRange('H10:J10').setFontWeight('bold').setBackground(CFG.soft);
  sh.getRange('J5:J10').setNumberFormat('0.00');
  sh.getRange('J10').setFontSize(14);

  // ความเห็น
  sh.getRange('A23:D23').setValues([['บริษัทหรือโปรเจกต์', 'ผู้ประเมิน', 'บทบาท', 'ความเห็น']]);
  styleHeader(sh.getRange('A23:D23'));
  const text = 'TRIM(' + ['I', 'M', 'Q', 'X', 'Y', 'Z'].map(l => col(R, l)).join('&" "&') + ')';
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
  sh.setColumnWidths(9, 2, 130);

  // คะแนนจากภายในในแท็บ KPI วางใต้เกรด AD
  const k = book.getSheetByName(CFG.kpiSheet);
  k.getRange('A55').setValue('คะแนนจากภายใน').setFontWeight('bold');
  k.getRange('B55').setFormula("='" + CFG.internalTab + "'!J10").setNumberFormat('0.00').setFontWeight('bold');
  k.getRange('C55').setValue('ข้อมูลประกอบ ไม่นับเกรด').setFontColor('#5F6B7A');
  k.getRange('A56').setValue('ถ้าคะแนนจากลูกค้าและจากภายในต่างกันมาก ใช้เป็นจุดเริ่มคุยกัน รายละเอียดอยู่ในแท็บ "ประเมินภายใน"')
    .setFontColor('#5F6B7A');

  // ลิงก์
  const ln = book.getSheetByName(CFG.linkSheet);
  ln.getRange('G12:H13').setValues([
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
  const row = (company, name, role, s, p, dv, h, x) => [company, name, role]
    .concat(s || blank(5), p || blank(4), dv || blank(4), h || blank(7), x || blank(2));
  [
    row('ทดสอบ A', 'ผู้ทดสอบ Sales 1', 'Sales', [4, 5, 'ทันทุกครั้ง', 'มี', 'ทดสอบความเห็น Sales']),
    row('ทดสอบ B', 'ผู้ทดสอบ Sales 2', 'Sales', [3, 4, 'ช้าบางครั้ง', 'ไม่มี', null]),
    row('ทดสอบ A', 'ผู้ทดสอบ PM 1', 'PM', null, ['ตรงเวลา', 'ไม่เกินที่ตกลง', 4, null]),
    row('ทดสอบ C', 'ผู้ทดสอบ PM 2', 'PM', null, ['ช้าเล็กน้อย', 'เกินที่ตกลง', 5, null]),
    row('ทดสอบ A', 'ผู้ทดสอบ Dev', 'Dev', null, null, [4, 3, '1–2 ครั้ง', 'ทดสอบความเห็น Dev']),
    row('ทดสอบ ภาพรวมไตรมาส', 'ผู้ทดสอบ หัวหน้า', 'หัวหน้างาน', null, null, null, [4, 4, 5, 3, 4, 4, null]),
    row('ทดสอบ A', 'ผู้ทดสอบ ผู้ออกแบบ', 'ผู้ออกแบบ (ประเมินตัวเอง)', null, null, null, null, ['ทดสอบอุปสรรค', 'ทดสอบจุดดี']),
  ].forEach(v => answer(f, v));
}

/* ---------------- จัดโฟลเดอร์ ---------------- */

const FOLDERS = { customer: '1. ฟอร์มลูกค้า', internal: '2. ฟอร์มภายใน (ห้ามส่งลูกค้า)' };

function subFolder(parent, name) {
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

// แยกฟอร์มลูกค้าและฟอร์มภายในไว้คนละโฟลเดอร์ ชีต KPI อยู่ที่โฟลเดอร์หลัก รันซ้ำได้ ไม่สร้างโฟลเดอร์ซ้ำ
function organizeFolders(book) {
  book = (book && book.getId) ? book : SpreadsheetApp.openById(TEST_SHEET_ID);
  const root = DriveApp.getFileById(book.getId()).getParents().next();
  const target = {};
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3aSheet, CFG.part3bSheet].forEach(n => { target[n] = FOLDERS.customer; });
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
  [CFG.part1Sheet, CFG.part2Sheet, CFG.part3aSheet, CFG.part3bSheet, CFG.internalSheet].forEach(n => {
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
