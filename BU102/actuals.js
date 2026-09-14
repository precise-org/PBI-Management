/* ตัวเลข Actual ของ BU102 สรุปจากสมุดบันทึกการเพาะเลี้ยง
   สร้างจากไฟล์ต้นทาง ไม่ได้พิมพ์มือ — ถ้าข้อมูลอัปเดต ให้ generate ไฟล์นี้ใหม่ทั้งไฟล์ */
window.BU102_ACTUALS = {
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
  "funnel": [
    {
      "label": "เริ่มเพาะเลี้ยง",
      "lots": 99
    },
    {
      "label": "เข้า Transfer",
      "lots": 51
    },
    {
      "label": "ถึง Rooting",
      "lots": 9
    }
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
