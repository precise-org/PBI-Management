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
      "label": "แผนก"
    },
    {
      "id": "lvl-team",
      "label": "ทีม"
    }
  ],
  "nodes": [
    {
      "id": "org-top",
      "levelId": "lvl-top",
      "parentId": null,
      "title": "Business Management",
      "owner": "คุณเก่ง",
      "detail": "กำกับดูแลภาพรวมทั้งสายธุรกิจ PSL 102 Micropropagation Plantlet",
      "order": 0,
      "stages": []
    },
    {
      "id": "org-rd",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "แปลงอนุบาลกลางแจ้ง",
      "owner": "โบ้",
      "detail": "รับกล้าต่อจาก Nursery เปลี่ยนจากถุงเพาะขนาด 3 นิ้ว ลงในถุงขนาด 7 นิ้ว บรรจุ potting soil อนุบาลบนลากลางแจ้ง  อัตราการอด 85% โดยใช้ท่อนพันธุ์กิ่งตอน ในปี 2027-2028 และปี 2029 เป็นต้นไปใช้ท่อนพันธุ์จาก Tissue Culture \n\nพัฒนาแปลงแม่พันธุ์ให้มีท่อนพันธุ์เพียงพอสำหรับ Tissue Culture ทั้งไผ่จีน 4 สายพันธุ์ และสายพันธุ์ไทยทราบอายุมากกว่า 2 สายพันธุ์\n\nพัฒนาโครงสร้างพื้นฐานให้สามารถรองรับการผลิต\n\nเป้าหมายการผลิต\n3 แสนกล้าในปี 2027\n5 แสนกล้าในปี 2028\n1.5 ล้านกล้าในปี 2029\n2.0 ล้านกล้าในปี 2030",
      "order": 3,
      "stages": []
    },
    {
      "id": "org-prod",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "Lab Tissue Culture",
      "owner": "ผู้จัดการแผนก TC เป้",
      "detail": "งานผลิตเชิงคุณาพและปริมาณ ExPlant  ตั้งแต่ Sub-culture จนถึงส่งออกกล้า ส่วนหนึ่งส่งต่อ ส่วนหนึ่งเป็น Stock สำหรับขยายต่อ\n\nทั้งไผ่จีน 4 สายพันธุ์ และสายพันธุ์ไทยทราบอายุมากกว่า 2 สายพันธุ์",
      "order": 0,
      "stages": []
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
      "title": "ฺBamboo seedling Production",
      "owner": "พี่เจมส์,พี่สกล",
      "detail": "potting soil, รับกล้า เปลี่ยนถุง ขนย้าย จัดเรียงบำรุงดูแลรักษา ส่งกล้า เช็คสต๊อควัตถุดิบ และกล้าไผ่ ส่งต่อให้เกษตรกร\n\nQC ตรวจสอบ ตรวจเช็คต้นรอด ต้นตาย ต้นเป็นโรค รักษาอนุบาล คัดออก",
      "order": 4,
      "stages": []
    },
    {
      "id": "org-855mj8",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "โรงเรือนอนุบาล Nursery",
      "owner": "โบ้",
      "detail": "รับกล้าต่อจาก Hardening เปลี่ยนลงถุงเพาะขนาด 3 นิ้ว อัตราการรอด 85%",
      "order": 2,
      "stages": []
    },
    {
      "id": "org-ykch56",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "Hardening",
      "owner": "โบ้",
      "detail": "รับต้นกล้าจาก Lab production เพื่อ Hardening ในโรงเรือนควบคุมสภาพแวดล้อม Green House อัตราการรอด 85%\n\nพัฒนาโครงสร้างพื้นฐานให้สามารถรองรับการผลิต",
      "order": 1,
      "stages": []
    },
    {
      "id": "org-8thgah",
      "levelId": "lvl-team",
      "parentId": "org-855mj8",
      "title": "Nursey 1-5",
      "owner": "น้องข้าว",
      "detail": "รับกล้าจาก HD เปลี่ยนถุง 3 นิ้ว ควบคุม การดูแลรักษา ต้นกล้า เพื่อส่งต่อไปแปลงอนุบาลกลางแจ้ง\n\nQC ตรวจสอบ ตรวจเช็คต้นรอด ต้นตาย ต้นเป็นโรค รักษาอนุบาล คัดออก\n\nพัฒนาโครงสร้างพื้นฐานให้สามารถรองรับการผลิต",
      "order": 3,
      "stages": []
    },
    {
      "id": "org-6unm0q",
      "levelId": "lvl-team",
      "parentId": "org-prod",
      "title": "Lab R&D",
      "owner": "เป้",
      "detail": "หาสูตรชักนำยอด และชักนำราก ลดต้นทุนการผลิต เป็นส่วนหนึ่งของ Plant Breeding",
      "order": 0,
      "stages": []
    },
    {
      "id": "org-pizm07",
      "levelId": "lvl-team",
      "parentId": "org-prod",
      "title": "Lab-Production",
      "owner": "เต้",
      "detail": "รับ Explant จาก R&D มาขยายต่อ คุมควบการผลิต subculture  อัตราการรอด 90%\nพัฒนาโครงสร้างพื้นฐานให้สามารถรองรับการผลิต\nเป้าหมายการผลิต \n\n3 แสนกล้าในปี 2027 >>Out Put 2029\n5 แสนกล้าในปี 2028>>Out Put 2010\n1.5 ล้านกล้าในปี 2029>>Out Put 2011\n2.0 ล้านกล้าในปี 2030>>Out Put 2012",
      "order": 1,
      "stages": []
    },
    {
      "id": "org-h5kyln",
      "levelId": "lvl-dept",
      "parentId": "org-top",
      "title": "Admin",
      "owner": "พี่เจมส์",
      "detail": "บันทึกการผลิตกล้ารายวัน การับกล้า การส่งออกกล้า ตรวจเช็คสต๊อคกล้า สต๊อควัตถุดิบ ทำเรื่องสั่งซื้อเสนอ SM TC และ SM HD,Nurs,Potting soli  จัดทำ Memo งานเอกสารทั้งหมดเช่น จัดซื้อจัดหากล้าและวัตถุดิบ วัสดุอุปกรณ์ ขาย ประสานกับ supplier เบิกจ่ายค่าแรง เช็คสต๊อคต่างๆที่เกี่ยวข้อง",
      "order": 4
    },
    {
      "id": "org-gqdffc",
      "levelId": "lvl-team",
      "parentId": "org-ykch56",
      "title": "Hardening R&D",
      "owner": "น้องข้าว",
      "detail": "เปรียบเทียบวัสดุเพาะกล้า สูตรดิน  ภาชนะ ขบวนการผลิต เพื่อลดต้นทุน เพิ่ม capacity  เพื่อกำลังการผลิตให้ได้ตามเป้าหมาย",
      "order": 5,
      "stages": []
    },
    {
      "id": "org-tblgmv",
      "levelId": "lvl-team",
      "parentId": "org-prod",
      "title": "QC ตรวจเช็คการปนเปื้อน",
      "owner": "",
      "detail": "ตรวจเช็คการปนเปื้อน คัดแยกขวดที่ปนเปื้อน ย้ายออก จดบันทึกข้อมูล Lab TC Production",
      "order": 10,
      "stages": []
    },
    {
      "id": "org-jtqp06",
      "levelId": "lvl-team",
      "parentId": "org-855mj8",
      "title": "Nursery R&D",
      "owner": "น้องข้าว",
      "detail": "เปรียบเทียบวัสดุเพาะกล้า สูตรดิน ภาชนะ ขบวนการผลิต เพื่อลดต้นทุน เพิ่ม capacity เพื่อกำลังการผลิตให้ได้ตามเป้าหมาย",
      "order": 4,
      "stages": []
    },
    {
      "id": "org-bt42uo",
      "levelId": "lvl-team",
      "parentId": "org-rd",
      "title": "แปลงอนุบาลกลางแจ้ง R&D",
      "owner": "โบ้",
      "detail": "เปรียบเทียบวัสดุเพาะกล้า สูตรดิน ภาชนะ ขบวนการผลิต เพื่อลดต้นทุน เพิ่ม capacity เพื่อกำลังการผลิตให้ได้ตามเป้าหมาย\n\nพัฒนาระบบสายพานลำเลียงต้นกล้าและเครื่องผสมดิน\n\nพัฒนาระบบไลน์การผลิต การเช็ค Stock การให้น้ำ การตรวจเช็คความสมบูรณ์ โรคและแมลง โดยใช้ LiDAR AI,IoT และ Automation เข้ามาช่วย",
      "order": 5,
      "stages": []
    }
  ]
};
