/* report-recipe.js — แท็บ "สูตรอาหาร × สายพันธุ์" ของรายงาน R&D (#report/recipe) — ภาคผนวกสเปก RND-REPORT-SPEC-ADDENDUM.md ข้อ 1 (แท็บที่ 4: "ยังเป็นแบบร่างตามต้นแบบ ผู้ใช้ยังไม่ได้ปรับ")
   - ดูอย่างเดียว ไม่มีช่องกรอก/ตาราง/RPC ใหม่ · แสดงสูตรเป็นรหัส M เท่านั้น (ลิงก์ #media/<รหัส> — ส่วนผสมเป็นความลับ migration 0034)
   - ข้อมูล: อัตราเพิ่ม = Σ ขวดหลังย้าย ÷ Σ ขวดก่อนย้าย ของการย้ายจากขั้น 5–9 จัดตามสูตรที่ใช้ในการย้าย (rnd_moves.medium) ·
     % รอด / % ปนเปื้อน = ขวดเสียที่ตำแหน่งขั้น 5–9 (Multiplication) หรือ 10B (Rooting) ÷ ขวดที่เข้าตำแหน่งนั้น จัดตามสูตรที่ตำแหน่งนั้นใช้ล่าสุด (ledger.medium)
   - เทียบเฉพาะสายพันธุ์และ phase เดียวกัน · n (ขวด) กำกับทุกช่อง · n < 20 ขวด = สีเทา ไม่นำไปจัดอันดับ · เป็นข้อมูลเชิงสังเกต ไม่ใช่การทดลองควบคุม
   - เกณฑ์ "ผ่าน": อ่านจากเป้า KPI (อัตราเพิ่ม ≥ Multiplication Rate, ปนเปื้อน ≤ Contamination, Rooting % รอด ≥ Rooting) — ไม่มีเป้าในระบบ = ไม่ตัดสิน */
(function(){
  var K = window.pslReportKit;
  if (!K) return;
  var L = K.L, esc = K.esc, n = K.n, pct = K.pct, sum = K.sum, groupBy = K.groupBy, vname = K.vname, panel = K.panel, note = K.note, none = K.none;
  var MULT = ['5', '6', '7', '8', '9'], PH = 'mult', MET = 'rate', MIN_N = 20;

  function kpiNum(name, re){
    var r = (L.data().kpi_targets || []).filter(function(k){ return k.kpi === name; })[0], m = r && re.exec(r.target || '');
    return m ? +m[1] : null;
  }
  function f1(v){ return (Math.round(v * 10) / 10).toLocaleString('en-US'); }
  function f2(v){ return (Math.round(v * 100) / 100).toString(); }

  // ข้อมูลรายช่อง (สายพันธุ์ × สูตร) ของ phase ที่เลือก
  function cells(C, ph){
    var g = {};
    function cell(v, m){ var k = v + '|' + m; return g[k] = g[k] || {v: v, m: m, good: 0, nw: 0, inn: 0, contam: 0, lost: 0}; }
    if (ph === 'mult') C.moves.forEach(function(r){ if (MULT.indexOf(String(r.from_step)) < 0 || !r.medium) return; var c = cell(K.vcode(r.lot_id), r.medium); c.good += +r.good_bottles || 0; c.nw += +r.new_bottles || 0; });
    C.LOTS.forEach(function(x){ x.positions.forEach(function(p){
      var ok = ph === 'mult' ? MULT.indexOf(p.step) >= 0 : p.step === '10B';
      if (!ok || !p.medium) return; var c = cell(x.lot.variety_code, p.medium); c.inn += p.inQty; c.contam += p.contam; c.lost += p.contam + p.other; }); });
    return Object.keys(g).map(function(k){ return g[k]; });
  }
  function val(c, met){
    if (met === 'rate') return c.good ? c.nw / c.good : null;
    if (met === 'surv') return c.inn ? 100 * (1 - c.lost / c.inn) : null;
    return c.inn ? 100 * c.contam / c.inn : null;
  }
  function nOf(c, met){ return met === 'rate' ? c.good : c.inn; }
  function fmt(met, v){ return met === 'rate' ? f2(v) + '×' : f1(v) + '%'; }
  var NAME = {rate: 'อัตราเพิ่ม', surv: '% รอด', contam: '% ปนเปื้อน'};

  function matrixHtml(C){
    var cs = cells(C, PH), vs = {}, ms = {};
    cs.forEach(function(c){ vs[c.v] = (vs[c.v] || 0) + (c.good || c.inn); ms[c.m] = (ms[c.m] || 0) + (c.good || c.inn); });
    var vl = Object.keys(vs).sort(function(a, b){ return vs[b] - vs[a]; }), ml = Object.keys(ms).sort(function(a, b){ return ms[b] - ms[a]; }).slice(0, 14);
    var ctl = '<div class="rp-ctrl"><div><label>Phase</label><span class="org-mode-toggle" role="group">' +
      [['mult', 'Multiplication (ขั้น 5–9)'], ['root', 'Rooting (10B)']].map(function(o){ return '<button type="button" data-rc-ph="' + o[0] + '" class="' + (PH === o[0] ? 'is-active' : '') + '">' + o[1] + '</button>'; }).join('') + '</span></div>' +
      '<div><label>ตัวชี้วัด</label><span class="org-mode-toggle" role="group">' + (PH === 'mult' ? [['rate', 'อัตราเพิ่ม'], ['contam', '% ปนเปื้อน']] : [['surv', '% รอด'], ['contam', '% ปนเปื้อน']]).map(function(o){
        return '<button type="button" data-rc-met="' + o[0] + '" class="' + (MET === o[0] ? 'is-active' : '') + '">' + o[1] + '</button>'; }).join('') + '</span></div></div>';
    if (!vl.length || !ml.length) return panel('สูตร (รหัส M) × สายพันธุ์', K.scopeText(), ctl + none('ยังไม่มีข้อมูลการใช้สูตรใน phase นี้ในช่วงที่เลือก'));
    var good = cs.filter(function(c){ return nOf(c, MET) >= MIN_N && val(c, MET) != null; }).map(function(c){ return val(c, MET); }), lo = Math.min.apply(null, good), hi = Math.max.apply(null, good);
    var h = '<tr><th class="rowh">สายพันธุ์</th>' + ml.map(function(m){ return '<th>' + K.mlink(m) + '</th>'; }).join('') + '</tr>';
    vl.forEach(function(v){
      h += '<tr><th class="rowh" title="' + esc(vname(v)) + '">' + esc(vname(v)) + '</th>';
      ml.forEach(function(m){
        var c = cs.filter(function(q){ return q.v === v && q.m === m; })[0], x = c ? val(c, MET) : null;
        if (!c || x == null) { h += '<td class="none" data-tip="' + esc(vname(v) + ' ยังไม่เคยมีข้อมูลกับสูตร ' + m) + '">—</td>'; return; }
        var nn = nOf(c, MET), t = vname(v) + ' × ' + m + '\n' + NAME[MET] + ' ' + fmt(MET, x) + ' (n = ' + n(nn) + ' ขวด)';
        if (nn < MIN_N) { h += '<td class="low" data-tip="' + esc(t + '\nตัวอย่างน้อย (< ' + MIN_N + ' ขวด) ไม่นำไปจัดอันดับ') + '">' + fmt(MET, x) + '<small>n=' + n(nn) + '</small></td>'; return; }
        var r = hi > lo ? (x - lo) / (hi - lo) : .5, a = Math.round(10 + 45 * (MET === 'contam' ? r : r)), col = MET === 'contam' ? 'var(--rp-bad)' : 'var(--prod)';
        h += '<td style="background:color-mix(in srgb, ' + col + ' ' + a + '%, transparent)" data-tip="' + esc(t) + '">' + fmt(MET, x) + '<small>n=' + n(nn) + '</small></td>';
      });
      h += '</tr>';
    });
    return panel('สูตร (รหัส M) × สายพันธุ์', K.scopeText(), ctl + '<div class="rp-scroll"><table class="rp-heat rp-mx">' + h + '</table></div>' +
      '<div class="rp-ramp"><span>' + (MET === 'contam' ? 'ต่ำ = ดี' : 'ต่ำ') + '</span><i class="' + (MET === 'contam' ? 'is-bad' : 'is-good') + '"></i><span>' + (MET === 'contam' ? 'สูง = แย่' : 'สูง = ดี') + '</span><span class="rp-lowkey"></span><span>n &lt; ' + MIN_N + '</span><span class="rp-dash">—</span><span>ไม่มีข้อมูล</span></div>' +
      note('เทียบเฉพาะสายพันธุ์และ phase เดียวกัน · แสดงสูตรเป็นรหัส M เท่านั้น (กดรหัสเพื่อดูสูตร — ส่วนผสมเป็นความลับ ผู้มีสิทธิ์เท่านั้นเห็น) · n = ' + (MET === 'rate' ? 'ขวดก่อนย้ายรวม' : 'ขวดที่เข้าตำแหน่งนั้นรวม') + ' · แสดง ' + ml.length + ' สูตรที่มีข้อมูลมากสุด'));
  }
  function bestHtml(C){
    var cs = cells(C, PH), key = PH === 'mult' ? 'rate' : 'surv', rt = kpiNum('Multiplication Rate', /≥\s*([\d.]+)/), ct = kpiNum('Contamination', /≤\s*([\d.]+)\s*%/), st = kpiNum('Rooting', /≥\s*([\d.]+)\s*%/);
    var bv = groupBy(cs, function(c){ return c.v; });
    var rows = Object.keys(bv).map(function(v){
      var cand = bv[v].filter(function(c){ return nOf(c, key) >= MIN_N && val(c, key) != null; }).sort(function(a, b){ return val(b, key) - val(a, key); }), b = cand[0];
      if (!b) return {v: v, none: true, tot: sum(bv[v], function(c){ return nOf(c, key); })};
      var cont = val(b, 'contam'), pass = key === 'rate' ? (rt != null ? val(b, 'rate') >= rt : null) : (st != null ? val(b, 'surv') >= st : null);
      if (pass != null && ct != null && cont != null && cont > ct) pass = false;
      return {v: v, b: b, x: val(b, key), cont: cont, pass: pass, k: cand.length, tot: sum(bv[v], function(c){ return nOf(c, key); })};
    }).sort(function(a, b){ return b.tot - a.tot; });
    var th = '<tr><th>สายพันธุ์</th><th>สูตรที่ดีที่สุด</th><th class="num">' + NAME[key] + '</th><th class="num">% ปนเปื้อน</th><th class="num">n (ขวด)</th><th>เทียบเกณฑ์</th></tr>';
    var body = rows.map(function(r){
      if (r.none) return '<tr><td>' + esc(vname(r.v)) + '</td><td colspan="4" class="rp-mu">ยังไม่มีสูตรที่มีตัวอย่าง ≥ ' + MIN_N + ' ขวด (n รวม ' + n(r.tot) + ')</td><td><span class="rr-pill is-none">ตัวอย่างน้อย</span></td></tr>';
      return '<tr><td>' + esc(vname(r.v)) + '</td><td>' + K.mlink(r.b.m) + (r.k > 1 ? ' <span class="rp-mu">(จาก ' + r.k + ' สูตรที่เทียบได้)</span>' : '') + '</td><td class="num"><b>' + fmt(key, r.x) + '</b></td><td class="num">' + (r.cont == null ? '—' : f1(r.cont) + '%') + '</td><td class="num">' + n(nOf(r.b, key)) + '</td><td>' +
        (r.pass == null ? '<span class="rr-pill is-none">ไม่มีเป้าในระบบ</span>' : r.pass ? '<span class="rr-pill is-ok">ถึงเกณฑ์</span>' : '<span class="rr-pill is-fail">ยังไม่ถึงเกณฑ์</span>') + '</td></tr>'; }).join('');
    return panel('สูตรที่เหมาะต่อสายพันธุ์', (PH === 'mult' ? 'Multiplication · เรียงตามอัตราเพิ่ม' : 'Rooting · เรียงตาม % รอด') + ' · ' + K.scopeText(),
      rows.length ? '<div class="rp-scroll"><table class="rr-data-table lab-rp-table">' + th + body + '</table></div>' +
        note('เกณฑ์อ่านจากเป้า KPI: ' + (PH === 'mult' ? (rt != null ? 'อัตราเพิ่ม ≥ ' + rt + '×' : 'ไม่มีเป้าอัตราเพิ่ม') : (st != null ? 'Rooting ≥ ' + st + '%' : 'ไม่มีเป้า Rooting')) + (ct != null ? ' และปนเปื้อน ≤ ' + ct + '%' : '') + ' · เลือกจากสูตรที่มีตัวอย่าง ≥ ' + MIN_N + ' ขวดเท่านั้น · เป็นข้อมูลเชิงสังเกต ไม่ใช่การทดลองควบคุม — สูตรที่ถูกใช้กับล็อตที่แข็งแรงกว่าจะดูดีเกินจริงได้') : none('ยังไม่มีข้อมูลใน phase นี้'));
  }
  // อัตราเพิ่มตามรอบย้าย (cycle) ของแต่ละสายพันธุ์ — ถ้าลดลงตามรอบทั้งที่ใช้สูตรเดิม อาจเป็นสภาพพันธุ์ ไม่ใช่สูตร
  function cycleHtml(C){
    var mv = C.moves.filter(function(r){ return MULT.indexOf(String(r.from_step)) >= 0 && +r.good_bottles > 0; }), bv = groupBy(mv, function(r){ return K.vcode(r.lot_id); }), rt = kpiNum('Multiplication Rate', /≥\s*([\d.]+)/);
    var rows = Object.keys(bv).map(function(v){
      var byC = groupBy(bv[v], function(r){ return K.cycleNum(r.cycle); }), cy = Object.keys(byC).map(Number).sort(function(a, b){ return a - b; });
      return {v: v, n: sum(bv[v], function(r){ return r.good_bottles; }), pts: cy.map(function(c){ var g = byC[c], gd = sum(g, function(r){ return r.good_bottles; }); return {c: c, rate: gd ? sum(g, function(r){ return r.new_bottles; }) / gd : null, n: gd}; })};
    }).filter(function(r){ return r.pts.length >= 2; }).sort(function(a, b){ return b.n - a.n; }).slice(0, 4);
    if (!rows.length) return panel('อัตราเพิ่มตามรอบย้าย — พันธุ์เริ่มเสื่อมหรือไม่', K.scopeText(), none('ยังไม่มีสายพันธุ์ที่มีข้อมูลการย้ายตั้งแต่ 2 รอบ (Cycle) ขึ้นไป'));
    var W = 760, H = 260, m = {l: 46, r: 110, t: 16, b: 34}, iw = W - m.l - m.r, ih = H - m.t - m.b, maxC = Math.max.apply(null, [].concat.apply([], rows.map(function(r){ return r.pts.map(function(p){ return p.c; }); }))), maxR = Math.max.apply(null, [].concat.apply([rt || 0], rows.map(function(r){ return r.pts.map(function(p){ return p.rate || 0; }); })));
    var top = Math.max(1, Math.ceil(maxR * 2) / 2), y = function(v){ return m.t + ih * (1 - v / top); }, x = function(c){ return m.l + (maxC ? iw * c / maxC : iw / 2); }, cols = ['rp-s-brand', 'rp-s-ok', 'rp-s-wip', 'rp-s-bad'], fills = ['rp-f-brand', 'rp-f-ok', 'rp-f-wip', 'rp-f-bad'], s = '', k;
    for (k = 0; k <= 4; k++) { var g = top * k / 4; s += '<line class="lab-rp-grid' + (k === 0 ? ' is-base' : '') + '" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(g) + '" y2="' + y(g) + '"/><text class="lab-rp-tick" x="' + (m.l - 6) + '" y="' + (y(g) + 4) + '" text-anchor="end">' + f2(g) + '×</text>'; }
    for (k = 0; k <= maxC; k++) s += '<text class="lab-rp-tick" x="' + x(k) + '" y="' + (H - 12) + '" text-anchor="middle">รอบ C' + k + '</text>';
    if (rt != null) s += '<line class="rp-target-ln" x1="' + m.l + '" x2="' + (W - m.r + 40) + '" y1="' + y(rt) + '" y2="' + y(rt) + '"/><text class="rp-endlab" x="' + (W - m.r + 46) + '" y="' + (y(rt) + 4) + '">เกณฑ์ ' + rt + '×</text>';
    rows.forEach(function(r, i){
      s += '<path class="rp-ln ' + cols[i] + '" d="' + r.pts.map(function(p, j){ return (j ? 'L' : 'M') + x(p.c) + ' ' + y(p.rate || 0); }).join(' ') + '"/>';
      r.pts.forEach(function(p){ if (p.rate != null) s += '<circle class="' + fills[i] + ' rp-pt' + (p.n < MIN_N ? ' is-part' : '') + '" cx="' + x(p.c) + '" cy="' + y(p.rate) + '" r="4.5" data-tip="' + esc(vname(r.v) + ' · รอบ C' + p.c + '\nอัตราเพิ่ม ' + f2(p.rate) + '× (n = ' + n(p.n) + ' ขวดก่อนย้าย)') + '"/>'; });
    });
    return panel('อัตราเพิ่มตามรอบย้าย — พันธุ์เริ่มเสื่อมหรือไม่', K.scopeText(), K.keys(rows.map(function(r, i){ return ['rp-sw-' + (i === 0 ? 'brand' : i === 1 ? 'ok' : i === 2 ? 'wip' : 'bad'), vname(r.v)]; })) +
      '<svg class="rp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="อัตราเพิ่มตามรอบย้ายของแต่ละสายพันธุ์">' + s + '</svg>' +
      note('แสดงเฉพาะสายพันธุ์ที่มีการย้ายขั้น 5–9 ตั้งแต่ 2 รอบ (Cycle) ขึ้นไป (สูงสุด 4 สายพันธุ์ที่ย้ายมากสุด) · อัตราเพิ่ม = ขวดหลังย้าย ÷ ขวดก่อนย้ายของรอบนั้น (n อยู่ในกล่องข้อความเมื่อชี้จุด) · จุดกลวง = ตัวอย่างน้อย (ขวดก่อนย้าย < ' + MIN_N + ' ขวด) อย่าเพิ่งสรุป · ถ้าเส้นลดลงตามรอบทั้งที่ใช้สูตรเดิม สาเหตุอาจเป็นสภาพพันธุ์ ไม่ใช่สูตร'));
  }

  function html(C){
    return '<div class="rp-stack">' + matrixHtml(C) + bestHtml(C) + cycleHtml(C) +
      panel('อ่านรายงานนี้อย่างไร', '', '<ul class="rp-how"><li>เป็นข้อมูลเชิงสังเกตจากการใช้งานจริง ไม่ใช่การทดลองควบคุม — สูตรที่ถูกใช้กับล็อตที่แข็งแรงกว่าจะดูดีเกินจริงได้</li><li>ช่องที่มีตัวอย่างน้อยกว่า ' + MIN_N + ' ขวดแสดงเป็นสีเทา ไม่นำไปจัดอันดับ</li><li>จำนวนกล้าต่อขวดยังไม่มีในระบบ จึงไม่แสดง — ใช้ % รอดและ % ปนเปื้อนแทน</li><li>ข้อมูลก่อน 9 ต.ค. 2026 ไม่ครบ (มีเฉพาะยอดยกมา) · % ปนเปื้อนผูกกับสูตรที่ตำแหน่งนั้นใช้ล่าสุด</li></ul>') + '</div>';
  }
  document.addEventListener('click', function(ev){
    var a = ev.target.closest && ev.target.closest('[data-rc-ph]'), b = ev.target.closest && ev.target.closest('[data-rc-met]');
    if (!a && !b) return;
    if (a) { PH = a.getAttribute('data-rc-ph'); MET = PH === 'mult' ? 'rate' : 'surv'; } else MET = b.getAttribute('data-rc-met');
    if (window.pslReport) window.pslReport.refresh();
  });
  K.register('recipe', {html: html});
})();
