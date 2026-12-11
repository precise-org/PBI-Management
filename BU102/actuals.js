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
    "stagedBefore": 18.0,
    "stagedAfter": 19.0,
    "stagedRounds": 2,
    "rate": 1.06,
    "rateNote": "คำนวณเฉพาะรอบที่ Stage อยู่ในขอบเขตจริงของ KPI นี้เท่านั้น (ขั้นที่ 5–9, Sub-culture #1–5 ตามผัง Process) — สาย Brance มีข้อมูลจริงแค่ขั้นที่ 6 (Sub-culture #2) 2 รอบ — รอบที่ Stage เป็นขั้นที่ 2 (เปลี่ยนอาหาร ครั้งที่ 1, 10 รอบ) เคยถูกนับรวมมาก่อนหน้านี้อย่างผิดพลาด เพราะขั้นที่ 2 เกิดขึ้น**ก่อน**ที่ Sub-culture จะเริ่มด้วยซ้ำ ไม่ใช่หนึ่งในขั้นที่ 5–9 ที่ KPI นี้วัด — ดู perStageOutOfScope",
    "perStage": {
      "6": { "before": 18.0, "after": 19.0, "rounds": 2, "rate": 1.06 }
    },
    "perStageOutOfScope": {
      "2": { "before": 148.0, "after": 148.0, "rounds": 10, "rate": 1.0,
        "note": "ขั้นที่ 2 — เปลี่ยนอาหาร ครั้งที่ 1 — อยู่นอกขอบเขต KPI นี้ (ก่อน Sub-culture #1 เริ่ม) เก็บไว้เพื่ออ้างอิงเท่านั้น ไม่นับรวมในผลคูณ/ค่าเฉลี่ยของ KPI" }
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
    /* ครบทั้ง 16 ขั้นแล้ว (เดิมมีแค่ถึง 10B — ขั้นที่ 8, 11, 12, 13, 14, 15, 16 หายไปทั้งหมด ทำให้ผัง
       "Production Report" ไม่มีทางแสดงขั้นที่เป็นงานหลักของ Production เองเลยสักขั้น) ตรวจสอบขอบเขตแผนก
       ต่อขั้นจาก swimlane จริง (BU102/index.html + stage-details.js, ไม่ใช่จากตาราง 02 ของ "ภาพรวม" ที่เป็น
       เส้นเวลาอ้างอิงรอบแรกรอบเดียวแบบง่าย): ขั้นที่ 1–4 มีแค่ node ของ R&D เท่านั้น (ไม่มี node-pd-stage1..4)
       จึงไม่มี key "production" เลย (ไม่ใช่ null — ไม่มี key แปลว่า "อยู่นอกขอบเขตของแผนกนี้โดยโครงสร้าง"
       ต่างจาก null ที่แปลว่า "อยู่ในขอบเขตแต่ยังไม่มีข้อมูลจริง") — ขั้นที่ 5–13 มี node คู่ขนานทั้ง R&D
       (node-stage5..9/node-rd-10a/node-rd-10b/node-hard-rd-11..13) และ Production
       (node-pd-stage5..9/node-pd-10a/node-pd-10b/node-hard-pd-11..13) จริง จึงมี key ทั้งคู่เสมอ — ขั้นที่
       14–16 มีแค่ node ของ Production เท่านั้น (ไม่มี key "rnd") ดู durationChart() ใน flow-engine.js
       ที่แยก 2 กรณีนี้ (out-of-scope vs in-scope-no-data) ด้วย hasOwnProperty(dept) */
    "durationByStage": [
      { "step": "1", "label": "ขั้นที่ 1 — ตัดชิ้นส่วนไผ่ใส่ขวด", "planCumDays": 0, "isStart": true },
      { "step": "2", "label": "ขั้นที่ 2 — เปลี่ยนอาหาร ครั้งที่ 1", "planCumDays": 75,
        "rnd": { "medianDays": 27.5, "minDays": 14, "maxDays": 49, "n": 6 } },
      { "step": "3", "label": "ขั้นที่ 3 — เปลี่ยนอาหาร ครั้งที่ 2", "planCumDays": 105, "rnd": null },
      { "step": "4", "label": "ขั้นที่ 4 — เปลี่ยนอาหาร ครั้งที่ 3", "planCumDays": 135, "rnd": null },
      { "step": "5", "label": "ขั้นที่ 5 — Sub-culture #1", "planCumDays": 156, "rnd": null, "production": null },
      { "step": "6", "label": "ขั้นที่ 6 — Sub-culture #2", "planCumDays": 177,
        "rnd": { "medianDays": 162.5, "minDays": 152, "maxDays": 173, "n": 2 }, "production": null },
      { "step": "7", "label": "ขั้นที่ 7 — Sub-culture #3", "planCumDays": 198, "rnd": null, "production": null },
      { "step": "8", "label": "ขั้นที่ 8 — Sub-culture #4", "planCumDays": 219, "rnd": null, "production": null },
      { "step": "9", "label": "ขั้นที่ 9 — Sub-culture #5", "planCumDays": 240, "rnd": null, "production": null },
      { "step": "10A", "label": "ขั้นที่ 10A — คัดแม่พันธุ์", "planCumDays": null, "rnd": null, "production": null },
      { "step": "10B", "label": "ขั้นที่ 10B — เร่งราก (Rooting)", "planCumDays": 285, "rnd": null, "production": null },
      { "step": "11", "label": "ขั้นที่ 11 — ปรับอุณหภูมิ เตรียม Hardening", "planCumDays": 286, "rnd": null, "production": null },
      { "step": "12", "label": "ขั้นที่ 12 — ล้างราก + แช่ยากันเชื้อรา", "planCumDays": 287, "rnd": null, "production": null },
      { "step": "13", "label": "ขั้นที่ 13 — Hardening ลงตะกร้า", "planCumDays": 332, "rnd": null, "production": null },
      { "step": "14", "label": "ขั้นที่ 14 — ย้ายลงถุง 3 นิ้ว", "planCumDays": 407, "production": null },
      { "step": "15", "label": "ขั้นที่ 15 — เปลี่ยนถุง 7 นิ้ว ออกกลางแจ้ง", "planCumDays": 527, "production": null },
      { "step": "16", "label": "ขั้นที่ 16 — เลี้ยงจนสูง 100 ซม.", "planCumDays": 527, "production": null }
    ],
    "durationNote": "เฉพาะขั้นที่ 2 และ 6 เท่านั้นที่มีข้อมูลจริงของสาย Brance (n=6 และ n=2 ตามลำดับ — ตัวอย่างน้อยมาก อย่าอ่านเป็นค่าเฉลี่ยที่เชื่อถือได้) ขั้นที่เหลือไม่มีล็อต Brance ที่บันทึก Stage ไว้เลย 'จริง' คำนวณจากวันที่เข้ารหัสอยู่ในรหัสล็อตเอง (DDMMYY ท้ายรหัส) เทียบกับวันที่บันทึกการเปลี่ยนอาหารครั้งนั้น — ไม่ใช่ field วันที่ตรงๆ เพราะแท็บการเพาะเลี้ยงเริ่มต้นไม่มีคอลัมน์วันที่ — จุดที่จางกว่าและมีเส้นประในผังคือขั้นที่อยู่นอกขอบเขตของแผนกนั้นโดยโครงสร้าง (เช่น ขั้นที่ 1–4 ไม่ใช่งานของ Production เลย ขั้นที่ 14–16 ไม่ใช่งานของ R&D เลย) ไม่ใช่ \"ข้อมูลหาย\"",
    "contaminationCumulative": {
      "planPct": 5,
      "actualPct": 33.7,
      "seed": {
        "actualPct": 25.8,
        "totalHandled": 8957,
        "totalLost": 2310,
        "note": "สายเมล็ด (Type = Seed, 38 ล็อต) คำนวณด้วยสูตรเดียวกันเป๊ะกับสายกิ่งพันธุ์ (totalHandled = ขวดตั้งต้น + ขวดที่เข้าสู่รอบเปลี่ยนอาหารทุกรอบ, totalLost = ปนเปื้อน + ตายหมด) — ต่ำกว่าสายกิ่งพันธุ์ (25.8% เทียบ 33.7%) แต่ยังสูงกว่าเป้าหมาย ≤5% มากทั้งคู่"
      },
      "note": "ตัวเลขเดียวกันทั้ง 2 รายงาน (R&D และ Production) เพราะ Contamination เป็นความเสี่ยงของขั้นตอนในห้อง LAB ก่อนแยกสาย — แท็บ Rooting (งานของ Production) ไม่มีคอลัมน์ Contamination ของตัวเองเลย จึงไม่มีตัวเลขแยกเฉพาะฝั่ง Production ให้รายงาน"
    },
    /* KPI 2-5 ของตาราง KPI ทั้งฝั่ง R&D (5 แถว) และ Production (8 แถว, ตัดแค่ 4 ตัวนี้มาจาก 8) ตัวเลข
       actualPct เป็น null ทั้งหมด (ทั้งสองสาย Brance/Seed) — ไม่ใช่ 0, เพราะ "0%" จะสื่อว่ามีข้อมูลจริงแล้ว
       แต่ล้มเหลวหมด ในขณะที่ความจริงคือไม่มีล็อต Brance ไปถึงขั้นเหล่านี้เลยสักล็อตเดียว (ไกลสุดคือขั้นที่ 6
       ตาม leadTime ด้านบน) — สายเมล็ดต่างออกไปสำหรับ Rooting โดยเฉพาะ (ดู field "seed" ใน rootingRate
       ด้านล่าง): มีล็อตไปถึงขั้นที่ 10B จริง 9 ล็อต และส่งมอบให้ Production แล้ว 648 ขวด (ตัวเลขเดียวกับ
       BU102_PROGRESS.rnd.kpi.deliveredToProduction.seed) แต่คอลัมน์ "Before/After (Bot.)" ของแท็บ Rooting
       เป็นอัตราทวีคูณเหมือนแท็บ Transfer (ตัวเลขเพิ่มขึ้นได้เพราะแตกขวด ไม่ใช่วัดอัตรารอด) จึงยังไม่มีตัวเลข
       "อัตรารอด" ที่ตรงกับนิยามของ KPI นี้ให้รายงาน แม้จะมีล็อตสายเมล็ดไปถึงขั้นนี้จริงแล้วก็ตาม —
       True-to-type/Acclimatization/Hardening ยังไม่มีหลักฐานยืนยันว่าสายเมล็ดมีข้อมูลจริงถึงขั้นเหล่านี้เลย
       (ต่างจาก Rooting ที่ยืนยันได้จากแท็บ Rooting โดยตรง) จึง note ยังอ้างอิงแค่สายกิ่งพันธุ์เหมือนเดิม —
       ถ้าข้อมูลอัปเดตให้มีล็อตไปถึงขั้นเหล่านี้ (ทั้ง 2 สาย) หรือพบข้อมูลอัตรารอดจริงของสายเมล็ดที่ Rooting
       ต้องคำนวณ actualPct ใหม่ */
    "trueToType": {
      "planPct": 99,
      "actualPct": null,
      "note": "ไม่มีข้อมูลตรวจสอบความตรงสายพันธุ์ (True-to-type) ของล็อต Brance ในไฟล์นี้เลย — เป็นการทดสอบเชิงพันธุกรรมที่ต้องส่งตรวจแยกต่างหาก ไม่ใช่ค่าที่บันทึกในสมุดบันทึกการเพาะเลี้ยงประจำวัน"
    },
    "rootingRate": {
      "planPct": 85,
      "actualPct": null,
      "seed": {
        "actualPct": null,
        "lotsReaching10B": 9,
        "beforeBottles": 748,
        "afterBottles": 836,
        "deliveredBottles": 648,
        "note": "สายเมล็ดมีล็อตไปถึงขั้นที่ 10B จริง 9 ล็อต (ต่างจากสายกิ่งพันธุ์ที่ไม่มีเลย) และส่งมอบให้ Production แล้ว 648 ขวด — แต่คอลัมน์ \"Before/After (Bot.)\" ของแท็บ Rooting เป็นอัตราทวีคูณ (748→836 ขวด, เพิ่มขึ้นจากการแตกขวด) ไม่ใช่อัตรารอด/ตาย จึงยังไม่มีตัวเลข \"อัตรารอด\" ที่ตรงนิยาม KPI นี้ให้รายงานแม้จะมีล็อตจริงถึงขั้นนี้แล้วก็ตาม"
      },
      "note": "ไม่มีล็อต Brance ที่มีข้อมูลจริงไปถึงขั้นที่ 10B (เร่งราก) เลย จึงไม่มีอัตรารอดจริงให้รายงาน — ไกลสุดที่มีข้อมูลจริงคือขั้นที่ 6 (ดูกราฟ \"ระยะเวลาตาม Stage\" ด้านล่าง)"
    },
    "acclimatizationSurvival": {
      "planPct": 90,
      "actualPct": null,
      "note": "ไม่มีล็อต Brance ที่มีข้อมูลจริงไปถึงขั้นที่ 11–12 (ปรับอุณหภูมิ/ล้างราก) เลย — เหตุผลเดียวกับ Rooting ด้านบน (ยังไปไม่ถึงขั้นที่ 10B)"
    },
    "hardeningSurvivalRate": {
      "planPct": 95,
      "actualPct": null,
      "note": "ไม่มีล็อต Brance ที่มีข้อมูลจริงไปถึงขั้นที่ 13 (Hardening) เลย — เหตุผลเดียวกับ Rooting/Acclimatization ด้านบน — มีข้อมูล Hardening→เปลี่ยนถุง 3 นิ้วจริงอยู่ที่หน้า Progress (window.BU102_PROGRESS.production.hardeningSurvival) แต่ยังไม่ยืนยันว่าล็อตเหล่านั้นเป็นสาย Brance หรือมาจากตุ้มตอนซื้อภายนอก จึงไม่นำมาใช้แทนในรายงานที่กำหนดขอบเขตไว้เฉพาะ Type = Brance ของหน้านี้"
    },
    /* เฉพาะ 3 แถวสุดท้ายของตาราง KPI ฝั่ง Production (ขั้นที่ 14-16) — ไม่มีคู่ฝั่ง R&D เพราะ R&D ไม่มีขั้น
       เหล่านี้เป็นของตัวเอง (จบที่ขั้นที่ 13) เหตุผลที่ไม่มีข้อมูลจริงเหมือนกันทุกตัว: ล็อต Brance ยังไปไม่ถึง
       ขั้นที่ 10B/13 เลย จึงยิ่งไม่มีทางไปถึงขั้นที่ 14-16 ได้ */
    "pottingSurvival": {
      "planPct": 95,
      "actualPct": null,
      "note": "ไม่มีล็อต Brance ที่มีข้อมูลจริงไปถึงขั้นที่ 14 (ย้ายลงถุง 3 นิ้ว) เลย — เหตุผลเดียวกับ Rooting/Acclimatization/Hardening ด้านบน"
    },
    "outdoorSurvival": {
      "planPct": 92,
      "actualPct": null,
      "note": "ไม่มีล็อต Brance ที่มีข้อมูลจริงไปถึงขั้นที่ 15 (เปลี่ยนถุง 7 นิ้ว ออกกลางแจ้ง) เลย — เหตุผลเดียวกับข้างต้น"
    },
    "commercialProductRate": {
      "planPct": 95,
      "actualPct": null,
      "note": "ไม่มีล็อต Brance ที่มีข้อมูลจริงไปถึงขั้นที่ 16 (เลี้ยงจนสูง 100 ซม.) เลย — เหตุผลเดียวกับข้างต้น"
    },
    "multiplicationRate": {
      "planX": 4,
      "actualX": 1.06,
      "seed": {
        "actualX": 1.53,
        "stagedBefore": 1092,
        "stagedAfter": 1667,
        "stagedRounds": 16,
        "note": "จาก 16 รอบที่ Stage อยู่ในขอบเขตจริงของ KPI นี้ (ขั้นที่ 5/6/7/9 — ไม่มีข้อมูลขั้นที่ 8 เลยทั้ง 2 สาย, 1,092 → 1,667 ขวด) ยังต่ำกว่าเป้าหมาย ≥4× แต่สูงกว่าสายกิ่งพันธุ์ (1.53× เทียบ 1.06×) — ตัดรอบที่ Stage เป็นขั้นที่ 2/3/4/10A ออกแล้ว (13 รอบ, นอกขอบเขตขั้นที่ 5–9 ของ KPI นี้ — ดู note หลักสำหรับที่มาของการแก้ไขนี้)"
      },
      "note": "แก้ไขแล้ว: เดิมนับรวมทุกรอบที่มี Stage กำกับไม่ว่าขั้นไหน (n=12, รวมขั้นที่ 2 ที่ไม่เกี่ยวกับ KPI นี้เข้ามาด้วย) ทำให้ actualX คลาดเคลื่อน — ความจริง KPI นี้วัดเฉพาะขั้นที่ 5–9 (Sub-culture #1–5 ตามผัง Process) แต่ละรอบต้องได้ ≥4× — สาย Brance มีข้อมูลจริงในขอบเขตนี้แค่ 2 รอบ (ขั้นที่ 6 — Sub-culture #2 — 18 → 19 ขวด) ต่ำกว่าเป้าหมายมาก ตัวอย่างยังน้อยมาก (n=2) ควรตรวจสอบเพิ่มเติม — อีก 10 รอบที่เคยรวมเข้ามาก่อนหน้านี้ (ขั้นที่ 2 เปลี่ยนอาหาร ครั้งที่ 1, 148 → 148 ขวด) อยู่นอกขอบเขตของ KPI นี้จริงๆ เพราะเกิดขึ้นก่อนที่ Sub-culture จะเริ่มด้วยซ้ำ จึงตัดออก — ดู byRoundOutOfScope",
      "byRound": [
        { "date": "2026-08-04", "before": 6, "after": 7, "rate": 1.17, "state": "6" },
        { "date": "2026-08-25", "before": 12, "after": 12, "rate": 1.0, "state": "6" }
      ],
      "byRoundOutOfScope": [
        { "date": "2026-08-24", "before": 9, "after": 9, "rate": 1.0, "state": "2" },
        { "date": "2026-08-24", "before": 15, "after": 15, "rate": 1.0, "state": "2" },
        { "date": "2026-08-24", "before": 17, "after": 17, "rate": 1.0, "state": "2" },
        { "date": "2026-08-24", "before": 23, "after": 23, "rate": 1.0, "state": "2" },
        { "date": "2026-08-25", "before": 31, "after": 31, "rate": 1.0, "state": "2" },
        { "date": "2026-09-05", "before": 31, "after": 31, "rate": 1.0, "state": "2" },
        { "date": "2026-09-10", "before": 4, "after": 4, "rate": 1.0, "state": "2" },
        { "date": "2026-09-10", "before": 5, "after": 5, "rate": 1.0, "state": "2" },
        { "date": "2026-09-10", "before": 6, "after": 6, "rate": 1.0, "state": "2" },
        { "date": "2026-09-10", "before": 7, "after": 7, "rate": 1.0, "state": "2" }
      ]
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
   ก้อนนี้แยกตาม "แผนก" (R&D/Production) เหมือนกัน แต่ครอบคลุมทั้ง Brance และ Seed
   (ไม่กรอง Seed ทิ้งเหมือนก้อนบน) ตามที่ผู้ใช้ขอ "แยกกิ่ง/เมล็ดให้ชัดเจน" — และตาม feedback ล่าสุดของ
   ผู้ใช้ ("การรายงานผลทั้งหมดต้องแยกให้ชัดเจนกว่านี้...ตอนนี้ดูเหมือนทั้งหมดจะรวมกันไปหมดเลย") จัดกลุ่มข้อมูล
   ทั้งก้อนใหม่ตามโครงสร้างการส่งต่อจริงของ Process 16 ขั้นตอน (`topology` ด้านล่าง) แทนที่จะแบนราบทุก
   อย่างไว้ระดับบนสุดเหมือนเดิม — R&D คือ `rnd` (ขอบเขต 1–10B ในแลป, KPI = ส่งมอบให้ Production สำเร็จ)
   Production คือ `production` (รับต่อจาก R&D + ซื้อตุ้มตอนป้อนตรง 14-16, KPI = กล้า FG รวมเทียบเป้าบริษัท)

   แหล่งข้อมูล: ไฟล์เดียวกับ BU102_ACTUALS (Bamboo_tissue_culture_reports.xlsx — แท็บ การเพาะเลี้ยงเริ่มต้น,
   Transfer, Rooting) นับ "ล็อต" จาก Preparation ID ที่ไม่ซ้ำ (98 ล็อต = 60 Brance + 38 Seed)
   "ขั้นที่ล็อตอยู่ตอนนี้" (furthestStage) = ค่า state สูงสุดที่เคยพบใน Transfer ของล็อตนั้น
   (2/3/4/6/7/9) หรือ "10B" ถ้าล็อตปรากฏในแท็บ Rooting เลย (Rooting ชนะเสมอเพราะเป็นขั้นถัดจาก Transfer
   ทุกกรณี) ล็อตที่ไม่เคยมีแถว state กำกับเลยถือว่ายังอยู่ "ขั้นที่ 1" (เพิ่งเพาะเลี้ยงเริ่มต้น ยังไม่ถูกย้ายขวด)
   ข้อมูล `wip`/`byVariety` ทั้งหมดนี้เป็นล็อตที่ยังอยู่ในแลป (ขั้นที่ 1-10B) คือก่อนจุดแบ่ง 60% ที่ขั้นที่ 9
   จึงเป็นงานของ R&D ล้วนๆ ทุกล็อต — ไม่มีข้อมูลระดับล็อตแยกต่างหากสำหรับขั้น 10A/10B/11-13 ฝั่ง Production
   เอง (คนละชุดข้อมูลกับที่มี ยังไม่เคยถูกบันทึกแยก)

   ตัวเลขนับ "ขวด" ของ Brance ในก้อนนี้ตรงกับ BU102_ACTUALS ทุกตัว (started/contaminated/survived
   ใช้ raw sum ของทุกแถวรวมแถวซ้ำ ตามที่ BU102_ACTUALS เคยคำนวณไว้ — ส่วน avgBottlesPerLot หารด้วยจำนวน
   ล็อตไม่ซ้ำที่มี qty เท่านั้น เหมือนกัน) ส่วน Seed คำนวณด้วยวิธีเดียวกันเป๊ะเพื่อเทียบกันได้ตรงๆ (ไฟล์ Seed
   ไม่มีแถวซ้ำเลยพอดี ผลจึงเหมือนกันไม่ว่าจะนับแบบไหน) */
window.BU102_PROGRESS = {
  "generated": "2026-09-21",
  "source": "Bamboo_tissue_culture_reports.xlsx — แท็บ การเพาะเลี้ยงเริ่มต้น / Transfer / Rooting (ทั้ง Brance และ Seed, ไม่กรองแบบ BU102_ACTUALS)",
  "totalLots": 98,
  "topology": "ตาม Process 16 ขั้นตอนของ BU102: ขั้นที่ 1–9 เป็นงานในห้อง LAB ของ R&D ล้วนๆ ที่ขั้นที่ 9 ผลผลิตแบ่ง 40% (R&D เก็บไว้ทำ 10A วนกลับเข้าขั้น 5 ต่อ + 10B เร่งราก) / 60% (ส่งมอบให้ Production) — Production เองก็มีขั้น 10A/10B/11-13 (Hardening) คู่ขนานกับที่ R&D ทำ ก่อนจะรวมเป็นสายเดียวที่ขั้นที่ 14 (เปลี่ยนถุง 3 นิ้ว) เป็นต้นไป นอกจากนี้ Production ยังมีอีกช่องทางหนึ่งที่ไม่ผ่าน R&D เลย คือซื้อ \"ตุ้มตอน\" จากภายนอกป้อนตรงเข้าขั้นที่ 14-16 เพื่อให้ได้กล้า FG ตอบเป้าบริษัทตั้งแต่ช่วงที่กำลังผลิตในแลปยังไม่เต็มกำลัง — รายงานด้านล่างนี้แยกตามโครงสร้างนี้ตรงๆ เป็น 2 หัวข้อ (R&D / Production) ไม่ปนกันเหมือนก่อนหน้านี้",
  "rnd": {
    "scopeNote": "ขอบเขต: ขั้นที่ 1–10B ในห้อง LAB (เฉพาะงานที่ R&D ทำเอง ก่อนแบ่ง 60% ส่งมอบ Production ที่ขั้นที่ 9) — เป้าหมายของ R&D ไม่ใช่ปริมาณเยอะที่สุด แต่คือส่งมอบกล้าที่สำเร็จให้ Production ทำต่อได้มากที่สุด ป้องกันการเสียหรือติดเชื้อตั้งแต่ขั้นตอนแรกๆ (ดู kpi ด้านล่าง — ตัวชี้วัดหลักของ R&D คือยอดส่งมอบ ไม่ใช่ยอดที่ยังค้างอยู่ในแลป)",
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
    "kpi": {
      "deliveredToProduction": {
        "brance": 0, "seed": 648, "total": 648,
        "note": "ส่งมอบแล้วทั้งหมดเป็นล็อตสายเมล็ด — สายกิ่งพันธุ์ยังไม่มีล็อตไหนถูกส่งมอบเลยสักล็อต (ทุกล็อตยังอยู่ขั้นที่ 1-6 ในแลป) นี่คือ KPI หลักของ R&D ตามเป้าหมายที่ตกลงกันไว้ (\"ส่งมอบกล้าที่สำเร็จให้ Production ทำต่อ ป้องกันการเสีย/ติดเชื้อในขั้นตอนแรกๆ\") — ไม่ใช่ตัวเลขปริมาณกล้าสุดท้าย (FG) ซึ่งเป็น KPI ของ Production แทน"
      }
    }
  },
  "production": {
    "scopeNote": "ขอบเขต: กล้าที่ Production ดูแลต่อจากขั้นที่ 9 เป็นต้นไป มี 2 ช่องทางเข้า — (1) รับมอบจาก R&D แล้วทำขั้น 10A/10B/11-13 (Hardening) ของตัวเองคู่ขนานกับ R&D และ (2) ซื้อ \"ตุ้มตอน\" จากภายนอกป้อนตรงเข้าขั้นที่ 14-16 (ไม่ผ่าน R&D เลย) — ใช้ช่องทางนี้เป็นหลักในช่วงที่กำลังผลิตจากแลปยังไม่เต็มกำลัง ทั้งสองช่องทางรวมเป็นสายเดียวกันตั้งแต่ขั้นที่ 14 เป็นต้นไป แยกกลับไม่ได้จากข้อมูลที่มี — เป้าหมายของ Production คือปริมาณกล้า FG ให้ได้มากที่สุดตอบเป้าหมายต้นกล้าของบริษัท ไม่ใช่คุณภาพต่อล็อตแบบที่ R&D วัด",
    "hardeningSurvival": {
      "note": "อัตราการรอดของกล้าไผ่ 4 สายพันธุ์ช่วง Hardening → เปลี่ยนถุง 3 นิ้ว (ขั้นที่ 13→14, นอกห้อง LAB) — ผู้ใช้ยืนยันว่าเป็น \"ข้อมูลฝั่งปลูกที่รับ มาจาก Hardening แล้วมาเปลี่ยนถุง 3 นิ้ว\" คือฝั่ง Production โดยตรง ข้อมูลสรุปที่ทีมให้มาโดยตรง วัดรายสัปดาห์นับจากสัปดาห์ที่ 1 (17 ส.ค. 2569) — ยังไม่สามารถระบุได้ว่าล็อตเหล่านี้มาจากช่องทาง (1) กล้าที่รับมอบจาก R&D หรือช่องทาง (2) ตุ้มตอนที่ซื้อจากภายนอก (หรือปนกันทั้งสองช่องทาง) หนึ่งในสายพันธุ์ (ซางหม่น 62) ตรงกับสายพันธุ์ที่มีล็อตจริงในแลป (Dendrocalamus sericeus Munro 62, สาย Brance 49 ล็อต) แต่ตาม kpi ฝั่ง R&D ด้านบน สายกิ่งพันธุ์ยังไม่มีล็อตไหนถูกส่งมอบให้ Production เลย จึงมีความเป็นไปได้ว่าอย่างน้อยสายพันธุ์นี้ในตารางนี้มาจากช่องทางตุ้มตอนซื้อภายนอกมากกว่าจากแลป แต่ยังไม่ยืนยัน ควรตรวจสอบกับทีมปลูกอีกครั้ง",
      "startDate": "2026-08-17",
      "varieties": [
        { "variety": "Dendrocalamus yingjiangensis", "initial": 33,
          "weeks": [ { "week": 1, "survived": 27, "pct": 81.81 }, { "week": 2, "survived": 14, "pct": 42.42 },
                     { "week": 3, "survived": 12, "pct": 36.36 }, { "week": 4, "survived": 11, "pct": 33.33 } ],
          "avgPct": 48.48 },
        { "variety": "Dendrocalamus asper", "initial": 28,
          "weeks": [ { "week": 1, "survived": 23, "pct": 82.14 }, { "week": 2, "survived": 22, "pct": 78.57 },
                     { "week": 3, "survived": 22, "pct": 78.57 } ],
          "avgPct": 79.76 },
        { "variety": "Bambusa Soldier", "initial": 30,
          "weeks": [ { "week": 1, "survived": 18, "pct": 60 }, { "week": 2, "survived": 14, "pct": 46.67 },
                     { "week": 3, "survived": 14, "pct": 46.67 } ],
          "avgPct": 50.11 },
        { "variety": "Dendrocalamus sericeus Munro 62", "thai": "ซางหม่น 62 (อมก๋อย)", "initial": 20,
          "weeks": [ { "week": 1, "survived": 16, "pct": 80 }, { "week": 2, "survived": 15, "pct": 75 },
                     { "week": 3, "survived": 14, "pct": 70 } ],
          "avgPct": 75 }
      ]
    },
    "deliveryOverview": {
      "note": "ยอดส่งมอบกล้าไผ่ให้เกษตรกร — KPI หลักของ Production (\"ทำเยอะๆ ตอบโจทย์ Target ต้นกล้าขององค์กร\") รวมทั้ง 2 ช่องทาง (กล้าจากแลปที่รับต่อจาก R&D + ตุ้มตอนซื้อภายนอก) แยกจากกันไม่ได้จากข้อมูลที่มี — นี่คือภาพรวมระดับบริษัท ไม่ใช่ผลผลิตจากผัง 16 ขั้นตอนอย่างเดียว เทียบกับเป้าที่ทีมตั้งไว้เอง (ไฟล์แผนชนิดไผ่สำหรับส่งเสริมแต่ละปี) ไม่ใช้ตัวเลขจากไฟล์การเงิน/EBIT ตามที่ตกลงไว้",
      "deliveredToDate": 114500,
      "asOfDate": "2026-09-17",
      "source": "ทะเบียนใบส่งกล้าไผ่ (188 ใบส่งที่สถานะ \"ส่งแล้ว\" จาก 200 ใบทั้งหมด)",
      "targetYear": 2026,
      "target": 144000,
      "targetBreakdown": { "กิ่งตอน": 144000, "แล็ปเพาะเลี้ยงเนื้อเยื่อ": 0 },
      "pctOfTarget": 79.5,
      "target2027": { "total": 505000, "กิ่งตอน": 300000, "แล็ปเพาะเลี้ยงเนื้อเยื่อ": 205000 }
    }
  }
};
