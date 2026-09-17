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
      "owner": "หัวหน้าส่วน",
      "detail": "รับกล้าต่อจาก Nursery เปลี่ยนจากถุงเพาะขนาด 3 นิ้ว ลงในถุงขนาด 7 นิ้ว บรรจุ potting soil อนุบาลบนลากลางแจ้ง  อัตราการอด 85%",
      "order": 3
    },
    {
      "id": "org-prod",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "Lab Tissue Culture",
      "owner": "ผู้จัดการแผนก TC เป้",
      "detail": "งานผลิตเชิงปริมาณ ตั้งแต่ Sub-culture จนถึงส่งออกกล้า",
      "order": 0
    },
    {
      "id": "org-lab",
      "levelId": "lvl-team",
      "parentId": "org-ykch56",
      "title": "Hardening - Green house",
      "owner": "น้องข้าว",
      "detail": "รับกล้า จาก TC Proct.  ล้างราก ย้ายลงถาดเพาะใน Green House อัตราการรอด 85%",
      "order": 2
    },
    {
      "id": "org-field",
      "levelId": "lvl-team",
      "parentId": "org-rd",
      "title": "Potting Soil",
      "owner": "(ระบุชื่อผู้รับผิดชอบ)",
      "detail": "ปฏิบัติงานนอกห้อง LAB (ขั้นที่ 11–16)",
      "order": 4
    },
    {
      "id": "org-855mj8",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "โรงเรือนอนุบาล Nursery",
      "owner": "โบ้",
      "detail": "รับกล้าต่อจาก Hardening เปลี่ยนลงถุงเพาะขนาด 3 นิ้ว อัตราการรอด 85%",
      "order": 2
    },
    {
      "id": "org-ykch56",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "Hardening",
      "owner": "โบ้",
      "detail": "รับต้นกล้าจาก Lab production เพื่อ Hardening ในโรงเรือนควบคุมสภาพแวดล้อม Green House อัตราการรอด 85%",
      "order": 1
    },
    {
      "id": "org-8thgah",
      "levelId": "lvl-team",
      "parentId": "org-855mj8",
      "title": "Nursey 3-1",
      "owner": "",
      "detail": "",
      "order": 3
    },
    {
      "id": "org-6unm0q",
      "levelId": "lvl-team",
      "parentId": "org-prod",
      "title": "Lab R&D",
      "owner": "เป้",
      "detail": "หาสูตรชักนำยอด และชักนำราก",
      "order": 0
    },
    {
      "id": "org-pizm07",
      "levelId": "lvl-team",
      "parentId": "org-prod",
      "title": "Lab-Production",
      "owner": "Head of TC Production",
      "detail": "เป้าหมายการผลิต 5 แสนกล้าในปี 25027 รับ Explant จาก R&D มาขยายต่อ คุมควบการผลิต subculture  อัตราการรอด 90%",
      "order": 1
    },
    {
      "id": "org-h5kyln",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "Admin",
      "owner": "พี่เจมส์",
      "detail": "บันทึกการผลิตกล้ารายวัน การับกล้า การส่งออกกล้า ตรวจเช็คสต๊อคกล้า สต๊อควัตถุดิบ ทำเรื่องสั่งซื้อเสนอ SM TC และ SM HD,Nurs,Potting soli  จัดทำ Memo เบิกจ่ายค่าแรงคน และต่างๆที่เกี่ยวข้อง",
      "order": 4
    },
    {
      "id": "org-gqdffc",
      "levelId": "lvl-team",
      "parentId": "org-ykch56",
      "title": "Hardening R&D",
      "owner": "น้องข้าว",
      "detail": "เปรียบเทียบวัสดุเพาะกล้า สูตรดิน  ภาชนะ ขบวนการผลิต เพื่อลดต้นทุน เพิ่ม capacity  เพื่อกำลังการผลิตให้ได้ตามเป้า",
      "order": 5
    },
    {
      "id": "org-mcesew",
      "levelId": "lvl-team",
      "parentId": "org-rd",
      "title": "เปลี่ยนถุง",
      "owner": "",
      "detail": "",
      "order": 6
    },
    {
      "id": "org-kmpcv8",
      "levelId": "lvl-team",
      "parentId": "org-rd",
      "title": "ขนย้ายกล้า",
      "owner": "",
      "detail": "",
      "order": 7
    },
    {
      "id": "org-a5ebg7",
      "levelId": "lvl-team",
      "parentId": "org-rd",
      "title": "จัดเรียงกล้า",
      "owner": "",
      "detail": "",
      "order": 8
    },
    {
      "id": "org-wlajej",
      "levelId": "lvl-team",
      "parentId": "org-prod",
      "title": "Production",
      "owner": "",
      "detail": "",
      "order": 9
    },
    {
      "id": "org-tblgmv",
      "levelId": "lvl-team",
      "parentId": "org-rd",
      "title": "QC ตรวจเช็คการปนเปื้อน",
      "owner": "",
      "detail": "ตรวจเช็คการปนเปื้อน คักแยกขวดที่ Con.ย้ายออก จดบันทึกข้อมูล Lab TC Proct.",
      "order": 10
    }
  ]
};
