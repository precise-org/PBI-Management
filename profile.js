/* profile.js — "โปรไฟล์ของฉัน" (หน้าต่างกลาง ใช้ร่วมทุกหน้าที่เข้าระบบด้วยบัญชีเว็บ) — ผู้ใช้สั่ง 2026-11-12
   - แก้ "ชื่อที่แสดง" ของตัวเอง (RPC my_update_profile — ชื่อนี้ขึ้นเป็นผู้บันทึกในประวัติ LAB/Production)
   - เปลี่ยนรหัสผ่านเอง: ยืนยันรหัสผ่านปัจจุบันก่อน (ลองเข้าระบบด้วย client ชั่วคราวที่ไม่เก็บ session ไม่รบกวนการเข้าระบบอยู่)
     แล้วจึง auth.updateUser({password}) — อย่างน้อย 8 ตัวอักษร
   - อีเมลแก้เองไม่ได้ (เป็นตัวผูกกับ Role) / ลืมรหัสผ่าน = ให้ Admin ตั้งรหัสใหม่ให้ในหน้า Admin แล้วเข้ามาเปลี่ยนเองที่นี่
   - เปิดด้วย window.pslOpenProfile(); แก้ชื่อสำเร็จแล้วยิง event 'psl-profile-changed' {detail:{display_name}} และเรียก window.pslReloadProfile() (app-header.js)
   ต้องโหลดหลัง supabase-client.js (ใช้ window.sb) — ใช้ component กลาง .modal-overlay/.modal-panel + .adm-field/.adm-error */
(function(){
  if (window.pslOpenProfile) return;
  var MIN_PW = 8;
  var dlg = null, info = null;

  function $(sel){ return dlg.querySelector(sel); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function say(sel, msg, ok){ var e = $(sel); e.textContent = msg || ''; e.style.color = ok ? '#15803D' : ''; }
  function errText(e){
    var m = (e && (e.message || e.error_description)) || String(e || '');
    if (/same.*(old|current)|different from the old/i.test(m)) return 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม';
    if (/weak|at least|characters/i.test(m)) return 'รหัสผ่านไม่ปลอดภัยพอ — ใช้อย่างน้อย ' + MIN_PW + ' ตัวอักษร ผสมตัวอักษรและตัวเลข';
    if (/rate limit|too many/i.test(m)) return 'ลองหลายครั้งเกินไป — รอสักครู่แล้วลองใหม่';
    if (/failed to fetch|network/i.test(m)) return 'เชื่อมต่อไม่ได้ — ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่';
    return m;
  }

  function build(){
    dlg = document.createElement('div');
    dlg.className = 'modal-overlay';
    dlg.id = 'psl-profile-modal';
    dlg.hidden = true;
    dlg.innerHTML =
      '<div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="psl-prof-title" style="width:min(520px,100%)">' +
        '<div class="modal-head"><h3 id="psl-prof-title">โปรไฟล์ของฉัน</h3><button type="button" class="modal-close-btn" data-close aria-label="ปิด">✕</button></div>' +
        '<div class="adm-form">' +
          '<div class="adm-field">อีเมล<span class="adm-muted" data-p="email">—</span><span class="hint">แก้อีเมลเองไม่ได้ — ติดต่อ Admin ถ้าต้องการเปลี่ยน</span></div>' +
          '<div class="adm-field">สิทธิ์ (Role)<span class="adm-muted" data-p="roles">—</span></div>' +
          '<label class="adm-field">ชื่อที่แสดง<input type="text" data-p="name" maxlength="80" autocomplete="name">' +
            '<span class="hint">ชื่อนี้จะขึ้นเป็นผู้บันทึกในประวัติการทำงาน</span></label>' +
          '<div class="adm-error" data-p="name-msg" role="alert"></div>' +
          '<div><button type="button" class="btn btn-primary" data-p="name-save">บันทึกชื่อ</button></div>' +
          '<hr style="border:0;border-top:1px solid var(--line);margin:6px 0">' +
          '<b style="font-size:14px">เปลี่ยนรหัสผ่าน</b>' +
          '<label class="adm-field">รหัสผ่านปัจจุบัน<input type="password" data-p="pw-old" autocomplete="current-password"></label>' +
          '<label class="adm-field">รหัสผ่านใหม่<input type="password" data-p="pw-new" autocomplete="new-password"><span class="hint">อย่างน้อย ' + MIN_PW + ' ตัวอักษร</span></label>' +
          '<label class="adm-field">ยืนยันรหัสผ่านใหม่<input type="password" data-p="pw-new2" autocomplete="new-password"></label>' +
          '<div class="adm-error" data-p="pw-msg" role="alert"></div>' +
          '<div><button type="button" class="btn btn-primary" data-p="pw-save">เปลี่ยนรหัสผ่าน</button></div>' +
          '<p class="adm-muted" style="font-size:12.5px;line-height:1.6;margin:0">ลืมรหัสผ่าน? ติดต่อ Admin เพื่อให้ตั้งรหัสผ่านใหม่ให้ แล้วเข้าสู่ระบบด้วยรหัสนั้น และเปลี่ยนเป็นรหัสของคุณเองที่หน้านี้</p>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function(e){ if (e.target === dlg || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && dlg && !dlg.hidden) close(); });
    $('[data-p="name-save"]').addEventListener('click', saveName);
    $('[data-p="pw-save"]').addEventListener('click', savePassword);
    dlg.addEventListener('keydown', function(e){
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      var p = e.target.getAttribute('data-p');
      if (p === 'name') saveName(); else savePassword();
    });
  }
  function close(){ if (dlg) dlg.hidden = true; }

  function load(){
    return Promise.resolve(window.sb.rpc('my_profile')).then(function(res){
      if (res.error) throw res.error;
      info = (Array.isArray(res.data) ? res.data[0] : res.data) || {};
    }).catch(function(){
      info = {email: window.pslCurrentUserEmail ? window.pslCurrentUserEmail() : '', display_name: '', roles: ''};
    }).then(function(){
      $('[data-p="email"]').textContent = info.email || '—';
      $('[data-p="roles"]').textContent = info.roles || 'ยังไม่มี Role — ติดต่อ Admin';
      $('[data-p="name"]').value = info.display_name || '';
    });
  }

  function saveName(){
    var v = $('[data-p="name"]').value.trim(), btn = $('[data-p="name-save"]');
    say('[data-p="name-msg"]', '');
    if (!v) { say('[data-p="name-msg"]', 'กรุณากรอกชื่อที่แสดง'); return; }
    btn.disabled = true;
    Promise.resolve(window.sb.rpc('my_update_profile', {p_display_name: v})).then(function(res){
      btn.disabled = false;
      if (res.error) { say('[data-p="name-msg"]', errText(res.error)); return; }
      info.display_name = v;
      say('[data-p="name-msg"]', 'บันทึกชื่อแล้ว', true);
      try { window.dispatchEvent(new CustomEvent('psl-profile-changed', {detail: {display_name: v}})); } catch (e) {}
      if (window.pslReloadProfile) window.pslReloadProfile();
    }, function(e){ btn.disabled = false; say('[data-p="name-msg"]', errText(e)); });
  }

  function savePassword(){
    var oldPw = $('[data-p="pw-old"]').value, n1 = $('[data-p="pw-new"]').value, n2 = $('[data-p="pw-new2"]').value, btn = $('[data-p="pw-save"]');
    say('[data-p="pw-msg"]', '');
    var email = (info && info.email) || (window.pslCurrentUserEmail && window.pslCurrentUserEmail()) || '';
    if (!oldPw) { say('[data-p="pw-msg"]', 'กรุณากรอกรหัสผ่านปัจจุบัน'); return; }
    if (n1.length < MIN_PW) { say('[data-p="pw-msg"]', 'รหัสผ่านใหม่ต้องยาวอย่างน้อย ' + MIN_PW + ' ตัวอักษร'); return; }
    if (n1 !== n2) { say('[data-p="pw-msg"]', 'รหัสผ่านใหม่และช่องยืนยันไม่ตรงกัน'); return; }
    if (n1 === oldPw) { say('[data-p="pw-msg"]', 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม'); return; }
    btn.disabled = true;
    // ยืนยันรหัสผ่านปัจจุบันด้วย client ชั่วคราว (ไม่เก็บ session) — ไม่แตะ session ที่เข้าระบบอยู่
    var probe = window.supabase.createClient(window.sb.supabaseUrl, window.sb.supabaseKey,
      {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}});
    probe.auth.signInWithPassword({email: email, password: oldPw}).then(function(r){
      if (r.error) { var er = new Error('รหัสผ่านปัจจุบันไม่ถูกต้อง'); er.verify = true; throw er; }
      return window.sb.auth.updateUser({password: n1});
    }).then(function(r){
      btn.disabled = false;
      if (r.error) throw r.error;
      ['pw-old', 'pw-new', 'pw-new2'].forEach(function(k){ $('[data-p="' + k + '"]').value = ''; });
      say('[data-p="pw-msg"]', 'เปลี่ยนรหัสผ่านแล้ว — ครั้งหน้าเข้าสู่ระบบด้วยรหัสใหม่', true);
    }).catch(function(e){ btn.disabled = false; say('[data-p="pw-msg"]', e && e.verify ? e.message : errText(e)); });
  }

  window.pslOpenProfile = function(){
    if (!window.sb || !window.supabase) return;
    if (!dlg) build();
    ['name-msg', 'pw-msg'].forEach(function(k){ say('[data-p="' + k + '"]', ''); });
    ['pw-old', 'pw-new', 'pw-new2'].forEach(function(k){ $('[data-p="' + k + '"]').value = ''; });
    dlg.hidden = false;
    load();
    $('[data-p="name"]').focus();
  };
})();
