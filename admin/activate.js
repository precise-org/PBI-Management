/* ProcessCap — หน้า "เปิดใช้ครั้งแรก" (admin/activate.html, migration 0037)
   ผู้ใช้ที่ Admin เพิ่มอีเมลไว้ หรือถูก Admin รีเซ็ตรหัสผ่าน ตั้งรหัสผ่านของตัวเอง (แบบระบบขอใช้งบประมาณ — Budgeting)
   ขั้น 1: RPC admin_activation_status (สาธารณะ) ตรวจว่ามีอีเมลนี้และยังไม่ได้ตั้งรหัส
   ขั้น 2: Edge Function admin-users { action: 'activate' } ตั้งรหัสผ่าน (เซิร์ฟเวอร์ตรวจซ้ำและให้ทำได้ครั้งเดียว) แล้วเข้าสู่ระบบด้วย pslLogin */
(function(){
  var sb = window.sb;
  var FN_NAME = 'admin-users';
  function $(id){ return document.getElementById(id); }
  function errMsg(e){ return (e && (e.message || e.error_description)) || 'เกิดข้อผิดพลาด'; }
  function busy(btn, on, label){
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label; btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
  }
  function show(id){ ['act-email-form', 'act-pw-form', 'act-done'].forEach(function(x){ $(x).hidden = x !== id; }); }
  function done(title, text){ $('act-done-title').textContent = title; $('act-done-text').textContent = text; show('act-done'); }

  // เงื่อนไขเดียวกับ Edge Function (เซิร์ฟเวอร์ตรวจซ้ำอยู่แล้ว)
  function passwordProblem(pw, email){
    if (pw.length < 8) return 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร';
    if (pw.length > 72) return 'รหัสผ่านยาวเกิน 72 ตัวอักษร';
    if (!/[A-Za-z฀-๿]/.test(pw) || !/\d/.test(pw)) return 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
    if (pw.toLowerCase() === email.toLowerCase()) return 'รหัสผ่านต้องไม่ซ้ำกับอีเมล';
    return '';
  }
  function activate(email, password){
    return sb.functions.invoke(FN_NAME, { body: { action: 'activate', email: email, password: password } }).then(function(r){
      if (!r.error) return r.data;
      var res = r.error.context, status = res && res.status;
      var parse = res && typeof res.json === 'function' ? res.json().catch(function(){ return null; }) : Promise.resolve(null);
      return parse.then(function(j){
        var msg = (j && j.message) || r.error.message || 'เกิดข้อผิดพลาด';
        if (/requested function was not found/i.test(msg) || !status) msg = 'ระบบตั้งรหัสผ่านยังไม่พร้อม — แจ้งผู้ดูแลระบบ';
        throw Object.assign(new Error(msg), { status: status });
      });
    });
  }

  var qEmail = new URLSearchParams(location.search).get('email');
  if (qEmail) $('act-email').value = qEmail;

  $('act-email-form').addEventListener('submit', function(e){
    e.preventDefault();
    var btn = $('act-email-btn'), err = $('act-email-error'), email = $('act-email').value.trim().toLowerCase();
    err.textContent = '';
    busy(btn, true, 'กำลังตรวจสอบ…');
    sb.rpc('admin_activation_status', { p_email: email }).then(function(r){
      busy(btn, false);
      if (r.error) { err.textContent = /admin_activation_status|schema cache/i.test(errMsg(r.error)) ? 'ระบบตั้งรหัสผ่านยังไม่พร้อม — แจ้งผู้ดูแลระบบ' : errMsg(r.error); return; }
      if (r.data === 'not_found') { err.textContent = 'ไม่พบอีเมลนี้ในระบบ — ให้ผู้ดูแลระบบเพิ่มอีเมลของคุณก่อน'; return; }
      if (r.data === 'inactive') { err.textContent = 'บัญชีนี้ถูกปิดการใช้งาน กรุณาติดต่อผู้ดูแลระบบ'; return; }
      if (r.data === 'has_password') {
        done('บัญชีนี้ตั้งรหัสผ่านแล้ว', 'เข้าสู่ระบบได้เลย — ถ้าจำรหัสผ่านไม่ได้ ให้ผู้ดูแลระบบกด "รีเซ็ตรหัสผ่าน" แล้วกลับมาที่หน้านี้อีกครั้ง');
        return;
      }
      $('act-pw-email').value = email; $('act-pw').value = ''; $('act-pw2').value = ''; $('act-pw-error').textContent = '';
      show('act-pw-form'); $('act-pw').focus();
    }, function(e){ busy(btn, false); err.textContent = errMsg(e); });
  });

  $('act-back').addEventListener('click', function(){ show('act-email-form'); $('act-email').focus(); });

  $('act-pw-form').addEventListener('submit', function(e){
    e.preventDefault();
    var btn = $('act-pw-btn'), err = $('act-pw-error'), email = $('act-pw-email').value, pw = $('act-pw').value;
    err.textContent = '';
    if (pw !== $('act-pw2').value) { err.textContent = 'รหัสผ่านทั้งสองช่องไม่ตรงกัน'; return; }
    var problem = passwordProblem(pw, email);
    if (problem) { err.textContent = problem; return; }
    busy(btn, true, 'กำลังตั้งรหัสผ่าน…');
    activate(email, pw).then(function(){
      return window.pslLogin(email, pw).then(function(){
        busy(btn, false);
        done('เปิดใช้บัญชีเรียบร้อย', 'ตั้งรหัสผ่านและเข้าสู่ระบบแล้ว — ครั้งต่อไปเข้าสู่ระบบด้วยอีเมลและรหัสผ่านนี้ (เปลี่ยนรหัสผ่านเองได้ที่เมนู "โปรไฟล์ของฉัน")');
      }, function(){
        busy(btn, false);
        done('ตั้งรหัสผ่านแล้ว', 'แต่เข้าสู่ระบบอัตโนมัติไม่สำเร็จ — เข้าสู่ระบบเองด้วยอีเมลและรหัสผ่านที่เพิ่งตั้ง');
      });
    }).catch(function(e){
      busy(btn, false);
      if (e.status === 409) done('บัญชีนี้ตั้งรหัสผ่านแล้ว', errMsg(e)); else err.textContent = errMsg(e);
    });
  });
})();
