/* nursery.js — Production นอกห้อง LAB (BU102): จัดการกล้าไผ่ + จัดการวัสดุปลูก (migration 0038)
   ใช้ window.pslProd จาก production.js (ข้อมูล/ผู้ใช้/helper) — production.js เรียก window.pslProdRoute(hash) ทุกครั้งที่เปิดหน้าของไฟล์นี้
   หน้า:  #sup         รับจาก Supplier — "รับกล้าเข้าเป็น Batch" (prod_receive_supplier, 0046: ตรวจรับ RS-… + ตั้ง Batch เปลี่ยนถุงทันที) + ประวัติการรับ
          #reg         ทะเบียนกล้าไผ่ — (การรับจาก R&D อยู่ที่ production.js: prod_receive_rnd) · ปุ่ม "นำของค้างเข้า Batch" เฉพาะของที่ค้างในคลังก่อน 0046 · Batch ทั้งหมด (แม่พันธุ์ / เร่งราก / เปลี่ยนถุง) · ติ๊กหลาย Batch บันทึกการดูแลพร้อมกัน · สแกน QR
          #batch/<id>  รายละเอียด Batch — ย้ายขั้น / แบ่งไปเร่งราก (แม่พันธุ์) / ต้นตาย / ดูแล / ตรวจการเติบโต / ป้าย QR
          #stock       สต็อกวัสดุ (prod_materials + prod_material_moves)
          #req         เบิกใช้วัสดุ (prod_requisitions) — อนุมัติได้เฉพาะหัวหน้าการผลิต (prod_approve) แล้วตัดสต็อกทันที
   ยอดคงเหลือคำนวณกติกาเดียวกับฐานข้อมูล (prod_batch_left / prod_intake_left / prod_material_left) — ฐานข้อมูลตรวจซ้ำทุกครั้ง */
(function(){
  var P = window.pslProd;
  if (!P) return;
  var sb = P.sb, BU = P.BU, esc = P.esc, n = P.n, dmy = P.dmy, today = P.today, opt = P.opt, tile = P.tile;
  var $ = function(id){ return document.getElementById(id); };
  var host = $('pd-nursery');
  var KIND = {mother: ['แม่พันธุ์', 'is-wip'], root: ['เร่งราก', 'is-ok'], bag: ['เปลี่ยนถุง', ''], in_rnd: ['รอเปลี่ยนขวด', 'is-wip'], in_sup: ['รอเปลี่ยนถุง', 'is-wip'], legacy: ['ข้อมูลทดสอบเดิม', 'is-none']};
  var STEPS = {mother: ['6', '7', '8', '9'], root: ['10B', '11', '12', '13', '14', '15', 'FG'], bag: ['15', 'FG']};
  function isIn(x){ return x.kind === 'in_rnd' || x.kind === 'in_sup'; }
  // เปลี่ยนถุง = ขั้นที่ 15 ทีเดียว (ผู้ใช้สั่ง 2026-12-02); Batch เก่าที่ค้างขั้นที่ 14 ยังแสดง/ย้ายต่อได้
  function stepsOf(x){ return x.kind === 'bag' && x.step === '14' ? ['14', '15', 'FG'] : STEPS[x.kind]; }
  var STEP_NAME = {'6': 'Sub-culture #2', '7': 'Sub-culture #3', '8': 'Sub-culture #4', '9': 'Sub-culture #5', '10B': 'เร่งราก (Rooting)',
    '11': 'ปรับอุณหภูมิ / เตรียม Hardening', '12': 'ล้างราก + แช่ยากันเชื้อรา', '13': 'ลงตะกร้า / เข้า Greenhouse',
    '14': 'ถุงดำ 3 นิ้ว', '15': 'ถุงดำ 5 นิ้ว', 'FG': 'กล้าสูง 100 ซม. (Finished Goods)'};
  var LOSS_CAUSES = ['เหี่ยว / แห้ง', 'โรค / เชื้อรา', 'แมลง', 'ปนเปื้อน', 'รากเสีย', 'อื่นๆ (ระบุในหมายเหตุ)'];
  var SUP_REASONS = ['ต้นเล็ก / แคระ', 'โรค / แมลง', 'รากเสีย', 'ไม่ตรงพันธุ์', 'อื่นๆ (ระบุในหมายเหตุ)'];
  var CARE_TOPICS = ['การให้น้ำ', 'การให้ปุ๋ย', 'ฮอร์โมน', 'กำจัดวัชพืช', 'พ่นยาป้องกันโรค/แมลง', 'พรางแสง'];
  var AUDIT_DEFAULT = ['ความสูง', 'ระบบราก', 'จำนวนใบ', 'สีใบ / ความสมบูรณ์'];
  var SIZES = ['4 oz', '8 oz', '12 oz'];
  var D, B = [], BY = {}, SUP = [], MAT = [], REQ = [];
  // ชนิด Item ในสต็อก (migration 0040): วัสดุปลูก / สารอาหาร — ตาราง/ใบเบิก/การอนุมัติชุดเดียวกัน
  var MK = {
    material: {noun: 'วัสดุ', full: 'วัสดุปลูก', stock: 'สต็อกวัสดุ', req: 'เบิกใช้วัสดุ', ph: 'เช่น SOIL-01', name: 'เช่น พีทมอส / แกลบดำ / ขุยมะพร้าว',
               units: ['กก.', 'ถุง', 'ลิตร', 'กระสอบ', 'ใบ'], purpose: 'เช่น เตรียมดินถุง 3 นิ้ว', nav: 'stock'},
    chem: {noun: 'สารอาหาร', full: 'สารอาหาร', stock: 'สต็อกสารอาหาร', req: 'เบิกใช้สารอาหาร', ph: 'เช่น MS-SALT / BA', name: 'เช่น MS salt / BA / NAA / น้ำตาล / Agar',
           units: ['g', 'mg', 'kg', 'mL', 'L', 'ขวด'], purpose: 'เช่น เตรียมอาหารพืช สูตร M20', nav: 'chem'}
  };
  function kindOf(m){ return m && m.kind === 'chem' ? 'chem' : 'material'; }
  var regPick = {}, regF = {q: '', k: ''}, regTab = 'in';

  // ---------- คำนวณ ----------
  function vName(v){
    var V = P.vars(); if (!v) return '—';
    if (V[v]) return V[v].th_name || V[v].sci_name || v;
    return v;
  }
  function stepText(k, cyc){ return k === 'IN' ? 'รอเปลี่ยน' : k === 'FG' ? 'FG · พร้อมส่ง' : k ? 'ขั้นที่ ' + k + (cyc && cyc !== 'C0' ? ' · ' + cyc : '') : '—'; }
  function compute(){
    D = P.data();
    var ev = {}, src = {}, kids = {};
    D.events.forEach(function(e){ (ev[e.batch_id] = ev[e.batch_id] || []).push(e); });
    D.sources.forEach(function(s){
      (src[s.batch_id] = src[s.batch_id] || []).push(s);
      if (s.parent_batch) (kids[s.parent_batch] = kids[s.parent_batch] || []).push(s);
    });
    var byIntake = {};
    D.sources.forEach(function(s){ if (s.intake_no) byIntake[s.intake_no] = (byIntake[s.intake_no] || 0) + (+s.qty || 0) + (+s.lost || 0); });
    B = D.batches.map(function(b){
      var es = (ev[b.batch_id] || []).slice().sort(function(x, y){ return x.on_date < y.on_date ? -1 : x.on_date > y.on_date ? 1 : x.id - y.id; });
      var moves = es.filter(function(e){ return e.kind === 'move'; }), last = moves[moves.length - 1];
      var left = (+b.start_qty || 0) + moves.reduce(function(s, e){ return s + (+e.qty_out || 0) - (+e.qty_in || 0); }, 0)
        - es.filter(function(e){ return e.kind === 'loss'; }).reduce(function(s, e){ return s + (+e.lost || 0); }, 0)
        - (kids[b.batch_id] || []).reduce(function(s, x){ return s + (+x.qty || 0) + (+x.lost || 0); }, 0);
      var audits = es.filter(function(e){ return e.kind === 'audit'; });
      if (b.kind === 'legacy') {   // Batch ช่วงทดสอบเดิม: ยอดจากการรับแบบเดิม
        left = D.receipts.filter(function(r){ return r.batch_id === b.batch_id; }).reduce(function(s, r){ return s + (+r.received || 0); }, 0);
      }
      return {id: b.batch_id, b: b, kind: b.kind || 'legacy', events: es, sources: src[b.batch_id] || [], kids: kids[b.batch_id] || [],
              step: last ? last.to_step : b.start_step, cycle: last ? last.to_cycle : b.start_cycle, since: last ? last.on_date : b.received_on,
              left: left, audit: audits[audits.length - 1] || null, unit: b.unit || 'ขวด'};
    }).sort(function(x, y){ return x.b.received_on < y.b.received_on ? 1 : x.b.received_on > y.b.received_on ? -1 : (x.id < y.id ? 1 : -1); });
    BY = {}; B.forEach(function(x){ BY[x.id] = x; });
    SUP = D.intakes.map(function(i){
      var bt = D.sources.filter(function(s){ return s.intake_no === i.intake_no; }).map(function(s){ return s.batch_id; });
      return {i: i, left: Math.max(0, i.sent_qty - i.rejected - (byIntake[i.intake_no] || 0)), batches: bt.filter(function(x, k){ return bt.indexOf(x) === k; })};
    }).sort(function(x, y){ return x.i.received_on < y.i.received_on ? 1 : x.i.received_on > y.i.received_on ? -1 : (x.i.intake_no < y.i.intake_no ? 1 : -1); });
    var mv = {};
    D.matMoves.forEach(function(m){ mv[m.code] = (mv[m.code] || 0) + (m.kind === 'out' ? -1 : 1) * (+m.qty || 0); });
    MAT = D.materials.map(function(m){ return {m: m, left: mv[m.code] || 0}; }).sort(function(x, y){ return x.m.code < y.m.code ? -1 : 1; });
    REQ = D.requisitions.slice().sort(function(x, y){
      var px = x.status === 'รออนุมัติ' ? 0 : 1, py = y.status === 'รออนุมัติ' ? 0 : 1;
      return px - py || (x.req_no < y.req_no ? 1 : -1);
    });
    Object.keys(regPick).forEach(function(k){ if (!BY[k] || BY[k].left < 1 || BY[k].kind === 'legacy') delete regPick[k]; });
  }
  function kindPill(k){ var x = KIND[k] || KIND.legacy; return '<span class="rr-pill ' + x[1] + '">' + x[0] + '</span>'; }
  function daysSince(d){ return d ? Math.max(0, Math.round((new Date(today()) - new Date(d)) / 864e5)) : 0; }
  function head(title, sub, actions){
    return '<header class="org-page-head lab-head"><div><h1 class="org-page-title">' + title + '</h1>' + (sub ? '<p class="lab-sec-sub">' + sub + '</p>' : '') + '</div>' +
      (actions ? '<div class="pd-head-actions">' + actions + '</div>' : '') + '</header>';
  }
  function panel(title, sub, body, actions, filters){
    return '<section class="rr-panel rr-panel-gap"><div class="rr-panel-head"><div><h2 class="rr-panel-title">' + title + '</h2>' + (sub ? '<p class="rr-panel-sub">' + sub + '</p>' : '') +
      '</div>' + (actions ? '<div class="pd-head-actions">' + actions + '</div>' : '') + '</div>' + (filters || '') + '<div class="rr-panel-body">' + body + '</div></section>';
  }
  function table(cls, headHtml, rows, empty, cols){
    return '<table class="rr-data-table lab-table ' + (cls || '') + '"><thead><tr>' + headHtml + '</tr></thead><tbody>' +
      (rows.length ? rows.join('') : '<tr><td colspan="' + cols + '"><div class="adm-empty">' + empty + '</div></td></tr>') + '</tbody></table>';
  }
  var ICON_SCAN = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 5.5V3a1 1 0 0 1 1-1h2.5M10.5 2H13a1 1 0 0 1 1 1v2.5M14 10.5V13a1 1 0 0 1-1 1h-2.5M5.5 14H3a1 1 0 0 1-1-1v-2.5M4.5 8h7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var ICON_PLUS = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  // ---------- หน้า: รับจาก Supplier ----------
  function renderSup(){
    var ym = today().slice(0, 7), month = D.intakes.filter(function(i){ return (i.received_on || '').slice(0, 7) === ym; });
    var stockLeft = SUP.reduce(function(s, x){ return s + x.left; }, 0);
    var mb = {}; SUP.forEach(function(x){ if ((x.i.received_on || '').slice(0, 7) === ym) x.batches.forEach(function(b){ mb[b] = 1; }); });
    var monthBatches = Object.keys(mb).length;
    var rows = SUP.map(function(x){
      var i = x.i, ok = x.left > 0;
      return '<tr data-intake="' + esc(i.intake_no) + '">' +
        '<td><b>' + esc(i.intake_no) + '</b>' + (i.backdated ? '<span class="pd-sub">บันทึกย้อนหลัง</span>' : '') + '</td><td>' + dmy(i.received_on) + '</td>' +
        '<td>' + esc(i.supplier) + '</td><td>' + (i.po_no ? esc(i.po_no) : '—') + '<span class="pd-sub">ใบส่งของ ' + (i.dn_no ? esc(i.dn_no) : '—') + '</span></td><td>' + esc(vName(i.variety)) + '</td><td class="num">' + n(i.sent_qty) + '</td>' +
        '<td class="num">' + (i.rejected ? n(i.rejected) + (i.reject_reason ? '<span class="pd-sub is-fail">' + esc(i.reject_reason) + '</span>' : '') : '—') + '</td>' +
        '<td>' + (x.batches.length ? x.batches.map(function(b){ return '<a class="adm-link" href="#batch/' + encodeURIComponent(b) + '">' + esc(b) + '</a>'; }).join(', ') : '—') + '</td>' +
        '<td>' + (ok ? '<span class="rr-pill is-wip">ค้างในคลัง ' + n(x.left) + ' ต้น</span>' : x.batches.length ? '<span class="rr-pill is-ok">เข้า Batch แล้ว</span>' : '<span class="rr-pill is-none">ไม่ผ่านทั้งหมด</span>') + '</td></tr>';
    });
    var me = P.me();
    host.innerHTML = head('ประวัติการรับตุ้มตอน / กล้า Hardening', 'รับตุ้มตอนจาก Supplier และกล้า Hardening จาก R&D เข้าเป็น Batch ทันที — ตรวจรับ (ผ่าน / ไม่ผ่านเกณฑ์) เป็น Batch "รอเปลี่ยนถุง" แล้วบันทึกการเปลี่ยนเป็นถุงดำ 5 นิ้ว (ขั้นที่ 15) ทีหลังที่หน้า Batch') +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('Batch ที่ตั้งจากการรับเดือนนี้', n(monthBatches) + ' Batch', stockLeft ? 'ยังมีของค้างจากก่อนหน้านี้ ' + n(stockLeft) + ' ต้น — นำเข้า Batch ที่ทะเบียนกล้าไผ่' : 'รับแล้วเป็น Batch ทันที') +
        tile('รับเข้าเดือนนี้', n(month.reduce(function(s, i){ return s + i.sent_qty - i.rejected; }, 0)) + ' ต้น', n(month.length) + ' ครั้ง (ผ่านเกณฑ์)') +
        tile('ไม่ผ่านเกณฑ์เดือนนี้', n(month.reduce(function(s, i){ return s + i.rejected; }, 0)) + ' ต้น', 'นับเป็นของเสียตอนรับ',
             month.some(function(i){ return i.rejected; }) ? 'is-fail' : 'is-plain') + '</div>' +
      panel('ประวัติการรับตุ้มตอน / กล้า Hardening', 'การรับแต่ละครั้งและ Batch ที่ตั้งจากการรับนั้น',
        table('pd-table', '<th>เลขที่รับ</th><th>วันที่รับ</th><th>Supplier</th><th>ใบสั่งซื้อ / ใบส่งของ (ใบส่งมอบ)</th><th>สายพันธุ์</th><th class="num">มาส่ง</th><th class="num">ไม่ผ่าน</th><th>Batch ที่ตั้ง</th><th>สถานะ</th>',
          rows, 'ยังไม่มีการรับตุ้มตอน/กล้า Hardening — กด "รับกล้า"', 9),
        '<a class="btn lab-head-btn" href="#reg">ไปทะเบียนกล้าไผ่ →</a>' +
        '<button type="button" class="btn btn-primary lab-head-btn" data-act="sup-new">' + ICON_PLUS + 'รับกล้าเข้าเป็น Batch</button>');
    if (!me) return;
  }

  // ---------- หน้า: ทะเบียนกล้าไผ่ ----------
  function regRows(){
    var q = regF.q.toLowerCase();
    return B.filter(function(x){
      if (regF.k === 'active' ? (x.left < 1 || x.kind === 'legacy') : regF.k && x.kind !== regF.k) return false;
      if (q && (x.id + ' ' + vName(x.b.variety) + ' ' + (KIND[x.kind] || KIND.legacy)[0]).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  // ในห้อง LAB = รอเปลี่ยนขวด / แม่พันธุ์ / เร่งรากขั้น 6–10B (หน่วยขวด) — งานคือย้ายขั้นอย่างเดียว ไม่มีบันทึกการดูแล/ตรวจเติบโต/ติ๊กเลือก
  function inLab(x){
    if (x.kind === 'in_rnd' || x.kind === 'mother') return true;
    if (x.kind === 'root') return ['11','12','13','14','15','FG'].indexOf(String(x.step)) < 0;
    return false;
  }
  function renderReg(){
    var leftover = rndStock().length + supStock().length;   // ของค้างในคลังรับเข้าจากก่อน 0046 (ตั้ง Batch ด้วยฟอร์มเดิม)
    var live = B.filter(function(x){ return x.left > 0 && x.kind !== 'legacy'; });
    var cnt = function(k){ return live.filter(function(x){ return x.kind === k; }).length; };
    var picked = Object.keys(regPick);
    // แบ่งทะเบียน: ในห้อง LAB = รอเปลี่ยนขวด / แม่พันธุ์ / เร่งราก ขั้นที่ยังเป็นขวด (6–10B) · นอกห้อง LAB = ขั้น 11–15, FG, ถุง/รอเปลี่ยนถุง, ข้อมูลเดิม
    var rowOf = function(x){
      var ok = x.kind !== 'legacy' && !isIn(x) && !inLab(x) && x.left > 0, on = !!regPick[x.id];
      var au = x.audit ? (x.audit.passed ? '<span class="rr-pill is-ok">ผ่าน</span>' : '<span class="rr-pill is-fail">ไม่ผ่าน</span>') + '<span class="pd-sub">' + dmy(x.audit.on_date) + '</span>' : '—';
      return '<tr class="pd-row lab-row' + (on ? ' is-selected' : '') + '" data-batch="' + esc(x.id) + '" tabindex="0">' +
        (inLab(x) ? '' : '<td class="pd-check">' + (ok ? '<input type="checkbox" data-pick aria-label="เลือก ' + esc(x.id) + '"' + (on ? ' checked' : '') + '>' : '') + '</td>') +
        '<td><b>' + esc(x.id) + '</b></td><td>' + kindPill(x.kind) + '</td><td>' + esc(vName(x.b.variety)) + '</td>' +
        '<td>' + dmy(x.b.received_on) + '</td><td>' + (x.kind === 'legacy' ? '—' : esc(stepText(x.step, x.cycle)) + '<span class="pd-sub">' + esc(STEP_NAME[x.step] || '') + ' · ' + n(daysSince(x.since)) + ' วัน</span>') + '</td>' +
        '<td class="num"><b>' + n(x.left) + '</b> <span class="pd-sub">' + esc(x.unit) + '</span></td><td>' + au + '</td><td class="num">' + (x.kind !== 'legacy' && !isIn(x) && !inLab(x) && x.left > 0 && x.step === '15' ? '<button type="button" class="btn lab-head-btn" data-act="to-fg" data-batch-id="' + esc(x.id) + '">เปลี่ยนเป็น FG</button>' : '') + '</td></tr>';
    };
    var kindsTab = regTab === 'in' ? ['in_rnd', 'mother', 'root'] : ['root', 'bag', 'in_sup', 'legacy'];
    if (regF.k && regF.k !== 'active' && kindsTab.indexOf(regF.k) < 0) regF.k = '';
    var filtHtml;
    var all = regRows(), rowsIn = all.filter(inLab).map(rowOf), rowsOut = all.filter(function(x){ return !inLab(x); }).map(rowOf);
    var theadCols0 = '<th>รหัส Batch</th><th>ประเภท</th><th>สายพันธุ์</th><th>ตั้งเมื่อ</th><th>ขั้นปัจจุบัน</th><th class="num">คงเหลือ</th><th>ตรวจเติบโตล่าสุด</th><th></th>';
    var theadIn = theadCols0, theadOut = '<th class="pd-check"></th>' + theadCols0;
    var emptyReg = B.length ? 'ไม่มี Batch ตามตัวกรอง' : 'ยังไม่มี Batch — รับกล้าที่หน้า "รับจาก R&amp;D" หรือ "รับจาก Supplier" แล้วจะเป็น Batch ทันที';
    var regActs = '<button type="button" class="btn lab-head-btn" data-act="care-many"' + (picked.length ? '' : ' disabled') + '>บันทึกการดูแล' + (picked.length ? ' (' + n(picked.length) + ' Batch)' : '') + '</button>' +
        (leftover ? '<button type="button" class="btn btn-primary lab-head-btn" data-act="new-batch" title="ของที่ตรวจรับไว้ในคลังก่อนเปลี่ยนระบบ ยังไม่ได้ตั้ง Batch">' + ICON_PLUS + 'นำของค้างเข้า Batch (' + n(leftover) + ' รายการ)</button>' : '');
    filtHtml = '<div class="rr-panel-filters pd-reg-filters"><label class="lab-search"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 10.5L14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' +
        '<input type="search" id="nr-q" placeholder="ค้นหารหัส Batch / สายพันธุ์" aria-label="ค้นหา Batch" value="' + esc(regF.q) + '"></label>' +
        '<select class="dept-focus-select psl-select" id="nr-k" aria-label="ประเภท Batch">' + opt('', 'ประเภท: ทั้งหมด', !regF.k) + opt('active', 'ประเภท: กำลังเลี้ยง', regF.k === 'active') +
          kindsTab.map(function(k){ return opt(k, 'ประเภท: ' + KIND[k][0], regF.k === k); }).join('') + '</select></div>';
    host.innerHTML = head('ทะเบียนกล้าไผ่', 'Batch ทั้งหมด — รับจาก R&amp;D / Supplier แล้วเป็น Batch ทันที · กดรายการหรือสแกน QR ที่ป้าย Batch เพื่อทำกิจกรรม (ย้ายขั้น / ดูแล / ตรวจการเติบโต / ต้นตาย)',
        '<button type="button" class="btn lab-head-btn" data-act="scan">' + ICON_SCAN + 'สแกน QR Batch</button>') +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('Batch ที่กำลังเลี้ยง', n(live.length) + ' Batch', 'มีคงเหลือมากกว่า 0') +
        tile('แม่พันธุ์', n(cnt('mother')) + ' Batch', n(live.filter(function(x){ return x.kind === 'mother'; }).reduce(function(s, x){ return s + x.left; }, 0)) + ' ขวด') +
        tile('เร่งราก', n(cnt('root')) + ' Batch', n(live.filter(function(x){ return x.kind === 'root'; }).reduce(function(s, x){ return s + x.left; }, 0)) + ' ขวด/ต้น') +
        tile('เปลี่ยนถุง', n(cnt('bag')) + ' Batch', n(live.filter(function(x){ return x.kind === 'bag'; }).reduce(function(s, x){ return s + x.left; }, 0)) + ' ต้น') + '</div>' +
      '<div class="mini-tab-row rr-data-tabs" role="tablist">' +
        '<button type="button" class="mini-tab" role="tab" data-reg-tab="in" aria-selected="' + (regTab === 'in') + '">ในห้อง LAB (' + n(rowsIn.length) + ')</button>' +
        '<button type="button" class="mini-tab" role="tab" data-reg-tab="out" aria-selected="' + (regTab === 'out') + '">นอกห้อง LAB (' + n(rowsOut.length) + ')</button></div>' +
      (regTab === 'in'
        ? panel('ในห้อง LAB (' + n(rowsIn.length) + ')', 'แม่พันธุ์ · เร่งราก ขั้นที่ 6–10B · รอเปลี่ยนขวด (หน่วยขวด) — งานในห้อง LAB คือย้ายขั้นอย่างเดียว ไม่มีบันทึกการดูแล',
            '<div id="nr-reg-table">' + table('pd-table', theadIn, rowsIn, emptyReg, 8) + '</div>', '', filtHtml)
        : panel('นอกห้อง LAB (' + n(rowsOut.length) + ')', 'เร่งรากขั้นที่ 11–15 · เปลี่ยนถุง · รอเปลี่ยนถุง (หน่วยต้น) · FG พร้อมส่ง · ข้อมูลทดสอบเดิม — ติ๊กหลาย Batch เพื่อบันทึกการดูแลพร้อมกัน',
            '<div id="nr-reg-table">' + table('pd-table', theadOut, rowsOut, emptyReg, 9) + '</div>', regActs, filtHtml));
  }

  // ---------- หน้า: รายละเอียด Batch ----------
  function stepsBar(x){
    var st = stepsOf(x); if (!st) return '';
    var i = st.indexOf(x.step), list = st;
    return '<ol class="pd-steps" aria-label="ขั้นตอนของ Batch">' + list.map(function(k, j){
      var cls = j < i ? 'is-done' : j === i ? 'is-cur' : '';
      return '<li class="' + cls + '"' + (j === i ? ' aria-current="step"' : '') + '><b>' + (k === 'FG' ? 'FG' : k) + '</b><span>' + esc(STEP_NAME[k] || '') + '</span></li>';
    }).join('') + '</ol>';
  }
  function eventRow(e, unit){
    var what, qty = '—';
    if (e.kind === 'move') {
      what = 'ย้ายขั้น ' + stepText(e.from_step, e.from_cycle) + ' → ' + stepText(e.to_step, e.to_cycle) +
        (e.medium ? ' · สูตร ' + esc(e.medium) : '') + (e.bottle_size ? ' · ' + esc(e.bottle_size) : '');
      qty = n(e.qty_in) + ' → ' + n(e.qty_out) + (e.lost ? ' · ตาย ' + n(e.lost) : '');
    } else if (e.kind === 'loss') { what = 'ต้นตาย · ' + esc(e.cause || ''); qty = '−' + n(e.lost) + ' ' + esc(unit); }
    else if (e.kind === 'care') { what = 'ดูแล · ' + esc(e.topic || '') + (e.hours != null ? ' · ' + e.hours + ' ชม./วัน' : ''); }
    else {
      what = 'ตรวจการเติบโต · ' + (e.passed ? '<span class="rr-pill is-ok">ผ่านทุกเกณฑ์</span>' : '<span class="rr-pill is-fail">ไม่ผ่านบางเกณฑ์</span>') +
        '<span class="lab-note">' + (e.detail || []).map(function(c){ return esc(c.name) + (c.value ? ' ' + esc(c.value) : '') + ' ' + (c.pass ? '✓' : '✗'); }).join(' · ') + '</span>';
    }
    return '<tr><td>' + dmy(e.on_date) + (e.backdated ? '<span class="lab-note">บันทึกย้อนหลัง</span>' : '') + '</td><td>' + what + (e.note ? '<span class="lab-note">' + esc(e.note) + '</span>' : '') + '</td>' +
      '<td class="num">' + qty + '</td><td>' + esc(e.recorder || '—') + (e.created_at ? '<span class="lab-note">' + P.fmtTime(e.created_at) + '</span>' : '') + '</td></tr>';
  }
  function srcText(s){
    if (s.receipt_id != null) { var r = D.receipts.filter(function(x){ return x.id === s.receipt_id; })[0]; return 'รับจาก R&D ' + (r ? esc(r.intake_no || r.delivery_no) + ' (' + esc(r.lot_id) + ')' : ''); }
    if (s.intake_no) return 'รับจาก Supplier ' + esc(s.intake_no);
    var pb = BY[s.parent_batch], verb = pb && pb.kind === 'in_rnd' ? 'เปลี่ยนขวดจาก' : pb && pb.kind === 'in_sup' ? 'เปลี่ยนถุงจาก' : 'แบ่งจาก';
    return verb + ' <a class="adm-link" href="#batch/' + encodeURIComponent(s.parent_batch) + '">' + esc(s.parent_batch) + '</a>';
  }
  function renderBatch(id){
    var x = BY[id];
    if (!x) { host.innerHTML = '<a class="app-back-link" href="#reg">← กลับทะเบียนกล้าไผ่</a><div class="adm-card adm-gate"><p>ไม่พบ Batch ' + esc(id) + '</p></div>'; return; }
    var b = x.b, live = x.kind !== 'legacy' && x.left > 0, acts = '';
    if (live) {
      var tg = moveTargets(x);
      if (x.kind === 'in_rnd') acts += '<button type="button" class="btn btn-primary lab-head-btn" data-act="conv-rnd">บันทึกการเปลี่ยนขวด</button>';
      if (x.kind === 'in_sup') acts += '<button type="button" class="btn btn-primary lab-head-btn" data-act="conv-bag">บันทึกการเปลี่ยนถุง</button>';
      if (tg.length) acts += '<button type="button" class="btn btn-primary lab-head-btn" data-act="move">ย้ายขั้น</button>';
      if (x.kind === 'mother') acts += '<button type="button" class="btn lab-head-btn" data-act="split-root">แบ่งไปเร่งราก</button>';
      if (!isIn(x) && !inLab(x)) acts += '<button type="button" class="btn lab-head-btn" data-act="care">บันทึกการดูแล</button>' +
        '<button type="button" class="btn lab-head-btn" data-act="audit">ตรวจการเติบโต</button>';
      acts += '<button type="button" class="btn lab-head-btn" data-act="loss">บันทึกต้นตาย</button>';
    }
    if (x.kind !== 'legacy') acts += '<button type="button" class="btn lab-head-btn" data-act="qr">ป้าย QR</button>';
    var hist = [];
    hist.push('<tr><td>' + dmy(b.received_on) + (b.backdated ? '<span class="lab-note">บันทึกย้อนหลัง</span>' : '') + '</td><td>ตั้ง Batch (' + (KIND[x.kind] || KIND.legacy)[0] + ')' +
      (b.start_step ? ' · ' + stepText(b.start_step, b.start_cycle) : '') + (b.medium ? ' · สูตร ' + esc(b.medium) : '') + (b.note ? '<span class="lab-note">' + esc(b.note) + '</span>' : '') +
      '</td><td class="num">' + (b.start_qty != null ? n(b.start_qty) + ' ' + esc(x.unit) : '—') + '</td><td>' + esc(b.receiver || '—') + '</td></tr>');
    x.events.forEach(function(e){ hist.push(eventRow(e, x.unit)); });
    x.kids.forEach(function(s){
      var k = BY[s.batch_id];
      hist.push('<tr><td>' + dmy(k ? k.b.received_on : '') + '</td><td>' + (x.kind === 'in_rnd' ? 'เปลี่ยนขวด → ' : x.kind === 'in_sup' ? 'เปลี่ยนถุง → ' : 'แบ่งไปเร่งราก → ') + '<a class="adm-link" href="#batch/' + encodeURIComponent(s.batch_id) + '">' + esc(s.batch_id) + '</a></td>' +
        '<td class="num">−' + n(s.qty + (s.lost || 0)) + '</td><td>' + esc(k ? k.b.receiver : '—') + '</td></tr>');
    });
    var srcs = x.sources.map(function(s){ return '<span class="pd-src">' + srcText(s) + ' · ' + n(s.qty) + (s.lost ? ' (เสีย ' + n(s.lost) + ')' : '') + '</span>'; }).join('');
    var back = '<a class="app-back-link" href="#reg"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H3.5M7.5 4l-4 4 4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>กลับทะเบียนกล้าไผ่</a>';

    var histPanel = '<div class="rr-panel lab-route"><div class="rr-panel-body"><table class="rev-table lab-route-table"><thead><tr><th>วันที่</th><th>รายการ</th><th class="num">จำนวน</th><th>ผู้บันทึก</th></tr></thead><tbody>' + hist.join('') + '</tbody></table></div></div>';
    if (inLab(x) && x.kind !== 'legacy') {
      var late = false, due = '';
      var btns = '';
      if (live) {
        if (x.kind === 'in_rnd') btns += '<button type="button" class="btn btn-primary" data-act="conv-rnd">บันทึกการเปลี่ยนขวด</button>';
        if (moveTargets(x).length) btns += '<button type="button" class="btn btn-primary" data-act="move">ย้ายขั้น</button>';
        btns += '<button type="button" class="btn" data-act="loss">บันทึกต้นตาย</button>';
        if (x.kind === 'mother') btns += '<button type="button" class="btn" data-act="split-root">แบ่งไปเร่งราก</button>';
      }
      btns += '<button type="button" class="btn" data-act="qr">ป้าย QR</button>';
      host.innerHTML = back + '<header class="org-page-head lab-head"><div><h1 class="org-page-title">Batch ' + esc(x.id) + ' ' + kindPill(x.kind) + '</h1>' +
        '<p class="lab-lot-meta"><span>สายพันธุ์ <b>' + esc(vName(b.variety)) + '</b></span><span>ประเภท <b>' + esc((KIND[x.kind] || KIND.legacy)[0]) + '</b></span>' +
        '<span>ตั้ง Batch <b>' + dmy(b.received_on) + '</b></span>' + (b.start_step ? '<span>ขั้นเริ่มต้น <b>' + esc(stepText(b.start_step, b.start_cycle)) + '</b></span>' : '') +
        (b.medium ? '<span>สูตรอาหารเริ่มต้น <b>' + esc(b.medium) + '</b></span>' : '') + '<span>ผู้บันทึก <b>' + esc(b.receiver || '—') + '</b></span></p></div></header>' +
        '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
          tile('ขวดเริ่มต้น', b.start_qty != null ? n(b.start_qty) : '—', 'ตั้งเมื่อ ' + dmy(b.received_on), 'is-plain') +
          tile('ขวดคงเหลือ', n(x.left) + ' ' + esc(x.unit), 'ใน Batch นี้ตอนนี้', x.left ? 'is-plain' : 'is-fail') +
          tile('ขั้นปัจจุบัน', esc(stepText(x.step, x.cycle)), esc(STEP_NAME[x.step] || '')) +
          tile('อายุ Batch', n(daysSince(b.received_on)) + ' วัน', 'อยู่ในขั้นนี้ ' + n(daysSince(x.since)) + ' วัน') + '</div>' +
        '<div class="lab-sec-head"><h2 class="rnd-dash-title">จัดการข้อมูล Batch</h2><p class="lab-sec-sub">ตำแหน่งของขวดใน Batch นี้ตอนนี้ — บันทึกการย้ายขั้นและขวดเสียได้จากที่นี่</p></div>' +
        '<div class="lab-pos-list"><article class="rr-panel lab-pos-card"><div class="lab-pos-main"><h3 class="lab-pos-title">ขั้นที่ ' + esc(x.step) + ' · ' + esc(STEP_NAME[x.step] || '') + '</h3>' +
          '<p class="lab-pos-sub">' + esc(x.cycle || 'C0') + ' · เข้าขั้นเมื่อ ' + dmy(x.since) + ' · ' + n(daysSince(x.since)) + ' วัน</p>' +
          '<div class="lab-pos-btns">' + btns + '</div></div>' +
          '<div class="lab-pos-count"><b>' + n(x.left) + '</b><span>' + esc(x.unit) + '</span></div></article></div>' +
        (srcs ? '<div class="lab-sec-head"><h2 class="rnd-dash-title">ที่มาของ Batch</h2></div><div class="pd-srcs">' + srcs + '</div>' : '') +
        '<div class="lab-sec-head"><h2 class="rnd-dash-title">ประวัติ Batch</h2></div>' + histPanel;
      return;
    }
    host.innerHTML = back + head('Batch ' + esc(x.id) + ' ' + kindPill(x.kind), esc(vName(b.variety)) + (x.kind === 'legacy' ? ' · Batch ช่วงทดสอบเดิม (รับแล้วเป็น Batch ทันที) — ทำกิจกรรมไม่ได้' : ''), acts) +
      stepsBar(x) +
      (x.kind === 'mother' ? '<p class="lab-sec-sub pd-note">แม่พันธุ์ทำในห้อง LAB ของ Production — Sub-culture ขั้นที่ 6 → 9 แล้ววนจากขั้นที่ 9 กลับขั้นที่ 6 รอบถัดไป (ถึง C3) · แบ่งไปเร่งรากได้ตั้งแต่ขั้นที่ 6 (ตั้งเป็น Batch เร่งรากใหม่) · เลือกสูตรอาหารทุกครั้งที่ย้ายขั้น</p>' : '') +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('คงเหลือ', n(x.left) + ' ' + esc(x.unit), 'ตั้งต้น ' + (b.start_qty != null ? n(b.start_qty) : '—') + ' ' + esc(x.unit), x.left ? 'is-plain' : 'is-fail') +
        tile('ขั้นปัจจุบัน', x.kind === 'legacy' ? '—' : esc(stepText(x.step, x.cycle)), x.kind === 'legacy' ? '' : esc(STEP_NAME[x.step] || '') + ' · ' + n(daysSince(x.since)) + ' วัน') +
        tile('อายุ Batch', n(daysSince(b.received_on)) + ' วัน', 'ตั้งเมื่อ ' + dmy(b.received_on) + ' โดย ' + esc(b.receiver || '—')) +
        tile('ตรวจเติบโตล่าสุด', x.audit ? (x.audit.passed ? 'ผ่าน' : 'ไม่ผ่าน') : '—', x.audit ? dmy(x.audit.on_date) : 'ยังไม่เคยตรวจ', x.audit ? (x.audit.passed ? 'is-pass' : 'is-fail') : 'is-plain') + '</div>' +
      (srcs ? '<div class="lab-sec-head"><h2 class="rnd-dash-title">ที่มาของ Batch</h2></div><div class="pd-srcs">' + srcs + '</div>' : '') +
      '<div class="lab-sec-head"><h2 class="rnd-dash-title">ประวัติ Batch</h2></div>' +
      '<div class="rr-panel lab-route"><div class="rr-panel-body"><table class="rev-table lab-route-table"><thead><tr><th>วันที่</th><th>รายการ</th><th class="num">จำนวน</th><th>ผู้บันทึก</th></tr></thead><tbody>' +
        hist.join('') + '</tbody></table></div></div>';
  }

  // ---------- หน้า: สต็อกวัสดุ ----------
  // ---------- สารอาหารรายขวด (migration 0051) ----------
  var LOW_PCT = 20;
  var MATBY = {};
  function lowPctOf(code){ var m = MATBY[code]; return m && +m.low_pct > 0 ? +m.low_pct : LOW_PCT; }
  function bottleLow(b){ return +b.remaining <= (+b.capacity) * lowPctOf(b.code) / 100; }
  function bottlesPanel(LIST){
    var byCode = {}; LIST.forEach(function(x){ byCode[x.m.code] = x.m; MATBY[x.m.code] = x.m; });
    var bs = (D.bottles || []).filter(function(b){ return byCode[b.code]; });
    var withPack = LIST.filter(function(x){ return x.m.pack_qty; }).length;
    var open = bs.filter(function(b){ return +b.remaining > 0; }), done = bs.filter(function(b){ return !(+b.remaining > 0); }).sort(function(a, b2){ return b2.id - a.id; }).slice(0, 10);
    var rows = open.concat(done).sort(function(a, b2){ var ea = +a.remaining > 0 ? 0 : 1, eb = +b2.remaining > 0 ? 0 : 1; return ea - eb || (a.code < b2.code ? -1 : a.code > b2.code ? 1 : a.id - b2.id); }).map(function(b){
      var m = byCode[b.code], pct = Math.max(0, Math.min(100, Math.round(+b.remaining / +b.capacity * 100))), empty = !(+b.remaining > 0), low = !empty && bottleLow(b);
      return '<tr' + (empty ? ' class="pd-row-off"' : '') + '><td><b>' + esc(b.code) + '</b><span class="pd-sub">' + esc(m.name) + '</span></td><td>#' + b.id + (b.req_no ? '<span class="pd-sub">' + esc(b.req_no) + '</span>' : '') + '</td>' +
        '<td>' + dmy(b.opened_on) + '</td><td class="num">' + n(+(+b.capacity).toFixed(3)) + ' ' + esc(b.unit) + '</td>' +
        '<td><div class="pd-bar' + (low ? ' is-low' : '') + (empty ? ' is-empty' : '') + '" title="' + pct + '%"><i style="width:' + pct + '%"></i></div></td>' +
        '<td class="num"><b>' + n(+(+b.remaining).toFixed(3)) + '</b> ' + esc(b.unit) + '<span class="pd-sub">' + pct + '%</span></td>' +
        '<td>' + (empty ? '<span class="rr-pill is-none">หมดแล้ว</span>' : low ? '<span class="rr-pill is-fail">ใกล้หมด — เบิกใหม่</span>' : '<span class="rr-pill is-ok">ปกติ</span>') + '</td>' +
        '<td class="pd-act">' + (empty ? '' : '<button type="button" class="adm-link" data-act="bottle-adj" data-id="' + b.id + '">ปรับยอด</button>') + '</td></tr>';
    });
    var hint = withPack ? '' : '<div class="adm-empty">ยังไม่ได้ตั้ง "ปริมาณต่อขวด" ให้สารอาหารรายการใดเลย — กด "แก้ไข" ที่รายการ แล้วกรอกปริมาณต่อขวด (หน่วยของรายการต้องเป็น "ขวด") ระบบจะสร้างขวดเมื่อใบเบิกได้รับอนุมัติ</div>';
    return panel('ขวดที่เบิกมาใช้ — ยอดคงเหลือรายขวด', 'ตัดอัตโนมัติเมื่อบันทึกการเตรียมอาหารพืช (ขวดเก่าก่อน) · ป้าย "ใกล้หมด" เมื่อเหลือไม่เกินเกณฑ์ของแต่ละรายการ (ตั้งค่าตั้งต้น ' + LOW_PCT + '%)',
      hint + table('', '<th>สารอาหาร</th><th>ขวด / ใบเบิก</th><th>เบิกเมื่อ</th><th class="num">ปริมาณเต็มขวด</th><th>ที่เหลือ</th><th class="num">คงเหลือ</th><th>สถานะ</th><th></th>',
        rows, withPack ? 'ยังไม่มีขวดที่เบิกมาใช้ — ขวดถูกสร้างเมื่อหัวหน้าการผลิตอนุมัติใบเบิก' : '', 8));
  }
  function openBottleAdj(id){
    var b = (D.bottles || []).filter(function(x){ return x.id === id; })[0]; if (!b) return;
    var m = modal('nr-badj-modal', 'ปรับยอดขวด #' + b.id + ' · ' + b.code);
    show(m, '<p class="lab-span pd-modal-info">ปริมาณเต็มขวด ' + n(+(+b.capacity).toFixed(3)) + ' ' + esc(b.unit) + ' · ระบบคำนวณเหลือ ' + n(+(+b.remaining).toFixed(3)) + ' ' + esc(b.unit) + '</p>' +
      field('ยอดคงเหลือจริง (' + esc(b.unit) + ')', '<input type="number" id="ba-rem" step="any" min="0" max="' + esc(b.capacity) + '" value="' + esc(+(+b.remaining).toFixed(3)) + '">', {req: true}) +
      field('เหตุผล', txt('ba-note', 'เช่น ชั่งจริงต่างจากระบบ / ขวดเปิดใช้ก่อนเริ่มใช้ระบบ'), {req: true, span: true}), 'บันทึกยอด', function(fail){
      var r = $('ba-rem').value.trim(), note = $('ba-note').value.trim();
      var err = r === '' || !(+r >= 0) || +r > +b.capacity ? 'ยอดคงเหลือต้องอยู่ระหว่าง 0 ถึง ' + n(+b.capacity) : !note ? 'กรุณาระบุเหตุผล' : '';
      if (err) { fail(err); return; }
      return rpc('prod_chem_bottle_adjust', {p_email: me().email, p_bu: BU, p_id: b.id, p_remaining: +r, p_note: note}).then(function(){ return 'ปรับยอดขวด #' + b.id + ' แล้ว'; });
    });
  }
  function renderStock(kind){
    var L = MK[kind], LIST = MAT.filter(function(x){ return kindOf(x.m) === kind; }), codes = {};
    LIST.forEach(function(x){ codes[x.m.code] = true; });
    var low = LIST.filter(function(x){ return x.m.active && x.left < +x.m.min_qty; });
    var ym = today().slice(0, 7), mIn = D.matMoves.filter(function(m){ return codes[m.code] && m.kind === 'in' && (m.on_date || '').slice(0, 7) === ym; });
    var rows = LIST.map(function(x){
      var m = x.m, isLow = x.left < +m.min_qty;
      return '<tr><td><b>' + esc(m.code) + '</b></td><td>' + esc(m.name) + (m.pack_qty ? '<span class="pd-sub">1 ขวด = ' + n(m.pack_qty) + ' ' + esc(m.pack_unit) + ' · ใกล้หมด ≤ ' + n(m.low_pct || LOW_PCT) + '%</span>' : '') + (m.note ? '<span class="pd-sub">' + esc(m.note) + '</span>' : '') + '</td><td>' + esc(m.unit) + '</td>' +
        '<td class="num"><b>' + n(x.left) + '</b></td><td class="num">' + n(m.min_qty) + '</td>' +
        '<td>' + (!m.active ? '<span class="rr-pill is-none">ปิดใช้งาน</span>' : isLow ? '<span class="rr-pill is-fail">ต่ำกว่าขั้นต่ำ</span>' : '<span class="rr-pill is-ok">ปกติ</span>') + '</td>' +
        '<td class="pd-act">' + (m.active ? '<button type="button" class="adm-link" data-act="mat-in" data-code="' + esc(m.code) + '">+ รับเข้า</button> ' : '') +
          '<button type="button" class="adm-link" data-act="mat-edit" data-code="' + esc(m.code) + '">แก้ไข</button></td></tr>';
    });
    var hist = D.matMoves.filter(function(m){ return codes[m.code]; }).sort(function(a, b){ return a.on_date < b.on_date ? 1 : a.on_date > b.on_date ? -1 : b.id - a.id; }).slice(0, 30).map(function(m){
      var mt = MAT.filter(function(x){ return x.m.code === m.code; })[0];
      return '<tr><td>' + dmy(m.on_date) + '</td><td>' + esc(m.code) + (mt ? ' · ' + esc(mt.m.name) : '') + '</td><td>' + (m.kind === 'out' ? 'เบิกใช้' + (m.req_no ? ' · ' + esc(m.req_no) : '') : m.kind === 'in' ? 'รับเข้า' : 'ยอดยกมา') + '</td>' +
        '<td class="num">' + (m.kind === 'out' ? '−' : '+') + n(m.qty) + '</td><td>' + esc(m.recorder || '—') + (m.note ? '<span class="lab-note">' + esc(m.note) + '</span>' : '') + '</td></tr>';
    });
    var bottlePanel = kind === 'chem' ? bottlesPanel(LIST) : '';
    var nearLow = kind === 'chem' ? (D.bottles || []).filter(function(b){ return codes[b.code] && +b.remaining > 0 && bottleLow(b); }).length : 0;
    host.innerHTML = head(L.stock, 'ยอดคงเหลือ' + L.full + 'แบบเรียลไทม์ — สต็อกถูกตัดเมื่อใบเบิกได้รับอนุมัติ') +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('รายการ' + L.noun, n(LIST.filter(function(x){ return x.m.active; }).length) + ' รายการ', 'ที่ใช้งานอยู่') +
        tile('ต่ำกว่าขั้นต่ำ', n(low.length) + ' รายการ', low.length ? low.slice(0, 3).map(function(x){ return esc(x.m.name); }).join(', ') : 'ทุกรายการปกติ', low.length ? 'is-fail' : 'is-plain') +
        tile('รับเข้าเดือนนี้', n(mIn.length) + ' ครั้ง', 'จากการกด "+ รับเข้า"') +
        (kind === 'chem' ? tile('ขวดใกล้หมด', n(nearLow) + ' ขวด', nearLow ? 'เหลือไม่เกินเกณฑ์ที่ตั้งไว้ — เบิกขวดใหม่' : 'ทุกขวดที่เปิดอยู่ยังพอ', nearLow ? 'is-fail' : 'is-plain') : '') + '</div>' +
      panel(L.stock, '', table('', '<th>รหัส</th><th>รายการ</th><th>หน่วย</th><th class="num">คงเหลือ</th><th class="num">ขั้นต่ำ</th><th>สถานะ</th><th></th>',
        rows, 'ยังไม่มีรายการ' + L.noun + ' — กด "เพิ่ม' + L.noun + '"', 7), '<button type="button" class="btn btn-primary lab-head-btn" data-act="mat-new" data-kind="' + kind + '">' + ICON_PLUS + 'เพิ่ม' + L.noun + '</button>') +
      bottlePanel +
      panel('ความเคลื่อนไหวล่าสุด', '30 รายการล่าสุด', table('', '<th>วันที่</th><th>' + L.noun + '</th><th>รายการ</th><th class="num">จำนวน</th><th>ผู้บันทึก</th>', hist, 'ยังไม่มีความเคลื่อนไหว', 5));
  }

  // ---------- หน้า: เบิกใช้วัสดุ ----------
  function renderReq(kind){
    var L = MK[kind], KM = {};
    MAT.forEach(function(x){ if (kindOf(x.m) === kind) KM[x.m.code] = true; });
    var RQ = REQ.filter(function(r){ return KM[r.code]; });
    var me = P.me(), pend = RQ.filter(function(r){ return r.status === 'รออนุมัติ'; });
    var ym = today().slice(0, 7), ok = RQ.filter(function(r){ return r.status === 'อนุมัติแล้ว' && (r.decided_at || '').slice(0, 7) === ym; });
    var rows = RQ.map(function(r){
      var mt = MAT.filter(function(x){ return x.m.code === r.code; })[0];
      var st = r.status === 'รออนุมัติ' ? '<span class="rr-pill is-wip">รออนุมัติ</span>' : r.status === 'อนุมัติแล้ว' ? '<span class="rr-pill is-ok">อนุมัติแล้ว</span>' : '<span class="rr-pill is-fail">ไม่อนุมัติ</span>';
      return '<tr><td><b>' + esc(r.req_no) + '</b></td><td>' + dmy(r.requested_on) + '</td><td>' + esc(r.code) + (mt ? '<span class="pd-sub">' + esc(mt.m.name) + '</span>' : '') + '</td>' +
        '<td class="num">' + n(r.qty) + ' <span class="pd-sub">' + esc(mt ? mt.m.unit : '') + '</span></td>' +
        '<td>' + (r.batch_id ? '<a class="adm-link" href="#batch/' + encodeURIComponent(r.batch_id) + '">' + esc(r.batch_id) + '</a>' : '—') + '</td>' +
        '<td>' + esc(r.purpose || '—') + (r.mix_lot ? '<span class="pd-sub">ล็อตผสมดิน ' + esc(r.mix_lot) + '</span>' : '') + '</td><td>' + esc(r.requester) + '</td>' +
        '<td>' + st + (r.decided_by ? '<span class="pd-sub">' + esc(r.decided_by) + (r.decide_note ? ' · ' + esc(r.decide_note) : '') + '</span>' : '') + '</td>' +
        '<td class="pd-act">' + (r.status === 'รออนุมัติ' && me && me.canApprove ? '<button type="button" class="adm-link" data-act="req-ok" data-req="' + esc(r.req_no) + '">อนุมัติ</button> ' +
          '<button type="button" class="adm-link is-danger" data-act="req-no" data-req="' + esc(r.req_no) + '">ไม่อนุมัติ</button>' : '') + '</td></tr>';
    });
    host.innerHTML = head(L.req, 'สร้างใบเบิกแยกตามรายการ' + L.noun + ' — หัวหน้าการผลิตอนุมัติแล้วสต็อกถูกตัดทันที' + (me && me.canApprove ? '' : ' (บัญชีนี้สร้างใบเบิกได้ ไม่มีสิทธิ์อนุมัติ)')) +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('ใบเบิกรออนุมัติ', n(pend.length) + ' ใบ', me && me.canApprove ? 'กด "อนุมัติ" ในตาราง' : 'รอหัวหน้าการผลิตอนุมัติ', pend.length ? 'is-pending' : 'is-plain') +
        tile('อนุมัติเดือนนี้', n(ok.length) + ' ใบ', 'ตัดสต็อกแล้ว') +
        tile('ใบเบิกทั้งหมด', n(RQ.length) + ' ใบ', '') + '</div>' +
      panel('ใบเบิก' + L.full, '', table('pd-table', '<th>เลขที่</th><th>วันที่</th><th>' + L.noun + '</th><th class="num">จำนวน</th><th>ใช้กับ Batch</th><th>วัตถุประสงค์</th><th>ผู้ขอ</th><th>สถานะ</th><th></th>',
        rows, 'ยังไม่มีใบเบิก', 9), '<button type="button" class="btn btn-primary lab-head-btn" data-act="req-new" data-kind="' + kind + '">' + ICON_PLUS + 'สร้างใบเบิก</button>');
  }

  // ---------- route ----------
  var curHash = '';
  window.pslProdRoute = function(h){
    curHash = h; compute();
    var m = /^batch\/(.+)$/.exec(h);
    if (m) renderBatch(decodeURIComponent(m[1]));
    else if (h === 'sup') renderSup();
    else if (h === 'reg') renderReg();
    else if (h === 'stock') renderStock('material');
    else if (h === 'chem') renderStock('chem');
    else if (h === 'req') renderReq('material');
    else if (h === 'chemreq') renderReq('chem');
    else if (window.pslProdPlant) window.pslProdPlant.route(h, host);
  };
  function rerender(){ if (!host.hidden) window.pslProdRoute(curHash); }

  host.addEventListener('click', function(ev){
    var a = ev.target.closest('[data-act]'), tr;
    if (a) { act(a.getAttribute('data-act'), a); return; }
    if (ev.target.closest('a')) return;
    if ((tr = ev.target.closest('tr[data-batch]'))) {
      var id = tr.getAttribute('data-batch');
      if (ev.target.closest('.pd-check')) { if (tr.querySelector('[data-pick]')) { if (regPick[id]) delete regPick[id]; else regPick[id] = true; rerender(); } return; }
      location.hash = 'batch/' + encodeURIComponent(id);
    }
  });
  host.addEventListener('keydown', function(ev){
    var tr = ev.target.closest && ev.target.closest('tr[data-batch]');
    if (tr && ev.target === tr && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); location.hash = 'batch/' + encodeURIComponent(tr.getAttribute('data-batch')); }
  });
  host.addEventListener('input', function(ev){
    if (ev.target.id === 'nr-q') { regF.q = ev.target.value; var t = $('nr-reg-table'); var pos = ev.target.selectionStart; renderReg(); var q = $('nr-q'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) {} }
  });
  host.addEventListener('click', function(ev){ var t = ev.target.closest('[data-reg-tab]'); if (t) { regTab = t.getAttribute('data-reg-tab'); renderReg(); } });
  host.addEventListener('change', function(ev){ if (ev.target.id === 'nr-k') { regF.k = ev.target.value; renderReg(); } });

  function act(k, el){
    var x = BY[(/^batch\/(.+)$/.exec(curHash) || [])[1] && decodeURIComponent(/^batch\/(.+)$/.exec(curHash)[1])];
    if (k === 'sup-new') { if (window.pslProdPick) { location.hash = ''; window.pslProdPick(); } else openSupIntake(); }
    else if (k === 'new-batch') openNewBatch();
    else if (k === 'scan') openScan();
    else if (k === 'care-many') openCare(Object.keys(regPick));
    else if (k === 'move') openMove(x);
    else if (k === 'conv-rnd') openConvRnd(x);
    else if (k === 'conv-bag') openConvBag(x);
    else if (k === 'to-fg') openMove(BY[el.getAttribute('data-batch-id')], 'FG');
    else if (k === 'split-root') openSplitRoot(x);
    else if (k === 'care') openCare([x.id]);
    else if (k === 'audit') openAudit(x);
    else if (k === 'loss') openLoss(x);
    else if (k === 'qr') printLabel(x);
    else if (k === 'mat-new') openMaterial(null, el.getAttribute('data-kind'));
    else if (k === 'mat-edit') openMaterial(el.getAttribute('data-code'));
    else if (k === 'mat-in') openMatIn(el.getAttribute('data-code'));
    else if (k === 'bottle-adj') openBottleAdj(+el.getAttribute('data-id'));
    else if (k === 'req-new') openReq(el.getAttribute('data-kind'));
    else if (k === 'req-ok') decideReq(el.getAttribute('data-req'), true);
    else if (k === 'req-no') decideReq(el.getAttribute('data-req'), false);
    else if (window.pslProdPlant) window.pslProdPlant.act(k, el);
  }

  // ---------- Modal ----------
  // โครงเดียวกับ Modal อื่นของหน้า (modal-overlay / lab-form-grid / adm-field / adm-modal-foot) — สร้างครั้งแรกที่ใช้
  function modal(id, title, wide){
    var m = $(id);
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = id; m.hidden = true;
      m.innerHTML = '<div class="modal-panel' + (wide ? ' pd-recv-panel' : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + id + '-t">' +
        '<div class="modal-head lab-modal-head"><h3 id="' + id + '-t"></h3><button type="button" class="modal-close-btn" data-close aria-label="ปิด">✕</button></div>' +
        '<form class="lab-form-grid" novalidate></form><div class="adm-error lab-span pd-modal-err" role="alert"></div>' +
        '<div class="adm-modal-foot"><span class="spacer"></span><button type="button" class="btn" data-close>ยกเลิก</button><button type="button" class="btn btn-primary" data-save>บันทึก</button></div></div>';
      document.body.appendChild(m);
      P.bindModal(m);
    }
    m.querySelector('h3').textContent = title;
    m.querySelector('.adm-error').textContent = '';
    return m;
  }
  function show(m, html, saveLabel, onSave){
    m.querySelector('form').innerHTML = html;
    var btn = m.querySelector('[data-save]'), fresh = btn.cloneNode(true), errEl = m.querySelector('.adm-error');
    btn.parentNode.replaceChild(fresh, btn);
    fresh.textContent = saveLabel;
    fresh.addEventListener('click', function(){
      var err = errEl; err.textContent = '';
      var label = fresh.textContent, p = onSave(function(msg){ err.textContent = msg; });
      if (!p || !p.then) return;
      P.saving(fresh, true);
      p.then(function(msg){ P.saving(fresh, false, label); m.hidden = true; m.dispatchEvent(new Event('psl-done', {bubbles: true})); if (msg) P.toast(msg); return P.reload(); })
       .catch(function(e){ P.saving(fresh, false, label); err.textContent = P.errText(e); });
    });
    m.hidden = false;
    var f = m.querySelector('input:not([type=hidden]):not([readonly]), select'); if (f) f.focus();
    m.querySelectorAll('input[type="date"]').forEach(function(d){
      var reset = P.dateField(d); var min = d.getAttribute('data-min'); reset(min || ''); if (d.getAttribute('data-val')) d.value = d.getAttribute('data-val');
    });
  }
  function field(label, inner, opts){
    opts = opts || {};
    return '<label class="adm-field' + (opts.span ? ' lab-span' : '') + (opts.half ? ' pd-half' : '') + '"' + (opts.hidden ? ' hidden' : '') + (opts.id ? ' id="' + opts.id + '"' : '') + '><span>' + label + (opts.req ? ' <i class="lab-req">*</i>' : '') +
      (opts.date ? ' <span class="adm-dirty" data-back hidden>บันทึกย้อนหลัง</span>' : '') + '</span>' + inner + (opts.hint ? '<span class="hint">' + opts.hint + '</span>' : '') + '</label>';
  }
  function dateF(id, min){ return field('วันที่', '<input type="date" id="' + id + '" required' + (min ? ' data-min="' + esc(min) + '"' : '') + '>', {req: true, date: true, hint: 'ไม่ใช่วันนี้ = ติดป้าย "บันทึกย้อนหลัง"'}); }
  function num(id, val, min, max, ph){ return '<input type="number" id="' + id + '" inputmode="numeric" step="1"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + ' min="' + (min == null ? 0 : min) + '"' + (max != null ? ' max="' + max + '"' : '') + ' value="' + (val == null ? '' : esc(val)) + '">'; }
  function sel(id, list, val){ return '<select class="dept-focus-select psl-select" id="' + id + '">' + list.map(function(o){ return opt(o[0], o[1], o[0] === val); }).join('') + '</select>'; }
  function txt(id, ph, val, list){ return '<input type="text" id="' + id + '" autocomplete="off"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (val ? ' value="' + esc(val) + '"' : '') + (list ? ' list="' + id + '-dl"' : '') + '>' +
      (list ? '<datalist id="' + id + '-dl">' + list.map(function(v){ return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>' : ''); }
  function intv(id){ var el = $(id), v = el ? el.value.trim() : ''; return v === '' ? null : /^\d+$/.test(v) ? +v : NaN; }
  function dateCheck(id, min){
    var d = $(id).value;
    return !d ? 'กรุณาระบุวันที่' : d > today() ? 'วันที่ต้องไม่เกินวันนี้' : min && d < min ? 'วันที่ต้องไม่ก่อน ' + dmy(min) : '';
  }
  function rpc(name, args){ return sb.rpc(name, args).then(function(r){ if (r.error) throw r.error; return r.data; }); }
  function mediaOptions(phase){
    // สูตรอาหาร (รหัส M) ที่ใช้งานอยู่ — Type ที่ตรงกับงานขึ้นก่อน
    var act = ((P.data() || {}).media || []).filter(function(m){ return m.active !== false; });   // P.data(): ใช้ได้แม้ยังไม่ได้เปิดหน้าของไฟล์นี้ (modal รับจาก R&D อยู่ใน production.js)
    var key = function(m){ var c = /^M(\d+)$/.exec(m.name || ''); return c ? +c[1] : 9999; };
    act.sort(function(a, b){ return key(a) - key(b); });
    var fit = act.filter(function(m){ return m.phase === phase; }), rest = act.filter(function(m){ return m.phase !== phase; });
    var o = function(m){ return opt(m.name, m.name + (m.phase ? ' · ' + m.phase : '')); };
    return opt('', '— เลือกสูตรอาหาร —') + (fit.length ? '<optgroup label="Type ' + esc(phase) + '">' + fit.map(o).join('') + '</optgroup>' : '') +
      (rest.length ? '<optgroup label="สูตรอื่น">' + rest.map(o).join('') + '</optgroup>' : '');
  }
  function varietyList(){ var V = P.vars(); return Object.keys(V).map(function(k){ return V[k].th_name || V[k].sci_name || k; }); }
  function varietyCode(name){
    var V = P.vars(), t = String(name || '').trim().toLowerCase();
    var hit = Object.keys(V).filter(function(k){ return k.toLowerCase() === t || String(V[k].th_name || '').toLowerCase() === t || String(V[k].sci_name || '').toLowerCase() === t; })[0];
    return hit || String(name || '').trim();
  }
  var me = function(){ return P.me(); };
  window.pslProdUI = {mediaOptions: mediaOptions, modal: modal, show: show, field: field, txt: txt, sel: sel, head: head, panel: panel, table: table, rpc: rpc, dateF: dateF, dateCheck: dateCheck,
    ICON_PLUS: ICON_PLUS, mat: function(){ return MAT; }, openSupIntake: openSupIntake, rerender: function(){ rerender(); }};

  // รับกล้าจาก Supplier
  function openSupIntake(preSup, mode, prePo){
    compute();
    var m = modal('nr-sup-modal', 'รับกล้า', true);
    var sups = []; D.intakes.forEach(function(i){ if (sups.indexOf(i.supplier) < 0) sups.push(i.supplier); });
    var head = function(no, t){ return '<h4 class="lab-span pd-sec"><span>' + no + '</span>' + t + '</h4>'; };
    var isRnd = function(){ return $('si-from').value === 'rnd'; };
    show(m, head('01', 'ข้อมูลการรับ') +
      field('ผู้ส่ง', sel('si-from', [['rnd', 'R&D'], ['sup', 'Supplier']], mode === 'rnd' ? 'rnd' : (preSup ? 'sup' : 'rnd')), {req: true}) +
      field('ชื่อผู้ส่ง', txt('si-who', 'ชื่อผู้นำส่ง / ชื่อ Supplier', '', sups), {req: true}) +
      field('ประเภทสินค้า', sel('si-type', [['hard', 'กล้าพร้อมเปลี่ยนถุง'], ['plug', 'ตุ้มตอน']], 'hard'), {req: true}) +
      dateF('si-date') +
      field('เลขที่ใบส่งมอบ', txt('si-dn', 'เลขที่ในใบส่งมอบของ R&D'), {req: true, id: 'si-dn-f'}) +
      field('สายพันธุ์', txt('si-var', 'เลือกจากทะเบียนหรือพิมพ์', '', varietyList()), {req: true}) +
      field('อ้างอิง PO ในระบบ', '<select class="dept-focus-select psl-select" id="si-poid"></select>', {id: 'si-poid-f', hidden: true, hint: 'มี PO ที่เปิดอยู่ของ Supplier + สายพันธุ์นี้ ต้องเลือกอ้างอิง'}) +
      head('02', 'ตรวจนับและคัดคุณภาพ') +
      field('จำนวนที่มาส่ง', num('si-sent', '', 1, null, 'ระบุจำนวน'), {req: true, half: true}) +
      field('หน่วยนับ', txt('si-unit', 'พิมพ์หน่วยนับ เช่น ต้น', 'ต้น', ['ต้น', 'ขวด', 'ถุง', 'กอ']), {half: true}) +
      '<div class="lab-span pd-rej" id="si-rejs"></div>' +
      '<div class="lab-span"><button type="button" class="adm-link" id="si-rej-add">+ เพิ่มเหตุผลที่ไม่ผ่าน</button></div>' +
      head('03', 'รับเข้า Batch') +
      field('Batch ปลายทาง', '<select class="dept-focus-select psl-select" id="si-batch"></select>', {span: true, hint: 'เลือก Batch รอเปลี่ยนถุงที่ยังไม่เสร็จสิ้นและเป็นสายพันธุ์เดียวกัน หรือสร้าง Batch ใหม่'}) +
      '<p class="lab-span pd-modal-info" id="si-sum"></p>' +
      field('หมายเหตุ', '<textarea id="si-note" rows="3"></textarea>', {span: true}), 'บันทึกรับกล้า', function(fail){
      var sent = intv('si-sent'), rr = rejRows(), rej = rr.total, note = $('si-note').value.trim(), who = $('si-who').value.trim(), rnd = isRnd();
      var err = dateCheck('si-date') || (!who ? 'กรุณาระบุชื่อผู้ส่ง' : (!rnd && poOpts().length && !$('si-poid').value) ? 'มี PO ที่ยังรับไม่ครบ — กรุณาเลือกอ้างอิง PO' : !$('si-dn').value.trim() ? (rnd ? 'กรุณาระบุเลขที่ใบส่งมอบ' : 'กรุณาระบุเลขที่ใบส่งของ') : !$('si-var').value.trim() ? 'กรุณาระบุสายพันธุ์' :
        !(sent >= 1) ? 'จำนวนที่มาส่งต้องเป็นจำนวนเต็มมากกว่า 0' : rr.bad ? rr.bad : rej > sent ? 'ไม่ผ่านเกณฑ์ (' + n(rej) + ') มากกว่าจำนวนที่มาส่ง (' + n(sent) + ')' :
        rr.rows.some(function(x){ return /^อื่นๆ/.test(x.r); }) && !note ? 'กรุณาระบุสาเหตุในหมายเหตุ' : '');
      if (err) { fail(err); return; }
      var typeTxt = $('si-type').value === 'plug' ? 'ตุ้มตอน' : 'กล้าพร้อมเปลี่ยนถุง';
      return rpc('prod_receive_supplier', {p_email: me().email, p_bu: BU, p_on: $('si-date').value, p_supplier: rnd ? 'R&D' : who, p_variety: varietyCode($('si-var').value),
        p_sent: sent, p_rejected: rej, p_reason: rej ? rr.rows.map(function(x){ return (/^อื่นๆ/.test(x.r) ? note : x.r) + (rr.rows.length > 1 ? ' (' + n(x.c) + ')' : ''); }).join(', ') : null, p_unit_cost: null,
        p_note: 'ผู้ส่ง: ' + who + ' · ' + typeTxt + (($('si-unit').value.trim() || 'ต้น') !== 'ต้น' ? ' · หน่วย ' + $('si-unit').value.trim() : '') + (note ? ' · ' + note : ''), p_batch: $('si-batch').value || null,
        p_po: null, p_dn: $('si-dn').value.trim(), p_po_id: rnd || !$('si-poid').value ? null : +$('si-poid').value})
        .then(function(r){
          return (r.batch_id && r.added ? 'เติมเข้า Batch ' + r.batch_id + ' แล้ว · ' + n(sent - rej) + ' ต้น (รอเปลี่ยนถุง)' : r.batch_id ? 'รับเข้าเป็น Batch ' + r.batch_id + ' แล้ว · ' + n(sent - rej) + ' ต้น (รอเปลี่ยนถุง — บันทึกการเปลี่ยนถุงที่หน้า Batch)' : 'บันทึกการรับแล้ว ' + r.intake_no + ' · ไม่มีของผ่านเกณฑ์ จึงไม่สร้าง Batch') +
            (r.backdated ? ' (บันทึกย้อนหลัง)' : '');
        });
    });
    var foot = m.querySelector('.adm-modal-foot');
    if (!foot.querySelector('#pk-net-wrap')) { var nw = document.createElement('span'); nw.className = 'pd-net'; nw.id = 'pk-net-wrap'; nw.innerHTML = 'จำนวนรับสุทธิ <b id="pk-net">—</b> <span id="pk-unit">ต้น</span>'; foot.insertBefore(nw, foot.firstChild); }
    if (preSup && mode !== 'rnd') $('si-who').value = preSup;
    var rejBox = $('si-rejs');
    var addRej = function(){
      var d = document.createElement('div'); d.className = 'pd-rej-row';
      d.innerHTML = '<label class="adm-field"><span>สาเหตุที่ไม่ผ่าน</span>' + sel('', [['', '— ไม่มี / เลือกสาเหตุ —']].concat(SUP_REASONS.map(function(r){ return [r, r]; })), '').replace('<select ', '<select data-rr="r" ') + '</label>' +
        '<label class="adm-field"><span>จำนวนที่ไม่ผ่าน</span><input type="number" data-rr="c" inputmode="numeric" step="1" min="0" placeholder="ระบุจำนวน"></label>';
      rejBox.appendChild(d);
    };
    addRej();
    $('si-rej-add').onclick = function(){ addRej(); };
    function rejRows(){
      var rows = [], total = 0, bad = '';
      [].forEach.call(rejBox.querySelectorAll('.pd-rej-row'), function(d){
        var r = d.querySelector('[data-rr=r]').value, v = d.querySelector('[data-rr=c]').value.trim(), c = v === '' ? 0 : /^\d+$/.test(v) ? +v : NaN;
        if (c !== c) { bad = bad || 'จำนวนที่ไม่ผ่านต้องเป็นจำนวนเต็ม'; return; }
        if (c > 0 && !r) { bad = bad || 'กรุณาเลือกสาเหตุที่ไม่ผ่านเกณฑ์'; return; }
        if (c > 0) { rows.push({r: r, c: c}); total += c; }
      });
      return {rows: rows, total: total, bad: bad};
    }
    var sumUp = function(){
      var sent = intv('si-sent') || 0, rej = rejRows().total, pass = Math.max(0, sent - rej);
      var net = $('pk-net'); if (net) net.textContent = sent ? n(pass) : '0';
      var un = ($('si-unit').value.trim() || 'ต้น'), pu = $('pk-unit'); if (pu) pu.textContent = un;
      $('si-sum').textContent = sent ? 'ผ่านเกณฑ์ ' + n(pass) + ' ' + un + (pass ? ' → เข้า Batch "รอเปลี่ยนถุง" ' + n(pass) + ' ' + un : ' — ไม่สร้าง Batch') : '';
    };
    var fillBatch = function(){
      var code = varietyCode($('si-var').value), cur = $('si-batch').value;
      var list = B.filter(function(x){ return x.kind === 'in_sup' && x.left > 0 && code && x.b.variety === code; });
      $('si-batch').innerHTML = opt('', 'สร้าง Batch ใหม่') + list.map(function(x){ return opt(x.id, 'เติมเข้า ' + x.id + ' · คงเหลือรอเปลี่ยน ' + n(x.left) + ' ต้น · ' + dmy(x.b.received_on)); }).join('');
      if (cur && list.some(function(x){ return x.id === cur; })) $('si-batch').value = cur;
    };
    var poOpts = function(){
      if (isRnd() || !window.pslProdPO) return [];
      return window.pslProdPO.openFor($('si-who').value, varietyCode($('si-var').value));
    };
    var fillPo = function(){
      var cur = $('si-poid').value || (prePo ? String(prePo) : ''), list = poOpts();
      $('si-poid-f').hidden = isRnd() || !list.length;
      $('si-dn-f').querySelector('input').placeholder = isRnd() ? 'เลขที่ในใบส่งมอบของ R&D' : 'เลขที่ในใบส่งของจาก Supplier';
      $('si-dn-f').querySelector('span').firstChild.textContent = isRnd() ? 'เลขที่ใบส่งมอบ' : 'เลขที่ใบส่งของ';
      if (isRnd()) return;
      $('si-poid').innerHTML = opt('', list.length ? '— เลือก PO ที่อ้างอิง —' : 'ไม่มี PO ที่เปิดอยู่ (รับโดยไม่อ้างอิง)') + list.map(function(x){ return opt(String(x.id), x.po_no + ' · เหลือรับ ' + n(x.left) + ' ต้น'); }).join('');
      if (cur && list.some(function(x){ return String(x.id) === cur; })) $('si-poid').value = cur;
      var sent = intv('si-sent') || 0, rej = rejRows().total, sel = list.filter(function(x){ return String(x.id) === $('si-poid').value; })[0];
      if (sel && sent - rej > sel.left) $('si-sum').textContent += ' · ⚠ เกินจำนวนที่เหลือรับใน PO (' + n(sel.left) + ' ต้น)';
    };
    var all = function(){ sumUp(); fillBatch(); fillPo(); };
    m.querySelector('form').oninput = all; m.querySelector('form').onchange = all; all();
  }
  // ---------- รับเข้ากระบวนการ (ตั้ง Batch) — ปุ่มหลักที่หัวตาราง Batch ของทะเบียนกล้าไผ่ ----------
  // R&D: ใช้ขวดจากคลัง X ขวด → ตัดแยกเนื้อเยื่อได้ Y ขวด → เร่งราก (สูตรเร่งราก) + แม่พันธุ์ (สูตรเลี้ยงต้น) = Y (migration 0039)
  // คลังรับเข้า = ของที่ตรวจรับผ่านเกณฑ์แล้วแต่ยังไม่ได้นำไปตั้ง Batch
  function rndStock(){
    var used = {};
    D.sources.forEach(function(s){ if (s.receipt_id != null) used[s.receipt_id] = (used[s.receipt_id] || 0) + (+s.qty || 0) + (+s.lost || 0); });
    return D.receipts.filter(function(r){ return !r.batch_id && r.intake_no; }).map(function(r){
      var l = P.lotOf(r.lot_id);
      return {id: r.id, no: r.intake_no, left: Math.max(0, (+r.received || 0) - (used[r.id] || 0)), on: r.received_on,
              v: l ? l.variety_code : '', sub: r.delivery_no + ' · ' + r.lot_id + ' · รับ ' + dmy(r.received_on)};
    }).filter(function(x){ return x.left > 0; }).sort(function(a, b){ return a.on < b.on ? -1 : a.on > b.on ? 1 : a.id - b.id; });
  }
  function supStock(){
    return SUP.filter(function(x){ return x.left > 0; }).map(function(x){
      return {no: x.i.intake_no, left: x.left, on: x.i.received_on, v: x.i.variety, sub: x.i.supplier + ' · รับ ' + dmy(x.i.received_on)};
    }).sort(function(a, b){ return a.on < b.on ? -1 : a.on > b.on ? 1 : (a.no < b.no ? -1 : 1); });
  }
  function vKey(v){ return String(v || '').trim().toLowerCase(); }
  function srcRows(list, unit){
    return '<div class="adm-field lab-span"><span>เลือกจำนวนจากคลังรับเข้า (' + unit + ') <i class="lab-req">*</i></span><div class="pd-recv-items">' +
      '<div class="pd-recv-head"><span>รายการรับ</span><span class="num">คงเหลือในคลัง</span><span>ใช้ครั้งนี้</span></div>' +
      list.map(function(s, i){
        return '<div class="pd-recv-row"><div class="pd-recv-src"><b>' + esc(s.no) + '</b><span>' + esc(s.sub) + '</span></div><span class="num pd-recv-sent">' + n(s.left) + '</span>' +
          '<div class="pd-recv-in"><input type="number" data-src="' + i + '" min="0" max="' + s.left + '" step="1" inputmode="numeric" placeholder="0"' + (list.length === 1 ? ' value="' + s.left + '"' : '') +
          ' aria-label="ใช้จาก ' + esc(s.no) + '"></div></div>';
      }).join('') + '</div><span class="hint" id="nr-src-sum"></span></div>';
  }
  function srcVals(list){
    return list.map(function(s, i){ var el = document.querySelector('[data-src="' + i + '"]'), v = el ? el.value.trim() : ''; return v === '' ? 0 : /^\d+$/.test(v) ? +v : NaN; });
  }
  function openNewBatch(){
    var R = rndStock(), S = supStock();
    var m = modal('nr-new-modal', 'นำของค้างในคลังเข้า Batch', true);
    var srcOpt = [['rnd', 'กล้าไผ่จาก R&D (' + n(R.reduce(function(s, x){ return s + x.left; }, 0)) + ' ขวดในคลัง)'],
                  ['sup', 'ตุ้มตอนจาก Supplier (' + n(S.reduce(function(s, x){ return s + x.left; }, 0)) + ' ต้นในคลัง)']];
    var src = R.length || !S.length ? 'rnd' : 'sup', list = [];
    show(m, field('นำกล้ามาจาก', sel('nb-src', srcOpt, src), {req: true}) +
      field('สายพันธุ์', '<select class="dept-focus-select psl-select" id="nb-var"></select>', {req: true, hint: '1 Batch = สายพันธุ์เดียว'}) +
      '<div class="pd-contents" id="nb-dyn"></div>' + dateF('nb-date') +
      field('หมายเหตุ', txt('nb-note'), {span: true}), 'ตั้ง Batch', function(fail){
      if (!list.length) { fail(src === 'rnd' ? 'ไม่มีกล้าจาก R&D ค้างในคลัง' : 'ไม่มีตุ้มตอนจาก Supplier ค้างในคลัง'); return; }
      var q = srcVals(list), sum = q.reduce(function(s, v){ return s + v; }, 0), unit = src === 'rnd' ? 'ขวด' : 'ต้น';
      var bad = q.map(function(v, i){ return !(v >= 0 && v <= list[i].left) ? list[i].no + ': ใช้ได้ 0 ถึง ' + n(list[i].left) + ' ' + unit : ''; }).filter(Boolean)[0];
      var used = list.filter(function(s, i){ return q[i] > 0; });
      var min = used.reduce(function(mx, s){ return s.on > mx ? s.on : mx; }, '');
      var err = bad || (sum < 1 ? 'ใส่จำนวนที่จะใช้จากคลังอย่างน้อย 1 รายการ' : '') || dateCheck('nb-date', min);
      var note = $('nb-note').value.trim() || null;
      if (src === 'rnd') {
        var cut = intv('nb-cut'), mo = intv('nb-mother') || 0, ro = intv('nb-root') || 0;
        err = err || (!(cut >= 1) ? 'กรุณาใส่จำนวนขวดที่ตัดแยกเนื้อเยื่อได้' : !(mo >= 0 && ro >= 0) ? 'จำนวนต้องเป็นจำนวนเต็ม' : mo + ro < 1 ? 'ใส่จำนวนเร่งรากหรือแม่พันธุ์อย่างน้อย 1' :
          mo + ro !== cut ? 'เร่งราก + แม่พันธุ์ (' + n(mo + ro) + ') ต้องเท่ากับจำนวนที่ตัดแยกได้ (' + n(cut) + ')' :
          ro && !$('nb-medium').value ? 'กรุณาเลือกสูตรอาหารเร่งราก' : mo && !$('nb-mmedium').value ? 'กรุณาเลือกสูตรอาหารเลี้ยงต้น (แม่พันธุ์)' : '');
        if (err) { fail(err); return; }
        return rpc('prod_batch_from_rnd', {p_email: me().email, p_bu: BU, p_on: $('nb-date').value, p_mother: mo, p_root: ro,
          p_medium: ro ? $('nb-medium').value : null, p_size: ro ? ($('nb-size').value || null) : null,
          p_mother_medium: mo ? $('nb-mmedium').value : null, p_mother_size: mo ? ($('nb-msize').value || null) : null, p_note: note,
          p_sources: list.map(function(s, i){ return {receipt_id: s.id, qty: q[i]}; }).filter(function(x){ return x.qty > 0; })}).then(function(r){
          return 'รับเข้ากระบวนการแล้ว: ' + [r.root ? r.root + ' (เร่งราก ' + n(ro) + ' ขวด)' : '', r.mother ? r.mother + ' (แม่พันธุ์ ' + n(mo) + ' ขวด)' : ''].filter(Boolean).join(', ');
        });
      }
      var lost = intv('nb-lost') || 0;
      err = err || (!(lost >= 0) || lost >= sum ? 'จำนวนที่ตายต้องน้อยกว่า ' + n(sum) : '');
      if (err) { fail(err); return; }
      return rpc('prod_batch_from_supplier', {p_email: me().email, p_bu: BU, p_on: $('nb-date').value, p_step: $('nb-step').value, p_lost: lost, p_note: note,
        p_sources: list.map(function(s, i){ return {intake_no: s.no, qty: q[i]}; }).filter(function(x){ return x.qty > 0; })})
        .then(function(r){ return 'ตั้ง Batch ' + r.batch_id + ' แล้ว · ' + n(sum - lost) + ' ต้น'; });
    });
    function fillVars(){
      var all = src === 'rnd' ? R : S, seen = {}, vs = [];
      all.forEach(function(x){ var k = vKey(x.v); if (!seen[k]) { seen[k] = {v: x.v, left: 0, c: 0}; vs.push(k); } seen[k].left += x.left; seen[k].c++; });
      $('nb-var').innerHTML = vs.length ? vs.map(function(k){ return opt(k, vName(seen[k].v) + ' · ' + n(seen[k].left) + (src === 'rnd' ? ' ขวด' : ' ต้น') + ' (' + n(seen[k].c) + ' รายการ)'); }).join('')
        : opt('', '— ไม่มีของในคลัง —');
    }
    function fillDyn(){
      var k = $('nb-var').value, all = src === 'rnd' ? R : S;
      list = all.filter(function(x){ return k && vKey(x.v) === k; });
      var dyn = $('nb-dyn');
      if (!list.length) { dyn.innerHTML = '<p class="lab-span pd-modal-info">ไม่มีของค้างในคลังของแหล่งนี้ — รับกล้าใหม่ที่หน้า "รับจาก ' + (src === 'rnd' ? 'R&amp;D' : 'Supplier') + '" จะเป็น Batch ทันที</p>'; return; }
      dyn.innerHTML = srcRows(list, src === 'rnd' ? 'ขวด' : 'ต้น') + (src === 'rnd'
        ? field('ตัดแยกเนื้อเยื่อได้ทั้งหมด (ขวด)', num('nb-cut', '', 1), {req: true, span: true, hint: 'จำนวนขวดหลังตัดแยก (มักมากกว่าขวดที่ใช้จากคลัง) — แล้วแบ่งเป็นเร่งราก + แม่พันธุ์'}) +
          '<div class="lab-span lab-sec-sub pd-nb-sec">เร่งราก → Batch ใหม่ ขั้นที่ 10B</div>' +
          field('จำนวน (ขวด)', num('nb-root', 0, 0)) +
          field('สูตรอาหารเร่งราก', '<select class="dept-focus-select psl-select" id="nb-medium">' + mediaOptions('Rooting') + '</select>', {id: 'nb-medium-f'}) +
          field('ขนาดขวด', sel('nb-size', [['', '— ไม่ระบุ —']].concat(SIZES.map(function(z){ return [z, z]; })), ''), {id: 'nb-size-f'}) +
          '<div class="lab-span lab-sec-sub pd-nb-sec">แม่พันธุ์ของ Production → Batch ใหม่ ขั้นที่ 6 (Sub-culture ต่อในห้อง LAB)</div>' +
          field('จำนวน (ขวด)', num('nb-mother', 0, 0)) +
          field('สูตรอาหารเลี้ยงต้น', '<select class="dept-focus-select psl-select" id="nb-mmedium">' + mediaOptions('Multiplication') + '</select>', {id: 'nb-mmedium-f'}) +
          field('ขนาดขวด', sel('nb-msize', [['', '— ไม่ระบุ —']].concat(SIZES.map(function(z){ return [z, z]; })), ''), {id: 'nb-msize-f'})
        : field('ขนาดถุง', sel('nb-step', [['15', 'ถุงดำ 5 นิ้ว (ขั้นที่ 15)']], '15'), {req: true}) +
          field('ตายตอนย้ายถุง (ต้น)', num('nb-lost', 0, 0)));
      sync();
    }
    function sync(){
      if (!list.length) return;
      var q = srcVals(list), sum = q.reduce(function(s, v){ return s + (v || 0); }, 0);
      if (src === 'rnd') {
        var cut = intv('nb-cut'), ro = intv('nb-root') || 0, mo = intv('nb-mother') || 0;
        $('nr-src-sum').textContent = 'ใช้จากคลังรวม ' + n(sum) + ' ขวด' + (cut >= 1 ? ' → ตัดแยกได้ ' + n(cut) + ' ขวด · เร่งราก ' + n(ro) + ' + แม่พันธุ์ ' + n(mo) + ' = ' + n(ro + mo) + (ro + mo === cut ? ' ✓' : ' (ต้องเท่ากับ ' + n(cut) + ')') : '');
        $('nb-medium-f').hidden = $('nb-size-f').hidden = !(ro > 0);
        $('nb-mmedium-f').hidden = $('nb-msize-f').hidden = !(mo > 0);
      } else {
        $('nr-src-sum').textContent = 'ใช้จากคลังรวม ' + n(sum) + ' ต้น · เข้า Batch ' + n(Math.max(0, sum - (intv('nb-lost') || 0))) + ' ต้น';
      }
    }
    var form = m.querySelector('form');
    form.oninput = sync;
    form.onchange = function(ev){
      if (ev.target.id === 'nb-src') { src = ev.target.value; fillVars(); fillDyn(); }
      else if (ev.target.id === 'nb-var') fillDyn();
    };
    fillVars(); fillDyn();
  }

  // ย้ายขั้นของ Batch
  function moveTargets(x){
    var st = stepsOf(x) || [], i = st.indexOf(x.step), out = [];
    if (i < 0) return out;
    if (x.kind === 'mother') {
      if (i < st.length - 1) out.push({to: st[i + 1], label: 'ขั้นที่ ' + st[i + 1] + ' · ' + STEP_NAME[st[i + 1]]});
      var c = +(String(x.cycle || 'C0').replace(/\D/g, '') || 0);
      if (x.step === '9' && c < 3) out.push({to: '6', label: 'Sub-culture → ขั้นที่ 6 รอบถัดไป (C' + (c + 1) + ')'});
    } else {
      st.slice(i + 1).forEach(function(k){ if (k === 'FG' && x.step !== '15') return; out.push({to: k, label: k === 'FG' ? 'FG · กล้าสูง 100 ซม. (Finished Goods)' : 'ขั้นที่ ' + k + ' · ' + STEP_NAME[k]}); });
    }
    return out;
  }
  function segHtml(id, val){
    return '<input type="hidden" id="' + id + '" value="' + esc(val || '') + '"><div class="lab-seg" data-seg="' + id + '">' +
      SIZES.map(function(z){ return '<button type="button" class="btn' + (z === val ? ' btn-primary' : '') + '" data-value="' + z + '">' + z + '</button>'; }).join('') + '</div>';
  }
  function openMove(x, pre){
    var tg = moveTargets(x); if (!tg.length) return;
    var preTo = pre && tg.some(function(t){ return t.to === pre; }) ? pre : tg[0].to;
    var mo = x.kind === 'mother', lab = inLab(x);
    var m = modal('nr-move-modal', 'ย้ายขั้น · ' + x.id);
    var body;
    if (lab) {
      body = dateF('mv-date', x.since) + field('ย้ายไปขั้น', sel('mv-to', tg.map(function(t){ return [t.to, t.label]; }), preTo), {req: true, span: true}) +
        '<div class="lab-fieldset lab-span"><label class="adm-field"><span>จำนวนขวดที่นำมาย้าย <i class="lab-req">*</i></span><input type="number" id="mv-moved" value="' + x.left + '" readonly><span class="hint">มีอยู่ ' + n(x.left) + ' ' + esc(x.unit) + ' · ย้ายทั้ง Batch</span></label>' +
        '<div class="adm-field"><span>ขนาด</span><span class="hint">ใช้ขนาดเดิมของ Batch</span></div></div>' +
        '<div class="lab-fieldset lab-span"><label class="adm-field"><span>จำนวนขวดที่ได้ <i class="lab-req">*</i></span>' + num('mv-got', x.left, 1, mo ? null : x.left) +
        '<span class="hint">' + (mo ? 'Sub-culture ขวดเพิ่มได้' : 'น้อยกว่าที่นำมาย้าย = ขวดเสียระหว่างย้าย') + '</span></label>' +
        '<div class="adm-field"><span>ขนาด</span>' + segHtml('mv-size', '') + '</div></div>' +
        (mo ? field('สูตรอาหารในขั้นใหม่', '<select class="dept-focus-select psl-select" id="mv-medium">' + mediaOptions('Multiplication') + '</select>', {req: true, span: true}) : '') +
        field('หมายเหตุ', txt('mv-note'), {span: true});
    } else {
      body = '<p class="lab-span pd-modal-info">ตอนนี้ ' + esc(stepText(x.step, x.cycle)) + ' · คงเหลือ ' + n(x.left) + ' ' + esc(x.unit) + ' — ย้ายทั้ง Batch</p>' +
        dateF('mv-date', x.since) + field('ไปขั้น', sel('mv-to', tg.map(function(t){ return [t.to, t.label]; }), preTo), {req: true}) +
        field('ตายระหว่างย้าย (' + esc(x.unit) + ')', num('mv-lost', 0, 0, x.left)) + field('หมายเหตุ', txt('mv-note'), {span: true});
    }
    show(m, body, lab ? 'ย้ายขั้น' : 'บันทึกย้ายขั้น', function(fail){
      var got = lab ? intv('mv-got') : null, lost = lab ? (mo ? 0 : x.left - (got || 0)) : (intv('mv-lost') || 0);
      var err = dateCheck('mv-date', x.since) || (lab ? (!(got >= 1) ? 'จำนวนขวดที่ได้ต้องมากกว่า 0' : !mo && got > x.left ? 'ขวดที่ได้ต้องไม่เกิน ' + n(x.left) :
        mo && !$('mv-medium').value ? 'กรุณาเลือกสูตรอาหาร' : '') :
        (!(lost >= 0) || lost > x.left ? 'ตายระหว่างย้ายต้องอยู่ระหว่าง 0 ถึง ' + n(x.left) : lost >= x.left ? 'ถ้าตายหมดให้ใช้ "บันทึกต้นตาย"' : ''));
      if (err) { fail(err); return; }
      return rpc('prod_move_batch', {p_email: me().email, p_bu: BU, p_batch: x.id, p_on: $('mv-date').value, p_to: $('mv-to').value, p_got: got, p_lost: lost,
        p_medium: mo ? $('mv-medium').value : null, p_size: lab ? ($('mv-size').value || null) : null, p_note: $('mv-note').value.trim() || null})
        .then(function(r){ return x.id + (r.step === 'FG' ? ' เปลี่ยนเป็น FG (พร้อมส่ง)' : ' ย้ายไปขั้นที่ ' + r.step) + (r.cycle && r.cycle !== 'C0' ? ' (' + r.cycle + ')' : '') + ' แล้ว · ' + n(r.left) + ' ' + x.unit; });
    });
    m.querySelectorAll('[data-seg] [data-value]').forEach(function(bt){
      bt.addEventListener('click', function(){
        var wrap = bt.parentNode, id = wrap.getAttribute('data-seg'), on = bt.classList.contains('btn-primary');
        wrap.querySelectorAll('.btn').forEach(function(o){ o.classList.remove('btn-primary'); });
        if (!on) bt.classList.add('btn-primary');
        $(id).value = on ? '' : bt.getAttribute('data-value');
      });
    });
  }
  // บันทึกการเปลี่ยนขวด / เปลี่ยนถุง (ทยอยได้หลายครั้ง) — กรอกแค่ "ใช้ไป" กับ "ได้"; ของเสียบันทึกที่ขั้นถัดไปของ Batch ปลายทาง
  function openConvRnd(x){
    var m = modal('nr-conv-modal', 'บันทึกการเปลี่ยนขวด · ' + x.id);
    show(m, '<p class="lab-span pd-modal-info">รอเปลี่ยน ' + n(x.left) + ' ขวด — เปลี่ยนทยอยได้หลายครั้ง · ไม่ต้องกรอกของเสีย (ไปบันทึกต้นตายที่ Batch ปลายทางในขั้นถัดไป) · ขวดที่ได้มากหรือน้อยกว่าที่ใช้ก็ได้</p>' +
      dateF('cv-date', x.b.received_on) + field('ขวดที่นำมาเปลี่ยนครั้งนี้', num('cv-used', x.left, 1, x.left), {req: true}) +
      '<div class="lab-fieldset lab-span"><div class="pd-sec-head">เร่งราก <small>ขั้นที่ 10B</small></div>' +
        field('จำนวนขวดที่ได้', num('cv-root', 0, 0)) +
        field('ขนาดขวด', sel('cv-rsize', [['', '— ไม่ระบุ —']].concat(SIZES.map(function(z){ return [z, z]; })), '')) +
        field('สูตรอาหารเร่งราก', '<select class="dept-focus-select psl-select" id="cv-medium">' + mediaOptions('Rooting') + '</select>', {span: true, hint: 'ต้องเลือกถ้ามีขวดเร่งราก'}) + '</div>' +
      '<div class="lab-fieldset lab-span"><div class="pd-sec-head">แม่พันธุ์ <small>ขั้นที่ 6</small></div>' +
        field('จำนวนขวดที่ได้', num('cv-mother', 0, 0)) +
        field('ขนาดขวด', sel('cv-msize', [['', '— ไม่ระบุ —']].concat(SIZES.map(function(z){ return [z, z]; })), '')) +
        field('สูตรอาหารเลี้ยงต้น', '<select class="dept-focus-select psl-select" id="cv-mmedium">' + mediaOptions('Multiplication') + '</select>', {span: true, hint: 'ต้องเลือกถ้ามีขวดแม่พันธุ์'}) + '</div>' +
      field('หมายเหตุ', txt('cv-note'), {span: true}), 'บันทึกการเปลี่ยนขวด', function(fail){
      var used = intv('cv-used'), ro = intv('cv-root') || 0, mo = intv('cv-mother') || 0;
      var err = dateCheck('cv-date', x.b.received_on) || (!(used >= 1 && used <= x.left) ? 'ขวดที่นำมาเปลี่ยนต้องอยู่ระหว่าง 1 ถึง ' + n(x.left) :
        !(ro >= 0 && mo >= 0) || ro + mo < 1 ? 'ใส่จำนวนขวดที่ได้ (เร่งรากหรือแม่พันธุ์) อย่างน้อย 1' :
        ro > 0 && !$('cv-medium').value ? 'กรุณาเลือกสูตรอาหารเร่งราก' : mo > 0 && !$('cv-mmedium').value ? 'กรุณาเลือกสูตรอาหารเลี้ยงต้น (แม่พันธุ์)' : '');
      if (err) { fail(err); return; }
      return rpc('prod_convert_rnd', {p_email: me().email, p_bu: BU, p_batch: x.id, p_on: $('cv-date').value, p_used: used, p_root: ro, p_mother: mo,
        p_medium: ro ? $('cv-medium').value : null, p_size: ro ? ($('cv-rsize').value || null) : null,
        p_mother_medium: mo ? $('cv-mmedium').value : null, p_mother_size: mo ? ($('cv-msize').value || null) : null, p_note: $('cv-note').value.trim() || null})
        .then(function(r){ return 'บันทึกการเปลี่ยนขวดแล้ว · ' + [r.root ? r.root + ' (เร่งราก ' + n(ro) + ')' : '', r.mother ? r.mother + ' (แม่พันธุ์ ' + n(mo) + ')' : ''].filter(Boolean).join(', ') + ' · ยังรอเปลี่ยน ' + n(r.left) + ' ขวด'; });
    });
  }
  function openConvBag(x){
    var m = modal('nr-conv-modal', 'บันทึกการเปลี่ยนถุง · ' + x.id);
    show(m, '<p class="lab-span pd-modal-info">รอเปลี่ยนถุง ' + n(x.left) + ' ต้น — เปลี่ยนเป็นถุงดำ 5 นิ้ว (ขั้นที่ 15) ทยอยได้หลายครั้ง · ไม่ต้องกรอกต้นที่ตาย (ไปบันทึกต้นตายที่ Batch ปลายทางในขั้นถัดไป)</p>' +
      dateF('cv-date', x.b.received_on) + field('ต้นที่นำมาเปลี่ยนถุงครั้งนี้', num('cv-used', x.left, 1, x.left), {req: true}) +
      field('ได้ในถุงใหม่ (ต้น)', num('cv-got', x.left, 1), {req: true, hint: 'ว่าง = เท่ากับที่นำมาเปลี่ยน'}) +
      field('หมายเหตุ', txt('cv-note'), {span: true}), 'บันทึกการเปลี่ยนถุง', function(fail){
      var used = intv('cv-used'), got = intv('cv-got');
      var err = dateCheck('cv-date', x.b.received_on) || (!(used >= 1 && used <= x.left) ? 'ต้นที่นำมาเปลี่ยนต้องอยู่ระหว่าง 1 ถึง ' + n(x.left) : got !== null && !(got >= 1) ? 'จำนวนต้นที่ได้ต้องมากกว่า 0' : '');
      if (err) { fail(err); return; }
      return rpc('prod_convert_bag', {p_email: me().email, p_bu: BU, p_batch: x.id, p_on: $('cv-date').value, p_used: used, p_got: got, p_note: $('cv-note').value.trim() || null})
        .then(function(r){ return 'บันทึกการเปลี่ยนถุงแล้ว · Batch ' + r.bag + ' · ยังรอเปลี่ยน ' + n(r.left) + ' ต้น'; });
    });
  }
  function openSplitRoot(x){
    var tgtOpts = x.kids.map(function(k){ return BY[k.batch_id]; }).filter(function(k, i, arr){ return k && k.kind === 'root' && k.left > 0 && String(k.step) === '10B' && arr.indexOf(k) === i; })
      .map(function(k){ return '<option value="' + esc(k.id) + '">เติมเข้า ' + esc(k.id) + ' · คงเหลือ ' + n(k.left) + ' ขวด</option>'; }).join('');
    var m = modal('nr-sr-modal', 'แบ่งไปเร่งราก · ' + x.id);
    show(m, '<p class="lab-span pd-modal-info">ตอนนี้ ' + esc(stepText(x.step, x.cycle)) + ' · คงเหลือ ' + n(x.left) + ' ขวด — ส่วนที่แบ่งตั้งเป็น Batch เร่งรากใหม่ (ขั้นที่ 10B)</p>' +
      field('แบ่งเข้า Batch', '<select class="dept-focus-select psl-select" id="sr-target"><option value="">สร้าง Batch เร่งรากใหม่</option>' + tgtOpts + '</select>', {span: true, hint: 'แบ่งไปเร่งรากได้หลายครั้ง — เลือกเติมเข้า Batch ที่แบ่งไว้ก่อนหน้า (ยังอยู่ขั้น 10B) หรือตั้งใหม่'}) +
      dateF('sr-date', x.since) + field('ขวดที่นำมาแบ่ง', num('sr-qty', '', 1, x.left), {req: true}) +
      field('ขวดในเร่งราก', num('sr-got', '', 1), {hint: 'ว่าง = เท่ากับที่นำมาแบ่ง'}) +
      field("สูตรอาหารเร่งราก", '<select class="dept-focus-select psl-select" id="sr-medium">' + mediaOptions('Rooting') + '</select>', {hint: "ไม่ต้องเลือกถ้าเติมเข้า Batch เดิม"}) +
      field('ขนาดขวด', sel('sr-size', [['', '— ไม่ระบุ —']].concat(SIZES.map(function(z){ return [z, z]; })), '')) +
      field('หมายเหตุ', txt('sr-note'), {span: true}), 'ตั้ง Batch เร่งราก', function(fail){
      var q = intv('sr-qty'), g = intv('sr-got');
      var err = dateCheck('sr-date', x.since) || (!(q >= 1 && q <= x.left) ? 'ขวดที่นำมาแบ่งต้องอยู่ระหว่าง 1 ถึง ' + n(x.left) : g !== null && !(g >= 1) ? 'ขวดในเร่งรากต้องมากกว่า 0' :
        !$('sr-target').value && !$('sr-medium').value ? 'กรุณาเลือกสูตรอาหาร' : '');
      if (err) { fail(err); return; }
      return rpc('prod_split_root', {p_email: me().email, p_bu: BU, p_batch: x.id, p_on: $('sr-date').value, p_qty: q, p_got: g, p_medium: $('sr-medium').value,
        p_size: $('sr-size').value || null, p_note: $('sr-note').value.trim() || null, p_target: $('sr-target').value || null})
        .then(function(r){ return (r.added ? 'เติมเข้า Batch เร่งราก ' : 'ตั้ง Batch เร่งราก ') + r.batch_id + ' แล้ว'; });
    });
  }
  function openLoss(x){
    var m = modal('nr-loss-modal', 'บันทึกต้นตาย · ' + x.id);
    show(m, '<p class="lab-span pd-modal-info">คงเหลือ ' + n(x.left) + ' ' + esc(x.unit) + ' · ' + esc(stepText(x.step, x.cycle)) + '</p>' +
      dateF('ls-date', x.since) + field('จำนวน (' + esc(x.unit) + ')', num('ls-qty', '', 1, x.left), {req: true}) +
      field('สาเหตุ', sel('ls-cause', [['', '— เลือกสาเหตุ —']].concat(LOSS_CAUSES.map(function(c){ return [c, c]; })), ''), {req: true}) +
      field('หมายเหตุ', txt('ls-note'), {span: true}), 'บันทึก', function(fail){
      var q = intv('ls-qty'), c = $('ls-cause').value, note = $('ls-note').value.trim();
      var err = dateCheck('ls-date', x.since) || (!(q >= 1 && q <= x.left) ? 'จำนวนต้องอยู่ระหว่าง 1 ถึง ' + n(x.left) : !c ? 'กรุณาเลือกสาเหตุ' : /^อื่นๆ/.test(c) && !note ? 'กรุณาระบุสาเหตุในหมายเหตุ' : '');
      if (err) { fail(err); return; }
      return rpc('prod_record_loss', {p_email: me().email, p_bu: BU, p_batch: x.id, p_on: $('ls-date').value, p_qty: q, p_cause: /^อื่นๆ/.test(c) ? note : c, p_note: /^อื่นๆ/.test(c) ? null : (note || null)})
        .then(function(r){ return 'บันทึกต้นตาย ' + n(q) + ' แล้ว · ' + x.id + ' คงเหลือ ' + n(r.left); });
    });
  }
  function openCare(ids){
    ids = ids.filter(function(id){ return BY[id]; }); if (!ids.length) return;
    var topics = CARE_TOPICS.slice(); D.events.forEach(function(e){ if (e.kind === 'care' && e.topic && topics.indexOf(e.topic) < 0) topics.push(e.topic); });
    var min = ids.reduce(function(mx, id){ return BY[id].b.received_on > mx ? BY[id].b.received_on : mx; }, '');
    var m = modal('nr-care-modal', 'บันทึกการดูแล');
    show(m, '<p class="lab-span pd-modal-info">' + (ids.length === 1 ? 'Batch ' + esc(ids[0]) : n(ids.length) + ' Batch: ' + esc(ids.join(', '))) + '</p>' +
      dateF('cr-date', min) + field('หัวข้อ', txt('cr-topic', 'เช่น การให้น้ำ', '', topics), {req: true, hint: 'พิมพ์หัวข้อใหม่ได้'}) +
      field('ชม./วัน', '<input type="number" id="cr-hours" step="0.5" min="0" max="24" inputmode="decimal">') +
      field('รายละเอียด', txt('cr-note', 'เช่น สูตรปุ๋ย / ปริมาณ'), {span: true}), 'บันทึก', function(fail){
      var h = $('cr-hours').value.trim();
      var err = dateCheck('cr-date', min) || (!$('cr-topic').value.trim() ? 'กรุณาระบุหัวข้อ' : h !== '' && !(+h >= 0 && +h <= 24) ? 'ชั่วโมงต่อวันต้องอยู่ระหว่าง 0 ถึง 24' : '');
      if (err) { fail(err); return; }
      return rpc('prod_record_care', {p_email: me().email, p_bu: BU, p_batches: ids, p_on: $('cr-date').value, p_topic: $('cr-topic').value.trim(),
        p_hours: h === '' ? null : +h, p_note: $('cr-note').value.trim() || null}).then(function(r){ regPick = {}; return 'บันทึกการดูแลแล้ว ' + n(r.count) + ' Batch'; });
    });
  }
  function openAudit(x){
    var names = x.audit ? (x.audit.detail || []).map(function(c){ return c.name; }) : AUDIT_DEFAULT;
    var row = function(nm){ return '<div class="pd-audit-row"><input type="text" data-a="name" value="' + esc(nm) + '" placeholder="เกณฑ์" aria-label="เกณฑ์">' +
      '<input type="text" data-a="value" placeholder="ค่าที่วัดได้" aria-label="ค่าที่วัดได้"><label class="pd-recv-close"><input type="checkbox" data-a="pass"> ผ่าน</label>' +
      '<button type="button" class="adm-link is-danger" data-a="del" aria-label="ลบเกณฑ์">✕</button></div>'; };
    var m = modal('nr-audit-modal', 'ตรวจการเติบโต · ' + x.id, true);
    show(m, dateF('au-date', x.b.received_on) +
      '<div class="adm-field lab-span"><span>เกณฑ์ตรวจ <i class="lab-req">*</i></span><div class="pd-audit" id="au-rows">' + names.map(row).join('') + '</div>' +
      '<button type="button" class="adm-link" id="au-add">+ เพิ่มเกณฑ์</button><span class="hint">ติ๊ก "ผ่าน" ทีละเกณฑ์ — ผ่านทุกเกณฑ์ = ผ่าน</span></div>' +
      field('หมายเหตุ', txt('au-note'), {span: true}), 'บันทึกผลตรวจ', function(fail){
      var items = [].map.call($('au-rows').querySelectorAll('.pd-audit-row'), function(r){
        return {name: r.querySelector('[data-a=name]').value.trim(), value: r.querySelector('[data-a=value]').value.trim(), pass: r.querySelector('[data-a=pass]').checked};
      }).filter(function(c){ return c.name; });
      var err = dateCheck('au-date', x.b.received_on) || (!items.length ? 'ใส่เกณฑ์ตรวจอย่างน้อย 1 รายการ' : '');
      if (err) { fail(err); return; }
      return rpc('prod_record_audit', {p_email: me().email, p_bu: BU, p_batch: x.id, p_on: $('au-date').value, p_items: items, p_note: $('au-note').value.trim() || null})
        .then(function(r){ return 'บันทึกผลตรวจแล้ว · ' + (r.passed ? 'ผ่านทุกเกณฑ์' : 'ไม่ผ่านบางเกณฑ์'); });
    });
    $('au-add').onclick = function(){ $('au-rows').insertAdjacentHTML('beforeend', row('')); };
    $('au-rows').onclick = function(ev){ var d = ev.target.closest('[data-a=del]'); if (d) d.closest('.pd-audit-row').remove(); };
  }

  // วัสดุ
  function openMaterial(code, kind){
    var x = code ? MAT.filter(function(y){ return y.m.code === code; })[0] : null, mt = x ? x.m : {};
    kind = x ? kindOf(mt) : (kind === 'chem' ? 'chem' : 'material');
    var L = MK[kind];
    var m = modal('nr-mat-modal', x ? 'แก้ไข' + L.noun + ' · ' + code : 'เพิ่ม' + L.full);
    show(m, field('รหัส' + L.noun, '<input type="text" id="mt-code" autocomplete="off" placeholder="' + esc(L.ph) + '"' + (x ? ' value="' + esc(mt.code) + '" readonly class="lab-readonly"' : '') + '>', {req: true}) +
      field('ชื่อ', txt('mt-name', L.name, mt.name), {req: true}) +
      field('หน่วย', txt('mt-unit', 'เช่น ' + L.units[0], mt.unit, L.units), {req: true}) +
      field('สต็อกขั้นต่ำ', '<input type="number" id="mt-min" step="any" min="0" value="' + (x ? esc(mt.min_qty) : '0') + '">') +
      (kind === 'chem' ? field('ปริมาณต่อ 1 ขวด', '<input type="number" id="mt-pack" step="any" min="0" value="' + (mt.pack_qty ? esc(mt.pack_qty) : '') + '" placeholder="เช่น 25">', {hint: 'ใช้ติดตามยอดรายขวดเมื่อหน่วยของรายการ = "ขวด" (ว่าง = ไม่ติดตาม)'}) +
        field('หน่วยของปริมาณต่อขวด', sel('mt-packu', ['g', 'mg', 'kg', 'mL', 'L'].map(function(u){ return [u, u]; }), mt.pack_unit || 'g')) +
        field('เกณฑ์ใกล้หมด (% ของขวด)', '<input type="number" id="mt-low" step="any" min="1" max="99" value="' + esc(mt.low_pct || LOW_PCT) + '">', {hint: 'แจ้ง "ใกล้หมด" เมื่อขวดเหลือไม่เกินค่านี้'}) : '') +
      (x ? field('สถานะ', sel('mt-active', [['1', 'ใช้งาน'], ['0', 'ปิดใช้งาน']], mt.active ? '1' : '0')) :
        field('ยอดยกมา', '<input type="number" id="mt-open" step="any" min="0" value="0">', {hint: 'ยอดที่มีอยู่ตอนเริ่มใช้ระบบ'})) +
      field('หมายเหตุ', txt('mt-note', '', mt.note), {span: true}), x ? 'บันทึก' : 'เพิ่ม' + L.noun, function(fail){
      var c = $('mt-code').value.trim().toUpperCase(), mn = $('mt-min').value.trim(), op = x ? '0' : $('mt-open').value.trim();
      var err = !/^[A-Z0-9][A-Z0-9_-]{0,19}$/.test(c) ? 'รหัสใช้ตัวอักษรอังกฤษ ตัวเลข - _ ไม่เกิน 20 ตัว' : !$('mt-name').value.trim() ? 'กรุณาระบุชื่อ' :
        !$('mt-unit').value.trim() ? 'กรุณาระบุหน่วย' : !(+mn >= 0) ? 'สต็อกขั้นต่ำต้องไม่ติดลบ' : (kind === 'chem' && $('mt-pack').value.trim() && !(+$('mt-pack').value > 0)) ? 'ปริมาณต่อขวดต้องมากกว่า 0' : (kind === 'chem' && !(+$('mt-low').value >= 1 && +$('mt-low').value <= 99)) ? 'เกณฑ์ใกล้หมดต้องอยู่ระหว่าง 1 ถึง 99' : !(+op >= 0) ? 'ยอดยกมาต้องไม่ติดลบ' : '';
      if (err) { fail(err); return; }
      return rpc('prod_save_material', {p_email: me().email, p_bu: BU, p_old_code: x ? code : null, p_code: c, p_name: $('mt-name').value.trim(), p_unit: $('mt-unit').value.trim(),
        p_min: +mn || 0, p_opening: +op || 0, p_active: x ? $('mt-active').value === '1' : true, p_note: $('mt-note').value.trim() || null, p_kind: kind})
        .then(function(r){
          if (kind !== 'chem') return r;
          var pk = $('mt-pack').value.trim();
          return rpc('prod_set_chem_pack', {p_email: me().email, p_bu: BU, p_code: r.code, p_qty: pk ? +pk : null, p_unit: pk ? $('mt-packu').value : null, p_low_pct: +$('mt-low').value}).then(function(){ return r; });
        }).then(function(r){ return (x ? 'บันทึก' : 'เพิ่ม') + L.noun + ' ' + r.code + ' แล้ว'; });
    });
  }
  function openMatIn(code){
    var x = MAT.filter(function(y){ return y.m.code === code; })[0]; if (!x) return;
    var m = modal('nr-matin-modal', 'รับ' + MK[kindOf(x.m)].noun + 'เข้าสต็อก · ' + code);
    show(m, '<p class="lab-span pd-modal-info">' + esc(x.m.name) + ' · คงเหลือ ' + n(x.left) + ' ' + esc(x.m.unit) + '</p>' + dateF('mi-date') +
      field('จำนวน (' + esc(x.m.unit) + ')', '<input type="number" id="mi-qty" step="any" min="0">', {req: true}) + field('หมายเหตุ', txt('mi-note', 'เช่น เลขที่ใบส่งของ'), {span: true}), 'รับเข้า', function(fail){
      var q = +$('mi-qty').value;
      var err = dateCheck('mi-date') || (!(q > 0) ? 'จำนวนต้องมากกว่า 0' : '');
      if (err) { fail(err); return; }
      return rpc('prod_material_in', {p_email: me().email, p_bu: BU, p_code: code, p_on: $('mi-date').value, p_qty: q, p_note: $('mi-note').value.trim() || null})
        .then(function(r){ return 'รับ ' + code + ' เข้าสต็อกแล้ว · คงเหลือ ' + n(r.left); });
    });
  }
  function openReq(kind){
    kind = kind === 'chem' ? 'chem' : 'material';
    var L = MK[kind], act = MAT.filter(function(x){ return x.m.active && kindOf(x.m) === kind; });
    if (!act.length) { P.toast('ยังไม่มีรายการ' + L.noun + ' — เพิ่มที่หน้า' + L.stock + 'ก่อน', true); return; }
    var live = B.filter(function(x){ return x.kind !== 'legacy' && x.left > 0; });
    var m = modal('nr-req-modal', 'สร้างใบเบิก' + L.full);
    show(m, dateF('rq-date') + field(L.noun, sel('rq-code', [['', '— เลือก' + L.noun + ' —']].concat(act.map(function(x){ return [x.m.code, x.m.code + ' · ' + x.m.name + ' (เหลือ ' + n(x.left) + ' ' + x.m.unit + ')']; })), ''), {req: true}) +
      field('จำนวนเบิก', '<input type="number" id="rq-qty" step="any" min="0">', {req: true}) +
      field('ใช้กับ Batch', sel('rq-batch', [['', '— ไม่ระบุ —']].concat(live.map(function(x){ return [x.id, x.id + ' · ' + (KIND[x.kind] || KIND.legacy)[0] + ' · ' + vName(x.b.variety) + ' · ' + stepText(x.step, x.cycle)]; })), '')) +
      (kind === 'material' ? field('ล็อตผสมดิน', txt('rq-mix')) : '') + field('วัตถุประสงค์', txt('rq-purpose', L.purpose), {span: kind === 'chem'}), 'สร้างใบเบิก', function(fail){
      var q = +$('rq-qty').value;
      var err = dateCheck('rq-date') || (!$('rq-code').value ? 'กรุณาเลือก' + L.noun : !(q > 0) ? 'จำนวนเบิกต้องมากกว่า 0' : '');
      if (err) { fail(err); return; }
      return rpc('prod_request_material', {p_email: me().email, p_bu: BU, p_code: $('rq-code').value, p_qty: q, p_batch: $('rq-batch').value || null,
        p_mix_lot: $('rq-mix') ? $('rq-mix').value.trim() || null : null, p_purpose: $('rq-purpose').value.trim() || null, p_on: $('rq-date').value})
        .then(function(r){ return 'สร้างใบเบิก ' + r.req_no + ' แล้ว — รอหัวหน้าการผลิตอนุมัติ'; });
    });
  }
  function decideReq(no, ok){
    var r = REQ.filter(function(x){ return x.req_no === no; })[0]; if (!r) return;
    var mt = MAT.filter(function(x){ return x.m.code === r.code; })[0];
    var m = modal('nr-dec-modal', (ok ? 'อนุมัติใบเบิก · ' : 'ไม่อนุมัติใบเบิก · ') + no);
    show(m, '<p class="lab-span pd-modal-info">' + esc(r.code) + (mt ? ' · ' + esc(mt.m.name) : '') + ' · เบิก ' + n(r.qty) + ' ' + esc(mt ? mt.m.unit : '') +
      (mt ? ' · คงเหลือ ' + n(mt.left) : '') + ' · ผู้ขอ ' + esc(r.requester) + (ok ? ' — อนุมัติแล้วตัดสต็อกทันที' : '') + '</p>' +
      field(ok ? 'หมายเหตุ' : 'เหตุผลที่ไม่อนุมัติ', txt('dc-note'), {span: true, req: !ok}), ok ? 'อนุมัติ' : 'ไม่อนุมัติ', function(fail){
      var note = $('dc-note').value.trim();
      if (!ok && !note) { fail('กรุณาระบุเหตุผลที่ไม่อนุมัติ'); return; }
      return rpc('prod_decide_request', {p_bu: BU, p_req: no, p_approve: ok, p_note: note || null}).then(function(){ return (ok ? 'อนุมัติ ' : 'ไม่อนุมัติ ') + no + ' แล้ว'; });
    });
  }

  // ---------- QR ----------
  // ป้าย QR = ลิงก์ไปหน้ารายละเอียด Batch (กล้องมือถือทั่วไปเปิดได้ด้วย) · สแกนในหน้านี้อ่านรหัส PB-… จากลิงก์/ข้อความ
  var LIBS = {qr: 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js', jsqr: 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'};
  function loadLib(url, test){
    return new Promise(function(ok, bad){
      if (test()) { ok(); return; }
      var s = document.createElement('script'); s.src = url; s.onload = function(){ test() ? ok() : bad(new Error('โหลดไลบรารีไม่สำเร็จ')); };
      s.onerror = function(){ bad(new Error('โหลดไลบรารีไม่สำเร็จ — ตรวจสอบอินเทอร์เน็ต')); }; document.head.appendChild(s);
    });
  }
  function batchUrl(id){ return location.href.split('#')[0] + '#batch/' + encodeURIComponent(id); }
  function printLabel(x){
    loadLib(LIBS.qr, function(){ return !!window.qrcode; }).then(function(){
      var q = window.qrcode(0, 'M'); q.addData(batchUrl(x.id)); q.make();
      var svg = q.createSvgTag({cellSize: 5, margin: 2, scalable: true});
      var w = window.open('', '_blank');
      if (!w) { P.toast('เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาต pop-up แล้วลองอีกครั้ง', true); return; }
      w.document.write('<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ป้าย ' + esc(x.id) + '</title><style>' +
        'body{font-family:Sarabun,sans-serif;margin:16px}.lb{display:flex;gap:14px;align-items:center;border:1px dashed #999;border-radius:8px;padding:12px;width:360px}' +
        '.lb svg{width:120px;height:120px;flex:none}.lb b{font-size:20px;font-family:monospace}.lb span{display:block;font-size:13px;color:#333}@media print{.lb{border-color:#ccc}}</style></head><body>' +
        '<div class="lb">' + svg + '<div><b>' + esc(x.id) + '</b><span>' + esc((KIND[x.kind] || KIND.legacy)[0]) + ' · ' + esc(vName(x.b.variety)) + '</span><span>ตั้ง ' + dmy(x.b.received_on) + '</span></div></div>' +
        '<script>window.onload=function(){window.print()}<\/script></body></html>');
      w.document.close();
    }).catch(function(e){ P.toast(e.message, true); });
  }
  var scanStream = null, scanTimer = null;
  function stopScan(){ if (scanTimer) { clearTimeout(scanTimer); scanTimer = null; } if (scanStream) { scanStream.getTracks().forEach(function(t){ t.stop(); }); scanStream = null; } }
  function goScanned(text){
    var m = /PB-\d{4}-\d+/.exec(String(text || '').toUpperCase());
    if (!m) return false;
    if (!BY[m[0]]) { P.toast('ไม่พบ Batch ' + m[0], true); return true; }
    stopScan(); $('nr-scan-modal').hidden = true; location.hash = 'batch/' + m[0]; return true;
  }
  function openScan(){
    var m = modal('nr-scan-modal', 'สแกน QR Batch');
    show(m, '<div class="lab-span pd-scan"><video id="sc-video" playsinline muted></video><p class="hint" id="sc-msg">กำลังเปิดกล้อง…</p></div>' +
      field('หรือพิมพ์รหัส Batch', txt('sc-text', 'PB-'), {span: true}), 'เปิด Batch', function(fail){
      if (!goScanned($('sc-text').value)) fail('รหัส Batch ไม่ถูกต้อง (เช่น PB-2611-001)');
    });
    var obs = new MutationObserver(function(){ if (m.hidden) { stopScan(); obs.disconnect(); } });
    obs.observe(m, {attributes: true, attributeFilter: ['hidden']});
    var video = $('sc-video'), msg = $('sc-msg');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = 'อุปกรณ์นี้เปิดกล้องจากเว็บไม่ได้ — พิมพ์รหัส Batch แทน'; video.hidden = true; return; }
    var detector = ('BarcodeDetector' in window) ? new window.BarcodeDetector({formats: ['qr_code']}) : null;
    var ready = detector ? Promise.resolve() : loadLib(LIBS.jsqr, function(){ return !!window.jsQR; });
    Promise.all([ready, navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false})]).then(function(r){
      if (m.hidden) { r[1].getTracks().forEach(function(t){ t.stop(); }); return; }
      scanStream = r[1]; video.srcObject = scanStream; video.play();
      msg.textContent = 'หันกล้องไปที่ป้าย QR ของ Batch';
      var cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently: true});
      (function tick(){
        if (!scanStream) return;
        if (video.readyState >= 2) {
          if (detector) {
            detector.detect(video).then(function(c){ if (c[0] && goScanned(c[0].rawValue)) return; scanTimer = setTimeout(tick, 250); }, function(){ scanTimer = setTimeout(tick, 400); });
            return;
          }
          cv.width = video.videoWidth; cv.height = video.videoHeight; cx.drawImage(video, 0, 0);
          var img = cx.getImageData(0, 0, cv.width, cv.height), code = window.jsQR(img.data, img.width, img.height);
          if (code && goScanned(code.data)) return;
        }
        scanTimer = setTimeout(tick, 250);
      })();
    }).catch(function(e){
      msg.textContent = (e && e.name === 'NotAllowedError') ? 'ไม่ได้รับอนุญาตให้ใช้กล้อง — อนุญาตกล้องในเบราว์เซอร์ หรือพิมพ์รหัส Batch แทน' : 'เปิดกล้องไม่ได้ — พิมพ์รหัส Batch แทน';
      video.hidden = true;
    });
  }
})();
