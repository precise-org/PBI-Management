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

/* window.BU102_PROGRESS — รายงาน "ความคืบหน้า" ใหม่ (แยกแกนคนละแบบจาก BU102_ACTUALS ด้านบน)
   BU102_ACTUALS ด้านบนแยกตาม "แผนก" (R&D/Production) เฉพาะสาย Brance เท่านั้น
   ก้อนนี้แยกตาม "ชนิดชิ้นส่วนตั้งต้น" (Brance/Seed) x "สายพันธุ์" x "ขั้นที่ล็อตอยู่ตอนนี้" แทน
   ครอบคลุมทั้ง Brance และ Seed (ไม่กรอง Seed ทิ้งเหมือนก้อนบน) ตามที่ผู้ใช้ขอ "แยกกิ่ง/เมล็ดให้ชัดเจน"

   แหล่งข้อมูล: ไฟล์เดียวกับ BU102_ACTUALS (Bamboo_tissue_culture_reports.xlsx — แท็บ การเพาะเลี้ยงเริ่มต้น,
   Transfer, Rooting) นับ "ล็อต" จาก Preparation ID ที่ไม่ซ้ำ (98 ล็อต = 60 Brance + 38 Seed)
   "ขั้นที่ล็อตอยู่ตอนนี้" (furthestStage) = ค่า state สูงสุดที่เคยพบใน Transfer ของล็อตนั้น
   (2/3/4/6/7/9) หรือ "10B" ถ้าล็อตปรากฏในแท็บ Rooting เลย (Rooting ชนะเสมอเพราะเป็นขั้นถัดจาก Transfer
   ทุกกรณี) ล็อตที่ไม่เคยมีแถว state กำกับเลยถือว่ายังอยู่ "ขั้นที่ 1" (เพิ่งเพาะเลี้ยงเริ่มต้น ยังไม่ถูกย้ายขวด)

   ตัวเลขนับ "ขวด" ของ Brance ในก้อนนี้ตรงกับ BU102_ACTUALS ทุกตัว (started/contaminated/survived
   ใช้ raw sum ของทุกแถวรวมแถวซ้ำ ตามที่ BU102_ACTUALS เคยคำนวณไว้ — ส่วน avgBottlesPerLot หารด้วยจำนวน
   ล็อตไม่ซ้ำที่มี qty เท่านั้น เหมือนกัน) ส่วน Seed คำนวณด้วยวิธีเดียวกันเป๊ะเพื่อเทียบกันได้ตรงๆ (ไฟล์ Seed
   ไม่มีแถวซ้ำเลยพอดี ผลจึงเหมือนกันไม่ว่าจะนับแบบไหน) */
window.BU102_PROGRESS = {
  "generated": "2026-09-21",
  "source": "Bamboo_tissue_culture_reports.xlsx — แท็บ การเพาะเลี้ยงเริ่มต้น / Transfer / Rooting (ทั้ง Brance และ Seed, ไม่กรองแบบ BU102_ACTUALS)",
  "totalLots": 98,
  "byType": {
    "Brance": {
      "totalLots": 60,
      "init": { "started": 3874.0, "contaminated": 1337.0, "survived": 2537, "pctContaminated": 34.5,
                 "lotsWithQty": 56, "avgBottlesPerLot": 69.2, "medianBottlesPerLot": 50, "minBottlesPerLot": 12, "maxBottlesPerLot": 267 },
      "transfer": { "allRoundsBefore": 2288.0, "allRoundsAfter": 1919.0, "contaminated": 108.0, "diedLots": 20, "diedBottles": 633.0 },
      "deliveredToProduction": 0,
      "wip": [
        { "stage": "1", "label": "ขั้นที่ 1 — ยังไม่ถูกย้ายขวด (เพิ่งเพาะเลี้ยงเริ่มต้น)", "lots": 52, "planCumDays": 0 },
        { "stage": "2", "label": "ขั้นที่ 2 — เปลี่ยนอาหาร ครั้งที่ 1", "lots": 6, "planCumDays": 75 },
        { "stage": "6", "label": "ขั้นที่ 6 — Sub-culture #2", "lots": 2, "planCumDays": 177 }
      ]
    },
    "Seed": {
      "totalLots": 38,
      "init": { "started": 2260.0, "contaminated": 1432.0, "survived": 828, "pctContaminated": 63.4,
                 "lotsWithQty": 37, "avgBottlesPerLot": 61.1, "medianBottlesPerLot": 35, "minBottlesPerLot": 6, "maxBottlesPerLot": 369 },
      "transfer": { "allRoundsBefore": 5949.0, "allRoundsAfter": 9098.0, "contaminated": 872.0, "diedLots": 1, "diedBottles": 6.0 },
      "deliveredToProduction": 648,
      "wip": [
        { "stage": "1", "label": "ขั้นที่ 1 — ยังไม่ถูกย้ายขวด (เพิ่งเพาะเลี้ยงเริ่มต้น)", "lots": 17, "planCumDays": 0 },
        { "stage": "2", "label": "ขั้นที่ 2 — เปลี่ยนอาหาร ครั้งที่ 1", "lots": 2, "planCumDays": 75 },
        { "stage": "3", "label": "ขั้นที่ 3 — เปลี่ยนอาหาร ครั้งที่ 2", "lots": 1, "planCumDays": 105 },
        { "stage": "4", "label": "ขั้นที่ 4 — เปลี่ยนอาหาร ครั้งที่ 3", "lots": 3, "planCumDays": 135 },
        { "stage": "6", "label": "ขั้นที่ 6 — Sub-culture #2", "lots": 5, "planCumDays": 177 },
        { "stage": "7", "label": "ขั้นที่ 7 — Sub-culture #3", "lots": 1, "planCumDays": 198 },
        { "stage": "10B", "label": "ขั้นที่ 10B — เร่งราก (Rooting, ส่งมอบ Production แล้วบางส่วน)", "lots": 9, "planCumDays": 285 }
      ]
    }
  },
  "wipNote": "\"ขั้นที่ล็อตอยู่ตอนนี้\" คือขั้นล่าสุดที่มีการบันทึกจริง ไม่ได้แปลว่าล็อตนั้นเพิ่งเข้าขั้นนี้เมื่อเร็วๆ นี้ — บางล็อตอาจค้างอยู่ขั้นเดิมมานานเพราะยังไม่ถูกบันทึกความคืบหน้าต่อ ไม่ใช่ทุกล็อตที่ \"ขั้นที่ 1\" หมายถึงเพิ่งเริ่มวันนี้",
  "planTotalDays": 527,
  "projectedCompletion": {
    "note": "ประมาณการหยาบๆ จาก (527 วันตามแผนทั้งกระบวนการ − วันสะสมตามแผนของขั้นที่ล็อตอยู่ตอนนี้) ไม่ได้คำนวณจากอัตราการเติบโตจริงของแต่ละล็อต เพราะข้อมูลจริงส่วนใหญ่ไม่มีวันที่ต่อขั้นครบพอจะทำนายเฉพาะล็อต ใช้ดูภาพรวมว่า \"เหลืออีกกี่วันโดยประมาณ\" เท่านั้น",
    "estRemainingDaysByStage": {
      "1": 527, "2": 452, "3": 422, "4": 392, "6": 350, "7": 329, "10B": 242
    }
  },
  "byVariety": [
    { "variety": "Dendrocalamus sericeus Munro 62", "thai": "ไผ่ซางหม่น 62", "types": { "Brance": 49 }, "totalQty": 3465, "furthestSeen": { "1": 45, "2": 4 } },
    { "variety": "Dendrocalamus giganteus", "thai": "ไผ่ยักษ์ปักกิ่ง", "types": { "Seed": 10, "Brance": 2 }, "totalQty": 630, "furthestSeen": { "1": 11, "2": 1 } },
    { "variety": "Bambusa soldier", "thai": null, "types": { "Seed": 9 }, "totalQty": 414, "furthestSeen": { "10B": 2, "6": 3, "3": 1, "1": 3 } },
    { "variety": "Dendrocalamus asper", "thai": "ไผ่ตง", "types": { "Seed": 8, "Brance": 1 }, "totalQty": 421, "furthestSeen": { "2": 1, "7": 1, "10B": 3, "1": 3, "6": 1 } },
    { "variety": "Dendrocalamus yingjiangensis", "thai": "ไผ่ยักษ์จีน", "types": { "Seed": 6 }, "totalQty": 244, "furthestSeen": { "10B": 4, "6": 1, "4": 1 } },
    { "variety": "Dendrocalamus sericeus cl. Phamon", "thai": "ไผ่ฟ้าหม่น", "types": { "Brance": 4 }, "totalQty": 89, "furthestSeen": { "1": 3, "6": 1 } },
    { "variety": "Dendrocalamus sericeus Munro 69", "thai": "ไผ่ซางหม่น 69", "types": { "Seed": 4 }, "totalQty": 626, "furthestSeen": { "1": 1, "4": 2, "2": 1 } },
    { "variety": "Bambusa multiplex (Lour.) Raeusch.", "thai": "ไผ่เลี้ยงลำ", "types": { "Brance": 2 }, "totalQty": 80, "furthestSeen": { "1": 1, "6": 1 } },
    { "variety": "Bambusa oliveriana Gamble", "thai": "ไผ่หางช้าง", "types": { "Brance": 1 }, "totalQty": 13, "furthestSeen": { "1": 1 } },
    { "variety": "Dendrocalamus Minor", "thai": null, "types": { "Seed": 1 }, "totalQty": 11, "furthestSeen": { "1": 1 } },
    { "variety": "Dendrocalamus sericeus Munro 63", "thai": "ไผ่ซางหม่น 63", "types": { "Brance": 1 }, "totalQty": 0, "furthestSeen": { "2": 1 } }
  ],
  "hardeningGrowth": {
    "note": "ข้อมูลจริงจากบันทึกการเจริญเติบโตกล้าไผ่ 2569 — วัดรายสัปดาห์ 12 รอบ ต้นไม้ที่ติดป้าย 4 สายพันธุ์ๆ ละ 12 ต้น เริ่มนับตั้งแต่วันที่ย้ายลงถุง 3 นิ้ว (21 ก.พ. 2569) ครอบคลุมขั้นที่ 13-16 ของผัง (Hardening ลงตะกร้า → ย้ายถุง 3 นิ้ว → ย้ายถุง 7 นิ้ว → เลี้ยงจนสูง 100 ซม.) — เป้าหมายส่งมอบคือสูง 100 ซม. — อยู่ในโซน \"นอกห้อง LAB\" ล้วน (มุมมองที่ 2 ตาม Process) ไม่มีมุมมอง R&D/Production (มุมมองที่ 1) ให้แยกในช่วงนี้ เพราะผังเดิมรวมทั้ง 2 สายเข้าด้วยกันแล้วตั้งแต่ก่อนขั้นที่ 14 (ดู callout \"รวมผลผลิตทั้ง 2 สาย\" ในผัง Process)",
    "targetHeightCm": 100,
    "pottedDate": "2026-02-21",
    "varieties": {
      "Bambusa Soldier": { "height_cm": [67.4,70.7,79.7,87.6,91.4,93.7,94.5,96.7,97.3,97.8,98.6,97.9] },
      "Dendrocalamus asper": { "height_cm": [49.9,53.4,61.2,65.5,68.3,66.8,70.2,70.4,70.4,70.9,76.4,73.1] },
      "Dendrocalamus giganteus": { "height_cm": [50.4,55.0,56.2,57.9,59.7,61.7,62.7,62.2,60.4,62.2,62.2,62.3] },
      "Dendrocalamus yingjiangensis": { "height_cm": [null,33.3,44.1,50.8,55.6,57.7,64.2,67.7,68.9,71.9,69.9,70.9] }
    },
    "readiness": {
      "note": "แบ่งกลุ่มจากความสูงจริงของต้นที่ติดป้ายแต่ละต้น (ไม่ใช่ค่าเฉลี่ย) ณ รอบวัดล่าสุด (รอบที่ 12, 29 ก.ค. 2569) เทียบกับเป้าหมายส่งมอบ 100 ซม. — ไม่มีข้อมูลบันทึกขนาดถุง/ตำแหน่งจริงของแต่ละต้น จึงบอกไม่ได้ว่าต้นที่ยังไม่ถึงเป้าหมายอยู่ในถุง 3 นิ้ว (ขั้นที่ 14) หรือ 7 นิ้ว (ขั้นที่ 15) กันแน่ ใช้ช่วงความสูงเป็นตัวบ่งชี้ความคืบหน้าแทน",
      "asOfRound": 12,
      "asOfDate": "2026-07-29",
      "totalTracked": 44,
      "totalReady": 8,
      "pctReady": 18.2,
      "bands": [
        { "key": "under60", "label": "ต่ำกว่า 60 ซม. — เพิ่งเริ่มปรับตัวหลังย้ายถุง" },
        { "key": "b60_79", "label": "60–79 ซม. — กำลังเติบโต" },
        { "key": "b80_99", "label": "80–99 ซม. — ใกล้เป้าหมาย" },
        { "key": "ready", "label": "≥100 ซม. — ครบเป้าหมาย พร้อมส่งมอบ (ขั้นที่ 16 สำเร็จ)" }
      ],
      "byVariety": {
        "Bambusa Soldier": { "total": 11, "under60": 0, "b60_79": 1, "b80_99": 5, "ready": 5 },
        "Dendrocalamus asper": { "total": 9, "under60": 1, "b60_79": 5, "b80_99": 2, "ready": 1 },
        "Dendrocalamus giganteus": { "total": 12, "under60": 3, "b60_79": 9, "b80_99": 0, "ready": 0 },
        "Dendrocalamus yingjiangensis": { "total": 12, "under60": 7, "b60_79": 2, "b80_99": 1, "ready": 2 }
      }
    },
    "dataIssues": [
      "บันทึกธาตุอาหาร (N/P/K/pH/EC) และบันทึกสภาพอากาศของช่วงเดียวกันนี้ยังเป็น template ว่างเปล่า ไม่มีข้อมูลจริงเลยสักแถว — ยังเชื่อมโยงการเติบโตกับปัจจัยแวดล้อมไม่ได้จนกว่าจะเริ่มกรอกข้อมูลจริง",
      "รอบวัดล่าสุดที่มีอยู่ (รอบที่ 12) คือ 29 ก.ค. 2569 — ไม่ใช่ข้อมูล ณ วันปัจจุบัน ถ้าทีมมีรอบวัดใหม่กว่านี้ต้องอัปเดตทั้งกราฟและตารางความพร้อมนี้ใหม่"
    ]
  },
  "deliveryOverview": {
    "note": "ยอดส่งมอบกล้าไผ่ให้เกษตรกร (ทั้งสาย \"กิ่งตอน\" ที่ตอนกิ่งจากแปลงโดยตรง และสาย \"แล็ปเพาะเลี้ยงเนื้อเยื่อ\" รวมกัน แยกจากกันไม่ได้จากข้อมูลที่มี — นี่คือภาพรวมระดับบริษัท ไม่ใช่ผลผลิตจากผัง 16 ขั้นตอนอย่างเดียว) เทียบกับเป้าที่ทีมตั้งไว้เอง (ไฟล์แผนชนิดไผ่สำหรับส่งเสริมแต่ละปี) ไม่ใช้ตัวเลขจากไฟล์การเงิน/EBIT ตามที่ตกลงไว้",
    "deliveredToDate": 114500,
    "asOfDate": "2026-09-17",
    "source": "ทะเบียนใบส่งกล้าไผ่ (188 ใบส่งที่สถานะ \"ส่งแล้ว\" จาก 200 ใบทั้งหมด)",
    "targetYear": 2026,
    "target": 144000,
    "targetBreakdown": { "กิ่งตอน": 144000, "แล็ปเพาะเลี้ยงเนื้อเยื่อ": 0 },
    "pctOfTarget": 79.5,
    "target2027": { "total": 505000, "กิ่งตอน": 300000, "แล็ปเพาะเลี้ยงเนื้อเยื่อ": 205000 }
  }
};
