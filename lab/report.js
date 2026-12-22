/* report.js — เมนู "รายงาน R&D" ในหน้า /lab/ (#report) — ตามสเปก RND-REPORT-SPEC.md (สไลด์ Bamboo_Tissue_Culture_Report)
   2026-12-21 (แท็บ Data Entry LAB; ผู้ใช้สั่งให้ทำที่หน้า /lab/ เอง ไม่ใช่ใน Report)
   - ดูอย่างเดียว: ไม่มีช่องกรอก/ตาราง/RPC ใหม่ — คำนวณจากข้อมูลที่ lab.js โหลดอยู่แล้ว (D.* + ledger ผ่าน window.pslLab) ทุกตัวเลข
   - ตัวกรองเดือน + ปี (component เดียวกับ #deliveries) : ใช้วันที่ตามชนิดข้อมูล — Lot = วันเริ่มเพาะ, การย้าย = วันที่ย้าย, อาหาร = วันที่เตรียม, ส่งมอบ = วันที่ส่ง
   - สูตรอาหารแสดงเป็นรหัส M เท่านั้น (ลิงก์ #media/<รหัส>) — ไม่แสดงส่วนผสม (0034)
   - ข้อมูลที่ระบบไม่มี (จำนวนกล้า/ต้น, กล้าต่อขวด, First gen) ตัดออก — ไม่แต่งตัวเลข
   - กราฟ = SVG/HTML ธรรมดา (ไม่มีไลบรารี): แท่งบาง ≤24px, ปลายแท่งมน 4px, ช่องว่างพื้น 2px, hover/โฟกัสมี tooltip, ทุกกราฟมี "ดูเป็นตาราง"
   - นิยามที่ผู้ใช้ยืนยัน (2026-12-21): รอด(ขั้น 1) = (เพาะ − ขวดเสียขั้น 1) ÷ เพาะ · ปริมาณอาหาร = ลิตร ·
     สถานะล็อต = ตายหมด / Initiation (ขั้น 1–4) / Multiplication (ขั้น 5–9) / Mother stock (10A หรือรอบ C1 ขึ้นไป) / ส่งมอบ
   - รูปแบบ Dashboard หน้าเดียว (ไม่มีแท็บ, ผู้ใช้สั่ง 2026-12-21): เส้นทางขั้นตอน → การ์ดสรุป 6 ใบ → การ์ดกราฟย่อ 8 ใบ ; กด "ดูรายละเอียด" ไปหน้าย่อย #report/step1|transfer|medium|rooting (ปุ่มกลับภาพรวม)
   - นิยามขั้น: Initiation 1–4 · Multiplication 5–9 · Rooting 10B (LAB ดูแล) → ส่งมอบ (ไป Production; Hardening 11–13/Nursery 14–15 อยู่ฝั่ง Production ไม่แสดงในรายงานนี้)
   - หน้า Initiation/Multiplication: กราฟ+ตารางแยกรายขั้น (ไม่มีส่วนเทียบขวดเสียแยกแล้ว — ผู้ใช้สั่งตัด 2026-12-21)
   - โหลดหลัง lab.js เสมอ (ใช้ window.pslLab) — lab.js เรียก window.pslReport.route(on, sub) ทุกครั้งที่ route */
(function(){
  var L = window.pslLab;
  if (!L) return;
  var $ = function(id){ return document.getElementById(id); };
  var esc = L.esc, n = L.n, dmy = L.dmy;
  var MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var sub = '', built = false, CH = {}, VF = null, MODS = {}, memo = {}, lastKey = null, isOn = false;   // CH = ข้อมูลของกราฟที่วาดอยู่ (ไว้ให้ tooltip อ่าน)

  // ---------- ตัวช่วย ----------
  function pct(a, b){ return b > 0 ? (Math.round(a / b * 1000) / 10) + '%' : '—'; }
  function ratio(a, b){ return b > 0 ? (Math.round(a / b * 100) / 100) + '×' : '—'; }
  function dec(v){ return (Math.round((+v || 0) * 10) / 10).toLocaleString('en-US'); }
  function sum(list, f){ return list.reduce(function(s, x){ return s + (+f(x) || 0); }, 0); }
  function cycleNum(c){ return +(String(c || 'C0').slice(1)) || 0; }
  function f(){ return {y: $('rp-year').value, m: $('rp-month').value}; }
  function vSel(){ return VF ? VF.get() : []; }   // รหัสสายพันธุ์ที่เลือก ([] = ทั้งหมด)
  function ok(d){ var q = f(); return !!d && (!q.y || d.slice(0, 4) === q.y) && (!q.m || d.slice(5, 7) === q.m); }
  function scopeText(){
    var q = f();
    var t = q.m ? 'เดือน ' + MON[+q.m - 1] + (q.y ? ' ' + q.y : ' (ทุกปี)') : q.y ? 'ปี ' + q.y : 'ข้อมูลทั้งหมด', v = vSel();
    return t + (v.length ? ' · ' + v.length + ' สายพันธุ์' : '');
  }
  function groupBy(list, key){ var m = {}; list.forEach(function(x){ var k = key(x); (m[k] = m[k] || []).push(x); }); return m; }
  function lotMap(){ var m = {}; (L.data().lots || []).forEach(function(l){ m[l.lot_id] = l; }); return m; }
  function vcode(lotId){ var l = lotMap()[lotId]; return l ? l.variety_code : '?'; }
  function vname(code){ return code === '?' ? 'ไม่ทราบสายพันธุ์' : L.varietyName(code); }
  function mlink(code){ return '<a class="adm-link" href="#media/' + encodeURIComponent(code) + '">' + esc(code) + '</a>'; }

  // รายการเดือน (YYYY-MM) สำหรับแกน X: เลือกปี = 12 เดือนของปีนั้น; เลือกเดือน = เฉพาะเดือนที่มีข้อมูล; ทั้งหมด = ต่อเนื่องจากเดือนแรกถึงล่าสุด (สูงสุด 24 เดือนล่าสุด)
  function monthList(dates){
    var q = f(), ds = dates.filter(Boolean).map(function(d){ return d.slice(0, 7); }).sort();
    if (q.y && q.m) return [q.y + '-' + q.m];
    if (q.y) { var o = []; for (var i = 1; i <= 12; i++) o.push(q.y + '-' + (i < 10 ? '0' : '') + i); return o; }
    if (!ds.length) return [];
    if (q.m) { var u = []; ds.forEach(function(d){ if (u.indexOf(d) < 0) u.push(d); }); return u.slice(-24); }
    var out = [], y = +ds[0].slice(0, 4), m = +ds[0].slice(5, 7), ey = +ds[ds.length - 1].slice(0, 4), em = +ds[ds.length - 1].slice(5, 7);
    while (y < ey || (y === ey && m <= em)) { out.push(y + '-' + (m < 10 ? '0' : '') + m); m++; if (m > 12) { m = 1; y++; } }
    return out.slice(-24);
  }
  function monLabel(ym, multiYear){ return MON[+ym.slice(5, 7) - 1] + (multiYear ? ' ' + ym.slice(2, 4) : ''); }
  function niceMax(v){
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), r = v / p;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * p;
  }

  // ---------- ชิ้นส่วน UI ----------
  function panel(title, chip, body){
    return '<section class="rr-panel rr-panel-gap"><div class="rr-panel-head"><div class="lab-head-title"><h2 class="rr-panel-title">' + esc(title) + '</h2>' +
      (chip ? '<span class="rr-panel-chip">' + esc(chip) + '</span>' : '') + '</div></div><div class="rr-panel-body lab-rp-body">' + body + '</div></section>';
  }
  function note(html){ return '<p class="lab-rp-note">' + html + '</p>'; }
  function none(t){ return '<div class="adm-empty">' + esc(t || 'ยังไม่มีข้อมูลในช่วงที่เลือก') + '</div>'; }
  function keys(items){ return '<div class="lab-rp-keys">' + items.map(function(k){ return '<span class="lab-rp-key"><i class="' + k[0] + '"></i>' + esc(k[1]) + '</span>'; }).join('') + '</div>'; }
  function table(heads, rows, cls){
    return '<div class="lab-rp-scroll"><table class="rr-data-table lab-rp-table ' + (cls || '') + '"><thead><tr>' + heads.map(function(h){
      return '<th' + (h[1] ? ' class="num"' : '') + '>' + esc(h[0]) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function asTable(heads, rows){ return '<details class="lab-rp-view"><summary>ดูเป็นตาราง</summary>' + table(heads, rows) + '</details>'; }

  // ---------- กราฟแท่ง (SVG) ----------
  // series: [{name, cls (lab-rp-s1…), vals[]}] ; stacked = ซ้อนกัน, ไม่ใช่ = แท่งคู่ ; fmt = ฟอร์แมตตัวเลขใน tooltip
  function colChart(id, months, series, o){
    o = o || {};
    var W = o.compact ? 560 : 760, H = o.compact ? 215 : 250, pl = 46, pr = 8, pt = 12, pb = 30, iw = W - pl - pr, ih = H - pt - pb, N = months.length;
    var multiYear = !o.cats && months.length && months[0].slice(0, 4) !== months[N - 1].slice(0, 4);
    var tot = months.map(function(_, i){ return o.stacked ? sum(series, function(s){ return s.vals[i]; }) : Math.max.apply(null, series.map(function(s){ return s.vals[i] || 0; })); });
    var raw = Math.max.apply(null, tot.concat([0])), step = 1, max, TK;
    if (raw > 0) { var q = raw / 4, pw = Math.pow(10, Math.floor(Math.log(q) / Math.LN10)), rr = q / pw; step = (rr <= 1 ? 1 : rr <= 2 ? 2 : rr <= 5 ? 5 : 10) * pw; }
    if (!o.fmt && step < 1) step = 1;   // กราฟนับขวด: แกน Y เป็นจำนวนเต็มเสมอ (กันป้าย 2,2,1,1,0)
    max = step * Math.max(1, Math.ceil(raw / step - 1e-9)); TK = Math.round(max / step);   // แกน Y เป็นเลขกลมๆ ทุกขีด
    var band = iw / N, gw = o.stacked ? Math.min(24, band * 0.6) : Math.min(series.length * 22 + (series.length - 1) * 2, band * 0.8);
    var bw = o.stacked ? gw : (gw - (series.length - 1) * 2) / series.length;
    var svg = '<svg class="lab-rp-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">';
    for (var t = 0; t <= TK; t++) {
      var y = pt + ih - ih * t / TK;
      svg += '<line class="lab-rp-grid' + (t === 0 ? ' is-base' : '') + '" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/>' +
        '<text class="lab-rp-tick" x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + (o.fmt ? o.fmt(step * t) : n(step * t)) + '</text>';
    }
    function bar(x, y0, h, cls, top){
      if (h <= 0) return '';
      var r = Math.min(4, h, bw / 2);
      // ปลายแท่งมน 4px (ด้านบน) ฐานเรียบ — แท่งซ้อน: เฉพาะชั้นบนสุดที่มน
      var d = top ? 'M' + x + ',' + (y0 + h) + 'V' + (y0 + r) + 'Q' + x + ',' + y0 + ' ' + (x + r) + ',' + y0 + 'H' + (x + bw - r) + 'Q' + (x + bw) + ',' + y0 + ' ' + (x + bw) + ',' + (y0 + r) + 'V' + (y0 + h) + 'Z'
                  : 'M' + x + ',' + y0 + 'H' + (x + bw) + 'V' + (y0 + h) + 'H' + x + 'Z';
      return '<path class="' + cls + '" d="' + d + '"/>';
    }
    months.forEach(function(ym, i){
      var gx = pl + band * i + (band - gw) / 2;
      if (o.stacked) {
        var acc = 0, topIdx = -1;
        series.forEach(function(s, j){ if ((s.vals[i] || 0) > 0) topIdx = j; });
        series.forEach(function(s, j){
          var v = s.vals[i] || 0, h = v / max * ih;
          if (v > 0) { var gap = acc > 0 ? 2 : 0; svg += bar(gx, pt + ih - acc - h, Math.max(0, h - gap), s.cls, j === topIdx); }
          acc += h;
        });
      } else {
        series.forEach(function(s, j){ var v = s.vals[i] || 0, h = v / max * ih; if (v > 0 && o.minBar) h = Math.max(h, o.minBar); svg += bar(gx + j * (bw + 2), pt + ih - h, h, s.cls, true); });
      }
      svg += '<text class="lab-rp-tick" x="' + (pl + band * i + band / 2) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(o.cats ? o.cats[i] : monLabel(ym, multiYear)) + '</text>';
      // พื้นที่รับเมาส์/โฟกัสใหญ่กว่าแท่ง — ทั้งช่องเดือน
      svg += '<rect class="lab-rp-hit" data-chart="' + id + '" data-i="' + i + '" tabindex="0" x="' + (pl + band * i) + '" y="' + pt + '" width="' + band + '" height="' + ih + '"/>';
    });
    CH[id] = {months: months, series: series, multiYear: multiYear, fmt: o.fmt || n, stacked: !!o.stacked, cats: o.cats || null, extra: o.extra || null};
    return svg + '</svg>';
  }
  // แท่งแนวนอน (HTML): items [{label, value, cls, tip}] ; ref = เส้นอ้างอิง (เช่น 1×) ; max กำหนดได้
  function hbars(id, items, o){
    o = o || {};
    var max = o.max || niceMax(Math.max.apply(null, items.map(function(x){ return x.value; }).concat([0]))), fmt = o.fmt || n;
    CH[id] = {items: items, fmt: fmt};
    return '<div class="lab-rp-hb">' + items.map(function(x, i){
      return '<div class="lab-rp-hb-row" tabindex="0" data-hchart="' + id + '" data-i="' + i + '"><span class="lab-rp-hb-label" title="' + esc(x.label) + '">' + esc(x.label) + '</span>' +
        '<span class="lab-rp-hb-track">' + (x.value > 0 ? '<i class="' + (x.cls || 'lab-rp-s1') + '" style="width:' + Math.min(100, x.value / max * 100) + '%"></i>' : '') +
        (o.ref != null ? '<u class="lab-rp-ref" style="left:' + Math.min(100, o.ref / max * 100) + '%"></u>' : '') + '</span>' +
        '<b class="lab-rp-hb-val">' + esc(x.text != null ? x.text : fmt(x.value)) + '</b></div>';
    }).join('') + '</div>';
  }

  // ---------- tooltip (ใช้ textContent — ชื่อสายพันธุ์/รหัสมาจากข้อมูล) ----------
  var tip = null;
  function tipEl(){
    if (!tip) { tip = document.createElement('div'); tip.className = 'lab-rp-tip'; tip.hidden = true; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
    return tip;
  }
  function showTip(x, y, title, rows){
    var t = tipEl(); t.textContent = '';
    var h = document.createElement('div'); h.className = 'lab-rp-tip-h'; h.textContent = title; t.appendChild(h);
    rows.forEach(function(r){
      var d = document.createElement('div'); d.className = 'lab-rp-tip-r';
      if (r[0]) { var k = document.createElement('i'); k.className = r[0]; d.appendChild(k); }
      var v = document.createElement('b'); v.textContent = r[2]; d.appendChild(v);
      var l = document.createElement('span'); l.textContent = r[1]; d.appendChild(l); t.appendChild(d);
    });
    t.hidden = false;
    var w = t.offsetWidth, hh = t.offsetHeight;
    t.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 14)) + 'px';
    t.style.top = Math.max(8, Math.min(window.innerHeight - hh - 8, y + 14)) + 'px';
  }
  function hideTip(){ if (tip) tip.hidden = true; }
  function tipFor(el, ev){
    var pt = ev.clientX != null && ev.type !== 'focusin' ? [ev.clientX, ev.clientY] : (function(){ var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })();
    var c, i = +el.getAttribute('data-i');
    if (el.hasAttribute('data-tip') && !el.hasAttribute('data-chart') && !el.hasAttribute('data-hchart')) {
      var parts = el.getAttribute('data-tip').split('\n'); showTip(pt[0], pt[1], parts[0], parts.slice(1).map(function(t){ return ['', t, '']; }));
    } else if (el.hasAttribute('data-chart')) {
      c = CH[el.getAttribute('data-chart')]; if (!c) return;
      showTip(pt[0], pt[1], c.cats ? c.cats[i] : monLabel(c.months[i], true), c.series.map(function(s){ return [s.cls, s.name, c.fmt(s.vals[i] || 0)]; }).concat(c.extra ? c.extra[i] : []));
    } else if (el.hasAttribute('data-hchart')) {
      c = CH[el.getAttribute('data-hchart')]; if (!c) return;
      var it = c.items[i]; showTip(pt[0], pt[1], it.label, [[it.cls || 'lab-rp-s1', it.tipLabel || 'ค่า', it.text != null ? it.text : c.fmt(it.value)]].concat(it.extra || []));
    }
  }
  document.addEventListener('pointermove', function(ev){
    var el = ev.target.closest && ev.target.closest('.lab-rp-hit, .lab-rp-hb-row, [data-tip]');
    if (el && !$('lab-report').hidden) tipFor(el, ev); else hideTip();
  });
  document.addEventListener('focusin', function(ev){ var el = ev.target.closest && ev.target.closest('.lab-rp-hit, .lab-rp-hb-row, [data-tip]'); if (el) tipFor(el, ev); });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('scroll', hideTip, true);

  // ---------- คำนวณ ----------
  function calc(){
    var D0 = L.data(), LM = lotMap(), q = f(), vs = vSel(), D = {};
    // ตัวกรองสายพันธุ์ใช้กับทุกส่วนที่ผูกกับล็อต (ล็อต/การย้าย/ขวดเสีย/ส่งมอบ/ยอดยกมา) — การเตรียมอาหาร (media_preps) ไม่ผูกกับสายพันธุ์ จึงไม่ถูกกรอง
    Object.keys(D0).forEach(function(k){ D[k] = D0[k]; });
    function keepLot(id){ var l = LM[id]; return !vs.length || (l && vs.indexOf(l.variety_code) >= 0); }
    D.lots = (D0.lots || []).filter(function(l){ return !vs.length || vs.indexOf(l.variety_code) >= 0; });
    ['moves', 'losses', 'deliveries', 'closures', 'lab_lot_opening', 'prod_receipts'].forEach(function(k){ D[k] = (D0[k] || []).filter(function(r){ return keepLot(r.lot_id); }); });
    var LOTSX = L.lots().filter(function(x){ return keepLot(x.id); });
    var lots = D.lots.filter(function(l){ return ok(l.start_date); });
    var cohort = {}; lots.forEach(function(l){ cohort[l.lot_id] = 1; });
    // ขวดเสียขั้นที่ 1 ของล็อตในช่วง (ผูกกับล็อต ไม่ผูกวันที่เสีย)
    var loss1 = {};
    (D.losses || []).forEach(function(r){
      if (String(r.step) !== '1') return;
      var g = loss1[r.lot_id] = loss1[r.lot_id] || {all: 0, contam: 0};
      g.all += +r.bottles || 0; if (r.is_contamination) g.contam += +r.bottles || 0;
    });
    var s1 = lots.map(function(l){
      var start = +l.start_bottles || 0, g = loss1[l.lot_id] || {all: 0, contam: 0};
      return {lot: l, start: start, lost: Math.min(start, g.all), contam: g.contam, survive: Math.max(0, start - g.all), ym: l.start_date.slice(0, 7), code: l.variety_code};
    });
    var moves = (D.moves || []).filter(function(m){ return ok(m.moved_on); });
    var preps = (D.media_preps || []).filter(function(p){ return ok(p.prepared_on); });
    return {D: D, D0: D0, LM: LM, lots: lots, cohort: cohort, s1: s1, moves: moves, preps: preps, q: q, LOTS: LOTSX, vs: vs};
  }

  // สถานะล็อต (ตามที่ผู้ใช้กำหนด): ตายหมด / Initiation 1–4 / Multiplication 5–9 / Mother stock (10A หรือรอบ C1+) / ส่งมอบ — + เร่งราก 10B, ไม่ทราบขั้น, ปิดเหตุผลอื่น (แสดงเมื่อมี)
  var DIED = /^ไม่สำเร็จ - (ตาย|ปนเปื้อน)ทั้งหมด/;
  function lotStatus(x, sent){
    var c = x.closure;
    if (c) return DIED.test(c.result || '') ? 'died' : /ส่งมอบ/.test(c.result || '') ? 'delivered' : 'closed';
    if (x.live.length) {
      var h = {};
      x.live.forEach(function(p){
        if (p.step == null) h.unk = 1;
        else if (p.step === '10B') h.root = 1;
        else if (p.step === '10A' || cycleNum(p.cycle) >= 1) h.mother = 1;
        else if (['1', '2', '3', '4'].indexOf(p.step) >= 0) h.init = 1;
        else h.multi = 1;
      });
      return h.root ? 'root' : h.mother ? 'mother' : h.multi ? 'multi' : h.init ? 'init' : 'unk';
    }
    return sent > 0 ? 'delivered' : 'closed';
  }
  var ST = [['died', 'ตายหมด (All died)', 'lab-rp-bad'], ['init', 'Initiation (ขั้น 1–4)', 'lab-rp-s1'], ['multi', 'Multiplication (ขั้น 5–9)', 'lab-rp-s2'],
    ['mother', 'Mother stock (10A / รอบ C1 ขึ้นไป)', 'lab-rp-s3'], ['root', 'Rooting (ขั้น 10B)', 'lab-rp-s4'], ['unk', 'ไม่ทราบขั้น (ข้อมูลเดิม)', 'lab-rp-mute'],
    ['delivered', 'ส่งมอบ (ไป Production)', 'lab-rp-s5'], ['closed', 'ปิด Lot (เหตุผลอื่น/ไม่มีขวดเหลือ)', 'lab-rp-mute']];

  // ---------- โหมดย่อ (การ์ดบน Dashboard) / เต็ม (หน้ารายละเอียด) ----------
  // cp = true → กราฟขนาดเล็ก ไม่มี "ดูเป็นตาราง" ไม่มีโน้ต — ใช้โค้ดสร้างกราฟชุดเดียวกับหน้ารายละเอียด
  var cp = false;
  function nt(h){ return cp ? '' : note(h); }
  function tv(heads, rows){ return cp ? '' : asTable(heads, rows); }
  function P(t, c, b){ return {t: t, c: c, b: b}; }

  // ---------- ส่วนประกอบข้อมูล ----------
  function sentByLot(C){
    var m = {}; (C.D.deliveries || []).forEach(function(d){ if (d.status !== 'ตีกลับ') m[d.lot_id] = (m[d.lot_id] || 0) + (+d.sent_bottles || 0); });
    return m;
  }

  // ---------- Initiation (ขั้นที่ 1) ----------
  function s1Panels(C){
    var out = {};
    // ก่อนย้าย vs หลังย้าย ของแต่ละขั้น (ขั้น 1–4) — ขั้น = ขั้นที่ขวดถูกย้ายออก ; ก่อน = good_bottles, หลัง = new_bottles
    var steps = GROUPS.step1.steps, mv = C.moves.filter(function(m){ return steps.indexOf(String(m.from_step)) >= 0; });
    var unk = C.moves.filter(function(m){ return m.from_step == null; }).length;
    var G = steps.map(function(k){
      var g = mv.filter(function(m){ return String(m.from_step) === k; });
      return {k: k, times: g.length, b: sum(g, function(m){ return m.good_bottles; }), a: sum(g, function(m){ return m.new_bottles; })};
    });
    var cats = G.map(function(r){ return 'ขั้น ' + r.k; });
    var ex = G.map(function(r){ return [['', 'จำนวนครั้งที่ย้าย', n(r.times) + ' ครั้ง'], ['', 'อัตราเพิ่ม (หลัง ÷ ก่อน)', ratio(r.a, r.b)]]; });
    out.monthly = P('Initiation: ก่อนย้าย vs หลังย้าย แต่ละขั้น (ขั้นที่ 1–4)', 'ตามขั้นที่ย้ายออก · ' + scopeText(), mv.length ? keys([['lab-rp-s1', 'ก่อนย้าย'], ['lab-rp-s2', 'หลังย้าย']]) +
      colChart('c-s1', cats, [{name: 'ก่อนย้าย (ขวด)', cls: 'lab-rp-s1', vals: G.map(function(r){ return r.b; })}, {name: 'หลังย้าย (ขวด)', cls: 'lab-rp-s2', vals: G.map(function(r){ return r.a; })}],
        {cats: cats, extra: ex, minBar: cp ? 0 : 3, compact: cp, label: 'ขวดก่อนย้ายและหลังย้ายของแต่ละขั้น'}) +
      tv([['ขั้น'], ['ครั้ง', 1], ['ก่อนย้าย', 1], ['หลังย้าย', 1], ['อัตราเพิ่ม', 1]], G.map(function(r){
        return '<tr><td>' + esc(stepLbl(r.k)) + (L.stepName(r.k) ? ' <span class="lab-muted">' + esc(L.stepName(r.k)) + '</span>' : '') + '</td><td class="num">' + n(r.times) + '</td><td class="num">' + n(r.b) + '</td><td class="num">' + n(r.a) + '</td><td class="num">' + ratio(r.a, r.b) + '</td></tr>'; })) +
      nt('ขั้น = ขั้นที่ขวดถูกย้ายออก · ก่อนย้าย = ขวดที่นำมาย้าย · หลังย้าย = ขวดที่ได้ในขั้นปลายทาง · อัตราเพิ่ม = หลัง ÷ ก่อน (ชี้แท่งเพื่อดูจำนวนครั้งและอัตราเพิ่ม)' + (unk ? ' · ไม่รวมการย้ายที่ไม่ทราบขั้น ' + n(unk) + ' ครั้ง' : '')) : none());
    // สถานะล็อต
    var sb = sentByLot(C), cnt = {}; C.LOTS.forEach(function(x){ if (C.cohort[x.id]) { var k = lotStatus(x, sb[x.id] || 0); cnt[k] = (cnt[k] || 0) + 1; } });
    var items = ST.filter(function(s){ return cnt[s[0]] || ['died', 'init', 'multi', 'mother', 'delivered'].indexOf(s[0]) >= 0; })
      .map(function(s){ return {label: s[1], value: cnt[s[0]] || 0, cls: s[2], tipLabel: 'ล็อต'}; });
    var tot = C.lots.length, died = cnt.died || 0, contam = sum(C.s1, function(r){ return r.contam; });
    out.status = P('จำนวนล็อตตามสถานะ', n(tot) + ' ล็อต', tot ? hbars('h-st' + (cp ? 'd' : ''), items, {fmt: n}) +
      tv([['สถานะ'], ['ล็อต', 1], ['% ของทุกล็อต', 1]], items.map(function(x){ return '<tr><td>' + esc(x.label) + '</td><td class="num">' + n(x.value) + '</td><td class="num">' + pct(x.value, tot) + '</td></tr>'; })) +
      nt('สถานะดูจากตำแหน่งขวดปัจจุบัน — ถ้าล็อตอยู่หลายขั้นพร้อมกันนับตามขั้นที่ไกลที่สุด · ' + n(died) + ' จาก ' + n(tot) + ' ล็อต (' + pct(died, tot) + ') ตายหมด · ขวดปนเปื้อนในขั้นที่ 1 ' + n(contam) + ' ขวด') : none());
    // ตามสายพันธุ์
    var bv = groupBy(C.s1, function(r){ return r.code; });
    var vr = Object.keys(bv).map(function(k){
      var g = bv[k]; return {code: k, lots: g.length, start: sum(g, function(r){ return r.start; }), contam: sum(g, function(r){ return r.contam; }), surv: sum(g, function(r){ return r.survive; })};
    }).sort(function(x, y){ return y.start - x.start; });
    var shown = cp ? vr.slice(0, 5) : vr;
    out.variety = P('Initiation ตามสายพันธุ์', n(vr.length) + ' สายพันธุ์', vr.length ? table([['รหัส'], ['สายพันธุ์'], ['ล็อต', 1], ['ขวดที่เพาะ', 1], ['ปนเปื้อน', 1], ['รอด', 1], ['% รอด', 1]], shown.map(function(r){
      var low = r.start > 0 && r.surv / r.start < 0.4;
      return '<tr><td>' + esc(r.code) + '</td><td>' + esc(vname(r.code)) + '</td><td class="num">' + n(r.lots) + '</td><td class="num">' + n(r.start) + '</td><td class="num">' + n(r.contam) +
        '</td><td class="num">' + n(r.surv) + '</td><td class="num' + (low ? ' lab-rp-low' : '') + '">' + pct(r.surv, r.start) + '</td></tr>'; })) +
      (cp && vr.length > 5 ? note('แสดง 5 อันดับแรกจาก ' + n(vr.length) + ' สายพันธุ์') : nt('ตัวแดง = อัตรารอดต่ำกว่า 40%')) : none());
    return out;
  }

  // ---------- Transfer ----------
  function trPanels(C){
    var out = {}, mv = C.moves;
    var months = monthList(mv.map(function(m){ return m.moved_on; }));
    var by = groupBy(mv, function(m){ return m.moved_on.slice(0, 7); });
    var bf = months.map(function(m){ return sum(by[m] || [], function(r){ return r.good_bottles; }); }), af = months.map(function(m){ return sum(by[m] || [], function(r){ return r.new_bottles; }); });
    var times = months.map(function(m){ return (by[m] || []).length; });
    var rows = months.map(function(m, i){ return '<tr><td>' + esc(monLabel(m, true)) + '</td><td class="num">' + n(times[i]) + '</td><td class="num">' + n(bf[i]) + '</td><td class="num">' + n(af[i]) + '</td><td class="num">' + ratio(af[i], bf[i]) + '</td></tr>'; });
    var tb = sum(mv, function(m){ return m.good_bottles; }), ta = sum(mv, function(m){ return m.new_bottles; });
    out.monthly = P('Transfer รายเดือน', 'ตามวันที่ย้าย · ' + scopeText(), mv.length ? keys([['lab-rp-s1', 'ก่อนย้าย'], ['lab-rp-s2', 'หลังย้าย']]) +
      colChart('c-tr', months, [{name: 'ก่อนย้าย (ขวด)', cls: 'lab-rp-s1', vals: bf}, {name: 'หลังย้าย (ขวด)', cls: 'lab-rp-s2', vals: af}], {label: 'ขวดก่อนและหลังย้ายรายเดือน', compact: cp}) +
      tv([['เดือน'], ['ครั้ง', 1], ['ก่อนย้าย', 1], ['หลังย้าย', 1], ['อัตราเพิ่ม', 1]], rows) +
      (cp ? note('อัตราเพิ่มรวม ' + ratio(ta, tb) + ' · ' + n(mv.length) + ' ครั้ง') : note('อัตราเพิ่มรวม = ขวดหลังย้าย ÷ ขวดก่อนย้าย = ' + n(ta) + ' ÷ ' + n(tb) + ' = ' + ratio(ta, tb) + ' · นับเฉพาะแถวที่มีทั้งสองค่า')) : none());
    var up = mv.filter(function(m){ return +m.new_bottles > +m.good_bottles; }).length, eq = mv.filter(function(m){ return +m.new_bottles === +m.good_bottles; }).length, dn = mv.length - up - eq;
    var its = [{label: 'ขวดเพิ่ม (หลัง > ก่อน)', value: up, cls: 'lab-rp-s2', tipLabel: 'ครั้ง'}, {label: 'เท่าเดิม', value: eq, cls: 'lab-rp-s1', tipLabel: 'ครั้ง'}, {label: 'ขวดลด (หลัง < ก่อน)', value: dn, cls: 'lab-rp-bad', tipLabel: 'ครั้ง'}];
    out.result = P('จำนวนครั้งตามผลการย้าย', n(mv.length) + ' ครั้ง', mv.length ? hbars('h-tr', its, {fmt: n}) : none());
    var losses = (C.D.losses || []).filter(function(r){ return ok(r.lost_on) && r.is_contamination; });
    var bv = groupBy(mv, function(m){ return vcode(m.lot_id); }), cv = groupBy(losses, function(r){ return vcode(r.lot_id); });
    var vr = Object.keys(bv).map(function(k){
      var g = bv[k], b = sum(g, function(r){ return r.good_bottles; }), a = sum(g, function(r){ return r.new_bottles; });
      return {code: k, times: g.length, b: b, a: a, contam: sum(cv[k] || [], function(r){ return r.bottles; }), rate: b > 0 ? a / b : 0, last: g.map(function(r){ return r.moved_on; }).sort().pop()};
    }).sort(function(x, y){ return y.b - x.b; });
    var maxRate = Math.max(2, Math.ceil(Math.max.apply(null, vr.map(function(r){ return r.rate; }).concat([0])) * 2) / 2);
    var vshown = cp ? vr.slice(0, 6) : vr;
    out.variety = P('Transfer ตามสายพันธุ์ (อัตราเพิ่ม)', n(vr.length) + ' สายพันธุ์', vr.length ?
      hbars('h-trv' + (cp ? 'd' : ''), vshown.slice().sort(function(x, y){ return y.rate - x.rate; }).map(function(r){ return {label: vname(r.code), value: r.rate, text: ratio(r.a, r.b), cls: r.rate < 1 ? 'lab-rp-bad' : 'lab-rp-s2', tipLabel: 'อัตราเพิ่ม', extra: [['', 'ก่อน → หลัง', n(r.b) + ' → ' + n(r.a)]]}; }), {max: maxRate, ref: 1, fmt: function(v){ return ratio(v, 1); }}) +
      note('เส้นประ = 1× (ไม่เพิ่ม/ไม่ลด) · แท่งสีแดง = ขวดลด (&lt; 1×)' + (cp && vr.length > 6 ? ' · แสดง 6 อันดับแรกจาก ' + n(vr.length) + ' สายพันธุ์' : '')) +
      (cp ? '' : table([['สายพันธุ์'], ['ครั้ง', 1], ['ก่อนย้าย', 1], ['หลังย้าย', 1], ['ปนเปื้อน', 1], ['อัตราเพิ่ม', 1], ['ย้ายล่าสุด', 1]], vr.map(function(r){
        return '<tr><td>' + esc(vname(r.code)) + '</td><td class="num">' + n(r.times) + '</td><td class="num">' + n(r.b) + '</td><td class="num">' + n(r.a) + '</td><td class="num">' + n(r.contam) +
          '</td><td class="num' + (r.rate < 1 && r.b ? ' lab-rp-low' : '') + '">' + ratio(r.a, r.b) + '</td><td class="num">' + dmy(r.last) + '</td></tr>'; })) +
        note('ปนเปื้อน = ขวดเสียที่ระบุว่าปนเปื้อนในช่วงที่เลือก (ทุกขั้น)')) : none());
    return out;
  }

  // ---------- Medium ----------
  var PH = [['Initiation', 'lab-rp-s1'], ['Multiplication', 'lab-rp-s2'], ['Callus', 'lab-rp-s3'], ['Rooting', 'lab-rp-s4'], ['', 'lab-rp-mute']];
  function mdPanels(C){
    var out = {}, media = {}; (C.D.media || []).forEach(function(m){ media[m.name] = m; });
    function phase(p){ var m = media[p.medium]; return m && m.phase ? m.phase : ''; }
    var months = monthList(C.preps.map(function(p){ return p.prepared_on; }));
    var by = groupBy(C.preps, function(p){ return p.prepared_on.slice(0, 7); });
    var used = PH.filter(function(x){ return C.preps.some(function(p){ return phase(p) === x[0]; }); });
    var series = used.map(function(x){ return {name: x[0] || 'ไม่ระบุ phase', cls: x[1], vals: months.map(function(m){ return sum((by[m] || []).filter(function(p){ return phase(p) === x[0]; }), function(p){ return p.volume_l; }); })}; });
    var rows = months.map(function(m, i){ return '<tr><td>' + esc(monLabel(m, true)) + '</td>' + series.map(function(s){ return '<td class="num">' + dec(s.vals[i]) + '</td>'; }).join('') + '<td class="num">' + dec(sum(series, function(s){ return s.vals[i]; })) + '</td></tr>'; });
    var tot = sum(C.preps, function(p){ return p.volume_l; });
    var its = used.map(function(x){ return {label: x[0] || 'ไม่ระบุ phase', value: sum(C.preps.filter(function(p){ return phase(p) === x[0]; }), function(p){ return p.volume_l; }), cls: x[1], fmt: dec, tipLabel: 'ลิตร'}; });
    var im = its.filter(function(x){ return x.label === 'Initiation' || x.label === 'Multiplication'; });
    out.monthly = P('การเตรียม Medium รายเดือน (ลิตร)', 'ตามวันที่เตรียม · ' + scopeText(), C.preps.length ? keys(series.map(function(s){ return [s.cls, s.name]; })) +
      colChart('c-md', months, series, {stacked: true, fmt: dec, label: 'ปริมาณอาหารที่เตรียมรายเดือนแยกตาม phase', compact: cp}) +
      tv([['เดือน']].concat(series.map(function(s){ return [s.name, 1]; })).concat([['รวม', 1]]), rows) +
      (cp ? note('รวม ' + dec(tot) + ' ลิตร · Initiation + Multiplication = ' + pct(sum(im, function(x){ return x.value; }), tot)) : '') : none());
    out.phase = P('ปริมาณตาม phase', dec(tot) + ' ลิตร', C.preps.length ? hbars('h-md', its, {fmt: function(v){ return dec(v) + ' ล.'; }}) +
      note('Initiation + Multiplication = ' + pct(sum(im, function(x){ return x.value; }), tot) + ' ของปริมาณทั้งหมด') : none());
    var bm = groupBy(C.preps, function(p){ return p.medium || '?'; });
    var rowsM = Object.keys(bm).map(function(k){
      var g = bm[k], phs = g.filter(function(p){ return p.ph != null; });
      return {code: k, times: g.length, vol: sum(g, function(p){ return p.volume_l; }), ph: phs.length ? sum(phs, function(p){ return p.ph; }) / phs.length : null, last: g.map(function(p){ return p.prepared_on; }).sort().pop()};
    }).sort(function(x, y){ return y.times - x.times || y.vol - x.vol; });
    var lim = cp ? 5 : 12, top = rowsM.slice(0, lim), rest = rowsM.slice(lim);
    function mrow(r){ return '<tr><td>' + mlink(r.code) + '</td><td class="num">' + n(r.times) + '</td><td class="num">' + dec(r.vol) + '</td><td class="num">' + (r.ph == null ? '—' : (Math.round(r.ph * 100) / 100)) + '</td><td class="num">' + dmy(r.last) + '</td></tr>'; }
    var restRow = rest.length ? '<tr class="lab-var-total"><td>อื่นๆ (' + n(rest.length) + ' สูตร)</td><td class="num">' + n(sum(rest, function(r){ return r.times; })) + '</td><td class="num">' + dec(sum(rest, function(r){ return r.vol; })) +
      '</td><td class="num">—</td><td class="num">' + dmy(rest.map(function(r){ return r.last; }).sort().pop()) + '</td></tr>' : '';
    out.top = P('สูตรอาหารที่ใช้มากที่สุด', n(rowsM.length) + ' สูตร', rowsM.length ? table([['รหัสสูตร'], ['ครั้งที่เตรียม', 1], ['ปริมาณรวม (ลิตร)', 1], ['pH เฉลี่ย', 1], ['เตรียมล่าสุด', 1]], top.map(mrow).concat([restRow])) +
      nt('แสดงเฉพาะรหัสสูตร — กดรหัสเพื่อดูสูตร (สูตรอาหารเป็นความลับ ผู้ที่มีสิทธิ์เท่านั้นเห็นส่วนผสม)') : none());
    return out;
  }

  // ---------- Rooting (ขั้น 10B) ----------
  function rtPanels(C){
    var D = C.D, out = {}, ins = [];
    // เข้าเร่งราก = การย้ายเข้าขั้น 10B + ยอดยกมาที่อยู่ขั้น 10B (ตามวันที่ย้าย/วันที่เข้าขั้น)
    (D.moves || []).forEach(function(m){ if (m.to_step === '10B' && ok(m.moved_on)) ins.push({lot: m.lot_id, on: m.moved_on, b: +m.new_bottles || 0, medium: m.medium}); });
    (D.lab_lot_opening || []).forEach(function(o){ if (o.step === '10B' && ok(o.since)) ins.push({lot: o.lot_id, on: o.since, b: +o.bottles || 0, medium: o.medium}); });
    var losses = (D.losses || []).filter(function(r){ return String(r.step) === '10B' && ok(r.lost_on); });
    var lost = sum(losses, function(r){ return r.bottles; }), contam = sum(losses.filter(function(r){ return r.is_contamination; }), function(r){ return r.bottles; }), inB = sum(ins, function(r){ return r.b; });
    var surv = Math.max(0, inB - lost);
    var del = (D.deliveries || []).filter(function(d){ return d.from_step === '10B' && d.status !== 'ตีกลับ' && ok(d.sent_on); });
    var t = L.tile;
    out.tiles = '<div class="stat-tiles rr-sum-tiles lab-sum-tiles lab-rp-tiles">' +
      t('ขวดเร่งราก', n(inB) + ' ขวด', n(ins.length) + ' รายการ · ' + esc(scopeText())) +
      t('ขวดที่รอด', n(surv) + ' ขวด', inB ? pct(surv, inB) + ' ของขวดเข้าเร่งราก' : 'ยังไม่มีข้อมูล') +
      t('ปนเปื้อน', n(contam) + ' ขวด', inB ? pct(contam, inB) + ' ของขวดเข้าเร่งราก' : 'ยังไม่มีข้อมูล', contam ? 'is-fail' : 'is-plain') +
      t('ส่งมอบแล้ว', n(sum(del, function(d){ return d.sent_bottles; })) + ' ขวด', n(del.length) + ' ใบส่งมอบ') + '</div>';
    var months = monthList(ins.map(function(r){ return r.on; })), by = groupBy(ins, function(r){ return r.on.slice(0, 7); });
    var lby = groupBy(losses, function(r){ return r.lost_on.slice(0, 7); });
    var a = months.map(function(m){ return sum(by[m] || [], function(r){ return r.b; }); }), b = months.map(function(m, i){ return Math.max(0, a[i] - sum(lby[m] || [], function(r){ return r.bottles; })); });
    out.monthly = P('Rooting: เข้า vs รอด รายเดือน (ขั้น 10B)', scopeText(), ins.length ? keys([['lab-rp-s1', 'เข้าเร่งราก'], ['lab-rp-s2', 'รอด']]) +
      colChart('c-rt', months, [{name: 'เข้าเร่งราก (ขวด)', cls: 'lab-rp-s1', vals: a}, {name: 'รอด (ขวด)', cls: 'lab-rp-s2', vals: b}], {label: 'ขวดเข้าเร่งรากและขวดที่รอดรายเดือน', compact: cp}) +
      tv([['เดือน'], ['เข้าเร่งราก', 1], ['รอด', 1]], months.map(function(m, i){ return '<tr><td>' + esc(monLabel(m, true)) + '</td><td class="num">' + n(a[i]) + '</td><td class="num">' + n(b[i]) + '</td></tr>'; })) +
      (cp ? note('รอด ' + n(surv) + ' จาก ' + n(inB) + ' ขวด (' + pct(surv, inB) + ') · ปนเปื้อน ' + n(contam) + ' ขวด') : note('รอด = ขวดเข้าเร่งราก − ขวดเสียทุกสาเหตุที่ขั้น 10B (ระบบยังไม่เก็บจำนวนต้นกล้าที่ได้ จึงไม่แสดง)')) : none());
    var lastMed = {}; ins.slice().sort(function(x, y){ return x.on < y.on ? -1 : 1; }).forEach(function(r){ if (r.medium) lastMed[r.lot] = r.medium; });
    function agg(keyIn, keyLoss){
      var g = {};
      ins.forEach(function(r){ var k = keyIn(r); (g[k] = g[k] || {k: k, inB: 0, lost: 0, contam: 0}).inB += r.b; });
      losses.forEach(function(r){ var k = keyLoss(r); if (!g[k]) return; g[k].lost += +r.bottles || 0; if (r.is_contamination) g[k].contam += +r.bottles || 0; });
      return Object.keys(g).map(function(k){ return g[k]; }).sort(function(x, y){ return y.inB - x.inB; });
    }
    function rowsOf(list, label){
      return list.map(function(r){
        var s = Math.max(0, r.inB - r.lost);
        return '<tr><td>' + label(r.k) + '</td><td class="num">' + n(r.inB) + '</td><td class="num">' + n(s) + '</td><td class="num">' + n(r.contam) + '</td><td class="num' + (r.inB && r.contam / r.inB >= 0.1 ? ' lab-rp-low' : '') + '">' + pct(r.contam, r.inB) + '</td></tr>'; });
    }
    var bv = agg(function(r){ return vcode(r.lot); }, function(r){ return vcode(r.lot_id); });
    var heads = function(first){ return [[first], ['ขวดเข้าเร่งราก', 1], ['รอด', 1], ['ปนเปื้อน', 1], ['ปนเปื้อน %', 1]]; };
    out.variety = P('Rooting ตามสายพันธุ์', n(bv.length) + ' สายพันธุ์', bv.length ? hbars('h-rtv', bv.map(function(r){ return {label: vname(r.k), value: Math.max(0, r.inB - r.lost), cls: 'lab-rp-s2', tipLabel: 'ขวดที่รอด', extra: [['', 'เข้าเร่งราก', n(r.inB)]]}; }), {fmt: n}) +
      table(heads('สายพันธุ์'), rowsOf(bv, function(k){ return esc(vname(k)); })) : none());
    var bm = agg(function(r){ return r.medium || '?'; }, function(r){ return lastMed[r.lot_id] || '?'; });
    out.medium = P('Rooting ตามรหัสสูตรอาหาร', n(bm.length) + ' สูตร', bm.length ? table(heads('รหัสสูตร'), rowsOf(bm, function(k){ return k === '?' ? '<span class="lab-muted">ไม่ระบุสูตร</span>' : mlink(k); })) +
      note('ขวดเสียที่ 10B ผูกกับสูตรล่าสุดที่ล็อตนั้นเข้าเร่งราก') : none());
    return out;
  }

  // ---------- แยกรายขั้น (Initiation 1–4 / Multiplication 5–9) ----------
  var GROUPS = {
    step1: {title: 'Initiation — ขั้นที่ 1–4', steps: ['1', '2', '3', '4']},
    transfer: {title: 'Multiplication — ขั้นที่ 5–9', steps: ['5', '6', '7', '8', '9']}
  };
  // เหตุการณ์ "ขวดเข้า" ของทุกขั้นในช่วงที่เลือก: ขั้น 1 = ขวดที่เพาะของล็อตที่เริ่มในช่วง · ขั้นอื่น = ขวดใหม่จากการย้ายเข้า + ยอดยกมาที่เข้าขั้นนั้นในช่วง
  function entries(C){
    var out = C.s1.map(function(r){ return {lot: r.lot.lot_id, step: '1', b: r.start, on: r.lot.start_date}; });
    C.moves.forEach(function(m){ if (m.to_step != null && String(m.to_step) !== '1') out.push({lot: m.lot_id, step: String(m.to_step), b: +m.new_bottles || 0, on: m.moved_on}); });
    (C.D.lab_lot_opening || []).forEach(function(o){ if (o.step != null && String(o.step) !== '1' && ok(o.since)) out.push({lot: o.lot_id, step: String(o.step), b: +o.bottles || 0, on: o.since}); });
    return out;
  }
  function stepStats(C, steps){
    var st = {}, list = [];
    steps.forEach(function(s){ st[s] = {s: s, inn: 0, out: 0, lost: 0, contam: 0, now: 0, lots: {}}; list.push(st[s]); });
    entries(C).forEach(function(e){ if (st[e.step]) st[e.step].inn += e.b; });
    C.moves.forEach(function(m){ var k = m.from_step == null ? '' : String(m.from_step); if (st[k]) st[k].out += +m.good_bottles || 0; });
    (C.D.losses || []).forEach(function(r){
      var k = r.step == null ? '' : String(r.step); if (!st[k] || !ok(r.lost_on)) return;
      st[k].lost += +r.bottles || 0; if (r.is_contamination) st[k].contam += +r.bottles || 0;
    });
    C.LOTS.forEach(function(x){ if (x.closure) return; x.live.forEach(function(p){ var k = p.step == null ? '' : String(p.step); if (st[k]) { st[k].now += p.bottles; st[k].lots[x.id] = 1; } }); });
    return list;
  }
  // ขั้นของกลุ่ม: Multiplication เพิ่ม 10A (Mother stock) เมื่อมีข้อมูล
  function stepsFor(C, key){
    var steps = GROUPS[key].steps.slice();
    if (key === 'transfer') { var m = stepStats(C, ['10A'])[0]; if (m.inn || m.out || m.lost || m.now) steps.push('10A'); }
    return steps;
  }
  function stepLbl(s){ return s === '10A' ? '10A Mother stock' : 'ขั้นที่ ' + s; }
  function rangeText(steps){ return steps[0] + '–' + steps[steps.length - 1]; }

  function stepPanel(C, key){
    var steps = stepsFor(C, key), S = stepStats(C, steps);
    var cats = S.map(function(r){ return 'ขั้น ' + r.s; });
    var any = S.some(function(r){ return r.inn || r.out || r.lost || r.now; });
    var rows = S.map(function(r){
      var low = r.inn > 0 && r.lost / r.inn >= 0.1;
      return '<tr><td><b>' + esc(stepLbl(r.s)) + '</b>' + (L.stepName(r.s) ? ' <span class="lab-muted">' + esc(L.stepName(r.s)) + '</span>' : '') + '</td><td class="num">' + n(r.inn) + '</td><td class="num">' + n(r.out) + '</td><td class="num">' + n(r.lost) +
        '</td><td class="num">' + n(r.contam) + '</td><td class="num' + (low ? ' lab-rp-low' : '') + '">' + pct(r.lost, r.inn) + '</td><td class="num">' + n(r.now) + ' <span class="lab-muted">(' + n(Object.keys(r.lots).length) + ' ล็อต)</span></td></tr>'; });
    var ex = S.map(function(r){ return [['', '% ขวดเสีย (เสีย ÷ เข้า)', pct(r.lost, r.inn)], ['', 'ปนเปื้อน', n(r.contam) + ' ขวด'], ['', 'นำไปย้าย', n(r.out) + ' ขวด'], ['', 'คงเหลือตอนนี้', n(r.now) + ' ขวด']]; });
    return P('แยกตามขั้น — ' + rangeText(steps), scopeText(), any ?
      keys([['lab-rp-s1', 'ขวดเข้า'], ['lab-rp-bad', 'ขวดเสีย']]) +
      colChart('c-st-' + key, cats, [{name: 'ขวดเข้า (ขวด)', cls: 'lab-rp-s1', vals: S.map(function(r){ return r.inn; })}, {name: 'ขวดเสีย (ขวด)', cls: 'lab-rp-bad', vals: S.map(function(r){ return r.lost; })}],
        {cats: cats, extra: ex, minBar: 3, label: 'ขวดเข้าและขวดเสียของแต่ละขั้น'}) +
      table([['ขั้น'], ['ขวดเข้า', 1], ['นำไปย้าย', 1], ['ขวดเสีย', 1], ['ปนเปื้อน', 1], ['% เสีย', 1], ['คงเหลือตอนนี้', 1]], rows) +
      note('ขวดเข้า/นำไปย้าย/ขวดเสีย นับตามวันที่เกิดเหตุการณ์ในช่วงที่เลือก (ขั้นที่ 1: ขวดเข้า = ขวดที่เพาะของล็อตที่เริ่มในช่วงนั้น) · % เสีย = ขวดเสีย ÷ ขวดเข้า (ชี้แท่งในกราฟเพื่อดู %) · ตัวแดง = เสียตั้งแต่ 10% · แท่งขวดเสียที่น้อยมากแสดงความสูงขั้นต่ำเพื่อให้มองเห็น · คงเหลือตอนนี้ไม่ขึ้นกับตัวกรอง') : none());
  }

  // ---------- การ์ดสรุป 6 ใบ ----------
  function tilesHtml(C){
    var start = sum(C.s1, function(r){ return r.start; }), lost = sum(C.s1, function(r){ return r.lost; }), surv = start - lost;
    var died = 0, sb = sentByLot(C);
    C.LOTS.forEach(function(x){ if (C.cohort[x.id] && lotStatus(x, sb[x.id] || 0) === 'died') died++; });
    var before = sum(C.moves, function(m){ return m.good_bottles; }), after = sum(C.moves, function(m){ return m.new_bottles; });
    var vol = sum(C.preps, function(p){ return p.volume_l; });
    var t = L.tile;
    return '<div class="stat-tiles rr-sum-tiles lab-rp-tiles">' +
      t('เริ่มเพาะเลี้ยง', n(start) + ' ขวด', n(C.lots.length) + ' ล็อตในขั้นที่ 1 · ' + esc(scopeText())) +
      t('อัตรารอด ขั้นที่ 1', pct(surv, start), start ? 'รอด ' + n(surv) + ' ขวด จาก ' + n(start) : 'ยังไม่มีล็อตในช่วงที่เลือก', start && surv / start < 0.4 ? 'is-fail' : 'is-plain') +
      t('ล็อตที่ตายหมด', n(died) + ' ล็อต', C.lots.length ? pct(died, C.lots.length) + ' ของทุกล็อต (' + n(C.lots.length) + ' ล็อต)' : 'ยังไม่มีล็อตในช่วงที่เลือก', died ? 'is-fail' : 'is-plain') +
      t('ย้ายขวด', n(C.moves.length) + ' ครั้ง', 'นับตามวันที่ย้าย · ' + esc(scopeText())) +
      t('ขวดหลังย้าย', n(after) + ' ขวด', 'จากก่อนย้าย ' + n(before) + ' ขวด') +
      t('ปริมาณอาหารที่เตรียม', dec(vol) + ' ลิตร', n(C.preps.length) + ' รายการ') + '</div>';
  }

  // ---------- เส้นทางขั้นตอน (ภาพรวมปัจจุบัน ไม่ขึ้นกับตัวกรอง) ----------
  // Initiation 1–4 · Multiplication 5–9 · Rooting 10B (LAB ดูแล) → Hardening 11–13 · Nursery 14–15 (Production ดูแล)
  function stripHtml(C){
    var g = {init: {b: 0, l: {}}, multi: {b: 0, l: {}}, mother: {b: 0, l: {}}, root: {b: 0, l: {}}, unk: {b: 0, l: {}}};
    C.LOTS.forEach(function(x){
      if (x.closure) return;
      x.live.forEach(function(p){
        var k = p.step == null ? 'unk' : p.step === '10B' ? 'root' : p.step === '10A' ? 'mother' : ['1', '2', '3', '4'].indexOf(p.step) >= 0 ? 'init' : 'multi';
        g[k].b += p.bottles; g[k].l[x.id] = 1;
      });
    });
    var sentRows = (C.D.deliveries || []).filter(function(d){ return d.status !== 'ตีกลับ'; });
    var sent = sum(sentRows, function(d){ return d.sent_bottles; });
    function lotsOf(k){ return Object.keys(g[k].l).length; }
    function card(cls, name, steps, big, sub, href, extra){
      var inner = '<span class="lab-rp-stage-name">' + esc(name) + '</span><span class="lab-rp-stage-steps">' + esc(steps) + '</span><b class="lab-rp-stage-num">' + big + '</b><span class="lab-rp-stage-sub">' + sub + '</span>' + (extra || '');
      return href ? '<a class="lab-rp-stage ' + cls + '" href="' + href + '">' + inner + '</a>' : '<div class="lab-rp-stage ' + cls + '">' + inner + '</div>';
    }
    var motherChip = g.mother.b ? '<span class="lab-rp-stage-chip"><i class="lab-rp-s3"></i>Mother stock (10A) ' + n(g.mother.b) + ' ขวด</span>' : '';
    var h = '<section class="lab-rp-strip-wrap"><div class="lab-rp-strip">' +
      card('is-s1', 'Initiation', 'ขั้นที่ 1–4', n(g.init.b) + ' ขวด', n(lotsOf('init')) + ' ล็อต', '#report/step1') +
      '<span class="lab-rp-arrow" aria-hidden="true">›</span>' +
      card('is-s2', 'Multiplication', 'ขั้นที่ 5–9', n(g.multi.b) + ' ขวด', n(lotsOf('multi')) + ' ล็อต', '#report/transfer', motherChip) +
      '<span class="lab-rp-arrow" aria-hidden="true">›</span>' +
      card('is-s4', 'Rooting', 'ขั้นที่ 10B', n(g.root.b) + ' ขวด', n(lotsOf('root')) + ' ล็อต', '#report/rooting') +
      '<span class="lab-rp-arrow" aria-hidden="true">›</span>' +
      card('is-s5', 'ส่งมอบ', 'ไป Production', n(sent) + ' ขวด', n(sentRows.length) + ' ใบส่งมอบ (สะสม)', '#deliveries') +
      '</div><p class="lab-rp-strip-note">จำนวนขวดในแต่ละขั้น ณ ตอนนี้ และยอดส่งมอบสะสม (ไม่ขึ้นกับตัวกรองเดือน/ปี)' +
      (g.unk.b ? ' · ไม่ทราบขั้น ' + n(g.unk.b) + ' ขวด (ข้อมูลเดิม)' : '') +
      '</p></section>';
    return h;
  }

  // ---------- Dashboard ----------
  function linkHead(p, href){ return '<section class="rr-panel lab-rp-card"><div class="rr-panel-head"><div class="lab-head-title"><h2 class="rr-panel-title">' + esc(p.t) + '</h2>' +
    (p.c ? '<span class="rr-panel-chip">' + esc(p.c) + '</span>' : '') + '</div><a class="lab-rp-more" href="' + href + '">ดูรายละเอียด <span aria-hidden="true">›</span></a></div><div class="rr-panel-body lab-rp-body">' + p.b + '</div></section>'; }
  function dashboard(C){
    cp = true;
    var s1 = s1Panels(C), tr = trPanels(C), md = mdPanels(C), rt = rtPanels(C);
    cp = false;
    return stripHtml(C) + tilesHtml(C) + (MODS.overview ? MODS.overview.html(C) : '') + '<div class="lab-rp-cards">' +
      linkHead(s1.monthly, '#report/step1') + linkHead(s1.status, '#report/step1') +
      linkHead(tr.monthly, '#report/transfer') + linkHead(tr.variety, '#report/transfer') +
      linkHead(rt.monthly, '#report/rooting') + linkHead(md.monthly, '#report/medium') +
      linkHead(md.top, '#report/medium') + linkHead(s1.variety, '#report/step1') + '</div>' +
      note('ตัวเลขทั้งหมดคำนวณจากข้อมูลที่บันทึกในระบบ · ข้อมูลช่วงก่อนเริ่มใช้ระบบกรอกนี้ (ก่อน 9 ต.ค. 2026) มาจากยอดยกมาและข้อมูลเดิมที่นำเข้า อาจไม่ครบทุกรายการ · ไม่แสดงจำนวนกล้า (ต้น) เพราะระบบยังไม่ได้เก็บข้อมูลนี้');
  }

  // ---------- หน้ารายละเอียด (กดจากการ์ดบน Dashboard) ----------
  var DET = {
    step1: [GROUPS.step1.title, function(C){ var p = s1Panels(C); return [stepPanel(C, 'step1'), p.monthly, p.variety]; }],
    transfer: [GROUPS.transfer.title, function(C){ var p = trPanels(C); return [stepPanel(C, 'transfer'), p.monthly, p.result, p.variety]; }],
    medium: ['การเตรียม Medium', function(C){ var p = mdPanels(C); return [p.monthly, p.phase, p.top]; }],
    rooting: ['Rooting — ขั้นที่ 10B', function(C){ var p = rtPanels(C); return [p.tiles, p.monthly, p.variety, p.medium]; }]
  };
  function detail(C, sub){
    var d = DET[sub];
    return '<a class="adm-link lab-back" href="#report"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13 8H3.5M7.5 4L3.5 8l4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>กลับภาพรวม</a>' +
      '<h2 class="lab-rp-dtitle">' + esc(d[0]) + '</h2>' +
      d[1](C).map(function(x){ return typeof x === 'string' ? x : panel(x.t, x.c, x.b); }).join('');
  }

  // ---------- ตัวกรอง/วาด ----------
  var TABN = {plan: 'ระยะเวลาและแผน', loss: 'สูญเสียและปนเปื้อน', recipe: 'สูตรอาหาร × สายพันธุ์'};   // แท็บอื่นนอกจาก "ภาพรวม" (key = ส่วนของ hash: #report/<key>)
  function fillFilters(){
    var D = L.data(), years = {}, keepY = $('rp-year').value, keepM = $('rp-month').value;
    [].concat((D.lots || []).map(function(r){ return r.start_date; }), (D.moves || []).map(function(r){ return r.moved_on; }), (D.media_preps || []).map(function(r){ return r.prepared_on; }),
      (D.deliveries || []).map(function(r){ return r.sent_on; })).forEach(function(d){ if (d) years[d.slice(0, 4)] = 1; });
    $('rp-year').innerHTML = L.opt('', 'ปี: ทั้งหมด') + Object.keys(years).sort().reverse().map(function(y){ return L.opt(y, 'ปี: ' + y, y === keepY); }).join('');
    $('rp-month').innerHTML = L.opt('', 'เดือน: ทั้งหมด') + MON.map(function(m, i){ var v = (i < 9 ? '0' : '') + (i + 1); return L.opt(v, 'เดือน: ' + m, v === keepM); }).join('');
    // สายพันธุ์: จำนวนขวดที่เพาะ (Σ start_bottles) ข้างชื่อ เรียงมาก → น้อย
    var q = {}; (D.lots || []).forEach(function(l){ q[l.variety_code] = (q[l.variety_code] || 0) + (+l.start_bottles || 0); });
    VF.set(Object.keys(q).sort(function(a, b){ return q[b] - q[a] || a.localeCompare(b); }).map(function(c){ return {v: c, label: vname(c), q: n(q[c])}; }));
  }
  // เวลาอัปเดตล่าสุด = เวลาบันทึกล่าสุดจริงในฐานข้อมูล (created_at) ไม่ใช่เวลาที่เปิดหน้า
  function asOfText(){
    var D = L.data(), best = '', bestDay = '';
    ['lots', 'moves', 'losses', 'deliveries', 'closures', 'media_preps', 'prod_receipts'].forEach(function(t){ (D[t] || []).forEach(function(r){ if (r.created_at && String(r.created_at) > best) best = String(r.created_at); }); });
    [['lots', 'start_date'], ['moves', 'moved_on'], ['losses', 'lost_on'], ['deliveries', 'sent_on'], ['media_preps', 'prepared_on']].forEach(function(p){ (D[p[0]] || []).forEach(function(r){ if (r[p[1]] && r[p[1]] > bestDay) bestDay = r[p[1]]; }); });
    if (best) {
      var d = new Date(best);
      if (!isNaN(d)) {
        var o = {}; new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Bangkok', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false}).formatToParts(d).forEach(function(x){ o[x.type] = x.value; });
        return 'ข้อมูลอัปเดตล่าสุด: ' + (+o.day) + ' ' + MON[+o.month - 1] + ' ' + o.year + ' ' + o.hour + ':' + o.minute + ' น. (เวลาที่บันทึกล่าสุดในฐานข้อมูล)';
      }
    }
    return bestDay ? 'ข้อมูลล่าสุดถึงวันที่ ' + dmy(bestDay) + ' (ข้อมูลเดิมไม่มีเวลาบันทึก)' : 'ยังไม่มีข้อมูล';
  }
  function parseRoute(s){
    var p = String(s || '').split('/').map(function(x){ try { return decodeURIComponent(x); } catch (e) { return x; } }).filter(function(x, i){ return x !== '' || i > 0; });
    if (p[0] && DET[p[0]]) return {tab: '', detail: p[0], rest: []};
    if (p[0] && (TABN[p[0]] || MODS[p[0]])) return {tab: p[0], detail: null, rest: p.slice(1)};
    return {tab: '', detail: null, rest: []};
  }
  function routeKey(R){ return R.detail ? R.detail : R.tab + (R.rest.length ? '/' + R.rest.join('/') : ''); }
  function parentHash(R){ return R.detail ? '#report' : R.rest.length ? '#report/' + R.tab : '#report'; }
  function tabsHtml(R){
    return [['', 'ภาพรวม']].concat(Object.keys(TABN).filter(function(k){ return MODS[k]; }).map(function(k){ return [k, TABN[k]]; })).map(function(t){
      return '<button type="button" class="mini-tab" role="tab" data-tab="' + t[0] + '" aria-selected="' + (t[0] === R.tab) + '">' + esc(t[1]) + '</button>'; }).join('');
  }
  function render(){
    var D = L.data(); if (!D || !VF) return;
    CH = {}; hideTip(); cp = false;
    var R = parseRoute(sub), C = calc(), deep = !!R.detail || R.rest.length > 0, body;
    $('rp-tabs').hidden = deep; $('rp-tabs').innerHTML = deep ? '' : tabsHtml(R);
    if (R.detail) body = detail(C, R.detail);
    else if (R.tab && MODS[R.tab]) body = MODS[R.tab].html(C, R.rest);
    else body = dashboard(C);
    if (body == null) { location.hash = '#report' + (R.tab ? '/' + R.tab : ''); return; }   // หน้าย่อยที่หาไม่เจอ (เช่นล็อตถูกกรองออก) → กลับหน้าหลักของแท็บ
    $('rp-body').innerHTML = body;
    $('rp-asof').textContent = asOfText();
    var mod = R.detail ? null : (R.tab ? MODS[R.tab] : MODS.overview);
    if (mod && mod.after) mod.after(C, R.rest, $('rp-body'));
  }
  function build(){
    if (built) return; built = true;
    VF = L.multiSelect($('rp-variety'), render);
    ['rp-year', 'rp-month'].forEach(function(id){ $(id).addEventListener('change', render); });
    $('rp-tabs').addEventListener('click', function(ev){ var b = ev.target.closest('[data-tab]'); if (b) location.hash = '#report' + (b.getAttribute('data-tab') ? '/' + b.getAttribute('data-tab') : ''); });
    // ปุ่ม "‹ กลับ" ของหน้าย่อย + Esc กลับหน้าก่อนหน้า (หน้าหลักของแท็บ/ภาพรวม) — จำตำแหน่งเลื่อนเดิม (memo)
    $('rp-body').addEventListener('click', function(ev){
      if (ev.target.closest('[data-rp-back]')) { location.hash = parentHash(parseRoute(sub)); return; }
      var g = ev.target.closest('[data-rp-go]'); if (g) location.hash = '#report/' + g.getAttribute('data-rp-go');
    });
    document.addEventListener('keydown', function(ev){
      if (ev.key !== 'Escape' || !isOn || document.querySelector('.psl-multi-panel:not([hidden])')) return;
      var R = parseRoute(sub); if (R.detail || R.rest.length) location.hash = parentHash(R);
    });
    var rz; window.addEventListener('resize', function(){ if (!isOn) return; clearTimeout(rz); rz = setTimeout(function(){ var R = parseRoute(sub), mod = R.detail ? null : (R.tab ? MODS[R.tab] : MODS.overview); if (mod && mod.resize) mod.resize(calc(), R.rest, $('rp-body')); }, 150); });
  }
  // sub = '' (ภาพรวม) | step1 | transfer | medium | rooting (หน้ารายละเอียดของการ์ด) | plan | loss (แท็บ) | plan/lots · plan/lot/<id> · plan/step/<k> (หน้าย่อยของแท็บระยะเวลาและแผน)
  function route(on, s){
    $('lab-report').hidden = !on; isOn = on;
    if (!on) { hideTip(); return; }
    var prevKey = lastKey, prevDeep = lastKey != null && (lastKey.indexOf('/') > 0 || DET[lastKey]);
    if (prevKey != null) memo[prevKey] = window.scrollY;
    sub = String(s || '');
    build(); fillFilters(); render();
    var R = parseRoute(sub), key = routeKey(R); lastKey = key;
    if (prevKey !== key) {
      var back = prevDeep && !R.detail && R.rest.length === 0 && memo[key] != null;   // กลับจากหน้าย่อย → คืนตำแหน่งเลื่อนเดิม
      window.scrollTo(0, back ? memo[key] : 0);
    }
  }
  window.pslReport = {route: route, refresh: function(){ if (isOn) render(); }};
  // ชุดเครื่องมือให้โมดูลแท็บอื่น (report-plan.js / report-loss.js) ใช้ร่วม
  window.pslReportKit = {
    L: L, $: $, esc: esc, n: n, dmy: dmy, pct: pct, ratio: ratio, dec: dec, sum: sum, groupBy: groupBy, vcode: vcode, vname: vname, mlink: mlink,
    ok: ok, f: f, scopeText: scopeText, MON: MON, panel: panel, note: note, none: none, keys: keys, table: table, asTable: asTable, colChart: colChart, hbars: hbars,
    monthList: monthList, monLabel: monLabel, niceMax: niceMax, entries: entries, stepStats: stepStats, stepLbl: stepLbl, cycleNum: cycleNum, lotStatus: lotStatus, DIED: DIED,
    register: function(key, mod){ MODS[key] = mod; if (isOn) render(); }
  };
})();
