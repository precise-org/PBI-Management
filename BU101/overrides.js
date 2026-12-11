/* บันทึกจากหน้าเว็บ — เก็บเฉพาะส่วนที่แก้ไปจากผังต้นฉบับ
   ไฟล์นี้ถูกเขียนทับทั้งไฟล์ทุกครั้งที่กดบันทึก */
window.FLOW_OVERRIDES = {
  "stageEdits": {
    "node-custom-mu6f6liv": {
      "title": "Test",
      "dept": "R&D",
      "dayStart": null,
      "duration": null,
      "formula": null,
      "steps": [],
      "equipment": null,
      "layout": null,
      "rate": null,
      "unit": null,
      "bottlesFrom": null,
      "qtyTo": null,
      "note": null,
      "doc": null,
      "control": null,
      "boxLabel": "Test",
      "boxMeta": "",
      "shape": "process"
    },
    "node-custom-mu6f7c5r": {
      "title": "Process 1",
      "dept": "R&D",
      "dayStart": null,
      "duration": null,
      "formula": null,
      "steps": [],
      "equipment": null,
      "layout": null,
      "rate": null,
      "unit": null,
      "bottlesFrom": null,
      "qtyTo": null,
      "note": null,
      "doc": null,
      "control": null,
      "boxLabel": "Process 1",
      "boxMeta": "",
      "shape": "process"
    }
  },
  "lanes": null,
  "edgeLabels": null,
  "laneLayout": {},
  "addedBoxes": [
    {
      "id": "node-custom-mu6f6liv",
      "step": "ขั้นที่ 1",
      "label": "Test",
      "meta": "",
      "col": 4,
      "afterRow": 3,
      "shape": "process"
    },
    {
      "id": "node-custom-mu6f7c5r",
      "step": "ขั้นที่ 2",
      "label": "Process 1",
      "meta": "",
      "col": 4,
      "afterRow": 4,
      "shape": "process"
    }
  ],
  "zones": null,
  "removedNodes": null,
  "boxMoves": null,
  "connEdits": {
    "added": [
      {
        "from": "node-custom-mu6f6liv",
        "to": "node-custom-mu6f7c5r",
        "label": ""
      }
    ],
    "removed": []
  }
};
