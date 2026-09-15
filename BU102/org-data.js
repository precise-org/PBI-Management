/* BU102 — Micropropagation: seed data for the Organization chart (../org-chart.js reads this).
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
      detail: 'กำกับดูแลภาพรวมทั้งสายธุรกิจ Micropropagation', order: 0 },

    { id: 'org-rd', levelId: 'lvl-dept', parentId: 'org-top',
      title: 'ฝ่าย R&D', owner: '(ระบุชื่อผู้รับผิดชอบ)',
      detail: 'งานวิจัยและพัฒนาสายพันธุ์ ควบคุมคุณภาพ Sub-culture', order: 0 },
    { id: 'org-prod', levelId: 'lvl-dept', parentId: 'org-top',
      title: 'ฝ่าย Production', owner: '(ระบุชื่อผู้รับผิดชอบ)',
      detail: 'งานผลิตเชิงปริมาณ ตั้งแต่ Sub-culture จนถึงส่งออกกล้า', order: 1 },

    { id: 'org-lab', levelId: 'lvl-team', parentId: 'org-rd',
      title: 'ทีมห้อง LAB', owner: '(ระบุชื่อผู้รับผิดชอบ)',
      detail: 'ปฏิบัติงานในห้อง LAB (ขั้นที่ 1–10B)', order: 0 },
    { id: 'org-field', levelId: 'lvl-team', parentId: 'org-prod',
      title: 'ทีมนอกห้อง LAB', owner: '(ระบุชื่อผู้รับผิดชอบ)',
      detail: 'ปฏิบัติงานนอกห้อง LAB (ขั้นที่ 11–16)', order: 0 }
  ]
};
