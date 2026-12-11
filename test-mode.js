/* ป้าย "เวอร์ชันทดสอบ" ของหน้ากรอกข้อมูล (/lab/, /production/, /entry/) — ผู้ใช้สั่ง 2026-10-14
   ข้อมูลที่กรอกผ่านเว็บช่วงนี้เป็นข้อมูลทดสอบ จะถูกล้างเมื่อเริ่มใช้งานจริง (แผนอยู่ใน CLAUDE.md)
   เปิดใช้งานจริงแล้ว: เปลี่ยน PSL_TEST_MODE เป็น false ที่บรรทัดเดียวนี้ */
(function () {
  var PSL_TEST_MODE = true;
  window.PSL_TEST_MODE = PSL_TEST_MODE;
  if (!PSL_TEST_MODE) return;
  function add() {
    var main = document.querySelector('.lab-main');
    if (!main || document.getElementById('psl-test-banner')) return;
    var b = document.createElement('div');
    b.id = 'psl-test-banner';
    b.className = 'stale-banner test-mode-banner';
    b.setAttribute('role', 'note');
    b.innerHTML = '<strong>เวอร์ชันทดสอบ</strong>' +
      '<span>ข้อมูลนี้จะถูกล้างเมื่อเริ่มใช้งานจริง — ทดลองบันทึกได้ตามปกติ</span>';
    main.insertBefore(b, main.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
})();
