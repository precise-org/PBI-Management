/* บันทึกจากหน้าเว็บ — ผัง Organization ทั้งหมด (levels + nodes) ไม่ใช่ diff
   ไฟล์นี้ถูกเขียนทับทั้งไฟล์ทุกครั้งที่กดบันทึก — null แปลว่ายังไม่เคยบันทึก ใช้ org-data.js เป็นค่าตั้งต้น */
window.ORG_OVERRIDES = {
  "levels": [
    {
      "id": "lvl-top",
      "label": "Top Management"
    },
    {
      "id": "lvl-dept",
      "label": "ฝ่าย/แผนก"
    },
    {
      "id": "lvl-team",
      "label": "ทีม/บุคคล"
    },
    {
      "id": "lvl-558o3e",
      "label": "ระดับใหม่"
    }
  ],
  "nodes": [
    {
      "id": "org-top",
      "levelId": "lvl-top",
      "parentId": null,
      "title": "Business Management",
      "owner": "คุณเก่ง",
      "detail": "กำกับดูแลภาพรวมทั้งสายธุรกิจ Micropropagation",
      "order": 0
    },
    {
      "id": "org-rd",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "แปลงแม่พันธุ์",
      "owner": "โบ้",
      "detail": "งานวิจัยและพัฒนาสายพันธุ์ ควบคุมคุณภาพ Sub-culture",
      "order": 3
    },
    {
      "id": "org-prod",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "LAB เพาะกล้า",
      "owner": "(ระบุชื่อผู้รับผิดชอบ)",
      "detail": "งานผลิตเชิงปริมาณ ตั้งแต่ Sub-culture จนถึงส่งออกกล้า",
      "order": 0
    },
    {
      "id": "org-lab",
      "levelId": "lvl-team",
      "parentId": "org-ykch56",
      "title": "็็็Hardening - Green house",
      "owner": "น้องข้าว",
      "detail": "Green House",
      "order": 0
    },
    {
      "id": "org-field",
      "levelId": "lvl-team",
      "parentId": "org-rd",
      "title": "ทีมนอกห้อง LAB",
      "owner": "(ระบุชื่อผู้รับผิดชอบ)",
      "detail": "ปฏิบัติงานนอกห้อง LAB (ขั้นที่ 11–16)",
      "order": 1
    },
    {
      "id": "org-855mj8",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "โรงเรือนอนุบาล",
      "owner": "",
      "detail": "",
      "order": 2
    },
    {
      "id": "org-ykch56",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "Hardening",
      "owner": "",
      "detail": "",
      "order": 1
    },
    {
      "id": "org-8thgah",
      "levelId": "lvl-team",
      "parentId": "org-855mj8",
      "title": "Nursey 3-1",
      "owner": "",
      "detail": "",
      "order": 0
    }
  ]
};
