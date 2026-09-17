/* BU101 — Pulp & Packaging: seed data for the Organization chart (../org-chart.js reads this).
   ตัวอย่างเบื้องต้น 3 ระดับ — แก้ไข/เพิ่ม/ลบได้จากหน้าเว็บโดยตรง (ต้องเข้าสู่ระบบ + เปิด "แก้ไของค์กร")
   ชื่อผู้รับผิดชอบเป็นข้อความตัวอย่างที่ต้องกรอกชื่อจริงแทนก่อนใช้งานจริง */
window.ORG_DATA = {
  levels: [
    { id: 'lvl-top', label: 'Top Management' },
    { id: 'lvl-dept', label: 'ฝ่าย/แผนก' },
    { id: 'lvl-team', label: 'ทีม/บุคคล' }
  ],
  nodes: [
    { id: 'org-top', levelId: 'lvl-top', parentId: null,
      title: 'กรรมการผู้จัดการ', owner: '(ระบุชื่อผู้รับผิดชอบ)',
      detail: 'กำกับดูแลภาพรวมทั้งสายธุรกิจ Pulp & Packaging', order: 0 },

    { id: 'org-rd', levelId: 'lvl-dept', parentId: 'org-top',
      title: 'ฝ่าย R&D', owner: '(ระบุชื่อผู้รับผิดชอบ)',
      detail: 'งานวิจัยและพัฒนากระบวนการผลิตเยื่อและบรรจุภัณฑ์', order: 0 },
    { id: 'org-prod', levelId: 'lvl-dept', parentId: 'org-top',
      title: 'ฝ่าย Production', owner: '(ระบุชื่อผู้รับผิดชอบ)',
      detail: 'งานผลิตเชิงปริมาณ ตั้งแต่มัดเส้นใยจนถึงบรรจุภัณฑ์สำเร็จ', order: 1 }
  ]
};
