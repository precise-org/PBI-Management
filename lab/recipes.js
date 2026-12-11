/* recipes.js — หน้า "ตั้งสูตรอาหาร" (#recipes) ใน /lab/ — เฉพาะบัญชีที่ Role มีสิทธิ์ lab_recipe (หัวหน้าห้องแล็ป, migration 0032)
   - รหัสสูตรตามไฟล์ของ LAB (M1, M2, …) — สูตรใหม่ได้เลขถัดไปจากฐานข้อมูล (lab_save_recipe) — ชื่อ/Type/สูตรพื้นฐาน/สารต่อลิตร/วุ้น/ช่วง pH ผู้ตั้งกำหนด
   - ลบสูตรได้เฉพาะผู้มีสิทธิ์ตั้งสูตร (lab_delete_recipe, migration 0033) และเฉพาะสูตรที่ยังไม่ถูกเตรียม/ใช้กับ Lot
   - สูตรที่ถูกเตรียมหรือใช้กับ Lot แล้ว แก้ส่วนผสมไม่ได้ (ฐานข้อมูลตรวจซ้ำ) — แก้ชื่อ/pH/ปริมาตรต่อขวด/หมายเหตุ/สถานะได้
   - โหลดหลัง lab.js และ media.js (ใช้ window.pslLab) — lab.js เรียก window.pslRecipes.route(on) ทุกครั้งที่ route */
(function(){
  var L = window.pslLab;
  if (!L) return;
  var $ = function(id){ return document.getElementById(id); };
  var esc = L.esc, n = L.n, opt = L.opt;
  // 'base' = สูตรพื้นฐาน (MS ฯลฯ) อยู่ในรายการสารเดียวกัน แต่บันทึกลงช่อง base ของสูตร (ไม่ต้องใส่ปริมาณ) — ผู้ใช้สั่ง 2026-11-10
  var KINDS = [['base', 'สูตรพื้นฐาน (เช่น MS)'], ['pgr', 'สารควบคุมการเจริญเติบโต'], ['carbon', 'น้ำตาล'], ['vitamin', 'วิตามิน/สารอินทรีย์'], ['other', 'อื่นๆ']];  // วุ้นแยกช่องของตัวเอง
  var PHASES = [['Initiation', 'Initiation · เพาะเลี้ยงเริ่มต้น (ขั้นที่ 1–4)'], ['Multiplication', 'Multiplication · เพิ่มปริมาณ (ขั้นที่ 5–9)'], ['Callus', 'Callus · ชักนำแคลลัส'], ['Rooting', 'Rooting · เร่งราก (ขั้นที่ 10B)']];
  var DEFAULT_PH = [5.7, 5.8];   // ค่า pH ที่ LAB ควบคุม (ไฟล์ Medium) — ค่าเริ่มต้นของสูตรใหม่
  var STEP_RANGE = {Initiation: 'ขั้นที่ 1–4', Multiplication: 'ขั้นที่ 5–9', Rooting: 'ขั้นที่ 10B'};
  function phaseName(v){ var x = PHASES.filter(function(p){ return p[0] === v; })[0]; return x ? x[1] : ''; }
  function amt(i){ return num(i.amount) + (i.amount_max != null ? '–' + num(i.amount_max) : ''); }
  var UNITS = ['mg/L', 'g/L', 'mL/L'];
  function num(v){ return v == null || v === '' ? '' : String(+(+v).toFixed(3)); }
  function media(){ return (L.data().media || []).slice(); }
  function preps(){ return L.data().media_preps || []; }
  function usedRecipe(name){
    return preps().some(function(r){ return r.medium === name; }) ||
      L.lots().some(function(x){ return x.positions.some(function(p){ return p.medium === name; }); });
  }
  function codeNum(c){ var m = /^M(\d+)$/.exec(c || ''); return m ? +m[1] : null; }
  function nextCode(){
    var mx = 0; media().forEach(function(m){ var k = codeNum(m.code); if (k != null && k > mx) mx = k; });
    return 'M' + (mx + 1);
  }
  function phText(m){
    if (m.ph_min == null || m.ph_max == null) return '<span class="lab-med-muted">ยังไม่กำหนด</span>';
    return esc(num(m.ph_min)) + '–' + esc(num(m.ph_max)) + (m.ph != null ? '<span class="lab-med-sub">เป้าหมาย ' + esc(num(m.ph)) + '</span>' : '');
  }
  function canRecipe(){ var me = L.me(); return !!(me && me.canRecipe); }

  // ---------- route ----------
  var inited = false;
  function route(on){
    $('lab-recipes').hidden = !on;
    if (!on) return;
    var ok = canRecipe();
    $('rcp-denied').hidden = ok; $('rcp-panel').hidden = !ok;
    if (!ok) return;
    if (!inited) {
      inited = true;
      $('rcp-f-phase').innerHTML = opt('', 'ช่วงที่ใช้: ทั้งหมด') + PHASES.map(function(p){ return opt(p[0], 'ช่วงที่ใช้: ' + p[0]); }).join('') + opt('none', 'ช่วงที่ใช้: ยังไม่ระบุ');
      $('rf-phase').innerHTML = opt('', '— เลือก Type —') + PHASES.map(function(p){ return opt(p[0], p[1]); }).join('');
      $('rcp-f-status').innerHTML = opt('active', 'สถานะ: ใช้งาน') + opt('off', 'สถานะ: ปิดใช้งาน') + opt('', 'สถานะ: ทั้งหมด');
      $('rcp-f-ready').innerHTML = opt('', 'ข้อมูล: ทั้งหมด') + opt('nocode', 'ข้อมูล: ยังไม่มีรหัส') + opt('noph', 'ข้อมูล: ยังไม่มีช่วง pH');
    }
    render();
  }
  function render(){
    var q = $('rcp-q').value.trim().toLowerCase(), st = $('rcp-f-status').value, ph = $('rcp-f-phase').value, rd = $('rcp-f-ready').value, P = L.prepInfo();
    var all = media();
    var rows = all.filter(function(m){
      if (q && ((m.code || '') + ' ' + m.name + ' ' + (m.ingredients || []).map(function(i){ return i.name; }).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      if (ph === 'none' ? m.phase : ph && m.phase !== ph) return false;
      if (st === 'active' && m.active === false) return false;
      if (st === 'off' && m.active !== false) return false;
      if (rd === 'nocode' && m.code) return false;
      if (rd === 'noph' && m.ph_min != null && m.ph_max != null) return false;
      return true;
    }).sort(function(a, b){
      var x = codeNum(a.code), y = codeNum(b.code);
      if (x != null && y != null) return x - y;
      if (x != null) return -1; if (y != null) return 1;
      return a.name.localeCompare(b.name, 'en', {numeric: true});
    });
    $('rcp-count').textContent = n(all.length) + ' สูตร';
    $('rcp-shown').textContent = 'แสดง ' + n(rows.length) + ' จาก ' + n(all.length) + ' สูตร';
    $('rcp-rows').innerHTML = rows.length ? rows.map(function(m){
      var list = preps().filter(function(r){ return r.medium === m.name; });
      var left = list.reduce(function(t, r){ return t + Math.max(0, (P[r.prep_id] || {}).left || 0); }, 0);
      var ing = m.ingredients || [];
      return '<tr>' +
        '<td><a class="adm-link lab-med-name" href="#media/' + encodeURIComponent(m.name) + '"><b>' + esc(m.name) + '</b></a>' +
          (m.note ? '<span class="lab-med-sub">' + esc(m.note) + '</span>' : '') + '</td>' +
        '<td>' + (m.phase ? esc(m.phase) + (STEP_RANGE[m.phase] ? '<div class="lab-med-muted">' + STEP_RANGE[m.phase] + '</div>' : '') : '<span class="lab-med-muted">ยังไม่ระบุ</span>') + '</td>' +
        '<td>' + (m.base ? esc(m.base) : '<span class="lab-med-muted">—</span>') + (ing.length ? '<span class="lab-med-sub">สาร ' + n(ing.length) + ' รายการ</span>' : '') + '</td>' +
        '<td>' + phText(m) + '</td>' +
        '<td>' + (list.length ? n(list.length) + ' ครั้ง' + (left ? '<span class="lab-med-sub">เหลือ ' + n(left) + ' ขวด</span>' : '') : '<span class="lab-med-muted">ยังไม่เคยเตรียม</span>') + '</td>' +
        '<td>' + (m.active === false ? '<span class="rr-pill lab-med-pill-off">ปิดใช้งาน</span>' : '<span class="rr-pill is-ok">ใช้งาน</span>') + '</td>' +
        '<td class="lab-rcp-acts"><button type="button" class="btn" data-rcp-edit="' + esc(m.name) + '">แก้ไข</button>' +
          (usedRecipe(m.name) ? '' : '<button type="button" class="btn" data-rcp-del="' + esc(m.name) + '">ลบ</button>') + '</td></tr>';
    }).join('') : '<tr><td colspan="7"><div class="adm-empty">ไม่มีสูตรตามตัวกรอง</div></td></tr>';
  }
  $('rcp-q').addEventListener('input', render);
  $('rcp-f-status').addEventListener('change', render);
  $('rcp-f-phase').addEventListener('change', render);
  $('rcp-f-ready').addEventListener('change', render);
  $('rcp-rows').addEventListener('click', function(ev){
    var d = ev.target.closest('[data-rcp-del]'); if (d) { del(d.getAttribute('data-rcp-del')); return; }
    var b = ev.target.closest('[data-rcp-edit]'); if (!b) return;
    var m = media().filter(function(x){ return x.name === b.getAttribute('data-rcp-edit'); })[0];
    if (m) openRecipe(m);
  });

  // ---------- Modal ตั้ง/แก้สูตร ----------
  var modal = $('lab-recipe-modal'), editing = null, locked = false;
  L.bindModal(modal);
  $('lab-recipe-form').addEventListener('input', function(){ $('rf-error').textContent = ''; });
  function ingRow(i){
    i = i || {kind: 'pgr', unit: 'mg/L'};
    var dis = locked ? ' disabled' : '', isBase = i.kind === 'base', nd = isBase ? ' disabled' : dis;
    return '<div class="lab-med-row"><select class="dept-focus-select psl-select" data-f="kind" aria-label="ประเภท"' + dis + '>' +
      KINDS.map(function(k){ return opt(k[0], k[1], k[0] === (i.kind || 'other')); }).join('') + '</select>' +
      '<input type="text" maxlength="80" list="' + (isBase ? 'pf-bases' : 'pf-chems') + '" placeholder="' + (isBase ? 'เช่น MS, 1/2MS' : 'ชื่อสาร') + '" data-f="name" aria-label="ชื่อสาร" value="' + esc(i.name || '') + '"' + dis + '>' +
      '<input type="number" min="0" step="any" inputmode="decimal" placeholder="' + (isBase ? '—' : '0') + '" data-f="amount" aria-label="ความเข้มข้นต่อลิตร" value="' + (isBase ? '' : esc(num(i.amount))) + '"' + nd + '>' +
      '<select class="dept-focus-select psl-select" data-f="unit" aria-label="หน่วย"' + nd + '>' +
      (isBase ? opt('', '—', true) : (UNITS.indexOf(i.unit) < 0 && i.unit ? opt(i.unit, i.unit, true) : '') + UNITS.map(function(u){ return opt(u, u, u === i.unit); }).join('')) + '</select>' +
      '<button type="button" class="btn" data-del aria-label="ลบสารนี้"' + dis + '>✕</button></div>';
  }
  function items(){
    return [].map.call($('rf-ing-rows').querySelectorAll('.lab-med-row'), function(r){
      function f(k){ return r.querySelector('[data-f="' + k + '"]').value.trim(); }
      return {kind: f('kind'), name: f('name'), amount: f('amount'), unit: f('unit')};
    }).filter(function(i){ return i.name || i.amount; });
  }
  function openRecipe(m){
    editing = m || null; locked = !!(m && usedRecipe(m.name));
    $('lab-recipe-form').reset(); $('rf-error').textContent = '';
    $('lab-recipe-title').textContent = m ? 'แก้ไขสูตร ' + m.name : 'ตั้งสูตรใหม่';
    $('rf-code').value = m ? (m.code || '—') : nextCode();
    $('rf-code-hint').textContent = m ? (m.code ? 'รหัสสูตรเปลี่ยนไม่ได้' : 'สูตรเดิมที่ไม่มีในไฟล์ Medium — ไม่มีรหัส') : 'รหัสที่จะได้ (ยืนยันเมื่อบันทึก)';
    $('rf-phase').value = m ? (m.phase || '') : '';
    $('rf-ph').value = m && m.ph != null ? num(m.ph) : '';
    $('rf-ph-min').value = m ? (m.ph_min != null ? num(m.ph_min) : '') : DEFAULT_PH[0];
    $('rf-ph-max').value = m ? (m.ph_max != null ? num(m.ph_max) : '') : DEFAULT_PH[1]; $('rf-fill').value = m && m.fill_ml != null ? num(m.fill_ml) : '';
    $('rf-note').value = m ? (m.note || '') : ''; $('rf-active').value = m && m.active === false ? 'false' : 'true';
    $('rf-ing-add').hidden = locked; $('rf-ing-lock').hidden = !locked;
    var all = m ? (m.ingredients || []) : [], g = all.filter(function(i){ return i.kind === 'gel'; })[0];
    var list = all.filter(function(i){ return i.kind !== 'gel'; });
    $('rf-gel').value = g ? (g.name === 'Gellan gum' ? 'Gellan gum' : 'Agar') : (m ? '' : 'Agar');
    $('rf-gel-min').value = g ? num(g.amount) : (m ? '' : '6.5'); $('rf-gel-max').value = g && g.amount_max != null ? num(g.amount_max) : (m ? '' : '7');
    ['rf-gel', 'rf-gel-min', 'rf-gel-max'].forEach(function(id){ $(id).disabled = locked; });
    var rows = (m ? (m.base ? [{kind: 'base', name: m.base}] : []) : [{kind: 'base', name: 'MS'}]).concat(list);
    $('rf-ing-rows').innerHTML = (rows.length > (m ? 0 : 1) ? rows : rows.concat([null])).map(ingRow).join('');
    modal.hidden = false; $('rf-phase').focus();
  }
  $('rcp-new-btn').addEventListener('click', function(){ openRecipe(null); });
  $('rf-ing-add').addEventListener('click', function(){
    $('rf-ing-rows').insertAdjacentHTML('beforeend', ingRow()); $('rf-ing-rows').lastElementChild.querySelector('[data-f="name"]').focus();
  });
  // เปลี่ยนประเภทเป็น/จาก "สูตรพื้นฐาน" → สลับช่องปริมาณ/หน่วย และรายการแนะนำชื่อ
  $('rf-ing-rows').addEventListener('change', function(ev){
    if (!ev.target.matches('[data-f="kind"]')) return;
    var r = ev.target.closest('.lab-med-row'); function f(k){ return r.querySelector('[data-f="' + k + '"]').value; }
    var row = {kind: f('kind'), name: f('name'), amount: f('amount'), unit: f('unit')};
    r.outerHTML = ingRow(row);
  });
  $('rf-ing-rows').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-del]'); if (!b) return;
    if ($('rf-ing-rows').children.length > 1) b.closest('.lab-med-row').remove(); else b.closest('.lab-med-row').outerHTML = ingRow();
  });
  $('rf-save').addEventListener('click', function(){
    var all = items(), bases = all.filter(function(i){ return i.kind === 'base'; }),
        list = all.filter(function(i){ return i.kind !== 'base'; }), base = bases.length ? bases[0].name : '',
        ph = $('rf-ph').value.trim(), lo = $('rf-ph-min').value.trim(), hi = $('rf-ph-max').value.trim(), fill = $('rf-fill').value.trim();
    var bad = list.filter(function(i){ return !i.name || !(+i.amount > 0); })[0];
    var phase = $('rf-phase').value, gel = $('rf-gel').value, gmin = $('rf-gel-min').value.trim(), gmax = $('rf-gel-max').value.trim();
    var err = !phase ? 'กรุณาเลือกช่วงที่ใช้สูตร (Type)' :
      bases.length > 1 ? 'ระบุสูตรพื้นฐานได้รายการเดียว' : bases.length && !base ? 'กรุณาระบุชื่อสูตรพื้นฐาน' :
      gel && !(+gmin > 0) ? 'กรุณาระบุปริมาณวุ้น (g/L)' : gel && gmax && !(+gmax >= +gmin) ? 'ปริมาณวุ้นสูงสุดต้องไม่น้อยกว่าต่ำสุด' :
      bad ? (!bad.name ? 'กรุณาระบุชื่อสารให้ครบทุกแถว' : 'ความเข้มข้นของ ' + bad.name + ' ต้องเป็นตัวเลขมากกว่า 0') :
      !base && !list.length ? 'กรุณาระบุสูตรพื้นฐานหรือสารในสูตร' :
      lo === '' || hi === '' ? 'กรุณาระบุช่วงค่า pH ที่ยอมรับ (ต่ำสุด–สูงสุด)' :
      !(+lo >= 0 && +hi <= 14 && +lo <= +hi) ? 'ช่วงค่า pH ไม่ถูกต้อง (0–14 และต่ำสุดต้องไม่มากกว่าสูงสุด)' :
      ph !== '' && (+ph < +lo || +ph > +hi) ? 'pH เป้าหมายต้องอยู่ในช่วงที่ยอมรับ' :
      fill && !(+fill > 0) ? 'ปริมาตรต่อขวดต้องมากกว่า 0' : '';
    $('rf-error').textContent = err; if (err) return;
    var btn = $('rf-save'); btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
    // ใช้ client เดียวกับหน้า LAB (session ที่เข้าระบบอยู่) — ฐานข้อมูลตรวจสิทธิ์ lab_recipe จาก auth.uid()
    (window.pslStaff ? window.pslStaff.client : window.sb).rpc('lab_save_recipe', {p_bu: L.BU, p_old_name: editing ? editing.name : null,
      p_data: {phase: phase, base: base, ingredients: list.map(function(i){ return {kind: i.kind, name: i.name, amount: +i.amount, unit: i.unit}; })
          .concat(gel ? [{kind: 'gel', name: gel, amount: +gmin, amount_max: gmax ? +gmax : null, unit: 'g/L'}] : []),
        ph: ph, ph_min: lo, ph_max: hi, fill_ml: fill, note: $('rf-note').value.trim(), active: $('rf-active').value}}).then(function(r){
      btn.disabled = false; btn.textContent = 'บันทึกสูตร';
      if (r.error) throw r.error;
      modal.hidden = true;
      L.toast((editing ? 'แก้ไขสูตร ' : 'ตั้งสูตร ') + r.data + ' แล้ว');
      return L.reload();
    }).catch(function(e){ btn.disabled = false; btn.textContent = 'บันทึกสูตร'; $('rf-error').textContent = L.errText(e); });
  });

  // ---------- ลบสูตร (ต้องระบุเหตุผล เก็บใน audit_log) ----------
  var dm = $('lab-meddel-modal'), DEL = null;
  L.bindModal(dm);
  function del(name){
    if (!canRecipe()) return;
    var m = media().filter(function(x){ return x.name === name; })[0]; if (!m) return;
    if (usedRecipe(name)) { L.toast('สูตรนี้ถูกเตรียม/ใช้กับ Lot แล้ว — ลบไม่ได้ ให้ปิดใช้งานแทน', true); return; }
    DEL = name;
    $('md-intro').innerHTML = 'ลบสูตร <b>' + esc(name) + '</b> ออกจากรายการสูตรอาหาร';
    $('md-reason').value = ''; $('md-error').textContent = ''; dm.hidden = false; $('md-reason').focus();
  }
  $('md-save').addEventListener('click', function(){
    var reason = $('md-reason').value.trim(), btn = $('md-save');
    if (!reason) { $('md-error').textContent = 'กรุณาระบุเหตุผลที่ลบสูตร'; $('md-reason').focus(); return; }
    btn.disabled = true;
    (window.pslStaff ? window.pslStaff.client : window.sb).rpc('lab_delete_recipe', {p_bu: L.BU, p_name: DEL, p_reason: reason}).then(function(r){
      if (r.error) throw r.error;
      dm.hidden = true; L.toast('ลบสูตรแล้ว — เก็บเหตุผลในประวัติการแก้ไข');
      return L.reload().then(function(){ if (/^#media\//.test(location.hash)) location.hash = '#recipes'; });
    }).catch(function(e){ $('md-error').textContent = L.errText(e); }).then(function(){ btn.disabled = false; });
  });

  window.pslRecipes = {route: route, del: del, used: usedRecipe, phaseName: phaseName};
  if (L.data() && location.hash === '#recipes') route(true);
})();
