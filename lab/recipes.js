/* recipes.js — หน้า "ตั้งสูตรอาหาร" (#recipes) ใน /lab/ — เฉพาะบัญชีที่ Role มีสิทธิ์ lab_recipe (หัวหน้าห้องแล็ป, migration 0032)
   - สูตรใหม่ได้รหัส M001, M002, … จากฐานข้อมูล (lab_save_recipe) — ชื่อ/สูตรพื้นฐาน/สารต่อลิตร/ช่วง pH ผู้ตั้งกำหนด
   - สูตรที่ถูกเตรียมหรือใช้กับ Lot แล้ว แก้ส่วนผสมไม่ได้ (ฐานข้อมูลตรวจซ้ำ) — แก้ชื่อ/pH/ปริมาตรต่อขวด/หมายเหตุ/สถานะได้
   - โหลดหลัง lab.js และ media.js (ใช้ window.pslLab) — lab.js เรียก window.pslRecipes.route(on) ทุกครั้งที่ route */
(function(){
  var L = window.pslLab;
  if (!L) return;
  var $ = function(id){ return document.getElementById(id); };
  var esc = L.esc, n = L.n, opt = L.opt;
  var KINDS = [['pgr', 'สารควบคุมการเจริญเติบโต'], ['carbon', 'น้ำตาล'], ['gel', 'วุ้น'], ['vitamin', 'วิตามิน/สารอินทรีย์'], ['other', 'อื่นๆ']];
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
    return 'M' + String(mx + 1).padStart(3, '0');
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
      $('rcp-f-status').innerHTML = opt('active', 'สถานะ: ใช้งาน') + opt('off', 'สถานะ: ปิดใช้งาน') + opt('', 'สถานะ: ทั้งหมด');
      $('rcp-f-ready').innerHTML = opt('', 'ข้อมูล: ทั้งหมด') + opt('nocode', 'ข้อมูล: ยังไม่มีรหัส') + opt('noph', 'ข้อมูล: ยังไม่มีช่วง pH');
    }
    render();
  }
  function render(){
    var q = $('rcp-q').value.trim().toLowerCase(), st = $('rcp-f-status').value, rd = $('rcp-f-ready').value, P = L.prepInfo();
    var all = media();
    var rows = all.filter(function(m){
      if (q && ((m.code || '') + ' ' + m.name + ' ' + (m.ingredients || []).map(function(i){ return i.name; }).join(' ')).toLowerCase().indexOf(q) < 0) return false;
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
        '<td><b>' + (m.code ? esc(m.code) : '<span class="lab-med-muted">—</span>') + '</b></td>' +
        '<td><a class="adm-link lab-med-name" href="#media/' + encodeURIComponent(m.name) + '">' + esc(m.name) + '</a>' +
          (m.base ? '<span class="lab-med-sub">สูตรพื้นฐาน ' + esc(m.base) + '</span>' : '') + '</td>' +
        '<td>' + (ing.length ? '<div class="lab-med-chiplist">' + ing.map(function(i){
          return '<span class="rr-panel-chip">' + esc(i.name) + ' ' + esc(num(i.amount)) + ' ' + esc(i.unit) + '</span>'; }).join('') + '</div>' : '<span class="lab-med-muted">—</span>') + '</td>' +
        '<td>' + phText(m) + '</td>' +
        '<td class="num">' + (m.fill_ml != null ? esc(num(m.fill_ml)) + ' มล.' : '—') + '</td>' +
        '<td>' + (list.length ? n(list.length) + ' ครั้ง' + (left ? '<span class="lab-med-sub">เหลือ ' + n(left) + ' ขวด</span>' : '') : '<span class="lab-med-muted">ยังไม่เคยเตรียม</span>') + '</td>' +
        '<td>' + (m.active === false ? '<span class="rr-pill lab-med-pill-off">ปิดใช้งาน</span>' : '<span class="rr-pill is-ok">ใช้งาน</span>') + '</td>' +
        '<td><button type="button" class="btn" data-rcp-edit="' + esc(m.name) + '">แก้ไข</button></td></tr>';
    }).join('') : '<tr><td colspan="8"><div class="adm-empty">ไม่มีสูตรตามตัวกรอง</div></td></tr>';
  }
  $('rcp-q').addEventListener('input', render);
  $('rcp-f-status').addEventListener('change', render);
  $('rcp-f-ready').addEventListener('change', render);
  $('rcp-rows').addEventListener('click', function(ev){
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
    var dis = locked ? ' disabled' : '';
    return '<div class="lab-med-row"><select class="dept-focus-select psl-select" data-f="kind" aria-label="ประเภท"' + dis + '>' +
      KINDS.map(function(k){ return opt(k[0], k[1], k[0] === (i.kind || 'other')); }).join('') + '</select>' +
      '<input type="text" maxlength="80" list="pf-chems" placeholder="ชื่อสาร" data-f="name" aria-label="ชื่อสาร" value="' + esc(i.name || '') + '"' + dis + '>' +
      '<input type="number" min="0" step="any" inputmode="decimal" placeholder="0" data-f="amount" aria-label="ความเข้มข้นต่อลิตร" value="' + esc(num(i.amount)) + '"' + dis + '>' +
      '<select class="dept-focus-select psl-select" data-f="unit" aria-label="หน่วย"' + dis + '>' +
      (UNITS.indexOf(i.unit) < 0 && i.unit ? opt(i.unit, i.unit, true) : '') + UNITS.map(function(u){ return opt(u, u, u === i.unit); }).join('') + '</select>' +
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
    $('lab-recipe-title').textContent = m ? 'แก้ไขสูตร ' + (m.code || m.name) : 'ตั้งสูตรใหม่';
    $('rf-code').value = m ? (m.code || '—') : nextCode();
    $('rf-code-hint').textContent = m ? (m.code ? 'รหัสสูตรเปลี่ยนไม่ได้' : 'สูตรเดิมยังไม่มีรหัส — รอนำเข้าจากไฟล์') : 'รหัสที่จะได้ (ยืนยันเมื่อบันทึก)';
    $('rf-name').value = m ? m.name : ''; $('rf-base').value = m ? (m.base || '') : 'MS';
    $('rf-ph').value = m && m.ph != null ? num(m.ph) : ''; $('rf-ph-min').value = m && m.ph_min != null ? num(m.ph_min) : '';
    $('rf-ph-max').value = m && m.ph_max != null ? num(m.ph_max) : ''; $('rf-fill').value = m && m.fill_ml != null ? num(m.fill_ml) : '';
    $('rf-note').value = m ? (m.note || '') : ''; $('rf-active').value = m && m.active === false ? 'false' : 'true';
    $('rf-base').disabled = locked; $('rf-ing-add').hidden = locked; $('rf-ing-lock').hidden = !locked;
    var list = m ? (m.ingredients || []) : [];
    $('rf-ing-rows').innerHTML = (list.length ? list : [null]).map(ingRow).join('');
    modal.hidden = false; $('rf-name').focus();
  }
  $('rcp-new-btn').addEventListener('click', function(){ openRecipe(null); });
  $('rf-ing-add').addEventListener('click', function(){
    $('rf-ing-rows').insertAdjacentHTML('beforeend', ingRow()); $('rf-ing-rows').lastElementChild.querySelector('[data-f="name"]').focus();
  });
  $('rf-ing-rows').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-del]'); if (!b) return;
    if ($('rf-ing-rows').children.length > 1) b.closest('.lab-med-row').remove(); else b.closest('.lab-med-row').outerHTML = ingRow();
  });
  $('rf-save').addEventListener('click', function(){
    var name = $('rf-name').value.trim(), base = $('rf-base').value.trim(), list = items(),
        ph = $('rf-ph').value.trim(), lo = $('rf-ph-min').value.trim(), hi = $('rf-ph-max').value.trim(), fill = $('rf-fill').value.trim();
    var bad = list.filter(function(i){ return !i.name || !(+i.amount > 0); })[0];
    var err = !name ? 'กรุณาตั้งชื่อสูตร' :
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
      p_data: {name: name, base: base, ingredients: list.map(function(i){ return {kind: i.kind, name: i.name, amount: +i.amount, unit: i.unit}; }),
        ph: ph, ph_min: lo, ph_max: hi, fill_ml: fill, note: $('rf-note').value.trim(), active: $('rf-active').value}}).then(function(r){
      btn.disabled = false; btn.textContent = 'บันทึกสูตร';
      if (r.error) throw r.error;
      modal.hidden = true;
      L.toast((editing ? 'แก้ไขสูตร ' : 'ตั้งสูตร ') + r.data + ' แล้ว');
      return L.reload();
    }).catch(function(e){ btn.disabled = false; btn.textContent = 'บันทึกสูตร'; $('rf-error').textContent = L.errText(e); });
  });

  window.pslRecipes = {route: route};
  if (L.data() && location.hash === '#recipes') route(true);
})();
