/* varieties.js — หน้า "สายพันธุ์" (#breeds) ใน /lab/ — ทะเบียนสายพันธุ์ไผ่ (migration 0035, ผู้ใช้สั่ง 2026-11-10)
   - ทุกคนที่เข้าหน้า LAB ดูได้ — เพิ่ม/แก้ไข/ลบ ได้เฉพาะสิทธิ์ lab_recipe (หัวหน้าห้องแล็ป) เหมือนหน้าตั้งสูตรอาหาร (ฐานข้อมูลตรวจซ้ำ)
   - แหล่งที่มาเป็นข้อมูลของสายพันธุ์ ใช้ออกรหัส Lot ตอนสร้าง Lot (ฟอร์มสร้าง Lot ไม่ต้องกรอกแหล่งที่มาแล้ว)
   - สายพันธุ์ที่มี Lot แล้ว: เปลี่ยนรหัสไม่ได้ ลบไม่ได้ (ปิดใช้งานแทน)
   - โหลดหลัง lab.js (ใช้ window.pslLab) — lab.js เรียก window.pslBreeds.route(on) ทุกครั้งที่ route */
(function(){
  var L = window.pslLab;
  if (!L) return;
  var $ = function(id){ return document.getElementById(id); };
  var esc = L.esc, n = L.n, opt = L.opt;
  function rpc(name, args){ return (window.pslStaff ? window.pslStaff.client : window.sb).rpc(name, args); }
  function canEdit(){ var me = L.me(); return !!(me && me.canRecipe); }
  function list(){ return (L.data().varieties || []).slice(); }
  function stats(){
    var S = {};
    L.lots().forEach(function(x){
      var c = x.lot.variety_code, s = S[c] = S[c] || {all: 0, inLab: 0, bottles: 0};
      s.all++;
      if (x.inLab) { s.inLab++; s.bottles += x.remain || 0; }
    });
    return S;
  }

  var inited = false;
  function route(on){
    $('lab-breeds').hidden = !on;
    if (!on) return;
    if (!inited) {
      inited = true;
      $('br-f-status').innerHTML = opt('active', 'สถานะ: ใช้งาน') + opt('off', 'สถานะ: ปิดใช้งาน') + opt('', 'สถานะ: ทั้งหมด', true);
      $('bf-origin').innerHTML = opt('', '— เลือก —') + L.ORIGINS.map(function(o){ return opt(o[0], o[0] + ' — ' + o[1]); }).join('');
    }
    var origins = {}; list().forEach(function(v){ if (v.origin) origins[v.origin] = 1; });
    var cur = $('br-f-origin').value;
    $('br-f-origin').innerHTML = opt('', 'แหล่งที่มา: ทั้งหมด') + Object.keys(origins).sort().map(function(o){ return opt(o, 'แหล่งที่มา: ' + L.originName(o), o === cur); }).join('') +
      opt('none', 'แหล่งที่มา: ยังไม่กำหนด', cur === 'none');
    var ok = canEdit();
    $('br-new-btn').hidden = !ok;
    $('br-foot').textContent = ok ? 'สายพันธุ์ที่มี Lot แล้ว เปลี่ยนรหัสและลบไม่ได้ — ให้ปิดใช้งานแทน' : 'เพิ่ม/แก้ไข/ลบสายพันธุ์ได้เฉพาะหัวหน้าห้องแล็ป';
    render();
  }
  function render(){
    var q = $('br-q').value.trim().toLowerCase(), og = $('br-f-origin').value, st = $('br-f-status').value, S = stats(), ok = canEdit();
    var all = list(), rows = all.filter(function(v){
      if (q && (v.code + ' ' + (v.th_name || '') + ' ' + (v.sci_name || '')).toLowerCase().indexOf(q) < 0) return false;
      if (og === 'none' ? v.origin : og && v.origin !== og) return false;
      if (st === 'active' && v.active === false) return false;
      if (st === 'off' && v.active !== false) return false;
      return true;
    }).sort(function(a, b){ return a.code.localeCompare(b.code, 'en', {numeric: true}); });
    $('br-count').textContent = n(all.length) + ' สายพันธุ์';
    $('br-shown').textContent = 'แสดง ' + n(rows.length) + ' จาก ' + n(all.length) + ' สายพันธุ์';
    $('br-rows').innerHTML = rows.length ? rows.map(function(v){
      var s = S[v.code] || {all: 0, inLab: 0, bottles: 0};
      return '<tr><td><b>' + esc(v.code) + '</b></td>' +
        '<td>' + (v.th_name ? esc(v.th_name) : '<span class="lab-med-muted">ไม่มีชื่อไทย</span>') + '<span class="lab-med-sub"><i>' + esc(v.sci_name || '') + '</i></span>' +
          (v.note ? '<span class="lab-med-sub">' + esc(v.note) + '</span>' : '') + '</td>' +
        '<td>' + (v.origin ? esc(L.originName(v.origin)) : '<span class="rr-pill is-wip">ยังไม่กำหนด</span>') + '</td>' +
        '<td class="num">' + n(s.inLab) + '</td><td class="num">' + n(s.bottles) + '</td><td class="num">' + n(s.all) + '</td>' +
        '<td>' + (v.active === false ? '<span class="rr-pill">ปิดใช้งาน</span>' : '<span class="rr-pill is-ok">ใช้งาน</span>') + '</td>' +
        '<td class="lab-rcp-acts">' + (ok ? '<button type="button" class="btn" data-br-edit="' + esc(v.code) + '">แก้ไข</button>' +
          (s.all ? '' : '<button type="button" class="btn" data-br-del="' + esc(v.code) + '">ลบ</button>') : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="8"><div class="adm-empty">ไม่พบสายพันธุ์ที่ตรงกับตัวกรอง</div></td></tr>';
  }
  $('br-q').addEventListener('input', render);
  ['br-f-origin', 'br-f-status'].forEach(function(id){ $(id).addEventListener('change', render); });

  // ---------- เพิ่ม / แก้ไข ----------
  var modal = $('lab-breed-modal'), EDIT = null;
  L.bindModal(modal);
  function open(code){
    if (!canEdit()) return;
    var v = code ? list().filter(function(x){ return x.code === code; })[0] : null;
    EDIT = v || null;
    var lots = v ? (stats()[v.code] || {all: 0}).all : 0;
    $('lab-breed-form').reset(); $('bf-error').textContent = '';
    $('lab-breed-title').textContent = v ? 'แก้ไขสายพันธุ์ ' + v.code : 'เพิ่มสายพันธุ์';
    $('bf-code').value = v ? v.code : ''; $('bf-code').readOnly = lots > 0;
    $('bf-code-hint').textContent = lots > 0 ? 'มี ' + n(lots) + ' Lot ใช้รหัสนี้แล้ว — เปลี่ยนรหัสไม่ได้' : 'ตัวอักษรอังกฤษ/ตัวเลข 2–10 ตัว ขึ้นต้นด้วยตัวอักษร — ใช้ขึ้นต้นรหัส Lot';
    $('bf-origin').value = v && v.origin ? v.origin : '';
    if (v && v.origin && $('bf-origin').value !== v.origin) $('bf-origin').insertAdjacentHTML('beforeend', opt(v.origin, v.origin, true));
    $('bf-th').value = v ? v.th_name || '' : ''; $('bf-sci').value = v ? v.sci_name || '' : '';
    $('bf-active').value = v && v.active === false ? 'false' : 'true'; $('bf-note').value = v ? v.note || '' : '';
    modal.hidden = false; (lots > 0 ? $('bf-th') : $('bf-code')).focus();
  }
  $('br-new-btn').addEventListener('click', function(){ open(null); });
  $('br-rows').addEventListener('click', function(ev){
    var e = ev.target.closest('[data-br-edit]'), d = ev.target.closest('[data-br-del]');
    if (e) open(e.getAttribute('data-br-edit')); else if (d) del(d.getAttribute('data-br-del'));
  });
  $('bf-save').addEventListener('click', function(){
    var code = $('bf-code').value.trim().toUpperCase(), sci = $('bf-sci').value.trim(), og = $('bf-origin').value;
    var err = !/^[A-Z][A-Z0-9]{1,9}$/.test(code) ? 'รหัสสายพันธุ์ต้องเป็นตัวอักษรอังกฤษ/ตัวเลข 2–10 ตัว ขึ้นต้นด้วยตัวอักษร (เช่น DS62)' :
      (!EDIT || EDIT.code !== code) && list().some(function(v){ return v.code === code; }) ? 'มีรหัสสายพันธุ์ ' + code + ' อยู่แล้ว' :
      !og ? 'กรุณาเลือกแหล่งที่มา' : !sci ? 'กรุณาระบุชื่อวิทยาศาสตร์' : '';
    $('bf-error').textContent = err; if (err) return;
    var btn = $('bf-save'); btn.disabled = true;
    rpc('lab_save_variety', {p_bu: L.BU, p_old_code: EDIT ? EDIT.code : null, p_data: {code: code, sci_name: sci, th_name: $('bf-th').value.trim(),
      origin: og, note: $('bf-note').value.trim(), active: $('bf-active').value === 'true'}}).then(function(r){
      if (r.error) throw r.error;
      modal.hidden = true; L.toast((EDIT ? 'แก้ไขสายพันธุ์ ' : 'เพิ่มสายพันธุ์ ') + r.data + ' แล้ว');
      return L.reload();
    }).catch(function(e){ $('bf-error').textContent = L.errText(e); }).then(function(){ btn.disabled = false; });
  });

  // ---------- ลบ (ต้องระบุเหตุผล เก็บใน audit_log) ----------
  var dm = $('lab-breeddel-modal'), DEL = null;
  L.bindModal(dm);
  function del(code){
    if (!canEdit()) return;
    if ((stats()[code] || {all: 0}).all) { L.toast('สายพันธุ์นี้มี Lot แล้ว — ลบไม่ได้ ให้ปิดใช้งานแทน', true); return; }
    var v = list().filter(function(x){ return x.code === code; })[0]; if (!v) return;
    DEL = code;
    $('bd-intro').innerHTML = 'ลบสายพันธุ์ <b>' + esc(code) + '</b> ' + esc(v.th_name || v.sci_name || '') + ' ออกจากทะเบียน';
    $('bd-reason').value = ''; $('bd-error').textContent = ''; dm.hidden = false; $('bd-reason').focus();
  }
  $('bd-save').addEventListener('click', function(){
    var reason = $('bd-reason').value.trim(), btn = $('bd-save');
    if (!reason) { $('bd-error').textContent = 'กรุณาระบุเหตุผลที่ลบสายพันธุ์'; $('bd-reason').focus(); return; }
    btn.disabled = true;
    rpc('lab_delete_variety', {p_bu: L.BU, p_code: DEL, p_reason: reason}).then(function(r){
      if (r.error) throw r.error;
      dm.hidden = true; L.toast('ลบสายพันธุ์ ' + DEL + ' แล้ว — เก็บเหตุผลในประวัติการแก้ไข');
      return L.reload();
    }).catch(function(e){ $('bd-error').textContent = L.errText(e); }).then(function(){ btn.disabled = false; });
  });

  window.pslBreeds = {route: route};
  if (L.data() && location.hash === '#breeds') route(true);
})();
