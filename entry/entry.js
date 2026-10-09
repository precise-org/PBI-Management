/* entry.js — Portal ผู้กรอกข้อมูล (/entry/) BU102
   ถามด่านอีเมลของทั้งสองหน้าพร้อมกัน (lab_check_email = R&D/LAB, prod_check_email = Production) แล้วแสดงการ์ดเฉพาะหน้าที่เข้าได้
   อีเมลเดียวกันถูกจำไว้ให้หน้าปลายทาง (psl-lab-email / psl-prod-email) จึงไม่ต้องกรอกซ้ำ — หน้านี้ไม่เขียนข้อมูลใดๆ */
(function(){
  var sb = window.sb;
  if (!sb) return;
  var BU = 'BU102';
  var KEY_PORTAL = 'psl-entry-email', KEY_LAB = 'psl-lab-email', KEY_PROD = 'psl-prod-email';
  function $(id){ return document.getElementById(id); }
  function store(k, v){ try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }

  function showGate(msg){
    $('ent-loading').hidden = true; $('ent-app').hidden = true; $('ent-gate').hidden = false;
    $('ent-gate-error').textContent = msg || '';
    var saved = load(KEY_PORTAL) || load(KEY_LAB) || load(KEY_PROD);
    if (saved && !$('ent-gate-email').value) $('ent-gate-email').value = saved;
    $('ent-gate-email').focus();
  }
  function check(rpc, email){
    return sb.rpc(rpc, {p_email: email, p_bu: BU}).then(function(r){ return r.error ? null : r.data; }, function(){ return null; });
  }
  function enter(email, silent){
    $('ent-gate-btn').disabled = true;
    return Promise.all([check('lab_check_email', email), check('prod_check_email', email)]).then(function(res){
      $('ent-gate-btn').disabled = false;
      var lab = res[0], prod = res[1];
      if (!lab && !prod) {
        if (silent) store(KEY_PORTAL, null);
        showGate(silent ? '' : 'อีเมลนี้ยังไม่มีสิทธิ์เข้าหน้ากรอกข้อมูล — ติดต่อผู้ดูแลระบบ');
        return;
      }
      var em = (lab || prod).email, name = (lab || prod).name;
      store(KEY_PORTAL, em);
      if (lab) store(KEY_LAB, em);
      if (prod) store(KEY_PROD, em);
      $('ent-who-name').textContent = name;
      $('ent-who-email').textContent = name !== em ? '(' + em + ')' : '';
      render(lab, prod);
      $('ent-gate').hidden = true; $('ent-loading').hidden = true; $('ent-app').hidden = false;
    });
  }
  var ARROW = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function card(href, title, sub, desc, badge, ok){
    return '<a class="ent-card" href="' + href + '" target="_blank" rel="noopener">' +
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
  $('ent-gate').addEventListener('submit', function(ev){
    ev.preventDefault();
    var v = $('ent-gate-email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('ent-gate-error').textContent = 'กรุณากรอกอีเมลให้ถูกต้อง'; return; }
    enter(v, false);
  });
  $('ent-switch-btn').addEventListener('click', function(){
    store(KEY_PORTAL, null); store(KEY_LAB, null); store(KEY_PROD, null);
    $('ent-gate-email').value = ''; showGate('');
  });
  var saved = load(KEY_PORTAL) || load(KEY_LAB) || load(KEY_PROD);
  if (saved) enter(saved, true); else showGate('');
})();
