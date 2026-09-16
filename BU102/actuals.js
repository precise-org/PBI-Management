/* ตัวเลข Actual ของ BU102 สรุปจากสมุดบันทึกการเพาะเลี้ยง — สร้างจากไฟล์ต้นทาง ไม่ได้พิมพ์มือ
   ถ้าข้อมูลอัปเดต ให้ generate ไฟล์นี้ใหม่ทั้งไฟล์

   **กรองเฉพาะ Type = "Brance" เท่านั้น** (คอลัมน์ Type ของแท็บ การเพาะเลี้ยงเริ่มต้น) เพราะหน้านี้
   ("สายกิ่งพันธุ์") มี Type อีกแบบปนอยู่ในไฟล์เดียวกันคือ "Seed" (สายเมล็ด อีกหน้าหนึ่งของเว็บ) — Variety ID
   ที่ลงท้าย "-B" คือ Brance และ "-S" คือ Seed สอดคล้องกับ Type เป๊ะ (พาร์ทิชันสะอาด ไม่มีล็อตไหนถูกแท็ก
   ทั้งสอง Type) รวม 60 ล็อต Brance จาก 98 ล็อตทั้งหมดในไฟล์ (98-60=38 ล็อต Seed ถูกตัดออก)

   **สิ่งที่พบหลังกรอง Brance ที่ต้องรู้ก่อนอ่านตัวเลขด้านล่าง:** ข้อมูลจริงที่มี "Stage" กำกับ (แท็บ
   Transfer) ของสาย Brance เหลือแค่ 2 ขั้นตอน (state=2 กับ state=6, ทั้งคู่แท็ก R&D) — และ**แท็บ Rooting
   (ขั้นที่ 10B) ไม่มีล็อต Brance เลยแม้แต่แถวเดียว** เช่นเดียวกับคอลัมน์ "จำนวนส่งมอบ (ขวด)" ที่ก็ไม่มีล็อต
   Brance เลย แปลว่ากิจกรรมที่เคยเข้าใจว่าเป็นของสายกิ่งพันธุ์ (10B, ส่งมอบให้ Production, ตัวเลขที่เคย
   แสดงในเวอร์ชันก่อนหน้าของหน้านี้) แท้จริงเป็นของสาย Seed ทั้งหมด — สาย Brance ในข้อมูลจริงตอนนี้ยังไป
   ไม่ถึงขั้นที่ Production เข้ามารับช่วงต่อเลยแม้แต่ล็อตเดียว ตัวเลข "จริง" ในรายงานนี้จึงว่างมากในหลายจุด
   โดยสุจริต ไม่ใช่บั๊ก — ถ้าข้อมูลอัปเดตให้มีล็อต Brance ไปถึง Rooting/ส่งมอบแล้ว ต้องคำนวณทุกอย่างใหม่ */
window.BU102_ACTUALS = {
  "process": "กิ่งพันธุ์ (Tissue Culture) — เฉพาะล็อตที่ Type = Brance",
  "source": "Bamboo_tissue_culture_reports.xlsx — แท็บ การเพาะเลี้ยงเริ่มต้น / Transfer (กรอง Type = Brance)",
  "generated": "2026-09-16",
  "period": {
    "from": "2026-01-14",
    "to": "2026-08-25"
  },
  "note": "ตัวเลขทั้งไฟล์นี้กรองเฉพาะ Type = Brance แล้ว (60 ล็อต) — เวอร์ชันก่อนหน้านับรวม Seed (38 ล็อต) ปนอยู่ด้วยโดยไม่ได้ตั้งใจ",
  "brance": {
    "totalLots": 60,
    "totalLotsAllTypes": 98,
    "seedLotsExcluded": 38
  },
  "init": {
    "started": 3874.0,
    "contaminated": 1337.0,
    "survived": 2537,
    "pctContaminated": 34.5,
    "lotsWithQty": 56,
    "avgBottlesPerLot": 69.2,
    "medianBottlesPerLot": 50,
    "minBottlesPerLot": 12,
    "maxBottlesPerLot": 267
  },
  "transfer": {
    "allRoundsBefore": 2288.0,
    "allRoundsAfter": 1919.0,
    "contaminated": 108.0,
    "diedLots": 20,
    "diedBottles": 633.0,
    "stagedBefore": 166.0,
    "stagedAfter": 167.0,
    "stagedRounds": 12,
    "rate": 1.01,
    "rateNote": "คำนวณเฉพาะรอบที่มีการระบุ Stage (state = 2 หรือ 6 เท่านั้น — 2 Stage เดียวที่มีข้อมูลจริงของสาย Brance) ไม่รวมรอบเปลี่ยนอาหารทั่วไปที่ไม่ได้ผูก Stage ไว้",
    "perStage": {
      "2": { "before": 148.0, "after": 148.0, "rounds": 10, "rate": 1.0 },
      "6": { "before": 18.0, "after": 19.0, "rounds": 2, "rate": 1.06 }
    }
  },
  "losses": {
    "totalHandled": 6162.0,
    "totalLost": 2078.0,
    "pctLost": 33.7,
    "formula": "totalHandled = ขวดตั้งต้นขั้นที่ 1 (started) + ขวดที่เข้าสู่รอบเปลี่ยนอาหารทุกรอบขั้นที่ 2 เป็นต้นไป (allRoundsBefore) — totalLost = ปนเปื้อนขั้นที่ 1 + ปนเปื้อนระหว่างเปลี่ยนอาหาร + ขวดของล็อตที่ตายหมด (diedBottles)",
    "breakdown": [
      { "label": "ขั้นที่ 1 — ปนเปื้อนตอนเพาะเลี้ยงเริ่มต้น", "bottles": 1337.0 },
      { "label": "ขั้นที่ 2 เป็นต้นไป — ปนเปื้อนระหว่างเปลี่ยนอาหาร", "bottles": 108.0 },
      { "label": "ขั้นที่ 2 เป็นต้นไป — ล็อตที่ตายหมด (Status = \"ตายหมด\")", "bottles": 633.0 }
    ]
  },
  "leadTime": {
    "note": "ไม่มีล็อต Brance ที่มีข้อมูลจริงไปถึงขั้นที่ 10B (เร่งราก) เลย จึงไม่มี lead time ให้รายงานในรุ่นข้อมูลนี้ — ต่างจากเวอร์ชันก่อนหน้าที่ตัวเลข lead time (median 198 วัน) เป็นของล็อต Seed ทั้งหมด ไม่ใช่ Brance",
    "furthestRealStage": "6",
    "furthestRealStageLabel": "ขั้นที่ 6 — Sub-culture #2",
    "furthestRealStagePlanCumDays": 177
  },
  "byDeptReport": {
    "durationByStage": [
      { "step": "1", "label": "ขั้นที่ 1 — ตัดชิ้นส่วนไผ่ใส่ขวด", "planCumDays": 0, "isStart": true },
      { "step": "2", "label": "ขั้นที่ 2 — เปลี่ยนอาหาร ครั้งที่ 1", "planCumDays": 75,
        "rnd": { "medianDays": 27.5, "minDays": 14, "maxDays": 49, "n": 6 }, "production": null },
      { "step": "3", "label": "ขั้นที่ 3 — เปลี่ยนอาหาร ครั้งที่ 2", "planCumDays": 105, "rnd": null, "production": null },
      { "step": "4", "label": "ขั้นที่ 4 — เปลี่ยนอาหาร ครั้งที่ 3", "planCumDays": 135, "rnd": null, "production": null },
      { "step": "5", "label": "ขั้นที่ 5 — Sub-culture #1", "planCumDays": 156, "rnd": null, "production": null },
      { "step": "6", "label": "ขั้นที่ 6 — Sub-culture #2", "planCumDays": 177,
        "rnd": { "medianDays": 162.5, "minDays": 152, "maxDays": 173, "n": 2 }, "production": null },
      { "step": "7", "label": "ขั้นที่ 7 — Sub-culture #3", "planCumDays": 198, "rnd": null, "production": null },
      { "step": "9", "label": "ขั้นที่ 9 — Sub-culture #5", "planCumDays": 240, "rnd": null, "production": null },
      { "step": "10A", "label": "ขั้นที่ 10A — คัดแม่พันธุ์", "planCumDays": null, "rnd": null, "production": null },
      { "step": "10B", "label": "ขั้นที่ 10B — เร่งราก (Rooting)", "planCumDays": 285, "rnd": null, "production": null }
    ],
    "durationNote": "เฉพาะขั้นที่ 2 และ 6 เท่านั้นที่มีข้อมูลจริงของสาย Brance (n=6 และ n=2 ตามลำดับ — ตัวอย่างน้อยมาก อย่าอ่านเป็นค่าเฉลี่ยที่เชื่อถือได้) ขั้นที่เหลือไม่มีล็อต Brance ที่บันทึก Stage ไว้เลย 'จริง' คำนวณจากวันที่เข้ารหัสอยู่ในรหัสล็อตเอง (DDMMYY ท้ายรหัส) เทียบกับวันที่บันทึกการเปลี่ยนอาหารครั้งนั้น — ไม่ใช่ field วันที่ตรงๆ เพราะแท็บการเพาะเลี้ยงเริ่มต้นไม่มีคอลัมน์วันที่",
    "contaminationCumulative": {
      "planPct": 5,
      "actualPct": 33.7,
      "note": "ตัวเลขเดียวกันทั้ง 2 รายงาน (R&D และ Production) เพราะ Contamination เป็นความเสี่ยงของขั้นตอนในห้อง LAB ก่อนแยกสาย — แท็บ Rooting (งานของ Production) ไม่มีคอลัมน์ Contamination ของตัวเองเลย จึงไม่มีตัวเลขแยกเฉพาะฝั่ง Production ให้รายงาน"
    },
    "multiplicationRate": {
      "planX": 4,
      "actualX": 1.01,
      "note": "จาก 12 รอบที่มีข้อมูล Stage กำกับ (166 → 167 ขวด) ต่ำกว่าเป้าหมายมาก — ตัวอย่างยังน้อย (n=12) แต่เป็นสัญญาณที่ควรตรวจสอบ"
    },
    "deliveryToProduction": {
      "targetPerCycleBottles": 2112,
      "targetCycleDays": 240,
      "targetPerMonthApprox": 264,
      "targetNote": "คำนวณจากแผน: Stage 9 ให้ผลผลิต 3,520 ขวด/รอบ (รอบละ 240 วัน) — R&D แบ่ง 60% ให้ Production ที่จุดนี้ = 2,112 ขวด/รอบ ≈ 264 ขวด/เดือน (240 วัน ÷ 30 = 8 เดือน) เป็นค่าเฉลี่ยตามทฤษฎี ไม่ใช่ target รายเดือนที่บริษัทประกาศไว้เป็นทางการ",
      "actualCumulativeBottles": 0,
      "actualByMonth": [],
      "actualNote": "ยังไม่มีล็อต Brance ถูกส่งมอบให้ Production เลยแม้แต่ขวดเดียวในข้อมูลที่มี (คอลัมน์ \"จำนวนส่งมอบ (ขวด)\" มี 2 รายการทั้งหมดในไฟล์ ทั้งคู่เป็นล็อต Seed ไม่ใช่ Brance)"
    },
    "avgLotSize": {
      "meanBottles": 69.2,
      "medianBottles": 50,
      "minBottles": 12,
      "maxBottles": 267,
      "lotsWithQty": 56,
      "totalLots": 60
    },
    "finalStageTarget": {
      "perCycleSeedlings": 24059,
      "baseSeedlingsAt10B": 35200,
      "cumulativeKpiMultiplier": 68.35,
      "note": "= 35,200 กล้าที่ Stage 10B (ตามแผน 1 รอบกระบวนการ เริ่มจาก 220 ขวดตั้งต้น) × 68.35% (ผลคูณสะสม Contamination × True-to-type × Rooting × Acclimatization × Hardening ตามตาราง KPI ด้านบน) — ตัวเลข \"1 รอบ\" นี้เป็นหน่วยตามแผนของ Process ไม่ใช่หน่วย \"1 ล็อต\" (Preparation ID) ที่ใช้นับข้อมูลจริงในรายงานนี้ เพราะคนละสเกลกัน (รอบตามแผนเทียบเท่าล็อตเล็กๆ หลายสิบล็อตรวมกัน)"
    },
    "productionActualProgress": {
      "hasReachedHandoff": false,
      "furthestRealStage": "6",
      "furthestRealStageLabel": "ขั้นที่ 6 — Sub-culture #2 (ฝั่ง R&D)",
      "note": "ล็อต Brance ในข้อมูลจริงตอนนี้ยังไม่มีล็อตใดไปถึงขั้นที่ 10B (เร่งราก) หรือถูกส่งมอบให้ Production เลยแม้แต่ล็อตเดียว — ไม่สามารถรายงานจำนวนกล้าจริงได้ในรุ่นข้อมูลนี้ ไกลสุดที่มีข้อมูลคือขั้นที่ 6 ซึ่งยังอยู่ในความรับผิดชอบของ R&D ทั้งหมด"
    }
  },
  "dataIssues": [
    "มี 1 แถวในแท็บเพาะเลี้ยงเริ่มต้นที่ % Contamination = 103.3% ซึ่งเกิน 100% — น่าจะกรอกสลับช่อง ยังไม่ได้แก้",
    "แท็บ Rooting และคอลัมน์ \"จำนวนส่งมอบ (ขวด)\" ของแท็บ Transfer ไม่มีล็อต Brance เลยแม้แต่แถวเดียว ทั้งที่หน้านี้ควรรายงานสาย Brance โดยเฉพาะ — ควรตรวจสอบกับผู้กรอกข้อมูลว่าล็อต Brance ที่ผ่านขั้นที่ 10B ไปแล้วจริงๆ (ถ้ามี) ถูกบันทึกไว้หรือไม่"
  ]
};
