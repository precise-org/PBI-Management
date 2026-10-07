// Parse + validate BU102_RnD_List_Data.xlsx into the payload rnd_sync_apply() expects.
// Shared by the Edge Function (index.ts) and the local loader (BU102/tools/rnd_sync_local.mjs) so both
// apply exactly the same rules. Sheet layout comes from BU102/tools/gen_rnd_list_data.py:
// row 3 = headers, data from row 4. Invalid rows are skipped and reported in `issues`, never guessed.

export const STEPS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A', '10B'];
const TYPES = ['กิ่งพันธุ์', 'เมล็ด'];
const CYCLES = ['C0', 'C1', 'C2', 'C3'];
const STATUS = ['รอ Production ยืนยันรับ', 'Production รับแล้ว', 'ตีกลับ'];
const MIGRATED = 'ข้อมูลเดิม';   // note prefix of rows moved from the old workbook (steps may be blank)

// computed columns in the workbook — read for nothing, so an older layout without them is fine
const CALC_HEADERS = new Set(['ชื่อสายพันธุ์', 'อัตราขยาย', 'นับเป็น', 'True-to-type', 'Rooting', 'เดือนที่นับยอด', 'ขวดที่นับยอด']);

// field order per sheet = the r[i] indexes used below
const HEAD = {
  'M1_สายพันธุ์': ['รหัสสายพันธุ์', 'ชื่อวิทยาศาสตร์', 'ชื่อไทย', 'ใช้งานอยู่'],
  'M3_สูตรอาหาร': ['สูตรอาหาร', 'ใช้กับขั้น (ถ้ารู้)'],
  'M4_เป้าหมายKPI': ['ตัวชี้วัด', 'ขอบเขตขั้นตอน', 'เป้าหมาย'],
  'D1_ลงทะเบียนLot': ['รหัส Lot', 'รหัสสายพันธุ์', 'ชื่อสายพันธุ์', 'ประเภทเนื้อเยื่อ', 'วันที่เริ่มเพาะ', 'จำนวนขวดเริ่มต้น',
                      'สูตรอาหารเริ่มต้น', 'แหล่งที่มา', 'ผู้บันทึก', 'หมายเหตุ'],
  'D2_ย้ายขั้น': ['รหัส Lot', 'Cycle', 'วันที่ย้าย', 'ย้ายจากขั้น', 'ย้ายเข้าขั้น', 'ขวดดีที่นำมาย้าย', 'ขวดที่ได้ในขั้นใหม่',
                 'สูตรอาหารในขั้นใหม่', 'อัตราขยาย', 'ผู้บันทึก', 'หมายเหตุ'],
  'D3_ขวดเสีย': ['รหัส Lot', 'Cycle', 'วันที่ทิ้ง', 'ขั้นที่พบ', 'ประเภทการเสีย', 'จำนวนขวดที่ทิ้ง', 'นับเป็น', 'ผู้บันทึก', 'หมายเหตุ'],
  'D4_True-to-type': ['รหัส Lot', 'Cycle', 'วันที่ได้ผลตรวจ', 'ขั้นที่เก็บตัวอย่าง', 'วิธีตรวจ', 'จำนวนตัวอย่างที่ตรวจ',
                      'จำนวนที่ตรงพันธุ์', 'True-to-type', 'ผู้ตรวจ / หน่วยตรวจ', 'เลขที่รายงานผล', 'หมายเหตุ'],
  'D5_Rooting': ['รหัส Lot', 'Cycle', 'วันที่ประเมิน', 'จำนวนขวดที่ประเมิน', 'ขวดที่ออกรากผ่านเกณฑ์', 'Rooting',
                 'เกณฑ์ที่ใช้ตัดสิน', 'ผู้ประเมิน', 'หมายเหตุ'],
  'D6_ส่งมอบ': ['เลขที่ใบส่งมอบ', 'รหัส Lot', 'Cycle', 'วันที่ส่ง', 'ส่งจากขั้นที่', 'จำนวนขวดที่ส่ง', 'ผู้ส่ง (R&D)', 'สถานะ',
               'วันที่ Production รับ', 'จำนวนขวดที่รับจริง', 'ผู้รับ (Production)', 'เดือนที่นับยอด', 'ขวดที่นับยอด', 'หมายเหตุ'],
  'D7_ปิดLot': ['รหัส Lot', 'วันที่ปิด Lot', 'ขั้นสุดท้ายที่อยู่', 'ผลการปิด', 'ขวดที่เหลือ ณ วันปิด', 'ผู้อนุมัติ', 'หมายเหตุ'],
};

function str(v) {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}
function stepOf(v) {
  const s = str(v).toUpperCase();
  return /^\d+(\.0+)?$/.test(s) ? String(parseInt(s, 10)) : s;
}
// Excel serial or "dd/mm/yyyy" / "yyyy-mm-dd" text -> "yyyy-mm-dd" (no time zone involved)
function dateOf(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number' && isFinite(v)) {
    const d = new Date(Math.round((v - 25569) * 86400000));
    return isNaN(d) ? null : d.toISOString().slice(0, 10);
  }
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString().slice(0, 10);
  const s = str(v);
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
function numOf(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  return isFinite(n) ? n : NaN;
}

export function parseWorkbook(XLSX, data, trigger = 'manual') {
  const wb = XLSX.read(data, { type: data instanceof ArrayBuffer ? 'array' : 'buffer', cellDates: false });
  const issues = [];
  const out = { varieties: [], media: [], kpi: [], lots: [], moves: [], losses: [], ttt: [], rooting: [],
                deliveries: [], closures: [], trigger };

  // Columns are found by header text (row 3, part before any line break), so an added or moved
  // column in the workbook doesn't shift fields. HEAD[sheet] lists the headers each field reads.
  function rows(name, required) {
    const ws = wb.Sheets[name];
    if (!ws) {
      if (required) issues.push({ sheet: name, row: null, level: 'error', message: 'ไม่พบแผ่นนี้ในไฟล์' });
      return [];
    }
    const all = XLSX.utils.sheet_to_json(ws, { header: 1, range: 2, raw: true, defval: null });
    const head = (all[0] || []).map(h => str(h).split('\n')[0].trim());
    const want = HEAD[name] || [];
    const idx = want.map(h => head.indexOf(h));
    want.forEach((h, i) => {
      if (idx[i] < 0 && !CALC_HEADERS.has(h)) issues.push({ sheet: name, row: 3, level: 'error', message: `ไม่พบคอลัมน์ "${h}"` });
    });
    return all.slice(1)
      .map((raw, i) => ({ r: idx.map(j => (j < 0 ? null : raw[j])), raw, row: i + 4 }))
      .filter(x => x.raw.some(c => c !== null && str(c) !== ''));
  }
  function bad(sheet, row, message) { issues.push({ sheet, row, level: 'error', message }); }
  function warn(sheet, row, message) { issues.push({ sheet, row, level: 'warning', message }); }
  const isExample = note => /^ตัวอย่าง/.test(str(note));

  // ---- masters
  rows('M1_สายพันธุ์', true).forEach(({ r }) => {
    if (!str(r[0])) return;
    out.varieties.push({ code: str(r[0]), sci_name: str(r[1]), th_name: str(r[2]) || null, active: str(r[3]) !== 'ไม่ใช่' });
  });
  const seenMedia = new Set();
  rows('M3_สูตรอาหาร', false).forEach(({ r }) => {
    const n = str(r[0]);
    if (n && !seenMedia.has(n)) { seenMedia.add(n); out.media.push({ name: n, steps: str(r[1]) || null }); }
  });
  rows('M4_เป้าหมายKPI', false).forEach(({ r }, i) => {
    if (str(r[0])) out.kpi.push({ seq: i + 1, kpi: str(r[0]), scope: str(r[1]) || null, target: str(r[2]) || null });
  });
  const varCodes = new Set(out.varieties.map(v => v.code));

  // ---- shared field checks; return null when the row must be skipped
  function common(sheet, row, r, lotIdx, dateIdx, cycleIdx, noteIdx) {
    const note = noteIdx == null ? '' : str(r[noteIdx]);
    if (isExample(note)) { warn(sheet, row, 'แถวตัวอย่าง — ข้าม (ลบแถวนี้ออกจากไฟล์ได้)'); return null; }
    const lot = str(r[lotIdx]);
    if (!lot) { bad(sheet, row, 'ไม่มีรหัส Lot'); return null; }
    if (!lots.has(lot)) { bad(sheet, row, `รหัส Lot "${lot}" ไม่มีในแผ่น D1`); return null; }
    const date = dateOf(r[dateIdx]);
    if (!date) { bad(sheet, row, 'วันที่ว่างหรือไม่ถูกต้อง'); return null; }
    const cycle = cycleIdx == null ? 'C0' : (str(r[cycleIdx]) || 'C0');
    if (!CYCLES.includes(cycle)) { bad(sheet, row, `Cycle "${cycle}" ไม่ถูกต้อง`); return null; }
    return { lot, date, cycle, note: note || null, migrated: note.startsWith(MIGRATED) };
  }
  function stepCheck(sheet, row, v, ctx, label, required = true) {
    const s = stepOf(v);
    if (!s) {
      if (!required || ctx.migrated) return null;
      bad(sheet, row, `${label} ว่าง`); return undefined;
    }
    if (!STEPS.includes(s)) { bad(sheet, row, `${label} "${s}" ไม่ใช่ขั้น 1–9, 10A, 10B`); return undefined; }
    return s;
  }
  function count(sheet, row, v, label, required = true) {
    const n = numOf(v);
    if (n === null) { if (required) { bad(sheet, row, `${label} ว่าง`); return undefined; } return null; }
    if (isNaN(n) || n < 0) { bad(sheet, row, `${label} ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป`); return undefined; }
    return n;
  }

  // ---- D1 lots
  const lots = new Map();
  rows('D1_ลงทะเบียนLot', true).forEach(({ r, row }) => {
    const S = 'D1_ลงทะเบียนLot';
    if (isExample(r[9])) { warn(S, row, 'แถวตัวอย่าง — ข้าม'); return; }
    const lot = str(r[0]);
    if (!lot) { bad(S, row, 'ไม่มีรหัส Lot'); return; }
    if (lots.has(lot)) { bad(S, row, `รหัส Lot "${lot}" ซ้ำ`); return; }
    const code = str(r[1]);
    if (!varCodes.has(code)) { bad(S, row, `รหัสสายพันธุ์ "${code}" ไม่มีในแผ่น M1`); return; }
    const type = str(r[3]);
    if (!TYPES.includes(type)) { bad(S, row, `ประเภทเนื้อเยื่อ "${type}" ต้องเป็น กิ่งพันธุ์ หรือ เมล็ด`); return; }
    const date = dateOf(r[4]);
    if (!date) { bad(S, row, 'วันที่เริ่มเพาะว่างหรือไม่ถูกต้อง'); return; }
    const n = count(S, row, r[5], 'จำนวนขวดเริ่มต้น');
    if (n === undefined) return;
    lots.set(lot, true);
    out.lots.push({ lot_id: lot, variety_code: code, tissue_type: type, start_date: date, start_bottles: Math.round(n),
                    start_medium: str(r[6]) || null, source: str(r[7]) || null, recorder: str(r[8]) || null,
                    note: str(r[9]) || null, row_no: row });
  });

  // ---- D2 moves
  rows('D2_ย้ายขั้น', true).forEach(({ r, row }) => {
    const S = 'D2_ย้ายขั้น';
    const c = common(S, row, r, 0, 2, 1, 10); if (!c) return;
    const from = stepCheck(S, row, r[3], c, 'ย้ายจากขั้น'); if (from === undefined) return;
    const to = stepCheck(S, row, r[4], c, 'ย้ายเข้าขั้น'); if (to === undefined) return;
    const good = count(S, row, r[5], 'ขวดดีที่นำมาย้าย'); if (good === undefined) return;
    const now = count(S, row, r[6], 'ขวดที่ได้ในขั้นใหม่', !c.migrated); if (now === undefined) return;
    out.moves.push({ lot_id: c.lot, cycle: c.cycle, moved_on: c.date, from_step: from, to_step: to, good_bottles: good,
                     new_bottles: now, medium: str(r[7]) || null, recorder: str(r[9]) || null, note: c.note, row_no: row });
  });

  // ---- D3 losses
  rows('D3_ขวดเสีย', true).forEach(({ r, row }) => {
    const S = 'D3_ขวดเสีย';
    const c = common(S, row, r, 0, 2, 1, 8); if (!c) return;
    const step = stepCheck(S, row, r[3], c, 'ขั้นที่พบ'); if (step === undefined) return;
    const type = str(r[4]);
    if (!type) { bad(S, row, 'ประเภทการเสียว่าง'); return; }
    const n = count(S, row, r[5], 'จำนวนขวดที่ทิ้ง'); if (n === undefined) return;
    out.losses.push({ lot_id: c.lot, cycle: c.cycle, lost_on: c.date, step, loss_type: type, bottles: n,
                      recorder: str(r[7]) || null, note: c.note, row_no: row });
  });

  // ---- D4 True-to-type
  rows('D4_True-to-type', true).forEach(({ r, row }) => {
    const S = 'D4_True-to-type';
    const c = common(S, row, r, 0, 2, 1, 10); if (!c) return;
    const step = stepCheck(S, row, r[3], c, 'ขั้นที่เก็บตัวอย่าง'); if (step === undefined) return;
    const sampled = count(S, row, r[5], 'จำนวนตัวอย่างที่ตรวจ'); if (sampled === undefined) return;
    const ok = count(S, row, r[6], 'จำนวนที่ตรงพันธุ์'); if (ok === undefined) return;
    if (ok > sampled) { bad(S, row, 'จำนวนที่ตรงพันธุ์มากกว่าจำนวนที่ตรวจ'); return; }
    out.ttt.push({ lot_id: c.lot, cycle: c.cycle, tested_on: c.date, step, method: str(r[4]) || null, sampled,
                   true_to_type: ok, tester: str(r[8]) || null, report_no: str(r[9]) || null, note: c.note, row_no: row });
  });

  // ---- D5 Rooting
  rows('D5_Rooting', true).forEach(({ r, row }) => {
    const S = 'D5_Rooting';
    const c = common(S, row, r, 0, 2, 1, 8); if (!c) return;
    const assessed = count(S, row, r[3], 'จำนวนขวดที่ประเมิน'); if (assessed === undefined) return;
    const rooted = count(S, row, r[4], 'ขวดที่ออกรากผ่านเกณฑ์'); if (rooted === undefined) return;
    if (rooted > assessed) { bad(S, row, 'ขวดที่ออกรากมากกว่าขวดที่ประเมิน'); return; }
    out.rooting.push({ lot_id: c.lot, cycle: c.cycle, assessed_on: c.date, assessed, rooted, criteria: str(r[6]) || null,
                       assessor: str(r[7]) || null, note: c.note, row_no: row });
  });

  // ---- D6 deliveries
  const seenDl = new Set();
  rows('D6_ส่งมอบ', true).forEach(({ r, row }) => {
    const S = 'D6_ส่งมอบ';
    const c = common(S, row, r, 1, 3, 2, 13); if (!c) return;
    const no = str(r[0]);
    if (!no) { bad(S, row, 'ไม่มีเลขที่ใบส่งมอบ'); return; }
    if (seenDl.has(no + '|' + c.lot)) { bad(S, row, `เลขที่ใบส่งมอบ "${no}" ของ Lot นี้ซ้ำ`); return; }
    const from = stepCheck(S, row, r[4], c, 'ส่งจากขั้นที่'); if (from === undefined) return;
    const sent = count(S, row, r[5], 'จำนวนขวดที่ส่ง'); if (sent === undefined) return;
    const status = str(r[7]);
    if (!STATUS.includes(status)) { bad(S, row, `สถานะ "${status}" ไม่อยู่ในรายการ`); return; }
    const recvOn = dateOf(r[8]);
    const recv = count(S, row, r[9], 'จำนวนขวดที่รับจริง', false); if (recv === undefined) return;
    if (status === 'Production รับแล้ว' && (!recvOn || recv === null))
      warn(S, row, 'สถานะรับแล้วแต่ไม่มีวันที่รับหรือจำนวนที่รับจริง — ยังไม่นับยอด');
    seenDl.add(no + '|' + c.lot);
    out.deliveries.push({ delivery_no: no, lot_id: c.lot, cycle: c.cycle, sent_on: c.date, from_step: from,
                          sent_bottles: sent, sender: str(r[6]) || null, status, received_on: recvOn,
                          received_bottles: recv, receiver: str(r[10]) || null, note: c.note, row_no: row });
  });

  // ---- D7 closures
  rows('D7_ปิดLot', true).forEach(({ r, row }) => {
    const S = 'D7_ปิดLot';
    const c = common(S, row, r, 0, 1, null, 6); if (!c) return;
    if (out.closures.some(x => x.lot_id === c.lot)) { bad(S, row, `Lot "${c.lot}" ถูกปิดซ้ำ`); return; }
    const step = stepCheck(S, row, r[2], c, 'ขั้นสุดท้ายที่อยู่'); if (step === undefined) return;
    const result = str(r[3]);
    if (!result) { bad(S, row, 'ผลการปิดว่าง'); return; }
    const rem = count(S, row, r[4], 'ขวดที่เหลือ ณ วันปิด', false); if (rem === undefined) return;
    out.closures.push({ lot_id: c.lot, closed_on: c.date, last_step: step, result, remaining: rem,
                        approver: str(r[5]) || null, note: c.note, row_no: row });
  });

  out.counts = { lots: out.lots.length, moves: out.moves.length, losses: out.losses.length, ttt: out.ttt.length,
                 rooting: out.rooting.length, deliveries: out.deliveries.length, closures: out.closures.length,
                 errors: issues.filter(i => i.level === 'error').length,
                 warnings: issues.filter(i => i.level === 'warning').length };
  out.issues = issues.slice(0, 500);
  return out;
}
