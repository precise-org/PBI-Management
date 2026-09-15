/* ตัวเลข Actual ของ BU102 สรุปจากสมุดบันทึกการเพาะเลี้ยง
   สร้างจากไฟล์ต้นทาง ไม่ได้พิมพ์มือ — ถ้าข้อมูลอัปเดต ให้ generate ไฟล์นี้ใหม่ทั้งไฟล์ */
window.BU102_ACTUALS = {
  "process": "กิ่งพันธุ์ (Tissue Culture)",
  "source": "Bamboo_tissue_culture_reports.xlsx — แท็บ การเพาะเลี้ยงเริ่มต้น / Transfer / Rooting",
  "generated": "2026-09-14",
  "period": {
    "from": "2026-01-10",
    "to": "2026-09-13"
  },
  "note": "แก้วันที่ 9 พ.ย. 2026 เป็น 11 ก.ย. 2026 ตามที่ Process Owner ยืนยัน (กรอกวัน/เดือนสลับกัน)",
  "init": {
    "started": 9583.0,
    "contaminated": 4377.0,
    "survived": 5255,
    "pctContaminated": 45.4
  },
  "transfer": {
    "before": 8393.0,
    "after": 11229.0,
    "contaminated": 981.0,
    "diedLots": 21,
    "diedBottles": 639.0,
    "ratedBefore": 8304.0,
    "ratedAfter": 11229.0,
    "rate": 1.35,
    "perStage": {
      "10a": {
        "before": 61,
        "after": 112,
        "rounds": 1,
        "rate": 1.84
      },
      "2": {
        "before": 319.0,
        "after": 355.0,
        "rounds": 16,
        "rate": 1.11
      },
      "3": {
        "before": 51.0,
        "after": 110.0,
        "rounds": 2,
        "rate": 2.16
      },
      "4": {
        "before": 858.0,
        "after": 1012.0,
        "rounds": 4,
        "rate": 1.18
      },
      "5": {
        "before": 232.0,
        "after": 344.0,
        "rounds": 4,
        "rate": 1.48
      },
      "6": {
        "before": 701.0,
        "after": 883.0,
        "rounds": 14,
        "rate": 1.26
      },
      "7": {
        "before": 48.0,
        "after": 51.0,
        "rounds": 1,
        "rate": 1.06
      },
      "9": {
        "before": 183.0,
        "after": 495.0,
        "rounds": 1,
        "rate": 2.7
      }
    }
  },
  "rooting": {
    "before": 748.0,
    "after": 828.0,
    "plantlets": 6771.0,
    "deliveredBottles": 648,
    "byDept": {
      "Production": 11,
      "R&D": 7
    }
  },
  "losses": {
    "totalHandled": 18724.0,
    "totalLost": 5997.0,
    "pctLost": 32.0,
    "breakdown": [
      {
        "label": "ขั้นที่ 1 — ปนเปื้อนตอนเพาะเลี้ยงเริ่มต้น",
        "bottles": 4377.0
      },
      {
        "label": "ขั้นที่ 2–10A — ปนเปื้อนระหว่างเปลี่ยนอาหาร",
        "bottles": 981.0
      },
      {
        "label": "ขั้นที่ 2–10A — ล็อตที่ตายหมด",
        "bottles": 639.0
      }
    ]
  },
  "chainedSurvival": {
    "steps": [
      {
        "label": "ขั้นที่ 1",
        "pct": 54.8
      },
      {
        "label": "ขั้นที่ 2–10A",
        "pct": 80.7
      },
      {
        "label": "ขั้นที่ 10B",
        "pct": 100.0
      }
    ],
    "overall": 44.3
  },
  "funnelByStep": [
    { "step": "1", "label": "ขั้นที่ 1 — ตัดชิ้นส่วนไผ่ใส่ขวด", "lots": 98 },
    { "step": "2", "label": "ขั้นที่ 2 — เปลี่ยนอาหาร ครั้งที่ 1", "lots": 10 },
    { "step": "3", "label": "ขั้นที่ 3 — เปลี่ยนอาหาร ครั้งที่ 2", "lots": 2 },
    { "step": "4", "label": "ขั้นที่ 4 — เปลี่ยนอาหาร ครั้งที่ 3", "lots": 4 },
    { "step": "5", "label": "ขั้นที่ 5 — Sub-culture #1", "lots": 4 },
    { "step": "6", "label": "ขั้นที่ 6 — Sub-culture #2", "lots": 12 },
    { "step": "7", "label": "ขั้นที่ 7 — Sub-culture #3", "lots": 2 },
    { "step": "8", "label": "ขั้นที่ 8 — Sub-culture #4", "lots": 0 },
    { "step": "9", "label": "ขั้นที่ 9 — Sub-culture #5", "lots": 1 },
    { "step": "10A", "label": "ขั้นที่ 10A — คัดแม่พันธุ์", "lots": 1 },
    { "step": "10B", "label": "ขั้นที่ 10B — เร่งราก (Rooting)", "lots": 9 },
    { "step": "11-16", "label": "ขั้นที่ 11–16 — นอกห้อง LAB", "lots": null }
  ],
  "funnelCoverageNote": "นับเฉพาะล็อตที่มีการระบุ Stage ไว้จริงในไฟล์บันทึก (คอลัมน์ state ของแท็บ Transfer กรอกไว้เพียง 44 จาก 209 แถวที่มีเลขล็อต ≈21% — คอลัมน์ State ของแท็บ Rooting กรอกครบทุกแถว) ตัวเลขขั้นที่ 2–10A จึงเป็นค่าต่ำกว่าความจริงมาก ไม่ใช่จำนวนล็อตที่เดินครบทุกล็อต — ขั้นที่ 8 ไม่มีล็อตใดถูกระบุเข้าขั้นนี้เลยในไฟล์ที่มีอยู่ ส่วนขั้นที่ 11–16 (นอกห้อง LAB) ยังไม่มีข้อมูลระดับล็อตให้นับเลย",
  "byVariety": [
    { "id": "DS62-TH-B", "name": "ไผ่ซางหม่น 62", "lots": 48, "inRegistry": true },
    { "id": "DG69-CN-S", "name": "ไผ่ยักษ์น่าน 69", "lots": 10, "inRegistry": true },
    { "id": "BS69-CN-S", "name": "Bambusa Soldier", "lots": 9, "inRegistry": true },
    { "id": "DA69-CN-S", "name": "ไผ่ตง 69", "lots": 8, "inRegistry": true },
    { "id": "DY69-CN-S", "name": "ไผ่หยิ่งเจียง 69", "lots": 6, "inRegistry": true },
    { "id": "DP-TH-B", "name": "ไผ่ฟ้าหม่น", "lots": 4, "inRegistry": true },
    { "id": "DS69-TH-S", "name": "ไผ่ซางหม่น 69", "lots": 4, "inRegistry": true },
    { "id": "BM-TH-B", "name": "ไผ่เลี้ยงลำ", "lots": 2, "inRegistry": true },
    { "id": "DG69-CN-B", "name": "ไม่พบในทะเบียน (คล้าย DG69-CN-S)", "lots": 2, "inRegistry": false },
    { "id": "BO-TH-B", "name": "ไผ่หอบ ไผ่หางช้าง", "lots": 1, "inRegistry": true },
    { "id": "DM69-CN-S", "name": "ไม่พบในทะเบียน (คล้าย DM69-TH-S ไผ่ทอง)", "lots": 1, "inRegistry": false },
    { "id": "DS62-TH-A1(12)-B", "name": "ไม่พบในทะเบียน", "lots": 1, "inRegistry": false },
    { "id": "DS62-LP-TH-B", "name": "ไม่พบในทะเบียน", "lots": 1, "inRegistry": false },
    { "id": "DA69-CN-B", "name": "ไม่พบในทะเบียน (คล้าย DA69-CN-S)", "lots": 1, "inRegistry": false }
  ],
  "varietyDataIssues": [
    "รหัสสายพันธุ์ 5 รหัส (DG69-CN-B, DM69-CN-S, DS62-TH-A1(12)-B, DS62-LP-TH-B, DA69-CN-B) ไม่ตรงกับทะเบียนสายพันธุ์หลัก (แท็บ Bamboo Varity) น่าจะพิมพ์รหัสผิดหรือสลับ Type (Seed/Brace) ควรตรวจสอบกับผู้กรอกข้อมูลก่อนใช้งานจริง",
    "ไผ่ทอง (DM69-TH-S) มีชื่ออยู่ในทะเบียนสายพันธุ์แล้ว แต่ยังไม่มีล็อตที่เริ่มเพาะเลี้ยงบันทึกไว้เลย"
  ],
  "leadTime": {
    "min": 118,
    "median": 198,
    "max": 244,
    "lots": 18,
    "planned": 285
  },
  "dataIssues": [
    "มี 1 แถวในแท็บเพาะเลี้ยงเริ่มต้นที่ % Contamination = 103.3% ซึ่งเกิน 100% — น่าจะกรอกสลับช่อง ยังไม่ได้แก้"
  ]
};
