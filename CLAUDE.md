# ProcessCap — PSL Bamboo Industry

เว็บ static (HTML/CSS/JS ล้วน ไม่มี build step) เผยแพร่ผ่าน **Codeberg Pages** จาก branch `pages` (root)
ของ repo `ChadaF/ProcessCap` → https://chadaf.codeberg.page/ProcessCap/

(เดิมอยู่ที่ GitHub Pages — ย้ายออกเมื่อ 2026-09-16 ดูหัวข้อ "การ deploy" ด้านล่าง)

## โครงสร้าง

- `index.html` — Portal หน้าหลัก รวม 4 สายธุรกิจ
- `style.css` — stylesheet เดียวของทั้งเว็บ (ทุกหน้าใช้ร่วมกัน)
- `BU101/`, `BU103/`, `BU104/` — หน้า "เร็วๆ นี้" ยังไม่มี Process
- `BU102/` — Micropropagation เต็มรูปแบบ: `index.html`, `stage-details.js`, `overrides.js`, `actuals.js`,
  `org-data.js`, `org-overrides.js` (ผัง Organization — ดูหัวข้อด้านล่าง)
- `flow-engine.js` (root) — เอนจินกลางที่ทุก BU ใช้ร่วมกัน (เดิมชื่อ `BU102/app.js`)
- `org-chart.js` (root) — เอนจินผัง Organization กลาง (แยกจาก flow-engine.js แต่ reuse
  `pslIsEditor()`/`pslGetToken()`/`pslOpenInlineEditor` จากมัน — ต้องโหลดหลัง flow-engine.js เสมอ)
- `vault.js` (root) — รหัสผ่านแก้ไขเว็บที่เข้ารหัสไว้ ใช้ร่วมกันทั้งเว็บ (ดูหัวข้อ "ระบบล็อกอิน" ด้านล่าง)

## ขั้นตอนการทำงาน (สำคัญ)

หลังแก้เสร็จทุกครั้ง ให้ทำตามลำดับนี้ **ห้ามข้าม**:

1. ตรวจด้วย Playwright/Chromium ก่อน (`/opt/pw-browsers/chromium`,
   รันด้วย `NODE_PATH=/opt/node22/lib/node_modules node <script>.js`)
2. **Publish หน้าที่แก้เป็น Artifact ให้ผู้ใช้ดู** — ส่ง `BU102/index.html`
   พร้อม supporting files (`style.css`, `flow-engine.js`, `org-chart.js`, `vault.js`, `stage-details.js`,
   `flow-data.js`, `overrides.js`, `actuals.js`, `org-data.js`, `org-overrides.js`) ผ่าน `files` —
   path ที่อ้างในหน้าเป็น `../flow-engine.js` / `../org-chart.js` / `../vault.js` / `../style.css`
   ต้องตัด `../` ออกก่อน publish (ทำสำเนาแล้ว sed แทนที่ path) เพราะ Artifact publish ทุกไฟล์แบบ flat
3. commit → `git push codeberg pages` → รอสัก 10–30 วินาทีให้ webhook ทำงาน
   → `curl` เช็คว่าเว็บจริงอัปเดตแล้ว → แจ้งผลกลับพร้อม URL
   ไม่มี PR/workflow/deploy step แล้ว — push เข้า `pages` ยิง webhook ให้ git-pages deploy เอง
   (ดูหัวข้อ "การ deploy" — ถ้าเว็บไม่ขึ้น ให้ไปดู Recent Deliveries ของ webhook ก่อน)

(เดิมขั้นตอนนี้ต้องรอผู้ใช้อนุมัติ Artifact ก่อนจึงจะ PR/merge ได้ — ผู้ใช้ยกเลิกเงื่อนไขนี้แล้ว
ตอนนี้ให้ publish preview เพื่อความโปร่งใสแล้ว merge ขึ้นเว็บได้เลยเมื่อตรวจสอบผ่าน Playwright แล้ว)

## การ deploy

เว็บอยู่ที่ `https://chadaf.codeberg.page/ProcessCap/` เสิร์ฟจาก branch `pages` ของ
`ChadaF/ProcessCap` (เป็น branch เดียวและเป็น default branch ของ repo)

**กลไก deploy:** Codeberg Pages รุ่นใหม่ใช้ **git-pages** ซึ่ง **ไม่ได้ดึงไฟล์จาก branch ให้เอง**
ต้องมีคนไป "บอก" มันว่ามีของใหม่ — เราบอกผ่าน **webhook ชนิด Forgejo** ที่ตั้งไว้ใน repo
(Settings → Webhooks, Target URL = `https://chadaf.codeberg.page/ProcessCap/`,
Branch filter = `pages`, trigger = Push) พอมี push เข้า `pages` webhook ยิงไปหา git-pages
แล้ว git-pages ค่อย clone branch นั้นมา deploy — ใช้เวลาไม่กี่วินาที **ไม่มี Actions/CI เข้ามาเกี่ยวเลย**

ปุ่ม "บันทึกขึ้นเว็บ" ในหน้าเว็บเขียนผ่าน contents API เข้า branch `pages` เดียวกันนี้
(`FLOW.branch = 'pages'`) ซึ่งนับเป็น push จึง trigger webhook เหมือนกัน — ทีมแก้จากหน้าเว็บแล้ว
ขึ้นจริงเองโดยไม่ต้องมีใครมากดอะไรต่อ นี่คือเหตุผลที่จงใจไม่แยก `main`/`pages` เป็นสอง branch
(ถ้าแยก ปุ่มบันทึกจะเขียนคนละที่กับที่ Pages เสิร์ฟ ต้องมานั่ง sync กันตลอด)

⚠️ ถ้าเว็บไม่อัปเดตหลัง push ให้ไปดู **Settings → Webhooks → Recent Deliveries** ก่อนเสมอ
นั่นคือจุดเดียวที่บอกได้ว่า deploy ทำงานหรือไม่ — ปุ่ม "Test Delivery" ของ Forgejo **จะ fail เสมอ
เป็นเรื่องปกติ** (เอกสาร Codeberg ระบุไว้ชัด) อย่าใช้มันตัดสินว่า webhook เสีย ให้ push จริงแล้วดู delivery แทน

**ข้อจำกัดของ git-pages ที่ต่างจาก Pages v2 เดิม:** เข้าถึง repo/branch ตรงๆ แบบ
`/repository/@branch` ไม่ได้แล้ว, ไม่มี `raw.codeberg.page`, และ**ไม่มี auto-redirect จาก
`path` ไป `path.html`** — ถ้าต้องการต้องเขียน redirect rule เองในไฟล์ `_redirects`

**ทำไมถึงย้ายจาก GitHub มา:** 2026-09-15 บัญชี GitHub `chadapaffy` ถูกระบบตรวจจับอัตโนมัติ
flag ว่าเป็น spam (API ตอบ `"Actions has been disabled for this user."` และ
`"User flagged as spammy."`) ทำให้ Actions ถูกปิด Pages หยุด deploy และเว็บขึ้น 404 —
อ่าน/push/merge ยังทำได้ แต่**ไม่มีทางกู้ deploy จากฝั่ง repo ได้เลย** สาเหตุน่าจะมาจากรูปแบบ
การทำงานเอง (46 PR ใน 5 วัน แต่ละใบเปิดแล้ว merge เองภายใน 7–22 วินาที บนบัญชีที่เงียบมา ~3 ปี)
ยื่น reinstatement appeal ไว้แล้วแต่ไม่มี SLA จึงย้ายมา Codeberg แทนที่จะรอ

Codeberg รัน **Forgejo** ซึ่ง contents API หน้าตาเหมือน GitHub เป๊ะ
(`GET/PUT /api/v1/repos/{owner}/{repo}/contents/{path}` body `{message, content(base64), branch, sha}`)
การย้ายจึงเป็นการแก้ config ไม่ใช่เขียนใหม่ — ต่างกันแค่ base URL, header
`Authorization: token <t>` (ไม่ใช่ `Bearer`) และไม่มี `X-GitHub-Api-Version`

`.github/workflows/deploy-pages.yml` กับ `.nojekyll` ยังอยู่ในrepo แต่**ไม่มีผลกับ Codeberg**
(Codeberg Actions ต้อง opt-in และไม่ได้เปิด) เก็บไว้เผื่อวันหน้ากลับไป GitHub ได้อีก

## หมายเหตุทางเทคนิค

- `<html data-theme="light">` บังคับธีมสว่างทุกหน้า
- ผัง swimlane ของ BU102 เป็น CSS Grid — คอลัมน์ 1 = เลขขั้นตอน, 2–8 = lane ตาม Role
  ตำแหน่งกำหนดด้วย inline `style="grid-row:N;grid-column:M;"` (JS อ่านค่าจากตรงนี้ตอน runtime)
- แบ่งพื้นที่ปฏิบัติงาน 2 โซน: ในห้อง LAB (ขั้น 1–10B) / นอกห้อง LAB (ขั้น 11–16)
- `focus`/`phase` (ตัวกรองมุมมอง) ยังเก็บใน localStorage แบบถาวรตามปกติ — แต่
  `stageEdits`/`lanes`/`edgeLabels`/`laneLayout`/`addedBoxes`/`zones`
  (6 key ที่ประกอบเป็น `pslFlowState()`) **ไม่เก็บ localStorage อีกแล้ว** อยู่ในตัวแปร `DRAFT`
  ในหน่วยความจำเท่านั้น — แก้ไขแล้วไม่กดบันทึกขึ้นเว็บ รีเฟรชแล้วหายกลับไปเป็นค่าที่เผยแพร่ล่าสุด
  (`beforeunload` เตือนก่อนเสมอถ้ามีแก้ค้างอยู่ `window.pslIsDirty()`) — กด "บันทึกขึ้นเว็บ" สำเร็จ
  จะเรียก `window.pslClearDraft(window.pslFlowState())` ทำให้ draft กลายเป็น baseline ใหม่ทันที
- ข้อมูลนำ (intro) ซ่อนเสมอตอนโหลด ไม่จำสถานะ — กดปุ่มเปิดดูได้ แต่รีเฟรชแล้วกลับมาซ่อน
- เพิ่ม Role ได้ตอน runtime — คอลัมน์ที่อยู่ขวาของจุดแทรกจะถูกเลื่อนทั้งหมด อย่า hardcode เลข
  คอลัมน์ในโค้ดใหม่ ให้อ่านจาก `window.pslLanes.roleHeads()` แทน — Role ทุกตัว (เดิม+เพิ่มใหม่)
  มีข้อความเล็กใต้ชื่อได้ (`.lane-head-tag` เช่น "IN-LAB"/"NON-LAB") แก้ผ่านปุ่ม "แก้ Tag" ใน
  lane-head-tools (คู่กับ "แก้ชื่อ"/"ลบ") — ตอน "+ เพิ่ม Role" จะถามชื่อก่อนแล้ว **บันทึก Role ทันที**
  จากนั้นค่อยเปิด prompt ที่สองถาม tag ต่อ (เว้นว่างได้ ไม่ผูกกับการบันทึกชื่อ) เพื่อไม่ให้กด "ยกเลิก"
  ตอนถาม tag แล้ว Role ที่เพิ่งเพิ่มหายไปทั้งอัน — ฟิลด์ `tag` เก็บใน `lanes` state (`persist()`) คู่กับ
  `name`/`dept` เหมือนกัน replay ต้องเช็ค `hasOwnProperty('tag')` ก่อน apply (state เก่าก่อนมีฟีเจอร์นี้
  ไม่มี key `tag` เลย ต้องไม่ตีความว่า "ลบ tag ทิ้ง") — เปิด prompt ตัวที่สองต้องหน่วงด้วย `setTimeout(...,0)`
  เพราะ `commitEditor()` ของ inline-editor ตัวเดียวกันจะเรียก `closeEditor()` ต่อท้ายเสมอ ถ้าเปิด prompt
  ใหม่แบบ synchronous ในนั้นจะโดนปิดทันที
- ถ้าเพิ่ม/ลบแถวในผัง ต้องไล่แก้ `grid-row` ทุกตัวให้ครบ รวม row-divider และขอบเขตแถบโซน
- **ทุกการเขียนไฟล์กลับขึ้น repo ไปผ่าน `window.pslGitApi(token, path, opts)` ที่เดียวเท่านั้น**
  (นิยามท้ายๆ ต้น `flow-engine.js`) — `overrides.js`, `org-overrides.js`, `vault.js` และการคืนค่าจาก
  backup ใช้ตัวนี้หมด host/scheme อ่านจาก `FLOW.apiBase` (default `https://codeberg.org/api/v1`)
  กับ `FLOW.tokenScheme` (default `token`) ย้าย host อีกรอบให้แก้ที่นี่ที่เดียว **ห้ามเขียน `fetch()`
  ไปหา API ของ git host ตรงๆ ที่อื่นเด็ดขาด** (เดิมมี 3 จุดที่ก๊อป header ชุดเดียวกันไว้คนละที่ ทำให้ตอน
  ย้าย host ต้องไล่แก้ทีละจุด)
- `<BU>/overrides.js` คือสิ่งที่ปุ่ม "บันทึกขึ้นเว็บ" เขียนทับ —
  โหลดด้วย `document.write` แบบใส่ query string กันแคชเสมอ (`?v=` + timestamp) ห้ามเปลี่ยนกลับเป็น
  `<script src="overrides.js">` ตรงๆ เพราะ Pages (ทั้ง GitHub และ Codeberg) ตั้ง `Cache-Control`
  แบบมี max-age ให้ static asset — ถ้าไม่กันแคช หน้าที่เคยโหลดมาก่อนจะเห็นของเก่าแม้ reload แล้ว
- flow-engine.js มี watcher (`pslCheckLiveOverrides`) poll `overrides.js` ทุก 30 วิ (เฉพาะตอน tab
  visible) เทียบเนื้อหากับ baseline ตอนโหลด ถ้าต่างและผู้ใช้ไม่ได้กำลังแก้อะไรอยู่ (ไม่มี dialog/edit-mode
  เปิดค้าง) จะ auto-reload ให้เอง ถ้ากำลังแก้อยู่จะขึ้น banner ให้กดโหลดเองแทน — ฝั่งที่กด "บันทึกขึ้นเว็บ"
  เองจะเรียก `pslMarkOverridesFresh()` ตั้ง baseline ใหม่ทันทีเพื่อไม่ auto-reload ตัวเอง
- ปุ่มแก้ไขทั้งหมด (เคบับเมนู, แก้ไขผัง, บันทึกขึ้นเว็บ, ลากกล่องย้ายเลน) ถูกกันไว้หลัง
  `window.pslIsEditor()` — ต้อง "เข้าสู่ระบบเพื่อแก้ไข" ด้วยรหัสผ่านก่อน องค์ประกอบใหม่ที่ต้องมี
  `data-editor-only` ให้ถูกซ่อน/แสดงถูกต้อง ต้องเรียก `applyEditorState()`-compatible sweep เอง
  หรือติด attribute แล้วปล่อยให้ sweep จัดการ — ส่วน **"+เพิ่มกล่อง Process" และ "+เพิ่ม Section"
  ต้องกด "แก้ไขผัง" (เปิด `#flow-grid[data-editing]`) ก่อนด้วย ไม่ใช่แค่ล็อกอิน** เหมือนปุ่มแก้ไข/ลบ Role
  ที่มีอยู่เดิม — ซิงก์สถานะซ่อน/แสดงของปุ่มทั้งสองผ่าน `window.pslSyncEditToolbar()` (เรียกจากทั้ง
  `applyEditorState()` และปุ่ม `#edit-flow-btn`) อย่า toggle `.hidden` ตรงๆ ที่อื่น
- **ระบบล็อกอิน (รหัสผ่านใช้ร่วมกันทั้งเว็บ):** `vault.js` (root) เก็บ `window.PSL_VAULT` (Token
  เข้ารหัสด้วย AES-GCM/PBKDF2) — คนแรกที่ตั้งรหัส (ใส่ Token + ตั้งรหัสผ่าน) จะ publish ไฟล์นี้ขึ้น repo
  ผ่าน `pslGitApi` เหมือน `overrides.js` จากนั้น **ใครก็ตามที่รู้รหัสผ่าน** ล็อกอินได้จากเบราว์เซอร์
  ไหนก็ได้โดยไม่ต้องมี Token — รหัสผ่านคือด่านเดียวที่กันคนแปลกหน้าจากสิทธิ์เขียน repo เพราะไฟล์เข้ารหัส
  เผยแพร่เป็นสาธารณะ **ต้องเลือกรหัสผ่านที่เดายาก** ปุ่ม "ตั้งรหัสผ่านใหม่" (เดิมชื่อ "ลืมรหัสผ่าน") เขียนทับ
  `vault.js` ทั้งไฟล์ ทำให้รหัสเดิมใช้ไม่ได้ทันทีสำหรับทุกคน — ไม่ได้เก็บอะไรใน `localStorage` อีกแล้ว
  (`unlockedToken` อยู่ในหน่วยความจำเท่านั้น ต้องล็อกอินใหม่ทุกครั้งที่รีเฟรช)
- **App shell (Header + Sidebar):** BU101/BU102 ใช้ `.app-shell` > `.app-header` (sticky, โลโก้ +
  auth-btn) + `.app-body` > `.app-sidebar` (เมนู Process/Report/…, sync active state ผ่าน `showView()`)
  + `<main class="app-main">` — BU103/BU104/Portal ยังใช้ `.view-nav` แบบเดิม อย่าย้ายมาใช้ app-shell
  โดยไม่จำเป็น (หน้าที่ยังไม่มี Process/Report จริงไม่ต้องมี sidebar)
- **`showView(view)` เป็น generic แล้ว** — ไม่ได้ hardcode แค่ process/report สองปุ่ม แต่ query
  `[id$="-view"]` ทั้งหมดใน DOM แล้วโชว์เฉพาะ `#{view}-view` ที่ตรงกัน (ที่เหลือ hidden) เพิ่มเมนูใหม่ให้
  BU ไหนแค่เพิ่มปุ่ม `.app-nav-item[data-view="xxx"]` ในเมนู `onclick="showView('xxx')"` คู่กับ
  `<div id="xxx-view" hidden>...</div>` ใน `.app-main` ของหน้านั้น ไม่ต้องแก้ `showView()` เพิ่ม — id ที่ลง
  ท้าย `-view` ต้องไม่ชนกับ element อื่นในหน้าเดียวกัน (ปุ่ม/เมนูที่ยังไม่มีข้อมูลจริงใส่เป็น `.pending-card`
  แบบเดียวกับหน้า "เร็วๆ นี้" ของ BU103/BU104 ได้เลย)
- **Section (โซน/พื้นที่ปฏิบัติงาน) เพิ่ม/แก้ไขได้ตอน runtime แล้ว** เหมือน Role — ปุ่ม "+ เพิ่ม Section"
  (`window.pslAddZone`) เพิ่มโซนใหม่เสมอที่ท้ายผัง (`phase-head` + `phase-zone` + `zone-placeholder`
  ว่างเปล่า) ปุ่ม "แก้ชื่อ" บน `.phase-head` (`window.pslRenameZone`) แก้ `data-zone-label` +
  `.phase-head-title` พร้อมกัน ทั้งคู่เก็บ state ผ่าน key `zones` ใน `pslFlowState()`/DRAFT เหมือน
  `lanes` — กล่อง Process ทุกกล่องต้องอยู่ภายใต้ Role (lane) + Stage (ตำแหน่งแถว) + Section (โซน)
  เท่านั้น แต่ Section **ไม่มีช่องเลือกแยกในฟอร์มแล้ว** — `zoneForRow(at)` เดาจากแถวที่วางเสมอ ตัวเลือก
  "ต้นโซนนี้ (ก่อนขั้นตอนแรก)" มีให้ทุกโซนแม้ยังไม่มีกล่องเลยสักกล่อง (โซนว่างของ BU101/Section ใหม่)
  หลัง rebuild ต้อง `window.pslRebuildPhaseTabs()` เสมอ เพื่อให้แท็บกรองพื้นที่
  (`.focus-tabs[data-group="phase"]`) ตรงกับโซนปัจจุบัน
- **ช่อง "วางถัดจาก" ของฟอร์ม "+เพิ่มกล่อง Process"/"ย้ายตำแหน่ง" เป็นลิสต์เดียวรวมทุกโซนแล้ว**
  (`<optgroup>` แยกตามชื่อโซน) — เดิมมีช่อง "โซน" แยกให้เลือกก่อน ซึ่ง**ไม่เคยถูกอ่านค่าไปใช้จริง**
  (`zoneForRow(at)` เดาโซนจากแถวเสมออยู่แล้ว) แต่ตัวช่องกลับ default ไปที่โซนสุดท้ายทุกครั้งที่เปิดฟอร์ม
  ทำให้ "วางถัดจาก" โชว์แต่ขั้นตอนของโซนท้ายสุด ผู้ใช้ไม่รู้ว่าต้องสลับโซนก่อนถึงจะเห็นขั้นตอนของโซนอื่น —
  แก้โดยลบช่อง "โซน" ทิ้ง (`data-f="zone"` ไม่มีในทั้งสอง BU แล้ว) แล้วให้ `populateAfterChoices()`
  แสดงทุกแถวจากทุกโซนพร้อมกันเป็นลิสต์เดียวเสมอ (`window.pslNextRowChoices(null)` ไม่ filter อีกต่อไป)
  — ฟอร์ม "ย้ายตำแหน่ง" ยัง auto-select ตัวเลือกที่ใกล้ตำแหน่งปัจจุบันของกล่องให้ (แถวที่ใหญ่ที่สุดที่ยังน้อย
  กว่าแถวปัจจุบันของกล่อง) เพื่อไม่ต้องเลื่อนหาเองทุกครั้ง
- **`shiftRows(from, dir)`:** ช่วง `.phase-zone`/`.phase-head` ที่ปลายพอดีกับแถวที่แทรก (`b === from`)
  ต้องขยายด้วย (`b < from` ถึงจะข้าม ไม่ใช่ `b <= from`) — ถ้าพลาดจุดนี้กล่องที่แทรกท้ายสุดของผังจะหลุด
  ไม่มีโซนสังกัด (`zoneForRow()` คืน `null`) และ default zone ของฟอร์มเพิ่มกล่องจะเพี้ยนไปด้วย
- `laneIsEmpty()` เช็คเฉพาะ `.lane-cell` เท่านั้น — ห้ามเพิ่ม `.callout` กลับเข้าไปใน selector เพราะ
  callout (เช่น "รวมผลผลิตทั้ง 2 สาย") เป็นแถบตกแต่งที่ขยายคลุมเลนใหม่ได้เอง ไม่ใช่กล่อง Process
  ถ้านับ callout ด้วยจะทำให้ลบเลนที่เพิ่งเพิ่มไม่ได้ทั้งที่ไม่มีกล่องอยู่จริง
- **กล่อง Process ทุกกล่องลบ/ย้าย/เปลี่ยนสัญลักษณ์ได้แล้ว ไม่ใช่แค่กล่องที่เพิ่มเอง** (เมนูเคบับ: "ย้ายตำแหน่ง
  (Role/Zone/ขั้นตอน)" + "ลบกล่องนี้") — กล่องเดิม (original) ที่ถูกลบ/ย้ายเก็บ diff ไว้ที่ key ใหม่
  `removedNodes` (array ของ id) / `boxMoves` ({id: {col, afterRow, shape, step}}) เพราะกล่องเดิมมาจาก
  static HTML ไม่มี entry ใน `addedBoxes` ให้แก้ตรงๆ — ส่วนกล่องที่เพิ่มเอง (custom) ยังคงแก้ที่
  `addedBoxes` entry เดิม ตอน replay ต้องรันตามลำดับ **zones → removedNodes → boxMoves → addedBoxes**
  เท่านั้น (ลบ/ย้ายกล่องเดิมต้องเกิดก่อนกล่องใหม่ replay เพราะเลข row จะอ้างอิงกันเป็นทอดๆ)
  ลบ/ย้ายกล่องใช้ `removeBoxDOM()`/`moveBoxDOM()` (DOM ล้วน ไม่ persist) เป็นแกนกลาง — ฟังก์ชัน interactive
  (`removeBox`/`moveBox`) ห่อ persist ไว้อีกชั้น ส่วน replay เรียก DOM-only ตรงๆ กัน `isDirty` เพี้ยนตอนโหลด
- **ลบ/ย้ายกล่องต้องเช็คว่าแถวนั้นมีกล่องอื่นแชร์อยู่ไหมก่อนปิดช่อง** — 1 แถวอาจมีกล่อง R&D/Production
  คู่ขนานคนละคอลัมน์ (ใช้ `rowHasContent(row, excludeCell)` เช็ค) หรือกล่อง 2 กล่องอยู่ใน `.step-pair`
  เดียวกัน (คอลัมน์เดียวกัน ซ้อนแนวตั้งในเซลล์เดียว) — ลบกล่องเดียวต้องไม่ไปลบ badge/divider/shiftRows
  ถ้ายังมีกล่องอื่นในแถวเดียวกันอยู่ ไม่งั้นเลขขั้นตอนของกล่องที่เหลือจะเพี้ยน
- **เปลี่ยนสัญลักษณ์ (shape):** `process`/`terminator`/`decision` สลับกันได้ผ่านฟอร์มแก้ไขกล่อง
  (group แรกใน `EDIT_GROUPS`, field `shape`) เก็บที่ `stageEdits[id].shape` เหมือน field อื่น —
  `applyShapeTemplateToNode()` สร้างโครง DOM ใหม่ตาม shape (เก็บ `.box-actions` ปุ่ม info/kebab ไว้เดิม)
  แล้ว `applyDetailToBox()` ค่อยเติม label/meta กลับจาก STAGE_DETAILS เสมอ — label/meta ไม่หายตอนสลับ
  shape ไปมา เพราะอ่านจาก STAGE_DETAILS ไม่ใช่จาก DOM เดิม
- **Section ลบได้แล้ว** (ปุ่ม "ลบ" คู่กับ "แก้ชื่อ" บน `.phase-head`, `window.pslRemoveZone`) — บล็อกถ้ายังมี
  กล่อง/callout ใน zone นั้น วัด row-span จาก `.phase-zone` ตอนลบจริงเสมอ (ไม่ hardcode 2 แถว) เผื่อ zone
  เคยมีกล่องมาก่อน — ลบ Section ที่เป็น **built-in** (ไม่ใช่ custom) ได้ด้วย ตอน replay ถ้า zone อยู่ใน static
  HTML แต่ไม่อยู่ใน `zones` ที่ persist ไว้ (และ `zones` ไม่ใช่ null) แปลว่าเคยถูกลบ ต้องลบ DOM ทิ้งด้วย
  (`removeZoneDOM()` ใน `replayZones()`)
- **เส้นเชื่อม (connector) เพิ่ม/ลบได้แล้ว** — ปุ่ม "+ เพิ่มเส้นเชื่อม" (ต้องอยู่ในโหมด "แก้ไขผัง" เหมือนกัน)
  เปิด dialog เลือกจาก/ไป (`window.pslNodeList()` = ทุกกล่องในผัง) แล้วเรียก `window.pslAddConnection()`
  — ลบเส้นทำผ่านกดที่เส้น/label เดิม (ต้องอยู่ในโหมดแก้ไขผังเหมือนแก้ตัวเลขบนเส้น) แล้วกดปุ่ม "ลบ" ใน
  inline-editor (`openEditor()` มี arg ที่ 6 เป็น `onDelete` ไม่บังคับ — ใส่เฉพาะตอนเรียกจาก connector,
  ไม่ใส่ตอนแก้ชื่อ Role/Section) เก็บ diff ที่ `connEdits.added`/`connEdits.removed` (key `"from|to"`) บวก
  กับ `FLOW.connections` (ฐานจาก flow-data.js) ตอนวาดเส้นทุกครั้ง — เส้นที่ลบเป็นได้ทั้งเส้นที่เคยมีอยู่แล้ว
  (built-in) หรือเส้นที่เพิ่งเพิ่มเอง (ลบออกจาก `added` เฉยๆ ไม่ต้องไปเก็บใน `removed`)
- **`--app-header-h` (CSS var):** ความสูงจริงของ `.app-header` วัดด้วย JS แล้ว set ผ่าน
  `document.documentElement.style.setProperty('--app-header-h', ...)` (รันตอนโหลด + resize เพราะ
  header มี hamburger/โลโก้ที่ตกบรรทัดได้บนจอแคบ ความสูงไม่คงที่) — `.app-sidebar`/`.focus-bar` (แท็บ
  เลือกแผนก/พื้นที่) sticky ชิดใต้ header โดยอ้างอิงตัวแปรนี้เสมอ ห้าม hardcode ค่า top เป็นตัวเลขตายตัว
- **ผัง Organization (`org-chart.js` + `<BU>/org-data.js` + `<BU>/org-overrides.js`):** ต่างจากผัง
  Process ตรงที่ไม่มี static HTML skeleton ให้ diff ทับ — `ORG_OVERRIDES` (ถ้าเคย publish แล้ว) หรือ
  `ORG_DATA` (seed ตั้งต้น) **คือ state ทั้งก้อนโดยตรง** ไม่ใช่ diff จึงไม่ต้องมี replay-order เหมือนผัง
  Process โครงสร้างข้อมูล: `{levels:[{id,label}], nodes:[{id,levelId,parentId,title,owner,detail,order}]}`
  — `parentId` ชี้ไปยัง node ใน `levels[i-1]` เสมอ (หรือ `null` สำหรับ node ใน `levels[0]`)
  — **`levels[0]` (แถวบนสุด, "Top Management") พิเศษ:** มีกล่องได้แค่ 1 กล่องเท่านั้น แก้ไขได้แต่เพิ่ม/ลบ
  กล่องไม่ได้ (ปุ่ม "+ เพิ่มกล่อง" ไม่โชว์ใน level-head ของแถวนี้ และปุ่ม "ลบกล่องนี้" ใน dialog ก็ถูกซ่อนถ้า
  เป็นกล่องใน levels[0]) — ระดับอื่นเพิ่ม/ลบ/แก้ไขกล่องได้เต็มที่ ลบกล่องที่ยังมีลูก (node ใน level ถัดไปที่
  `parentId` ชี้มา) ไม่ได้ต้องย้าย/ลบลูกก่อนเสมอ — invariant นี้ทำให้ "ลบ level ที่ไม่มีกล่องเลย" ปลอดภัย
  เสมอ (level ที่มีกล่อง 0 ตัว รับประกันว่า level ถัดไปก็มีกล่อง 0 ตัวเช่นกัน ไม่มี parentId ค้าง)
  — **แถวระดับ (level rows) เพิ่ม/ลบ/แก้ชื่อได้เอง** (`window.pslOrg.addLevel()` เพิ่มท้ายสุดเสมอ, ปุ่ม
  "แก้ชื่อ" ใช้ `pslOpenInlineEditor` ตัวเดียวกับที่ผัง Process ใช้แก้ชื่อ Role/Section, ปุ่ม "ลบระดับ" บล็อก
  ถ้ายังมีกล่องอยู่ในระดับนั้น) — **ย้ายกล่องข้าม parent** ทำผ่าน dropdown "สังกัดใต้" ใน edit dialog (เลือก
  ได้เฉพาะ node ใน level ก่อนหน้าเท่านั้น ตรงตามที่โจทย์ต้องการ "ปรับกล่องที่อยู่ under เลเวลบนได้")
  — **ลากสลับตำแหน่ง (drag reorder)** ทำได้เฉพาะกล่องที่ `levelId`+`parentId` ตรงกัน (พี่น้องกลุ่มเดียวกัน
  เท่านั้น) โดยแก้ field `order` แล้ว re-render, ไม่รองรับลากข้าม parent (ย้าย parent ต้องใช้ dropdown แทน)
  — เส้นเชื่อมระหว่างกล่อง-พ่อแม่วาดด้วย SVG overlay (`#org-connector-overlay`) คำนวณตำแหน่งจาก
  `getBoundingClientRect()` แบบเดียวกับ `draw()` ของ connector ในผัง Process แต่เป็นไฟล์/เอนจินคนละตัว
  — ปุ่มแก้ไขทั้งหมดกันไว้หลัง `window.pslIsEditor()` **และ** โหมด "แก้ไของค์กร" (`#org-tree[data-editing]`,
  toggle โดย `#edit-org-btn`) เหมือนกับ `#flow-grid[data-editing]`/`#edit-flow-btn` ของผัง Process ทุก
  ประการ — `pslSyncEditToolbar()` (ของผัง Process) เรียก `window.pslOrg.syncToolbar()` ต่อท้ายเสมอ และ
  logout (`applyEditorState(false)`) เรียก `window.pslOrg.forceEditOff()` ด้วย เพื่อให้ปิดโหมดแก้ไของค์กร
  พร้อมกันเสมอ ไม่มีทางเปิดค้างหลัง logout — `window.pslOrgIsDirty()` ถูกรวมเข้ากับ `beforeunload` เดิมของ
  ผัง Process แล้ว (เตือนถ้าแก้ค้างฝั่งไหนก็ได้) — บันทึกขึ้นเว็บเขียนทับ `<BU>/org-overrides.js` ทั้งไฟล์
  ผ่าน `pslGitApi` แบบเดียวกับ `overrides.js` แต่เป็นปุ่ม/ไฟล์คนละตัว (`#org-publish-btn` เขียน
  `window.ORG_OVERRIDES`) — **ยังไม่มี live-reload watcher ข้ามแท็บ** สำหรับผัง Organization (ต่างจาก
  `pslCheckLiveOverrides` ของผัง Process) เป็น scope ที่ยังไม่ได้ทำในเวอร์ชันเบื้องต้นนี้
- **Sub-tab ในหน้าผังกระบวนการ (`#process-view` ของ BU102): "Process กิ่งพันธุ์" / "Oprins Mapping"** —
  `.mini-tab-row` บนสุดของ `#process-view` มี 2 ปุ่ม `#tab-cutting-btn`/`#tab-oprins-btn` (`role="tab"`,
  สไตล์ underline tab ชิดซ้ายแบบ `.mini-tab`) สลับ panel คู่กัน `#subtab-cutting` (เนื้อหาผังกระบวนการเดิม
  ทั้งหมด — intro-toggle-row, intro-collapsible, ผัง swimlane, หัวข้อการอนุมัติเอกสาร) กับ `#subtab-oprins`
  (ตาราง Oprins Mapping) — mutually exclusive, default เปิดที่ `cutting` เสมอทุกครั้งที่โหลดหน้า (ไม่จำสถานะ
  เหมือน intro/focus) ผ่าน `hidden` attribute ที่ตั้งไว้ใน static HTML อยู่แล้ว (ไม่มี init script) —
  สลับผ่าน `window.showProcessTab(name)` ใน flow-engine.js ซึ่งเป็น generic: query ทุก element ที่ id
  ขึ้นต้นด้วย `subtab-` แล้วโชว์เฉพาะ `#subtab-{name}` (ที่เหลือ hidden) พร้อม sync `aria-selected` ของปุ่ม
  `#tab-{name}-btn` ที่จับคู่กันด้วย id convention นี้ — เพิ่ม sub-tab ใหม่ (เช่น "Process เมล็ด" ตามแผนผู้ใช้)
  แค่เพิ่มปุ่ม `.mini-tab` คู่กับ panel `#subtab-xxx` ตาม convention เดิม ไม่ต้องแก้ `showProcessTab()` —
  no-op ถ้าหน้าไม่มี `#subtab-*` เลย (เช่น BU101/BU103/BU104) จึงไม่กระทบ BU อื่น — ตาราง Oprins Mapping
  (เทียบ Stage 0–6 ของ Oprins ต้นแบบผลิตภัณฑ์ไผ่ Gielis &amp; Oprins 2002 กับขั้นที่ 1–16 จริงของ BU102
  ไม่มี Role/แผนกเข้ามาเกี่ยวข้อง) อยู่ใน `#subtab-oprins` ใช้หัวข้อสไตล์ `.report-header` (eyebrow/h1/sub)
  เหมือนหน้า "Management Report" แทนเลขหัวข้อ `.section-head` แบบเอกสาร QWP เพราะแยกเป็นหน้าของตัวเองแล้ว
  ไม่ใช่ส่วนต่อท้ายเอกสารเดิมอีกต่อไป — เนื้อหาตาราง (การจับคู่ Stage) เป็น static HTML ล้วนใน
  `BU102/index.html` ไม่ใช่ค่าที่ประมวลผล/แก้ไขได้จาก UI — ถ้าจะแก้การจับคู่ต้องแก้ตรง markup ตารางนี้โดยตรง
  เนื้อหาเป็นการวิเคราะห์เบื้องต้น (จากสูตรอาหาร M2→M28→M31→วัสดุปลูก และโซนในห้อง/นอกห้อง LAB) ไม่ใช่เอกสาร
  ที่ยืนยันจาก Oprins โดยตรง — ผู้ใช้ทราบแล้วและจะเพิ่มเติม/แก้ไขเอง
  — **โครงตาราง (`table.oprins-compare-table`) เป็นแบบ 1 แถวต่อ 1 ขั้นตอนจริง ไม่ใช่ 1 แถวต่อ 1 Stage
  แล้ว:** คอลัมน์ "Oprins Stage"/"คำอธิบาย (Oprins)" ใช้ `rowspan` ครอบคลุมทุกขั้นตอนจริงที่สังกัด Stage นั้น
  (แถวแรกของแต่ละ Stage ติด class `stage-start` มี `rowspan`+`class="mono"` บนเซลล์ Stage, แถวถัดไปใน
  Stage เดียวกันมีแค่ 2 เซลล์คือ "ขั้นตอนจริงของ BU102"/"รายละเอียดขั้นตอน" ไม่มีเซลล์ Stage ซ้ำ) — ทุกแถวติด
  class `band-a`/`band-b` สลับกันตาม **กลุ่ม Stage** ไม่ใช่ตาม index แถวดิบ (`.oprins-compare-table
  tr:nth-child(even)` ของ `.rev-table` เดิมถูก override เป็น `background:none` แล้วให้ `.band-b` เป็นตัว
  กำหนดพื้นหลังแทน) เพื่อไม่ให้ลายสลับสีรกตาตอนบาง Stage มีหลายขั้นตอนย่อย — `.stage-start` ยังได้เส้นขอบบนหนา
  กว่าปกติ (`border-top:2px`) เพื่อแยกกลุ่ม Stage ให้เห็นชัด — คอลัมน์ "ขั้นตอนจริงของ BU102" ใส่ชื่อเต็มของ
  ทุกขั้นตอน (ขั้นที่ 1–16 รวม 10A/10B) ไม่ใช่แค่เลขช่วงเหมือนเดิม และ **ตัดคอลัมน์ "เหตุผลที่จับคู่" ออกแล้ว**
  แทนที่ด้วย "รายละเอียดขั้นตอน" (อธิบายว่าขั้นตอนนั้นทำอะไร อ้างอิงจาก `STAGE_DETAILS` ใน stage-details.js
  เพื่อความถูกต้อง ไม่ได้แต่งขึ้นใหม่) — R&D กับ Production ทำขั้นตอนคู่ขนานกันเหมือนกันทุกอย่างตั้งแต่ขั้นที่
  5–10 (มี node แยกกันคนละ id ในผัง Process แต่เนื้องานเดียวกัน) ตารางนี้จึงโชว์ชื่อกลางไว้ครั้งเดียวต่อขั้น
  (ไม่มี "[สาย R&D]"/"[สาย Production]" ต่อท้ายเหมือนในผัง) ตามเจตนาเดิมที่ไม่ให้ Role/แผนกมาเกี่ยวข้อง
- **สำรองข้อมูล/คืนค่า (`backup-btn`/`restore-btn` ใน flow-engine.js, วางคู่กับ `publish-btn` ใน
  `.focus-bar`):** เดิมไม่มีทาง undo หลังกด "บันทึกขึ้นเว็บ" สำเร็จเลย ปุ่มคู่นี้คือ safety net —
  แสดงเมื่อ login แล้วเท่านั้น (เหมือน publish-btn ไม่ต้องเปิด "แก้ไขผัง" ก่อน) — **สำรองข้อมูล** ดาวน์โหลด
  ไฟล์ `.json` ลงเครื่องผู้กด (`<a download>`, ไม่มี dialog ยืนยัน เพราะเป็น read-only) เก็บทั้ง
  `flowOverrides` (จาก `window.pslPublishedFlowState()`) และ `orgOverrides` (จาก
  `window.pslOrg.publishedState()` ถ้าโหลด org-chart.js ไว้ — ไม่งั้นเป็น `null`) **ของ baseline ที่
  เผยแพร่แล้วเท่านั้น ไม่รวม draft ที่ยังไม่กด publish** (จงใจ — draft เป็นของชั่วคราวเฉพาะเครื่อง ไม่ควรเข้าใจ
  ผิดว่าเป็น "ข้อมูลเว็บ" ที่สำรองไว้ได้) — **คืนค่า** เปิด file picker ให้เลือกไฟล์สำรองที่เคยดาวน์โหลดไว้
  (`<input type="file">` ซ่อนอยู่) parse เป็น JSON ตรวจ `type === 'psl-backup'`+มีข้อมูลอย่างน้อยฝั่งใดฝั่งหนึ่ง
  แล้ว `confirm()` เตือนเวลาที่สำรองไว้ก่อนเขียนทับเสมอ (เตือนเพิ่มถ้า `bu` ในไฟล์ไม่ตรงกับหน้าปัจจุบัน) — คืนค่า
  แล้วเขียนทับ **ทั้ง** `overrides.js` และ `org-overrides.js` (เฉพาะไฟล์ที่ backup มีข้อมูล) ผ่าน
  `pslGitApi` เหมือน publish ปกติทุกประการ (fetch sha ก่อนเสมอ, ใช้ token จาก vault) เสร็จแล้ว
  `location.reload()` ทันที (ไม่พยายาม patch state ในหน้าปัจจุบัน เพราะข้อมูลที่คืนค่าอาจเก่ากว่า DOM
  ปัจจุบันมาก การ reload สะอาดกว่า) — ปุ่มทั้งคู่อ่าน/เขียนเฉพาะ BU ของหน้าที่เปิดอยู่เท่านั้น ไม่ใช่ backup รวม
  ทั้งเว็บ
- **Live-reload ของผัง Organization (`org-chart.js`, คู่กับ `pslCheckLiveOverrides` ของผัง Process ใน
  flow-engine.js):** เดิมผัง Organization ไม่มี watcher เลย ต้อง refresh มือถึงจะเห็นของใหม่ ตอนนี้ทำแบบ
  เดียวกันทุกจุด — poll `org-overrides.js` (query string กันแคชเดิม) ทุก 30 วิ (เฉพาะตอน tab visible)
  เทียบกับ baseline ตอนโหลด ถ้าต่างและไม่มีใครกำลังแก้ (`isDirty`/`#org-tree[data-editing]`/
  `#org-node-dialog`/`#inline-editor` เปิดค้างอยู่) จะ `location.reload()` ให้เอง ถ้ากำลังแก้อยู่ขึ้น banner
  `#org-live-update-banner` (`.stale-banner.live-update-banner` คลาสเดียวกับผัง Process) ให้กดโหลดเอง —
  ฝั่งที่กด "บันทึกขึ้นเว็บ" ของผัง Organization เองเรียก `window.pslOrg.markOverridesFresh(content)` ทันที
  หลัง publish สำเร็จ (เหมือน `pslMarkOverridesFresh` ของผัง Process) กัน publish ของตัวเองไป trigger
  auto-reload ใส่ตัวเอง — เปิดเผยเป็น `window.pslOrg.checkLiveOverrides`/`window.pslOrg.markOverridesFresh`
  (คู่ชื่อเดียวกับฝั่ง Process แต่แยกฟังก์ชัน/แยก baseline คนละตัวกัน เพราะเป็นไฟล์คนละไฟล์)
- **Management Report (`#report-view`, ส่วน "00" `#actual-section` ใน `BU102/index.html` + IIFE
  "plan against actual" ใน flow-engine.js — ชื่อเดิม "รายงานผลเชิงตัวเลข" เปลี่ยนเป็น "Management Report"
  ทั้งปุ่มเมนู `.app-nav-item[data-view="report"]` และ `h1` ของหน้า) เป็นข้อมูลของสาย "กิ่งพันธุ์"
  (Tissue Culture) เท่านั้น ติดป้ายไว้ชัดเจนทั้งที่ `.report-header h1`/`.sub` และหัวข้อ section 00** —
  สาย "เมล็ด" ยังไม่มีรายงาน (การ์ด `#seed-report-pending` แบบเดียวกับ `.pending-card` ของ BU101/103/104
  อยู่ระหว่าง header กับ section 00 อธิบายเหตุผล: ข้อมูลเพาะเมล็ดในดินในไฟล์ต้นทางมีแค่ไม่กี่แถว ไม่มีรหัสล็อต/
  Stage กำกับ ยังสรุปเป็นรายงานไม่ได้) — คำเทียบสองฝั่งเปลี่ยนชื่อจาก "ตามหลักการ"/"ความเป็นจริง" เป็น
  **"ข้อมูลตาม Process"/"ข้อมูลตามการตรวจวัด"** ทั้งที่ section-head และทุก `.compare-plan`/`.compare-actual` card
  — **`window.BU102_ACTUALS.funnelByStep`** (แทนที่ `funnel` แบบ 3 ช่วงกว้างเดิม) มี 1 entry ต่อขั้นตอนจริง
  1 ตัว (1–10B + entry รวม "11-16") พร้อม `lots` เป็นจำนวนล็อตจริงที่นับจากไฟล์ต้นทาง (`Transfer.state`
  สำหรับขั้น 2–10A, `Rooting.State` สำหรับขั้น 10B) — **`lots: null` ≠ `lots: 0`**: `null` แปลว่าไม่มีข้อมูล
  ระดับล็อตในไฟล์เลย (ขั้นที่ 11–16) เรนเดอร์เป็นข้อความ "ยังไม่มีข้อมูล" ไม่ใช่แท่งกว้าง 0 — ส่วน `0` (ขั้นที่ 8)
  แปลว่ามีการติดตาม Stage นี้จริงแต่ไม่มีล็อตไหนถูกระบุเข้าขั้นนี้เลย — **`funnelCoverageNote`** เตือนไว้เสมอว่า
  ตัวเลขขั้น 2–10A มาจาก field `state` ที่กรอกไว้แค่ ~21% ของแถวที่มีเลขล็อตในชีท Transrf จึงเป็นค่าต่ำกว่าจริง
  มาก ห้ามเข้าใจว่าเป็นยอดที่เดินครบทุกล็อต — **`byVariety`** (array เรียงจากล็อตมากไปน้อย) มาจากนับ
  distinct `Preparation ID (PK)` ต่อ `Variety ID (FK)` ในชีท "การเพาะเลี้ยงเริ่มต้น" (ชีทเดียวที่ทุกล็อตต้องผ่าน
  จึง coverage 100%) แต่ละ entry มี `inRegistry: false` ถ้ารหัสสายพันธุ์นั้นไม่พบในชีทหลัก "Bamboo Varity"
  (จาก data-entry typo — สลับ Type Seed/Brace หรือพิมพ์รหัสผิด) แถบกราฟของ entry ที่ `inRegistry:false`
  ใช้คลาส `.funnel-bar.is-loss` (สีแดงเหมือนกราฟความสูญเสีย) เพื่อให้เห็นชัดว่าเป็นข้อมูลที่ต้องตรวจสอบ —
  ทั้ง `funnelByStep`/`byVariety`/`funnelCoverageNote`/`varietyDataIssues` คำนวณจากไฟล์ต้นทาง
  `Bamboo_tissue_culture_reports.xlsx` (แท็บ Transfer/Rooting/การเพาะเลี้ยงเริ่มต้น/Bamboo Varity) ตรงๆ
  ไม่ใช่ประมาณการ — ถ้าข้อมูลอัปเดต ต้องคำนวณ distinct-lot-per-stage/per-variety ใหม่จากไฟล์จริงเสมอ
  (นับ `Preparation ID (PK)` แบบ distinct ไม่ใช่นับแถว เพราะ 1 ล็อตมีได้หลายแถว/รอบ)
  — **แต่ละ entry ของ `funnelByStep` แยก R&D/Production แล้วด้วย field `split`/`rnd`/`production`**:
  `split: true` (ขั้นที่ 2–10B) แปลว่าไฟล์ต้นทางมีคอลัมน์ `Production_R&D` กำกับแถวนั้นจริง จึงนับ distinct
  lot แยกฝั่งได้ (`rnd`/`production` เป็นจำนวนล็อต ไม่ใช่จำนวนแถว — คนละตัวกับ `rooting.byDept` เดิมที่นับ
  แถวส่งมอบ) — `split: false` (ขั้นที่ 1 และ 11–16) แปลว่าไฟล์ต้นทางไม่มีคอลัมน์นี้เลยสำหรับขั้นนั้น (ขั้นที่ 1
  มาจากชีท "การเพาะเลี้ยงเริ่มต้น" ซึ่งเกิดขึ้นก่อนจุดที่งานแยกสาย R&D/Production) ต้องเรนเดอร์เป็นแท่งเดียว
  ระบุ "รวม R&D+Production" ห้ามตีความว่าเป็น 0 ในฝั่งใดฝั่งหนึ่ง — ขั้นที่ 10B มี field เสริม `overlap`
  (=3) เพราะมี 3 ล็อตที่ขึ้นบัญชีเร่งรากซ้ำทั้งสองฝั่ง (`rnd`+`production` ของขั้นนี้บวกกันจึงมากกว่า `lots`
  ที่นับแบบ distinct รวม) — `funnelDeptNote` อธิบาย caveat ทั้งสองข้อนี้ไว้ให้แสดงต่อท้าย `funnelCoverageNote`
  เสมอ — ฝั่ง UI: แท่งของ step ที่ `split:true` ใช้ `.funnel-bar-split` (flex container) มี 2 span ลูก
  `.funnel-seg-rd`/`.funnel-seg-prod` (สี `--rd`/`--prod` เดียวกับ legend/timeline chart ด้านบนของหน้า)
  ความกว้างรวมของแท่งยังคง scale ตาม `lots`/ยอดสูงสุดเหมือนเดิม แต่ *สัดส่วนภายในแท่ง* คือ rnd:production
  ไม่ใช่ scale จากยอดรวมทั้งกระบวนการ — มี `.chart-legend` (คู่ `.legend-swatch.sw-rd`/`.sw-prod`) แปะไว้
  เหนือกราฟนี้เสมอเพื่อไม่ให้เข้าใจสีผิด
  — **`byVariety` แต่ละ entry เพิ่ม `diedLots`/`lossPct`/`pendingLots` (ไม่บังคับ) แล้ว** เป็นเปอร์เซ็นต์
  ล็อตที่ "เสีย" ต่อสายพันธุ์ ใช้แสดงในกราฟใหม่ "อัตราล็อตเสียหายตามสายพันธุ์" (`#actual-variety-loss`)
  — นิยาม "เสีย" มาจากคอลัมน์ `Status` ของชีท "การเพาะเลี้ยงเริ่มต้น" (ชีทเดียวกับที่ใช้นับ `byVariety.lots`
  จึง coverage 100% เท่ากัน) ล็อตที่ `Status` สุดท้ายเป็น **"All Died"** ถือว่าเสีย ไม่ว่าจะตายตั้งแต่แถวแรกหรือ
  ตายทีหลัง (ห้ามใช้ `Survivals (Bot.)`/`Survivals (Seed/Brance)` ของแถวเดียวมาเดาแทน เพราะพบล็อตที่แถว
  initial survive แต่ Status สุดท้ายเป็น All Died — คือรอดตอนแรกแล้วตายทีหลัง ไม่ใช่ contamination ตั้งแต่ต้น)
  — ล็อตที่ `Status` เป็น `null` ล้วน (ยังไม่มีการบันทึกผลใดๆ เลย) นับเป็น `pendingLots` แยกจาก died/alive
  ไม่ปัดเข้าฝั่งไหนทั้งคู่ (มี 1 ล็อตแบบนี้ในข้อมูลปัจจุบัน อยู่ใน DS62-TH-B) — กราฟแสดง label เป็น "X.X%
  (died/total ล็อต)" ความกว้างแท่งคือค่า `lossPct` ตรงๆ (0–100%) **ไม่ scale เทียบกับสายพันธุ์อื่น** ต่างจาก
  กราฟ "ล็อตแยกตามสายพันธุ์" ด้านบนที่ scale ตามยอดสูงสุด — `varietyLossNote` เตือนไว้ว่าสายพันธุ์ที่มีล็อต
  น้อย (1–2 ล็อต) เปอร์เซ็นต์จะกระโดดเป็น 0%/100% ได้ง่าย อ่านเป็นแนวโน้มไม่ได้ — ถ้าข้อมูลอัปเดต ต้องนับ
  `Status === 'All Died'` ต่อ distinct lot ใหม่จากไฟล์จริงเสมอ (1 ล็อตมีได้หลายแถว แต่ทุกแถวของล็อตเดียวกัน
  มี `Status` ค่าเดียวกันเสมอในข้อมูลปัจจุบัน — ถ้าพบล็อตที่มี `Status` ต่างกันในหลายแถว ต้องตัดสินใจใหม่ว่าจะถือ
  ค่าไหนเป็นตัวแทน ยังไม่มี tie-break rule สำหรับกรณีนั้น)
