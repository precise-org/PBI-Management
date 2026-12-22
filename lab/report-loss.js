/* report-loss.js — ส่วนของรายงาน R&D (#report) ที่เกี่ยวกับ "สูญเสีย/ปนเปื้อน" — ตามภาคผนวกสเปก RND-REPORT-SPEC-ADDENDUM.md (2026-12-22)
   1) overview: แถบเทียบเป้า R&D + กรอบ "ขั้นที่ 1 · ไม่ปนเปื้อน vs ปนเปื้อน แยกสายพันธุ์" (ข้อ 3) — แทรกต่อจากการ์ดสรุป 6 ใบในหน้าภาพรวม
   2) แท็บ "สูญเสียและปนเปื้อน" (ข้อ 5) 6 กล่อง
   - ดูอย่างเดียว ไม่มีช่องกรอก/ตาราง/RPC ใหม่ · ทุกตัวเลขคำนวณจากข้อมูลจริงที่ lab.js โหลด (กรองสายพันธุ์/เดือน/ปีโดย report.js ก่อนส่งเข้ามาใน C)
   - เป้าหมายอ่านจาก rnd_kpi_targets (Contamination ≤ 5%, Multiplication Rate ≥ 2 เท่า) — ไม่มีเป้า "สูญเสียรวม" ในระบบ จึงไม่แสดงเส้นเป้านั้น
   - ทุกอัตราแสดง n (ขวด) · ตัวอย่างน้อย (ขั้นที่ 1: เพาะ < 30 ขวด · heatmap: < 20 ขวด · สูตรฟอกฆ่าเชื้อ: < 10 ล็อต) = ลายทแยง/สีเทา + ป้าย ไม่นำไปสรุป
   - ตัดออกตามผู้ใช้: "เสียหลังย้ายกี่วัน", "ปนเปื้อนตามรอบเตรียมอาหาร", แจ้งเตือนที่อ้างรอบเตรียมอาหาร */
(function(){
  var K = window.pslReportKit;
  if (!K) return;
  var L = K.L, esc = K.esc, n = K.n, pct = K.pct, dec = K.dec, sum = K.sum, groupBy = K.groupBy, vname = K.vname, panel = K.panel, note = K.note, none = K.none, table = K.table;
  var STEPS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A', '10B'];

  // ---------- ตัวช่วย ----------
  function kpiNum(name, re){
    var r = (L.data().kpi_targets || []).filter(function(k){ return k.kpi === name; })[0], m = r && re.exec(r.target || '');
    return m ? +m[1] : null;
  }
  function contamTarget(){ return kpiNum('Contamination', /≤\s*([\d.]+)\s*%/); }
  function rateTarget(){ return kpiNum('Multiplication Rate', /≥\s*([\d.]+)/); }
  function wkStart(d){ var t = new Date(d + 'T00:00:00Z'), dow = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dow); return t.toISOString().slice(0, 10); }
  function addDays(d, k){ var t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); }
  function wLabel(w){ return (+w.slice(8, 10)) + '/' + (+w.slice(5, 7)); }
  function weekList(dates){
    var ds = dates.filter(Boolean).map(wkStart).sort(); if (!ds.length) return [];
    var out = [], w = ds[0], end = ds[ds.length - 1], guard = 0;
    while (w <= end && guard++ < 400) { out.push(w); w = addDays(w, 7); }
    return out;
  }
  function f1(v){ return (Math.round(v * 10) / 10).toLocaleString('en-US'); }
  // แกน Y เป็นเลขกลมเสมอ: step ∈ {1,2,5,10,20,50,…} และไม่เกิน 5 ช่อง
  var STEPS_NICE = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
  function scale(raw){ raw = Math.max(raw, 1); var st = 1, i; for (i = 0; i < STEPS_NICE.length; i++) { st = STEPS_NICE[i]; if (Math.ceil(raw / st - 1e-9) <= 5) break; } return {max: st * Math.ceil(raw / st - 1e-9), step: st}; }
  function nice(raw){ return scale(raw).max; }
  function axes(W, H, m, max, fmt){
    var s = '', ih = H - m.t - m.b, k, st = scale(max).step, tk = Math.round(max / st);
    for (k = 0; k <= tk; k++) {
      var g = st * k, y = m.t + ih * (1 - g / max);
      s += '<line class="lab-rp-grid' + (k === 0 ? ' is-base' : '') + '" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y + '" y2="' + y + '"/><text class="lab-rp-tick" x="' + (m.l - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + fmt(g) + '</text>';
    }
    return s;
  }
  function hatchDefs(id){
    return '<defs><pattern id="' + id + '-ok" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="rp-hb-ok"/><rect width="3" height="6" class="rp-f-ok"/></pattern>' +
      '<pattern id="' + id + '-bad" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="rp-hb-bad"/><rect width="3" height="6" class="rp-f-bad"/></pattern></defs>';
  }
  function tipAttr(t){ return ' data-tip="' + esc(t) + '"'; }
  function legend(items){ return K.keys(items); }

  // ขวดเข้า/เสียรวมของหลายขั้นในช่วง (เดือน/ปี/สายพันธุ์ที่เลือก)
  function lossStats(C, steps){
    var ent = K.entries(C).filter(function(e){ return steps.indexOf(e.step) >= 0; }), inn = sum(ent, function(e){ return e.b; }), lost = 0, contam = 0;
    (C.D.losses || []).forEach(function(r){
      if (r.step == null || steps.indexOf(String(r.step)) < 0 || !K.ok(r.lost_on)) return;
      lost += +r.bottles || 0; if (r.is_contamination) contam += +r.bottles || 0;
    });
    return {inn: inn, lost: lost, contam: contam};
  }

  // ---------- ภาพรวม: แถบเทียบเป้า ----------
  function riskLots(C){
    // ล็อตเสี่ยงตอนนี้ (ใช้ร่วมกับแท็บ สูญเสียและปนเปื้อน กล่อง 4) — เกณฑ์ตามที่แสดงในหน้า
    var byLot = groupBy(C.D0.losses || [], function(r){ return r.lot_id; });
    var vAgg = {};   // อัตราเสียต่อสายพันธุ์ (ทุกล็อต ทุกเวลา) = ขวดเสีย ÷ ขวดที่เข้าทุกตำแหน่ง
    C.LOTS.forEach(function(x){ var c = x.lot.variety_code, a = vAgg[c] = vAgg[c] || {inn: 0, lost: 0}; x.positions.forEach(function(p){ a.inn += p.inQty; a.lost += p.contam + p.other; }); });
    var out = [];
    C.LOTS.forEach(function(x){
      if (!x.inLab) return;
      var inn = sum(x.positions, function(p){ return p.inQty; }), lost = sum(x.positions, function(p){ return p.contam + p.other; });
      var steps = {}; (byLot[x.id] || []).forEach(function(r){ if (r.step != null) steps[String(r.step)] = 1; });
      var multi = Object.keys(steps).length >= 2, va = vAgg[x.lot.variety_code], vr = va && va.inn ? va.lost / va.inn : 0;
      var high = inn >= 20 && lost / inn >= 0.1 && lost / inn >= 2 * vr;
      if (!multi && !high) return;
      out.push({x: x, inn: inn, lost: lost, nsteps: Object.keys(steps).length, multi: multi, high: high, rate: inn ? lost / inn : 0});
    });
    return out.sort(function(a, b){ return b.rate - a.rate; });
  }
  function goalHtml(C){
    var ct = contamTarget(), rt = rateTarget(), s19 = lossStats(C, ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    var mv = C.moves.filter(function(m){ return ['5', '6', '7', '8', '9'].indexOf(String(m.from_step)) >= 0; }), mb = sum(mv, function(m){ return m.good_bottles; }), ma = sum(mv, function(m){ return m.new_bottles; });
    function tile(label, val, sub, status, tgt){
      return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + label + '</span></div><div class="rr-sum-value is-plain">' + val + '</div><p class="stat-sub">' + sub + '</p>' +
        '<p class="rp-target">' + (status ? '<span class="rp-pill ' + status[0] + '">' + status[1] + '</span> ' : '') + tgt + '</p></div>';
    }
    var lossR = s19.inn ? s19.lost / s19.inn * 100 : null, contR = s19.inn ? s19.contam / s19.inn * 100 : null, rateR = mb ? ma / mb : null;
    var tiles = '<div class="rp-goal-tiles">' +
      tile('สูญเสียรวม (ขั้น 1–9)', lossR == null ? '—' : f1(lossR) + '%', 'เสีย ' + n(s19.lost) + ' จากขวดเข้า ' + n(s19.inn) + ' ขวด', null, 'ยังไม่มีเป้าหมายนี้ในระบบ') +
      tile('ปนเปื้อน (ขั้น 1–9)', contR == null ? '—' : f1(contR) + '%', 'ปนเปื้อน ' + n(s19.contam) + ' จากขวดเข้า ' + n(s19.inn) + ' ขวด', contR != null && ct != null ? (contR <= ct ? ['ok', 'ถึงเป้า'] : ['bad', 'ยังไม่ถึงเป้า']) : null, ct != null ? 'เป้า ≤ ' + ct + '%' : 'ยังไม่มีเป้า') +
      tile('อัตราเพิ่ม/ย้าย (ขั้น 5–9)', rateR == null ? '—' : (Math.round(rateR * 100) / 100) + '×', 'หลังย้าย ' + n(ma) + ' ÷ ก่อนย้าย ' + n(mb) + ' ขวด (' + n(mv.length) + ' ครั้ง)', rateR != null && rt != null ? (rateR >= rt ? ['ok', 'ถึงเป้า'] : ['bad', 'ยังไม่ถึงเป้า']) : null, rt != null ? 'เป้า ≥ ' + rt + '×' : 'ยังไม่มีเป้า') + '</div>';
    // สัญญาณที่ต้องดู — คำนวณจากข้อมูลจริงเท่านั้น
    var alerts = [], late = C.LOTS.filter(function(x){ return x.inLab && x.status.key === 'late'; });
    if (late.length) alerts.push('<li class="bad"><span>ล็อตเลยกำหนดตามแผน <b>' + n(late.length) + '</b> ล็อต</span><button type="button" class="rp-link-btn" data-rp-go="plan">ดู ›</button></li>');
    var risk = riskLots(C);
    if (risk.length) alerts.push('<li class="bad"><span>ล็อตเสี่ยงสูญเสีย <b>' + n(risk.length) + '</b> ล็อต (เสียหลายขั้น/สูงกว่าสายพันธุ์เดียวกัน)</span><button type="button" class="rp-link-btn" data-rp-go="loss">ดู ›</button></li>');
    var byV = groupBy(C.s1, function(r){ return r.code; });
    Object.keys(byV).map(function(c){ var g = byV[c], nn = sum(g, function(r){ return r.start; }), cc = sum(g, function(r){ return r.contam; }); return {c: c, n: nn, p: nn ? cc / nn * 100 : 0}; })
      .filter(function(r){ return ct != null && r.n >= 30 && r.p > ct; }).sort(function(a, b){ return b.p - a.p; }).slice(0, 3).forEach(function(r){
        alerts.push('<li><span><b>' + esc(vname(r.c)) + '</b> ปนเปื้อนขั้นที่ 1 สูง ' + f1(r.p) + '% (เพาะ ' + n(r.n) + ' ขวด) เกินเป้า ≤ ' + ct + '%</span><button type="button" class="rp-link-btn" data-rp-go="loss">ดู ›</button></li>'); });
    return panel('เทียบเป้า R&D และสัญญาณที่ต้องดู', 'ตามช่วงที่เลือก', '<div class="rp-signals">' + tiles +
      '<ul class="rp-alerts">' + (alerts.join('') || '<li class="rp-alert-none">ยังไม่มีสัญญาณที่ต้องดูจากข้อมูลตอนนี้</li>') + '</ul></div>' +
      note('เป้าหมายอ่านจากตารางเป้า KPI ของ R&D (Contamination, Multiplication Rate) · "สูญเสียรวม" ไม่มีเป้าในระบบ จึงไม่ตัดสินถึง/ไม่ถึงเป้า · ทุกอัตราแสดงจำนวนขวด (n) กำกับ'));
  }

  // ---------- ภาพรวม: ขั้นที่ 1 ไม่ปนเปื้อน vs ปนเปื้อน แยกสายพันธุ์ ----------
  function v1Html(C){
    var rows = C.s1, N = sum(rows, function(r){ return r.start; }), Cn = sum(rows, function(r){ return r.contam; }), ct = contamTarget();
    var head = 'ใช้นิยามเดียวกับรายงาน Looker Studio เดิม: เพาะ = Σ ขวดที่เพาะ · ปนเปื้อน = ขวดเสียขั้นที่ 1 ที่ระบุว่าปนเปื้อน · ไม่ปนเปื้อน = เพาะ − ปนเปื้อน (ขวดเสียสาเหตุอื่นนับรวมในไม่ปนเปื้อน) · นับตามล็อตและสัปดาห์ที่เริ่มเพาะ';
    if (!rows.length || !N) return panel('ขั้นที่ 1 · ไม่ปนเปื้อน vs ปนเปื้อน แยกสายพันธุ์', K.scopeText(), note(head) + none('ไม่มีล็อตที่เริ่มเพาะในช่วงที่เลือก'));
    var tl = function(l, v, sub){ return L.tile(l, v, sub); };
    var tiles = '<div class="stat-tiles rr-sum-tiles lab-sum-tiles lab-rp-tiles rp-tiles3">' + tl('เพาะเลี้ยงเริ่มต้น', n(N) + ' ขวด', n(rows.length) + ' ล็อต') +
      tl('ไม่ปนเปื้อน', n(N - Cn) + ' ขวด', pct(N - Cn, N) + ' ของที่เพาะ (n = ' + n(N) + ')') + tl('ปนเปื้อน', n(Cn) + ' ขวด', pct(Cn, N) + ' ของที่เพาะ (n = ' + n(N) + ')') + '</div>';
    // % ปนเปื้อนตามสายพันธุ์ เรียงมาก → น้อย
    var bv = groupBy(rows, function(r){ return r.code; });
    var rk = Object.keys(bv).map(function(c){ var g = bv[c], nn = sum(g, function(r){ return r.start; }); return {c: c, n: nn, k: sum(g, function(r){ return r.contam; })}; })
      .filter(function(r){ return r.n > 0; }).map(function(r){ r.p = r.k / r.n * 100; return r; }).sort(function(a, b){ return b.p - a.p || b.n - a.n; });
    var scale = Math.max(5, Math.ceil(Math.max.apply(null, rk.map(function(r){ return r.p; }).concat([ct || 0])) / 5) * 5);
    var rank = rk.map(function(r){
      var low = r.n < 30;
      return '<div class="rp-rk"><span class="rp-rk-name" title="' + esc(vname(r.c)) + '">' + esc(vname(r.c)) + '</span><span class="rp-rk-tr"' + tipAttr(vname(r.c) + '\nปนเปื้อน ' + n(r.k) + ' จาก ' + n(r.n) + ' ขวด (' + f1(r.p) + '%)' + (low ? '\nตัวอย่างน้อย (เพาะ < 30 ขวด)' : '')) + '>' +
        (r.p > 0 ? '<b class="' + (low ? 'is-low' : '') + '" style="width:' + (r.p / scale * 100) + '%"></b>' : '') + (ct != null ? '<i style="left:' + (ct / scale * 100) + '%"></i>' : '') + '</span>' +
        '<b class="rp-rk-v">' + f1(r.p) + '%</b><span class="rp-rk-n">' + n(r.k) + ' / ' + n(r.n) + ' ขวด' + (low ? ' <em class="rp-lown">ตัวอย่างน้อย</em>' : '') + '</span></div>'; }).join('');
    // รายสัปดาห์ (ตามสัปดาห์ที่เริ่มเพาะของล็อต)
    var weeks = weekList(rows.map(function(r){ return r.lot.start_date; })), wk = groupBy(rows, function(r){ return wkStart(r.lot.start_date); }), curW = wkStart(L.today());
    var wn = weeks.map(function(w){ return sum(wk[w] || [], function(r){ return r.start; }); }), wc = weeks.map(function(w){ return sum(wk[w] || [], function(r){ return r.contam; }); });
    var free = wn.map(function(v, i){ return v - wc[i]; });
    var W = Math.min(760, Math.max(420, weeks.length * 14 + 60)), H = 210, m = {l: 44, r: 8, t: 12, b: 28}, iw = W - m.l - m.r, ih = H - m.t - m.b;
    var mx = nice(Math.max.apply(null, free.concat(wc, [1]))), y = function(v){ return m.t + ih * (1 - v / mx); }, band = iw / Math.max(1, weeks.length), bw = Math.min(14, band * .38), every = Math.ceil(weeks.length / 10);
    var s = hatchDefs('v1w') + axes(W, H, m, mx, n);
    weeks.forEach(function(w, i){
      var cx = m.l + band * (i + .5), part = w === curW;
      [[free[i], 'ok', 'ไม่ปนเปื้อน', -1], [wc[i], 'bad', 'ปนเปื้อน', 1]].forEach(function(b){
        var x = cx + (b[3] < 0 ? -bw - 1 : 1), h = Math.max(0, y(0) - y(b[0]));
        s += '<rect class="' + (part ? '' : 'rp-f-' + b[1]) + '"' + (part ? ' fill="url(#v1w-' + b[1] + ')"' : '') + ' x="' + x + '" y="' + y(b[0]) + '" width="' + bw + '" height="' + (b[0] > 0 ? Math.max(1.5, h) : 0) + '" rx="2"' +
          tipAttr('สัปดาห์เริ่ม ' + wLabel(w) + '\n' + b[2] + ' ' + n(b[0]) + ' ขวด (เพาะ ' + n(wn[i]) + ' ขวด)' + (part ? '\nสัปดาห์นี้ยังไม่ครบ' : '')) + '/>'; });
      s += (i % every === 0 ? '<text class="lab-rp-tick" x="' + (m.l + band * (i + .5)) + '" y="' + (H - 9) + '" text-anchor="middle">' + wLabel(w) + '</text>' : '');
    });
    var wkSvg = '<svg class="rp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ขวดไม่ปนเปื้อนและปนเปื้อนรายสัปดาห์">' + s + '</svg>';
    // เส้นสะสม (แกนเดียว แยกกราฟของตัวเอง — ไม่ใช้แกนคู่)
    var cf = [], cc = [], a = 0, b2 = 0; free.forEach(function(v, i){ a += v; b2 += wc[i]; cf.push(a); cc.push(b2); });
    var m2 = {l: 44, r: 92, t: 12, b: 28}, iw2 = W - m2.l - m2.r, mx2 = nice(a), y2 = function(v){ return m2.t + (H - m2.t - m2.b) * (1 - v / mx2); }, x2 = function(i){ return m2.l + (weeks.length === 1 ? iw2 / 2 : iw2 * i / (weeks.length - 1)); };
    var s2 = axes(W, H, m2, mx2, n);
    weeks.forEach(function(w, i){ if (i % every === 0) s2 += '<text class="lab-rp-tick" x="' + x2(i) + '" y="' + (H - 9) + '" text-anchor="middle">' + wLabel(w) + '</text>'; });
    [[cf, 'ok', false, 'ไม่ปนเปื้อน'], [cc, 'bad', true, 'ปนเปื้อน']].forEach(function(S){
      s2 += '<path class="rp-ln rp-s-' + S[1] + '" d="' + S[0].map(function(v, i){ return (i ? 'L' : 'M') + x2(i) + ' ' + y2(v); }).join(' ') + '" fill="none"/>';
      S[0].forEach(function(v, i){
        var t = tipAttr('สะสมถึงสัปดาห์เริ่ม ' + wLabel(weeks[i]) + '\n' + S[3] + ' ' + n(v) + ' ขวด');
        s2 += S[2] ? '<rect class="rp-f-' + S[1] + ' rp-pt" x="' + (x2(i) - 4) + '" y="' + (y2(v) - 4) + '" width="8" height="8"' + t + '/>' : '<circle class="rp-f-' + S[1] + ' rp-pt" cx="' + x2(i) + '" cy="' + y2(v) + '" r="4.5"' + t + '/>'; });
      var last = S[0][S[0].length - 1];
      s2 += '<text class="rp-endlab" x="' + (x2(S[0].length - 1) + 10) + '" y="' + (y2(last) - (S[2] ? -12 : 2)) + '">' + S[3] + ' ' + n(last) + '</text>';
    });
    var cumSvg = '<svg class="rp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ขวดไม่ปนเปื้อนและปนเปื้อนสะสม">' + s2 + '</svg>';
    // small multiples (แกนตั้งสเกลเดียวกันทุกกราฟ)
    var smMax = 4, vlist = rk.slice(0, 16), vw = {};
    vlist.forEach(function(r){ var g = groupBy(bv[r.c], function(x){ return wkStart(x.lot.start_date); }); vw[r.c] = g; weeks.forEach(function(w){ smMax = Math.max(smMax, sum(g[w] || [], function(x){ return x.contam; })); }); });
    smMax = nice(smMax);
    var sm = vlist.slice().sort(function(a, b2x){ return b2x.n - a.n; }).map(function(r){
      var w2 = 200, h2 = 84, mm = {l: 4, r: 4, t: 6, b: 6}, bw2 = (w2 - mm.l - mm.r) / Math.max(1, weeks.length), g = '';
      weeks.forEach(function(w, i){
        var c = sum(vw[r.c][w] || [], function(x){ return x.contam; }), nn = sum(vw[r.c][w] || [], function(x){ return x.start; }), hh = (h2 - mm.t - mm.b) * c / smMax;
        if (c > 0) g += '<rect class="rp-f-bad' + (w === curW ? ' is-part' : '') + '" x="' + (mm.l + bw2 * i + .5) + '" y="' + (h2 - mm.b - hh) + '" width="' + Math.max(1.5, bw2 - 1) + '" height="' + Math.max(1.5, hh) + '" rx="1"' + tipAttr(vname(r.c) + '\nสัปดาห์เริ่ม ' + wLabel(w) + ': ปนเปื้อน ' + n(c) + ' จาก ' + n(nn) + ' ขวด' + (w === curW ? '\nสัปดาห์นี้ยังไม่ครบ' : '')) + '/>';
      });
      g += '<line class="rp-axis" x1="' + mm.l + '" x2="' + (w2 - mm.r) + '" y1="' + (h2 - mm.b) + '" y2="' + (h2 - mm.b) + '"/>';
      return '<div class="rp-sm-c"><div class="rp-sm-t"><b title="' + esc(vname(r.c)) + '">' + esc(vname(r.c)) + '</b><span>' + n(r.k) + ' / ' + n(r.n) + ' ขวด</span></div><svg class="rp-svg" viewBox="0 0 ' + w2 + ' ' + h2 + '" role="img" aria-label="ปนเปื้อนรายสัปดาห์ ' + esc(vname(r.c)) + '">' + g + '</svg></div>'; }).join('');
    return panel('ขั้นที่ 1 · ไม่ปนเปื้อน vs ปนเปื้อน แยกสายพันธุ์', K.scopeText(),
      note(head) + tiles +
      '<div class="rp-v1grid"><div><h3 class="rp-sub">% ปนเปื้อน เรียงจากมากไปน้อย</h3><p class="rp-subnote">แสดงจำนวนตัวอย่างทุกแถว · ลายทแยง = เพาะน้อยกว่า 30 ขวด อย่าเพิ่งสรุป' + (ct != null ? ' · เส้นประ = เป้า ' + ct + '%' : '') + '</p>' + rank + '</div>' +
      '<div class="rp-v1two"><div><h3 class="rp-sub">รายสัปดาห์ · ไม่ปนเปื้อน vs ปนเปื้อน (ขวด)</h3>' + legend([['rp-sw-ok', 'ไม่ปนเปื้อน'], ['rp-sw-bad', 'ปนเปื้อน']]) + wkSvg + '</div>' +
      '<div><h3 class="rp-sub">สะสมตั้งแต่ต้นช่วงที่เลือก (ขวด)</h3><p class="rp-subnote">แยกเป็นกราฟของตัวเองแทนแกนคู่ เพื่อไม่ให้สองสเกลหลอกตา</p>' + cumSvg + '</div></div></div>' +
      '<h3 class="rp-sub rp-sub-gap">ปนเปื้อนรายสัปดาห์ แยกสายพันธุ์ (ขวด)</h3><p class="rp-subnote">ทุกกราฟใช้สเกลแกนตั้งเดียวกัน เทียบกันได้ตรงๆ · แท่งจาง = สัปดาห์ปัจจุบันที่ยังไม่ครบ' + (rk.length > 16 ? ' · แสดง 16 สายพันธุ์ที่ปนเปื้อน % สูงสุดจาก ' + n(rk.length) : '') + '</p><div class="rp-sm">' + sm + '</div>');
  }

  // ---------- แท็บ สูญเสียและปนเปื้อน ----------
  function trendHtml(C){
    var ct = contamTarget();
    var ent = K.entries(C).filter(function(e){ return e.step !== '10A' && e.step !== '10B' && e.on; }), ls = (C.D.losses || []).filter(function(r){ return r.step != null && ['10A', '10B'].indexOf(String(r.step)) < 0 && K.ok(r.lost_on); });
    var weeks = weekList(ent.map(function(e){ return e.on; }).concat(ls.map(function(r){ return r.lost_on; }))), curW = wkStart(L.today());
    if (!weeks.length) return panel('เป้าหมาย R&D — แนวโน้มรายสัปดาห์', K.scopeText(), none());
    var ge = groupBy(ent, function(e){ return wkStart(e.on); }), gl = groupBy(ls, function(r){ return wkStart(r.lost_on); });
    var pts = weeks.map(function(w){
      var nn = sum(ge[w] || [], function(e){ return e.b; }), lost = sum(gl[w] || [], function(r){ return r.bottles; }), c = sum((gl[w] || []).filter(function(r){ return r.is_contamination; }), function(r){ return r.bottles; });
      return {w: w, n: nn, lost: lost, c: c, lr: nn ? lost / nn * 100 : null, cr: nn ? c / nn * 100 : null, part: w === curW};
    });
    var W = 760, H = 280, m = {l: 46, r: 96, t: 16, b: 34}, iw = W - m.l - m.r, ih = H - m.t - m.b, vals = [];
    pts.forEach(function(p){ if (p.lr != null) vals.push(p.lr, p.cr); }); if (ct != null) vals.push(ct);
    var mx = nice(Math.max.apply(null, vals.concat([1]))), x = function(i){ return m.l + (pts.length === 1 ? iw / 2 : iw * i / (pts.length - 1)); }, y = function(v){ return m.t + ih * (1 - v / mx); }, every = Math.ceil(pts.length / 12);
    var s = axes(W, H, m, mx, function(v){ return n(v) + '%'; });
    pts.forEach(function(p, i){ if (i % every === 0) s += '<text class="lab-rp-tick" x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle">' + wLabel(p.w) + '</text>'; });
    if (ct != null) s += '<line class="rp-target-ln" x1="' + m.l + '" x2="' + (W - m.r + 40) + '" y1="' + y(ct) + '" y2="' + y(ct) + '"/><text class="rp-endlab" x="' + (W - m.r + 46) + '" y="' + (y(ct) + 4) + '">เป้า ≤ ' + ct + '%</text>';
    [['lr', 'brand', false, 'สูญเสียรวม'], ['cr', 'bad', true, 'ปนเปื้อน']].forEach(function(S){
      var d = '', prev = false;
      pts.forEach(function(p, i){ if (p[S[0]] == null) { prev = false; return; } d += (prev ? 'L' : 'M') + x(i) + ' ' + y(p[S[0]]) + ' '; prev = true; });
      s += '<path class="rp-ln rp-s-' + S[1] + '" d="' + d + '" fill="none"/>';
      pts.forEach(function(p, i){
        if (p[S[0]] == null) return;
        var t = tipAttr('สัปดาห์เริ่ม ' + wLabel(p.w) + '\n' + S[3] + ' ' + f1(p[S[0]]) + '% (' + n(S[0] === 'lr' ? p.lost : p.c) + ' จากขวดเข้า ' + n(p.n) + ' ขวด)' + (p.part ? '\nสัปดาห์นี้ยังไม่ครบ' : '')), cls = 'rp-f-' + S[1] + ' rp-pt' + (p.part ? ' is-part' : '');
        s += S[2] ? '<rect class="' + cls + '" x="' + (x(i) - 4) + '" y="' + (y(p[S[0]]) - 4) + '" width="8" height="8"' + t + '/>' : '<circle class="' + cls + '" cx="' + x(i) + '" cy="' + y(p[S[0]]) + '" r="4.5"' + t + '/>';
      });
    });
    var tot = lossStats(C, ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    return panel('เป้าหมาย R&D — แนวโน้มรายสัปดาห์', K.scopeText(),
      legend([['rp-sw-brand', 'สูญเสียรวม'], ['rp-sw-bad', 'ปนเปื้อน']].concat(ct != null ? [['rp-sw-dash', 'เป้าปนเปื้อน']] : [])) +
      '<svg class="rp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="อัตราสูญเสียและปนเปื้อนรายสัปดาห์">' + s + '</svg>' +
      note('อัตรา = ขวดเสียในสัปดาห์ ÷ ขวดที่เข้าขั้น 1–9 ในสัปดาห์เดียวกัน (n อยู่ในกล่องข้อความเมื่อชี้จุด) · จุดกลวง = สัปดาห์ปัจจุบันที่ยังไม่ครบ · ช่วงที่ไม่มีขวดเข้าไม่คำนวณอัตรา (เส้นขาด) · ข้อมูลก่อน 9 ต.ค. 2026 มีเฉพาะยอดยกมา · รวมช่วงที่เลือก: เสีย ' + n(tot.lost) + ' ปนเปื้อน ' + n(tot.contam) + ' จากขวดเข้า ' + n(tot.inn) + ' ขวด' +
        (ct == null ? ' · ไม่มีเป้าปนเปื้อนในตารางเป้า KPI' : '') + ' · ไม่มีเป้า "สูญเสียรวม" ในระบบ จึงไม่แสดงเส้นเป้านั้น'));
  }
  function funnelHtml(C){
    var S = K.stepStats(C, STEPS).filter(function(r){ return r.inn || r.lost; });
    if (!S.length) return panel('จำนวนของเสีย — รายขั้น', K.scopeText(), none());
    var tot = function(r){ return r.inn ? r.lost / r.inn * 100 : 0; }, max = Math.max(5, Math.ceil(Math.max.apply(null, S.map(tot)) / 5) * 5);
    var rows = S.map(function(r){
      var oth = r.lost - r.contam, p = tot(r), cp = r.inn ? r.contam / r.inn * 100 : 0, op = r.inn ? oth / r.inn * 100 : 0;
      return '<div class="rp-fun"><span class="rp-fun-step">ขั้น ' + esc(r.s) + '</span><span class="rp-fun-track">' +
        (r.contam ? '<i class="rp-f-bad" style="width:' + (cp / max * 100) + '%"' + tipAttr('ขั้น ' + r.s + ' · ปนเปื้อน ' + n(r.contam) + ' ขวด (' + f1(cp) + '% ของขวดเข้า ' + n(r.inn) + ')') + '></i>' : '') +
        (oth ? '<i class="rp-f-other" style="width:' + (op / max * 100) + '%"' + tipAttr('ขั้น ' + r.s + ' · สาเหตุอื่น ' + n(oth) + ' ขวด (' + f1(op) + '% ของขวดเข้า ' + n(r.inn) + ')') + '></i>' : '') + '</span>' +
        '<span class="rp-fun-v"><b>' + (r.inn ? f1(p) + '%' : '—') + '</b> · เสีย ' + n(r.lost) + ' จากเข้า ' + n(r.inn) + ' ขวด</span></div>'; }).join('');
    var top = S.filter(function(r){ return r.inn >= 20 && r.lost > 0; }).sort(function(a, b){ return tot(b) - tot(a); })[0];
    return panel('จำนวนของเสีย — รายขั้น', K.scopeText(), legend([['rp-sw-bad', 'ปนเปื้อน'], ['rp-sw-other', 'เสียจากสาเหตุอื่น']]) + rows +
      note(top ? 'ขั้นที่เสียสูงสุด (ขวดเข้า ≥ 20) คือ <b>ขั้น ' + esc(top.s) + '</b> ' + f1(tot(top)) + '% (' + n(top.lost) + ' จาก ' + n(top.inn) + ' ขวด) โดย <b>' + pct(top.contam, top.lost) + '</b> ของที่เสียเป็นปนเปื้อน' : 'ยังไม่มีขั้นที่มีขวดเข้า ≥ 20 ขวดและมีขวดเสีย') +
      note('ขวดเข้า/ขวดเสียนับตามวันที่เกิดเหตุการณ์ในช่วงที่เลือก · % = ขวดเสีย ÷ ขวดเข้าของขั้นนั้น · ขั้นที่ไม่มีทั้งขวดเข้าและขวดเสียไม่แสดง'));
  }
  function heatHtml(C){
    var ent = K.entries(C), lo = {};
    var cellOf = {}, vtot = {};
    ent.forEach(function(e){ var v = K.vcode(e.lot), k = v + '|' + e.step, c = cellOf[k] = cellOf[k] || {inn: 0, lost: 0, contam: 0}; c.inn += e.b; vtot[v] = (vtot[v] || 0) + e.b; });
    (C.D.losses || []).forEach(function(r){
      if (r.step == null || !K.ok(r.lost_on)) return; var v = K.vcode(r.lot_id), k = v + '|' + String(r.step), c = cellOf[k] = cellOf[k] || {inn: 0, lost: 0, contam: 0};
      c.lost += +r.bottles || 0; if (r.is_contamination) c.contam += +r.bottles || 0; vtot[v] = vtot[v] || 0;
    });
    var vs = Object.keys(vtot).sort(function(a, b){ return vtot[b] - vtot[a]; });
    if (!vs.length) return panel('อัตราของเสียตามสายพันธุ์ × ขั้น', K.scopeText(), none());
    var worst = null, h = '<tr><th class="rowh">สายพันธุ์</th>' + STEPS.map(function(s){ return '<th>ขั้น ' + s + '</th>'; }).join('') + '</tr>';
    vs.forEach(function(v){
      h += '<tr><th class="rowh" title="' + esc(vname(v)) + '">' + esc(vname(v)) + '</th>';
      STEPS.forEach(function(s){
        var c = cellOf[v + '|' + s];
        if (!c || (!c.inn && !c.lost)) { h += '<td class="none">—</td>'; return; }
        var p = c.inn ? c.lost / c.inn * 100 : null, t = vname(v) + ' · ขั้น ' + s + '\nเสีย ' + n(c.lost) + ' จากเข้า ' + n(c.inn) + ' ขวด' + (p == null ? '' : ' (' + f1(p) + '%)') + '\nปนเปื้อน ' + n(c.contam) + ' ขวด';
        if (c.inn < 20 || p == null) { h += '<td class="low"' + tipAttr(t + '\nตัวอย่างน้อย (< 20 ขวด) ยังสรุปไม่ได้') + '>' + (p == null ? '—' : f1(p) + '%') + '<small>n=' + n(c.inn) + '</small></td>'; return; }
        if (!worst || p > worst.p) worst = {v: v, s: s, p: p, n: c.inn, lost: c.lost};
        h += '<td style="background:color-mix(in srgb, var(--rp-bad) ' + Math.round(8 + 45 * Math.min(1, p / 35)) + '%, transparent)"' + tipAttr(t) + '>' + f1(p) + '%<small>n=' + n(c.inn) + '</small></td>';
      });
      h += '</tr>';
    });
    return panel('อัตราของเสียตามสายพันธุ์ × ขั้น', K.scopeText(),
      '<div class="rp-scroll"><table class="rp-heat">' + h + '</table></div>' +
      '<div class="rp-ramp"><span>0%</span><i></i><span>35%+</span><span class="rp-lowkey"></span><span>n &lt; 20</span><span class="rp-dash">—</span><span>ไม่มีข้อมูล</span></div>' +
      note(worst && worst.lost > 0 ? 'ช่องที่เสียสูงสุด (n ≥ 20) คือ <b>' + esc(vname(worst.v)) + ' ขั้น ' + esc(worst.s) + '</b> ' + f1(worst.p) + '% (' + n(worst.lost) + ' จาก ' + n(worst.n) + ' ขวด)' : 'ยังไม่มีช่องที่มีตัวอย่าง ≥ 20 ขวดและมีขวดเสีย') +
      note('ช่องสีเทา = ขวดเข้าน้อยกว่า 20 ขวด แสดงตัวเลขไว้แต่ไม่นำไปสรุป · % = ขวดเสียทุกสาเหตุ ÷ ขวดเข้าของสายพันธุ์นั้นในขั้นนั้น'));
  }
  function riskHtml(C){
    var R = riskLots(C), steps = function(x){ return x.live.map(function(p){ return p.step == null ? '?' : p.step; }).filter(function(v, i, a){ return a.indexOf(v) === i; }).join(', '); };
    var rows = R.map(function(r){
      return '<tr><td><a class="rp-link" href="#report/plan/lot/' + encodeURIComponent(r.x.id) + '">' + esc(r.x.id) + '</a></td><td>' + esc(vname(r.x.lot.variety_code)) + '</td><td>ขั้น ' + esc(steps(r.x)) + '</td><td class="num">' + n(r.nsteps) + ' ขั้น</td><td class="num">' + n(r.lost) + ' / ' + n(r.inn) + ' (' + f1(r.rate * 100) + '%)</td><td>' +
        (r.multi ? '<span class="rp-pill bad">เสียหลายขั้น</span> ' : '') + (r.high ? '<span class="rp-pill wip">สูงกว่าสายพันธุ์เดียวกัน</span>' : '') + '</td></tr>'; }).join('');
    return panel('ล็อตเสี่ยงตอนนี้', 'ล็อตที่ยังอยู่ใน LAB', (R.length ? table([['ล็อต'], ['สายพันธุ์'], ['ขั้นปัจจุบัน'], ['ขั้นที่มีขวดเสีย', 1], ['ขวดเสีย / เข้า (n)', 1], ['สัญญาณ']], [rows]) : none('ยังไม่มีล็อตเข้าเกณฑ์เสี่ยง')) +
      note('เกณฑ์ (คำนวณจากข้อมูลทุกช่วงเวลา ไม่ขึ้นกับตัวกรองเดือน/ปี): <b>เสียหลายขั้น</b> = มีขวดเสียบันทึกใน 2 ขั้นขึ้นไป · <b>สูงกว่าสายพันธุ์เดียวกัน</b> = ขวดเข้าของล็อต ≥ 20, อัตราเสียของล็อต ≥ 10% และ ≥ 2 เท่าของอัตราเสียรวมของสายพันธุ์นั้น'));
  }
  function sterKey(l){
    var a = Array.isArray(l.sterilization) ? l.sterilization : [];
    return a.length ? a.map(function(s){ return [s.chem, s.conc].filter(Boolean).join(' ') + (s.minutes != null && s.minutes !== '' ? ' ' + s.minutes + ' นาที' : ''); }).join(' + ') : '';
  }
  function sterHtml(C){
    var g = groupBy(C.s1, function(r){ return sterKey(r.lot) || ''; }), tot = C.s1.length, withRec = tot - (g[''] || []).length;
    var rows = Object.keys(g).sort(function(a, b){ return sum(g[b], function(r){ return r.start; }) - sum(g[a], function(r){ return r.start; }); }).map(function(k){
      var rs = g[k], nn = sum(rs, function(r){ return r.start; }), c = sum(rs, function(r){ return r.contam; }), low = rs.length < 10;
      return '<tr><td>' + (k ? esc(k) : '<span class="lab-muted">ไม่ระบุ (ล็อตเดิม)</span>') + '</td><td class="num">' + n(rs.length) + '</td><td class="num">' + n(nn) + '</td><td class="num"><b>' + pct(c, nn) + '</b> <span class="lab-muted">(' + n(c) + '/' + n(nn) + ')</span></td><td>' +
        (k ? (low ? '<span class="rp-pill mu">ตัวอย่างน้อย</span>' : '<span class="rp-pill ok">เทียบได้</span>') : '<span class="rp-pill mu">ไม่มีข้อมูลสูตร</span>') + '</td></tr>'; });
    var cmp = Object.keys(g).filter(function(k){ return k && g[k].length >= 10; });
    return panel('สูตรฟอกฆ่าเชื้อ vs ปนเปื้อนขั้น 1', K.scopeText(), (tot ? table([['สูตรฟอกฆ่าเชื้อ'], ['ล็อต', 1], ['เพาะ (ขวด)', 1], ['% ปนเปื้อน ขั้น 1 (n)', 1], ['สถานะ']], [rows.join('')]) : none()) +
      note(cmp.length >= 2 ? 'มี ' + cmp.length + ' สูตรที่เทียบได้ (≥ 10 ล็อต) — เทียบเฉพาะสายพันธุ์/ประเภทเนื้อเยื่อเดียวกันก่อนสรุป' : 'ยังเทียบสูตรไม่ได้: มีบันทึกสูตรฟอกฆ่าเชื้อเพียง <b>' + n(withRec) + '</b> จาก ' + n(tot) + ' ล็อต และไม่มีสูตรใดที่มีถึง 10 ล็อต (ล็อตเดิมจาก Excel ไม่มีข้อมูลนี้)') +
      note('ใช้ข้อมูลฟอกฆ่าเชื้อที่กรอกตอนเปิดล็อต (สาร / ความเข้มข้น / นาที) · % ปนเปื้อน = ขวดปนเปื้อนขั้นที่ 1 ÷ ขวดที่เพาะ · นับตามล็อตที่เริ่มเพาะในช่วงที่เลือก'));
  }
  var LTYPES = ['ปนเปื้อน - เชื้อรา', 'ปนเปื้อน - แบคทีเรีย', 'ปนเปื้อน - ไม่ระบุเชื้อ', 'ตาย / สีน้ำตาล', 'ไม่เจริญเติบโต', 'ขวดแตก / อุบัติเหตุ', 'อื่นๆ'];
  function typesHtml(C){
    var rows = (C.D.losses || []).filter(function(r){ return K.ok(r.lost_on); }), g = groupBy(rows, function(r){ return r.loss_type || 'ไม่ระบุ'; });
    var keysAll = LTYPES.filter(function(k){ return g[k]; }).concat(Object.keys(g).filter(function(k){ return LTYPES.indexOf(k) < 0; }));
    var its = keysAll.map(function(k){ return {label: k, value: sum(g[k], function(r){ return r.bottles; }), cls: /^ปนเปื้อน/.test(k) ? 'lab-rp-bad' : 'rp-f-other', tipLabel: 'ขวดเสีย'}; });
    var tot = sum(its, function(x){ return x.value; }), contam = sum(its.filter(function(x){ return /^ปนเปื้อน/.test(x.label); }), function(x){ return x.value; });
    var topC = its.filter(function(x){ return /^ปนเปื้อน/.test(x.label); }).sort(function(a, b){ return b.value - a.value; })[0];
    return panel('ชนิดการสูญเสีย', K.scopeText(), its.length ? K.hbars('h-ltype', its, {fmt: function(v){ return n(v) + ' ขวด'; }}) +
      note('ปนเปื้อนคิดเป็น <b>' + pct(contam, tot) + '</b> ของขวดที่เสียทั้งหมด (' + n(contam) + ' จาก ' + n(tot) + ' ขวด)' + (topC && contam ? ' · ชนิดที่พบมากสุดในกลุ่มปนเปื้อน: <b>' + esc(topC.label.replace(/^ปนเปื้อน - /, '')) + '</b> ' + pct(topC.value, contam) + ' ของที่ปนเปื้อน' : '')) +
      note('จากช่อง "ชนิดการสูญเสีย" ที่ LAB กรอกอยู่แล้ว · นับตามวันที่เสียในช่วงที่เลือก') : none('ยังไม่มีขวดเสียในช่วงที่เลือก'));
  }

  K.register('overview', {html: function(C){ return goalHtml(C) + v1Html(C); }});
  K.register('loss', {html: function(C){ return '<div class="rp-stack">' + trendHtml(C) + funnelHtml(C) + heatHtml(C) + riskHtml(C) + sterHtml(C) + typesHtml(C) + '</div>'; }});
})();
