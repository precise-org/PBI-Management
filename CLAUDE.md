# ProcessCap — PSL Bamboo Industry

เว็บ static (HTML/CSS/JS ล้วน ไม่มี build step) เผยแพร่ผ่าน GitHub Pages จาก branch `main` (root)
→ https://chadapaffy.github.io/ProcessCap/

## โครงสร้าง

- `index.html` — Portal หน้าหลัก รวม 4 สายธุรกิจ
- `style.css` — stylesheet เดียวของทั้งเว็บ (ทุกหน้าใช้ร่วมกัน)
- `BU101/`, `BU103/`, `BU104/` — หน้า "เร็วๆ นี้" ยังไม่มี Process
- `BU102/` — Micropropagation เต็มรูปแบบ: `index.html`, `stage-details.js`, `overrides.js`, `actuals.js`
- `flow-engine.js` (root) — เอนจินกลางที่ทุก BU ใช้ร่วมกัน (เดิมชื่อ `BU102/app.js`)

## ขั้นตอนการทำงาน (สำคัญ)

หลังแก้เสร็จทุกครั้ง ให้ทำตามลำดับนี้ **ห้ามข้าม**:

1. ตรวจด้วย Playwright/Chromium ก่อน (`/opt/pw-browsers/chromium`,
   รันด้วย `NODE_PATH=/opt/node22/lib/node_modules node <script>.js`)
2. **Publish หน้าที่แก้เป็น Artifact ให้ผู้ใช้ดู** — ส่ง `BU102/index.html`
   พร้อม supporting files (`style.css`, `flow-engine.js`, `stage-details.js`, `flow-data.js`,
   `overrides.js`, `actuals.js`) ผ่าน `files`
3. แตก branch ใหม่จาก `origin/main` ล่าสุดเสมอ → commit → push →
   เปิด PR (draft แล้วปลด draft) → merge → เช็คว่า workflow
   "pages build and deployment" สำเร็จ → แจ้งผลกลับพร้อม URL

(เดิมขั้นตอนนี้ต้องรอผู้ใช้อนุมัติ Artifact ก่อนจึงจะ PR/merge ได้ — ผู้ใช้ยกเลิกเงื่อนไขนี้แล้ว
ตอนนี้ให้ publish preview เพื่อความโปร่งใสแล้ว merge ขึ้นเว็บได้เลยเมื่อตรวจสอบผ่าน Playwright แล้ว)

## หมายเหตุทางเทคนิค

- `<html data-theme="light">` บังคับธีมสว่างทุกหน้า
- ผัง swimlane ของ BU102 เป็น CSS Grid — คอลัมน์ 1 = เลขขั้นตอน, 2–8 = lane ตาม Role
  ตำแหน่งกำหนดด้วย inline `style="grid-row:N;grid-column:M;"` (JS อ่านค่าจากตรงนี้ตอน runtime)
- แบ่งพื้นที่ปฏิบัติงาน 2 โซน: ในห้อง LAB (ขั้น 1–10B) / นอกห้อง LAB (ขั้น 11–16)
- `focus`/`phase` (ตัวกรองมุมมอง) และ `psl:githubVault` (Token ที่เข้ารหัสแล้ว) ยังเก็บใน
  localStorage แบบถาวรตามปกติ — แต่ `stageEdits`/`lanes`/`edgeLabels`/`laneLayout`/`addedBoxes`
  (5 key ที่ประกอบเป็น `pslFlowState()`) **ไม่เก็บ localStorage อีกแล้ว** อยู่ในตัวแปร `DRAFT`
  ในหน่วยความจำเท่านั้น — แก้ไขแล้วไม่กดบันทึกขึ้นเว็บ รีเฟรชแล้วหายกลับไปเป็นค่าที่เผยแพร่ล่าสุด
  (`beforeunload` เตือนก่อนเสมอถ้ามีแก้ค้างอยู่ `window.pslIsDirty()`) — กด "บันทึกขึ้นเว็บ" สำเร็จ
  จะเรียก `window.pslClearDraft(window.pslFlowState())` ทำให้ draft กลายเป็น baseline ใหม่ทันที
- ข้อมูลนำ (intro) ซ่อนเสมอตอนโหลด ไม่จำสถานะ — กดปุ่มเปิดดูได้ แต่รีเฟรชแล้วกลับมาซ่อน
- เพิ่ม Role ได้ตอน runtime — คอลัมน์ที่อยู่ขวาของจุดแทรกจะถูกเลื่อนทั้งหมด อย่า hardcode เลข
  คอลัมน์ในโค้ดใหม่ ให้อ่านจาก `window.pslLanes.roleHeads()` แทน
- ถ้าเพิ่ม/ลบแถวในผัง ต้องไล่แก้ `grid-row` ทุกตัวให้ครบ รวม row-divider และขอบเขตแถบโซน
- `<BU>/overrides.js` คือสิ่งที่ปุ่ม "บันทึกขึ้นเว็บ" เขียนทับ (ผ่าน GitHub Contents API) —
  โหลดด้วย `document.write` แบบใส่ query string กันแคชเสมอ (`?v=` + timestamp) ห้ามเปลี่ยนกลับเป็น
  `<script src="overrides.js">` ตรงๆ เพราะ GitHub Pages ตั้ง `Cache-Control` แบบมี max-age
  ให้ static asset — ถ้าไม่กันแคช หน้าที่เคยโหลดมาก่อนจะเห็นของเก่าแม้ reload แล้ว
- flow-engine.js มี watcher (`pslCheckLiveOverrides`) poll `overrides.js` ทุก 30 วิ (เฉพาะตอน tab
  visible) เทียบเนื้อหากับ baseline ตอนโหลด ถ้าต่างและผู้ใช้ไม่ได้กำลังแก้อะไรอยู่ (ไม่มี dialog/edit-mode
  เปิดค้าง) จะ auto-reload ให้เอง ถ้ากำลังแก้อยู่จะขึ้น banner ให้กดโหลดเองแทน — ฝั่งที่กด "บันทึกขึ้นเว็บ"
  เองจะเรียก `pslMarkOverridesFresh()` ตั้ง baseline ใหม่ทันทีเพื่อไม่ auto-reload ตัวเอง
- ปุ่มแก้ไขทั้งหมด (เคบับเมนู, แก้ไขผัง, +เพิ่มกล่อง Process, บันทึกขึ้นเว็บ, ลากกล่องย้ายเลน) ถูกกัน
  ไว้หลัง `window.pslIsEditor()` — ต้อง "เข้าสู่ระบบเพื่อแก้ไข" ด้วยรหัสผ่านก่อน (รหัสผ่านนี้ปลดล็อก
  GitHub Token จริงที่เข้ารหัสเก็บไว้ใน `localStorage['psl:githubVault']` ด้วย AES-GCM/PBKDF2 — ไม่ใช่
  ระบบสิทธิ์จริงจัง แค่ช่วยจำ Token) องค์ประกอบใหม่ที่ต้องมี `data-editor-only` ให้ถูกซ่อน/แสดงถูกต้อง
  ต้องเรียก `applyEditorState()`-compatible sweep เอง หรือติด attribute แล้วปล่อยให้ sweep จัดการ
- `laneIsEmpty()` เช็คเฉพาะ `.lane-cell` เท่านั้น — ห้ามเพิ่ม `.callout` กลับเข้าไปใน selector เพราะ
  callout (เช่น "รวมผลผลิตทั้ง 2 สาย") เป็นแถบตกแต่งที่ขยายคลุมเลนใหม่ได้เอง ไม่ใช่กล่อง Process
  ถ้านับ callout ด้วยจะทำให้ลบเลนที่เพิ่งเพิ่มไม่ได้ทั้งที่ไม่มีกล่องอยู่จริง
