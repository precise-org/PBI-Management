/* staff-auth.js — เข้าระบบของหน้ากรอกข้อมูล (/entry/, /lab/, /production/)
   2026-11-12 (ผู้ใช้สั่ง): เข้าด้วย "บัญชีเว็บ" (อีเมล + รหัสผ่าน) เหมือนหน้าหลัก — ไม่มีรหัสพนักงาน/เลือกชื่ออีกแล้ว
   - ใช้ client เดียวกับหน้าหลัก (window.sb จาก supabase-client.js) → เข้าระบบครั้งเดียวใช้ได้ทั้งเว็บ (session ค้างไว้จนกด "ออกจากระบบ")
   - รายชื่อเจ้าหน้าที่ในแผน (lab_staff) ไม่เกี่ยวกับการเข้าระบบ — คนจะเข้า/บันทึกได้ต้องให้ Admin สร้างบัญชี + กำหนด Role (lab_entry/prod_entry/lab_recipe…)
   - ผู้ใช้ใหม่/ลืมรหัสผ่าน = ลิงก์ไป ../admin/activate.html เหมือนหน้า login หลัก (app-header.js) — Admin เพิ่มอีเมลหรือกด "รีเซ็ตรหัสผ่าน" แล้วผู้ใช้ตั้งรหัสใหม่เองที่นั่น; เปลี่ยนรหัส/ชื่อที่แสดงเองได้ที่ "โปรไฟล์" (../profile.js)
   ต้องโหลดหลัง supabase-client.js และก่อนสคริปต์ของหน้า
   ตัวตนฝั่งฐานข้อมูลมาจาก session เท่านั้น — RPC lab_whoami / prod_whoami บอกว่าเป็นใคร มีสิทธิ์อะไร
   API ที่หน้าต่างๆ เรียก (คงชื่อเดิม): client / ready() / mountGate() / signOut() / onSignedOut() / positionOf() / reasonText() */
(function(){
  var base = window.sb;
  if (!base) return;
  var outFns = [];
  var wasSignedIn = null;
  // หน้า "ตั้งรหัสผ่านครั้งแรก / ตั้งรหัสใหม่" ใช้หน้าเดียวกับ login หลัก (หาจากตำแหน่งไฟล์นี้ — ใช้ได้จาก /entry/ /lab/ /production/)
  var me = document.currentScript && document.currentScript.src;
  function activateUrl(email){
    var u; try { u = new URL('../admin/activate.html', me || location.href); } catch (e) { return '../admin/activate.html'; }
    if (email) u.searchParams.set('email', email);
    return u.href;
  }

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }

  // เหตุการณ์ออกจากระบบ (จากปุ่มนี้ แท็บอื่น หรือ session หมดอายุ) → ให้หน้าไปแสดงหน้า login
  base.auth.onAuthStateChange(function(event){
    if (event === 'SIGNED_OUT') { wasSignedIn = false; outFns.forEach(function(fn){ fn('manual'); }); }
    else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') wasSignedIn = true;
  });

  function ready(){
    return base.auth.getSession().then(function(r){ return (r && r.data && r.data.session) || null; }, function(){ return null; });
  }
  function signOut(){
    // scope local = ออกเฉพาะเครื่องนี้ (แท็บเล็ตกลางไม่ไปตัดการเข้าระบบเครื่องอื่นของบัญชีเดียวกัน)
    return base.auth.signOut({scope: 'local'}).catch(function(){});
  }
  function errText(e){
    var m = (e && (e.message || e.error_description || e.msg)) || String(e || '');
    if (/invalid login credentials/i.test(m)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    if (/rate limit|too many/i.test(m)) return 'ลองผิดหลายครั้งเกินไป — รอสักครู่แล้วลองใหม่';
    if (/banned|user is banned/i.test(m)) return 'บัญชีนี้ถูกปิดการใช้งาน — ติดต่อผู้ดูแลระบบ';
    if (/failed to fetch|network/i.test(m)) return 'เชื่อมต่อไม่ได้ — ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่';
    return m;
  }
  function signIn(email, password){
    var p = window.pslLogin ? window.pslLogin(email, password)
      : base.auth.signInWithPassword({email: email, password: password}).then(function(r){ if (r.error) throw r.error; return r.data.session; });
    return Promise.resolve(p);
  }

  /* หน้า login — el = กล่องว่าง (.adm-card.adm-gate), opts = {title, intro, message, onSignedIn} (ตัวเลือกอื่นของเวอร์ชันเดิมไม่ใช้แล้ว) */
  function mountGate(el, opts){
    el.classList.add('ent-staff-gate');
    el.hidden = false;
    el.innerHTML = '<h1>' + esc(opts.title) + '</h1>' +
      '<p class="ent-staff-intro">' + esc(opts.intro || 'เข้าสู่ระบบด้วยบัญชีผู้ใช้ (อีเมลและรหัสผ่าน)') + '</p>' +
      '<form class="ent-staff-form" novalidate>' +
      '<label class="adm-field">อีเมล<input type="email" autocomplete="username" data-g="email" placeholder="email@precise.co.th"></label>' +
      '<label class="adm-field">รหัสผ่าน<input type="password" autocomplete="current-password" data-g="pw"></label>' +
      '<div class="adm-error" role="alert" data-g="err">' + esc(opts.message || '') + '</div>' +
      '<button type="submit" class="btn btn-primary" data-g="go">เข้าสู่ระบบ</button>' +
      '</form>' +
      '<p class="ent-staff-note">ใช้บัญชีที่ admin เพิ่มให้ — <a data-g="activate" href="' + esc(activateUrl()) + '" style="color:var(--brand);font-weight:600;">ผู้ใช้ใหม่: ตั้งรหัสผ่านครั้งแรก</a>' +
        ' · ลืมรหัสผ่าน? ให้ Admin กด "รีเซ็ตรหัสผ่าน" แล้วตั้งรหัสใหม่เองที่ลิงก์เดียวกัน</p>';
    var form = el.querySelector('form');
    // ลิงก์ตั้งรหัสผ่านพกอีเมลที่พิมพ์ไว้แล้วไปด้วย (activate.js อ่าน ?email=) ไม่ต้องพิมพ์ซ้ำ
    el.querySelector('[data-g="activate"]').addEventListener('click', function(ev){
      var em = el.querySelector('[data-g="email"]').value.trim();
      if (em) ev.currentTarget.href = activateUrl(em);
    });
    function setErr(m){ el.querySelector('[data-g="err"]').textContent = m || ''; }
    form.addEventListener('submit', function(ev){
      ev.preventDefault();
      var em = el.querySelector('[data-g="email"]').value.trim(), pw = el.querySelector('[data-g="pw"]').value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) || !pw) { setErr('กรุณากรอกอีเมลและรหัสผ่าน'); return; }
      var btn = el.querySelector('[data-g="go"]'); btn.disabled = true; setErr('');
      signIn(em, pw).then(function(s){ opts.onSignedIn(s); }, function(e){
        btn.disabled = false; el.querySelector('[data-g="pw"]').value = ''; setErr(errText(e));
      });
    });
    el.querySelector('[data-g="email"]').focus();
  }

  window.pslStaff = {
    client: base,
    ready: ready,
    usingWebSession: function(){ return true; },
    mountGate: mountGate,
    signOut: signOut,
    onSignedOut: function(fn){ outFns.push(fn); },
    positionOf: function(s){ return (s && s.position) || 'บัญชีผู้ใช้'; },
    reasonText: function(){ return ''; }
  };
})();
