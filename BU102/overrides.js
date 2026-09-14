/* บันทึกจากหน้าเว็บ — เก็บเฉพาะส่วนที่แก้ไปจากผังต้นฉบับ
   ไฟล์นี้ถูกเขียนทับทั้งไฟล์ทุกครั้งที่กดบันทึก */
window.FLOW_OVERRIDES = {
  "stageEdits": {
    "node-stage2": {
      "title": "ขั้นที่ 2 — เปลี่ยนอาหาร ครั้งที่ 1",
      "dept": "R&D",
      "dayStart": 45,
      "duration": 30,
      "formula": "M2",
      "steps": [
        "เปลี่ยนขวดใหม่ — อาจมีสูตรอาหารที่แตกต่างกันตามความสมบูรณ์ของยอด เพื่อเร่งแตกยอด พยุงต้นให้แข็งแรง"
      ],
      "equipment": {
        "name": "ขวดแก้ว 8 ออนซ์",
        "type": "ขวด",
        "size": "8 oz"
      },
      "layout": "วางแถวละ 8 ขวด 20 แถว ได้ 160 ขวด/ชั้น",
      "rate": "ได้ 1 ท่อน/ขวด",
      "unit": "ชิ้นส่วน (Explant)",
      "bottlesFrom": 440,
      "qtyTo": 440,
      "note": "testing something",
      "doc": "WI-102-02",
      "control": "ตรวจสอบการปนเปื้อนก่อนเปลี่ยนขวด",
      "boxLabel": "เปลี่ยนอาหาร ครั้งที่ 1",
      "boxMeta": "30 วัน · M2 · 8oz"
    }
  },
  "lanes": null,
  "edgeLabels": null,
  "laneLayout": {
    "node-stage1": 2,
    "node-stage2": 3,
    "node-hard-rd-13": 4
  },
  "addedBoxes": [
    {
      "id": "node-custom-mu0opnq6",
      "step": "Test",
      "label": "Test1",
      "meta": "",
      "col": 2,
      "afterRow": 25
    }
  ]
};
