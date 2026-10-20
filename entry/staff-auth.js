/* staff-auth.js — เข้าระบบของหน้ากรอกข้อมูล (/entry/, /lab/, /production/) สำหรับแท็บเล็ตกลางที่ใช้ร่วมกัน
   - หน้า login: เลือกชื่อเจ้าหน้าที่จากรายชื่อ (RPC lab_login_list) → ใส่รหัสพนักงาน 6 หลัก (Admin ตั้งให้ในหน้า Admin)
     บัญชีผู้ใช้อื่น (Admin/ผู้จัดการที่มีสิทธิ์ LAB) เข้าได้ทาง "เข้าด้วยบัญชีผู้ใช้" (อีเมล + รหัสผ่าน)
   - session ของหน้ากรอกข้อมูลแยกจากหน้าเว็บหลัก (storageKey ของตัวเอง) — เปิด LAB/Production จาก Portal ในแท็บใหม่ไม่ต้องเข้าใหม่
   - ออกจากระบบอัตโนมัติเมื่อไม่มีการใช้งาน IDLE_MIN นาที (นับข้ามแท็บ — เวลาใช้งานล่าสุดเก็บใน localStorage)
   ต้องโหลดหลัง supabase-client.js (ใช้ URL/anon key จาก window.sb) และก่อนสคริปต์ของหน้า
   ตัวตนฝั่งฐานข้อมูลมาจาก session เท่านั้น (migration 0020/0021) — RPC lab_whoami / prod_whoami บอกว่าเป็นใคร มีสิทธิ์อะไร */
(function(){
  var base = window.sb;
  if (!base || !window.supabase) return;
  var IDLE_MIN = 5;
  var IDLE_MS = IDLE_MIN * 60 * 1000;
  var LAST_KEY = 'psl-staff-last';
  var client = window.supabase.createClient(base.supabaseUrl, base.supabaseKey, {
    auth: {storageKey: 'psl-staff-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}
  });
  var session = null;
  var outFns = [];
  var nextReason = null;

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function getLast(){ try { return +localStorage.getItem(LAST_KEY) || 0; } catch (e) { return 0; } }
  function touch(){ try { localStorage.setItem(LAST_KEY, String(Date.now())); } catch (e) {} }
  function expired(){ return Date.now() - getLast() > IDLE_MS; }

  function signOut(reason){
    nextReason = reason || 'manual';
    return client.auth.signOut({scope: 'local'}).catch(function(){}).then(function(){ session = null; });
  }

  client.auth.onAuthStateChange(function(event, s){
    session = s;
    if (event === 'SIGNED_OUT') {
      var reason = nextReason || 'other'; nextReason = null;
      outFns.forEach(function(fn){ fn(reason); });
    }
  });

  // นับการใช้งาน (กดจอ/พิมพ์/เลื่อน) — เขียนทุก 10 วินาทีพอ
  var lastWrite = 0;
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function(ev){
    document.addEventListener(ev, function(){
      if (!session) return;
      var t = Date.now(); if (t - lastWrite > 10000) { lastWrite = t; touch(); }
    }, {passive: true, capture: true});
  });
  setInterval(function(){ if (session && expired()) signOut('idle'); }, 15000);

  function ready(){
    return client.auth.getSession().then(function(r){
      session = (r && r.data && r.data.session) || null;
      if (session && expired()) return signOut('idle').then(function(){ return null; });
      if (session) touch();
      return session;
    }, function(){ return null; });
  }

  function errText(e){
    var m = (e && (e.message || e.error_description || e.msg)) || String(e || '');
    if (/invalid login credentials/i.test(m)) return 'รหัสไม่ถูกต้อง';
    if (/rate limit|too many/i.test(m)) return 'ลองผิดหลายครั้งเกินไป — รอสักครู่แล้วลองใหม่';
    if (/lab_login_list|schema cache|does not exist/i.test(m)) return 'ระบบเข้าใช้งานด้วยรหัสพนักงานยังไม่เปิดในฐานข้อมูล — ติดต่อผู้ดูแลระบบ';
    if (/failed to fetch|network/i.test(m)) return 'เชื่อมต่อไม่ได้ — ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่';
    return m;
  }
  function signIn(email, secret){
    return client.auth.signInWithPassword({email: email, password: secret}).then(function(r){
      if (r.error) throw r.error;
      session = r.data.session; touch(); lastWrite = Date.now();
      return session;
    });
  }

  /* หน้า login — el = กล่องว่าง (.adm-card.adm-gate), opts = {title, intro, team: 'lab'|'prod'|null, bu, message, onSignedIn} */
  var PERSON = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="7" r="3.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 17c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  function mountGate(el, opts){
    var list = [];
    var picked = null;
    function head(){ return '<h1>' + esc(opts.title) + '</h1>'; }
    function err(msg){ return '<div class="adm-error" role="alert" data-g="err">' + esc(msg || '') + '</div>'; }
    function setErr(msg){ var e = el.querySelector('[data-g="err"]'); if (e) e.textContent = msg || ''; }

    function showList(msg){
      picked = null;
      var h = head() + '<p>' + esc(opts.intro || 'เลือกชื่อของคุณ แล้วใส่รหัสพนักงาน 6 หลัก') + '</p>';
      if (list === null) h += '<p>กำลังโหลดรายชื่อ…</p>';
      else if (!list.length) h += '<p class="ent-staff-empty">ยังไม่มีรายชื่อเจ้าหน้าที่ — ติดต่อผู้ดูแลระบบ</p>';
      else h += '<div class="ent-staff-grid">' + list.map(function(s, i){
        return '<button type="button" class="btn ent-staff-btn" data-i="' + i + '">' + PERSON + '<span>' + esc(s.name) + '</span></button>';
      }).join('') + '</div>';
      h += err(msg) + '<button type="button" class="adm-link ent-staff-alt" data-g="acct">เข้าด้วยบัญชีผู้ใช้ (อีเมล + รหัสผ่าน)</button>';
      el.innerHTML = h;
      Array.prototype.forEach.call(el.querySelectorAll('.ent-staff-btn'), function(b){
        b.addEventListener('click', function(){ showPin(list[+b.getAttribute('data-i')]); });
      });
      el.querySelector('[data-g="acct"]').addEventListener('click', function(){ showAccount(''); });
    }

    function showPin(s, msg){
      picked = s;
      el.innerHTML = head() +
        '<p>สวัสดี <b>' + esc(s.name) + '</b> — ใส่รหัสพนักงาน 6 หลัก</p>' +
        '<form class="ent-staff-form" novalidate>' +
        '<label class="adm-field">รหัสพนักงาน<input type="password" class="ent-pin-input" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" data-g="pin" aria-label="รหัสพนักงาน 6 หลัก"></label>' +
        err(msg) +
        '<button type="submit" class="btn btn-primary" data-g="go">เข้าใช้งาน</button>' +
        '</form><button type="button" class="adm-link ent-staff-alt" data-g="back">← เลือกชื่ออื่น</button>';
      var pin = el.querySelector('[data-g="pin"]');
      var form = el.querySelector('form');
      function submit(){
        var v = pin.value.replace(/\D/g, '');
        if (v.length !== 6) { setErr('รหัสพนักงานต้องเป็นตัวเลข 6 หลัก'); pin.focus(); return; }
        go(s.login_email, v, function(e){ pin.value = ''; setErr(e); pin.focus(); });
      }
      pin.addEventListener('input', function(){
        pin.value = pin.value.replace(/\D/g, '').slice(0, 6);
        setErr('');
        if (pin.value.length === 6) submit();
      });
      form.addEventListener('submit', function(ev){ ev.preventDefault(); submit(); });
      el.querySelector('[data-g="back"]').addEventListener('click', function(){ showList(''); });
      pin.focus();
    }

    function showAccount(msg){
      el.innerHTML = head() + '<p>สำหรับผู้ดูแลระบบหรือผู้ที่มีบัญชีผู้ใช้ของเว็บไซต์</p>' +
        '<form class="ent-staff-form" novalidate>' +
        '<label class="adm-field">อีเมล<input type="email" autocomplete="username" data-g="email" placeholder="email@precise.co.th"></label>' +
        '<label class="adm-field">รหัสผ่าน<input type="password" autocomplete="current-password" data-g="pw"></label>' +
        err(msg) + '<button type="submit" class="btn btn-primary" data-g="go">เข้าใช้งาน</button>' +
        '</form><button type="button" class="adm-link ent-staff-alt" data-g="back">← กลับไปเลือกชื่อ</button>';
      el.querySelector('form').addEventListener('submit', function(ev){
        ev.preventDefault();
        var em = el.querySelector('[data-g="email"]').value.trim(), pw = el.querySelector('[data-g="pw"]').value;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) || !pw) { setErr('กรุณากรอกอีเมลและรหัสผ่าน'); return; }
        go(em, pw, function(e){ setErr(e); });
      });
      el.querySelector('[data-g="back"]').addEventListener('click', function(){ showList(''); });
      el.querySelector('[data-g="email"]').focus();
    }

    function go(email, secret, onErr){
      var btn = el.querySelector('[data-g="go"]'); if (btn) btn.disabled = true;
      signIn(email, secret).then(function(s){ opts.onSignedIn(s); }, function(e){
        if (btn) btn.disabled = false; onErr(errText(e));
      });
    }

    el.hidden = false;
    list = null; showList(opts.message || '');
    client.rpc('lab_login_list', {p_bu: opts.bu || 'BU102', p_team: opts.team || null}).then(function(r){
      if (r.error) throw r.error;
      list = r.data || [];
      if (!picked) showList(opts.message || '');
    }).catch(function(e){ list = []; if (!picked) showList(errText(e)); });
  }

  window.pslStaff = {
    client: client,
    IDLE_MIN: IDLE_MIN,
    ready: ready,
    mountGate: mountGate,
    signOut: signOut,
    onSignedOut: function(fn){ outFns.push(fn); },
    reasonText: function(r){ return r === 'idle' ? 'ออกจากระบบอัตโนมัติ เพราะไม่มีการใช้งาน ' + IDLE_MIN + ' นาที' : ''; }
  };
})();
