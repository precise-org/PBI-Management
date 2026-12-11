/* ProcessCap — shared app header (logo + signed-in user menu), used by every page that has a
   <header class="app-header">: Portal, BU101–104, BU102 Management Report / สรุปกระบวนการ / lot-detail.
   Design: user's mockup 2026-10-16 ("Precise Bamboo Bioindustries" ซ้าย — ชื่ออย่างเดียว ไม่มีโลโก้, ชื่อ/ตำแหน่งผู้ใช้ + ▾ ขวา).

   Load AFTER supabase-client.js and BEFORE flow-engine.js (BU pages): this file owns the login dialog,
   the "เข้าสู่ระบบ" button (#auth-btn — flow-engine.js still .click()s it to ask for a login) and the user
   menu (จัดการผู้ใช้ / ข้อมูล LAB / Production / ออกจากระบบ). flow-engine.js's applyEditorState() calls
   window.pslHeaderSync() on every auth change; pages without flow-engine.js use the pslOnAuthChange hook
   set here. Name/position come from the my_profile() RPC (display_name, position, roles; migration 0036) —
   if the RPC is missing the header falls back to profiles.display_name (own row) / the e-mail.
   The user menu also has "โปรไฟล์ของฉัน" (profile.js: edit display name / change own password). */
(function(){
  var header = document.querySelector('.app-header');
  if (!header) return;

  // URLs relative to this file's folder (the site root), so links work from / and from /BU10X/
  var me = document.currentScript && document.currentScript.src;
  function rootUrl(path){ try { return new URL(path, me || location.href).href; } catch (e) { return path; } }

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var ICON = {
    user: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="7" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.2 16.2c.9-2.8 3.1-4.2 5.8-4.2s4.9 1.4 5.8 4.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    caret: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ext: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M12 9.5v3.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5H7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  // ---------- left: logo + company name (the hamburger, if the page has one, stays in front) ----------
  var left = header.querySelector('.app-header-left');
  if (!left) { left = document.createElement('div'); left.className = 'app-header-left'; header.appendChild(left); }
  var brand = left.querySelector('.app-logo');
  if (!brand) { brand = document.createElement('a'); brand.className = 'app-logo'; left.appendChild(brand); }
  brand.href = rootUrl('index.html');
  // ชื่ออย่างเดียว ไม่มีโลโก้ (ผู้ใช้สั่ง 2026-10-16)
  brand.innerHTML = '<span class="app-logo-text">Precise Bamboo Bioindustries</span>';

  // ---------- right: login button / user menu ----------
  var right = header.querySelector('.app-header-right');
  if (!right) { right = document.createElement('div'); right.className = 'app-header-right'; header.appendChild(right); }
  right.innerHTML =
    '<button type="button" class="btn btn-primary app-login-btn" id="auth-btn">เข้าสู่ระบบ</button>' +
    '<div class="app-user" id="app-user" hidden>' +
      '<button type="button" class="app-user-btn" id="app-user-btn" aria-haspopup="true" aria-expanded="false">' +
        '<span class="app-user-avatar">' + ICON.user + '</span>' +
        '<span class="app-user-text"><b class="app-user-name"></b><span class="app-user-pos"></span></span>' +
        '<span class="app-user-caret">' + ICON.caret + '</span>' +
      '</button>' +
      '<div class="app-user-menu" id="app-user-menu" role="menu" hidden>' +
        '<div class="app-user-menu-head"><b class="app-user-menu-name"></b><span class="app-user-menu-email"></span></div>' +
        '<a role="menuitem" id="admin-link" href="' + esc(rootUrl('admin/')) + '" target="_blank" rel="noopener" hidden>จัดการผู้ใช้' + ICON.ext + '</a>' +
        '<a role="menuitem" id="entry-link" href="' + esc(rootUrl('entry/')) + '" target="_blank" rel="noopener" hidden>ข้อมูล LAB / Production' + ICON.ext + '</a>' +
        '<button type="button" role="menuitem" data-act="profile">โปรไฟล์ของฉัน</button>' +
        '<button type="button" role="menuitem" data-act="logout">ออกจากระบบ</button>' +
      '</div>' +
    '</div>';

  var loginBtn = right.querySelector('#auth-btn');
  var userBox = right.querySelector('#app-user');
  var userBtn = right.querySelector('#app-user-btn');
  var menu = right.querySelector('#app-user-menu');
  var adminLink = right.querySelector('#admin-link');
  var entryLink = right.querySelector('#entry-link');

  function closeMenu(){ menu.hidden = true; userBtn.setAttribute('aria-expanded', 'false'); }
  userBtn.addEventListener('click', function(e){
    e.stopPropagation();
    menu.hidden = !menu.hidden;
    userBtn.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
  });
  document.addEventListener('click', function(e){ if (!menu.hidden && !userBox.contains(e.target)) closeMenu(); });
  // /entry/ asks for an email; hand it the signed-in account's so the gate lets them straight in
  entryLink.addEventListener('click', function(){
    var em = window.pslCurrentUserEmail && window.pslCurrentUserEmail();
    try { if (em) localStorage.setItem('psl-entry-email', em); } catch (e) {}
    closeMenu();
  });
  adminLink.addEventListener('click', closeMenu);
  // โปรไฟล์ (แก้ชื่อที่แสดง / เปลี่ยนรหัสผ่านเอง) — หน้าต่างกลางอยู่ใน profile.js โหลดตอนกดครั้งแรก (ไม่ต้องแก้ทุกหน้าให้โหลดไฟล์นี้)
  menu.querySelector('[data-act="profile"]').addEventListener('click', function(){
    closeMenu();
    if (window.pslOpenProfile) { window.pslOpenProfile(); return; }
    var sc = document.createElement('script');
    sc.src = rootUrl('profile.js') + ((location.protocol === 'http:' || location.protocol === 'https:') ? '?v=' + Date.now() : '');
    sc.onload = function(){ if (window.pslOpenProfile) window.pslOpenProfile(); };
    document.head.appendChild(sc);
  });
  menu.querySelector('[data-act="logout"]').addEventListener('click', function(){
    closeMenu();
    if (!window.pslLogout) return;
    window.pslLogout().then(function(){
      if (window.pslApplyEditorState) window.pslApplyEditorState(false); else sync();
    });
  });

  // ---------- entry link: show only if the database says this account can open /lab/ or /production/ ----------
  // (lab_whoami / prod_whoami read the session; any one succeeding = reachable. Result cached per account.)
  var entryOk = null, entryFor = null;
  function checkEntry(email){
    if (!window.sb || entryFor === email) return;
    entryFor = email; entryOk = null;
    function can(name){ return Promise.resolve(window.sb.rpc(name, {p_bu: 'BU102'})).then(function(r){ return !!(r && !r.error && r.data); }, function(){ return false; }); }
    Promise.all([can('lab_whoami'), can('prod_whoami')]).then(function(res){
      if (entryFor !== email) return;
      entryOk = res[0] || res[1];
      entryLink.hidden = !entryOk;
      refreshHeight();
    });
  }

  // ---------- profile (name + position) ----------
  var profile = null, profileFor = null;
  function loadProfile(email){
    if (!window.sb || profileFor === email) return;
    profileFor = email; profile = null;
    Promise.resolve(window.sb.rpc('my_profile')).then(function(res){
      if (res && !res.error) return (Array.isArray(res.data) ? res.data[0] : res.data) || {};
      // my_profile() not created yet → own profiles row (profiles_select_own RLS)
      return Promise.resolve(window.sb.from('profiles').select('display_name').limit(1)).then(function(r){
        return (r && !r.error && r.data && r.data[0]) || {};
      });
    }).then(function(p){
      if (profileFor !== email) return;
      profile = p || {};
      sync();
    }).catch(function(){});
  }

  function sync(){
    var signedIn = !!(window.pslIsSignedIn && window.pslIsSignedIn());
    var email = signedIn && window.pslCurrentUserEmail ? (window.pslCurrentUserEmail() || '') : '';
    loginBtn.hidden = signedIn;
    userBox.hidden = !signedIn;
    if (!signedIn) { closeMenu(); profile = null; profileFor = null; entryOk = null; entryFor = null; entryLink.hidden = true; refreshHeight(); return; }
    loadProfile(email);
    checkEntry(email);
    var p = profile || {};
    var name = (p.display_name && String(p.display_name).trim()) || email.split('@')[0];
    var pos = (p.position && String(p.position).trim()) || (p.roles && String(p.roles).trim()) || email;
    userBox.querySelector('.app-user-name').textContent = name;
    userBox.querySelector('.app-user-pos').textContent = pos;
    menu.querySelector('.app-user-menu-name').textContent = name;
    menu.querySelector('.app-user-menu-email').textContent = email;
    adminLink.hidden = !(window.pslIsAdmin && window.pslIsAdmin());
    entryLink.hidden = entryOk !== true;   // ซ่อนไว้จนกว่าฐานข้อมูลยืนยันว่าเข้าหน้า LAB/Production ได้ (checkEntry)
    refreshHeight();
  }
  window.pslHeaderSync = sync;
  // แก้ชื่อที่โปรไฟล์แล้วให้หัวเว็บแสดงชื่อใหม่ทันที (profile.js เรียกหลังบันทึก)
  window.pslReloadProfile = function(){
    var email = window.pslCurrentUserEmail ? (window.pslCurrentUserEmail() || '') : '';
    profileFor = null; loadProfile(email);
  };

  // ---------- login dialog (created here so every page with the header can sign in) ----------
  var dlg = document.getElementById('auth-dialog');
  if (!dlg) {
    dlg = document.createElement('div');
    dlg.id = 'auth-dialog';
    dlg.className = 'side-dialog';
    dlg.hidden = true;
    dlg.innerHTML =
      '<h3>เข้าสู่ระบบ</h3>' +
      '<p class="side-dialog-note">ใช้บัญชีที่ admin เพิ่มให้ — <a href="' + rootUrl('admin/activate.html') + '">ผู้ใช้ใหม่: ตั้งรหัสผ่านครั้งแรก</a>' +
        ' · ลืมรหัสผ่าน? ให้ Admin กด "รีเซ็ตรหัสผ่าน" แล้วตั้งรหัสใหม่เองที่ลิงก์เดียวกัน</p>' +
      '<label>อีเมล<input type="email" data-f="email" autocomplete="username" placeholder="email@precise.co.th"></label>' +
      '<label>รหัสผ่าน<input type="password" data-f="password" autocomplete="current-password"></label>' +
      '<span class="publish-status" data-auth-status></span>' +
      '<div class="side-dialog-actions">' +
        '<button type="button" class="btn" data-act="cancel">ยกเลิก</button>' +
        '<button type="button" class="btn btn-primary" data-act="submit">เข้าสู่ระบบ</button>' +
      '</div>';
    document.body.appendChild(dlg);
  }
  var status = dlg.querySelector('[data-auth-status]');
  function say(msg, kind){ status.textContent = msg || ''; status.className = 'publish-status' + (kind ? ' is-' + kind : ''); }
  loginBtn.addEventListener('click', function(){
    dlg.querySelectorAll('input').forEach(function(i){ i.value = ''; });
    say('');
    dlg.hidden = false;
    dlg.querySelector('[data-f="email"]').focus();
  });
  dlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ dlg.hidden = true; });
  function submit(){
    var email = dlg.querySelector('[data-f="email"]').value.trim();
    var password = dlg.querySelector('[data-f="password"]').value;
    if (!email || !password) { say('ใส่อีเมลและรหัสผ่านก่อน', 'error'); return; }
    if (!window.pslLogin) { say('ระบบเข้าสู่ระบบยังไม่พร้อม — ลองรีเฟรชหน้านี้', 'error'); return; }
    say('กำลังเข้าสู่ระบบ…');
    window.pslLogin(email, password).then(function(){
      if (window.pslApplyEditorState) window.pslApplyEditorState(window.pslIsEditor()); else sync();
      // a BU page: signed in but no edit rights here → say so instead of silently closing
      if (window.FLOW_CONFIG && window.pslApplyEditorState && !window.pslIsEditor()) {
        say('เข้าสู่ระบบสำเร็จ แต่บัญชีนี้ยังไม่มีสิทธิ์แก้ไขของ BU นี้ — ให้ admin ตั้งสิทธิ์ในหน้าจัดการผู้ใช้', 'error');
        return;
      }
      dlg.hidden = true;
    }).catch(function(err){
      say('เข้าสู่ระบบไม่สำเร็จ: ' + (err && err.message ? err.message : 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'), 'error');
    });
  }
  dlg.querySelector('[data-act="submit"]').addEventListener('click', submit);
  dlg.addEventListener('keydown', function(e){ if (e.key === 'Enter' && e.target.tagName === 'INPUT') submit(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') { dlg.hidden = true; closeMenu(); } });

  // ---------- --app-header-h: sticky things below the header (sidebar, focus-bar, toolbars) ----------
  function refreshHeight(){
    document.documentElement.style.setProperty('--app-header-h', header.getBoundingClientRect().height + 'px');
  }
  refreshHeight();
  window.addEventListener('load', refreshHeight);
  window.addEventListener('resize', refreshHeight);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshHeight);

  // pages without flow-engine.js (Portal, Management Report, …) — flow-engine.js replaces this hook
  // with applyEditorState(), which calls pslHeaderSync() itself
  if (!window.pslOnAuthChange) window.pslOnAuthChange = sync;
  if (window.pslAuthReady) window.pslAuthReady.then(sync);
  sync();
})();
