/* ProcessCap — Admin page (/admin/): ผู้ใช้ · Role และสิทธิ์ · เจ้าหน้าที่ LAB · ประวัติการแก้ไข
   อ่านตาราง app_roles/app_role_perms/lab_staff/audit_log (RLS: เฉพาะผู้มีสิทธิ์ manage_users) และเขียนผ่าน
   RPC admin_* เท่านั้น (supabase/migrations/0008_admin_rbac.sql) — ตัวกันสิทธิ์จริงอยู่ที่ฐานข้อมูล หน้านี้แค่แสดงผล */
(function(){
  var sb = window.sb;
  var BUS = ['BU101', 'BU102', 'BU103', 'BU104'];
  var LAB_BUS = ['BU102'];  // BU ที่มี LAB ตอนนี้ — สิทธิ์ LAB ติ๊กได้เฉพาะคอลัมน์เหล่านี้
  var PERM_DEFS = [
    ['org_edit', 'แก้ผังองค์กร', 'ผังองค์กรระดับธุรกิจ'],
    ['process_edit', 'แก้ผังกระบวนการ', 'ผังกระบวนการ (รวมรายละเอียดกล่อง)'],
    ['lab_entry', 'กรอกข้อมูล LAB', 'บันทึก/แก้ไขข้อมูลในหน้า LAB (เข้าด้วยอีเมลของบัญชีได้)'],
    ['lab_view', 'ดูข้อมูล LAB', 'ดูข้อมูลดิบ/ประวัติของ LAB (Report ยังเปิดให้ทุกคนดู)'],
    ['prod_entry', 'กรอกข้อมูล Production', 'ตรวจรับการส่งมอบจาก R&D เข้าเป็น Batch ในหน้า Production (เข้าด้วยอีเมลของบัญชีได้)'],
    ['plan_edit', 'แก้แผนการผลิต / จัดการเจ้าหน้าที่', 'แก้แผนในหน้าวางแผนการผลิต และเพิ่ม/แก้เจ้าหน้าที่ LAB/Production + ตั้งรหัสพนักงาน']
  ];
  var PERM_LABEL = { org_edit: 'แก้ผังองค์กร', process_edit: 'แก้ผังกระบวนการ', lab_entry: 'กรอกข้อมูล LAB',
                     lab_view: 'ดูข้อมูล LAB', prod_entry: 'กรอกข้อมูล Production', plan_edit: 'แก้แผนการผลิต / จัดการเจ้าหน้าที่', manage_users: 'จัดการผู้ใช้' };
  var TEAM_LABEL = { lab: 'LAB', prod: 'Production' };
  var CAT_LABEL = { lab: 'ข้อมูล LAB', production: 'ข้อมูล Production', access: 'ผู้ใช้/Role' };

  var ROLES = [], PERMS = [], USERS = [], LAB = [], AUDIT = [];
  var currentRoleId = null, draft = null;   // draft = Set ของ "perm|bu" ของ Role ที่กำลังแก้
  var editingUser = null, editingLab = null, roleModalMode = 'new';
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
      select(sb.from('lab_staff').select('email,name,position,bu,is_active,teams,created_at').order('email')),
      select(sb.from('audit_log').select('id,at,actor_email,actor_kind,category,action,target,detail').order('at', { ascending: false }).limit(2000))
    ]).then(function(r){
      ROLES = r[0]; PERMS = r[1]; USERS = r[2] || []; LAB = r[3]; AUDIT = r[4];
      if (!ROLES.some(function(x){ return x.id === currentRoleId; })) currentRoleId = ROLES.length ? ROLES[0].id : null;
      draft = savedPermSet(currentRoleId);
      renderAll();
    }).catch(function(e){ toast('โหลดข้อมูลไม่สำเร็จ: ' + errMsg(e), true); });
  }
  function reloadAfterSave(){ return loadAll().then(function(){ syncAccess(); }); }
  function renderAll(){ renderUsers(); renderRoles(); renderLab(); renderAudit(); }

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
  function badge(on){ return '<span class="kpi-dash-badge ' + (on ? 'is-ok' : 'is-check') + '">' + (on ? 'ใช้งาน' : 'ปิดใช้งาน') + '</span>'; }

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
        '</td><td>' + chips + '</td><td>' + badge(u.is_active !== false) + '</td><td class="adm-muted" style="white-space:nowrap">' +
        (u.last_sign_in_at ? fmtTime(u.last_sign_in_at) : 'ยังไม่เคยเข้า') + '</td><td><button type="button" class="adm-link" data-user="' +
        esc(u.user_id) + '">กำหนด Role</button></td></tr>';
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
    $('user-modal-roles').innerHTML = ROLES.length ? ROLES.map(function(r){
      return '<label class="adm-check"><input type="checkbox" value="' + esc(r.id) + '"' +
        ((editingUser.role_ids || []).indexOf(r.id) > -1 ? ' checked' : '') + '><span>' + esc(r.name) +
        '<small>' + esc(roleSummary(r.id)) + '</small></span></label>';
    }).join('') : '<span class="adm-muted">ยังไม่มี Role — สร้างที่เมนู "Role และสิทธิ์" ก่อน</span>';
    openModal('user-modal');
  });
  $('user-modal-save').addEventListener('click', function(){
    var btn = this, ids = [];
    $('user-modal-roles').querySelectorAll('input:checked').forEach(function(c){ ids.push(c.value); });
    busy(btn, true);
    rpc('admin_set_user', { p_user: editingUser.user_id, p_display_name: $('user-modal-name').value.trim(),
                            p_active: $('user-modal-active').checked, p_role_ids: ids }).then(function(){
      busy(btn, false); closeModal('user-modal'); toast('บันทึกแล้ว'); reloadAfterSave();
    }).catch(function(e){ busy(btn, false); $('user-modal-error').textContent = errMsg(e); });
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
    var rows = PERM_DEFS.map(function(d){
      return '<tr><td><b>' + d[1] + '</b><span>' + d[2] + '</span></td>' + BUS.map(function(bu){
        var na = (d[0] === 'lab_entry' || d[0] === 'lab_view' || d[0] === 'prod_entry') && LAB_BUS.indexOf(bu) === -1;
        var key = d[0] + '|' + bu;
        return '<td>' + (na ? '<span class="adm-na" title="BU นี้ยังไม่มี LAB">—</span>'
          : '<input type="checkbox" data-perm="' + key + '" aria-label="' + d[1] + ' ' + bu + '"' + (draft.has(key) ? ' checked' : '') + '>') + '</td>';
      }).join('') + '</tr>';
    });
    rows.push('<tr><td><b>จัดการผู้ใช้</b><span>เข้าหน้า Admin นี้ (ทั้งระบบ ไม่แยก BU)</span></td><td colspan="4"><input type="checkbox" data-perm="manage_users|*" aria-label="จัดการผู้ใช้"' +
      (draft.has('manage_users|*') ? ' checked' : '') + '></td></tr>');
    $('matrix-body').innerHTML = rows.join('');
    syncRoleDirty();
  }
  function syncRoleDirty(){
    var d = isDirty();
    $('role-dirty').hidden = !d;
    $('role-save-btn').disabled = !d;
    $('role-cancel-btn').disabled = !d;
  }
  $('matrix-body').addEventListener('change', function(e){
    var k = e.target.dataset && e.target.dataset.perm; if (!k) return;
    if (e.target.checked) draft.add(k); else draft.delete(k);
    syncRoleDirty();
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

  // ---------- 3. เจ้าหน้าที่ LAB / Production (เข้าระบบด้วยชื่อ + รหัสพนักงาน 6 หลัก — 1 คนติ๊กได้ทั้งสองทีม) ----------
  // เพิ่มเจ้าหน้าที่ = ฐานข้อมูลสร้างบัญชีเข้าระบบให้เอง (migration 0020) — ช่วงทดสอบรหัสตั้งต้น 123456 ถ้าไม่กรอก
  function teamsOf(s){ return (s && s.teams && s.teams.length) ? s.teams : ['lab']; }
  function labStats(){
    var s = {};
    AUDIT.forEach(function(a){
      if (a.category !== 'lab' && a.category !== 'production') return;
      var k = (a.actor_email || '').toLowerCase();
      var o = s[k] = s[k] || { n: 0, last: null };
      o.n++; if (!o.last || a.at > o.last) o.last = a.at;
    });
    return s;
  }
  function renderLab(){
    var q = $('lab-search').value.trim().toLowerCase(), st = $('lab-status-filter').value, tm = $('lab-team-filter').value, stats = labStats();
    var rows = LAB.filter(function(s){
      if (q && (s.email + ' ' + s.name + ' ' + (s.position || '')).toLowerCase().indexOf(q) === -1) return false;
      if (tm && teamsOf(s).indexOf(tm) === -1) return false;
      if (st === 'on') return s.is_active; if (st === 'off') return !s.is_active;
      return true;
    });
    $('lab-body').innerHTML = rows.length ? rows.map(function(s){
      var x = stats[s.email] || { n: 0, last: null };
      return '<tr><td><b>' + esc(s.email) + '</b></td><td>' + esc(s.name) + (s.position ? '<br><span class="adm-muted">' + esc(s.position) + '</span>' : '') + '</td><td>' + esc(s.bu) + '</td><td>' + teamsOf(s).map(function(t){ return TEAM_LABEL[t] || t; }).join(', ') + '</td><td>' + badge(s.is_active) +
        '</td><td class="adm-muted" style="white-space:nowrap">' + (x.last ? fmtTime(x.last) : 'ยังไม่เคยบันทึก') +
        '</td><td style="text-align:right;font-variant-numeric:tabular-nums">' + x.n.toLocaleString('th-TH') +
        '</td><td style="white-space:nowrap"><button type="button" class="adm-link" data-lab-edit="' + esc(s.email) + '">แก้ไข</button>' +
        '<button type="button" class="adm-link' + (s.is_active ? ' is-danger' : '') + '" data-lab-toggle="' + esc(s.email) + '">' +
        (s.is_active ? 'ปิดใช้งาน' : 'เปิดใช้งาน') + '</button></td></tr>';
    }).join('') : '<tr><td colspan="8" class="adm-empty">' + (LAB.length ? 'ไม่พบเจ้าหน้าที่' : 'ยังไม่มีเจ้าหน้าที่ — กด "+ เพิ่มเจ้าหน้าที่"') + '</td></tr>';
  }
  $('lab-search').addEventListener('input', renderLab);
  $('lab-status-filter').addEventListener('change', renderLab);
  $('lab-team-filter').addEventListener('change', renderLab);
  function labByEmail(email){ return LAB.filter(function(s){ return s.email === email; })[0]; }
  function openLabModal(staff){
    editingLab = staff || null;
    $('lab-modal-title').textContent = staff ? 'แก้ไขเจ้าหน้าที่' : 'เพิ่มเจ้าหน้าที่';
    var tms = staff ? teamsOf(staff) : ['lab'];
    $('lab-modal-team-lab').checked = tms.indexOf('lab') > -1;
    $('lab-modal-team-prod').checked = tms.indexOf('prod') > -1;
    $('lab-modal-email').value = staff ? staff.email : '';
    $('lab-modal-name').value = staff ? staff.name : '';
    $('lab-modal-position').value = staff ? (staff.position || '') : '';
    $('lab-modal-bu').value = staff ? staff.bu : 'BU102';
    $('lab-modal-active').checked = staff ? staff.is_active : true;
    $('lab-modal-pin').value = '';
    $('lab-modal-pin-hint').textContent = staff ? 'เว้นว่าง = ไม่เปลี่ยนรหัส' : 'เว้นว่าง = 123456 (รหัสตั้งต้นช่วงทดสอบ)';
    $('lab-modal-error').textContent = '';
    openModal('lab-modal'); $('lab-modal-email').focus();
  }
  $('lab-new-btn').addEventListener('click', function(){ openLabModal(null); });
  $('lab-body').addEventListener('click', function(e){
    var ed = e.target.closest('[data-lab-edit]');
    if (ed) { openLabModal(labByEmail(ed.dataset.labEdit)); return; }
    var tg = e.target.closest('[data-lab-toggle]'); if (!tg) return;
    var s = labByEmail(tg.dataset.labToggle); if (!s) return;
    if (s.is_active && !confirm('ปิดใช้งาน ' + s.email + '? เจ้าหน้าที่คนนี้จะเข้าระบบและบันทึกข้อมูลไม่ได้ทันที')) return;
    rpc('admin_save_lab_staff', { p_old_email: s.email, p_email: s.email, p_name: s.name, p_bu: s.bu, p_active: !s.is_active, p_teams: teamsOf(s) }).then(function(){
      toast(s.is_active ? 'ปิดใช้งานแล้ว' : 'เปิดใช้งานแล้ว'); reloadAfterSave();
    }).catch(function(e){ toast(errMsg(e), true); });
  });
  $('lab-modal-save').addEventListener('click', function(){
    var btn = this, email = $('lab-modal-email').value.trim().toLowerCase(), name = $('lab-modal-name').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('lab-modal-error').textContent = 'รูปแบบอีเมลไม่ถูกต้อง'; return; }
    if (!name) { $('lab-modal-error').textContent = 'ต้องใส่ชื่อ-สกุล'; return; }
    var teams = [];
    if ($('lab-modal-team-lab').checked) teams.push('lab');
    if ($('lab-modal-team-prod').checked) teams.push('prod');
    if (!teams.length) { $('lab-modal-error').textContent = 'เลือกทีมอย่างน้อย 1 ทีม'; return; }
    var pin = $('lab-modal-pin').value.trim();
    if (pin && !/^[0-9]{6}$/.test(pin)) { $('lab-modal-error').textContent = 'รหัสพนักงานต้องเป็นตัวเลข 6 หลัก'; return; }
    busy(btn, true);
    rpc('admin_save_lab_staff', { p_old_email: editingLab ? editingLab.email : null, p_email: email, p_name: name,
      p_bu: $('lab-modal-bu').value, p_active: $('lab-modal-active').checked, p_teams: teams }).then(function(){
      return pin ? rpc('admin_set_staff_pin', { p_email: email, p_pin: pin }) : null;
    }).then(function(){
      return rpc('admin_set_staff_position', { p_email: email, p_position: $('lab-modal-position').value.trim() });
    }).then(function(){
      busy(btn, false); closeModal('lab-modal'); toast(pin ? 'บันทึกแล้ว · ตั้งรหัสพนักงานใหม่แล้ว' : 'บันทึกแล้ว'); reloadAfterSave();
    }).catch(function(e){ busy(btn, false); $('lab-modal-error').textContent = errMsg(e); });
  });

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
    ['users', 'roles', 'lab', 'audit'].forEach(function(v){ $(v + '-view').hidden = v !== b.dataset.view; });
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
