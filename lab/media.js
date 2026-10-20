/* media.js — สูตรอาหาร ในหน้า /lab/ — #media (แท็บ การเตรียมอาหาร / รายการสูตร / สรุป), #media/<ชื่อสูตร> (รายละเอียดสูตร),
   #prep/<เลขที่> (รายละเอียดการเตรียมอาหาร)
   - การเตรียมอาหาร = ตาราง rnd_media_preps (migration 0024) · บันทึกผ่าน RPC lab_save_prep / lab_delete_prep — ใช้ไป/คงเหลือ
     คำนวณใน lab.js (prepInfo) จาก Lot/การย้ายขั้นที่เลือกครั้งที่เตรียม — สูตรอาหารเป็นข้อมูลสูตรอย่างเดียว ไม่เก็บปริมาณที่เตรียม
   - ข้อมูลสูตร = ตาราง rnd_media (ช่องรายละเอียดเพิ่มใน migration 0018) · บันทึกผ่าน RPC lab_save_medium (ตรวจอีเมลแบบ RPC เขียนอื่นของหน้า LAB)
   - "ใช้จริง" ไม่ได้เก็บแยก: คำนวณจากตำแหน่งขวดของทุก Lot (ledger ใน lab.js) — ตำแหน่งที่มีสูตรอาหาร (ยอดยกมา/สร้าง Lot/ย้ายขั้น)
     นับเป็นการใช้สูตรนั้นกับสายพันธุ์ของ Lot × ขั้นของตำแหน่ง → ขวดที่ผ่านมือ / ปนเปื้อน / เสียอื่น / อัตราขยายตอนย้ายออก
   - โหลดหลัง lab.js เสมอ (ใช้ window.pslLab) — lab.js เรียก window.pslMedia.route(hash) ทุกครั้งที่ route */
(function(){
  var L = window.pslLab;
  if (!L) return;
  var $ = function(id){ return document.getElementById(id); };
  var esc = L.esc, n = L.n, opt = L.opt, STEPS = L.STEPS;
  var KINDS = [['pgr', 'สารควบคุมการเจริญเติบโต'], ['carbon', 'น้ำตาล'], ['gel', 'วุ้น'], ['vitamin', 'วิตามิน/สารอินทรีย์'], ['other', 'อื่นๆ']];
  var UNITS = ['mg/L', 'g/L', 'mL/L', '%'];
  var tab = 'prep', SORT = {key: 'name', dir: 'asc'}, CURM = null, USE = null;

  function kindName(k){ var x = KINDS.filter(function(r){ return r[0] === k; })[0]; return x ? x[1] : 'อื่นๆ'; }
  function num(v){ return v == null || v === '' ? '' : String(+(+v).toFixed(3)); }
  function pct(a, b){ return b ? (Math.round(a / b * 1000) / 10) + '%' : '—'; }
  function media(){ return (L.data().media || []).slice(); }
  function byName(name){ return media().filter(function(m){ return m.name === name; })[0] || null; }
  function link(name){ return '#media/' + encodeURIComponent(name); }
  function canWrite(){ var me = L.me(); return !!(me && me.canWrite); }
  function rpc(name, args){ return (window.pslStaff ? window.pslStaff.client : window.sb).rpc(name, args); }
  var WEIGH_UNIT = {'mg/L': 'mg', 'g/L': 'g', 'mL/L': 'mL'};
  // ปริมาณที่ต้องชั่ง = ความเข้มข้นต่อลิตร × ลิตรที่เตรียม (หน่วย % ไม่คำนวณ)
  function weighTable(m, liters){
    var ing = (m && m.ingredients) || [];
    if (!m) return '<div class="adm-empty">เลือกสูตรอาหารก่อน</div>';
    return '<table class="rr-data-table lab-prep-weigh"><thead><tr><th>สาร</th><th class="num">ความเข้มข้น</th><th class="num">ปริมาณที่ต้องชั่ง' +
      (liters ? ' (' + esc(num(liters)) + ' ลิตร)' : '') + '</th></tr></thead><tbody>' +
      (m.base ? '<tr><td><b>' + esc(m.base) + '</b> <span class="lab-med-muted">สูตรพื้นฐาน</span></td><td class="num">ตามสูตร</td><td class="num">—</td></tr>' : '') +
      (ing.length ? ing.map(function(i){
        var u = WEIGH_UNIT[i.unit];
        return '<tr><td><b>' + esc(i.name) + '</b></td><td class="num">' + esc(num(i.amount)) + ' ' + esc(i.unit) + '</td><td class="num">' +
          (liters && u ? esc(num(i.amount * liters)) + ' ' + u : '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="3"><div class="adm-empty">สูตรนี้ยังไม่มีรายการสาร</div></td></tr>') + '</tbody></table>';
  }
  function ingText(i){ return esc(i.name) + ' ' + esc(num(i.amount)) + ' ' + esc(i.unit || ''); }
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
  function varText(vs, short){
    vs = vs || [];
    if (vs.indexOf('*') >= 0) return 'ทุกสายพันธุ์';
    if (!vs.length) return '';
    var names = vs.map(L.varietyName);
    return short && names.length > 2 ? names.slice(0, 2).join(', ') + ' +' + (names.length - 2) : names.join(', ');
  }
  function muted(t){ return '<span class="lab-med-muted">' + t + '</span>'; }

  // ---------- การใช้งานจริงจาก Lot ----------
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

  // ---------- route ----------
  function route(hash){
    var list = hash === '#media', m = hash && /^#media\/(.+)$/.exec(hash), pp = hash && /^#prep\/(.+)$/.exec(hash);
    $('lab-media').hidden = !list; $('lab-medium').hidden = !m; $('lab-prep').hidden = !pp;
    if (!hash) return;
    USE = usage();
    $('med-new-btn').hidden = !canWrite(); $('prep-new-btn').hidden = !canWrite();
    if (pp) renderPrep(decodeURIComponent(pp[1])); else if (m) renderDetail(decodeURIComponent(m[1])); else renderList();
  }

  // ---------- หน้ารวม ----------
  function renderList(){
    var all = media(), active = all.filter(function(m){ return m.active !== false; });
    var complete = all.filter(function(m){ return m.ph != null && (m.ingredients || []).length; }).length;
    var mapped = all.filter(function(m){ return (m.fit_steps || []).length && (m.fit_varieties || []).length; }).length;
    var inLab = all.filter(function(m){ return USE[m.name] && Object.keys(USE[m.name].live).length; }).length;
    $('med-stats').innerHTML =
      L.tile('สูตรอาหารทั้งหมด', n(all.length) + ' สูตร', 'ใช้งาน ' + n(active.length) + ' · ปิดใช้งาน ' + n(all.length - active.length)) +
      L.tile('ข้อมูลสูตรครบ', n(complete) + ' / ' + n(all.length), 'มีค่า pH และรายการสารที่เติมแล้ว') +
      L.tile('กำหนดความเหมาะสมแล้ว', n(mapped) + ' / ' + n(all.length), 'ระบุสายพันธุ์และขั้นที่เหมาะแล้ว — ใช้เป็นตัวเลือก "แนะนำ" ในหน้าการเพาะพันธุ์') +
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
    $('med-f-status').innerHTML = [['', 'สถานะ: ทั้งหมด'], ['on', 'สถานะ: ใช้งาน'], ['off', 'สถานะ: ปิดใช้งาน'], ['todo', 'ข้อมูลยังไม่ครบ']]
      .map(function(o){ return opt(o[0], o[1], o[0] === keep); }).join('');
  }
  function renderRows(){
    var q = $('med-q').value.trim().toLowerCase(), ss = fStep.get(), vs = fVar.get(), st = $('med-f-status').value;
    var rows = media().filter(function(m){
      if (q && (m.name + ' ' + (m.code || '') + ' ' + (m.ingredients || []).map(function(i){ return i.name; }).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      if (ss.length && !ss.some(function(s){ return (m.fit_steps || []).indexOf(s) >= 0; })) return false;
      if (vs.length && (m.fit_varieties || []).indexOf('*') < 0 && !vs.some(function(v){ return (m.fit_varieties || []).indexOf(v) >= 0; })) return false;
      if (st === 'on' && m.active === false) return false;
      if (st === 'off' && m.active !== false) return false;
      if (st === 'todo' && m.ph != null && (m.ingredients || []).length && (m.fit_steps || []).length && (m.fit_varieties || []).length) return false;
      return true;
    });
    var d = SORT.dir === 'asc' ? 1 : -1;
    rows.sort(function(a, b){
      var byName = a.name.localeCompare(b.name, 'en', {numeric: true});
      return (SORT.key === 'used' ? lotCount(a.name) - lotCount(b.name) || byName : byName) * d;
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
      var ing = (m.ingredients || []).filter(function(i){ return i.kind !== 'carbon' && i.kind !== 'gel'; });
      var used = lotCount(m.name);
      return '<tr class="lab-row' + (m.active === false ? ' is-none' : '') + '" tabindex="0" data-medium="' + esc(m.name) + '">' +
        '<td><b class="lab-med-name">' + esc(m.name) + '</b><span class="lab-med-sub">' + [m.code ? 'รหัส ' + esc(m.code) : '', m.base ? 'สูตรพื้นฐาน ' + esc(m.base) : ''].filter(Boolean).join(' · ') + '</span></td>' +
        '<td>' + (ing.length ? '<div class="lab-med-chiplist">' + ing.map(function(i){ return '<span class="rr-panel-chip">' + ingText(i) + '</span>'; }).join('') + '</div>' : muted('ยังไม่ระบุ')) + '</td>' +
        '<td class="num">' + (m.ph != null ? esc(num(m.ph)) : muted('—')) + '</td>' +
        '<td class="num">' + (m.fill_ml != null ? esc(num(m.fill_ml)) + ' มล.' : muted('—')) + '</td>' +
        '<td>' + ((m.fit_steps || []).length ? 'ขั้นที่ ' + esc(stepRanges(m.fit_steps)) : muted('ยังไม่ระบุ')) + '</td>' +
        '<td>' + ((m.fit_varieties || []).length ? esc(varText(m.fit_varieties, true)) : muted('ยังไม่ระบุ')) + '</td>' +
        '<td class="num">' + (used ? n(used) + ' Lot' : muted('—')) + '</td>' +
        '<td>' + (m.active === false ? '<span class="rr-pill lab-med-pill-off">ปิดใช้งาน</span>' : '<span class="rr-pill is-ok">ใช้งาน</span>') + '</td></tr>';
    }).join('') : '<tr><td colspan="8"><div class="adm-empty">ไม่มีสูตรตามตัวกรอง</div></td></tr>';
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
      $('med-fit-scope').innerHTML = opt('rel', 'สูตรที่แสดง: กำหนดว่าเหมาะหรือใช้จริง') + opt('all', 'สูตรที่แสดง: ทั้งหมด');
      ['med-fit-variety', 'med-fit-metric', 'med-fit-scope'].forEach(function(id){ $(id).addEventListener('change', renderFit); });
    }
    var keepV = $('med-fit-variety').value;
    $('med-fit-variety').innerHTML = opt('', 'สายพันธุ์: ทั้งหมด') + varietyOpts().map(function(v){ return opt(v.code, 'สายพันธุ์: ' + L.varietyName(v.code), v.code === keepV); }).join('');
    var v = $('med-fit-variety').value, metric = $('med-fit-metric').value, scope = $('med-fit-scope').value;
    function fits(m, s){ return v ? L.mediumFits(m, v, s) : (m.fit_steps || []).indexOf(s) >= 0 && (m.fit_varieties || []).length > 0; }
    function cell(m, s){
      var u = USE[m.name], c = {lots: {}, inQty: 0, contam: 0, good: 0, made: 0};
      if (u) Object.keys(u.cells).forEach(function(k){
        var x = u.cells[k]; if (x.step !== s || (v && x.variety !== v)) return;
        Object.keys(x.lots).forEach(function(id){ c.lots[id] = 1; }); c.inQty += x.inQty; c.contam += x.contam; c.good += x.good; c.made += x.made;
      });
      c.n = Object.keys(c.lots).length; return c;
    }
    var rows = media().filter(function(m){ return m.active !== false || lotCount(m.name); }).map(function(m){
      var cells = STEPS.map(function(s){ return {s: s, fit: fits(m, s), c: cell(m, s)}; });
      return {m: m, cells: cells, rel: cells.some(function(x){ return x.fit || x.c.n; })};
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
        var cls = (x.fit ? ' is-fit' : '') + (x.c.n ? ' is-used' : '') + (x.c.n && !x.fit ? ' is-off' : '');
        var tip = L.stepTitle(x.s) + (x.fit ? ' · กำหนดว่าเหมาะ' : '') + (x.c.n ? ' · ใช้จริง ' + x.c.n + ' Lot, ขวดที่ผ่านมือ ' + n(x.c.inQty) +
          ', ปนเปื้อน ' + pct(x.c.contam, x.c.inQty) + (x.c.good ? ', อัตราขยาย ' + (Math.round(x.c.made / x.c.good * 100) / 100) + '×' : '') : '');
        return '<td class="num lab-med-cell' + cls + '" title="' + esc(tip) + '">' + val(x.c) + '</td>';
      }).join('') + '</tr>';
    }).join('') : '<tr><td colspan="' + (STEPS.length + 1) + '"><div class="adm-empty">ยังไม่มีสูตรที่กำหนดหรือใช้กับสายพันธุ์นี้</div></td></tr>') + '</tbody></table>';
  }

  // ---------- รายละเอียดสูตร ----------
  function renderDetail(name){
    var m = byName(name); CURM = m;
    if (!m) {
      $('med-title').textContent = 'ไม่พบสูตรอาหาร'; $('med-meta').textContent = name;
      ['med-facts', 'med-ing', 'med-fit', 'med-use'].forEach(function(id){ $(id).innerHTML = ''; });
      $('med-edit-btn').hidden = true; return;
    }
    $('med-edit-btn').hidden = !canWrite();
    $('med-title').textContent = m.name;
    $('med-meta').innerHTML = [m.code ? '<span>รหัส <b>' + esc(m.code) + '</b></span>' : '',
      '<span>สูตรพื้นฐาน <b>' + esc(m.base || 'ไม่ระบุ') + '</b></span>',
      m.active === false ? '<span class="rr-pill lab-med-pill-off">ปิดใช้งาน</span>' : '<span class="rr-pill is-ok">ใช้งาน</span>',
      m.updated_at ? '<span>แก้ไขล่าสุด <b>' + L.dmy(m.updated_at.slice(0, 10)) + '</b>' + (m.updated_by ? ' โดย ' + esc(m.updated_by) : '') + '</span>' : '<span>ข้อมูลเดิม (ยังไม่เคยแก้ไขผ่านหน้านี้)</span>'
    ].filter(Boolean).join('');
    var u = USE[m.name], used = u ? Object.keys(u.lots).length : 0, live = u ? Object.keys(u.live).length : 0;
    $('med-facts').innerHTML =
      L.tile('ค่า pH', m.ph != null ? esc(num(m.ph)) : '—', m.ph != null ? 'ปรับก่อนนึ่งฆ่าเชื้อ' : 'ยังไม่ระบุ — กด "แก้ไขสูตร" เพื่อเพิ่ม') +
      L.tile('ปริมาตรอาหารต่อขวด', m.fill_ml != null ? esc(num(m.fill_ml)) + ' มล.' : '—', m.fill_ml != null ? 'เทอาหารลงขวดละ' : 'ยังไม่ระบุ') +
      L.tile('ใช้กับ Lot', n(used) + ' Lot', 'อยู่ในห้อง LAB ตอนนี้ ' + n(live) + ' Lot');
    // ส่วนประกอบ
    var ing = m.ingredients || [];
    $('med-ing-chip').textContent = (ing.length + (m.base ? 1 : 0)) + ' รายการ';
    $('med-ing').innerHTML = '<table class="rr-data-table lab-med-ing"><thead><tr><th>ประเภท</th><th>สาร</th><th class="num">ความเข้มข้น</th></tr></thead><tbody>' +
      (m.base ? '<tr><td>สูตรพื้นฐาน</td><td><b>' + esc(m.base) + '</b></td><td class="num">ตามสูตร</td></tr>' : '') +
      (ing.length ? ing.map(function(i){
        return '<tr><td>' + esc(kindName(i.kind)) + '</td><td><b>' + esc(i.name) + '</b></td><td class="num">' + esc(num(i.amount)) + ' ' + esc(i.unit) + '</td></tr>';
      }).join('') : '<tr><td colspan="3"><div class="adm-empty">ยังไม่มีรายการสาร</div></td></tr>') + '</tbody></table>';
    // เหมาะกับ
    var fs = m.fit_steps || [];
    $('med-fit').innerHTML =
      '<div class="lab-med-fit-row"><span class="lab-med-fit-label">ขั้นที่เหมาะ</span><div class="lab-med-steps">' + STEPS.map(function(s){
        return '<span class="lab-med-step' + (fs.indexOf(s) >= 0 ? ' is-on' : '') + '" title="' + esc(L.stepTitle(s)) + '">' + esc(L.stepLabel(s)) + '</span>'; }).join('') + '</div>' +
        (fs.length ? '' : '<span class="lab-med-muted">ยังไม่ระบุ</span>') + '</div>' +
      '<div class="lab-med-fit-row"><span class="lab-med-fit-label">สายพันธุ์ที่เหมาะ</span><div class="lab-med-chiplist">' +
        ((m.fit_varieties || []).length ? (m.fit_varieties.indexOf('*') >= 0 ? '<span class="rr-panel-chip">ทุกสายพันธุ์</span>' :
          m.fit_varieties.map(function(c){ return '<span class="rr-panel-chip">' + esc(L.varietyName(c)) + '</span>'; }).join('')) : '<span class="lab-med-muted">ยังไม่ระบุ</span>') + '</div></div>' +
      '<div class="lab-med-fit-row"><span class="lab-med-fit-label">หมายเหตุ</span><div>' + (m.note ? esc(m.note) : '<span class="lab-med-muted">—</span>') + '</div></div>';
    // ผลการใช้งานจริง
    var cells = u ? Object.keys(u.cells).map(function(k){ return u.cells[k]; }) : [];
    cells.sort(function(a, b){ return L.varietyName(a.variety).localeCompare(L.varietyName(b.variety), 'th') || STEPS.indexOf(a.step) - STEPS.indexOf(b.step); });
    $('med-use-chip').textContent = n(used) + ' Lot';
    $('med-use').innerHTML = '<table class="rr-data-table lab-med-use"><thead><tr><th>สายพันธุ์</th><th>ขั้น</th><th class="num">Lot</th><th class="num">ขวดที่ผ่านมือ</th><th class="num">คงเหลือ</th><th class="num">ปนเปื้อน</th><th class="num">เสียอื่น</th><th class="num">อัตราขยาย (ย้ายออก)</th><th>เทียบกับที่กำหนด</th></tr></thead><tbody>' +
      (cells.length ? cells.map(function(c){
        var ids = Object.keys(c.lots), fit = c.step != null && L.mediumFits(m, c.variety, c.step);
        var declared = fs.length && (m.fit_varieties || []).length;
        return '<tr><td>' + esc(L.varietyName(c.variety)) + '</td><td>' + esc(c.step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + L.stepLabel(c.step) + ' ' + L.stepName(c.step)) + '</td>' +
          '<td class="num" title="' + esc(ids.join(', ')) + '">' + n(ids.length) + '</td><td class="num">' + n(c.inQty) + '</td><td class="num">' + n(c.live) + '</td>' +
          '<td class="num">' + (c.contam ? n(c.contam) + ' <span class="lab-med-muted">(' + pct(c.contam, c.inQty) + ')</span>' : '—') + '</td>' +
          '<td class="num">' + (c.other ? n(c.other) + ' <span class="lab-med-muted">(' + pct(c.other, c.inQty) + ')</span>' : '—') + '</td>' +
          '<td class="num">' + (c.good ? (Math.round(c.made / c.good * 100) / 100) + '× <span class="lab-med-muted">(' + n(c.good) + '→' + n(c.made) + ')</span>' : '—') + '</td>' +
          '<td>' + (!declared ? '<span class="lab-med-muted">ยังไม่กำหนด</span>' : fit ? '<span class="rr-pill is-ok">ตามที่กำหนด</span>' : '<span class="rr-pill is-wip">นอกที่กำหนด</span>') + '</td></tr>';
      }).join('') : '<tr><td colspan="9"><div class="adm-empty">ยังไม่มี Lot ที่บันทึกสูตรนี้</div></td></tr>') + '</tbody></table>';
  }

  // ---------- Modal สร้าง / แก้ไข ----------
  var modal = $('lab-med-modal'), editing = null, activeOn = true;
  L.bindModal(modal);
  function ingRow(i){
    i = i || {kind: 'pgr', unit: 'mg/L'};
    return '<div class="lab-med-row"><select class="dept-focus-select psl-select" data-f="kind" aria-label="ประเภท">' +
      KINDS.map(function(k){ return opt(k[0], k[1], k[0] === (i.kind || 'other')); }).join('') + '</select>' +
      '<input type="text" maxlength="80" list="mf-chems" placeholder="ชื่อสาร" data-f="name" aria-label="ชื่อสาร" value="' + esc(i.name || '') + '">' +
      '<input type="number" min="0" step="any" inputmode="decimal" placeholder="0" data-f="amount" aria-label="ปริมาณ" value="' + esc(num(i.amount)) + '">' +
      '<select class="dept-focus-select psl-select" data-f="unit" aria-label="หน่วย">' + UNITS.concat(UNITS.indexOf(i.unit) < 0 && i.unit ? [i.unit] : [])
        .map(function(u){ return opt(u, u, u === i.unit); }).join('') + '</select>' +
      '<button type="button" class="btn" data-del aria-label="ลบสารนี้">✕</button></div>';
  }
  function ingItems(){
    return [].map.call($('mf-ing-rows').querySelectorAll('.lab-med-row'), function(r){
      function f(k){ return r.querySelector('[data-f="' + k + '"]').value.trim(); }
      return {kind: f('kind'), name: f('name'), amount: f('amount'), unit: f('unit')};
    }).filter(function(i){ return i.name || i.amount; });
  }
  function chip(v, label, on){ return '<button type="button" class="btn' + (on ? ' btn-primary' : '') + '" data-v="' + esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(label) + '</button>'; }
  function picked(box){ return [].map.call(box.querySelectorAll('[aria-pressed="true"]'), function(b){ return b.getAttribute('data-v'); }); }
  function setActive(on){
    activeOn = on;
    [].forEach.call($('mf-active').querySelectorAll('[data-active]'), function(b){
      var x = (b.getAttribute('data-active') === '1') === on; b.classList.toggle('btn-primary', x); b.setAttribute('aria-pressed', x ? 'true' : 'false');
    });
  }
  function openEdit(m){
    editing = m;
    $('lab-med-form').reset(); $('mf-error').textContent = '';
    $('lab-med-title').textContent = m ? 'แก้ไขสูตรอาหาร' : 'สร้างสูตรอาหารใหม่';
    $('mf-name').value = m ? m.name : ''; $('mf-code').value = (m && m.code) || ''; $('mf-base').value = m ? (m.base || '') : 'MS';
    $('mf-ph').value = m && m.ph != null ? num(m.ph) : ''; $('mf-fill').value = m && m.fill_ml != null ? num(m.fill_ml) : '';
    $('mf-note').value = (m && m.note) || '';
    var ing = (m && m.ingredients) || [];
    $('mf-ing-rows').innerHTML = (ing.length ? ing : [null]).map(ingRow).join('');
    var fs = (m && m.fit_steps) || [], fv = (m && m.fit_varieties) || [];
    $('mf-steps').innerHTML = STEPS.map(function(s){ return chip(s, 'ขั้นที่ ' + L.stepLabel(s), fs.indexOf(s) >= 0); }).join('');
    $('mf-vars').innerHTML = chip('*', 'ทุกสายพันธุ์', fv.indexOf('*') >= 0) +
      varietyOpts().map(function(v){ return chip(v.code, L.varietyName(v.code), fv.indexOf(v.code) >= 0); }).join('');
    setActive(!m || m.active !== false);
    modal.hidden = false; $('mf-name').focus();
  }
  $('med-new-btn').addEventListener('click', function(){ openEdit(null); });
  $('med-edit-btn').addEventListener('click', function(){ if (CURM) openEdit(CURM); });
  $('mf-ing-add').addEventListener('click', function(){
    $('mf-ing-rows').insertAdjacentHTML('beforeend', ingRow()); $('mf-ing-rows').lastElementChild.querySelector('[data-f="name"]').focus();
  });
  $('mf-ing-rows').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-del]'); if (!b) return;
    if ($('mf-ing-rows').children.length > 1) b.closest('.lab-med-row').remove(); else b.closest('.lab-med-row').outerHTML = ingRow();
  });
  $('mf-steps').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-v]'); if (!b) return;
    var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('btn-primary', on);
  });
  $('mf-vars').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-v]'); if (!b) return;
    var on = b.getAttribute('aria-pressed') !== 'true', all = b.getAttribute('data-v') === '*';
    // "ทุกสายพันธุ์" กับสายพันธุ์รายตัวเลือกพร้อมกันไม่ได้
    [].forEach.call($('mf-vars').querySelectorAll('[data-v]'), function(x){
      var self = x === b, other = (x.getAttribute('data-v') === '*') !== all;
      if (self || (on && other)) { var v = self ? on : false; x.setAttribute('aria-pressed', v ? 'true' : 'false'); x.classList.toggle('btn-primary', v); }
    });
  });
  $('mf-active').addEventListener('click', function(ev){ var b = ev.target.closest('[data-active]'); if (b) setActive(b.getAttribute('data-active') === '1'); });
  $('mf-autoname').addEventListener('click', function(){
    var parts = ingItems().filter(function(i){ return i.kind !== 'carbon' && i.kind !== 'gel' && i.name && i.amount; })
      .map(function(i){ return num(i.amount) + ' ' + i.unit + ' ' + i.name.replace(/^Activated charcoal \(AC\)$/, 'AC'); });
    var base = $('mf-base').value.trim();
    var v = [base].concat(parts).filter(Boolean).join(' + ');
    if (v) $('mf-name').value = v; else $('mf-error').textContent = 'กรอกสูตรพื้นฐานหรือสารที่เติมก่อน';
  });
  $('mf-save').addEventListener('click', function(){
    var name = $('mf-name').value.trim(), ph = $('mf-ph').value.trim(), items = ingItems();
    var bad = items.filter(function(i){ return !i.name || !(+i.amount > 0); })[0];
    var err = !name ? 'กรุณาระบุชื่อสูตร' : ph && !(+ph >= 0 && +ph <= 14) ? 'ค่า pH ต้องอยู่ระหว่าง 0–14' :
      bad ? (!bad.name ? 'กรุณาระบุชื่อสารให้ครบทุกแถว' : 'ปริมาณของ ' + bad.name + ' ต้องเป็นตัวเลขมากกว่า 0') :
      media().some(function(m){ return m.name === name && m !== editing; }) ? 'มีสูตรชื่อนี้อยู่แล้ว' : '';
    $('mf-error').textContent = err; if (err) return;
    var data = {name: name, code: $('mf-code').value.trim(), base: $('mf-base').value.trim(), ph: ph,
      fill_ml: $('mf-fill').value.trim(), note: $('mf-note').value.trim(), active: activeOn,
      ingredients: items.map(function(i){ return {kind: i.kind, name: i.name, amount: +i.amount, unit: i.unit}; }),
      fit_steps: picked($('mf-steps')), fit_varieties: picked($('mf-vars'))};
    var btn = $('mf-save'); btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
    rpc('lab_save_medium', {p_email: L.me().email, p_bu: L.BU, p_old_name: editing ? editing.name : null, p_data: data}).then(function(r){
      btn.disabled = false; btn.textContent = 'บันทึกสูตร';
      if (r.error) throw r.error;
      var fromPrep = newFromPrep; newFromPrep = null;
      modal.hidden = true;
      L.toast((editing ? 'แก้ไข' : 'สร้าง') + 'สูตร "' + r.data + '" แล้ว');
      // สร้างจากฟอร์มเตรียมอาหาร → กลับไปฟอร์มเดิมพร้อมเลือกสูตรใหม่ (ไม่ไปหน้ารายละเอียดสูตร)
      if (fromPrep) return L.reload().then(function(){ fromPrep(r.data); });
      var go = link(r.data);
      return L.reload().then(function(){ if (location.hash !== go) location.hash = go; });
    }).catch(function(e){ btn.disabled = false; btn.textContent = 'บันทึกสูตร'; $('mf-error').textContent = L.errText(e); });
  });

  // ================= การเตรียมอาหาร =================
  var PREP_SEL = '__new__', newFromPrep = null, CURP = null;
  function preps(){ return (L.data().media_preps || []).slice(); }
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
      if (q && (r.prep_id + ' ' + r.medium + ' ' + (r.preparer || '')).toLowerCase().indexOf(q) < 0) return false;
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
    var r = x.prep, m = byName(r.medium);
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
    $('prep-weigh-sub').textContent = 'คำนวณจากส่วนประกอบของสูตรตอนนี้ × ' + num(r.volume_l) + ' ลิตร';
    $('prep-weigh').innerHTML = weighTable(m, +r.volume_l);
  }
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
  var pModal = $('lab-prep-modal'), pEditing = null, pDateReset = L.dateField($('pf-date')), pBottlesTouched = false, pPrevMedium = '';
  // ปิดฟอร์มเอง (ไม่ใช้ bindModal) — กด Esc ในฟอร์มสร้างสูตรที่เปิดซ้อนอยู่ต้องไม่ปิดฟอร์มนี้ไปด้วย
  [].forEach.call(pModal.querySelectorAll('[data-close]'), function(b){ b.addEventListener('click', function(){ pModal.hidden = true; }); });
  pModal.addEventListener('click', function(ev){ if (ev.target === pModal) pModal.hidden = true; });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && !pModal.hidden && modal.hidden && !newFromPrep) pModal.hidden = true; });
  $('lab-prep-form').addEventListener('input', function(){ $('pf-error').textContent = ''; });
  L.segInit($('pf-size'));
  function prepMediumOptions(keep){
    var list = media().filter(function(m){ return m.active !== false || m.name === keep; })
      .sort(function(a, b){ return a.name.localeCompare(b.name, 'en', {numeric: true}); });
    return opt('', '— เลือกสูตรอาหาร —', !keep) + list.map(function(m){
      return opt(m.name, m.name + (m.code ? ' (' + m.code + ')' : '') + (m.active === false ? ' (ปิดใช้งาน)' : ''), m.name === keep); }).join('') +
      opt(PREP_SEL, '+ สร้างสูตรใหม่…');
  }
  function suggestBottles(){
    var v = +$('pf-volume').value, f = +$('pf-fill').value, s = v > 0 && f > 0 ? Math.floor(v * 1000 / f) : null;
    $('pf-bottles-hint').textContent = s ? 'คำนวณได้ประมาณ ' + n(s) + ' ขวด (' + num(v) + ' ลิตร ÷ ' + num(f) + ' มล.)' : '';
    if (s && !pBottlesTouched) $('pf-bottles').value = s;
  }
  function syncWeigh(){ $('pf-weigh').innerHTML = weighTable(byName($('pf-medium').value), +$('pf-volume').value || 0); }
  function onMedium(){
    var v = $('pf-medium').value;
    if (v === PREP_SEL) {
      // สร้างสูตรใหม่ทับฟอร์มนี้ — บันทึกแล้วกลับมาเลือกให้ / ยกเลิกแล้วคืนค่าเดิม
      newFromPrep = function(name){ $('pf-medium').innerHTML = prepMediumOptions(name); pPrevMedium = name; onMedium(); };
      $('pf-medium').value = pPrevMedium;
      openEdit(null);
      return;
    }
    pPrevMedium = v;
    var m = byName(v);
    if (m && m.fill_ml != null && !pEditing) { $('pf-fill').value = num(m.fill_ml); suggestBottles(); }
    syncWeigh();
  }
  // ปิดฟอร์มสูตรโดยไม่บันทึก → ไม่ต้องรอผลจากฟอร์มสูตรแล้ว
  new MutationObserver(function(){ if (modal.hidden) setTimeout(function(){ if (modal.hidden) newFromPrep = null; }, 0); })
    .observe(modal, {attributes: true, attributeFilter: ['hidden']});
  function openPrep(x){
    var r = x && x.prep; pEditing = r || null; pBottlesTouched = !!r;
    $('lab-prep-form').reset(); $('pf-error').textContent = '';
    $('lab-prep-title').textContent = r ? 'แก้ไขการเตรียมอาหาร ' + r.prep_id : 'บันทึกการเตรียมอาหาร';
    $('pf-save').textContent = r ? 'บันทึกการแก้ไข' : 'บันทึก';
    $('pf-medium').innerHTML = prepMediumOptions(r ? r.medium : ''); pPrevMedium = r ? r.medium : '';
    pDateReset();
    if (r) {
      $('pf-date').value = r.prepared_on; $('pf-date').dispatchEvent(new Event('change'));
      $('pf-volume').value = num(r.volume_l); $('pf-fill').value = r.fill_ml != null ? num(r.fill_ml) : '';
      $('pf-bottles').value = r.bottles; $('pf-ph').value = r.ph != null ? num(r.ph) : '';
      $('pf-by').value = r.preparer || ''; $('pf-note').value = r.note || '';
    } else $('pf-by').value = L.me().name || '';
    L.segSet($('pf-size'), r ? r.bottle_size : '8 oz');
    // ใช้ไปแล้ว → เปลี่ยนสูตร/ขนาดขวดไม่ได้ (ฐานข้อมูลตรวจซ้ำ)
    var used = x && x.used > 0;
    $('pf-medium').disabled = used;
    [].forEach.call($('pf-size').querySelectorAll('button'), function(b){ b.disabled = used; });
    $('pf-bottles').min = used ? x.used : 1;
    $('pf-bottles-hint').textContent = used ? 'ใช้ไปแล้ว ' + n(x.used) + ' ขวด — จำนวนขวดต้องไม่น้อยกว่านี้' : '';
    syncWeigh();
    pModal.hidden = false; (used ? $('pf-volume') : $('pf-medium')).focus();
  }
  $('prep-new-btn').addEventListener('click', function(){ openPrep(null); });
  $('pf-medium').addEventListener('change', onMedium);
  ['pf-volume', 'pf-fill'].forEach(function(id){ $(id).addEventListener('input', function(){ if (!(CURP && pEditing && CURP.used > 0)) suggestBottles(); syncWeigh(); }); });
  $('pf-bottles').addEventListener('input', function(){ pBottlesTouched = true; });
  $('pf-save').addEventListener('click', function(){
    var med = $('pf-medium').value, d = $('pf-date').value, vol = $('pf-volume').value.trim(), fill = $('pf-fill').value.trim(),
        bt = L.intOf($('pf-bottles')), ph = $('pf-ph').value.trim(), size = $('pf-size').getAttribute('data-value'), by = $('pf-by').value.trim();
    var P = pEditing ? L.prepInfo()[pEditing.prep_id] : null;
    var err = !med || med === PREP_SEL ? 'กรุณาเลือกสูตรอาหาร' : !d ? 'กรุณาระบุวันที่เตรียม' : d > L.today() ? 'วันที่เตรียมต้องไม่เกินวันนี้' :
      !(+vol > 0) ? 'ปริมาตรที่เตรียมต้องมากกว่า 0 ลิตร' : !size ? 'กรุณาเลือกขนาดขวด' : fill && !(+fill > 0) ? 'ปริมาตรต่อขวดต้องมากกว่า 0' :
      !bt ? 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0' : P && bt < P.used ? 'ใช้ไปแล้ว ' + n(P.used) + ' ขวด — จำนวนขวดต้องไม่น้อยกว่านี้' :
      ph && !(+ph >= 0 && +ph <= 14) ? 'ค่า pH ต้องอยู่ระหว่าง 0–14' : !by ? 'กรุณาระบุผู้เตรียม' : '';
    $('pf-error').textContent = err; if (err) return;
    var btn = $('pf-save'), label = btn.textContent; btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
    rpc('lab_save_prep', {p_email: L.me().email, p_bu: L.BU, p_prep_id: pEditing ? pEditing.prep_id : null,
      p_data: {medium: med, prepared_on: d, volume_l: vol, bottle_size: size, fill_ml: fill, bottles: bt, ph: ph, preparer: by, note: $('pf-note').value.trim()}}).then(function(r){
      btn.disabled = false; btn.textContent = label;
      if (r.error) throw r.error;
      pModal.hidden = true;
      L.toast((pEditing ? 'แก้ไข ' : 'บันทึกการเตรียมอาหาร ') + r.data + ' แล้ว' + (!pEditing && d !== L.today() ? ' (บันทึกย้อนหลัง)' : ''));
      tab = 'prep';
      return L.reload();
    }).catch(function(e){ btn.disabled = false; btn.textContent = label; $('pf-error').textContent = L.errText(e); });
  });

  window.pslMedia = {route: route};
  // lab.js อาจโหลดข้อมูลเสร็จและ route ไปก่อนไฟล์นี้โหลด — เปิดตรงที่ #media / #prep จึงต้อง render เองอีกครั้ง
  if (L.data() && /^#(media(\/|$)|prep\/)/.test(location.hash)) route(location.hash);
})();
