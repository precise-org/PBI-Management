# ProcessCap — PSL Bamboo Industry

เว็บ static (HTML/CSS/JS ล้วน ไม่มี build step) เผยแพร่ผ่าน **Codeberg Pages** จาก branch `pages` (root)
ของ repo `ChadaF/ProcessCap` → https://chadaf.codeberg.page/ProcessCap/

(เดิมอยู่ที่ GitHub Pages — ย้ายออกเมื่อ 2026-09-16 ดูหัวข้อ "การ deploy" ด้านล่าง)

## โครงสร้าง

- `index.html` — Portal หน้าหลัก รวม 4 สายธุรกิจ
- `style.css` — stylesheet เดียวของทั้งเว็บ (ทุกหน้าใช้ร่วมกัน)
- `BU103/`, `BU104/` — หน้า "เร็วๆ นี้" ยังไม่มี Process
- `BU101/` — Pulp & Packaging: ยังไม่มี Process จริง (โครงผัง swimlane เตรียมไว้ล่วงหน้ารอข้อมูล) แต่มี
  **ผัง Organization เต็มรูปแบบแล้ว** (ข้อมูลอยู่ใน Supabase — ดูหัวข้อ "ฐานข้อมูล (Supabase)" ด้านล่าง) —
  ใช้ `org-chart.js` ตัวเดียวกับ BU102 ทุกประการ พิสูจน์ว่า org-chart.js เป็น engine กลางที่ BU-agnostic
  จริงตามที่ตั้งใจออกแบบไว้ (แค่มี `#org-tree`/`#org-toolbar` + แถว `bu = 'BU101'` ใน Supabase ก็ใช้งานได้
  ทันที ไม่ต้องแก้ตัว engine เลย)
- `BU102/` — Micropropagation เต็มรูปแบบ: `index.html`, `stage-details.js`, `overrides.js`, `actuals.js`
  (ผัง Organization — ดูหัวข้อด้านล่าง)
- `flow-engine.js` (root) — เอนจินกลางที่ทุก BU ใช้ร่วมกัน (เดิมชื่อ `BU102/app.js`)
- `org-chart.js` (root) — เอนจินผัง Organization กลาง (แยกจาก flow-engine.js แต่ reuse
  `pslIsEditor()`/`pslAuthReady`/`pslOpenInlineEditor` จากมัน — ต้องโหลดหลัง flow-engine.js เสมอ)
- `supabase-client.js` (root) — สร้าง Supabase client + ระบบล็อกอินรายคน (ดูหัวข้อ "ฐานข้อมูล
  (Supabase)" ด้านล่าง) ต้องโหลด**ก่อน** flow-engine.js/org-chart.js เสมอ (แทนที่ตำแหน่งเดิมของ
  `vault.js` ที่ถูกลบออกจาก repo แล้ว)
- `supabase/` (root) — ไฟล์ SQL/Edge Function ที่รันครั้งเดียวตอนตั้ง Supabase project (ไม่ได้ถูกเสิร์ฟ
  เป็นส่วนหนึ่งของเว็บ เก็บไว้ใน repo เพื่อ reproducibility): `migrations/0001_org_chart.sql` (schema +
  RLS), `seed/org_chart_seed.sql` (ย้ายข้อมูลเดิมจาก org-data.js/org-overrides.js ครั้งเดียว),
  `functions/git-write/index.ts` (Edge Function ที่ยังคุม token เขียน Codeberg สำหรับผัง Process)

## ขั้นตอนการทำงาน (สำคัญ)

หลังแก้เสร็จทุกครั้ง ให้ทำตามลำดับนี้ **ห้ามข้าม**:

1. ตรวจด้วย Playwright/Chromium ก่อน (`/opt/pw-browsers/chromium`,
   รันด้วย `NODE_PATH=/opt/node22/lib/node_modules node <script>.js`)
2. **Publish หน้าที่แก้เป็น Artifact ให้ผู้ใช้ดู** — ส่ง `BU102/index.html`
   พร้อม supporting files (`style.css`, `flow-engine.js`, `org-chart.js`, `supabase-client.js`,
   `stage-details.js`, `flow-data.js`, `overrides.js`, `actuals.js`) ผ่าน `files` —
   path ที่อ้างในหน้าเป็น `../flow-engine.js` / `../org-chart.js` / `../supabase-client.js` /
   `../style.css` ต้องตัด `../` ออกก่อน publish (ทำสำเนาแล้ว sed แทนที่ path) เพราะ Artifact publish
   ทุกไฟล์แบบ flat — **หน้า preview จะล็อกอินไม่ได้จริงถ้ายังไม่ได้ใส่ URL/anon key จริงใน
   `supabase-client.js`** (ดูหัวข้อ "ฐานข้อมูล (Supabase)") ทดสอบ UI ที่ไม่ต้องล็อกอินได้ตามปกติ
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
- **ทุกการเขียนไฟล์กลับขึ้น repo ไปผ่าน `window.pslGitApi(path, content, message)` ที่เดียวเท่านั้น**
  (นิยามใน `supabase-client.js`, ย้ายมาจาก `flow-engine.js` เดิมตอนย้ายไป Supabase — ดูหัวข้อ
  "ฐานข้อมูล (Supabase)") — **สัญญาณ (signature) เปลี่ยนไปจากเดิม**: ไม่มีพารามิเตอร์ `token` อีกต่อไป
  (ไม่มี git token อยู่ในเบราว์เซอร์เลยตั้งแต่ย้ายมาใช้ Supabase Edge Function) และไม่ต้องทำ
  GET-sha-then-PUT/POST เองฝั่ง client อีกแล้ว (Edge Function จัดการให้หมด) — เหลือแค่ Process flow's
  `<BU>/overrides.js` กับ backup-restore ที่ยังเรียกใช้ (Org Chart เขียนตรงเข้า Supabase table ไม่ผ่าน
  git แล้ว) **ห้ามเขียน `fetch()` ไปหา API ของ git host ตรงๆ ที่อื่นเด็ดขาด**
- `<BU>/overrides.js` คือสิ่งที่ปุ่ม "บันทึกขึ้นเว็บ" เขียนทับ —
  โหลดด้วย `document.write` แบบใส่ query string กันแคชเสมอ (`?v=` + timestamp) ห้ามเปลี่ยนกลับเป็น
  `<script src="overrides.js">` ตรงๆ เพราะ Pages (ทั้ง GitHub และ Codeberg) ตั้ง `Cache-Control`
  แบบมี max-age ให้ static asset — ถ้าไม่กันแคช หน้าที่เคยโหลดมาก่อนจะเห็นของเก่าแม้ reload แล้ว
- flow-engine.js มี watcher (`pslCheckLiveOverrides`) poll `overrides.js` ทุก 30 วิ (เฉพาะตอน tab
  visible) เทียบเนื้อหากับ baseline ตอนโหลด ถ้าต่างและผู้ใช้ไม่ได้กำลังแก้อะไรอยู่ (ไม่มี dialog/edit-mode
  เปิดค้าง) จะ auto-reload ให้เอง ถ้ากำลังแก้อยู่จะขึ้น banner ให้กดโหลดเองแทน — ฝั่งที่กด "บันทึกขึ้นเว็บ"
  เองจะเรียก `pslMarkOverridesFresh()` ตั้ง baseline ใหม่ทันทีเพื่อไม่ auto-reload ตัวเอง
- ปุ่มแก้ไขทั้งหมด (เคบับเมนู, แก้ไขผัง, บันทึกขึ้นเว็บ, ลากกล่องย้ายเลน) ถูกกันไว้หลัง
  `window.pslIsEditor()` — ต้อง "เข้าสู่ระบบเพื่อแก้ไข" ด้วยบัญชี Supabase ก่อน องค์ประกอบใหม่ที่ต้องมี
  `data-editor-only` ให้ถูกซ่อน/แสดงถูกต้อง ต้องเรียก `applyEditorState()`-compatible sweep เอง
  หรือติด attribute แล้วปล่อยให้ sweep จัดการ — ส่วน **"+เพิ่มกล่อง Process" และ "+เพิ่ม Section"
  ต้องกด "แก้ไขผัง" (เปิด `#flow-grid[data-editing]`) ก่อนด้วย ไม่ใช่แค่ล็อกอิน** เหมือนปุ่มแก้ไข/ลบ Role
  ที่มีอยู่เดิม — ซิงก์สถานะซ่อน/แสดงของปุ่มทั้งสองผ่าน `window.pslSyncEditToolbar()` (เรียกจากทั้ง
  `applyEditorState()` และปุ่ม `#edit-flow-btn`) อย่า toggle `.hidden` ตรงๆ ที่อื่น — **`pslIsEditor()`
  ตอนนี้ resolve แบบ async ตอนโหลดหน้า** (เดิมเป็น memory-only เลย sync เสมอ) ดูหัวข้อ "ฐานข้อมูล
  (Supabase)" เรื่อง `pslAuthReady`/`pslOnAuthChange` ก่อนเขียนโค้ดใหม่ที่เช็คสิทธิ์ตอน init
- **ฐานข้อมูล (Supabase) + ระบบล็อกอินรายคน — แทนที่ `vault.js`/รหัสผ่านเดียวใช้ร่วมกันทั้งเว็บทั้งหมด
  แล้ว:** ผู้ใช้ขอย้าย 2 อย่างพร้อมกัน (1) ข้อมูลผัง Organization ไปเก็บใน Postgres จริง (Supabase) แทน
  `<BU>/org-data.js`/`org-overrides.js` ที่ลบออกจาก repo แล้ว เพื่อรองรับข้อมูลจริงที่ใหญ่ขึ้นและแก้ไข
  พร้อมกันหลายคนได้อย่างปลอดภัย (2) เปลี่ยนจากรหัสผ่านเดียวเป็นระบบบัญชีผู้ใช้รายคน (Supabase Auth)
  ครอบคลุมทั้งเว็บ (ทั้งผัง Process และผัง Organization) แบ่งสิทธิ์ Admin/Editor
  — **`supabase-client.js` (root, โหลดก่อน flow-engine.js/org-chart.js เสมอ แทนตำแหน่งเดิมของ
  vault.js):** สร้าง `window.sb` (Supabase client) มี placeholder 2 ตัวที่ต้องแทนที่ด้วยค่าจริงจาก
  Supabase project ก่อนใช้งานได้จริง — `SUPABASE_URL`/`SUPABASE_ANON_KEY` — **ทั้งสองปลอดภัยที่จะฝังใน
  โค้ดฝั่งเว็บสาธารณะ** (Row Level Security คือตัวกันสิทธิ์จริง ไม่ใช่การปิดบัง key พวกนี้ เหมือนโมเดล
  public client config ของ Firebase) เปิดเผยฟังก์ชันชุดใหม่แทนของเดิมทั้งหมด:
  - `window.pslIsEditor()`/`window.pslIsAdmin()` — เช็ค role ที่ cache ไว้ (`'admin'`/`'editor'`/`null`)
    ไม่ใช่ token อีกต่อไป — **resolve แบบ async** (ต้องเช็ค session ที่ persist ไว้ก่อน ไม่เหมือน
    `unlockedToken` เดิมที่ sync เสมอเพราะเก็บแค่ในหน่วยความจำ) ทุกจุดที่ render UI โดยอิง
    `pslIsEditor()` ตอน init ต้อง treat "ยังไม่ resolve" เป็น "ไม่ใช่ editor" (ปลอดภัยไว้ก่อน) แล้วรอ
    `window.pslAuthReady` (Promise, resolve ครั้งแรกที่เช็ค session เสร็จ) หรือ hook
    `window.pslOnAuthChange` (เรียกทุกครั้งที่ auth state เปลี่ยน รวมครั้งแรกตอนโหลดหน้า) เพื่อ re-render
    ใหม่ — flow-engine.js ทำแบบนี้อยู่แล้ว (`applyEditorState(false)` ก่อน แล้ว re-sync ใน
    `pslOnAuthChange`), org-chart.js รอทั้ง `pslAuthReady` และข้อมูลจาก Supabase พร้อมกันด้วย
    `Promise.all` ก่อน render ครั้งแรกครั้งเดียว (ไม่ flash UI ผิดสิทธิ์)
  - `window.pslLogin(email, password)`/`window.pslLogout()` — เรียก Supabase Auth ตรงๆ
    (`signInWithPassword`/`signOut`) **ไม่มีหน้าสมัครสมาชิกในเว็บเลย** — บัญชีสร้างโดย admin ผ่าน
    Supabase Dashboard เท่านั้น (ปิด public sign-up ไว้ที่ฝั่ง Supabase ด้วย) ล็อกอินสำเร็จไม่ได้แปลว่า
    แก้ไขได้ทันที — บัญชีใหม่ role เป็น `null` เสมอ (fail-closed) จนกว่า admin จะไปตั้งใน Table Editor
  - `window.pslGitApi(path, content, message)` — ดูหัวข้อ `pslGitApi` ด้านบน (ย้ายมาจาก flow-engine.js)
  - `window.pslCurrentUserEmail()` — ใช้โชว์ในปุ่ม auth-btn ตอน login แล้ว (`"name@co.com · ออกจากระบบ"`)
  — **`supabase/` (root, ไม่ได้เสิร์ฟเป็นส่วนหนึ่งของเว็บ แค่เก็บไว้ใน repo):**
  - `migrations/0001_org_chart.sql` — รันครั้งเดียวใน Supabase SQL Editor ตอนตั้ง project ใหม่ สร้าง
    ตาราง `profiles` (user_id, role — เช็ค constraint `admin`/`editor`, default `null`) พร้อม trigger
    `handle_new_user()` ที่สร้างแถว `profiles` อัตโนมัติทุกครั้งที่มีบัญชีใหม่ **role เริ่มต้นเป็น `null`
    เสมอ (fail-closed) ไม่ใช่ `editor`** — เจตนา: บัญชีสมัคร/ถูกสร้างใหม่ต้องรอ admin ไปตั้งสิทธิ์เองก่อน
    ถึงจะทำอะไรได้ **ไม่มี insert/update/delete policy บน `profiles` ให้ authenticated เลยสักอัน** —
    เปลี่ยน role ทำได้ทางเดียวคือผ่าน Supabase Dashboard (service role, ข้าม RLS) กัน editor ยกระดับ
    สิทธิ์ตัวเองโดยเด็ดขาดตั้งแต่ระดับโครงสร้าง ไม่ใช่แค่เช็คโค้ด — และสร้างตาราง `org_levels`/`org_nodes`
    (คีย์ผสม `(bu, id)` เพราะ id อย่าง `'lvl-top'`/`'org-rd'` ไม่ unique ข้าม BU) กับฟังก์ชัน
    `publish_org_chart(p_bu, p_levels, p_nodes)` (`security invoker` โดยตั้งใจ — DELETE/INSERT ข้างใน
    รันด้วยสิทธิ์ผู้เรียกเอง จึงโดน RLS ของ `org_levels_write`/`org_nodes_write` บังคับให้อัตโนมัติ ไม่ต้อง
    เช็ค role ซ้ำในฟังก์ชันเอง)
  - `seed/org_chart_seed.sql` — ย้ายข้อมูลเดิมจาก `org-data.js`(BU101, seed เปล่า)/`org-overrides.js`
    (BU102, ของจริงที่เคย publish ไว้) เข้า Supabase ครั้งเดียวตอน migrate — คัดลอกมาจากเนื้อหาไฟล์จริง
    ตอน migrate เป๊ะ ไม่ใช่ข้อมูลสมมติ
  - `functions/git-write/index.ts` — Supabase Edge Function (Deno) ถือ Codeberg PAT ตัวเดียวเป็น
    secret ฝั่ง server เท่านั้น (`CODEBERG_PAT`, ไม่เคยหลุดมาเบราว์เซอร์อีกเลยนับจากนี้ — ต่างจาก
    `vault.js` เดิมที่ถอดรหัสได้จากฝั่ง client) — **เหตุผลที่ยังต้องมี Edge Function ทั้งที่ Org Chart
    ย้ายไป Supabase แล้ว:** ผัง Process (`<BU>/overrides.js`) ยังคงเก็บผ่าน git เหมือนเดิมโดยตั้งใจ
    (ไม่ได้อยู่ใน scope ของการย้ายรอบนี้) แต่ต้องมีทางเขียน Codeberg ได้ต่อไปแม้ไม่มี token ฝั่ง client
    แล้ว — ฟังก์ชันนี้ตรวจ JWT ของ session ผู้เรียก (`supabase.auth.getUser`) เช็ค role ใน `profiles`
    ผ่าน service-role client แยกต่างหาก (`SB_SERVICE_ROLE_KEY`, secret อีกตัว) **fail closed ถ้า role
    เป็น null/ไม่มีแถวเลย** แล้วเช็ค `path` กับ allowlist regex `^(BU101|BU102)\/overrides\.js$` **ก่อน**
    แตะ git ทุกครั้ง (จุดสำคัญที่สุดที่พลาดไม่ได้ — ไม่งั้น editor JWT ใดๆ จะเขียนไฟล์อะไรก็ได้ในทั้ง repo
    ผ่านฟังก์ชันนี้) จากนั้นทำ GET-sha-then-PUT/POST กับ Forgejo contents API เองฝั่ง server (ย้ายตรรกะ
    เดิมของ `pslGitApi`/publish flow จาก client มาไว้ที่นี่ทั้งดุ้น) — deploy ด้วย
    `supabase functions deploy git-write` ตั้ง secret ด้วย `supabase secrets set CODEBERG_PAT=...
    SB_SERVICE_ROLE_KEY=...` (ไม่เคยผ่านมือ Claude หรือเข้า repo เด็ดขาด)
  - **สิ่งที่ผู้ใช้ต้องทำเองครั้งเดียว (Claude ทำแทนไม่ได้ ไม่มีบัญชี Supabase):** สร้าง Supabase project
    → รัน migration แล้ว seed SQL ใน SQL Editor → deploy Edge Function + ตั้ง secret 2 ตัว → ปิด
    "Allow public sign-ups" ใน Authentication → Settings → สร้างบัญชีทีมใน Authentication → Users
    ทีละคน แล้วตั้ง `role` ในตาราง `profiles` (Table Editor) ให้แต่ละคน → ส่ง Project URL + anon key
    กลับมาใส่ใน `supabase-client.js`
- **App shell (Header + Sidebar):** BU101/BU102 ใช้ `.app-shell` > `.app-header` (sticky, โลโก้ +
  auth-btn) + `.app-body` > `.app-sidebar` (เมนู Process/Report/…, sync active state ผ่าน `showView()`)
  + `<main class="app-main">` — BU103/BU104/Portal ยังใช้ `.view-nav` แบบเดิม อย่าย้ายมาใช้ app-shell
  โดยไม่จำเป็น (หน้าที่ยังไม่มี Process/Report จริงไม่ต้องมี sidebar)
  — **`showView()` ไม่มี persistence เลย (ไม่มี localStorage/hash ผูกกับ view ที่เปิดอยู่)** เปิดหน้าเว็บ/
  Refresh จะเห็น view ไหนก็คือ view ที่ไม่มี `hidden` attribute ใน static HTML เท่านั้น (ล้วนๆ ไม่มี JS
  ตัดสินใจตอน init) — **ลำดับปุ่มในเมนู sidebar ต้องตรงกับ view ที่เปิดโดย default เสมอ (ปุ่มแรกในเมนู =
  view ที่ไม่มี `hidden` ตั้งแต่ต้น พร้อม `is-active`)** ไม่งั้นผู้ใช้จะสับสนว่า "เปิดมาทำไมไม่ตรงกับเมนูแรก" —
  **ปัจจุบัน (ตามคำขอผู้ใช้) default view ของทั้ง BU101/BU102 คือ "ผัง Organization"** (`#org-view` ไม่มี
  `hidden`, ปุ่ม `data-view="org"` อยู่อันดับแรกพร้อม `is-active`, ส่วน `#process-view` มี `hidden` และ
  ปุ่มของมันอยู่อันดับสอง) — ก่อนหน้านี้เคยลองสลับให้ "ผังกระบวนการ" เป็น default แทน (ตอนนั้นเมนูสลับลำดับ
  ผิดจากที่ default แสดงจริง) แต่ผู้ใช้ยืนยันกลับมาว่าต้องการให้ผัง Organization ขึ้นก่อนเสมอ — ถ้าจะเพิ่ม
  view ใหม่ในอนาคต (ให้ BU ไหนก็ตาม) ต้องตรวจสอบจุดนี้ทุกครั้ง: ปุ่มใหม่ใส่ตำแหน่งไหนในเมนูก็ได้ ยกเว้น
  ตำแหน่งแรก เว้นแต่ตั้งใจเปลี่ยน default view จริงๆ (คือลบ `hidden` ออกจาก view ใหม่แล้วใส่ให้ view เดิม
  แทน พร้อมย้าย `is-active` ตาม) — ยืนยันด้วย Playwright แล้วว่า reload/navigate-then-reload กลับไปที่
  `org-view` เสมอทั้ง 2 BU — **สลับ default view ไปมาแบบนี้กระทบ connector ของผัง Process ด้วย**
  (`window.pslRedrawConnectors` ใน flow-engine.js คำนวณตำแหน่งเส้นจาก `getBoundingClientRect()` ตอน
  `load`/`resize`/`setTimeout(300)` เท่านั้น — ถ้า `#process-view` ซ่อนอยู่ตอนนั้นจะได้ rect ขนาด 0 ค้างไว้)
  แก้โดยเพิ่ม `if (view === 'process' && window.pslRedrawConnectors)
  requestAnimationFrame(window.pslRedrawConnectors);` ต่อท้าย `showView()` คู่กับที่มีอยู่แล้วฝั่ง
  `view === 'org'` (`window.pslOrg.redraw`) — ทุกครั้งที่สลับ default view ระหว่าง org/process ในอนาคต
  ต้องเช็คว่า hook คู่นี้ยังอยู่ครบทั้งสองฝั่งเสมอ ไม่งั้นผังฝั่งที่ไม่ใช่ default จะเห็นเส้น/กล่องเพี้ยนตอน
  สลับแท็บเข้าไปครั้งแรกหลังโหลดหน้า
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
  — **ต้อง re-sync ตอน `document.fonts.ready` resolve ด้วย ไม่ใช่แค่ตอน `load`/`resize`** เพราะฟอนต์
  Kanit/Sarabun โหลดจาก Google Fonts แบบ async — ถ้าโหลดเสร็จ**หลัง**จาก `sync()` รอบแรก (ที่วัดตอนยังใช้
  fallback font อยู่) ข้อความใน header (โลโก้/breadcrumb) อาจ wrap ต่างไปจากเดิม ทำให้ความสูงจริงเปลี่ยน
  โดยไม่มี `load`/`resize` event ไหนมา trigger sync ใหม่ให้เลย — ตัวแปรจะค้างค่าเก่าไปจนกว่าผู้ใช้จะบังเอิญ
  resize หน้าต่างเอง — ทุกอย่างที่ sticky อ้างอิงตัวแปรนี้ (`.app-sidebar`/`.focus-bar`/
  **`.org-level-tab` ของผัง Organization**) จะเลื่อนตำแหน่งผิดไปจนถึงขั้นไปซ้อนทับ/โดนบังใต้ตัว header จริง
  (สูงกว่าที่วัดไว้) ได้ — นี่คือสาเหตุที่ผู้ใช้เจอปัญหา "ชื่อ [เลเวล] มันถูกทับ" ทั้งที่โค้ดคำนวณตำแหน่งถูกต้อง
  ทุกจุดเวลาที่ทดสอบแบบ block ฟอนต์ (Playwright ทดสอบทุกรอบก่อนหน้านี้ตั้งใจ block
  `fonts.googleapis.com`/`fonts.gstatic.com` เพื่อความเร็ว จึงไม่เคยเจอ race condition นี้เลยตอน dev) —
  แก้แล้วด้วย `if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);` ต่อท้าย
  IIFE เดิมใน flow-engine.js — **org-chart.js เองก็มีปัญหาเดียวกันซ้ำอีกชั้น** (กล่อง `.org-node-title`
  ก็ใช้ Kanit เหมือนกัน ความสูงกล่องเปลี่ยนได้จาก text wrap พอฟอนต์โหลดเสร็จ ทำให้ตำแหน่งกล่อง/เส้นเชื่อม/
  level-band ที่คำนวณไว้ก่อนหน้าเพี้ยนไปด้วย) จึงเพิ่ม `document.fonts.ready.then(function(){
  drawConnectors(); drawLevelGuides(); })` แยกอีกจุดหนึ่งใน org-chart.js ด้วย (คู่กับ resize listener
  เดิม) — **ทดสอบ feature ใหม่ๆ ที่พึ่งความสูง/ตำแหน่งขององค์ประกอบที่มีข้อความ Kanit/Sarabun ในอนาคต
  ควรลองรันโดยไม่ block ฟอนต์บ้างสักรอบ** (อย่างน้อยเช็คว่า `document.fonts.ready` resolve แล้วค่อย
  screenshot) เพราะ sandbox นี้อาจ resolve fonts.ready เร็วผิดปกติ (โหลด Google Fonts จริงไม่ได้ใน
  environment ทดสอบ จึง fallback ทันทีโดยไม่มี delay ให้เห็น race condition ชัดเจนเหมือนเบราว์เซอร์จริง)
- **ผัง Organization (`org-chart.js`, ข้อมูลอยู่ใน Supabase — ตาราง `org_levels`/`org_nodes`, ดูหัวข้อ
  "ฐานข้อมูล (Supabase)" สำหรับ schema/RLS เต็มๆ):** ใช้ร่วมกัน 2 BU แล้ว (BU102 เดิม + BU101) ผ่าน
  engine ตัวเดียวกันทุกไบต์ (`org-chart.js` root ไม่แยกเวอร์ชันต่อ BU) — เพิ่มให้ BU ใหม่ทำแค่ 2 อย่าง
  แล้ว (เดิม 3 อย่างตอนยังใช้ไฟล์ JS): (1) insert แถว `org_levels`/`org_nodes` ของ BU นั้นใน Supabase
  (ดู `supabase/seed/org_chart_seed.sql` เป็นตัวอย่าง) (2) เติม `#org-view` markup + `data-view="org"`
  ปุ่มใน sidebar + `#org-node-dialog` markup ใน `index.html` ของ BU นั้น (script tag ของ
  `supabase-client.js`/`org-chart.js` มีอยู่แล้วถ้า BU นั้นใช้ `flow-engine.js` อยู่ก่อนแล้ว) — ไม่ต้อง
  แก้ `org-chart.js` เองแม้แต่บรรทัดเดียว เพราะออกแบบให้ BU-agnostic มาตั้งแต่แรก (no-op เองถ้าหน้าไม่มี
  `#org-tree`/`#org-toolbar`) อ่านข้อมูลผ่าน `.eq('bu', FLOW.bu)` เสมอ — BU101 ยังไม่มี Process จริงจึง
  seed แค่ root ("กรรมการผู้จัดการ") + 2 แผนก (R&D/Production) ไว้ก่อน — **`publish_org_chart` RPC
  เขียนทับทั้งก้อนของ BU นั้น (DELETE แล้ว INSERT ใหม่ทั้งหมด) ไม่ใช่ diff** เหมือนที่ `org-overrides.js`
  เคยทำตอนยังเป็นไฟล์ JS จึงไม่ต้องมี replay-order เหมือนผัง Process โครงสร้างข้อมูล (rows ในตาราง
  แมปตรงกับ shape นี้ทุกประการ ต่างแค่ `levelId`→`level_id`/`parentId`→`parent_id` เป็น snake_case
  ในชั้น DB): `{levels:[{id,label}], nodes:[{id,levelId,parentId,title,owner,detail,order,stages}]}`
  — `parentId` ชี้ไปยัง node ใน `levels[i-1]` เสมอ (หรือ `null` สำหรับ node ใน `levels[0]`)
  — **`levels[0]` (แถวบนสุด, "Top Management") พิเศษ:** มีกล่องได้แค่ 1 กล่องเท่านั้น แก้ไขได้แต่เพิ่ม/ลบ
  กล่องไม่ได้ (ปุ่ม "+ เพิ่มกล่อง" ไม่โชว์ใน level-head ของแถวนี้ และปุ่ม "ลบกล่องนี้" ใน dialog ก็ถูกซ่อนถ้า
  เป็นกล่องใน levels[0]) — ระดับอื่นเพิ่ม/ลบ/แก้ไขกล่องได้เต็มที่ ลบกล่องที่ยังมีลูก (node ใน level ถัดไปที่
  `parentId` ชี้มา) ไม่ได้ต้องย้าย/ลบลูกก่อนเสมอ — invariant นี้ทำให้ "ลบ level ที่ไม่มีกล่องเลย" ปลอดภัย
  เสมอ (level ที่มีกล่อง 0 ตัว รับประกันว่า level ถัดไปก็มีกล่อง 0 ตัวเช่นกัน ไม่มี parentId ค้าง)
  — **แถวระดับตอนนี้ตรึงไว้แค่ 3 ระดับเท่านั้น (Top Management/ฝ่าย-แผนก/ทีม-บุคคล) แก้ได้แค่ "แก้ชื่อ"
  อย่างเดียว ไม่มีปุ่มเพิ่ม/ลบระดับให้แล้ว** (`window.pslOrg.addLevel()`/`removeLevel()` ถูกลบออกทั้งฟังก์ชัน
  ไม่ใช่แค่ซ่อนปุ่ม — รวมทั้งปุ่ม "+ เพิ่มระดับ" เดิมที่เคยอยู่ใน toolbar หลัก (`org-add-level-btn`) กับปุ่ม
  "+ เพิ่มระดับใหม่" ท้าย level-manager strip ก็ตัดออกทั้งคู่ เดิมมีซ้อนกันอยู่ 2 ปุ่มทำหน้าที่เดียวกัน) — ผู้ใช้
  ระบุชัดว่า "เอาแค่ 3 Levels พอ" จึงล็อกจำนวนระดับไว้ตายตัว ถ้าต้องเพิ่มระดับในอนาคตต้องคุยกับผู้ใช้ก่อนว่า
  จะกลับมาเปิดฟีเจอร์นี้หรือทำเป็นกรณีพิเศษ — ระดับที่ 4 เดิม ("ระดับใหม่", `lvl-558o3e`) ที่เคยถูกสร้างไว้ตอน
  ฟีเจอร์นี้ยังเปิดอยู่ (ไม่มีกล่องอยู่เลยสักกล่อง) ถูกลบออกจาก `BU102/org-overrides.js` ไปแล้วด้วยในรอบนี้
  (ปลอดภัยเพราะไม่มี node ไหนอ้างอิง levelId นี้เลย) — ปุ่ม "+ เพิ่มกล่อง" ต่อระดับใน level-manager strip
  ยังอยู่ตามเดิม (เพิ่ม node ไม่ใช่เพิ่ม level คนละเรื่องกัน) — **ย้ายกล่องข้าม parent** ทำผ่าน dropdown
  "สังกัดใต้" ใน edit dialog (เลือกได้เฉพาะ node ใน level ก่อนหน้าเท่านั้น ตรงตามที่โจทย์ต้องการ "ปรับกล่องที่
  อยู่ under เลเวลบนได้")
  — **ผังเปลี่ยนจาก "แถวแนวนอนต่อเลเวล" มาเป็น tree แบบ compact org chart จริง (root อยู่บนสุด → ลูก
  ของ root กระจายเป็นแถวแนวนอน → จากนั้นลูกของกล่องอื่นๆ ทุกกล่องเรียงซ้อนเป็นคอลัมน์แนวตั้งลงมาใต้กล่องนั้น
  โดยตรง)** ตามภาพตัวอย่างที่ผู้ใช้ส่งมา (CEO → 4 Region เรียงแถว → แต่ละ Region มี dept ซ้อนกันเป็นคอลัมน์
  ใต้ตัวเอง) — เขียนด้วย recursive render: `branchHTML(node, canEdit)` render กล่อง + เรียกตัวเองซ้ำกับ
  `childrenOf(node.id)` ห่อด้วย `.org-branch-children` (flex column) เสมอ ยกเว้นลูกของ **root โดยเฉพาะ**
  (`childrenOf(root.id)`) ที่ห่อด้วย `.org-root-children` (flex row) แทน — เพราะ root มีกล่องเดียวเสมอ
  (`levels[0]` บังคับแค่ 1 กล่อง) การกระจายลูกของมันเป็นแถวคือจุดเดียวที่ผังกางออกเป็นแนวนอน ที่เหลือ
  ซ้อนกันลงมาตลอดสาย ไม่จำกัดความลึก (level 4+ ถ้ามีก็จะซ้อนต่อลงไปในคอลัมน์เดิมของกิ่งนั้นเรื่อยๆ)
  — **ผลคือกลับไปใช้ `order` แบบเดิมที่สุด (`samePlace()`: `levelId`+`parentId` ต้องตรงกันถึงจะสลับตำแหน่ง
  กันได้) ไม่ใช่ `sameLevel()`/level-wide อีกต่อไป** เพราะตอนนี้ผังจัดกลุ่มกล่องเป็นกิ่งแยกตาม parent โดย
  โครงสร้างเองอยู่แล้ว (ไม่ใช่แถวแบนที่ทุกกล่องแย่งพื้นที่แนวนอนเดียวกันเหมือนก่อนหน้านี้) กล่องที่ parent
  ต่างกันไม่มีทางอยู่คอลัมน์เดียวกันให้ต้องเทียบตำแหน่งข้ามกันอีกแล้ว **นี่คือทางออกที่ถูกต้องของปัญหาเส้นไขว้
  ที่ผู้ใช้แจ้งไว้ก่อนหน้านี้** ("เส้นเชื่อมโยงทับกัน") — ที่เคยลองมาก่อนหน้านี้ทั้งสองแนวทาง ((1) reorder ได้แค่
  ในกลุ่ม parent เดียวกันแต่ layout ยังเป็นแถวแบน ทำให้กล่องส่วนใหญ่ไม่มีพี่น้องให้สลับ (2) ผูก reorder เข้ากับ
  auto-reparent ข้ามกลุ่ม) ล้วนเป็นการแก้ปัญหาที่ปลายเหตุ (จัด position ของ layout ที่ผิดตั้งแต่ต้น) ไม่ใช่
  แก้ที่ต้นเหตุจริงๆ (layout ต้องกลุ่มตาม parent ให้ตรงกับ hierarchy จริงตั้งแต่แรก) — **ห้ามเปลี่ยนกลับไปใช้
  แถวแบนหรือ `sameLevel()` อีก** ถ้ามีปัญหาเรื่องตำแหน่ง/เส้นไขว้ในอนาคต ให้ตรวจสอบที่อัลกอริทึมวาด connector
  (`drawConnectors()`) หรือโครงสร้าง parent-child ของข้อมูลก่อน ไม่ใช่ไปคลายกติกา same-parent ของ order
  — **level management (แก้ชื่อ/ลบระดับ/+เพิ่มกล่อง) ย้ายจาก header ของแต่ละแถวเลเวล มาเป็น strip แยกต่างหาก
  ด้านบนผัง** (`levelManagerHTML()`, class `.org-level-manager` > `.org-level-manager-row` ต่อเลเวล)
  เพราะ tree แบบใหม่ไม่มี "1 เลเวล = 1 แถวแนวนอน" ให้แขวนปุ่มพวกนี้ไว้ที่เดียวอีกต่อไป (กล่องของเลเวลเดียวกัน
  กระจายอยู่คนละกิ่ง/คนละความสูงกันไปตามจริง) — strip นี้โชว์เฉพาะตอน `canEdit` เหมือนเดิม ปุ่มยังทำงานแบบ
  เดิมทุกอย่าง (`renameLevel`/`removeLevel`/`openAddDialog`) แค่หา `levelId` จาก
  `.closest('.org-level-manager-row')` แทน `.closest('.org-level')` เดิม
  — **connector เปลี่ยนจากเส้นโค้ง bezier 1 เส้นต่อคู่ parent-child มาเป็นเส้นฉาก (orthogonal/elbow)
  จัดกลุ่มต่อ parent ในคราวเดียว** (`drawConnectors()` วน `NODES` หา parent ที่มีลูก แล้ววาดทั้งกลุ่มพร้อมกัน
  ไม่ใช่วนทีละคู่แบบเดิม) แยกเป็น 2 สไตล์ตามทิศทางที่ layout จัดไว้: **(1) ลูกของ root** (กระจายแนวนอนใน
  `.org-root-children`) — เส้นจาก root ลงมา "bus" แนวนอนกลางๆ ระหว่างจุดกึ่งกลางบนของลูกซ้ายสุด-ขวาสุด แล้ว
  จึงหักลงไปหาขอบบนกึ่งกลางของลูกแต่ละกล่อง (แบบเดียวกับภาพตัวอย่าง CEO→Region) **(2) ลูกของกล่องอื่นๆ**
  (ซ้อนแนวตั้งใน `.org-branch-children`) — เส้นแนวตั้ง "trunk" ที่ตำแหน่ง x ชิดขอบซ้ายของกลุ่มลูก (ลบ 14px)
  ยาวจากกึ่งกลางแนวตั้งของลูกตัวแรกถึงลูกตัวสุดท้าย แตกแขนงแนวนอนสั้นๆ ("spur") เข้าขอบซ้ายของลูกแต่ละกล่อง —
  ทั้งสองสไตล์คำนวณจาก `getBoundingClientRect()` เหมือนเดิม (ผ่าน helper `cardRect(nodeId)` ที่ query
  เจาะจง `.org-node-card[data-node-id="..."]` เท่านั้น ไม่ใช่ `[data-node-id="..."]` เฉยๆ เพราะตอนนี้มี
  `.org-branch` ห่อกล่องอยู่ด้วย ถ้า query กว้างไปจะได้ bounding rect ของกิ่งทั้งกิ่งมาแทนที่จะเป็นแค่การ์ด) —
  แยกว่าเป็นกรณี (1) หรือ (2) จากการเช็คว่า parent คือ `rootNode()` หรือไม่เท่านั้น
  — **เส้น trunk แนวตั้ง (กรณี 2) ออกจาก "ข้าง" กล่องแม่ (left edge ที่ vertical center) ไม่ใช่ "ล่าง"
  (bottom-center) อีกต่อไป** (`pMidY`/`pLeftX` แทน `pby`/`pcx` เดิม) — สาเหตุ: การ์ดทุกใบกว้างเท่ากัน
  (220px คงที่) และ parent กับกล่องลูกตัวแรก center แนวนอนตรงกันเป๊ะ (`.org-branch{align-items:center}`)
  เส้นที่ลากตรงลงจาก bottom-center ของ parent จึงวิ่งซ้อนทับตำแหน่ง X เดียวกับกล่องลูกตัวแรกพอดี แล้วโดน
  กล่องลูกตัวแรก (z-index:1, พื้นทึบ) **บังเส้นไว้** จนกว่าจะเลี้ยวไปถึง trunk (ผู้ใช้แจ้งตรงๆ ว่า "เส้นที่ลาก
  จาก Level 2 โดนกล่องแรกของ Level 3 บัง") — ออกจากข้าง (`pLeftX`) แล้ววิ่งไป `trunkX` เลย ไม่มีช่วงไหนที่
  เส้นอยู่ในแนว X เดียวกับกล่องใดๆ เลยจึงไม่มีทางถูกบังอีก — trunk เอง (แนวตั้งจาก `pMidY` ถึง `lastCy`)
  ครอบคลุมทุก spur อัตโนมัติเพราะ `pMidY` (กึ่งกลาง parent) อยู่เหนือ `firstCy` (กึ่งกลางลูกตัวแรก) เสมอโดย
  โครงสร้าง (parent อยู่เหนือลูกเสมอ) — เอา `Math.min(pMidY, firstCy)` กันไว้เป็น safety guard เฉยๆ เผื่อ
  กรณีขอบๆ ที่ layout ผิดคาด ไม่ได้ตั้งใจให้เกิดขึ้นจริง
  — **ชื่อเลเวลอยู่ใน "gutter" ซ้ายมือของผัง เป็น sticky band ต่อเลเวล ไม่ใช่ tab strip รวมกันก้อนเดียว
  แบบที่เคยลองมาก่อน** (`#org-tree` เพิ่ม `padding-left:180px` เปิดพื้นที่ gutter ไว้ท้ายสุดของผัง เนื้อหา
  จริง (root card/root-children/branch) ไม่เคยล้ำเข้ามาในโซนนี้เลย) — **ประวัติ 2 รอบก่อนหน้านี้:** รอบแรก
  label ตรึงที่ Y ของตัวเอง (`position:absolute; top:startY`) แต่ไม่มีอะไรตรึงตอนเลื่อนจอ ผู้ใช้แจ้งว่า
  "หัวข้อของ Level หายไป" — รอบสองแก้ด้วย sticky tab strip ก้อนเดียวรวม 3 ชื่อไว้ที่ `left:0` แต่ tab strip
  นั้น**กว้างพอที่จะทับเส้น connector ของคอลัมน์แรก** (คอลัมน์ที่ชิดขอบซ้ายสุด อยู่ใกล้ตำแหน่ง `left:0`
  เดียวกับ tabs พอดี) ทำให้ผู้ใช้แจ้งรอบถัดมาว่า "เส้นเชื่อมต่อ Level มีไม่ครบ...คอลัมแรกเส้นหายไป" — ตรวจสอบ
  แล้วพบว่า**เส้นไม่ได้หายจริง ยังคำนวณ/วาดถูกต้องทุกจุด** (ยืนยันด้วยการเปลี่ยนสีเส้นเป็นแดงแล้วดู) แค่ถูก
  sticky tab strip ที่ลอยทับอยู่ด้านบน (z-index สูงกว่า) บังไว้พอดีตอนเลื่อนจอ — **ทางแก้ที่ถูกต้องคือกันพื้นที่
  gutter แยกต่างหากไม่ให้เนื้อหาจริงหรือ label ไปทับกันได้เลยโดยโครงสร้าง** ไม่ใช่ไปลดความกว้าง/ปรับ
  z-index ของ tabs แบบแก้ปลายเหตุ — `.org-level-band{position:absolute; left:0; width:150px;}` (เว้น
  buffer ~30px ก่อนถึง padding-left 180px ที่เนื้อหาจริงเริ่ม กันเผื่อเส้น trunk ที่ยื่นซ้าย 14px จากขอบกล่อง
  คอลัมน์แรกด้วย) หนึ่ง band ต่อเลเวล ครอบคลุม Y ตั้งแต่กล่องบนสุดของเลเวลนั้นไปจนถึงกล่องบนสุดของเลเวล
  ถัดไป (เลเวลสุดท้ายคลุมถึงขอบล่างสุดของผัง) — ข้างในแต่ละ band มี `.org-level-tab` เดี่ยว
  (`position:sticky; top:calc(var(--app-header-h,72px)+10px); z-index:5;`) **ผลคือ sticky ถูก "ผูก" กับ
  Y-range ของเลเวลนั้นโดยตรง** ผ่านกลไก sticky-ใน-parent-ที่มีขอบเขตของ CSS เอง (parent
  คือ`.org-level-band` ที่กำหนด top/height ชัดเจน) — ชื่อเลเวลจะค้างอยู่หน้าแถวของตัวเองตราบใดที่ยังเลื่อนอยู่
  ในช่วง Y ของเลเวลนั้น แล้วถูก "ดัน" ออกไปเองโดยอัตโนมัติ (ไปสุดที่ขอบล่างของ band ตัวเอง) ทันทีที่เลื่อนผ่าน
  เข้าเขตเลเวลถัดไป (สังเกตได้ว่าเลเวลที่ band สั้น เช่น Top Management จะโดนดันออกเร็ว ในขณะที่เลเวลที่ band
  ยาว เช่น ทีม/บุคคล จะค้างอยู่นานกว่า — เป็นพฤติกรรม sticky มาตรฐานของ CSS ไม่ต้องเขียน JS คำนวณเอง) —
  **เพราะ label อยู่คนละพื้นที่กับเนื้อหาจริงโดยเด็ดขาดแล้ว จึงไม่ต้องกังวลเรื่องทับกล่อง/เส้นอีกต่อไปไม่ว่าจะเลื่อน
  แนวตั้งหรือแนวนอน (`.org-root-children`) ก็ตาม** — เส้นบางๆ คั่นระหว่างเลเวล (`.org-level-divider`) ยังอยู่
  เหมือนเดิมทุกประการ ยังคำนวณ Y แบบเดิม
  — `drawLevelGuides()` สร้างทั้ง divider และ band+tab พร้อมกันในฟังก์ชันเดียว (ย้ายจากที่เคยแยก
  `levelTabsHTML()` ไว้ต่างหากใน `render()` — ตอนนี้ label ต้องรู้ตำแหน่ง Y ของทุกเลเวลก่อนถึงจะวาง band
  ได้ เลยรวมไว้กับ divider ที่ต้องวัด Y อยู่แล้วในที่เดียว) ยังต้องวัด `startY` จาก **กล่องที่อยู่สูงสุด (Y
  น้อยสุด) ของเลเวลนั้นทั้งหมด** เหมือนเดิม เพราะกิ่งแต่ละกิ่งลึกไม่เท่ากัน (เช่น "แปลงแม่พันธุ์" มีลูกซ้อน 5
  กล่อง แต่ "โรงเรือนอนุบาล" มีแค่ 1 กล่อง) เรียกคู่กับ `drawConnectors()` ทุกจุดที่ต้อง redraw
  (`render()`/resize listener/scroll listener/`window.pslOrg.redraw`)
  — **`+ เพิ่มกล่อง"/"แก้ชื่อ" ของแต่ละเลเวลยังอยู่ใน level-manager strip เดิม** (โชว์เฉพาะตอน `canEdit`)
  แยกกันคนละ element กับ sticky band (`.org-level-band`/`.org-level-tab` โชว์ตลอดเวลา ไม่ใช่ปุ่มควบคุม
  อ่านอย่างเดียว) — **ห้ามรวม label กลับเป็นก้อนเดียวที่ `left:0` แบบไม่มี gutter อีก** ถ้าจะปรับเรื่องนี้ใน
  อนาคต ให้ตรวจสอบก่อนเสมอว่า reserved gutter (`padding-left` ของ `#org-tree` + `width` ของ
  `.org-level-band`) ยังกว้างพอที่จะไม่ทับ trunk ของคอลัมน์แรก (`trunkX = pLeftX - 14`) ไม่ว่าข้อมูลจะ
  เปลี่ยนไปอย่างไร
  — **ปุ่ม "ดูเต็มจอ"** (`#org-fullscreen-btn` ใน toolbar, มองเห็นได้ทุกคนไม่ใช่แค่ editor) เรียก
  `tree.requestFullscreen()`/`document.exitFullscreen()` สลับกันตาม `document.fullscreenElement`, ฟัง
  `fullscreenchange` เพื่อสลับ label ปุ่มกลับเป็น "ดูเต็มจอ" เองเสมอไม่ว่าจะออกจากเต็มจอทางปุ่มนี้หรือกด Esc
  (`#org-tree:fullscreen` มี CSS แยกให้พื้นหลังใช้ `var(--paper)` และ overflow:auto เพราะ browser default
  ของ fullscreen element มักเป็นพื้นดำ/ตัด scroll)
  — **โน้ตเตือนวิธีเลื่อนแนวนอน** (`.org-scroll-hint`, static text ใน `BU102/index.html` เหนือ `#org-tree`)
  บอกผู้ใช้ตรงๆ ว่ากด Shift+scroll หรือใช้ scrollbar ได้ — คู่กับ scrollbar ของ `.org-root-children` ที่ทำให้
  เห็นชัดเจนขึ้นด้วย CSS ตรงๆ (`scrollbar-width:thin`/`scrollbar-color` ฝั่ง Firefox,
  `::-webkit-scrollbar*` ฝั่ง Chromium/Safari) เพราะปกติ OS มักซ่อน scrollbar จนกว่าจะ hover/scroll ทำให้
  ผู้ใช้ไม่รู้ว่าแถวนี้เลื่อนได้ — `padding-bottom` ของแถวเพิ่มเป็น 14px (จากเดิม 6px) ให้มีที่ว่างพอสำหรับ
  scrollbar ที่หนาขึ้นโดยไม่ทับขอบล่างกล่อง
  — **`.org-root-children` (แถว level 2) ไม่ wrap ขึ้นบรรทัดใหม่แล้วเมื่อกล่องเยอะเกินจอ — เลื่อนดูข้างๆ
  แทน** (`flex-wrap:nowrap; overflow-x:auto;` แทน `flex-wrap:wrap` เดิม) เพราะการ wrap ทำให้กล่องของ
  level เดียวกันไปอยู่คนละแถว ขัดกับ tab/divider ด้านบนที่ตั้งใจให้ level หนึ่งอยู่ "ระนาบเดียวกัน" เสมอ
  — ต้อง redraw connector/level-guide ตอน scroll ด้วย ไม่ใช่แค่ตอน resize (`rootChildren.addEventListener
  ('scroll', ...)` ใน `wireCards()`) เพราะเส้น/ป้ายคำนวณจาก `getBoundingClientRect()` สด ตำแหน่งกล่องจะ
  เปลี่ยนไปตามที่เลื่อน ถ้าไม่ redraw เส้นจะค้างอยู่ตำแหน่งเดิมไม่ตามกล่องที่เลื่อนไป — `justify-content:center;
  justify-content:safe center;` (ประกาศซ้อนกัน 2 บรรทัดจงใจ) กัน bug ของ flexbox ที่การจัดกึ่งกลาง container
  ที่ overflow จะทำให้เลื่อนไปสุดด้านที่ล้นไม่ถึง (เบราว์เซอร์ที่ไม่รู้จัก `safe` จะใช้ `center` เฉยๆ แทน)
  — ปุ่มแก้ไขทั้งหมดกันไว้หลัง `window.pslIsEditor()` **และ** โหมด "แก้ไของค์กร" (`#org-tree[data-editing]`,
  toggle โดย `#edit-org-btn`) เหมือนกับ `#flow-grid[data-editing]`/`#edit-flow-btn` ของผัง Process ทุก
  ประการ — `pslSyncEditToolbar()` (ของผัง Process) เรียก `window.pslOrg.syncToolbar()` ต่อท้ายเสมอ และ
  logout (`applyEditorState(false)`) เรียก `window.pslOrg.forceEditOff()` ด้วย เพื่อให้ปิดโหมดแก้ไของค์กร
  พร้อมกันเสมอ ไม่มีทางเปิดค้างหลัง logout — `window.pslOrgIsDirty()` ถูกรวมเข้ากับ `beforeunload` เดิมของ
  ผัง Process แล้ว (เตือนถ้าแก้ค้างฝั่งไหนก็ได้) — **บันทึกขึ้นเว็บเรียก `publish_org_chart` RPC ผ่าน
  `window.sb.rpc(...)` โดยตรง ไม่ผ่าน git/pslGitApi อีกต่อไป** (`#org-publish-btn` → `window.pslOrg.publish()`
  ใน org-chart.js) — **live-reload เปลี่ยนจากไม่มีเลย มาเป็น Supabase Realtime** (`sb.channel(...).on
  ('postgres_changes', ...)` subscribe ตาราง `org_nodes`/`org_levels` กรองด้วย `bu` — ดูหัวข้อ "ฐานข้อมูล
  (Supabase)") เร็วกว่า poll แบบเดิมของผัง Process มาก (แทบจะทันทีแทนที่จะรอถึง 30 วิ)
- **ปุ่ม "ดูรายละเอียด" ต่อกล่องในผัง Organization (`org-chart.js`, ทุก BU ที่มีผังนี้) — เห็นได้ทุกคนไม่ต้อง
  ล็อกอิน (เหมือน "ดูรายละเอียด" ของกล่อง Process):** เปิด overlay เดียวกับที่กล่อง Process ใช้
  (`#box-detail-overlay`/`#box-detail-body` — ปุ่มปิด/คลิกฉากหลัง/Escape ผูกไว้ที่ flow-engine.js
  อยู่แล้วผ่าน `closeBoxDetail()`/`handleBoxDetailOverlayClick()`, ใช้ร่วมกันได้เลยไม่ว่าใครเป็นคนเติม
  เนื้อหาเข้า `#box-detail-body`) — **แยกโหมด "ดู" กับ "แก้ไข" ออกจากกันเด็ดขาดตามที่ผู้ใช้ระบุ** ไม่ใช่ฟอร์ม
  เดียวที่พร้อมพิมพ์ทับได้ทันที: เปิดมาเป็นโหมดดูก่อนเสมอ (`renderNodeDetailView`) มีปุ่ม "แก้ไขรายละเอียด"
  ให้กดสลับไปโหมดแก้ (`renderNodeDetailEdit`) เฉพาะตอน `isEditor() && editing()` เท่านั้น (เข้าเงื่อนไข
  เดียวกับปุ่ม "เปลี่ยนสังกัด"/ลากสลับตำแหน่งกล่องทุกจุด) — กด "ยกเลิก" ในโหมดแก้ไม่เขียนอะไรกลับ `node` เลย
  (สลับกลับไปเรียก view ตรงๆ) เขียนก็ต่อเมื่อกด "บันทึก" เท่านั้น
  **แก้ไขรายละเอียดตอนนี้แก้ได้ 4 อย่าง (เดิมมีแค่ 2 — รายละเอียดงาน + Stage — ผู้ใช้ขอเพิ่ม "ชื่อกล่อง" กับ
  "ผู้รับผิดชอบ" เข้ามาด้วยในรอบนี้ เพราะย้ายมาจากปุ่ม "แก้ไข"/`org-node-dialog` เดิมที่ตอนนี้เปลี่ยนไปทำหน้าที่
  อื่นแล้ว — ดูหัวข้อ "เปลี่ยนสังกัด" ด้านล่าง):**
  1. **ชื่อกล่อง** (`node.title`, `<input>` ธรรมดา,บังคับห้ามว่าง — โฟกัสกลับที่ช่องนี้ถ้ากด "บันทึก" ตอนว่าง)
  2. **ผู้รับผิดชอบ** (`node.owner`, `<input>` ธรรมดา ไม่บังคับ)
  3. **รายละเอียดงาน** — คือ field `detail` เดิมของ node (ค่าเดียวกับที่โชว์ใต้ชื่อผู้รับผิดชอบบนการ์ด)
     โหมดแก้เป็น `<textarea>` ธรรมดา
  4. **Stage ที่เกี่ยวข้อง** — field ใหม่ `node.stages` (array ของ id ใน `STAGE_DETAILS`, เช่น
     `["node-stage5","node-pd-10a"]`) — **ไม่ใช่ค่าที่พิมพ์เอง แต่เลือกจาก Stage จริงของผัง Process ที่ BU
     นั้นเขียนไว้แล้ว** (`window.STAGE_DETAILS` จาก `<BU>/stage-details.js` — org-chart.js อ่านตัวแปรนี้
     เป็น read-only ตัวเดียวที่ยังมาจากไฟล์ JS แทนที่จะเป็น Supabase เพราะเป็นข้อมูลของผัง Process
     คนละส่วนกัน) เลือกได้มากกว่า 1 Stage
     ต่อกล่อง 1 กล่อง (checkbox list, จัดกลุ่มตาม `dept` ของแต่ละ Stage เป็น section "R&D"/"Production"
     ให้หาง่ายขึ้น เพราะ BU102 มี ~30 Stage) — โหมดดูแสดงเป็น tag สีตามแผนก (`.is-rd`/`.is-prod`) ไม่ใช่
     dropdown/checkbox (อ่านอย่างเดียว) — BU ที่ยังไม่มี Process จริง (`STAGE_DETAILS` เป็น `{}` เช่น
     BU101) จะเห็น checklist ว่างเปล่าพร้อมข้อความ "ยังไม่มี Stage ของ Process ให้เลือก" ไม่ error —
     field `stages` เป็น optional เดิมที (node เก่าที่ไม่มี key นี้เลยถือว่า "ยังไม่ได้ระบุ" ไม่ใช่ error)
  ทั้ง 4 ช่องใช้ CSS class ร่วมกัน `.box-detail-field` (เดิมชื่อ `.box-detail-textarea` ตอนมีแค่ตัวเดียว
  เปลี่ยนชื่อเพราะตอนนี้ใช้กับ `<input>` ด้วยไม่ใช่แค่ `<textarea>`) — บันทึกแล้ว `render()` ทั้งผังใหม่ทันที
  (การ์ดอัปเดตทั้งชื่อ/ผู้รับผิดชอบ/รายละเอียดใต้ชื่อ) แล้วเปิด view mode ของ overlay เดิมกลับมาด้วยข้อมูลใหม่
  ไม่ปิด overlay ทิ้งหลังบันทึก
- **ปุ่ม "แก้ไข" เดิมบนกล่อง เปลี่ยนเป็น "เปลี่ยนสังกัด" — ทำหน้าที่ย้าย parent อย่างเดียวแล้ว ตามคำขอผู้ใช้ที่
  ต้องการแยกฟังก์ชัน "แก้ไขข้อมูลกล่อง" ออกจาก "ย้าย parent" ให้เด็ดขาด:**
  `#org-node-dialog` (ตัวเดียวที่ใช้ร่วมกันทั้ง "+ เพิ่มกล่อง" และปุ่มนี้ ผ่าน `dlg.dataset.mode`) ตอนนี้ต่าง
  กันตาม mode จริงจัง ไม่ใช่แค่ prefill ค่าเดิม — **`mode==='add'`** ยังโชว์ครบ 4 ช่อง (ชื่อ/ผู้รับผิดชอบ/
  รายละเอียดงาน/สังกัดใต้) เหมือนเดิมทุกประการ เพราะกล่องใหม่ต้องมีข้อมูลตั้งต้น — **`mode==='edit'`**
  (เปิดจากปุ่ม "เปลี่ยนสังกัด") ซ่อนช่องชื่อ/ผู้รับผิดชอบ/รายละเอียดงานทั้งหมด (`fTitleGroup`/`fOwnerGroup`/
  `fDetailGroup` ผ่าน `data-f-group="title"/"owner"/"detail"` ใหม่ในตัว label) เหลือแค่ dropdown
  "สังกัดใต้" กับข้อความอธิบาย (`data-f-group="reparent-note"`) ที่บอกตรงๆ ว่าแก้ชื่อ/ผู้รับผิดชอบ/
  รายละเอียด/Stage ต้องไปทำที่ปุ่ม "ดูรายละเอียด" แทน — หัวข้อ dialog เปลี่ยนเป็น "เปลี่ยนสังกัด" ด้วย (จากเดิม
  "แก้ไขกล่อง") — save handler ฝั่ง `mode==='edit'` อ่าน**เฉพาะ** `fParent.value` ไม่แตะ title/owner/detail
  เลย (ไม่มีการ validate ชื่อว่างในโหมดนี้อีกต่อไปเพราะไม่มีช่องให้กรอก) — `window.pslOrg.openEditDialog`
  เปลี่ยนชื่อเป็น **`window.pslOrg.openReparentDialog`** (ไม่มีที่อื่นในโค้ด/เอกสารอ้างชื่อเดิมแล้ว) —
  **ปุ่มนี้ไม่โชว์บนกล่อง root เลย** (`levelIndex(node.levelId) > 0` เท่านั้นถึงจะเห็นปุ่ม) เพราะ root
  (`levels[0]`) ไม่มี level ก่อนหน้าให้ย้ายเข้าไปสังกัด — ตรงกับ invariant เดิมที่ root แก้ได้แต่ชื่อ/
  ผู้รับผิดชอบ (ตอนนี้ทำผ่าน "ดูรายละเอียด") ไม่มีแนวคิดเรื่อง parent เลย
  — **BU101 ไม่เคยมี `#org-node-dialog` มาตั้งแต่ตอนเพิ่มผัง Organization ให้ BU101 เลย** (คัด markup
  `#org-view` มาตอนนั้นแต่ลืม dialog นี้ — บั๊กเดิมที่ไม่มีใครสังเกตเพราะไม่มีใครลองกด "+ เพิ่มกล่อง"/"แก้ไข"
  บน BU101 มาก่อน) แก้พร้อมกันในรอบนี้โดยเติม markup เดียวกับ BU102 เป๊ะเข้าไปใน `BU101/index.html` —
  ยืนยันด้วย Playwright แล้วว่า BU101 เพิ่ม/เปลี่ยนสังกัดกล่องได้ปกติเหมือน BU102 ทุกประการ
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
  แล้วเขียนทับ **ทั้งสองฝั่งแต่คนละช่องทาง**: `flowOverrides` ผ่าน `pslGitApi` เหมือน publish ปกติ
  (Process flow ยังเป็น git อยู่) และ `orgOverrides` ผ่าน `window.pslOrg.restoreFromBackup()` ที่เรียก
  `publish_org_chart` RPC ตัวเดียวกับปุ่ม "บันทึกขึ้นเว็บ" ของผัง Organization (ไม่ใช่ git แล้ว) เสร็จแล้ว
  `location.reload()` ทันที (ไม่พยายาม patch state ในหน้าปัจจุบัน เพราะข้อมูลที่คืนค่าอาจเก่ากว่า DOM
  ปัจจุบันมาก การ reload สะอาดกว่า) — ปุ่มทั้งคู่อ่าน/เขียนเฉพาะ BU ของหน้าที่เปิดอยู่เท่านั้น ไม่ใช่ backup รวม
  ทั้งเว็บ
- **Live-reload ของผัง Organization (`org-chart.js`) ใช้ Supabase Realtime แล้ว ไม่ใช่ poll แบบผัง
  Process ใน flow-engine.js อีกต่อไป:** subscribe `postgres_changes` บนตาราง `org_nodes`/`org_levels`
  กรองด้วย `bu=eq.<FLOW.bu>` ผ่าน `window.sb.channel(...).on(...).subscribe()` — เร็วกว่า poll 30 วิ
  ของผัง Process มาก (มาแทบจะทันทีที่มีคนบันทึกจากเครื่องอื่น) ถ้าไม่มีใครกำลังแก้ (`isDirty`/
  `#org-tree[data-editing]`/`#org-node-dialog`/`#inline-editor` เปิดค้างอยู่) จะ `location.reload()`
  ให้เอง ถ้ากำลังแก้อยู่ขึ้น banner `#org-live-update-banner`
  (`.stale-banner.live-update-banner` คลาสเดียวกับผัง Process — UX เดิมทุกประการ แค่กลไกข้างในเปลี่ยน) —
  ฝั่งที่กด "บันทึกขึ้นเว็บ" เองเรียก `window.pslOrg.markOverridesFresh()` (ไม่มีพารามิเตอร์ text อีกแล้ว
  เพราะไม่ได้เทียบเนื้อหาไฟล์ — แค่ suppress realtime event ของตัวเอง 5 วิ) ทันทีหลัง publish สำเร็จ กัน
  publish ของตัวเองไป trigger auto-reload ใส่ตัวเอง
- **Management Report (`#report-view` ใน `BU102/index.html`) แบ่งเป็น 2 ส่วน:** ส่วนบน (overview
  stat-tiles ไม่มีเลขหัวข้อ, ตามด้วย section 01 กราฟระยะเวลา/ผลผลิตสะสม, section 02 ตารางผลผลิตต่อ
  ขั้นตอน, section 03 ตาราง KPI) เป็น **แผน (Process) ล้วนๆ ใช้ร่วมกันทั้ง 2 แผนก ไม่ได้ผูกกับ
  `actuals.js`** ค่าตัวเลขเป็น static markup ที่มาจาก `Process_PSL102_Data.xlsx` โดยตรง แก้ไขต้องแก้ที่
  markup ตรงๆ ไม่มี UI ให้แก้ — **section 01/02/03 (ที่มีเลขหัวข้อ) ซ่อนอยู่หลังปุ่ม "แสดง/ซ่อนข้อมูลตาม
  Process — 01–03"** (`#process-data-toggle-btn`, `onclick="toggleProcessData()"`) ห่อทั้งสาม
  `<section>` ไว้ใน `<div id="process-data-collapsible" hidden>` เดียว — **รูปแบบเดียวกับ
  intro-toggle-row/intro-collapsible ของหน้าผังกระบวนการเป๊ะ** (คลาส `.intro-toggle-row`/
  `.intro-toggle-btn` เดียวกัน, สไตล์เดียวกัน) ต่างกันแค่ id คนละชุดและฟังก์ชันคนละตัว
  (`toggleProcessData()` ไม่ใช่ `toggleIntro()`) เพราะปุ่ม/กล่องคนละคู่กัน ผูกกับ id ตายตัวทั้งคู่ — เหมือน
  intro **ซ่อนเสมอตอนโหลด ไม่จำสถานะ** (`hidden` ตั้งไว้ตรงๆ ใน static HTML อยู่แล้ว ปุ่มก็ขึ้นข้อความ
  "แสดง..." ตรงกับ state ตั้งแต่แรกโดยไม่ต้องมี init script คอยบังคับซ้ำแบบที่ intro ต้องมี เพราะ intro เปิด
  อยู่ก่อนโดย default ใน markup ส่วนอันนี้ปิดอยู่ก่อนแล้วตรงกับ initial state พอดี) — ต่างจาก section "00"
  เดิมที่ถูก**ลบทิ้งจริงๆ**ไปแล้วในงานก่อนหน้า (อันนี้แค่ซ่อน ยังอยู่ใน DOM ปุ่มกดดูได้เสมอ) ส่วน overview
  stat-tiles ที่ไม่มีเลขหัวข้อ (อยู่นอก `#process-data-collapsible`) **ยังโชว์อยู่ตามปกติ ไม่ได้ถูกซ่อนไปด้วย**
  (ผู้ใช้ระบุเจาะจงแค่ "01 02 03") — stat-tile "ผลผลิตขั้นต่ำตาม KPI" เดิมมีข้อความ "(ดูตาราง KPI ด้านล่าง)"
  ต่อท้าย ถูกตัดออกแล้วตั้งแต่ตอนซ่อนด้วย `hidden` ตรงๆ (ก่อนเปลี่ยนมาเป็นปุ่ม toggle) เพราะตอนนั้นไม่มีทาง
  กดดูได้เลย — **ตอนนี้กดปุ่มดูได้แล้วก็จริง แต่ข้อความนี้ยังไม่ได้ใส่กลับ** เพราะจะกลายเป็น "(ดูตาราง KPI
  ด้านล่าง — ต้องกดปุ่มด้านบนก่อน)" ซึ่งซับซ้อนเกินความจำเป็นของ hint สั้นๆ ตัวหนึ่ง ยังไม่ได้ตัดสินใจว่าคุ้ม
  ที่จะใส่กลับหรือไม่ — **การ์ด `#seed-report-pending`
  (สายเมล็ด "ยังไม่มีรายงาน") ถูกลบออกจาก DOM จริงๆ แล้วด้วย** (ต่างจาก 01/02/03 ที่แค่ซ่อน) พร้อมตัด
  " (ดูด้านล่าง)" ท้ายประโยคของ `.report-header .sub` ออกด้วย เพราะเดิมมันชี้ไปที่การ์ดนี้ — ส่วนที่เหลือของ
  `.sub` (ที่บอกว่าสายเมล็ดยังไม่มีข้อมูลพอ) ยังคงไว้เหมือนเดิม เพราะยังเป็นความจริงอยู่แม้ไม่มีการ์ดอธิบายแล้ว
  ก็ตาม — ส่วนล่าง (ต่อจาก section 03 ที่ซ่อนอยู่) เป็น **2 sub-tab แยกตามแผนก: "R&D Report" / "Production Report"**
  (`.mini-tab-row` เดียวกับ Process/Oprins Mapping ของหน้าผังกระบวนการ แต่ id คนละชุด: panel
  `#repsubtab-{name}`, ปุ่ม `#tab-{name}-btn`, สลับด้วย `window.showReportTab(name)` — query เฉพาะ
  `[id^="repsubtab-"]` **ไม่ใช้ query prefix เดียวกับ** `showProcessTab()`/`[id^="subtab-"]` ของหน้าผัง
  กระบวนการ เพราะทั้งคู่อยู่ในหน้าเดียวกัน (BU102 เป็น SPA เดียว สลับ view ด้วย `hidden`) ถ้าใช้ prefix
  ร่วมกันจะ toggle ข้าม view โดยไม่ตั้งใจ) — ข้อมูลมาจาก `window.BU102_ACTUALS.byDeptReport` ใน
  `actuals.js` เรนเดอร์โดย IIFE ใน flow-engine.js (แทนที่ IIFE เดิมชื่อ "plan against actual" ที่เคย
  populate section "00" `#actual-section` ซึ่ง**ถูกลบทิ้งทั้งหมดแล้ว** ตามคำขอผู้ใช้ — เหตุผลไม่ใช่แค่
  "ซ้ำซ้อน" แต่เพราะ section เดิมรวม R&D+Production ปนกันทั้งที่จุดประสงค์การรายงานของสองแผนกต่างกัน)
- **ข้อค้นพบสำคัญระหว่างทำงานนี้ที่กระทบทุกตัวเลขใน `actuals.js`: ต้องกรอง `Type = "Brance"` เท่านั้น**
  คอลัมน์ `Type` ของชีท "การเพาะเลี้ยงเริ่มต้น" มี 2 ค่า คือ `Brance` (กิ่งพันธุ์ — สโคปของหน้านี้) กับ
  `Seed` (เมล็ด — อีกหน้าหนึ่งที่ยังไม่มีรายงาน) ปนอยู่ในไฟล์เดียวกัน (98 ล็อตรวม = 60 Brance + 38 Seed
  พาร์ทิชันสะอาด ไม่มีล็อตไหนติดทั้งคู่ — สังเกตได้จาก suffix ของ Variety ID เองด้วย: ลงท้าย `-B` คือ
  Brance, ลงท้าย `-S` คือ Seed) **เวอร์ชันก่อนหน้าของไฟล์นี้นับรวม Seed ปนอยู่โดยไม่ได้ตั้งใจ** ทำให้
  ตัวเลขที่เคยเห็น (98 ล็อต, lead time ถึงขั้น 10B, ส่งมอบ 648 ขวดให้ Production ฯลฯ) เป็นตัวเลขที่ปนสอง
  สายเข้าด้วยกัน ไม่ใช่ของสาย Brance ล้วนๆ ตามที่หน้านี้อ้างว่าเป็น — งานนี้ recompute ทุกอย่างใหม่จากศูนย์
  โดยกรอง Preparation ID ที่เป็น Brance เท่านั้นก่อนคำนวณทุกครั้ง (Transfer/Rooting ไม่มีคอลัมน์ Type ของ
  ตัวเอง ต้อง cross-reference ผ่าน Preparation ID กลับไปที่ชีท "การเพาะเลี้ยงเริ่มต้น" เสมอ)
  — **ผลที่ตามมาซึ่งสำคัญกว่าตัวเลขที่เปลี่ยน: หลังกรอง Brance แล้ว แท็บ Rooting (ขั้นที่ 10B) และ
  คอลัมน์ "จำนวนส่งมอบ (ขวด)" ของแท็บ Transfer ไม่มีล็อต Brance เลยแม้แต่แถวเดียว** — กิจกรรมที่เคย
  เข้าใจว่าเป็นความคืบหน้าของสาย Brance (ไปถึงขั้นเร่งราก, ส่งมอบให้ Production แล้ว 648 ขวด) แท้จริง
  เป็นของสาย Seed ทั้งหมด ข้อมูลจริงของสาย Brance ในไฟล์ตอนนี้มี Stage กำกับอยู่แค่ 2 จุด (Transfer
  state=2 กับ state=6 ทั้งคู่แท็ก R&D, n=6 และ n=2 ตามลำดับ) ไม่มีจุดไหนไปถึง Production เลย — นี่คือ
  ข้อเท็จจริงของข้อมูล ไม่ใช่บั๊กของโค้ด **ถ้าแก้โค้ดนี้ในอนาคต ห้ามพยายาม "เติม" ข้อมูล Production ให้
  ดูสมบูรณ์ขึ้นโดยเผลอกลับไปนับ Seed ปนอีก** — เห็นเซลล์ "ไม่มีข้อมูลจริง" เยอะในตารางเป็นเรื่องที่ถูกต้อง
  แล้วตามข้อมูลที่มีจริง (ผู้ใช้ควรตรวจสอบกับผู้กรอกข้อมูลว่าล็อต Brance ที่ผ่าน 10B ไปแล้ว — ถ้ามี — ถูก
  บันทึกไว้จริงหรือไม่ ดู `dataIssues` ท้าย `actuals.js`)
- **`window.BU102_ACTUALS.byDeptReport`** คือก้อนข้อมูลเดียวที่ทั้ง R&D/Production tab อ่าน:
  - `durationByStage`: array 1 entry ต่อขั้นตอน (`step`,`label`,`planCumDays` มาจากตัวเลขสะสมที่เผยแพร่
    แล้วในตาราง section 02 — ไม่ได้คำนวณใหม่) แต่ละ entry มี `rnd`/`production` เป็น
    `{medianDays,minDays,maxDays,n}` หรือ `null` ถ้าไม่มีล็อต Brance ที่มี Stage+วันที่นั้นเลย — "จริง"
    คำนวณจาก**วันที่เข้ารหัสอยู่ท้ายรหัสล็อตเอง** (`DDMMYY` ก่อนเลขลำดับท้าย เช่น `...-140326-013` = 14
    มี.ค. 2026) เทียบกับคอลัมน์ `Date` ของแถว Transfer/Rooting นั้น — ใช้วิธีนี้เพราะชีท "การเพาะเลี้ยง
    เริ่มต้น" (ขั้นที่ 1) ไม่มีคอลัมน์วันที่ของตัวเองเลย ถ้าข้อมูลอัปเดตต้อง parse วันที่จากรหัสล็อตแบบเดิม
    เสมอ (regex `-(\d{2})(\d{2})(\d{2})-\d+$` ท้ายรหัส) ใช้แถว**แรกสุด**ที่ล็อตนั้นถูกบันทึกเข้า Stage
    นั้นต่อแผนก (ไม่ใช่ทุกแถว — ล็อตเดียวอาจถูกบันทึกซ้ำหลายวันในสถานะเดียวกัน)
  - **`durationByStage` เรนเดอร์เป็น Stage progress chart แล้ว ไม่ใช่ตารางอีกต่อไป** (`durationChart()` +
    `durationOutcome()` ใน flow-engine.js แทนที่ `durationRows()` เดิม, host เปลี่ยนจาก
    `#rnd-duration-table`/`#production-duration-table` เป็น `#rnd-duration-chart`/
    `#production-duration-chart` + `#rnd-duration-outcome`/`#production-duration-outcome`) —
    เป็น horizontal stepper (`.stage-progress-chart` > `.spc-row` > `.spc-step` ต่อ Stage หนึ่งอัน)
    แสดง 3 อย่างพร้อมกันตามที่ผู้ใช้ขอ: **(1) แต่ละขั้นมีอะไรบ้าง** (`.spc-label` ตัดคำนำหน้า "ขั้นที่ N —"
    ออกจาก `s.label` เพราะมี `.spc-step-no` แยกแสดงเลขขั้นไว้ต่างหากอยู่แล้ว) **(2) ทำถึงจุดไหนจริง**
    (จุดกลม `.spc-marker` ทึบสี `--prod` ถ้า Stage นั้นมี `d` (entry ของ dept นั้นใน `durationByStage`)
    ไม่ null — จุดเริ่มต้น `isStart` ถือเป็น "มีจริง" เสมอ — ค่าที่เหลือเป็นวงกลมโปร่งพร้อมข้อความ
    "ยังไม่มีข้อมูลจริง" สีเทาเอียง — Stage เดียวที่ตรงกับ `D.productionActualProgress.furthestRealStage`
    ได้วงแหวนเน้น `.is-furthest` เพิ่ม) **สำคัญ: จุดทึบไม่ได้แปลว่า "ผ่านมาแล้ว" แบบต่อเนื่อง** เพราะข้อมูล
    จริงของสาย Brance เป็นหลักฐานที่กระโดดข้ามเป็นจุดๆ ไม่ต่อเนื่อง (เช่น R&D มีข้อมูลแค่ขั้น 2 กับ 6 แต่ขั้น
    3/4/5 ระหว่างนั้นไม่มีข้อมูลเลย) เส้นเชื่อมระหว่างจุด (`.spc-step::before`) จึงจงใจใช้สีเทาเดียวกันหมดทุก
    เส้น ไม่ไล่สีตามจุดที่ผ่าน เพื่อไม่ให้ตีความผิดว่าเป็นความคืบหน้าต่อเนื่อง **(3) ผลกล้า/ผลผลิตเป็นอย่างไร**
    (`durationOutcome()` เติมกล่อง `.spc-outcome` ท้าย chart แยกตาม dept — ฝั่ง R&D ใช้
    `D.deliveryToProduction` เพราะ "ผลผลิต" ของ R&D คือของที่ส่งต่อให้ Production ฝั่ง Production ใช้
    `D.finalStageTarget`+`D.productionActualProgress` เพราะเป็นผู้ผลิตกล้าจริง Stage สุดท้าย — ไม่ได้เพิ่ม
    field ใหม่ใน actuals.js เลย ใช้ของเดิมที่มีอยู่แล้วทั้งหมด) — การ์ด compare-card เดิมที่มีรายละเอียดครบ
    กว่า (`#rnd-delivery-compare`, `#production-finalstage-compare` พร้อม breakdown รายเดือน/หมายเหตุ)
    **ยังอยู่ครบไม่ได้ลบ** อยู่ใต้ chart ต่อไป — `.spc-outcome` เป็นสรุปเร็วให้เห็นในหน้าเดียวกับ chart เฉยๆ
    ไม่ใช่ตัวแทนของการ์ดรายละเอียดเดิม
  - `contaminationCumulative`/`multiplicationRate`: ตัวเลขเดียวใช้ร่วมกันทั้ง 2 tab (Contamination เกิด
    ในห้อง LAB ก่อนแยกสาย ส่วน Multiplication Rate เป็นงาน R&D ล้วนจึงมีแค่ฝั่งเดียว) — `planPct`/`planX`
    คือเป้าจาก KPI table เดิม (section 03) ไม่ใช่ตัวเลขใหม่
  - `deliveryToProduction`: `targetPerCycleBottles`/`targetPerMonthApprox` **เป็นตัวเลขคำนวณจากแผน
    (60% ของผลผลิตขั้นที่ 9 ตาม `Process_PSL102_Data.xlsx`) ไม่ใช่ target ที่บริษัทประกาศเป็นทางการ**
    ต้องพูดกำกับไว้ทุกครั้งที่โชว์ (ดู `targetNote`) — `actualCumulativeBottles`/`actualByMonth` มาจาก
    คอลัมน์ "จำนวนส่งมอบ (ขวด)" ของ Transfer เฉพาะแถว Brance เท่านั้น (ตอนนี้ = 0 เสมอ ตามข้อค้นพบด้านบน)
  - `avgLotSize`: จาก `Quantity (Bottle)` สะสมต่อล็อต หารด้วยจำนวนล็อตที่มีข้อมูลปริมาณ (ไม่ใช่ทุกล็อตมี
    ค่านี้ — ดู `lotsWithQty` vs `totalLots`)
  - `finalStageTarget`: **หน่วย "1 รอบ" ตามแผน (เริ่มจาก 220 ขวดตั้งต้น) กับหน่วย "1 ล็อต" (Preparation
    ID) ที่ใช้นับข้อมูลจริงทั่วทั้งไฟล์นี้ เป็นคนละสเกลกัน อย่าเข้าใจผิดว่าเทียบกันตรงๆ ได้** — ตัวเลข
    24,059 กล้า/รอบ เอามาจากผลคูณ KPI สะสมที่เผยแพร่แล้วใน section 03 (35,200 × 68.35%) ไม่ได้คำนวณจาก
    ขนาดล็อตจริงที่เล็กกว่ามาก เพราะจะต้องรื้อสมการทวีคูณทั้งสายที่ผูกกับสมมติฐานอุปกรณ์/ชั้นวางของแผน
    (ขนาด shelf, ความจุขวด ฯลฯ) ซึ่งไม่ scale เชิงเส้นกับขนาดล็อตเล็กๆ ได้อย่างปลอดภัย
  - `productionActualProgress`: `hasReachedHandoff: false` เสมอในข้อมูลชุดนี้ (ดูข้อค้นพบด้านบน) —
    ถ้าวันหน้ามีล็อต Brance ไปถึง 10B แล้วจริง ต้องเปลี่ยนเป็น `true` และเติม `lots`/`bottles`/
    `estSeedlings` (สูตร: ขวดที่เร่งรากสำเร็จ × 10 กล้า/ขวด ตาม conversion factor ที่ระบุไว้ใน
    `Process_PSL102_Data.xlsx` เอง ไม่ใช่ตัวเลขที่คิดขึ้นเอง)
  ทุก field ข้างต้นต้องคำนวณใหม่จากไฟล์จริงเสมอถ้าข้อมูลอัปเดต โดยกรอง Brance ก่อนทุกครั้งตามที่อธิบายไว้
  ด้านบน — ไม่ใช่ประมาณการ ยกเว้นค่าที่ระบุชัดเจนว่า "คำนวณจากแผน"/"derived" ซึ่งต้องมีคำอธิบายที่มากำกับ
  ไว้เสมอ (`targetNote`/`note` ในแต่ละ object)
