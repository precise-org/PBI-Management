/* ProcessCap — Admin page (/admin/): ผู้ใช้ · Role และสิทธิ์ · ประวัติการแก้ไข (เจ้าหน้าที่ LAB/Production ย้ายไปหน้า Planning แล้ว)
   อ่านตาราง app_roles/app_role_perms/audit_log (RLS: เฉพาะผู้มีสิทธิ์ manage_users) และเขียนผ่าน
   RPC admin_* เท่านั้น (supabase/migrations/0008_admin_rbac.sql) — ตัวกันสิทธิ์จริงอยู่ที่ฐานข้อมูล หน้านี้แค่แสดงผล */
(function(){
  var sb = window.sb;
  var BUS = ['BU101', 'BU102', 'BU103', 'BU104'];
  // สิทธิ์จัดกลุ่มตามเมนูของเว็บ — ทุกสิทธิ์ติ๊กได้ทุก BU (BU ที่ยังไม่มีหน้านั้นติ๊กไว้ล่วงหน้าได้ ผู้ใช้ตัดสินใจ 2026-11-30)
  // [key, ชื่อ, คำอธิบาย] — key ต้องตรงกับที่ฐานข้อมูลตรวจ (has_perm) และ check constraint app_role_perms_perm_check
  var PERM_GROUPS = [
    { title: 'โครงสร้างองค์กร', perms: [
      ['org_edit', 'แก้ผังองค์กร', 'ผังองค์กรระดับธุรกิจ'],
      ['process_edit', 'แก้กระบวนการทำงาน', 'ผังกระบวนการ (รวมรายละเอียดกล่อง)'],
      ['cells_edit', 'แก้หน่วยการผลิต', 'หน่วยการผลิต (กลุ่ม/เซลล์การผลิต)'],
      ['staff_edit', 'จัดการบุคลากร', 'เพิ่ม/แก้รายชื่อบุคลากร LAB/Production ในหน้าบุคลากร']
    ] },
    { title: 'วางแผนและปฏิบัติการ', perms: [
      ['plan_edit', 'แก้แผนการผลิต (Batch)', 'แก้แผนในหน้าแผนการผลิต'],
      ['load_edit', 'จัดการภาระงาน', 'จัดงานลงคนในหน้าจัดการภาระงาน'],
      ['master_edit', 'แก้ค่ามาตรฐานการผลิต', 'ค่ามาตรฐานของขั้นตอนในหน้าค่ามาตรฐานการผลิต']
    ] },
    { title: 'กรอกข้อมูล — LAB (R&D)', perms: [
      ['lab_entry', 'กรอกข้อมูล LAB', 'บันทึก/แก้ไขข้อมูลในหน้า LAB (การเพาะพันธุ์, เตรียมอาหารพืช)'],
      ['lab_recipe', 'ตั้งสูตรอาหาร LAB', 'สร้าง/แก้/ลบสูตรอาหารในหน้า LAB (ลบได้เฉพาะสูตรที่ยังไม่มีการใช้)'],
      ['lab_variety', 'จัดการสายพันธุ์', 'เพิ่ม/แก้/ลบสายพันธุ์ในหน้า LAB (ลบได้เฉพาะสายพันธุ์ที่ยังไม่มี Lot)']
    ] },
    { title: 'กรอกข้อมูล — Production', perms: [
      ['prod_entry', 'กรอกข้อมูล Production', 'ตรวจรับการส่งมอบจาก R&D เข้าเป็น Batch ในหน้า Production'],
      ['prod_approve', 'อนุมัติ Production (หัวหน้าการผลิต)', 'อนุมัติใบเบิกวัสดุปลูก / สารอาหารในหน้า Production'],
      ['prod_soil_recipe', 'ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)', 'ตั้ง/แก้/ลบสูตรดินในหน้า Production (เมนูสูตรดิน)'],
      ['prod_po', 'ออกใบสั่งซื้อ (PO) Production', 'ออก/แก้/ปิดใบสั่งซื้อ (PO) Supplier ในหน้า Production (เมนูใบสั่งซื้อ)']
    ] }
  ];
  var PERM_DEFS = [];
  PERM_GROUPS.forEach(function(g){ g.perms.forEach(function(d){ PERM_DEFS.push(d); }); });
  // สิทธิ์ที่แยกออกมาใหม่ (migration 0041) แต่ฝั่งตัวตรวจสิทธิ์ของแท็บเจ้าของเมนูยังใช้สิทธิ์เดิมอยู่ — ลบรายการออกเมื่อแท็บนั้นเปลี่ยนมาใช้สิทธิ์ใหม่แล้ว
  var PENDING_ENFORCE = { cells_edit: 'process_edit', staff_edit: 'plan_edit', load_edit: 'plan_edit', master_edit: 'plan_edit' };
  // lab_view เลิกใช้แล้ว (ทุกบัญชีดูหน้า LAB ได้) — คง label ไว้ให้ประวัติการแก้ไขเก่าแสดงชื่อถูก
  var PERM_LABEL = { org_edit: 'แก้ผังองค์กร', process_edit: 'แก้กระบวนการทำงาน', lab_entry: 'กรอกข้อมูล LAB', lab_recipe: 'ตั้งสูตรอาหาร LAB',
                     lab_view: 'ดูข้อมูล LAB', cells_edit: 'แก้หน่วยการผลิต', staff_edit: 'จัดการบุคลากร', load_edit: 'จัดการภาระงาน', master_edit: 'แก้ค่ามาตรฐานการผลิต', lab_variety: 'จัดการสายพันธุ์', prod_entry: 'กรอกข้อมูล Production', prod_approve: 'อนุมัติ Production (หัวหน้าการผลิต)', prod_soil_recipe: 'ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)', prod_po: 'ออกใบสั่งซื้อ (PO) Production', plan_edit: 'แก้แผนการผลิต (Batch)', manage_users: 'จัดการผู้ใช้' };
  var CAT_LABEL = { lab: 'ข้อมูล LAB', production: 'ข้อมูล Production', access: 'ผู้ใช้/Role' };

  var ROLES = [], PERMS = [], USERS = [], AUDIT = [];
  var currentRoleId = null, draft = null;   // draft = Set ของ "perm|bu" ของ Role ที่กำลังแก้
  var editingUser = null, roleModalMode = 'new';
  var loadedOnce = false;

  function $(id){ return document.getElementById(id); }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function fmtTime(iso){
    if (!iso) return '';
    var d = new Date(iso);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function errMsg(e){ return (e && (e.message || e.error_description)) || 'เกิดข้อผิดพลาด'; }
  function rpc(name, params){
    return sb.rpc(name, params).then(function(res){ if (res.error) throw res.error; return res.data; });
  }
  function select(q){ return q.then(function(res){ if (res.error) throw res.error; return res.data || []; }); }
  // Edge Function admin-users (migration 0037): เพิ่มผู้ใช้ / รีเซ็ตรหัสผ่าน / ban — supabase-js แนบ token ของ Admin ให้เอง
  var FN_NAME = 'admin-users';
  function fn(body){
    return sb.functions.invoke(FN_NAME, { body: body }).then(function(r){
      if (!r.error) return r.data;
      var res = r.error.context, status = res && res.status;
      var parse = res && typeof res.json === 'function' ? res.json().catch(function(){ return null; }) : Promise.resolve(null);
      return parse.then(function(j){
        var msg = (j && j.message) || r.error.message || 'เกิดข้อผิดพลาด';
        if (/requested function was not found/i.test(msg)) msg = 'ยังไม่ได้ติดตั้ง Edge Function "' + FN_NAME + '" ใน Supabase — แจ้งผู้ดูแลระบบ';
        else if (!status) msg = 'ติดต่อ Edge Function "' + FN_NAME + '" ไม่ได้ — ตรวจว่า deploy แล้ว และอินเทอร์เน็ตใช้งานได้';
        throw Object.assign(new Error(msg), { status: status });
      });
    });
  }
  // ที่อยู่เต็มของหน้า "เปิดใช้ครั้งแรก" (admin/activate.html) — หน้า Admin แสดงให้คัดลอกส่งผู้ใช้
  var ACTIVATE_URL = new URL('activate.html', location.href).href.split('?')[0];
  function activateLink(email){ return ACTIVATE_URL + '?email=' + encodeURIComponent(email); }

  var toastTimer;
  function toast(text, isError){
    var t = $('adm-toast');
    t.textContent = text; t.className = 'adm-toast' + (isError ? ' is-error' : ''); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.hidden = true; }, isError ? 5000 : 2200);
  }
  function busy(btn, on, label){
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || 'กำลังบันทึก…'; btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
  }

  // ---------- เข้าระบบ / สิทธิ์ ----------
  function showGate(which){
    ['adm-loading', 'adm-login', 'adm-denied'].forEach(function(id){ $(id).hidden = id !== which; });
    $('adm-gate-wrap').hidden = false;
    $('adm-console').hidden = true;
    $('app-hamburger-btn').hidden = true;
  }
  function showConsole(){
    $('adm-gate-wrap').hidden = true;
    $('adm-console').hidden = false;
    $('app-hamburger-btn').hidden = false;
  }
  function syncAuthBtn(){
    var email = window.pslCurrentUserEmail && window.pslCurrentUserEmail();
    var btn = $('auth-btn');
    btn.hidden = !email;
    btn.textContent = email ? email + ' · ออกจากระบบ' : '';
    btn.classList.toggle('is-editor', !!email);
  }
  var syncSeq = 0;
  function syncAccess(){
    syncAuthBtn();
    var email = window.pslCurrentUserEmail && window.pslCurrentUserEmail();
    if (!email) { loadedOnce = false; showGate('adm-login'); return; }
    var seq = ++syncSeq;
    rpc('has_perm', { p_perm: 'manage_users', p_bu: '*' }).then(function(ok){
      if (seq !== syncSeq) return;
      if (ok) { showConsole(); if (!loadedOnce) loadAll(); }
      else { $('adm-denied-email').textContent = email; showGate('adm-denied'); }
    }).catch(function(e){
      if (seq !== syncSeq) return;
      $('adm-denied-email').textContent = email + ' (' + errMsg(e) + ')';
      showGate('adm-denied');
    });
  }

  $('adm-login').addEventListener('submit', function(e){
    e.preventDefault();
    var btn = $('adm-login-btn');
    $('adm-login-error').textContent = '';
    busy(btn, true, 'กำลังเข้าสู่ระบบ…');
    window.pslLogin($('adm-login-email').value.trim(), $('adm-login-pass').value).then(function(){
      $('adm-login-pass').value = '';
      busy(btn, false); syncAccess();
    }).catch(function(err){
      busy(btn, false);
      $('adm-login-error').textContent = /invalid/i.test(errMsg(err)) ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : errMsg(err);
    });
  });
  function logout(){ window.pslLogout().then(syncAccess); }
  $('auth-btn').addEventListener('click', logout);
  document.querySelectorAll('[data-logout]').forEach(function(b){ b.addEventListener('click', logout); });

  // ---------- โหลดข้อมูล ----------
  function loadAll(){
    loadedOnce = true;
    return Promise.all([
      select(sb.from('app_roles').select('id,name').order('name')),
      select(sb.from('app_role_perms').select('role_id,perm,bu')),
      rpc('admin_list_users', {}),
      select(sb.from('audit_log').select('id,at,actor_email,actor_kind,category,action,target,detail').order('at', { ascending: false }).limit(2000))
    ]).then(function(r){
      ROLES = r[0]; PERMS = r[1]; USERS = r[2] || []; AUDIT = r[3];
      if (!ROLES.some(function(x){ return x.id === currentRoleId; })) currentRoleId = ROLES.length ? ROLES[0].id : null;
      draft = savedPermSet(currentRoleId);
      renderAll();
    }).catch(function(e){ toast('โหลดข้อมูลไม่สำเร็จ: ' + errMsg(e), true); });
  }
  function reloadAfterSave(){ return loadAll().then(function(){ syncAccess(); }); }
  function renderAll(){ renderUsers(); renderRoles(); renderAudit(); }

  function roleById(id){ for (var i = 0; i < ROLES.length; i++) if (ROLES[i].id === id) return ROLES[i]; return null; }
  function savedPermSet(roleId){
    var s = new Set();
    PERMS.forEach(function(p){ if (p.role_id === roleId) s.add(p.perm + '|' + p.bu); });
    return s;
  }
  function usersInRole(roleId){ return USERS.filter(function(u){ return (u.role_ids || []).indexOf(roleId) > -1; }); }
  function roleSummary(roleId){
    var s = savedPermSet(roleId);
    if (s.has('manage_users|*')) return 'จัดการผู้ใช้ + สิทธิ์ตามที่ตั้งไว้';
    var by = {};
    s.forEach(function(k){ var p = k.split('|'); (by[p[0]] = by[p[0]] || []).push(p[1].replace('BU', '')); });
    var out = PERM_DEFS.filter(function(d){ return by[d[0]]; }).map(function(d){ return d[1] + ' (' + by[d[0]].sort().join(',') + ')'; });
    return out.length ? out.join(', ') : 'ยังไม่มีสิทธิ์';
  }
  function pending(u){ return u.is_active !== false && !u.password_set_at; }   // Admin เพิ่ม/รีเซ็ตแล้ว เจ้าของยังไม่ตั้งรหัสผ่าน
  function badge(u){
    if (u.is_active === false) return '<span class="kpi-dash-badge is-check">ปิดใช้งาน</span>';
    if (pending(u)) return '<span class="kpi-dash-badge adm-badge-wait" title="รอเจ้าของอีเมลไปตั้งรหัสผ่านที่หน้าเปิดใช้ครั้งแรก">รอตั้งรหัสผ่าน</span>';
    return '<span class="kpi-dash-badge is-ok">ใช้งาน</span>';
  }
  function showNotice(html){ var n = $('users-notice'); n.innerHTML = html; n.hidden = !html; }
  function activateHint(email){
    var url = activateLink(email);
    return 'ส่งลิงก์นี้ให้เจ้าของอีเมลตั้งรหัสผ่านเองทันที: <a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(url) +
      '</a> <button type="button" class="adm-link" data-copy-activate="' + esc(url) + '">คัดลอกลิงก์</button>';
  }

  // ---------- 1. ผู้ใช้ ----------
  function renderUsers(){
    var sel = $('users-role-filter'), keep = sel.value;
    sel.innerHTML = '<option value="">Role: ทั้งหมด</option>' + ROLES.map(function(r){
      return '<option value="' + esc(r.id) + '">Role: ' + esc(r.name) + '</option>';
    }).join('') + '<option value="none">Role: ยังไม่มี Role</option>';
    sel.value = keep && (keep === 'none' || roleById(keep)) ? keep : '';
    var q = $('users-search').value.trim().toLowerCase(), rf = sel.value;
    var rows = USERS.filter(function(u){
      if (q && (u.email + ' ' + (u.display_name || '')).toLowerCase().indexOf(q) === -1) return false;
      if (rf === 'none') return !(u.role_ids || []).length;
      if (rf) return (u.role_ids || []).indexOf(rf) > -1;
      return true;
    });
    $('users-body').innerHTML = rows.length ? rows.map(function(u){
      var names = (u.role_ids || []).map(roleById).filter(Boolean).map(function(r){ return r.name; }).sort();
      var chips = names.length ? '<div class="adm-chips">' + names.map(function(n){ return '<span class="adm-chip">' + esc(n) + '</span>'; }).join('') + '</div>'
                               : '<span class="adm-muted">ยังไม่มี Role — เข้าระบบได้แต่แก้อะไรไม่ได้</span>';
      return '<tr><td><b>' + esc(u.email) + '</b></td><td>' + (u.display_name ? esc(u.display_name) : '<span class="adm-muted">—</span>') +
        '</td><td>' + chips + '</td><td>' + badge(u) + '</td><td class="adm-muted" style="white-space:nowrap">' +
        (u.last_sign_in_at ? fmtTime(u.last_sign_in_at) : 'ยังไม่เคยเข้า') + '</td><td><button type="button" class="btn" data-user="' +
        esc(u.user_id) + '" aria-label="แก้ไข ' + esc(u.email) + '">แก้ไข</button></td></tr>';
    }).join('') : '<tr><td colspan="6" class="adm-empty">ไม่พบผู้ใช้</td></tr>';
  }
  $('users-search').addEventListener('input', renderUsers);
  $('users-role-filter').addEventListener('change', renderUsers);
  $('users-body').addEventListener('click', function(e){
    var b = e.target.closest('[data-user]'); if (!b) return;
    editingUser = USERS.filter(function(u){ return u.user_id === b.dataset.user; })[0];
    if (!editingUser) return;
    $('user-modal-email').textContent = editingUser.email;
    $('user-modal-name').value = editingUser.display_name || '';
    $('user-modal-active').checked = editingUser.is_active !== false;
    $('user-modal-error').textContent = '';
    $('user-modal-pw-msg').textContent = ''; $('user-modal-pw-msg').style.color = '';
    $('user-modal-pw-state').textContent = editingUser.is_active === false ? '· บัญชีปิดใช้งาน'
      : pending(editingUser) ? '· รอเจ้าของตั้งรหัสผ่าน' : '· เจ้าของตั้งรหัสผ่านแล้ว';
    $('user-modal-reset').disabled = editingUser.is_active === false;
    $('user-modal-roles').innerHTML = ROLES.length ? ROLES.map(function(r){
      return '<label class="adm-check"><input type="checkbox" value="' + esc(r.id) + '"' +
        ((editingUser.role_ids || []).indexOf(r.id) > -1 ? ' checked' : '') + '><span>' + esc(r.name) +
        '<small>' + esc(roleSummary(r.id)) + '</small></span></label>';
    }).join('') : '<span class="adm-muted">ยังไม่มี Role — สร้างที่เมนู "Role และสิทธิ์" ก่อน</span>';
    openModal('user-modal');
  });
  // รีเซ็ตรหัสผ่าน (ลืมรหัสผ่าน) — Edge Function ล้างรหัสเดิมเป็นค่าสุ่ม + ออกจากระบบทุกเครื่อง + บันทึกประวัติ (migration 0037)
  // แล้วเจ้าของตั้งรหัสใหม่เองที่หน้าเปิดใช้ครั้งแรก — Admin ไม่ตั้ง/ไม่เห็นรหัสผ่าน (admin_set_user_password ของ 0036 ถอนสิทธิ์แล้ว)
  $('user-modal-reset').addEventListener('click', function(){
    var btn = this, msg = $('user-modal-pw-msg'), u = editingUser;
    msg.style.color = ''; msg.textContent = '';
    if (!window.confirm('รีเซ็ตรหัสผ่านของ ' + u.email + ' ?\nรหัสเดิมใช้ไม่ได้ทันทีและผู้ใช้ถูกออกจากระบบทุกเครื่อง — ต้องไปตั้งรหัสใหม่ที่หน้า "เปิดใช้ครั้งแรก"')) return;
    busy(btn, true, 'กำลังรีเซ็ต…');
    fn({ action: 'reset', user_id: u.user_id }).then(function(){
      busy(btn, false); closeModal('user-modal');
      toast('รีเซ็ตรหัสผ่านแล้ว'); showNotice('รีเซ็ตรหัสผ่านของ ' + esc(u.email) + ' แล้ว — ' + activateHint(u.email));
      reloadAfterSave();
    }).catch(function(e){ busy(btn, false); msg.textContent = errMsg(e); });
  });
  $('user-modal-save').addEventListener('click', function(){
    var btn = this, ids = [];
    $('user-modal-roles').querySelectorAll('input:checked').forEach(function(c){ ids.push(c.value); });
    var u = editingUser, active = $('user-modal-active').checked, activeChanged = active !== (u.is_active !== false);
    busy(btn, true);
    rpc('admin_set_user', { p_user: u.user_id, p_display_name: $('user-modal-name').value.trim(),
                            p_active: active, p_role_ids: ids }).then(function(){
      busy(btn, false); closeModal('user-modal'); toast('บันทึกแล้ว'); reloadAfterSave();
      // เปิด/ปิดใช้งาน: ให้ Auth ban/ปลด ban ตาม (ปิดแล้วเข้าระบบไม่ได้จริง ไม่ใช่แค่ไม่มีสิทธิ์)
      if (activeChanged) fn({ action: 'sync_ban', user_id: u.user_id }).catch(function(e){
        toast('บันทึกสถานะแล้ว แต่ปรับบัญชีใน Auth ไม่สำเร็จ: ' + errMsg(e), true);
      });
    }).catch(function(e){ busy(btn, false); $('user-modal-error').textContent = errMsg(e); });
  });

  // ---------- เพิ่มผู้ใช้ (Edge Function: สร้างบัญชีที่ยังไม่มีรหัสผ่าน → เจ้าของเปิดใช้ครั้งแรกเอง) ----------
  $('user-new-btn').addEventListener('click', function(){
    $('add-user-email').value = ''; $('add-user-name').value = ''; $('add-user-error').textContent = '';
    $('add-user-roles').innerHTML = ROLES.length ? ROLES.map(function(r){
      return '<label class="adm-check"><input type="checkbox" value="' + esc(r.id) + '"><span>' + esc(r.name) +
        '<small>' + esc(roleSummary(r.id)) + '</small></span></label>';
    }).join('') : '<span class="adm-muted">ยังไม่มี Role — เพิ่มผู้ใช้ก่อนแล้วกำหนด Role ทีหลังได้</span>';
    openModal('add-user-modal'); $('add-user-email').focus();
  });
  $('add-user-save').addEventListener('click', function(){
    var btn = this, err = $('add-user-error'), email = $('add-user-email').value.trim().toLowerCase(), ids = [];
    $('add-user-roles').querySelectorAll('input:checked').forEach(function(c){ ids.push(c.value); });
    err.textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'รูปแบบอีเมลไม่ถูกต้อง'; return; }
    if (USERS.some(function(u){ return (u.email || '').toLowerCase() === email; })) { err.textContent = 'อีเมลนี้มีอยู่ในระบบแล้ว'; return; }
    busy(btn, true, 'กำลังเพิ่ม…');
    fn({ action: 'create', email: email, name: $('add-user-name').value.trim(), role_ids: ids }).then(function(){
      busy(btn, false); closeModal('add-user-modal');
      toast('เพิ่มผู้ใช้แล้ว'); showNotice('เพิ่ม ' + esc(email) + ' แล้ว — ' + activateHint(email));
      reloadAfterSave();
    }).catch(function(e){ busy(btn, false); err.textContent = errMsg(e); });
  });
  $('users-notice').addEventListener('click', function(e){
    var b = e.target.closest('[data-copy-activate]'); if (!b) return;
    var url = b.dataset.copyActivate, done = function(){ toast('คัดลอกลิงก์แล้ว'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function(){ window.prompt('คัดลอกลิงก์นี้', url); });
    else window.prompt('คัดลอกลิงก์นี้', url);
  });

  // ---------- 2. Role และสิทธิ์ ----------
  function isDirty(){
    if (!currentRoleId || !draft) return false;
    var saved = savedPermSet(currentRoleId);
    if (saved.size !== draft.size) return true;
    var diff = false; draft.forEach(function(k){ if (!saved.has(k)) diff = true; });
    return diff;
  }
  function renderRoles(){
    $('role-list').innerHTML = ROLES.length ? ROLES.map(function(r){
      return '<button type="button" class="adm-role-item' + (r.id === currentRoleId ? ' is-active' : '') + '" data-role="' + esc(r.id) +
        '"><b>' + esc(r.name) + '</b><span>' + usersInRole(r.id).length + ' คน</span></button>';
    }).join('') : '<div class="adm-empty">ยังไม่มี Role</div>';
    var r = roleById(currentRoleId);
    $('role-panel').hidden = !r;
    if (!r) return;
    $('role-name').textContent = r.name;
    $('role-count').textContent = 'ผู้ใช้ ' + usersInRole(r.id).length + ' คน';
    var rows = [];
    PERM_GROUPS.forEach(function(g, gi){
      // แถวหัวกลุ่ม: ติ๊กทั้งกลุ่มของ BU นั้น (indeterminate = ติ๊กบางส่วน)
      rows.push('<tr class="adm-group"><td>' + esc(g.title) + '</td>' + BUS.map(function(bu){
        return '<td><input type="checkbox" data-group="' + gi + '|' + bu + '" aria-label="ติ๊กทั้งกลุ่ม ' + esc(g.title) + ' ' + bu + '" title="ติ๊ก/ยกเลิกทั้งกลุ่ม ' + bu + '"></td>';
      }).join('') + '</tr>');
      g.perms.forEach(function(d){
        var note = PENDING_ENFORCE[d[0]] ? ' <em class="adm-pending">ตอนนี้ระบบยังตรวจด้วยสิทธิ์ "' + esc(PERM_LABEL[PENDING_ENFORCE[d[0]]] || PENDING_ENFORCE[d[0]]) + '" — รอแท็บเจ้าของเมนูเปลี่ยนมาใช้สิทธิ์นี้</em>' : '';
        rows.push('<tr><td><b>' + esc(d[1]) + '</b><span>' + esc(d[2]) + note + '</span></td>' + BUS.map(function(bu){
          var key = d[0] + '|' + bu;
          return '<td><input type="checkbox" data-perm="' + key + '" aria-label="' + esc(d[1]) + ' ' + bu + '"' + (draft.has(key) ? ' checked' : '') + '></td>';
        }).join('') + '</tr>');
      });
    });
    rows.push('<tr class="adm-group"><td colspan="5">ระบบ</td></tr>');
    rows.push('<tr><td><b>จัดการผู้ใช้</b><span>เข้าหน้า Admin นี้ (ทั้งระบบ ไม่แยก BU)</span></td><td colspan="4"><input type="checkbox" data-perm="manage_users|*" aria-label="จัดการผู้ใช้"' +
      (draft.has('manage_users|*') ? ' checked' : '') + '></td></tr>');
    $('matrix-body').innerHTML = rows.join('');
    syncGroupBoxes();
    syncRoleDirty();
  }
  // สถานะช่องหัวกลุ่ม = ทุกช่องในกลุ่มของ BU นั้นติ๊กครบ / บางส่วน (indeterminate) / ไม่ติ๊ก
  function syncGroupBoxes(){
    $('matrix-body').querySelectorAll('input[data-group]').forEach(function(box){
      var gi = +box.dataset.group.split('|')[0], bu = box.dataset.group.split('|')[1];
      var keys = PERM_GROUPS[gi].perms.map(function(d){ return d[0] + '|' + bu; });
      var n = keys.filter(function(k){ return draft.has(k); }).length;
      box.checked = n === keys.length; box.indeterminate = n > 0 && n < keys.length;
    });
  }
  function syncRoleDirty(){
    var d = isDirty();
    $('role-dirty').hidden = !d;
    $('role-save-btn').disabled = !d;
    $('role-cancel-btn').disabled = !d;
  }
  $('matrix-body').addEventListener('change', function(e){
    var g = e.target.dataset && e.target.dataset.group;
    if (g) {   // ติ๊ก/ยกเลิกทั้งกลุ่มของ BU นั้น
      var gi = +g.split('|')[0], bu = g.split('|')[1];
      PERM_GROUPS[gi].perms.forEach(function(d){
        var k = d[0] + '|' + bu;
        if (e.target.checked) draft.add(k); else draft.delete(k);
        var cb = $('matrix-body').querySelector('input[data-perm="' + k + '"]'); if (cb) cb.checked = e.target.checked;
      });
      syncGroupBoxes(); syncRoleDirty(); return;
    }
    var k = e.target.dataset && e.target.dataset.perm; if (!k) return;
    if (e.target.checked) draft.add(k); else draft.delete(k);
    syncGroupBoxes(); syncRoleDirty();
  });
  $('role-list').addEventListener('click', function(e){
    var b = e.target.closest('[data-role]'); if (!b || b.dataset.role === currentRoleId) return;
    if (isDirty() && !confirm('สิทธิ์ของ Role นี้ยังไม่ได้บันทึก — ทิ้งการแก้ไขแล้วเปลี่ยน Role?')) return;
    currentRoleId = b.dataset.role; draft = savedPermSet(currentRoleId); renderRoles();
  });
  $('role-cancel-btn').addEventListener('click', function(){ draft = savedPermSet(currentRoleId); renderRoles(); });
  function permsPayload(set){
    var out = []; set.forEach(function(k){ var p = k.split('|'); out.push({ perm: p[0], bu: p[1] }); }); return out;
  }
  $('role-save-btn').addEventListener('click', function(){
    var btn = this, r = roleById(currentRoleId); if (!r) return;
    busy(btn, true);
    rpc('admin_save_role', { p_role: r.id, p_name: r.name, p_perms: permsPayload(draft) }).then(function(){
      busy(btn, false); toast('บันทึกสิทธิ์ของ "' + r.name + '" แล้ว'); reloadAfterSave();
    }).catch(function(e){ busy(btn, false); syncRoleDirty(); toast(errMsg(e), true); });
  });
  $('role-new-btn').addEventListener('click', function(){
    roleModalMode = 'new';
    $('role-modal-title').textContent = 'สร้าง Role';
    $('role-modal-save').textContent = 'สร้าง';
    $('role-modal-name').value = '';
    $('role-modal-copy-wrap').hidden = false;
    $('role-modal-copy').innerHTML = '<option value="">— เริ่มจากว่าง —</option>' + ROLES.map(function(r){
      return '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>';
    }).join('');
    $('role-modal-error').textContent = '';
    openModal('role-modal'); $('role-modal-name').focus();
  });
  $('role-rename-btn').addEventListener('click', function(){
    var r = roleById(currentRoleId); if (!r) return;
    roleModalMode = 'rename';
    $('role-modal-title').textContent = 'แก้ชื่อ Role';
    $('role-modal-save').textContent = 'บันทึก';
    $('role-modal-name').value = r.name;
    $('role-modal-copy-wrap').hidden = true;
    $('role-modal-error').textContent = '';
    openModal('role-modal'); $('role-modal-name').focus();
  });
  $('role-modal-save').addEventListener('click', function(){
    var btn = this, name = $('role-modal-name').value.trim();
    if (!name) { $('role-modal-error').textContent = 'ต้องใส่ชื่อ Role'; return; }
    if (ROLES.some(function(r){ return r.name === name && !(roleModalMode === 'rename' && r.id === currentRoleId); })) {
      $('role-modal-error').textContent = 'มี Role ชื่อนี้แล้ว'; return;
    }
    var params;
    if (roleModalMode === 'new') {
      var from = $('role-modal-copy').value;
      params = { p_role: null, p_name: name, p_perms: permsPayload(from ? savedPermSet(from) : new Set()) };
    } else {
      params = { p_role: currentRoleId, p_name: name, p_perms: permsPayload(savedPermSet(currentRoleId)) };
    }
    busy(btn, true);
    rpc('admin_save_role', params).then(function(id){
      busy(btn, false); closeModal('role-modal');
      if (roleModalMode === 'new' && id) currentRoleId = id;
      toast(roleModalMode === 'new' ? 'สร้าง Role แล้ว' : 'แก้ชื่อแล้ว');
      var keepDraft = roleModalMode === 'rename' ? draft : null;
      reloadAfterSave().then(function(){ if (keepDraft) { draft = keepDraft; renderRoles(); } });
    }).catch(function(e){ busy(btn, false); $('role-modal-error').textContent = errMsg(e); });
  });
  $('role-delete-btn').addEventListener('click', function(){
    var r = roleById(currentRoleId); if (!r) return;
    var n = usersInRole(r.id).length;
    if (!confirm('ลบ Role "' + r.name + '"?' + (n ? '\nผู้ใช้ ' + n + ' คนจะเสียสิทธิ์ที่ได้จาก Role นี้' : ''))) return;
    rpc('admin_delete_role', { p_role: r.id }).then(function(){
      toast('ลบ Role แล้ว'); currentRoleId = null; reloadAfterSave();
    }).catch(function(e){ toast(errMsg(e), true); });
  });

  // ---------- เจ้าหน้าที่ LAB / Production ย้ายไปหน้า Planning (BU102/index.html#staff) แล้ว — ใช้ RPC plan_* ของ migration 0028 ----------

  // ---------- 4. ประวัติการแก้ไข ----------
  function auditRows(){
    var cat = $('audit-cat-filter').value, actor = $('audit-actor-filter').value, days = $('audit-period-filter').value;
    var since = days ? Date.now() - (+days) * 864e5 : 0;
    return AUDIT.filter(function(a){
      if (cat && a.category !== cat) return false;
      if (actor && a.actor_email !== actor) return false;
      if (since && new Date(a.at).getTime() < since) return false;
      return true;
    });
  }
  function renderAudit(){
    var sel = $('audit-actor-filter'), keep = sel.value;
    var actors = Array.from(new Set(AUDIT.map(function(a){ return a.actor_email; }))).sort();
    sel.innerHTML = '<option value="">ผู้ทำ: ทั้งหมด</option>' + actors.map(function(a){
      return '<option value="' + esc(a) + '">ผู้ทำ: ' + esc(a) + '</option>';
    }).join('');
    sel.value = actors.indexOf(keep) > -1 ? keep : '';
    var rows = auditRows();
    $('audit-body').innerHTML = rows.length ? rows.map(function(a){
      return '<tr><td class="adm-muted" style="white-space:nowrap">' + fmtTime(a.at) + '</td><td>' + esc(a.actor_email) +
        (a.actor_kind === 'lab_email' ? ' <span class="adm-muted">(อีเมล)</span>' : '') + '</td><td><b>' + esc(a.action) +
        '</b></td><td>' + esc(a.target || '') + '</td><td class="adm-diff">' + esc(a.detail || '') + '</td></tr>';
    }).join('') : '<tr><td colspan="5" class="adm-empty">ไม่มีรายการในช่วงที่เลือก</td></tr>';
  }
  ['audit-cat-filter', 'audit-actor-filter', 'audit-period-filter'].forEach(function(id){ $(id).addEventListener('change', renderAudit); });
  $('audit-export-btn').addEventListener('click', function(){
    var rows = auditRows();
    var csvCell = function(v){ v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [['เวลา', 'ผู้ทำ', 'วิธีเข้า', 'ประเภท', 'การกระทำ', 'รายการ', 'รายละเอียด'].join(',')].concat(rows.map(function(a){
      return [fmtTime(a.at), a.actor_email, a.actor_kind === 'lab_email' ? 'อีเมล' : 'บัญชี', CAT_LABEL[a.category] || a.category,
              a.action, a.target, a.detail].map(csvCell).join(',');
    }));
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var d = new Date(), a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ProcessCap_audit_' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
  });

  // ---------- เมนูซ้าย / modal ----------
  var nav = $('app-sidebar-nav');
  nav.addEventListener('click', function(e){
    var b = e.target.closest('[data-view]'); if (!b) return;
    nav.querySelectorAll('.app-nav-item').forEach(function(x){ x.classList.toggle('is-active', x === b); });
    ['users', 'roles', 'audit'].forEach(function(v){ $(v + '-view').hidden = v !== b.dataset.view; });
    nav.classList.remove('is-open'); $('app-hamburger-btn').setAttribute('aria-expanded', 'false');
  });
  $('app-hamburger-btn').addEventListener('click', function(){
    var open = nav.classList.toggle('is-open'); this.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  function openModal(id){ $(id).hidden = false; }
  function closeModal(id){ $(id).hidden = true; }
  document.querySelectorAll('.modal-overlay').forEach(function(m){
    m.addEventListener('click', function(e){ if (e.target === m || e.target.closest('[data-close]')) m.hidden = true; });
  });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') document.querySelectorAll('.modal-overlay').forEach(function(m){ m.hidden = true; });
  });
  window.addEventListener('beforeunload', function(e){ if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  // sticky offset (เหมือนหน้า BU — header สูงไม่คงที่บนจอแคบ)
  function syncHeaderH(){
    var h = document.querySelector('.app-header');
    if (h) document.documentElement.style.setProperty('--app-header-h', h.getBoundingClientRect().height + 'px');
  }
  syncHeaderH(); window.addEventListener('resize', syncHeaderH);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncHeaderH);

  window.pslOnAuthChange = syncAccess;
  if (window.pslAuthReady) window.pslAuthReady.then(syncAccess);
})();
