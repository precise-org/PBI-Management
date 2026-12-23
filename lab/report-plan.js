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

  // ---------- การ์ดตอบคำถามผู้บริหาร ----------
  function qaHtml(C, items){
    var lots = inLabLots(C), bot = sum(lots, function(x){ return x.remain; }), late = lots.filter(function(x){ return x.status.key === 'late'; }).length;
    var onT = lots.filter(function(x){ return x.status.key === 'ontime'; }).length, noPlan = lots.length - late - onT;
    var inn = 0, lost = 0; C.LOTS.forEach(function(x){ x.positions.forEach(function(p){ if (p.step == null) return; inn += p.inQty; lost += p.contam + p.other; }); });
    // เวลาที่ใช้จริง เทียบแผน: เฉพาะตำแหน่งที่ขวดย้ายออกครบแล้ว และรู้วันเข้าขั้นจริง (ไม่ใช่ยอดยกมา)
    var done = []; C.LOTS.forEach(function(x){ x.positions.forEach(function(p){
      if (p.opening || p.step == null || p.bottles > 0 || !(p.outs || []).length || !p.firstIn || !planDays(p.step)) return;
      var e = endOf(C, x.id, p), act = diff(p.firstIn, e); if (act < 0) return; done.push({step: p.step, act: act, plan: planDays(p.step)}); }); });
    var bs = {}; done.forEach(function(d){ var g = bs[d.step] = bs[d.step] || {act: 0, plan: 0, n: 0}; g.act += d.act; g.plan += d.plan; g.n++; });
    var A = sum(done, function(d){ return d.act; }), P = sum(done, function(d){ return d.plan; });
    var worst = Object.keys(bs).filter(function(k){ return bs[k].plan; }).sort(function(a, b){ return bs[b].act / bs[b].plan - bs[a].act / bs[a].plan; }).slice(0, 2);
    var q1 = '<div class="rp-q"><small>ผู้บริหารถาม: การดำเนินงานเป็นอย่างไร</small><h3>ตอนนี้ในห้อง LAB</h3><div class="rp-q-big">' + n(lots.length) + ' ล็อตกำลังเดิน · ' + n(bot) + ' ขวด</div>' +
      '<div class="rp-q-row"><span>ตามกำหนด <b>' + n(onT) + '</b> ล็อต</span><span class="rp-bad-t">เลยกำหนด <b>' + n(late) + '</b> ล็อต</span>' + (noPlan ? '<span>ไม่มีกำหนด/ไม่ทราบขั้น <b>' + n(noPlan) + '</b> ล็อต</span>' : '') +
      '<span>เสียสะสม <b>' + (inn ? pct(lost, inn) : '—') + '</b> (เสีย ' + n(lost) + ' จากขวดที่ผ่านมือ ' + n(inn) + ' ขวด · ไม่มีเป้าในระบบ)</span></div></div>';
    var q2 = '<div class="rp-q"><small>ผู้บริหารถาม: เทียบแผนเป็นอย่างไร</small><h3>เวลาที่ใช้จริง เทียบแผน</h3>' + (done.length ?
      '<div class="rp-q-big">' + (Math.round(A / P * 100) / 100) + '× ของแผน</div><div class="rp-q-row"><span>จากขั้นที่ย้ายออกครบแล้ว <b>' + n(done.length) + '</b> ขั้น (ล็อตที่รู้วันเข้าขั้นจริง) · ใช้จริง <b>' + n(A) + '</b> วัน แผน <b>' + n(P) + '</b> วัน</span>' +
      (worst.length ? '<span>ช้ากว่าแผนมากสุด: ' + worst.map(function(k){ return '<b>ขั้น ' + esc(k) + '</b> ' + (Math.round(bs[k].act / bs[k].plan * 100) / 100) + '× (n = ' + n(bs[k].n) + ')'; }).join(' · ') + '</span>' : '') + '</div>' :
      '<div class="rp-q-big rp-q-none">ยังเทียบไม่ได้</div><div class="rp-q-row"><span>ยังไม่มีขั้นที่ขวดย้ายออกครบและรู้วันเข้าขั้นจริง (ล็อตยอดยกมานับจากวันที่ยกมา จึงไม่นำมาคำนวณ)</span></div>') + '</div>';
    return '<div class="rp-qa">' + q1 + q2 + '</div>';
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
      note('นับเฉพาะล็อตที่ยังมีขวดอยู่ในขั้นนั้นตอนนี้ — ล็อตที่ย้ายออกแล้วจะไม่นับ · ล็อตที่มีขวดหลายขั้นพร้อมกันปรากฏในทุกขั้นที่อยู่ · วันที่อยู่ในขั้นนับจากวันเข้าขั้น (ล็อตยอดยกมานับจากวันที่ยกมา) · ตัวกรองเดือน/ปีไม่มีผลกับส่วนนี้ ตัวกรองสายพันธุ์มีผล'));
  }
  function boardHtml(items){
    var g = perStep(items);
    return panel('การดำเนินงานตามขั้นตอน', 'กดการ์ดเพื่อดูล็อตในขั้นนั้น', '<div class="rp-scroll"><div class="rp-board">' + ALL.map(function(s){
      var o = g[s], nl = Object.keys(o.lots).length, ov = Object.keys(o.over).length, b = sum(o.items, function(it){ return it.bottles; }), plan = planDays(s);
      return '<button type="button" class="rp-bcol' + (ov ? ' is-late' : '') + '"' + (nl ? ' data-rp-go="plan/step/' + s + '"' : ' disabled') + ' aria-label="เปิดรายละเอียด ' + esc(SL(s)) + '"><h4>ขั้น ' + s + '</h4><span class="rp-bph">(' + phase(s) + ')</span><span class="rp-bpl">' + (plan ? 'แผน ' + plan + ' วัน' : 'ไม่มีกำหนดแผน') + '</span>' +
        '<div class="rp-bn">' + nl + ' <small>ล็อต</small></div><div class="rp-bnb">' + n(b) + ' ขวด</div>' + (nl ? (ov ? '<span class="rr-pill is-fail">เกินแผน ' + ov + ' ล็อต</span>' : plan ? '<span class="rr-pill is-ok">อยู่ในแผนทั้งหมด</span>' : '<span class="rr-pill is-none">ไม่มีกำหนด</span>') : '<span class="rr-pill is-none">ไม่มีล็อต</span>') + '</button>'; }).join('') + '</div></div>');
  }

  // ---------- Gantt (แกนนอน = วันที่จริง · แถว = ล็อต) ----------
  var LW = 150, LANE = 30;
  function rowH(R){ return 40 + LANE * (R.lanes - 1); }
  function drawGantt(host, lots, C, opt){
    opt = opt || {};
    var scroll = host, rows = lots.map(function(x){ return buildLot(C, x); }), t = L.today(), cw = scroll.clientWidth || 900;
    var minD = t, maxD = t, M = {l: 8, r: opt.future ? 24 : 176, t: 40, b: 10}, W = Math.max(cw - LW, 640);
    rows.forEach(function(R){ R.segs.forEach(function(s){ if (s.entry < minD) minD = s.entry; if (s.planOut && s.live && s.planOut > maxD) maxD = s.planOut; if (s.end > maxD) maxD = s.end; });
      R.proj = opt.future ? project(R) : []; R.proj.forEach(function(p){ if (p.planOut > maxD) maxD = p.planOut; }); });
    minD = addD(minD, -4); maxD = addD(maxD, 8);
    var span = Date.parse(maxD) - Date.parse(minD), x = function(d){ return M.l + (W - M.l - M.r) * (Date.parse(d) - Date.parse(minD)) / span; }, longSpan = span / DAY > 200;
    var heights = rows.map(rowH), H = M.t + sum(heights, function(h){ return h; }) + M.b, s = '<defs><pattern id="gh" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="rp-hb-bad"/><rect width="2.5" height="6" class="rp-f-bad"/></pattern></defs>';
    s += '<line class="rp-axis" x1="' + M.l + '" x2="' + (W - M.r) + '" y1="' + M.t + '" y2="' + M.t + '"/>';
    for (var d = new Date(Date.parse(minD.slice(0, 7) + '-01T00:00:00Z')); d.toISOString().slice(0, 10) <= maxD; d.setUTCMonth(d.getUTCMonth() + 1)) {
      var ds = d.toISOString().slice(0, 10), mid = ds.slice(0, 8) + '15';
      [[ds, longSpan ? MON[+ds.slice(5, 7) - 1] + (ds.slice(5, 7) === '01' ? ' ' + ds.slice(0, 4) : '') : dshort(ds)], [mid, longSpan ? null : '15']].forEach(function(q){
        if (!q[1] || q[0] < minD || q[0] > maxD) return;
        s += '<line class="lab-rp-grid" x1="' + x(q[0]) + '" x2="' + x(q[0]) + '" y1="' + M.t + '" y2="' + (H - M.b) + '"/><text class="lab-rp-tick" x="' + x(q[0]) + '" y="' + (M.t - 8) + '" text-anchor="middle">' + q[1] + '</text>'; });
    }
    var y0 = M.t;
    rows.forEach(function(R, i){
      s += '<g>';
      R.segs.forEach(function(sg){
        var yy = y0 + sg.lane * LANE, x0 = x(sg.entry), x1 = Math.max(x0 + 1.5, x(sg.end)), dur = diff(sg.entry, sg.end), nm = R.id + ' ' + SL(sg.step) + (sg.cycle && sg.cycle !== 'C0' ? ' (' + sg.cycle + ')' : '');
        var t1 = nm + ': ' + dshort(sg.entry) + ' → ' + (sg.live ? 'วันนี้' : dshort(sg.end)) + ' · ' + dur + ' วัน' + (sg.plan ? ' (แผน ' + sg.plan + (sg.live && sg.over > 0 ? ' · เกิน ' + sg.over : !sg.live && dur > sg.plan ? ' · เกิน ' + (dur - sg.plan) : '') + ')' : ' (ไม่มีกำหนดแผน)') + (sg.live ? '\nอยู่ในขั้นนี้ ' + n(sg.bottles) + ' ขวด' : '') + (sg.opening ? '\nยอดยกมา: นับจากวันที่ยกมา ไม่ใช่วันเข้าขั้นจริง' : '');
        if (!sg.live) s += '<rect class="rp-g-act" x="' + x0 + '" y="' + (yy + 7) + '" width="' + (x1 - x0) + '" height="14" rx="2"' + tip(t1) + '/>';
        else {
          var inEnd = sg.planOut && sg.planOut < sg.end ? sg.planOut : sg.end;
          s += '<rect class="rp-g-ok" x="' + x0 + '" y="' + (yy + 7) + '" width="' + Math.max(1, x(inEnd) - x0) + '" height="14" rx="2"' + tip(t1) + '/>';
          if (sg.planOut && sg.planOut < sg.end) s += '<rect x="' + x(sg.planOut) + '" y="' + (yy + 7) + '" width="' + Math.max(1, x1 - x(sg.planOut)) + '" height="14" rx="2" fill="url(#gh)"' + tip(t1) + '/>';
        }
        if (x1 - x0 > 18) s += '<text class="rp-g-num" x="' + ((x0 + x1) / 2) + '" y="' + (yy + 18) + '" text-anchor="middle">' + esc(sg.step) + '</text>';
        if (sg.planOut) s += '<rect class="rp-g-plan" x="' + x(sg.since) + '" y="' + (yy + 25) + '" width="' + Math.max(1, x(sg.planOut) - x(sg.since)) + '" height="5" rx="2"/>';
      });
      R.proj.forEach(function(p){ var w = x(p.planOut) - x(p.entry), yy = y0;
        s += '<rect class="rp-g-plan" x="' + x(p.entry) + '" y="' + (yy + 7) + '" width="' + Math.max(1, w) + '" height="14" rx="2"' + tip(R.id + ' ' + SL(p.step) + ' (แผน): เข้าขั้นคาดว่า ' + dfull(p.entry) + ' → ย้ายออก ' + dfull(p.planOut) + ' · ' + planDays(p.step) + ' วัน') + '/>' + (w > 18 ? '<text class="rp-g-num is-dark" x="' + (x(p.entry) + w / 2) + '" y="' + (yy + 18) + '" text-anchor="middle">' + p.step + '</text>' : ''); });
      R.live.forEach(function(sg){
        if (!sg.planOut) return; var yy = y0 + sg.lane * LANE, px = x(sg.planOut), late = diff(sg.planOut, t) > 0;
        s += '<polygon class="' + (late ? 'rp-g-dia is-late' : 'rp-g-dia') + '" points="' + px + ',' + (yy + 8) + ' ' + (px + 6) + ',' + (yy + 14) + ' ' + px + ',' + (yy + 20) + ' ' + (px - 6) + ',' + (yy + 14) + '"' + tip(R.id + ' ' + SL(sg.step) + ': แผนให้ย้ายขั้นถัดไปวันที่ ' + dfull(sg.planOut)) + '/>';
      });
      var ms = mainSeg(R);
      if (!opt.future && ms && ms.planOut) s += '<text class="rp-g-lab' + (ms.over > 0 ? ' is-late' : '') + '" x="' + (Math.max(x(ms.planOut), x(t)) + 9) + '" y="' + (y0 + ms.lane * LANE + 18) + '">' + (ms.over > 0 ? 'แผนย้าย ' + dshort(ms.planOut) + ' · เกิน ' + ms.over + ' วัน' : 'แผนย้าย ' + dshort(ms.planOut)) + '</text>';
      s += '</g>'; y0 += heights[i];
    });
    s += '<line class="rp-g-today" x1="' + x(t) + '" x2="' + x(t) + '" y1="' + (M.t - 4) + '" y2="' + (H - M.b) + '"/><text class="rp-g-todaylab" x="' + x(t) + '" y="' + (M.t - 24) + '" text-anchor="middle">วันนี้ ' + dshort(t) + '</text>';
    var col = '<div class="rp-gcol" style="padding-top:' + M.t + 'px">' + rows.map(function(R, i){ return '<button type="button" class="rp-glab" style="height:' + heights[i] + 'px" data-rp-go="plan/lot/' + esc(enc(R.id)) + '" aria-label="เปิดรายละเอียดล็อต ' + esc(R.id) + '"><b>' + esc(R.id) + '</b><span>' + esc(vname(R.variety)) + ' · ' + n(R.bottles) + ' ขวด</span></button>'; }).join('') + '</div>';
    scroll.innerHTML = '<div class="rp-gwrap">' + col + '<svg class="rp-gsvg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ตารางเวลาจริงของ ' + rows.length + ' ล็อต">' + s + '</svg></div>';
    scroll.scrollLeft = Math.max(0, x(t) - .55 * (cw - LW));
  }
  var GLEG = K.keys([['rp-sw-act', 'ที่ผ่านมาแล้ว (Actual)'], ['rp-sw-ok', 'ขั้นปัจจุบัน · อยู่ในแผน'], ['rp-sw-over', 'ขั้นปัจจุบัน · เกินแผน'], ['rp-sw-plan', 'แผน (นับใหม่จากวันที่ย้ายจริง)']]) + '<p class="rp-gl-note">◆ วันที่แผนให้ย้ายขั้นถัดไป (แดงเมื่อเลยกำหนด) · เส้นประแนวตั้ง = วันนี้ · ตัวเลขในแถบ = เลขขั้น · ข้อมูลบนกราฟเป็นของที่เกิดขึ้นจริง ส่วนแผนเป็นแถบบางสีเทา</p>';

  // ---------- ตารางล็อตที่เลยกำหนด ----------
  function lateHtml(items){
    var late = items.filter(function(it){ return it.over != null && it.over > 0; }).sort(function(a, b){ return b.over - a.over; });
    var LIM = 25, H = [['ล็อต'], ['สายพันธุ์'], ['ขั้น'], ['เข้าขั้นเมื่อ'], ['อยู่มาแล้ว', 1], ['แผน', 1], ['เกิน', 1], ['ขวด', 1]];
    function row(it){
      return '<tr><td>' + lotLink(it.x.id) + '</td><td>' + esc(vname(it.x.lot.variety_code)) + '</td><td>ขั้น ' + esc(it.step) + (it.p.cycle && it.p.cycle !== 'C0' ? ' <span class="rp-mu">(' + esc(it.p.cycle) + ')</span>' : '') + '</td><td class="num">' + K.dmy(it.since) + (it.p.opening ? ' <span class="rp-mu">(ยกมา)</span>' : '') + '</td><td class="num">' + it.days + ' วัน</td><td class="num">' + it.plan + ' วัน</td><td class="num"><span class="rr-pill is-fail">+' + it.over + ' วัน</span></td><td class="num">' + n(it.bottles) + '</td></tr>'; }
    return panel('ล็อตที่เลยกำหนด', 'เรียงตามจำนวนวันที่เกินแผน · ' + n(late.length) + ' รายการ', late.length ? table(H, [late.slice(0, LIM).map(row).join('')]) +
      (late.length > LIM ? '<details class="lab-rp-view"><summary>ดูอีก ' + n(late.length - LIM) + ' รายการ</summary>' + table(H, [late.slice(LIM).map(row).join('')]) + '</details>' : '') +
      note('หนึ่งแถว = 1 ล็อต × 1 ขั้นที่ขวดอยู่ · วันที่อยู่ในขั้นของล็อตยอดยกมานับจากวันที่ยกมา (ไม่ใช่วันเข้าขั้นจริง) จึงอาจเกินแผนมากกว่าความจริง — ใช้กติกาเดียวกับสถานะ "เลยกำหนด" ในหน้ารายการล็อต') : none('ไม่มีล็อตที่เลยกำหนดตามแผน'));
  }

  // ---------- หน้าหลักของแท็บ ----------
  function mainHtml(C){
    var items = itemsOf(C), lots = inLabLots(C);
    return '<div class="rp-stack">' + qaHtml(C, items) + pvHtml(items) + boardHtml(items) +
      panel('ตารางเวลาตามแผน', lots.length ? '5 ล็อตที่เริ่มล่าสุด จาก ' + n(lots.length) + ' ล็อต' : '', (lots.length ? '<div class="rp-gtop"><a class="lab-rp-more" href="#report/plan/lots">ดูทั้งหมด (' + n(lots.length) + ' ล็อต) ›</a></div>' + GLEG + '<div class="rp-scroll rp-gscroll" data-gantt="front"></div>' : none('ยังไม่มีล็อตที่อยู่ใน LAB')) +
        (lots.length ? note('แถบสี = ที่เกิดขึ้นจริง (แกนนอนเป็นวันที่จริง) · กดเลขล็อตเพื่อเปิดหน้ารายละเอียดของล็อต') : '')) +
      lateHtml(items) + '</div>';
  }
  // ---------- หน้าย่อย ----------
  function lotsPage(C){
    var lots = inLabLots(C);
    return back() + '<h2 class="lab-rp-dtitle">ล็อตทั้งหมด</h2><p class="rp-subnote">ทุกล็อตที่กำลังเดินอยู่ ' + n(lots.length) + ' ล็อต เรียงจากเริ่มล่าสุด · แกนนอน = วันที่จริง · กดที่ล็อตเพื่อเปิดหน้ารายละเอียดของล็อต</p>' +
      panel('ตารางเวลาของทุกล็อต', '', lots.length ? GLEG + '<div class="rp-scroll rp-gscroll" data-gantt="all"></div>' : none());
  }
  function stepPage(C, s){
    if (ALL.indexOf(s) < 0) return null;
    var it = itemsOf(C).filter(function(i){ return i.step === s; }).sort(function(a, b){ return (b.over == null ? -1e9 : b.over) - (a.over == null ? -1e9 : a.over); }), plan = planDays(s);
    var lots = {}, over = {}; it.forEach(function(i){ lots[i.x.id] = 1; if (i.over != null && i.over > 0) over[i.x.id] = 1; });
    var nl = Object.keys(lots).length, ov = Object.keys(over).length;
    return back() + '<h2 class="lab-rp-dtitle">' + esc(SL(s)) + '</h2><p class="rp-subnote">' + (plan ? 'แผนของขั้นนี้ ' + plan + ' วัน' : 'ขั้นนี้ไม่มีกำหนดแผน') + ' · กดเลขล็อตเพื่อดูตารางเวลาของล็อตนั้น</p>' +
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
      '<div class="rp-stack rp-stack-top">' + panel('ตารางเวลาของล็อตนี้', '', GLEG + '<div class="rp-scroll rp-gscroll" data-gantt="one"></div>') +
      panel('แผนรายขั้น', 'แผนให้ย้ายออกกับวันที่ย้ายจริงของแต่ละขั้น', table([['ขั้น'], ['เข้าขั้น'], ['แผนให้ย้ายออก'], ['ย้ายออกจริง'], ['ผล'], ['แผนเดิมตอนเริ่มล็อต', 1]], [rows]) +
        note('แผนของขั้นถัดไปนับใหม่จากวันที่ย้ายจริงของขั้นก่อนหน้า จึงขยับตามข้อมูลจริง · ถ้าขั้นปัจจุบันเกินแผนแล้ว วันที่คาดการณ์ของขั้นถัดไปจะนับจากวันนี้ · "แผนเดิมตอนเริ่มล็อต" = วันเริ่ม + ผลรวมวันตามแผน (เฉพาะรอบ C0) · ล็อตยอดยกมานับวันเข้าขั้นจากวันที่ยกมา · ล็อตที่มีขวดหลายขั้นพร้อมกันแสดงทุกตำแหน่ง ส่วนแผนข้างหน้าฉายจากขั้นที่ไกลที่สุด')) + '</div>';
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
