/* media.js — สูตรอาหาร ในหน้า /lab/ — #media (แท็บ การเตรียมอาหาร / รายการสูตร / สรุป), #media/<ชื่อสูตร> (รายละเอียดสูตร),
   #prep/<เลขที่> (รายละเอียดการเตรียมอาหาร)
   - การเตรียมอาหาร = ตาราง rnd_media_preps (migration 0024/0025) — เก็บสูตรพื้นฐาน + สารที่ใส่จริง (mg/g/mL ตามปริมาตรที่เตรียม)
     บันทึกผ่าน RPC lab_save_prep / lab_delete_prep — ใช้ไป/คงเหลือคำนวณใน lab.js (prepInfo) จาก Lot/การย้ายขั้นที่เลือกครั้งที่เตรียม
   - สูตรอาหาร (rnd_media) แก้ไขจากหน้านี้ไม่ได้ — สูตรใหม่เกิดจากการเตรียมที่ตั้งชื่อสูตรใหม่ (ส่วนประกอบ = ความเข้มข้นต่อลิตร)
     "ส่วนผสมต่าง = สูตรใหม่": ส่วนผสมต่างจากสูตรที่เลือก (เกิน 1%, ไม่นับน้ำตาล/วุ้น) ต้องตั้งชื่อสูตรใหม่ — ฐานข้อมูลตรวจซ้ำ (lab_media_same)
   - "ใช้จริง" ไม่ได้เก็บแยก: คำนวณจากตำแหน่งขวดของทุก Lot (ledger ใน lab.js) — ตำแหน่งที่มีสูตรอาหาร (ยอดยกมา/สร้าง Lot/ย้ายขั้น)
     นับเป็นการใช้สูตรนั้นกับสายพันธุ์ของ Lot × ขั้นของตำแหน่ง → ขวดที่ผ่านมือ / ปนเปื้อน / เสียอื่น / อัตราขยายตอนย้ายออก
   - โหลดหลัง lab.js เสมอ (ใช้ window.pslLab) — lab.js เรียก window.pslMedia.route(hash) ทุกครั้งที่ route */
(function(){
  var L = window.pslLab;
  if (!L) return;
  var $ = function(id){ return document.getElementById(id); };
  var esc = L.esc, n = L.n, opt = L.opt, STEPS = L.STEPS;
  var KINDS = [['pgr', 'สารควบคุมการเจริญเติบโต'], ['carbon', 'น้ำตาล'], ['gel', 'วุ้น'], ['vitamin', 'วิตามิน/สารอินทรีย์'], ['other', 'อื่นๆ']];
  var UNITS = ['mg', 'g', 'mL'];                       // หน่วยของปริมาณที่ใส่จริง
  var TO_ACTUAL = {'mg/L': ['mg', 1], 'g/L': ['g', 1], 'mL/L': ['mL', 1], '%': ['g', 10]};  // ความเข้มข้นต่อลิตร → ปริมาณที่ใส่
  var tab = 'prep', SORT = {key: 'name', dir: 'asc'}, USE = null;

  function kindName(k){ var x = KINDS.filter(function(r){ return r[0] === k; })[0]; return x ? x[1] : 'อื่นๆ'; }
  function num(v){ return v == null || v === '' ? '' : String(+(+v).toFixed(3)); }
  function pct(a, b){ return b ? (Math.round(a / b * 1000) / 10) + '%' : '—'; }
  function media(){ return (L.data().media || []).slice(); }
  function byName(name){ return media().filter(function(m){ return m.name === name; })[0] || null; }
  function link(name){ return '#media/' + encodeURIComponent(name); }
  function canWrite(){ var me = L.me(); return !!(me && me.canWrite); }
  var CURM = null; // ชื่อสูตรที่กำลังเปิดหน้ารายละเอียด (ปุ่มลบสูตรของ Admin)
  function rpc(name, args){ return (window.pslStaff ? window.pslStaff.client : window.sb).rpc(name, args); }
  function ingText(i){ return esc(i.name) + ' ' + esc(num(i.amount)) + ' ' + esc(i.unit || ''); }
  function muted(t){ return '<span class="lab-med-muted">' + t + '</span>'; }
  function isSugarGel(i){ return i.kind === 'carbon' || i.kind === 'gel'; }
  // ขั้นที่เลือก → ช่วงตามลำดับ STEPS เช่น "1–4, 10B"
  function stepRanges(list){
    var idx = (list || []).map(function(s){ return STEPS.indexOf(s); }).filter(function(i){ return i >= 0; }).sort(function(a, b){ return a - b; });
    var out = [], i = 0;
    while (i < idx.length) {
      var j = i; while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
      out.push(j - i >= 2 ? STEPS[idx[i]] + '–' + STEPS[idx[j]] : idx.slice(i, j + 1).map(function(k){ return STEPS[k]; }).join(', '));
      i = j + 1;
    }
    return out.join(', ');
  }

  // ---------- เทียบส่วนผสม (ต้องตรงกับ lab_media_norm / lab_media_same ใน migration 0025) ----------
  // ความเข้มข้นต่อลิตร → {ชื่อ|มิติ: ค่า} ไม่รวมน้ำตาล/วุ้น
  // ชื่อสารเดียวกันที่เขียนต่างกัน (ถ่านกัมมันต์) นับเป็นตัวเดียว — ต้องตรงกับ lab_media_key ใน 0026
  var CHARCOAL = ['ac', 'charcoal', 'activatedcharcoal', 'activatedcharcoal(ac)', 'activatedcarbon', 'ถ่านกัมมันต์', 'ผงถ่านกัมมันต์'];
  function nameKey(s){
    var k = String(s || '').replace(/\s+/g, '').toLowerCase();
    return CHARCOAL.indexOf(k) >= 0 ? 'activatedcharcoal' : k;
  }
  function normPerL(ings){
    var o = {};
    (ings || []).forEach(function(i){
      if (isSugarGel(i) || !(+i.amount >= 0) || !TO_ACTUAL[i.unit]) return;
      var dim = i.unit === 'mL/L' ? 'mL' : 'g', v = +i.amount * (i.unit === 'mg/L' ? 0.001 : i.unit === '%' ? 10 : 1);
      var k = nameKey(i.name) + '|' + dim;
      o[k] = (o[k] || 0) + v;
    });
    return o;
  }
  // สารที่ใส่จริง + ลิตร → ความเข้มข้นต่อลิตร
  function perLiter(ings, vol){
    return (ings || []).map(function(i){ return {kind: i.kind, name: i.name, amount: +i.amount / vol, unit: i.unit + '/L'}; });
  }
  function baseKey(b){ return String(b || '').replace(/\s+/g, '').toLowerCase(); }
  function sameMix(baseA, a, baseB, b){
    if (baseKey(baseA) !== baseKey(baseB)) return false;
    var x = normPerL(a), y = normPerL(b), ks = Object.keys(x);
    if (ks.length !== Object.keys(y).length) return false;
    return ks.every(function(k){ return k in y && Math.abs(x[k] - y[k]) <= 0.01 * Math.max(Math.abs(x[k]), Math.abs(y[k])) + 1e-9; });
  }
  function fmtConc(v){ var s = num(v); return /\./.test(s) ? s : s + '.0'; }
  // ตั้งชื่อตามส่วนผสม แบบชื่อสูตรเดิม เช่น "MS + 2.0 mg/L BA + 0.2 mg/L NAA"
  function autoName(base, perL){
    var parts = perL.filter(function(i){ return !isSugarGel(i) && i.name && +i.amount > 0; }).map(function(i){
      var v = +i.amount, u = i.unit;
      if (u === 'g/L' && v < 1) { v *= 1000; u = 'mg/L'; }
      if (u === 'mg/L' && /charcoal|^ac$/i.test(i.name)) { v /= 1000; u = 'g/L'; }
      return fmtConc(v) + ' ' + u + ' ' + String(i.name).replace(/^Activated charcoal \(AC\)$/i, 'AC');
    });
    return [base].concat(parts).filter(Boolean).join(' + ');
  }

  // ---------- การใช้งานจริงจาก Lot / การเตรียม ----------
  function usage(){
    var U = {};
    L.lots().forEach(function(x){
      x.positions.forEach(function(p){
        if (!p.medium) return;
        var u = U[p.medium] = U[p.medium] || {lots: {}, live: {}, cells: {}};
        u.lots[x.id] = 1; if (p.bottles > 0) u.live[x.id] = 1;
        var k = x.lot.variety_code + '|' + (p.step == null ? '?' : p.step);
        var c = u.cells[k] = u.cells[k] || {variety: x.lot.variety_code, step: p.step, lots: {}, inQty: 0, contam: 0, other: 0, good: 0, made: 0, live: 0};
        c.lots[x.id] = 1; c.inQty += p.inQty; c.contam += p.contam; c.other += p.other; c.live += Math.max(0, p.bottles);
        p.outs.forEach(function(m){ c.good += +m.good_bottles || 0; c.made += +m.new_bottles || 0; });
      });
    });
    return U;
  }
  function lotCount(name){ var u = USE[name]; return u ? Object.keys(u.lots).length : 0; }
  function usedSteps(name){
    var u = USE[name], s = {}; if (u) Object.keys(u.cells).forEach(function(k){ var c = u.cells[k]; if (c.step != null) s[c.step] = 1; });
    return STEPS.filter(function(x){ return s[x]; });
  }
  function usedVarieties(name){
    var u = USE[name], v = {}; if (u) Object.keys(u.cells).forEach(function(k){ v[u.cells[k].variety] = 1; });
    return Object.keys(v).sort(function(a, b){ return L.varietyName(a).localeCompare(L.varietyName(b), 'th'); });
  }
  function preps(){ return (L.data().media_preps || []).slice(); }
  function prepsOf(name){
    return preps().filter(function(r){ return r.medium === name; })
      .sort(function(a, b){ return a.prepared_on < b.prepared_on ? 1 : a.prepared_on > b.prepared_on ? -1 : a.prep_id < b.prep_id ? 1 : -1; });
  }

  // ---------- route ----------
  function route(hash){
    var list = hash === '#media', m = hash && /^#media\/(.+)$/.exec(hash), pp = hash && /^#prep\/(.+)$/.exec(hash);
    $('lab-media').hidden = !list; $('lab-medium').hidden = !m; $('lab-prep').hidden = !pp;
    if (!hash) return;
    USE = usage();
    $('prep-new-btn').hidden = !canWrite();
    if (pp) renderPrep(decodeURIComponent(pp[1])); else if (m) renderDetail(decodeURIComponent(m[1])); else renderList();
  }

  // ---------- หน้ารวม ----------
  function renderList(){
    var all = media(), P = L.prepInfo(), pr = preps(), month = L.today().slice(0, 7);
    var fromPrep = all.filter(function(m){ return m.source === 'prep'; }).length;
    var leftRows = Object.keys(P).map(function(k){ return P[k]; }).filter(function(x){ return x.left > 0; });
    var inLab = all.filter(function(m){ return USE[m.name] && Object.keys(USE[m.name].live).length; }).length;
    $('med-stats').innerHTML =
      L.tile('สูตรอาหารทั้งหมด', n(all.length) + ' สูตร', fromPrep ? 'สร้างจากการเตรียม ' + n(fromPrep) + ' สูตร' : 'สูตรใหม่เกิดจากการบันทึกการเตรียมอาหาร') +
      L.tile('การเตรียมอาหาร', n(pr.length) + ' ครั้ง', 'เดือนนี้ ' + n(pr.filter(function(r){ return r.prepared_on.slice(0, 7) === month; }).length) + ' ครั้ง') +
      L.tile('อาหารที่เตรียมไว้คงเหลือ', n(leftRows.reduce(function(t, x){ return t + x.left; }, 0)) + ' ขวด', 'จาก ' + n(leftRows.length) + ' ครั้งที่เตรียมที่ยังมีขวดเหลือ') +
      L.tile('สูตรที่ใช้อยู่ใน LAB ตอนนี้', n(inLab) + ' สูตร', 'มีขวดของ Lot ที่ยังอยู่ในห้อง LAB ใช้สูตรนี้');
    fillListFilters();
    [].forEach.call(document.querySelectorAll('[data-med-tab]'), function(b){ b.setAttribute('aria-selected', b.getAttribute('data-med-tab') === tab ? 'true' : 'false'); });
    $('med-tab-prep').hidden = tab !== 'prep'; $('med-tab-list').hidden = tab !== 'list'; $('med-tab-fit').hidden = tab !== 'fit';
    if (tab === 'prep') renderPreps(); else if (tab === 'list') renderRows(); else renderFit();
  }
  var fStep = L.multiSelect($('med-f-step'), function(){ renderRows(); });
  var fVar = L.multiSelect($('med-f-variety'), function(){ renderRows(); });
  function varietyOpts(){
    return (L.data().varieties || []).filter(function(v){ return v.active !== false; })
      .sort(function(a, b){ return (a.th_name || a.sci_name).localeCompare(b.th_name || b.sci_name, 'th'); });
  }
  function fillListFilters(){
    fStep.set(STEPS.map(function(s){ return {v: s, label: 'ขั้นที่ ' + L.stepLabel(s)}; }));
    fVar.set(varietyOpts().map(function(v){ return {v: v.code, label: L.varietyName(v.code)}; }));
    var keep = $('med-f-status').value;
    $('med-f-status').innerHTML = [['', 'การเตรียม: ทั้งหมด'], ['prep', 'การเตรียม: เคยเตรียม'], ['left', 'การเตรียม: มีอาหารเหลือ'], ['none', 'การเตรียม: ยังไม่เคยเตรียม']]
      .map(function(o){ return opt(o[0], o[1], o[0] === keep); }).join('');
  }
  function renderRows(){
    var q = $('med-q').value.trim().toLowerCase(), ss = fStep.get(), vs = fVar.get(), st = $('med-f-status').value, P = L.prepInfo();
    function prepStat(name){
      var list = prepsOf(name), left = list.reduce(function(t, r){ return t + Math.max(0, (P[r.prep_id] || {}).left || 0); }, 0);
      return {count: list.length, last: list[0] ? list[0].prepared_on : null, left: left};
    }
    var rows = media().filter(function(m){
      if (q && (m.name + ' ' + (m.code || '') + ' ' + (m.ingredients || []).map(function(i){ return i.name; }).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      var us = usedSteps(m.name), uv = usedVarieties(m.name), p = prepStat(m.name);
      if (ss.length && !ss.some(function(s){ return us.indexOf(s) >= 0; })) return false;
      if (vs.length && !vs.some(function(v){ return uv.indexOf(v) >= 0; })) return false;
      if (st === 'prep' && !p.count) return false;
      if (st === 'left' && !p.left) return false;
      if (st === 'none' && p.count) return false;
      return true;
    });
    var d = SORT.dir === 'asc' ? 1 : -1;
    rows.sort(function(a, b){
      var byN = a.name.localeCompare(b.name, 'en', {numeric: true});
      return (SORT.key === 'used' ? lotCount(a.name) - lotCount(b.name) || byN : byN) * d;
    });
    [].forEach.call(document.querySelectorAll('[data-msort]'), function(th){
      var on = th.getAttribute('data-msort') === SORT.key;
      th.classList.toggle('is-sorted', on);
      th.setAttribute('aria-sort', on ? (SORT.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      th.querySelector('.lab-sort-ind').textContent = on ? (SORT.dir === 'asc' ? '▲' : '▼') : '↕';
    });
    $('med-count').textContent = n(media().length) + ' สูตร';
    $('med-shown').textContent = 'แสดง ' + n(rows.length) + ' จาก ' + n(media().length) + ' สูตร';
    $('med-rows').innerHTML = rows.length ? rows.map(function(m){
      var ing = (m.ingredients || []).filter(function(i){ return !isSugarGel(i); });
      var used = lotCount(m.name), us = usedSteps(m.name), uv = usedVarieties(m.name), p = prepStat(m.name);
      var vt = uv.map(L.varietyName);
      return '<tr class="lab-row" tabindex="0" data-medium="' + esc(m.name) + '">' +
        '<td><b class="lab-med-name">' + esc(m.name) + '</b><span class="lab-med-sub">' + [m.code ? 'รหัส ' + esc(m.code) : '', m.base ? 'สูตรพื้นฐาน ' + esc(m.base) : ''].filter(Boolean).join(' · ') + '</span></td>' +
        '<td>' + (ing.length ? '<div class="lab-med-chiplist">' + ing.map(function(i){ return '<span class="rr-panel-chip">' + ingText(i) + '</span>'; }).join('') + '</div>' : muted('—')) + '</td>' +
        '<td>' + (p.count ? n(p.count) + ' ครั้ง<span class="lab-med-sub">ล่าสุด ' + L.dmy(p.last) + (p.left ? ' · เหลือ ' + n(p.left) + ' ขวด' : '') + '</span>' : muted('ยังไม่เคยเตรียม')) + '</td>' +
        '<td>' + (us.length ? 'ขั้นที่ ' + esc(stepRanges(us)) : muted('—')) + '</td>' +
        '<td>' + (vt.length ? esc(vt.length > 2 ? vt.slice(0, 2).join(', ') + ' +' + (vt.length - 2) : vt.join(', ')) : muted('—')) + '</td>' +
        '<td class="num">' + (used ? n(used) + ' Lot' : muted('—')) + '</td></tr>';
    }).join('') : '<tr><td colspan="6"><div class="adm-empty">ไม่มีสูตรตามตัวกรอง</div></td></tr>';
  }
  $('med-q').addEventListener('input', renderRows);
  $('med-f-status').addEventListener('change', renderRows);
  function goRow(ev){
    var tr = ev.target.closest('tr[data-medium]'); if (!tr) return;
    if (ev.type === 'keydown' && ev.key !== 'Enter') return;
    location.hash = link(tr.getAttribute('data-medium'));
  }
  $('med-rows').addEventListener('click', goRow); $('med-rows').addEventListener('keydown', goRow);
  [].forEach.call(document.querySelectorAll('[data-msort]'), function(th){
    function go(){ var k = th.getAttribute('data-msort'); SORT = {key: k, dir: SORT.key === k && SORT.dir === 'asc' ? 'desc' : k === 'used' ? 'desc' : 'asc'}; renderRows(); }
    th.addEventListener('click', go); th.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  [].forEach.call(document.querySelectorAll('[data-med-tab]'), function(b){
    b.addEventListener('click', function(){ tab = b.getAttribute('data-med-tab'); renderList(); });
  });

  // ---------- สรุปตามสายพันธุ์และขั้นตอน (เมทริกซ์ สูตร × ขั้น) ----------
  var fitInit = false;
  function renderFit(){
    if (!fitInit) {
      fitInit = true;
      $('med-fit-metric').innerHTML = [['lots', 'แสดงค่า: จำนวน Lot ที่ใช้'], ['bottles', 'แสดงค่า: ขวดที่ผ่านมือ'], ['contam', 'แสดงค่า: อัตราปนเปื้อน'], ['mult', 'แสดงค่า: อัตราขยาย (ตอนย้ายออก)']]
        .map(function(o){ return opt(o[0], o[1]); }).join('');
      $('med-fit-scope').innerHTML = opt('rel', 'สูตรที่แสดง: ที่มีการใช้จริง') + opt('all', 'สูตรที่แสดง: ทั้งหมด');
      ['med-fit-variety', 'med-fit-metric', 'med-fit-scope'].forEach(function(id){ $(id).addEventListener('change', renderFit); });
    }
    var keepV = $('med-fit-variety').value;
    $('med-fit-variety').innerHTML = opt('', 'สายพันธุ์: ทั้งหมด') + varietyOpts().map(function(v){ return opt(v.code, 'สายพันธุ์: ' + L.varietyName(v.code), v.code === keepV); }).join('');
    var v = $('med-fit-variety').value, metric = $('med-fit-metric').value, scope = $('med-fit-scope').value;
    function cell(m, s){
      var u = USE[m.name], c = {lots: {}, inQty: 0, contam: 0, good: 0, made: 0};
      if (u) Object.keys(u.cells).forEach(function(k){
        var x = u.cells[k]; if (x.step !== s || (v && x.variety !== v)) return;
        Object.keys(x.lots).forEach(function(id){ c.lots[id] = 1; }); c.inQty += x.inQty; c.contam += x.contam; c.good += x.good; c.made += x.made;
      });
      c.n = Object.keys(c.lots).length; return c;
    }
    var rows = media().map(function(m){
      var cells = STEPS.map(function(s){ return {s: s, c: cell(m, s)}; });
      return {m: m, cells: cells, rel: cells.some(function(x){ return x.c.n; })};
    }).filter(function(r){ return scope === 'all' || r.rel; })
      .sort(function(a, b){ return a.m.name.localeCompare(b.m.name, 'en', {numeric: true}); });
    function val(c){
      if (!c.n) return '';
      if (metric === 'lots') return n(c.n);
      if (metric === 'bottles') return n(c.inQty);
      if (metric === 'contam') return c.inQty ? pct(c.contam, c.inQty) : '—';
      return c.good ? (Math.round(c.made / c.good * 100) / 100) + '×' : '—';
    }
    var head = '<tr><th class="lab-med-matrix-name">สูตรอาหาร</th>' + STEPS.map(function(s){
      return '<th class="num" title="' + esc(L.stepTitle(s)) + '">' + esc(L.stepLabel(s)) + '</th>'; }).join('') + '</tr>';
    $('med-fit-body').innerHTML = '<table class="rr-data-table lab-med-matrix"><thead>' + head + '</thead><tbody>' + (rows.length ? rows.map(function(r){
      return '<tr><td class="lab-med-matrix-name"><a class="adm-link" href="' + link(r.m.name) + '">' + esc(r.m.name) + '</a>' +
        (r.m.code ? '<span class="lab-med-sub">รหัส ' + esc(r.m.code) + '</span>' : '') + '</td>' + r.cells.map(function(x){
        var tip = L.stepTitle(x.s) + (x.c.n ? ' · ใช้จริง ' + x.c.n + ' Lot, ขวดที่ผ่านมือ ' + n(x.c.inQty) +
          ', ปนเปื้อน ' + pct(x.c.contam, x.c.inQty) + (x.c.good ? ', อัตราขยาย ' + (Math.round(x.c.made / x.c.good * 100) / 100) + '×' : '') : '');
        return '<td class="num lab-med-cell' + (x.c.n ? ' is-used' : '') + '" title="' + esc(tip) + '">' + val(x.c) + '</td>';
      }).join('') + '</tr>';
    }).join('') : '<tr><td colspan="' + (STEPS.length + 1) + '"><div class="adm-empty">ยังไม่มีสูตรที่ใช้กับสายพันธุ์นี้</div></td></tr>') + '</tbody></table>';
  }

  // ---------- รายละเอียดสูตร (ดูอย่างเดียว) ----------
  function renderDetail(name){
    var m = byName(name);
    CURM = null; $('med-del-btn').hidden = true;
    if (!m) {
      $('med-title').textContent = 'ไม่พบสูตรอาหาร'; $('med-meta').textContent = name;
      ['med-facts', 'med-ing', 'med-fit', 'med-preps', 'med-use'].forEach(function(id){ $(id).innerHTML = ''; });
      return;
    }
    CURM = m.name; $('med-del-btn').hidden = !L.me().isAdmin;
    var list = prepsOf(m.name), P = L.prepInfo(), first = list[list.length - 1];
    var lastPh = list.filter(function(r){ return r.ph != null; })[0], lastFill = list.filter(function(r){ return r.fill_ml != null; })[0];
    var left = list.reduce(function(t, r){ return t + Math.max(0, (P[r.prep_id] || {}).left || 0); }, 0);
    $('med-title').textContent = m.name;
    $('med-meta').innerHTML = [m.code ? '<span>รหัส <b>' + esc(m.code) + '</b></span>' : '',
      '<span>สูตรพื้นฐาน <b>' + esc(m.base || 'ไม่ระบุ') + '</b></span>',
      m.source === 'prep' ? '<span>สร้างจากการเตรียม' + (first ? ' <a class="adm-link" href="#prep/' + encodeURIComponent(first.prep_id) + '">' + esc(first.prep_id) + '</a>' : '') +
        (m.updated_at ? ' · ' + L.dmy(m.updated_at.slice(0, 10)) : '') + '</span>' : '<span>สูตรเดิม (ก่อนมีการบันทึกการเตรียม)</span>'
    ].filter(Boolean).join('');
    var u = USE[m.name], used = u ? Object.keys(u.lots).length : 0, live = u ? Object.keys(u.live).length : 0;
    var ph = lastPh ? lastPh.ph : m.ph, fill = lastFill ? lastFill.fill_ml : m.fill_ml;
    $('med-facts').innerHTML =
      L.tile('ค่า pH', ph != null ? esc(num(ph)) : '—', lastPh ? 'จากการเตรียม ' + esc(lastPh.prep_id) : 'ยังไม่มีการบันทึก') +
      L.tile('ปริมาตรอาหารต่อขวด', fill != null ? esc(num(fill)) + ' มล.' : '—', lastFill ? 'จากการเตรียม ' + esc(lastFill.prep_id) : 'ยังไม่มีการบันทึก') +
      L.tile('เตรียมแล้ว', n(list.length) + ' ครั้ง', list.length ? 'คงเหลือ ' + n(left) + ' ขวด' : 'ยังไม่เคยเตรียม') +
      L.tile('ใช้กับ Lot', n(used) + ' Lot', 'อยู่ในห้อง LAB ตอนนี้ ' + n(live) + ' Lot');
    // ส่วนประกอบต่อลิตร
    var ing = (m.ingredients || []).filter(function(i){ return !isSugarGel(i); });
    $('med-ing-chip').textContent = (ing.length + (m.base ? 1 : 0)) + ' รายการ';
    $('med-ing').innerHTML = '<table class="rr-data-table lab-med-ing"><thead><tr><th>ประเภท</th><th>สาร</th><th class="num">ความเข้มข้น</th></tr></thead><tbody>' +
      (m.base ? '<tr><td>สูตรพื้นฐาน</td><td><b>' + esc(m.base) + '</b></td><td class="num">ตามสูตร</td></tr>' : '') +
      (ing.length ? ing.map(function(i){
        return '<tr><td>' + esc(kindName(i.kind)) + '</td><td><b>' + esc(i.name) + '</b></td><td class="num">' + esc(num(i.amount)) + ' ' + esc(i.unit) + '</td></tr>';
      }).join('') : '<tr><td colspan="3"><div class="adm-empty">ไม่มีสารเติม</div></td></tr>') + '</tbody></table>';
    // ใช้กับ (จากที่ใช้จริง)
    var us = usedSteps(m.name), uv = usedVarieties(m.name);
    $('med-fit').innerHTML =
      '<div class="lab-med-fit-row"><span class="lab-med-fit-label">ใช้กับขั้น</span><div class="lab-med-steps">' + STEPS.map(function(s){
        return '<span class="lab-med-step' + (us.indexOf(s) >= 0 ? ' is-on' : '') + '" title="' + esc(L.stepTitle(s)) + '">' + esc(L.stepLabel(s)) + '</span>'; }).join('') + '</div>' +
        (us.length ? '' : '<span class="lab-med-muted">ยังไม่มีการใช้</span>') + '</div>' +
      '<div class="lab-med-fit-row"><span class="lab-med-fit-label">ใช้กับสายพันธุ์</span><div class="lab-med-chiplist">' +
        (uv.length ? uv.map(function(c){ return '<span class="rr-panel-chip">' + esc(L.varietyName(c)) + '</span>'; }).join('') : '<span class="lab-med-muted">ยังไม่มีการใช้</span>') + '</div></div>' +
      (m.note ? '<div class="lab-med-fit-row"><span class="lab-med-fit-label">หมายเหตุ</span><div>' + esc(m.note) + '</div></div>' : '');
    // ประวัติการเตรียม
    $('med-preps-chip').textContent = n(list.length) + ' ครั้ง';
    $('med-preps').innerHTML = '<table class="rr-data-table lab-med-preps"><thead><tr><th>วันที่เตรียม</th><th>เลขที่</th><th class="num">ปริมาตร</th><th class="num">ขวดที่ได้</th><th class="num">คงเหลือ</th><th>สารที่ใส่</th><th>ผู้เตรียม</th></tr></thead><tbody>' +
      (list.length ? list.map(function(r){
        var x = P[r.prep_id] || {left: 0};
        return '<tr><td>' + L.dmy(r.prepared_on) + '</td><td><a class="adm-link" href="#prep/' + encodeURIComponent(r.prep_id) + '">' + esc(r.prep_id) + '</a></td>' +
          '<td class="num">' + esc(num(r.volume_l)) + ' ลิตร</td><td class="num">' + n(r.bottles) + ' <span class="lab-med-muted">(' + esc(r.bottle_size) + ')</span></td>' +
          '<td class="num">' + n(Math.max(0, x.left)) + '</td><td>' + ingChips(r) + '</td><td>' + esc(r.preparer || '') + '</td></tr>';
      }).join('') : '<tr><td colspan="7"><div class="adm-empty">ยังไม่เคยบันทึกการเตรียมสูตรนี้</div></td></tr>') + '</tbody></table>';
    // ผลการใช้งานจริง
    var cells = u ? Object.keys(u.cells).map(function(k){ return u.cells[k]; }) : [];
    cells.sort(function(a, b){ return L.varietyName(a.variety).localeCompare(L.varietyName(b.variety), 'th') || STEPS.indexOf(a.step) - STEPS.indexOf(b.step); });
    $('med-use-chip').textContent = n(used) + ' Lot';
    $('med-use').innerHTML = '<table class="rr-data-table lab-med-use"><thead><tr><th>สายพันธุ์</th><th>ขั้น</th><th class="num">Lot</th><th class="num">ขวดที่ผ่านมือ</th><th class="num">คงเหลือ</th><th class="num">ปนเปื้อน</th><th class="num">เสียอื่น</th><th class="num">อัตราขยาย (ย้ายออก)</th></tr></thead><tbody>' +
      (cells.length ? cells.map(function(c){
        var ids = Object.keys(c.lots);
        return '<tr><td>' + esc(L.varietyName(c.variety)) + '</td><td>' + esc(c.step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + L.stepLabel(c.step) + ' ' + L.stepName(c.step)) + '</td>' +
          '<td class="num" title="' + esc(ids.join(', ')) + '">' + n(ids.length) + '</td><td class="num">' + n(c.inQty) + '</td><td class="num">' + n(c.live) + '</td>' +
          '<td class="num">' + (c.contam ? n(c.contam) + ' <span class="lab-med-muted">(' + pct(c.contam, c.inQty) + ')</span>' : '—') + '</td>' +
          '<td class="num">' + (c.other ? n(c.other) + ' <span class="lab-med-muted">(' + pct(c.other, c.inQty) + ')</span>' : '—') + '</td>' +
          '<td class="num">' + (c.good ? (Math.round(c.made / c.good * 100) / 100) + '× <span class="lab-med-muted">(' + n(c.good) + '→' + n(c.made) + ')</span>' : '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="8"><div class="adm-empty">ยังไม่มี Lot ที่บันทึกสูตรนี้</div></td></tr>') + '</tbody></table>';
  }
  function ingChips(r){
    var ing = r.ingredients || [];
    return (r.base ? '<span class="rr-panel-chip">' + esc(r.base) + '</span> ' : '') + (ing.length ? '<span class="lab-med-chiplist">' + ing.map(function(i){
      return '<span class="rr-panel-chip">' + ingText(i) + '</span>'; }).join('') + '</span>' : (r.base ? '' : muted('ไม่ได้บันทึก')));
  }

  // ================= การเตรียมอาหาร =================
  var NEW = '__new__', CURP = null;
  function prepStatus(x){
    return x.left <= 0 ? '<span class="rr-pill lab-med-pill-off">ใช้หมดแล้ว</span>' : x.used > 0 ? '<span class="rr-pill is-wip">กำลังใช้</span>' : '<span class="rr-pill is-ok">ยังไม่ได้ใช้</span>';
  }
  var TH_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  function fillPrepFilters(){
    var all = preps(), keep = {m: $('prep-f-month').value, y: $('prep-f-year').value, med: $('prep-f-medium').value, st: $('prep-f-status').value};
    var years = {}; all.forEach(function(r){ years[r.prepared_on.slice(0, 4)] = 1; });
    $('prep-f-month').innerHTML = opt('', 'เดือน: ทั้งหมด') + TH_MONTH.map(function(t, i){ var v = (i < 9 ? '0' : '') + (i + 1); return opt(v, 'เดือน: ' + t, v === keep.m); }).join('');
    $('prep-f-year').innerHTML = opt('', 'ปี: ทั้งหมด') + Object.keys(years).sort().reverse().map(function(y){ return opt(y, 'ปี: ' + y, y === keep.y); }).join('');
    var meds = {}; all.forEach(function(r){ meds[r.medium] = 1; });
    $('prep-f-medium').innerHTML = opt('', 'สูตรอาหาร: ทั้งหมด') + Object.keys(meds).sort(function(a, b){ return a.localeCompare(b, 'en', {numeric: true}); })
      .map(function(k){ return opt(k, 'สูตรอาหาร: ' + k, k === keep.med); }).join('');
    $('prep-f-status').innerHTML = [['', 'สถานะ: ทั้งหมด'], ['left', 'สถานะ: ยังมีขวดเหลือ'], ['unused', 'สถานะ: ยังไม่ได้ใช้'], ['done', 'สถานะ: ใช้หมดแล้ว']]
      .map(function(o){ return opt(o[0], o[1], o[0] === keep.st); }).join('');
  }
  function renderPreps(){
    fillPrepFilters();
    var P = L.prepInfo(), q = $('prep-q').value.trim().toLowerCase(), fm = $('prep-f-month').value, fy = $('prep-f-year').value,
        med = $('prep-f-medium').value, st = $('prep-f-status').value;
    var rows = preps().map(function(r){ return P[r.prep_id]; }).filter(function(x){
      var r = x.prep;
      if (q && (r.prep_id + ' ' + r.medium + ' ' + (r.preparer || '') + ' ' + (r.base || '') + ' ' + (r.ingredients || []).map(function(i){ return i.name; }).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      if (fm && r.prepared_on.slice(5, 7) !== fm) return false;
      if (fy && r.prepared_on.slice(0, 4) !== fy) return false;
      if (med && r.medium !== med) return false;
      if (st === 'left' && x.left <= 0) return false;
      if (st === 'unused' && x.used > 0) return false;
      if (st === 'done' && x.left > 0) return false;
      return true;
    }).sort(function(a, b){ return a.prep.prepared_on < b.prep.prepared_on ? 1 : a.prep.prepared_on > b.prep.prepared_on ? -1 : a.prep.prep_id < b.prep.prep_id ? 1 : -1; });
    $('prep-count').textContent = n(preps().length) + ' ครั้ง';
    var left = rows.reduce(function(t, x){ return t + Math.max(0, x.left); }, 0);
    $('prep-shown').textContent = 'แสดง ' + n(rows.length) + ' จาก ' + n(preps().length) + ' ครั้ง · คงเหลือรวม ' + n(left) + ' ขวด';
    $('prep-rows').innerHTML = rows.length ? rows.map(function(x){
      var r = x.prep;
      return '<tr class="lab-row' + (x.left <= 0 ? ' is-none' : '') + '" tabindex="0" data-prep="' + esc(r.prep_id) + '">' +
        '<td>' + L.dmy(r.prepared_on) + (r.backdated ? ' <span class="adm-dirty">ย้อนหลัง</span>' : '') + '</td>' +
        '<td><b>' + esc(r.prep_id) + '</b></td>' +
        '<td><span class="lab-med-name">' + esc(r.medium) + '</span></td>' +
        '<td class="num">' + esc(num(r.volume_l)) + ' ลิตร</td>' +
        '<td class="num">' + n(r.bottles) + ' <span class="lab-med-muted">(' + esc(r.bottle_size) + ')</span></td>' +
        '<td class="num">' + (x.used ? n(x.used) : muted('—')) + '</td>' +
        '<td class="num"><b>' + n(Math.max(0, x.left)) + '</b></td>' +
        '<td>' + prepStatus(x) + '</td>' +
        '<td>' + esc(r.preparer || '') + '</td></tr>';
    }).join('') : '<tr><td colspan="9"><div class="adm-empty">' + (preps().length ? 'ไม่มีรายการตามตัวกรอง' : 'ยังไม่มีการบันทึกการเตรียมอาหาร — กด "บันทึกการเตรียมอาหาร"') + '</div></td></tr>';
  }
  ['prep-f-month', 'prep-f-year', 'prep-f-medium', 'prep-f-status'].forEach(function(id){ $(id).addEventListener('change', renderPreps); });
  $('prep-q').addEventListener('input', renderPreps);
  function goPrep(ev){
    var tr = ev.target.closest('tr[data-prep]'); if (!tr) return;
    if (ev.type === 'keydown' && ev.key !== 'Enter') return;
    location.hash = '#prep/' + encodeURIComponent(tr.getAttribute('data-prep'));
  }
  $('prep-rows').addEventListener('click', goPrep); $('prep-rows').addEventListener('keydown', goPrep);

  // ---------- รายละเอียดการเตรียมอาหาร ----------
  function renderPrep(id){
    var P = L.prepInfo(), x = P[id]; CURP = x || null;
    if (!x) {
      $('prep-title').textContent = 'ไม่พบรายการเตรียมอาหาร'; $('prep-meta').textContent = id;
      ['prep-facts', 'prep-use', 'prep-weigh'].forEach(function(k){ $(k).innerHTML = ''; });
      $('prep-edit-btn').hidden = $('prep-del-btn').hidden = true; return;
    }
    var r = x.prep;
    $('prep-edit-btn').hidden = !canWrite(); $('prep-del-btn').hidden = !canWrite() || x.used > 0;
    $('prep-title').textContent = 'การเตรียมอาหาร ' + r.prep_id;
    $('prep-meta').innerHTML = ['<span>สูตร <a class="adm-link" href="' + link(r.medium) + '">' + esc(r.medium) + '</a></span>',
      '<span>เตรียมวันที่ <b>' + L.dmy(r.prepared_on) + '</b>' + (r.backdated ? ' <span class="adm-dirty">บันทึกย้อนหลัง</span>' : '') + '</span>',
      '<span>ผู้เตรียม <b>' + esc(r.preparer || '—') + '</b></span>', prepStatus(x),
      '<span>บันทึกโดย ' + esc(r.recorder || '—') + (r.created_at ? ' · ' + L.dmy(r.created_at.slice(0, 10)) : '') + (r.updated_at ? ' · แก้ไขล่าสุด ' + L.dmy(r.updated_at.slice(0, 10)) : '') + '</span>',
      r.note ? '<span>หมายเหตุ ' + esc(r.note) + '</span>' : ''].filter(Boolean).join('');
    $('prep-facts').innerHTML =
      L.tile('ขวดที่ได้', n(r.bottles) + ' ขวด', 'ขวด ' + esc(r.bottle_size) + (r.fill_ml != null ? ' · ขวดละ ' + esc(num(r.fill_ml)) + ' มล.' : '')) +
      L.tile('ใช้ไปแล้ว', n(x.used) + ' ขวด', n(x.uses.length) + ' รายการ') +
      L.tile('คงเหลือ', n(Math.max(0, x.left)) + ' ขวด', x.left > 0 ? 'เลือกได้ตอนสร้าง Lot / ย้ายขั้น' : 'ใช้หมดแล้ว', x.left > 0 ? null : 'is-plain') +
      L.tile('ปริมาตรที่เตรียม', esc(num(r.volume_l)) + ' ลิตร', r.ph != null ? 'pH ที่วัดได้ ' + esc(num(r.ph)) : 'ไม่ได้บันทึกค่า pH');
    var uses = x.uses.slice().sort(function(a, b){ return a.on < b.on ? 1 : a.on > b.on ? -1 : 0; });
    $('prep-use-chip').textContent = n(uses.length) + ' รายการ';
    $('prep-use').innerHTML = '<table class="rr-data-table"><thead><tr><th>วันที่</th><th>Lot</th><th>รายการ</th><th class="num">ขวด</th><th>ผู้บันทึก</th></tr></thead><tbody>' +
      (uses.length ? uses.map(function(u){
        return '<tr><td>' + L.dmy(u.on) + '</td><td><a class="adm-link" href="#lot/' + encodeURIComponent(u.lot) + '">' + esc(u.lot) + '</a></td><td>' + esc(u.what) +
          ' <span class="lab-med-muted">' + esc(u.where) + '</span></td><td class="num">' + n(u.n) + '</td><td>' + esc(u.who || '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="5"><div class="adm-empty">ยังไม่มีการใช้อาหารครั้งนี้</div></td></tr>') + '</tbody></table>';
    $('prep-weigh-sub').textContent = 'ปริมาณที่ใส่จริงใน ' + num(r.volume_l) + ' ลิตร และความเข้มข้นต่อลิตร';
    var ing = r.ingredients || [];
    $('prep-weigh').innerHTML = '<table class="rr-data-table lab-prep-weigh"><thead><tr><th>สาร</th><th class="num">ปริมาณที่ใส่</th><th class="num">ต่อลิตร</th></tr></thead><tbody>' +
      (r.base ? '<tr><td><b>' + esc(r.base) + '</b> <span class="lab-med-muted">สูตรพื้นฐาน</span></td><td class="num">ตามสูตร</td><td class="num">—</td></tr>' : '') +
      (ing.length ? ing.map(function(i){
        return '<tr><td><b>' + esc(i.name) + '</b> <span class="lab-med-muted">' + esc(kindName(i.kind)) + '</span></td><td class="num">' + esc(num(i.amount)) + ' ' + esc(i.unit) +
          '</td><td class="num">' + esc(num(i.amount / r.volume_l)) + ' ' + esc(i.unit) + '/L</td></tr>';
      }).join('') : (r.base ? '' : '<tr><td colspan="3"><div class="adm-empty">ไม่ได้บันทึกสารที่ใส่</div></td></tr>')) + '</tbody></table>';
  }
  // ---------- Admin ลบสูตร (ต้องระบุเหตุผล เก็บใน audit_log) ----------
  var dm = $('lab-meddel-modal');
  L.bindModal(dm);
  $('med-del-btn').addEventListener('click', function(){
    if (!CURM) return;
    $('md-intro').innerHTML = 'ลบสูตร <b>' + esc(CURM) + '</b> ออกจากรายการสูตรอาหาร';
    $('md-reason').value = ''; $('md-error').textContent = ''; dm.hidden = false; $('md-reason').focus();
  });
  $('md-save').addEventListener('click', function(){
    var reason = $('md-reason').value.trim(), btn = $('md-save');
    if (!reason) { $('md-error').textContent = 'กรุณาระบุเหตุผลที่ลบสูตร'; $('md-reason').focus(); return; }
    btn.disabled = true;
    rpc('admin_delete_medium', {p_name: CURM, p_reason: reason}).then(function(r){
      if (r.error) throw r.error;
      dm.hidden = true; L.toast('ลบสูตรแล้ว — เก็บเหตุผลในประวัติการแก้ไข');
      return L.reload().then(function(){ location.hash = '#media'; });
    }).catch(function(e){ $('md-error').textContent = L.errText(e); }).then(function(){ btn.disabled = false; });
  });
  $('prep-edit-btn').addEventListener('click', function(){ if (CURP) openPrep(CURP); });
  $('prep-del-btn').addEventListener('click', function(){
    if (!CURP || !confirm('ลบรายการเตรียมอาหาร ' + CURP.prep.prep_id + '?')) return;
    var id = CURP.prep.prep_id;
    rpc('lab_delete_prep', {p_email: L.me().email, p_bu: L.BU, p_prep_id: id}).then(function(r){
      if (r.error) throw r.error;
      L.toast('ลบรายการ ' + id + ' แล้ว'); tab = 'prep';
      return L.reload().then(function(){ location.hash = '#media'; });
    }).catch(function(e){ L.toast(L.errText(e), true); });
  });

  // ---------- Modal บันทึก/แก้ไขการเตรียมอาหาร ----------
  var pModal = $('lab-prep-modal'), pEditing = null, pUsed = 0, pDateReset = L.dateField($('pf-date')),
      pBottlesTouched = false, ingAuto = false, ingSrc = null, nameTouched = false;
  L.bindModal(pModal);
  $('lab-prep-form').addEventListener('input', function(){ $('pf-error').textContent = ''; });
  L.segInit($('pf-size'));
  function prepMediumOptions(keep){
    var list = media().filter(function(m){ return m.active !== false || m.name === keep; })
      .sort(function(a, b){ return a.name.localeCompare(b.name, 'en', {numeric: true}); });
    return opt('', '— เลือกสูตรอาหาร —', !keep) + list.map(function(m){
      return opt(m.name, m.name + (m.code ? ' (' + m.code + ')' : ''), m.name === keep); }).join('') +
      opt(NEW, '+ สูตรใหม่ (ตั้งชื่อเอง)', keep === NEW);
  }
  function ingRow(i){
    i = i || {kind: 'pgr', unit: 'mg'};
    return '<div class="lab-med-row"><select class="dept-focus-select psl-select" data-f="kind" aria-label="ประเภท">' +
      KINDS.map(function(k){ return opt(k[0], k[1], k[0] === (i.kind || 'other')); }).join('') + '</select>' +
      '<input type="text" maxlength="80" list="pf-chems" placeholder="ชื่อสาร" data-f="name" aria-label="ชื่อสาร" value="' + esc(i.name || '') + '">' +
      '<input type="number" min="0" step="any" inputmode="decimal" placeholder="0" data-f="amount" aria-label="ปริมาณที่ใส่" value="' + esc(num(i.amount)) + '">' +
      '<select class="dept-focus-select psl-select" data-f="unit" aria-label="หน่วย">' + UNITS.map(function(u){ return opt(u, u, u === i.unit); }).join('') + '</select>' +
      '<button type="button" class="btn" data-del aria-label="ลบสารนี้">✕</button></div>';
  }
  function ingItems(){
    return [].map.call($('pf-ing-rows').querySelectorAll('.lab-med-row'), function(r){
      function f(k){ return r.querySelector('[data-f="' + k + '"]').value.trim(); }
      return {kind: f('kind'), name: f('name'), amount: f('amount'), unit: f('unit')};
    }).filter(function(i){ return i.name || i.amount; });
  }
  function setRows(items){ $('pf-ing-rows').innerHTML = (items.length ? items : [null]).map(ingRow).join(''); }
  // เติมสารตามสูตรที่เลือก: การเตรียมครั้งล่าสุดของสูตรนี้ (รวมน้ำตาล/วุ้น) ปรับตามลิตร ไม่มีก็ใช้ส่วนประกอบของสูตร
  function fillFromMedium(name){
    var m = byName(name); ingSrc = null;
    if (!m) return;
    var last = prepsOf(name).filter(function(r){ return !pEditing || r.prep_id !== pEditing.prep_id; })[0];
    $('pf-base').value = last && last.base != null ? last.base : (m.base || '');
    if (last && (last.ingredients || []).length) ingSrc = {perL: perLiter(last.ingredients, +last.volume_l)};
    else ingSrc = {perL: (m.ingredients || []).filter(function(i){ return TO_ACTUAL[i.unit]; })};
    ingAuto = true; scaleRows();
    if (!pEditing && last && last.fill_ml != null) { $('pf-fill').value = num(last.fill_ml); suggestBottles(); }
    else if (!pEditing && m.fill_ml != null) { $('pf-fill').value = num(m.fill_ml); suggestBottles(); }
  }
  // ปริมาณที่ใส่ = ความเข้มข้นต่อลิตร × ลิตรที่เตรียม (ระหว่างที่ผู้ใช้ยังไม่ได้แก้รายการสารเอง)
  function scaleRows(){
    if (!ingAuto || !ingSrc) return;
    var vol = +$('pf-volume').value;
    setRows(ingSrc.perL.map(function(i){
      var t = TO_ACTUAL[i.unit] || [String(i.unit).replace('/L', ''), 1];
      return {kind: i.kind, name: i.name, unit: t[0], amount: vol > 0 ? Math.round(+i.amount * t[1] * vol * 1e6) / 1e6 : ''};
    }));
  }
  function suggestBottles(){
    var v = +$('pf-volume').value, f = +$('pf-fill').value, s = v > 0 && f > 0 ? Math.floor(v * 1000 / f) : null;
    if (pUsed > 0) { $('pf-bottles-hint').textContent = 'ใช้ไปแล้ว ' + n(pUsed) + ' ขวด — จำนวนขวดต้องไม่น้อยกว่านี้'; return; }
    $('pf-bottles-hint').textContent = s ? 'คำนวณได้ประมาณ ' + n(s) + ' ขวด (' + num(v) + ' ลิตร ÷ ' + num(f) + ' มล.)' : '';
    if (s && !pBottlesTouched) $('pf-bottles').value = s;
  }
  // สถานะส่วนผสมเทียบกับสูตร → {mode: 'pick'|'ok'|'redefine'|'new'|'dup'|'locked', other}
  function mixState(){
    var sel = $('pf-medium').value, vol = +$('pf-volume').value, items = ingItems(), base = $('pf-base').value.trim();
    if (!sel) return {mode: 'pick'};
    if (!(vol > 0)) return {mode: 'novol'};
    var perL = perLiter(items.filter(function(i){ return +i.amount > 0 && i.name; }), vol);
    var dup = media().filter(function(m){
      return sameMix(base, perL, m.base, m.ingredients) && !(sel === NEW && pEditing && m.name === pEditing.medium && ownRecipe(m));
    })[0];
    if (sel === NEW) return dup ? {mode: 'dup', other: dup.name, perL: perL} : {mode: 'new', perL: perL};
    var m = byName(sel);
    if (m && sameMix(base, perL, m.base, m.ingredients)) return {mode: 'ok', perL: perL};
    if (pEditing && pUsed > 0) return {mode: 'locked', perL: perL};
    if (pEditing && m && pEditing.medium === m.name && ownRecipe(m)) return {mode: 'redefine', perL: perL};
    return dup ? {mode: 'dup', other: dup.name, perL: perL} : {mode: 'new', perL: perL, from: sel};
  }
  // สูตรที่เกิดจากการเตรียมครั้งที่กำลังแก้ และยังไม่มีอะไรอื่นใช้ → แก้ส่วนผสมของสูตรตามได้ (ฐานข้อมูลตรวจซ้ำ)
  function ownRecipe(m){
    return m.source === 'prep' && !preps().some(function(r){ return r.medium === m.name && r.prep_id !== pEditing.prep_id; }) && !lotCount(m.name);
  }
  function syncMix(){
    var s = mixState(), box = $('pf-match'), showNew = s.mode === 'new' || s.mode === 'dup';
    $('pf-new').hidden = !showNew;
    if (showNew && !nameTouched) $('pf-new-name').value = autoName($('pf-base').value.trim(), s.perL || []);
    var perL = (s.perL || []).filter(function(i){ return +i.amount > 0; });
    $('pf-ing-perl').textContent = perL.length ? 'ต่อลิตร: ' + perL.map(function(i){ return i.name + ' ' + num(i.amount) + ' ' + i.unit; }).join(' · ') : '';
    var msg = {
      pick: '', novol: '<span class="lab-med-muted">ใส่ปริมาตรที่เตรียมเพื่อเทียบส่วนผสมกับสูตร</span>',
      ok: '<span class="rr-pill is-ok">ตรงกับสูตร</span> ส่วนผสมตรงกับสูตรที่เลือก',
      redefine: '<span class="rr-pill is-wip">แก้สูตร</span> สูตรนี้เกิดจากการเตรียมครั้งนี้และยังไม่มีการใช้ — ส่วนประกอบของสูตรจะแก้ตาม',
      locked: '<span class="rr-pill is-fail">ไม่ตรงกับสูตร</span> อาหารครั้งนี้ถูกใช้ไปแล้ว — ส่วนผสมต้องตรงกับสูตร "' + esc($('pf-medium').value) + '"',
      'new': s.from ? '<span class="rr-pill is-wip">สูตรใหม่</span> ส่วนผสมต่างจากสูตร "' + esc(s.from) + '" — จะบันทึกเป็นสูตรใหม่ ตั้งชื่อด้านบน'
        : '<span class="rr-pill is-wip">สูตรใหม่</span> ส่วนผสมนี้ยังไม่มีในรายการสูตร — ตั้งชื่อด้านบน',
      dup: '<span class="rr-pill is-fail">มีสูตรนี้แล้ว</span> ส่วนผสมตรงกับสูตร "' + esc(s.other || '') + '" <button type="button" class="adm-link" data-use-medium="' + esc(s.other || '') + '">ใช้สูตรนี้</button>'
    }[s.mode];
    // เขียนใหม่เฉพาะเมื่อข้อความเปลี่ยน — กันปุ่ม "ใช้สูตรนี้" ถูกแทนที่ระหว่างคลิก (blur ช่องปริมาณ → change → syncMix)
    if (box.getAttribute('data-msg') !== (msg || '')) { box.innerHTML = msg || ''; box.setAttribute('data-msg', msg || ''); }
    return s;
  }
  $('pf-match').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-use-medium]'); if (!b) return;
    $('pf-medium').innerHTML = prepMediumOptions(b.getAttribute('data-use-medium')); syncMix();
  });
  function openPrep(x){
    var r = x && x.prep; pEditing = r || null; pUsed = x ? x.used : 0; pBottlesTouched = !!r; nameTouched = false; ingAuto = false; ingSrc = null;
    $('lab-prep-form').reset(); $('pf-error').textContent = '';
    $('lab-prep-title').textContent = r ? 'แก้ไขการเตรียมอาหาร ' + r.prep_id : 'บันทึกการเตรียมอาหาร';
    $('pf-save').textContent = r ? 'บันทึกการแก้ไข' : 'บันทึก';
    $('pf-medium').innerHTML = prepMediumOptions(r ? r.medium : '');
    pDateReset();
    if (r) {
      $('pf-date').value = r.prepared_on; $('pf-date').dispatchEvent(new Event('change'));
      $('pf-volume').value = num(r.volume_l); $('pf-fill').value = r.fill_ml != null ? num(r.fill_ml) : '';
      $('pf-bottles').value = r.bottles; $('pf-ph').value = r.ph != null ? num(r.ph) : '';
      $('pf-by').value = r.preparer || ''; $('pf-note').value = r.note || '';
      $('pf-base').value = r.base || ''; setRows(r.ingredients || []);
    } else { $('pf-by').value = L.me().name || ''; $('pf-base').value = ''; setRows([]); }
    L.segSet($('pf-size'), r ? r.bottle_size : '8 oz');
    // ใช้ไปแล้ว → เปลี่ยนสูตร/ขนาดขวดไม่ได้ (ฐานข้อมูลตรวจซ้ำ)
    var used = pUsed > 0;
    $('pf-medium').disabled = used;
    [].forEach.call($('pf-size').querySelectorAll('button'), function(b){ b.disabled = used; });
    $('pf-bottles').min = used ? pUsed : 1;
    suggestBottles(); syncMix();
    pModal.hidden = false; (used ? $('pf-volume') : $('pf-medium')).focus();
  }
  $('prep-new-btn').addEventListener('click', function(){ openPrep(null); });
  $('pf-medium').addEventListener('change', function(){
    nameTouched = false; $('pf-new-name').value = ''; $('pf-code').value = '';
    if ($('pf-medium').value !== NEW) fillFromMedium($('pf-medium').value);
    syncMix();
  });
  $('pf-volume').addEventListener('input', function(){ scaleRows(); suggestBottles(); syncMix(); });
  $('pf-fill').addEventListener('input', suggestBottles);
  $('pf-base').addEventListener('input', syncMix);
  $('pf-bottles').addEventListener('input', function(){ pBottlesTouched = true; });
  $('pf-new-name').addEventListener('input', function(){ nameTouched = true; });
  $('pf-autoname').addEventListener('click', function(){ nameTouched = false; syncMix(); });
  $('pf-ing-rows').addEventListener('input', function(){ ingAuto = false; syncMix(); });
  $('pf-ing-rows').addEventListener('change', function(){ ingAuto = false; syncMix(); });
  $('pf-ing-add').addEventListener('click', function(){
    ingAuto = false;
    $('pf-ing-rows').insertAdjacentHTML('beforeend', ingRow()); $('pf-ing-rows').lastElementChild.querySelector('[data-f="name"]').focus();
  });
  $('pf-ing-rows').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-del]'); if (!b) return;
    ingAuto = false;
    if ($('pf-ing-rows').children.length > 1) b.closest('.lab-med-row').remove(); else b.closest('.lab-med-row').outerHTML = ingRow();
    syncMix();
  });
  $('pf-save').addEventListener('click', function(){
    var sel = $('pf-medium').value, d = $('pf-date').value, vol = $('pf-volume').value.trim(), fill = $('pf-fill').value.trim(),
        bt = L.intOf($('pf-bottles')), ph = $('pf-ph').value.trim(), size = $('pf-size').getAttribute('data-value'), by = $('pf-by').value.trim(),
        base = $('pf-base').value.trim(), items = ingItems(), s = syncMix(), isNew = s.mode === 'new', name = isNew ? $('pf-new-name').value.trim() : sel;
    var bad = items.filter(function(i){ return !i.name || !(+i.amount > 0); })[0];
    var err = !sel ? 'กรุณาเลือกสูตรอาหาร' : !d ? 'กรุณาระบุวันที่เตรียม' : d > L.today() ? 'วันที่เตรียมต้องไม่เกินวันนี้' :
      !(+vol > 0) ? 'ปริมาตรที่เตรียมต้องมากกว่า 0 ลิตร' :
      bad ? (!bad.name ? 'กรุณาระบุชื่อสารให้ครบทุกแถว' : 'ปริมาณของ ' + bad.name + ' ต้องเป็นตัวเลขมากกว่า 0') :
      !base && !items.length ? 'กรุณาระบุสูตรพื้นฐานหรือสารที่ใส่' :
      s.mode === 'dup' ? 'ส่วนผสมตรงกับสูตร "' + s.other + '" ที่มีอยู่แล้ว — กด "ใช้สูตรนี้"' :
      s.mode === 'locked' ? 'อาหารครั้งนี้ถูกใช้ไปแล้ว — ส่วนผสมต้องตรงกับสูตรเดิม' :
      isNew && !name ? 'กรุณาตั้งชื่อสูตรใหม่' : isNew && byName(name) ? 'มีสูตรชื่อ "' + name + '" อยู่แล้ว — ตั้งชื่ออื่น' :
      !size ? 'กรุณาเลือกขนาดขวด' : fill && !(+fill > 0) ? 'ปริมาตรต่อขวดต้องมากกว่า 0' :
      !bt ? 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0' : pUsed && bt < pUsed ? 'ใช้ไปแล้ว ' + n(pUsed) + ' ขวด — จำนวนขวดต้องไม่น้อยกว่านี้' :
      ph && !(+ph >= 0 && +ph <= 14) ? 'ค่า pH ต้องอยู่ระหว่าง 0–14' : !by ? 'กรุณาระบุผู้เตรียม' : '';
    $('pf-error').textContent = err; if (err) return;
    var btn = $('pf-save'), label = btn.textContent; btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
    rpc('lab_save_prep', {p_email: L.me().email, p_bu: L.BU, p_prep_id: pEditing ? pEditing.prep_id : null,
      p_data: {medium: name, new_medium: isNew, code: isNew ? $('pf-code').value.trim() : '', base: base,
        ingredients: items.map(function(i){ return {kind: i.kind, name: i.name, amount: +i.amount, unit: i.unit}; }),
        prepared_on: d, volume_l: vol, bottle_size: size, fill_ml: fill, bottles: bt, ph: ph, preparer: by, note: $('pf-note').value.trim()}}).then(function(r){
      btn.disabled = false; btn.textContent = label;
      if (r.error) throw r.error;
      pModal.hidden = true;
      L.toast((pEditing ? 'แก้ไข ' : 'บันทึกการเตรียมอาหาร ') + r.data + ' แล้ว' + (isNew ? ' · สร้างสูตร "' + name + '"' : '') + (!pEditing && d !== L.today() ? ' (บันทึกย้อนหลัง)' : ''));
      tab = 'prep';
      return L.reload();
    }).catch(function(e){ btn.disabled = false; btn.textContent = label; $('pf-error').textContent = L.errText(e); });
  });

  window.pslMedia = {route: route};
  // lab.js อาจโหลดข้อมูลเสร็จและ route ไปก่อนไฟล์นี้โหลด — เปิดตรงที่ #media / #prep จึงต้อง render เองอีกครั้ง
  if (L.data() && /^#(media(\/|$)|prep\/)/.test(location.hash)) route(location.hash);
})();
