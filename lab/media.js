/* media.js — เมนู "เตรียมอาหารพืช" ในหน้า /lab/ — #media (แท็บ การเตรียมอาหาร / สรุปตามสายพันธุ์และขั้นตอน; รายการสูตรอยู่หน้าตั้งสูตร #recipes), #media/<ชื่อสูตร> (รายละเอียดสูตร),
   #prep/<เลขที่> (รายละเอียดการเตรียมอาหาร), #prep-new[/<สูตร>] · #prep-edit/<เลขที่> (หน้าเต็มบันทึกการเตรียม + แบบร่างอัตโนมัติใน localStorage)
   - แท็บ "ตารางสูตรอาหาร" = สารและปริมาณของทุกสูตรที่ใช้งาน คำนวณตามลิตรที่จะเตรียม (ผู้ใช้สั่ง 2026-11-10)
   - การเตรียมอาหาร = ตาราง rnd_media_preps (migration 0024/0025) — เก็บสูตรพื้นฐาน + สารที่ใส่จริง (mg/g/mL ตามปริมาตรที่เตรียม)
     บันทึกผ่าน RPC lab_save_prep / lab_delete_prep — ใช้ไป/คงเหลือคำนวณใน lab.js (prepInfo) จาก Lot/การย้ายขั้นที่เลือกครั้งที่เตรียม
   - สูตรอาหาร (rnd_media) ตั้ง/แก้ได้เฉพาะหน้า "ตั้งสูตรอาหาร" (lab/recipes.js, สิทธิ์ lab_recipe — migration 0032)
     ผู้เตรียมเลือกสูตรเท่านั้น: ปริมาณ = สูตร × ลิตร, เช็คลิสต์ติ๊กทีละสาร (ต้องครบ), จุดควบคุม pH (สอบเทียบเครื่อง, pH ก่อน/หลังปรับ, สารที่ใช้ปรับ,
     pH หลังปรับต้องอยู่ในช่วงของสูตร) — ฐานข้อมูลตรวจซ้ำใน lab_save_prep
   - "ใช้จริง" ไม่ได้เก็บแยก: คำนวณจากตำแหน่งขวดของทุก Lot (ledger ใน lab.js) — ตำแหน่งที่มีสูตรอาหาร (ยอดยกมา/สร้าง Lot/ย้ายขั้น)
     นับเป็นการใช้สูตรนั้นกับสายพันธุ์ของ Lot × ขั้นของตำแหน่ง → ขวดที่ผ่านมือ / ปนเปื้อน / เสียอื่น / อัตราขยายตอนย้ายออก
   - โหลดหลัง lab.js เสมอ (ใช้ window.pslLab) — lab.js เรียก window.pslMedia.route(hash) ทุกครั้งที่ route */
(function(){
  var L = window.pslLab;
  if (!L) return;
  var $ = function(id){ return document.getElementById(id); };
  var esc = L.esc, n = L.n, opt = L.opt, STEPS = L.STEPS;
  var KINDS = [['pgr', 'สารควบคุมการเจริญเติบโต'], ['carbon', 'น้ำตาล'], ['gel', 'วุ้น'], ['vitamin', 'วิตามิน/สารอินทรีย์'], ['other', 'อื่นๆ']];
  var tab = 'prep', USE = null;

  function kindName(k){ var x = KINDS.filter(function(r){ return r[0] === k; })[0]; return x ? x[1] : 'อื่นๆ'; }
  function num(v){ return v == null || v === '' ? '' : String(+(+v).toFixed(3)); }
  function pct(a, b){ return b ? (Math.round(a / b * 1000) / 10) + '%' : '—'; }
  function media(){ return (L.data().media || []).slice(); }
  function byName(name){ return media().filter(function(m){ return m.name === name; })[0] || null; }
  function link(name){ return '#media/' + encodeURIComponent(name); }
  function canWrite(){ var me = L.me(); return !!(me && me.canWrite); }
  var CURM = null; // ชื่อสูตรที่กำลังเปิดหน้ารายละเอียด (ปุ่มลบสูตรของ Admin)
  function rpc(name, args){ return (window.pslStaff ? window.pslStaff.client : window.sb).rpc(name, args); }
  function amt(i){ return num(i.amount) + (i.amount_max != null ? '–' + num(i.amount_max) : ''); }
  function ingText(i){ return esc(i.name) + ' ' + esc(amt(i)) + ' ' + esc(i.unit || ''); }
  function muted(t){ return '<span class="lab-med-muted">' + t + '</span>'; }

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
    var pn = hash && /^#prep-new(?:\/(.+))?$/.exec(hash), pe = hash && /^#prep-edit\/(.+)$/.exec(hash);
    if (!(pn || pe)) { flushDraft(); pageKey = null; }    // ออกจากหน้าบันทึก: เขียนแบบร่างที่ค้างก่อนซ่อนหน้า
    $('lab-media').hidden = !list; $('lab-medium').hidden = !m; $('lab-prep').hidden = !pp; $('lab-prep-edit').hidden = !(pn || pe);
    if (!hash) return;
    USE = usage();
    $('prep-new-btn').hidden = !canWrite();
    if (pn || pe) openPage(pn ? 'new' : 'edit:' + decodeURIComponent(pe[1]), pn && pn[1] ? decodeURIComponent(pn[1]) : null);
    else if (pp) renderPrep(decodeURIComponent(pp[1])); else if (m) renderDetail(decodeURIComponent(m[1])); else renderList();
  }

  // ---------- หน้ารวม ----------
  function renderList(){
    var all = media(), P = L.prepInfo(), pr = preps(), month = L.today().slice(0, 7);
    var leftRows = Object.keys(P).map(function(k){ return P[k]; }).filter(function(x){ return x.left > 0; });
    var inLab = all.filter(function(m){ return USE[m.name] && Object.keys(USE[m.name].live).length; }).length;
    $('med-stats').innerHTML =
      L.tile('สูตรอาหารทั้งหมด', n(all.length) + ' สูตร', 'มีรหัส M### ' + n(all.filter(function(m){ return /^M\d+$/.test(m.code || ''); }).length) + ' สูตร · ตั้งสูตรโดยหัวหน้าห้องแล็ป') +
      L.tile('การเตรียมอาหาร', n(pr.length) + ' ครั้ง', 'เดือนนี้ ' + n(pr.filter(function(r){ return r.prepared_on.slice(0, 7) === month; }).length) + ' ครั้ง') +
      L.tile('อาหารที่เตรียมไว้คงเหลือ', n(leftRows.reduce(function(t, x){ return t + x.left; }, 0)) + ' ขวด', 'จาก ' + n(leftRows.length) + ' ครั้งที่เตรียมที่ยังมีขวดเหลือ') +
      L.tile('สูตรที่ใช้อยู่ใน LAB ตอนนี้', n(inLab) + ' สูตร', 'มีขวดของ Lot ที่ยังอยู่ในห้อง LAB ใช้สูตรนี้');
    [].forEach.call(document.querySelectorAll('[data-med-tab]'), function(b){ b.setAttribute('aria-selected', b.getAttribute('data-med-tab') === tab ? 'true' : 'false'); });
    $('med-tab-prep').hidden = tab !== 'prep'; $('med-tab-fit').hidden = tab !== 'fit'; $('med-tab-table').hidden = tab !== 'table';
    syncDraftNote();
    if (tab === 'prep') renderPreps(); else if (tab === 'table') renderTable(); else renderFit();
  }
  function varietyOpts(){
    return (L.data().varieties || []).filter(function(v){ return v.active !== false; })
      .sort(function(a, b){ return (a.th_name || a.sci_name).localeCompare(b.th_name || b.sci_name, 'th'); });
  }
  [].forEach.call(document.querySelectorAll('[data-med-tab]'), function(b){
    b.addEventListener('click', function(){ tab = b.getAttribute('data-med-tab'); renderList(); });
  });

  // ---------- ตารางสูตรอาหาร (ผู้ใช้สั่ง 2026-11-10): ให้ผู้เตรียมเปิดดูว่าสูตรไหนใช้สารอะไร ปริมาณเท่าไร ----------
  var PHASE_ORDER = [['Initiation', 'ขั้นที่ 1–4'], ['Multiplication', 'ขั้นที่ 5–9'], ['Callus', ''], ['Rooting', 'ขั้นที่ 10B']];
  var tableInit = false;
  function codeNo(m){ var x = /^M(\d+)$/.exec(m.code || m.name || ''); return x ? +x[1] : 1e9; }
  function renderTable(){
    if (!tableInit) {
      tableInit = true;
      $('rtab-phase').innerHTML = opt('', 'ช่วงที่ใช้: ทั้งหมด') + PHASE_ORDER.map(function(p){ return opt(p[0], 'ช่วงที่ใช้: ' + p[0] + (p[1] ? ' (' + p[1] + ')' : '')); }).join('');
      ['rtab-q', 'rtab-vol'].forEach(function(id){ $(id).addEventListener('input', renderTable); });   // ไม่ฟัง change: blur ตอนกดปุ่มในการ์ดจะวาดการ์ดใหม่จนคลิกหาย
      $('rtab-phase').addEventListener('change', renderTable);
    }
    var q = $('rtab-q').value.trim().toLowerCase(), ph = $('rtab-phase').value, vol = +$('rtab-vol').value, okVol = vol > 0;
    var all = media().filter(function(m){ return m.active !== false; });
    var rows = all.filter(function(m){
      if (ph && m.phase !== ph) return false;
      return !q || ((m.code || '') + ' ' + m.name + ' ' + (m.base || '') + ' ' + (m.ingredients || []).map(function(i){ return i.name; }).join(' ')).toLowerCase().indexOf(q) >= 0;
    }).sort(function(a, b){
      var pa = PHASE_ORDER.map(function(p){ return p[0]; }).indexOf(a.phase), pb = PHASE_ORDER.map(function(p){ return p[0]; }).indexOf(b.phase);
      pa = pa < 0 ? 9 : pa; pb = pb < 0 ? 9 : pb;
      return pa - pb || codeNo(a) - codeNo(b) || a.name.localeCompare(b.name, 'en', {numeric: true});
    });
    var V = okVol ? vol : 1, write = canWrite();
    $('rtab-shown').textContent = 'แสดง ' + n(rows.length) + ' จาก ' + n(all.length) + ' สูตรที่ใช้งาน' + (okVol ? ' · ปริมาณสำหรับ ' + num(vol) + ' ลิตร' : '');
    $('rtab-body').innerHTML = rows.length ? rows.map(function(m){
      var sc = scaled(m, V), main = sc.filter(function(i){ return i.kind !== 'gel'; }), gel = sc.filter(function(i){ return i.kind === 'gel'; });
      var stepTxt = (PHASE_ORDER.filter(function(p){ return p[0] === m.phase; })[0] || [])[1];
      function line(i){
        return '<li><span class="lab-rtab-name">' + esc(i.name) + '</span><b class="lab-rtab-amt">' + esc(amt(i)) + ' ' + esc(i.unit) + '</b>' +
          '<span class="lab-rtab-perl">' + esc(amt(i.perL)) + ' ' + esc(i.perL.unit) + '</span></li>';
      }
      return '<article class="lab-rtab-card">' +
        '<header><a class="adm-link lab-rtab-code" href="' + link(m.name) + '">' + esc(m.name) + '</a>' +
          (m.phase ? '<span class="rr-pill">' + esc(m.phase) + (stepTxt ? ' · ' + esc(stepTxt) : '') + '</span>' : '<span class="rr-pill is-wip">ยังไม่ระบุ Type</span>') + '</header>' +
        '<ul class="lab-rtab-list">' +
          '<li class="is-base"><span class="lab-rtab-name">' + esc(m.base || 'ไม่ระบุสูตรพื้นฐาน') + '</span><b class="lab-rtab-amt">สูตรพื้นฐาน</b><span class="lab-rtab-perl">สำหรับ ' + esc(num(V)) + ' ลิตร</span></li>' +
          main.map(line).join('') + (gel.length ? '<li class="lab-rtab-sep">เติมหลังปรับ pH</li>' + gel.map(line).join('') : '') + '</ul>' +
        '<footer><span>pH <b>' + (m.ph_min != null && m.ph_max != null ? esc(num(m.ph_min)) + '–' + esc(num(m.ph_max)) : 'ยังไม่กำหนด') + '</b>' +
          (m.ph != null ? ' (เป้าหมาย ' + esc(num(m.ph)) + ')' : '') + '</span>' +
          (m.fill_ml != null ? '<span>ขวดละ <b>' + esc(num(m.fill_ml)) + '</b> มล.</span>' : '') +
          (write ? '<a class="btn lab-rtab-go" href="#prep-new/' + encodeURIComponent(m.name) + '">เตรียมสูตรนี้</a>' : '') + '</footer>' +
        (m.note ? '<p class="lab-rtab-note">' + esc(m.note) + '</p>' : '') + '</article>';
    }).join('') : '<div class="adm-empty">ไม่พบสูตรที่ตรงกับตัวกรอง</div>';
  }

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
      return '<tr><td class="lab-med-matrix-name"><a class="adm-link" href="' + link(r.m.name) + '">' + esc(r.m.name) + '</a></td>' + r.cells.map(function(x){
        var tip = L.stepTitle(x.s) + (x.c.n ? ' · ใช้จริง ' + x.c.n + ' Lot, ขวดที่ผ่านมือ ' + n(x.c.inQty) +
          ', ปนเปื้อน ' + pct(x.c.contam, x.c.inQty) + (x.c.good ? ', อัตราขยาย ' + (Math.round(x.c.made / x.c.good * 100) / 100) + '×' : '') : '');
        return '<td class="num lab-med-cell' + (x.c.n ? ' is-used' : '') + '" title="' + esc(tip) + '">' + val(x.c) + '</td>';
      }).join('') + '</tr>';
    }).join('') : '<tr><td colspan="' + (STEPS.length + 1) + '"><div class="adm-empty">ยังไม่มีสูตรที่ใช้กับสายพันธุ์นี้</div></td></tr>') + '</tbody></table>';
  }

  // ---------- รายละเอียดสูตร (ดูอย่างเดียว) ----------
  function renderDetail(name){
    // กลับ: ผู้ตั้งสูตร → หน้าตั้งสูตร, คนอื่น → เตรียมอาหารพืช
    var rc = !!(L.me() && L.me().canRecipe);
    $('med-back').setAttribute('href', rc ? '#recipes' : '#media'); $('med-back-text').textContent = rc ? 'กลับไปหน้าตั้งสูตรอาหาร' : 'กลับไปเตรียมอาหารพืช';
    var m = byName(name);
    CURM = null; $('med-del-btn').hidden = true;
    if (!m) {
      $('med-title').textContent = 'ไม่พบสูตรอาหาร'; $('med-meta').textContent = name;
      ['med-facts', 'med-ing', 'med-fit', 'med-preps', 'med-use'].forEach(function(id){ $(id).innerHTML = ''; });
      return;
    }
    CURM = m.name; $('med-del-btn').hidden = !(L.me().canRecipe && window.pslRecipes && !window.pslRecipes.used(m.name));
    var list = prepsOf(m.name), P = L.prepInfo(), first = list[list.length - 1];
    var lastPh = list.filter(function(r){ return r.ph != null; })[0], lastFill = list.filter(function(r){ return r.fill_ml != null; })[0];
    var left = list.reduce(function(t, r){ return t + Math.max(0, (P[r.prep_id] || {}).left || 0); }, 0);
    $('med-title').textContent = m.name;
    $('med-meta').innerHTML = [m.legacy_name ? '<span>ชื่อเดิม <b>' + esc(m.legacy_name) + '</b></span>' : '',
      m.phase ? '<span>ช่วงที่ใช้ <b>' + esc(m.phase) + '</b></span>' : '',
      '<span>สูตรพื้นฐาน <b>' + esc(m.base || 'ไม่ระบุ') + '</b></span>',
      m.source === 'recipe' ? '<span>ตั้งสูตรโดย <b>' + esc(m.created_by || '—') + '</b>' + (m.created_at ? ' · ' + L.dmy(m.created_at.slice(0, 10)) : '') + '</span>' :
      m.source === 'prep' ? '<span>สร้างจากการเตรียม' + (first ? ' <a class="adm-link" href="#prep/' + encodeURIComponent(first.prep_id) + '">' + esc(first.prep_id) + '</a>' : '') +
        (m.updated_at ? ' · ' + L.dmy(m.updated_at.slice(0, 10)) : '') + '</span>' : '<span>สูตรเดิม (ก่อนมีการบันทึกการเตรียม)</span>'
    ].filter(Boolean).join('');
    var u = USE[m.name], used = u ? Object.keys(u.lots).length : 0, live = u ? Object.keys(u.live).length : 0;
    var fill = m.fill_ml != null ? m.fill_ml : lastFill ? lastFill.fill_ml : null;
    $('med-facts').innerHTML =
      L.tile('ช่วง pH ของสูตร', m.ph_min != null && m.ph_max != null ? esc(num(m.ph_min)) + '–' + esc(num(m.ph_max)) : '—',
        (m.ph != null ? 'เป้าหมาย ' + esc(num(m.ph)) + ' · ' : '') + (lastPh ? 'วัดได้ล่าสุด ' + esc(num(lastPh.ph)) + ' (' + esc(lastPh.prep_id) + ')' : 'ยังไม่มีการวัด')) +
      L.tile('ปริมาตรอาหารต่อขวด', fill != null ? esc(num(fill)) + ' มล.' : '—', m.fill_ml != null ? 'ตามสูตร' : lastFill ? 'จากการเตรียม ' + esc(lastFill.prep_id) : 'ยังไม่มีการบันทึก') +
      L.tile('เตรียมแล้ว', n(list.length) + ' ครั้ง', list.length ? 'คงเหลือ ' + n(left) + ' ขวด' : 'ยังไม่เคยเตรียม') +
      L.tile('ใช้กับ Lot', n(used) + ' Lot', 'อยู่ในห้อง LAB ตอนนี้ ' + n(live) + ' Lot');
    // ส่วนประกอบต่อลิตร
    var ing = m.ingredients || [];
    $('med-ing-chip').textContent = (ing.length + (m.base ? 1 : 0)) + ' รายการ';
    $('med-ing').innerHTML = '<table class="rr-data-table lab-med-ing"><thead><tr><th>ประเภท</th><th>สาร</th><th class="num">ความเข้มข้น</th></tr></thead><tbody>' +
      (m.base ? '<tr><td>สูตรพื้นฐาน</td><td><b>' + esc(m.base) + '</b></td><td class="num">ตามสูตร</td></tr>' : '') +
      (ing.length ? ing.map(function(i){
        return '<tr><td>' + esc(kindName(i.kind)) + '</td><td><b>' + esc(i.name) + '</b></td><td class="num">' + esc(amt(i)) + ' ' + esc(i.unit) + '</td></tr>';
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
  var CURP = null;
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
        '<td><a class="adm-link lab-med-name" href="' + link(r.medium) + '">' + esc(r.medium) + '</a></td>' +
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
      L.tile('ปริมาตรที่เตรียม', esc(num(r.volume_l)) + ' ลิตร', r.checklist_ok ? 'ติ๊กเช็คลิสต์สารครบ' : 'บันทึกก่อนมีเช็คลิสต์') +
      L.tile('pH หลังปรับ', r.ph != null ? esc(num(r.ph)) : '—', phNote(r), r.ph != null && r.ph_min != null && (r.ph < r.ph_min || r.ph > r.ph_max) ? 'is-plain' : null);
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
        return '<tr><td><b>' + esc(i.name) + '</b> <span class="lab-med-muted">' + esc(kindName(i.kind)) + '</span></td><td class="num">' + esc(amt(i)) + ' ' + esc(i.unit) +
          '</td><td class="num">' + esc(amt({amount: i.amount / r.volume_l, amount_max: i.amount_max != null ? i.amount_max / r.volume_l : null})) + ' ' + esc(i.unit) + '/L</td></tr>';
      }).join('') : (r.base ? '' : '<tr><td colspan="3"><div class="adm-empty">ไม่ได้บันทึกสารที่ใส่</div></td></tr>')) + '</tbody></table>';
  }
  var AGENT = {none: 'ไม่ต้องปรับ', NaOH: 'ปรับด้วย NaOH', KOH: 'ปรับด้วย KOH', HCl: 'ปรับด้วย HCl'};
  function phNote(r){
    return [r.ph_before != null ? 'ก่อนปรับ ' + esc(num(r.ph_before)) : '', r.ph_agent ? esc(AGENT[r.ph_agent] || r.ph_agent) : '',
      r.ph_min != null && r.ph_max != null ? 'ช่วงของสูตร ' + esc(num(r.ph_min)) + '–' + esc(num(r.ph_max)) : '',
      r.ph_meter_ok ? 'สอบเทียบเครื่องแล้ว' : ''].filter(Boolean).join(' · ') || 'บันทึกก่อนมีจุดควบคุม pH';
  }
  // ---------- ลบสูตร: เฉพาะผู้มีสิทธิ์ตั้งสูตร (lab/recipes.js, lab_delete_recipe) ----------
  $('med-del-btn').addEventListener('click', function(){ if (CURM && window.pslRecipes) window.pslRecipes.del(CURM); });
  $('prep-edit-btn').addEventListener('click', function(){ if (CURP) location.hash = '#prep-edit/' + encodeURIComponent(CURP.prep.prep_id); });
  $('prep-del-btn').addEventListener('click', function(){
    if (!CURP || !confirm('ลบรายการเตรียมอาหาร ' + CURP.prep.prep_id + '?')) return;
    var id = CURP.prep.prep_id;
    rpc('lab_delete_prep', {p_email: L.me().email, p_bu: L.BU, p_prep_id: id}).then(function(r){
      if (r.error) throw r.error;
      L.toast('ลบรายการ ' + id + ' แล้ว'); tab = 'prep';
      return L.reload().then(function(){ location.hash = '#media'; });
    }).catch(function(e){ L.toast(L.errText(e), true); });
  });

  // ---------- Modal บันทึก/แก้ไขการเตรียมอาหาร (เลือกสูตรเท่านั้น — migration 0032) ----------
  // ปริมาณสาร = ความเข้มข้นต่อลิตรของสูตร × ลิตรที่เตรียม → เช็คลิสต์ติ๊กทีละสาร (ต้องครบ) → จุดควบคุม pH → เติมวุ้น
  var pModal = $('lab-prep-edit'), pEditing = null, pUsed = 0, pDateReset = L.dateField($('pf-date')), pBottlesTouched = false;
  var pageKey = null, saving = false;
  $('lab-prep-form').addEventListener('input', function(){ $('pf-error').textContent = ''; });
  L.segInit($('pf-size'));
  function prepMediumOptions(keep){
    var list = media().filter(function(m){ return m.active !== false || m.name === keep; }).sort(function(a, b){
      var x = /^M(\d+)$/.exec(a.code || ''), y = /^M(\d+)$/.exec(b.code || '');
      if (x && y) return +x[1] - +y[1]; if (x) return -1; if (y) return 1;
      return a.name.localeCompare(b.name, 'en', {numeric: true});
    });
    function o(m){ return opt(m.name, m.name + (m.base ? ' · ' + m.base : ''), m.name === keep); }
    var groups = [['Initiation', 'Initiation · เพาะเลี้ยงเริ่มต้น (ขั้นที่ 1–4)'], ['Multiplication', 'Multiplication · เพิ่มปริมาณ (ขั้นที่ 5–9)'], ['Callus', 'Callus · ชักนำแคลลัส'], ['Rooting', 'Rooting · เร่งราก (ขั้นที่ 10B)'], ['', 'ยังไม่ระบุช่วงที่ใช้']];
    return opt('', '— เลือกสูตรอาหาร —', !keep) + groups.map(function(g){
      var xs = list.filter(function(m){ return (m.phase || '') === g[0]; });
      return xs.length ? '<optgroup label="' + esc(g[1]) + '">' + xs.map(o).join('') + '</optgroup>' : '';
    }).join('');
  }
  var TO_PREP = {'mg/L': ['mg', 1], 'g/L': ['g', 1], 'mL/L': ['mL', 1], '%': ['g', 10]};   // ต้องตรงกับ lab_recipe_scale (0032)
  function scaled(m, vol){
    return (m.ingredients || []).filter(function(i){ return TO_PREP[i.unit]; }).map(function(i){
      var t = TO_PREP[i.unit], f = function(v){ return Math.round(+v * t[1] * vol * 1e6) / 1e6; };
      return {kind: i.kind, name: i.name, unit: t[0], amount: f(i.amount), amount_max: i.amount_max != null ? f(i.amount_max) : null, perL: i};
    });
  }
  // แก้ไขรายการเดิมโดยไม่เปลี่ยนสูตร/ปริมาตร → ฐานข้อมูลคงปริมาณเดิม (เช็คลิสต์ผ่านไปแล้วตอนบันทึกครั้งแรก)
  function keepOld(){ return !!(pEditing && $('pf-medium').value === pEditing.medium && +$('pf-volume').value === +pEditing.volume_l); }
  function checkRow(key, label, amount){
    return '<label class="lab-check-item"><input type="checkbox" data-chk="' + key + '"><span>' + label + '</span>' +
      (amount ? '<b class="lab-check-amt">' + amount + '</b>' : '') + '</label>';
  }
  function renderChecklist(){
    var m = byName($('pf-medium').value), vol = +$('pf-volume').value, old = keepOld();
    var main = '', gel = '';
    if (m && vol > 0) {
      var list = old ? (pEditing.ingredients || []).map(function(i){ return {kind: i.kind, name: i.name, unit: i.unit, amount: +i.amount, amount_max: i.amount_max}; }) : scaled(m, vol);
      var base = old ? pEditing.base : m.base;
      if (base) main += checkRow('base', 'สูตรพื้นฐาน <b>' + esc(base) + '</b> ตามสูตร สำหรับ ' + esc(num(vol)) + ' ลิตร', '');
      list.forEach(function(i, k){
        var row = checkRow('i' + k, '<b>' + esc(i.name) + '</b> <span class="lab-med-muted">' + esc(kindName(i.kind)) +
          (i.perL ? ' · ' + esc(amt(i.perL)) + ' ' + esc(i.perL.unit) : '') + '</span>', esc(amt(i)) + ' ' + esc(i.unit));
        if (i.kind === 'gel') gel += row; else main += row;
      });
    }
    $('pf-check').innerHTML = main;
    $('pf-gel').innerHTML = gel; $('pf-gel-box').hidden = !gel;
    $('pf-check-hint').textContent = !m || !(vol > 0) ? 'เลือกสูตรและใส่ปริมาตรที่เตรียมก่อน' :
      old ? 'ปริมาณตามที่บันทึกไว้ครั้งแรก (ไม่ได้เปลี่ยนสูตร/ปริมาตร)' : 'ติ๊กทีละรายการเมื่อชั่ง/ตวงและใส่แล้ว — ต้องครบทุกรายการจึงบันทึกได้';
    if (old && pEditing.checklist_ok !== false) [].forEach.call(pModal.querySelectorAll('[data-chk]'), function(c){ c.checked = true; });
    syncChecks();
  }
  function syncChecks(){
    function prog(box){ var all = box.querySelectorAll('[data-chk]'), on = box.querySelectorAll('[data-chk]:checked'); return [on.length, all.length]; }
    var a = prog($('pf-check')), g = prog($('pf-gel'));
    $('pf-check-prog').textContent = a[1] ? 'ติ๊กแล้ว ' + a[0] + '/' + a[1] : '';
    $('pf-check-prog').className = 'lab-check-prog' + (a[1] && a[0] === a[1] ? ' is-done' : '');
    $('pf-gel-prog').textContent = g[1] ? 'ติ๊กแล้ว ' + g[0] + '/' + g[1] : '';
    $('pf-gel-prog').className = 'lab-check-prog' + (g[1] && g[0] === g[1] ? ' is-done' : '');
    return a[1] > 0 && a[0] === a[1] && g[0] === g[1];
  }
  pModal.addEventListener('change', function(ev){ if (ev.target.matches('[data-chk]')) syncChecks(); });
  function syncRecipe(){
    var m = byName($('pf-medium').value);
    if (!m) { $('pf-recipe').innerHTML = ''; $('pf-ph-range').textContent = ''; syncPh(); return; }
    var hasRange = m.ph_min != null && m.ph_max != null;
    $('pf-recipe').innerHTML = [
      m.phase ? '<span>ช่วงที่ใช้ <b>' + esc(m.phase) + '</b></span>' : '',
      '<span>สูตรพื้นฐาน <b>' + esc(m.base || 'ไม่ระบุ') + '</b></span>',
      hasRange ? '<span>pH ที่ยอมรับ <b>' + esc(num(m.ph_min)) + '–' + esc(num(m.ph_max)) + '</b>' + (m.ph != null ? ' (เป้าหมาย ' + esc(num(m.ph)) + ')' : '') + '</span>'
        : '<span class="rr-pill is-wip">ยังไม่มีช่วง pH ของสูตร</span>',
      m.fill_ml != null ? '<span>ขวดละ <b>' + esc(num(m.fill_ml)) + '</b> มล.</span>' : ''].filter(Boolean).join('');
    $('pf-ph-range').textContent = hasRange ? 'ช่วงที่ยอมรับ ' + num(m.ph_min) + '–' + num(m.ph_max) + (m.ph != null ? ' · เป้าหมาย ' + num(m.ph) : '') : '';
    syncPh();
  }
  // สถานะ pH หลังปรับเทียบช่วงของสูตร → {ok, msg}
  function phState(){
    var m = byName($('pf-medium').value), v = $('pf-ph').value.trim(), b = $('pf-ph-before').value.trim();
    if (!m || v === '') return {ok: false, msg: ''};
    if (!(+v >= 0 && +v <= 14)) return {ok: false, msg: '<span class="rr-pill is-fail">ค่าไม่ถูกต้อง</span> pH ต้องอยู่ระหว่าง 0–14'};
    if (m.ph_min == null || m.ph_max == null) return {ok: true, msg: '<span class="rr-pill is-wip">บันทึกได้</span> สูตรนี้ยังไม่มีช่วง pH — บันทึกค่าที่วัดได้ไว้ก่อน'};
    if (+v < +m.ph_min || +v > +m.ph_max) {
      var dir = +v < +m.ph_min ? 'ต่ำกว่าช่วง — เติม NaOH/KOH ทีละน้อยแล้ววัดใหม่' : 'สูงกว่าช่วง — เติม HCl ทีละน้อยแล้ววัดใหม่';
      return {ok: false, msg: '<span class="rr-pill is-fail">นอกช่วง</span> pH ' + esc(num(v)) + ' ' + dir};
    }
    var moved = b !== '' && Math.abs(+b - +v) >= 0.01 && $('pf-ph-agent').value === 'none';
    return {ok: true, msg: '<span class="rr-pill is-ok">อยู่ในช่วง</span> pH ' + esc(num(v)) + ' อยู่ในช่วง ' + esc(num(m.ph_min)) + '–' + esc(num(m.ph_max)) +
      (moved ? ' · ค่าก่อน/หลังปรับต่างกัน — ระบุสารที่ใช้ปรับ' : '')};
  }
  function syncPh(){ var s = phState(); $('pf-ph-status').innerHTML = s.msg; return s; }
  ['pf-ph', 'pf-ph-before'].forEach(function(id){ $(id).addEventListener('input', syncPh); });
  $('pf-ph-agent').addEventListener('change', syncPh);
  function suggestBottles(){
    var v = +$('pf-volume').value, f = +$('pf-fill').value, s = v > 0 && f > 0 ? Math.floor(v * 1000 / f) : null;
    if (pUsed > 0) { $('pf-bottles-hint').textContent = 'ใช้ไปแล้ว ' + n(pUsed) + ' ขวด — จำนวนขวดต้องไม่น้อยกว่านี้'; return; }
    $('pf-bottles-hint').textContent = s ? 'คำนวณได้ประมาณ ' + n(s) + ' ขวด (' + num(v) + ' ลิตร ÷ ' + num(f) + ' มล.)' : '';
    if (s && !pBottlesTouched) $('pf-bottles').value = s;
  }
  function openPrep(x){
    var r = x && x.prep; pEditing = r || null; pUsed = x ? x.used : 0; pBottlesTouched = !!r;
    $('lab-prep-form').reset(); $('pf-error').textContent = '';
    $('lab-prep-title').textContent = r ? 'แก้ไขการเตรียมอาหาร ' + r.prep_id : 'บันทึกการเตรียมอาหาร';
    $('pf-save').textContent = r ? 'บันทึกการแก้ไข' : 'เตรียมเสร็จ บันทึก';
    $('pf-medium').innerHTML = prepMediumOptions(r ? r.medium : '');
    pDateReset();
    if (r) {
      $('pf-date').value = r.prepared_on; $('pf-date').dispatchEvent(new Event('change'));
      $('pf-volume').value = num(r.volume_l); $('pf-fill').value = r.fill_ml != null ? num(r.fill_ml) : '';
      $('pf-bottles').value = r.bottles; $('pf-ph').value = r.ph != null ? num(r.ph) : '';
      $('pf-ph-before').value = r.ph_before != null ? num(r.ph_before) : ''; $('pf-ph-agent').value = r.ph_agent || 'none';
      $('pf-ph-meter').checked = r.ph_meter_ok === true;
      $('pf-by').value = r.preparer || ''; $('pf-note').value = r.note || '';
    } else { $('pf-by').value = L.me().name || ''; $('pf-ph-agent').value = 'none'; }
    L.segSet($('pf-size'), r ? r.bottle_size : '8 oz');
    // ใช้ไปแล้ว → เปลี่ยนสูตร/ขนาดขวดไม่ได้ (ฐานข้อมูลตรวจซ้ำ)
    var used = pUsed > 0;
    $('pf-medium').disabled = used;
    [].forEach.call($('pf-size').querySelectorAll('button'), function(b){ b.disabled = used; });
    $('pf-bottles').min = used ? pUsed : 1;
    syncRecipe(); renderChecklist(); suggestBottles();
  }
  $('prep-new-btn').addEventListener('click', function(){ location.hash = '#prep-new'; });
  $('pf-medium').addEventListener('change', function(){
    var m = byName($('pf-medium').value);
    if (m && m.fill_ml != null && !pEditing) { $('pf-fill').value = num(m.fill_ml); suggestBottles(); }
    syncRecipe(); renderChecklist();
  });
  $('pf-volume').addEventListener('input', function(){ renderChecklist(); suggestBottles(); });
  $('pf-fill').addEventListener('input', suggestBottles);
  $('pf-bottles').addEventListener('input', function(){ pBottlesTouched = true; });
  $('pf-save').addEventListener('click', function(){
    var sel = $('pf-medium').value, d = $('pf-date').value, vol = $('pf-volume').value.trim(), fill = $('pf-fill').value.trim(),
        bt = L.intOf($('pf-bottles')), ph = $('pf-ph').value.trim(), ph0 = $('pf-ph-before').value.trim(),
        size = $('pf-size').getAttribute('data-value'), by = $('pf-by').value.trim(), m = byName(sel), ps = syncPh(), checks = syncChecks();
    var err = !sel || !m ? 'กรุณาเลือกสูตรอาหาร' : !d ? 'กรุณาระบุวันที่เตรียม' : d > L.today() ? 'วันที่เตรียมต้องไม่เกินวันนี้' :
      !(+vol > 0) ? 'ปริมาตรที่เตรียมต้องมากกว่า 0 ลิตร' :
      !checks ? 'กรุณาติ๊กเช็คลิสต์สารให้ครบทุกรายการ (ข้อ 1' + ($('pf-gel-box').hidden ? '' : ' และข้อ 3') + ')' :
      !$('pf-ph-meter').checked ? 'กรุณายืนยันว่าสอบเทียบเครื่องวัด pH แล้ว' :
      ph === '' ? 'กรุณากรอกค่า pH ที่วัดได้หลังปรับ' :
      ph0 !== '' && !(+ph0 >= 0 && +ph0 <= 14) ? 'ค่า pH ก่อนปรับต้องอยู่ระหว่าง 0–14' :
      !ps.ok ? 'pH หลังปรับอยู่นอกช่วงของสูตร — ปรับ pH ใหม่ก่อนบันทึก' :
      !size ? 'กรุณาเลือกขนาดขวด' : fill && !(+fill > 0) ? 'ปริมาตรต่อขวดต้องมากกว่า 0' :
      !bt ? 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0' : pUsed && bt < pUsed ? 'ใช้ไปแล้ว ' + n(pUsed) + ' ขวด — จำนวนขวดต้องไม่น้อยกว่านี้' :
      !by ? 'กรุณาระบุผู้เตรียม' : '';
    $('pf-error').textContent = err; if (err) return;
    var btn = $('pf-save'), label = btn.textContent; btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
    rpc('lab_save_prep', {p_email: L.me().email, p_bu: L.BU, p_prep_id: pEditing ? pEditing.prep_id : null,
      p_data: {medium: sel, prepared_on: d, volume_l: vol, bottle_size: size, fill_ml: fill, bottles: bt,
        checklist_ok: true, ph_meter_ok: true, ph_before: ph0, ph_agent: $('pf-ph-agent').value, ph: ph,
        preparer: by, note: $('pf-note').value.trim()}}).then(function(r){
      btn.disabled = false; btn.textContent = label;
      if (r.error) throw r.error;
      clearDraft(); saving = true;
      L.toast((pEditing ? 'แก้ไข ' : 'บันทึกการเตรียมอาหาร ') + r.data + ' แล้ว' + (!pEditing && d !== L.today() ? ' (บันทึกย้อนหลัง)' : ''));
      tab = 'prep';
      var id = r.data;
      return L.reload().then(function(){ saving = false; pageKey = null; location.hash = '#prep/' + encodeURIComponent(id); });
    }).catch(function(e){ btn.disabled = false; btn.textContent = label; $('pf-error').textContent = L.errText(e); });
  });

  // ---------- หน้าเต็ม + แบบร่างอัตโนมัติ (ผู้ใช้สั่ง 2026-11-10: กรอกไปพร้อมเตรียม กันมือพลาดปิดฟอร์มแล้วข้อมูลหาย) ----------
  // แบบร่างเก็บใน localStorage ของเครื่องนี้ แยกตามบัญชี + รายการ (ใหม่ / แก้ไขเลขที่) — ลบเมื่อบันทึกสำเร็จหรือกดยกเลิก/เริ่มใหม่
  var DRAFT_PREFIX = 'psl-lab-prep-draft:';
  function draftKey(k){ var me = L.me(); return DRAFT_PREFIX + ((me && me.email) || '') + ':' + (k || pageKey); }
  function readDraft(k){ try { var x = JSON.parse(localStorage.getItem(draftKey(k)) || 'null'); return x && x.v === 1 ? x : null; } catch (e) { return null; } }
  function clearDraft(k){ try { localStorage.removeItem(draftKey(k)); } catch (e) {} }
  function hhmm(t){ var d = new Date(t); function p(x){ return (x < 10 ? '0' : '') + x; } return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function snapshot(){
    return {v: 1, at: Date.now(), medium: $('pf-medium').value, date: $('pf-date').value, volume: $('pf-volume').value, fill: $('pf-fill').value,
      bottles: $('pf-bottles').value, touched: pBottlesTouched, size: $('pf-size').getAttribute('data-value') || '',
      phBefore: $('pf-ph-before').value, agent: $('pf-ph-agent').value, ph: $('pf-ph').value, meter: $('pf-ph-meter').checked,
      by: $('pf-by').value, note: $('pf-note').value,
      checks: [].map.call(pModal.querySelectorAll('[data-chk]:checked'), function(c){ return c.getAttribute('data-chk'); })};
  }
  var draftTimer = null;
  function writeDraft(){
    draftTimer = null;
    if (!pageKey || saving || pModal.hidden) return;
    try { localStorage.setItem(draftKey(), JSON.stringify(snapshot())); } catch (e) { $('pf-draft-state').textContent = 'บันทึกแบบร่างในเครื่องไม่ได้ (พื้นที่เบราว์เซอร์เต็มหรือถูกปิด)'; return; }
    var t = new Date(); function p(x){ return (x < 10 ? '0' : '') + x; }
    $('pf-draft-state').textContent = 'บันทึกแบบร่างอัตโนมัติแล้ว ' + p(t.getHours()) + ':' + p(t.getMinutes()) + ':' + p(t.getSeconds());
  }
  function queueDraft(){ if (draftTimer) clearTimeout(draftTimer); draftTimer = setTimeout(writeDraft, 300); }
  function flushDraft(){ if (draftTimer) { clearTimeout(draftTimer); writeDraft(); } }
  ['input', 'change'].forEach(function(t){ $('lab-prep-form').addEventListener(t, queueDraft); });
  $('pf-size').addEventListener('click', function(){ setTimeout(queueDraft, 0); });
  window.addEventListener('pagehide', flushDraft);
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden') flushDraft(); });

  function restore(d){
    if (d.medium && byName(d.medium)) $('pf-medium').value = d.medium;
    if (d.date) { $('pf-date').value = d.date; $('pf-date').dispatchEvent(new Event('change')); }
    $('pf-volume').value = d.volume || ''; $('pf-fill').value = d.fill || '';
    syncRecipe(); renderChecklist();
    [].forEach.call(pModal.querySelectorAll('[data-chk]'), function(c){ c.checked = (d.checks || []).indexOf(c.getAttribute('data-chk')) >= 0; });
    syncChecks();
    $('pf-ph-before').value = d.phBefore || ''; $('pf-ph-agent').value = d.agent || 'none'; $('pf-ph').value = d.ph || ''; $('pf-ph-meter').checked = !!d.meter;
    syncPh();
    if (d.size && !pUsed) L.segSet($('pf-size'), d.size);
    pBottlesTouched = !!d.touched; $('pf-bottles').value = d.bottles || ''; suggestBottles();
    $('pf-by').value = d.by || ''; $('pf-note').value = d.note || '';
  }
  function showDraftBanner(d){
    var b = $('pf-draft');
    if (!d) { b.hidden = true; b.innerHTML = ''; return; }
    b.hidden = false;
    b.innerHTML = '<span>กู้คืนแบบร่างที่กรอกไว้ล่าสุด ' + esc(hhmm(d.at)) + ' — กรอกต่อได้เลย</span>' +
      '<button type="button" class="btn" id="pf-draft-reset">เริ่มกรอกใหม่ (ลบแบบร่าง)</button>';
    $('pf-draft-reset').addEventListener('click', function(){
      if (!confirm('ลบแบบร่างที่กรอกไว้ แล้วเริ่มกรอกใหม่?')) return;
      clearDraft(); var k = pageKey; pageKey = null; openPage(k, null);
    });
  }
  function openPage(key, preset){
    if (!canWrite()) { L.toast('บัญชีนี้ดูข้อมูลได้อย่างเดียว', true); location.replace('#media'); return; }
    if (pageKey === key) return;          // เปิดอยู่แล้ว (เช่นข้อมูลโหลดใหม่) — ไม่ล้างสิ่งที่กรอกค้างไว้
    var x = null;
    if (key !== 'new') {
      x = L.prepInfo()[key.slice(5)];
      if (!x) { L.toast('ไม่พบรายการเตรียมอาหาร ' + key.slice(5), true); location.replace('#media'); return; }
    }
    pageKey = key;
    openPrep(x);
    var d = readDraft();
    if (d) restore(d);
    else if (preset && byName(preset) && !$('pf-medium').disabled) { $('pf-medium').value = preset; $('pf-medium').dispatchEvent(new Event('change')); }
    showDraftBanner(d);
    $('pf-draft-state').textContent = d ? 'แบบร่างล่าสุด ' + hhmm(d.at) : 'ระบบจะบันทึกแบบร่างให้อัตโนมัติเมื่อเริ่มกรอก';
    window.scrollTo(0, 0);
    (pUsed ? $('pf-volume') : $('pf-medium')).focus();
  }
  $('pf-cancel').addEventListener('click', function(){
    var has = !!readDraft() || !!draftTimer;
    if (has && !confirm('ยกเลิกการบันทึกนี้และลบแบบร่างที่กรอกไว้?')) return;
    if (draftTimer) { clearTimeout(draftTimer); draftTimer = null; }
    clearDraft();
    var back = pEditing ? '#prep/' + encodeURIComponent(pEditing.prep_id) : '#media';
    pageKey = null; location.hash = back;
  });
  // หน้ารายการ: เตือนว่ามีแบบร่างค้าง
  function syncDraftNote(){
    var host = $('prep-draft-note');
    if (!host) { $('med-stats').insertAdjacentHTML('afterend', '<div class="stale-banner lab-draft-banner" id="prep-draft-note" hidden></div>'); host = $('prep-draft-note'); }
    var d = canWrite() ? readDraft('new') : null;
    host.hidden = !d;
    host.innerHTML = d ? '<span>มีแบบร่างการเตรียมอาหารที่ยังไม่บันทึก' + (d.medium ? ' — สูตร <b>' + esc(d.medium) + '</b>' : '') + ' (กรอกล่าสุด ' + esc(hhmm(d.at)) + ')</span>' +
      '<a class="btn btn-primary" href="#prep-new">กรอกต่อ</a>' : '';
  }

  window.pslMedia = {route: route};
  // lab.js อาจโหลดข้อมูลเสร็จและ route ไปก่อนไฟล์นี้โหลด — เปิดตรงที่ #media / #prep จึงต้อง render เองอีกครั้ง
  if (L.data() && /^#(media(\/|$)|prep\/|prep-new(\/|$)|prep-edit\/)/.test(location.hash)) route(location.hash);
})();
