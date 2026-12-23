/* report-plan.js — แท็บ "ระยะเวลาและแผน" ของรายงาน R&D (#report/plan) — ตามภาคผนวกสเปก RND-REPORT-SPEC-ADDENDUM.md ข้อ 4 (2026-12-22)
   ตอบคำถามผู้บริหาร "การดำเนินงานเป็นอย่างไร / แผนเป็นอย่างไร"
   - ดูอย่างเดียว ไม่มีช่องกรอก/ตาราง/RPC ใหม่ · คำนวณจากสมุดบัญชีขวดของแต่ละล็อต (window.pslLab.lots(): positions/live) ที่ lab.js คำนวณอยู่แล้ว
   - แผน (วัน/ขั้น) = window.PSL_PROCESS_PLAN.main.steps[ขั้น].days (BU102/process-plan.js: 1:45, 2–5:30, 6–9:21, 10B:45; 10A ไม่มีกำหนดแผน)
   - กฎ "แผนขยับตาม Actual": เข้าขั้น k วันที่ E → แผนให้ย้ายออก = E + days · ผล = ย้ายจริง − แผนย้ายออก (0 ตรงวัน, + เกิน, − เร็ว) ·
     แผนขั้นถัดไปนับใหม่จากวันที่ย้ายจริง · ขั้นปัจจุบันที่เกินแผนแล้ว วันคาดการณ์ขั้นถัดไปนับจาก "วันนี้"
   - ข้อจำกัดข้อมูลที่ยังมีผลต่อการคำนวณ: ล็อตยอดยกมานับจากวันที่ยกมา (ไม่ใช่วันเข้าขั้นจริง) · Sub-Culture วนกลับขั้น 6 = คนละรอบ (cycle) ·
     ล็อตหนึ่งมีขวดหลายขั้นพร้อมกันได้ (ปรากฏหลายแถว) · เทียบแผนด้านปริมาณไม่ทำ (ผู้ใช้ตัดออก)
   - หน้าย่อย (hash): #report/plan/lots (ล็อตทั้งหมด) · #report/plan/lot/<รหัสล็อต> · #report/plan/step/<ขั้น> — มีปุ่ม "‹ กลับ", Esc กลับได้ (report.js) */
(function(){
  var K = window.pslReportKit;
  if (!K) return;
  var L = K.L, esc = K.esc, n = K.n, pct = K.pct, sum = K.sum, vname = K.vname, panel = K.panel, note = K.note, none = K.none, table = K.table;
  var MON = K.MON, DAY = 864e5;
  var ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10B'];            // ลำดับขั้นที่มีแผน (10A ไม่มีกำหนด)
  var ALL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A', '10B'];

  // ---------- ตัวช่วย ----------
  function planTable(){ return (window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps) || {}; }
  function planDays(step){ var p = planTable()[step]; return p && +p.days > 0 ? +p.days : 0; }
  function addD(d, k){ var t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); }
  function diff(a, b){ return Math.round((Date.parse(b) - Date.parse(a)) / DAY); }   // b − a (วัน)
  function dshort(d){ return (+d.slice(8, 10)) + ' ' + MON[+d.slice(5, 7) - 1]; }
  function dfull(d){ return dshort(d) + ' ' + d.slice(0, 4); }
  function phase(s){ return s === '10B' ? 'Rooting' : s === '10A' ? 'Mother stock' : (+s <= 4 ? 'Initiation' : 'Multiplication'); }
  function SL(s){ return 'ขั้น ' + s + ' (' + phase(s) + ')'; }
  function stepIdx(s){ var i = ALL.indexOf(s); return i < 0 ? 99 : i; }
  function enc(id){ return encodeURIComponent(id); }
  function lotLink(id){ return '<a class="adm-link" href="#report/plan/lot/' + esc(enc(id)) + '">' + esc(id) + '</a>'; }
  function tip(t){ return ' data-tip="' + esc(t) + '"'; }
  // ปุ่มกลับ = component กลางของหน้า LAB (text link + ลูกศร) เหมือน "กลับภาพรวม"/"กลับ" ของหน้าอื่น
  function back(){ return '<button type="button" class="adm-link lab-back" data-rp-back><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13 8H3.5M7.5 4L3.5 8l4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>กลับ</button>'; }
  function tile(l, v, sub){ return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + l + '</span></div><div class="rr-sum-value is-plain rp-tile-sm">' + v + '</div><p class="stat-sub">' + sub + '</p></div>'; }

  // วันที่สิ้นสุดของตำแหน่งที่ขวดหมดแล้ว = วันล่าสุดที่ขวดออกจากตำแหน่งนั้น (ย้ายออก/ส่งมอบ/เสีย)
  function endOf(C, lotId, p){
    var d = '';
    (p.outs || []).forEach(function(m){ if (m.moved_on > d) d = m.moved_on; });
    (C.D0.deliveries || []).forEach(function(r){ if (r.lot_id === lotId && r.status !== 'ตีกลับ' && r.cycle === p.cycle && String(r.from_step) === String(p.step) && r.sent_on > d) d = r.sent_on; });
    (C.D0.losses || []).forEach(function(r){ if (r.lot_id === lotId && r.cycle === p.cycle && String(r.step) === String(p.step) && r.lost_on > d) d = r.lost_on; });
    return d || p.since || p.firstIn;
  }
  // 1 ล็อต → ช่วงเวลาของแต่ละตำแหน่ง (รอบ × ขั้น) + แผน
  function buildLot(C, x){
    var t = L.today();
    var segs = x.positions.filter(function(p){ return p.step != null && p.firstIn; }).map(function(p){
      var live = p.bottles > 0, plan = planDays(p.step), since = p.since || p.firstIn, end = live ? t : endOf(C, x.id, p);
      if (end < p.firstIn) end = p.firstIn;
      var planOut = plan ? addD(since, plan) : null;
      return {p: p, step: p.step, cycle: p.cycle, entry: p.firstIn, since: since, end: end, live: live, plan: plan, planOut: planOut, opening: p.opening,
        days: Math.max(0, diff(since, t)), over: live && plan ? Math.max(0, diff(since, t)) - plan : null, bottles: p.bottles};
    }).sort(function(a, b){ return a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : (K.cycleNum(a.cycle) - K.cycleNum(b.cycle)) || stepIdx(a.step) - stepIdx(b.step); });
    var laneEnd = [];   // วางซ้อนเป็นแถวย่อยเมื่อช่วงเวลาทับกัน (ล็อตมีขวดหลายขั้นพร้อมกัน)
    segs.forEach(function(s){ var j = 0; while (laneEnd[j] != null && laneEnd[j] > s.entry) j++; s.lane = j; laneEnd[j] = s.end > s.entry ? s.end : addD(s.entry, 1); });
    return {x: x, id: x.id, variety: x.lot.variety_code, bottles: x.remain, start: x.lot.start_date, segs: segs, lanes: Math.max(1, laneEnd.length), live: segs.filter(function(s){ return s.live; })};
  }
  // ตำแหน่งหลักของล็อต (ใช้แสดงสถานะ): ตัวที่เกินแผนมากสุด ไม่งั้นขั้นที่ไกลสุดที่มีแผน
  function mainSeg(R){
    var live = R.live.filter(function(s){ return s.plan; });
    if (!live.length) return R.live[0] || null;
    return live.slice().sort(function(a, b){ return (b.over - a.over) || (stepIdx(b.step) - stepIdx(a.step)); })[0];
  }
  // แผนขั้นถัดๆ ไป (ฉายจากตำแหน่งที่ไกลที่สุดที่มีแผน): ขั้นถัดไปเข้าวันที่แผนย้ายออกของขั้นก่อน แต่ถ้าเกินแล้วนับจากวันนี้
  function project(R){
    var t = L.today(), base = R.live.filter(function(s){ return s.plan && ORDER.indexOf(s.step) >= 0; }).sort(function(a, b){ return stepIdx(b.step) - stepIdx(a.step); })[0];
    if (!base) return [];
    var out = [], prev = base.planOut > t ? base.planOut : t, i = ORDER.indexOf(base.step) + 1;
    for (; i < ORDER.length; i++) { var e = prev, po = addD(e, planDays(ORDER[i])); out.push({step: ORDER[i], entry: e, planOut: po}); prev = po; }
    return out;
  }
  function origOut(R, step){   // แผนเดิมตอนเริ่มล็อต (รอบ C0 เท่านั้น): วันเริ่ม + ผลรวมวันตามแผนถึงขั้นนั้น
    var i = ORDER.indexOf(step); if (i < 0) return null;
    var d = 0, k; for (k = 0; k <= i; k++) d += planDays(ORDER[k]);
    return addD(R.start, d);
  }
  function itemsOf(C){   // ทุกตำแหน่งที่ยังมีขวดของล็อตที่อยู่ใน LAB
    var out = []; C.LOTS.forEach(function(x){ if (!x.inLab) return; x.live.forEach(function(p){ if (p.step == null) return;
      var since = p.since || p.firstIn, plan = planDays(p.step), days = Math.max(0, since ? diff(since, L.today()) : 0);
      out.push({x: x, p: p, step: p.step, since: since, days: days, plan: plan, over: plan ? days - plan : null, bottles: p.bottles}); }); });
    return out;
  }
  function inLabLots(C){ return C.LOTS.filter(function(x){ return x.inLab; }).sort(function(a, b){ return a.lot.start_date < b.lot.start_date ? 1 : a.lot.start_date > b.lot.start_date ? -1 : (a.id < b.id ? 1 : -1); }); }

  // ---------- สรุปบนสุดของแท็บ ----------
  function qaHtml(C, items){
    var lots = inLabLots(C), N = lots.length;
    var lateL = lots.filter(function(x){ return x.status.key === 'late'; }), onL = lots.filter(function(x){ return x.status.key === 'ontime'; });
    var bot = function(a){ return sum(a, function(x){ return x.remain; }); };
    var lateItems = items.filter(function(it){ return it.over != null && it.over > 0; }).sort(function(a, b){ return b.over - a.over; });
    var byStep = {}; lateItems.forEach(function(it){ (byStep[it.step] = byStep[it.step] || {})[it.x.id] = 1; });
    var topStep = Object.keys(byStep).sort(function(a, b){ return Object.keys(byStep[b]).length - Object.keys(byStep[a]).length; })[0];
    var worst = lateItems[0];
    return '<div class="stat-tiles rr-sum-tiles lab-rp-tiles rp-tiles4">' +
      tile('ล็อตที่กำลังเดิน', n(N) + ' ล็อต', n(bot(lots)) + ' ขวดในห้อง LAB') +
      tile('ตามกำหนด', '<span class="rp-brand-t">' + n(onL.length) + ' ล็อต</span>', N ? pct(onL.length, N) + ' · ' + n(bot(onL)) + ' ขวด' : '—') +
      tile('เลยกำหนด', '<span class="' + (lateL.length ? 'rp-bad-t' : '') + '">' + n(lateL.length) + ' ล็อต</span>', N ? pct(lateL.length, N) + ' · ' + n(bot(lateL)) + ' ขวดรอย้าย' + (topStep ? ' · มากสุดที่ขั้น ' + esc(topStep) + ' (' + Object.keys(byStep[topStep]).length + ' ล็อต)' : '') : '—') +
      tile('เลยกำหนดนานสุด', worst ? '<span class="rp-bad-t">+' + n(worst.over) + ' วัน</span>' : '—', worst ? esc(worst.x.id) + ' · ' + esc(SL(worst.step)) : 'ไม่มีล็อตเลยกำหนด') + '</div>';
  }

  // ---------- ล็อตในแต่ละขั้น เทียบแผน ----------
  function perStep(items){
    var g = {}; ALL.forEach(function(s){ g[s] = {step: s, lots: {}, items: [], over: {}}; });
    items.forEach(function(it){ var o = g[it.step]; if (!o) return; o.items.push(it); o.lots[it.x.id] = 1; if (it.over != null && it.over > 0) o.over[it.x.id] = Math.max(o.over[it.x.id] || 0, it.over); });
    return g;
  }
  function pvHtml(items){
    var g = perStep(items), maxN = 3; ALL.forEach(function(s){ maxN = Math.max(maxN, Object.keys(g[s].lots).length); });
    var rows = ALL.map(function(s){
      var o = g[s], nl = Object.keys(o.lots).length, ov = Object.keys(o.over).length, inn = nl - ov, plan = planDays(s), pO = nl ? Math.round(100 * ov / nl) : 0;
      var t = nl ? SL(s) + ': ' + nl + ' ล็อต' + (plan ? '\nเกินแผน ' + (ov ? Object.keys(o.over).map(function(id){ return id + ' +' + o.over[id] + ' วัน'; }).join(', ') : 'ไม่มี') : '\nไม่มีกำหนดแผน') : SL(s) + ': ไม่มีล็อต';
      return '<div class="rp-pv"><span class="rp-pv-lb"><b>ขั้น ' + s + '</b> <span class="rp-mu">(' + phase(s) + ')</span><small>' + (plan ? 'แผน ' + plan + ' วัน' : 'ไม่มีกำหนดแผน') + '</small></span>' +
        '<span class="rp-pv-tr"' + tip(t) + '>' + (inn ? '<i class="' + (plan ? 'rp-f-brand' : 'rp-f-other') + '" style="width:' + inn / maxN * 100 + '%"></i>' : '') + (ov ? '<i class="rp-f-bad" style="width:' + ov / maxN * 100 + '%"></i>' : '') + '</span>' +
        '<span class="rp-pv-tx">' + (nl ? '<b>' + nl + '</b> ล็อต' + (plan ? ' · อยู่ในแผน <b class="rp-brand-t">' + (100 - pO) + '%</b> · เกินแผน <b class="' + (ov ? 'rp-bad-t' : 'rp-mu') + '">' + pO + '%</b> (n = ' + nl + ')' : '') : '<span class="rp-mu">ไม่มีล็อตในขั้นนี้</span>') + '</span></div>'; }).join('');
    var late = items.filter(function(it){ return it.over != null && it.over > 0; }).sort(function(a, b){ return b.over - a.over; }), planned = items.filter(function(it){ return it.plan; });
    return panel('ล็อตในแต่ละขั้น เทียบแผน', 'ณ ตอนนี้', K.keys([['rp-sw-brand', 'อยู่ในแผน'], ['rp-sw-bad', 'เกินแผน']]) + rows +
      note(planned.length ? 'ตอนนี้ <b>' + n(late.length) + ' จาก ' + n(planned.length) + '</b> ตำแหน่ง (ล็อต × ขั้น, ' + pct(late.length, planned.length) + ') เกินแผนของขั้นที่อยู่' + (late[0] ? ' · เกินมากที่สุดคือ <b>' + esc(late[0].x.id) + '</b> อยู่' + SL(late[0].step) + ' เกิน <b>' + late[0].over + ' วัน</b>' : '') : 'ยังไม่มีล็อตที่อยู่ในขั้นที่มีกำหนดแผน') +
      '');
  }
  // กระดานขั้นตอน: แถบ phase ด้านบน → วงกลมเลขขั้นต่อด้วยเส้น → แผน / ล็อต / ขวด / สถานะ (+ ส่งมอบไป Production ท้ายสุด)
  var BPH = [['Initiation', 4], ['Multiplication', 5], ['Mother stock', 1], ['Rooting', 1], ['ไป Production', 1]];
  function bcol(tag, attrs, badge, planTxt, nl, b, pill, last, on, mid){
    return '<' + tag + ' class="rp-bcol' + (on ? ' is-on' : '') + '"' + attrs + '><span class="rp-bbadge-row"><span class="rp-bbadge' + (on ? ' is-on' : '') + (badge === 'ส่งมอบ' ? ' is-pill' : '') + '">' + badge + '</span>' + (last ? '' : '<i class="rp-bline"></i>') + '</span>' +
      '<span class="rp-bpl">' + planTxt + '</span>' + (mid != null ? mid : '<div class="rp-bn">' + n(nl) + ' <small>ล็อต</small></div><div class="rp-bnb">' + n(b) + ' ขวด</div>') + pill + '</' + tag + '>';
  }
  function deliveryCol(C){
    var rows = (C.D.deliveries || []).filter(function(d){ return d.status !== 'ตีกลับ'; }), lots = {};
    rows.forEach(function(d){ lots[d.lot_id] = 1; });
    var wait = {}; rows.forEach(function(d){ if (d.status !== 'Production รับแล้ว') wait[d.delivery_no] = 1; });
    var nw = Object.keys(wait).length, nl = Object.keys(lots).length, b = sum(rows, function(d){ return +d.sent_bottles || 0; });
    return bcol('a', ' href="#deliveries" aria-label="เปิดประวัติการส่งมอบ"', 'ส่งมอบ', n(rows.length) + ' ใบส่งมอบ (สะสม)', nl, b,
      rows.length ? (nw ? '<span class="rr-pill is-wip">รอรับ ' + nw + ' ใบ</span>' : '<span class="rr-pill is-ok">Production รับครบแล้ว</span>') : '<span class="rr-pill is-none">ยังไม่มีการส่งมอบ</span>', true, rows.length > 0);
  }
  // กระดานขั้นตอนของล็อตเดียว (หน้าล็อต): ขั้นที่ผ่านแล้ว / ขั้นปัจจุบัน / ขั้นที่ยังไม่ถึง (คาดการณ์ตามแผน) + ส่งมอบ
  function lotBoardHtml(C, R, proj){
    var pj = {}; proj.forEach(function(q){ pj[q.step] = q; });
    var cols = ALL.map(function(st){
      var sg = R.segs.filter(function(g){ return g.step === st; }), live = sg.filter(function(g){ return g.live; }), plan = planDays(st), pill, mid;
      if (!sg.length) {
        var q = pj[st];
        mid = '<div class="rp-bn rp-mu">—</div><div class="rp-bnb">' + (q ? 'คาดเข้า ' + dshort(q.entry) : '&nbsp;') + '</div>';
        pill = '<span class="rr-pill is-none">ยังไม่ถึงขั้นนี้</span>';
        return bcol('div', '', /^\d$/.test(st) ? '0' + st : st, plan ? 'แผน ' + plan + ' วัน' : 'ไม่มีกำหนดแผน', 0, 0, pill, false, false, mid);
      }
      var first = sg.reduce(function(m, g){ return g.entry < m ? g.entry : m; }, sg[0].entry), last = sg.reduce(function(m, g){ return g.end > m ? g.end : m; }, sg[0].end);
      if (live.length) {
        var bt = sum(live, function(g){ return g.bottles; }), ov = live.reduce(function(m, g){ return g.over != null && g.over > m ? g.over : m; }, 0), d0 = live.reduce(function(m, g){ return g.days > m ? g.days : m; }, 0);
        mid = '<div class="rp-bn">' + n(bt) + ' <small>ขวด</small></div><div class="rp-bnb">เข้าขั้น ' + dshort(first) + ' · ' + d0 + ' วัน</div>';
        pill = ov > 0 ? '<span class="rr-pill is-fail">เกินแผน ' + ov + ' วัน</span>' : plan ? '<span class="rr-pill is-ok">อยู่ในแผน</span>' : '<span class="rr-pill is-none">ไม่มีกำหนด</span>';
      } else {
        var dur = diff(first, last);
        mid = '<div class="rp-bn">' + dur + ' <small>วัน</small></div><div class="rp-bnb">' + dshort(first) + ' – ' + dshort(last) + '</div>';
        pill = plan && dur > plan ? '<span class="rr-pill is-fail">เกินแผน ' + (dur - plan) + ' วัน</span>' : '<span class="rr-pill is-ok">ผ่านแล้ว</span>';
      }
      return bcol('div', '', /^\d$/.test(st) ? '0' + st : st, plan ? 'แผน ' + plan + ' วัน' : 'ไม่มีกำหนดแผน', 0, 0, pill, false, true, mid);
    }).join('');
    var dl = (C.D.deliveries || []).filter(function(d){ return d.lot_id === R.id && d.status !== 'ตีกลับ'; }), slips = {}, wait = {};
    dl.forEach(function(d){ slips[d.delivery_no] = 1; if (d.status !== 'Production รับแล้ว') wait[d.delivery_no] = 1; });
    var nw = Object.keys(wait).length, nb = sum(dl, function(d){ return +d.sent_bottles || 0; });
    cols += bcol('div', '', 'ส่งมอบ', n(Object.keys(slips).length) + ' ใบส่งมอบ', 0, 0,
      dl.length ? (nw ? '<span class="rr-pill is-wip">รอรับ ' + nw + ' ใบ</span>' : '<span class="rr-pill is-ok">Production รับครบแล้ว</span>') : '<span class="rr-pill is-none">ยังไม่มีการส่งมอบ</span>', true, dl.length > 0,
      '<div class="rp-bn">' + n(nb) + ' <small>ขวด</small></div><div class="rp-bnb">&nbsp;</div>');
    return panel('การดำเนินงานตามขั้นตอน', 'ล็อต ' + R.id, '<div class="rp-scroll"><div class="rp-board">' + BPH.map(function(h){ return '<div class="rp-bband" style="grid-column:span ' + h[1] + '">' + h[0] + '</div>'; }).join('') + cols + '</div></div>');
  }
  function boardHtml(items, C){
    var g = perStep(items);
    return panel('การดำเนินงานตามขั้นตอน', '', '<div class="rp-scroll"><div class="rp-board">' +
      BPH.map(function(h){ return '<div class="rp-bband" style="grid-column:span ' + h[1] + '">' + h[0] + '</div>'; }).join('') +
      ALL.map(function(s){
        var o = g[s], nl = Object.keys(o.lots).length, ov = Object.keys(o.over).length, b = sum(o.items, function(it){ return it.bottles; }), plan = planDays(s);
        return bcol('button', ' type="button"' + (nl ? ' data-rp-go="plan/step/' + s + '"' : ' disabled') + ' aria-label="เปิดรายละเอียด ' + esc(SL(s)) + '"', (/^\d$/.test(s) ? '0' + s : s), plan ? 'แผน ' + plan + ' วัน' : 'ไม่มีกำหนดแผน', nl, b,
          nl ? (ov ? '<span class="rr-pill is-fail">เกินแผน ' + ov + ' ล็อต</span>' : plan ? '<span class="rr-pill is-ok">อยู่ในแผนทั้งหมด</span>' : '<span class="rr-pill is-none">ไม่มีกำหนด</span>') : '<span class="rr-pill is-none">ไม่มีล็อต</span>', false, nl > 0);
      }).join('') + deliveryCol(C) + '</div></div>');
  }

  // ---------- Gantt (แกนนอน = วันที่จริง · แถว = ล็อต · ซ้าย = ล็อต/ขวด · ขวา = สถานะตามแผน) ----------
  var LW = 190, RW = 132, LANE = 26, HEAD = 62;
  function rowH(R){ return 28 + LANE * R.lanes; }
  function statusCell(R, t){
    var ms = mainSeg(R), pill, sub = '';
    if (!ms) pill = '<span class="rr-pill is-none">ไม่อยู่ใน LAB</span>';
    else if (!ms.plan) pill = '<span class="rr-pill is-none">ไม่มีกำหนดแผน</span>';
    else {
      pill = ms.over > 0 ? '<span class="rr-pill is-fail">เกิน ' + ms.over + ' วัน</span>' : '<span class="rr-pill is-ok">อยู่ในแผน</span>';
      sub = '<small>แผนย้าย ' + dshort(ms.planOut) + '</small>';
    }
    return pill + sub;
  }
  function drawGantt(host, lots, C, opt){
    opt = opt || {};
    var scroll = host, rows = lots.map(function(x){ return buildLot(C, x); }), t = L.today(), cw = scroll.clientWidth || 900, nar = cw < 640, lw = nar ? 124 : LW, rw = nar ? 104 : RW;
    var minD = t, maxD = t, M = {l: 14, r: 28, t: HEAD, b: 0}, W = Math.max(cw - lw - rw, 560);
    rows.forEach(function(R){ R.segs.forEach(function(s){ if (s.entry < minD) minD = s.entry; if (s.planOut && s.live && s.planOut > maxD) maxD = s.planOut; if (s.end > maxD) maxD = s.end; });
      R.proj = opt.future ? project(R) : []; R.proj.forEach(function(p){ if (p.planOut > maxD) maxD = p.planOut; }); });
    minD = addD(minD, -4); maxD = addD(maxD, 8);
    var span = Date.parse(maxD) - Date.parse(minD), x = function(d){ return M.l + (W - M.l - M.r) * (Date.parse(d) - Date.parse(minD)) / span; }, longSpan = span / DAY > 200;
    var heights = rows.map(rowH), H = M.t + sum(heights, function(h){ return h; }), s = '<rect class="rp-g-head" x="0" y="0" width="' + W + '" height="' + M.t + '"/><line class="rp-g-sep" x1="0" x2="' + W + '" y1="' + M.t + '" y2="' + M.t + '"/>';
    for (var d = new Date(Date.parse(minD.slice(0, 7) + '-01T00:00:00Z')); d.toISOString().slice(0, 10) <= maxD; d.setUTCMonth(d.getUTCMonth() + 1)) {
      var ds = d.toISOString().slice(0, 10), mid = ds.slice(0, 8) + '15';
      [[ds, longSpan ? MON[+ds.slice(5, 7) - 1] + (ds.slice(5, 7) === '01' ? ' ' + ds.slice(0, 4) : '') : dshort(ds)], [mid, longSpan ? null : '15 ' + MON[+ds.slice(5, 7) - 1]]].forEach(function(q){
        if (!q[1] || q[0] < minD || q[0] > maxD) return;
        s += '<line class="lab-rp-grid" x1="' + x(q[0]) + '" x2="' + x(q[0]) + '" y1="' + M.t + '" y2="' + H + '"/><text class="rp-g-tick" x="' + x(q[0]) + '" y="' + (M.t - 12) + '" text-anchor="middle">' + q[1] + '</text>'; });
    }
    var y0 = M.t, BH = 15;
    rows.forEach(function(R, i){
      if (i) s += '<line class="rp-g-sep" x1="0" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '"/>';
      s += '<g>';
      R.segs.forEach(function(sg){
        var ty = y0 + 14 + sg.lane * LANE, x0 = x(sg.entry), x1 = Math.max(x0 + 1.5, x(sg.end)), dur = diff(sg.entry, sg.end), nm = R.id + ' ' + SL(sg.step) + (sg.cycle && sg.cycle !== 'C0' ? ' (' + sg.cycle + ')' : '');
        var t1 = nm + ': ' + dshort(sg.entry) + ' → ' + (sg.live ? 'วันนี้' : dshort(sg.end)) + ' · ' + dur + ' วัน' + (sg.plan ? ' (แผน ' + sg.plan + (sg.live && sg.over > 0 ? ' · เกิน ' + sg.over : !sg.live && dur > sg.plan ? ' · เกิน ' + (dur - sg.plan) : '') + ')' : ' (ไม่มีกำหนดแผน)') + (sg.live ? '\nอยู่ในขั้นนี้ ' + n(sg.bottles) + ' ขวด' : '') + (sg.opening ? '\nยอดยกมา: นับจากวันที่ยกมา ไม่ใช่วันเข้าขั้นจริง' : '');
        var barEnd = x1;
        if (!sg.live) s += '<rect class="rp-g-act" x="' + x0 + '" y="' + ty + '" width="' + (x1 - x0) + '" height="' + BH + '" rx="3"' + tip(t1) + '/>';
        else {
          var late = sg.planOut && sg.planOut < sg.end; barEnd = late ? x(sg.planOut) : x1;
          if (late) s += '<rect class="rp-g-lateband" x="' + barEnd + '" y="' + ty + '" width="' + Math.max(1, x1 - barEnd) + '" height="' + BH + '" rx="3"' + tip(t1) + '/><line class="rp-g-latedot" x1="' + barEnd + '" x2="' + x1 + '" y1="' + (ty + BH / 2) + '" y2="' + (ty + BH / 2) + '"/>';
          s += '<rect class="rp-g-ok" x="' + x0 + '" y="' + ty + '" width="' + Math.max(1, barEnd - x0) + '" height="' + BH + '" rx="3"' + tip(t1) + '/>';
        }
        if (barEnd - x0 > 18) s += '<text class="rp-g-num" x="' + ((x0 + barEnd) / 2) + '" y="' + (ty + 11) + '" text-anchor="middle">' + esc(sg.step) + '</text>';
        if (sg.planOut) s += '<rect class="rp-g-plan" x="' + x(sg.since) + '" y="' + (ty + BH + 3) + '" width="' + Math.max(1, x(sg.planOut) - x(sg.since)) + '" height="4" rx="2"/>';
      });
      R.proj.forEach(function(p){ var w = x(p.planOut) - x(p.entry), ty = y0 + 14;
        s += '<rect class="rp-g-plan is-proj" x="' + x(p.entry) + '" y="' + ty + '" width="' + Math.max(1, w) + '" height="' + BH + '" rx="3"' + tip(R.id + ' ' + SL(p.step) + ' (แผน): เข้าขั้นคาดว่า ' + dfull(p.entry) + ' → ย้ายออก ' + dfull(p.planOut) + ' · ' + planDays(p.step) + ' วัน') + '/>' + (w > 18 ? '<text class="rp-g-num is-dark" x="' + (x(p.entry) + w / 2) + '" y="' + (ty + 11) + '" text-anchor="middle">' + p.step + '</text>' : ''); });
      R.live.forEach(function(sg){
        if (!sg.planOut) return; var ty = y0 + 14 + sg.lane * LANE, px = x(sg.planOut), cy = ty + BH / 2, late = diff(sg.planOut, t) > 0;
        s += '<polygon class="' + (late ? 'rp-g-dia is-late' : 'rp-g-dia') + '" points="' + px + ',' + (cy - 6) + ' ' + (px + 6) + ',' + cy + ' ' + px + ',' + (cy + 6) + ' ' + (px - 6) + ',' + cy + '"' + tip(R.id + ' ' + SL(sg.step) + ': แผนให้ย้ายขั้นถัดไปวันที่ ' + dfull(sg.planOut)) + '/>';
      });
      s += '</g>'; y0 += heights[i];
    });
    var tx = x(t), lab = 'วันนี้ ' + dshort(t), tw = 26 + lab.length * 6.4, tg = Math.min(Math.max(tx, tw / 2 + 4), W - tw / 2 - 4);
    s += '<line class="rp-g-today" x1="' + tx + '" x2="' + tx + '" y1="30" y2="' + H + '"/><rect class="rp-g-todaybox" x="' + (tg - tw / 2) + '" y="8" width="' + tw + '" height="22" rx="5"/><text class="rp-g-todaylab" x="' + tg + '" y="23" text-anchor="middle">' + lab + '</text>';
    var col = '<div class="rp-gcol" style="width:' + lw + 'px"><div class="rp-ghead" style="height:' + M.t + 'px">ล็อต / จำนวนขวด</div>' + rows.map(function(R, i){ return '<button type="button" class="rp-glab" style="height:' + heights[i] + 'px" data-rp-go="plan/lot/' + esc(enc(R.id)) + '" aria-label="เปิดรายละเอียดล็อต ' + esc(R.id) + '"><b>' + esc(R.id) + '</b><span>' + esc(vname(R.variety)) + ' · ' + n(R.bottles) + ' ขวด</span></button>'; }).join('') + '</div>';
    var st = '<div class="rp-gstat" style="width:' + rw + 'px"><div class="rp-ghead" style="height:' + M.t + 'px">สถานะตามแผน</div>' + rows.map(function(R, i){ return '<div class="rp-gst" style="height:' + heights[i] + 'px">' + statusCell(R, t) + '</div>'; }).join('') + '</div>';
    scroll.innerHTML = '<div class="rp-gwrap' + (nar ? ' is-narrow' : '') + '">' + col + '<svg class="rp-gsvg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ตารางเวลาจริงของ ' + rows.length + ' ล็อต">' + s + '</svg>' + st + '</div>';
    scroll.scrollLeft = Math.max(0, x(t) - .55 * (cw - lw - rw));
  }
  function gantt(kind){
    return K.keys([['rp-sw-past', 'ที่ผ่านมาแล้ว (Actual)'], ['rp-sw-cur', 'ขั้นปัจจุบัน · อยู่ในแผน'], ['rp-sw-late', 'ขั้นปัจจุบัน · เกินแผน'], ['rp-sw-planl', 'แผน (นับใหม่จากวันที่ย้ายจริง)'], ['rp-sw-dia', 'วันที่แผนให้ย้ายขั้นถัดไป']]) +
      '<div class="rp-scroll rp-gscroll" data-gantt="' + kind + '"></div><p class="rp-gl-note">เส้นประแนวตั้ง = วันนี้ · ตัวเลขในแถบ = เลขขั้น · ข้าวหลามตัดสีแดง = เลยกำหนดย้ายขั้น</p>';
  }

  // ---------- ตารางล็อตที่เลยกำหนด ----------
  function lateHtml(items){
    var late = items.filter(function(it){ return it.over != null && it.over > 0; }).sort(function(a, b){ return b.over - a.over; });
    var LIM = 25, H = [['ล็อต'], ['สายพันธุ์'], ['ขั้น'], ['เข้าขั้นเมื่อ'], ['อยู่มาแล้ว', 1], ['แผน', 1], ['เกิน', 1], ['ขวด', 1]];
    function row(it){
      return '<tr><td>' + lotLink(it.x.id) + '</td><td>' + esc(vname(it.x.lot.variety_code)) + '</td><td>ขั้น ' + esc(it.step) + (it.p.cycle && it.p.cycle !== 'C0' ? ' <span class="rp-mu">(' + esc(it.p.cycle) + ')</span>' : '') + '</td><td class="num">' + K.dmy(it.since) + (it.p.opening ? ' <span class="rp-mu">(ยกมา)</span>' : '') + '</td><td class="num">' + it.days + ' วัน</td><td class="num">' + it.plan + ' วัน</td><td class="num"><span class="rr-pill is-fail">+' + it.over + ' วัน</span></td><td class="num">' + n(it.bottles) + '</td></tr>'; }
    return panel('ล็อตที่เลยกำหนด', 'เรียงตามจำนวนวันที่เกินแผน · ' + n(late.length) + ' รายการ', late.length ? table(H, [late.slice(0, LIM).map(row).join('')]) +
      (late.length > LIM ? '<details class="lab-rp-view"><summary>ดูอีก ' + n(late.length - LIM) + ' รายการ</summary>' + table(H, [late.slice(LIM).map(row).join('')]) + '</details>' : '') +
      '' : none('ไม่มีล็อตที่เลยกำหนดตามแผน'));
  }

  // ---------- หน้าหลักของแท็บ ----------
  function mainHtml(C){
    var items = itemsOf(C), lots = inLabLots(C);
    return '<div class="rp-stack">' + qaHtml(C, items) + pvHtml(items) + boardHtml(items, C) +
      panel('ตารางเวลาตามแผน', lots.length ? '5 ล็อตที่เริ่มล่าสุด จาก ' + n(lots.length) + ' ล็อต' : '', (lots.length ? gantt('front') : none('ยังไม่มีล็อตที่อยู่ใน LAB')), lots.length ? '<a class="lab-rp-more" href="#report/plan/lots">ดูทั้งหมด (' + n(lots.length) + ' ล็อต) ›</a>' : '') +
      lateHtml(items) + '</div>';
  }
  // ---------- หน้าย่อย ----------
  function lotsPage(C){
    var lots = inLabLots(C);
    return back() + '<h2 class="lab-rp-dtitle">ล็อตทั้งหมด</h2><p class="rp-subnote">ทุกล็อตที่กำลังเดินอยู่ ' + n(lots.length) + ' ล็อต เรียงจากเริ่มล่าสุด </p>' +
      panel('ตารางเวลาของทุกล็อต', '', lots.length ? gantt('all') : none());
  }
  function stepPage(C, s){
    if (ALL.indexOf(s) < 0) return null;
    var it = itemsOf(C).filter(function(i){ return i.step === s; }).sort(function(a, b){ return (b.over == null ? -1e9 : b.over) - (a.over == null ? -1e9 : a.over); }), plan = planDays(s);
    var lots = {}, over = {}; it.forEach(function(i){ lots[i.x.id] = 1; if (i.over != null && i.over > 0) over[i.x.id] = 1; });
    var nl = Object.keys(lots).length, ov = Object.keys(over).length;
    return back() + '<h2 class="lab-rp-dtitle">' + esc(SL(s)) + '</h2><p class="rp-subnote">' + (plan ? 'แผนของขั้นนี้ ' + plan + ' วัน' : 'ขั้นนี้ไม่มีกำหนดแผน') + '</p>' +
      '<div class="stat-tiles rr-sum-tiles lab-rp-tiles rp-tiles3">' + tile('ล็อตในขั้นนี้', nl + ' ล็อต', n(sum(it, function(i){ return i.bottles; })) + ' ขวด') +
      (plan ? tile('อยู่ในแผน', (nl - ov) + ' ล็อต', nl ? pct(nl - ov, nl) + ' (n = ' + nl + ')' : '—') + tile('เกินแผน', '<span class="' + (ov ? 'rp-bad-t' : '') + '">' + ov + ' ล็อต</span>', nl ? pct(ov, nl) + ' (n = ' + nl + ')' : '—') : '') + '</div>' +
      panel('ล็อตใน' + SL(s), 'เรียงตามวันที่เกินแผนมากที่สุดก่อน', it.length ? table([['ล็อต'], ['สายพันธุ์'], ['รอบ'], ['ขวด', 1], ['เข้าขั้นเมื่อ'], ['อยู่มาแล้ว', 1], ['สถานะ']], [it.map(function(i){
        return '<tr><td>' + lotLink(i.x.id) + '</td><td>' + esc(vname(i.x.lot.variety_code)) + '</td><td>' + esc(i.p.cycle || 'C0') + '</td><td class="num">' + n(i.bottles) + '</td><td class="num">' + K.dmy(i.since) + (i.p.opening ? ' <span class="rp-mu">(ยกมา)</span>' : '') + '</td><td class="num">' + i.days + ' วัน</td><td>' +
          (i.over == null ? '<span class="rr-pill is-none">ไม่มีกำหนด</span>' : i.over > 0 ? '<span class="rr-pill is-fail">เกินแผน +' + i.over + ' วัน</span>' : '<span class="rr-pill is-ok">อยู่ในแผน · เหลือ ' + (-i.over) + ' วัน</span>') + '</td></tr>'; }).join('')]) : none('ไม่มีล็อตในขั้นนี้'));
  }
  function lotPage(C, id){
    var x = C.LOTS.filter(function(v){ return v.id === id; })[0]; if (!x) return null;
    var R = buildLot(C, x), t = L.today(), ms = mainSeg(R), proj = project(R), crumb = 'ระยะเวลาและแผน › ตารางเวลาตามแผน › ล็อต ' + id;
    var live = R.live.map(function(s){ return 'ขั้น ' + s.step; }).filter(function(v, i, a){ return a.indexOf(v) === i; }).join(', ');
    var rem = ms && ms.planOut ? diff(t, ms.planOut) : null, next = ms && ms.planOut ? (ORDER.indexOf(ms.step) >= 0 && ORDER.indexOf(ms.step) < ORDER.length - 1 ? 'ย้ายไป ' + SL(ORDER[ORDER.indexOf(ms.step) + 1]) : ms.step === '10B' ? 'ครบขั้นสุดท้าย' : '') : '';
    var tiles = '<div class="stat-tiles rr-sum-tiles lab-rp-tiles rp-tiles4">' + tile('ตอนนี้อยู่', R.live.length ? esc(live) : '<span class="rp-mu">ไม่อยู่ใน LAB</span>', ms ? 'เข้าขั้นเมื่อ ' + dfull(ms.since) + (ms.opening ? ' (ยกมา)' : '') : esc(x.status.text)) +
      tile('อยู่ในขั้นมาแล้ว', ms ? ms.days + ' วัน' : '—', ms && ms.plan ? 'แผนของขั้นนี้ ' + ms.plan + ' วัน' : 'ไม่มีกำหนดแผน') +
      tile('สถานะ', rem == null ? '<span class="rp-mu">ไม่มีกำหนด</span>' : rem >= 0 ? '<span class="rp-brand-t">อยู่ในแผน</span>' : '<span class="rp-bad-t">เกินแผน</span>', rem == null ? '—' : rem >= 0 ? 'เหลือ ' + rem + ' วัน' : 'เกินมาแล้ว ' + (-rem) + ' วัน') +
      tile('แผนให้ย้ายขั้นถัดไป', ms && ms.planOut ? dfull(ms.planOut) : '—', next || '—') + '</div>';
    // ตารางแผนรายขั้น: ตำแหน่งจริงทั้งหมด + ขั้นที่ฉายไปข้างหน้า
    var rows = R.segs.slice().sort(function(a, b){ return (K.cycleNum(a.cycle) - K.cycleNum(b.cycle)) || stepIdx(a.step) - stepIdx(b.step); }).map(function(s){
      var res = s.live ? (s.plan ? (s.over > 0 ? '<span class="rr-pill is-fail">เกินแผนแล้ว ' + s.over + ' วัน</span>' : '<span class="rr-pill is-ok">อยู่ในขั้นนี้ · เหลือ ' + (-s.over) + ' วัน</span>') : '<span class="rr-pill is-none">อยู่ในขั้นนี้ · ไม่มีกำหนด</span>') :
        (s.planOut ? (function(){ var dl = diff(s.planOut, s.end); return dl === 0 ? '<span class="rr-pill is-ok">ย้ายตรงวัน</span>' : dl > 0 ? '<span class="rr-pill is-fail">เกิน +' + dl + ' วัน</span>' : '<span class="rr-pill is-ok">เร็ว ' + (-dl) + ' วัน</span>'; })() : '<span class="rr-pill is-none">ออกจากขั้นนี้</span>');
      var oo = K.cycleNum(s.cycle) === 0 ? origOut(R, s.step) : null;
      return '<tr class="' + (s.live ? 'is-cur' : '') + '"><td>' + esc(SL(s.step)) + (s.cycle && s.cycle !== 'C0' ? ' <span class="rp-mu">(' + esc(s.cycle) + ')</span>' : '') + '</td><td class="num">' + dfull(s.since) + (s.opening ? ' <span class="rp-mu">(ยกมา)</span>' : '') + '</td><td class="num">' + (s.planOut ? dfull(s.planOut) : '—') + '</td><td class="num">' + (s.live ? '—' : dfull(s.end)) + '</td><td>' + res + '</td><td class="num rp-mu">' + (oo ? dfull(oo) : '—') + '</td></tr>'; }).join('') +
      proj.map(function(p){ var oo = K.cycleNum(ms ? ms.cycle : 'C0') === 0 ? origOut(R, p.step) : null;
        return '<tr class="is-proj"><td>' + esc(SL(p.step)) + '</td><td class="num">คาดว่า ' + dfull(p.entry) + '</td><td class="num">(คาดการณ์) ' + dfull(p.planOut) + '</td><td class="num">—</td><td><span class="rr-pill is-none">ยังไม่ถึงขั้นนี้</span></td><td class="num rp-mu">' + (oo ? dfull(oo) : '—') + '</td></tr>'; }).join('');
    return back() + '<h2 class="lab-rp-dtitle">ล็อต <span class="rp-mono">' + esc(id) + '</span></h2><p class="rp-subnote">' + esc(vname(R.variety)) + ' · ' + n(R.bottles) + ' ขวด · เริ่ม ' + dfull(R.start) + '</p>' + tiles +
      '<div class="rp-stack rp-stack-top">' + lotBoardHtml(C, R, proj) + panel('ตารางเวลาของล็อตนี้', '', gantt('one')) +
      panel('แผนรายขั้น', 'แผนให้ย้ายออกกับวันที่ย้ายจริงของแต่ละขั้น', table([['ขั้น'], ['เข้าขั้น'], ['แผนให้ย้ายออก'], ['ย้ายออกจริง'], ['ผล'], ['แผนเดิมตอนเริ่มล็อต', 1]], [rows]) +
        '') + '</div>';
  }

  function html(C, rest){
    if (!rest.length) return mainHtml(C);
    if (rest[0] === 'lots') return lotsPage(C);
    if (rest[0] === 'lot' && rest[1]) return lotPage(C, rest[1]);
    if (rest[0] === 'step' && rest[1]) return stepPage(C, rest[1]);
    return null;
  }
  function after(C, rest, root){
    var front = root.querySelector('[data-gantt="front"]'), all = root.querySelector('[data-gantt="all"]'), one = root.querySelector('[data-gantt="one"]');
    if (front) drawGantt(front, inLabLots(C).slice(0, 5), C);
    if (all) drawGantt(all, inLabLots(C), C);
    if (one && rest[1]) { var x = C.LOTS.filter(function(v){ return v.id === rest[1]; })[0]; if (x) drawGantt(one, [x], C, {future: true}); }
  }
  K.register('plan', {html: html, after: after, resize: after});
})();
