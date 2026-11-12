/* entry.js — Portal ผู้กรอกข้อมูล (/entry/) BU102
   เข้าระบบด้วยบัญชีเว็บ อีเมล + รหัสผ่าน (staff-auth.js) แล้วถาม lab_whoami / prod_whoami พร้อมกัน
   - เข้าได้หน้าเดียว (LAB หรือ Production อย่างใดอย่างหนึ่ง) → พาไปหน้านั้นเลย ไม่ต้องแสดง Portal
   - เข้าได้ทั้งสองหน้า → แสดงการ์ดให้เลือก; กดแล้วเปิดในแท็บเดิม (ไม่เปิดลิงก์ใหม่) — ใช้ session เดียวกัน ไม่ต้องเข้าใหม่
   หน้านี้ไม่เขียนข้อมูลใดๆ */
(function(){
  var staff = window.pslStaff;
  if (!staff) return;
  var sb = staff.client;
  var BU = 'BU102';
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }

  function showGate(msg){
    $('ent-loading').hidden = true; $('ent-app').hidden = true;
    staff.mountGate($('ent-gate'), {title: 'เข้าสู่ Portal ผู้กรอกข้อมูล', team: null, bu: BU, message: msg,
      intro: 'เข้าสู่ระบบด้วยบัญชีผู้ใช้ (อีเมลและรหัสผ่าน) — ถ้าเข้าได้หน้าเดียว ระบบพาไปหน้านั้นให้เลย',
      onSignedIn: function(){ enter(); }});
  }
  function check(rpc){
    return sb.rpc(rpc, {p_bu: BU}).then(function(r){ return r.error ? null : r.data; }, function(){ return null; });
  }
  function enter(){
    return Promise.all([check('lab_whoami'), check('prod_whoami')]).then(function(res){
      var lab = res[0], prod = res[1];
      if (!lab && !prod) { showGate('บัญชีนี้ยังไม่มีสิทธิ์เข้าหน้ากรอกข้อมูล — ติดต่อผู้ดูแลระบบ'); return; }
      if (!lab || !prod) {   // มีสิทธิ์หน้าเดียว — ข้าม Portal (replace = กดย้อนกลับแล้วไม่วนกลับมาหน้านี้)
        $('ent-gate').hidden = true; $('ent-app').hidden = true; $('ent-loading').hidden = false;
        location.replace(lab ? '../lab/' : '../production/');
        return;
      }
      $('ent-who-name').textContent = (lab || prod).name;
      $('ent-who-email').textContent = '';
      render(lab, prod);
      $('ent-gate').hidden = true; $('ent-loading').hidden = true; $('ent-app').hidden = false;
    });
  }
  var ARROW = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function card(href, title, sub, desc, badge, ok){
    return '<a class="ent-card" href="' + href + '">' +
      '<span class="ent-card-top"><span class="ent-card-sub">' + esc(sub) + '</span><span class="rr-pill ' + (ok ? 'is-ok' : 'is-wip') + '">' + esc(badge) + '</span></span>' +
      '<span class="ent-card-title">' + esc(title) + '</span>' +
      '<span class="ent-card-desc">' + esc(desc) + '</span>' +
      '<span class="ent-card-go">เปิดหน้า' + ARROW + '</span></a>';
  }
  function render(lab, prod){
    var h = '';
    if (lab) h += card('../lab/', 'หน้ากรอกข้อมูล LAB', 'R&D · ในห้อง LAB',
      'สร้าง Lot ใหม่ ย้ายขั้น บันทึกขวดเสีย ส่งมอบให้ Production และปิด Lot',
      lab.can_write === false ? 'ดูอย่างเดียว' : 'บันทึกข้อมูลได้', lab.can_write !== false);
    if (prod) h += card('../production/', 'หน้ากรอกข้อมูล Production', 'Production · รับกล้าจาก R&D',
      'ตรวจรับใบส่งมอบจาก R&D เข้าเป็น Batch หรือตีกลับทั้งใบ',
      'บันทึกข้อมูลได้', true);
    $('ent-cards').innerHTML = h;
  }
  $('ent-switch-btn').addEventListener('click', function(){ staff.signOut('manual'); });
  $('ent-profile-btn').addEventListener('click', function(){ if (window.pslOpenProfile) window.pslOpenProfile(); });
  window.addEventListener('psl-profile-changed', function(ev){ var nm = ev.detail && ev.detail.display_name; if (nm) $('ent-who-name').textContent = nm; });
  staff.onSignedOut(function(reason){ showGate(staff.reasonText(reason)); });
  staff.ready().then(function(s){ if (s) enter(); else if ($('ent-gate').hidden) showGate(''); });
})();
