# PBI-Management (เดิมชื่อ ProcessCap) — PSL Bamboo Industry

เว็บ static (HTML/CSS/JS ล้วน ไม่มี build step) เผยแพร่ผ่าน **GitHub Pages** จาก branch `main`
ของ repo **`precise-org/PBI-Management`** → https://precise-org.github.io/PBI-Management/

(ย้ายมาจาก Codeberg `ChadaF/ProcessCap` เมื่อ 2026-12-11 ประวัติ commit ครบอยู่ในรีโปนี้ — **repo และเว็บเก่าบน Codeberg
ถูกลบแล้ว (ผู้ใช้ลบเอง) ไม่มีอะไรให้ fetch/push ที่นั่นอีก** ดูหัวข้อ "การ deploy" ด้านล่าง)

## วิธีสั่งงานแก้ UI/UX ให้ตรงจุด (สำคัญ — อ่านก่อนแก้ทุกครั้งที่เป็นเรื่อง UI)

ผู้ใช้เป็นคนกำหนด UX/UI ทั้งหมดของเว็บนี้ (ตามที่ระบุไว้ตรงๆ) — ประวัติที่ผ่านมามีหลายรอบที่ตีความคำสั่งผิด
ไม่ใช่เพราะไม่เข้าใจสิ่งที่อยากได้ แต่เพราะไม่รู้ **ขอบเขต** ว่า "แค่ตรงนี้" หรือ "ทั้งหมดนี้" (เช่น "กล่อง KPI"
ที่หมายถึงคนละก้อนกัน 2 รอบ, หรือภาพอ้างอิงที่ขัดกับสิ่งที่เพิ่งทำไปเมื่อเทิร์นก่อนจนต้องเดาว่าจะ revert
แค่ไหน) — กฎที่ใช้ตัดสินใจเวลาอ่านคำสั่งเรื่อง UI/UX:

1. **เรียก element เป้าหมายด้วยชื่อจริงในโค้ด/เอกสารนี้ถ้ามี** (เช่น "การ์ด Contamination ใน `#rnd-compare`")
   แทนคำกว้างๆ ที่ใช้ซ้ำหลายจุดในหน้าเดียวกัน (เช่น "กล่อง KPI") — ถ้าผู้ใช้ใช้คำกว้าง Claude ต้องเทียบกับภาพ/
   บริบทที่แนบมาละเอียดๆ ก่อนเดาว่าหมายถึงจุดไหน ไม่ใช่เดาจากคำเดียวที่ปรากฏหลายที่
2. **ขอบเขต "ไม่ต้องแตะ" สำคัญพอๆ กับ "ต้องเปลี่ยน"** — ถ้าคำสั่งจำกัดด้วยกรอบ/ตำแหน่งในภาพ (เช่น "แค่ในกรอบ
   สีแดง") ให้ตีความว่าส่วนที่อยู่นอกกรอบ **ไม่เปลี่ยนเลย** เป็นค่าเริ่มต้นเสมอ ไม่ใช่เดาว่าน่าจะเปลี่ยนตามไปด้วย
3. **ภาพ mockup/reference ให้แนบเป็นรูปในแชทโดยตรง** ไม่ใช่ลิงก์ Figma prototype หรือลิงก์ภายนอกอื่นๆ — Claude
   เปิดลิงก์ Figma ดูจริงไม่ได้ (เคยต้องขุด transcript `.jsonl` เก่าหา base64 ของภาพที่แนบไว้ก่อนหน้าเพื่อกู้คืน
   มาเทียบเอง)
4. **คำสั่งที่มีหลายจุดพร้อมกัน แยกเป็นข้อ 1. 2. 3. ชัดเจน** — รูปแบบนี้เคยพิสูจน์แล้วว่าทำได้แม่นยำครบในรอบ
   เดียว (ตัวอย่าง: "1. เพิ่ม KPI ตามตาราง 2. แยกตามแผนก 3. ย้ายลงใต้แท็บ") ต่างจากคำสั่งรวมประโยคเดียวที่มักต้อง
   แก้ซ้ำหลายรอบ
5. **ถ้าข้อความถูกตัดกลางคัน (interrupted) ให้ส่งข้อความเต็มอีกที** ไม่ต้องกลัวซ้ำซ้อน — Claude จะยึดข้อความ
   ล่าสุด/ครบถ้วนที่สุดเป็นหลักเสมอ
6. **เมื่อ Claude เจอคำสั่งที่ขอบเขตไม่ชัดจนเสี่ยง revert งานที่เพิ่งทำไปตามคำขอ (ไม่ใช่แค่เรื่องเล็กน้อย)
   ให้ถามยืนยันก่อนแก้เสมอ** (ผ่าน AskUserQuestion หรือถามตรงๆ ในแชท) ดีกว่าเดาแล้วแก้ผิดทาง/สลับไปมา — เว้นแต่
   ผู้ใช้จะระบุชัดในคำสั่งนั้นแล้วว่าให้ทำโดยไม่ต้องถาม
7. **Component ชนิดเดียวกันต้องหน้าตาเหมือนกันทุกหน้า (กฎถาวร, ผู้ใช้สั่ง 2026-10-02)** — ก่อนทำ dropdown/ปุ่ม/
   แท็บ/หัวหน้า/สวิตช์/modal ใหม่ ให้หา class ที่หน้าอื่นใช้อยู่แล้วแล้ว reuse ตรงๆ ห้ามสร้าง variant ต่อหน้า
   (เคยพลาด: dropdown มิติรายงานของ Report ใช้ `.report-dim-select.is-head` ขนาด/ฟอนต์ต่างจาก dropdown หน้า
   Process) — component กลางที่มีแล้ว: dropdown = **`.dept-focus-select.psl-select`** (Sarabun 13px, สูง 37px,
   มุม 8px), หัวหน้า = `.org-page-head`/`.org-page-title` (ชื่อหน้า 22px ทุกหน้า รวม `.report-header h1` ของ BU101/Oprins — เดิม
   28px ผู้ใช้ว่าใหญ่ไป; หัวข้อย่อยในหน้า เช่น `.rnd-dash-title` = 18px เท่า `.section-head h2`), แท็บย่อย = `.mini-tab-row`/`.mini-tab`, สวิตช์
   ทั่วไป/แก้ไข = `.org-mode-toggle`, modal = `.modal-overlay`/`.modal-panel` — ถ้าต้องต่างจริง (ตำแหน่ง/ระยะ)
   ให้เติม modifier ที่แตะแค่ layout เช่น `.report-head-select{margin-left:auto}` ไม่แตะขนาด/ฟอนต์/สี — ตรวจด้วย
   Playwright เทียบ `getComputedStyle` กับตัวเดิมที่หน้าอื่นทุกครั้ง
   — **บั๊ก cache ที่ทำให้ผู้ใช้เห็นของเก่า (แก้ 2026-10-02):** `document.write` ที่โหลด `style.css` ในหัว
   `index.html` ทุกหน้า (Portal/BU101–104) เคยต่อ `?v=Date.now()` ไว้**นอก**เครื่องหมายคำพูดของ `href` จึงไม่เคย
   bust cache เลย — Pages ส่ง Cache-Control แบบมี max-age (ตอนอยู่ Codeberg = `max-age=60, stale-while-revalidate=3600`) เบราว์เซอร์ผู้ใช้จึงใช้ style.css เก่าได้นาน
   ถึงชั่วโมง (ผู้ใช้เห็น dropdown เป็นพิลล์ใหญ่ของ class เก่าทั้งที่เว็บจริงแก้แล้ว) — แก้ให้ `?v=` อยู่ใน `href` แล้ว
   ถ้าผู้ใช้แจ้งว่า "ยังไม่เปลี่ยน" ทั้งที่ Playwright ผ่าน ให้สงสัย cache ก่อน

## เมนูซ้ายของ BU (จัด 4 หมวดใหม่ 2026-11-11, ผู้ใช้สั่ง — ใช้ Style เดิม ทุก BU เหมือนกัน)

`BU101–104/index.html` `.app-sidebar` เรียง: **โครงสร้างองค์กร** (ผังองค์กร `org` / กระบวนการทำงาน `process` / หน่วยการผลิต `cells` เฉพาะ BU102 / บุคลากร `staff`) →
**วางแผนและปฏิบัติการ** (แผนการผลิต (Batch) `plan` / จัดการภาระงาน `load`) → **รายงานและวิเคราะห์** (ภาพรวม (Dashboard) `dashboard` / รายงานปฏิบัติงาน `tasks` / รายงานคลังสารเคมี `chemicals` —
**ยังซ่อนอยู่ในคอมเมนต์** ตามคำสั่งก่อนหน้า, เปิดกลับ = เอาคอมเมนต์ออก + ลบ token ออกจาก `PSL_HIDDEN_VIEWS`) → **ข้อมูลระบบ** (ค่ามาตรฐานการผลิต `master` — เดิมชื่อ Master Data, เปลี่ยน 2026-11-11 เพราะเป็นค่าตั้งต้นของการวางแผน Batch อย่างเดียว; ชื่อ "ข้อมูลหลัก" เก็บไว้ให้ master data จริงในอนาคต เช่น ข้อมูลตั้งต้นสารเคมี/รายชื่ออุปกรณ์ แตกเมนูย่อยในหมวดนี้ได้).
เปลี่ยนเฉพาะป้ายเมนู/ลำดับ/หมวด — `data-view` token, id ของ view และพฤติกรรม `showView` ไม่เปลี่ยน; ชื่อหัวหน้าในแต่ละ view ยังเป็นชื่อเดิม (ผู้ใช้ยังไม่ได้สั่งให้เปลี่ยน)

## การแบ่ง Session (ผู้ใช้สั่ง 2026-10-14, 6 ฝั่ง 2026-11-05, แตกเป็น Session ตามชื่อเมนูบนหน้าเว็บ 2026-11-12)

งานแยกเป็น 12 Session (แท็บ — แยกตามชื่อเมนูบนหน้าเว็บ + Report, Data Entry LAB, Data Entry Production, Admin + โครงเว็บ) ในโปรเจกต์ ProcessCap ของ Claude — **ก่อนแก้ไฟล์ใดให้เช็คก่อนว่าอยู่ในขอบเขตของ Session ตัวเอง**
ถ้าคำสั่งข้ามไปอีกฝั่ง ให้บอกผู้ใช้ว่าควรไปสั่งที่แท็บไหน (ไม่ต้องทำแทน) — ถ้าจำเป็นต้องแก้ไฟล์ที่ใช้ร่วม ให้ถามผู้ใช้ก่อน

| Session | ขอบเขตที่แก้ได้ |
|---|---|
| **โครงเว็บ/Shell** (แท็บ "PSL Micropropagation Process" — เดิมคือ "เว็บหลัก") | `index.html` (Portal), โครง `BU101/`–`BU104/index.html` (เมนูซ้าย/หัวหน้า/script tags ท้ายหน้า/early boot script/`pslLoadView`/ `pslLoadPlanning`), `showView`/`pslRestoreView`/hamburger ใน `flow-engine.js`, `BU101/103/104/views/*` ที่เป็น placeholder, `BU102/process-summary.html`, `STYLE-GUIDE.md` — **เพิ่ม/ลบ/เปลี่ยนชื่อเมนูซ้ายต้องมาสั่งที่แท็บนี้** |
| **ผังองค์กร** (แท็บ "PBI Process — ผังองค์กร"; เมนู "ผังองค์กรระดับธุรกิจ" `#org`) | `org-chart.js`, `BU10X/views/org-view.html` (ทุก BU), ตาราง/RPC `org_*` (`publish_org_chart`, `org_meta`) |
| **ผังกระบวนการ** (แท็บ "PBI Process — ผังกระบวนการ"; เมนู "กระบวนการทำงาน" `#process`) | ส่วนผัง Process ของ `flow-engine.js` (`render()`/ฟอร์มแก้ไข/WI/Export-Import WI/แท็บผัง), `BU10X/views/process-view.html` (ทุก BU), `BU10X/flow-data.js`, `BU102/stage-details.js`/`process-plan.js`/`actuals.js`, ตาราง/RPC `process_*` (`publish_process`, `process_flows`) |
| **กลุ่มการผลิต** (แท็บ "PBI Process — กลุ่มการผลิต"; เมนู "หน่วยการผลิต" `#cells`, BU102) | `production-cells.js`, `BU102/views/cells-view.html`, ตาราง/RPC `process_cells` (`publish_process_cells`), CSS กลุ่ม `cl-*` |
| **บุคลากร** (แท็บ "PBI Process — บุคลากร"; เมนู "บุคลากร" `#staff`) | ฟังก์ชัน `renderStaff`/`editAccount`/`syncStaff`/`loadAccounts` ใน `BU102/planning.js`, RPC `plan_staff_list`/`plan_save_staff`/`plan_set_staff_pin` (ตาราง `lab_staff` เป็นของ Admin — ดูข้อความ "ความเป็นเจ้าของที่ซ้อนกัน") |
| **แผนการผลิต (Batch)** (แท็บ "PBI Process — แผนการผลิต"; เมนู `#plan`) | `BU102/planning-engine.js` (การคำนวณ), ฟังก์ชัน `renderPlan`/ตาราง Batch/ปัญหา ใน `BU102/planning.js`, `plan_state_*` RPC, CSS กลุ่ม `pl-*` ส่วนหน้าแผน |
| **จัดการภาระงาน** (แท็บ "PBI Process — จัดการภาระงาน"; เมนู `#load`) | ฟังก์ชัน `renderLoad` ใน `BU102/planning.js` + ส่วนจัดงานลงคนใน `planning-engine.js` (ขอบเขตการคำนวณร่วมกับแท็บแผนการผลิต — แก้ `planning-engine.js` ต้องบอกอีกแท็บ) |
| **ค่ามาตรฐานการผลิต** (แท็บ "PBI Process — ค่ามาตรฐานการผลิต"; เมนู `#master`) | ฟังก์ชัน `renderMaster`/`editStage`/ค่า `M` (Master) ใน `BU102/planning.js` |
| **Report** (แท็บ "PBI Process — Report") | เมนู **Dashboard / งานทั้งหมด / สารเคมี** + หน้ารายละเอียด (`#dashboard #tasks #chemicals #lots #survival #delivery #schedule #kpi`, เป็นเมนูในหน้า BU แล้ว): `BU102/mgmt-report.js`, `BU102/views/mgmt-view.html` (+ placeholder ของ BU101/103/104), `report-rnd.js`, `lot-detail.html`, `lot-actuals.js`, `process-plan.js`, `BU102/tools/`, CSS กลุ่ม `rr-*`/`mg-*`, ปุ่มเมนูกลุ่ม "Report" ใน `index.html` ทุก BU (แก้เฉพาะบรรทัดปุ่มของตัวเอง) — `BU102/management-report.html` เหลือเป็นหน้า redirect |
| **Data Entry LAB / R&D** (แท็บ "PBI Process — Data Entry LAB"; แท็บ Data Entry เดิมที่แยกครึ่ง 2026-12-14 — ผู้ใช้สั่งแยกเพราะผู้ใช้งานจริงเป็นคนละกลุ่มและกันสับสนเวลารับ Req) | `lab/` (index.html, lab.js, media.js, recipes.js, varieties.js, report*.js, report.css), `entry/` (Portal ผู้กรอกข้อมูล), `test-mode.js`, SQL ของ `rnd_*`/`lab_*` (ยกเว้น `lab_staff` และฟังก์ชัน `admin_*` ที่เป็นของ Admin), CSS กลุ่ม `lab-*`/`ent-*` ท้าย `style.css` — **เป็นฝ่ายออกเลขลำดับ migration ให้ทุก Session (รวมแท็บ Production)** |
| **Data Entry Production** (แท็บ "PBI Process — Data Entry Production"; แยกจาก Data Entry เดิม 2026-12-14 — ดูแลงาน Production ทั้งในและนอกห้อง LAB: รับเข้า Batch, อนุบาล/เปลี่ยนถุง, ดิน/วัสดุ, FG, ส่งมอบ) | `production/` (index.html, production.js, nursery.js, plant.js), SQL ของ `prod_*`, CSS กลุ่ม `pd-*` ท้าย `style.css` — ขอเลข migration จากแท็บ Data Entry LAB (หรือถามผู้ใช้) |
| **Admin** (แท็บ "PBI Process — Admin") | `admin/` (index.html, admin.js), SQL ของ `app_*` (สิทธิ์/Role), `audit_log`, `lab_staff` และฟังก์ชัน `admin_*`, CSS กลุ่ม `adm-*` ท้าย `style.css` — รับผิดชอบการรัน migration 0028 และ 0029 (ถอนสิทธิ์ `admin_*` เดิม) |
| **ใช้ร่วม (ถามก่อนแก้)** | `style.css` ส่วนอื่นๆ (component กลาง), `supabase-client.js`, `app-header.js` (Header กลาง ดูหัวข้อ "Header + เมนูซ้ายแบบใหม่"), `flow-engine.js` ส่วนที่ Report/Planning เรียกใช้ (เช่น `renderReportOverview`, `pslMainStages`), ตารางสิทธิ์ใน Admin ที่เกี่ยวกับสิทธิ์ของ Session อื่น (เช่น `plan_edit` — Admin เพิ่ม/แก้ได้แต่ต้องแจ้งเจ้าของสิทธิ์), `CLAUDE.md` (แต่ละฝั่งจดเฉพาะหัวข้อของตัวเอง) |

**ตารางเมนู → แท็บที่ต้องสั่ง (ผู้ใช้สั่ง 2026-11-12: "แยกตามชื่อเมนูที่มีบนหน้าเว็บ เวลาสั่งจะได้เข้าไปสั่งถูก")**

| เมนูบนหน้าเว็บ | token | แท็บที่ต้องสั่ง |
|---|---|---|
| ผังองค์กรระดับธุรกิจ | `#org` | PBI Process — ผังองค์กร |
| กระบวนการทำงาน | `#process` | PBI Process — ผังกระบวนการ |
| หน่วยการผลิต (BU102) | `#cells` | PBI Process — กลุ่มการผลิต |
| บุคลากร | `#staff` | PBI Process — บุคลากร |
| แผนการผลิต (Batch) | `#plan` | PBI Process — แผนการผลิต |
| จัดการภาระงาน | `#load` | PBI Process — จัดการภาระงาน |
| ค่ามาตรฐานการผลิต | `#master` | PBI Process — ค่ามาตรฐานการผลิต |
| ภาพรวม (Dashboard) / รายงานปฏิบัติงาน / รายงานคลังสารเคมี (ซ่อนอยู่) | `#dashboard #tasks #chemicals` | PBI Process — Report |
| หน้ากรอกข้อมูล LAB / R&D (`/lab/` + Portal `/entry/`) | — | PBI Process — Data Entry LAB |
| หน้ากรอกข้อมูล Production (`/production/`) | — | PBI Process — Data Entry Production |
| จัดการผู้ใช้ (`/admin/`) | — | PBI Process — Admin |
| เมนูซ้าย/หัวหน้า/Portal/การเพิ่ม-ลบเมนู/ทุกอย่างที่ไม่อยู่ในเมนูข้างบน | — | PSL Micropropagation Process (โครงเว็บ/Shell) |

- **แท็บ Planning เดิมแตกเป็น 4 แท็บตามเมนู (บุคลากร/แผนการผลิต/จัดการภาระงาน/ค่ามาตรฐานการผลิต)** — 4 เมนูนี้ยังใช้ไฟล์เดียวกัน (`BU102/planning.js`, `planning-engine.js`, `planning.css`) จึงต้อง **แก้เฉพาะฟังก์ชัน `render…` ของเมนูตัวเอง** + `git pull --no-rebase origin main` ก่อนแก้/ก่อน push ทุกครั้ง; ส่วนที่ 4 เมนูใช้ร่วมกัน (`save()`/`loadCloud()`/`recalc()`/modal/`lockRO()`/state `S`/CSS token `--pl-*`) แก้ได้เมื่อแจ้งผู้ใช้ก่อน (ผู้ใช้ไปบอกแท็บอื่น); migration `plan_*` ขอเลขจาก Data Entry ตามเดิม
- **ผังกระบวนการ/ผังองค์กร/กลุ่มการผลิตเคยอยู่แท็บเดียวกัน** — ไฟล์ที่แยกขาดอยู่แล้ว: `org-chart.js` (ผังองค์กร), `production-cells.js` (กลุ่มการผลิต); `flow-engine.js` ยังเป็นไฟล์ร่วม: แท็บผังกระบวนการแก้ได้ในส่วนผัง Process ทั้งหมด, ส่วน `showView`/`VIEW_HOST`/`PSL_HIDDEN_VIEWS`/hook เรียก `pslOrg`/`pslCells`/`pslPlanning`/`pslMgmt` เป็นของแท็บโครงเว็บ (ถ้าเมนูใดต้องแก้ ให้บอกผู้ใช้ไปสั่งแท็บโครงเว็บ)
- **แท็บเมนูที่ยังไม่เคยเปิด** ให้ผู้ใช้กด + ในแอป ตั้งชื่อแท็บตามตารางด้านบนเป๊ะ แล้ววาง "ข้อความแรก" ด้านล่าง (ใช้ environment `chadapa`)

**ข้อความแรกสำหรับแท็บเมนูใหม่ (วางทั้งก้อน แล้วแก้ชื่อเมนูในบรรทัดแรก):**
> แท็บนี้ดูแลเมนู "<ชื่อเมนู>" ของเว็บ PBI-Management (เดิม ProcessCap) — 1) เพิ่ม repo `precise-org/PBI-Management` เข้า Session (สิทธิ์ push) แล้ว clone ทำงานบน branch `main` (ไม่ใช้ Codeberg แล้ว) 2) อ่าน `CLAUDE.md` ทั้งไฟล์ใหม่ (ฉบับตอนเปิด Session เป็นของเก่า) โดยเฉพาะหัวข้อ "วิธีสั่งงานแก้ UI/UX", "การแบ่ง Session" และหัวข้อของเมนูนี้ + `STYLE-GUIDE.md` 3) แก้ได้เฉพาะไฟล์ในแถวของแท็บนี้ในตาราง "การแบ่ง Session" — ถ้างานข้ามไปไฟล์ของเมนู/แท็บอื่นให้บอกผู้ใช้ว่าควรไปสั่งแท็บไหน 4) ก่อน push `git pull --no-rebase origin main` แล้ว `git push origin main` ห้าม force push — ตรวจ deploy ด้วย check run "deploy" ของ commit แล้ว curl เว็บจริง

- **ไฟล์ SQL ใหม่ใน `supabase/migrations/` ให้ Session Data Entry LAB เป็นฝ่ายออกเลขลำดับ** (เลขจะไม่ชนกัน) — Session อื่น (เว็บหลัก/Planning/Report/Admin)
  ที่ต้องมี migration ให้เขียน SQL ส่งผู้ใช้ไปสั่งแท็บ Data Entry LAB หรือถามผู้ใช้ก่อนว่าใช้เลขไหน (เลข 0019 เคยอนุมัติให้เว็บหลักใช้แล้ว) — ทุก migration ต้องเขียน GRANT/REVOKE ตามกฎ GRANT ใน CLAUDE.md
- **Data Entry แยกเป็น LAB กับ Production (ผู้ใช้สั่ง 2026-12-14):** ไฟล์ที่ใช้ร่วมกันสองแท็บ — `entry/staff-auth.js` (เข้าระบบ), `test-mode.js`, `profile.js` — แก้ได้เมื่อแจ้งอีกแท็บ (ผ่านผู้ใช้);
  **จุดส่งต่อ LAB → Production** (`rnd_deliveries`, `lab_deliver`, `prod_receive`/`prod_receipts`/`prod_reject`, ตาราง `prod_batches`) ใครแก้ต้องบอกอีกแท็บ — โค้ดหน้า `/lab/` เรียกข้อมูลฝั่ง Production ได้ (อ่าน `prod_*`) และกลับกัน
  แต่ **แก้ไฟล์/SQL ของอีกฝั่งไม่ได้** — งานที่ข้ามฝั่งให้บอกผู้ใช้ไปสั่งอีกแท็บ; ส่วนหัวข้อด้านล่างในไฟล์นี้ที่เขียนว่า "Data Entry" (ประวัติก่อนแยก) อ่านเป็นแท็บ LAB ถ้าเป็นเรื่อง `lab/`/`rnd_*` และเป็นแท็บ Production ถ้าเป็นเรื่อง `production/`/`prod_*`
- **ความเป็นเจ้าของที่ซ้อนกัน:** ตาราง `lab_staff` ตรงแพตเทิร์น `lab_*` แต่เป็นของ **Admin** (ผู้ใช้สั่ง 2026-11-05); ตัวโค้ด RPC `plan_*` ใน 0028 เป็นของ **Planning** แต่ Admin เป็นฝ่ายรันไฟล์ migration
- **ทุก Session push เข้า `main` ของ `precise-org/PBI-Management` เดียวกัน:** `git pull --no-rebase origin main` ก่อน push ทุกครั้ง ห้าม force push
  — **ห้าม push ไป GitHub `chadapaffy/ProcessCap` อีก** (repo เก่าบัญชีที่ถูก flag ค้างที่ 16/09/2026 ไม่ใช่ที่ทำงานแล้ว; Codeberg `ChadaF/ProcessCap` ถูกลบแล้ว)
- **Session ที่เปิดใหม่ (กด + ในแอป):** เลือก repo `precise-org/PBI-Management` ตอนสร้าง หรือให้ Session เพิ่ม repo นี้เอง (สิทธิ์ push)
  แล้วอ่าน CLAUDE.md ใหม่ทั้งไฟล์ — ใช้ environment `chadapa` (มี `SUPABASE_ACCESS_TOKEN` + อนุญาตโดเมน Supabase และ `precise-org.github.io` ไว้ตรวจเว็บ)
  — Session เดิมที่ยังทำงานบน clone ของ Codeberg ต้องย้าย: เพิ่ม repo `precise-org/PBI-Management` → clone → ย้ายงานที่ยังไม่ push (ถ้ามี) ไปทำต่อใน clone ใหม่
    (Codeberg ถูกลบและ environment `chadapa` ถอดโดเมน Codeberg ออกแล้ว — remote `codeberg` ใน clone เก่า fetch/push ไม่ได้)
- **หน้า Planning ฉบับร่างใน scratchpad ของ Session เดิมไม่ติดไปด้วย** — ไฟล์ `BU102/planning.*` ใน repo เป็นต้นฉบับแล้ว แก้ตรงในไฟล์ repo
- **สถานะ Supabase (อัปเดต 2026-11-05):** `0028_plan_staff.sql` และ `0029_revoke_admin_staff.sql` **รันบน Supabase จริงแล้ว** (Session Admin, ตรวจสิทธิ์แล้ว) —
  `0030_drop_lab_view.sql` (Data Entry) รันแล้วเช่นกัน — `0031_plan_state.sql` (Planning, ผู้ใช้อนุมัติเลข 2026-11-05) รันแล้ว — `0032_lab_recipe.sql` + `0033_lab_recipe_phase_delete.sql` + `seed/lab_media_codes_seed.sql` (Data Entry, ดูหัวข้อ "ตั้งสูตรอาหาร") รันแล้ว — `0034_lab_media_secret.sql` (Data Entry, สูตรอาหารเป็นความลับ) รันแล้ว — ไม่มี migration ค้าง — `0035_lab_varieties.sql` (Data Entry, ทะเบียนสายพันธุ์) รันแล้ว — `0036_web_account_login.sql` (เข้าระบบหน้ากรอกข้อมูลด้วยบัญชีเว็บ ดูหัวข้อ "เข้าระบบหน้ากรอกข้อมูลด้วยบัญชีเว็บ" — ผู้ใช้สั่งให้ Session Planning ทำเอง 2026-11-12) — **เลขถัดไปคือ 0037**
- **`0037_admin_add_user_activate.sql` (Session Admin, ผู้ใช้อนุมัติเลข 2026-11-26) รันบน Supabase จริงแล้ว + Edge Function `admin-users` deploy แล้ว (ผู้ใช้ deploy เองใน Dashboard)** — ดูหัวข้อ "Admin เพิ่มผู้ใช้ที่หน้าเว็บ + เปิดใช้ครั้งแรก"
- **`0038_prod_nursery.sql` (Data Entry, 2026-11-27) รันบน Supabase จริงแล้ว** — ดูหัวข้อ "Production นอกห้อง LAB" — `0039_prod_rnd_cutting.sql` (Data Entry, 2026-11-27) รันแล้ว — `0040_prod_media_soil.sql` (Data Entry, 2026-11-30, อาหารพืช/สูตรดิน/เตรียมวัสดุปลูก) รันแล้ว — **0041 (Admin, แยกสิทธิ์ตามเมนู) รันแล้ว — เลขถัดไปคือ 0045**
- **`SUPABASE_ACCESS_TOKEN` ใน environment `chadapa` (ตั้งใหม่ 2026-11-05) เป็น token แบบจำกัดสิทธิ์ (ไม่มีสิทธิ์ Edge Functions — `GET /v1/projects/<ref>/functions` ตอบ 403 `edge_functions_read`; deploy function ผู้ใช้ทำเองใน Dashboard):** `GET /v1/projects` ตอบ 403 (ไม่มี `projects_read`) แต่
  `POST /v1/projects/sqxmqbtcfszklbluvrhr/database/query` ใช้รัน SQL ได้ (ได้ role `postgres`) — ใช้ project ref ตรง ๆ ไม่ต้อง list project ก่อน;
  ส่ง body ด้วย `json.dumps` (ensure_ascii) ข้อความไทยกลายเป็น `\uXXXX` ใน JSON ซึ่งเป็น ASCII ตามกฎอยู่แล้ว (ทดสอบแล้วได้ข้อความไทยถูกต้อง);
  API คืนผลเฉพาะ statement สุดท้ายของ query

## โครงสร้าง

- `index.html` — Portal หน้าหลัก รวม 4 สายธุรกิจ
- `style.css` — stylesheet เดียวของทั้งเว็บ (ทุกหน้าใช้ร่วมกัน)
- **ทุก BU ใช้ UI/เมนูเดียวกันแล้ว (2026-10-06, ผู้ใช้สั่ง "ต่อไปนี้ทุก BU จะมี UI และเมนูเหมือนกัน แต่ข้อมูลจะไม่เหมือน"):**
  BU101/103/104 มีโครงไฟล์เดียวกับ BU102 — `index.html` (shell เดียวกัน คัดจาก BU102 ต่างแค่ชื่อ BU ใน `<title>`/breadcrumb),
  `views/org-view.html` + `views/process-view.html` (ต่างแค่ชื่อหัว "Business Chart/Process: 10X …"), `flow-data.js`
  (`{bu, hasProcessDb:true}`), `stage-details.js` (`{}`) — ข้อมูลผังทั้งสองอยู่ใน Supabase ตาม `bu` (เริ่มว่างสำหรับ 103/104 และ
  ผัง Process ของ 101; ผัง Organization ของ 101 มีอยู่แล้ว) — **เมนู sidebar: "ผังองค์กรระดับธุรกิจ" (เดิม "ผัง Organization", ทุก BU)
  / "ผังกระบวนการ" / "ข้อมูลกระบวนการ" (เดิมชื่อ "Report", เปลี่ยนชื่อ 2026-10-14 — ปุ่ม `data-view="report"` id/view เดิม; หัวหน้าในหน้าก็เปลี่ยนเป็น "ข้อมูลกระบวนการ: 102 Micropropagation Plantlet" แล้ว — เดิม "Business Report: …") + ลิงก์ "Management Report" (เฉพาะ BU102)** — BU อื่นไม่มี Report และเมนู "รายงานผลเชิงตัวเลข" เดิมของ BU101 ถูกลบ (ผู้ใช้สั่ง) —
  ส่วนที่ไม่ได้คัดไป BU อื่น: แท็บย่อย "Oprins Mapping" (ตารางอ้างอิงการเพาะเลี้ยงเนื้อเยื่อเฉพาะ BU102, เหลือแค่ผัง Process ไม่มี
  `.mini-tab-row`), โน้ต `#dept-color-note` (พูดถึง 10A/10B ของ BU102), `process-plan.js`/`actuals.js`/`lot-actuals.js` —
  **ผังว่างเริ่มได้จากหน้าเว็บ:** ผัง Organization ไม่มีกล่องเลย → โหมดแก้ไขมีปุ่ม `#org-add-root-btn` "+ เพิ่มกล่องบนสุด"
  (`openNodeDialog('', null, 0)` → `ensureLevel(0)`; ชื่อระดับตั้งต้น `DEFAULT_LEVEL_LABELS` = Top Management/แผนก/ทีม เหมือน BU102),
  ผัง Process ว่างมี "+ เพิ่มบทบาท"/"+ เพิ่มพื้นที่" อยู่แล้ว — dropdown กระบวนการเขียน "Main Process" เฉยๆ เมื่อไม่มี Cycle (`(C0)` เฉพาะ
  BU ที่มี Cycle) — Portal: ปุ่ม 103/104 เปลี่ยนจาก "ยังไม่มีข้อมูล" (เทา) เป็นปุ่มปกติ (ป้าย "เร็วๆ นี้" คงไว้); ข้อความปุ่มทุกการ์ด =
  "รายละเอียดธุรกิจ →" (2026-10-06, เดิม "ดู Process Flow →") — **สถานะการ์ดอัตโนมัติจากข้อมูล (2026-10-06, ผู้ใช้เลือก "แบบ ข."):** script ท้าย
  `index.html` (โหลด supabase-js + `supabase-client.js`) อ่าน `org_nodes`/`process_nodes` (`select bu`) แล้วต่อการ์ด `[data-bu]`: ไม่มีทั้งคู่ =
  เทา (`is-pending`) + "เร็วๆ นี้"; มีอย่างใดอย่างหนึ่ง = ขาว + "กำลังดำเนินการ"; มีครบทั้งสอง = ขาว ไม่มีป้าย — query พลาดคงสถานะใน markup
  เดิม (fallback) — ข้อมูลจริง ณ วันทำ: BU101 มีแค่ผังองค์กร (กำลังดำเนินการ), BU102 ครบ, 103/104 เร็วๆ นี้ —
  `BU101/overrides.js` (ข้อมูลทดสอบยุค diff เดิม) ไม่ถูกโหลดแล้ว — **แก้ UI ร่วมในอนาคตต้องแก้ view ของทุก BU ให้ตรงกัน** (หรือแก้ใน
  engine/CSS กลาง) — ทดสอบ Playwright ทั้ง 4 BU: เมนู/หัวข้อถูก, เริ่มผังองค์กรจากว่างได้, สร้าง พื้นที่→บทบาท→กล่อง แล้ว publish
  ส่ง `bu` ถูกตัว
- `BU101/` — Pulp & Packaging: ยังไม่มี Process จริง (โครงผัง swimlane เตรียมไว้ล่วงหน้ารอข้อมูล) แต่มี
  **ผัง Organization เต็มรูปแบบแล้ว** (ข้อมูลอยู่ใน Supabase — ดูหัวข้อ "ฐานข้อมูล (Supabase)" ด้านล่าง) —
  ใช้ `org-chart.js` ตัวเดียวกับ BU102 ทุกประการ พิสูจน์ว่า org-chart.js เป็น engine กลางที่ BU-agnostic
  จริงตามที่ตั้งใจออกแบบไว้ (แค่มี `#org-tree`/`#org-toolbar` + แถว `bu = 'BU101'` ใน Supabase ก็ใช้งานได้
  ทันที ไม่ต้องแก้ตัว engine เลย)
- `BU102/` — Micropropagation เต็มรูปแบบ: `index.html`, `stage-details.js`, `flow-data.js`, `actuals.js`
  (ผัง Organization — ดูหัวข้อด้านล่าง) — **`overrides.js` ถูกลบออกจาก repo แล้ว** ตั้งแต่ผัง Process ย้าย
  ไป Supabase (ดูหัวข้อ "ผัง Process" ด้านล่าง) — `flow-data.js` เหลือแค่ `{bu, hasProcessDb: true}`
  — **`index.html` ตอนนี้เป็นแค่ "shell" บาง (header/sidebar/dialog ที่ใช้ร่วมกัน + script tags) ไม่มี
  เนื้อหาของแต่ละเมนูฝังอยู่ในไฟล์นี้โดยตรงแล้ว** — เนื้อหาจริงของ 3 เมนู (ผัง Organization/ผังกระบวนการ/
  Report) แยกออกเป็นคนละไฟล์ในโฟลเดอร์ **`BU102/views/`**: `org-view.html`, `process-view.html`,
  `report-view.html` (แต่ละไฟล์คือ markup ของ `<div id="xxx-view">...</div>` ทั้งก้อน รวม wrapper div/id/
  `hidden` attribute ของตัวเองด้วย ไม่ใช่แค่เนื้อในลอยๆ) — `index.html` โหลดทั้ง 3 ไฟล์เข้ามาด้วย
  `pslLoadView(src)` (นิยามอยู่ต้น `<body>`, ก่อนปุ่มเมนู sidebar) ซึ่งทำงานแบบเดียวกับ `pslLoadScript()`
  เดิมที่มีอยู่แล้วท้ายไฟล์เป๊ะ (ทั้งคู่เป็น `document.write` ที่รันสด**ระหว่าง parse** ไม่ใช่หลัง
  `DOMContentLoaded`) ต่างแค่ `pslLoadView` fetch เนื้อหา HTML มาด้วย **synchronous XHR** ก่อนแล้วค่อย
  `document.write` ผลลัพธ์ (แทนที่จะ `document.write` แค่ `<script src>` tag เฉยๆ) — เจตนา: ให้
  `flow-engine.js`/`org-chart.js` (โหลดทีหลังสุดท้าย ท้าย `<body>`)ยังเจอ DOM ของทั้ง 3 view ครบเหมือนเดิม
  ทุกประการตอนที่มันรัน ไม่ต้องแก้ initialization logic ของทั้งสองไฟล์นั้นแม้แต่บรรทัดเดียว — พฤติกรรม SPA เดิม
  (สลับเมนูด้วย `showView()` ทันทีไม่ reload, ไม่เสีย Supabase session/state/Realtime subscription) จึง
  **เหมือนเดิมทุกประการ** ไม่ใช่กลายเป็น multi-page site — ต้อง sync XHR เท่านั้น (ไม่ใช่ `fetch()` แบบ async)
  เพราะ `document.write` ที่เรียกหลังจาก parser วิ่งผ่านจุดนั้นไปแล้ว (เช่นถ้ารอ Promise/fetch resolve
  ก่อนค่อยเรียก) จะ**ล้างทั้งหน้าทิ้ง**แทนที่จะแทรกเนื้อหาตรงตำแหน่งเดิม (พฤติกรรมมาตรฐานของ
  `document.write` ที่เรียกหลัง document parse เสร็จแล้ว) — sync XHR เป็น API ที่ deprecated แต่เป็นทาง
  เดียวที่ยังคง pattern การโหลดแบบ `document.write` เดิมของเว็บนี้ไว้ได้ ไม่ต้องรื้อ init logic ทั้งเว็บ —
  ใช้งานได้เฉพาะตอนเสิร์ฟผ่าน http(s) เท่านั้น (ตัวแปร `pslBust` เดิมที่เช็ค `location.protocol` อยู่แล้ว
  ก็เป็นสัญญาณเดียวกัน — เปิดไฟล์ตรงๆ ผ่าน `file://` บางเบราว์เซอร์บล็อก XHR ข้ามไฟล์ในเครื่องอยู่แล้ว
  เป็นข้อจำกัดเดิมของเว็บนี้ ไม่ใช่ของใหม่จากการเปลี่ยนนี้) — **เหตุผลที่ทำ:** ผู้ใช้แจ้งว่า `index.html`
  เดิมยาวเกินไป (81KB, ผัง Report คนเดียวมี markup กว่า 450 บรรทัด) หาจุดที่ต้องแก้ยาก — แยกไฟล์นี้ทำให้
  แต่ละเมนูมีไฟล์ของตัวเอง หาง่ายขึ้นทันที โดยไม่กระทบพฤติกรรมเว็บเลยแม้แต่นิดเดียว — ยืนยันด้วย
  Playwright แล้วว่า: ทั้ง 3 view โหลดมาอยู่ใน DOM ครบ (`#org-view`/`#process-view`/`#report-view`),
  default view ยังเป็น org (`org-view` ไม่มี `hidden`) ตรงตามเดิม, สลับเมนู 3 ปุ่มทำงานถูกต้อง (`hidden`
  toggle ถูก element), sub-tab ภายใน view ที่ย้ายมา (Oprins Mapping, R&D/Production Report) ยังสลับได้
  ปกติ, `+เพิ่มกล่อง Process` dialog ยังเปิด/populate dropdown ได้ปกติ (37 ตัวเลือก), R&D Dashboard
  KPI card ยัง render 6 การ์ดถูกต้อง — ไม่มี error ใหม่ใน console เลย — **เฉพาะ BU102 เท่านั้น** ที่แยกไฟล์
  แบบนี้ในรอบนี้ (ตามคำขอผู้ใช้ที่ระบุ BU102 ตรงๆ) — BU101/BU103/BU104 ยังเป็น `index.html` ไฟล์เดียวแบบเดิม
  ทุกประการ ยังไม่ได้ทำแบบเดียวกัน (ไฟล์เล็กกว่ามาก ยังไม่มีปัญหาเดียวกัน) — ถ้าจะทำ BU อื่นในอนาคตใช้
  pattern เดียวกันนี้ได้เลย (ย้ายเนื้อ `#xxx-view` ออกไปเป็น `BU10X/views/xxx-view.html` แล้วแทนที่ด้วย
  `pslLoadView('views/xxx-view.html')` ใน `index.html` ของ BU นั้น)
  — **ผลกระทบต่อขั้นตอน publish Artifact preview (ดูหัวข้อ "ขั้นตอนการทำงาน" ด้านล่าง):** ต้องเพิ่ม
  ไฟล์ `views/*.html` เข้าไปใน `files` ของ Artifact ด้วย **และ**ต้องแก้ path ใน `pslLoadView(...)` ของ
  สำเนาที่จะ publish จาก `'views/xxx-view.html'` เป็น `'xxx-view.html'` เปล่าๆ (sed แทนที่คู่กับที่ตัด `../`
  ออกจาก path อื่นๆ อยู่แล้ว) เพราะ Artifact publish วางไฟล์ที่แนบมาแบบ flat ไม่มีโฟลเดอร์ย่อยตามที่ path
  จริงคาดไว้
- `flow-engine.js` (root) — เอนจินกลางที่ทุก BU ใช้ร่วมกัน (เดิมชื่อ `BU102/app.js`) — ข้อมูลผัง Process
  อ่าน/เขียนจาก Supabase โดยตรง ไม่มี localStorage/git diff เหลืออยู่แล้ว (ดูหัวข้อ "ผัง Process" ด้านล่าง)
- `org-chart.js` (root) — เอนจินผัง Organization กลาง (แยกจาก flow-engine.js แต่ reuse
  `pslIsEditor()`/`pslAuthReady`/`pslOpenInlineEditor` จากมัน — ต้องโหลดหลัง flow-engine.js เสมอ)
- `supabase-client.js` (root) — สร้าง Supabase client + ระบบล็อกอินรายคน (ดูหัวข้อ "ฐานข้อมูล
  (Supabase)" ด้านล่าง) ต้องโหลด**ก่อน** flow-engine.js/org-chart.js เสมอ (แทนที่ตำแหน่งเดิมของ
  `vault.js` ที่ถูกลบออกจาก repo แล้ว)
- `supabase/` (root) — ไฟล์ SQL/Edge Function ที่รันครั้งเดียวตอนตั้ง Supabase project (ไม่ได้ถูกเสิร์ฟ
  เป็นส่วนหนึ่งของเว็บ เก็บไว้ใน repo เพื่อ reproducibility): `migrations/0001_org_chart.sql` (schema +
  RLS ผัง Organization), `migrations/0002_process_flow.sql` (schema + RLS ผัง Process — ดูหัวข้อ
  "ผัง Process" ด้านล่าง), `seed/org_chart_seed.sql`/`seed/process_flow_seed.sql` (ย้ายข้อมูลเดิมของ
  แต่ละผังเข้า Supabase ครั้งเดียว), `functions/git-write/index.ts` (Edge Function เดิมที่เคยคุม token
  เขียน Codeberg ให้ผัง Process ผ่าน `<BU>/overrides.js` — **ตอนนี้ไม่มีอะไรเรียกใช้ฟังก์ชันนี้แล้ว** ตั้งแต่
  ผัง Process ย้ายไป Supabase เหมือนผัง Organization ทั้งคู่แล้ว เก็บไว้เฉยๆ เป็น cleanup candidate
  ในอนาคต ยังไม่ได้ลบทิ้งจริง)

## ขั้นตอนการทำงาน (สำคัญ)

หลังแก้เสร็จทุกครั้ง ให้ทำตามลำดับนี้ **ห้ามข้าม**:

1. ตรวจด้วย Playwright/Chromium ก่อน (`/opt/pw-browsers/chromium`,
   รันด้วย `NODE_PATH=/opt/node22/lib/node_modules node <script>.js`)
2. **Publish หน้าที่แก้เป็น Artifact ให้ผู้ใช้ดู** — ส่ง `BU102/index.html`
   พร้อม supporting files (`style.css`, `flow-engine.js`, `org-chart.js`, `supabase-client.js`,
   `stage-details.js`, `flow-data.js`, `actuals.js`, `lot-actuals.js`, `process-plan.js`, และตั้งแต่แยกไฟล์ต่อเมนูแล้ว — ดูหัวข้อ
   "โครงสร้าง" ▸ `BU102/` — ต้องเพิ่ม `BU102/views/org-view.html`, `process-view.html`, `cells-view.html`, `planning-view.html`, `mgmt-view.html`, `planning.css`, `planning-engine.js`, `planning.js`, `mgmt-report.js`, `../production-cells.js`,
   (`report-view.html` ถูกลบแล้ว 2026-10-16 — ย้ายเป็น `process-summary.html`) และ `../app-header.js`) ผ่าน `files` —
   path ที่อ้างในหน้าเป็น `../flow-engine.js` / `../org-chart.js` / `../supabase-client.js` /
   `../style.css` ต้องตัด `../` ออกก่อน publish (ทำสำเนาแล้ว sed แทนที่ path) เพราะ Artifact publish
   ทุกไฟล์แบบ flat — **ต้องแก้ path ใน `pslLoadView(...)` ของสำเนาด้วยเช่นกัน** (`'views/xxx-view.html'`
   → `'xxx-view.html'` เปล่าๆ, sed แทนที่คู่กับที่ตัด `../` ออกจากไฟล์อื่น) ไม่งั้น preview จะขึ้นหน้าเปล่า
   (fetch 404 เพราะไปหาที่ path `views/xxx-view.html` ที่ไม่มีในโฟลเดอร์ flat ของ Artifact) —
   **หน้า preview จะล็อกอินไม่ได้จริงถ้ายังไม่ได้ใส่ URL/anon key จริงใน
   `supabase-client.js`** (ดูหัวข้อ "ฐานข้อมูล (Supabase)") ทดสอบ UI ที่ไม่ต้องล็อกอินได้ตามปกติ
3. commit → `git pull --no-rebase origin main` → `git push origin main` → workflow "Deploy site to Pages" รันเอง (~30–60 วินาที)
   → เช็คผลด้วย `gh api repos/precise-org/PBI-Management/commits/<sha>/check-runs` (check "deploy" ต้อง success)
   → `curl` เช็คว่าเว็บจริงอัปเดตแล้ว → แจ้งผลกลับพร้อม URL — ไม่เปิด PR (ผู้ใช้ให้ push เข้า `main` ตรง)
   (ดูหัวข้อ "การ deploy" — ถ้า check "deploy" ล้ม อ่าน annotations ของ check run ก่อน)

(เดิมขั้นตอนนี้ต้องรอผู้ใช้อนุมัติ Artifact ก่อนจึงจะ PR/merge ได้ — ผู้ใช้ยกเลิกเงื่อนไขนี้แล้ว
ตอนนี้ให้ publish preview เพื่อความโปร่งใสแล้ว merge ขึ้นเว็บได้เลยเมื่อตรวจสอบผ่าน Playwright แล้ว)

## การ deploy

เว็บอยู่ที่ **https://precise-org.github.io/PBI-Management/** เสิร์ฟจาก branch `main` ของ
`precise-org/PBI-Management` (default branch) — ย้ายมาเมื่อ 2026-12-11 (ผู้ใช้สั่ง)

**กลไก deploy:** GitHub Actions workflow `.github/workflows/deploy-pages.yml` ("Deploy site to Pages") รันทุกครั้งที่ push เข้า
`main` (และกด Run workflow เองได้) — อัปโหลดทั้ง repo เป็น Pages artifact แล้ว deploy (Settings → Pages → Source = **GitHub Actions**,
ผู้ใช้เปิดเองแล้ว — ครั้งแรกที่ยังไม่เปิด workflow ล้มด้วย "Resource not accessible by integration" เพราะ GITHUB_TOKEN สร้าง Pages site เองไม่ได้)
— ตรวจผลด้วย check run ชื่อ `deploy` ของ commit (`gh api repos/precise-org/PBI-Management/commits/<sha>/check-runs`,
ล้มดู `.../check-runs/<id>/annotations`) — path ในเว็บเป็น relative ทั้งหมด ย้ายโดเมนจึงไม่ต้องแก้โค้ด
— GitHub Pages ตั้ง `Cache-Control: max-age=600` ให้ไฟล์ static: ไฟล์ที่โหลดผ่าน `pslBust`/`?v=` ไม่โดน, ถ้าผู้ใช้ว่า "ยังไม่เปลี่ยน" ให้สงสัย cache ก่อน

**ประวัติที่อยู่ของเว็บ (อย่าย้อนกลับไปใช้):**
1. GitHub `chadapaffy/ProcessCap` (ถึง 2026-09-15) — บัญชี `chadapaffy` ถูกระบบ flag ว่าเป็น spam ("Actions has been disabled for this user",
   "User flagged as spammy") จาก PR เปิด-merge เองถี่ๆ บนบัญชีที่เงียบมานาน → Actions/Pages ใช้ไม่ได้ — repo ยังอยู่แต่ค้างที่ 16/09/2026
   (**ข้อควรระวังกับ repo ใหม่ด้วย: อย่าเปิด PR แล้ว merge เองถี่ๆ — push เข้า `main` ตรงตามที่ผู้ใช้กำหนด**)
2. Codeberg `ChadaF/ProcessCap` branch `pages` → `https://chadaf.codeberg.page/ProcessCap/` (2026-09-16 ถึง 2026-12-11, deploy ด้วย webhook
   git-pages) — **ปิดและลบแล้ว (ผู้ใช้สั่ง เพราะยังไม่เคยเปิดใช้เป็นทางการ กันคนสับสน):** 2026-12-11 ลบไฟล์เว็บทั้งหมดเหลือหน้า "เว็บนี้ปิดแล้ว"
   แล้วผู้ใช้**ลบ repo ทิ้งทั้งก้อน** (ก่อนลบตรวจแล้วว่าทุก branch — `pages`, `admin-wip`, `auth-wip`, `lab-wip`, `prod-wip` — อยู่ใน `main` ของ
   `precise-org/PBI-Management` ครบ ไม่มี tag) — ลิงก์ `chadaf.codeberg.page/ProcessCap/` ตอนนี้ 404 ของ Codeberg
   **ประวัติ commit ทั้งหมดเหลืออยู่ที่ `precise-org/PBI-Management` ที่เดียว (ไม่มีสำรองที่ Codeberg แล้ว)** — `$CODEBERG_TOKEN`/remote `codeberg` ใช้ไม่ได้ ไม่ต้องใช้อีก
   (token เดิมควรถูกยกเลิกที่ Codeberg → Settings → Applications; ตัวแปร `CODEBERG_TOKEN` ถูกถอดจาก environment `chadapa` แล้ว)
   — `.github/workflows/deploy-pages.yml` เป็นไฟล์เดิมตั้งแต่ยุค GitHub แรก ใช้ต่อได้ทันที
- `supabase/functions/git-write/` (Edge Function เขียน Codeberg ด้วย PAT) ไม่มีอะไรเรียกใช้มานานแล้ว และ Codeberg ถูกลบแล้วจึงใช้ไม่ได้ — cleanup candidate
  (ลบฟังก์ชัน + secret `CODEBERG_PAT` ใน Supabase Dashboard ได้เลย; ผู้ใช้ทำเอง เพราะ token ของ Claude รันได้แค่ SQL)

## หมายเหตุทางเทคนิค

- `<html data-theme="light">` บังคับธีมสว่างทุกหน้า
- ผัง swimlane ของ BU102 เป็น CSS Grid — คอลัมน์ 1 = เลขขั้นตอน, 2–8 = lane ตาม Role
  ตำแหน่งกำหนดด้วย inline `style="grid-row:N;grid-column:M;"` แต่**ตอนนี้ `#flow-grid` เป็นคอนเทนเนอร์
  เปล่าใน static HTML แล้ว** (เหมือน `#org-tree` ของผัง Organization) — `render()` ใน flow-engine.js
  เป็นคนสร้าง DOM ทั้งหมดขึ้นใหม่จาก `ROLES`/`ZONES`/`NODES`/`CONNECTIONS` ทุกครั้งที่มีการแก้ไข ไม่มี
  static markup ให้ diff/replay ทับอีกต่อไป (ดูหัวข้อ "ผัง Process" ด้านล่างสำหรับรายละเอียดเต็ม)
- แบ่งพื้นที่ปฏิบัติงาน 2 โซน: ในห้อง LAB (ขั้น 1–10B) / นอกห้อง LAB (ขั้น 11–16)
- `focus`/`phase` (ตัวกรองมุมมอง) ยังเก็บใน localStorage แบบถาวรตามปกติ
- ข้อมูลนำ (intro) ซ่อนเสมอตอนโหลด ไม่จำสถานะ — กดปุ่มเปิดดูได้ แต่รีเฟรชแล้วกลับมาซ่อน
- ปุ่มแก้ไขทั้งหมด (เคบับเมนู, +เพิ่มกล่อง/+เพิ่ม Role/+เพิ่ม Section/+เพิ่มเส้นเชื่อม, บันทึกขึ้นเว็บ) ถูกกันไว้
  หลัง `window.pslIsEditor()` **อย่างเดียว** — ต้อง "เข้าสู่ระบบเพื่อแก้ไข" ด้วยบัญชี Supabase ก่อน
  องค์ประกอบใหม่ที่ต้องมี `data-editor-only` ให้ถูกซ่อน/แสดงถูกต้อง ต้องเรียก
  `applyEditorState()`-compatible sweep เอง หรือติด attribute แล้วปล่อยให้ sweep จัดการ — **ไม่มีโหมด
  "แก้ไขผัง"/`#edit-flow-btn`/`#flow-grid[data-editing]` แยกต่างหากอีกต่อไปแล้ว** (ลบออกทั้งปุ่มและ
  attribute ตามคำขอผู้ใช้ที่ระบุตรงๆ ว่า "การล็อกอินเข้าหน้าเว็บมาคือการล็อกอินเข้ามาเพื่อแก้ไขอยู่แล้ว
  ไม่จำเป็นต้องกดแก้ไขอีกรอบ") — เดิมปุ่ม "+เพิ่มกล่อง Process"/"+เพิ่ม Section" ต้องกด "แก้ไขผัง" ก่อนด้วย
  นอกเหนือจากล็อกอิน ตอนนี้ล็อกอินแล้วเห็น/ใช้ได้ทันทีเหมือนปุ่มแก้ไข/ลบ Role — `canEdit` ใน `render()`
  ของ flow-engine.js เหลือแค่ `isEditor()` เฉยๆ (จากเดิม `isEditor() && isEditing()`) — เมนูเคบับ
  "แก้ไขข้อมูล"/"ดูรายละเอียด" ของกล่องก็ทำนองเดียวกัน ไม่ต้องเปิดโหมดแก้ไขผังก่อนอีกแล้ว —
  `window.pslSyncEditToolbar()` ยังอยู่ (เรียก `pslProcessRender()` + `window.pslOrg.syncToolbar()`
  เพื่อ re-render ทั้งสองผังให้ `canEdit` สะท้อนสิทธิ์ปัจจุบัน) แต่เรียกจาก `applyEditorState()` เท่านั้น
  (ไม่มีปุ่ม `#edit-flow-btn` ให้เรียกจากอีกแล้ว) — **ระวัง: `render()` ห้ามเรียก
  `pslSyncEditToolbar()` ที่ท้ายฟังก์ชันตัวเอง** (เคยมีบั๊ก stack overflow จริงตอนพัฒนารอบนี้ เพราะ
  `pslSyncEditToolbar()` เรียก `pslProcessRender()` ซึ่งคือ `render()` เอง กลายเป็น recursion วนไม่รู้จบ
  จนปุ่มล็อกอินเปิด dialog ไม่ได้เลย — แก้แล้วด้วยการตัด self-call ออกจาก `render()`, เหลือจุดเรียก
  `pslSyncEditToolbar()` แค่จุดเดียวคือใน `applyEditorState()`) — CSS ที่เคยอ้าง
  `#flow-grid[data-editing]` (ปุ่มเครื่องมือ lane/phase head, connector ที่คลิกได้) เปลี่ยนเป็น
  unconditional (ถ้า JS คุม DOM presence ด้วย `isEditor()` อยู่แล้ว) หรือ `body.is-editor` selector
  แทน (สำหรับ element ที่มีอยู่ใน DOM เสมอไม่ว่าสิทธิ์อะไร เช่น `#connector-overlay`/`.conn-path`/
  `.conn-label` — `applyEditorState()` toggle class `is-editor` บน `document.body` อยู่แล้ว) —
  **`pslIsEditor()` ยัง resolve แบบ async ตอนโหลดหน้า** (เดิมเป็น memory-only เลย sync เสมอ) ดูหัวข้อ
  "ฐานข้อมูล (Supabase)" เรื่อง `pslAuthReady`/`pslOnAuthChange` ก่อนเขียนโค้ดใหม่ที่เช็คสิทธิ์ตอน init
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
    — **บั๊กที่เจอและแก้: `pslOnAuthChange` อย่างเดียวไม่พอ เพราะเป็น callback ธรรมดา ไม่ใช่ Promise**
    (ผู้ใช้แจ้งว่าเห็นปุ่ม "บันทึกขึ้นเว็บ"/"สำรองข้อมูล"/"คืนค่า" (ซึ่งกันไว้หลัง `isEditor()` เท่านั้น)
    โผล่ขึ้นมาทั้งที่ปุ่ม auth-btn บนหัวเว็บยังขึ้น "เข้าสู่ระบบ" อยู่ — สอง UI ที่ควร sync กันเสมอกลับไม่ตรงกัน)
    — สาเหตุคือ `supabase-client.js`'s `sb.auth.onAuthStateChange(cb)` ยิง event แรก
    (`'INITIAL_SESSION'`) ได้เร็วพอที่จะเกิดขึ้น**ในช่วงว่างระหว่างสอง `<script>` tag** (เช่น ระหว่างที่
    เบราว์เซอร์กำลังโหลด/parse `flow-engine.js` อยู่ — เป็นจังหวะที่ event loop ยอมประมวลผล microtask/
    macrotask ที่ค้างอยู่ได้) **ก่อนที่บรรทัด `window.pslOnAuthChange = function(){...}` ใน flow-engine.js
    จะทันรัน** — ทำให้ `if (window.pslOnAuthChange) window.pslOnAuthChange();` ใน supabase-client.js
    เช็คเจอ `undefined` แล้วข้ามเงียบๆ ไปเลยครั้งนั้น (ไม่ error, ไม่มีใครรู้) — ผลคือ `session`/`role`
    ถูก set ถูกต้องจริง (โค้ดอื่นที่เช็ค `isEditor()` สดๆ ตอน render จึงเห็นค่าถูกต้อง เช่นปุ่ม publish/backup/
    restore ที่เช็คตอนสร้าง element) แต่ `applyEditorState()` (ฟังก์ชันเดียวที่อัปเดตข้อความปุ่ม auth-btn)
    ไม่เคยถูกเรียกด้วยค่า `true` เลยสักครั้ง เพราะ event เดียวที่จะ trigger มันได้ (INITIAL_SESSION) ยิงไป
    แล้วตอนที่ยังไม่มีใครฟัง และจะไม่ยิงซ้ำอีกจนกว่าจะ login/logout จริงครั้งถัดไป — reproduce ได้แน่นอน
    100% ด้วย mock ที่จำลอง session ที่ persist ไว้ก่อนโหลดหน้า (`mock-supabase.js` แก้ให้ `currentSession`
    ไม่ใช่ `null` ตั้งแต่ต้น) ตัด `page.waitForTimeout` ให้พอสำหรับ auth event ยิงก่อน — ยืนยันด้วย log
    ว่า `applyEditorState` ถูกเรียกแค่ครั้งเดียวด้วย `on=false` แต่ `mkBtn()` (เช็ค `isEditor()` สดๆ
    ตอนสร้างปุ่ม publish/backup/restore) เห็นค่า `true` แล้วในเวลานั้น — ยืนยันชัดว่าเป็น race นี้จริง
    ไม่ใช่แค่ทฤษฎี — **แก้โดยเพิ่ม `if (window.pslAuthReady) window.pslAuthReady.then(function(){
    applyEditorState(window.pslIsEditor()); });` ต่อท้าย `window.pslOnAuthChange = ...` ใน
    flow-engine.js** เพราะ `pslAuthReady` เป็น **Promise จริง** ไม่ใช่ callback ธรรมดา — Promise ที่
    resolve ไปแล้วก่อนมีคน `.then()` ยังคง fire callback นั้นได้เสมอ (คุณสมบัติพื้นฐานของ Promise ที่แก้
    race แบบนี้ได้โดยธรรมชาติ ต่างจาก event/callback ธรรมดาที่ต้องลงทะเบียนฟังไว้ก่อนถึงจะรับ event ได้)
    เรียกซ้ำแม้ `pslOnAuthChange` จะทำงานถูกต้องอยู่แล้วก็ไม่เป็นไร (แค่เรียก `applyEditorState()` ซ้ำ
    เฉยๆ ไม่มีผลข้างเคียง) — **บทเรียน: จุดใดก็ตามที่ต้อง sync UI ตาม auth state ตอน init ให้เกาะกับ
    `pslAuthReady` (Promise) เป็นหลักเสมอ ไม่ใช่พึ่ง `pslOnAuthChange` (callback) เพียงอย่างเดียว** เพราะ
    callback มีโอกาสพลาด event แรกได้เสมอถ้าโค้ดที่ลงทะเบียน handler มาไม่ทันจังหวะ ส่วน Promise ไม่มีทาง
    พลาดได้โดยดีไซน์
  - **ผังโหลดค้าง "กำลังโหลด…" เมื่อต่ออายุการเข้าระบบค้าง (แก้ 2026-10-16, ผู้ใช้แจ้ง "หน้าผังองค์กรโหลดไม่ขึ้น"):** supabase-js ให้ query
    ทุกตัวรอ auth เริ่มต้นเสร็จก่อน — session ที่ค้างในเบราว์เซอร์แล้ว token หมดอายุ (เปิดแท็บค้างนาน/เน็ตกระตุก) ต้องต่ออายุกับ Supabase ก่อน
    ถ้าคำขอต่ออายุค้าง ทั้ง `pslAuthReady` และการอ่าน `org_*`/`process_*` ค้างไปด้วย ผังทั้งสองจึงไม่ขึ้นเลย (จำลองได้ด้วย Playwright โดย route
    `auth/v1/token` ให้ค้าง) — แก้ด้วย `window.pslLoadChartData(makeQueries, onData)` ใน flow-engine.js (ใช้ทั้ง `fetchProcessState()` และ
    `loadAndRender()` ของ org-chart.js): ยิง query ผ่าน `window.sb` ตามปกติ ถ้าไม่เสร็จใน `CHART_LOAD_FALLBACK_MS` (4 วิ) ยิงซ้ำผ่าน client
    ไม่มี session (`createClient(sb.supabaseUrl, sb.supabaseKey, {auth:{persistSession:false,…}})`, storageKey `psl-public-read`; RLS อ่านได้
    สาธารณะ) แล้วแสดงแบบดูอย่างเดียว ใช้ผลที่มาก่อนเท่านั้น — สิทธิ์แก้ไขตามมาเองเมื่อ auth เสร็จ (`pslOnAuthChange` → `applyEditorState`
    → `pslSyncEditToolbar` render ใหม่ทั้ง 2 ผัง) — query error = ข้อความ "โหลด…ไม่สำเร็จ — ลองรีเฟรช" (ผัง Process เดิมไม่มีข้อความนี้ ค้างกริดว่าง)
    — ไม่ได้แตะ `supabase-client.js` (ไฟล์ใช้ร่วม)
  - `window.pslLogin(email, password)`/`window.pslLogout()` — เรียก Supabase Auth ตรงๆ
    (`signInWithPassword`/`signOut`) **ไม่มีหน้าสมัครสมาชิกในเว็บเลย** — บัญชีสร้างโดย admin ผ่าน
    Supabase Dashboard เท่านั้น (ปิด public sign-up ไว้ที่ฝั่ง Supabase ด้วย) ล็อกอินสำเร็จไม่ได้แปลว่า
    แก้ไขได้ทันที — บัญชีใหม่ role เป็น `null` เสมอ (fail-closed) จนกว่า admin จะไปตั้งใน Table Editor
  - `window.pslGitApi(path, content, message)` — **ตอนนี้ไม่มี caller เหลือแล้วสักที่เดียวในเว็บ**
    (เดิมย้ายมาจาก flow-engine.js ตอน Process ยังเขียนผ่าน git — ตั้งแต่ผัง Process ย้ายไป Supabase
    ด้วยแล้ว เหมือนผัง Organization ก่อนหน้า ไม่มีอะไรเรียกฟังก์ชันนี้อีก) ยังไม่ได้ลบทิ้งเผื่อ cleanup
    ทีหลัง — ดูหัวข้อ `git-write` ด้านล่างประกอบ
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
  - `seed/org_chart_seed.sql`/`seed/process_flow_seed.sql` — ย้ายข้อมูลเดิมของแต่ละผังเข้า Supabase
    ครั้งเดียวตอน migrate — คัดลอก/generate มาจากเนื้อหาจริงตอน migrate เป๊ะ ไม่ใช่ข้อมูลสมมติ (ผัง
    Process ใช้วิธี generate จากหน้าเว็บจริงแล้ว verify ด้วยสคริปต์แยก แทนการ transcribe ด้วยมือ — ดู
    หัวข้อ "ผัง Process" ด้านล่าง)
  - `functions/git-write/index.ts` — Supabase Edge Function (Deno) เดิมถือ Codeberg PAT เป็น secret
    ฝั่ง server เท่านั้น (`CODEBERG_PAT`) ไว้เขียน `<BU>/overrides.js` ของผัง Process แทน client ที่ไม่มี
    git token อีกต่อไป — **ตอนนี้ไม่มีอะไรเรียกใช้ฟังก์ชันนี้แล้ว** ตั้งแต่ผัง Process ย้ายไป Supabase
    เหมือนผัง Organization ทั้งคู่แล้ว (`<BU>/overrides.js` ถูกลบออกจาก repo ไปด้วย) — ฟังก์ชัน,
    secret (`CODEBERG_PAT`/`SB_SERVICE_ROLE_KEY`), และ deployment ของมันยังคงอยู่เฉยๆ ไม่ได้ถูก
    ถอดถอนออกจาก Supabase project จริง เป็น cleanup candidate ในอนาคต ไม่ใช่สิ่งที่บล็อกงานนี้
  - **Claude รัน SQL เองได้ถ้า environment มี `SUPABASE_ACCESS_TOKEN` (Personal Access Token ของ Supabase,
    ผู้ใช้ตั้งเอง 2026-10-02 — เดิมทุกไฟล์ใน `supabase/` ผู้ใช้ต้องรันเองใน SQL Editor):** เช็คก่อนด้วย
    `[ -n "$SUPABASE_ACCESS_TOKEN" ]` แล้วเรียก Management API (`api.supabase.com` ต้องอยู่ใน Network access
    ของ environment พร้อม `sqxmqbtcfszklbluvrhr.supabase.co`): `curl -sS -X POST
    https://api.supabase.com/v1/projects/sqxmqbtcfszklbluvrhr/database/query -H "Authorization: Bearer
    $SUPABASE_ACCESS_TOKEN" -H 'Content-Type: application/json' --data @<(jq -Rs '{query: .}' < file.sql)`
    — **ห้าม echo/log/commit token** — ก่อนรัน SQL ที่ลบ/แก้ข้อมูลต้องแจ้งผู้ใช้ก่อนว่าจะรันอะไร และ dump ตาราง
    ที่จะโดนแก้เก็บไว้ใน scratchpad ก่อนเสมอ (select ทั้งตารางเป็น JSON) — token มีสิทธิ์ทุก project ในบัญชีผู้ใช้
    — ไม่มี token/ต่อไม่ได้ ให้กลับไปส่งไฟล์ให้ผู้ใช้รันเองแบบเดิม — **2026-10-02: seed นี้รันสำเร็จแล้วบน Supabase จริง** (ผู้ใช้รันฉบับแบ่ง 5 ส่วน
    `seed/process_cycles_seed_parts/part1..5.sql` ใน SQL Editor — ไฟล์เต็มไฟล์เดียวพังใน Editor ด้วย `syntax error
    at end of input` ทั้งที่ psql รันผ่าน หาสาเหตุไม่เจอ ถ้าต้องส่ง SQL ยาวให้ผู้ใช้รันอีก ให้แบ่งไฟล์เล็กไว้ก่อน) —
    ตรวจด้วย anon key แล้ว: Role main/c1/c2/c3 อย่างละ 2, กล่อง 21/16/16/16, เส้น 65 ไม่มีปลายลอย — environment
    `chadapa` อนุญาตโดเมน Supabase แล้ว (อ่านด้วย anon key ได้ทุก session) แต่ Playwright ใน sandbox โหลด
    `cdn.jsdelivr.net` (supabase-js) ไม่ได้ ต้อง route ไปไฟล์ local
  - **กฎ GRANT ของ Supabase (ถาวร, ผู้ใช้สั่งใส่ 2026-10-22) — ทุก migration ที่สร้างตาราง/ฟังก์ชันใหม่ใน `public` ต้องเขียน GRANT/REVOKE ชัดเจนเองเสมอ ห้ามพึ่งค่าเริ่มต้นของ Supabase:**
    1. **ฟังก์ชันใหม่ทุกตัว** — Supabase ให้ `execute` กับ `anon`/`authenticated` อัตโนมัติ `revoke ... from public` อย่างเดียวไม่พอ (เคยพลาดจริง: anon เรียก `admin_log` เขียน audit ปลอมได้) —
       ต้อง `revoke all on function ... from public, anon, authenticated;` ก่อน แล้ว `grant execute ... to <role ที่ต้องการจริง>` เท่านั้น (`authenticated` สำหรับ RPC ที่ตรวจ `has_perm`/`auth.uid()` ข้างใน,
       `anon` เฉพาะที่ตั้งใจเปิดสาธารณะจริง เช่น `lab_login_list`, `service_role` สำหรับงานเบื้องหลัง) — ฟังก์ชัน internal (`*_resolve_email`, `*_prep_take`, helper) ไม่ grant ให้ใครนอกจากเจ้าของ
    2. **ตารางใหม่ทุกตาราง** — เปิด RLS (`enable row level security`) + policy ครบ แล้ว `grant select` ให้ `anon`/`authenticated` เองเฉพาะตารางที่อ่านสาธารณะ และ `grant insert/update/delete` ให้ `authenticated` เฉพาะที่
       policy คุมสิทธิ์ไว้แล้ว — ตารางที่เขียนผ่าน RPC อย่างเดียวไม่ grant สิทธิ์เขียนตรงให้ role ใดเลย (เปลี่ยนค่าเริ่มต้นของ Supabase ที่อาจเปิด Data API ให้อัตโนมัติไม่ได้ จึงเขียนเองเสมอ)
    3. **ตรวจหลังรันทุกครั้ง** (ก่อนบอกผู้ใช้ว่าเสร็จ) ด้วย `has_function_privilege('anon', 'public.fn(args)', 'execute')` / `has_table_privilege('anon', 'public.tbl', 'insert')` และเรียกด้วย anon key จริงอีกรอบ —
       ผลต้องตรงกับที่ตั้งใจ (anon เขียน/เรียกฟังก์ชันที่ไม่ได้เปิดสาธารณะต้อง permission denied)
    4. เขียนกฎนี้ไว้ในไฟล์ migration เองด้วย (ไม่ใช่แค่รันผ่าน API) เพื่อให้ reproducible — ไฟล์ migration ใหม่ให้ Session Data Entry เป็นฝ่ายออกเลขลำดับ (ดูหัวข้อ "การแบ่ง Session")
  - **สิ่งที่ผู้ใช้ต้องทำเองครั้งเดียวสำหรับผัง Process (Claude ทำแทนไม่ได้ ไม่มีบัญชี Supabase):** รัน
    `migrations/0002_process_flow.sql` แล้ว `seed/process_flow_seed.sql` ใน SQL Editor ของ Supabase
    project เดียวกับที่ตั้งไว้สำหรับผัง Organization/ระบบล็อกอินอยู่แล้ว (ไม่ต้องสร้าง project ใหม่ ไม่ต้อง
    แตะ Auth/Edge Function/secret ใดๆ เพิ่ม — ทั้งหมดนั้นตั้งไว้ครั้งเดียวตอน migrate ผัง Organization
    แล้วใช้ร่วมกันได้เลย) — **ห้าม push โค้ดฝั่ง Process รอบนี้ขึ้น `pages` ก่อนขั้นตอนนี้เสร็จ** ไม่งั้นหน้า
    BU102 Process จะขึ้นกริดว่างเปล่าบนเว็บจริง (ตาราง `process_*` ยังไม่มี/ไม่มีข้อมูล)
  - **`migrations/0003_process_main_dept.sql` + `seed/process_main_dept_seed.sql` (ใหม่, รันครั้งเดียว
    เพิ่มหลัง 0002/seed เดิมข้างบน — Claude ทำแทนไม่ได้เหมือนกัน):** ขยาย `process_roles.dept` check
    constraint จาก `in ('rd','prod')` เป็น `in ('rd','prod','main')` (หา constraint เดิมด้วย
    `pg_constraint`/`pg_get_constraintdef` แบบ dynamic แทนเดาชื่อ เพราะเป็น inline check ไม่มีชื่อระบุ
    เอง — Postgres auto-name ให้) แล้ว seed Role+node+connection ของ dept `'main'` ("กระบวนการหลัก") —
    ทำให้ Main Process เปลี่ยนจาก view ที่คำนวณ/dedupe จาก R&D+Production สด (ของเดิม) มาเป็น **dept
    ที่ 3 ที่มีข้อมูลจริงเป็นของตัวเองใน Supabase เท่ากับ rd/prod ทุกประการ** — ดูหัวข้อ "ผัง Process" ▸
    "Sub-tab" ด้านล่างสำหรับเหตุผล/รายละเอียดเต็ม — **ห้าม push โค้ดฝั่งนี้ขึ้น `pages` ก่อนขั้นตอนนี้เสร็จ
    เหมือนกัน** ไม่งั้น dropdown "Main Process" จะขึ้นกริดว่างเปล่า (ไม่มี Role dept `'main'` ให้กรองเจอ)
    ทั้งที่ R&D/Production ยังใช้งานได้ปกติ (ทั้งสองไม่ได้แตะต้องเลยในการ migrate รอบนี้) — verify
    migration+seed ทั้งคู่แล้วด้วย local Postgres จริงก่อนส่งให้ผู้ใช้ (constraint เก่าถูก drop/แทนที่ถูก,
    เดิม dept ผิดยังโดน reject, seed idempotent รันซ้ำได้ไม่พัง)
- **Header + เมนูซ้ายแบบใหม่ทุกหน้า + หน้า "สรุปกระบวนการ" (2026-10-16, ผู้ใช้แนบ mockup + ตอบ 4 ข้อ: ไม่ใส่กระดิ่งแจ้งเตือน / ชื่อ-ตำแหน่งจริง /
  ผู้ใช้จะส่งไฟล์โลโก้ / ทุกหน้ารวม Portal — "เข้าระบบได้ตั้งแต่หน้า Portal"):** **`app-header.js` (root, component กลาง)** สร้างเนื้อใน `<header class="app-header">`
  ทุกหน้า: ซ้าย = "Precise Bamboo Bioindustries" ลิงก์ไป Portal (**ชื่ออย่างเดียว ไม่มีโลโก้** — ผู้ใช้เปลี่ยนใจ 2026-10-16); ขวา = ปุ่ม `#auth-btn` "เข้าสู่ระบบ"
  (ยังไม่เข้าระบบ) หรือชิปผู้ใช้ `#app-user` (ไอคอน + ชื่อ + ตำแหน่ง + ▾) → เมนู: ชื่อ/อีเมล, "จัดการผู้ใช้" `#admin-link` (manage_users), "หน้าผู้กรอกข้อมูล"
  `#entry-link` "ข้อมูล LAB / Production" (โชว์เมื่อ `lab_whoami` หรือ `prod_whoami` ของบัญชีนั้นตอบสำเร็จ — ดูหัวข้อ "เข้าหน้ากรอกข้อมูลด้วยบัญชีเว็บ"; เดิมตาม lab_entry/lab_view/prod_entry แล้วทุกบัญชีที่ล็อกอิน, เก็บ `psl-entry-email`), "ออกจากระบบ" — ลิงก์เปิดแท็บใหม่ — **กล่องล็อกอิน `#auth-dialog` ถูกย้ายจาก markup
  ของ BU มาสร้างใน app-header.js** (หน้าไหนมี header ก็เข้าระบบได้) — โหลดหลัง supabase-client.js และ**ก่อน** flow-engine.js; flow-engine.js
  `applyEditorState()` เรียก `window.pslHeaderSync()` (โค้ดปุ่ม/ลิงก์/กล่องล็อกอินเดิมใน flow-engine.js ลบแล้ว), หน้าที่ไม่มี flow-engine ใช้ `pslOnAuthChange`
  ที่ app-header.js ตั้งเอง + `pslAuthReady.then` — `--app-header-h` วัดใน app-header.js แล้ว (ย้ายจาก flow-engine.js) — **ชื่อ/ตำแหน่ง** อ่านจาก RPC
  `my_profile()` (`display_name`, `position`, `roles`) — **RPC + คอลัมน์ `profiles.position` + ช่องกรอกในหน้า Admin เป็นงานของ Session Admin (ส่งให้ผู้ใช้ไปสั่งแล้ว)**;
  ระหว่างยังไม่มี RPC ใช้ `profiles.display_name` (แถวตัวเอง) หรือชื่อหน้า @ ของอีเมล + บรรทัดล่างเป็นอีเมล — **เมนูซ้าย** (BU101–104): ป้าย "Navigation",
  ไอคอน + ข้อความ, ใช้งานอยู่ = พื้นฟ้าอ่อน/ตัวน้ำเงิน `--app-accent:#2563EB` (ตัวแปรใน `.app-shell`), BU102 มีลิงก์ "รายงาน" (= Management Report เดิม, ไอคอนสี่เหลี่ยมน้ำเงิน
  `.app-nav-ext`) — **เมนู "ข้อมูลกระบวนการ" ถูกลบ** — เนื้อหาย้ายไปหน้าใหม่ **`BU102/process-summary.html`** ("สรุปกระบวนการ: 102 …", `views/report-view.html`
  ลบแล้ว) เปิดจากปุ่ม `#process-summary-btn` "สรุปกระบวนการ" (`a.btn.org-tool-btn` ข้าง Export PDF, แท็บใหม่) ที่สร้างเมื่อ `FLOW_CONFIG.summaryPage` มีค่า
  (BU102 เท่านั้น) — หน้านี้ไม่มี `#flow-grid`: flow-engine.js `summaryOnly` โหลดข้อมูลผังแล้วเรียก `renderReportOverview()` ตรง (`setFocus` guard grid null)
  — Portal / Management Report / สรุปกระบวนการ / lot-detail ห่อด้วย `.app-shell` + header + `<main class="app-main app-main-solo">` (ไม่มีเมนูซ้าย; lot-detail
  `.is-wide` gutter แคบ; lot-detail โหลด supabase-client.js เพิ่มเพื่อเข้าระบบได้) — `html body:has(.app-shell){margin:0; padding:0}` (เดิมเหลือ margin 8px
  เหนือ header) — `body.rr-mgmt{--app-header-h:0px}` ลบแล้ว — หน้า Admin (Session Admin) ยังใช้ markup หัวเดิม (`.app-header-sep/.app-header-bu` CSS คงไว้)
  จนกว่าแท็บนั้นจะเปลี่ยนมาใช้ app-header.js — LAB/Production/Entry มีหัวของตัวเอง (แท็บกรอกข้อมูล)
  — **ปุ่ม "← กลับหน้า Portal"** (`a.app-back-link`, ตัวเล็กสีเทา hover น้ำเงิน) เป็นลูกตัวแรกของ `.app-main` ใน BU101–104 (อยู่เหนือหัวหน้า/แท็บของทุก view, ผู้ใช้แนบภาพ)
  — หน้าแยกที่เปิดแท็บใหม่ (Management Report/สรุปกระบวนการ/lot-detail) ยังไม่มีปุ่มนี้
  — **dropdown "เลือกพื้นที่" (`#phase-focus-select`) ของผังกระบวนการถูกลบแล้ว (ผู้ใช้สั่ง 2026-10-16)** — `buildPhaseTabs()` ใน flow-engine.js
  ซ่อน `.focus-tabs[data-group="phase"]` แล้ว `setPhase('all')` (ทุกพื้นที่สีเต็มเสมอ และล้างค่าที่จำไว้ใน localStorage `psl:<BU>:phase`) — BU ที่ไม่มี
  `hasProcessDb` ยังเป็นปุ่มพื้นที่แบบเดิม (ตอนนี้ไม่มี BU ไหนแล้ว) — dropdown กระบวนการ (Main/Cycle) ยังอยู่
- **เมนู "กลุ่มการผลิต" (Cell > Flow > Flexible) ของ BU102 (2026-10-19, ผู้ใช้อนุมัติร่าง + สั่ง "ทำจริงขึ้นเว็บได้เลย" — เฉพาะ BU102 ก่อน):**
  เมนูซ้าย `data-view="cells"` ต่อจาก "ผังกระบวนการ" → `BU102/views/cells-view.html` (`#cells-view`, โหลดด้วย `pslLoadView`) + engine
  **`production-cells.js`** (root, โหลดหลัง org-chart.js, no-op ถ้าไม่มี `#cells-view`) — **หน้าเดียว ไม่มีแท็บ** (ผู้ใช้สั่งรวม): หัว `.org-page-head`
  + ป้าย `#cells-updated` + สวิตช์ ทั่วไป/แก้ไข (`.org-mode-toggle.cl-mode`) + "บันทึก", การ์ด 4 ใบ (Cell ทั้งหมด / ขั้นตอนที่จัดเข้า Cell / กำลังผลิตของทั้งสาย
  = Cell ที่ต่ำที่สุด / คอขวด), แถบ "Flow: A → B → …" + ช่อง "เป้าหมายส่งมอบ (ขวด/สัปดาห์)", แล้วกล่อง Cell (`.cl-card`, กริด 3 คอลัมน์) แสดง ขั้นตอน/
  กำลังผลิต/ภาระงาน %/คน/ทีม/อุปกรณ์/รองรับ (Main, C1–C3, กิ่งพันธุ์, เมล็ด) — ภาระงาน = เป้าหมาย ÷ กำลังผลิต (>100% = คอขวด กรอบแดง, 85–100% ใกล้เต็ม) —
  **กดกล่อง = หน้ารายละเอียดในแท็บเดิม** (`#cells-detail`, ปุ่มกลับ): การ์ด 4 ใบ + ตารางขั้นตอน (ชื่อขั้น/เลนจากผัง Main สด, ระยะเวลาจาก `PSL_PROCESS_PLAN.main`),
  อุปกรณ์, คน/ทีม, Flow (Cell ก่อน/หลัง + ↺ Cell ที่มี 10A วนกลับ Cell ที่มีขั้น 6), Flexible — โหมดแก้ไข: "+ เพิ่ม Cell" + "แก้ไขข้อมูล Cell" → modal `#cells-modal`
  (ชื่อ, ลำดับใน Flow, ขั้นตอน [ขั้นที่ Cell อื่นใช้แล้วกดไม่ได้], อุปกรณ์หลายแถว, ทีม + ตำแหน่งหลายแถว, กำลังผลิต, เวลาปรับเปลี่ยน, Flexible, หมายเหตุ, ลบ Cell) —
  แก้แล้วเป็นร่างในเครื่องจนกด "บันทึก" (`beforeunload` เตือนด้วย `pslCells.isDirty()`) — ระยะเวลาต่อรอบคำนวณจากแผน ไม่ได้เก็บ — ค่าที่ไม่มีขึ้น "—"/"ยังไม่มีข้อมูล"
  — **ข้อมูล:** `supabase/migrations/0019_production_cells.sql` (**Session เว็บหลักสร้างเอง ผู้ใช้อนุมัติเลข 0019 — Session ส่วนกรอกข้อมูล (ปัจจุบันคือ Data Entry) ใช้ 0020 ต่อ; รันบน Supabase จริงแล้ว**):
  `process_cells` (bu,id,seq,name,steps text[],equipment jsonb [{name,kind,qty,note}],team,members jsonb [{role,count,shift}],capacity_week,flex text[],changeover_min,note)
  + `process_cell_meta` (bu, weekly_target, updated_at) — อ่านสาธารณะ, เขียน `has_perm('process_edit', bu)` (**ใช้สิทธิ์แก้ผังกระบวนการเดิม ผู้ใช้เลือก**) —
  RPC `publish_process_cells(p_bu, p_cells, p_target)` security invoker เขียนทับทั้งก้อน + กันขั้นซ้ำข้าม Cell, anon execute ไม่ได้ — ตั้งต้น BU102 5 Cell
  ชื่อ+ขั้นตอนอย่างเดียว (A เพาะเลี้ยงเริ่มต้น 1–4 / B ขยายพันธุ์ Sub-culture 5–9 / C คัดแม่พันธุ์ & เร่งราก 10A–10B / D ปรับสภาพ 11–13 / E อนุบาลถุงดำ 14–16)
  ส่วนอื่นว่างให้ทีมกรอก — hook ใน flow-engine.js: `render()` เรียก `pslCells.refreshSteps()`, `pslSyncEditToolbar()` เรียก `pslCells.sync()`, `pslMainStages()` เพิ่ม `lane`
  — CSS กลุ่ม `cl-*` ใน style.css (ก่อนบล็อก Admin, layout เท่านั้น) — ไม่มี Realtime (เปิดหน้าใหม่ถึงเห็นที่คนอื่นบันทึก)
  — **ปรับตามภาพผู้ใช้ (2026-10-19 รอบ 2):** หัว = ชื่อหน้าซ้าย + ป้าย `#cells-updated` ขวาแถวเดียวกัน, ใต้หัวเป็น `.org-toolbar.is-v2.cl-toolbar`
  (สวิตช์ใหญ่แบบหน้าผังองค์กร ซ้าย / ปุ่มบันทึก-แก้ไขข้อมูล Cell ขวา; ซ่อนทั้งแถบถ้าไม่มีสิทธิ์ process_edit; `.cl-toolbar` ไม่ sticky), ไอคอนเมนูเป็นวงกลมมี 3 จุด (ตามภาพผู้ใช้ รอบ 3; เดิมกล่องลูกบาศก์),
  Flow ใช้ลูกศร SVG (ไม่มีข้อความวนกลับต่อท้าย), "ยังไม่มีข้อมูล" ไม่เอียง, ลิงก์ "ดูรายละเอียด ›" ขีดเส้นใต้ — **หน้ารายละเอียด Cell:** ปุ่ม "← กลับภาพรวมกลุ่มการผลิต"
  (`button.app-back-link.cl-back`) แทนที่ "กลับหน้า Portal" ตำแหน่งเดียวกัน (CSS `:has()` ซ่อน `.app-main > .app-back-link` เมื่อ `#cells-detail` แสดง) —
  กระดิ่งแจ้งเตือนในภาพไม่ได้ใส่ (ผู้ใช้เคยเลือกไม่ใส่ + ยังไม่มีระบบแจ้งเตือน)
  — **เส้นเชื่อม Cell + สีประจำ Cell (2026-10-19 รอบ 3, ผู้ใช้แนบภาพ):** `drawLinks()` ใน production-cells.js วาด SVG `#cells-links` (`.cl-links`,
  absolute ใน `.cl-grid` ที่เป็น `position:relative`, `pointer-events:none`) ต่อ Cell ตามลำดับ Flow: แถวเดียวกัน = ลูกศรแนวนอนขอบขวา→ขอบซ้าย,
  ขึ้นแถวใหม่ = ลงจากขอบล่างกลางการ์ด → แนวนอนกลางช่องว่าง → ลงเข้าขอบบนกลางการ์ดถัดไป (1 คอลัมน์ = เส้นดิ่ง) — สีน้ำเงิน `--app-accent`,
  ไม่นับการ์ด "+ เพิ่ม Cell" — วาดใหม่ทุก `renderList()` + `ResizeObserver` บนกริด (ครอบคลุม resize/ฟอนต์/เปิดเมนูจากซ่อน) — gap กริด 56px 52px (มือถือ row 40px)
  — `PALETTE` = 10 สีโทนหม่น สลับร้อน/เย็น ผูกกับลำดับใน Flow (คงที่ทุกครั้งที่เปิด ไม่สุ่มใหม่ทุกครั้ง)
  — **รอบ 4 (ผู้ใช้แนบภาพโหมดทั่วไป/แก้ไข + ตอบ 3 ข้อ: ลูกศรทั้ง 2 โหมด / คงสีสุ่มโทนหม่น / ▾ = สำรอง-คืนค่า):** กริด gap 80px 88px, เส้นเชื่อม
  สี `--brand` หัวลูกศรแบบเปิด — การ์ดเป็น `div.cl-card[role=button][tabindex=0]` (Enter/Space เปิดรายละเอียด) เพื่อใส่ปุ่มในการ์ดได้ — **โหมดแก้ไข:** มุมขวาล่างการ์ด
  = `.cl-card-tools` ดินสอ `.qwp-icon.is-blue` (`data-cl-edit` → modal แก้ไข) + ถังขยะ `.qwp-icon.is-red` (`data-cl-del`, confirm แล้วลบเป็นร่าง) แทน "ดูรายละเอียด ›";
  การ์ด "+ เพิ่ม Cell" เส้นประ ไอคอนวงกลมบวก ตัวเทา — **ปุ่ม "บันทึก ▾"** สร้างจาก `button.cl-save` ใน JS เป็น `.proc-save-split.org-save-split.cl-save` (component เดียวกับหน้าผังองค์กร):
  `data-cl-save` / `data-cl-caret` → เมนู สำรองข้อมูล (ดาวน์โหลด `BU102_cells_backup_YYYY-MM-DD.json` = `{type:'psl-cells-backup', version:1, bu, savedAt, weekly_target, cells}`
  ของข้อมูลที่บันทึกแล้วเท่านั้น) / คืนค่าจากไฟล์สำรอง (confirm → `publish_process_cells` → โหลดใหม่) — ไฟล์สำรองแยกจากไฟล์สำรองผังกระบวนการ/องค์กร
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
- **Section/Role/กล่อง/เส้นเชื่อมของผัง Process เพิ่ม/แก้ไข/ลบได้ทั้งหมดตอน runtime** — กลไกเบื้องหลัง
  (state model, `render()`, publish) ย้ายไป Supabase หมดแล้ว ดูหัวข้อ **"ผัง Process"** ด้านล่าง
  สำหรับรายละเอียดเต็ม (ไม่มี `shiftRows`/`zoneForRow`/`replayZones`/`removedNodes`/`boxMoves`/
  `addedBoxes`/`connEdits`/`applyShapeTemplateToNode` หรือ diff-over-static-HTML ใดๆ หลงเหลืออยู่แล้ว
  — ทั้งหมดนี้ถูกแทนที่ด้วยการ mutate array แล้วเรียก `render()` ใหม่ทั้งกริดเหมือนผัง Organization)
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
  — **level management (แก้ชื่อ/+เพิ่มกล่อง) ผ่านมาแล้ว 2 ตำแหน่ง:** รอบแรกอยู่ที่ header ของแต่ละแถวเลเวล
  (สมัยผังยังเป็นแถวแนวนอน) รอบสองย้ายมาเป็น strip แยกต่างหากด้านบนผัง (`levelManagerHTML()`, class
  `.org-level-manager` > `.org-level-manager-row` ต่อเลเวล) เพราะ tree แบบ compact ไม่มี "1 เลเวล = 1
  แถวแนวนอน" ให้แขวนปุ่มพวกนี้ไว้ที่เดียวอีกต่อไป — **ตอนนี้ย้ายมาอยู่รอบที่ 3 (ปัจจุบัน) คือใน sticky
  gutter label เอง ต่อท้ายชื่อเลเวลทันที** ตามคำขอผู้ใช้ที่ส่งภาพวงตรงจุดพร้อมลายมือ "แก้ชื่อ"/"+เพิ่มกล่อง"
  มาให้ ("ตัดที่กากบาทออกแล้วเอาปุ่มแก้ชื่อและเพิ่มกล่องไปใส่ไว้หลังชื่อเลย") — เหตุผลที่ทำได้ตอนนี้: gutter
  band (`.org-level-band`/`.org-level-tab`, ดู `drawLevelGuides()`) ที่เพิ่งสร้างไว้ก่อนหน้านี้ (เพื่อแก้ปัญหา
  ชื่อเลเวลถูกทับ) ก็ track ตำแหน่ง Y ของแต่ละเลเวลแม่นยำอยู่แล้วโดยตัวมันเอง จึงเป็นที่แขวนปุ่มที่ดีกว่า strip
  แยก ไม่ต้องมี element คนละก้อนสองที่ให้ดูแลอีกต่อไป — **`levelManagerHTML()` ถูกลบทิ้งทั้งฟังก์ชัน** (ไม่ใช่
  แค่ซ่อน) `render()` ไม่ prepend อะไรก่อนตัวผังแล้ว, `wireCards()` ไม่มี wiring ของ
  `.org-level-manager-row` อีกต่อไป — ปุ่มยังทำงานแบบเดิมทุกอย่าง (`renameLevel`/`openAddDialog`, ไม่มี
  `removeLevel` อยู่แล้วตั้งแต่ก่อนหน้านี้เพราะล็อก 3 ระดับตายตัว) แค่หา `levelId` จาก
  `data-level-id` attribute บนปุ่มเองตรงๆ (ไม่ต้อง `.closest()` หา parent row อีกต่อไปเพราะปุ่มอยู่ใน
  `.org-level-tab-tools` เดียวกับ label เลย) — `drawLevelGuides()` เป็นคน render+wire ปุ่มพวกนี้เอง
  ทุกครั้งที่มันรัน (ซึ่งคือทุกจุดที่ redraw: `render()`/resize/scroll/`document.fonts.ready`/
  `window.pslOrg.redraw`) เพราะมันเขียนทับ `#org-level-guides` ทั้งก้อนทุกครั้งเหมือน `render()` เขียนทับ
  `tree.innerHTML` — ปุ่มเก่าที่ผูก listener ไว้ก่อนหน้าจะหายไปพร้อม element เดิมเสมอ ต้อง wire ใหม่ทุกรอบ
  — **root (`levels[0]`, "Top Management") ยังไม่มีปุ่ม "+ เพิ่มกล่อง" เหมือนเดิม** (`isRoot` guard ใน
  `drawLevelGuides()` เช็คจาก index ในลูป `LEVELS.forEach(function(lvl, idx){...})` ตรงๆ แทนที่จะ derive
  จาก DOM structure แบบเดิม) มีแต่ "แก้ชื่อ" — ตรงกับ invariant เดิมที่ root แก้ได้แต่ชื่อ/มีกล่องเดียวเสมอ
  — **`.org-tree`'s reserved left gutter (`padding-left`) ขยายจาก 180px เป็น 340px** เพราะตอนนี้ gutter
  ต้องมีที่พอสำหรับ label + ปุ่ม "แก้ชื่อ" + ปุ่ม "+ เพิ่มกล่อง" เรียงกันแนวนอน ไม่ใช่แค่ label เดี่ยวๆ เหมือน
  ก่อน (`.org-level-band` เปลี่ยนจาก `width:150px` คงที่ + child positioned แยกกัน มาเป็น flex row
  ธรรมดา ให้ปุ่มไหลต่อท้าย label อัตโนมัติไม่ว่า label จะยาวแค่ไหน) — เพิ่ม `pointer-events:auto` ให้
  `.org-level-band` ด้วย (จำเป็นเพราะ parent `#org-level-guides` ทั้งก้อนเป็น `pointer-events:none`
  ตั้งแต่ต้น กันไม่ให้ guide layer บังคลิกทับกล่อง/เส้นที่อยู่ z-layer เดียวกัน — ปุ่มที่เพิ่งย้ายเข้ามาไม่ได้
  auto ได้ pointer-events กลับมาเองถ้าไม่เปิดไว้ตรงนี้) — **จอมือถือ (`@media max-width:600px`) กันไว้
  แยก:** ไม่ขยาย gutter ตามไปเป็น 340px (แคบเกินไปสำหรับจอโทรศัพท์) แต่ให้ `.org-level-band` สลับเป็น
  `flex-direction:column` แทน (label อยู่บน ปุ่มอยู่ใต้ ห่อบรรทัดได้ด้วย `flex-wrap` บน
  `.org-level-tab-tools`) คง gutter ไว้ที่ 150px เดิมเหมือนก่อนรอบนี้เลย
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
  — ปุ่มแก้ไขทั้งหมดกันไว้หลัง `window.pslIsEditor()` **อย่างเดียว** — **ไม่มีโหมด "แก้ไของค์กร"/
  `#org-tree[data-editing]`/`#edit-org-btn` แยกต่างหากอีกต่อไปแล้ว** (ลบทั้งปุ่มและฟังก์ชัน
  `window.pslOrg.toggleEditMode()`/`forceEditOff()`/`editing()` ทิ้งทั้งหมดพร้อมกับที่ผัง Process ตัด
  โหมด "แก้ไขผัง" ทิ้ง ตามคำขอผู้ใช้เดียวกันที่ต้องการให้ล็อกอินแล้วแก้ไขได้ทันทีทั้ง 2 หน้า) — `canEdit`
  ใน `renderNodeDetailView()`/`render()` ของ org-chart.js เหลือแค่ `isEditor()` เฉยๆ (จากเดิม
  `isEditor() && editing()`) — `window.pslOrg.syncToolbar()` (เดิมทำหน้าที่ toggle ปุ่ม
  `#edit-org-btn`/`#org-publish-btn` ด้วยตัวเอง) ตอนนี้แค่เรียก `render()` เพื่อ re-render ทั้งผังให้
  `canEdit` สะท้อนสิทธิ์ปัจจุบัน — การซ่อน/แสดงปุ่ม `#org-publish-btn` เองเป็นหน้าที่ของ
  `[data-editor-only]` sweep ใน `applyEditorState()` (flow-engine.js) เหมือนปุ่ม publish/backup/
  restore ของผัง Process ทุกประการ ไม่ต้องมี logic แยกใน org-chart.js อีก — `pslSyncEditToolbar()`
  (ของผัง Process) เรียก `window.pslOrg.syncToolbar()` ต่อท้ายเสมอ — `window.pslOrgIsDirty()` ถูกรวม
  เข้ากับ `beforeunload` เดิมของผัง Process แล้ว (เตือนถ้าแก้ค้างฝั่งไหนก็ได้) — **บันทึกขึ้นเว็บเรียก
  `publish_org_chart` RPC ผ่าน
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
- **ผัง Organization กลับมามีสวิตช์ "ทั่วไป"/"แก้ไข" อีกครั้ง — เฉพาะหน้านี้เท่านั้น, กลับคำจากการตัดสินใจ
  เดิม (ดูหัวข้อ "ปุ่มแก้ไขทั้งหมด...ถูกกันไว้หลัง `window.pslIsEditor()` อย่างเดียว" ด้านบน ที่ยังใช้ได้
  เต็มที่กับหน้าอื่นทั้งเว็บ รวมถึงปุ่ม "บันทึกขึ้นเว็บ"/"สำรองข้อมูล"/"คืนค่า" ของหน้านี้เองด้วย):**
  ผู้ใช้ส่งภาพหน้าจอจริงของเว็บ 2 ภาพ (ไม่ใช่ mockup ที่วาดขึ้นใหม่ — timestamp "อัปเดตล่าสุด" ในภาพตรงกับ
  วันที่ทดสอบจริง) ภาพหนึ่งเป็นโหมด "ทั่วไป" อีกภาพมีลายมือเขียนด้วยปากกาแดง "แก้ไข" วงปุ่ม/องค์ประกอบที่ต้อง
  ต่างจากเดิม พร้อมถามตรงๆ ว่า "ต้องให้ข้อมูลอะไรเพิ่มเติมเพื่อให้แก้ตรงตามแบบ" — ถามยืนยัน 4 คำถามผ่าน
  AskUserQuestion ก่อนเริ่มแก้ (ตามกฎข้อ 6 ของหัวข้อ "วิธีสั่งงานแก้ UI/UX" ด้านบน เพราะเสี่ยง revert
  การตัดสินใจก่อนหน้านี้โดยตรง) ได้คำตอบชัดเจนทั้ง 4 ข้อ:
  1. **มีสวิตช์แยกจริงบนหน้าเว็บ** (ไม่ใช่แค่ 2 สถานะก่อน/หลังล็อกอินแบบที่เคยตัดสินใจไว้)
  2. **ต้องการนับซ้อนได้ถึง "4 ระดับ"** พร้อมให้ระดับที่ 3 ("ทีม") มีปุ่ม "+" ของตัวเองด้วยเหมือนระดับบน
  3. ป้ายคำ "Business Manager"/"DEPARTMENT" **คงที่ตามระดับ** (level 0/1 เท่านั้น, level 2+ ไม่มีป้าย)
  4. ปุ่ม "+" ที่มุมกล่อง = **เพิ่มลูกกล่องนี้ตรงๆ** (ไม่ต้องเลือก "สังกัดใต้" เองในฟอร์มอีก)
  — **ข้อค้นพบสำคัญระหว่างวางแผนข้อ 2 ที่ทำให้ไม่ต้องแตะ Supabase เลยสักบรรทัด:** ตรวจโค้ด `childrenOf()`/
  `branchHTML()` แล้วพบว่าการซ้อนกิ่ง (recursion) ไม่เคยเช็ค `node.levelId` เทียบกับ `LEVELS` เลยสักจุด —
  ใช้แค่ `parentId` chain ล้วนๆ มาตั้งแต่ต้น (`ไม่จำกัดความลึก` ตามที่บันทึกไว้แล้วในหัวข้อ tree redesign
  ด้านบน) — พิสูจน์ได้จากภาพจริงที่ผู้ใช้ส่งมาเอง: กล่อง "สายพันธุ์รุ่น" (nested ใต้ "R&D Lab" ซึ่งเป็น
  node ระดับ "ทีม" อยู่แล้ว) ปรากฏอยู่จริงบนเว็บ **โดยไม่มี level ที่ 4 อยู่ใน `org_levels` เลย** — สรุปคือ
  "สายพันธุ์รุ่น" มี `level_id` เดียวกับ "R&D Lab" (`'lvl-team'`) ไม่ใช่ level ใหม่ — 3 tier ที่ล็อกไว้
  (`org_levels` 3 แถว: Top Management/แผนก/ทีม) ยังคงล็อกอยู่เหมือนเดิมทุกประการ (ไม่มี add/remove-level
  UI กลับมา, ไม่ต้องรัน migration/seed SQL อะไรเพิ่มเลย) — "4 ระดับ" ที่ผู้ใช้เห็นในภาพคือ**ความลึกของการซ้อน
  กิ่งภายในทั้งหมด 3 tier เดิม** (root→แผนก→ทีม→ทีมซ้อนทีมอีกชั้น) ไม่ใช่ tier ที่ 4 ใหม่ — เข้าใจผิดจุดนี้
  ไปก่อนหน้านี้ในระหว่างวางแผน (คิดว่าต้องเพิ่มแถว `org_levels` ใหม่ + ให้ผู้ใช้รัน SQL เอง) แต่ตรวจโค้ดจริง
  ก่อนลงมือแล้วพบว่าไม่จำเป็นเลย จึงไม่ต้องรบกวนผู้ใช้เรื่อง SQL ในรอบนี้
  — **`orgMode` (module var ใหม่ใน `org-chart.js`, `'general'`/`'edit'`, default `'general'`, ไม่
  persist ข้ามการโหลดหน้า) + `orgCanEdit()` (= `isEditor() && orgMode==='edit'`)** แทนที่ `isEditor()`
  เดี่ยวๆ ในทุก local `canEdit` ของไฟล์นี้ (`render()`/`renderNodeDetailView()`/`drawLevelGuides()`/
  `nodeCardHTML()`) **เฉพาะไฟล์นี้เท่านั้น** — `isEditor()` เดี่ยวๆ ยังคงเป็นเงื่อนไขเดียวที่ใช้กับปุ่ม
  "บันทึกขึ้นเว็บ"/"สำรองข้อมูล"/"คืนค่า" (ผ่าน `[data-editor-only]` sweep ใน `applyEditorState()` ของ
  flow-engine.js อยู่ตามเดิม ไม่ได้แก้) และผัง Process ทั้งหน้าด้วย — ผู้ใช้ระบุขอบเขตชัดเจนว่าอยากได้แบบนี้
  แค่หน้า Organization เท่านั้น — สวิตช์เอง (`#org-mode-toggle`, ปุ่มพิลล์คู่ "ทั่วไป"/"แก้ไข" ใน
  `#org-toolbar`) render จาก `isEditor()` เท่านั้น (คนที่ไม่ได้ล็อกอินไม่เห็นสวิตช์เลย ค่า default จึงเป็น
  `'general'` เสมอสำหรับคนกลุ่มนี้ — ปลอดภัยโดยดีไซน์ ไม่มีทางเห็น UI แก้ไขได้โดยไม่มีสิทธิ์) — `logout`
  (auth state เปลี่ยนเป็นไม่ใช่ editor) รีเซ็ต `orgMode` กลับ `'general'` ทันทีใน `syncToolbar()` กันสวิตช์
  ค้างที่ "แก้ไข" ไว้ข้ามรอบล็อกอินถัดไป
  — **badge ป้ายระดับ** (`.org-node-badge`, "Business Manager" บน `levels[0]`'s กล่องเดียว, "DEPARTMENT"
  บนทุกกล่อง `levels[1]`, ไม่มีป้ายจาก `levels[2]` ลงไป) **แสดงตลอดเวลาไม่ว่าโหมดไหน ไม่ผูกกับ `canEdit`
  เลย** — ตรงกับภาพทั้ง 2 ที่ผู้ใช้ส่งมา (ทั้ง "ทั่วไป"/"แก้ไข" มีป้ายเหมือนกัน) derive จาก
  `levelIndex(node.levelId)` ล้วนๆ ไม่ใช่ field ใหม่ต่อ node ตามคำตอบข้อ 3 — คงที่ตาม tier เดียวกันทั้ง
  BU101/BU102 เพราะ `org-chart.js` เป็น engine กลาง BU-agnostic (ยืนยันด้วย Playwright แล้วว่า BU101's
  root ก็ขึ้น "Business Manager" เหมือนกัน)
  — **ปุ่ม "+" ต่อกล่อง** (`.org-node-add-btn`, มุมขวาบน overlap ขอบบนของการ์ดเหมือน badge ฝั่งซ้าย) —
  `canAddChild = canEdit` **เฉยๆ ไม่มีเงื่อนไข level อีกแล้ว** (ต่างจากที่วางแผนไว้ตอนแรกว่าต้องเช็ค
  `idx < LEVELS.length - 1` — เปลี่ยนใจหลังพบว่าไม่มี level ที่ 4 จริงตามข้อค้นพบด้านบน) ทุกกล่องกดเพิ่ม
  ลูกใต้ตัวเองได้เสมอไม่มีข้อยกเว้น รวมกล่องระดับ "ทีม" เองด้วย (ตรงตามคำตอบข้อ 2 ที่ต้องการให้ระดับ 3 มี
  ปุ่มนี้เหมือนระดับบน) — `window.pslOrg.openAddDialogFor(nodeId)` (ใหม่) เลือก level เป้าหมายจาก
  `LEVELS[idx+1]` ถ้ามี (root→แผนก, แผนก→ทีม เหมือนปุ่ม "+ เพิ่มกล่อง" เดิมที่ gutter) **ไม่งั้น fallback
  เป็น `node.levelId` ของตัวเอง** (กล่องระดับ "ทีม" เพิ่มลูกที่เป็น "ทีม" เหมือนกัน ไม่ใช่ tier ใหม่) —
  `openNodeDialog(mode, levelId, nodeId, forcedParentId)` เพิ่มพารามิเตอร์ที่ 4 ใหม่ (`forcedParentId`)
  เก็บไว้ใน `dlg.dataset.forcedParentId` แล้วซ่อน dropdown "สังกัดใต้" ไปเลยแทนที่จะพยายาม populate มัน —
  **เหตุผลที่ต้องข้าม dropdown แทนที่จะ preset ค่าใน `<select>` เฉยๆ:** dropdown เดิมสร้างตัวเลือกจาก
  `LEVELS[idx-1]` เสมอ (tier เหนือ levelId เป้าหมาย) ซึ่งผิดทันทีสำหรับกรณี same-tier fallback (เช่น เพิ่ม
  ลูกใต้ "R&D Lab" เอง — parent จริงคือ "R&D Lab" ที่อยู่ tier เดียวกับ levelId เป้าหมาย ไม่ใช่ tier "แผนก"
  เหนือมัน) `<select>.value = forcedParentId` ตอนนั้นจะเซ็ตไม่ติดเพราะไม่มี `<option>` ตรงเลย — แก้โดยอ่าน
  `dlg.dataset.forcedParentId` ตรงๆ ใน save handler แทน `fParent.value` เมื่อมีการ forced (ปุ่ม "+ เพิ่ม
  กล่อง" เดิมที่ gutter ไม่ผ่าน parameter นี้เลย ยังคงพฤติกรรม dropdown แบบเดิมทุกประการ) — หัวข้อ dialog
  (`dlgTitleEl.textContent`) เปลี่ยนเป็น `เพิ่มกล่องใต้ "<ชื่อกล่องที่กด>"` แทน `เพิ่มกล่อง` เฉยๆ เมื่อมี
  forcedParentId ให้เห็นชัดว่ากำลังจะเพิ่มไปไว้ใต้กล่องไหน (แทนที่การพึ่ง dropdown ที่ซ่อนไปแล้วบอก)
  — **"แก้ไขบทบาท" แทนที่ "ดูรายละเอียด" บนปุ่มเดียวกัน (`data-act="view-detail"`) เมื่อ `canEdit` เป็น
  true** — คลิกแล้วเปิด `#box-detail-overlay` เหมือนเดิมทุกประการ แต่ **ข้ามหน้า "ดู" ไปเปิดฟอร์ม "แก้ไข"
  โดยตรง** (`openNodeDetail(nodeId, startInEdit)` เพิ่มพารามิเตอร์ที่ 2 ใหม่ เรียก
  `renderNodeDetailEdit(node)` ทันทีแทน `renderNodeDetailView(node)` เมื่อ `startInEdit` เป็น true — ค่า
  ที่ส่งมาคือ `orgCanEdit()` ตอนคลิก ไม่ใช่ hardcode) กด "ยกเลิก" ในฟอร์มยังกลับไปที่ view mode ปกติเหมือน
  เดิมทุกประการ (ไม่ได้แก้ path นั้นเลย) — **ไม่ได้สร้าง action ใหม่แยกต่างหาก** ยังเป็นฟอร์มแก้ไขเดียวกัน
  ที่มีมาก่อนแล้ว (ชื่อกล่อง/ผู้รับผิดชอบ/รายละเอียดงาน/Stage) แค่เปลี่ยนจุดเข้าเท่านั้น
  — **CSS ใหม่:** `.org-mode-toggle` (พิลล์คู่ แบบเดียวกับ segmented control) `.org-node-badge`
  (พิลล์เล็กสีน้ำเงิน overlap ขอบบนซ้ายของการ์ด, `translateY(-50%)`) `.org-node-add-btn` (วงกลมพิลล์
  สีน้ำเงินมุมขวาบน overlap แบบเดียวกับ badge ฝั่งขวา) — `.org-node-card` เพิ่ม `border-left:4px solid
  var(--brand)` (แถบสีข้างซ้าย ตรงกับภาพจริงที่ผู้ใช้ส่งมา) และ class `.has-badge` (เพิ่ม `padding-top`
  เผื่อพื้นที่ให้ badge/ปุ่ม "+" ที่ยื่นล้ำขอบบนของการ์ด — ใช้ plain class แทน `:has()` selector เพื่อความ
  เข้ากันได้ที่กว้างกว่า) — ไม่ต้องแตะ `--brand`/token สีอื่นเลยเพราะสีน้ำเงินที่มีอยู่แล้ว (`#1B4F8A`)
  ตรงกับสีในภาพพอดี
  — **ข้อจำกัดที่ทราบแล้วแต่ยังไม่แก้ (นอกขอบเขตคำขอนี้):** ปุ่ม "เปลี่ยนสังกัด" ของกล่อง same-tier-nested
  (เช่น "สายพันธุ์รุ่น") ยังเปิด dropdown จาก `LEVELS[idx-1]` เหมือนเดิม (ให้ย้ายไปสังกัดใต้ "แผนก" เท่านั้น
  ไม่ใช่ "ทีม" อื่น) — ผู้ใช้ไม่ได้ถามเรื่องนี้ในรอบนี้ (คำถามที่ถามคือเรื่องปุ่ม "+" ไม่ใช่ "เปลี่ยนสังกัด")
  จึงยังไม่แก้ ถ้าต้องการให้ย้าย same-tier-nested node ไปสังกัดใต้ node "ทีม" อื่นได้ (ไม่ใช่แค่ "แผนก") ต้อง
  แจ้งเพิ่มแยกต่างหาก
  — ยืนยันด้วย Playwright แล้วว่า: ไม่ได้ล็อกอิน → สวิตช์ซ่อน, badge ยังโชว์, ปุ่ม "+" = 0; ล็อกอินแล้วยัง
  "ทั่วไป" → สวิตช์โชว์ (ค้างที่ "ทั่วไป") แต่ยังไม่มีปุ่ม "+"/ยังเป็น "ดูรายละเอียด"; สลับ "แก้ไข" → ทุกกล่อง
  (รวม root และกล่อง "ทีม" ทุกใบ) มีปุ่ม "+", ปุ่มเปลี่ยนเป็น "แก้ไขบทบาท"; กด "+" บน "R&D Lab" (กล่อง
  same-tier) → dialog หัวข้อ `เพิ่มกล่องใต้ "R&D Lab"`, dropdown ซ่อน, เพิ่มกล่องสำเร็จ, กล่องใหม่เองก็มี
  ปุ่ม "+" ต่อ (ซ้อนได้ไม่จำกัด); กด "+" บน root → dialog หัวข้อ `เพิ่มกล่องใต้ "ผู้จัดการ Business 102"`
  (ไปที่ tier แผนก ไม่ใช่ tier เดียวกับ root); กด "แก้ไขบทบาท" → overlay เปิดตรงเข้าฟอร์มแก้ไขทันที (มี
  textarea/input ให้เห็นเลยไม่ต้องกดอีกที); สลับกลับ "ทั่วไป" → ปุ่ม "+" หาย, กลับเป็น "ดูรายละเอียด" ทุก
  กล่อง — ทดสอบทั้ง BU102 (7 กล่อง synthetic รวม same-tier node) และ BU101 (2 กล่อง) ผลตรงกันทั้งคู่
- **แก้ไขรอบสอง (ทันทีหลัง deploy รอบแรกข้างบน) — ของจริงบนเว็บไม่ตรงกับภาพ 44/45 ที่ผู้ใช้ส่งมาแต่แรกเลย
  แม้จะผ่านคำถามยืนยัน 4 ข้อไปแล้วก็ตาม:** ผู้ใช้ส่งภาพหน้าจอเว็บจริงหลัง deploy (ภาพ 46) พร้อมข้อความตรงๆ
  "นี่คือ UI ที่คุณทำ ซึ่งแตกต่างจากที่ฉันบอกให้ทำตามมาก" — เทียบภาพ 44/45 กับของจริงอย่างละเอียดอีกรอบ (ไม่ใช่
  เชื่อความจำจากรอบแรก) พบ 4 จุดที่ต่างจริง แล้วถามยืนยัน 3 คำถามเพิ่มก่อนแก้ (เพราะ 2 ใน 4 จุดขัดกับสิ่งที่
  เพิ่งตอบไว้ในรอบแรกโดยตรง) ผู้ใช้ตอบว่า "ให้ตรงกับภาพที่ส่งไปทุกจุด" ทั้ง 3 คำถาม — สิ่งที่แก้:
  1. **ปุ่ม "+" ผิดขอบเขต — รอบแรกให้ทุกกล่องมีปุ่ม "+" (`canAddChild = canEdit` เฉยๆ) เพราะตีความ "ไม่จำกัด
     ความลึก" ผิดไปว่าต้องมีปุ่มทุกระดับด้วย ทั้งที่ภาพ 45 มีปุ่มแค่บน root + กล่องระดับ DEPARTMENT เท่านั้น**
     (กล่องระดับ "ทีม" ทุกใบ รวม same-tier-nested อย่าง "สายพันธุ์รุ่น" ไม่มีปุ่มนี้เลยสักใบ) — แก้กลับไปเป็น
     สูตรเดิมตั้งแต่ก่อนรอบแรก (`canAddChild = canEdit && idx > -1 && idx < LEVELS.length - 1`) ซึ่งพอดี
     ล็อกที่ 3 ระดับตายตัวอยู่แล้วจึงกันระดับสุดท้ายออกให้เองโดยอัตโนมัติ ไม่ต้องเพิ่มเงื่อนไขพิเศษ
  2. **ปุ่ม "เปลี่ยนสังกัด" เป็นปุ่มที่สองบนการ์ด — ภาพ 45 ทุกกล่องมีลิงก์เดียว ("แก้ไขบทบาท") ไม่เคยมีสองลิงก์
     เลยแม้แต่กล่องเดียว** — ตรวจโค้ด `samePlace(a,b)` (เงื่อนไข drag reorder) ก่อนตัดสินใจ พบว่า
     `a.levelId===b.levelId && a.parentId===b.parentId` ทั้งคู่ ทำให้ลากสลับตำแหน่งได้แค่กับ "พี่น้องสังกัด
     parent เดียวกัน" เท่านั้น **ไม่ใช่กลไกเปลี่ยน parent ข้าม branch แบบที่ปุ่ม "เปลี่ยนสังกัด" ทำ** — คือ
     ถ้าลบปุ่มทิ้งเฉยๆ จะเสียความสามารถ "ย้าย node ข้าม parent" ไปจากหน้าเว็บทั้งหมด ไม่มีทางทำได้จาก UI อีก
     เลย (ต้องแก้ตรง Supabase เท่านั้น) — **แก้โดยย้ายฟังก์ชันนี้เข้าไปพับรวมกับฟอร์ม "แก้ไขบทบาท" เดิมแทน**
     ไม่ใช่ลบทิ้งเฉยๆ: `renderNodeDetailEdit()` เพิ่มช่อง "สังกัดใต้" (`<select>`, non-root เท่านั้น, ตัวเลือก
     จาก `LEVELS[idx-1]` ชุดเดียวกับที่ dialog เดิมเคยให้เลือก) ต่อท้ายช่องรายละเอียดงาน — กด "บันทึก" แล้ว
     `parentId` เปลี่ยนพร้อมกับชื่อ/ผู้รับผิดชอบ/รายละเอียด/Stage ในการเรียกเดียว — **[ถูกแทนที่ 2026-12-19 — ดูหัวข้อ "ปุ่มลบกล่องบนการ์ด" ด้านล่าง] "ลบกล่องนี้" ก็ย้ายมาไว้
     ที่นี่ด้วยเช่นกัน** (ปุ่ม `.btn-ghost-danger` ต่อท้ายปุ่มยกเลิก/บันทึก, non-root เท่านั้น) เพราะเดิมปุ่มลบก็
     อยู่ใน `#org-node-dialog` เดียวกับ "เปลี่ยนสังกัด" — ถ้าย้ายแค่ reparent ออกไปแต่ทิ้งปุ่มลบไว้ในไดอะล็อกที่
     ไม่มีทางเปิดถึงอีกแล้ว (ไม่มีปุ่มไหนเรียก mode='edit' อีกเลย) จะเสียความสามารถ "ลบกล่อง" ไปจากหน้าเว็บ
     ทั้งหมดเช่นกันโดยไม่ได้ตั้งใจ — `#org-node-dialog`/`openNodeDialog()` เหลือหน้าที่เดียวคือ "+เพิ่มกล่อง"
     เท่านั้น (ลบ `mode` param, `window.pslOrg.openReparentDialog`, และ branch แก้ไข/ลบเดิมออกทั้งหมด
     เพราะไม่มี caller เหลือแล้ว — `deleteBtn`/`data-f-group="reparent-note"` ใน HTML markup ของ dialog
     ยังคงอยู่แต่ถูก hidden ตายตัวเสมอ ไม่ลบออกจาก HTML เพื่อลดจุดแก้ไฟล์ ถือเป็น dead markup ที่ปลอดภัย
     เหมือน `git-write` Edge Function ที่เก็บไว้เฉยๆ ในเอกสารนี้อยู่แล้ว)
  3. **แถบสีข้าง `border-left:4px solid var(--brand)` ที่การ์ด — ภาพทั้งคู่มีเส้นขอบบางสม่ำเสมอทุกด้าน
     ไม่มีแถบหนาด้านซ้ายเลย** — ลบ `border-left` override ออก เหลือ `border:1.6px solid var(--handover)`
     เดิมทุกด้านเท่ากัน
  4. **gutter ซ้ายมือ (`.org-level-band`/`.org-level-tab`, ป้าย "Top Management"/"Lab Tissue Cuture" ที่
     ผู้ใช้เห็นในภาพ 46 กินพื้นที่ซ้ายกว่า 250px) ไม่มีในภาพ 44/45 เลยสักจุด** — เป็นของเดิมที่มีอยู่ก่อนรอบแรก
     นี้แล้ว (สร้างไว้ตอนแก้ปัญหา "ชื่อเลเวลถูกทับ" ในรอบก่อนหน้าสุด) แต่ไม่เคยถูกตรวจสอบเทียบกับภาพ mockup
     รอบนี้เพราะรอบแรกเข้าใจว่าอยู่นอกขอบเขตคำขอ — เทียบภาพแล้วพบว่าต้องลบออกจริง: `drawLevelGuides()`
     เหลือแค่สร้าง `.org-level-divider` (เส้นบางคั่นเลเวล ยังอยู่ในภาพ 44 จริง) ไม่สร้าง band/tab/tools อีก
     ต่อไป — **"แก้ชื่อ" (rename level) ที่เคยอยู่ใน gutter นี้ ย้ายไปเป็นเมนูเล็กในแถบเครื่องมือบนสุดแทน**
     (`#org-rename-level-btn` ปุ่ม "แก้ชื่อระดับ" ข้าง mode toggle, editor+`แก้ไข` mode เท่านั้นถึงจะโชว์ —
     sync visibility ใน `drawLevelGuides()` เพราะเป็นจุดเดียวที่มี `canEdit`/`LEVELS` พร้อมใช้อยู่แล้วทุก
     render/สลับโหมด — คลิกแล้วกาง popover เล็กๆ ลิสต์ชื่อ 3 เลเวล กดแล้วเรียก `renameLevel()` เดิมเป๊ะ
     ไม่ได้แก้ logic การเปลี่ยนชื่อเองเลย แค่เปลี่ยนตำแหน่งปุ่มที่เรียกมัน) — ไม่ได้เติมไอคอนดินสอที่ badge ของ
     กล่องแบบที่เคยเสนอไว้ตอนถาม เพราะภาพ mockup ไม่มีไอคอนบน badge เลยทั้งสองโหมด การเติมไอคอนก็จะเป็นการ
     เบี่ยงจากภาพเหมือนกัน — `.org-tree{padding-left:250px}` ลดเหลือ padding สมมาตร (`10px 24px 30px`
     desktop, `10px 16px 30px` มือถือ) เพราะไม่ต้องกันที่ให้ gutter อีกแล้ว — CSS ของ
     `.org-level-band`/`.org-level-tab`/`.org-level-tab-tools` ถูกลบทิ้งทั้งหมด (ไม่ใช่แค่ไม่เรียกใช้)
  — ยืนยันด้วย Playwright สคริปต์ใหม่ (คนละไฟล์จากรอบแรก) เทียบกับภาพ 44/45 อีกรอบว่า: ไม่ได้ล็อกอิน →
  ทุกกล่องมีลิงก์เดียว ("ดูรายละเอียด"), ปุ่ม "+" = 0, ไม่มี gutter label เลย (`org-level-band`/
  `org-level-tab` = 0 element); ล็อกอิน+โหมด "แก้ไข" → ปุ่ม "+" มีแค่ 3 อัน (root + 2 DEPARTMENT, ไม่มีที่
  กล่อง "ทีม" เลยสักใบ), ทุกกล่องยังมีลิงก์เดียว ("แก้ไขบทบาท"); กด "แก้ชื่อระดับ" ในทูลบาร์ → popover ลิสต์
  3 เลเวล กดแล้วเปิด inline editor เปลี่ยนชื่อสำเร็จ; เปิด "แก้ไขบทบาท" ของกล่อง non-root → มีช่อง "สังกัดใต้"
  + ปุ่ม "ลบกล่องนี้" ครบ, เปลี่ยน "สังกัดใต้" แล้วบันทึก → กล่องย้าย branch จริง (ยืนยันด้วยเช็ค DOM nesting),
  กดลบ → กล่องหายจากผังจริง; เปิดกล่อง root → ไม่มีช่อง "สังกัดใต้"/ปุ่มลบเลย (ตรง invariant เดิม) —
  screenshot ที่ได้ตรงกับภาพ 44/45 ทั้งด้าน layout/จำนวนปุ่ม/ข้อความบนปุ่ม — ทดสอบ BU101 (engine เดียวกัน)
  ซ้ำอีกครั้งด้วย ผลตรงกัน (ปุ่ม "+" = 2 = root+1 dept, ไม่มีที่กล่องระดับทีม) — **บทเรียนสำหรับรอบต่อไปถ้ามี
  การแก้ UI จากภาพ mockup อีก: หลัง deploy แล้วต้องเทียบ screenshot จริงกับภาพต้นฉบับที่ผู้ใช้ส่งมาอีกรอบก่อน
  รายงานว่าเสร็จ ไม่ใช่เชื่อแค่ผลเทียบ logic ภายใน (Playwright assertion ผ่านไม่ได้แปลว่าตรงกับภาพ 100%
  ถ้า assertion เขียนจากความเข้าใจของตัวเองที่คลาดจากภาพไปแล้วตั้งแต่ต้น)**
- **ปุ่มลบกล่องบนการ์ด (2026-12-19, ผู้ใช้สั่ง — กลับคำจากรอบสองที่ย้ายปุ่มลบเข้าฟอร์ม "แก้ไขบทบาท"):**
  โหมด "แก้ไข" ทุกการ์ดที่ไม่ใช่กล่องบนสุด (`idx > 0`) มี `button.qwp-icon.is-red.org-node-del-btn[data-act="delete-node"]`
  (ไอคอนถังขยะ component กลางเดียวกับถังขยะบนกล่อง Process) ท้ายแถว `.org-node-actions` ชิดขวา (`margin-left:auto`) ตรงข้ามลิงก์ "แก้ไขบทบาท" —
  กด = `deleteNode(node)` ใน org-chart.js (`confirm` → ถ้ายังมีกล่องลูกขึ้นข้อความให้ย้าย/ลบลูกก่อน → ลบ + `markDirty()` + `render()`);
  **ฟอร์ม "แก้ไขบทบาท" (`renderNodeDetailEdit`) ไม่มีปุ่ม "ลบกล่องนี้" (`#org-detail-delete-btn`) แล้ว** เหลือ ยกเลิก/บันทึก — กล่องบนสุดไม่มีถังขยะเหมือนเดิม
- **แก้ไขรอบสาม — "Style ยังไม่ถูกต้อง ทั้งรูปแบบกล่อง เส้น" (ผู้ใช้แนบภาพ reference ขนาดใหญ่ของโหมด "ทั่วไป"
  มาอีกรอบ = ภาพ 44 ฉบับเต็ม):** รอบสองแก้แค่ "จำนวน/ตำแหน่งปุ่ม" แต่ไม่ได้เทียบ **หน้าตากล่องและเส้น** กับภาพ
  เลย — เทียบละเอียดรอบนี้พบว่าต่างทั้งหมด แก้ครบทุกจุด (`org-chart.js` + ส่วน Organization ของ `style.css`):
  1. **Badge ไม่ใช่พิลล์ลอยทับขอบบนการ์ด** แต่เป็น**แถบเต็มความกว้างอยู่ในการ์ด**ด้านบนสุด (`.org-node-head` >
    `.org-node-badge` flex:1) — ปุ่ม "+" (โหมดแก้ไข) เป็น**สี่เหลี่ยมเล็กต่อท้ายแถบเดียวกัน** ไม่ใช่วงกลมลอยมุมขวา
    (ลบ `.has-badge`/`position:absolute`/`translateY(-50%)` ทิ้งทั้งหมด)
  2. **สีน้ำเงินสด `--org-accent:#2563EB`** (ประกาศเฉพาะใน `.org-tree` ไม่แตะ `--brand` navy ของทั้งเว็บ) ใช้กับ
    แถบ badge/ปุ่ม "+"/บรรทัด "ผู้รับผิดชอบ"/ลิงก์ — ตรงกับภาพ ไม่ใช่ navy `#1B4F8A` เดิม
  3. **การ์ด:** ขอบ `1px var(--line)` จางๆ + เงานุ่ม + มุม 10px (ไม่ใช่ขอบน้ำเงินหนา 1.6px) — ลิงก์ "ดูรายละเอียด ›"/
    "แก้ไขบทบาท ›" **ชิดซ้ายล่าง ขีดเส้นใต้ มีลูกศร ›** (`.org-node-detail-chev`) สีน้ำเงิน ไม่ใช่ข้อความเทาชิดขวา —
    การ์ด root/DEPARTMENT สูงขั้นต่ำ 150px ลิงก์ติดขอบล่าง (`margin-top:auto`) การ์ดระดับทีมกะทัดรัด
    (`.is-tier-0/1/2` บนการ์ดเลือกขนาดตาม tier)
  4. **Layout กิ่งลูก:** เดิมลูกเรียงกึ่งกลางใต้แม่ ความกว้างเท่ากันทุกใบ — ภาพจริงคือ**ลูกเยื้องขวาจากขอบซ้ายของแม่
    แล้วยืดถึงขอบขวาเดียวกับแม่** (`.org-branch-children{padding-left:30px; align-items:stretch}`, ชั้นใต้
    DEPARTMENT เยื้อง 44px) คอลัมน์ DEPARTMENT กว้างคงที่ 300px (gap 28px — 3 คอลัมน์พอดีหน้าจอ ~1400px;
    330px เดิมที่ลองก่อนล้นจนคอลัมน์ที่ 3 โดนตัด)
  5. **เส้นเชื่อม:** สีน้ำเงิน (`--org-line`) แทนเทา — trunk ของกิ่ง**ลงจากขอบล่างของการ์ดแม่**ตรงช่องว่างระหว่าง
    ขอบซ้ายแม่กับขอบซ้ายลูก (`trunkX` = กึ่งกลางช่องนั้น) แล้วแตก spur เข้าขอบซ้ายลูกที่กึ่งกลางแนวตั้ง — แทนแบบเดิม
    ที่ออกจาก "ข้าง" การ์ดแม่ (ปัญหาเส้นโดนกล่องบังเดิมไม่กลับมา เพราะ trunk อยู่ใต้การ์ดแม่และซ้ายของลูกเสมอ —
    ยืนยันด้วย Playwright ว่าไม่มี segment ไหนผ่านใต้การ์ดใดเลย) — bus จาก root ไป DEPARTMENT แบบเดิม
  6. **ไม่มีเส้นคั่นระดับ (`.org-level-divider`) ในภาพเลย** — รอบสองเข้าใจผิดว่ามี (ที่เห็นคือ bus ของ connector)
    ลบออกแล้วทั้ง JS/CSS — `drawLevelGuides()` ตอนนี้ไม่วาดอะไรบนผังเลย เหลือแค่ sync ปุ่ม "แก้ชื่อระดับ"
  7. **DEPARTMENT ที่ไม่มีลูก** แสดง "ไม่มีส่วนงานย่อยเพิ่มเติม" (`.org-branch-empty`) กึ่งกลางพื้นที่ว่างของคอลัมน์
    ตามภาพ (คอลัมน์ Admin)
  — ไม่ได้แตะหัวหน้า ("PSL 102 Micropropagation Plantlet"/ป้าย "อัปเดตล่าสุด" ในภาพ) เพราะคำสั่งจำกัดไว้ที่
  กล่อง/เส้น — ยืนยันด้วย Playwright (fixture ข้อมูลเดียวกับภาพ: 3 แผนก, Admin ว่าง, "สายพันธุ์จีน" ซ้อนใต้ R&D Lab)
  screenshot ทั้งสองโหมดตรงกับภาพ 44/45, ฟังก์ชันเดิม (เพิ่ม/ย้ายสังกัด/ลบ/แก้ชื่อระดับ/สลับโหมด) ผ่านครบ, BU101 ผ่าน
- **ปรับเพิ่ม 3 ข้อหลังรอบสาม (ผู้ใช้ชมว่าแก้ได้ดี แล้วสั่งเพิ่มเป็นข้อ 1-2-3 พร้อมภาพการ์ด "R&D Lab" โหมดแก้ไข):**
  1. **ปุ่ม "+" ที่ระดับ 3 (ทีม) ด้วย** — `canAddChild = canEdit && idx > -1` (ทุก tier, กลับคำจากรอบสองที่ตัดระดับ
    ทีมออกตามภาพ 45 — ผู้ใช้สั่งเพิ่มตรงๆ รอบนี้) — การ์ดทีมไม่มีแถบ badge จึงวาง "+" สี่เหลี่ยมเล็ก**ท้ายแถวชื่อ**
    (`.org-node-titlerow`) ตามภาพ ส่วน root/DEPARTMENT ยังอยู่ท้ายแถบ badge เหมือนเดิม —
    `openAddDialogFor()` ใช้ `LEVELS[idx+1]` ถ้ามี ไม่งั้นใช้ `levelId` เดิมของกล่อง (ทีมซ้อนใต้ทีม, ไม่ต้องมี
    tier ที่ 4) — **แก้บั๊กที่ตามมาด้วยกัน:** dropdown "สังกัดใต้" ใน `renderNodeDetailEdit()` เดิมลิสต์แค่ tier
    ข้างบน ทำให้กล่องทีมที่ซ้อนใต้ทีมไม่มี parent จริงของตัวเองในลิสต์ → เบราว์เซอร์เลือก option แรกให้เอง →
    กด "บันทึก" แล้วกล่องถูกย้ายไปอยู่ใต้แผนกเงียบๆ — ตอนนี้ลิสต์ทั้ง tier ข้างบนและ tier เดียวกัน (แยก
    `<optgroup>` ตามชื่อระดับ) โดยตัดตัวเองและลูกหลานของตัวเองออก (กัน loop)
  2. **โหมด "ทั่วไป" ไม่แสดงรายละเอียดงาน (`node.detail`) บนการ์ด** — การ์ดใน tier เดียวกันสูงเท่ากันหมด
    (ยืนยันด้วย Playwright: 150/150/92px ทุกใบใน tier) — โหมด "แก้ไข" ยังแสดงเหมือนเดิม (คำสั่งจำกัดไว้ที่โหมด
    ทั่วไป) — เนื้อหาเต็มยังดูได้ใน "ดูรายละเอียด"
  3. **`.org-toolbar` sticky** — `position:sticky; top:var(--app-header-h)` (ชิดใต้ header ที่ sticky อยู่แล้ว
    แหล่ง offset เดียวกับ `.focus-bar` หน้า Process) พื้น `var(--paper)` + `z-index:20` กันการ์ดโผล่ผ่านช่องว่าง
    ระหว่างปุ่มตอนเลื่อนผ่าน — ยืนยันแล้วว่าหลังเลื่อนลง toolbar ค้างที่ y = ความสูง header พอดี
- **ปรับเพิ่ม 3 ข้อถัดมา (แถบชื่อระดับทุกกล่อง / สูงสุด 4 ระดับ / ปุ่มบันทึกเฉพาะโหมดแก้ไข):** ถามยืนยันก่อน
  2 ข้อ — แถบสีน้ำเงิน = "ชื่อของระดับทั้งระดับ" (ไม่ใช่ต่อกล่อง) และ "เพิ่มได้ 4 ระดับเท่านั้น ทุกกล่องมีแถบชื่อระดับ"
  1. **`#org-publish-btn` ซ่อนในโหมด "ทั่วไป"** แม้ล็อกอินแล้ว — เอา `data-editor-only` ออก (sweep ใน
    flow-engine.js ไม่แตะแล้ว) แล้ว sync `hidden = !orgCanEdit()` ใน `drawLevelGuides()` ทุก render/สลับโหมด
    (ปุ่มสำรอง/คืนค่าของหน้าไม่ได้แตะ ยังเป็น `data-editor-only` ตามเดิม)
  2. **แถบสีน้ำเงิน (`.org-node-badge`) = `LEVELS[idx].label` ทุกกล่องทุกระดับ** แทน "Business Manager"/
    "DEPARTMENT" ตายตัว — "แก้ชื่อระดับ" (`renameLevel()` เดิม) จึงเปลี่ยนแถบทุกกล่องในระดับนั้นพร้อมกัน —
    ข้อมูลจริงตอนนี้ label เป็น "Top Management"/"แผนก"/"ทีม" แถบจึงขึ้นตามนั้นจนกว่าผู้ใช้จะแก้ชื่อเอง
  3. **`MAX_LEVELS = 4` + ทุกกล่องอยู่ tier ตามความลึกจริงใน parentId chain** — ปุ่ม "+" มีที่ระดับ 1–3
    (ระดับ 4 ไม่มี), เพิ่มลูกไป `LEVELS[idx+1]` เสมอ (ไม่มี same-tier fallback แล้ว) — ระดับ 4 ถูกสร้างเองตอน
    กดบันทึกกล่องแรกใต้ระดับ 3 (`ensureLevel()`, id `lvl-4`, ชื่อตั้งต้น "ระดับ 4") แล้ว persist ผ่าน
    `publish_org_chart` เหมือนแถว `org_levels` อื่น **ไม่ต้องรัน SQL** — ข้อมูลเก่าที่ซ้อนกล่อง "ทีม" ใต้ "ทีม"
    (เช่น "สายพันธุ์..." ใต้ R&D Lab) ถูก `normalizeTiers()` ตอนโหลดย้ายไป tier 4 ในหน่วยความจำ (ไม่ mark dirty;
    `PUBLISHED` เก็บก่อน normalize ให้ backup ตรงกับ DB) — publish ครั้งถัดไปบันทึกให้ถาวร — dropdown "สังกัดใต้"
    กลับเป็นเฉพาะ tier ข้างบนอย่างเดียว (ย้ายแล้ว tier ของทั้งกิ่งยังถูกต้อง) — ลบ `.org-node-titlerow` ทิ้ง,
    `.is-tier-3` ใช้ขนาดกะทัดรัดเดียวกับ tier-2 — ยืนยันด้วย Playwright ทั้ง BU102 และ BU101 (สร้าง tier 4 on
    demand ได้, ไม่มี "+" ที่ tier 4, payload publish มี `lvl-4`)
- **หัวหน้า + แถบเครื่องมือเหนือผัง Organization ตามภาพ mockup 2 ภาพ (ทั่วไป/แก้ไข) — แก้เฉพาะส่วนเหนือผัง
  ตามที่ผู้ใช้จำกัดขอบเขตไว้ ตัวผัง (กล่อง/เส้น) ไม่แตะ:** `BU102/views/org-view.html` — `.report-header`
  (eyebrow/h1/sub) + `.org-scroll-hint` ถูกแทนด้วย `.org-page-head` = ชื่อ "Business Chart: 102 Micropropagation
  Plantlet" ซ้าย + ป้าย `#org-updated` ("● อัพเดตล่าสุด DD/MM/YYYY" ปี ค.ศ.) ขวา — toolbar (org-chart.js,
  `.org-toolbar.is-v2`): สวิตช์ทั่วไป/แก้ไขซ้าย (พิลล์ใหญ่ขึ้น — CSS scope ใต้ `.org-toolbar.is-v2` เพราะ
  `.org-mode-toggle` ใช้ร่วมกับสวิตช์หน้า Process ด้วย ห้ามแก้ class ตรงๆ), ขวา `.org-toolbar-right` = "ดูเต็มจอ"
  (ไอคอน, ทุกคน) → "แก้ไขระดับ" (ไอคอนดินสอ, เดิมชื่อ "แก้ชื่อระดับ", popover ชิดขวา) → split "บันทึก"
  `#org-save-split` (หลัก = `#org-publish-btn` เดิม, ▾ = สำรองข้อมูล/คืนค่า ที่ proxy `.click()` ไปที่
  `#backup-btn`/`#restore-btn` ของหน้า Process — ไฟล์สำรองไฟล์เดียวครอบคลุมทั้ง 2 ผังอยู่แล้ว; BU ที่ไม่มีปุ่มพวกนั้น
  (BU101) ได้ปุ่มบันทึกเดี่ยว `.is-solo` ไม่มี ▾) — 2 อย่างหลังโชว์เฉพาะโหมดแก้ไข (sync ใน `drawLevelGuides()`)
  — **วันที่อัพเดตล่าสุดมาจากตารางใหม่ `org_meta` (`supabase/migrations/0004_org_meta.sql`, ผู้ใช้ต้องรันเองครั้ง
  เดียว)** — org_levels/org_nodes ไม่มีคอลัมน์เวลา จึงทำแบบเดียวกับ `process_meta`: `publish_org_chart` ถูก
  replace ให้ upsert `org_meta` ท้ายฟังก์ชัน + seed แถวให้ BU ที่มีผังแล้ว — ก่อนรัน SQL query error → ป้ายซ่อนเฉยๆ
  ส่วนอื่นปกติ (push ได้ไม่ต้องรอ) — กดบันทึกสำเร็จแล้วป้ายเปลี่ยนเป็นวันนี้ทันที — BU101 ไม่ได้แก้ header (ยังเป็น
  `.report-header` เดิม) แต่ได้ toolbar ใหม่ไปด้วยเพราะใช้ engine เดียวกัน — ยืนยัน SQL ด้วย local Postgres แล้ว
  (รันซ้ำได้, publish bump เวลา) — จอมือถือยังล้นแนวนอนเพราะตัวผัง (3 คอลัมน์ × 300px) ไม่ใช่ toolbar (ของเดิม)
- **ผัง Process (`flow-engine.js`, ข้อมูลอยู่ใน Supabase — ตาราง `process_roles`/`process_zones`/
  `process_nodes`/`process_connections`, ดูหัวข้อ "ฐานข้อมูล (Supabase)" สำหรับ schema/RLS เต็มๆ):**
  ย้ายจาก static-HTML-swimlane-plus-git-diff (`BU102/overrides.js`, ลบออกจาก repo แล้ว) มาเป็นโมเดล
  เดียวกับผัง Organization ทุกประการ — `#flow-grid` เป็นคอนเทนเนอร์เปล่าใน static HTML แล้ว (เหมือน
  `#org-tree`), `render()` สร้าง DOM ทั้งกริดใหม่จาก 4 array (`ROLES`/`ZONES`/`NODES`/`CONNECTIONS`,
  โหลดผ่าน `Promise.all([...4 fetch, pslAuthReady]).then(render)` เหมือน org-chart.js เป๊ะ) ทุกครั้งที่มี
  การแก้ไข ไม่มี `shiftRows`/`zoneForRow`/replay-order/tombstone (`removedNodes`/`boxMoves`) เหลืออยู่เลย
  เพราะไม่มี diff-over-static-baseline ให้ทับอีกต่อไป — publish เป็น RPC เดียว (`publish_process`) ที่
  DELETE แล้ว INSERT ทั้งก้อนของ BU นั้น (เหมือน `publish_org_chart`) ไม่ใช่ diff
  — **จุดที่เปลี่ยนไปจากผัง Organization เพราะเป็นกริด ไม่ใช่ tree:**
  - **โมเดลตำแหน่ง = เลือก ไม่ใช่ลาก:** ตามคำขอผู้ใช้ที่ต้องการเลิก drag-and-drop ทั้งหมด (โค้ด
    `pslMakeDraggable`/`wireDragForCell`/`getRowOccupancy`/`getLaneColumnBounds`/`columnForClientX`
    ถูกลบทิ้งทั้งดุ้น) — วางกล่องด้วยการเลือก **Role** (`role_id`, dropdown "วางในเลน") + **anchor**
    ("วางถัดจาก" — ค่าคือคู่ `zoneId|rowOrder` จาก `window.pslNextRowChoices(zoneIdFilter, deptFilter)`
    ที่แจก anchor ทุกแถวของทุกโซนเป็นลิสต์เดียว มี `<optgroup>` แยกตามโซน) — วาง/ย้ายกล่องคือ mutate
    `role_id`/`zone_id`/`row_order` ในอาเรย์ตรงๆ ไม่มี "ลาก" หรือ "ชนกัน" ให้ต้องจัดการเลย — Section
    (`zone_id`) จึงไม่มีช่องเลือกแยกในฟอร์มเหมือนเดิม (อนุมานจาก anchor ที่เลือกเสมอ) — **`deptFilter`
    (พารามิเตอร์ที่ 2 ของ `pslNextRowChoices`, ส่ง `grid.getAttribute('data-focus')` เข้ามาเสมอ) เป็น
    บั๊กฟิกที่พบระหว่างตรวจสอบ dropdown ทุกตัวของหน้านี้ตามคำขอผู้ใช้** ("ตอนเลือกใน Dropdown ยังไม่เป็น
    เฉพาะหน้าของตัวเอง") — เดิม anchor list ไม่กรอง dept เลย เพราะ `row_order` เป็น local scope **ต่อโซน**
    ไม่ใช่ต่อ dept (โซนเดียวกันใช้ร่วมกันทุก dept แล้ว `renumberZone()` ยุบเลขให้แน่นข้าม dept ด้วย) —
    ผลคือ dept ที่มีจำนวนแถวในโซนนั้นน้อยกว่าอีก dept จะเห็น anchor "ผี" ที่ไม่มีแถวของตัวเองอยู่จริง พร้อม
    label ขั้นตอนที่หยิบยืมมาจาก node ของอีก dept หนึ่งมาแปะผิดๆ ให้ — แก้โดยกรอง `NODES` ที่ใช้คำนวณ
    anchor list ด้วย `deptOfRole(n.role_id) === deptFilter` ก่อนเสมอ (`populateAfterChoices()` เรียก
    `window.pslNextRowChoices(null, grid.getAttribute('data-focus'))`)
  - **`row_order` เป็นเลข local scope ต่อ Section เดียว ไม่ใช่ global แถวเดียวกันทั้งผังแบบเดิม** (จุดที่
    ถูกจับได้ตอน stress-test ออกแบบ schema: ถ้า derive ขอบเขต Section จาก min/max row ของกล่องในนั้น
    จะไม่มีคำตอบที่ชัดเจนสำหรับ Section ว่างเปล่า และไม่มีอะไรบังคับว่า node R&D กับ node Production ของ
    "ขั้นเดียวกัน" จะอยู่ Section เดียวกันเสมอ) — แก้ด้วยการให้ทุก node ที่วางที่ anchor เดียวกันได้ทั้ง
    `zone_id`+`row_order` มาพร้อมกันเป็นคู่เดียวจาก anchor นั้นเสมอ ไม่มีทางเพี้ยนได้โดยโครงสร้าง —
    `renumberZone(zoneId)` (เรียกทุกครั้งหลัง add/move/remove) ยุบ `row_order` ในโซนนั้นให้เป็นเลข
    0..N เรียงสวยเสมอ ไม่มีช่องว่างสะสม — render() วนซ้อน 2 ชั้น: `ZONES` เรียงตาม `seq` ก่อน แล้วแต่ละ
    โซนวน `NODES` ของตัวเองเรียงตาม `row_order`
  - **`slot`** (0/1, default 0) แยกกล่อง 2 กล่องที่ใช้ `role_id`+`zone_id`+`row_order` เดียวกัน (step-pair
    เช่น "10A"/"10B" ของ BU102) — constraint `unique(bu, zone_id, role_id, row_order, slot)` กันปุ่มเลือก
    anchor ผิดจนกล่อง 2 กล่องไปทับ cell เดียวกันโดยไม่ตั้งใจ (publish จะ error ทันทีแทนที่จะเงียบๆ ซ่อนกล่องหนึ่งไป)
  - **บั๊กใหญ่ที่เจอและแก้: ย้าย/เพิ่มกล่อง Process ให้ไปอยู่ "ขั้นเดียวกัน" กับกล่องอื่น (สร้าง step-pair
    ใหม่แบบ 10A/10B) ทำไม่ได้เลยผ่าน UI** — ผู้ใช้แจ้งตรงๆ ว่า "ย้ายกล่อง Process ไปอยู่ขั้นเดียวกันไม่ได้
    มีปัญหาตอนย้าย 10A 10B" — **สาเหตุ:** `addNode()`/`moveNode()` เดิมมีแค่โหมดเดียวคือ "แทรกแถวใหม่หลัง
    anchor ที่เลือก" (`opts.afterRowOrder + 0.5` แล้ว `renumberZone()` บีบให้เป็นเลขจำนวนเต็มใหม่เสมอ)
    และ hardcode `slot: 0` ทั้งคู่ — ไม่มี code path ไหนเลยที่จะ "วางที่ row_order เดิมที่มีอยู่แล้ว" ได้ ทำให้
    step-pair เป็นสิ่งที่มีได้แค่ในข้อมูล seed ที่เขียนมือเท่านั้น ไม่มีทางสร้างใหม่/แก้ไขให้เกิดคู่ใหม่จาก
    หน้าเว็บได้เลยตั้งแต่ย้ายมา Supabase — **แก้โดยเพิ่มโหมดที่สองให้ทั้งฟอร์ม "+เพิ่มกล่อง"/"ย้ายตำแหน่ง":**
    `window.pslNextRowChoices(zoneIdFilter, deptFilter, excludeNodeId)` เพิ่มพารามิเตอร์ที่ 3
    (`excludeNodeId`, ใช้ตอนเปิดฟอร์ม "ย้ายตำแหน่ง" ของกล่องที่มีอยู่แล้ว กันไม่ให้กล่องนั้นเสนอจับคู่กับ
    ตัวเอง) แล้วเพิ่ม anchor ชนิดใหม่ `mode:'same'` ("จับคู่กับ ...") หนึ่งอันต่อกล่องที่มีอยู่แล้วในแถวนั้นที่
    ยังมีที่ว่าง (สูงสุด 2 กล่องต่อ **`role_id`+`zone_id`+`row_order` เดียวกัน** ตรงกับที่ constraint
    ข้างบนกำหนดไว้เป๊ะ — คู่ต้องอยู่ **Role/เลนเดียวกัน**ด้วย ไม่ใช่แค่แถวเดียวกันข้าม Role เฉยๆ เพราะสอง
    กล่องที่ต่าง Role แต่ row_order เดียวกันคือกล่องคนละเลนของ "ขั้นเดียวกัน" ตามปกติ ไม่ใช่ step-pair) —
    ค่า `<option>` ของ "วางถัดจาก" เปลี่ยนจาก `zoneId|rowOrder` (2 ส่วน) เป็น `zoneId|rowOrder|mode|roleId`
    (4 ส่วนเสมอ, `roleId` ว่างเปล่าสำหรับ `mode:'after'` เพราะโหมดนั้นใช้ Role จาก dropdown "วางในเลน"
    แยกต่างหากอยู่แล้ว ส่วน `mode:'same'` บังคับใช้ `roleId` ของกล่องที่จะจับคู่ด้วยเสมอ ไม่สนใจว่า dropdown
    Role จะโชว์ค่าอะไรอยู่ — เพิ่ม `change` listener ให้ dropdown Role sync ค่าตามไปเฉยๆ เพื่อไม่ให้ผู้ใช้
    งงว่าทำไมกล่องไปโผล่คนละ Role กับที่เห็นใน dropdown) — `addNode()`/`moveNode()` เช็ค `opts.mode ===
    'same'` ก่อนเสมอ: ถ้าใช่ ใช้ `row_order` ของ anchor ตรงๆ (ไม่บวก 0.5, ไม่เรียก `renumberZone()`
    เพราะไม่ได้สร้างแถวใหม่ ชุด `row_order` ของโซนไม่เปลี่ยน) นับจำนวนกล่องที่ครองอยู่แล้วใน
    `role_id`+`zone_id`+`row_order` เดียวกัน (ไม่รวมกล่องตัวเองกรณีย้าย) ถ้าครบ 2 แล้ว (race กับการแก้ไข
    อื่นระหว่างที่ dropdown ยังเปิดค้างอยู่) แสดง `alert()` แล้ว **ไม่ปิด dialog** ให้ผู้ใช้เลือก anchor อื่นได้
    ทันที (เดิม `addNode`/`moveNode` ไม่มี return value ที่มีความหมาย, ตอนนี้ทั้งคู่ return
    `id`/`true` เมื่อสำเร็จ, `null`/`false` เมื่อถูกปฏิเสธ — ปุ่ม "เพิ่ม/ย้าย" ใน dialog เช็คค่านี้ก่อนจะสั่ง
    `dlg.hidden = true`) ถ้ายังไม่ครบ กำหนด `slot` ให้เป็นช่องที่ว่าง (0 ถ้าว่างทั้งคู่หรือมีแค่ slot 1 อยู่, 1
    ถ้ามี slot 0 อยู่แล้ว) — ยืนยันด้วย Playwright แล้วว่า: เพิ่มกล่องใหม่จับคู่กับกล่องเดี่ยวที่มีอยู่แล้ว
    สำเร็จ (เห็นเป็น `.step-pair` บนผังทันที, เลขขั้นตอนไม่ขยับ/ไม่ซ้ำ), พยายามจับคู่กล่องที่ 3 เข้าแถวที่เต็ม
    แล้ว (2 กล่อง) จะไม่มี anchor "จับคู่กับ" ให้เลือกอีกต่อไปเลย (กรองออกตั้งแต่ตอนสร้างลิสต์), ย้ายกล่องเดี่ยว
    ที่มีอยู่แล้วไปจับคู่กับกล่องเดี่ยวอีกกล่องสำเร็จผ่าน "ย้ายตำแหน่ง" (ไม่เสนอกล่องตัวเองเป็นเป้าหมายจับคู่),
    คู่เดิมของ seed (10A/10B) ยังเรนเดอร์/แก้ไข/ย้ายได้ปกติไม่พัง
  - **`step_label` (คอลัมน์เดิมใน `process_nodes`) เลิกใช้แสดงผลแล้ว — "ขั้นที่ N" ที่เห็นบนผังตอนนี้คือเลข
    ที่ `render()` นับสดเองทุกครั้ง ไม่ใช่ค่าที่พิมพ์เก็บไว้ต่อกล่องอีกต่อไป** ตามคำขอผู้ใช้ตรงๆ ("เลขขั้นตอนใน
    ทุก Process จะเป็นเลขเรียง...อยู่แล้ว...ตอนนี้พอเลื่อนกล่อง Process แล้วเลขขั้นตอนนั้นเลื่อนไปด้วย ต้องแก้ไข
    ไม่ให้เลื่อนได้...การแก้ไขนี้ลดเรื่องการกรอกเลขขั้นตอนให้ระบบช่วยนับให้แทน") — **สาเหตุของบั๊กเดิม:**
    `step_label` เป็น free-text ผูกอยู่กับ**ตัวกล่อง** ไม่ใช่กับ**ตำแหน่ง** พอย้ายกล่อง (`window.pslMoveBox`)
    ไปแถวอื่น เลขเดิมก็ติดไปกับกล่องด้วย ทำให้ผังแสดงเลขผิดจากตำแหน่งจริงจนกว่าจะมีคนสังเกตแล้วไปแก้เลขของ
    ทุกกล่องหลังจากนั้นเองด้วยมือ — **ตอนนี้ `render()` มีตัวนับ `stepCounter` วิ่งข้ามทุก Section ในลำดับ
    `seq` ต่อเนื่องกันเสมอ (ไม่รีเซ็ตตอนขึ้น Section ใหม่ — เลข 10 จบใน "ในห้อง LAB" แล้วเลข 11 เริ่ม
    "นอกห้อง LAB" ต่อทันทีในตัวนับเดียวกัน) เพิ่มค่าทีละ 1 เฉพาะแถว (`zone_id`+`row_order`) ที่มีกล่องอย่าง
    น้อยหนึ่งกล่องเป็น `shape === 'process'`** — แถวที่มีแต่กล่อง `terminator` (เริ่มต้น/สิ้นสุด) หรือ
    `decision` (ตัดสินใจ) ล้วนๆ จะได้ badge ว่างเปล่า (`''`) ไม่นับ ไม่ขยับตัวนับ ตรงตามที่ผู้ใช้ระบุ
    ("กรณีกล่องเริ่มต้นสิ้นสุดและกล่องตัดสินใจจะไม่มีขั้นตอน") — ผลคือ **แทรกกล่องตัดสินใจระหว่างขั้นตอนที่มี
    เลขได้อิสระโดยไม่กระทบเลขที่เหลือเลย** (กลไก "วางถัดจาก" เดิมที่มีอยู่แล้วก็ทำงานได้ตรงนี้ทันทีไม่ต้องเพิ่ม
    โค้ดพิเศษ เพราะ `renumberZone()` แค่บีบอัด `row_order` ให้แน่น ส่วนตัวเลขที่โชว์มา "นับใหม่" ทุกครั้งจาก
    `render()` เองอยู่แล้ว) — **ฟิลด์ "เลขขั้นที่แสดง (ไม่บังคับ)" ใน `#add-box-dialog` ถูกลบออกจาก HTML
    ทั้ง BU101/BU102 แล้ว** (`addNode()`/`moveNode()` ไม่รับ/ไม่เขียน `step_label` อีกต่อไป — ฟังก์ชันทั้ง
    สองตัดพารามิเตอร์ `opts.step` ทิ้งไปเลย) ลดการกรอกเลขขั้นตอนด้วยมือไปหนึ่งช่องตามที่ผู้ใช้ขอ — คอลัมน์
    `step_label` เองยังอยู่ในตาราง/ยังถูกส่งผ่าน `processRowsForPublish()` เฉยๆ (ค่าเดิมของ seed เก่าที่ยัง
    ไม่ถูกแตะจะ round-trip ต่อไปเรื่อยๆ แต่ไม่มีที่ไหนอ่านมันมาโชว์อีกแล้ว) ไม่ได้ migrate ออกจาก schema จริง
    เพราะไม่ใช่สิ่งที่บล็อกงานนี้ — **`window.pslNextRowChoices(zoneIdFilter, deptFilter)`** (ตัวเลือก
    "วางถัดจาก" ในฟอร์ม +เพิ่มกล่อง/ย้ายตำแหน่ง) นับเลขขั้นด้วยตรรกะเดียวกันเป๊ะ (dept-filtered
    `NODES`+shape-check+ตัวนับต่อเนื่องข้าม Section) ให้ label ของ dropdown ตรงกับเลขที่ผังจะโชว์จริงเป๊ะเสมอ
    — ปรับ label ให้มีชื่อกล่องต่อท้ายด้วย (เช่น "ขั้นที่ 3 — เปลี่ยนอาหาร ครั้งที่ 2" หรือ "(ไม่มีเลขขั้น)
    ผ่านเกณฑ์คุณภาพ?" สำหรับแถว decision/terminator) เพราะเดิมโชว์แค่ตัวเลขเปล่าๆ ไม่มีบริบทว่าเป็นขั้นไหน
    ตอนนี้เลขเป็นค่าที่คำนวณเองแล้วยิ่งจำเป็นต้องมีชื่อกำกับให้เลือกถูก — step-pair (10A/10B) นับเป็น**หนึ่ง
    step เดียวกัน** เสมอ (ทั้งคู่อยู่ `row_order` เดียวกัน คนละ `slot`) ตรงกับเจตนาเดิมที่ทั้งคู่คือขั้นตอนที่ 10
    แบ่งครึ่งเป็นสองสาย ไม่ใช่ขั้นที่ 10 กับ 11 แยกกัน — ตรวจสอบด้วย Playwright แล้วว่าย้ายกล่อง/แทรก decision
    แล้วเลขยังเรียง 1..N ต่อเนื่องไม่มีช่องว่าง/เลขซ้ำเสมอ
  - **`detail_overrides jsonb` บน `process_nodes`** (nullable) — เมนูเคบับ "แก้ไขข้อมูล" ให้แก้ได้ทุกฟิลด์
    ใน `STAGE_DETAILS` shape (สูตรอาหาร/อุปกรณ์/ขั้นตอนย่อย/เอกสารอ้างอิง/ฯลฯ) ของกล่องไหนก็ได้ ไม่ใช่แค่
    กล่องที่เพิ่มเอง — อ่านค่าจริงของกล่องหนึ่งคือ `richDetailFor(node)` = `node.detail_overrides ||
    STAGE_DETAILS[node.id] || null` (`detail_overrides` ก่อน, ไม่งั้น fallback ไปที่ค่าตั้งต้นจากไฟล์ static
    `stage-details.js`, ไม่งั้นไม่มีข้อมูลรายละเอียดเลยสำหรับกล่องที่เพิ่มเองที่ยังไม่เคยแก้) — ชื่อกล่อง
    (`title`)/ข้อมูลย่อ (`meta_text`)/รูปแบบสัญลักษณ์ (`shape`) เป็นคอลัมน์แยกที่ current เสมอ ไม่ได้อยู่ใน
    `detail_overrides` (ฟอร์มแก้ไขข้อมูลกลุ่มแรก "แสดงบนผังกระบวนการ" เขียนกลับมาที่คอลัมน์เหล่านี้ตรงๆ
    ส่วนกลุ่มอื่นๆ ทั้งหมดเขียนกลับที่ `detail_overrides`) — **`STAGE_DETAILS`/`stage-details.js` เอง
    ไม่ถูก migrate ไป Supabase เลย** ยังเป็นไฟล์ static อ่านอย่างเดียว (ขอบเขตเดียวกับที่ผัง Organization
    ใช้อยู่แล้วตอนอ่านไปทำแท็ก "Stage ที่เกี่ยวข้อง" ของกล่อง org)
  - **"คืนค่าเดิม" (revert) ตอนนี้ล้าง `detail_overrides` กลับเป็น `null` เท่านั้น** ไม่ได้คืนชื่อ/ข้อมูลย่อ/
    รูปแบบสัญลักษณ์กลับไปด้วย (จงใจลดความซับซ้อน — ไม่มี "ค่าตั้งต้นที่แท้จริง" ให้เก็บไว้อีกต่อไปเมื่อ
    Supabase เป็น single source of truth เดียว — พลาดแก้ก่อน publish แค่ reload หน้าก็หายแล้ว, พลาดหลัง
    publish มีปุ่มสำรอง/คืนค่าทั้งเว็บรองรับอยู่แล้ว)
  - **badge "Ⓐ วนกลับขั้นที่ 5"/callout "รวมผลผลิตทั้ง 2 สาย" ของกล่อง 4 กล่อง (node-stage5/node-pd-stage5/
    node-rd-10a/node-pd-10a) ไม่ได้ render บนกล่องอีกแล้ว** — ข้อมูลเดียวกันยังอยู่ใน `STAGE_DETAILS[id].note`
    ครบ กด "ดูรายละเอียด" เห็นได้เหมือนเดิม แค่ไม่ใช่ decoration บนตัวกล่องโดยตรง
  - ทุก node (รวม `node-start`/`node-end` ที่ไม่เคยมี `.box-actions` มาก่อนเพราะไม่มี entry ใน
    `STAGE_DETAILS`) ได้ปุ่ม info+kebab เท่ากันหมดใน `render()` ตอนนี้ — เปลี่ยนแปลงเล็กน้อยที่ทำให้
    UI สม่ำเสมอขึ้น ไม่ใช่การเสียฟีเจอร์
  - **บั๊กที่เจอและแก้: กล่องเริ่มต้น/สิ้นสุด (terminator) และกล่องตัดสินใจ (decision) กดปุ่ม info/kebab
    ไม่ได้เลยทั้งที่ปุ่มอยู่ใน DOM จริงและมองเห็นด้วยตา** — ผู้ใช้แจ้งตรงๆ ว่า "กล่องเริ่มต้น/สิ้นสุด
    ไม่สามารถกดแก้ไขอะไรได้เลย" — สาเหตุคือ CSS stacking: `#connector-overlay` เป็น `position:absolute`
    (คลุมทั้งกริด) และได้ `pointer-events:auto` ตอน `body.is-editor` (เพิ่มมาตอนตัดโหมด "แก้ไขผัง" ทิ้ง
    เพื่อให้เส้น/label เชื่อมยังคลิกแก้ได้อยู่) — กติกา stacking ของ CSS คือ element ที่มี position
    (แม้ z-index จะเป็น auto) จะ paint ทับ element ที่เป็น position:static เสมอไม่ว่าใครจะมาก่อน-หลังใน
    DOM — `.shape-process` มี `position:relative` อยู่แล้วเดิม (เลยไม่โดนบัง) แต่ **`.shape-terminator`/
    `.shape-decision` ไม่เคยมี `position` เลย** ทำให้ปุ่ม info/kebab ของสองชนิดนี้ถูก `#connector-overlay`
    บังคลิกไปตลอดตั้งแต่เพิ่ม `pointer-events:auto` เข้ามา (ผู้ใช้ทั่วไปไม่ล็อกอินจะไม่เจอบั๊กนี้เลยเพราะ
    `pointer-events:auto` เกิดเฉพาะตอน `body.is-editor` เท่านั้น) — แก้โดยเพิ่ม `position:relative` ให้ทั้ง
    `.shape-terminator` และ `.shape-decision` ใน style.css ให้เหมือน `.shape-process` — ยืนยันด้วย
    Playwright แล้วว่ากดปุ่ม kebab ของทั้ง node-start และกล่อง decision เปิดเมนูได้ปกติ ไม่กระทบกล่อง
    Process เดิม
  - **"แก้ไขข้อมูล" ของกล่อง terminator/decision ตอนนี้เห็นแค่ฟิลด์พื้นฐานแล้ว ไม่ใช่ฟอร์มเต็มเหมือนกล่อง
    Process** ตามคำขอผู้ใช้ ("จริงๆต้องกดแก้ไขชื่อและรายละเอียดเบื้องต้นได้ ไม่ต้องมีเท่ากับกล่อง Process")
    — `EDIT_GROUPS`'s fields แต่ละตัวมี flag `basic:true` เฉพาะฟิลด์ที่สมเหตุสมผลกับทุก shape
    (`shape` เลือกรูปแบบ, `boxLabel`/`boxMeta` ในกลุ่ม "แสดงบนผังกระบวนการ", `note` ในกลุ่ม "อื่นๆ")
    — `openEditModal()` เช็ค `n.shape !== 'process'` (ตัดสินจาก shape ปัจจุบันตอนเปิดฟอร์ม ไม่ reactive
    ตามที่เปลี่ยน dropdown ระหว่างแก้) แล้วกรองเหลือแค่ฟิลด์ `basic` เท่านั้น ซ่อนกลุ่ม "ข้อมูลทั่วไป"/
    "ระยะเวลา"/"การดำเนินงาน"/"อุปกรณ์และการจัดวาง"/"ปริมาณและอัตราการขยาย" ไปทั้งกลุ่ม (ไม่มีฟิลด์ basic
    เหลือเลยสักตัว) — กลุ่ม "อื่นๆ" เหลือแค่ `note` (ตัด `control` ออกเพราะเป็นแนวคิดเฉพาะ Process) จึง
    เปลี่ยนหัวข้อกลุ่มเป็น "รายละเอียดเบื้องต้น" ให้ตรงความหมายแทน "อื่นๆ" ที่เดิมทีสื่อถึงฟิลด์ 2 ตัว —
    ผลคือกล่อง terminator/decision เหลือแค่ 3 กลุ่ม/4 ฟิลด์ (รูปแบบสัญลักษณ์, ชื่อบนกล่อง+ข้อมูลย่อ,
    รายละเอียดเบื้องต้น) เทียบกับกล่อง Process ที่ยังมีครบ 8 กลุ่ม/20 ฟิลด์เหมือนเดิม — `readEditForm()`/
    `saveEditModal()` ไม่ต้องแก้อะไรเลย (ยังวนอ่านทุกฟิลด์ใน `EDIT_GROUPS` เดิม แต่ฟิลด์ที่ไม่ได้ render
    ในฟอร์มจะหา `document.getElementById()` ไม่เจอแล้วข้ามไปเฉยๆ ผ่าน `if (!el) return;` ที่มีอยู่แล้ว —
    ปลอดภัยเพราะ terminator/decision ไม่เคยมีข้อมูล rich fields เหล่านั้นมาก่อนอยู่แล้ว ไม่มีอะไรถูกลบทิ้งจริง)
  - **ไม่มี `isEditing()`/`#edit-flow-btn`/`#flow-grid[data-editing]` แล้ว** (ดูหัวข้อ "ปุ่มแก้ไขทั้งหมด...
    ถูกกันไว้หลัง `window.pslIsEditor()` อย่างเดียว" ด้านบน) — `window.pslSyncEditToolbar()` เรียก
    `window.pslProcessRender()` (= `render()`) เสมอเวลา auth state เปลี่ยน เพราะปุ่มเครื่องมือต่างๆ
    (lane-head-tools/phase-head-tools/kebab) ถูก render แบบมีเงื่อนไข (`canEdit = isEditor()` เดี่ยวๆ
    ตอนนี้) เป็นส่วนหนึ่งของ HTML ที่ `render()` สร้าง ไม่ใช่ element ที่ซ่อน/โชว์ด้วย CSS ล้วนๆ —
    **ห้ามเรียก `pslSyncEditToolbar()` จากภายใน `render()` เอง** (จะวนซ้ำไม่รู้จบเพราะ
    `pslSyncEditToolbar()` เรียก `render()` กลับมาอีกที — เจอบั๊กนี้จริงตอนตัดโหมด "แก้ไขผัง" ทิ้ง แก้แล้ว
    ด้วยการเรียก `pslSyncEditToolbar()` จาก `applyEditorState()` จุดเดียวเท่านั้น)
  - **`render()` guard ตัวเดียวที่สำคัญที่สุด: `if (!grid || !FLOW.hasProcessDb) return;`** — BU ที่ยังไม่
    migrate (เช่น BU101 ปัจจุบัน) มี `#flow-grid` พร้อม static placeholder markup อยู่แล้วแต่ไม่มี
    `FLOW_CONFIG.hasProcessDb` — ต้อง guard ตรงนี้ (จุดเดียว ครอบคลุมทุก call site: initial load,
    ทุก CRUD, `setFocus()` ตอนสลับแท็บแผนก, `window.pslProcessRender()` จากที่อื่น) ไม่ใช่กระจาย guard
    ไปที่ทุก call site เอง — พลาดจุดนี้แล้ว BU ที่ยังไม่มีข้อมูลจะโดน `render()` ทับ placeholder ทิ้งเหลือ
    กริดที่แทบว่างเปล่า (เจอบั๊กนี้จริงระหว่างพัฒนา แก้แล้วด้วยการย้าย guard เข้าไปในตัว `render()` เอง
    แทนที่จะ guard เฉพาะจุดเรียกตอน initial load)
  - **`#connector-overlay` (SVG + `<marker>` สำหรับหัวลูกศร) เป็นลูกของ `#flow-grid`** เดิมอยู่ใน static
    HTML แต่ `render()` เขียนทับ `grid.innerHTML` ทั้งก้อนทุกครั้ง — ต้องสร้าง SVG shell นี้ขึ้นใหม่เป็น
    ส่วนหนึ่งของ HTML ที่ `render()` เองด้วย (จุดเริ่มต้นของตัวแปร `html`) ไม่งั้น `draw()`
    (`window.pslRedrawConnectors`) จะหา `#connector-overlay` ไม่เจอหลัง render ครั้งแรก — ตำแหน่งใน DOM
    ไม่มีผล เพราะเป็น `position:absolute` (paint หลัง element ที่ไม่ positioned เสมอไม่ว่าจะอยู่ตรงไหนใน DOM)
  - **`.dept-header` (แถบบางเหนือหัว Role, sticky top:0) ไม่มีข้อความ "Main"/"R&D"/"Production" และ
    ไม่มีพื้นหลังสีต่อแผนกแล้ว — ส่วน `.lane-head` (กล่องชื่อ Role เอง, sticky top:38px ใต้ `.dept-header`
    อีกที) ก็ไม่มีพื้นหลังสีต่อแผนกด้วยเช่นกัน** — รอบแรกตัดแค่ข้อความของ `.dept-header` ออก (ผู้ใช้แจ้งว่า
    ซ้ำซ้อนกับ dropdown ด้านบนที่บอกอยู่แล้วว่ากำลังดูแผนกไหน) ยังเหลือพื้นหลังสีของทั้ง `.dept-header`
    (`.dept-rd`/`.dept-prod`/`.dept-main`) และ `.lane-head` (`.lane-head-rd`/`.lane-head-prod`/
    `.lane-head-main`) ไว้เหมือนเดิม แต่ผู้ใช้แจ้งกลับมารอบถัดมาตรงๆ ว่า "แถบสีด้านบน Role ยังไม่ถูกนำออก"
    — **ตรวจสอบแล้วพบว่าแถบสีที่ผู้ใช้เห็นจริงๆ (แถบใหญ่มีชื่อ Role อยู่ข้างใน เช่น "กระบวนการหลัก") คือ
    `.lane-head` ไม่ใช่ `.dept-header`** (`.dept-header` เป็นแถบบางๆ สูงแค่ ~18px อยู่เหนือมันอีกที เกือบมอง
    ไม่เห็นเพราะไม่มีเนื้อหา/สีแล้วตั้งแต่รอบแรก) — รอบแรกที่แก้ไปแล้วยังไม่ตรงจุดที่ผู้ใช้หมายถึง จึงลบสีของ
    `.lane-head-rd`/`.lane-head-prod`/`.lane-head-main` ออกด้วยในรอบนี้ (เหลือ comment อธิบายไว้ว่า class
    พวกนี้ยังต้องอยู่ในองค์ประกอบเพื่อให้ `.flow-grid[data-focus="…"] .lane-head-xxx` (ตัวกรองซ่อนเลนของ
    dept ที่ไม่ตรงกับแท็บปัจจุบัน) ยังทำงานได้ปกติ แค่ไม่มี background สีของตัวเองอีกต่อไป — ใช้
    `background:var(--ink)` เดียวกับกล่อง "ขั้นที่" ทุก Role ไม่ว่าจะเป็น dept ไหน) — ตัวแปรสี
    `--main-dept`/`--main-dept-soft` ใน `:root` ไม่ได้ถูกลบเพราะยังใช้ที่อื่นอยู่ (`.box-detail-dept.
    dept-main-tag` — แท็กสีแผนกในกล่อง "ดูรายละเอียด" ของกล่อง Process ที่ไม่เกี่ยวกับแถบสีบน Role นี้เลย)
    — swimlane นี้แสดงได้แค่แผนกเดียวต่อครั้งเสมออยู่แล้ว
    (`focus`/`data-focus` บน `#flow-grid` เป็นค่าใดค่าหนึ่งใน `'main'`/`'rd'`/`'prod'` เสมอ — ดูหัวข้อ
    "Sub-tab" ด้านล่างสำหรับที่มา) — render() ยังวน `['main', 'rd', 'prod'].forEach(dept => ...)` สร้าง
    แถบตามลำดับนี้เหมือนเดิม (มีแถบเดียวเท่านั้นที่ไม่ว่างตรงกับ `focus` ปัจจุบัน) แค่ไม่มี class สีต่างกัน
    ให้ใส่แล้ว — **`.dept-header` ตอนนี้เป็นที่อยู่ของปุ่ม "+" ทั้ง 4 ปุ่ม ไม่ใช่แค่ "+ เพิ่ม Role" อย่างเดียว
    แล้ว:** "+ เพิ่ม Role", "+ เพิ่มกล่อง Process", "+ เพิ่ม Section", "+ เพิ่มเส้นเชื่อม" — ย้าย 3 ปุ่มหลังมา
    จาก `.focus-bar` (เดิมเป็นปุ่มถาวรสร้างด้วย `mkBtn()` ใน IIFE คนละตัว) ตามคำขอผู้ใช้ที่ส่งภาพวงปุ่มทั้งสาม
    มาให้พร้อมลูกศรชี้ไปที่ "+ เพิ่ม Role" ("ย้ายปุ่มเพิ่มต่างๆมาไว้ด้านบน Role ตามที่ชี้") ให้อยู่แถวเดียวกัน
    เหนือแถว Role ที่ตัวเองจะเพิ่มเข้าไปจริงๆ แทนที่จะอยู่บนสุดของหน้าแยกจากกัน — ทั้ง 4 ปุ่มยังคง class
    `lane-tool` ไว้เพื่อให้ click-delegate (`grid.addEventListener('click', ...)`'s `.closest('.lane-tool')`)
    จับได้เหมือนเดิม ต่างกันที่ 3 ปุ่มใหม่ใช้ `data-act="add-box"/"add-zone"/"add-conn"` ส่วน "+ เพิ่ม Role"
    ยังใช้ class `lane-add` เดิม (delegation เช็ค `data-act` ก่อน แล้วค่อย fallback ไปเช็ค
    `classList.contains('lane-add')`) — ห่อด้วย `<div class="dept-header-tools">` เดียว (flex row,
    wrap ได้บนจอแคบ) — **"+ เพิ่ม Role" เปลี่ยนจาก text-link ขีดเส้นใต้ (`.dept-header .lane-add`, มีไอคอน
    วงกลม `.dept-add-role-icon`) มาเป็นปุ่มพิลล์แบบเดียวกับอีก 3 ปุ่มเป๊ะ** ตามคำขอ ("เปลี่ยนรูปแบบ Text
    Link เพิ่ม Role เป็นปุ่มรูปแบบเดียวกัน") — CSS ทำผ่าน `.dept-header-tools .lane-tool{...}` (scoped
    ด้วย ancestor selector จงใจ แทนที่จะพึ่ง source order ของ `.lane-tool`/`.edit-flow-btn` ที่มี
    specificity เท่ากัน) ให้หน้าตาตรงกับ `.edit-flow-btn` เดิมทุกประการ (พิลล์ขาว ขอบเทา) — ปุ่ม
    "+ เพิ่มกล่อง Process"/"+ เพิ่ม Section"/"+ เพิ่มเส้นเชื่อม" เดิมเปิด dialog/inline-editor ผ่าน handler
    ที่ผูกกับปุ่มถาวรใน `.focus-bar` โดยตรง — ย้ายมาเป็น `window.pslOpenAddBoxDialog()`/
    `pslOpenAddZonePrompt(rect)`/`pslOpenAddConnDialog()` (expose บน `window` แทน) เรียกจาก
    click-delegate ตัวเดียวกับ Role/Section tool อื่นๆ แทน — logic ข้างในไม่เปลี่ยนเลยสักบรรทัด
    แค่เปลี่ยนจุดที่ trigger — **`--dept-header-h` (CSS var ใหม่):** `.lane-head`'s sticky `top` เดิม
    hardcode `38px` (พอดีกับความสูงของ text-link บรรทัดเดียวเก่า) พอ `.dept-header` อาจสูงขึ้นจากการมี
    ปุ่มพิลล์ 4 ปุ่ม (และ wrap ได้บนจอแคบ) เลขคงที่นี้ใช้ไม่ได้แล้ว — วัดจริงด้วย JS แทน
    (`deptHeaderEl.getBoundingClientRect().height`) ตั้งค่าใน `render()` ทุกครั้ง บวก resize listener
    แยกต่างหาก (มิเรอร์ `--app-header-h` sync pattern ที่มีอยู่แล้วในไฟล์นี้เป๊ะ รวม `fonts.ready` hook
    ด้วย) เพราะปุ่มอาจ wrap เพิ่ม/ลดบรรทัดตอน resize โดยไม่มี render() ใหม่มา trigger ให้ — ตำแหน่งปุ่มยังอยู่
    ใน `.dept-header` (แถว 1 ของกริด) เหมือนเดิม ซึ่งก็คือ "อยู่เหนือแถว Role" (แถว 2) อยู่แล้วโดยโครงสร้าง
    ไม่ต้องย้าย element — **`.dept-header` ยังคง render อยู่เสมอแม้ไม่มีปุ่มเลย (ตอนไม่ได้ล็อกอิน)** เพราะ
    เป็น sticky band ที่ `.lane-head`'s sticky offset คำนวณไว้ให้พอดีกับความสูงของมัน — `min-height:18px`
    กันความสูงไว้ไม่ให้ยุบเป็น 0 ตอนไม่มีปุ่ม (state นี้ยังคงที่ ไม่ต้องวัดด้วย JS เพราะไม่มีปุ่มให้ wrap)
  - **บั๊กใหญ่ที่เจอและแก้ระหว่างตรวจสอบตามคำขอผู้ใช้ ("ตรวจเช็คเรื่องการลบเส้นว่าทำได้หรือไม่ ต้องทำได้"):
    ลบ/แก้เส้นเชื่อม (คลิกเลข/เส้นแล้วเปิด inline editor) ใช้ไม่ได้จริงหลังมีการแก้ไขอะไรก็ตามไปแล้วอย่างน้อย
    หนึ่งครั้งนับจากโหลดหน้าเสร็จ** — สาเหตุ: click handler ของ edge label/line เดิมผูกไว้ตรงๆ กับ
    `document.getElementById('connector-overlay')` (องค์ประกอบ SVG ตัวหนึ่งเจาะจง) แต่ `render()` เขียนทับ
    `#flow-grid`'s `innerHTML` ทั้งก้อนทุกครั้งที่มีการแก้ไข (เพิ่ม/ย้าย/ลบกล่อง, เพิ่ม Role/Section,
    publish, สลับแท็บแผนก ฯลฯ) ซึ่งรวม SVG connector-overlay shell ด้วย — ทุกครั้งที่ `render()` รันจะได้
    element `#connector-overlay` เป็น**ตัวใหม่**เสมอ (ตัวเก่าถูกถอดออกจาก DOM ไปแล้ว) แต่ event listener ที่
    ผูกไว้ตอนโหลดหน้าครั้งแรกยังคงเกาะอยู่กับ**ตัวเก่าที่ถูกถอดไปแล้ว** เงียบๆ ไม่มี error — ผลคือคลิกเส้น/เลข
    ไม่มีอะไรเกิดขึ้นเลยทันทีที่มีการแก้ไขอะไรก็ตามไปสักครั้งนับจากโหลดหน้า (ซึ่งแทบจะเกิดขึ้นเสมอในการใช้งานจริง)
    — bug นี้น่าจะมีมาตั้งแต่ย้ายผัง Process มา Supabase ในรอบก่อนหน้า (เดิม static HTML ไม่เขียนทับ
    `innerHTML` ทั้งก้อนแบบนี้) แต่ไม่มีใครเจอเพราะไม่เคยมี test ที่คลิกจริงผ่าน UI หลังทำการแก้ไขอื่นมาก่อน
    เลย (test เดิมเช็คแค่ว่า element มีอยู่จริงในหน้า ไม่ได้เช็คว่าคลิกแล้วทำงานจริง) — **แก้โดยย้าย listener
    ไปผูกกับ `grid` (`#flow-grid` เอง) แบบ event delegation แทน** (`grid.addEventListener('click',
    function(evt){ var el = evt.target.closest('[data-edge]'); ... })`) เหมือนกับที่ปุ่ม Role/Section
    tool ต่างๆ ทำอยู่แล้วในบล็อกโค้ดติดกัน — `#flow-grid` เองไม่เคยถูกแทนที่ (แค่ `innerHTML` เปลี่ยน)
    เลย delegation ทำงานถูกต้องเสมอไม่ว่าจะ render มากี่รอบแล้วก็ตาม — ยืนยันด้วย Playwright แล้วว่าลบทั้ง
    เส้นที่มี label และเส้นที่ไม่มี label (กรณีทั่วไปที่สุดในข้อมูลจริง — เส้นส่วนใหญ่ใน seed ไม่มี label เลย)
    ได้ถูกต้องหลังผ่านการแก้ไขอื่นมาแล้วหลายรอบ (เพิ่ม Role/Section/เส้นเชื่อม/เปลี่ยนชื่อ) ไม่ใช่แค่ทดสอบ
    ตอนเพิ่งโหลดหน้าเสร็จใหม่ๆ
  - **ปุ่ม "บันทึกขึ้นเว็บ" เปลี่ยนให้เหมือนกับปุ่มเดียวกันของหน้าผัง Organization ทุกประการ ทั้งรูปแบบและ
    ฟังก์ชัน** ตามคำขอผู้ใช้ — รูปแบบเปลี่ยนจาก `.edit-flow-btn.is-extra` (พิลล์ขอบเทาเหมือนปุ่ม
    สำรองข้อมูล/คืนค่า) เป็น `.btn.btn-primary` (ปุ่มสีน้ำเงินทึบ ตรงกับ `#org-publish-btn` เป๊ะ) —
    ฟังก์ชันเปลี่ยนจากเปิด**กล่องยืนยัน** (`#publish-dialog`, มีปุ่ม "ปิด"/"บันทึก" แยกอีกชั้น) มาเป็น
    **publish ทันทีที่กด** ไม่มีกล่องยืนยันคั่นกลางอีกต่อไป (เหมือน `window.pslOrg.publish()` ที่เรียก RPC
    ตรงๆ ทันที) — สถานะ "กำลังบันทึก…"/"บันทึกแล้ว"/"บันทึกไม่สำเร็จ" ย้ายจาก `<span class="publish-status">`
    ข้างในกล่องยืนยันเดิม มาอยู่ที่ `<p class="publish-status" id="process-publish-status" hidden>` แบบ
    inline ใต้ `.focus-bar` โดยตรง (ตำแหน่ง/กลไก `hidden`+`className` ตรงกับ `#org-publish-status` เป๊ะ) —
    **`#publish-dialog` ถูกลบออกจาก HTML ทั้ง BU101/BU102 แล้ว** (ไม่ได้แค่ซ่อน) พร้อมล้าง reference ที่
    เหลือทั้งหมด: `midEdit()`'s รายชื่อ dialog ที่เช็คก่อน auto-reload (เอา `'publish-dialog'` ออก) และ
    Escape-key handler (เอา `pubDlg.hidden = true;` ออก) — BU101's `#publish-dialog` เดิมเป็นมาร์กอัปเก่า
    มากตกค้างจากยุคก่อน migrate ไป Supabase เลยด้วยซ้ำ (พูดถึง "commit"/"Token"/repository ที่ไม่มีใน
    โมเดลปัจจุบันแล้ว) — ยืนยันได้ว่าเป็น dead code จริงมาตั้งนานแล้วเพราะ BU101 ไม่มี `hasProcessDb`
    ปุ่มบันทึกเลยไม่เคยถูกสร้างขึ้นด้วยซ้ำในหน้านั้น
  - Main/R&D/Production tab filter (`data-focus` บน `#flow-grid`, `<select id="dept-focus-select">`
    ใน `.focus-bar`) เป็นส่วนหนึ่งของ `render()` เองแล้ว (กรอง `rolesVisible`/`NODES` ตาม dept ตรงๆ ใน
    ฟังก์ชันเดียว ไม่ใช่ CSS column-collapse hack แยกต่างหาก) — connector ที่ปลายทางถูกซ่อน (rect ขนาด 0)
    ถูก `draw()` ข้ามไปเหมือนเดิม
  - **backup/restore, publish (ทั้งรูปแบบและฟังก์ชันตรงกับผัง Organization แล้ว — ดูหัวข้อด้านบน),
    live-update (Realtime บน `process_meta`)** ทำงานแบบเดียวกับผัง Organization ทุกประการแล้ว — ดูหัวข้อ
    "สำรองข้อมูล/คืนค่า" และ "Live-reload" ด้านบน
- **ผัง Process ปรับหน้าตาเป็นแบบ "Quality Work Procedure" ตามภาพ mockup 2 ภาพ (โหมดทั่วไป/แก้ไข) — ผู้ใช้สั่ง
  "ให้เหมือนแบบนี้ ส่วนเรื่อง Function ต่างๆ ค่อยมาถามเพิ่มเติม" จึงทำเฉพาะหน้าตา + ผูกปุ่มใหม่เข้ากับฟังก์ชันเดิม
  ทั้งหมด ไม่เพิ่ม/ตัดความสามารถ:** — **กลับคำเรื่อง "ล็อกอิน = แก้ไขได้ทันที" เฉพาะหน้านี้ (เหมือนผัง Organization)**:
  `processMode` (`'general'`/`'edit'`, ไม่ persist) + `procCanEdit()` = `isEditor() && processMode==='edit'` แทน
  `isEditor()` ใน `render()` และ click handler ของเส้นเชื่อม — สวิตช์ `#process-mode-toggle` (คลาสเดียวกับ
  `.org-mode-toggle`) โชว์เฉพาะ editor, logout รีเซ็ตเป็น general — **ปุ่มบันทึกเป็น split button
  `#process-save-split`** ("บันทึก" = `#publish-btn` เดิม, ลูกศร ▾ เปิดเมนู `#backup-btn`/`#restore-btn` เดิม)
  โชว์เฉพาะโหมดแก้ไข (ทั้ง 3 ปุ่มเลิกใช้ `data-editor-only` แล้ว, sync ใน `syncProcessToolbar()` ทุก render) —
  **ตัวกรองพื้นที่เปลี่ยนจาก pill tabs เป็น `<select id="phase-focus-select">` "เลือกพื้นที่: …"** (logic
  `setPhase()` เดิม — หรี่โซนอื่นแบบเดิม ผู้ใช้ยืนยันแล้ว) — dropdown แผนก (Main/R&D/Production) **ยังอยู่** วางข้างตัวเลือกพื้นที่
  ด้านขวา (mockup ไม่มี — ผู้ใช้ยืนยันแล้ว "เก็บไว้ก่อน") — **โครงกริดใหม่ (scope ด้วย `.flow-grid.is-qwp`
  ที่ `render()` เติมเอง, `.focus-bar.is-qwp` เช่นกัน — BU101 ที่ยังเป็น static placeholder ไม่โดนเลย, ยังเป็น pill
  tabs/หน้าตาเดิม):** ไม่มี `.dept-header` แถวปุ่ม "+" อีกแล้ว (ปุ่มกระจายไปตามตำแหน่งใน mockup: "+ เพิ่มบทบาท" =
  ช่องหัวคอลัมน์ขั้นที่ในโหมดแก้ไข, "+ เพิ่มกระบวนการ" `.zone-add-proc` ท้ายทุกพื้นที่ → `pslOpenAddBoxDialog(zoneId)`
  preselect "วางถัดจาก" = แถวสุดท้ายของพื้นที่นั้น, "+ เพิ่มพื้นที่" `.zone-add` ใต้สุด, เพิ่มเส้นเชื่อม = ไอคอนที่ 3
  บนกล่อง → `pslOpenAddConnDialog(nodeId)` preselect "จาก") — `--dept-header-h` sync ถูกลบ — หัว Role เป็นกล่องขาว
  ขอบน้ำเงิน, โหมดแก้ไขมีไอคอนดินสอ (ชื่อ แล้วต่อ Tag) + ถังขยะ (ปุ่ม "แก้ Tag" แยกถูกรวมเข้าดินสอ) — แถบพื้นที่สีทึบ
  เต็มความกว้าง + พื้นอ่อน + เส้นแบ่งเลนบางๆ (`.lane-sep`, palette `ZONE_PALETTE` ใหม่: พื้นที่แรกเขียว #52BA8E
  ตาม mockup แล้ววนโทนหม่นสบายตา ฟ้าเทา #6A8DB8 / ทราย #B8925A / ม่วงอ่อน #8C7DB8 / เขียวหม่น #5E9C94 — ผู้ใช้ให้สุ่มได้แต่ขอ "โทนสบายตาไม่แสบตา") — ไม่มีเส้นคั่นแถว (`.row-divider`) แล้ว —
  เลขขั้นเป็นตัวเลขเปล่า (กติกาเดิม: terminator/decision ไม่นับเลข — mockup นับทุกแถว แต่ผู้ใช้ยืนยันให้ "คงไว้") —
  กล่อง: ขอบน้ำเงินบาง ชื่อกลาง ข้อมูลย่อ (meta) ยังโชว์บรรทัดเล็กใต้ชื่อ (mockup ไม่มี — ผู้ใช้ยืนยัน "ไม่เอาออก") — **ปุ่มบนกล่องแทน ⓘ +
  เมนูเคบับ:** ทั่วไป = ไอคอนเอกสาร (ดูรายละเอียด), แก้ไข = ดินสอ (`openEditModal`, "คืนค่าเดิม" อยู่ในฟอร์มนี้แล้ว) /
  **ไอคอนที่ 2 = แก้ไขเลน/บทบาท** (`pslOpenMoveDialog`) / **ไอคอนที่ 3 = เส้นเชื่อม** (`pslOpenAddConnDialog(nodeId)`) / ลบ
  — ลำดับไอคอน 2/3 ผู้ใช้ยืนยันเองหลัง deploy รอบแรก (รอบแรกเดาสลับกัน) — ไม่มีการสร้างปุ่มเคบับแล้ว (`toggleKebabMenu`/`#kebab-menu`
  เหลือเป็น dead code) — badge "แก้ไขแล้ว" โชว์เฉพาะโหมดแก้ไข, loop-badge 10A ยังอยู่ — decision เป็นเพชรกรอบบาง
  (fill สีเข้ม + `::before` ขาว inset เพราะ clip-path ใส่ border ไม่ได้), ไอคอน `position:absolute` ในเพชร —
  **บั๊กที่เจอระหว่างทำ:** (1) `#connector-overlay` (positioned, `pointer-events:auto` ตอน editor) บังคลิกปุ่มเพิ่ม
  ที่ไม่มี position — แก้ด้วย overlay `pointer-events:none` ใน qwp (path/label ยังคลิกได้เพราะตั้ง
  `pointer-events:stroke`/`auto` ของตัวเอง, inherited property) + `position:relative` ให้ปุ่ม/หัว (2) `.lane-head`
  เดิม `top:var(--dept-header-h,38px)` (จาก sticky) ทำให้หัว Role เลื่อนลงไปทับแถบพื้นที่เมื่อเปลี่ยนเป็น relative —
  ตั้ง `top:auto` — ยืนยันด้วย Playwright (`test_qwp.js`): ไม่ล็อกอิน/ทั่วไป ไม่มีปุ่มแก้ไข+ไม่มีปุ่มบันทึก, แก้ไข 4 ไอคอน
  ทุกกล่อง, เพิ่ม/ย้าย/เชื่อม/ลบ/แก้ชื่อ/เพิ่มพื้นที่/publish ทำงาน, คลิกเส้นได้เฉพาะโหมดแก้ไข, BU101 ไม่เปลี่ยน
- **แก้ 2 ข้อหลัง QWP restyle — ปุ่มแก้ไขบทบาท:** (1) hover ที่ดินสอของหัว Role แล้วปุ่มหาย — สาเหตุคือไอคอน
  Role/พื้นที่ติด class `.lane-tool` ด้วย (ให้ click-delegate จับได้) และ `.lane-tool:hover{background:rgba(255,255,
  255,.3)}` (ของหัวเลนสีเข้มยุคเก่า) มี specificity 0,2,0 ชนะ `.qwp-icon` (0,1,0) เลยทับพื้นน้ำเงินเป็นขาวจาง — แก้
  ด้วย `.qwp-icon.is-blue{background:#2563EB}` (วางก่อน `.is-light` เพื่อให้ไอคอนพื้นขาวบนแถบพื้นที่ยังชนะ) ตอนนี้
  hover แค่ `filter:brightness` เหมือนไอคอนบนกล่อง Process (2) Tag ใต้ชื่อบทบาทแก้ในฟอร์มเดียวกับชื่อแล้ว —
  `openEditor()` (inline editor ตัวกลาง) รับพารามิเตอร์ที่ 7 `second = {value, hint}` → โชว์ช่องที่ 2
  (`.inline-editor-second`, **สร้างด้วย JS ตอน init ไม่ได้แก้ markup `#inline-editor` ใน index.html**) แล้ว
  `onSave(v1, v2)` — ไม่ส่ง `second` = ช่องเดียวเหมือนเดิม (แก้ชื่อพื้นที่/เลขเส้นเชื่อม/`renameLevel` ของ org-chart.js
  ผ่าน `pslOpenInlineEditor` ไม่เปลี่ยน) — ใช้กับดินสอแก้ Role และ "+ เพิ่มบทบาท" (ชื่อ + Tag ในครั้งเดียว แทน
  prompt 2 ขั้นที่ต่อกันด้วย `setTimeout` เดิม) — Tag ว่าง = ไม่แสดง badge, Enter ในช่องไหนก็บันทึก —
  `commitEditor()` ปิด editor ก่อนแล้วค่อยเรียก callback (เดิมกลับกัน)
- **"วางสำเนา" กล่อง Process + แท็กสีม่วงแก้ได้ทุกกล่อง (2026-10-05, คำสั่ง 5 ข้อ):** ไอคอนที่ 4 บนกล่องในโหมดแก้ไข (ก่อนถังขยะ,
  `data-act="box-duplicate"`, ไอคอน `ICONS.copy`) → `window.pslOpenDuplicateDialog(nodeId)` = `#add-box-dialog` ตัวเดิม
  `dataset.mode='duplicate'` ("วางสำเนากล่อง"/ปุ่ม "วางสำเนา") — ผู้ใช้เลือก "วางในเลน"/"วางถัดจาก" ก่อนวาง (ค่าตั้งต้น = เลนเดิม, ถัดจากแถวของ
  กล่องต้นฉบับ; ใช้ได้ทั้ง after/same/beside), ชื่อ/ข้อมูลย่อ/รูปแบบ prefill จากต้นฉบับแก้ได้ — **คัดลอกเนื้อหาทั้งหมด** โดย snapshot
  `richDetailFor(ต้นฉบับ)` (ตัด `dept`) เป็น `detail_overrides` ของกล่องใหม่ (`addNode(opts.detail)`) ก่อนแทรก — เพราะข้อมูลอ้างอิง/Excel
  ผูกกับเลขขั้น ถ้าไม่ snapshot กล่องสำเนาที่ไปอยู่ขั้นอื่นจะได้ข้อมูลของขั้นนั้นแทน (สำเนาจึงขึ้น "แก้ไขแล้ว"; "คืนค่าเดิม" = กลับไปใช้ข้อมูล
  ของตำแหน่งใหม่) — **ไม่คัดลอกเส้นเชื่อม** — ใช้ได้ทุก shape (กล่องเริ่มต้นที่มี "สรุปผลของรอบ" สำเนาก็ติด summary ไปด้วย) —
  **แท็กสีม่วง (`.loop-badge`)** = field ใหม่ `loopTag` ใน rich detail (ฟอร์ม "แก้ไขข้อมูล" กลุ่ม "แสดงบนผังกระบวนการ", `basic:true` ทุก shape)
  — ค่าเริ่มต้นของกล่อง id `-10a` ย้ายจาก render() เข้า `baseDetailFor()` (ข้อความเดิม "↺ กลับไป Sub-culture #2 (ขั้นที่ 6) → Cycle N")
  — เว้นว่างบนกล่องที่มีค่าเริ่มต้น → `saveEditModal()` เก็บ `loopTag:''` และ `richDetailFor()` ถือ `''` ที่เป็น own property ว่า "ลบโดยตั้งใจ"
  (ฟิลด์อื่นว่าง = fallback ไปค่าอ้างอิงตามเดิม; โครง merge เดิมย้ายเป็น `mergedDetailFor()`) — tooltip ของแท็กยังเป็น `note`
- **รายละเอียดกล่อง Process แยกชุดข้อมูลตาม BU (2026-10-07, ผู้ใช้: "BU101 เป็นโรงงานผลิตเส้นใยและเยื่อไผ่ รวมถึง Packaging
  … ปรับปรุงเฉพาะข้อมูลที่เป็นขวด สายพันธุ์ สูตรอาหาร เพราะ 101 ไม่มี"):** `FLOW_CONFIG.detailProfile` (ไม่ใส่ = `'lab'` แบบ BU102 เดิม)
  — `BU101/flow-data.js` ตั้ง `'factory'` → ฟอร์ม "แก้ไขข้อมูล" ใช้ `FACTORY_EDIT_GROUPS` และ "ดูรายละเอียด" ใช้ `factoryDetailHtml()` ใน
  flow-engine.js: ส่วนบนกล่องเหมือนเดิม (รูปแบบสัญลักษณ์, ชื่อ/ข้อมูลย่อ/แท็กสีม่วง — แค่ตัวอย่างใน hint เป็นของโรงงาน), ข้อมูลทั่วไป (ชื่อเต็ม/
  หน่วยงาน/เอกสาร WI-SOP), เวลาและกำลังการผลิต (`cycleTime`/`capacity`/`shift`), วัตถุดิบและผลผลิต (`inputs` รายการ, `outputs`,
  `yieldRate`, `byproducts`), การดำเนินงาน (`steps`, `params` พารามิเตอร์ควบคุม), เครื่องจักรและพื้นที่ (`equipment.name/size`, `layout`),
  คุณภาพ (`qcSpec` รายการ, `control`), ความปลอดภัย/สาธารณูปโภค (`safety`, `utilities`), หมายเหตุ — ไม่มีขวด/สูตรอาหาร/ระยะเวลาเป็นวัน/
  ปริมาณขยาย/แผน Excel — เก็บใน `detail_overrides` jsonb เดิม ไม่ต้องแก้ schema — ช่องแบบรายการ (`list:true` ใน field: steps/inputs/params/
  qcSpec) = 1 บรรทัดต่อ 1 รายการ — กล่องที่ยังไม่กรอกขึ้น "ยังไม่มีรายละเอียด" — BU103/104 ยังเป็น `'lab'` (ผู้ใช้ยังไม่ได้สั่ง) — preview:
  https://claude.ai/artifact/ChccPSvqqRMa2saBSBFva4 (ข้อมูลสมมติ)
- **"ดูรายละเอียด" กล่องผังกระบวนการ = เอกสาร WI ใน Modal กลางจอ (2026-10-22, ผู้ใช้สั่ง "เขียนการควบคุม Input Output ของแต่ละ Stage ให้ชัดเจน …
  ทำให้เหมือน WI" + เลือก: Modal แบบเอกสาร WI / ดึงจากแผน + ช่องกรอกเพิ่ม / ทุก BU):** `openBoxDetail()` ใน flow-engine.js สร้าง `#wi-modal`
  (`.modal-overlay.wi-modal` > `.modal-panel.wi-panel`, สร้างด้วย JS ไม่แก้ markup ของ BU) — หัวเอกสาร (Work Instruction · BU, ขั้นที่ N — ชื่อ,
  ตาราง เลขที่เอกสาร `doc`/หน่วยงาน/ระยะเวลา/เริ่มวันที่/ภาชนะ/สูตรอาหาร [โรงงาน: กำลังการผลิต]/ผู้รับผิดชอบ) → 1. Input → 2. ขั้นตอนปฏิบัติงาน
  (steps + อุปกรณ์/การจัดวาง/พารามิเตอร์/กำลังคน/PPE) → 3. Output → 4. จุดควบคุมและการจัดการ (Control Item, Spec, ไม่ผ่านเกณฑ์/ของเสีย, แบบบันทึก)
  → 5. ข้อมูลประกอบ (แผน Excel, สรุปของรอบ, หมายเหตุ) — **Input/Output อัตโนมัติ (`wiDerivedIO`)**: ต้นทาง/ปลายทาง = เส้นเชื่อมในผัง (มองผ่านกล่องตัดสินใจ
  ใช้ป้ายเส้นเป็นสัดส่วน), จำนวน = แผนของกล่องต้นทาง (Input) / ของกล่องนี้ (Output) ผ่าน `planOutText()` (ขวด+ขนาด oz จากชื่อขั้นในแผน · จำนวนกลุ่ม/กล้า),
  LAB เพิ่มแถว "อาหารเพาะเลี้ยง / ภาชนะใหม่" (สูตร + ขนาดขวด); โรงงานใช้ `inputs`/`outputs`/`yieldRate` — เกณฑ์รับ/ผ่าน วิธีตรวจ ไม่มีค่าตั้งต้น ขึ้น "ยังไม่กำหนด"
  (ไม่แต่งเกณฑ์ขึ้นเอง) — **กรอกเองในฟอร์ม "แก้ไขข้อมูล" กลุ่ม `IO_EDIT_GROUP`** (ทั้ง LAB/โรงงาน, เฉพาะกล่อง process): `io.inputs`/`io.outputs` (field type ใหม่ `rows` —
  ตารางหลายแถว รายการ/จำนวน/เกณฑ์/วิธีตรวจ หรือ ส่งต่อไป, "+ เพิ่มแถว"/✕; prefill จากค่าอัตโนมัติ, บันทึกโดยไม่แก้ = ไม่เก็บ override เพื่อให้ตามผัง/แผนต่อ
  `rowsKey()`; แถวที่เก็บแล้วแทนแถวอัตโนมัติทั้งชุด, ลบทุกแถว = กลับไปอัตโนมัติ), `io.reject`, `io.record`, `io.responsible` — เก็บใน `detail_overrides.io` ไม่แก้ schema
  — ปุ่ม "แก้ไขข้อมูล" ท้าย modal เฉพาะโหมดแก้ไข — `factoryDetailHtml()`/`boxDetailSection()`/`DOC_ICON_SVG` ลบแล้ว — `#box-detail-overlay` (แผงด้านข้าง) ยังใช้กับกล่องผังองค์กร
  — CSS `wi-*` ก่อนบล็อก Admin (`.wi-body > *{flex-shrink:0}` จำเป็น ไม่งั้นหัวเอกสารที่มี overflow:hidden ถูกบีบเหลือ 0)
- **ฟอร์ม "แก้ไขข้อมูล" กล่องผังกระบวนการเรียงตามหัวข้อเอกสาร WI + Export PDF ของ WI (2026-10-22, ผู้ใช้สั่ง "อ้างอิงเป็นหัวข้อตาม Modal ดูรายละเอียด … ข้อมูลจะออกเป็นเอกสาร WI (ต้อง Export ได้)"):**
  `LAB_EDIT_GROUPS`/`FACTORY_EDIT_GROUPS` ใน flow-engine.js มี `wi` = หัวข้อ (`WI_FORM_SECTIONS`: head หัวเอกสาร / 1 Input / 2 ขั้นตอนปฏิบัติงาน / 3 Output / 4 จุดควบคุมและการจัดการ /
  5 ข้อมูลประกอบ) — หัวข้อใช้ markup `.wi-sec-head`/`.wi-sec-no` เดียวกับ Modal WI, กลุ่ม "แสดงบนผังกระบวนการ" (รูปแบบ/ชื่อ/ข้อมูลย่อ/แท็ก) อยู่บนสุดไม่มีเลข, แผน Excel พับไว้ (`collapsed`, `<details class="edit-fold">`)
  ใต้หัวข้อ 5 — ฟิลด์ที่ WI ไม่แสดงถูกเอาออกจากฟอร์ม (ชื่อเต็ม `title`, `equipment.type`, `bottlesFrom/qtyTo/unit/rate`; โรงงาน: `inputs/outputs/yieldRate/byproducts` — แทนด้วยแถว Input/Output) แต่
  **ค่าที่เคยบันทึกไว้ใน detail_overrides ยังเก็บไว้ตอนกดบันทึก** (saveEditModal คัดคีย์ที่ไม่มีช่องในฟอร์มกลับมา) — เพิ่มช่อง พารามิเตอร์ควบคุม/PPE ให้ LAB — กล่องเริ่มต้น/สิ้นสุด/ตัดสินใจยังเห็นแค่ฟิลด์ `basic` —
  `.edit-panel` กว้าง 1000px เท่า Modal WI — **ปุ่ม "Export PDF" ใน Modal WI** (`exportWiPdf()`): คัดลอกเนื้อเอกสารไปวางนอกจอกว้าง 760px (`.wi-body.wi-print`), html-to-image + jsPDF
  (`window.pslLoadExportLibs()` เปิดจาก toolbar IIFE ตัวเดียวกับ Export PDF ผัง), A4 แนวตั้ง ตัดหน้าเฉพาะระหว่างแถว/บล็อก, ท้ายหน้า BU · ขั้นที่ · ผัง · เวลา Export · หน้า n/N,
  ชื่อไฟล์ `BU102_WI_Main_Step6_2026-10-22.pdf` — ทุกคนกดได้ (ไม่ต้องเข้าระบบ)
- **แท็บผังกระบวนการ + "+ เพิ่มผังกระบวนการ" + เกณฑ์รับเข้า/ผ่านตั้งต้น (2026-10-22, ผู้ใช้สั่ง 3 ข้อ):** (1) `WI_CRITERIA` ใน flow-engine.js = เกณฑ์รับเข้า/
  วิธีตรวจ/เกณฑ์ผ่านตั้งต้นรายขั้น (1–9, 10A, 10B, 11–15) จากเป้า KPI (Contamination ≤5% สะสม 1–9, ขยาย ≥2 เท่า/รอบ, True-to-type ≥99%, Rooting ≥85%,
  Acclimatization ≥90%, Hardening ≥95%, Potting ≥95%) + แถวอาหาร/วัสดุปลูก (`CRIT_MEDIA`/`CRIT_SOIL`) — `wiApplyCriteria()` เติมลงแถวอัตโนมัติของ `wiDerivedIO`
  เฉพาะผัง main/c1–c3 ที่มี `PSL_PROCESS_PLAN` (BU102, โปรไฟล์ LAB); แถว io ที่กรอกเองยังแทนทั้งชุดเหมือนเดิม — ไม่ได้เขียนลงฐานข้อมูล
  (2)(3) **dropdown `#dept-focus-select` ถูกแทนด้วยแท็บ `#process-flow-tabs`** (`.mini-tab-row.proc-flow-tabs` เหนือ `.focus-bar` ใน views ทั้ง 4 BU, `syncFlowTabs()`) —
  โหมดแก้ไข: ดินสอ (ชื่อผัง + "เริ่มนับเลขขั้นที่") / ถังขยะ (ไม่มีบน Main Process — Report/Cells/ผังองค์กรอ้าง main) / ปุ่ม "+ เพิ่มผังกระบวนการ" (key `f-xxxxxx`) —
  ลบผัง = ลบบทบาท/กล่อง/เส้นของผังนั้นในหน่วยความจำ มีผลเมื่อกดบันทึก — **ข้อมูล: `supabase/migrations/0027_process_flows.sql` (รันบน Supabase จริงแล้ว, สำรองตาราง process_*
  ใน scratchpad `live-0027/`)** ตาราง `process_flows (bu, key, label, seq, first_step)` (อ่านสาธารณะ, เขียน `has_perm('process_edit', bu)`, grant ชัดเจน), check ของ
  `process_roles.dept` เปลี่ยนเป็นรูปแบบ `^[a-z0-9_-]{1,40}$`, `publish_process` พารามิเตอร์ที่ 6 `p_flows default null` (null = ไม่แตะ process_flows) — seed ผังเดิม
  BU102 main "Main Process (C0)"/c1–c3 "Cycle N" (first_step 6), BU101 main — BU ที่ยังไม่มีแถวใช้รายการในโค้ด (`PROCESS_DEPTS`) จนกว่าจะเพิ่ม/แก้แท็บครั้งแรก —
  `deptMeta()`/`deptOrder()`/`firstStepOf()` อ่านจาก `flowList()`; ไฟล์สำรองมี `flows` (ไฟล์เก่าไม่มี = คงรายการผังเดิม); Export PDF ใช้ชื่อแท็บ
- **Export WI / Import WI เป็นไฟล์ Excel + หน้า Input/Output ใน Export PDF (2026-11-11, ผู้ใช้สั่ง + เลือก: เทมเพลต .xlsx / Import = สร้างผังใหม่ /
  "Export Import WI ทำได้แค่ผู้มีสิทธิ์แก้ไข และปรับ Export PDF ให้มีรายละเอียดแต่ละกระบวนการมี Input Output อะไรบ้าง"):** **ปุ่ม Export รวมเป็น dropdown เดียว (ผู้ใช้สั่ง
  2026-11-11 "ปุ่ม Export ให้อยู่รวมกัน แล้วเป็น Dropdown")** `#process-export-dd` > `#process-export-btn` "Export ▾" (`.btn.org-tool-btn`) + เมนู `#process-export-menu`
  (`.proc-save-menu` เดียวกับเมนูของปุ่มบันทึก): "Export PDF (ผังกระบวนการ)" `#process-export-pdf` (ทุกคน) / "Export WI (Excel)" `#process-wi-export-btn` (เฉพาะโหมดแก้ไข) —
  ระหว่างสร้างไฟล์ข้อความบนปุ่ม Export เปลี่ยนเป็น "กำลังสร้าง…"; ลำดับแถบ: Export ▾ / สรุปกระบวนการ / Import WI / บันทึก — `#process-wi-import-btn` "Import WI"
  แยกเป็นปุ่มเดี่ยว **โชว์เฉพาะโหมดแก้ไข** (`syncProcessToolbar`) — ทุก BU (engine) — ไลบรารี
  SheetJS `xlsx@0.18.5` จาก jsdelivr โหลดตอนกดครั้งแรก (`loadXlsxLib()`) — **ไฟล์ 1 ไฟล์ = ผังที่เลือกอยู่ 1 ผัง** แผ่นงาน: "ผังกระบวนการ" (รูปแบบไฟล์ `PSL-WI-1`, BU, ชื่อผัง,
  เริ่มนับเลขขั้นที่, วิธีใช้), "ขั้นตอน" (1 แถว = 1 กล่อง: รหัสกล่อง B01…, ขั้นที่ [อ้างอิง], รูปแบบ, พื้นที่, แถวที่ [เลขเดียวกัน = ขั้นเดียวกัน], บทบาท, ชื่อ/ข้อมูลย่อ/แท็กสีม่วง
  + ข้อมูล WI ทุกหัวข้อตาม `WI_STEP_COLS` — LAB/โรงงานต่างกันตาม `detailProfile`, ช่องรายการ = 1 บรรทัดต่อ 1 รายการ), "Input"/"Output" (หลายแถวต่อกล่อง อ้างด้วยรหัสกล่อง —
  ค่าที่ Export = แถวที่ WI แสดงจริง คือ io ที่กรอกเอง ไม่งั้นแถวอัตโนมัติ), "เส้นเชื่อม", "บทบาท", "พื้นที่" — ชื่อไฟล์ `BU102_WI_Main_YYYY-MM-DD.xlsx`
  — **Import** (`parseWiWorkbook()` → `confirm` สรุป → `applyWiImport()`): จับคู่หัวคอลัมน์ด้วยข้อความก่อนวงเล็บ + คำพ้อง (`WI_HEAD_ALIAS`) จึงกรอก WI เดิมลงเทมเพลต/เรียงคอลัมน์เองได้;
  **สร้างผังใหม่เสมอ** (`f-xxxxxx`, ชื่อซ้ำต่อท้าย "(นำเข้า)") ไม่แตะผังเดิม — บทบาทใหม่ทั้งหมด, **พื้นที่ใช้ร่วมกับที่มีถ้าชื่อตรงกัน** ไม่งั้นสร้างใหม่ (พื้นที่ใช้ร่วมทุกผังตามโมเดลเดิม
  จึงโผล่เป็นพื้นที่ว่างในผังอื่นด้วย), id กล่อง `node-wi-<key>-N` / เส้น `conn-wi-<key>-N`, มีผลบนเว็บเมื่อกด "บันทึก" — ปฏิเสธทั้งไฟล์ถ้า: ไม่มีแผ่น "ขั้นตอน", รหัสกล่องซ้ำ,
  บทบาทเดียวกันแถวเดียวกันเกิน 2 กล่อง; ข้าม + แจ้ง: แถวไม่มีชื่อ, รหัสที่ไม่มีในแผ่นขั้นตอน — เนื้อหาเก็บใน `detail_overrides` + `wiImport:true` → `baseDetailFor()` คืน null
  (ไม่ดึงข้อมูลอ้างอิงของผังอื่นตามเลขขั้นมาเติมช่องว่าง), ไม่มีป้าย "แก้ไขแล้ว", ซ่อนปุ่ม "คืนค่าเดิม" (จะลบเนื้อหาที่นำเข้า), ท้าย WI ขึ้น "นำเข้าจากไฟล์ WI (Excel)"
  — ข้อมูลแผน Excel (`plan`/`summary`) ไม่อยู่ในไฟล์ WI — **Export PDF (ทุกคนกดได้เหมือนเดิม)** ต่อท้ายด้วยหน้า A4 แนวตั้ง "Input / Output ของแต่ละกระบวนการ"
  (`wiIoReportHtml()` = กล่อง process ทุกกล่องตามลำดับผัง: Input รายการ/จำนวน/เกณฑ์รับเข้า, Output รายการ/จำนวน/เกณฑ์ผ่าน/ส่งต่อไป — ตัดหน้าเฉพาะระหว่างแถว, เลขหน้ารวมทั้งไฟล์)
  — ทดสอบ Playwright: Export→Import กลับของ Main BU102 (27 กล่อง/28 เส้น ตรง, ไม่มีตำแหน่งชน), ไฟล์พิมพ์เอง/ไฟล์ผิด, BU101 (โรงงาน) + บันทึกฟอร์มแก้ไขแล้ว `wiImport` ยังอยู่
  — **Export WI เป็น "เอกสาร WI" จริง (2026-11-11 รอบ 2, ผู้ใช้: "Export ออกมามันไม่เหมือน WI เลย" + เลือก: 1 แผ่นงานต่อ 1 กระบวนการ + แผ่นข้อมูลซ่อนไว้ / เพิ่มครบ 4 หมวด):**
  `exportWiXlsx()` เขียนใหม่ด้วย **ExcelJS** (`exceljs@4.4.0` จาก jsdelivr โหลดตอนกดครั้งแรก — SheetJS CE เขียนสไตล์/ตั้งค่าหน้ากระดาษไม่ได้ จึงใช้เฉพาะ Import ที่ยังอ่านด้วย SheetJS)
  ไฟล์ = แผ่น "ผังกระบวนการ" (ปกมองเห็นได้ ป้ายค่าคอลัมน์ A/B ที่ Import อ่าน) → แผ่น **"WI <ขั้นที่> <ชื่อ>"** 1 แผ่นต่อกล่องรูปแบบกระบวนการ (A4 แนวตั้ง fit-to-width, ฟอนต์ Tahoma, ท้ายกระดาษ
  BU · ชื่อ WI · เลขที่เอกสาร Rev. · หน้า n/N, ซ่อนเส้นตาราง) → แผ่นข้อมูล **ซ่อนอยู่** `ขั้นตอน/Input/Output/ประวัติการแก้ไข/เส้นเชื่อม/บทบาท/พื้นที่` (Import อ่านเฉพาะแผ่นเหล่านี้ — **แก้ที่แผ่น WI ไม่ถูกนำเข้า**
  บอกไว้ในปก; ผู้ใช้ Unhide เองถ้าจะแก้) — `wiFillSheet()` วาง: แถบหัวกรมท่า → ตารางหัวเอกสาร (เลขที่/หน่วยงาน/Rev./วันที่บังคับใช้/ระยะเวลา/เริ่มวันที่/ภาชนะ/สูตร/ผู้รับผิดชอบ/บทบาท·พื้นที่)
  → หัวข้อเลขกลมตามจอ: 1 วัตถุประสงค์และขอบเขต / 2 คำนิยามและเอกสารอ้างอิง / 3 Input / 4 ขั้นตอนปฏิบัติงาน / 5 Output / 6 จุดควบคุมและการจัดการ / 7 ข้อมูลประกอบ / 8 ประวัติการแก้ไขและการลงนาม —
  ความสูงแถวประมาณเองจากจำนวนบรรทัด (ExcelJS ไม่ auto-fit เซลล์ merge), `PAGE_CAP`=880pt: หัวข้อใหม่ไม่เริ่มในช่วงท้ายหน้า (ตัดหน้าด้วย `addPageBreak`), ตารางลงนามต้องการที่ ~250pt จึงมักขึ้นหน้า 2 ของแต่ละ WI
  — **ฟิลด์ใหม่ (เก็บใน `detail_overrides` ทุก BU, ไม่ต้องรัน SQL):** `rev`, `effectiveDate` (text), `purpose`, `scope`, `definitions` (list "คำ = ความหมาย" → `wiDefRows()`), `references` (list),
  `revHistory` (rows rev/date/change/by), `sign.prepared/reviewed/approved` + `…Date` — อยู่ในฟอร์ม "แก้ไขข้อมูล" (`OBJ_GROUP`/`DEF_GROUP`/`REV_GROUP`/`SIGN_GROUP`, `WI_FORM_SECTIONS` มีเลขที่แสดง [2] ตรงกับ WI/Excel),
  ใน Modal WI (`openBoxDetail` เลขหัวข้อนับอัตโนมัติ, `wiPlainTable`) และ Export PDF ของ WI (ลอกจาก DOM เดียวกัน) — กล่องเริ่มต้น/ตัดสินใจไม่เห็นฟิลด์พวกนี้ (ไม่ใช่ `basic`) — Import อ่านคอลัมน์ใหม่ใน `ขั้นตอน`
  (`WI_STEP_COLS`) + แผ่น `ประวัติการแก้ไข` (`WI_REV_COLS`, อ้างด้วยรหัสกล่อง) — ทดสอบ Playwright (BU102 31 แผ่น/27 กล่อง, BU101 12 แผ่น/5 กล่อง): กรอกฟอร์ม → Export → Import ฟิลด์ใหม่ครบ, แปลง LibreOffice → PDF ตรวจหน้าตา A4
- **เส้นเชื่อมผัง Process คลิกง่ายขึ้นในโหมดแก้ไข (2026-10-05, ผู้ใช้: "เส้นในผังชี้ยากมาก ตอนที่จะแก้ไข"):** เส้นที่มองเห็น (`.conn-path`)
  บางแค่ ~1.3px — `draw()` วาด path โปร่งใสซ้อนทับอีกเส้น (`.conn-hit`, `stroke-width:14`, d เดียวกัน, `data-edge` เดียวกัน, มี `<title>`
  "คลิกเพื่อแก้ไข/ลบเส้นเชื่อม: A → B") รับคลิก/hover แทน — `pointer-events:stroke` เฉพาะ `body.is-process-edit` (โหมดทั่วไปไม่มีผล)
  — hover เส้นหรือป้าย → ทั้งเส้น+ป้ายเป็นสีส้ม `#E8590C` หนาขึ้น (class `.is-hot` ผ่าน mouseover delegation บน `#flow-grid`) — click handler
  เดิมหา `path.conn-path[data-edge]` เจาะจงแล้ว (มี 2 path ต่อเส้น) — กล่อง (positioned) ยังอยู่เหนือ overlay ปุ่มบนกล่องจึงไม่โดนบัง —
  ยืนยันด้วย Playwright: ทั้ง 20 เส้นของ Main คลิกโดนได้ที่ระยะ 5px จากเส้น
- **ปุ่ม "Export PDF" ผังกระบวนการ (2026-10-08, ผู้ใช้เลือก: PDF / ผังที่กำลังเลือกอยู่ / ทุกคนเห็น):** `#process-export-btn`
  (component `.btn.org-tool-btn` เดียวกับ "ดูเต็มจอ" ของผัง Organization) อยู่ใน `.focus-bar-right` ก่อนปุ่มบันทึก — สร้างใน toolbar IIFE ของ
  flow-engine.js จึงมีทุก BU — `exportProcessPdf()`: โหลด `html-to-image@1.11.11` + `jspdf@2.5.1` จาก jsdelivr **ตอนกดครั้งแรกเท่านั้น**,
  สลับเป็นโหมดทั่วไปชั่วคราวถ้ากำลังแก้ไข, ใส่ class `.flow-grid.is-exporting` (style.css: ทุกพื้นที่สีเต็มไม่หรี่/ไม่มี transition, ซ่อน `.qwp-icon`
  ด้วย visibility) แล้ว `htmlToImage.toCanvas(#flow-grid)` (ล้มเหลว → ลองใหม่ `skipFonts`) จากนั้นคืนโหมด/ตัวกรองพื้นที่เดิม — ตัดหน้า A4 (แนวตั้ง;
  แนวนอนถ้ากริดกว้าง >1300px) **เฉพาะจุดที่ไม่ตัดผ่านกล่อง/แถบพื้นที่/หัวบทบาท** (แถบพื้นที่ติดกับแถวแรกของมันเสมอ), หน้า 2+ ทำซ้ำแถวหัวบทบาท —
  ข้อความหัว/ท้ายหน้า (ชื่อหน้า, ชื่อกระบวนการ, อัพเดตล่าสุด, เวลา Export, หน้า n/N) วาดบน canvas ทั้งหมด jsPDF จึงไม่ต้องมีฟอนต์ไทย — ชื่อไฟล์
  ASCII `BU102_Process_Main_2026-10-08.pdf` / `..._C1_...` — ทดสอบ Playwright: route jsdelivr ไปไฟล์จาก `npm pack` (sandbox ต่อ jsdelivr ไม่ได้)
- **แจ้งเตือน "บันทึกสำเร็จ" เป็น modal แล้ว ทั้งผัง Process และผัง Organization (2026-10-02, ผู้ใช้วงข้อความ inline "บันทึกแล้ว —
  เพจอื่น..." ของหน้า Process ก่อน แล้วสั่งให้หน้า Organization ทำแบบเดียวกัน)** — `window.pslShowSavedModal()` อยู่ใน IIFE แยกของ
  ตัวเองใน flow-engine.js (**ไม่ได้อยู่ในบล็อก publish ของผัง Process** เพราะบล็อกนั้น return ทันทีถ้าไม่มี `hasProcessDb` — BU101
  มีแต่ผัง Organization) สร้าง `#psl-saved-modal` ด้วย JS ครั้งแรกที่ใช้ (ไม่ได้แก้ markup ใน views) ใช้ `.modal-overlay` เดิม +
  `.save-toast` (style.css): ไอคอนถูก + "บันทึกสำเร็จ" + "เพจอื่นที่เปิดอยู่จะอัปเดตให้อัตโนมัติ" + แถบนับถอยหลังด้านล่าง — ค้าง
  `SAVED_MODAL_MS = 3000` แล้วหายเอง (ผู้ใช้ขอ 3 วินาที ปรับค่าคงที่นี้ที่เดียว), คลิกที่ใดก็ได้/Esc ปิดก่อนได้, กดบันทึกซ้ำนับใหม่ —
  เรียกจาก `#publish-btn` (flow-engine.js) และ `window.pslOrg.publish()` (org-chart.js, fallback เป็น inline เดิมถ้าไม่มีฟังก์ชันนี้)
  — **ปรับเป็น 3 สถานะ (2026-10-02, ผู้ใช้เลือก "แบบ ข." เพราะรู้สึกว่า modal ขึ้นช้า — เดิมขึ้นหลังบันทึกเสร็จเท่านั้น ระหว่างรอมีแค่
  inline "กำลังบันทึก…" ตัวเล็ก):** `window.pslSaveModal.saving()` ขึ้นทันทีที่กดบันทึก (spinner "กำลังบันทึก…" — ระยะเวลาเท่ากับการ
  บันทึกจริง, คลิก/Esc ปิดไม่ได้ระหว่างรอ) → `.success()` (ค้าง `SAVED_MODAL_MS` = **500ms** — ผู้ใช้ลดจาก 3 วิ → 800ms → 500ms; แถบนับถอยหลังด้านล่างถูกลบออกแล้วตามคำขอ เพราะชวนเข้าใจผิดว่าเป็นเวลาบันทึก) หรือ
  `.error(msg)` (ไอคอนแดง + ข้อความ error + ปุ่ม "ปิด", ไม่หายเอง) — `pslShowSavedModal()` = `success()` — inline status ใช้เป็น fallback
  เฉพาะหน้าที่ไม่มี modal — **บั๊กที่แก้ไปด้วย:** click handler ปิด `.modal-overlay` แบบ generic ในบล็อก KPI-table modal ของ Report
  ปิด modal บันทึกตอนคลิกฉากหลังระหว่างกำลังบันทึก — จำกัดให้ปิดเฉพาะ `#kpi-table-modal-*` แล้ว (modal อื่นจัดการคลิกฉากหลังเอง)
  — ยืนยันด้วย Playwright (จำลอง RPC ช้า 1.5 วิ/ล้มเหลว): BU102 Process/Organization และ BU101 Organization
- **หัวหน้าผัง Process เปลี่ยนตามหน้า Organization (3 ข้อ):** (1) ใต้แท็บ Process/Oprins Mapping เป็น
  `.org-page-head` เดียวกับหน้า Organization (reuse class) ชื่อ "Business Process: 102 Micropropagation Plantlet"
  + ป้าย `#process-updated` ("อัพเดตล่าสุด DD/MM/YYYY") อ่าน `process_meta.updated_at` ที่มีอยู่แล้วตั้งแต่ 0002
  (ไม่ต้องรัน SQL เพิ่ม) กดบันทึกสำเร็จแล้วเปลี่ยนเป็นวันนี้ทันที — section-head "04 ขั้นตอนการปฏิบัติงาน (Quality Work
  Procedure)" ถูกแทนด้วยหัวนี้ (2) **ข้อมูลนำถูกลบออกจาก `BU102/views/process-view.html` ทั้งก้อน** (ปุ่ม
  `#intro-toggle-btn` + `#intro-collapsible` = หัวเอกสาร QWP, 01 รายละเอียดขั้นตอน, 02 ทะเบียนประวัติเอกสาร, 03
  Legend) — `toggleIntro()`/IIFE ใน flow-engine.js no-op เองเพราะหา element ไม่เจอ — section "05 การอนุมัติเอกสาร"
  (`.signoff` ผู้จัดทำ/Process Owner) ท้ายหน้าก็ถูกลบตามคำขอถัดมาแล้ว (ไม่มี JS อ้างถึง, CSS `.signoff` ยังอยู่เป็น dead style) (3) สวิตช์ `#process-mode-toggle` ขนาดเท่ากับ `#org-mode-toggle` แล้ว (92×38px,
  14px) — CSS selector ร่วม `.org-toolbar.is-v2 .org-mode-toggle, .focus-bar.is-qwp .proc-mode-toggle`
- **เส้นเชื่อมผัง Process เป็นเส้นฉาก (orthogonal) ทั้งหมดแล้ว ไม่มีเส้นโค้ง** ตามคำขอผู้ใช้ ("หักมุมฉากและเล่นตรง") —
  `draw()` ใน flow-engine.js สร้าง path ด้วย `V`/`H` ล้วน (ไม่มี `C`/`Q`): เส้นปกติออกขอบล่างกึ่งกลางกล่องต้นทาง →
  ลงตรง → หักแนวนอนที่ `jogY` (ใกล้ต้นทาง: `y1 ± min(24, ครึ่งระยะ)` ให้แตกกิ่งแบบต้นไม้ เช่น split→10A/10B) →
  ลงตรงเข้าขอบบนกล่องปลายทาง; ถ้า x ตรงกันเป็นเส้นดิ่งเส้นเดียว — `route:'early'` หักที่ `y1+24` แบบเดิม,
  `route:'left'/'right'` เดินออกข้าง→ดิ่งตามขอบกริด→เข้าข้าง (ตัดมุมโค้ง Q ออก) — ป้าย (เช่น 40%/50%) วางข้างช่วงดิ่ง
  สุดท้ายใต้มุมหัก `labelX = x2 + (label_dx ?? 6)` (`label_dx` เดิม เช่น -34 ของ 10A ยังใช้เลื่อนป้ายไปซ้ายเส้นได้พอดี)
  — `.conn-path` เพิ่ม `stroke-linejoin:miter` ให้มุมคม — ไม่ได้แตะข้อมูลใน Supabase เลย (แค่วิธีวาด)
  — **ปรับกติกา 2 ข้อ (2026-10-02, ผู้ใช้แนบ mockup):** (1) ปลายทาง**อยู่ข้างล่าง** → เส้นลงจากขอบล่างกล่องเสมอ (แบบเดิม)
  (2) **เส้นย้อน/ปลายทางอยู่สูงกว่า** (`br.top < ar.bottom` คนละแถว) **หรือเส้นลงที่จะทะลุกล่องอื่นระหว่างทาง** (`hitsBox()` เช็ค
  rect ของทุก `[data-node-id]` ยกเว้นต้นทาง/ปลายทาง) → เส้นด้านข้าง: ออกข้างซ้ายกล่องต้นทางที่กึ่งกลางความสูง → ดิ่งที่ห่างจากขอบ
  ซ้ายสุดของกล่องที่อยู่ในช่วงนั้น 18px (`nodeRects()`) → เข้าข้างซ้ายกล่องปลายทาง (ตรงกับ mockup Process 2 → Process 1) —
  `route:'right'` = ใช้ฝั่งขวาแทน, `route:'left'/'right'` บังคับเส้นด้านข้างเสมอ (ไม่ใช่วิ่งไปขอบกริด x=16 แบบเดิมแล้ว) — ป้ายของเส้น
  ด้านข้างวางนอกเส้นดิ่ง (ไม่หมุน -90° แล้ว) — กรณีแถวเดียวกันคนละเลน และ decision → เลนอื่นข้างล่าง (มุมเพชร→แนวนอน→ลง) เหมือนเดิม
  (decision ก็ตกไปเส้นด้านข้างถ้าช่วงดิ่งทะลุกล่อง) — ข้อมูลจริงตอนนี้ยังไม่มีเส้นย้อน ทดสอบด้วยเส้นสังเคราะห์ (10A→ขั้นที่ 6 ของ C1,
  15→14 ของ Main): ทุกเส้นใน Main/C1–C3 ไม่ทะลุกล่องใดเลย
- **เลนผัง Process กว้างเท่ากันทุกเลน ขั้นต่ำ 400px + รายละเอียด Main Process ครบ (คำขอ 2 ข้อ):**
  (1) `render()` ตั้ง `grid-template-columns` = `100px` + `minmax(400px,1fr)` ทุก Role (`LANE_MIN`, เลิกแยก
  2fr ให้เลนที่มี step-pair แล้ว — `pairRoles` ถูกลบ) และ `min-width` ของกริด = 100 + เลน×(400+16) + 48 —
  ถ้าเกินจอ `.flow-scroll` (wrapper เดิม) เลื่อนแนวนอนได้ ตัวหน้าเว็บไม่ล้น (2) กล่อง `node-main-*` ได้รายละเอียด
  "ดูรายละเอียด" ครบแล้ว — IIFE ท้าย `BU102/stage-details.js` คัดลอก entry ต้นทางตอนโหลด (ขั้น 1–9, 10B, 11–13
  จากสาย R&D; 14–16 จาก Production) ตัดป้าย `[สาย R&D]`/`[R&D]` ออกจากชื่อ ตั้ง `dept:'Main Process'`, ลบ `note`
  ของขั้น 13 (พูดถึงส่งมอบ R&D→Production เฉพาะผังแผนก), ไม่ทับ entry ที่มีอยู่แล้ว (`node-main-10a`) — แก้
  ต้นทางที่เดียวแล้ว Main ตามเอง, `detail_overrides` ใน Supabase ยังชนะเสมอถ้ามีคนแก้ผ่าน UI — ผลพลอยได้:
  checklist "Stage ที่เกี่ยวข้อง" ของผัง Organization มีกลุ่ม "Main Process" เพิ่ม (org-chart.js จัดกลุ่มตาม dept อยู่แล้ว)
- **แก้ต่อ: รายละเอียด Main Process ยังไม่ขึ้นบนเว็บจริง** (ผู้ใช้ส่งภาพ "ขั้นที่ 1 — ตัดชิ้นส่วนไผ่ใส่ขวด" มีแค่ชื่อ+แท็ก
  Main Process) — IIFE ใน stage-details.js ผูกด้วย id `node-main-*` ของ seed เท่านั้น แต่กล่อง Main บนเว็บจริงถูกแก้/สร้างใหม่
  จาก UI (ชื่อมี "ขั้นที่ N —" นำหน้า, id อาจเป็น `node-custom-*`) และ/หรือเคยกด "แก้ไขข้อมูล" บันทึกไว้ตอนยังไม่มีรายละเอียด ทำให้
  `detail_overrides` เป็น object ที่มีแค่ title (ฟิลด์อื่น null) ซึ่ง truthy จึงบัง fallback ไป STAGE_DETAILS ทั้งก้อน — แก้ที่
  `richDetailFor()` ใน flow-engine.js: (1) **merge ทีละฟิลด์** — ฟิลด์ที่ override ไว้และไม่ว่างชนะ ฟิลด์ว่าง (`null`/`''`/`[]`/
  object ที่ว่างทั้งหมด) ใช้ค่าอ้างอิงแทน (ข้อแลกเปลี่ยน: ล้างฟิลด์ให้ว่างผ่านฟอร์มไม่ได้ถ้ามีค่าอ้างอิงอยู่) (2) กล่อง dept `'main'` ที่ไม่มี
  entry ของตัวเอง หาต้นทางจาก **ชื่อกล่องที่ normalize แล้ว** (ตัด "ขั้นที่ N —" และ "[สาย R&D]") เทียบกับกล่อง R&D/Production
  ใน NODES (R&D ก่อน) หรือชื่อใน STAGE_DETAILS — ไม่เจอค่อยใช้ **เลขขั้นที่นับแบบเดียวกับ render()** (`MAIN_STEP_SOURCE`,
  ขั้นที่ 10 แยกตาม slot 0→10A/1→10B) — ทดสอบด้วย fixture ที่เปลี่ยน id Main เป็น node-custom-* + override ว่าง + ชื่อไม่ตรง:
  ครบทุกกล่อง ไม่กระทบ R&D/Production
- **วางกล่องข้างๆ กันคนละเลน (ขั้นเดียวกัน) ได้แล้ว** (ผู้ใช้แนบ mockup: Decision แตกเป็น Process 2 เลนเดิม + Process 3 อีกเลน
  ในขั้นที่ 3 เดียวกัน) — โมเดลข้อมูล/`render()` รองรับอยู่แล้ว (แถว = `zone_id`+`row_order`, คอลัมน์ = `role_id`) ขาดแค่ทางเลือกใน
  ฟอร์ม: `pslNextRowChoices()` เพิ่ม mode ที่ 3 **`'beside'`** ("วางข้างๆ "…" (ขั้นเดียวกัน คนละเลน)") ต่อแถว เสนอเฉพาะเมื่อยังมีเลน
  ของ dept นั้นว่างในแถว (`freeRoles`, กล่องที่กำลังย้ายไม่นับ) — ใช้เลนจาก "วางในเลน" (เลือก option แล้วสลับเลนไปเลนว่างแรกให้เองถ้า
  เลนที่โชว์อยู่ไม่ว่าง ผ่าน `data-free-roles`) — `addNode()`/`moveNode()` ใช้ `row_order` ของแถวนั้นตรงๆ `slot:0` ไม่ renumber —
  ถ้าเลนนั้นมีกล่องในแถวแล้ว alert (`BESIDE_TAKEN_MSG`) และไม่ปิด dialog (คู่ในเลนเดียวกันยังเป็น mode `'same'`) — ฟอร์ม "ย้ายตำแหน่ง"
  ของกล่องที่แชร์แถวกับกล่องอื่นตั้งค่าเริ่มต้นเป็น "จับคู่"/"วางข้างๆ" แถวเดิม (เดิมตั้งเป็น "หลังแถวบน" ทำให้แค่กดบันทึกเปลี่ยนรูปแบบก็แยกกล่อง
  ออกไปแถวใหม่) — **เส้นเชื่อม (`draw()`) เพิ่ม 2 กรณี:** กล่องแถวเดียวกัน (ช่วงแนวตั้งซ้อนกัน) ต่อขอบข้าง→ขอบข้างแนวนอน, และ
  กล่องตัดสินใจ→กล่องคนละเลนที่อยู่ต่ำกว่า ออกจาก**มุมข้างของเพชร** แนวนอนแล้วลงเข้าขอบบน (ตาม mockup) — ใช้ rect ของ `.diamond-inner`
  (`visRect()`) ไม่ใช่กล่องเต็มเลน, ป้ายกึ่งกลางช่วงแนวนอน — เส้นแบบเดิมทั้งหมด (ดิ่ง/หักฉาก/left/right/early) ไม่เปลี่ยน
- **กล่องเริ่มต้น/สิ้นสุด (terminator) ไม่ยืดตามความสูงแถวแล้ว** (ผู้ใช้ส่งภาพ "Production: รับกล้าไผ่" ที่วางข้างกล่องตัดสินใจ
  แล้วกลายเป็นแคปซูลสูงมาก ไอคอนไปจมในโค้งมุมซ้ายล่าง) — `.lane-cell{align-items:stretch}` ทำให้ pill สูงเท่าแถว (แถวที่มีเพชร
  สูง ~200px) — `.flow-grid.is-qwp .shape-terminator` เพิ่ม `align-self:center; min-height:0` (สูงตามเนื้อหา ~80px อยู่กลาง
  แถว) และ `padding:14px 48px 12px` (ซ้ายขวา ≥ รัศมีโค้งปลาย ไอคอนอยู่ช่วงแบนของกล่อง) — แก้เฉพาะ terminator ตามที่ขอ
  (กล่อง Process ที่อยู่แถวเดียวกับเพชรยังยืดตามแถวแบบเดิม)
- **ผัง Process เปลี่ยนเป็น Main Process + Cycle 1/2/3 ตาม Excel `Process_LAB_R6_22092026.xlsx` (2026-09-30) — R&D
  Process/Production Process ถูกลบทิ้งถาวร (ผู้ใช้เลือกเอง):** แท็บ `16-ตอนC0` = Main, `16 -ตอน C1`/`16-ตอนC2`/`16-ตอนC3` =
  รอบวนลูปแม่พันธุ์ (dept ใหม่ `'c1'`/`'c2'`/`'c3'`), `สรุป16-ตอน` = สรุป Input/Output/Stock/Timing ต่อรอบ — **ผู้ใช้ยืนยัน:**
  (1) 10A ของรอบก่อนกลายเป็น Stage 5 ของรอบถัดไป จึงเริ่มทำงานที่**ขั้นที่ 6** (Sub-culture #2) — แก้เป็นขั้นที่ 6 ทั้งหมดรวม Main
  (แท็กบน 10A = "↺ กลับไป Sub-culture #2 (ขั้นที่ 6) → Cycle N", ไม่ใช่ Sub-culture #1 แล้ว) (2) ผัง Cycle แสดงเฉพาะช่วงวนลูป
  (กล่องเริ่ม "รับแม่พันธุ์จาก 10A ของ …" แล้วขั้นที่ 6–15, เลนและเส้นเชื่อมเหมือน Main ตัวจริงจากไฟล์สำรองเว็บ 2026-09-30:
  เลน R&D/Production, decision "ส่งมอบกล้าไผ่"/"แบ่งเพื่อทำแม่พันธุ์" หลังขั้นที่ 9) (3) **Main แก้ตาม Excel ด้วย** — เหลือ 15
  ขั้น (13 ลงตะกร้า/เข้า Greenhouse, 14 ถุงดำ 3 นิ้ว 120 วัน, 15 ถุงดำ 5 นิ้ว 90 วัน, ขั้นที่ 16 ลบออก) (4) ใช้ Excel ฉบับล่าสุดที่ผู้ใช้ส่ง
  (ฉบับแรก C2/C3 คำนวณผิด; ปัจจุบันคือ `Process_LAB_R1.xlsx` — ต่างจาก R6 แค่เติมจำนวนขวด/batch ของขั้นที่ 8–10B ใน C1–C3, SQL ไม่เปลี่ยน) — **ข้อมูลอยู่ 2 ที่:** โครงผัง (Role/กล่อง/เส้น) อยู่ใน Supabase ผ่าน
  `supabase/migrations/0005_process_cycles.sql` (ขยาย dept check เป็น rd/prod/main/c1/c2/c3 — rd/prod ยังอนุญาตไว้เผื่อคืนค่าจาก
  ไฟล์สำรองเก่า) + `supabase/seed/process_cycles_seed.sql` (ลบ rd/prod, update กล่อง Main ตาม id, สร้าง Cycle — รันซ้ำได้,
  verify กับ local Postgres + ข้อมูลจากไฟล์สำรองจริงแล้ว) — **ผู้ใช้ต้องรัน 2 ไฟล์นี้เอง**; ตัวเลขแผนต่อขั้น (วัน/ขวด/batch/
  จำนวนต่อขวด/เนื้อเยื่อ/สัดส่วนแบ่ง/เปลี่ยนขวด-สูตร/อุปกรณ์/station/คน/ชั่วโมง/Note) อยู่ในไฟล์ static ใหม่
  **`BU102/process-plan.js`** (`window.PSL_PROCESS_PLAN[dept].steps["6"|"10A"|…]` + `.summary`) — ทั้ง 2 ไฟล์ SQL และ
  process-plan.js **generate จาก `supabase/seed/tools/gen_process_cycles.py <xlsx>`** (ค่าตามชีทเป๊ะ ไม่ปัดเศษ, คำนวณเองแค่
  `dayStart` = ผลรวมวันสะสม) Excel อัปเดตเมื่อไรให้รันสคริปต์ใหม่ อย่าแก้มือ — **โค้ด (flow-engine.js):** `PROCESS_DEPTS`
  (key/label/`firstStep`/next) แทนการ hardcode rd/prod; `#dept-focus-select` สร้าง option ใหม่ทุก render จาก dept ที่มี Role จริง
  (`syncDeptSelect()`, Main เสมอ — Cycle โผล่เองเมื่อ seed รันแล้ว, ค่าเก่า rd/prod ใน localStorage ตกไปที่ Main); ตัวนับ
  "ขั้นที่" เริ่มที่ `firstStep` ของ dept (Cycle = 6) ทั้งใน `render()`/`pslNextRowChoices()`/`stepOfNode()`; รายละเอียดกล่อง
  (`baseDetailFor`) = STAGE_DETAILS ต้นทางตามเลขขั้น (`MAIN_STEP_SOURCE` — **ไม่มีขั้นที่ 15/16 แล้ว** เพราะรายการเดิมเป็นถุง 7
  นิ้ว/สูง 100 ซม. ผิดความหมาย; 10A → `node-main-10a` ที่แก้โน้ตเป็นเรื่องวนขั้นที่ 6/Cycle แล้ว) + ทับด้วยแผน Excel
  (ระยะเวลา/วันเริ่ม/สูตรดินขั้น 13–15, section "ข้อมูลตามแผนการผลิต (Excel)" แทน "ปริมาณ/อัตราการขยาย", กล่องเริ่มของแต่ละรอบมี
  "สรุปผลของรอบ") แล้ว `detail_overrides` ของผู้ใช้ยังชนะสุด — **แผน Excel ใช้เฉพาะเมื่อมี Role ของ `c1` แล้ว (`planReady()`)**
  กันไม่ให้ข้อมูลถุง 5 นิ้วไปแปะบนกล่องถุง 7 นิ้วของ Main เดิมก่อนรัน SQL — ก่อนรัน SQL เว็บยังเป็น Main 16 ขั้นเดิม (ไม่พัง) แค่
  ไม่มี Cycle ให้เลือก — **จุดข้อมูลใน Excel ที่ดูแปลกแต่ใส่ตามจริง:** C2 ขั้นที่ 11–12 เคยเป็น 185,856 (แก้ใน Excel แล้วเป็น 743,424), สรุป C2
  734,424 vs ชีท 743,424 (เดิม 734,242) — **ผู้ใช้สั่ง "ให้ยึดเลขตามในแท็บC2"**: สคริปต์ (`align_summary_to_sheets()`) ใช้ผลผลิต 10B ของชีท Cycle เป็น Output (Stock/Production) ของรอบนั้นและเป็น Input ของรอบถัดไปเมื่อแท็บสรุปไม่ตรง (C2 out/C3 in = 743,424, C3 batch = 743,424÷220 = 3,379.2) บันทึกเหตุผลไว้ใน `summary.sheetOverride`, Main รวม 553 วัน (สรุปเคยเขียน 533 แก้แล้ว), C3 แบ่ง 10A/10B = 10%/90%, คอลัมน์ station ของขั้นท้ายๆ เป็น
  ตัวเลขแปลก (5400/5670/0.05) — ตัวเลขหลุดคอลัมน์ในชีท (J/K ของขั้นที่ 14 = 3,008,000/24,064,000) ไม่ได้ใส่ — Report/ผัง
  Organization/STAGE_DETAILS ของ R&D/Production ไม่ได้แตะ (อ่าน actuals.js/stage-details.js ไม่ได้อ่านตาราง process)
- **ข้อมูล Excel แก้ไขได้บนเว็บแล้ว + Stage ในผัง Organization ผูกกับ Main Process (2026-10-02, ผู้ใช้เลือก "ทางที่ 2 แก้ได้ทุกฟิลด์"):**
  (1) ฟอร์ม "แก้ไขข้อมูล" (`EDIT_GROUPS` ใน flow-engine.js) มีกลุ่ม "ข้อมูลตามแผนการผลิต (Excel)" (`plan.*` ทุกฟิลด์ที่
  `planDetailHtml` แสดง — กล่อง process เท่านั้น) และ "สรุปผลของรอบ (Excel)" (`summary.*` — เฉพาะกล่องเริ่มต้นที่มี summary,
  ฟิลด์ `basic` เพราะกล่องเริ่มเป็น terminator) — สัดส่วน (`pct:true`) แสดง/กรอกเป็น % เก็บเป็นเศษส่วนแบบ Excel, ช่อง
  `numeric:true` (station/คน/ชั่วโมง) เก็บเป็นตัวเลขถ้ากรอกเป็นตัวเลข ไม่งั้นเป็นข้อความ — **`saveEditModal()` เก็บลง
  `detail_overrides.plan`/`.summary` เฉพาะฟิลด์ที่ต่างจากค่า Excel** (เทียบ `baseDetailFor()`, tolerance 1e-6) และ
  `richDetailFor()` merge ทีละฟิลด์สำหรับ 2 key นี้ (key อื่นยังแทนทั้งก้อนเหมือนเดิม) — ฟิลด์ที่ไม่ได้แตะยังตาม
  process-plan.js เมื่อ generate ใหม่จาก Excel; ฟิลด์ที่แก้แล้วชนะ Excel เสมอ (ผู้ใช้รับทราบ) จนกว่าจะกด "คืนค่าเดิม"
  (ล้างทั้ง detail_overrides) — ไม่ต้องแก้ schema (jsonb เดิม) — ล้างฟิลด์ให้ว่างไม่ได้ (ว่าง = กลับไปใช้ค่า Excel)
  (2) checklist "Stage ที่เกี่ยวข้อง" ของผัง Organization (`org-chart.js` `stageChoices()`) มาจาก
  `window.pslMainStages()` (flow-engine.js) = ขั้นที่มีเลขของ Main Process จากข้อมูลสดใน Supabase ("ขั้นที่ N — ชื่อ",
  เรียง 1…10A,10B…15, id = node id ของ Main เช่น `node-main-stage5`) แทน STAGE_DETAILS (R&D/Production เดิม) — ค่าเก่าที่
  เลือกไว้เป็น id R&D/Production (`node-stage5`, `node-rd-10a`…) map ไปขั้น Main เลขเดียวกันด้วย title "ขั้นที่ N" ของ
  STAGE_DETAILS (`resolveStageId()`) ทั้งตอนแสดงและตอนติ๊ก; อันที่ไม่มีคู่ใน Main (ขั้นที่ 16, จุดแบ่ง 40/60) หายไปเมื่อกด
  บันทึก — แท็กสี `.is-main` (ม่วง) — BU ที่ไม่มี process data (BU101) ยังใช้ STAGE_DETAILS เดิม
- **Oprins Mapping เป็นปุ่ม + Modal แล้ว ไม่ใช่แท็บ (2026-10-22, ผู้ใช้สั่ง "เอาแท็บ Process | Oprins Mapping ออก เปลี่ยน Oprins เป็นปุ่มเหมือนตาราง KPI ของหน้า Report"):**
  แถว `.mini-tab-row` (`#tab-process-btn`/`#tab-oprins-btn`) ถูกลบจาก `BU102/views/process-view.html` — หัวหน้า `.proc-page-head` มี `.proc-head-actions` = ปุ่ม `#oprins-open-btn`
  (`.btn-kpi-table` component เดียวกับ "ตาราง KPI" ของ Report) + ป้ายอัพเดตล่าสุด — ตาราง Oprins ย้ายเข้า `.modal-overlay.rr-kpi-modal#kpi-table-modal-oprins` (เปิดด้วย
  `pslOpenKpiTableModal('oprins')`, ปิดด้วย ✕/คลิกฉากหลัง/Esc — รายการ Esc ใน flow-engine.js เพิ่ม `'oprins'`) เนื้อตารางไม่เปลี่ยน, CSS `#kpi-table-modal-oprins .oprins-compare-table{min-width:760px}`
  ให้เลื่อนข้างบนมือถือ — `#subtab-cutting` ยังเป็น wrapper (ไม่มีอะไรซ่อนมันแล้ว), `showProcessTab()` ไม่มีผู้เรียกในหน้านี้อีก (คงไว้เฉยๆ) — BU101/103/104 ไม่เกี่ยวข้อง
- **Sub-tab ในหน้าผังกระบวนการ (`#process-view` ของ BU102): "Process" / "Oprins Mapping"** — 2 ปุ่ม
  (`#tab-process-btn`/`#tab-oprins-btn`, `role="tab"`, สไตล์ `.mini-tab`, `showProcessTab(btn)`) — Section
  "Process" มี `<select id="dept-focus-select" class="dept-focus-select">` ใน `.focus-bar`
  (สไตล์เดียวกับ `.report-dim-select` ของหน้า Report แต่ย่อให้เข้ากับ toolbar แนวนอน) —
  `onchange="setFocus(this.value)"`.
  — **`dept-focus-select` มี 3 ตัวเลือกที่เป็น dept จริงเท่ากันหมด: `"main"` (Main Process, ค่า default),
  `"rd"`, `"prod"`** — **Main Process ไม่ใช่ view ที่ derive/คำนวณจาก R&D+Production อีกต่อไปแล้ว
  (ต่างจากการออกแบบ 2 รอบก่อนหน้านี้ทั้งคู่ — รอบแรกลอง merge ผังละเอียด 2 แผนกเข้าด้วยกันแบบมีปุ่มกรอง,
  รอบสองลอง dedupe+bridge เป็น flow chart แบบ read-only บนอากาศ) — ผู้ใช้ระบุชัดเจนว่า Main Process
  ต้อง "ทำงานได้เหมือนกับหน้า R&D และ Production" คือเพิ่ม/ลด/แก้ไขขั้นตอนได้เองอิสระ เพราะเป็น
  กระบวนการหลักของทั้ง Business 102 ส่วนการแยก R&D/Production เป็นแค่รายละเอียดของบางหน่วยย่อยเท่านั้น**
  จึงเปลี่ยน `process_roles.dept` จาก `check (dept in ('rd','prod'))` เป็น
  `check (dept in ('rd','prod','main'))` (migration `0003_process_main_dept.sql` — ดูหัวข้อ "ฐานข้อมูล
  (Supabase)") แล้วให้ `'main'` เป็น **dept ที่ 3 เทียบเท่า rd/prod ทุกประการในทุก code path** — มี
  Role/node/connection ของตัวเองจริงใน Supabase (ไม่ใช่คำนวณจาก rd/prod แบบ dedup อีกแล้ว), ผ่าน `render()`
  กิ่งเดียวกับ rd/prod เป๊ะ (ไม่มี `renderMainProcess()`/`stripDeptSuffix()`/bridging logic อะไรเหลืออยู่
  เลยในโค้ดตอนนี้ — ลบทิ้งทั้งหมดตอนย้ายมาโมเดลนี้), แก้ไขได้ทุกอย่างเหมือน rd/prod (+เพิ่ม Role/+เพิ่ม
  Section/+เพิ่มกล่อง Process/+เพิ่มเส้นเชื่อม, ลาก/ย้าย/ลบกล่อง, publish, backup/restore) — เพียงแค่
  โดย**ความจริงของข้อมูล** BU102 ปัจจุบันมักจะมีแค่ Role เดียวใน dept `'main'` (`lane-main`
  "กระบวนการหลัก") เพราะเนื้อผังหลักไม่มีเหตุต้องแบ่งเลนหลายคน — แต่โครงสร้างรองรับเพิ่ม Role ที่ 2/3 ใน
  `'main'` ได้เหมือน rd/prod ทุกประการถ้าจำเป็นในอนาคต
  — **seed เริ่มต้นของ `'main'`** (`supabase/seed/process_main_dept_seed.sql`, รันครั้งเดียวหลัง
  0003_process_main_dept.sql — Claude ทำแทนไม่ได้ ไม่มีบัญชี Supabase เหมือนการ migrate ครั้งก่อนๆ)
  ให้ Role เดียว (`lane-main`) กับ 19 กล่อง (17 ขั้นตอนที่มีเลข + `node-main-start`/`node-main-end`, 18
  เส้นเชื่อม) — **เนื้อหาตรงกับสิ่งที่เคยเห็นในเวอร์ชัน "Main Process derived" เป๊ะ** (title/meta_text
  transcribe มาจาก node ฝั่ง R&D ตรงๆ พร้อมตัด suffix `[สาย R&D]`/`[R&D]` ออก, ลำดับ/การแตกกิ่งที่ขั้น 10
  เป็น A/B คู่กันเหมือนเดิม) เพื่อให้ผู้ใช้เห็นผังเดิมทันทีหลัง migrate แล้วค่อยแก้ไข/เพิ่ม/ลบขั้นตอนต่อเองได้อิสระ
  จากจุดนั้น — id ทั้งหมดขึ้นต้น `node-main-`/`conn-main-` (ไม่ชนกับ id เดิมของ rd/prod เพราะ
  `process_nodes` primary key คือ `(bu, id)` เท่านั้น ต้อง unique ข้าม dept ด้วย ไม่ใช่แค่ unique ในตัวเอง)
  — seed script **ปลอดภัยที่จะรันซ้ำ** (ลบ role/node/connection ของ `lane-main` เดิมทั้งหมดก่อน insert
  ใหม่เสมอ, verify แล้วด้วย local Postgres จริง)
  — **สิ่งที่ยังไม่ได้ทำ (จงใจ, ไม่ใช่บั๊ก):** node id ใหม่ (`node-main-*`) ส่วนใหญ่ยังไม่มี entry ใน
  `STAGE_DETAILS`/`stage-details.js` (ไฟล์ static เดิม คีย์ด้วย node id ของ rd/prod เท่านั้น) เพราะเป็น
  แถวใหม่ที่ primary key ต้อง unique จะ "ใช้ id เดิมซ้ำ" ข้าม dept ไม่ได้เลย — เหมือนกล่องที่เพิ่มเองทุกกล่อง
  (`node-custom-*`) ตามปกติ กล่องของ Main Process จะไม่มีข้อมูลอ้างอิงเชิงลึก (สูตรอาหาร/อุปกรณ์/ขั้นตอนย่อย)
  จนกว่าจะมีคนใช้เมนู "แก้ไขข้อมูล" กรอกเข้า `detail_overrides` เอง — ถ้าต้องการให้มีข้อมูลอ้างอิงสมบูรณ์
  ตั้งแต่ต้นเหมือน rd/prod ต้องคุยกับผู้ใช้ก่อนว่าจะให้ Claude generate `detail_overrides` เริ่มต้นจาก
  STAGE_DETAILS ฝั่ง rd ให้หรือไม่ (ยังไม่ได้ทำในรอบนี้ ไม่ใช่สิ่งที่โจทย์เดิมขอ) — **ข้อยกเว้นเดียว:
  `node-main-10a` มี entry ใน STAGE_DETAILS แล้ว** เพิ่มเข้าไปโดยเฉพาะ (ไม่ใช่ generate ทั้งชุดจาก rd)
  เพื่ออธิบายกลไกวนลูป Sub-culture — ดูหัวข้อ "กลไกวนลูป 10A/10B" ด้านล่างสำหรับรายละเอียดเต็ม
  — **กลไกวนลูป 10A/10B (ยืนยันจากผู้ใช้ตรงๆ ระหว่างพูดคุยเรื่องขอบเขต KPI ข้างบน — ไม่ใช่การเดา):**
  กระบวนการจริงไม่ใช่เส้นตรง 1→16 ตามที่ตาราง KPI/รายงานสมมติไว้เพื่อความง่ายในการรายงาน แต่มีจุดแบ่ง 2 ชั้น
  ซ้อนกันหลังขั้นที่ 9: **(1) แบ่ง 40/60 ระหว่าง R&D/Production** — R&D เก็บผลผลิตขั้นที่ 9 ไว้เอง 40% (เพื่อ
  ประเมินคุณภาพว่าไผ่จากขวดของตัวเองแข็งแรงพอออกข้างนอกได้ไหม — ไม่ใช่เพื่อผลิตเชิงพาณิชย์) ส่งอีก 60% ให้
  Production ทันที **(2) แบ่ง 50/50 เป็น 10A/10B** — ทำแยกกันคนละครั้งในแต่ละฝั่ง (R&D แบ่ง 40% ของตัวเอง,
  Production แบ่ง 60% ที่ได้รับมา) 50% แรกไปขั้นที่ 10A (คัดแม่พันธุ์) 50% หลังไปขั้นที่ 10B (เร่งราก) —
  **10A ไม่ได้ไหลต่อไปเป็น 10B** แต่วนกลับไปขั้นที่ 5 (Sub-culture #1) ที่จุดเชื่อม Ⓐ เพื่อเพิ่มจำนวนต่อ
  ทำซ้ำวนแบบนี้ได้สูงสุดประมาณ **3 ปี** นับจากรอบแรก (แต่ละรอบที่วนกลับมาจะแบ่ง 10A/10B ใหม่อีกครั้ง — 10B
  ที่ได้ในทุกรอบถูกดึงออกไปเร่งรากแล้วเดินหน้าตาม Process ต่อ ไม่ใช่แค่รอบแรกรอบเดียว) จากนั้นต้องตั้งต้น
  เพาะเลี้ยงใหม่จากขั้นที่ 1 เพื่อรักษาความตรงสายพันธุ์ (True-to-type ≥99%) — **รายละเอียดทั้งหมดนี้ถูก
  บันทึกไว้ครบแล้วใน `stage-details.js` มาตั้งแต่ก่อนบทสนทนานี้** ผ่าน node เฉพาะ 4 ตัวที่ R&D/Production
  มีของตัวเองคนละชุด: `node-decision9`/`node-rd-split` (ฝั่ง R&D, อธิบายจุดแบ่ง 40/60 แล้ว 50/50)
  `node-pd-split` (ฝั่ง Production, อธิบายว่ารับ 60% จาก R&D มาเริ่มงาน) และ `node-rd-10a`/`node-pd-10a`
  (มี field `note` อธิบายการวนกลับ Ⓐ อยู่แล้ว) — กด "ดูรายละเอียด" ที่กล่องเหล่านี้ในแท็บ R&D/Production
  Process เห็นข้อมูลนี้ได้อยู่แล้วโดยไม่ต้องแก้อะไรเพิ่ม **ช่องว่างที่แท้จริงมีแค่จุดเดียวคือ `node-main-10a`
  (ผัง Main Process) ที่ไม่เคยมี entry ใน STAGE_DETAILS เลยตั้งแต่ seed ครั้งแรก** (Main Process ไม่มีกล่อง
  decision/split แยกต่างหากเหมือน rd/prod — seed มีแค่ 17 ขั้นตอนที่มีเลข + start/end รวม 19 กล่อง ไม่มีที่
  สำหรับกล่อง decision/split เพิ่ม) — แก้โดยเพิ่ม entry `node-main-10a` เข้า `STAGE_DETAILS` ใหม่ (ตัวเลข/
  สูตรอาหาร/อุปกรณ์ transcribe มาจาก `node-rd-10a` ตรงๆ ตัดคำว่า "[สาย R&D]" ออกจากชื่อ) โดยเขียน field
  `note` ให้ครอบคลุมทั้งกลไกวนลูปกับจุดแบ่ง 40/60 ไว้ในข้อความเดียว (เพราะไม่มีกล่อง decision/split แยกให้
  พึ่งพาแบบ rd/prod) พร้อมชี้ผู้อ่านไปดูรายละเอียดเต็มที่หน้าผัง R&D/Production Process ต่อถ้าอยากรู้ตัวเลข
  เจาะจงราย dept — `dept` ไม่ต้องใส่ก็ได้เพราะ `openBoxDetail()` ใน flow-engine.js auto-derive จาก
  `deptOfRole(n.role_id)` อยู่แล้วถ้า field นี้ไม่มีมาใน STAGE_DETAILS (ใส่ไว้เป็น `"Main Process"` ตรงๆ
  เพื่อความชัดเจนเท่านั้น ไม่ใช่ field บังคับ) — **ยืนยันด้วย Playwright แล้วว่ากดปุ่ม info ของกล่อง 10A ใน
  แท็บ Main Process เปิด overlay เห็นโน้ตนี้ถูกต้องครบถ้วน** ไม่กระทบกล่อง 10A ของ R&D/Production เดิมเลย
  (คนละ node id, คนละ entry ใน STAGE_DETAILS) — **คำแนะนำเรื่องผัง R&D/Production ควรรวมกันเป็นผังเดียว
  ไหม: แนะนำว่าไม่ควรรวม** เพราะทั้งสองฝั่งมีเป้าหมายและงานที่ไม่เกี่ยวข้องกันในเชิง KPI ตามที่ผู้ใช้ยืนยัน
  ไว้เอง (R&D ประเมินคุณภาพต้นพันธุ์ในห้อง LAB / Production ขยายจำนวนเชิงพาณิชย์) — ผังที่รวมกันจะทำให้แยก
  ไม่ออกว่าใครทำอะไรบ้าง ขัดกับที่ระบบ (Role picker/Node picker/KPI report) ถูกออกแบบให้ scope ตาม dept
  แยกกันอยู่แล้วโดยเจตนา — Main Process tab ที่มีอยู่แล้วทำหน้าที่เป็นภาพรวม "BU102 ทำอะไรบ้าง" แบบเส้นตรง
  1→16 ไว้ให้แล้ว โดยไม่พยายามสร้างโมเดลกลไกวนลูปที่ซับซ้อนขึ้นในผังภาพเอง (ซึ่งจะทำให้ผังรกโดยไม่ช่วยให้
  เข้าใจง่ายขึ้น) — รายละเอียดกลไกจริงเก็บไว้ในเมนู "ดูรายละเอียด" ของกล่อง 10A แทน ตามที่แก้ไปแล้วข้างต้น
  — **แท็ก "↺ กลับไป Sub-culture #1" บนตัวกล่อง 10A โดยตรง (ไม่ใช่แค่ในเมนู "ดูรายละเอียด" อีกต่อไป)**
  ตามคำขอผู้ใช้ที่ส่งภาพผัง Main Process วงกรอบแดงรอบกล่อง 10A/10B มาให้พร้อมคำสั่งตรงๆ "เพิ่มแท็กติดไว้ว่า
  กลับไป Sub-culture #1" — `render()` ใน flow-engine.js เพิ่ม `<span class="loop-badge">` (สีม่วง
  `--main-dept`/`--main-dept-soft` ต่างจาก `.edited-badge` สีน้ำเงินเดิม เพื่อไม่ให้สับสนกับ "แก้ไขแล้ว")
  ต่อท้าย badge "แก้ไขแล้ว" เดิมในลูปสร้าง box-actions — **เงื่อนไขที่ใช้คือ `id` ลงท้ายด้วย `-10a`
  (regex `/-10a$/i`) ไม่ใช่การจับคำในเนื้อหา `note`** — ลองแบบแรกด้วยการจับคำ `วนกลับ` ในเนื้อหา
  `richDetailFor(n).note` มาก่อน (เหตุผลตอนนั้นคือให้ derive จากเนื้อหาแทน hardcode id list เพื่อความทนทาน)
  แต่ Playwright จับได้ก่อน deploy ว่า **false-positive ติดแท็กผิดกล่องไป 3 กล่อง**: `node-rd-split`/
  `node-pd-split` (note พูดถึง "10A วนกลับ" ในฐานะอธิบายบริบทของจุดแบ่ง ไม่ใช่ตัวเองวนกลับ) และ
  `node-pd-stage5` (note พูดถึง "รับต่อจาก...ที่วนกลับมา" คือปลายทางที่ *รับ* การวนกลับ ไม่ใช่ตัวเองวนกลับ) —
  เนื้อหา note ของ node ข้างเคียงที่เล่าเรื่องกลไกเดียวกันมีคำว่า "วนกลับ" ปนอยู่ด้วยเป็นธรรมดา ทำให้ regex
  บนเนื้อหาอย่างเดียวแยกแยะ "กล่องที่วนกลับเอง" กับ "กล่องที่แค่พูดถึงการวนกลับ" ไม่ได้ — แก้เป็นเช็ค `id`
  ลงท้าย `-10a` แทน (ครอบคลุม `node-main-10a`/`node-rd-10a`/`node-pd-10a` ทั้ง 3 dept ตรงตาม naming
  convention ที่มีอยู่แล้วของกล่อง 10A ทุกที่ในระบบ) ยืนยันด้วย Playwright แล้วว่าแท็กขึ้นที่กล่อง 10A
  ของทั้ง 3 dept (main/rd/prod) อย่างละ 1 กล่องเท่านั้น ไม่ติดกล่องอื่นเลย — `title` attribute ของ badge
  ใส่เนื้อหา `note` เต็มไว้ด้วย (hover เห็นรายละเอียดโดยไม่ต้องเปิด "ดูรายละเอียด")
  — **คอลัมน์ "KPI" ใหม่ในตาราง Oprins Mapping** (`#subtab-oprins`, `table.oprins-compare-table`)
  ตามคำขอผู้ใช้ "ช่วย Map KPI ลงในตารางนี้ในช่องด้านหลังให้หน่อย" พร้อมภาพตารางปัจจุบัน — เพิ่ม `<th>KPI</th>`
  ท้าย `<thead>` แล้วเพิ่ม `<td class="mono">` ท้ายทุกแถวทั้ง 18 แถว (ขั้นที่ 0–16 รวม 10A/10B) ไม่กระทบ
  `rowspan`/จำนวนแถวเดิมเลย (แถว `stage-start` มี 5 คอลัมน์, แถวต่อเนื่องมี 3 คอลัมน์ตามโครงเดิม) — ค่า KPI
  ของแต่ละแถวอ้างอิงจาก field `control` ของ `STAGE_DETAILS` ใน stage-details.js ตรงๆ (ตรวจสอบด้วยสคริปต์
  Node.js ผ่าน `vm` module ก่อนใส่ ไม่ได้เดา) **ยกเว้นขั้นที่ 14–16 ที่ `control` เป็น `null` ใน
  stage-details.js เสมอ (ไม่เคยถูกกรอก)** จึงใช้ค่าเดียวกับตาราง KPI แยกตามแผนก Production ที่ deploy ไปแล้ว
  ในหน้า Report ▸ Operation Report แทน (Potting 3″ Survival ≥95%, Outdoor 7″ Survival ≥92%, Commercial
  Product Rate ≥95%) เพื่อให้ตรงกันทั้งเว็บ ไม่ใช่เลขที่คิดขึ้นใหม่ — ขั้นที่ 0 ไม่มี KPI (`—`) เพราะเป็นงาน
  คัดเลือก/เตรียมชิ้นส่วนก่อนเข้าสู่กระบวนการเพาะเลี้ยงจริง — ขั้นที่ 9 มี KPI สองบรรทัดในเซลล์เดียว
  (`Multiplication Rate...<br>True-to-type...`) เพราะเป็นขั้นที่ทั้งสอง KPI เกิดพร้อมกัน (วัด Multiplication
  Rate ต่อเนื่อง + เป็นจุดวัด True-to-type ก่อนแบ่งสาย) — เพิ่มประโยคอธิบายที่มาของคอลัมน์นี้ต่อท้าย
  `<p class="section-note">` เดิมใต้ตาราง (อธิบายว่าอ้างอิงเป้าหมายเดียวกับตาราง KPI หน้าภาพรวม/Report
  ทุกประการ ไม่ได้กำหนดขึ้นใหม่, Multiplication Rate เป็นอัตราเพิ่มจำนวนควบคู่ไปกับ Contamination ไม่ใช่
  อัตรารอด, ขั้นที่ 14–16 อ้างจากตาราง KPI แยกตามแผนก) — เนื้อหาตารางนี้เป็น static HTML ล้วนเหมือนเดิม
  ไม่มีการแก้ `actuals.js`/`flow-engine.js` สำหรับคอลัมน์นี้เลย
  — **บั๊กที่เจอและแก้ทันทีหลัง deploy รอบแรก: ค่า Contamination ≤5%/Acclimatization Survival ≥90% ที่
  แสดงซ้ำกันในหลายแถวทำให้ดูเหมือนต้องบวก/คูณสะสมต่อขั้นตอนเอง (เช่น 4 ขั้นตอน × 5% = 20%) ทั้งที่ความจริง
  เป็นเป้าหมายเดียวกันที่ใช้ร่วมกันตลอดทั้งช่วง** — ผู้ใช้ส่งภาพตารางพร้อมถามตรงๆ ว่า "ขั้นที่1-4 มีอย่างละ 5%
  จะรวมกันได้ 20% แต่จริงๆ มันควรเป็น 1-4 รวมกันเป็น 5% ลองตรวจเช็คอีกครั้ง" — ตรวจสอบกับตาราง KPI ตัวจริง
  (section "01" ของหน้าภาพรวม, แถวเดียวกับที่คอลัมน์นี้อ้างอิง) แล้วพบว่าถูกต้องตามที่ผู้ใช้สงสัย: แถว
  Contamination ระบุ "เกิดขึ้นที่ขั้นตอน: ขั้นที่ 1–9 (ทุกครั้งที่เปลี่ยน/เปิดขวด)" เป็น**หนึ่งแถวเดียว** ผลคูณ
  สะสม 95.00% เป็นค่าเดียว (ไม่ใช่ 0.95⁹ หรือ 0.95⁴) เช่นเดียวกับแถว Acclimatization Survival ที่ระบุ
  "ขั้นที่ 11–12" เป็นช่วงเดียวกัน ผลคูณสะสม 71.95% ค่าเดียว — การแสดงค่าเดิมซ้ำกันทุกแถว (แถวละ "Contamination
  ≤5%" 4 ครั้งสำหรับขั้นที่ 1-4, "Acclimatization Survival ≥90%" 2 ครั้งสำหรับขั้นที่ 11-12) แม้เนื้อหาจะ
  ถูกต้อง แต่**การแสดงผลบนตารางชวนให้เข้าใจผิดว่าเป็นคนละเป้าหมายที่ต้องคูณสะสมกันเอง** ต่างจาก Multiplication
  Rate (ขั้นที่ 5-9) ที่ไม่มีปัญหานี้เพราะระบุชัดว่าเป็น "≥4×**ต่อรอบ**" (per-round แยกกันจริง ไม่ใช่ค่าเดียว
  ที่ใช้ร่วม จึงถูกต้องอยู่แล้วที่แสดงซ้ำทุกแถว) — **แก้โดยรวมเซลล์ KPI ของ Contamination (ขั้นที่ 1-4) และ
  Acclimatization Survival (ขั้นที่ 11-12) เป็น `rowspan` เดียวต่อกลุ่ม** (เหมือนที่คอลัมน์ "Oprins Stage"/
  "คำอธิบาย (Oprins)" ทำอยู่แล้วสำหรับกลุ่ม Stage — คอลัมน์ KPI มีกลุ่ม rowspan ของตัวเองที่ไม่ตรงกับขอบเขต
  Oprins Stage เดิมเลย เพราะ Contamination กลุ่ม 1-4 คาบเกี่ยวเข้าไปในแถวแรกของ Oprins Stage 2 (ขั้นที่ 4
  อยู่ Stage "In vitro propagation" ไม่ใช่ Stage "Initiation" เดียวกับขั้น 1-3) — HTML รองรับ rowspan
  ที่คาบเกี่ยวข้าม stage-start row อื่นได้ปกติ แค่ต้องเอา `<td>` ของ KPI ออกจากแถวที่ถูกครอบไปด้วย ระวังเรื่อง
  จำนวน `<td>` ต่อแถวให้ตรง — เพิ่ม `<span class="oprins-kpi-note">` ขนาดเล็กใต้ค่า KPI ที่ถูกรวม
  (เช่น "(เป้าเดียวรวมขั้นที่ 1–4)") ให้ชัดเจนยิ่งขึ้นว่าเป็นค่าเดียวที่ใช้ร่วมกัน ไม่ต้องเปิดดู footnote ก็รู้ —
  แก้ประโยคอธิบายท้ายตารางให้ระบุตรงๆ ด้วยว่า **"ไม่ใช่คนละเป้าหมายที่ต้องบวก/คูณสะสมต่อกันเอง"** พร้อมยกตัวอย่าง
  ตัวเลขที่ผิด (5%×4=20%) เทียบกับที่ถูก (≤5% รวมเดียว, ไม่ใช่ (95%)⁴) ให้เห็นชัดว่าอ่านผิดแบบไหนที่ต้องระวัง —
  ไม่ได้แตะ True-to-type ที่ปรากฏทั้งขั้นที่ 9 และขั้นที่ 10A (คนละจุดตรวจจริง: ขั้นที่ 9 ตรวจก่อนแบ่งสาย
  R&amp;D/Production ครั้งเดียว ส่วนขั้นที่ 10A ตรวจซ้ำทุกรอบที่วนกลับผ่านจุดเชื่อม Ⓐ เพื่อรักษาสายพันธุ์ตลอด
  ~3 ปีที่ทำซ้ำได้ — เพิ่มวงเล็บอธิบายจุดต่างนี้ในประโยคท้ายตารางด้วยเพื่อกันคำถามซ้ำ) — ยืนยันด้วย Playwright
  แล้วว่าจำนวนแถว/เซลล์ต่อแถวยังถูกต้องครบ 18 แถวหลังรวมเซลล์ (แถวที่ถูกรวมไปมีจำนวน `<td>` ลดลงตามจริง
  ไม่ใช่ค่าง่ายๆ ที่ error ทิ้งไว้)
  — **ค่า persist (`focus` key ใน localStorage) migrate เองจากค่าเก่า:** `savedDept` เดิมยอมรับ
  `'all'`/`'rd'`/`'prod'` (สมัยที่ `'all'` แปลว่า "ไม่กรอง แสดง derived Main Process") — ตอนนี้ค่า `'all'`
  ที่ค้างอยู่ใน localStorage ของผู้ใช้เดิม (จากก่อน migrate) ถูก map เป็น `'main'` อัตโนมัติตอนโหลดหน้า
  (`else if (v === 'all') savedDept = 'main';`) ไม่ทำให้ใครเห็นค่าที่ไม่รู้จักค้างอยู่ — **`setFocus()`
  ไม่มี "ค่า all พิเศษที่ลบ attribute" อีกต่อไปแล้ว** (`grid.setAttribute('data-focus', dept)` เสมอ
  ไม่มีเงื่อนไข removeAttribute เหมือนก่อน) เพราะ dept ทั้ง 3 เป็น peer เท่ากันหมด ไม่มีแนวคิด "ไม่กรอง"
  หลงเหลืออยู่แล้ว — sync ค่า `<select>` กลับด้วยเสมอ (`sel.value = dept`) เหมือนเดิมทุกประการ
  — **โน้ตสีใต้ผัง (`#dept-color-note`, เดิมเป็น `<p class="section-note">` ข้อความตายตัว) เปลี่ยนเป็น
  สร้างข้อความใหม่ทุกครั้งใน `setFocus()`** แทนที่จะเป็นข้อความอธิบายแค่สาย R&D/Production ตายตัว
  (เดิมพูดถึงแค่ 2 สี ไม่มีสีม่วงของ Main Process เลย, ประโยคอธิบาย "Hardening แยกคอลัมน์ตามสาย" ก็ไม่จริง
  สำหรับ Main Process ที่ไม่มีการแยกแผนกให้ต้องแยกคอลัมน์อยู่แล้ว) — ส่วนที่ยังจริงทั้ง 3 dept คือคำอธิบาย
  "ขั้นที่ 10 วางกล่อง A/B คู่กันในเลนเดียว" (step-pair ที่ Main Process ก็ seed มาเป็นคู่เหมือนกัน) —
  แยก head/tail/pair-note เป็น string ประกอบกันตาม `dept` แทนการเขียนข้อความเดียวตายตัว
  — **Role picker ของ "+เพิ่มกล่อง Process"/"ย้ายตำแหน่ง" (`populateCol()`) กรองตาม dept ปัจจุบันแล้ว**
  (`window.pslLanes.list().filter(l => l.dept === focus)`) ไม่โชว์ Role ข้ามแผนกอีกต่อไป (เดิมโชว์ Role
  ของทั้ง rd+prod รวมกันเสมอไม่ว่าจะเปิดแท็บไหนอยู่ — ป้ายกำกับ dept ต่อท้ายชื่อ Role อย่าง
  "(R&D)"/"(Production)" เดิมก็เอาออกไปด้วยเพราะซ้ำซ้อนกับ dropdown แล้ว) — **แก้พร้อมกับรอบนี้เพราะ
  ป้ายกำกับเดิม `dept === 'prod' ? 'Production' : 'R&D'` เป็น ternary 2 ทาง จะ label ผิดเป็น "R&D" ให้กับ
  Role ของ dept `'main'` ทันทีถ้าไม่กรอง/ไม่แก้ป้าย** — ผลพลอยได้อีกอย่าง: ตอนนี้ "ย้ายตำแหน่ง" ก็ย้าย
  ข้าม dept ไม่ได้แล้วด้วย (เดิมเป็นช่องโหว่ที่กล่องที่กำลังดูอยู่ในแท็บหนึ่งอาจถูกย้ายไปอยู่ Role ของอีกแท็บ
  จนหายไปจากมุมมองปัจจุบันโดยไม่ตั้งใจ)
  — **Node picker ของ "+เพิ่มเส้นเชื่อม" ตอนนี้กรองตาม dept ปัจจุบันแล้ว** (`deptOfRole(n.role_id) ===
  grid.getAttribute('data-focus')`) — **กลับคำจากการตัดสินใจเดิมในรอบก่อนหน้านี้** ที่เคยจงใจปล่อยไม่กรอง
  เพราะพบ convergence ที่ถูกต้องตามจริงในข้อมูล seed: ขั้นที่ 14–16/`node-end` ของ rd/prod ถูก model เป็น
  Role ของ Production ล้วนๆ (`node-stage14`/`15`/`16`/`node-end` มี `role_id` ชี้ไปที่ `lane-b7`/`lane-b8`
  dept เป็น `'prod'`) แต่เส้นเชื่อมจริงในข้อมูล seed (`conn-28`/`conn-29`: `node-hard-rd-13`→
  `node-stage14`, `node-hard-pd-13`→`node-stage14`) เชื่อมจาก R&D's chain ตรงเข้าไปหากล่องที่เป็นของ
  Production ตอนนั้นเลยปล่อยไม่กรองเพื่อให้ยังสร้างเส้นแบบนี้ใหม่จากแท็บ "R&D Process" ได้ — **ผู้ใช้แจ้ง
  รอบนี้ตรงๆ ว่าทุก Dropdown ต้องเป็นเฉพาะหน้าของตัวเองเท่านั้น ("ใน Dropdown มีกล่องทุกกล่องที่ไม่ใช่
  เฉพาะหน้าของตัวเองอยู่ด้วย") ครอบคลุมกรณีนี้ด้วยโดยตรง จึงกรองตาม dept แล้วในรอบนี้** — **ผลกระทบที่
  ยอมรับ:** เส้นเชื่อมข้าม dept แบบ `conn-28`/`conn-29` ที่มีอยู่เดิมยังทำงาน/แสดงผล/แก้ไขได้ปกติ (เป็น
  ข้อมูลที่มีอยู่แล้วใน Supabase ไม่ถูกลบ) แต่**สร้างใหม่จาก UI จากแท็บที่ "ผิด" (เช่น สร้างเส้นจาก R&D ไปหา
  กล่องที่เป็น Role ของ Production) ไม่ได้อีกต่อไป** ต้องสลับไปแท็บที่เป็นเจ้าของกล่องปลายทางก่อนถ้าจะสร้าง
  แบบเดียวกันใหม่ — ถือเป็น tradeoff ที่ผู้ใช้ยอมรับโดยนัยจากคำสั่งที่ระบุชัดเจน — ปุ่ม
  "แก้ไข"/`window.pslIsEditor()` ต้อง unlock ก่อนถึงจะเห็น dialog นี้เหมือนเดิมทุกประการ ไม่มีอะไรเปลี่ยน
  ในส่วนนั้น
  — เพิ่ม sub-tab ใหม่ (เช่น "Process เมล็ด" ตามแผนผู้ใช้) แค่เพิ่มปุ่ม `.mini-tab` (พร้อม `data-subtab`
  ชี้ panel ที่มีอยู่แล้ว หรือ panel ใหม่) คู่กับ panel `#subtab-xxx` ตาม convention เดิม ไม่ต้องแก้
  `showProcessTab()` — no-op ถ้าหน้าไม่มี `#subtab-*` เลย (เช่น BU101/BU103/BU104) จึงไม่กระทบ BU อื่น —
  **ยังต้องระวัง id ชนกันเหมือนเดิม**: หน้า Report ของ BU102 เองก็มีปุ่มชื่อ `#tab-rnd-btn`/
  `#tab-production-btn` (สำหรับ "R&D Report"/"Production Report", คนละ mini-tab-row กับหน้านี้ แต่อยู่ใน
  DOM เดียวกันเพราะ BU102 เป็น SPA เดียว) — เคยพลาดตั้ง id ปุ่มแท็บ Process ชนกับของหน้า Report มาแล้วครั้ง
  หนึ่งระหว่างพัฒนารอบก่อน (`document.getElementById()` คืนตัวแรกที่เจอเสมอเมื่อ id ซ้ำ ทำให้
  `showReportTab()` ไป sync `aria-selected` ผิดปุ่ม) — id ปัจจุบัน (`tab-process-btn`) ไม่ชนแล้ว แต่ถ้าจะ
  เพิ่มปุ่มใหม่ในแถวนี้อีกให้เช็ค id ทั้งหน้าก่อนเสมอ — ตาราง Oprins Mapping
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
  แสดงเมื่อ login แล้วเท่านั้น (เหมือน publish-btn — ไม่มีโหมด "แก้ไขผัง" แยกต่างหากให้ต้องเปิดก่อนอีกแล้ว
  ดูหัวข้อด้านบน) — **สำรองข้อมูล** ดาวน์โหลด
  ไฟล์ `.json` ลงเครื่องผู้กด (`<a download>`, ไม่มี dialog ยืนยัน เพราะเป็น read-only) เก็บทั้ง
  `processOverrides` (จาก `window.pslPublishedProcessState()` — `{roles,zones,nodes,connections}`
  ตรงกับ shape ที่ Supabase เก็บจริง) และ `orgOverrides` (จาก `window.pslOrg.publishedState()` ถ้าโหลด
  org-chart.js ไว้ — ไม่งั้นเป็น `null`) **ของ baseline ที่เผยแพร่แล้วเท่านั้น ไม่รวม draft ที่ยังไม่กด
  publish** (จงใจ — draft เป็นของชั่วคราวเฉพาะเครื่อง ไม่ควรเข้าใจผิดว่าเป็น "ข้อมูลเว็บ" ที่สำรองไว้ได้) —
  **คืนค่า** เปิด file picker ให้เลือกไฟล์สำรองที่เคยดาวน์โหลดไว้ (`<input type="file">` ซ่อนอยู่) parse
  เป็น JSON ตรวจ `type === 'psl-backup'`+มีข้อมูลอย่างน้อยฝั่งใดฝั่งหนึ่ง แล้ว `confirm()` เตือนเวลาที่
  สำรองไว้ก่อนเขียนทับเสมอ (เตือนเพิ่มถ้า `bu` ในไฟล์ไม่ตรงกับหน้าปัจจุบัน) — คืนค่าแล้วเขียนทับ **ทั้งสองฝั่ง
  ผ่าน Supabase RPC เหมือนกันแล้ว** (ไม่มีฝั่งไหนผ่าน git อีกต่อไป): `processOverrides` ผ่าน
  `window.pslRestoreProcessFromBackup()` (เรียก `publish_process` RPC ตัวเดียวกับปุ่ม "บันทึกขึ้นเว็บ"
  ของผัง Process) และ `orgOverrides` ผ่าน `window.pslOrg.restoreFromBackup()` (เรียก
  `publish_org_chart` RPC ตัวเดียวกับปุ่ม "บันทึกขึ้นเว็บ" ของผัง Organization) เสร็จแล้ว
  `location.reload()` ทันที (ไม่พยายาม patch state ในหน้าปัจจุบัน เพราะข้อมูลที่คืนค่าอาจเก่ากว่า DOM
  ปัจจุบันมาก การ reload สะอาดกว่า) — ปุ่มทั้งคู่อ่าน/เขียนเฉพาะ BU ของหน้าที่เปิดอยู่เท่านั้น ไม่ใช่ backup รวม
  ทั้งเว็บ — **ไฟล์สำรองรุ่นเก่า (`version: 1`, key `flowOverrides` แบบ diff เดิม จากก่อนผัง Process
  ย้ายมา Supabase) ใช้กับโค้ดเวอร์ชันนี้ไม่ได้แล้ว** (shape เปลี่ยนไปคนละแบบ ไม่มี migration ย้อนกลับ) —
  ไฟล์สำรองใหม่เป็น `version: 2` ใช้ key `processOverrides` แทน
- **Live-reload ของทั้งผัง Organization และผัง Process ใช้ Supabase Realtime เหมือนกันแล้ว** (เดิมผัง
  Process เป็น poll `overrides.js` ทุก 30 วิ — เลิกใช้แล้วพร้อมกับที่ `overrides.js` เองก็ถูกลบออกจาก
  repo): subscribe `postgres_changes` บนตาราง `org_nodes`/`org_levels` (ผัง Organization) หรือ
  `process_meta` (ผัง Process — ดูหัวข้อ "ผัง Process" ด้านล่างว่าทำไมต้อง subscribe ที่ตารางนี้แทนที่จะเป็น
  4 ตารางของมันเอง) กรองด้วย `bu=eq.<FLOW.bu>` ผ่าน `window.sb.channel(...).on(...).subscribe()` —
  เร็วกว่า poll 30 วิเดิมมาก (มาแทบจะทันทีที่มีคนบันทึกจากเครื่องอื่น) ถ้าไม่มีใครกำลังแก้ (`isDirty`/
  `#org-node-dialog`/`#inline-editor` เปิดค้างอยู่ — ไม่มี `[data-editing]` attribute ให้เช็คอีกต่อไป
  ตั้งแต่ตัดโหมด "แก้ไของค์กร" ทิ้ง) จะ `location.reload()`
  ให้เอง ถ้ากำลังแก้อยู่ขึ้น banner `#org-live-update-banner`
  (`.stale-banner.live-update-banner` คลาสเดียวกับผัง Process — UX เดิมทุกประการ แค่กลไกข้างในเปลี่ยน) —
  ฝั่งที่กด "บันทึกขึ้นเว็บ" เองเรียก `window.pslOrg.markOverridesFresh()` (ไม่มีพารามิเตอร์ text อีกแล้ว
  เพราะไม่ได้เทียบเนื้อหาไฟล์ — แค่ suppress realtime event ของตัวเอง 5 วิ) ทันทีหลัง publish สำเร็จ กัน
  publish ของตัวเองไป trigger auto-reload ใส่ตัวเอง
- **Management Report (`#report-view` ใน `BU102/index.html`) แบ่งเป็น 2 ส่วน:** ส่วนบน (overview
  stat-tiles ไม่มีเลขหัวข้อ, ตามด้วย section 01/02/03 ที่เป็นแผน (Process) ล้วนๆ ใช้ร่วมกันทั้ง 2 แผนก
  ไม่ได้ผูกกับ `actuals.js`) ค่าตัวเลขเป็น static markup ที่มาจาก `Process_PSL102_Data.xlsx` โดยตรง
  แก้ไขต้องแก้ที่ markup ตรงๆ ไม่มี UI ให้แก้ — **section 01/02/03 แสดงตลอดเวลาแล้ว ไม่มีปุ่มซ่อน/แสดงอีก
  ต่อไป** ตามคำขอผู้ใช้ตรงๆ ("ไม่ต้องซ่อนแล้วเลื่อน KPI ขึ้นมาด้านบน" พร้อมภาพวงปุ่ม "แสดงข้อมูลตาม Process —
  01–03" เดิม) — **ปุ่ม `#process-data-toggle-btn` และ wrapper `<div id="process-data-collapsible"
  hidden>` ถูกลบออกจาก HTML ทั้งคู่** (ไม่ใช่แค่เอา `hidden` ออก) พร้อมลบฟังก์ชัน `toggleProcessData()`
  ทิ้งทั้งฟังก์ชันจาก flow-engine.js (ไม่มี caller เหลือแล้ว) — สามหมวดตอนนี้เป็น `<section>` ธรรมดา
  เรียงต่อกันไม่มี wrapper คั่นกลาง — **ลำดับสลับใหม่ด้วย: KPI ("เป้าหมาย KPI ควบคุมคุณภาพ และผลคูณสะสม
  ต่อทั้งกระบวนการ", เดิมเป็น section 03) ย้ายมาอยู่ก่อน เป็น section "01" ใหม่** ตามคำขอที่ให้ "เลื่อน KPI
  ขึ้นมาด้านบน" — กราฟระยะเวลา/ผลผลิตสะสม (เดิม section 01) เลื่อนลงมาเป็น "02" และตารางผลผลิตต่อขั้นตอน
  (เดิม section 02) เลื่อนลงมาเป็น "03" — เลขหัวข้อ (`<span class="num">`) เปลี่ยนตามตำแหน่งจริงเสมอ ไม่ใช่
  ผูกกับเนื้อหาเดิม เพื่อให้เลขยังตรงกับลำดับที่เห็นจริงบนหน้า — **ข้อความอ้างอิงข้ามหมวดที่ผูกกับเลขเดิมต้องแก้
  ตามไปด้วย 2 จุด:** (1) โน้ตใต้กราฟผลผลิตสะสม (section "02" ใหม่) ที่เคยเขียน "ดูรายละเอียดหน่วยที่ตาราง 02
  ด้านล่าง" ต้องเปลี่ยนเป็น "ตาราง 03" ให้ตรงกับเลขใหม่ของตารางผลผลิตต่อขั้นตอน (2) โน้ตใต้ KPI strip (section
  "01" ใหม่) ที่เคยเขียน "สะท้อนอยู่ในกราฟผลผลิตสะสม**ด้านบน**แล้ว" (ถูกต้องตอนกราฟอยู่เหนือ KPI ในลำดับเดิม)
  ต้องเปลี่ยนเป็น "**ด้านล่าง**" เพราะกราฟนั้นอยู่หลัง KPI แล้วในลำดับใหม่ — สลับลำดับ 01/02/03 อีกในอนาคตต้อง
  ไล่เช็คข้อความ "ด้านบน"/"ด้านล่าง"/เลขตารางอ้างอิงแบบนี้ทุกจุดเสมอ ไม่ใช่แค่ย้าย `<section>` เฉยๆ — ต่างจาก
  section "00" เดิมที่ถูก**ลบทิ้งจริงๆ**ไปแล้วในงานก่อนหน้า (01/02/03 ยังอยู่ครบ แค่เปลี่ยนลำดับ/เลิกซ่อน) —
  **stat-tile "ผลผลิตขั้นต่ำตาม KPI" กลับมามีข้อความ "(ดูตาราง KPI ด้านล่าง)" ต่อท้ายแล้ว** (เดิมตัดออกเพราะตอน
  นั้นตาราง KPI ยังซ่อนอยู่หลังปุ่ม กดดูไม่ได้ทันที — ตอนนี้ section "01" (KPI) แสดงอยู่ทันทีข้างล่าง stat-tile
  แถวนี้พอดีอยู่แล้วโดยไม่ต้องกดอะไรเลย ข้อความนี้จึงกลับมาถูกต้อง/เป็นประโยชน์อีกครั้ง ไม่ใช่ปัญหา "ต้องกดปุ่ม
  ก่อน" แบบที่เคยกังวลไว้ตอนพิจารณาใส่กลับครั้งก่อน) — **การ์ด `#seed-report-pending`
  (สายเมล็ด "ยังไม่มีรายงาน") ถูกลบออกจาก DOM จริงๆ แล้วด้วย** พร้อมตัด
  " (ดูด้านล่าง)" ท้ายประโยคของ `.report-header .sub` ออกด้วย เพราะเดิมมันชี้ไปที่การ์ดนี้ — ส่วนที่เหลือของ
  `.sub` (ที่บอกว่าสายเมล็ดยังไม่มีข้อมูลพอ) ยังคงไว้เหมือนเดิม เพราะยังเป็นความจริงอยู่แม้ไม่มีการ์ดอธิบายแล้ว
  ก็ตาม — ส่วนล่าง (ต่อจาก section 03 ใหม่) เป็น **2 sub-tab แยกตามแผนก: "R&D Report" / "Production Report"**
  (`.mini-tab-row` เดียวกับ Process/Oprins Mapping ของหน้าผังกระบวนการ แต่ id คนละชุด: panel
  `#repsubtab-{name}`, ปุ่ม `#tab-{name}-btn`, สลับด้วย `window.showReportTab(name)` — query เฉพาะ
  `[id^="repsubtab-"]` **ไม่ใช้ query prefix เดียวกับ** `showProcessTab()`/`[id^="subtab-"]` ของหน้าผัง
  กระบวนการ เพราะทั้งคู่อยู่ในหน้าเดียวกัน (BU102 เป็น SPA เดียว สลับ view ด้วย `hidden`) ถ้าใช้ prefix
  ร่วมกันจะ toggle ข้าม view โดยไม่ตั้งใจ) — ข้อมูลมาจาก `window.BU102_ACTUALS.byDeptReport` ใน
  `actuals.js` เรนเดอร์โดย IIFE ใน flow-engine.js (แทนที่ IIFE เดิมชื่อ "plan against actual" ที่เคย
  populate section "00" `#actual-section` ซึ่ง**ถูกลบทิ้งทั้งหมดแล้ว** ตามคำขอผู้ใช้ — เหตุผลไม่ใช่แค่
  "ซ้ำซ้อน" แต่เพราะ section เดิมรวม R&D+Production ปนกันทั้งที่จุดประสงค์การรายงานของสองแผนกต่างกัน)
  — **พื้นที่ว่างเหนือแท็บ "R&D Report"/"Production Report" (ใน `#reportdim-deptreport`) ตอนนี้คือ
  ก้อน "เป้าหมาย KPI ควบคุมคุณภาพ และผลคูณสะสมต่อทั้งกระบวนการ" — kpi-strip 6 chip + ตารางผลคูณสะสม
  ก้อนเดียวกันเป๊ะกับที่อยู่ในมิติ "ภาพรวม / สถิติทั้งกระบวนการ" ของหน้านี้** ("กล่อง KPI ของกระบวนการ" ตาม
  คำขอผู้ใช้ — ผู้ใช้ยืนยันตรงๆ ว่า "กล่อง KPI ที่บอกให้ใส่ตรงนี้คือ KPI แบบเดียวกันกับหน้าภาพรวม") — HTML
  เป็น markup คงที่ที่ก็อปมาจาก section "01" ของมิติภาพรวมตรงๆ (เลขเดียวกัน ค่าเดียวกันทุกแถว) ต่างแค่ไม่มี
  `<span class="num">` กำกับ (เพราะไม่ได้อยู่ในลำดับ 01/02/03 ของมิตินั้น เป็นแค่บล็อกอ้างอิงลอยๆ ก่อนแท็บ)
  — **สาเหตุที่ต้องแก้รอบสอง:** รอบแรกที่ทำไปเข้าใจ "กล่อง KPI ของกระบวนการ" ผิดว่าหมายถึงการ์ด
  "อัตราขยายพันธุ์ต่อรอบ Sub-culture"/"Contamination สะสมทั้งกระบวนการ" (การ์ดคำนวณจาก `actuals.js`,
  เฉพาะล็อต Brance) เพราะทั้งคู่บังเอิญเป็นตัวเลขที่ใช้ร่วมกันทั้ง 2 แผนกเหมือนกัน จึงย้ายการ์ดคู่นี้มาไว้เหนือ
  แท็บแทน (ลบ `#rnd-compare`/`#production-compare` ออกจาก HTML ไปด้วย) — ผู้ใช้แจ้งกลับมาว่าเข้าใจผิด พร้อม
  ภาพวงกรอบแดงรอบการ์ดคู่นี้ในตำแหน่งใหม่ชี้ลูกศรกลับลงไปที่แท็บ พร้อมยืนยันว่าที่หมายถึงคือก้อน KPI **ของ
  หน้าภาพรวม** (kpi-strip+ตารางเป้าหมาย/ผลคูณสะสม ≤5% Contamination, ≥4× Multiplication Rate, ≥85%
  Rooting ฯลฯ) ไม่ใช่การ์ด actuals — **แก้โดย revert การย้ายการ์ดคู่นั้นกลับที่เดิมทั้งหมด:** คืน
  `<div class="compare-grid" id="rnd-compare"></div>`/`<div class="compare-grid"
  id="production-compare"></div>` กลับเข้า HTML ในตำแหน่งเดิมของแต่ละแท็บ, คืน `compareCard(...)` ทั้ง 3
  เรียก (Multiplication Rate+Contamination ใน `rndHost`, Contamination ใน `prodHost`) กลับไปที่โฮสต์เดิม
  ใน flow-engine.js (ลบ `sharedHost`/`#deptreport-shared-compare` ทิ้งทั้งหมด ไม่มีร่องรอยเหลือ) แล้วค่อยใส่
  ก้อน KPI ของหน้าภาพรวมเข้าไปแทนที่ในตำแหน่งว่างเหนือแท็บจริงๆ ตามที่ตั้งใจไว้แต่แรก — **บทเรียน:** "กล่อง
  KPI" ที่ผู้ใช้พูดถึงคำเดียวกันในสองข้อความอาจหมายถึงคนละก้อนกันได้ถ้าบริบท/ภาพประกอบไม่ตรงกันชัดเจน ต้อง
  เทียบกับภาพที่แนบมาละเอียดๆ ว่าวงกรอบไหนจริงๆ ไม่ใช่เดาจากคำว่า "KPI" เฉยๆ ว่าหมายถึงอันไหนในหน้าที่มีคำว่า
  "KPI" ปรากฏอยู่หลายจุด — การ์ด "ส่งมอบให้ Production" (`#rnd-delivery-compare`) และ "จำนวนกล้าต่อ 1
  ล็อตการผลิต" (`#production-finalstage-compare`) ไม่เคยถูกแตะต้องเลยตลอดทั้งสองรอบ เพราะเป็นตัวเลขเฉพาะ
  แผนกจริงๆ ไม่ใช่ shared
  — **การ์ด "ส่งมอบให้ Production" ในแท็บ R&D Report มีบล็อกเพิ่มด้านล่างแล้ว: "ส่งมอบสะสมทั้งหมด (ทุกสาย —
  กิ่งพันธุ์ + เมล็ด)"** (`#rnd-delivery-alltypes-tiles` + `#rnd-delivery-alltypes-note`) ตามคำขอผู้ใช้
  ("ในส่วนนี้เพิ่มข้อมูลการส่งมอบสะสมทั้งหมดเข้าไปด้วย ข้อมูลมีอยู่แล้วในหน้า Progress ที่ R&D ส่งมอบเท่าไร")
  — การ์ด `#rnd-delivery-compare` เดิม (ตัวเลข "เป้าหมายตาม Process"/"ผลจริง" ที่เป็น 0 เสมอ) เป็นตัวเลข
  ที่กรองเฉพาะ Type = Brance ตามสโคปของทั้งหน้า deptreport (ดูข้อค้นพบด้านล่าง) — ผู้ใช้ต้องการเห็นยอดสะสม
  **ทุกสาย** (รวม Seed ด้วย) ซึ่งเป็นตัวเลขเดียวกับที่ section "ความคืบหน้าการผลิตจริง (Progress)"
  แสดงไว้แล้วใน stat-tiles "ส่งมอบให้ Production — KPI หลักของ R&D" (`#progress-rnd-kpi-tiles`) —
  แหล่งข้อมูลเดียวกันเป๊ะคือ `window.BU102_PROGRESS.rnd.kpi.deliveredToProduction` (`{brance, seed,
  total, note}`, มาจากอีก IIFE หนึ่งใน flow-engine.js ที่ populate Progress dim) — **ไม่ได้สร้างฟิลด์
  ใหม่ใน actuals.js เลย** แค่อ่านค่าเดิมที่มีอยู่แล้วมาแสดงซ้ำอีกที่หนึ่ง (เหมือนที่ `durationOutcome()`
  ก็ทำกับ field เดิมของ `byDeptReport` อยู่แล้ว) — เพราะ `actuals.js` โหลดมาก่อน flow-engine.js เสมอ (คนละ
  `<script>` tag) ทั้ง `window.BU102_ACTUALS`/`window.BU102_PROGRESS` จึงพร้อมใช้งานพร้อมกันตั้งแต่ก่อน
  IIFE ไหนใน flow-engine.js เริ่มรันเลย ไม่มีปัญหาเรื่องลำดับโหลด — วางไว้ในการ์ด "ส่งมอบให้ Production"
  เดิมเพิ่มเข้าไป (ไม่ได้แทนที่ `#rnd-delivery-compare`/`#rnd-lotsize-note` เดิม) เพราะยังต้องการให้เห็น
  ตัวเลข "เฉพาะ Brance ตามสโคปหน้านี้" (0 เสมอ) คู่กับ "ทุกสายรวมกัน" (648 จาก Seed) พร้อมกัน ให้เห็นชัดว่า
  ทำไมตัวเลขต่างกัน — ไม่มีบล็อกแบบนี้ในแท็บ Production Report เพราะ Progress dim ไม่มีตัวเลข "ส่งมอบสะสม
  ทุกสาย" ฝั่ง Production ในรูปแบบเดียวกัน (มีแต่ "Production ส่งมอบกล้าไผ่ให้เกษตรกร" ซึ่งเป็นคนละขั้นตอน
  ปลายทางคนละอย่างกับ "รับมอบจาก R&D")
- **KPI section ของหน้า deptreport แยกเป็น 2 ตารางตามแผนกแล้ว และย้ายลงมาอยู่ใต้แท็บ (กลับคำจาก Request
  ก่อนหน้านี้ที่เพิ่งย้ายก้อนเดียวขึ้นไปไว้เหนือแท็บ)** — ผู้ใช้ส่งภาพ 2 รูปพร้อมคำสั่งตรงๆ 3 ข้อ: "KPI ใน
  กรอบสีแดงแก้ไขดังนี้ 1. เพิ่ม KPI ตามภาพตารางสีดำที่ส่งให้ 2. แยกส่วน KPI ตามแผนก R&D และ Production
  3. ย้ายตาราง KPI ลงมาอยู่ภายใต้แท็บ" (ภาพแรกคือก้อน KPI เดิมที่เพิ่งย้ายไปไว้เหนือแท็บในรอบก่อน วงสีแดง
  ภาพที่สองเป็นตารางอ้างอิง 8 แถว — 5 แถวเดิม + 3 แถวใหม่: Potting 3" Survival ≥95% ที่ขั้นที่ 14, Outdoor
  7" Survival ≥92% ที่ขั้นที่ 15, Commercial Product Rate ≥95% ที่ขั้นที่ 16) — **ทำทั้ง 3 ข้อพร้อมกันเพราะ
  ข้อ 1/2 บังคับให้ต้องแยกตารางอยู่แล้ว** (ขั้นที่ 14–16 เป็นงานของ Production ล้วนๆ ไม่มีเหตุผลให้อยู่ใน
  ตารางเดียวกับ 5 KPI ของ R&D ขั้นที่ 1–13) — สถาปัตยกรรมที่ได้:
  - **ตาราง R&D (`#repsubtab-rnd`, "เป้าหมาย KPI ควบคุมคุณภาพ — ฝั่ง R&D (ขั้นที่ 1–13)")** — เนื้อหา 5 แถว
    เดิม (Contamination/True-to-type/Rooting/Acclimatization/Hardening, ลำดับ 1–5, จบที่ 68.35%/24,059
    กล้า) **ไม่เปลี่ยนตัวเลขเลยแม้แต่ตัวเดียว** — เหมือนกับตาราง KPI ของหน้าภาพรวมทุกประการ (ยังคง sync กัน
    เพราะเป็น static markup คัดลอกมาตรงๆ ไม่ใช่ template ที่ generate จากที่เดียวกัน — แก้ตัวเลขในอนาคตต้อง
    ไล่แก้ทั้ง 2 จุดเหมือนเดิม)
  - **ตาราง Production (`#repsubtab-production`, "เป้าหมาย KPI ควบคุมคุณภาพ — ฝั่ง Production (ขั้นที่
    5–16)")** — **8 แถว ลำดับ 1–8 อิสระของตัวเองทั้งชุด ครอบคลุมขั้นที่ 5–16 ไม่ใช่แค่ 14–16** — ดูหัวข้อ
    "แก้ไขรอบสอง"/"แก้ไขรอบสาม" ด้านล่างสำหรับที่มาแบบละเอียด (ผ่านการแก้ไข 2 รอบก่อนจะได้ shape สุดท้ายนี้:
    รอบแรกมีแค่ 3 แถว 14–16 ต่อเปอร์เซ็นต์จาก R&D; รอบสองยังมีแค่ 3 แถว 14–16 แต่แยกเป็นอิสระเริ่มจาก 100%;
    รอบสามคือรอบนี้ที่ขยายเป็น 8 แถวครอบคลุม 5–16 ทั้งหมดตามที่ผู้ใช้ชี้ว่า Process ของ Production มีตั้งแต่
    ขั้นที่ 5 ไม่ใช่แค่ 14–16)
  - **จงใจไม่แตะ `finalStageTarget`/`actuals.js` และการ์ด "จำนวนกล้าต่อ 1 ล็อตการผลิต"
    (`#production-finalstage-compare`) เดิมเลย** — ยังคงแสดง "≈ 24,059 กล้า/รอบ" เหมือนเดิมทุกประการ
    (เป็นคนละฟีเจอร์ที่ผูกกับข้อมูลจริง/`finalStageTarget.perCycleSeedlings` อยู่แล้ว ไม่ใช่สโคปของ Request
    นี้ซึ่งจำกัดแค่ "KPI ในกรอบสีแดง") — ผลคือหน้า Production tab ตอนนี้มี 2 ตัวเลข "เป้าหมายจำนวนกล้าสุดท้าย"
    ที่ต่างกัน (24,059 ในการ์ดเดิม vs 19,977 ในตาราง KPI ใหม่) ซึ่ง**ไม่ใช่ความขัดแย้ง** แต่เป็นคนละคำถาม:
    24,059 คือ "R&D ส่งมอบให้ Production เท่าไร" (จบที่ขั้น 13, ตัวเลขเดิมที่มีอยู่แล้วทั่วทั้งเว็บ) ส่วน 19,977
    คือ "ทั้งกระบวนการจบแล้วเหลือเท่าไรพร้อมขาย" (จบที่ขั้น 16, ตัวเลขใหม่ของ Request นี้) — เพิ่มโน้ต
    อธิบายความต่างนี้ไว้ในตาราง Production โดยตรง (อ้างอิงรูปแบบเดียวกับที่เคยทำกับบล็อก "ส่งมอบสะสมทั้งหมด"
    ของ Request ก่อนหน้านี้ที่ต้องอธิบายว่าทำไมตัวเลข 0 ขวด กับ 648 ขวด อยู่ใกล้กันแต่ไม่ตรงกัน) — ถ้าในอนาคต
    ผู้ใช้ต้องการให้ทั้งสองตัวเลขนี้ reconcile กันจริงๆ (เช่นเปลี่ยน `finalStageTarget` ให้กลายเป็นค่าต่อเนื่อง
    ถึงขั้นที่ 16 แทน) ต้องคุยก่อน เพราะจะกระทบตัวเลขที่แสดงอยู่แล้วในการ์ดนั้นซึ่งไม่ได้อยู่ใน "กรอบสีแดง"
    ที่ผู้ใช้ชี้มารอบนี้
  - **แก้ไขรอบสอง (ทันทีหลัง push รอบแรกขึ้นเว็บจริง): ผลคูณสะสมของตาราง Production เปลี่ยนจาก "ต่อเนื่องจาก
    68.35% ของ R&D" (ตามที่ทำไปตอนแรก) มาเป็น "อิสระ เริ่มนับใหม่จาก 100% ที่ขั้นที่ 14 เอง"** — ผู้ใช้ส่ง
    ภาพ screenshot ของกราฟ "ระยะเวลาตาม Stage — แผน vs จริง" ในแท็บ Production พร้อมข้อความ "Production
    มี Stage ที่ 5 เป็นต้นไปด้วย" ล้อมกรอบแดงรอบขั้นที่ 5–12 ที่แสดงเป็น "ยังไม่มีข้อมูลจริง" (ไม่ใช่ "อยู่นอก
    ขอบเขตของ Production") — ตรวจสอบแล้วพบว่า `durationByStage` ใน `actuals.js` (ใช้จริงอยู่ก่อนหน้านี้
    แล้ว ไม่ได้แก้ใน Request นี้) มีทั้ง key `rnd`/`production` (แม้เป็น `null`) ตั้งแต่ขั้นที่ 5 ถึง 13 —
    หมายความว่า **R&D และ Production เป็นเจ้าของ/ติดตามขั้นที่ 5–13 คู่ขนานกันจริง ไม่ใช่ R&D อย่างเดียว**
    (`durationChart()`'s `inScope = s.isStart || hasOwnProperty(s, dept)` ยืนยันตรงนี้อยู่แล้วในโค้ดเดิม) —
    ขัดกับหัวข้อที่เพิ่งตั้งไปว่า "ฝั่ง R&D (ขั้นที่ 1–13)" ซึ่งสื่อว่าขั้นที่ 1–13 เป็นของ R&D ล้วนๆ — ถามผู้ใช้
    ตรงๆ ผ่าน AskUserQuestion ว่าจะแก้ขอบเขต KPI ให้ตรงกับกราฟนี้อย่างไร (ให้ Production KPI ครอบคลุมขั้นที่
    5–16 ตามกราฟ / คงเดิมเพราะ KPI ตารางกับกราฟระยะเวลาเป็นคนละแนวคิดกัน / อื่นๆ) — **ผู้ใช้ตอบว่า "แยก
    Process R&D และ Production ออกจากกัน เพราะเป้าหมายไม่เหมือนกัน"** — สรุปคือ**ไม่ต้อง**แก้ขอบเขตขั้นตอน
    ของตาราง KPI ให้ตรงกับกราฟระยะเวลา (กราฟระยะเวลาคือ "ใครติดตามงานขั้นไหนบ้าง" ซึ่งเป็นคนละคำถามกับ
    "ตาราง KPI คุณภาพของใคร") — แต่สิ่งที่ต้องแก้จริงคือ**การคูณสะสมข้ามตาราง**: เดิมตาราง Production ต่อ
    เปอร์เซ็นต์จาก 68.35% ของ R&D (ทำให้ทั้งสองกระบวนการดูเหมือนเป็นสายเดียวต่อเนื่องกัน) ซึ่งขัดกับที่ผู้ใช้
    ย้ำว่า R&D/Production **แยกเป็นกระบวนการของตัวเอง เพราะเป้าหมายคุณภาพไม่เหมือนกัน** (R&D คุมคุณภาพต้นพันธุ์
    ในห้อง LAB / Production คุมคุณภาพการปลูกเลี้ยงเป็นสินค้าเชิงพาณิชย์) — แก้โดยให้ตาราง Production
    คำนวณผลคูณสะสม**ของตัวเองล้วนๆ** เริ่มจาก 100% ที่ขั้นที่ 14 (95.00%→87.40%→83.03%, ไม่ใช่
    64.93%/59.74%/56.75% แบบต่อเนื่องที่ทำไปตอนแรก) ลำดับแถวจึงกลับมาเป็น 1–3 (ไม่ใช่ 6–8) เพื่อสื่อว่าเป็น
    ชุดของตัวเอง ไม่ใช่ภาคต่อ — แถวรวมเปลี่ยน**ฐานตัวคูณ**จาก "35,200 กล้า (ขั้นที่ 10B) × 56.75%" เป็น
    "24,059 กล้า (ที่ R&D ส่งมอบให้ Production จริง) × 83.03%" — **ผลลัพธ์สุดท้ายยังคงเป็นตัวเลขเดียวกันเป๊ะ
    (≈ 19,977 กล้า)** เพราะการคูณมีสมบัติ associative (35200×0.683508375×0.95×0.92×0.95 เท่ากับ
    24059.4948×0.8303 พอดี ต่างกันแค่ว่าจะแสดง "ผลคูณสะสม" ระหว่างทางเป็นเลขต่อเนื่องจาก R&D หรือเป็นเลข
    อิสระของ Production เอง) — จึงไม่กระทบตัวเลขใดๆ ที่เผยแพร่ไปแล้วในรอบแรก แก้แค่ semantic ของคอลัมน์
    "ผลคูณสะสม" (เปลี่ยนหัวคอลัมน์เป็น "ผลคูณสะสม (ของ Production เอง)" ให้ชัดเจนด้วย) และข้อความอธิบายเหนือ
    ตารางที่ต้องเขียนใหม่ทั้งหมดให้สื่อความ "อิสระ" แทน "ต่อเนื่อง" — **บั๊กเล็กที่เจอระหว่างแก้: เผลอเขียน
    `**เอง**` (markdown bold) ลงในข้อความ `<p>` ตรงๆ แทนที่จะใช้ `<b>เอง</b>`** ทำให้ดาว `**` โผล่เป็นตัวอักษร
    จริงบนหน้าเว็บ (Playwright screenshot จับได้ก่อน push จริง) — HTML ไม่ใช่ Markdown ต้องใช้ tag เสมอ
    ไม่ใช่ syntax `**...**` ที่ใช้เขียนเอกสารนี้ (CLAUDE.md) ได้ — แก้แล้วก่อน deploy
  - **แก้ไขรอบสาม (ทันทีหลัง push รอบสองขึ้นเว็บจริง อีกครั้ง): ตาราง Production ขยายจาก 3 แถว (ขั้นที่
    14–16 เท่านั้น) เป็น 8 แถว (ขั้นที่ 5–16 ทั้งหมด)** — ผู้ใช้แจ้งตรงๆ อีกครั้งว่า "เหมือนคุณยังไม่เข้าใจ
    Process ของ Production ไม่ได้มีแค่ 14-16 แต่มีตั้งแต่ 5" พร้อมถามยืนยันตรงๆ ว่ากังวลเรื่อง "การผูกพันของ
    R&D และ Production ที่ Stage 5-13" อยู่ใช่ไหม — คำตอบคือใช่ นั่นคือเหตุผลที่รอบสอง (ด้านบน) จำกัดตาราง
    Production ไว้แค่ขั้นที่ 14–16 ทั้งที่รู้อยู่แล้วว่า `durationByStage` มี key `production` ตั้งแต่ขั้นที่
    5 (กลัวว่าถ้าให้ตาราง Production ครอบคลุมขั้นที่ 5–13 ด้วยจะกลายเป็นโชว์ตัวเลข KPI เดียวกัน (Contamination/
    True-to-type/Rooting/Acclimatization/Hardening) ซ้ำสองรอบระหว่างตาราง R&D กับตาราง Production
    โดยไม่รู้ว่าจะสื่อความต่างกันยังไงให้ชัดเจน) — ผู้ใช้ยืนยันว่าไม่ต้องกังวลเรื่องนี้ เพราะ R&D และ Production
    **เป็นสองสายที่แยกจากกันจริงทางกายภาพ** (คนละล็อต/คนละสายการเพาะเลี้ยง) แค่บังเอิญเดินขั้นตอนแบบเดียวกัน
    คู่ขนานกัน (เหมือนที่ node ในผัง Process ก็แยก id กันอยู่แล้ว เช่น `node-stage5`/`node-pd-stage5`,
    `node-rd-10a`/`node-pd-10a`) ไม่ใช่ "ขั้นตอนเดียวกันที่สองแผนกมาแย่งกันนับซ้ำ" — เพราะงั้น**ตาราง KPI ของ
    Production ต้องมีครบทุกขั้นที่ Production เดินสายของตัวเองจริง (5–16) เหมือนที่ตาราง R&D มีครบทุกขั้นที่
    R&D เดินสายของตัวเอง (1–13)** ไม่ใช่ตัดให้เหลือแค่ช่วงที่ไม่ทับกับ R&D — **แก้โดยขยายตาราง Production
    จาก 3 แถวเป็น 8 แถว**: เพิ่ม Contamination (ขั้นที่ 5–9, ระบุ "สาย Production" ต่อท้ายให้ต่างจากขอบเขต
    "ขั้นที่ 1–9" ของ R&D เพราะ Production ไม่มีขั้นที่ 1–4 ของตัวเอง — เดินสายเริ่มที่ขั้นที่ 5 ตามที่
    `durationByStage` ไม่มี key `production` ในขั้นที่ 2/3/4 เลย), True-to-type (ขั้นที่ 9), Rooting
    (ขั้นที่ 10B), Acclimatization Survival (ขั้นที่ 11–12), Hardening Survival (ขั้นที่ 13) — ทั้ง 5 แถวนี้
    ใช้เป้าหมาย (อัตรารอดขั้นต่ำ) **ชุดเดียวกันเป๊ะ**กับตาราง R&D (มาตรฐานคุณภาพเดียวกันบังคับใช้ทั้ง 2 สาย
    เพียงแต่วัดคนละสาย) ต่อด้วย 3 แถวเดิม (Potting/Outdoor/Commercial, ขั้นที่ 14–16) รวมเป็น 8 แถว ลำดับ
    1–8 ต่อเนื่องกัน — คำนวณผลคูณสะสมจากศูนย์ใหม่ทั้งหมด (95.00%→94.05%→79.94%→71.95%→68.35%→64.93%→
    59.74%→56.75%) **ซึ่งบังเอิญเท่ากับตัวเลขที่เคยลองไว้ในรอบแรกที่ผิด** เพราะเป็นสูตรคูณเดียวกันเป๊ะ
    (95%×99%×85%×90%×95%×95%×92%×95%) แค่ตอนนี้มีความหมายถูกต้องแล้วว่าเป็นผลคูณสะสม 8 ขั้นของ Production
    เองล้วนๆ ไม่ใช่การต่อเปอร์เซ็นต์ข้ามจาก R&D — แถวรวมกลับไปใช้ฐาน "35,200 กล้า (ขั้นที่ 10B, สาย
    Production) × 56.75% ≈ 19,977 กล้า" (ฐาน 35,200 เดียวกับที่ตาราง R&D ใช้ เพราะเป็นปริมาณวัสดุตั้งต้น
    ที่มีอยู่จริง ณ ขั้นที่ 10B ของสายตัวเอง ไม่ใช่ยืมมาจากปริมาณที่ R&D ส่งมอบอีกต่อไป) — kpi-strip ขยายจาก
    3 chip เป็น 8 chip ให้ตรงกับตารางที่ขยายแล้ว — เขียนโน้ตอธิบายใหม่ทั้งหมดให้สื่อว่า Production เดินสาย
    ของตัวเองคู่ขนานกับ R&D ตั้งแต่ขั้นที่ 5 (อ้างอิงกราฟ "ระยะเวลาตาม Stage" ที่อยู่ใต้ตารางนี้เป็นหลักฐาน)
    — **บทเรียนสะสมจาก 3 รอบของ Request นี้:** อย่าตัดขอบเขตตารางให้ "ไม่ทับกัน" ระหว่าง 2 แผนกโดยอัตโนมัติ
    เมื่อข้อมูลเบื้องหลัง (`durationByStage`) บอกชัดว่าทั้งสองแผนกเดินขั้นตอนเดียวกันคู่ขนานจริง — ความกังวล
    เรื่อง "จะดูซ้ำซ้อนกันไหม" ต้องแก้ด้วยการ**ระบุให้ชัดว่าเป็นคนละสาย** (เช่น "สาย Production" ต่อท้าย)
    ไม่ใช่การตัดข้อมูลออกไปให้ไม่ทับกัน เพราะจะทำให้ตารางไม่ครบตามความเป็นจริงของกระบวนการ
  - **ตำแหน่ง (ข้อ 3):** ทั้งสองตารางย้ายจากก้อนเดียวที่เคยอยู่**เหนือ** `.mini-tab-row` (ตามที่แก้ไปใน
    Request ก่อนหน้า) ไปเป็นคนละก้อนอยู่**ใต้**แท็บของตัวเอง (ต้นๆ ของ `#repsubtab-rnd`/
    `#repsubtab-production` ตามลำดับ ก่อนกล่อง `.compare-grid` เดิม) — `.mini-tab-row` จึงกลับมาเป็น
    element แรกสุดใน `<section class="section">` เหมือนก่อนที่จะมีก้อน KPI เข้ามาแทรกเลย — `showReportTab()`
    ไม่ต้องแก้เพราะเป็นฟังก์ชัน generic ที่ query `[id^="repsubtab-"]`/`[id^="tab-"][id$="-btn"]` อยู่แล้ว
    ไม่สนใจว่าข้างในแต่ละ panel มีอะไรบ้าง
  - เนื้อหาทั้งหมดเป็น **static HTML ล้วน** (เหมือนตาราง KPI เดิมของหน้าภาพรวม/deptreport ก่อนหน้านี้ทุก
    เวอร์ชัน) ไม่มีการแก้ `actuals.js`/`flow-engine.js` เลยสักบรรทัดสำหรับ Request นี้ — ตัวเลขคำนวณด้วยมือ
    จากสูตร KPI เดิมที่มีอยู่แล้ว (ผลคูณสะสม = ผลคูณของอัตรารอดทุกตัวตามลำดับที่เกิดขึ้นจริง) ไม่ใช่ query
    ข้อมูลจริงจากไฟล์ Excel เพิ่มเติมแต่อย่างใด
- **การ์ด "ผลจริงเทียบแผน" (`.compare-card`, `#rnd-compare`/`#production-compare`) ขยายให้ครบทุกแถวของตาราง
  KPI ของแท็บตัวเอง (เดิมมีแค่ 2/1 การ์ดตามลำดับ ไม่ครบตาราง)** ตามคำขอผู้ใช้ "KPI Card เพิ่มและปรับเปลี่ยนตาม
  ตามราง KPI ให้ครบ" พร้อมภาพหน้าจอ — ระหว่างตรวจสอบพบว่าการ์ดเดิมของ `#rnd-compare` มีแค่ "อัตราขยายพันธุ์
  ต่อรอบ Sub-culture" (Multiplication Rate) กับ "Contamination สะสมทั้งกระบวนการ" เท่านั้น ไม่ครบ 5 แถวของ
  ตาราง KPI "ฝั่ง R&D (ขั้นที่ 1–13)" ที่อยู่เหนือมัน (ขาด True-to-type/Rooting/Acclimatization Survival/
  Hardening Survival) ส่วน `#production-compare` มีแค่ 1 การ์ด (Contamination) ไม่ครบ 8 แถวของตาราง
  "ฝั่ง Production (ขั้นที่ 5–16)" เลย (ขาดอีก 7) — **ผู้ใช้ส่งข้อความแก้ไขทันทีว่า "ในตารางไม่มี KPI Multi"**
  ยืนยันสิ่งที่สังเกตไว้แล้วตอนอ่านตาราง: Multiplication Rate **ไม่ใช่**หนึ่งในแถวของตาราง KPI ทั้งฝั่ง R&D (5
  แถว) และ Production (8 แถว) เลย (ถูกตัดออกจากผลคูณสะสมโดยตั้งใจตั้งแต่ต้น เพราะเป็นอัตราเพิ่มจำนวน ไม่ใช่
  อัตรารอด — ดูโน้ตใต้ตาราง KPI ของทั้งสองแท็บ) ดังนั้น "ทำให้การ์ดตรงกับตาราง KPI ให้ครบ" หมายถึงให้การ์ด
  Multiplication Rate เดิมแยกออกมาต่างหาก ไม่นับเป็นหนึ่งในชุดที่ต้อง "ครบตามตาราง" — จัดลำดับการ์ดใหม่ตาม
  ผลลัพธ์นี้:
  - **`#rnd-compare` (6 การ์ด):** Contamination, True-to-type, Rooting, Acclimatization Survival,
    Hardening Survival (5 การ์ดแรก **เรียงลำดับตรงกับ 5 แถวของตาราง KPI ฝั่ง R&D เป๊ะ**) ตามด้วย
    "อัตราขยายพันธุ์ต่อรอบ Sub-culture (นอกเหนือตาราง KPI 5 แถวด้านบน)" เป็นการ์ดที่ 6 แยกต่างหาก (แก้ label
    ให้ระบุตรงๆ ในตัวการ์ดเองว่าไม่ใช่หนึ่งในตาราง กันผู้อ่านสับสนอีก)
  - **`#production-compare` (8 การ์ด):** Contamination, True-to-type, Rooting, Acclimatization Survival,
    Hardening Survival, Potting 3″ Survival, Outdoor 7″ Survival, Commercial Product Rate — เรียงตรงกับ
    8 แถวของตาราง KPI ฝั่ง Production เป๊ะ ไม่มีการ์ด Multiplication Rate เลย (ตารางฝั่ง Production เองก็ไม่มี
    แถวนี้เหมือนกัน — ไม่ใช่ Production ไม่ทำ Sub-culture, แค่ KPI ตัวนี้ไม่ถูกนับในผลคูณสะสมของตารางไหนเลย
    ทั้งสองฝั่ง)
  - **ที่มาของค่า "ผลจริง" สำหรับ 4 KPI ใหม่ (True-to-type/Rooting/Acclimatization/Hardening) และอีก 3 ตัว
    เฉพาะ Production (Potting/Outdoor/Commercial): ทั้งหมด `actualPct: null` ไม่มีข้อมูลจริงเลยสักตัว** —
    ตรงกับข้อค้นพบเดิมที่มีอยู่แล้วในไฟล์ (ดูหัวข้อ "ข้อค้นพบสำคัญ...ต้องกรอง Type=Brance" ด้านล่าง): ล็อต
    Brance ในข้อมูลจริงไปได้ไกลสุดแค่ขั้นที่ 6 (`leadTime.furthestRealStage`) จึงไม่มีทางมีข้อมูลจริงของขั้นที่
    9/10B/11-12/13/14/15/16 เลยไม่ว่าจะเป็น dept ไหน — เพิ่ม field ใหม่ 7 ตัวใน `BU102_ACTUALS.byDeptReport`
    (`trueToType`/`rootingRate`/`acclimatizationSurvival`/`hardeningSurvivalRate` ใช้ร่วมกันทั้ง 2 dept
    เหมือน `contaminationCumulative` เดิม + `pottingSurvival`/`outdoorSurvival`/`commercialProductRate`
    เฉพาะ Production เพราะ R&D ไม่มีขั้นที่ 14–16 เป็นของตัวเอง) แต่ละตัวมีแค่ `planPct`/`actualPct: null`/
    `note` อธิบายเหตุผลที่ไม่มีข้อมูล — **`actualPct` เป็น `null` ไม่ใช่ `0`** เพราะ `0%` จะสื่อผิดว่ามีข้อมูล
    จริงแล้วแต่ล้มเหลวทั้งหมด ทั้งที่ความจริงคือไม่มีล็อตไปถึงขั้นเหล่านี้เลยสักล็อตเดียว (คนละความหมายกัน
    เหมือนที่ `durationByStage` เดิมก็แยก `null` ออกจาก "ไม่มี key" อยู่แล้วสำหรับเหตุผลเดียวกัน) — ตั้งชื่อ
    field ว่า `hardeningSurvivalRate` (ไม่ใช่ `hardeningSurvival` เฉยๆ) เพื่อไม่ชนกับ
    `BU102_PROGRESS.production.hardeningSurvival` ที่มีอยู่แล้ว (คนละชุดข้อมูล คนละสโคป —ตัวนั้นไม่กรอง
    Type=Brance และมาจากแท็บอื่น ดูหมายเหตุใน field ใหม่ที่ชี้กลับไปอธิบายความต่างนี้ตรงๆ ด้วย กันมีคนเข้าใจผิด
    ว่าเอาตัวเลขจากที่นั่นมาแทนได้)
  - **`survivalCard(host, label, field, dir)` (flow-engine.js) เป็น helper ใหม่**ที่ทั้ง 7 การ์ดใหม่ (4 ตัวที่
    ใช้ร่วมกัน + 3 ตัวเฉพาะ Production) เรียกใช้ร่วมกัน แทนการก็อป `compareCard()` เดิมซ้ำ 7 รอบ — จัดการ
    `actualPct == null` ให้แสดง "ยังไม่มีข้อมูลจริง" พร้อม verdict เป็น `'check'` (สีกลาง ไม่ใช่เขียว/แดง เพราะ
    ยังไม่มีอะไรให้เทียบผ่าน/ไม่ผ่านจริง) แยกจากกรณีมีข้อมูลจริงที่คำนวณ `'ok'`/`'off'` ตามปกติ (เทียบทิศทาง
    `>=`/`<=` ตาม parameter `dir` เพราะ KPI ส่วนใหญ่ในกลุ่มนี้เป็น "อัตรารอดขั้นต่ำ" (`>=`) ต่างจาก
    Contamination ที่เป็น "อัตราเสียสูงสุด" (`<=`), การ์ด Contamination เดิมไม่ได้เปลี่ยนไปใช้ helper นี้เพราะ
    detail text ของมัน (เสีย X จาก Y ขวดที่ผ่านมือ) ไม่ตรง shape เดียวกับที่เหลือ) — ยืนยันด้วย Playwright แล้ว
    ว่าลำดับ/label/verdict class ของทุกการ์ดทั้ง 2 แท็บตรงกับตาราง KPI ของตัวเองเป๊ะ ไม่กระทบการ์ด
    Contamination/Multiplication Rate/ส่งมอบให้ Production/จำนวนกล้าต่อล็อต ที่มีอยู่แล้วเลย
- **แก้ไข 3 จุดต่อเนื่องกันทันทีหลัง deploy รอบก่อน (การ์ด KPI ครบตามตารางแล้ว) ตามข้อความผู้ใช้ 3 ข้อความ
  ติดกัน:**
  1. **"ในตารางไม่มี KPI Multi"** — ยืนยันสิ่งที่พบไปแล้วว่า Multiplication Rate ไม่ใช่แถวของตาราง KPI ทั้ง
     ฝั่ง R&D/Production (ดูหัวข้อด้านบน) — ไม่มีการแก้เพิ่มเติมจากสิ่งที่ทำไปแล้ว
  2. **"อัตราการขยายพันธุ์หายไปนำมาใส่ไว้ด้วย และใน KPI card ไม่ต้องใส่ข้อความอธิบายกรอบสีเหลือง เปลี่ยนเป็น
     บอกว่าวัดผลที่ขั้นตอนไหนแทน"** พร้อมภาพหน้าจอ 2 ภาพ — 2 คำขอแยกกัน:
     - **kpi-strip ของแท็บ R&D Report ขาด chip "Multiplication Rate"** (มีแค่ 5 chip ตรงกับ 5 แถวตาราง
       ต่างจาก kpi-strip ของหน้าภาพรวมที่มี 6 chip รวม Multiplication Rate ด้วย) — เพิ่ม
       `<div class="kpi-chip"><b>≥4×</b> Multiplication Rate/รอบ</div>` เป็น chip ที่ 6 ต่อท้าย (ไม่ใช่แทรก
       กลางแบบหน้าภาพรวม เพราะ 5 chip แรกต้องเรียงตรงกับลำดับแถวตาราง KPI เป๊ะ) — เฉพาะแท็บ R&D เท่านั้น
       (ไม่เพิ่มให้ Production เพราะไม่มีข้อมูลจริงของ Multiplication Rate ฝั่ง Production ให้ผูกกับ chip นี้)
     - **กรอบเหลือง (`.compare-note`, ใช้ CSS `--decision`/`--decision-soft`) ของทุกการ์ดใน `#rnd-compare`/
       `#production-compare` (Contamination + 4-7 การ์ดใหม่ที่เพิ่งเพิ่ม) ถูกถอดออกทั้งหมด** แทนที่ด้วยบรรทัด
       สั้นๆ "วัดที่ขั้นที่ N (...)" (คัดคำมาจากคอลัมน์ "เกิดขึ้นที่ขั้นตอน" ของตาราง KPI แถวเดียวกันเป๊ะ) วางเป็น
       ส่วนหนึ่งของ `.compare-detail` (text ธรรมดา ไม่ใช่กรอบ) แทน — เนื้อหาอธิบายเหตุผลยาวๆ เดิม (ทำไมไม่มี
       ข้อมูลจริง) **ไม่ได้ถูกทิ้ง** แค่ย้ายไปเป็น `title` attribute ของตัว `.compare-card` เอง (hover ดูได้ เหมือน
       กลไกเดียวกับ `.loop-badge`'s `title` ที่ทำไปก่อนหน้านี้) — `compareCard()` เปลี่ยนให้ `return card;` เพื่อ
       ให้ caller เซ็ต `.title` ต่อได้ (จุดเดียวที่แก้ในตัวฟังก์ชันเอง ไม่กระทบ caller เดิมที่ไม่ได้ใช้ return
       value) — `survivalCard()` รับพารามิเตอร์ใหม่ `stepText` (บังคับส่งจากทุก call site แล้ว) ใช้แทน
       `field.note` เดิมที่เคยส่งเป็น `note` (กรอบเหลือง) — เปลี่ยนเป็นส่งเป็น `null` แล้วตั้ง `card.title =
       field.note` แทน — ยืนยันด้วย Playwright แล้วว่า `.compare-note` เหลือ 0 element ในทั้ง 2 grid, ทุกการ์ด
       มี `.compare-detail` ที่มีคำว่า "วัดที่ขั้นที่" และมี `title` attribute ตรงกับ note เดิม
  3. **"ข้อมูล R&D ในแลป ให้รวมข้อมูลของ Seed มาด้วยแต่ให้แยกว่าอันไหนคือ Seed หรือ Brance"** — คำขอใหญ่สุดใน
     3 ข้อความนี้ ขยายขอบเขตของ `#rnd-compare` (เฉพาะแท็บ R&D ตามคำที่ผู้ใช้ระบุ "R&D ในแลป" ตรงๆ — ไม่แตะ
     `#production-compare`) จาก Brance-only ล้วนๆ ให้โชว์**ทั้ง 2 สายแยกกันชัดเจนในการ์ดเดียวกัน** ไม่ใช่รวมเป็น
     ค่าเฉลี่ยเดียว — เขียนสคริปต์ Python (`openpyxl`) อ่าน `Bamboo_tissue_culture_reports_v2.xlsx` ใหม่ กรอง
     ด้วย `Type = 'Seed'` แทนที่ `Type = 'Brance'` ด้วยสูตรเดียวกันเป๊ะที่ actuals.js เดิมใช้ (cross-reference
     `Preparation ID` กลับไปที่ชีท "การเพาะเลี้ยงเริ่มต้น" เพื่อหา Type เพราะ Transfer/Rooting ไม่มีคอลัมน์
     Type ของตัวเอง) — **ยืนยันความถูกต้องของสคริปต์ด้วยการ recompute ตัวเลข Brance เดิมก่อนแล้วเทียบกับค่าที่
     deploy อยู่แล้วทุกตัว (ตรงเป๊ะ: started 3,874/contaminated 1,337/survived 2,537/34.5%, transfer
     166→167/12 รอบ, per-stage 2 กับ 6, losses 6,162/2,078/33.7%)** ก่อนเชื่อถือตัวเลข Seed ที่คำนวณด้วยวิธี
     เดียวกัน — เจอบั๊กเล็กระหว่างตรวจ: `avgLotSize` ต้อง **รวม Quantity ต่อ 1 lot (Preparation ID) ก่อน**
     แล้วค่อยหา mean/median/min/max ข้ามล็อต (ไม่ใช่ข้ามแถวดิบ) เพราะมี 1 lot Brance
     (`DS62-TH-B-140326-013`) ที่มี 6 แถวซ้ำ (คนละ Quantity ต่อแถว, วันเดียวกัน) ถ้านับแถวดิบจะได้
     `lotsWithQty=61` ผิดจากค่าจริง 56 — แก้แล้วด้วย `defaultdict` sum ต่อ Preparation ID ก่อน filter ค่าที่
     ไม่ใช่ศูนย์ ยืนยันได้ตัวเลขตรงเป๊ะ (56/69.2/50/12/267) — **ตัวเลขสายเมล็ดที่คำนวณได้ (648 ขวดส่งมอบให้
     Production) ตรงกับตัวเลขที่ deploy อยู่แล้วใน `BU102_PROGRESS.rnd.kpi.deliveredToProduction.seed`
     (คนละที่มา คนละ pipeline คำนวณ) เป๊ะ** ยืนยัน cross-check ที่สองว่า Type filter/methodology ถูกต้อง —
     ผลลัพธ์ที่เพิ่มเข้า `byDeptReport`:
     - **`contaminationCumulative.seed`** (`{actualPct: 25.8, totalHandled: 8957, totalLost: 2310, note}`)
       — สูตรเดียวกับ Brance เป๊ะ ต่างแค่กรอง Type — สายเมล็ด contamination ต่ำกว่าสายกิ่งพันธุ์ (25.8% เทียบ
       33.7%) แต่ยังสูงกว่าเป้าหมาย ≤5% มากทั้งคู่
     - **`multiplicationRate.seed`** (`{actualX: 1.39, stagedBefore: 2233, stagedAfter: 3108,
       stagedRounds: 29, note}`) — สายเมล็ดมีข้อมูล Stage กำกับกว้างกว่ามาก (state 2/3/4/5/6/7/9/10a เทียบ
       กับ 2/6 ของ Brance) เพราะสายเมล็ดเดินหน้าไปได้ไกลกว่าจริงในข้อมูลชุดนี้ — ยังต่ำกว่าเป้า ≥4× แต่สูงกว่า
       สายกิ่งพันธุ์ (1.39× เทียบ 1.01×)
     - **`rootingRate.seed`** (`{actualPct: null, lotsReaching10B: 9, beforeBottles: 748,
       afterBottles: 836, deliveredBottles: 648, note}`) — **จุดที่ต้องระวังที่สุด: สายเมล็ดมีล็อตไปถึงขั้นที่
       10B จริง (ต่างจาก Brance ที่ไม่มีเลย) แต่ยังคง `actualPct: null` เหมือนเดิม ไม่ใช่เลขปลอมที่แต่งขึ้น**
       เพราะตรวจสอบแล้วพบว่าคอลัมน์ "Before/After (Bot.)" ของแท็บ Rooting เป็น**อัตราทวีคูณ**เหมือนแท็บ
       Transfer (748→836 ขวด, ตัวเลขเพิ่มขึ้นเพราะแตกขวดระหว่างเร่งราก) **ไม่ใช่อัตรารอด/ตาย** ที่ตรงกับนิยาม
       ของ KPI "Rooting ≥85%" เลย — ต่างจาก Contamination/Multiplication Rate ที่มีสูตรที่ตรงนิยามอยู่แล้ว
       ทั้ง 2 สาย จุดนี้แม้มีล็อตไปถึงจริงก็ยังตอบคำถาม KPI นี้ไม่ได้ตรงๆ (คนละมิติข้อมูล ไม่ใช่ไม่มีข้อมูล) —
       **บทเรียน: "มีล็อตไปถึงขั้นนั้นแล้ว" ไม่ได้แปลว่า "มีตัวเลขที่ตรงกับนิยาม KPI ที่ต้องรายงาน" เสมอไป
       ต้องเช็คว่าคอลัมน์ที่มีจริงตรงกับสิ่งที่ KPI ถามหรือไม่ก่อนจะแปลงเป็นเปอร์เซ็นต์เอง** — True-to-type/
       Acclimatization/Hardening ไม่ได้เพิ่ม `.seed` เพราะยังไม่มีหลักฐานยืนยันว่าสายเมล็ดมีข้อมูลจริงถึงขั้น
       เหล่านี้เลย (ต่างจาก Rooting ที่ยืนยันได้ตรงๆ จากแท็บ Rooting) — ไม่ได้ไปสำรวจ sheet อื่น (เช่น "First
       generation") เพิ่มเติมเพราะโครงสร้างข้อมูลของ sheet นั้นไม่ผูกกับ "Stage" ของ Process นี้ชัดเจนพอจะเชื่อ
       ถือได้ ความเสี่ยงตีความผิดสูงกว่าประโยชน์ที่ได้ในรอบนี้
     - **`.compare-actual-type` (CSS ใหม่ใน style.css)** — หนึ่ง `<span>` ต่อสาย (Brance/Seed) ภายใน
       `.compare-actual` เดียวกัน สีตาม verdict ของสายนั้นเอง (`is-ok`/`is-off`/`is-check` เหมือนระบบสีเดิม)
       ไม่ใช่สีเดียวจากคลาสของทั้งการ์ด (`.compare-card.is-xxx`) อีกต่อไปสำหรับการ์ดที่ใช้ dual-type display —
       `typedLine(label, text, ok)` (flow-engine.js) เป็น helper สร้าง HTML ของหนึ่งบรรทัด ใช้ที่ Contamination
       กับ Multiplication Rate 2 การ์ดที่มีตัวเลขจริงครบทั้ง 2 สาย — verdict รวมของทั้งการ์ด (`.compare-card
       is-xxx` ที่ยังกำหนดสีของ `<i>ผลจริง</i>` label เฉยๆ) เป็น `'ok'` เฉพาะทั้ง 2 สายผ่านเป้า, `'off'` เฉพาะ
       ทั้ง 2 สายไม่ผ่าน, `'check'` (กลาง) ถ้าผ่านแค่สายเดียว — **`Rooting` การ์ดไม่ได้ใช้ `typedLine()`**
       (เพราะ Seed ไม่มี `actualPct` ให้เทียบ ยังเป็น "ยังไม่มีข้อมูลจริง" เหมือนเดิม) แค่เพิ่มบรรทัด
       `.compare-detail` บอกสถานะสายเมล็ด (มีล็อตถึงขั้นนี้กี่ล็อต/ส่งมอบกี่ขวด) ต่อท้าย stepText ผ่าน
       `field.seed` check ใน `survivalCard()` เอง (schema เดียวกันนี้พร้อมใช้ซ้ำได้เลยถ้าวันหน้าพบข้อมูล Seed
       ที่ validate ได้ของ True-to-type/Acclimatization/Hardening) — **`#production-compare` ไม่ถูกแตะเลย**
       (Contamination การ์ดฝั่ง Production ยังอ่าน `D.contaminationCumulative.actualPct` ตรงๆ แบบเดิม ไม่มี
       dual-type display) ตรงตามขอบเขตที่ผู้ใช้ระบุ "R&D ในแลป" เท่านั้น — ยืนยันด้วย Playwright แล้วว่า
       `#production-compare` ไม่มี `.compare-actual-type` เลยสักอัน (`hasTypeLines: 0`)
- **R&D Report redesign เป็น "R&D Dashboard" ตามภาพ mockup ที่ผู้ใช้ส่งมา — เฉพาะแท็บ R&D เท่านั้น
  (ระบุตรงๆ ว่า "ปรับหน้า R&D Report ในส่วนช่อง Card KPI และ ตาราง KPI ให้เป็นตามภาพนี้ทั้งหมด (ตาราง KPI
  ให้อยู่ในปุ่มดูตาราง KPI เปิดขึ้นมาแบบ Modal)") — `#production-compare`/Production tab ไม่ถูกแตะเลย
  ยังใช้ `.compare-card` แบบเดิมทั้งหมด:**
  - **หัวข้อเปลี่ยนจาก "เป้าหมาย KPI ควบคุมคุณภาพ — ฝั่ง R&D (ขั้นที่ 1–13)" + kpi-strip + ตาราง KPI แบบเปิด
    ตลอด มาเป็น "R&D Dashboard" + คำอธิบายสั้น + ปุ่ม "▦ ดูตาราง KPI" มุมขวาบน (`.rnd-dash-header`,
    `.btn-kpi-table`)** — ตารางเดิม (5 แถว + total, เนื้อหาไม่เปลี่ยนแม้แต่ตัวเลขเดียว) ย้ายเข้า
    `.modal-overlay#kpi-table-modal-rnd` (backdrop มืด + panel กลางจอ, ปิดได้ 3 ทาง: ปุ่ม ✕, คลิก backdrop,
    กด Escape) เรียกเปิด/ปิดผ่าน `window.pslOpenKpiTableModal('rnd')`/`pslCloseKpiTableModal('rnd')`
    (รับ parameter `which` ไว้ล่วงหน้าเผื่อ Production ขอ modal แบบเดียวกันในอนาคต แม้ตอนนี้มีแค่ `'rnd'`
    ที่ถูกเรียกจริง) — component ใหม่ทั้งหมด (`.modal-overlay`/`.modal-panel`/`.modal-head`/
    `.modal-close-btn` ใน style.css) แยกจาก `.box-detail-overlay` เดิมโดยตั้งใจ (อันนั้นเป็น side-drawer
    ชิดขวา ใช้กับกล่อง "ดูรายละเอียด"/"แก้ไขข้อมูล" คนละจุดประสงค์ คนละ layout กัน ไม่ใช้ปนกัน)
  - **6 การ์ด `#rnd-compare` เปลี่ยน markup ใหม่ทั้งหมด (`kpiDashCard()`/`survivalDashCard()` ใน
    flow-engine.js แทน `compareCard()`/`survivalCard()` สำหรับกริดนี้โดยเฉพาะ — สองฟังก์ชันเดิมยังอยู่
    ใช้กับ Production/delivery/finalstage cards อื่นๆ เหมือนเดิมทุกจุด)** — ต่อการ์ด: badge สถานะมุมขวาบน
    ("ผ่านเกณฑ์" เขียว / "ไม่ผ่านเกณฑ์" แดง / "ผลผสม" เหลือง (สาย Brance/Seed ผ่านไม่เท่ากัน — ยังไม่เคยเกิด
    จริงในข้อมูลปัจจุบัน เพราะทั้งคู่ off ตรงกันเสมอ แต่เตรียม logic ไว้) / "ไม่มีข้อมูล" เทา), บรรทัดย่อย
    "ขั้นที่ N" ใต้ชื่อ KPI ทันที (สั้นกว่า `stepText` เดิมที่เคยเป็นประโยค "วัดที่ขั้นที่..." เต็ม — ย้ายเนื้อหา
    เต็มไปเป็น note/tooltip แทน), แถวค่า 2 คอลัมน์ (เป้าหมายตาม PROCESS / ผลจริง) — Contamination กับ
    Multiplication Rate ยังโชว์ Brance/Seed แยก 2 บรรทัดในช่อง "ผลจริง" เหมือนเดิม (ใช้ `typedLine()`
    ตัวเดิม ไม่ได้ตัดออกตามคำขอ Seed-inclusion รอบก่อน แค่ย้ายเข้า layout ใหม่) — ลำดับ/เนื้อหาการ์ดไม่เปลี่ยน
    จากที่ทำไปแล้ว (5 การ์ดตรงตาราง + Multiplication Rate แยกเป็นการ์ดที่ 6)
  - **กราฟใหม่ 2 อัน ใต้กริดการ์ด** (`.kpi-dash-charts`, SVG inline สร้างสดจากข้อมูลจริงใน flow-engine.js
    ไม่ใช่ chart library) — **ทั้งคู่ไม่ได้ copy ตัวเลขจากภาพ mockup ตรงๆ** (ภาพเป็นแค่ตัวอย่างสไตล์ที่ต้องการ
    ตัวเลขในภาพเป็นข้อมูลสมมติ) แต่คำนวณจากข้อมูลจริงในไฟล์ Excel ต้นทางเหมือนตัวเลขอื่นๆ ทั้งเว็บ:
    - ~~**"สาเหตุของ Contamination สะสม (แบ่งตามประเภท)"** — แท่ง 3 อันจาก `A.losses.breakdown` เดิม~~
      **(superseded ทันทีหลัง deploy — ผู้ใช้แก้ให้เปลี่ยนกลับเป็นแบ่งตามขั้นตอน 1-9 จริงๆ ดูหัวข้อ "แก้ไข
      2 รอบทันทีหลัง deploy" ด้านล่างสำหรับเวอร์ชันปัจจุบัน `renderContaminationByStepChart()`)** — ตอนแรก
      ตรวจสอบแล้วพบว่าแบ่งตามขั้นตอนที่ 1-6 แบบในภาพ mockup ตรงๆ ทำไม่ได้อย่างซื่อสัตย์เพราะมีแค่ขั้นที่ 1, 2, 6
      เท่านั้นที่มี 'state' tag ระบุขั้นตอนชัดเจนในข้อมูลจริงของสาย Brance (ลองไล่เช็ค sequence position ของ
      แถวที่มี state tag แล้วพบว่า state ไม่ได้ผูกกับลำดับรอบที่เท่าไรของล็อตนั้นเลย เช่น lot เดียวกันมี state=2
      ติดทั้งรอบที่ 1 และรอบที่ 2) จึงเลือกแบ่งตาม**สาเหตุ**แทนไปก่อน (3 หมวดที่มีอยู่แล้วในไฟล์) — ผู้ใช้ชี้ว่า
      นี่ผิดหลักการที่ขอไว้ (ควรวางตาม KPI ไม่ใช่ตามข้อมูลที่มี แล้วเว้นว่างขั้นที่ไม่มีข้อมูลแทน) จึงแก้ใหม่
    - **"แนวโน้มอัตราขยายพันธุ์ต่อรอบ Sub-culture (เท่า)"** — เส้น 12 จุดจริง (ตรงกับ "12 รอบที่มี Stage กำกับ"
      ที่บันทึกไว้แล้ว) ดึงจากแท็บ Transfer ตรงๆ (`state` tag ไม่ว่าง + Before/After ทั้งคู่มีค่า) เรียงตามวันที่
      จริง เก็บเป็น `D.multiplicationRate.byRound` ใหม่ใน actuals.js (array ของ `{date,before,after,rate,
      state}`) sum(before)=166/sum(after)=167 ตรงกับตัวเลขที่ deploy อยู่แล้วเป๊ะ — เส้นเป้าหมาย 4× สีเขียว
      ประ, label ค่าเฉพาะจุดแรก/จุดสุดท้าย/จุดที่ค่าไม่ใช่ 1× (ตามธรรมเนียม "ไม่แปะตัวเลขทุกจุด" ที่กราฟอื่นๆ
      ในเว็บนี้ใช้อยู่แล้ว) — badge บอกทั้งเป้าหมายสะสมและค่าล่าสุด
    - **บั๊กที่เจอและแก้ก่อน deploy: label "Limit (5%)" ของกราฟแรกซ้อนทับตัวเลขแท่งที่ 3 (10.3%)** เพราะเดิม
      วางไว้ชิดขวาบนที่ตำแหน่ง y ตามเส้นประ (`limitY`) ซึ่งบังเอิญใกล้กับตำแหน่ง label ของแท่งสุดท้ายที่สูงเกิน
      เส้น limit ไปมาก — ย้าย label ไปไว้มุมซ้ายบนคงที่ (`padL, padT-10`) แทนที่จะ track ตำแหน่งเส้นประ ไม่ชน
      กับแท่งไหนอีก ไม่ว่าค่าจริงจะเปลี่ยนไปแค่ไหนในอนาคต — ยืนยันด้วย Playwright screenshot แล้ว
  - **โหลด dataviz skill ก่อนเขียนกราฟทั้ง 2 ตามนโยบายเว็บ** — ใช้ mark spec ที่ established อยู่แล้วในเว็บนี้
    (bar โค้งมุมบนเล็กน้อย, เส้นบาง 2px, `<title>` tooltip ต่อจุด/แท่ง, label เฉพาะจุดสำคัญไม่ใช่ทุกจุด, เส้น
    เป้าหมาย/limit เป็นเส้นประ) แทนที่จะออกแบบระบบสีใหม่ทั้งหมด เพราะเป็นแดชบอร์ดภายในเว็บเดิมที่มี convention
    อยู่แล้ว ไม่ใช่ระบบใหม่ที่ต้องมี palette validation เต็มรูปแบบ — สีสถานะ (`--prod` เขียว/`#9B2C2C` แดง/
    `--decision` เหลือง) ใช้ชุดเดียวกับ badge/`.compare-actual` เดิมทั้งเว็บ ไม่สร้าง token ใหม่
  - **ทดสอบ mobile ที่ 390px พบ horizontal overflow ทั้งหน้า (ไม่ใช่แค่ dashboard ใหม่) — ตรวจสอบแล้วว่า
    เป็นปัญหาเดิมของหน้า deptreport ทั้งหน้า ไม่ใช่บั๊กที่เพิ่งเกิดจาก Request นี้** (ทดสอบ Production tab ที่
    ไม่ได้แตะเลยก็เจอ `scrollWidth` เท่ากันเป๊ะ 1604px) ต้นเหตุน่าจะเป็น `.stage-progress-chart` (กราฟ
    "ระยะเวลาตาม Stage") ที่มี 16 ขั้นตอนเรียงแนวนอนไม่ห่อบรรทัด แม้จะมี `overflow-x:auto` ของตัวเองแล้วก็ตาม
    — ไม่ได้แก้ในรอบนี้เพราะอยู่นอกขอบเขตที่ผู้ใช้ขอ (เฉพาะ Card KPI + ตาราง KPI) และมีมาก่อนแล้วไม่เกี่ยวกับ
    การเปลี่ยนแปลงนี้ — ทดสอบที่ 820px (tablet) แทนแล้วยืนยันว่า `.kpi-dash-grid`/`.kpi-dash-charts` เอง
    (ที่เป็นส่วนที่แก้ในรอบนี้) responsive ถูกต้องดี (การ์ดลดเหลือ 2 คอลัมน์, กราฟวางซ้อนเต็มความกว้าง)
- **แก้ไข 2 รอบทันทีหลัง deploy R&D Dashboard ครั้งแรก (ด้านบน) — ทั้งคู่เป็นคำแก้ไขตรงๆ จากผู้ใช้ ไม่ใช่
  งานใหม่:**
  1. **"คุณทำ Card KPI นี้ ไม่เหมือนกับที่ฉันทำให้ดู เปลี่ยนสไตล์เป็นแบบที่ฉันส่งให้ทั้งหมด" พร้อม screenshot
     ของหน้าเว็บจริงที่ deploy ไปแล้ว** — สาเหตุคือบั๊ก CSS จริง: `.kpi-dash-grid{grid-template-columns:
     repeat(auto-fit,minmax(250px,1fr))}` บนจอกว้าง (~1550px) ยัดได้ 5 คอลัมน์ (การ์ดกว้าง ~250px×5 พอดี)
     กลายเป็นแถวแรก 5 การ์ด แถวสอง 1 การ์ดลอยเดี่ยว ผิดจากภาพ mockup ที่เป็น 3×2 คอลัมน์ตายตัวชัดเจน — ภาพ
     mockup ต้นฉบับ (ที่ผู้ใช้ส่งมาตอนขอ redesign ครั้งแรก) หาไม่เจอในไฟล์ session ที่ยังเปิดอยู่ตอนนั้นแล้ว
     (ถูก compact ทิ้งไปกับบทสนทนาก่อนหน้า) — กู้คืนได้จริงโดยเปิด transcript `.jsonl` ของ session แล้ว grep
     หาข้อความคำขอเดิม เจอ base64 PNG แนบอยู่กับ turn เดียวกัน decode ออกมาเทียบได้ตรงๆ — **แก้โดยเปลี่ยน
     `.kpi-dash-grid`/`.kpi-dash-charts` จาก `auto-fit` เป็นคอลัมน์ตายตัว** (`repeat(3, minmax(0,1fr))` /
     `repeat(2, minmax(0,1fr))` ตามลำดับ) พร้อม media query ยุบเหลือ 2/1 คอลัมน์ที่ ≤900px/≤600px (การ์ด)
     และ 1 คอลัมน์ที่ ≤760px (กราฟ) — ยืนยันด้วย Playwright ที่ viewport 1560px (ตรงกับที่ผู้ใช้เจอบั๊ก) ว่า
     ได้ 3×2 ตรงกับ mockup แล้ว (การ์ดแถวแรก/แถวสองมี `top` ตรงกัน 3 การ์ดต่อแถวเป๊ะ) รวมถึง 390px/800px ว่า
     ยุบคอลัมน์ถูกต้อง
  2. **ข้อ 3 ของคำสั่งเดิม ("ให้วางข้อมูลกราฟตาม KPI ไม่วางตามข้อมูลที่มี...อันไหนไม่มีข้อมูลก็ให้เว้นไปก่อน")
     ที่ยังไม่ได้ทำตอน deploy ครั้งแรก — กราฟ "สาเหตุของ Contamination" แบบแบ่งตามสาเหตุ (3 หมวด) เปลี่ยนเป็น
     `renderContaminationByStepChart()` แบ่งตาม**ขั้นตอนที่ 1-9 ตรงตามที่ตาราง KPI ระบุ** แทน:**
     - แกน x ตรึงไว้ 9 ช่องเสมอ (ขั้นที่ 1 ถึง 9) ไม่ว่าจะมีข้อมูลจริงกี่ขั้นก็ตาม — ตรงข้ามกับเวอร์ชันก่อนที่
       axis ปรับตามข้อมูลที่มี (3 หมวดเหตุ ไม่ใช่ 9 ขั้น)
     - **มีแท่งจริงแค่ขั้นที่ 1 เดียว** (34.5%, จาก `window.BU102_PROGRESS.rnd.byType.Brance.init.
       pctContaminated` — ตัวเลขนี้เป็นค่าที่ผูกกับขั้นตอนเดียวชัดเจนที่สุดในข้อมูลทั้งหมด: contaminated/
       started ของการเพาะเลี้ยงเริ่มต้นตรงๆ) — **ขั้นที่ 2-9 เว้นว่างไว้ทั้งหมด** ไม่ใช่แค่ 3-5 เหมือนที่เคย
       สรุปไว้ก่อนหน้า เพราะแม้ขั้นที่ 2/6 จะมี `state` tag ติดอยู่ในไฟล์ Transfer ก็ตาม แต่ `state` tag นั้น
       ยืนยันแล้วว่าไม่ผูกกับลำดับขั้นจริง (ดู `durationNote` ในไฟล์เดียวกัน) จึงไม่ใช่ "ข้อมูลจริงของขั้นที่ 2/6"
       ที่เชื่อถือได้พอจะพล็อตเป็นอัตรา contamination เฉพาะขั้น — เข้าเงื่อนไข "ไม่มีข้อมูล" ตามที่ผู้ใช้สั่งเว้นว่าง
     - ขั้นที่เว้นว่างวาดเป็น**แท่งเส้นประกลวงเตี้ยๆ ที่ baseline** (`.mini-chart-bar-empty`, ธีมเดียวกับจุดกลวง
       ของ `durationChart()`'s `.spc-marker` ที่ใช้อยู่แล้วทั้งเว็บสำหรับ "ยังไม่มีหลักฐานจริง") — **ลองใส่ label
       "ไม่มีข้อมูล" ลอยเหนือแท่งกลวงแต่ละแท่งก่อน แต่ 9 ช่องแคบเกินไปสำหรับข้อความไทยจนตัวหนังสือทับกันอ่านไม่
       ออก (ยืนยันด้วย screenshot)** — แก้โดยตัด label ต่อแท่งทิ้ง เหลือแค่ tooltip (`<title>`) และคำอธิบาย
       รวมหนึ่งบรรทัดใต้กราฟแทน ("เส้นประ = ขั้นที่ 2–9 ยังไม่มีข้อมูลจริง...")
     - **เส้นเป้าหมาย ≤5% มีเส้นเดียวคาดยาวทั้งกราฟ ไม่ใช่เส้นต่อแท่ง** พร้อม label ระบุตรงๆ ว่า "เป้าหมายรวม
       ทั้งช่วง ≤5% (ไม่ใช่ต่อขั้น)" — ตรงกับหลักการเดียวกับที่แก้ตาราง Oprins Mapping ไปก่อนหน้านี้ (อย่าทำให้
       ดูเหมือนต้องบวก/คูณสะสมของแต่ละขั้นเอง) — แท่งขั้นที่ 1 (34.5%) จึงสูงกว่าเส้นเป้าหมายมากได้โดยไม่ขัดแย้ง
       กับตัวเอง เพราะเป้าหมาย ≤5% เป็นเป้าสะสมของทั้งช่วงขั้นที่ 1-9 ไม่ใช่เพดานของขั้นที่ 1 อย่างเดียว —
       ตรงกับตัวเลข 33.7% ที่การ์ด Contamination ด้านบนแสดงอยู่แล้ว (สะสมทั้ง 3 หมวดเดิม ซึ่งขั้นที่ 1 เป็น
       สัดส่วนใหญ่ที่สุด) ไม่ใช่ตัวเลขที่ขัดกัน
     - กราฟเส้น Multiplication Rate เปลี่ยน x-label จาก "1,2,3..." เป็น "s.1, s.2,...s.12" ให้ตรงกับ mockup
       เป๊ะ (จุดที่ต่างไปตอน deploy รอบแรก)
     - ชื่อการ์ดกราฟเปลี่ยนจาก "สาเหตุของ Contamination สะสม (แบ่งตามประเภท)" เป็น "อัตราการเกิด
       Contamination แบ่งตามขั้นตอน (%)" ให้ตรงกับเนื้อหาใหม่
- **`window.pslNextRowChoices()`'s "วางถัดจาก" (mode:'after') option ตัด `stepText + ' — '` prefix
  ที่ขึ้นต้นทุก option ออกแล้ว เหลือแค่ชื่อกล่อง (`titles`) ล้วนๆ** ตามคำขอผู้ใช้ตรงๆ พร้อมภาพ dropdown จริง
  ("ในส่วนของการเพิ่มกล่อง Process ตอนเลือกวางถัดจาก ให้เลือกชื่อกล่องไม่ต้องเอาขั้นตอนข้างหน้ามา") — ภาพที่ส่งมา
  แสดง option เช่น `"ขั้นที่ 1 — ขั้นที่ 10A — คัดแม่พันธุ์ [สาย Production] + ขั้นที่ 10B"` ซึ่งจริงๆ ไม่ใช่บั๊ก
  ข้อมูลซ้ำสองชั้นอะไร (ตรวจสอบด้วย Playwright แล้วว่า `title` ของ node ในฐานข้อมูลสะอาดดี ไม่มี "ขั้นที่ N —"
  ฝังอยู่ในตัวเอง) แค่ dropdown เองคำนวณ `stepText` (นับสดจาก `stepCounter`) มาต่อหน้า `titles` ตรงๆ เสมอ
  ทำให้ยาว/ซ้ำซ้อนกับสิ่งที่ผู้ใช้อยากเห็นแค่ "ชื่อกล่อง" เฉยๆ — แก้โดยเอา `stepText + ' — '` ออกจาก label
  ของ mode `'after'` เท่านั้น (`out.push({..., label: titles})` แทน `stepText + ' — ' + titles`) —
  **option ของ mode `'same'` ("จับคู่กับ ...") ไม่ได้แก้** เพราะเลขขั้นของมันอยู่ท้ายในวงเล็บ (`จับคู่กับ "X"
  (ขั้นที่ N)`) ไม่ใช่ "ข้างหน้า" ตามที่ผู้ใช้ชี้ปัญหา และยังจำเป็นต้องมีไว้ช่วยแยกแยะว่ากำลังจะจับคู่เข้ากับกล่อง
  ไหนที่ตำแหน่งไหน — `stepCounter`/`stepText` ในฟังก์ชันยังคงคำนวณอยู่เหมือนเดิมทุกจุด (ใช้แค่จุดเดียวคือ
  label ของ mode `'same'`) ไม่ได้ตัดตัวแปรทิ้ง — ยืนยันด้วย Playwright แล้วว่า option ของ mode `'after'`
  เหลือแค่ชื่อกล่อง (เช่น `"Sub-culture #1 [สาย Production]"`, `"คัดแม่พันธุ์ [สาย Production] + เร่งราก
  (Rooting) [สาย Production]"` สำหรับ step-pair) ส่วน mode `'same'` ยังมี `"(ขั้นที่ N)"` ต่อท้ายเหมือนเดิม
- **การ์ด Contamination/Multiplication Rate ของ R&D Dashboard (`#rnd-compare`) แก้ layout ของค่า Brance/
  Seed ใหม่ทั้งหมด — เลิกใช้ `typedLine()`/`.compare-actual-type` (2 บรรทัดซ้อนในช่อง "ผลจริง") แล้ว**
  ตามคำติผู้ใช้ตรงๆ พร้อมภาพวงกรอบแดง ("คุณตรวจสอบไม่ละเอียดเลย แบบที่ฉันทำในส่วนเนื้อหา KPI จะไม่ได้วางแบบนี้
  เพิ่มสกิล UXUI ให้ตัวเองด้วย") — เทียบกับภาพ mockup ต้นฉบับ (กู้จาก transcript อีกครั้ง) แล้วพบจุดที่พลาดจริง:
  mockup วาง "เป้าหมายตาม PROCESS"/"ผลจริง" เป็น**ตัวเลขเดียวบรรทัดเดียวเท่ากันทั้งสองฝั่ง** (เช่น "≤5%"/"33.7%"
  ขนาด/บรรทัดเท่ากันเป๊ะ) แต่ตอนใส่ Seed เข้าไปในรอบก่อน (`typedLine()` ยัด 2 `<span>` ซ้อนบรรทัดในช่อง
  "ผลจริง" ฝั่งเดียว) ทำให้ฝั่ง "ผลจริง" สูงกว่าฝั่ง "เป้าหมายตาม PROCESS" ที่มีบรรทัดเดียว เสียจังหวะ
  ตัวเลข-ต่อ-ตัวเลขที่ mockup วางไว้ (ปัญหาด้าน UX ที่ตรวจสอบด้วยตาไม่ทัน เพราะตอนนั้นเช็คแค่ว่าเลขถูก/badge สี
  ถูก ไม่ได้เทียบ layout กับภาพ mockup อีกรอบหลังใส่ dual-value) — **แก้โดยแยกบทบาทชัดเจน:** "ผลจริง" เหลือ
  ค่าเดียวคือกิ่งพันธุ์ (Brance, ตรงกับสโคป "เฉพาะล็อตที่ Type = Brance" ของหัวข้อทั้งหน้า และเป็นตัวเลขเดียวกับ
  ที่ mockup ใช้อยู่แล้วพอดี) ขนาด/บรรทัดเท่ากับฝั่งเป้าหมายทุกประการ ส่วนเมล็ด (Seed) ย้ายไปเป็น
  **`secondaryTypeChip()`** — พิลล์เล็กสีเทา (`.kpi-dash-secondary-chip`) วางเป็นแถวแยกต่างหาก**ใต้**แถว
  เป้าหมาย/ผลจริง (ไม่ได้แข่งพื้นที่/น้ำหนักสายตากับตัวเลขหลักอีกต่อไป) — `kpiDashCard()` เพิ่ม
  `opts.secondaryHtml` ใหม่ (render เป็น `<div class="kpi-dash-secondary">` ก่อนบรรทัด note) — verdict
  ของ badge ยังคงพิจารณาทั้ง 2 สายเหมือนเดิม (ok/off/mixed) ไม่เปลี่ยน แค่การแสดงผลตัวเลขเปลี่ยน — ลบ
  `typedLine()`/`.compare-actual-type` ทิ้งทั้งฟังก์ชัน/CSS เพราะไม่มี caller เหลือแล้วหลังแก้ (เคยใช้แค่
  2 จุดนี้เท่านั้น) — **`#production-compare` ไม่ถูกแตะ** เหมือนเดิม (ไม่มี dual-type อยู่แล้ว) — ยืนยันด้วย
  Playwright screenshot แล้วว่า "≤5%"/"33.7%" และ "≥4 เท่า"/"1.01×" อยู่บรรทัดเดียวกัน ขนาดเท่ากันทั้ง 6
  การ์ด ตรงกับจังหวะภาพ mockup เป๊ะ ส่วนพิลล์ Seed อยู่แถวเล็กแยกใต้ลงมาชัดเจนว่าเป็นข้อมูลเสริม ไม่ใช่ค่าคู่
  ที่แข่งน้ำหนักกัน — **บทเรียน:** เวลาเพิ่มข้อมูลเข้าไปใน component ที่ตั้งใจ mirror ภาพ mockup มาก่อน ต้อง
  เช็คกลับไปที่ภาพ mockup ทุกครั้งว่า layout ยังคงจังหวะเดิมอยู่ไหม ไม่ใช่เช็คแค่ว่าข้อมูลถูก/badge สีถูก
- **ตาราง KPI ฝั่ง R&D (หน้าภาพรวม section "01" + modal `#kpi-table-modal-rnd`) ขยายจาก 5 แถวเป็น 6 แถว
  เพิ่ม Multiplication Rate เข้าไปเป็นแถวที่ 2** — ผู้ใช้ถามตรงๆ ก่อนว่า "ตาราง KPI ของ R&D มี 6 ตัวใช่หรือไม่"
  (ตอนนั้นตอบว่าไม่ใช่ — มีแค่ 5 KPI + 1 แถวสรุปรวม เพราะ Multiplication Rate ไม่เคยเป็นแถวของตารางนี้เลย
  ตั้งแต่ต้น ถูกตัดออกโดยตั้งใจเพราะเป็นอัตราเพิ่มจำนวนไม่ใช่อัตรารอด ไม่นับในผลคูณสะสม) — ผู้ใช้แก้ทันทีว่า
  **"ตารางนี้ไว้ใช้คุม KPI ทั้งหมดที่มีใน R&D เพื่อให้ User รู้ว่ามี KPI อะไรควบคุมบ้าง เพราะฉะนั้นต้องแสดงให้
  ครบ ส่วนเรื่องเอาไปคำนวณก็แยกไป เช่นคำนวณเสียก็แยกไปคำนวณเสีย"** — ชี้ชัดว่าจุดประสงค์ของตารางนี้คือ
  "รายการอ้างอิง KPI ทั้งหมดที่ควบคุม R&D อยู่" (reference list) ไม่ใช่แค่ "รายการ KPI ที่เอาไปคูณสะสมได้"
  สองเรื่องนี้แยกกันได้ — Multiplication Rate เป็น KPI จริงที่ควบคุม R&D อยู่ (มี kpi-chip ของตัวเองอยู่แล้ว
  ทั้งหน้าภาพรวมและแท็บ R&D Report) จึงต้อง**อยู่ในตารางเพื่อความครบถ้วน** แม้จะไม่ถูกนำไปคูณสะสมกับ KPI
  อัตรารอดตัวอื่นก็ตาม — **แก้โดย:**
  - เพิ่มแถว `<tr><td>2</td><td>Multiplication Rate</td><td>ขั้นที่ 5–9 (ต่อรอบ Sub-culture)</td>
    <td>≥4×/รอบ</td><td>—</td></tr>` เข้าไปเป็นแถวที่ 2 (ระหว่าง Contamination กับ True-to-type — เรียง
    ตามลำดับขั้นตอนที่เกิดขึ้นจริง: Contamination ครอบขั้น 1-9, Multiplication Rate เกิดขั้น 5-9,
    True-to-type ตรวจที่ขั้น 9 พอดี) — แถวที่เหลือ (True-to-type/Rooting/Acclimatization/Hardening)
    เลื่อนเลขลำดับจาก 2-5 เป็น 3-6 **แต่ตัวเลข "เป้าหมาย"/"ผลคูณสะสม" ของทุกแถวเดิมไม่เปลี่ยนแม้แต่ตัวเดียว**
    (95.00%→94.05%→79.94%→71.95%→68.35% ยังต่อเนื่องกันเป๊ะข้าม Multiplication Rate ไปเหมือนเดิม เพราะ
    แถวใหม่ไม่ได้เข้าไปแทรกอยู่ใน chain การคูณจริง)
  - **ช่อง "ผลคูณสะสม" ของแถว Multiplication Rate เป็น `—` (em dash) ไม่ใช่ตัวเลข** — ตรงตามที่ผู้ใช้สั่งแยก
    "แสดงให้ครบ" ออกจาก "เอาไปคำนวณ" อย่างชัดเจน หัวคอลัมน์ "เป้าหมาย (อัตรารอดขั้นต่ำ)" เปลี่ยนเป็น "เป้าหมาย"
    เฉยๆ (ตัด "(อัตรารอดขั้นต่ำ)" ออก เพราะตอนนี้มีแถวที่ไม่ใช่อัตรารอดอยู่ในตารางด้วยแล้ว ใส่วงเล็บนี้ไว้จะผิด
    สำหรับแถว Multiplication Rate)
  - แก้ข้อความอธิบายเหนือตารางทั้ง 2 จุด (หน้าภาพรวม + modal) ให้สื่อสารทั้ง 2 concept แยกกันชัดเจน: "ตารางนี้
    คือรายการ KPI ควบคุมคุณภาพ**ทั้งหมด**...ให้เห็นครบว่ามีอะไรควบคุมอยู่บ้าง — แยกจากการคำนวณ 'ผลคูณสะสม'
    ที่นำเฉพาะ KPI ที่เป็น**อัตรารอดขั้นต่ำ**มาคูณต่อเนื่องกัน..." ตามด้วยประโยคเจาะจงอธิบาย Multiplication
    Rate ว่า "คำนวณแยกต่างหาก" (ไม่ใช่ "ไม่รวมในผลคูณนี้" แบบเดิมที่ฟังดูเหมือนเป็นข้อยกเว้น — ตอนนี้สื่อว่า
    เป็น KPI คนละประเภทที่มีวิธีวัดผลของตัวเอง ไม่ใช่ถูกกันออกจากที่ควรจะอยู่)
  - แถวสรุปรวมท้ายตาราง (`kpi-total-row`) เพิ่มวงเล็บ "(ผลคูณของ 5 อัตรารอด ไม่รวม Multiplication Rate)"
    ต่อท้ายสูตรเดิม ให้ชัดเจนว่าทำไมผลคูณสะสมสุดท้ายยังคงเป็น 68.35%/24,059 กล้าเท่าเดิม แม้ตารางจะมี 6 แถว
    แล้วก็ตาม — ตัวเลขผลลัพธ์นี้**ไม่เปลี่ยน**เลยจากก่อนหน้า (Multiplication Rate ไม่เคยอยู่ใน chain การคูณ
    อยู่แล้วตั้งแต่ต้น การเพิ่มแถวนี้เป็นแค่การแสดงผล ไม่ใช่การเปลี่ยนสูตรคำนวณ)
  - **การ์ด KPI ของ R&D Dashboard (`#rnd-compare`, 6 การ์ด) เรียงลำดับใหม่ให้ตรงกับตารางเป๊ะ**
    (Contamination → Multiplication Rate → True-to-type → Rooting → Acclimatization Survival →
    Hardening Survival) — ย้าย `kpiDashCard()` ของ Multiplication Rate จากท้ายสุด (การ์ดที่ 6, แยกต่างหาก
    จากตาราง) มาเป็นการ์ดที่ 2 ทันทีหลัง Contamination ใน flow-engine.js ตรงตามกฎเดิมของหน้านี้ที่ต้อง
    "ลำดับการ์ดตรงกับตาราง KPI เป๊ะ" (บังคับใช้มาตลอดตั้งแต่งาน "การ์ดครบตามตาราง" ก่อนหน้านี้) — เนื้อหา/
    logic ข้างในการ์ด (Brance เป็นค่าหลัก, Seed เป็น secondaryTypeChip, verdict badge) ไม่เปลี่ยนเลย
    แค่เปลี่ยนตำแหน่งที่เรียกในโค้ด — **`#production-compare`/ตาราง KPI ฝั่ง Production ไม่ถูกแตะเลย**
    (ผู้ใช้ระบุขอบเขตชัดเจนว่า "ใน R&D" เท่านั้น — Production เดิมก็ไม่มีแถว/การ์ด Multiplication Rate อยู่แล้ว
    เพราะไม่มีข้อมูลจริงฝั่ง Production ให้ผูก ยังคงเป็นแบบเดิม 8 แถว/8 การ์ดต่อไป)
  - ยืนยันด้วย Playwright แล้วว่า: ตาราง KPI ทั้ง 2 จุด (หน้าภาพรวม + modal) มี 6 แถว+1 แถวสรุป เนื้อหาตรงกัน
    ทุกตัวอักษร, ลำดับการ์ด `#rnd-compare` ตรงกับลำดับแถวตารางเป๊ะ (`["Contamination","Multiplication
    Rate","True-to-type","Rooting","Acclimatization Survival","Hardening Survival"]`), ตาราง Production
    ยังคงเดิม 8 แถวไม่มี Multiplication Rate
- **กราฟ "แนวโน้มอัตราขยายพันธุ์ต่อรอบ" — x-label เปลี่ยนจาก `s.1`–`s.12` (ลำดับสมมติ) เป็นขั้นตอนจริงที่บันทึก
  ไว้ต่อรอบ (`ขั้นที่ 2`/`ขั้นที่ 6`)** — ผู้ใช้ถามตรงๆ พร้อมภาพว่า "กราฟอัตราขยายพันธุ์ มีทั้งหมด 5
  (Sub-Culture1-5) ทำไมในนี้แสดง 12" — ตรวจสอบ `D.multiplicationRate.byRound` จริงแล้วพบว่า label
  `s.1`..`s.12` (คัดลอกมาจาก mockup ตอน redesign R&D Dashboard ก่อนหน้านี้โดยไม่ได้ตรวจสอบความหมายกับข้อมูล
  จริงอีกที) **ทำให้เข้าใจผิด 2 ชั้น**: (1) สื่อว่ามี 12 "รอบ Sub-culture" เรียงลำดับ ทั้งที่ผัง Process จริง
  กำหนด Sub-culture ไว้แค่ 5 รอบ (ขั้นที่ 5–9) (2) แย่กว่านั้น — ตรวจ `state` field ของทั้ง 12 rows จริงๆ
  พบว่ามีแค่ 2 ค่าคือ `"2"`/`"6"` (10 จาก 12 รอบเป็น `state="2"` คือขั้นที่ 2 "เปลี่ยนอาหาร ครั้งที่ 1" ซึ่ง
  เกิด**ก่อน**ที่ Sub-culture จะเริ่มด้วยซ้ำ — มีแค่ 2 จาก 12 รอบเท่านั้นที่เป็นขั้นตอน Sub-culture จริง คือ
  `state="6"` = ขั้นที่ 6 "Sub-culture #2") — สรุปคือ 12 แถวนี้คือ**เหตุการณ์ Transfer จริงที่บันทึกไว้ 12
  ครั้ง เรียงตามวันที่เกิดขึ้นจริง** (คนละล็อต/คนละวันกัน) ไม่ใช่ 12 ขั้นตอนของ Sub-culture ต่อเนื่องกัน — แก้
  โดยเปลี่ยน x-label จากดัชนีลำดับ (`s.` + index) เป็นค่า `r.state` จริงของแต่ละรอบ (`'ขั้นที่ ' + r.state`)
  พร้อมเพิ่ม `<title>` tooltip ระบุขั้นที่ด้วย (`รอบที่ N (date, ขั้นที่ X): ...`) — เปลี่ยนชื่อกราฟจาก
  "แนวโน้มอัตราขยายพันธุ์ต่อรอบ Sub-culture (เท่า)" เป็น "แนวโน้มอัตราขยายพันธุ์ต่อรอบที่มีข้อมูลจริง (เท่า)"
  (ตัดคำว่า "Sub-culture" ออกจากชื่อกราฟเพราะข้อมูลส่วนใหญ่ไม่ใช่ขั้นตอน Sub-culture จริง) เพิ่มโน้ตอธิบาย
  ใต้กราฟ ("แกน x คือ 'ขั้นที่' ที่บันทึกไว้จริงต่อรอบ...ไม่ใช่ลำดับ Sub-culture #1–5 ของผัง — ข้อมูลจริงของ
  สาย Brance มีแค่ขั้นที่ 2/6 เท่านั้น") — **บั๊กที่เจอระหว่างแก้: label `ขั้นที่ N` แสดงครบทั้ง 12 จุดตอนแรก
  ยาวเกินไปจนทับกันอ่านไม่ออก** (ยืนยันด้วย screenshot) เพราะข้อความ "ขั้นที่ N" กว้างกว่า "s.N" เดิมมาก ใน
  พื้นที่แคบเท่าเดิม (380px ÷ 12 จุด) — แก้โดย label เฉพาะจุดที่ `state` เปลี่ยนจากจุดก่อนหน้า (ไม่ใช่ทุกจุด)
  เหลือแค่ 4 label ตรงจุดเปลี่ยนสถานะจริง (`ขั้นที่ 6, ขั้นที่ 2, ขั้นที่ 6, ขั้นที่ 2` ตามลำดับการสลับจริงของ
  ข้อมูล) ยังอ่านง่ายและสื่อความถูกต้องเหมือนเดิม (จุดที่ไม่มี label ยังมี `<title>` tooltip ครบ) — ยืนยันด้วย
  Playwright screenshot แล้วว่า label ไม่ทับกันอีก และค่ายังตรงกับ `state` จริงของแต่ละจุดเป๊ะ
- **แก้ไขรอบถัดมา — การแก้ก่อนหน้า (label เป็น `ขั้นที่ N` จริง) ยังไม่พอ: `actualX`/`byRound` ของ
  Multiplication Rate เองก็คำนวณผิดขอบเขตมาตั้งแต่ต้น ไม่ใช่แค่ label ผิด** — ผู้ใช้ส่ง screenshot กราฟที่
  เพิ่งแก้ (แสดง "ขั้นที่ 6 ขั้นที่ 2") คู่กับ screenshot ตาราง "ผลผลิตสะสมแต่ละขั้นตอน (สเกล Log)" ที่วงกรอบแดง
  รอบขั้นที่ 5–9 แล้วยืนยันตรงๆ 3 ข้อความ: **"ไม่เข้าใจ ขั้นที่6 ขั้นที่2 คืออะไร"**, **"ความเป็นจริง KPI ตัวนี้
  วัดที่ขั้นที่ 5 ถึงขั้นที่ 9 โดนแต่ละขั้น ต้องได้ผล 4 เท่าขึ้นไปตามกราฟที่ส่งให้อันที่ 2"**, และ **"ดูเหมือนว่า
  คุณคิดโดยไม่ได้อ้างอิงจากข้อมูลทั้งหมดที่มีในเว็บเลย ถ้าคุณดูทั้งหมดจะเห็นว่าข้อมูลมันเชื่อมกันหมด"** — ตรวจสอบ
  `gen_qwp_flow2.py`/`consolidate_info.py` (สคริปต์ที่สร้างผัง Process เดิม) แล้วพบว่า node-stage5 ถึง
  node-stage9 (5 ขั้นตอน) ทุกตัวมี target label เดียวกันเป๊ะคือ `"Multiplication Rate ≥4×/รอบ"` — ยืนยันคำ
  ของผู้ใช้ว่าขอบเขตจริงของ KPI นี้คือขั้นที่ 5–9 (Sub-culture #1–5) เท่านั้น แต่ละขั้นต้อง ≥4× **แยกต่อขั้น**
  ไม่ใช่ "รอบไหนก็ได้ที่มี Stage กำกับ" แบบที่โค้ดเดิมคำนวณมาตลอด — เขียนสคริปต์ Python (`openpyxl`) อ่าน
  `Bamboo_tissue_culture_reports.xlsx` ใหม่ กรอง Transfer เฉพาะแถวที่ `state` ∈ {5,6,7,8,9} เท่านั้น (cross-
  reference Preparation ID → Type เหมือนเดิมเพื่อแยก Brance/Seed) แล้ว **recompute ค่าเดิมโดยไม่กรองก่อนเพื่อ
  ยืนยันว่าตรงกับตัวเลขที่ deploy อยู่แล้ว** (166→167 ขวด/12 รอบ สาย Brance, 2,233→3,108/29 รอบ สาย Seed —
  ตรงเป๊ะ ยืนยันว่า filter เดิมคือ "state ไม่ว่าง" ทั้งหมด ไม่ใช่แค่ 5-9 จริงๆ) ก่อนเชื่อถือตัวเลขที่กรองใหม่ —
  **ผลลัพธ์ที่ถูกต้อง:** สาย Brance ในขอบเขตขั้นที่ 5–9 มีข้อมูลจริงแค่ **ขั้นที่ 6 เท่านั้น 2 รอบ** (18→19
  ขวด, rate 1.06×) — อีก 10 รอบเดิมที่เคยรวมมา (state="2", 148→148 ขวด) คือขั้นที่ 2 "เปลี่ยนอาหาร ครั้งที่ 1"
  ซึ่งเกิด**ก่อน**ที่ Sub-culture จะเริ่มด้วยซ้ำ ไม่ใช่หนึ่งใน 5 ขั้นของ KPI นี้เลย — สาย Seed ในขอบเขตเดียวกัน
  มี 16 รอบ (state 5/6/7/9 — ไม่มีข้อมูล state 8 เลยทั้ง 2 สาย) รวม 1,092→1,667 ขวด rate 1.53× (จากเดิมที่
  เคยรวม state 2/3/4/10a ปนเข้ามาด้วย 29 รอบ/2,233→3,108/1.39×) — **`actualX` เปลี่ยนจาก 1.01×→1.06×
  (Brance) และ 1.39×→1.53× (Seed)** ตัวเลขทั้งคู่ยังต่ำกว่าเป้า ≥4× มากเหมือนเดิม (ข้อสรุปเชิงคุณภาพไม่เปลี่ยน)
  แต่ตัวเลขที่แม่นยำเปลี่ยนไปจริง — แก้ `BU102/actuals.js` ทั้ง 2 จุด: `byDeptReport.multiplicationRate`
  (`actualX`/`byRound`/`seed.actualX`/`seed.stagedBefore/After/Rounds`) และ top-level `transfer`
  (`stagedBefore/After/Rounds`/`rate`, ใช้จริงใน note ของการ์ด R&D Dashboard) — **ไม่ลบข้อมูลที่ถูกตัดออกทิ้ง
  เลย** เพิ่ม field ใหม่ `byRoundOutOfScope`/`perStageOutOfScope` เก็บ 10 รอบขั้นที่ 2 ที่ถูกตัดออกไว้อ้างอิง
  พร้อม note อธิบายเหตุผลที่ตัดออก (ตามหลักการเดียวกับที่ `renderContaminationByStepChart` ทำไว้ก่อนหน้านี้ —
  ข้อมูลนอกขอบเขตไม่ถูกลบทิ้งเงียบๆ แค่ไม่นับรวมในค่า KPI) — **แก้กราฟทั้งกราฟจาก "เส้นแนวโน้มต่อรอบ
  เรียงตามวันที่" (12 จุด, x-label เป็น state ของแต่ละรอบ) มาเป็น "แท่งต่อขั้นที่ 5–9" (5 slot ตายตัว
  เรียงตาม step เหมือน `renderContaminationByStepChart` เป๊ะ)** ไม่ใช่แค่แก้ label/ข้อมูลในกราฟเดิม เพราะ
  โครงกราฟเดิม (แกน x = ลำดับรอบ) ไม่มีทางสื่อ "ขอบเขต 5 ขั้นตามนิยาม KPI" ได้ถูกต้องไม่ว่าจะกรองข้อมูลถูกแค่
  ไหนก็ตาม — `renderMultiplicationTrendChart()` ใน flow-engine.js เขียนใหม่ทั้งฟังก์ชัน: 5 slot ตายตัว
  (`[5,6,7,8,9]`), แท่งทึบสีแดง (`#9B2C2C`) เฉพาะขั้นที่มีข้อมูลจริง (มีแค่ขั้นที่ 6, รวม
  `before`/`after` ของทุกแถวใน `byRound` ที่ `state` ตรงกับขั้นนั้น) แท่งกลวงเส้นประ (`.mini-chart-bar-empty`,
  ธีมเดียวกับ Contamination chart) สำหรับขั้นที่ 5/7/8/9 ที่ไม่มีข้อมูล — **เส้นเป้าหมาย ≥4× เป็นเส้นเดียวแนวนอน
  ที่บังคับใช้ต่อขั้นจริง (ต่างจาก Contamination ที่เป้าเป็นค่ารวมทั้งช่วง ไม่ใช่ต่อขั้น)** เพราะ KPI นี้นิยาม
  ไว้ตรงๆ ว่าแต่ละขั้นต้อง ≥4× เอง (`.mini-chart-target-line` สีเขียวเหมือนเวอร์ชันกราฟเส้นเดิม ไม่ใช่
  `.mini-chart-limit-line` สีแดงแบบ Contamination) — โน้ตใต้กราฟอธิบายทั้งเรื่อง "เป้าต่อขั้นจริง" และแสดงเลข
  Seed ในขอบเขตเดียวกัน (1.53×) เป็นข้อความอ้างอิง ไม่ทำเป็นแท่งคู่ในกราฟเดียวกัน (กราฟนี้ยึด Brance เป็นหลัก
  ตรงกับการ์ด KPI ด้านบนที่ก็ใช้ Brance เป็นค่าหลัก + Seed เป็น secondary chip อยู่แล้ว) — เปลี่ยนชื่อกราฟจาก
  "แนวโน้มอัตราขยายพันธุ์ต่อรอบที่มีข้อมูลจริง (เท่า)" เป็น **"อัตราขยายพันธุ์แบ่งตามขั้นตอน (เท่า)"** ให้ตรงกับ
  โครงสร้างใหม่ (ไม่มี "แนวโน้ม"/"รอบ" อีกแล้ว เพราะไม่ใช่ time series ของรอบต่อรอบแล้ว) — ยืนยันด้วย
  Playwright แล้วว่า: axis มี 5 label ตรง (`ขั้นที่ 5..9`), มีแท่งทึบ 1 แท่งเท่านั้น (ขั้นที่ 6, ค่า 1.06×)
  แท่งกลวง 4 แท่ง (5/7/8/9), เส้นเป้าหมายขึ้น "เป้าหมายต่อขั้น (4×)", การ์ด KPI แสดงผลจริง 1.06×/secondary
  chip Seed 1.53× ตรงกับตัวเลขที่แก้ใน actuals.js เป๊ะ ไม่กระทบตาราง KPI 6 แถว (ยังคง "—" ในช่องผลคูณสะสมของ
  แถว Multiplication Rate เหมือนเดิม เพราะแถวนั้นไม่เคยอ่านค่าจาก `actuals.js` เลย เป็น static markup)
  — **บทเรียนสำคัญที่สุดจากการแก้ไขนี้:** การแก้ "label ให้ตรงกับข้อมูลจริง" (รอบก่อนหน้า) ไม่เพียงพอเมื่อ
  ปัญหาที่แท้จริงคือ **ขอบเขตของข้อมูลที่นำมาคำนวณผิดตั้งแต่ต้น** — ต้องย้อนกลับไปเช็คนิยามของ KPI จากแหล่งที่มา
  จริง (ในกรณีนี้คือสคริปต์สร้างผัง Process ที่ระบุ target ต่อ node ไว้ตรงๆ) แทนที่จะไล่แก้แค่สิ่งที่แสดงผลบน
  หน้าจอทีละจุด — ผู้ใช้ชี้ตรงๆ ว่า "ข้อมูลมันเชื่อมกันหมด" ซึ่งถูกต้อง: `stage-details.js`/`gen_qwp_flow2.py`/
  ตาราง KPI/กราฟ actuals ล้วนอ้างอิงนิยามขั้นตอนเดียวกันของผัง Process แต่การคำนวณ `actuals.js` เดิมไม่ได้ต่อ
  กลับไปเช็คนิยามนั้นเลย แค่ใช้ "state ไม่ว่าง" เป็นเงื่อนไขกรองอย่างหลวมๆ
- **แก้ไขรอบถัดมาอีกครั้ง — กราฟ "แท่งต่อขั้นที่ 5–9" (ด้านบน) ยังสื่อผิดหลักการอยู่ดี แม้ตัวเลขจะถูกแล้ว:
  เปลี่ยนจาก "1 แท่งต่อ 1 รอบ (ค่าลอยๆ)" เป็น "1 แท่งต่อ 1 การเปลี่ยนผ่านระหว่างรอบ" ตามที่ผู้ใช้ชี้ตรงๆ**
  — ผู้ใช้ส่งภาพกราฟเวอร์ชันก่อนหน้า (5 แท่ง "ขั้นที่ 5"–"ขั้นที่ 9") พร้อมอธิบาย: **"อัตราการเจริญเติบโตต้อง
  วัดดังนี้ — ตัวอย่าง Sub-Culture 1 ไป Sub-Culture 2 เป็นอัตราเท่าไร — ในกราฟเขียนเป็น Sub-Culture 1
  อัตราเท่าไร จะทำให้งงหรือเปล่า — จะต้องเป็น Sub-Culture1 ไป 2, 2 ไป 3, 3 ไป 4, 4 ไป 5 — จะวางกราฟอย่างไร
  ให้เข้าใจ และเปลี่ยนคำว่าขั้นตอนNเป็น Sub-Culture N"** — ชี้ปัญหาเชิงหลักการที่ถูกต้อง: อัตรา (rate) โดย
  ธรรมชาติคือการเปรียบเทียบระหว่าง 2 จุด ไม่ใช่คุณสมบัติของจุดใดจุดหนึ่งลอยๆ การติดป้าย "ขั้นที่ 6: 1.06×"
  (ตัวเลขเดียวใต้ label เดี่ยว) แม้ตัวเลขจะถูกต้องตามขอบเขต KPI แล้ว (แก้ไปแล้วในรอบก่อนหน้า) แต่ก็ยัง
  สื่อความหมายเหมือน "1.06× คือค่าของขั้นที่ 6 เอง" ซึ่งไม่ตรงกับที่มาจริงของตัวเลข — **ตรวจสอบข้อมูลจริงแล้ว
  พบว่าโครงสร้างข้อมูลรองรับการตีความแบบผู้ใช้ได้พอดีเป๊ะโดยไม่ต้องคำนวณใหม่เลย:** แต่ละแถวใน Transfer sheet
  ที่ `state = N` บันทึกผลของการเปลี่ยนผ่าน**เข้าสู่**รอบที่ N โดยใช้วัตถุดิบที่รอบก่อนหน้าผลิตออกมา (เช่น
  WI-102-06 อธิบายตัว Sub-culture #2 เองว่า "440→1,760" — 440 คือสิ่งที่รอบ 1 ส่งต่อมา 1,760 คือผลลัพธ์หลัง
  รอบ 2) — เพราะงั้น `state=6` ก็คือ "รอบ 1 → รอบ 2" อยู่แล้วโดยธรรมชาติ, `state=7` คือ "รอบ 2 → รอบ 3",
  `state=8` คือ "รอบ 3 → รอบ 4", `state=9` คือ "รอบ 4 → รอบ 5" — ตรงกับ 4 การเปลี่ยนผ่านที่ผู้ใช้ระบุมาเป๊ะ
  ทั้ง 4 รายการ — **ส่วน `state=5` ไม่มี "รอบ Sub-culture ก่อนหน้า" ให้เปลี่ยนผ่านมาจากเลย** (input ของมันมา
  จากขั้นที่ 4 "เปลี่ยนอาหาร ครั้งที่ 3" ซึ่งไม่ใช่รอบ Sub-culture) จึงตัดออกจากกราฟนี้ไปเลยทั้งหมด (ไม่เติม
  แท่งที่ 5 แบบ "→ รอบ 1" ปลอมๆ ขึ้นมา) ตรงกับที่ผู้ใช้ระบุมาแค่ 4 รายการพอดี ไม่ใช่ 5 — **แก้โดยเขียน
  `renderMultiplicationTrendChart()` ใหม่ทั้งฟังก์ชันอีกครั้ง (flow-engine.js):** เปลี่ยนจาก 5 slot ตายตัว
  (`[5,6,7,8,9]`, x-label "ขั้นที่ N" บรรทัดเดียว) เป็น 4 slot ตายตัว (`TRANSITIONS = [{state:'6',from:1,
  to:2}, {state:'7',from:2,to:3}, {state:'8',from:3,to:4}, {state:'9',from:4,to:5}]`) แต่ละ slot อ่าน
  `M.byRound` ที่ `state` ตรงกับตัวเองเหมือนเดิมทุกประการ (ไม่ได้เปลี่ยน logic การรวม before/after หรือ
  ขอบเขตข้อมูลเลยสักบรรทัด — เปลี่ยนแค่วิธี**จัดกลุ่ม/ติดป้าย**ข้อมูลเดิมที่ถูกต้องอยู่แล้ว) — x-label เปลี่ยน
  เป็น 2 บรรทัดต่อแท่ง ("Sub-Culture" บรรทัดบน, "N → N" บรรทัดล่าง, ใช้ `<text>` 2 elements แยกตำแหน่ง Y
  แทน `<tspan>` เพราะเรียบง่ายกว่าและ codebase นี้ไม่เคยใช้ tspan มาก่อน) — เหตุผลที่ต้องแยก 2 บรรทัด: ข้อความ
  "Sub-Culture N → N" บรรทัดเดียวยาวเกินไปสำหรับ 4 slot ที่ความกว้าง 380px (ทดลองแล้วจะล้น/ชนกับ slot ข้างๆ)
  — เพิ่ม `padB` จาก 32px เป็น 42px ให้มีที่พอสำหรับ label 2 บรรทัด — เปลี่ยนชื่อกราฟจาก
  "อัตราขยายพันธุ์แบ่งตามขั้นตอน (เท่า)" เป็น **"อัตราขยายพันธุ์ระหว่างรอบ Sub-Culture (เท่า)"** ให้สื่อ
  "ระหว่างรอบ" (การเปลี่ยนผ่าน) แทน "แบ่งตามขั้นตอน" (ค่าต่อจุด) — เปลี่ยน label เป้าหมายจาก "เป้าหมายต่อขั้น"
  เป็น "เป้าหมายต่อรอบ" และ badge จาก "(ขั้นที่ 6: 1.06×)" (hardcode เลขขั้นเจาะจง) เป็น "(เฉลี่ยจริง 1.06×)"
  (ไม่ผูกกับการเปลี่ยนผ่านใดเปลี่ยนผ่านหนึ่งโดยเฉพาะ เผื่อในอนาคตมีข้อมูลมากกว่า 1 การเปลี่ยนผ่าน) — โน้ตใต้
  กราฟเขียนใหม่ให้เน้นว่า **"แต่ละแท่งคืออัตราขยายพันธุ์ตอนย้ายจากรอบก่อนหน้าไปรอบถัดไป (ไม่ใช่ค่าของรอบใด
  รอบหนึ่งลอยๆ)"** เพื่อกันความเข้าใจผิดแบบเดิมไม่ให้เกิดซ้ำ — คำว่า "ขั้นที่"/"ขั้นตอน" ถูกตัดออกจากกราฟนี้
  ทั้งหมด (title/tooltip/badge/note) แทนที่ด้วย "Sub-Culture"/"รอบ" ตามคำขอผู้ใช้ตรงๆ ("เปลี่ยนคำว่าขั้นตอนN
  เป็น Sub-Culture N") — **จำกัดขอบเขตการเปลี่ยนคำเฉพาะกราฟนี้เท่านั้น** ไม่ได้ไล่เปลี่ยนคำว่า "ขั้นที่ 5–9"
  ในตาราง KPI/การ์ด KPI/ที่อื่นๆ ทั่วเว็บ เพราะผู้ใช้ระบุเจาะจงว่า "จะวางกราฟอย่างไร" (ขอบเขตแค่กราฟนี้) และ
  คำว่า "ขั้นที่ N" ยังเป็น convention ที่ใช้ cross-reference กับ KPI แถวอื่นๆ/ตาราง Oprins Mapping/ผัง
  Process ทั่วทั้งเว็บอยู่ — ยืนยันด้วย Playwright แล้วว่า: x-label ทั้ง 4 แท่งอ่านได้ถูกต้อง ("Sub-Culture"
  / "1 → 2", "2 → 3", "3 → 4", "4 → 5" ตามลำดับ), มีแท่งทึบ 1 แท่ง (การเปลี่ยนผ่าน 1→2, ค่า 1.06× ตรงกับ
  ข้อมูลเดิมเป๊ะ) แท่งกลวง 3 แท่ง (2→3, 3→4, 4→5), เป้าหมายขึ้น "เป้าหมายต่อรอบ (4×)", badge ขึ้น "เป้าหมาย
  ต่อรอบ ≥4× (เฉลี่ยจริง 1.06×)", tooltip ของทุกแท่งขึ้นต้นด้วย "Sub-Culture N → N" ถูกต้องครบ, screenshot
  ยืนยันไม่มี label ทับกัน/ล้นกรอบ — regression check (ตาราง KPI 6/8 แถว, การ์ด 6/8 ใบ, modal เปิด/ปิดได้,
  sub-tab สลับได้) ยังผ่านครบเหมือนเดิม ไม่กระทบส่วนอื่น
- **การ์ด Contamination/Multiplication Rate (`#rnd-compare`, การ์ดที่ 1–2) — "ผลจริง" (ตัวเลขหลักสีแดง/เขียว)
  เปลี่ยนจาก "เฉพาะกิ่งพันธุ์ (Brance)" เป็น "รวมทั้งกิ่งพันธุ์ + เมล็ด (Seed)" ตามภาพ Figma ที่ผู้ใช้ส่งมา**
  — ผู้ใช้ส่ง screenshot การ์ด Contamination ที่ deploy อยู่ (แสดง "ผลจริง 33.7%" กับ tag "เมล็ด (Seed)
  25.8%" ใต้บรรทัดนั้น) วงกรอบสีเขียวรอบตัวเลข "ผลจริง" พร้อมลูกศรชี้ และวงกรอบสีแดงรอบ tag Seed พร้อม
  ลิงก์ Figma prototype อ้างอิง แล้วสั่งตรงๆ 2 ข้อ: **"ย้ายกรอบสีเขียวไปตามลูกศรให้เป็นตามแบบ Figma ที่ส่งให้
  และเป็นผลรวมของทั้งเมล็ดและกิ่งพันธุ์"** กับ **"ส่วนในกรอบสีแดงให้เพิ่มข้อมูลแท็กแบบเดียวกันเป็นของ
  กิ่งพันธุ์"** — ตีความได้ตรงไปตรงมา: (1) ตัวเลขหลัก "ผลจริง" ที่ไฮไลต์อยู่ (กรอบเขียว) ต้องเป็น**ผลรวม**ของ
  ทั้ง 2 สาย ไม่ใช่ Brance เพียงอย่างเดียวที่ยืมพื้นที่หลักไปแสดงแทนทั้งหน้า (2) พื้นที่ tag รอง (กรอบแดง, เดิม
  มีแค่ Seed 1 tag) ต้องมี tag ของกิ่งพันธุ์ (Brance) เพิ่มเข้ามาด้วยแบบเดียวกัน ไม่ใช่แค่ Seed tag เดี่ยวๆ
  — **แก้โดยสลับบทบาท "หลัก vs รอง" ทั้งหมดใน 2 การ์ดนี้:** ตัวเลข "ผลจริง" (`actualHtml`) เปลี่ยนจาก
  `C.actualPct`/`M.actualX` (Brance เท่านั้น) เป็นค่าที่คำนวณใหม่จาก**ผลรวมตัวเลขดิบทั้ง 2 สายก่อนคิด
  เปอร์เซ็นต์/อัตราใหม่** (ไม่ใช่ค่าเฉลี่ยของ 2 เปอร์เซ็นต์ที่มีอยู่แล้ว — ตรงกับหลักการเดียวกับตัวเลขสะสมอื่นๆ
  ทั้งเว็บที่รวมยอดดิบก่อนคิดอัตราเสมอ): Contamination รวม = `(A.losses.totalLost + C.seed.totalLost) /
  (A.losses.totalHandled + C.seed.totalHandled)` = 4,388/15,119 = **29.0%** (เดิม Brance เดี่ยวๆ 33.7%),
  Multiplication Rate รวม = `(A.transfer.stagedAfter + M.seed.stagedAfter) / (A.transfer.stagedBefore +
  M.seed.stagedBefore)` = 1,686/1,110 = **1.52×** (เดิม Brance เดี่ยวๆ 1.06×) — `secondaryHtml` เปลี่ยน
  จาก `secondaryTypeChip()` เรียกครั้งเดียว (Seed เท่านั้น) เป็นเรียก 2 ครั้งต่อกัน (Brance ก่อน แล้ว Seed)
  ต่อการ์ด — เพิ่ม `display:flex; flex-wrap:wrap; gap:6px;` ให้ `.kpi-dash-secondary` ใน style.css (เดิมมี
  แค่ `margin-top:-2px`) เพราะตอนนี้มี 2 chip เรียงกันในกล่องเดียว ไม่มี gap เดิมจะทำให้ 2 pill ไปติดกันสนิท
  ไม่มีช่องว่างคั่น (ตอนมี chip เดียวไม่เคยเจอปัญหานี้เพราะไม่มีตัวที่สองให้ต้องเว้นระยะ) — `verdict`/badge
  มุมขวาบนเปลี่ยนจากตรรกะ "ผ่านทั้งคู่=เขียว, ผ่านแค่ 1=เหลือง(mixed), ไม่ผ่านทั้งคู่=แดง" (ที่เทียบ Brance/
  Seed แยกกัน) มาเป็นเทียบแค่**ค่ารวม**เดียวกับเป้าหมายตรงๆ (`cCombOk`/`mCombOk`, เขียว/แดงเท่านั้น ไม่มี
  "ผลผสม" อีกต่อไปสำหรับ 2 การ์ดนี้) เพราะตัวเลขหลักที่แสดงตอนนี้คือค่ารวมค่าเดียว ไม่ใช่ 2 ค่าคู่ขนานที่ต้อง
  เทียบแยกกันแล้วมาสรุปรวมอีกที — สีของแต่ละ tag (`is-ok`/`is-off`) ยังคงเทียบทีละสายเหมือนเดิม (Brance
  tag เขียว/แดงตาม `C.actualPct <= C.planPct` ของตัวเอง, Seed tag เขียว/แดงตาม `C.seed.actualPct`
  ของตัวเอง) ให้ยังเห็นได้ว่าสายไหนผ่าน/ไม่ผ่านเป้าเป็นรายสาย แม้ตัวเลขหลักจะเป็นค่ารวมแล้วก็ตาม — โน้ตท้าย
  การ์ด (`note`) เขียนใหม่ให้ตรงกับค่ารวม: "เสีย 4,388 จาก 15,119 ขวดที่ผ่านมือ (รวมกิ่งพันธุ์ + เมล็ด)" และ
  "1,110→1,686 ขวด (18 รอบรวม — กิ่งพันธุ์ 2 รอบ + เมล็ด 16 รอบ)" ตามลำดับ (เดิมระบุแค่ "(กิ่งพันธุ์)" เพราะ
  เป็นตัวเลข Brance ล้วนๆ) — `card.title` (tooltip เต็มตอน hover) เปลี่ยนจาก `C.note + ' | ' + C.seed.note`
  เป็น `'กิ่งพันธุ์: ' + C.note + ' | เมล็ด: ' + C.seed.note` (เติมคำนำหน้าบอกว่าท่อนไหนเป็นของสายไหน เพราะ
  ตอนนี้ตัวเลขหลักไม่ใช่ Brance ล้วนแล้ว จำเป็นต้องระบุชัดกว่าเดิมว่า note แต่ละท่อนอธิบายสายไหน) — ไม่ได้แตะ
  `actuals.js` เลยสักบรรทัด (ตัวเลขดิบ `C.actualPct`/`C.seed.actualPct`/`A.losses.*`/`M.actualX`/
  `M.seed.*`/`A.transfer.*` ทั้งหมดยังถูกต้องอยู่แล้วจากการแก้ไขรอบก่อนๆ — งานนี้แค่เปลี่ยนวิธี**ประกอบ/นำเสนอ**
  ตัวเลขที่มีอยู่แล้วในการ์ด ไม่ใช่แก้ที่มาของตัวเลข) — **`#production-compare` ไม่ถูกแตะเลย** (ไม่มี
  dual-type อยู่แล้วตั้งแต่ต้น ไม่ใช่ขอบเขตของคำขอนี้ที่ระบุเฉพาะภาพ/กรอบของการ์ด Contamination ในแท็บ R&D) —
  **Multiplication Rate การ์ดก็แก้ตามแบบเดียวกันเพื่อความสอดคล้อง** แม้ผู้ใช้จะส่งภาพเฉพาะการ์ด Contamination
  มาให้ดูตัวอย่างเดียว เพราะทั้ง 2 การ์ดใช้โครงสร้าง headline+secondaryTypeChip เดียวกันมาตั้งแต่ต้น การแก้
  แค่การ์ดเดียวจะทำให้ 2 การ์ดที่เคยหน้าตาเหมือนกันเป๊ะกลายเป็นไม่สอดคล้องกันเอง (การ์ดหนึ่งโชว์ค่ารวม+2 tag
  อีกการ์ดยังโชว์ Brance เดี่ยว+1 tag) — ยืนยันด้วย Playwright แล้วว่า: Contamination โชว์ "29.0%" เป็นค่าหลัก
  พร้อม 2 tag ("กิ่งพันธุ์ (Brance) 33.7%", "เมล็ด (Seed) 25.8%") เรียงข้างกันมีช่องว่างคั่นชัดเจน, badge
  ขึ้น "ไม่ผ่านเกณฑ์" (29.0% > เป้า 5%), Multiplication Rate โชว์ "1.52×" พร้อม 2 tag ("กิ่งพันธุ์ (Brance)
  1.06×", "เมล็ด (Seed) 1.53×") เช่นกัน, regression check (ตาราง KPI 6/8 แถว, การ์ด 6/8 ใบ, modal, sub-tab)
  ยังผ่านครบไม่กระทบส่วนอื่น
- **แก้ไขทันทีถัดมา (revert เฉพาะบรรทัด "ผลจริง"/note): ตัวเลขหลักของการ์ด Contamination/Multiplication
  Rate กลับไปเป็นค่ากิ่งพันธุ์ (Brance) เดี่ยวๆ อีกครั้ง ไม่ใช่ค่ารวมจาก Request ก่อนหน้านี้แล้ว — แท็ก
  Brance+Seed ที่เพิ่งเพิ่มเข้ามาคู่กันยังอยู่ครบไม่ถูกแตะ** — ผู้ใช้ส่งภาพใหม่ (การ์ด Contamination วง
  กรอบสีแดงรอบแถว "เป้าหมายตาม PROCESS ≤5% / ผลจริง 33.7%" กับบรรทัดโน้ต "เสีย 2,078 จาก 6,162 ขวดที่
  ผ่านมือ" ใต้แถวนั้น) พร้อมข้อความ **"ทำ KPI Card ให้เป็นรูปแบบนี้"** (ถูกขัดจังหวะกลางข้อความ) ตามด้วย
  ข้อความแก้ไขทันที **"แค่ในกรอบสีแดง"** — ตัวเลขในภาพ (33.7%, เสีย 2,078 จาก 6,162 ขวด) ตรงกับค่า Brance
  เดี่ยวๆ เป๊ะ (ตรงกับที่เคย verify ไว้ก่อนหน้านี้: `A.losses.totalLost=2078`/`totalHandled=6162`) ไม่ใช่
  ค่ารวม 29.0%/4,388/15,119 ที่เพิ่ง deploy ไปใน Request ก่อนหน้า — ตีความว่าผู้ใช้ต้องการให้แถว "เป้าหมาย
  ตาม PROCESS/ผลจริง" กับโน้ตใต้แถว (ส่วนที่อยู่ **ในกรอบสีแดง** เท่านั้น ตามที่ระบุจำกัดขอบเขตไว้ตรงๆ)
  กลับไปแสดงค่า **Brance เดี่ยวๆ** แบบเดิม (ตรงกับตัวเลขที่ใช้อ้างอิงทั่วทั้งเว็บ — ตาราง KPI/หัวข้ออื่นๆ
  ล้วนอ้าง 33.7%/1.06× เป็น "ผลจริง" ของหน้านี้อยู่แล้ว ไม่เคยอ้างค่ารวม) — **ส่วนแท็ก Brance/Seed คู่ที่อยู่
  ใต้แถวนั้น (`.kpi-dash-secondary`, นอกกรอบสีแดง) ไม่ได้ถูกแตะ** ยังคงโชว์ทั้งสองแท็กเหมือนเดิมทุกประการ
  (ตรงตามที่ "แค่ในกรอบสีแดง" จำกัดขอบเขตไว้ว่าไม่ต้องเปลี่ยนส่วนอื่น) — แก้โดยคืนค่า `actualHtml`/
  `actualClass`/`verdict` ของทั้ง `rndContamCard`/`rndMultCard` กลับไปอ่าน `C.actualPct`/`M.actualX`
  (Brance เท่านั้น, ตัวแปร `cBranceOk`/`mBranceOk` ที่มีอยู่แล้วสำหรับคำนวณสีแท็ก Brance ก็ใช้ตัวเดียวกันนี้
  ตัดสิน headline ได้เลยไม่ต้องสร้างตัวแปรใหม่) และคืน `note` กลับไปใช้ `A.losses.totalLost`/
  `totalHandled` และ `A.transfer.stagedBefore`/`stagedAfter`/`stagedRounds` ตรงๆ (ไม่มี "(รวมกิ่งพันธุ์ +
  เมล็ด)"/"รอบรวม" ต่อท้ายอีกแล้ว) — ตัวแปร `cCombHandled`/`cCombLost`/`cCombPct`/`cCombOk`/
  `mCombBefore`/`mCombAfter`/`mCombRate`/`mCombOk` (การคำนวณค่ารวมจาก Request ก่อนหน้า) ถูกลบทิ้งทั้งหมด
  เพราะไม่มี caller เหลือแล้ว — verdict/badge เปลี่ยนกลับไปพิจารณาเทียบแค่ค่า Brance เดี่ยวๆ (ผลลัพธ์บังเอิญ
  เหมือนเดิมทั้ง 2 การ์ด เพราะทั้ง Brance และค่ารวมต่างก็ "ไม่ผ่านเกณฑ์" เหมือนกันทั้งคู่ ไม่มีกรณีที่ผลตัดสิน
  ต่างกัน) — ยืนยันด้วย Playwright แล้วว่า: `#rnd-compare` การ์ดที่ 1 โชว์ "33.7%" (ไม่ใช่ "29.0%") พร้อม 2
  แท็กเดิมครบ ("กิ่งพันธุ์ (Brance) 33.7%"/"เมล็ด (Seed) 25.8%"), การ์ดที่ 2 โชว์ "1.06×" พร้อม 2 แท็กเดิม
  ("กิ่งพันธุ์ (Brance) 1.06×"/"เมล็ด (Seed) 1.53×"), screenshot ของการ์ด Contamination ตรงกับภาพที่ผู้ใช้
  ส่งมาเป๊ะทั้งตัวเลขและโครงข้อความโน้ต, regression check (ตาราง KPI 6/8 แถว, การ์ด 6/8 ใบ, modal เปิด/ปิด
  ได้, sub-tab สลับได้) ยังผ่านครบไม่กระทบส่วนอื่น
- **`.kpi-dash-values` (แถว "เป้าหมายตาม PROCESS"/"ผลจริง" ในทุกการ์ดของ `#rnd-compare`) เปลี่ยนจากจัดชิดซ้ายติดกัน
  (`gap:22px` เฉยๆ) มาเป็นกางออกไปสุดขอบซ้าย-ขวาของการ์ด (`justify-content:space-between`)** — ผู้ใช้แนบภาพ
  reference ตรงๆ (ไม่ใช่ลิงก์ Figma) พร้อมคำสั่ง "เปลี่ยน UI ของ kpi-dash-card ให้เหมือนในภาพ ในส่วนของ
  kpi-dash-values" — จำกัดขอบเขตไว้ชัดเจนแค่บล็อก `.kpi-dash-values` เท่านั้น (ไม่ใช่ badge/note/secondary
  chip ส่วนอื่นของการ์ด) — เทียบ screenshot ของหน้าเว็บจริง ณ ตอนนั้นกับภาพ reference แล้วพบความต่างเดียวที่
  ชัดเจน: ในภาพ reference บล็อก "ผลจริง" อยู่ห่างจากบล็อก "เป้าหมายตาม PROCESS" มาก (เกือบครึ่งความกว้างการ์ด)
  ขณะที่เว็บจริงตอนนั้นทั้งสองบล็อกอยู่ติดกันเป็นกลุ่มเดียวชิดซ้าย เหลือพื้นที่ว่างขวาการ์ดไม่ได้ใช้ — แก้โดย
  เปลี่ยน `.kpi-dash-values{display:flex; gap:22px;}` เป็น `.kpi-dash-values{display:flex;
  justify-content:space-between; gap:22px;}` (คง `gap` ไว้เป็นระยะห่างขั้นต่ำเผื่อจอแคบ) — ไม่ได้แตะ
  `kpiDashCard()`/`kpiDashBadge()`/`survivalDashCard()` ใน flow-engine.js เลยแม้แต่บรรทัดเดียว เพราะเป็น
  ปัญหาการจัดวาง CSS ล้วนๆ ไม่ใช่โครงสร้าง HTML หรือ logic — ยืนยันด้วย Playwright screenshot ที่ 1560px
  (จอกว้าง, ตรงกับ layout ในภาพ reference เป๊ะ — "ผลจริง" กระจายไปฝั่งขวาการ์ดแล้ว) และ 820px (tablet, กริด
  ลดเหลือ 2 คอลัมน์ ยังอ่านง่าย ไม่ชนกัน) — **ทดสอบที่ 390px (มือถือ) แล้วเห็นการ์ดกว้างผิดปกติ (~1572px)
  แต่ตรวจสอบแล้วว่าเป็น pre-existing horizontal overflow bug เดิมของทั้งหน้า deptreport ที่เคยบันทึกไว้แล้ว
  ก่อนหน้านี้ (`bodyScrollWidth` ตรงกับ 1604px ที่เคยวัดไว้เป๊ะ — ดูหัวข้อ "R&D Report redesign...ทดสอบ
  mobile ที่ 390px" ด้านบน) ไม่ใช่บั๊กใหม่ที่เกิดจากการเปลี่ยน `justify-content` ครั้งนี้** (การ์ดกว้างเท่ากับ
  container ที่ overflow ไปแล้วอยู่ก่อน ไม่ว่าจะใช้ `flex-start` หรือ `space-between` ก็ได้ container กว้าง
  เท่ากัน — ต่างแค่ `space-between` ทำให้ "ผลจริง" กระจายไปสุดขอบขวาของ container ที่กว้างผิดปกตินั้น มองเห็น
  ปัญหาเดิมชัดขึ้นเฉยๆ ไม่ได้สร้างปัญหาใหม่) — ไม่ได้แก้ overflow bug นี้ในรอบนี้เพราะอยู่นอกขอบเขตที่ผู้ใช้ขอ
  (จำกัดไว้แค่ `kpi-dash-values`) เหมือนที่เคยตัดสินใจไว้ก่อนหน้านี้แล้ว — `production-compare`/`.compare-card`
  เดิมไม่ถูกแตะเลย (ไม่ได้ใช้ `kpiDashCard()`/`.kpi-dash-values`)
- **ผู้ใช้เริ่มแก้ CSS เองโดยตรงแล้วในรอบนี้ (ตามที่ถามหาไฟล์ไปก่อนหน้า) — เพิ่ม class ใหม่
  `.kpi-dash-value-block-back` เข้า style.css เอง (push ตรงเข้า `pages` เอง ไม่ผ่าน Claude) ให้บล็อก
  "ผลจริง" จัดชิดขวา (`align-items:flex-end`) แทนชิดซ้ายเดิม** — Claude หน้าที่แค่ต่อ class ที่ผู้ใช้สร้างไว้
  เข้ากับ element ที่ถูกต้องใน `kpiDashCard()` (`flow-engine.js`) ตรงตามที่วงไว้ใน screenshot DevTools
  (บล็อก "ผลจริง" เท่านั้น ไม่ใช่บล็อก "เป้าหมายตาม PROCESS") — `<div class="kpi-dash-value-block
  kpi-dash-value-block-back">` (คงคลาสเดิมไว้ด้วย ไม่ใช่แทนที่ เพราะ `.kpi-dash-value-block` ยังมี
  `display:flex; flex-direction:column; gap:3px;` ที่จำเป็นร่วมกับคลาสใหม่) — มีผลกับ**ทุกการ์ดทั้ง 6 ใบ**
  ใน `#rnd-compare` โดยอัตโนมัติเพราะเป็น shared template function ไม่ใช่ markup แยกต่อการ์ด — **เกิด
  merge conflict เล็กน้อยระหว่างทำงาน:** ผู้ใช้ push commit `style.css` (เพิ่ม class ใหม่) ตรงเข้า `pages`
  ในช่วงเวลาเดียวกับที่ Claude กำลังจะ push commit ต่อ class เข้า `flow-engine.js` (คนละไฟล์กัน ไม่มี
  merge conflict จริง) — แก้ด้วย `git fetch` แล้ว `git merge` ธรรมดา (ไม่ rebase เพราะเป็น branch ที่มีคน
  push ตรงได้อยู่แล้ว) ยืนยันด้วย Playwright แล้วว่าผลลัพธ์ถูกต้องตามทั้ง 2 ฝั่ง (บล็อก "ผลจริง" ชิดขวาแล้ว
  ทั้ง 6 การ์ด, regression check ตาราง KPI/การ์ด/modal/sub-tab ยังผ่านครบ) — **บทเรียน:** ผู้ใช้แก้ CSS
  โดยตรงเองได้ตลอดเวลาผ่านหน้าเว็บ/repo โดยไม่ต้องผ่าน Claude เสมอไป ก่อน push ทุกครั้งควร `git fetch`
  เช็คว่า remote มีการเปลี่ยนแปลงใหม่ที่ local ยังไม่มีหรือไม่ (ไม่ใช่แค่เชื่อว่า branch นี้มีแต่ Claude
  เป็นคน push)
- **Production Report เปลี่ยนมาใช้ UI แบบเดียวกับ R&D Dashboard ทุกประการ (header+ปุ่ม "ดูตาราง KPI"+
  modal+`.kpi-dash-grid`) แทนของเดิม (`.section-head`+`.kpi-strip` 8 chip+ตารางเปิดตลอด+`.compare-grid`
  ของ `compareCard()`/`survivalCard()`)** ตามคำขอผู้ใช้ตรงๆ 2 ข้อ: "1. ใช้ UI แบบเดียวกันนี้กับหน้า
  Production Report เลย 2. ปรับให้ตารางKPI ของหน้า Production Report ไปอยู่ในปุ่มเหมือนหน้า R&D Report" —
  ทำได้ตรงๆ ไม่ต้องเดา เพราะ `window.pslOpenKpiTableModal(which)`/`pslCloseKpiTableModal(which)` และ CSS
  ทุกคลาสที่ R&D Dashboard ใช้ (`.rnd-dash-header`/`.btn-kpi-table`/`.modal-overlay`/`.kpi-dash-grid` ฯลฯ)
  เป็น generic อยู่แล้วตั้งแต่ตอนสร้าง R&D Dashboard (คอมเมนต์เดิมในโค้ดบอกไว้ตรงๆ ว่า "เตรียมไว้ล่วงหน้า
  เผื่อ Production ขอ modal แบบเดียวกันในอนาคต") — ไม่ต้องเพิ่ม CSS ใหม่เลยสักบรรทัด แค่ประกอบ markup/เรียก
  ฟังก์ชันเดิมให้ตรง:
  - **`BU102/views/report-view.html`'s `#repsubtab-production`:** โครงสร้างเดิม (`.section-head` h2 +
    `.kpi-strip` 8 chip + `.section-note` อธิบายยาว + `.table-wrap` ตารางเปิดตลอด + ย่อหน้าขอบเขตซ้ำซ้อน +
    `.compare-grid#production-compare`) แทนที่ด้วยโครงเดียวกับ `#repsubtab-rnd` เป๊ะ: `.rnd-dash-header`
    (h2 "Production Dashboard" + `.rnd-dash-sub` สรุปขอบเขต "ฝั่ง Production (ขั้นที่ 5–16, เฉพาะล็อตที่
    Type = Brance)" + ปุ่ม `.btn-kpi-table` เรียก `pslOpenKpiTableModal('production')`) → empty
    `<div class="kpi-dash-grid" id="production-compare"></div>` → `.modal-overlay#kpi-table-modal-production`
    (ครอบตาราง 8 แถว+แถวรวมเดิมไว้**ทั้งก้อนไม่เปลี่ยนเนื้อหาแม้แต่ตัวอักษรเดียว** แค่ย้ายที่อยู่ — ปุ่มปิด
    เรียก `pslCloseKpiTableModal('production')`) — `.kpi-strip`/ย่อหน้าขอบเขตซ้ำซ้อนเดิมถูกลบทิ้ง (พับข้อมูล
    เข้า `.rnd-dash-sub` บรรทัดเดียวแทน) — ส่วน `durationChart`/`durationOutcome`/
    `#production-finalstage-compare` ที่อยู่ถัดจากนี้**ไม่ถูกแตะเลยแม้แต่บรรทัดเดียว** (นอกขอบเขตคำขอ, เป็น
    จุดที่ตัดสินใจไว้แล้วก่อนหน้านี้หลายรอบว่าไม่แตะ)
  - **`flow-engine.js`'s `prodHost` block:** เปลี่ยนจาก `compareCard(prodHost, 'Contamination สะสมทั้ง
    กระบวนการ (สาย Production)', ...)` + `survivalCard(prodHost, label, field, dir, 'วัดที่ขั้นที่...ยาว')`
    ×7 มาเป็น `kpiDashCard(prodHost, {title:'Contamination', step:'ขั้นที่ 5–9', ...})` (ไม่มี
    `secondaryHtml` — **จงใจไม่เพิ่ม Brance/Seed dual-type ให้ Production** ตรงตามขอบเขตเดิมที่ผู้ใช้เคย
    จำกัดไว้ชัดเจนว่า dual-type เป็นเรื่องของ "R&D ในแลป" เท่านั้น) + `survivalDashCard(prodHost, label,
    field, dir, 'ขั้นที่ N')` ×7 (step label สั้นแบบเดียวกับที่ R&D ใช้ เช่น `'ขั้นที่ 9'` แทน `'วัดที่ขั้นที่
    9 (สาย Production)'` เดิม — ข้อความเต็มที่ตัดออกยังอยู่ครบใน `.title` tooltip ผ่าน `field.note`/
    `prodContamCard.title = PC.note` เหมือน R&D) — ลำดับการ์ดยังตรงกับ 8 แถวตาราง KPI เป๊ะเหมือนเดิม
    (คอมเมนต์เดิมเหนือ block นี้ที่อธิบายว่าทำไมไม่มีการ์ด Multiplication Rate ยังถูกต้องอยู่ ไม่ต้องแก้)
  - **Escape-key handler เปลี่ยนจาก `['rnd'].forEach(...)` เป็น `['rnd', 'production'].forEach(...)`**
    (จุดเดียวที่ยังไม่ generic ในชุดฟังก์ชัน modal เดิม — ที่เหลือ query ด้วย `which` parameter อยู่แล้ว)
  - ยืนยันด้วย Playwright แล้วว่า: แท็บ Production มี "Production Dashboard" header + ปุ่ม "ดูตาราง KPI"
    + 8 `.kpi-dash-card` (ชื่อ/step label ตรงกับ 8 แถวตารางเป๊ะ, ไม่มี `.kpi-dash-secondary-chip` เลยสัก
    การ์ด — ยืนยันว่าไม่มี dual-type หลุดเข้ามา), modal เปิด/ปิดได้ครบทั้ง 3 ทาง (ปุ่ม, Escape, คลิก
    backdrop, ปุ่ม ✕), เนื้อหาตารางในโมดัล 9 แถว (8 KPI + แถวรวม) ตรงกับของเดิม, R&D tab ไม่กระทบ (ยังมี 6
    การ์ดเหมือนเดิม), `#production-finalstage-compare`/`#production-duration-chart` ยังอยู่ครบใต้ modal
    section — ทดสอบ 1560px (desktop, กริด 3-3-2 ตรงกับ R&D) และ 820px (tablet, ยุบเหลือ 2 คอลัมน์) แล้ว
  - **ไม่ได้สร้างกราฟ 2 อันแบบ R&D (`renderContaminationByStepChart`/`renderMultiplicationTrendChart`)
    ให้ Production ในรอบนี้** เพราะทั้งคู่เป็นการวิเคราะห์ข้อมูลเฉพาะที่ verify มาจากไฟล์ Excel จริงของสาย
    Brance โดยเฉพาะ (Contamination แยกตามขั้นตอน 1-9, Multiplication Rate แยกตามการเปลี่ยนผ่านระหว่างรอบ
    Sub-culture) — ไม่มีคำขอ/ข้อมูลที่ verify แล้วสำหรับสมการเทียบเท่าฝั่ง Production ในคำขอนี้ จึงไม่แต่ง
    กราฟขึ้นมาเอง (ขัดกับหลักการ data-integrity ของเว็บนี้) — ถ้าต้องการกราฟแบบเดียวกันสำหรับ Production
    ต้องแจ้งเพิ่มแยกต่างหาก
- **"ความคืบหน้าการผลิตจริง (ภาพรวม)" ย้ายจากมิติแยกใน `#report-dim-select` มาเป็นแท็บแรกของ Operation Report**
  (2026-10-02, ผู้ใช้สั่งตรงๆ) — `<option value="progress">` และ `#reportdim-progress` ถูกลบ เนื้อหาเดิมทั้งก้อน (id ภายใน
  `#progress-*` ทุกตัวเหมือนเดิม JS ไม่ต้องแก้) ย้ายเข้า `#repsubtab-progress` + ปุ่ม `#tab-progress-btn` เป็นปุ่มแรกใน
  `.mini-tab-row` ของ `#reportdim-deptreport` (`aria-selected="true"`, R&D/Production เป็น hidden ตั้งต้น) —
  `showReportTab('progress')` ใช้ได้เลยเพราะ generic ตาม prefix `repsubtab-` — `<section id="progress-section">` เปลี่ยนเป็น
  `<div>` กันซ้อน `<section class="section">` ของแท็บ — มิติของรายงานเหลือ 2 ตัวเลือก: ภาพรวมทั้งกระบวนการ / Operation Report
- **หัวหน้า Report เปลี่ยนตามภาพ mockup (2026-10-02, 3 ข้อ):** (1) `.report-header` (eyebrow "Report"/h1 "Report —
  Micropropagation Business 102 (สายกิ่งพันธุ์)"/ย่อหน้า `.sub`) ถูกแทนด้วย `.org-page-head.report-page-head` (reuse class เดียวกับ
  หน้า Organization/Process) ชื่อ "Business Report: 102 Micropropagation Plantlet" — ย่อหน้าอธิบายใต้ชื่อเดิมไม่มีในภาพจึงลบไปด้วย
  (2) `#report-dim-select` ย้ายจาก `.report-dim-picker` (label+select ซ้อนใต้หัว — markup ลบแล้ว CSS เหลือเป็น dead style) มาอยู่ขวา
  ของชื่อในแถวเดียวกัน (`aria-label` แทน `<label>`) — ตอนแรกใช้ `.report-dim-select.is-head` แต่ขนาดไม่ตรงกับ dropdown หน้า Process
  ผู้ใช้ทักจึงเปลี่ยนเป็น component กลาง `.dept-focus-select.psl-select` + `.report-head-select` (layout เท่านั้น) — ดูกฎข้อ 7
  ด้านบน; `.psl-select` แทน rule เดิม `.focus-bar.is-qwp .dept-focus-select` (dropdown เลือกกระบวนการ/พื้นที่ใส่ class นี้แล้ว) ตัวเลือกขึ้นต้น "มิติรายงาน: …" ตามภาพ — id/
  `onchange="showReportDim(...)"` เดิม JS ไม่ต้องแก้ — จอ ≤760px `.report-page-head{max-width:calc(100vw - 32px)}` เพราะตาราง
  ของมิติภาพรวมดัน `.app-main` กว้างเกินจอ (~834px บนจอ 390px — ปัญหาเดิม) ถ้าไม่จำกัด dropdown จะไปตกขอบขวานอกจอ (3) ปุ่ม
  `#tab-progress-btn` เปลี่ยนชื่อเป็น "ภาพรวม" (เดิม "ความคืบหน้าการผลิตจริง (ภาพรวม)") — แท็บ "R&D Report"/"Production Report"
  เปลี่ยนชื่อเป็น "R&D"/"Production" ตามภาพในรอบถัดมา (id/`showReportTab()` เดิม) — ระยะหัว→เนื้อหา 20px (`.org-page-head.report-page-head`, ต้องมี
  `.org-page-head` ใน selector เพราะ rule นั้นตั้ง margin 8px ไว้ทีหลังในไฟล์ — เดิม 8px ชิดการ์ดเกินไป ผู้ใช้ทัก;
  หน้า Organization/Process มี toolbar คั่นใต้หัวจึงไม่เจอปัญหานี้)
- **R&D tab = "R&D IN-LAB" + ตัวกรอง 3 ตัว (2026-10-02, ผู้ใช้แนบ mockup):** ลบคำอธิบายใต้หัว, เปลี่ยนชื่อ "R&D Dashboard" →
  "R&D IN-LAB" (`.rnd-dash-header.is-compact`), เพิ่มแถว `.rnd-filter-row` = `#rnd-filter-variety`/`#rnd-filter-type`/`#rnd-filter-lot`
  (component กลาง `.dept-focus-select.psl-select` ตามกฎข้อ 7, ข้อความ "เลือกสายพันธุ์: ทั้งหมด" ฯลฯ) — **ตัวกรองคำนวณจริง** จากไฟล์ใหม่
  **`BU102/lot-actuals.js`** (`window.BU102_LOTS`, 1 แถวต่อ Preparation ID: variety/Type/ขวดตั้งต้น/ปนเปื้อน/ขวดที่ผ่านมือ/ตายหมด/
  รอบ Sub-culture state 5–9/ถึง Rooting) — **generate จาก `BU102/tools/gen_lot_actuals.py <Bamboo_tissue_culture_reports_v2.xlsx>`**
  สูตรเดียวกับ actuals.js (ยืนยันแล้ว: ทุกล็อต Brance = 6,162/2,078 = 33.7%, 18→19 = 1.06×; Seed = 8,957/2,310 = 25.8%, 1,092→1,667
  = 1.53× ตรงทุกตัว — ขวดที่ผ่านมือรวม `Before` ของแท็บ Rooting ด้วย) — การ์ด Contamination/Multiplication Rate + กราฟ 2 อัน
  (`renderContaminationByStepChart`/`renderMultiplicationTrendChart` รับ `agg` จาก `aggLots()`) + บรรทัด "ล็อตถึง 10B" ของการ์ด
  Rooting คำนวณใหม่ทุกครั้งที่เปลี่ยนตัวกรอง (`renderRndInLab()` ใน flow-engine.js); True-to-type/Acclimatization/Hardening ยังไม่มี
  ข้อมูลจริงเหมือนเดิม — dropdown ประเภท/Lot แคบลงตามสายพันธุ์ที่เลือก (ไม่มีทางเลือกจนได้ผลว่าง) — **"ประเภทเนื้อเยื่อ: ทั้งหมด" =
  รวมกิ่งพันธุ์+เมล็ด** (ค่าเริ่มต้นจึงเป็น 29.0%/1.52× ไม่ใช่ 33.7%/1.06× เดิม — สโคป "เฉพาะ Brance" เดิมอยู่ในคำอธิบายที่ผู้ใช้สั่งลบ;
  แยกรายประเภทยังเห็นเป็นชิปใต้ค่าหลักเมื่อเลือกครอบคลุมทั้ง 2 ประเภท, เลือก "กิ่งพันธุ์" ได้ 33.7%/1.06× เป๊ะ) — Production tab ไม่แตะ —
  — **ส่วน "R&D OUT-LAB" ทำแล้ว (ผู้ใช้สั่งต่อ):** หัวข้อ `.rnd-dash-title` "R&D OUT-LAB" ใต้ `.kpi-dash-charts` +
  `#rnd-outlab-compare` (`.kpi-dash-grid.is-two` = 2 คอลัมน์, modifier layout เท่านั้น) มีการ์ด Acclimatization Survival
  (ขั้นที่ 11–12) / Hardening Survival (ขั้นที่ 13) ย้ายออกจาก `#rnd-compare` — render ครั้งเดียว ไม่ผูกตัวกรอง (ยังไม่มีข้อมูลจริงรายล็อต)
  — IN-LAB เหลือ 4 การ์ดลำดับเดิม (Contamination, Multiplication Rate, True-to-type, Rooting — mockup วาง Multiplication Rate
  ไว้ท้าย แต่ไม่ได้สลับเพราะผู้ใช้สั่งแค่ OUT-LAB และลำดับเดิมตรงกับตาราง KPI)
  — **ข้อ 4 "อ้างอิง Process ที่เปลี่ยน":** กราฟระยะเวลาตาม Stage (R&D/Production) ใช้ `reportStages()` = วันสะสมตามแผน
  (`dayStart+days`) จาก `PSL_PROCESS_PLAN.main` (Process 15 ขั้นใหม่), ชื่อขั้น 13–15 ตาม Process ใหม่, ตัดขั้นที่ 16 ออก — ตาราง KPI
  ฝั่ง Production (Outdoor 7″ ขั้นที่ 15 / Commercial ขั้นที่ 16) และตัวเลขมิติ "ภาพรวม" (Process_PSL102_Data เดิม) **ยังไม่ได้เปลี่ยน**
  เพราะต้องมีเป้า KPI ใหม่จากผู้ใช้
- **แท็บ R&D/Production = 3 section เดียวกัน: IN-LAB / OUT-LAB / Stage Information (2026-10-02, คำสั่ง 5 ข้อ):**
  (1) ปุ่ม "ดูตาราง KPI" ค้างมุมขวาบนตอนเลื่อน — อยู่ใน `.kpi-table-sticky` (wrapper สูง 0, `position:sticky`, ลูกตัวแรกของ
  `#repsubtab-*`; sticky ในแถวหัวข้อเองไม่ได้เพราะ parent เตี้ย) (2) การ์ด "ส่งมอบให้ Production" ย้ายจากท้ายแท็บ R&D เข้า
  `#rnd-compare` เป็นการ์ดที่ 5 แบบ Contamination: ขวดที่ส่งมอบจากแท็บ Rooting (`lot.dl`/`lot.dm`) ÷ จำนวนเดือนตั้งแต่เดือนแรก
  ถึงเดือนสุดท้ายที่มีการส่งมอบ (`deliveryStats()`) เทียบ `deliveryToProduction.targetPerMonthApprox` (ค่าจากแผน) + ชิปรายประเภท,
  ตามตัวกรอง — บล็อก lot size/"ส่งมอบสะสมทุกสาย" เดิมถูกลบ (ชิปแทน) — แท็บ Production: การ์ด "จำนวนกล้าต่อ 1 ล็อตการผลิต" ย้าย
  เข้า OUT-LAB แบบเดียวกัน (3)(4) **"ระยะเวลาตาม Stage" (`durationChart`/`durationOutcome` ลบแล้ว) → section "Stage Information"**
  (`renderStageInfo(dept, lots)`, `#rnd-stage-info`/`#production-stage-info`): รายการแนวตั้งตามขั้นของ Process ปัจจุบัน
  (`reportStages()` — R&D ขั้น 1–13, Production 5–15, ขั้นว่างยังแสดง) บอกจำนวน Lot/ขวดตอนนี้ + ชิป "เลยกำหนด N Lot" — กดแถวกาง
  ตาราง (`.rev-table`) ราย Lot: สายพันธุ์, ประเภท, สูตรอาหาร, เริ่มต้น/คงเหลือ (ขวด), อยู่ในขั้นนี้กี่วัน (นับถึงวันนี้), ควรเปลี่ยนใน
  (= `PSL_PROCESS_PLAN.main.steps[step].days` − วันที่อยู่แล้ว; 10A ไม่มีกำหนด; แถว Rooting ที่ส่งมอบครบ = "ส่งมอบแล้วทั้งหมด") —
  แถวที่กางค้างไว้ตอนเปลี่ยนตัวกรอง (`stageInfoOpen`) — ข้อมูลจาก `lot.pos` ใน lot-actuals.js: แถว Transfer สถานะ "ล่าสุด"
  (state + แท็ก Production_R&D + Survival), ทุกแถว Rooting (ขั้น 10B), ขั้นที่ 1 ของ Lot ที่ไม่เคยเปลี่ยนอาหารแต่ยังมีขวดรอด —
  Lot ตายหมด/ไม่มีขวดรอด (`x:'dead'`, 39) และไม่มีแถว "ล่าสุด" (`x:'unknown'`, 1) ไม่นับแต่บอกในโน้ต; `BU102_LOTS_META` เก็บวันที่
  ข้อมูลล่าสุด + วันที่บันทึกเกินวันนี้ (แถว Rooting 09/11/2026) — R&D Stage Information ใช้ตัวกรองด้านบน, Production ไม่มีตัวกรอง
  (การ์ด Production ยังใช้ตัวเลขรวมเดิม — แถว Transfer ส่วนใหญ่ไม่มีแท็ก R&D/Production ให้แยกคำนวณราย dept) (5) Production:
  "Production IN-LAB" (Contamination/True-to-type/Rooting) / "Production OUT-LAB" (`#production-outlab-compare`: 5 อัตรารอด +
  จำนวนกล้า) / Stage Information — คำอธิบายใต้หัวเดิมถูกลบ — **มือถือ:** หน้าเลื่อนแนวนอน (~1100px) เพราะ `.app-main` ในจอแคบ
  (app-body column + `align-items:flex-start`) กว้างตามเนื้อหา — ปัญหาเดิมทั้งหน้า Report ไม่ได้แก้
- **⚠️ Report BU102 อยู่ในช่วงออกแบบใหม่ (เริ่ม 2026-10-06) — ข้อตกลงกับผู้ใช้:** (1) ผู้ใช้เป็นคนกำหนดว่า Report มีหน้าอะไรบ้าง
  ทีละหน้า Claude แค่แนะนำเฉพาะเรื่องนิยามตัวชี้วัด/สูตร/กราฟที่ชวนอ่านผิด (2) **ออกแบบจาก Output Dashboard เป็นตัวตั้ง — ห้ามอ้างข้อมูล/
  Excel/ตัวเลขเดิม** (actuals.js, lot-actuals.js, process-plan.js ฯลฯ) และห้ามทักว่า "ไม่มีข้อมูล" ระหว่างออกแบบ (3) ใช้**ข้อมูลตัวอย่าง**
  พร้อมป้าย "ข้อมูลตัวอย่าง" ชัดเจน (4) ทำเป็น Artifact preview ก่อน push การเปลี่ยน Report ขึ้น `pages` เมื่อผู้ใช้สั่งเท่านั้น (แท็บ R&D ขึ้นเว็บจริงแล้ว
  2026-10-06 ตามคำสั่ง "ขอดูแบบขึ้นเว็บจริง ข้อมูลใส่ตามที่มีจริง ส่วนไหนไม่มีข้อมูลก็ขึ้นว่าไม่มีข้อมูล" — ดูหัวข้อถัดไป) (5) ระหว่างทางจดรายการข้อมูลที่แต่ละหน้าต้องใช้ — สรุปครบทุกหน้าแล้วรวมเป็นลิสต์เดียว (ชื่อช่อง/หน่วย/
  ความถี่/ผู้กรอก/ตัวอย่าง/ใช้คำนวณอะไร) ให้ผู้ใช้ส่งต่อ User กรอก แล้วนำข้อมูลกลับมาให้ Claude ลง
  — **การตัดสินใจระหว่างออกแบบ (บันทึกสะสม):** (a) KPI แบบอัตรา (เช่น Contamination/Multiplication Rate) เมื่อดูหลาย Lot
  (ตัวกรอง "ทั้งหมด"/สายพันธุ์/ประเภท) **แสดงทั้งสองแบบ: ค่าหลัก = รวมดิบแล้วหาร** (ผลรวมตัวตั้งทุก Lot ÷ ผลรวมตัวหารทุก Lot —
  ถ่วงตามขนาด Lot) **ค่ารอง = เฉลี่ยราย Lot** (หา % ของแต่ละ Lot ก่อนแล้วเฉลี่ย, บอกจำนวน Lot ที่ใช้คำนวณ) — เลือก Lot เดียวสองค่าเท่ากัน
  แสดงค่าเดียว (ผู้ใช้สั่ง 2026-10-06) — ข้อมูลที่ต้องเก็บจึงต้องเป็นราย Lot เสมอ (ขวดก่อน/หลัง/เสีย ของทุกครั้งที่เปลี่ยนอาหาร/ย้ายขั้น)
  (b) ป้ายค่าผลบนการ์ด = "ผลจริง" (ไม่ใช่ "Result/Lot") (c) เป้า Multiplication Rate = ≥ 2 เท่า (d) การ์ดส่งมอบให้ Production แสดงยอดของ
  **เดือนปัจจุบัน** (นับถึงวันนี้) — ระหว่างเดือนที่ยังไม่ถึงเป้าป้าย = "ยังไม่ถึงเป้า" (เหลือง) ไม่ใช่ "ไม่ผ่านเกณฑ์" (e) "ผ่านเกณฑ์" = สีน้ำเงิน
  ทั้ง Report (f) ตารางขั้นตอนของ R&D IN-LAB = ขั้นในห้อง LAB ตามผังกระบวนการ (1–9, 10A, 10B; 10A ไม่มีกำหนดเปลี่ยนขั้น) (g) หน้า
  Contamination: อัตรา**รายขั้นแสดงตัวเลขอย่างเดียว ไม่ตัดสินผ่าน/ไม่ผ่าน** (เป้า ≤5% ใช้กับผลรวมขั้น 1–9 เท่านั้น) (h) ปุ่ม "ดูข้อมูล …"
  บนการ์ดเปิดหน้ารายละเอียดในแท็บเดิม (มีปุ่มกลับภาพรวม R&D); ไอคอนหัวตาราง Lot เปิดหน้ารายละเอียดสายพันธุ์/ขั้นตอนในแท็บใหม่ (1 แถว =
  1 Lot ใน 1 ขั้น, สถานะ สำเร็จ/กำลังดำเนินการ/ไม่สำเร็จ) — preview: https://claude.ai/artifact/7xuW2EWALY6sti3Ee8sVSv (ไฟล์ใน scratchpad
  `report-redesign/`, รายการข้อมูลที่ต้องเก็บสะสมใน `report-redesign/data-requirements.md`)
  — **แบบกรอกข้อมูลรูปแบบใหม่ของหน้า R&D (2026-10-07, ไม่อิงไฟล์ Excel เก่า):** `BU102_RnD_List_Data.xlsx` สร้างจาก
  **`BU102/tools/gen_rnd_list_data.py <out.xlsx>`** — แผ่น D1 ลงทะเบียน Lot / D2 ย้ายขั้น / D3 ขวดเสีย (1 แถวต่อสาเหตุ, "ปนเปื้อน - …"
  เท่านั้นที่นับ Contamination) / D4 True-to-type / D5 Rooting / D6 ส่งมอบ / D7 ปิด Lot + master M1–M4 + คำอธิบายทุกช่อง + แผนผัง
  หน้าจอ↔ข้อมูล — กติกาหลัก: 1 แถว = 1 เหตุการณ์ ห้ามแก้ทับ, ทุกแถวมีเลขขั้น — **ผู้ใช้ยืนยัน 3 ข้อ:** (i) Multiplication = ขวดที่ได้ในขั้นใหม่
  ÷ ขวดดีที่นำมาย้าย (ไม่รวมขวดที่ทิ้ง) (ii) **การ์ดส่งมอบนับเฉพาะสถานะ "Production รับแล้ว"** ใช้จำนวนขวดที่รับจริง นับเข้าเดือนตาม
  วันที่ Production รับ (สถานะ: รอ Production ยืนยันรับ / Production รับแล้ว / ตีกลับ) (iii) ใช้คอลัมน์ **Cycle (C0–C3)** แยกรอบวน 10A→6
  (ไม่ออกรหัส Lot ย่อย) — โค้ดหน้าเว็บที่ขึ้นแล้ว (report-rnd.js) ยังนับตามวันที่ส่งจากข้อมูลเก่าที่ไม่มีสถานะ ต้องเปลี่ยนตาม (ii) ตอนนำข้อมูล
  รูปแบบใหม่ขึ้นเว็บ
  — **ข้อมูล R&D ย้ายเข้า Supabase แล้ว (2026-10-07):** ตาราง `rnd_*` (`supabase/migrations/0006_rnd_excel_data.sql`, รันแล้ว) — public read,
  เขียนได้ผ่าน `rnd_sync_apply(jsonb)` (service role) เท่านั้น; โหลดข้อมูลเก่าแล้ว (98 Lot) จาก `BU102/tools/migrate_old_to_list_data.py`
  (แถวมีหมายเหตุ "ข้อมูลเดิม", เลขขั้นที่ไฟล์เก่าไม่ได้บันทึก = ว่าง ไม่เดา; ส่งมอบเก่าถือว่า "Production รับแล้ว" วันที่ส่ง; แผ่น
  "บันทึกการเพิ่มปริมาณ" ไม่ใช้ เพราะมีแค่ 1 Lot ที่มี ≥2 รอบและขัดกับ state) — ตัวอ่าน/ตรวจไฟล์ `supabase/functions/rnd-excel-sync/core.js`
  (หาคอลัมน์ตามชื่อหัวตาราง) + Edge Function `index.ts` + ตั้งเวลา `0007_rnd_sync_schedule.sql` (7:00/18:00 น.) **ยัง deploy ไม่ได้ —
  token ไม่มีสิทธิ์ Edge Functions** — **ผู้ใช้ตัดสินใจ (2026-10-07): ทำหน้าเว็บให้ผู้กรอกข้อมูล LAB กรอกลง Supabase โดยตรง (Supabase =
  ที่เก็บหลัก, Excel = ไฟล์ส่งออก/สำรอง), แยกสิทธิ์ใหม่ "ผู้กรอกข้อมูล LAB" (กรอกได้อย่างเดียว ไม่แก้ผังกระบวนการ/องค์กร)** — การดึง Excel
  ใช้ช่วงเปลี่ยนผ่านเท่านั้น เปิดหน้ากรอกแล้วปิด เพื่อไม่ให้ข้อมูลมา 2 ทาง — **(เดิม) ห้าม push หน้ากรอกข้อมูลของ User (ผู้กรอกข้อมูล LAB)
  และหน้า Admin ขึ้น `pages` จนกว่าผู้ใช้จะสั่ง — ผู้ใช้สั่งขึ้นทั้งคู่แล้ว 2026-10-08 (ผู้ใช้สั่ง 2026-10-08, ผู้ใช้กำลังออกแบบหน้าเหล่านี้เอง — ฉบับร่างของ Claude อยู่ใน
  scratchpad เท่านั้น)** — การ์ด True-to-type ของแท็บ R&D ให้คงขึ้น "ไม่มีข้อมูล" (ไม่ซ่อน, ไม่เปลี่ยนเป็น "พักไว้") — ฟิลด์รายละเอียด
  กล่อง Process BU102 ที่ Claude เคยแนะนำเพิ่ม 1–9 ยังไม่เพิ่ม ผู้ใช้ขอตรวจสอบก่อน (2026-10-08)
  — **ข้อตกลงเรื่องสิทธิ์/หน้ากรอกข้อมูล (ผู้ใช้ตอบ 2026-10-08):** (1) Management **ดูข้อมูล LAB ได้อย่างเดียว** (2) Report/ผังยัง
  **เปิดดูได้โดยไม่ต้องเข้าระบบ** (3) **หน้า Admin จัดการ User/Role/Permission** — Role สร้าง/แก้/ลบเองได้, 1 คนมีหลาย Role ได้,
  Permission เลือกจากรายการที่โค้ดรองรับ (แก้ผังองค์กร/แก้ผังกระบวนการ/กรอกข้อมูล LAB/ดูข้อมูล LAB/จัดการผู้ใช้ — แยกราย BU),
  บังคับที่ RLS, ห้ามถอด "จัดการผู้ใช้" จาก admin คนสุดท้าย — **สร้าง/ลบบัญชีทำใน Supabase Dashboard (ทาง ก)** เพราะ token deploy
  Edge Function ไม่ได้ (403) แล้วค่อยกำหนด Role ในหน้า Admin (4) **หน้ากรอกข้อมูล LAB = แอปแยก ลิงก์ของตัวเอง** (เช่น `/lab/`)
  ไม่ใช่การ์ดบน Portal และไม่ใช่เมนูใน BU102 — บัญชีที่มีแค่สิทธิ์ LAB เข้าระบบที่ Portal แล้วถูกพาไปหน้า LAB อัตโนมัติ (5) **เจ้าหน้าที่ LAB
  เข้าด้วยอีเมลอย่างเดียว ไม่มีรหัสผ่าน** (ผู้ใช้เลือกเองหลังรับทราบความเสี่ยงว่าคนที่ได้ลิงก์+รู้อีเมลเจ้าหน้าที่บันทึกแทนได้ — ไม่ได้เลือก
  แบบล็อกอินเครื่องหรือรหัสทางอีเมล) → อีเมลต้องอยู่ในรายชื่อเจ้าหน้าที่ที่ Admin เพิ่ม/ปิดได้, เขียนผ่าน RPC ที่ตรวจรายชื่อ, เก็บ audit log
  ทุกการบันทึก/แก้ไข (ไม่เขียนทับ) เพื่อไล่ย้อนและคืนค่าได้
  (6) **หน้า Admin = ลิงก์แยกเหมือนกัน** (เช่น `/admin/`, ผู้ใช้ยืนยัน 2026-10-08) ไม่ใช่การ์ดบน Portal/เมนูใน BU ใด — เข้าด้วย
  อีเมล+รหัสผ่านแบบเดิม (ไม่ใช่อีเมลอย่างเดียวแบบ LAB), เฉพาะผู้มีสิทธิ์จัดการผู้ใช้ — คนอื่นเปิดลิงก์เจอ "ไม่มีสิทธิ์เข้าหน้านี้" และ RLS
  กันทั้งอ่าน/เขียน — Admin ที่เข้าระบบแล้วเห็นลิงก์ "จัดการผู้ใช้" ในปุ่มผู้ใช้มุมขวาบน (`#auth-btn`) คนอื่นไม่เห็น
  (7) **หน้า LAB ยืนยันด้วยอีเมลอย่างเดียวสำหรับทุกคน (ผู้ใช้สั่ง 2026-10-08)** — ไม่ใช้ session ล็อกอิน/รหัสผ่านในหน้า LAB เลย:
  อีเมลที่รับ = (ก) อยู่ในรายชื่อเจ้าหน้าที่ LAB ที่เปิดใช้งาน หรือ (ข) เป็นอีเมลของบัญชีที่ Role มีสิทธิ์ "กรอกข้อมูล LAB" ของ BU นั้น
  (เช่น Manager) — บัญชีกลุ่ม (ข) ไม่ต้องเพิ่มอีเมลซ้ำในรายชื่อเจ้าหน้าที่ — RPC บันทึกตรวจทั้ง 2 แหล่งทุกครั้ง, audit log เก็บอีเมลผู้ทำ
  — **หน้า Admin ขึ้นเว็บจริงแล้ว (2026-10-08, ผู้ใช้สั่ง "เอาหน้า Admin ขึ้นเว็บได้เลย") ที่ `/admin/`** — merge `admin-wip` เข้า `pages` + ลิงก์ "จัดการผู้ใช้" (`#admin-link`, คลาส `.view-nav-btn.auth-btn` เดียวกับ `#auth-btn`, `href ../admin/`) สร้างใน `syncAdminLink()` ของ `applyEditorState()` (flow-engine.js) เฉพาะเมื่อ `has_perm('manage_users','*')` = true — ทุก BU ได้เพราะใช้ engine เดียวกัน; หน้า LAB ยังอยู่บน `lab-wip` (ยังไม่ขึ้นเว็บ) — ประวัติเดิม: หน้า Admin สร้างบน branch `admin-wip` (ผู้ใช้สั่งห้าม push หน้า Admin/LAB ขึ้นเว็บจนกว่าจะสั่ง; webhook deploy เฉพาะ `pages` จึงไม่ขึ้นเว็บ) —
  ไฟล์: `admin/index.html` + `admin/admin.js` (เมนูซ้าย ผู้ใช้/Role และสิทธิ์/เจ้าหน้าที่ LAB/ประวัติการแก้ไข, เข้าระบบอีเมล+รหัสผ่าน,
  ไม่มีสิทธิ์ = การ์ด "ไม่มีสิทธิ์เข้าหน้านี้"), CSS `adm-*` ท้าย `style.css`, `supabase/migrations/0008_admin_rbac.sql` (app_roles/
  app_role_perms/app_user_roles/lab_staff/audit_log + `has_perm()`/`my_permissions()`/RPC `admin_*` ทุกตัวตรวจ manage_users และกันไม่ให้
  เหลือ 0 คนที่จัดการผู้ใช้ได้; ตั้งต้น Role Admin/Editor/Management จาก profiles.role เดิม; เพิ่มอย่างเดียว รันซ้ำได้ — ทดสอบกับ local
  Postgres แล้ว) — **0008 และ 0009 รันบน Supabase จริงแล้ว (2026-10-08)** (สำรอง profiles/rnd_lots ไว้ก่อนรัน; Role ตั้งต้น: chadapa.s=Admin, kumpanat.l=Editor, Management ยังไม่มีคน; lab_staff ว่าง) — **บทเรียน: Supabase ให้ execute ฟังก์ชันใหม่กับ anon/authenticated อัตโนมัติ `revoke ... from public` อย่างเดียวไม่พอ** (เจอตอนตรวจด้วย anon key: anon เรียก `admin_log` เขียน audit ปลอมได้) — แก้แล้วด้วย revoke from anon/authenticated ชัดเจนในไฟล์ (บน `lab-wip`) และบน live; ฟังก์ชันใหม่ทุกตัวต่อไปต้องตรวจ `has_function_privilege('anon', ...)` หลังรัน — ตอนเปิดใช้ที่เหลือ: merge `admin-wip`/`lab-wip` เข้า `pages` → เพิ่มลิงก์ "จัดการผู้ใช้"
  ใน `#auth-btn` ของหน้าอื่น → สลับ RLS/RPC เขียนผังองค์กร/กระบวนการจาก `profiles.role` ไปใช้ `has_perm('org_edit'|'process_edit', bu)`
  (**ทำแล้ว 2026-10-08 — ดูหัวข้อ "สิทธิ์แก้ไขผังเป็นราย BU" ด้านล่าง**) — preview (ฐานข้อมูลจำลอง):
  https://claude.ai/artifact/Y13qm89TequKxE8LzRW8wQ
  — **สิทธิ์แก้ไขผังเป็นราย BU แล้ว (2026-10-08, ผู้ใช้สั่ง "สลับเลย") — `profiles.role` ('admin'/'editor') ไม่ใช่ตัวกันสิทธิ์อีกต่อไป:**
  `supabase/migrations/0011_perbu_edit_rls.sql` (รันบน Supabase จริงแล้ว, สำรอง policy เดิมไว้ใน scratchpad `live-0011/`) เปลี่ยน write policy
  ของ `org_levels`/`org_nodes`/`org_meta` เป็น `has_perm('org_edit', bu)` และ `process_roles`/`zones`/`nodes`/`connections`/`meta` เป็น
  `has_perm('process_edit', bu)` (`publish_*` เป็น security invoker จึงโดนบังคับเอง; has_perm เช็ค `is_active` ด้วย — ปิดบัญชีในหน้า Admin
  = แก้ไม่ได้ทันที) — ฝั่งหน้าเว็บ `supabase-client.js` โหลด `my_permissions()` แทน `profiles.role`: `pslCan(perm, bu)`,
  `pslCanEditOrg()`/`pslCanEditProcess()` (bu = `FLOW_CONFIG.bu` ของหน้า), `pslIsEditor()` = อย่างใดอย่างหนึ่ง, `pslIsAdmin()` =
  manage_users, `pslIsSignedIn()` — org-chart.js ใช้ `pslCanEditOrg()`, ส่วนผัง Process/ปุ่มบันทึก-สำรอง-คืนค่าใน flow-engine.js ใช้
  `pslCanEditProcess()` — ปุ่ม `#auth-btn` แสดง "อีเมล · ออกจากระบบ" ตาม **การเข้าระบบ** (ไม่ใช่สิทธิ์ BU นี้) และลิงก์ "จัดการผู้ใช้" ตาม
  `pslIsAdmin()` — เข้าระบบแล้วไม่มีสิทธิ์ BU นี้ = ไม่มีสวิตช์ "แก้ไข" + ข้อความในกล่องล็อกอิน "ยังไม่มีสิทธิ์แก้ไขของ BU นี้" —
  ข้อจำกัดที่รู้: "คืนค่า" (ไฟล์สำรองเดียวครอบ 2 ผัง) ผูกกับ process_edit; คนที่มีแค่ org_edit กดไม่ได้ — ณ วันทำ: chadapa.s มีครบ 4 BU,
  kumpanat.l (Role Editor) มีแค่ BU102 ตามที่ตั้งในหน้า Admin
  — **หน้า LAB ขึ้นเว็บจริงแล้ว (2026-10-08, ผู้ใช้สั่ง "เอาหน้า LAB ขึ้นเว็บได้เลย") ที่ `/lab/`** — fast-forward `lab-wip` เข้า `pages`
  (ทดสอบกับข้อมูลจริงก่อน push: 59 Lot ใน LAB, หน้ารายละเอียด/ชื่อขั้นจากผังสดถูก) — **Portal ผู้กรอกข้อมูล `/entry/` (2026-10-09, ผู้ใช้เสนอ "Portal สำหรับผู้กรอกข้อมูล รวม R&D และ Production" — Claude ตั้งค่าเริ่มต้นเอง ปรับได้):** หน้าแยก `entry/index.html` + `entry/entry.js` ด่านอีเมลเดียวถามทั้ง `lab_check_email` และ `prod_check_email` พร้อมกัน แล้วแสดงการ์ดเฉพาะหน้าที่อีเมลนั้นเข้าได้ (LAB: ป้าย "บันทึกข้อมูลได้"/"ดูอย่างเดียว" ตาม `can_write`; Production) กดแล้วเปิดแท็บใหม่ — จำอีเมลให้หน้าปลายทาง (`psl-lab-email`/`psl-prod-email`) จึงไม่ต้องกรอกซ้ำ; ไม่เขียนข้อมูล ไม่ต้องรัน SQL; CSS `.ent-*` ท้าย style.css (layout เท่านั้น, ป้าย = `.rr-pill`) — **ลิงก์ในหัวหน้าเปลี่ยนจาก `#lab-link` เป็น `#entry-link` "หน้าผู้กรอกข้อมูล"** (→ `../entry/`, `syncEntryLink()` ใน `applyEditorState()` ของ flow-engine.js, คลาส `.view-nav-btn.auth-btn` เดียวกับ `#admin-link`) อยู่ข้างปุ่มผู้ใช้ในหัวหน้าทุก BU — โชว์เฉพาะบัญชีที่ Role มี `lab_entry`/`lab_view`/`prod_entry` ของ BU ใดก็ได้ (`pslCan(perm)` ไม่ระบุ bu), ไม่ได้เข้าระบบ/ไม่มีสิทธิ์ = ไม่มีลิงก์; คลิกเก็บอีเมลบัญชีไว้ใน `psl-entry-email` — (เดิมเป็น `#lab-link` → `../lab/` เฉพาะ LAB); **ทั้ง `#entry-link` และ `#admin-link` เปิดในแท็บใหม่ (`target=_blank rel=noopener`, ผู้ใช้สั่ง 2026-10-09) — ลิงก์อื่นที่เพิ่มต่อไปจาก header ไปหน้าแยก (LAB/Admin/Production) ให้เปิดแท็บใหม่เหมือนกัน;** **บัญชี `lab_view` เข้า `/lab/` ได้แบบดูอย่างเดียว (2026-10-09, ผู้ใช้แจ้งว่า "สิทธิ์ดูหน้ากรอกข้อมูลยังใช้ไม่ได้จริง" — เดิมเห็นลิงก์แต่ด่านอีเมลปฏิเสธเพราะ `lab_check_email` รับเฉพาะ `lab_entry`/รายชื่อเจ้าหน้าที่):** `supabase/migrations/0015_lab_view_access.sql` (รันบน Supabase จริงแล้ว) — `lab_check_email` ตอบ `can_write` (true = lab_entry/เจ้าหน้าที่, false = lab_view อย่างเดียว) + `lab_viewer_name` (internal) — RPC เขียนทุกตัวยังใช้ `lab_resolve_email` เดิม (บัญชี lab_view เขียนไม่ได้แม้เรียก RPC ตรง); lab.js `me.canWrite` ซ่อนปุ่ม "สร้าง Lot ใหม่"/"ปิด Lot"/ปุ่มบนการ์ดตำแหน่ง และขึ้น "ผู้ดู (ดูอย่างเดียว)"; คลิก `#lab-link` เก็บอีเมลบัญชีที่เข้าระบบไว้ใน localStorage `psl-lab-email` ด่านอีเมลจึงผ่านเองไม่ต้องกรอกซ้ำ — **ยังไม่มีลิงก์ไป `/production/`** และ Portal ไม่มีปุ่มผู้ใช้จึงไม่มีลิงก์ — (เดิม 2026-10-08 ผู้ใช้จะติดตั้งแท็บเล็ตเปิด `/lab/`/`/production/` ตรงให้เจ้าหน้าที่ จึงไม่ทำลิงก์) — ประวัติ: **หน้า LAB (ภาพรวม LAB + Modal สร้าง Lot ใหม่) สร้างตามแบบภาพของผู้ใช้แล้ว (2026-10-08) บน branch `lab-wip` (แตกจาก
  `admin-wip`)** — ไฟล์: `lab/index.html` + `lab/lab.js`, CSS `lab-*` ท้าย `style.css` (layout เท่านั้น — การ์ด =
  `.stat-tile.rr-sum-tile`, ตาราง = `.rr-panel`/`.rr-data-table`, ฟอร์ม = `.adm-field`, modal = `.modal-*`), `supabase/migrations/0009_lab_entry.sql`
  (`lab_check_email` ด่านอีเมล + `lab_create_lot` ออกรหัส `[สายพันธุ์]-[แหล่งที่มา]-[B|S]-[DDMMYY]-[ลำดับ]` ลำดับวิ่งต่อตาม สายพันธุ์+แหล่งที่มา,
  กัน race ด้วย advisory lock, เก็บ `backdated`/`created_at`, audit_log actor_kind `lab_email`; ทดสอบ local Postgres แล้ว) — **0009 รันแล้ว** — **ปิดการดึง Excel แล้ว (2026-10-08, ผู้ใช้สั่ง; `supabase/migrations/0010_disable_rnd_excel_sync.sql` รันบน Supabase จริงแล้ว):** `rnd_sync_apply` เปลี่ยนให้ raise ทุกครั้ง + ถอนสิทธิ์ทุก role (รวม service_role), ลบ cron ของ 0007 ถ้ามี (ตรวจแล้วไม่เคยมี/Edge Function ไม่เคย deploy) — ข้อมูลเดิมไม่ถูกแตะ (98 Lot) — `0007`/`functions/rnd-excel-sync` เหลือเป็นของเก่า ห้ามรัน — สถานะ Lot
  คำนวณในเครื่อง: ขั้นปัจจุบัน = `to_step` ของการย้ายขั้นล่าสุด (ไม่มีการย้าย = ขั้นที่ 1), คงเหลือ = ขวดหลังย้ายล่าสุด − ขวดเสีย − ส่งมอบหลังวันนั้น,
  เลยกำหนด = วันในขั้น > `PSL_PROCESS_PLAN.main.steps[ขั้น].days`, "ใน LAB" = ยังไม่ปิด Lot และยังมีขวด — แถวในตารางกดไป `#lot/<id>` (หน้ารายละเอียด
  ชั่วคราว รอแบบจากผู้ใช้ — ทำแล้ว ดูด้านล่าง) — preview: https://claude.ai/artifact/La9TyrqgBppGB7z1Csyymb
  — **หน้ารายละเอียด Lot (`#lot/<id>`) + Modal ย้ายขั้น / บันทึกขวดเสีย / ส่งมอบ ตามภาพผู้ใช้ 4 ภาพ (2026-10-08, บน `lab-wip`):**
  **ขวดของ Lot อยู่ได้หลายขั้นพร้อมกัน** — "ตำแหน่ง" = Cycle + ขั้น นับแบบสมุดบัญชี: ยอดยกมา + ขวดที่ได้จากการย้ายเข้า − ขวดที่นำมาย้ายออก −
  ขวดเสีย − ส่งมอบ (ไม่นับตีกลับ) — `supabase/migrations/0012_lab_lot_actions.sql` (**รันบน Supabase จริงแล้ว 2026-10-08** — สำรอง rnd_* ไว้ใน scratchpad `live-0012/` ก่อนรัน): view `lab_lot_opening` =
  ยอดยกมา (แถวเดิมจาก Excel ที่ไม่มี `created_at` พับเป็นตำแหน่งเดียวด้วยกติกาภาพรวมเดิม; Lot ใหม่ = ขวดเริ่มต้นที่ C0 ขั้นที่ 1), เพิ่มคอลัมน์
  `to_cycle`/`good_size`/`new_size`/`created_at`/`backdated` ใน rnd_moves (+ `created_at`/`backdated` ใน losses/deliveries), RPC
  `lab_move_step` (ย้ายเฉพาะไปขั้นถัดไปในห้อง LAB 1–9; **ขั้นที่ 9 ไม่มี "ย้ายไปขั้นถัดไป"** — ผู้ใช้ยืนยัน: ขั้น 9 ออกเป็นต้นแม่พันธุ์ = ปุ่ม
  "ทำ Sub-Culture" = วนกลับขั้นที่ 6 ของ Cycle ถัดไป (ฟอร์มเดียวกับย้ายขั้น), สูงสุด C3; 10A ของข้อมูลเดิมทำ Sub-Culture ได้แบบเดียวกัน), `lab_record_loss` (หลายสาเหตุ = หลายแถว, รายการสาเหตุเดียวกับ
  แบบกรอก D3), `lab_deliver` (เลข `DL-YYMM-NNN` ตามเดือนวันที่ส่ง, สถานะ "รอ Production ยืนยันรับ") — ทุกตัวตรวจอีเมล/Lot ไม่ปิด/วันที่/ขวดพอ
  (`lab_position_balance`, advisory lock ต่อ Lot) + audit_log — ทดสอบกับ local Postgres + ข้อมูลจริงแล้ว — หน้าเว็บ `lab/lab.js` คำนวณตำแหน่งด้วย
  `ledger()` กติกาเดียวกัน (ภาพรวม LAB ใช้ด้วย: ขั้นตอนปัจจุบัน = ทุกขั้นที่มีขวด, สถานะ = ตำแหน่งที่เลยกำหนดมากสุด) — ชื่อขั้นอ่านสดจากผัง Main Process
  (`stageNamesFrom`, fallback ชุดเดียวกับ report-rnd) — ปุ่มบนการ์ดตำแหน่ง: ย้ายไปขั้นถัดไป (มีขั้นให้ไป), ทำ Sub-Culture (ขั้น 5–9),
  บันทึกขวดเสีย, ส่งมอบ (ขั้น 9 และ 10B ข้อมูลเดิม) — **ปิด Lot (ผู้ใช้กำหนด 2026-10-08):** ขวดทั้ง Lot หมดหลังบันทึกขวดเสีย/ส่งมอบ
  → ระบบปิดเอง (`lab_auto_close`, ผลตามรายการที่ทำให้หมด: ส่งมอบ = "สำเร็จ - ส่งมอบ/ออกนอก LAB ครบ", ขวดเสีย = "ไม่สำเร็จ - ปนเปื้อนทั้งหมด"
  ถ้าครั้งนั้นปนเปื้อน ≥ ครึ่ง ไม่งั้น "ไม่สำเร็จ - ตายทั้งหมด", approver "ระบบ (ปิดอัตโนมัติ)", `rnd_closures.auto` = true) — ยกเลิก Lot ที่ยังมีขวด
  = ปุ่ม "ปิด Lot" → Modal (ฟิลด์ตามแบบกรอก D7: วันที่ปิด, เหตุผล [ไม่ตรงพันธุ์ / ยุติโดยหัวหน้างาน / อื่นๆ ต้องมีหมายเหตุ], ผู้อนุมัติ, หมายเหตุ)
  → `lab_close_lot` เก็บขวดคงเหลือ + ตำแหน่งที่ยังมีขวดใน `last_step` — คอลัมน์ "ย้ายหน่อ (แยกเข้าขั้น)" ถูกลบออกจากตารางเส้นทางแล้ว (ผู้ใช้: ไม่มีการย้ายหน่อ — การย้ายคือเอาทั้งขวดไปเปลี่ยนขวดใหม่เสมอ) — แท็บ Log สร้างจากแถวข้อมูลของ Lot (แถวเดิม = "ข้อมูลเดิม" ไม่มีเวลาบันทึก) — `body.lab-page`
  ยกเลิก max-width/padding ของ body ให้เต็มจอตามภาพ — preview เดิม (Version 2, ฐานข้อมูลจำลอง, อีเมลตัวอย่าง somchai.k@psl.co.th, Lot ตัวอย่าง
  DA69-TH-B-090826-001 อยู่ 5 ตำแหน่ง)
  — **แทนข้อมูล R&D ด้วยไฟล์ Excel ฉบับอัปเดต (2026-10-08, ผู้ใช้ส่ง `Bamboo_tissue_culture_reports1.xlsx`, ข้อมูลถึง 18/09/2026):**
  ทำตอนที่ยังไม่มีแถวที่กรอกผ่านเว็บ (`created_at` ว่างทุกแถว, ไม่มี `prod_batches`) — pipeline: `migrate_old_to_list_data.py` →
  `rnd_sync_local.mjs` → DO block ลบ/ลง `rnd_lots/moves/losses/deliveries/closures` ในทรานแซกชันเดียว (มี guard ยกเลิกถ้ามีแถวจากเว็บ;
  `rnd_sync_apply` ปิดไปแล้วตาม 0010 จึงไม่ได้ใช้) — **SQL ที่ส่งผ่าน Management API ต้องเป็น ASCII ล้วน** (JSON `ensure_ascii`, ข้อความไทยใช้
  `U&'…'`) — ส่งภาษาไทยดิบใน body ใหญ่แล้วตัวอักษรเพี้ยนจน check constraint ล้ม (ทรานแซกชันย้อนกลับเอง ไม่เสียหาย) — ผล: Lot 106 / ย้ายขั้น 203 /
  ขวดเสีย 179 / ส่งมอบ 13 / ปิด 40, ตรวจตรงกับไฟล์ทุกแถว — สำรองตารางก่อนลงไว้ใน scratchpad `live-xl1/` — `lot-actuals.js` (Report) generate
  ใหม่จากไฟล์เดียวกัน — ทั้ง 2 สคริปต์หาแผ่นงานแบบขึ้นต้นด้วยชื่อ (ไฟล์ใหม่เปลี่ยนชื่อเป็น "การเพาะเลี้ยงเริ่มต้น(ขั้นที่1)") — แถวแปลกในไฟล์ที่ลงตามจริง:
  DA69-CN-S-060326-005 16/09 ย้ายเข้าขั้น 4 394→255, DS62-TH-B-050926-047 18/09 state=1
  — **แก้ตามที่ผู้ใช้ทักว่าข้อมูลตกหล่น:** แถวเพาะเลี้ยงเริ่มต้นที่ Preparation ID พิมพ์ผิด (เช่นพิมพ์ "Dendrocalamus asper" แทนรหัส) ทำให้แถว Transfer
  ของ Lot นั้นจับคู่ไม่ได้และหายไปเงียบๆ — ทั้ง 2 สคริปต์มี `prep_id()` สร้างรหัสใหม่จาก Variety ID + วันเริ่ม (DDMMYY) + Lots เมื่อช่องนั้นไม่ใช่รูปแบบรหัส
  (ตอนนี้มีแค่ DA69-CN-S-090426-006, ได้ย้ายขั้นคืนมา 6 แถว) — **ยังไม่ได้ทำ (รอผู้ใช้ตัดสิน):** (1) 14 Lot ที่แผ่น "First generation" ของไฟล์ v2
  ระบุ "All Died" แต่ไม่มีแถว Transfer "ตายหมด" (เช่น DG69-CN-S-140126-001 ไม่มีแถว Transfer/Rooting เลย) ยังขึ้นเป็น Lot มีชีวิตเลยกำหนดในหน้า LAB —
  ไฟล์ใหม่ลบแผ่น First generation ทิ้ง คอลัมน์ Status ของแผ่นเพาะเลี้ยงเริ่มต้นจึงเป็น #REF! ทั้งหมด (2) 3 Lot มีแถว "ล่าสุด" 2 แถว (ขวดอยู่ 2 ตำแหน่ง)
  แต่ view `lab_lot_opening` เก็บแค่แถวล่าสุดแถวเดียว ขวดของอีกตำแหน่งจึงหายจากยอด (DA69-CN-S-060326-005, DY69-CN-S-140126-001, DA69-CN-S-090426-006)
  — **กติกา "ไม่ย้ายขั้นหลังครบกำหนดขั้นที่ 1 = ตายหมด" (ผู้ใช้อนุมัติ 2026-10-08):** Lot ที่ไม่มีแถว Transfer/Rooting เลยและอายุ (นับถึงวันที่
  ล่าสุดในไฟล์) เกิน 45 วัน (ขั้นที่ 1 ตามผัง) ถูกปิดเป็น "ไม่สำเร็จ - ตายทั้งหมด" + ขวดที่เหลือเป็นขวดตาย ใช้วันครบกำหนดเป็นวันที่ — ทั้ง
  `migrate_old_to_list_data.py` และ `gen_lot_actuals.py` (`STEP1_DAYS`, `KNOWN_DEAD` = DG69-CN-S-040826-010 ที่ครบ 45 วันพอดีแต่ไฟล์เก่าระบุ All Died)
  — ตรวจกับแผ่น First generation ของไฟล์ v2 แล้วตรงกัน 13/14 (อีก 1 สถานะ Initiation แต่นับขวดได้ 0) — ผล: ปิด 54 Lot, เหลือใน LAB 52 Lot
  (สำรองก่อนลงใน scratchpad `live-xl1c/`)
  — **เริ่มนับใหม่ (2026-10-09, ผู้ใช้สั่ง "ตัดล็อตที่ไม่มีเหลืออยู่แล้วออก เริ่มนับหนึ่งใหม่จากปัจจุบัน" + เลือก: ล้างประวัติเหลือแค่ยอดปัจจุบัน /
  ลบใบส่งมอบเดิม 13 ใบ / Report ไม่ต้องรีเซ็ต คงตาม Excel):** ลบ Lot ที่ปิดแล้ว (54) และประวัติเดิมทั้งหมด (ย้ายขั้น/ขวดเสีย/ส่งมอบ/ปิด Lot) —
  เหลือ 52 Lot ที่ยังมีขวด, ยอดยกมา 1 แถวต่อตำแหน่งใน `rnd_moves` (`created_at` null, `from_step` null, recorder "ข้อมูลเดิม", note ขึ้นต้น
  "ยอดยกมา", `moved_on` = วันที่ของแถวเก่าสุดในตำแหน่งนั้น) รวม 58 ตำแหน่ง 4,275 ขวด — **ยอดมาจากแถว "ล่าสุด" ของ Transfer + แถว Rooting ที่ยังไม่ส่งมอบ
  ครบ (= `pos` ของ lot-actuals.js, ใช้คอลัมน์ Survival)** ไม่ใช่ view เดิม (3,297 ขวด) ซึ่งเก็บได้ตำแหน่งเดียวต่อ Lot และไม่หักขวดเสียวันเดียวกับวันย้าย
  (เช่น BS69-CN-S-100126-000 มีขั้นที่ 5 544 ขวด + 10B 161 ขวด แต่ view เดิมเห็นแค่ 10B 55) — ตำแหน่งขั้นเดียวกันรวมเป็นแถวเดียว;
  DS62-TH-B-140326-013 ไม่รู้ขั้น (20 ขวด) คงไว้ — `supabase/migrations/0014_lab_opening_positions.sql` (รันแล้ว) เปลี่ยน view `lab_lot_opening` เป็น
  1 แถวต่อ (Lot, Cycle, ขั้น) ของแถวเดิม (**ใช้ได้เฉพาะเมื่อแถวเดิมเป็นยอดยกมา — ห้ามนำเข้า Excel แบบ chain อีก**) และ lab.js อ่านยอดยกมาทุกแถว + Log
  แสดงรายการ "ยอดยกมา" — หน้า Production เหลือ 0 รายการ, อัตราของเสียหน้า LAB เริ่ม 0% — lot-actuals.js/Report ไม่ได้แตะ — สำรองก่อนรันใน scratchpad
  `live-reset/` (ไฟล์ข้อมูลก่อนล้างส่งให้ผู้ใช้แล้ว: BU102_RnD_List_Data_2026-10-08.xlsx + BU102_RnD_data_2026-10-08.zip)
  — **ตารางทะเบียนกล้าไผ่หน้า LAB (2026-10-09, ผู้ใช้สั่ง 5 ข้อ):** ตัวกรองสายพันธุ์/ขั้น เลือกได้หลายค่า (component กลางใหม่ **`.psl-multi`** ใน style.css —
  ปุ่ม = `.dept-focus-select.psl-select`, panel ติ๊กเลือก `position:fixed` กัน `.rr-panel{overflow:hidden}` ตัด, ปุ่ม "ล้างที่เลือก"; สร้างด้วย `multiSelect()` ใน lab.js
  — ใช้ที่อื่นต่อได้), เพิ่ม dropdown "ปีที่เริ่ม"/"เดือนที่เริ่ม" (แยกกัน เดือนเดียวข้ามปีได้, ค.ศ.), หัวตาราง รหัส Lot/จำนวนขวดที่เหลือ/วันที่เริ่ม กดเรียงได้
  (ค่าตั้งต้น = วันที่เริ่มใหม่→เก่า, `aria-sort`) — `.lab-filters` = กริด 4 คอลัมน์ (ค้นหา/สายพันธุ์/ขั้น/สถานะ) และ dropdown "เดือน: …"/"ปี: …" (ไอคอนปฏิทิน `.lab-date-pick`, ปุ่ม = `.psl-select` เดิม) อยู่ขวาหัวตาราง ตามภาพผู้ใช้ 2026-10-09 (เปลี่ยนแค่ดีไซน์ ตรรกะกรองเดิม) — **อัตราของเสียการ์ดที่ 4 (ผู้ใช้สั่ง 2026-10-09) = ขวดเสียทุกสาเหตุ ÷ ขวดที่ผ่านมือทั้งหมด
  เฉพาะ Lot ที่ยังมีขวดเหลือ (`inLab`, ไม่รวมตายหมด/ส่งมอบหมด)** — ขวดที่ผ่านมือ = ผลรวม `inQty` ของทุกตำแหน่ง (ยอดยกมา + ขวดที่เข้าจากการย้ายขั้นผ่านเว็บ),
  คำนวณจาก `ledger()` ไม่ใช่ `start_bottles` — Description บนการ์ดแยก "เสียจากปนเปื้อน N ขวด · เสียจากสาเหตุอื่น N ขวด" (`contam`/`other` ต่อตำแหน่ง) —
  ณ วันเริ่มนับใหม่เป็น 0% เพราะยังไม่มีขวดเสียที่บันทึกผ่านเว็บ — การ์ดจำนวน Lot และ Lot เลยกำหนดใช้คำอธิบาย "Lot ที่อยู่ในห้อง LAB ไม่รวมส่งมอบและตายหมด"
  — **หน้า Production (`/production/`) ตรวจรับการส่งมอบจาก R&D เข้าเป็น Batch — ขึ้นเว็บจริงแล้ว 2026-10-08 (ผู้ใช้สั่ง "ใช้ขึ้นเว็บได้เลย";
  0013 รันบน Supabase จริงแล้ว, สำรอง rnd_deliveries/lab_staff/rnd_closures/app_role_perms ไว้ใน scratchpad `live-0013/`) — ปุ่ม "รับเข้าเป็น Batch"
  อยู่ที่หัวตารางรายการรอรับ (ผู้ใช้สั่งย้ายจากหัวหน้า) เป็นสีเทากดไม่ได้จนกว่าจะติ๊กเลือก — สไตล์ปุ่ม disabled `.btn:disabled` เพิ่มเป็นของกลางทุกหน้า
  (เดิมไม่มี ปุ่ม disabled หน้าตาเหมือนปุ่มปกติ)** — ผู้ใช้เลือก: (1) ลิงก์แยก `/production/` ดีไซน์/component เดียวกับ `/lab/` เข้าด้วยอีเมลอย่างเดียว (2) ติ๊กเลือก
  ใบส่งมอบที่ "รอ Production ยืนยันรับ" ได้หลายใบ (ข้าม Lot ได้) แล้วรับเข้าเป็น Batch เดียว — Batch จำว่ามาจากใบ/Lot ไหน (3) ใส่จำนวนรับจริงต่อใบ
  (≤ ที่ส่ง) ส่วนต่าง = ของเสียตอนรับ ไม่คืน R&D / ตีกลับทั้งใบพร้อมเหตุผล → ขวดกลับไปตำแหน่งเดิมของ Lot เอง (ledger 0012 ไม่นับใบ 'ตีกลับ'),
  Lot ที่ระบบปิดอัตโนมัติไปแล้ว (`rnd_closures.auto`) ถูกเปิดกลับ, Lot ที่ปิดด้วยมือยังปิด — `supabase/migrations/0013_production_receive.sql`:
  สิทธิ์ใหม่ `prod_entry` ("กรอกข้อมูล Production", BU102 เท่านั้นใน matrix), `lab_staff.teams text[]` ('lab'/'prod', 1 คนติ๊กได้ทั้งสองทีม —
  `lab_resolve_email` เช็ค 'lab' ด้วยแล้ว), `prod_resolve_email` (internal), `admin_save_lab_staff` เพิ่ม `p_teams` (default null = คงเดิม/ใหม่ = lab),
  audit category ใหม่ `'production'`, ตาราง `prod_batches` (`PB-YYMM-NNN` ตามเดือนวันที่รับ, public read), `rnd_deliveries` + `batch_id`/`reviewed_at`/
  `reject_reason`, RPC `prod_check_email`/`prod_receive(email, bu, received_on, items[{delivery_no, lot_id, received}], note)`/
  `prod_reject(email, bu, delivery_no, lot, on, reason)` (lock `rnd_delivery_review`) — ทดสอบ local Postgres แล้ว (สิทธิ์ anon ตรวจแล้ว) — หน้าเว็บ
  `production/index.html` + `production.js` (+ CSS `pd-*` layout เท่านั้น): การ์ด 4 ใบ (รอตรวจรับ/รับเข้าเดือนนี้/Batch ทั้งหมด/เสียระหว่างรับ),
  ตารางใบรอรับ (checkbox + ปุ่ม "ตีกลับ"), แท็บ "ตาราง Batch กล้าไผ่" / "ใบที่ตีกลับ", หน้ารายละเอียด `#batch/<id>` — ใบส่งมอบเดิม 13 ใบ (รับแล้วแต่ไม่มี Batch)
  แสดงเป็นแถว "ข้อมูลเดิม" ไม่สร้าง Batch ย้อนหลัง — หน้า Admin: เมนู "เจ้าหน้าที่ LAB / Production" มีคอลัมน์/ตัวกรอง/ช่องติ๊ก "ทีม", ประวัติมีประเภท
  "ข้อมูล Production" (admin.js อ่าน `lab_staff.teams` → ต้องรัน 0013 ก่อน merge ขึ้น `pages`) — Log ของ Lot ในหน้า LAB แสดง Batch/รับจริง/เหตุผลตีกลับ
  — preview (ฐานข้อมูลจำลอง, อีเมล prod@psl.co.th): https://claude.ai/artifact/GNqVmLhLFUvtLwka9xiYNK
  — **ปรับ 2026-10-08:** แท็บ "ตาราง Batch กล้าไผ่ (N)" / "ใบที่ตีกลับ (N)" ใช้รูปแบบเดียวกับ "เส้นทางตามขั้นตอน / Log การบันทึก" ของหน้ารายละเอียด
  Lot (ผู้ใช้แนบภาพ — รอบแรกเข้าใจผิดไปทำแบบ "ตารางทะเบียนกล้าไผ่" ที่มีหัวกล่อง): `.mini-tab-row.rr-data-tabs` → ตัวกรองนอกกล่อง
  `.lab-route-filters.pd-route-filters` (3 ช่อง) → `.rr-panel.lab-route` + `rev-table lab-route-table` หัวเข้ม (`#pd-batches-body`/`#pd-reject-body`,
  render ใน JS) — N นับรวมแถวข้อมูลเดิม — การ์ด "Batch ทั้งหมด" เปลี่ยนเป็น "รับเข้าทั้งหมด" (ขวดรับจริงรวมข้อมูลเดิม), "รับเข้าเดือนนี้" ที่เป็น 0
  บอกวันที่รับล่าสุด, "เสียระหว่างรับ" นับรวมข้อมูลเดิม
- **Report BU102 ▸ Operation ▸ แท็บ R&D แบบใหม่ขึ้นเว็บจริงแล้ว (2026-10-06):** แท็บ "ภาพรวม" (Progress) ถูกลบจาก Operation (เหลือ R&D |
  Production, R&D เป็นค่าเริ่มต้น) — Production ยังเป็นแบบเดิม (รอแบบ) — **โค้ด:** `BU102/report-rnd.js` (โหลดหลัง org-chart.js) render ทั้งแท็บ
  R&D: การ์ด 5 ใบ (Contamination/Multiplication/True-to-type/Rooting/ส่งมอบ), แท็บ ข้อมูลตามขั้นตอน/ตามสายพันธุ์ (ขั้น 1–9, 10A, 10B; ชื่อขั้นจาก
  `window.pslMainStages()` ตัด "Production:" ออก + cache ใน localStorage `psl-bu102-rnd-stage-names` ให้แท็บใหม่ใช้), หน้า "ดูข้อมูล Contamination"/
  "ดูข้อมูลส่งมอบ" ในแท็บเดิม (route ด้วย `location.hash` `#rnd/contamination`, `#rnd/delivery`), modal "KPI & เป้าหมาย" 7 แถว (`#kpi-table-modal-rnd`)
  — **`BU102/lot-detail.html`** = หน้ารายละเอียดสายพันธุ์/ขั้นตอนที่เปิดในแท็บใหม่ (`?variety=<sci|th>` หรือ `?stage=<key>&v=`) ใช้ helper
  `window.PSL_RND` จาก report-rnd.js — render() ใน flow-engine.js เรียก `window.pslRenderRndReport` (ชื่อขั้นตามผังสด) — โค้ด R&D เดิม
  (`#rnd-compare`, กราฟ Contamination/Multiplication, Stage Information ฝั่ง R&D, `deliveryStats`, `secondaryTypeChip`) ถูกลบแล้ว; CSS อยู่ท้าย
  style.css (คลาส `rr-*`) — **ข้อมูลจริง:** `lot-actuals.js` (generator เพิ่ม `dv` = การส่งมอบรายครั้ง [วันที่, ขวด, rd|prod]); True-to-type/Rooting/
  สถานะการส่งมอบ/ประวัติขั้นที่ผ่านมาแล้ว/อัตราปนเปื้อนรายขั้น 2–9 **ไม่มีในข้อมูล → แสดง "ไม่มีข้อมูล"/"—"** (ขั้นที่ 1 = ขวดปนเปื้อน ÷ ขวดเริ่มเพาะ)
  — ข้อมูลจริงล่าสุด 12/09/2026 ทำให้การ์ดส่งมอบเดือนปัจจุบันเป็น 0 จนกว่าจะอัปเดต Excel แล้วรัน generator ใหม่ — มี Lot ที่ขวดเสียมากกว่าขวดผ่านมือ
  (เช่น DG69-CN-S-060426-008 = 31/30 → 103.3%) เป็นข้อมูลต้นทาง ไม่ใช่บั๊ก
- **แท็บ R&D ของ Report ตรงกับเลน R&D ในผังกระบวนการ (2026-10-07, ผู้ใช้ยืนยัน 3 ข้อ):** ผังตอนนี้เลน R&D = ขั้น 1–9 → ตัดสินใจส่งมอบ
  (Production 90% / เก็บไว้ 10%) → ขั้นที่ 10 คัดแม่พันธุ์ (วนกลับขั้นที่ 6); เร่งราก 10B และขั้นนอก LAB เป็นเลน Production — `report-rnd.js`:
  `STEP_KEYS` = 1–9 + `'10A'` (คีย์ข้อมูลยังเป็น 10A แต่แสดงเป็น "10" ผ่าน `stepLabel()` ทั้งตารางขั้นตอนและ `lot-detail.html`), ลบการ์ด Rooting
  (การ์ด IN-LAB เหลือ 4 ใบ — เดิมจัด 2×2 ด้วย `.kpi-dash-grid.is-two` แต่ 2026-10-09 ผู้ใช้แนบภาพให้วางเป็น 3 คอลัมน์ ใบที่ 4 ขึ้นแถวสองชิดซ้าย จึงเอา `is-two` ออกจาก `#rr-cards` — ≤900px เหลือ 2 คอลัมน์, ≤600px 1 คอลัมน์), modal "KPI & เป้าหมาย" เหลือ 4 แถว (Contamination/Multiplication/
  True-to-type "ก่อนส่งมอบและคัดแม่พันธุ์"/ส่งมอบ "หลังขั้นที่ 9 · ส่ง 90% เก็บไว้ 10%") — Rooting/Acclimatization/Hardening อยู่แท็บ Production
  (มีอยู่แล้วในแบบเดิม) — Lot ข้อมูลเก่าที่อยู่ขั้น 10B แท็ก rd (7 Lot) จึงไม่แสดงในแท็บ R&D แล้ว
- **ตาราง "รายละเอียดส่งมอบตามสายพันธุ์" (`#rr-deliv-lots`, หน้า `#rnd/delivery` ของ Report R&D) เพิ่มตัวกรองเดือน/ปี + เรียงลำดับ (2026-10-09, ผู้ใช้สั่ง 2 ข้อ):**
  (1) dropdown "เดือน: …"/"ปี: …" (ไอคอนปฏิทิน) อยู่ขวาหัวแผงเหมือนตารางทะเบียนหน้า LAB — reuse `.lab-head-title`/`.lab-date-picks`/`.lab-date-pick` + `.psl-select`
  (`datePick()` ใน `BU102/report-rnd.js`), กรองตามวันที่ส่งมอบ (`df.m`/`df.y`, ปีมาจากข้อมูลที่มี, ปี ค.ศ.), ทำงานร่วมกับตัวกรองสายพันธุ์/ประเภท/Lot เดิม
  (2) หัวคอลัมน์ "วันที่ส่งมอบ" และ "จำนวนส่งมอบ (ขวด)" กดเรียงได้ (`sortHead(..., 'data-dsort')`, `aria-sort`, `df.sort`/`df.dir`; ค่าตั้งต้น = วันที่ใหม่→เก่า, คลิกซ้ำสลับทิศ,
  ค่าเท่ากันเรียงตามวันที่) — ตารางปนเปื้อนใช้ `data-sort` + state `cf` ชุดเดิม ไม่ปนกัน — ตัวกรอง/การเรียงรีเซ็ตทุกครั้งที่เข้าหน้า (`route()`)
- **ตาราง "ข้อมูล Contamination แยกตามสายพันธุ์" (`#rr-contam-lots`, หน้า `#rnd/contamination`) เพิ่มคอลัมน์ "ขั้นตอนปัจจุบัน" (2026-10-09, ผู้ใช้สั่ง "ใส่ด้วยว่าแต่ละล็อตอยู่ที่ขั้นตอนไหน"):** `curStepHtml(l, byKey)` ใน `BU102/report-rnd.js` อ่าน `pos` ของ `lot-actuals.js` (ยังไม่เชื่อม Supabase ตามข้อตกลง) — แสดง "ขั้นที่ N" + ชื่อขั้นจากผังสดทุกขั้นที่ขวดยังอยู่ในห้อง LAB (R&D; หลายขั้นเรียงตามลำดับ), ไม่มีขวดใน LAB → "ส่งต่อ Production แล้ว" (มีตำแหน่ง Production) / "ตายหมดแล้ว" (`x:'dead'`) / "ไม่ทราบขั้นตอน" (`x:'unknown'`) / "ไม่มีข้อมูล"; ตำแหน่งที่ส่งมอบครบแล้วไม่นับ — คอลัมน์อยู่หลัง Lot ก่อนอัตราปนเปื้อน ไม่เรียงได้ (ผู้ใช้ไม่ได้ขอ) — **ตัวกรอง "เลือกขั้นตอน" (`#rr-cf-s`, `cf.s`, ช่องที่ 4 ของ `.rr-panel-filters` ต่อจากสายพันธุ์/ประเภท/Lot, component `select()` เดียวกัน — ผู้ใช้สั่ง 2026-10-09 "ใส่ Filter ขั้นตอนด้วย"):** เลือกได้ค่าเดียว ตัวเลือกมาจากขั้นที่มี Lot อยู่จริงในชุดที่กรองสายพันธุ์/ประเภท/Lot แล้ว ("ขั้นที่ N · ชื่อขั้น" ตามผังสด) + "ส่งต่อ Production แล้ว"/"ตายหมดแล้ว"/"ไม่ทราบขั้นตอน"/"ไม่มีข้อมูล" เมื่อมี (`curKeys(l)` คีย์เดียวกับที่ `curStepHtml` แสดง; Lot ที่มีขวดหลายขั้นขึ้นในทุกขั้นนั้น) — เปลี่ยนสายพันธุ์รีเซ็ตขั้นเป็นทั้งหมด, ถ้าค่าที่เลือกไม่มีในชุดใหม่ (เช่นเปลี่ยนประเภท) ตกกลับเป็นทั้งหมดเอง — ใช้เฉพาะตารางปนเปื้อน (`lotFilter()` ที่ตารางส่งมอบใช้ร่วมไม่ถูกแตะ)
- **ปิด Report ▸ Production ไว้ก่อน (2026-10-12, ผู้ใช้สั่ง "ปิดข้อมูล Report Production ไว้ ให้ขึ้นว่า รอข้อมูล"):** `#repsubtab-production` ใน `BU102/views/report-view.html` โชว์แค่ `#prod-report-waiting` (`.rr-panel` + `.rr-empty` ไอคอนเดียวกับ `emptyState()` ของ report-rnd.js, หัว "รอข้อมูล") — เนื้อหาเดิมทั้งหมด (ปุ่มดูตาราง KPI, Production IN-LAB/OUT-LAB, Modal ตาราง KPI, Stage Information) ย้ายเข้า `#prod-report-legacy` ที่ `hidden` ไว้เฉยๆ ไม่ลบ เพื่อให้ flow-engine.js ยังวาดลง host เดิม (`#production-compare` ฯลฯ) ได้โดยไม่ error — เปิดกลับ = ลบ `#prod-report-waiting` และเอา `hidden` ออกจาก `#prod-report-legacy` (หรือออกแบบใหม่ตอนผู้ใช้สั่งเชื่อมข้อมูล Production)
- **Operation Report แยกเป็นหน้า "Management Report" (`BU102/management-report.html`, 2026-10-14, ผู้ใช้สั่ง + เลือก: ปุ่มอยู่เมนูซ้ายของ BU102 /
  ชื่อ "Management Report" ใช้กับหน้าใหม่ หน้าเดิมยังชื่อ Report):** เมนูซ้าย BU102 มีลิงก์ `<a class="app-nav-item is-link" target=_blank>`
  "Management Report" (ไอคอนเปิดแท็บใหม่, `.is-link` = layout เท่านั้น) ต่อจาก "Report" — หน้าใหม่ = หัว `.org-page-head` "Management Report: 102
  Micropropagation Plantlet" + แท็บ R&D / Production (markup ย้ายมาจาก `#reportdim-deptreport` ทั้งก้อน id เดิมทุกตัว) — **หน้า Report เดิมเหลือแค่มิติภาพรวม:**
  dropdown `#report-dim-select` และ `#reportdim-deptreport` ถูกลบ (`showReportDim` เหลือเป็น no-op), `report-rnd.js` ไม่ถูกโหลดใน `BU102/index.html` แล้ว —
  หน้าใหม่ไม่โหลด flow-engine.js: ประกาศ `showReportTab`/`pslOpenKpiTableModal`/`pslCloseKpiTableModal` (+ Esc/คลิกฉากหลัง) เองใน inline script, โหลด
  supabase-js + `flow-data.js` + `supabase-client.js` แล้วอ่าน `process_roles/zones/nodes` นับเลขขั้นแบบเดียวกับ `stageNamesFrom` ของ lab.js → ตั้ง
  `window.pslMainStages` แล้วเรียก `pslRenderRndReport()` (ชื่อขั้นสด + cache ให้ lot-detail.html ตามเดิม; โหลดไม่ได้ = ใช้ชื่อที่จำไว้/ชื่อตั้งต้น) —
  `body.rr-lp.rr-mgmt` (`--app-header-h:0px` ให้ปุ่ม KPI sticky ชิดขอบบน) — แท็บ Production = "รอข้อมูล" อย่างเดียว (markup แบบเดิม `#prod-report-legacy`
  ไม่ได้ย้ายมา — อยู่ใน git history ของ `views/report-view.html`; โค้ดใน flow-engine.js ที่วาดลง `#production-compare` ไม่ทำงานเพราะหา host ไม่เจอ) —
  route `#rnd/contamination`/`#rnd/delivery` ใช้ในหน้าใหม่ (ลิงก์ hash เก่าบน BU102/index.html ใช้ไม่ได้แล้ว)
- **เมนู Planning / Report อยู่ในหน้า BU เดียวกัน (2026-11-11, ผู้ใช้สั่ง "ดึงกลับมาเป็นหน้าเดียวกับหน้าหลัก ไม่ต้องเป็นลิงก์ใหม่ + เมนูใน Planning ย่อยออกมาเป็นเมนูหลัก + เมนูย่อยของรายงานรวมกับของ Planning" + ตอบ: ดูในหน้าหลักได้เลยแต่รีโหลดแล้วต้องอยู่เมนูเดิม / รวม "เจ้าหน้าที่" เป็นเมนูเดียว / ใช้กับทุก BU เมนูเหมือนกัน ข้อมูลว่างใน BU อื่น):**
  เมนูซ้ายของ BU101–104 เป็น 3 กลุ่ม (`.app-nav-label` + `.is-group` สำหรับกลุ่มที่ 2+): **Navigation** = ผังองค์กรระดับธุรกิจ / ผังกระบวนการ / กลุ่มการผลิต (เฉพาะ BU102) / เจ้าหน้าที่ (`staff`),
  **Planning** = แผน Batch (`plan`, มีป้ายจำนวนปัญหา `#navCnt`) / ภาระงาน (`load`) / Master Data (`master`), **Report** = Dashboard (`dashboard`) / งานทั้งหมด (`tasks`) / สารเคมี (`chemicals`) —
  ปุ่มทุกอันเป็น `.app-nav-item[data-view]` เรียก `showView('<token>', true)` — **ไม่มีลิงก์เปิดแท็บใหม่ไป planning.html / management-report.html แล้ว**; **เมนู "เจ้าหน้าที่" เมนูเดียว** = หน้าเจ้าหน้าที่ของ Planning
  (บัญชีเข้าระบบจริง `plan_*`) — หน้าเจ้าหน้าที่/สารเคมีของ Management Report (ไม่มีข้อมูลอยู่แล้ว) ไม่มีเมนูของตัวเองแล้ว (โค้ด `renderStaff`/`staff-<id>` ยังอยู่ใน mgmt-report.js แต่ไม่มีทางเข้าจากเมนู)
  — **⚠️ เมนูกลุ่ม Report ซ่อนไว้ก่อน (ผู้ใช้สั่ง 2026-11-11 "ส่วน Report ให้ Hide ไว้ก่อน"):** ปุ่ม Dashboard/งานทั้งหมด/สารเคมี ถูกคอมเมนต์ออกจาก `index.html` ทั้ง 4 BU (บล็อกเดิมเก็บไว้ในคอมเมนต์) และ `PSL_HIDDEN_VIEWS` ใน flow-engine.js ทำให้ token เหล่านั้นเปิดไม่ได้ (รวมลิงก์ `#dashboard`/redirect เก่า) — เปิดกลับ = เอาคอมเมนต์ออก + ลบ token ออกจาก `PSL_HIDDEN_VIEWS`; ไฟล์ `mgmt-report.js`/`views/mgmt-view.html` ยังโหลดอยู่ตามเดิม
  — **กลไก (flow-engine.js `showView(view, fromNav, fromHash)`):** token → container ผ่าน `VIEW_HOST` (`plan/load/master/staff` → `#planning-view`, `dashboard/tasks/chemicals/lots/survival/delivery/schedule/kpi` → `#mgmt-view`,
  ที่เหลือ = `#<token>-view` ตรงตัว), `VIEW_NAV` ทำให้หน้ารายละเอียด Report (`lots/survival/delivery/schedule/kpi`) ไฮไลต์เมนู Dashboard — container ที่ใช้ร่วมกันวาดโดย engine ผ่าน
  **`window.pslPlanning.show(token)`** (planning.js) / **`window.pslMgmt.show(token, fresh)`** (mgmt-report.js; `fresh` = กดจากเมนูซ้าย → ล้างตัวกรอง) — engine ทั้งสองไม่แตะ `location.hash`/เมนู/hamburger เองแล้ว
  (ปุ่มภายใน engine เรียก `showView(token)` เช่น `go('staff')`, `data-go`, `data-stage`) — **hash เป็นตัวจำเมนู:** `showView` เขียน `#token` ด้วย `history.replaceState` (ไม่เพิ่มประวัติ), `window.pslRestoreView()`
  (เรียกจาก `<script>` ท้าย `index.html` หลังโหลด engine ครบ) เปิดเมนูตาม hash ตอนโหลด/รีโหลด/เปิดลิงก์ตรง, `hashchange` listener เปิดเมนูเมื่อกด `<a href="#lots">` ในหน้า Report — ไม่มี hash = เมนูแรก (ผังองค์กร) เหมือนเดิม
  — **กันเมนูแรกวาบตอนรีเฟรช (2026-11-11):** `<script>` ท้ายบล็อก `pslLoadView(...)` ใน `index.html` ทุก BU สลับ `hidden`/เมนูที่ใช้งานตาม `#token` ทันทีที่ view เขียนลง DOM (ก่อน engine โหลด) — `pslRestoreView()` ท้ายหน้ายังทำต่อ; token ใหม่ที่จะให้จำต้องเพิ่มใน map `H`/เงื่อนไขของสคริปต์นี้ด้วย
  — `flow-engine.js` `render()` เรียก `pslRenderMgmt()` ต่อท้าย (ชื่อขั้นของ Report มาจาก `pslMainStages()` ของผังสด — หน้า `management-report.html` เดิมต้องสร้างเองด้วย inline script, ตอนนี้ไม่ต้องแล้ว)
  — **BU101/103/104:** ไม่โหลด planning/mgmt engine — `views/planning-view.html`/`views/mgmt-view.html` เป็นการ์ด "ยังไม่มีข้อมูล" (`.rr-empty`) ที่ `showView` เติมชื่อเมนูลง `[data-pending-title]` —
  BU ไหนจะเริ่มใช้ Planning/Report จริง ให้โหลด engine ตามแบบ BU102 (script 3 ตัวท้าย `index.html` + `planning.css` ใน `<head>`) และแทน view ด้วยตัวจริง (engine อ่าน `FLOW_CONFIG.bu` อยู่แล้ว)
  — **CSS:** token `--pl-*` อยู่ที่ `#planning-view` (ครอบ `#pl-modal` ด้วย — modal อยู่ในไฟล์ view), token `--mg-*` อยู่ที่ `#mgmt-view` (modal `#mg-kpi-modal` อยู่ในไฟล์ view); กฎ `.pl-page`/`.mg-page` ที่ผูกกับ body ถูกลบ;
  ป้ายจำนวน `.app-sidebar .app-nav-item .cnt` ใช้สีแบบ literal (ไม่พึ่ง token ของ planning) — **หน้าเก่า `BU102/planning.html` และ `management-report.html` เป็นไฟล์ redirect** ไปเมนูเดิมในหน้าหลัก (รองรับบุ๊กมาร์ก/ลิงก์เก่า)
  — **ความเป็นเจ้าของ (ผู้ใช้สั่ง "แยกทุกเมนูเป็น Session ย่อย"):** แต่ละเมนูมีไฟล์ของตัวเอง — Planning เป็นเจ้าของ `planning*.js/css` + `views/planning-view.html`, Report เป็นเจ้าของ `mgmt-report.js`/`report-rnd.js`/`lot-*` + `views/mgmt-view.html`,
  เว็บหลักเป็นเจ้าของโครงเมนูซ้าย/`showView`/`pslRestoreView`/placeholder ของ BU อื่น — **Session Planning/Report ต้อง `git pull --no-rebase origin main` ก่อนแก้ (ไฟล์เปลี่ยนที่ที่โหลดแล้ว)**; การเพิ่ม/ลบเมนูใหม่ต้องแก้ปุ่มใน `index.html` ทั้ง 4 BU ให้ตรงกัน
- **โหลดหน้า BU102 เร็วขึ้น (2026-11-12, ผู้ใช้สั่ง):** (1) เมนู Report ซ่อนอยู่ → `BU102/index.html` ไม่โหลด `views/mgmt-view.html` + `mgmt-report.js` (คอมเมนต์ไว้ 2 จุด — เปิดเมนู Report กลับต้องเอาคอมเมนต์ออกทั้งสองจุดนี้ + ลบ token ออกจาก `PSL_HIDDEN_VIEWS` + เอาคอมเมนต์ปุ่มเมนูออก)
  (2) Planning engine (`planning.css` + `planning-engine.js` + `planning.js`) โหลดแบบ lazy ผ่าน `window.pslLoadPlanning(cb)` (inline script ใน `BU102/index.html`): `showView()` เรียกเมื่อเปิดเมนู plan/load/master/staff (รวมรีเฟรชค้างเมนูเหล่านี้) และบัญชีที่เข้าระบบแล้วโหลดเบื้องหลังหลัง `load` (idle) เพื่อให้ป้าย `#navCnt` ขึ้น — ไม่เข้าระบบ = ไม่ดาวน์โหลดเลยจนกว่าจะเปิดเมนู — ผลวัด BU102: 976 KB/21 requests → 782 KB/16 requests ตอนเปิดหน้า — Cache-busting `?v=Date.now()` ยังคงเดิม
- **[ตำแหน่ง/ลิงก์/เมนูย่อยในหัวข้อนี้ถูกแทนที่ด้วยหัวข้อ "เมนู Planning / Report อยู่ในหน้า BU เดียวกัน" ด้านบน (2026-11-11) — เนื้อหาตรรกะ/ข้อมูล/UI ภายในหน้ายังใช้ได้] **Management Overview (`BU102/management-report.html`) — ขึ้นเว็บจริงแล้ว 2026-10-22 (ผู้ใช้สั่ง "ใช้ข้อมูลที่มีอยู่โดยยังไม่เชื่อมกับหน้ากรอกข้อมูลแล้วขึ้นหน้าเว็บได้เลย
  (จนกว่าฉันจะบอกให้เชื่อมข้อมูลจริงจากการกรอก)"), แบบจาก mockup "9.png" (2026-10-20):** แอปมีเมนูซ้าย Dashboard / งานทั้งหมด / เจ้าหน้าที่ / สารเคมี (`.app-sidebar`, `data-route`) —
  render โดย **`BU102/mgmt-report.js`** (route ด้วย hash เปล่า: `#dashboard` `#lots` `#survival` `#delivery` `#schedule` `#kpi` `#tasks` `#staff` `#staff-<id>` `#chemicals`),
  แท็บ R&D | Production ทุกหน้า (จำใน localStorage `psl-mgmt-dept`), ปุ่ม "ตาราง KPI" = modal `#mg-kpi-modal` — **ข้อมูล = `lot-actuals.js` (Excel ของห้อง LAB, ชุดเดียวกับ Report R&D เดิม)
  ห้ามอ่าน `rnd_*`/`prod_*` จนกว่าผู้ใช้สั่งเชื่อม** — R&D: ล็อต = ตำแหน่งขวด (`pos`, เลน rd ขั้น 1–9/10A ที่ยังไม่ส่งมอบครบ, 1 แถว = 1 ล็อตใน 1 ขั้น), สถานะเทียบวันในขั้นกับ
  `PSL_PROCESS_PLAN.main` (≤7 วัน = ใกล้, ติดลบ = เกิน, 10A/ไม่มีวันที่ = "ไม่มีกำหนด"), อัตราการรอด = 1 − (ic+tc+d)/(s+h) เป้า 80% (จาก mockup), รายขั้นมีแค่ขั้นที่ 1,
  สาเหตุเสีย 3 หมวด (ic/tc/d), ส่งมอบ = `dv` รายเดือน เป้า 264 ขวด/เดือน (เท่า Report เดิม), KPI Contamination ≤5% / Multiplication ≥2 เท่า (สูตรเดียวกับ report-rnd.js) /
  True-to-type = ไม่มีข้อมูล, งานทั้งหมด = ล็อตที่ถึงกำหนดภายใน 14 วัน/เกินกำหนด (ไม่มีผู้รับผิดชอบ) — **เจ้าหน้าที่/สารเคมี = "ไม่มีข้อมูล", แท็บ Production ทุกหน้า = "รอข้อมูล"**
  (โค้ดหน้าตาเต็มยังอยู่ ใช้ได้เมื่อมีข้อมูล) — ป้ายหัวหน้า "ข้อมูลถึง DD/MM/YYYY" (`BU102_LOTS_META.latestRecord`; ป้าย "ข้อมูลตัวอย่าง" ลบแล้ว) — ข้อมูลล่าสุด 18/09/2026
  จึงล็อตส่วนใหญ่ขึ้น "เกินกำหนด" จนกว่าจะอัปเดตไฟล์/เชื่อมข้อมูลจริง — CSS กลุ่ม `mg-*` ก่อนบล็อก Admin — report-rnd.js ไม่ถูกโหลดในหน้านี้ (lot-detail.html ยังใช้)
- **[ตำแหน่ง/ลิงก์/เมนูย่อยในหัวข้อนี้ถูกแทนที่ด้วยหัวข้อ "เมนู Planning / Report อยู่ในหน้า BU เดียวกัน" ด้านบน (2026-11-11) — เนื้อหาตรรกะ/ข้อมูล/UI ภายในหน้ายังใช้ได้] **วางแผนการผลิต (Planning) BU102 — `BU102/planning.html` (ขึ้นเว็บ 2026-11-03 ให้ผู้ใช้ทดลองใช้, ผู้ใช้เห็นด้วยกับตำแหน่ง/ข้อเสนอ 4 ข้อ):** ลิงก์
  "วางแผนการผลิต" ในเมนูซ้าย BU102 ต่อจาก "รายงาน" (เปิดแท็บใหม่, `.app-nav-item.is-link`) — หน้าแยกมี Header กลาง (app-header.js) + เมนูซ้ายของตัวเอง
  แผน Batch / เจ้าหน้าที่ / ภาระงาน / Master Data (route ด้วย hash `#plan #staff #load #master`) — ไฟล์: `planning-engine.js` (`window.TC`, การคำนวณ),
  `planning.js` (UI), `planning.css` (token `--pl-*` ใต้ `body.pl-page`, กฎทั้งหมด scope ใต้ `.pl-main`/`#pl-modal`) — **ต้นฉบับอยู่ใน scratchpad
  (`tc/ui.html` + `tc/eng.js`) แล้ว generate 3 ไฟล์ด้วย `tc/mkrepo.py`** ถ้าแก้ตรงในไฟล์ repo ต่อไปให้ถือไฟล์ repo เป็นต้นฉบับแทน
  — **ตรรกะ (ตามชีท "Tussue Culture" ของ `Bamboo_Tissue_Culture_Plan.xlsx`, ผู้ใช้ยืนยันทีละข้อ):** ขั้น 1–9, 10A/10B, 11–16; จำนวนขั้นถัดไป =
  จำนวนที่ย้าย × % รอด × Multi (Multi เฉพาะ 6–9) ปัดขึ้นสะสม (11, 12, 14, 15, 16 ไม่ปัด); ขั้นที่ 9 → 10A/10B คูณ % รอดด้วย (ผู้ใช้ยืนยัน) แบ่งงานแรกๆ
  ไป 10A ตาม "% ไป 10B"; 12 → 13 × กอ/ขวด × ยอด/กอ ÷ ยอด/ต้น; ขวดที่ได้จาก Multi ใช้วันหมดอายุของแถวต้นทางเอง (ผู้ใช้ยืนยัน); พร้อมย้าย = วันย้ายเข้า + Min,
  หมดอายุ = + Max (ขั้น 14/15 มีแค่ Days = Min = Max; ขั้น 16 ไม่มีกำหนดวัน — วันที่ในขั้น 16 คือวันส่งมอบ); ย้ายหลังหมดอายุในห้อง LAB (ขั้นต้นทาง 1–10B)
  เหลือรอด 60% นอก LAB แจ้งเตือนอย่างเดียว — **จัดงานลงคนจริงรายวัน:** เรียงงานที่พร้อมตามวันหมดอายุ แจกคนที่ว่างและติ๊กขั้นนั้นไว้ (คนหนึ่งทำหลายขั้น/หลาย Batch
  ในวันเดียวได้ รวมไม่เกิน % เวลา, ความเร็วรายคนหรือค่ากลาง ขวด/คน/วัน, วันลา) — "คน" ใน Master = **คนสูงสุดต่อวันของขั้นนั้น** (จำนวนที่ใช้ได้จริง = min(ค่านี้,
  คนที่ทำขั้นนี้ได้)) — หน้าต่าง "แก้ค่า" ของขั้นมีส่วน "เจ้าหน้าที่ที่ทำขั้นนี้ได้" เลือก/เพิ่มคนใหม่ได้ตรงนั้น (แก้บั๊กที่ผู้ใช้แจ้งว่าเพิ่มคนต่อขั้นไม่ได้ — เดิมตั้ง 8
  แต่มีคน 4 ผลจึงไม่เปลี่ยน) และเตือนเมื่อคนสูงสุด > คนที่มี — แถวภาพรวมบอกจำนวนคน แถวย่อยบอกชื่อ (ผู้ใช้สั่ง)
  — **ตารางแผน (2026-11-03, ผู้ใช้เลือก "โชว์แบบเดิม แค่ปรับให้เป็นช่องชัดเจน" — ไม่ใช้แบบเสนอ Gantt/การ์ด/งานรายวัน):** เส้นช่องทุกช่องใช้ `--pl-line`, เส้นคั่นขั้น 3px สี brand (หัวน้ำเงินคั่นด้วยเส้นสีพื้น), ช่องแถวย่อยที่ขั้นนั้นไม่มีงาน = `td.na` สีเทา, hover แถวย่อยไฮไลต์ — **ส่วนขั้นตอนอ่านง่ายขึ้น (ผู้ใช้สั่ง "ไม่ต้องเปลี่ยนแบบดู ปรับ UI ส่วนขั้นตอน"):** หัวขั้น = กล่องเลขขั้นสีขาว + ชื่อขั้น + "ขั้นที่ N · ห้อง LAB/นอก LAB", คอลัมน์ต่อขั้นเหลือ จำนวน / หมดอายุ / วันที่ย้ายเข้า / คน (เริ่ม-เสร็จ-วัน รวมเป็นช่องเดียว: แถวสรุป = ช่วงวันที่ + "N วัน", แถวย่อย = วันเดียว), วันที่แบบไทย "4 ม.ค. 27" (`dt()`/`dr()`), แถวสรุปเขียน "4 คน" และ "เสีย N" บรรทัดล่าง (แถวย่อยต่อท้ายบรรทัดเดียว ไม่ให้แถวสูง)
  — **หน้าเจ้าหน้าที่ (`#staff`) ต่อกับบัญชีจริงแล้ว (2026-11-03, ผู้ใช้สั่ง "ย้ายหน้าเจ้าหน้าที่จาก Admin มา Planning · กรอกอีเมล รหัสพนักงาน ชื่อพนักงานได้" + ตอบ: รหัสพนักงาน = รหัสเข้าระบบ 6 หลัก /
  เอาออกจาก Admin / คนแก้ได้ = ผู้จัดการแผน):** สิทธิ์ `plan_edit` ของ BU (Role "ผู้จัดการแผน") → `plan_staff_list` ดึงเจ้าหน้าที่ของ BU มาผูกกับ `S.staff` ด้วย `email`
  (`syncStaff()`; คนใหม่ได้ทีม lab ถ้า teams มี LAB ไม่งั้น out, ขั้นที่ทำได้ = ทุกขั้นของทีม; คนที่อยู่ทั้ง 2 ทีมเห็นทุกขั้น `personStages()`) — ชื่อ/ทีม/สถานะมาจากฐานข้อมูล,
  ขั้นที่ทำได้/เวลา %/ความเร็ว/วันลา ยังเก็บในแผน — modal `editAccount()` = ชื่อพนักงาน / อีเมล / รหัสพนักงาน 6 หลัก (ใหม่ว่าง = 123456 ช่วงทดสอบ, แก้ไขว่าง = ไม่เปลี่ยน) / ตำแหน่ง / ทีม LAB·Production /
  ใช้งานอยู่ (ปิด = `p.off` เครื่องคำนวณไม่จัดงาน) — ทีม Production = ทีมนอก LAB ในแผน — ชื่อในแผนที่ยังไม่มีบัญชี (ชื่อตัวอย่าง/"คนใหม่") **มีป้ายสีส้ม** "ยังไม่ลงทะเบียน" (ชื่อในแผนอย่างเดียว) / "ยังไม่มีบัญชีเข้าระบบ" (มีอีเมลแต่ยังไม่มีบัญชี) — 2026-11-05 เคยลบออก แล้วผู้ใช้สั่งใส่กลับ 2026-11-06 กด "ลงทะเบียน" เป็นบัญชีจริงได้หรือลบออกจากแผน
  (คนที่มีบัญชีลบไม่ได้ ใช้ปิดใช้งานแทน) — ไม่ได้เข้าระบบ/ไม่มีสิทธิ์/ยังไม่รัน 0028 = แถบแจ้งเหนือตาราง ไม่มีปุ่มเพิ่ม — `openModal()` รองรับ onSave ที่คืน Promise
  — **แผนเก็บใน Supabase แล้ว ทุกคนเห็นชุดเดียวกัน (2026-11-05, ผู้ใช้สั่ง + เลือก: เลข 0031 Planning รันเอง / ดูได้ = บัญชีที่เข้าระบบทุกคน / บันทึกอัตโนมัติ / เริ่มจากค่าตั้งต้น ไม่นำแผนใน localStorage ขึ้น):**
  `supabase/migrations/0031_plan_state.sql` (**รันบน Supabase จริงแล้ว** — Session Planning รันเองผ่าน token; ตรวจ: anon เรียก RPC/อ่านตารางไม่ได้ 42501 ทั้ง has_*_privilege และ anon key จริง,
  ทดสอบตรรกะในบล็อกที่ raise ท้ายสุดให้ rollback: ผู้แก้บันทึกได้/เวอร์ชันเก่าถูกปฏิเสธ 40001/ข้อมูลผิดรูปถูกปฏิเสธ/ประวัติเหลือ 30/ผู้ไม่มี plan_edit ดูได้แต่บันทึกไม่ได้/ไม่เข้าระบบดูไม่ได้):
  ตาราง `plan_state` (1 แถวต่อ BU: `data` jsonb = `S` ของ planning.js คือ M/g/batches/staff — ผลคำนวณไม่เก็บ, `version`, `updated_at/by/name`) + `plan_state_history` (ทุกครั้งที่บันทึก เก็บ 30 เวอร์ชันล่าสุดต่อ BU ไว้ย้อนกลับ —
  ยังไม่มีหน้าเว็บกู้คืน ต้อง select ด้วย SQL) — ทั้งสองเปิด RLS ไม่ grant ใคร เข้าผ่าน RPC เท่านั้น: `plan_state_get(p_bu)` (ต้อง `auth.uid()` ไม่ว่าง → data/version/updated_at/updated_name/can_edit = `has_perm('plan_edit')`),
  `plan_state_save(p_bu, p_data, p_version)` (plan_edit, ต้องมี key M/batches/staff, ≤1 MB, advisory lock, `p_version` ต้องตรงเวอร์ชันปัจจุบัน ไม่งั้น `plan_conflict` errcode 40001) — ไม่เขียน audit_log (บันทึกอัตโนมัติบ่อย; ประวัติอยู่ใน history)
  — **หน้าเว็บ (planning.js):** ไม่อ่าน/เขียน localStorage `psl-planning-tc2` แล้ว (ของเก่ายังค้างในเบราว์เซอร์แต่ไม่ใช้) — `loadCloud()` โหลดตอน `pslAuthReady`/`pslOnAuthChange` แล้วค่อย `loadAccounts()`
  (ผู้มี plan_edit: `syncStaff` อาจเพิ่มเจ้าหน้าที่จากบัญชีจริง → บันทึกเอง) — ยังไม่เข้าระบบ = หน้า "เข้าสู่ระบบเพื่อดูแผนการผลิต" (`renderGate()`), ไม่มีแถวในฐานข้อมูล = ค่าตั้งต้น (ไม่บันทึกจนกว่าจะแก้) —
  `save()` (เรียกจาก `recalc()`) = debounce 2 วิ ถ้า JSON ต่างจากที่บันทึกล่าสุด → `doSave()`; แถบ `#pl-cloud` (`.pl-cloud`) เหนือทุกหน้าบอก บันทึกแล้ว เวลา/โดยใคร · กำลังบันทึก · มีการแก้ไข · ดูอย่างเดียว ·
  บันทึกไม่สำเร็จ (+ ลองอีกครั้ง) · ชนกัน (+ "โหลดแผนล่าสุด (ทิ้งการแก้ของฉัน)") — กลับมาที่แท็บแล้วไม่มีการแก้ค้าง = โหลดเงียบๆ ถ้าเวอร์ชันเปลี่ยน — ปิดหน้าตอนยังไม่บันทึก = เตือน `beforeunload` —
  **ดูอย่างเดียว (`RO()`):** `lockRO()` หลังทุก render ปิดช่อง `data-m/g/b/p` (ยกเว้นติ๊ก "แสดง" ของ Batch = มุมมองในเครื่อง ไม่บันทึก), ซ่อนปุ่มเพิ่ม/ลบ/คืนค่า/ติ๊กขั้นของเจ้าหน้าที่, ปุ่ม "แก้ค่า/แก้ทั้งหมด" → "ดู",
  modal เปิดดูได้แต่ไม่มีปุ่มบันทึก — ป้าย "ทดลองใช้ · ข้อมูลเก็บในเบราว์เซอร์" ลบแล้ว — ทดสอบ Playwright ด้วย supabase จำลอง (scratchpad `pltest/`)
  — **หน้าแผน Batch ปรับตามภาพผู้ใช้ (2026-11-06, "ปรับ UI หน้าทำแผนให้เป็นแบบภาพนี้" — เฉพาะหน้า `#plan`, หน้าเจ้าหน้าที่/ภาระงาน/Master Data ไม่แตะ):**
  breadcrumb `.pl-crumb` "PLANNING / แผน Batch" + หัว "แผน Batch" (ตัด "— Tissue Culture") + `.pl-headnote` ขวา ("แก้ไข Batch และค่า Master ได้ในหน้านี้" / ดูอย่างเดียว) —
  "รายการ Batch" มีป้ายจำนวน, ปุ่ม "เพิ่ม Batch" สีกรมท่า (`.btn.primary.dark`, token `--pl-navy:#1E3A5F`), ช่องกรอกในตาราง Batch เป็นช่องขาวขอบเทา (ไม่เขียวแล้ว — ข้อความใต้หัวเปลี่ยนเป็น "แก้ในช่องได้เลย"),
  ผลลัพธ์ 2 บรรทัด (ส่งมอบตัวเข้ม / แม่พันธุ์ตัวเล็กเทา), ค่าในการ์ด 28px — **ปัญหาที่จะเกิด** เลิกใช้ `<details>`: หัว (ไอคอนเตือน + ป้ายร้ายแรง/เตือน + ปุ่ม `#probsTog` "ดูทั้งหมด N รายการ ›"/"ย่อรายการ ‹")
  แล้วแถว `.prow` (แดง = bad, ส้ม = warn) แยกข้อความปัญหาที่ ": " แรกเป็นป้าย (เช่น "xx1 · ขั้นที่ 8") + เนื้อความ, ปิดอยู่แสดงแถวแรกแถวเดียว — ปุ่ม "ไปยังขั้นที่ N →" (`gotoStage()`) เลื่อนตารางแนวนอนไปหัวขั้นนั้น
  (`th[data-k]`, ปิดตัวกรอง "เฉพาะขั้นที่มีงาน" ถ้าซ่อนขั้นนั้น) + เลื่อนหน้าไปที่ตาราง + ขอบส้มกะพริบ 1.6 วิ — หัวส่วน `.pl-sechead` "ตารางแผนการผลิต" + สวิตช์ "แถวรายวัน" (`.seg.dark`) ย้ายมาขวาหัวส่วน,
  ตำนาน "ค่า Master ของแต่ละขั้น · กดเพื่อแก้" อยู่ขวาแถวช่วงเวลา, ตำนานท้ายตารางเหลือ 2 สี (คำอธิบาย "หมดอายุ"/"คน" ย้ายไปเป็น title ของหัวคอลัมน์) —
  **ตาราง:** หัวขั้นเป็นการ์ดกรมท่ามุมบนโค้ง (`.sth`), ทุกขั้นคั่นด้วยช่องขาว 6px (`border-left` ของ `.s0`), ปุ่มแก้เป็นไอคอนดินสอ (ดูอย่างเดียว = ไอคอนตา), หัวคอลัมน์ Batch มีไอคอนหมุด, แถว h2 ซ้าย = "ค่ามาตรฐานการผลิต"
  + คำอธิบาย, ชิปค่า Master สีฟ้าอ่อน ข้อความ "ระยะ 30 - 45 วัน / ได้ 150 ขวด/คน/วัน / ใช้ 4 คน/วัน / อัตราการรอด 99.5%" (`mRead()`/`staffChip()`), แถวสรุปพื้นฟ้าเทา `--pl-row-bg` — CSS ทั้งชุดอยู่ท้าย planning.css ใต้ `#pl-root`
  (ต้องใช้ id เพราะกฎเดิม `:is(.pl-main,#pl-modal)` มีน้ำหนักระดับ id) — แถบสถานะแผนกลาง `#pl-cloud` คงไว้เหนือ breadcrumb (ไม่มีในภาพแต่เป็นสถานะการบันทึก)
  — **ตารางแผนการผลิตรอบ 2 (2026-11-06, ผู้ใช้แนบภาพ "ปรับส่วนของตารางแผนผลิตใหม่"):** แต่ละขั้น (และคอลัมน์ Batch) เป็นการ์ดแยกบนพื้นเทา `--pl-grid-bg:#EEF2F7` คั่นด้วยช่อง `--pl-gap:8px` (`border-left` ของ `.s0`/`.sl0` + padding ของ `.gridwrap`), หัวการ์ดกรมท่ามุมบนโค้ง, ชิปค่า Master เป็นกริด 3 คอลัมน์, ค่าในตารางชิดซ้าย, แถวสรุปพื้นฟ้าอ่อน, มุมล่างของการ์ดโค้งที่แถวสุดท้าย (คลาส `.e` = คอลัมน์สุดท้ายของขั้น ใส่ใน gridHead/gridBody), ช่องที่ขั้นนั้นไม่มีงาน `#F7F9FC` — คอลัมน์ Batch ค้างซ้าย ใช้ `box-sizing:border-box` กับความกว้าง 42/92/140 = left 0/42/134 (หัว `th.slh` 274px) — ถ้าแก้ padding/ช่องคั่นต้องแก้ค่าเหล่านี้คู่กัน ไม่งั้นหัวกับตัวตารางเหลื่อมกันตอนเลื่อนแนวนอน
    — **ไม่มีกรอบรอบตาราง (ผู้ใช้สั่ง 2026-11-06 พร้อมภาพเทียบ):** `.gridwrap` ไม่มีขอบ/พื้น/เงา/padding, ช่องคั่นการ์ดเป็นสีพื้นหน้าเว็บ (`--pl-grid-bg:var(--pl-bg)`), การ์ด Batch ชิดซ้ายไม่มีช่องหน้า (`.sl0` ไม่มี border-left)
    — **การ์ดมีเส้นขอบบาง `--pl-line` รอบตัว + มุมโค้ง (ภาพผู้ใช้ "เอาแบบนี้เลย" 2026-11-06):** ด้านข้างเป็น inset box-shadow บน `.s0`/`.e`/`.sl0`/`.sl2` (th หัวขั้นใน h1/h2 มีทั้ง `s0 e`), ด้านล่าง = border-bottom ของแถวสุดท้าย, แถวหัวคอลัมน์ h3 พื้น `#F8FAFC`, ชิปไม่มีขอบ, ปุ่มดินสอไม่มีขอบ
  — **ช่องกรอกมาตรฐานเดียว + ไม่มีแถบ "บันทึกล่าสุด" (ผู้ใช้สั่ง 2026-11-06):** ทุกช่อง `.inp`/`.inp.in` ทุกหน้า Planning (แผน/เจ้าหน้าที่/Master/modal) = พื้นขาว ขอบ `--pl-line` ตัว `--pl-ink` น้ำหนัก 500 โฟกัสน้ำเงิน (token `--pl-in-*` เปลี่ยนเป็นค่ากลาง ไม่มีสีเขียวแล้ว) — แถบ `#pl-cloud` สีเขียว (บันทึกแล้ว/กำลังบันทึก/มีการแก้ไข/ดูอย่างเดียว) ไม่แสดงแล้ว เหลือเฉพาะสถานะที่ต้องให้ผู้ใช้ทำอะไรต่อ = บันทึกไม่สำเร็จ (+ ลองอีกครั้ง) และชนกัน (+ โหลดแผนล่าสุด) สีส้ม — การบันทึกอัตโนมัติยังทำงานเหมือนเดิม
  — **งานที่ตกลงไว้แล้วแต่ยังไม่ทำ:** (1) Master Data ของแผนแยกจากผังกระบวนการ (2) หน้าเว็บย้อนกลับแผนจาก `plan_state_history` (ถ้าผู้ใช้ต้องการ)
- **ตัวกรองวันที่ทั้งเว็บเป็น "เดือน" + "ปี" ไม่ใช่ช่วงวันที่ (2026-10-12, ผู้ใช้สั่ง "หน้าไหนที่มีให้เลือกช่วงวันที่ ให้เปลี่ยนเป็นเลือกเดือนกับปีแทน" + ภาพ "เดือน: ทั้งหมด"/"ปี: ทั้งหมด"):** หน้าที่มีช่วงวันที่มีที่เดียวคือ `BU102/lot-detail.html` (เดิม `<input type="date">` จาก/ถึง) → เปลี่ยนเป็น `.lab-date-picks` > 2 × `.lab-date-pick` (`#lp-m`/`#lp-y`, select `.dept-focus-select.psl-select` ข้อความ "เดือน: …"/"ปี: …" + ไอคอนปฏิทิน — component เดียวกับหน้า LAB/ตารางส่งมอบ) ป้าย "เดือน/ปีที่เข้าขั้นตอน", กรองด้วยเดือน/ปีของ `p.since` (วันที่เข้าขั้น; แยกกัน เลือกเดือนเดียวได้ข้ามปี), ปีมาจากข้อมูลจริง ใหม่→เก่า, มีผลทันทีไม่ต้องกด "ใช้ตัวกรอง", "ล้างตัวกรอง" รีเซ็ตด้วย — `PSL_RND` export `TH_MONTH` เพิ่ม; ลบ CSS `.rr-input`/`.rr-lp-date-row` ที่ไม่มีใครใช้แล้ว — `<input type="date">` ในฟอร์มบันทึกของ `/lab/`/`/production/` เป็นวันที่ของรายการ (ไม่ใช่ตัวกรองช่วง) จึงไม่เปลี่ยน — **ตัวกรองวันที่ที่เพิ่มต่อไปให้ใช้เดือน+ปีแบบนี้เสมอ**
- **หน้ารายละเอียดขั้นตอน/สายพันธุ์ (`BU102/lot-detail.html`, `body.rr-lp`) เต็มจอ + gutter แคบ (2026-10-12, ผู้ใช้สั่ง "ลด Padding ลง จะได้มีพื้นที่ให้ตารางมากขึ้น"):** `body.rr-lp{max-width:none; padding-inline:clamp(12px,2vw,24px); padding-block:20px 40px}` แทนค่ากลางของ `body` (max 1280px, gutter สูงสุด 48px, บน 32px) — แบบเดียวกับ `body.lab-page` — ตารางกว้างขึ้นจาก 1,182px เป็น ~1,390px ที่จอ 1440 (ตามความกว้างจอ) — padding ในเซลล์ตาราง/แผงไม่ได้แตะ
- **Production: รับเข้าเป็น Batch "รอเปลี่ยนขวด/รอเปลี่ยนถุง" แล้วบันทึกการเปลี่ยนทยอยทีหลัง (2026-12-14, ผู้ใช้สั่ง — แทนที่ 0046 ที่ตัดแยก/เปลี่ยนถุงตอนรับเลย; migration `0047_prod_receive_pending_convert.sql`):**
  งานจริง = ตรวจรับเข้า Batch ก่อน ส่วนเปลี่ยนขวด/ถุงทำทยอยหลายวันแล้วค่อยรู้ว่าได้เท่าไร — รับ: ผ่านเกณฑ์/ไม่ผ่าน (ไม่ผ่าน = เสียตอนรับ) → Batch `kind 'in_rnd'` (หน่วยขวด) / `'in_sup'` (หน่วยต้น) ขั้น `IN` จำนวน = ผ่านเกณฑ์
  (`prod_receive_rnd(email,bu,on,items,reason,note)` / `prod_receive_supplier(...ไม่มี p_step/p_lost)` — ตัดช่อง ตัดแยก/ตายตอนย้ายถุงออกจากฟอร์มรับ) — เปลี่ยน: ปุ่ม "บันทึกการเปลี่ยนขวด/ถุง" ในหน้า Batch → `prod_convert_rnd` (ใช้ X ได้ เร่งราก Y + แม่พันธุ์ Z พร้อมสูตร/ขนาดขวด) / `prod_convert_bag` (ใช้ X ได้ Y → Batch ถุง ขั้น 15)
  ทยอยได้หลายครั้ง, ได้มากหรือน้อยกว่าที่ใช้ก็ได้, ไม่กรอกของเสีย (ไปบันทึกต้นตายที่ Batch ปลายทางขั้นถัดไป), เติมเข้า Batch ปลายทางเดิมถ้าสูตร/ขนาดเดียวกันและยังไม่ย้ายขั้น; คงเหลือของ Batch รอเปลี่ยน = ตั้งต้น − Σใช้ (ผ่าน `prod_batch_sources.parent_batch`); ของที่ไม่ได้เปลี่ยนแล้วตัดด้วย "บันทึกต้นตาย" เอง
  — **ห้าม push หน้าเว็บก่อนรัน 0047 บน Supabase** (ฟังก์ชันรับเปลี่ยน signature — หน้าเก่า/ใหม่เรียกไม่ตรงกัน)
- **ทะเบียนกล้าไผ่ `/production/#reg` แบ่ง 2 ตาราง (2026-12-14, ผู้ใช้สั่ง; เกณฑ์ = ตามขั้นของ Batch):** "ในห้อง LAB" = รอเปลี่ยนขวด (`in_rnd`) + แม่พันธุ์ + เร่งรากที่ขั้นยังเป็นขวด (6–10B) · "นอกห้อง LAB" = เร่งรากขั้น 11–15/FG + เปลี่ยนถุง/รอเปลี่ยนถุง + ข้อมูลเดิม (`inLab()` ใน `renderReg` ของ nursery.js — ย้ายขั้นแล้ว Batch ย้ายตารางเอง); ตัวกรอง/การ์ดสรุปใช้ร่วมกัน — **เปลี่ยนเป็น 2 แท็บ (`.mini-tab-row`, state `regTab`, 2026-12-14 ผู้ใช้สั่ง "ป้องกันข้อมูลยาว") แสดงทีละตาราง **ในห้อง LAB ไม่มีบันทึกการดูแล/ตรวจเติบโต/ช่องติ๊ก (งานคือย้ายขั้นอย่างเดียว — ผู้ใช้สั่ง; `inLab()` ใช้ซ้ำในหน้า Batch ซ่อนปุ่มดูแล/ตรวจ, ปุ่มต้นตายยังอยู่)** ปุ่ม "บันทึกการดูแล" ติ๊กเลือกหลาย Batch อยู่แท็บนอกห้อง LAB; FG = กล้าสูง 100 ซม. **ไปได้เฉพาะจากขั้นที่ 15 (UI: ปุ่ม "เปลี่ยนเป็น FG" + ตัวเลือกใน "ย้ายขั้น"; ฐานข้อมูล `prod_move_batch` ยังไม่ตรวจ — ถ้าจะกันถึงฐานข้อมูลต้องออก migration 0048)** — เลข migration ถัดไปคือ 0048**
- **หน้า LAB: ประวัติการส่งมอบ (`#deliveries`, 2026-10-12, ผู้ใช้สั่ง "การ์ดส่งมอบต้องกดดูประวัติการส่งมอบได้ … รวมทั้งหมดกี่ขวด ฟิลเตอร์ดูรายเดือนรายปีได้"):** การ์ด "ส่งมอบ" ในภาพรวม LAB มีปุ่ม `.rr-link-chip` "ดูประวัติการส่งมอบ" (`data-deliv-history`, component เดียวกับ "ดูข้อมูลส่งมอบ" ของ Report; `tile()` รับพารามิเตอร์ที่ 5 `extra`) → หน้า `#lab-deliv` ใน `lab/index.html` (ปุ่มกลับภาพรวม, หัว `.org-page-head`, การ์ด 4 ใบ `.stat-tile.rr-sum-tile`: ส่งมอบรวม (ขวดที่ส่ง ไม่นับใบตีกลับ) / Production รับแล้ว (นับจำนวนรับจริง) / รอ Production ยืนยันรับ / ตีกลับ (ใบ), ตาราง `.rr-panel` + `.rr-data-table.lab-deliv-table`: วันที่ส่ง/เลขที่ใบ/Lot (ลิงก์ไป `#lot/<id>`)/สายพันธุ์/Cycle·ขั้น/จำนวน (+ "รับจริง" ถ้าต่าง)/สถานะ `.rr-pill`/ผู้ส่ง เรียงวันที่ใหม่→เก่า) — dropdown "เดือน: …"/"ปี: …" (`#lab-d-month`/`#lab-d-year`, `.lab-date-pick` เดียวกับตารางทะเบียน) **อยู่ขวาของหัวหน้า `.org-page-head` บนสุด (ผู้ใช้สั่งย้ายจากหัวตาราง 2026-10-12) และกรองทั้งการ์ด 4 ใบ + ตาราง + ชิปจำนวนรายการ** กรองตาม **วันที่ส่งมอบ (`sent_on`)** แยกกัน เลือกเดือนเดียวได้ข้ามปี, ปีมาจากข้อมูลจริง — ข้อมูลจาก `rnd_deliveries` ที่โหลดอยู่แล้ว (`D.deliveries`) ไม่ต้องรัน SQL — การ์ด "ส่งมอบ" บนภาพรวมยังนับแบบเดิม (Production รับแล้ว เดือนนี้ ตามวันที่รับ) — `route()` รองรับ hash `#deliveries` (เปิดตรงได้) — ทดสอบด้วย supabase-js จำลอง (route CDN ไปไฟล์ mock)
- **หน้า LAB: ชื่อขั้นที่ 1 + การฟอกฆ่าเชื้อ + ชื่อขั้นในตารางรวม (2026-10-12, ผู้ใช้สั่ง — เดิมขอเปลี่ยนเลขขั้นเป็น 0–15 แล้วถอนคำขอ "ไม่ต้องเพิ่มขั้น"):**
  (1) ขั้นที่ 1 ในหน้า LAB ชื่อ "เพาะเลี้ยงเริ่มต้น" — `LAB_NAMES` ใน `lab/lab.js` ชนะชื่อจากผังกระบวนการ (`stepName()`), `FALLBACK_NAMES['1']` เปลี่ยนตาม —
  **เฉพาะหน้า LAB** ผังกระบวนการ/Report ยังใช้ชื่อเดิมในผัง (เปลี่ยนชื่อกล่องในผังเมื่อไรจะตรงกันทั้งเว็บ) (2) **การฟอกฆ่าเชื้อ** = คอลัมน์ใหม่ `rnd_lots.sterilization jsonb`
  (`[{chem, conc, minutes}]` ตามลำดับที่ใช้) — `supabase/migrations/0016_lab_sterilization.sql` (**รันบน Supabase จริงแล้ว**, สำรอง rnd_lots ไว้ใน scratchpad `live-0016/`):
  `lab_create_lot` เพิ่มพารามิเตอร์ที่ 9 `p_sterilization jsonb default null` (ลบตัว 8 พารามิเตอร์), ตรวจทุกรายการต้องมีสารเคมี/ความเข้มข้น (ข้อความ เช่น "10%")/นาที > 0 ≤ 1,440,
  สูงสุด 10 สาร, ใส่ลง audit detail — Modal สร้าง Lot มีแถว `.lab-ster-row` (สารเคมี [datalist ตัวอย่าง] / ความเข้มข้น / ระยะเวลา นาที / ✕) + "+ เพิ่มสาร" แบบเดียวกับแถวสาเหตุของเสีย,
  แถวว่างทั้งแถวไม่นับ, ไม่บังคับกรอก — แสดงใน meta หน้ารายละเอียด Lot ("ฟอกฆ่าเชื้อ …" / "ไม่มีข้อมูล") และรายการ "สร้าง Lot" ใน Log — **Lot ที่สร้างแล้วยังไม่มีทางเติมข้อมูลนี้ย้อนหลัง**
  (3) ตารางทะเบียนกล้าไผ่: คอลัมน์ "ขั้นตอนปัจจุบัน" = "ขั้นที่ N ชื่อขั้น" บรรทัดละขั้น (`stepCell()`, ขั้นเดียวกันคนละ Cycle แสดงครั้งเดียว, 10A แสดงเป็น "ขั้นที่ 10")
  — **รายการย่อยรายขั้นตอนใต้ Lot (2026-12-14, ผู้ใช้สั่ง "ทำรายการย่อยกรณีที่ Lot นั้นมีอยู่หลายขั้นตอน ให้เห็นว่าแต่ละขั้นสถานะเป็นยังไง"):** `compute()` ใน lab/lab.js เพิ่ม `groups` ต่อ Lot (ตำแหน่งที่ยังมีขวด รวมทุก Cycle ที่อยู่ขั้นเดียวกัน: ขวดรวม + สถานะของขั้นนั้น เรียงตามลำดับขั้น; กติกาสถานะเดียวกับสถานะรวมผ่าน `posState()`/`stFromOver()`) — Lot ที่อยู่ >1 ขั้น `renderTable()` แสดงแถวหลัก (ขวดรวม, ขั้นตอนปัจจุบัน = "N ขั้นตอน", สถานะ = ตัวที่แย่สุดเหมือนเดิม) แล้วตามด้วยแถวย่อย `tr.lab-subrow` ต่อขั้น (ขวดของขั้น, "↳ ขั้นที่ N ชื่อขั้น", สถานะของขั้น) — คลิกแถวย่อยเปิด Lot เดียวกัน, Lot ขั้นเดียวไม่เปลี่ยน, ตัวกรองสถานะ/ขั้นยังใช้ค่าระดับ Lot เดิม — CSS `.lab-subrow`/`.lab-sub-count` ท้ายกลุ่ม `lab-*`
  — **เอกสารใบส่งมอบ R&D → Production: ดูตัวอย่าง / พิมพ์ / บันทึกเป็น PDF (2026-12-15, แท็บ Production ขอผ่านผู้ใช้):** ไฟล์ใหม่ `entry/delivery-doc.js` (ใช้ร่วม LAB/Production — **ไม่มี migration, ไม่แก้ตาราง `rnd_deliveries`/`lab_deliver`**; CSS `dd-*` ฝังในไฟล์เอง ไม่แตะ style.css) — `window.pslDeliveryDoc.open(doc)` แสดง modal ตัวอย่างหน้า A4 (794×1123px, ย่อพอดีจอด้วย `zoom`): หัวเอกสาร, เลขที่ใบ/วันที่ส่ง/ผู้ส่ง/สถานะ, ตารางรหัส Lot/สายพันธุ์/ประเภท/Cycle·ขั้น/สูตรอาหาร/ขนาดขวด/จำนวนขวด + รวม, หมายเหตุ, ช่องลงนาม "ผู้ส่ง (R&D/LAB)" และ "ผู้รับ (Production)" (ชื่อผู้ส่ง/ผู้รับ + วันที่ + จำนวนที่รับจริงพิมพ์ให้ถ้ามีข้อมูล ไม่งั้นเว้นเส้นให้เขียน) — ปุ่ม "พิมพ์" = `window.print()` (CSS `@media print` ซ่อนทั้งหน้ายกเว้นเอกสาร, `@page A4 margin 0`) / "บันทึกเป็น PDF" = html-to-image + jsPDF (โหลดจาก jsdelivr ตอนกดครั้งแรก, ชื่อไฟล์ `DL-YYMM-NNN.pdf`, วาดจากสำเนาขนาดจริงนอกจอ) — รับ `doc = {delivery_no, sent_on, sender, status, receiver, received_on, note, bu, lines:[{lot_id, variety, tissue, cycle, step, step_name, medium, size, bottles, received_bottles}]}` หน้าอื่น (Production) โหลด `../entry/delivery-doc.js` แล้วประกอบ `doc` จากแถว `rnd_deliveries`/`prod_receipts` ของตัวเองได้เลย — หน้า LAB: `deliveryDocFor(delivery_no)` ใน lab.js รวมทุกแถวที่ `delivery_no` เดียวกันเป็นหลายบรรทัด, สูตรอาหาร/ขนาดขวดอ่านจากตำแหน่ง (Cycle + ขั้น) ใน ledger ของ Lot (ไม่มี = "—"), ปุ่ม `data-dl-doc` อยู่ 3 ที่: toast หลังส่งมอบสำเร็จ ("ดูตัวอย่างเอกสาร" 12 วินาที), คอลัมน์ "เอกสาร" ใน #deliveries, Log ของ Lot — **ลายเซ็นผู้ตรวจรับ (2026-12-15, ตาม 0054 ของแท็บ Production):** `doc.receipts[]` (เลขรับ/วันที่/จำนวน/ผู้ตรวจรับ/เวลาเซ็น/ลายเซ็น PNG) → ตาราง "ผลการตรวจรับ" ทุกครั้งที่รับ (เลขรับ/วันที่/จำนวน/ผู้ตรวจรับ — **ไม่มีคอลัมน์ลายเซ็นในตาราง**) + จำนวนรับรวม + ป้ายสถานะ "รับแล้ว"; **ลายเซ็นอยู่ที่ช่องลงนามท้ายกระดาษแบบเป็นทางการ** (ลายเซ็น/ที่ว่างให้เซ็น → เส้น → (ชื่อ) → วันที่) ผู้ส่ง 1 ชุด, ผู้รับ 1 ชุดต่อการรับ (เรียงข้างกัน/ขึ้นบรรทัดใหม่ได้); หน้า LAB ดึงแถวจาก `D.prod_receipts` (ตาม delivery_no) ผูกกับ `prod_receipt_signatures` (select ตาม delivery_no ตอนเปิดเอกสารเท่านั้น เพราะเป็นรูป; อ่านไม่ได้/ยังไม่มีตาราง = แสดงเอกสารต่อโดยไม่มีลายเซ็น; การรับเก่าก่อนเก็บลายเซ็นขึ้น "ไม่มีลายเซ็น") — เอกสารยาวเกิน A4 ได้ (`min-height`), PDF ตัดเป็นหลายหน้า
  — **รายงาน R&D ในหน้า /lab/ (2026-12-21, ตาม `RND-REPORT-SPEC.md` จากสไลด์ Bamboo_Tissue_Culture_Report; ผู้ใช้ตัดสินใจให้ทำที่หน้า LAB ไม่ใช่แท็บ Report):** เมนูซ้ายกลุ่ม "รายงาน" → "รายงาน R&D" (`#report`, `data-app-tab="report"`) = `lab/report.js` (โหลดหลัง varieties.js, ใช้ `window.pslLab`; lab.js เรียก `window.pslReport.route(on, sub)` ทุก route) + `<section id="lab-report">` ใน lab/index.html — **รูปแบบ Dashboard หน้าเดียว ไม่มีแท็บ (ผู้ใช้สั่ง 2026-12-21)**: เส้นทางขั้นตอน 5 ช่อง (Initiation 1–4 / Multiplication 5–9 / Rooting 10B ที่ LAB ดูแล + Hardening 11–13 / Nursery 14–15 เป็นช่องเทา "ฝั่ง Production" ไม่คำนวณ — ผู้ใช้เลือกแสดงเฉพาะขั้นที่ LAB ดูแล; Mother stock (10A) เป็นชิปใต้ Multiplication; ตัวเลข = ขวดในขั้น ณ ตอนนี้ ไม่ขึ้นกับตัวกรอง + ส่งมอบสะสมให้ Production) → การ์ดสรุป 6 ใบ → การ์ดกราฟย่อ 8 ใบ (กราฟโหมดย่อ `cp=true` ไม่มี "ดูเป็นตาราง"/โน้ต, ตาราง/อันดับตัดเหลือ 5–6 แถว) ทุกการ์ดมีลิงก์ "ดูรายละเอียด ›" ไป **หน้าย่อยในหน้าเดียวกัน `#report/step1|transfer|medium|rooting`** (ปุ่ม "← กลับภาพรวม (Dashboard)", การ์ดขั้นบนเส้นทางกดเข้าได้เช่นกัน) — view ฟังก์ชัน `s1Panels/trPanels/mdPanels/rtPanels` คืน panel เป็น object ใช้ร่วมกันทั้งการ์ดย่อและหน้ารายละเอียด (หน้ารายละเอียดเป็นโหมดเต็มพร้อมตารางทั้งหมด); **ดูอย่างเดียว ไม่เพิ่มช่องกรอก/ตาราง/RPC/migration** คำนวณจากข้อมูลที่ lab.js โหลดอยู่แล้ว (`D.lots/moves/losses/deliveries/closures/lab_lot_opening/media_preps/media` + `L.lots()`); ตัวกรอง เดือน+ปี (`#rp-month`/`#rp-year`, component `.lab-date-picks`) กรองตามวันที่ของข้อมูลแต่ละชนิด (Lot=วันเริ่มเพาะ, ย้าย=moved_on, อาหาร=prepared_on, ส่งมอบ=sent_on); เนื้อหาหน้ารายละเอียด: step1 (S3 เพาะ vs รอด + ล็อตตามสถานะ + S4 ตามสายพันธุ์ ตัวแดง <40%) / transfer (S5 + ผลการย้าย + S6 ตามสายพันธุ์ เส้นประ 1×) / medium (S7 แท่งซ้อนตาม phase ลิตร + S8 สูตรที่ใช้มากสุด 12 อันดับ + "อื่นๆ", **แสดงรหัส M เท่านั้น** ลิงก์ `#media/<รหัส>`) / rooting (S9–S10 ขั้น 10B) — **ตัดออก (ระบบไม่มีข้อมูล):** จำนวนกล้า (ต้น), กล้า/ขวด, First gen, ประเภทอาหาร "ทดลอง" — **นิยามที่ผู้ใช้ยืนยัน 2026-12-21:** รอดขั้น 1 = (เพาะ − ขวดเสียขั้น 1) ÷ เพาะ (ผูกกับล็อต); ปริมาณอาหาร = ลิตร (`volume_l`); สถานะล็อต = ตายหมด (closure "ไม่สำเร็จ - ตาย/ปนเปื้อนทั้งหมด") / Initiation ขั้น 1–4 / Multiplication ขั้น 5–9 / Mother stock (10A หรือรอบ C1 ขึ้นไป — ตีความรอบ C1+ ทุกขั้นเป็น Mother stock) / ส่งมอบ + เร่งราก 10B / ไม่ทราบขั้น / ปิดเหตุผลอื่น (แสดงเมื่อมี) — ล็อตอยู่หลายขั้นนับตามขั้นที่ไกลที่สุด; รอดของ Rooting = เข้า 10B − ขวดเสียทุกสาเหตุที่ 10B (รวมยอดยกมาที่อยู่ 10B) — กราฟ = SVG/HTML ไม่ใช้ไลบรารี (แท่ง ≤24px ปลายมน 4px, tooltip hover/โฟกัสด้วย textContent, "ดูเป็นตาราง" ใต้ทุกกราฟ, แกน Y เลขกลม) สี = **สีแบรนด์ (ผู้ใช้สั่ง 2026-12-21)** ผ่านตัวแปร `--rp-*` scope ใต้ `#lab-report`: s1 `--brand` น้ำเงิน / s2 น้ำเงินอ่อน (`color-mix` 55% กับขาว — แท่งคู่ก่อน-หลัง/เพาะ-รอด) / s3 `--prod` เขียวน้ำทะเล / s4 `--decision` ทอง / s5 `--main-dept` ม่วง / ของเสีย-ปนเปื้อน #C53030 (สีสถานะ fail ของเว็บ) — ลำดับคู่ติดกันผ่าน validate_palette (ΔE ปกติ ≥15) แต่ชุดนี้ไม่ผ่านเกณฑ์ lightness/chroma ของชุดมาตรฐาน จึงต้องมีป้ายชื่อ/legend/tooltip/ตารางกำกับทุกกราฟ (มีแล้ว) — ห้ามสลับลำดับ phase/สถานะจนสีคู่ติดกันซ้ำกลุ่มสีใกล้กัน (น้ำเงินกับเขียวน้ำทะเลแยกยาก) — CSS กลุ่ม `lab-rp-*` ท้ายกลุ่ม `lab-*` — ข้อมูลก่อน 9 ต.ค. 2026 มาจากยอดยกมา/ข้อมูลเดิม อาจไม่ครบ (โน้ตในหน้าภาพรวม) — preview: https://claude.ai/artifact/P4NZ5sgxpaNZJydDfc8N5E (ภาพหน้าจอจากข้อมูลทดสอบ)
  — **ปรับ 2026-12-21 (ผู้ใช้สั่ง 3 ข้อ):** (1) เส้นทางขั้นตอนบน Dashboard เหลือ 4 ช่อง Initiation 1–4 → Multiplication 5–9 → Rooting 10B → **ส่งมอบ** (การ์ด `is-s5` ยอดสะสม ขวด/ใบ ลิงก์ `#deliveries`; ไม่มี Hardening/Nursery แล้ว) (2) หน้า `#report/step1` (Initiation 1–4) และ `#report/transfer` (Multiplication 5–9, เพิ่ม 10A Mother stock เมื่อมีข้อมูล) เพิ่ม panel "แยกตามขั้น" (`stepPanel`: กราฟแท่งคู่ ขวดเข้า vs เสีย [% เสีย/ปนเปื้อน/นำไปย้าย/คงเหลือ อยู่ใน tooltip ตอน hover ไม่มีแท่ง % แยก; แท่งเสียสูงขั้นต่ำ 3px ผ่าน `minBar`] + ตาราง เข้า/นำไปย้าย/เสีย/ปนเปื้อน/%/คงเหลือตอนนี้) — ขวดเข้า: ขั้น 1 = `start_bottles` ของล็อตที่เริ่มในช่วง, ขั้นอื่น = `new_bottles` ของการย้ายเข้า + ยอดยกมา (`entries()`) ; `colChart` รับป้ายหมวดเองด้วย `o.cats` (3) เคยมี panel "เทียบขวดเสีย — เลือกขั้น" (dropdown เลือกขั้น + การ์ด/ตามสาเหตุ/ตามสายพันธุ์/กราฟรายเดือน) — **ผู้ใช้สั่งตัดออกทั้งหมด 2026-12-21 เพราะข้อมูลซ้ำกับกราฟ/ตารางเดิมของหน้า** (ตัดทีละส่วน: กราฟรายเดือน → ตารางสายพันธุ์ → ทั้ง panel) จึงไม่มี `#rp-loss-step`/`lossPanel` แล้ว ดูขวดเสียรายขั้นได้ที่ตาราง/ tooltip ของ "แยกตามขั้น" · **กราฟ `s1.monthly` ของหน้า Initiation (ทั้ง Dashboard และ `#report/step1`) เปลี่ยน 2026-12-21 (ผู้ใช้สั่ง) จาก "เพาะ vs รอด รายเดือน" เป็น "ก่อนย้าย vs หลังย้าย แต่ละขั้น (ขั้น 1–4)"** — แกน X = ขั้นที่ขวดถูกย้ายออก (`from_step`), ก่อน = `good_bottles`, หลัง = `new_bottles`, ไม่มีเดือน/ไม่มี dropdown, tooltip แสดงจำนวนครั้ง+อัตราเพิ่ม (อัตรารอดขั้น 1 ยังมีในการ์ดสรุป) · การ์ด "จำนวนล็อตตามสถานะ" (`s1.status`) อยู่เฉพาะ Dashboard — ผู้ใช้สั่งเอาออกจากหน้ารายละเอียด Initiation (เป็น Overview ไม่ใช่รายละเอียดของขั้น)
  — **รายงาน R&D ฉบับรวม (2026-12-22, ตาม `RND-REPORT-SPEC-ADDENDUM.md` + ต้นแบบ Artifact "รายงาน R&D LAB — ฉบับรวม"; ข้อความส่งต่อจากแท็บโครงเว็บ/Shell):** แบ่งไฟล์ — `lab/report.js` (แกน: ตัวกรอง/เส้นทาง/แท็บ/หน้าภาพรวมและหน้ารายละเอียดเดิม + `window.pslReportKit` ให้โมดูลอื่นใช้), `lab/report-loss.js` (แถบเทียบเป้า + กรอบ "ขั้นที่ 1 ไม่ปนเปื้อน vs ปนเปื้อน แยกสายพันธุ์" ในภาพรวม + แท็บ สูญเสียและปนเปื้อน), `lab/report-plan.js` (แท็บ ระยะเวลาและแผน + หน้าย่อย), `lab/report-recipe.js` (แท็บ สูตรอาหาร × สายพันธุ์ — แบบร่าง), **`lab/report.css` (CSS ใหม่ทั้งหมดของรายงานอยู่ที่นี่ ไม่แก้ `style.css` กลาง — ตามข้อ 7 ของภาคผนวก; ของ `.lab-rp-*` รอบแรกยังอยู่ท้าย style.css)** — โมดูลลงทะเบียนผ่าน `pslReportKit.register(key, {html(C, rest), after, resize})` (key: `overview` | `plan` | `loss` | `recipe`)
  — **แท็บ/เส้นทาง hash:** `#report` (ภาพรวม; เดิมชื่อ Dashboard) · `#report/plan` · `#report/loss` · `#report/recipe` · หน้ารายละเอียดของการ์ดเดิม `#report/step1|transfer|medium|rooting` (ปุ่ม "กลับภาพรวม") · หน้าย่อยของแท็บแผน `#report/plan/lots` · `#report/plan/lot/<รหัสล็อต>` · `#report/plan/step/<ขั้น>` (ซ่อนแท็บ, ปุ่ม "‹ กลับ" + Esc กลับหน้าแม่, จำ/คืนตำแหน่งเลื่อนใน `memo` — `lab.js route()` ไม่ scroll ขึ้นบนสำหรับ `#report` แล้ว)
  — **ตัวกรองส่วนกลาง:** สายพันธุ์ (หลายค่า + ค้นหา + "เลือกทั้งหมด" + จำนวนขวดที่เพาะข้างชื่อ เรียงมาก→น้อย — ขยาย `multiSelect()` ใน lab.js แบบเข้ากันได้: option มี `q`, host มี `data-search`) + เดือน + ปี — `calc()` ทำสำเนา `D` กรองสายพันธุ์ให้ทุกตารางที่ผูกล็อต (lots/moves/losses/deliveries/closures/lab_lot_opening/prod_receipts) และ `C.LOTS` (ledger) ; **`media_preps` ไม่ผูกสายพันธุ์ จึงไม่ถูกกรอง** ; ตัวเลข ณ ตอนนี้ (ขวดในแต่ละขั้น, ล็อตเทียบแผน, ล็อตเสี่ยง) ไม่ขึ้นกับเดือน/ปี ; ท้ายหน้า "ข้อมูลอัปเดตล่าสุด" = `max(created_at)` ของตารางข้อมูล (แปลงเวลาไทย) — ไม่มี created_at ใช้วันที่ล่าสุดของข้อมูลแทน
  — **เป้า KPI** อ่านจาก `rnd_kpi_targets` (Contamination ≤ 5%, Multiplication Rate ≥ 2 เท่า) แยกค่าจากข้อความ — **ไม่มีเป้า "สูญเสียรวม ≤ 10%" ในระบบ** (ในต้นแบบเป็นค่าสมมติ) จึงไม่ตัดสินถึง/ไม่ถึงเป้าและไม่วาดเส้นเป้านั้น ; ทุกอัตราแสดง n ; ตัวอย่างน้อย (ขั้น 1 เพาะ < 30 · heatmap/สูตร × สายพันธุ์ < 20 ขวด · สูตรฟอกฆ่าเชื้อ < 10 ล็อต) = ลายทแยง/สีเทา/จุดกลวง ไม่นำไปสรุป
  — **นิยามของกรอบขั้นที่ 1 (ตรงรายงาน Looker เดิม):** เพาะ = Σ start_bottles ของล็อตที่เริ่มในช่วง · ปนเปื้อน = ขวดเสียขั้น 1 ที่ `is_contamination` · ไม่ปนเปื้อน = เพาะ − ปนเปื้อน — นับตามสัปดาห์ที่เริ่มเพาะของล็อต (สัปดาห์เริ่มวันจันทร์; สัปดาห์ปัจจุบัน = ลายทแยง/จาง) ; เส้นสะสมแยกกราฟของตัวเอง (ห้ามแกนคู่) ; small multiples ใช้แกนตั้งเดียวกัน (สูงสุด 16 สายพันธุ์)
  — **แท็บ ระยะเวลาและแผน:** ตำแหน่ง = ledger ของ lab.js (`x.positions` รอบ × ขั้น: `firstIn`/`since`/`outs`/`opening`) ; แผนวัน/ขั้น = `PSL_PROCESS_PLAN.main.steps[k].days` (10A ไม่มีกำหนด) ; กฎแผนขยับตาม Actual: planOut = since + days · ผล = ย้ายจริง − planOut · ขั้นถัดไป (ฉายจากตำแหน่งที่ไกลสุดที่มีแผน) เข้าวันที่ planOut หรือ "วันนี้" ถ้าเกินแล้ว · วันที่สิ้นสุดของตำแหน่งที่ขวดหมด = วันล่าสุดของ ย้ายออก/ส่งมอบ/ขวดเสียที่ตำแหน่งนั้น · ล็อตหลายขั้นพร้อมกัน = แถวย่อย (lane) ใน Gantt และหลายแถวในตาราง · **ล็อตยอดยกมานับจากวันที่ยกมา** จึงเกินแผนมากกว่าความจริง (ข้อมูลจริงวันที่ทำ: เกือบทุกล็อตเป็นยอดยกมา → "เลยกำหนด 53 จาก 54 ล็อต" ตรงกับสถานะในหน้ารายการล็อต) และไม่นำไปคำนวณ "เวลาที่ใช้จริง เทียบแผน" · คอลัมน์ชื่อล็อตใน Gantt sticky (`width:max-content` บน `.rp-gwrap` จำเป็น)
  — **แท็บ สูญเสียและปนเปื้อน** (6 กล่อง): แนวโน้มรายสัปดาห์ (อัตรา = เสียในสัปดาห์ ÷ ขวดเข้าขั้น 1–9 ในสัปดาห์เดียวกัน, ตามวันที่เกิดเหตุการณ์) · จำนวนของเสียรายขั้น · heatmap สายพันธุ์ × ขั้น · ล็อตเสี่ยง (**เกณฑ์ที่ตั้งเอง ต้องให้ผู้ใช้ยืนยัน:** เสียหลายขั้น = มีขวดเสียใน ≥ 2 ขั้น; สูงกว่าสายพันธุ์ = ขวดเข้าล็อต ≥ 20 และอัตราเสีย ≥ 10% และ ≥ 2 เท่าของสายพันธุ์) · สูตรฟอกฆ่าเชื้อ (`rnd_lots.sterilization`) vs ปนเปื้อนขั้น 1 · ชนิดการสูญเสีย (`loss_type`) — **ตัดตามผู้ใช้:** เสียหลังย้ายกี่วัน, ปนเปื้อนตามรอบเตรียมอาหาร, แจ้งเตือนที่อ้างรอบเตรียมอาหาร ; ไม่ใส่คำอธิบายเชิงสาเหตุที่ไม่ได้มาจากข้อมูล
  — **กฎถาวรของหน้ารายงาน R&D (ผู้ใช้สั่ง 2026-12-23): ห้ามใส่ข้อความอธิบาย/นิยาม/เหตุผลที่มาจากคำสั่งที่ให้ Claude ลงบนหน้าเว็บ** (เช่น "ผู้บริหารถาม…", แถบ "อ่านรายงานนี้อย่างไร", หมายเหตุสูตรคำนวณ/เกณฑ์/ข้อจำกัดของข้อมูล) — ใส่ได้เฉพาะ legend ของกราฟ, จำนวนตัวอย่าง (n), ป้าย "ตัวอย่างน้อย", empty state, tooltip (`data-tip`/`title`), ข้อสรุปที่คำนวณจากข้อมูลจริง (เช่น "ขั้นที่เสียสูงสุดคือ…") และข้อเท็จจริงสั้นๆ ของข้อมูล; เกณฑ์ที่ตั้งเองให้ไว้ใน `title` ของ pill และใน CLAUDE.md เท่านั้น — สรุปบนสุดของแท็บ "ระยะเวลาและแผน" เป็น 4 การ์ด `L.tile()` (ล็อตที่กำลังเดิน / ตามกำหนด / เลยกำหนด / เลยกำหนดนานสุด)
  — **เพิ่มขวดเข้า Lot เดิม (2026-12-23, ผู้ใช้สั่ง — งานจริงทำ Lot เดิมเพิ่มในวันถัดไปได้ ไม่ต้องสร้าง Lot ใหม่ทุกครั้ง):** migration `0057_lab_lot_additions.sql` (**รันบน Supabase จริงแล้ว** ตรวจสิทธิ์แล้ว: anon เรียก RPC/เขียนตารางไม่ได้) = ตาราง `rnd_lot_additions` (อ่านสาธารณะ, เขียนผ่าน RPC เท่านั้น) + RPC `lab_add_lot_bottles(p_email,p_bu,p_lot,p_date,p_bottles,p_medium,p_note)` (Lot ที่ปิดแล้วเพิ่มไม่ได้, วันที่ต้องไม่ก่อนวันเริ่มเพาะ/ไม่เกินวันนี้) — ขวดที่เพิ่มเข้าขั้นเริ่มต้นของ Lot รอบ C0 (`ledger()` ใน lab.js รวมให้, `pslLab.startTotal(lotId)` = start_bottles + ที่เพิ่ม ใช้ในรายงาน) — UI: ปุ่ม "เพิ่มขวดเข้า Lot นี้" ในหน้า Lot + ฟอร์มสร้าง Lot เสนอ Lot เดิมของสายพันธุ์/ประเภทเดียวกันที่ยังเดินอยู่ — **กติกานับวัน (ผู้ใช้เลือก 2026-12-23):** ขวดแท็กรายใบไม่ได้ และการย้ายใช้เวลาหลายวัน จึงนับ `since` ของตำแหน่ง (Cycle × ขั้น) จาก **วันเข้าขั้นของชุดที่เก่าสุดที่ยังมีขวดเหลืออยู่** — `ledger()` เก็บชุดขวดเข้า/ออก (ย้าย/เสีย/ส่งมอบ ตัดชุดเก่าออกก่อน = FIFO, สมมติฐาน ไม่ใช่การติดตามรายขวด) ตำแหน่งที่มีหลายชุดมี `p.range` = [ชุดแรก, ชุดล่าสุด] แสดง "เข้าขั้น a – b (นับจากชุดแรก)" — ใช้ทั้งหน้า LAB และรายงาน (`p.since`); ย้ายขั้นและเพิ่มขวดใช้กติกาเดียวกัน — **เวลาตามแผน:** รายงาน/LAB ใช้เลขเดียว `PSL_PROCESS_PLAN.main.steps[k].days` (ตรงกับ Max ของ "ค่ามาตรฐานการผลิต" `BU102/planning-engine.js` defaults) ยังไม่ใช้ Min และไม่ได้อ่านค่าที่แก้ในหน้า Master (`plan_state`)
  — **ตารางเวลาตามแผน (Gantt, `drawGantt()` ใน `report-plan.js`, ผู้ใช้ส่งภาพต้นแบบ 2026-12-23):** เฟรมมีขอบ 3 คอลัมน์ — ซ้าย "ล็อต / จำนวนขวด" (sticky) · กลาง SVG แกนวันที่ (ป้าย "วันนี้ …" สีเข้มบนหัว, เส้นประแนวตั้ง) · ขวา "สถานะตามแผน" (pill `rr-pill` เกิน N วัน/อยู่ในแผน + แผนย้าย) — แถบ Actual ฟ้าอ่อน `--rp-past`, ขั้นปัจจุบัน indigo `--rp-cur`, เกินแผน = ช่วงหลังวันแผนเป็นเส้นจุดสีแดงบนแถบแดงอ่อน + ข้าวหลามตัดแดง, แถบแผนเทา `--rp-plan` บางใต้แถบ (3 สีนี้เป็นสีที่ผู้ใช้กำหนดจากภาพ ประกาศใน `#lab-report` ของ `lab/report.css`) — ใช้ร่วม 3 หน้า (ภาพรวมแท็บ/ล็อตทั้งหมด/หน้าล็อต) ผ่าน `gantt(kind)`
  — **แท็บ สูตรอาหาร × สายพันธุ์ (แบบร่าง):** อัตราเพิ่ม = Σ หลังย้าย ÷ Σ ก่อนย้าย ของการย้ายจากขั้น 5–9 จัดตาม `rnd_moves.medium` ; % รอด/ปนเปื้อน = ledger position (`medium`, `inQty`, `contam`, `other`) ของขั้น 5–9 / 10B ; แสดงรหัส M เท่านั้น (ลิงก์ `#media/<รหัส>`) ; ยังไม่ผ่านการปรับจากผู้ใช้
  — **Component ของรายงานใช้ของกลางทั้งหมด (ผู้ใช้สั่ง 2026-12-23 หลังเห็นปุ่ม "‹ กลับ" ผิดแบบ):** ปุ่มกลับหน้าย่อย = `button.adm-link.lab-back` + ลูกศร SVG (เหมือน "กลับภาพรวม"/หน้าอื่นของ LAB) · ป้ายสถานะ = `.rr-pill.is-ok|is-wip|is-fail|is-none` · ลิงก์เลขล็อต/"ดู ›" = `a.adm-link` · "ดูทั้งหมด ›" = `a.lab-rp-more` · สวิตช์ Phase/ตัวชี้วัด = `.org-mode-toggle` · ตัวเลือก = `.dept-focus-select.psl-select` (+ `multiSelect()`) · แท็บ = `.mini-tab-row` (ไม่ใส่ overflow บนจอกว้าง) · การ์ดตัวเลข = `L.tile()` — **ห้ามสร้างปุ่ม/ป้าย/ลิงก์ชนิดใหม่ในรายงาน** ต้องเช็คคลาสกลางก่อนเสมอ
  — **ที่ยังไม่ได้ทำ/ต้องถามผู้ใช้:** นำเข้าข้อมูล Looker เก่า (ม.ค.–พ.ค. 2026; ค่าอ้างอิง เพาะ 3,029 / ไม่ปนเปื้อน 1,746 / ปนเปื้อน 1,283) — **ยังไม่มีการตัดสินใจ ห้ามทำเอง** ; แจ้งเตือนเรื่องสายพันธุ์เสื่อม/ไม่พบสูตรผ่านเกณฑ์ในภาพรวมตัดออก (ผูกกับแท็บสูตร ยังเป็นแบบร่าง)
- **หน้า LAB: สร้าง Lot เลือกขั้นเริ่มต้นได้ + 10A/10B เป็นขั้นของ R&D ทุกจุด (2026-10-12, ผู้ใช้สั่ง "ใช้ได้ทุกตอน ตั้งแต่สร้าง และย้ายไปขั้นถัดไป"):**
  `supabase/migrations/0017_lab_start_step_10ab.sql` (**รันบน Supabase จริงแล้ว**, สำรองใน scratchpad `live-0017/`) — `rnd_lots.start_step` (null = ขั้นที่ 1; check 1–9/10A/10B),
  view `lab_lot_opening` ใช้ `coalesce(start_step,'1')` แทน '1' ตายตัว (Cycle C0 เสมอ), `lab_create_lot` พารามิเตอร์ที่ 10 `p_start_step` default '1' (ลบตัว 9 พารามิเตอร์) —
  `lab_move_step` ลำดับ = 1–9, 10A, 10B: ย้ายไปขั้นใดก็ได้ที่อยู่ถัดไปในลำดับ (9 → 10A/10B, 10A → 10B; **กลับคำจากเดิมที่ขั้นที่ 9 ไม่มี "ย้ายไปขั้นถัดไป"**),
  "ทำ Sub-Culture" (9/10A → ขั้นที่ 6 Cycle ถัดไป, สูงสุด C3) ยังอยู่, 10B ไม่มีขั้นถัดไป (ส่งมอบได้) — lab.js: `LAB_ORDER = STEPS`, Modal สร้าง Lot มี `#ln-step` "ขั้นเริ่มต้น",
  Log "สร้าง Lot" และ meta บอกขั้นเริ่มต้น — **`stepLabel()` ไม่แปลง 10A เป็น "10" แล้ว** (แสดง "ขั้นที่ 10A"/"ขั้นที่ 10B" ทั้งหน้า LAB; Report ยังแปลงเหมือนเดิม)
  — ตรวจตามคำถามผู้ใช้แล้ว: ขวดคงเหลือ = ผลรวมของแต่ละตำแหน่ง (ยอดยกมา + ขวดที่ได้จากการย้ายเข้า − ขวดที่นำมาย้ายออก − เสีย − ส่งมอบ) ไม่ได้รวมขวดที่ได้ในทุกขั้นซ้ำ
  (ข้อมูลจริง BS69-CN-S-100126-000 ย้าย 89 ขวดจากขั้นที่ 5 ได้ 100 ขวดในขั้นที่ 6 → ขั้นที่ 5 เหลือ 455, ขั้นที่ 6 = 100, 10B = 161; ตรงกับ `lab_position_balance` ฝั่งฐานข้อมูล)
  — "ขวดที่ผ่านมือ" ของการ์ดอัตราของเสียเป็นยอดสะสมขวดที่เข้าแต่ละขั้น (ตั้งใจ ใช้เป็นตัวหาร) ไม่ใช่ยอดคงเหลือ
- **หน้า LAB: จำนวนขวดตามสายพันธุ์ (`#varieties`, 2026-10-12, ผู้ใช้สั่ง "การ์ดจำนวน Lot ทั้งหมด ให้กดเข้าไปดูจำนวนขวดของแต่ละสายพันธุ์ที่มีอยู่ได้"):** การ์ด "จำนวน Lot ทั้งหมดใน LAB" มีปุ่ม `.rr-link-chip` "ดูจำนวนขวดตามสายพันธุ์" (`data-var-summary`) → หน้า `#lab-var` ใน `lab/index.html` (ปุ่มกลับ, หัว `.org-page-head`, ตาราง `.rr-panel` + `.rr-data-table.lab-var-table`) — `renderVarieties()` ใน lab.js รวม `remain` (ขวดคงเหลือจาก `ledger()`) ของ Lot ที่ `inLab` ตาม `variety_code`: คอลัมน์ สายพันธุ์ (ไทย + ชื่อวิทยาศาสตร์) / จำนวน Lot / กิ่งพันธุ์ / เมล็ด (ตาม `tissue_type`) / รวมขวดคงเหลือ / สัดส่วน + แถวรวม, เรียงขวดมาก→น้อย — ไม่มีตัวกรอง (ผู้ใช้ไม่ได้ขอ) — `route()` รองรับ hash `#varieties` — ไม่ต้องรัน SQL
- **หน้า LAB: ข้อมูลตั้งต้นครบในหน้ารายละเอียด Lot + ขั้นที่ 9 ไปต่อด้วยปุ่ม "เร่งราก" (2026-10-14, ผู้ใช้สั่ง 2 ข้อ):** (1) `#lab-lot-meta` แสดงครบทุกช่องที่กรอกตอนสร้าง Lot:
  สายพันธุ์/ประเภท/เริ่มเพาะ/ขั้นเริ่มต้น (แสดงเสมอ)/แหล่งที่มา/สูตรอาหารเริ่มต้น/ผู้สร้าง Lot + วันที่บันทึก ("ข้อมูลเดิม" ถ้าไม่มี `created_at`) และบรรทัดเต็ม (`.is-full`)
  "ฟอกฆ่าเชื้อ 1) สาร ความเข้มข้น · N นาที → 2) …" (`sterList()`) — ตรวจกับ Lot จริง DS62-TH-B-141026-060 แล้ว ข้อมูลฟอกฆ่าเชื้อบันทึกและแสดงถูกต้อง (2) `moveTargets()`:
  ขั้นที่ 9 ไปได้ทางเดียวคือ 10B (`ROOT_STEP`) — ปุ่มบนการ์ดตำแหน่ง/หัว Modal/ปุ่มบันทึกเป็น "เร่งราก" เมื่อปลายทางมีแค่ 10B (`isRooting()`, รวมขั้น 10A) —
  9 → 10A ผ่านปุ่มย้ายไม่มีแล้ว (วนเป็นแม่พันธุ์ใช้ "ทำ Sub-Culture" เหมือนเดิม) — ฝั่ง SQL (`lab_move_step`) ไม่ต้องแก้
- **หน้า LAB: ปุ่ม "ย้ายขั้น" ปุ่มเดียว + ส่งมอบได้ตั้งแต่ขั้นที่ 6 (2026-11-25, ผู้ใช้สั่ง — แทนที่ปุ่ม "เร่งราก"/"ทำ Sub-Culture"/"ย้ายไปขั้นถัดไป" ในหัวข้อก่อนหน้า):**
  การ์ดตำแหน่งมีปุ่ม "ย้ายขั้น" ปุ่มเดียว — `allTargets()` ใน `lab/lab.js` = ขั้นถัดไปในลำดับ (ขั้นที่ 9 → 10B เท่านั้น) + "ขั้นที่ 6 (Sub-Culture → Cycle ถัดไป)" เมื่ออยู่ขั้นที่ 9/10A และยังไม่ถึง C3
  — **ปลายทาง "ย้ายขั้น" ไม่มีขั้นที่ 10A แล้ว (ผู้ใช้สั่ง 2026-11-27 — เส้นทาง 10A = Sub-Culture → ขั้นที่ 6 รอบถัดไป)** — **ไม่ต้อง Sub ให้ถึงขั้นที่ 9:** ขั้นที่ 6–8 เลือก 10B (เร่งราก) ได้อยู่แล้ว และปุ่ม "ส่งมอบ" มีตั้งแต่ขั้นที่ 6 (`DELIVER_STEPS` = 6, 7, 8, 9, 10B) — ฐานข้อมูลไม่ต้องแก้ (`lab_deliver` ไม่จำกัดขั้น, `lab_move_step` ยอมให้ย้ายไปขั้นใดก็ได้ที่อยู่ถัดไป)
- **Production นอกห้อง LAB: จัดการกล้าไผ่ + จัดการวัสดุปลูก (2026-11-27, ผู้ใช้สั่ง "เริ่มทำจริง เฉพาะจัดการกล้าไผ่ กับจัดการวัสดุปลูก ก่อน ที่เหลือขอเช็คและเปลี่ยนอีกที"; ที่มา = ไฟล์ผู้ใช้ PSL102_UI_Preview.html ทำใหม่ด้วยโครงเว็บเรา, ร่างตกลงกัน 9 รอบ: https://claude.ai/artifact/Btj2y3cF1LH6AqNhgf5nSd):**
  `/production/` เมนูซ้าย 2 กลุ่ม: **จัดการกล้าไผ่** = รับจาก R&D (route `''`, production.js) / รับจาก Supplier `#sup` / ทะเบียนกล้าไผ่ `#reg` (+ `#batch/<id>`) — **จัดการวัสดุปลูก** = สต็อกวัสดุ `#stock` / เบิกใช้วัสดุ `#req` (หน้าอื่นทั้งหมดใน **`production/nursery.js`** ผ่าน `window.pslProd` ที่ production.js เปิดไว้; modal สร้างด้วย JS ครั้งแรกที่ใช้) — **ยังไม่ทำ (ผู้ใช้ขอเช็ค/เปลี่ยนก่อน):** โอน WIP→FG, แรงงาน & ค่าแรง, กลุ่มขาย (PO/สัญญา/ส่งกล้า/Invoice), Dashboard/Report
  — **รับเข้าเป็น Batch ทันที (2026-12-11, `0046_prod_receive_direct.sql` รันบน Supabase จริงแล้ว, ผู้ใช้สั่ง "รับเข้าทุกแบบทั้งจาก R&D และ Supplier เข้าเป็น Batch เลย") — แทนที่กติกาข้อ (1) และ (2) ด้านล่างที่เป็น "ตรวจรับเข้าสต็อกก่อนแล้วค่อยตั้ง Batch":**
  RPC `prod_receive_rnd` (= `prod_intake_rnd` + `prod_batch_from_rnd`) และ `prod_receive_supplier` (= `prod_intake_supplier` + `prod_batch_from_supplier`) ทำในทรานแซกชันเดียว (ผิด = ย้อนกลับทั้งหมด) — ของที่ผ่านเกณฑ์ใช้หมดทันที (คงเหลือในคลัง 0), ไม่ผ่านทั้งหมด = บันทึกการรับอย่างเดียวไม่สร้าง Batch (ต้องไม่ใส่จำนวน);
  หน้า `/production/` รับจาก R&D: ปุ่ม "รับเข้าเป็น Batch" modal เดียวมี ผลตรวจรับ + ตัดแยกเนื้อเยื่อ (เร่งราก 10B + แม่พันธุ์ขั้น 6 พร้อมสูตรอาหาร/ขนาดขวด — ใช้ `pslProdUI.mediaOptions` จาก nursery.js) ใบที่มีของผ่านเกณฑ์ต้องสายพันธุ์เดียวกัน; รับจาก Supplier: "รับกล้าเข้าเป็น Batch" = ผ่านเกณฑ์ → ถุงดำ 5 นิ้ว (ขั้น 15) หักตายตอนย้ายถุง;
  แท็บ "สต็อกรับเข้า" → "ประวัติการรับเข้า" (แถว `prod_receipts` RR-… / `prod_supplier_intakes` RS-… + Batch ที่ตั้ง) — ปุ่ม "นำของค้างเข้า Batch" (`openNewBatch`, ฟังก์ชันเดิม 4 ตัวยังอยู่) ในทะเบียนกล้าไผ่ โชว์เฉพาะเมื่อมีของค้างในคลังก่อน 0046 (ณ วันทำ: Supplier ค้าง 1 รายการ 1,000 ต้น) — **เลข migration ถัดไปคือ 0047**
  — **กติกาที่ผู้ใช้กำหนด:** (1) **การรับ = ตรวจเกณฑ์ → "สต็อกรับเข้า" ยังไม่เป็น Batch** — รับจาก R&D = `prod_intake_rnd` (แถว `prod_receipts` ที่ `batch_id` ว่าง + `intake_no` RR-YYMM-NNN; `received` = ผ่าน, `rejected` + `reject_reason` = ไม่ผ่าน นับเป็นเสียตอนรับ; ปิดใบ/รับบางส่วน/ตีกลับเหมือนเดิม — ยอดตรวจรับของใบ = ผ่าน + ไม่ผ่าน) · รับจาก Supplier = `prod_supplier_intakes` (RS-YYMM-NNN, supplier/สายพันธุ์ [รหัสในทะเบียนหรือชื่อที่พิมพ์]/มาส่ง/ไม่ผ่าน/สาเหตุ/ต้นทุนต่อต้น) — **`prod_receive` (รับแล้วเป็น Batch ทันที) ถอนสิทธิ์แล้ว**; Batch เดิมช่วงทดสอบ = `prod_batches.kind 'legacy'` (ดูได้ ทำกิจกรรมไม่ได้)
  (2) **Batch (`prod_batches`, PB-YYMM-NNN ลำดับร่วมกับของเดิม) ตั้งตอนนำสต็อกรับเข้าไปใช้ — รวมหลายรายการรับได้ (สายพันธุ์เดียวกัน)** `prod_batch_sources` บอกที่มา (receipt / intake / parent batch + qty + lost) — **ตั้ง Batch ที่หน้าทะเบียนกล้าไผ่เท่านั้น (ผู้ใช้สั่ง 2026-11-27):** ปุ่มหลัก "รับเข้ากระบวนการ" ที่หัวตาราง "รายการ Batch" (`data-act=new-batch` → `openNewBatch()` ใน nursery.js) เปิด Modal `#nr-new-modal`: เลือกแหล่ง (กล้าไผ่จาก R&D / ตุ้มตอนจาก Supplier) → สายพันธุ์ (จากของในคลังรับเข้า) → ใส่จำนวนต่อรายการรับ (ไม่ต้องใช้ทุกรายการ); หน้ารับจาก R&D / รับจาก Supplier เหลือแค่ตรวจรับ + รายการคงเหลือในคลัง (ไม่มีช่องติ๊ก/ปุ่มตั้ง Batch แล้ว มีลิงก์ไปทะเบียน) — จาก R&D (`prod_batch_from_rnd`, **แก้ใน `0039_prod_rnd_cutting.sql` รันแล้ว**) = **ตัดแยกเนื้อเยื่อ**: ใช้ X ขวดจากคลัง (ใช้หมด) → "ตัดแยกได้ทั้งหมด" Y ขวด → เร่งราก `root` (ขั้นที่ 10B, สูตรอาหารเร่งราก) + แม่พันธุ์ `kind mother` (ขั้นที่ 6, C0, **สูตรอาหารเลี้ยงต้น** `p_mother_medium`/`p_mother_size`) = Y (ไม่มี "เสีย" แล้ว); ขวดต้นทางกระจายให้ 2 Batch ตามสัดส่วน (Batch ที่ไม่ได้ส่วนแบ่งมีแถว qty 0 — check `qty + lost > 0` ถูกยกเลิก); จาก Supplier = เปลี่ยนถุง (`prod_batch_from_supplier`) = `bag` **ขั้นที่ 15 (ถุงดำ 5 นิ้ว) ทีเดียว ไม่ผ่าน 3 นิ้ว (ผู้ใช้สั่ง 2026-12-02 — ฟอร์มมีตัวเลือกเดียว; ฐานข้อมูลยังรับ 14 ได้)** หักตายตอนย้ายถุง
  (3) **แม่พันธุ์ทำในห้อง LAB ของ Production** — ย้ายขั้น 6→7→8→9, จากขั้นที่ 9 วน Sub-culture กลับขั้นที่ 6 รอบถัดไป (ถึง C3), **เลือกสูตรอาหารทุกครั้ง** (dropdown รหัส M จาก `rnd_media` จัดกลุ่ม Type), ขวดที่ได้เพิ่มได้ — **แบ่งไปเร่งรากได้ตั้งแต่ขั้นที่ 6** (`prod_split_root` = ตั้ง Batch เร่งรากใหม่ parent_batch = แม่พันธุ์); เร่งราก 10B→11→…→15, เปลี่ยนถุง 14→15 (ข้ามขั้นไปข้างหน้าได้, ถอยไม่ได้) — **ย้ายขั้นย้ายทั้ง Batch** (ต้องการแยกส่วน = แบ่งเป็น Batch ใหม่) — **FG = ขั้นปลายทาง `FG` (พร้อมส่ง) ของ Batch เร่งราก/เปลี่ยนถุง — กดปุ่ม "เปลี่ยนเป็น FG" ที่แถวในทะเบียนกล้าไผ่ (หรือ "ย้ายขั้น" → FG ในหน้า Batch) ได้จากทุกขั้น ไม่ต้องครบขั้นที่ 15 (ผู้ใช้สั่ง 2026-12-02; `0045_prod_fg_step.sql` รันแล้ว = `prod_steps` เพิ่ม 'FG', ใช้ `prod_move_batch` เดิม; แม่พันธุ์ไม่มี FG)** — หน้าโอน FG→ขาย ยังไม่ทำ
  (4) **ดูแล & ตรวจเติบโตเป็น activity ของ Batch ในทะเบียน** (ไม่มีเมนูแยก — ผู้ใช้ตกลง): `prod_batch_events` kind move/loss/care/audit — ดูแล (`prod_record_care`, หัวข้อพิมพ์ใหม่ได้ + ชม./วัน, **ติ๊กหลาย Batch ในทะเบียนบันทึกพร้อมกันได้**), ตรวจการเติบโต (`prod_record_audit`, เกณฑ์ชื่อ/ค่า/ผ่าน เพิ่มเกณฑ์ได้, ผ่านทุกเกณฑ์ = `passed`), ต้นตาย (`prod_record_loss`) — คงเหลือ = ตั้งต้น + Σ(ได้ − นำมาย้าย) − ตาย − ที่แบ่งไป Batch อื่น (`prod_batch_left`; หน้าเว็บคำนวณกติกาเดียวกัน)
  (5) **QR สแกนด้วยกล้องแท็บเล็ต:** ปุ่ม "สแกน QR Batch" ในทะเบียน — `getUserMedia` กล้องหลัง + `BarcodeDetector` ถ้ามี ไม่งั้นโหลด `jsqr@1.4.0` (jsdelivr) ตอนกด; อ่าน `PB-YYMM-NNN` จากข้อความ → `#batch/<id>`; พิมพ์รหัสเองได้ — "ป้าย QR" ในหน้า Batch = `qrcode-generator@1.4.4` (โหลดตอนกด) สร้าง QR ของลิงก์ `…/production/#batch/<id>` เปิดหน้าต่างใหม่แล้ว `print()` (ต้องอนุญาต pop-up)
  (6) **Project ID ในไฟล์ต้นฉบับ = เลข Batch** (ผู้ใช้ตกลง) — ใบเบิกผูก Batch ได้ (ไม่บังคับ)
  (7) **วัสดุปลูก:** `prod_materials` (รหัส A-Z0-9-_ ตัวพิมพ์ใหญ่, หน่วย, ขั้นต่ำ, ปิดใช้งานได้ ลบไม่ได้) + `prod_material_moves` (opening/in/out) — คงเหลือ = Σ in/opening − out; ใบเบิก `prod_requisitions` (RQ-YYMM-NNN, รออนุมัติ/อนุมัติแล้ว/ไม่อนุมัติ) — **อนุมัติได้เฉพาะหัวหน้าการผลิต = สิทธิ์ใหม่ `prod_approve` "อนุมัติ Production (หัวหน้าการผลิต)"** (`prod_decide_request` ตรวจ `prod_approver_name`, อนุมัติ = ตัดสต็อกทันทีถ้าพอ, ไม่อนุมัติต้องมีเหตุผล; `prod_whoami.can_approve`) — **ช่องติ๊ก `prod_approve` ใน `PERM_DEFS` ของหน้า Admin + Role "หัวหน้าการผลิต" เป็นงานของแท็บ Admin (แจ้งผู้ใช้แล้ว)**
  — **ฐานข้อมูล `supabase/migrations/0038_prod_nursery.sql` (รันแล้ว, สำรอง prod_receipts/prod_batches/rnd_deliveries/app_role_perms ใน scratchpad `live-0038/`):** ตารางใหม่อ่านได้เฉพาะ `authenticated` (ไม่ใช่สาธารณะ), เขียนผ่าน RPC เท่านั้น; RPC ทุกตัวตรวจ `prod_resolve_email(p_email)` (prod_entry ของบัญชีที่ล็อกอิน) + advisory lock `prod_stock`/`prod_material` + audit_log หมวด production; helper (`prod_next_no`, `prod_*_left`, `prod_batch_pos`, `prod_new_batch` ฯลฯ) ไม่ grant ใคร — ทดสอบทุก flow + กรณีผิดใน transaction ที่ rollback กับฐานข้อมูลจริงก่อนรัน, ตรวจหลังรัน: anon เรียก RPC/อ่านตารางใหม่ = 42501
  — CSS `pd-*` (layout): `.pd-steps` (แถบขั้นตอนของ Batch), `.pd-recv-3`, `.pd-audit-row`, `.pd-scan`, `.pd-src` — preview ด้วยฐานข้อมูลจำลอง: https://claude.ai/artifact/A4R2HpYXVsFzrghRkZ7d9F
  — **จัดการอาหารพืช + เตรียมวัสดุปลูก + สูตรดิน (2026-11-30, ผู้ใช้สั่ง + ตอบ: ใช้สูตรชุดเดียวกับ R&D / ตัดสต็อกตอนอนุมัติใบเบิก / สูตรดินตั้งโดยหัวหน้าสายการผลิตนอกห้องทดลอง / การเตรียมบันทึกอย่างเดียว ไม่ผูก Batch):**
  เมนูซ้าย 3 กลุ่ม: จัดการกล้าไผ่ (rnd/sup/reg) · **จัดการอาหารพืช** = สต็อกสารอาหาร `#chem` / เบิกใช้สารอาหาร `#chemreq` / เตรียมอาหารพืช `#fprep` · **จัดการวัสดุปลูก** = สต็อกวัสดุ `#stock` / เบิกใช้วัสดุ `#req` / เตรียมวัสดุปลูก `#sprep` / สูตรดิน `#soil`
  — **สต็อก/ใบเบิกสารอาหาร = ตาราง/RPC/การอนุมัติชุดเดียวกับวัสดุ** แยกด้วย `prod_materials.kind` ('material'|'chem', ตั้งตอนเพิ่ม Item เปลี่ยนไม่ได้) — `renderStock(kind)`/`renderReq(kind)`/`openMaterial(code, kind)`/`openReq(kind)` ใน nursery.js (ป้ายคำตาม `MK`); `prod_save_material` เพิ่มพารามิเตอร์ท้าย `p_kind`
  — **`production/plant.js`** (โหลดหลัง nursery.js, ใช้ `window.pslProdUI` ที่ nursery.js เปิด; nursery route ส่งต่อ hash ที่ไม่รู้จักให้ `pslProdPlant.route`):
  **เตรียมอาหารพืช** = หน้าเต็มแบบเดียวกับหน้าเตรียมอาหารของ LAB (สูตร rnd_media รหัส M → เช็คลิสต์สารตามสูตร × ลิตร → จุดควบคุม pH [สอบเทียบ/ก่อน/สาร/หลังปรับในช่วงของสูตร] → เติมวุ้น, ขนาดขวด/มล.ต่อขวด/จำนวนขวด, แบบร่างใน localStorage `psl-prod-fprep-draft:<อีเมล>:<new|edit:เลขที่>`)
  → ตาราง `prod_media_preps` (**PF-YYMM-NNN**, คนละตารางกับ `rnd_media_preps` ของ LAB) ผ่าน RPC `prod_save_media_prep` (กติกาเดียวกับ `lab_save_prep`, ใช้ `lab_recipe_scale`) — หน้า `#fprep` / `#fprep-new` / `#fprep/<id>` / `#fprep-edit/<id>`
  — **สูตรดิน** `prod_soil_recipes` (รหัส **S1, S2, …** ออกอัตโนมัติ; ชื่อ, ปริมาณที่ได้ต่อสูตร + หน่วย, ส่วนประกอบ [{name, amount, unit, material = รหัสวัสดุปลูกในสต็อก ไม่บังคับ}], ใช้งาน/ปิด, หมายเหตุ) — `prod_save_soil_recipe(p_bu, p_old_code, p_data)` / `prod_delete_soil_recipe(p_bu, p_code, p_reason)`
  (ลบได้เฉพาะสูตรที่ยังไม่เคยเตรียม) ตรวจ **สิทธิ์ใหม่ `prod_soil_recipe` "ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)"** (ราย BU, constraint + `admin_perm_label` แล้ว; `prod_whoami.can_soil_recipe`) — คนอื่นดูสูตรได้อย่างเดียว
  — **ช่องติ๊กใน `PERM_DEFS` ของหน้า Admin + Role "หัวหน้าสายการผลิตนอกห้องทดลอง" เป็นงานของแท็บ Admin (แจ้งผู้ใช้แล้ว)**
  — **เตรียมวัสดุปลูก** `prod_soil_preps` (**SP-YYMM-NNN**): เลือกสูตรดิน + ปริมาณ (หน่วยของสูตร) → เช็คลิสต์ส่วนประกอบ = สูตร × ปริมาณ ÷ ปริมาณที่ได้ต่อสูตร (ต้องติ๊กครบ) → `prod_save_soil_prep`; เก็บส่วนประกอบที่ใช้ไว้ในแถว (แก้สูตรทีหลังไม่กระทบ), หน้าเต็ม + แบบร่างเหมือนเตรียมอาหาร
  — การเตรียมทั้งสองแบบ**ไม่ตัดสต็อกและไม่ผูก Batch** (สต็อกตัดตอนหัวหน้าการผลิตอนุมัติใบเบิก) — ตารางใหม่อ่านได้เฉพาะ authenticated, เขียนผ่าน RPC เท่านั้น (ตรวจแล้ว anon = 42501) — CSS `.pd-soil-rows` (แถวส่วนประกอบใช้ `.lab-med-row`)
- **หน้า LAB: สูตรอาหาร (Master Data) — แท็บ "สูตรอาหาร" ในลิงก์เดียวกับหน้าจัดการ Lot (2026-10-15, ผู้ใช้สั่ง 4 ข้อ + อนุมัติแบบ + ตอบ 3 คำถาม "ใช้ตามที่เสนอ"):**
  เมนูบนสุดของ `/lab/` = `.mini-tab-row.lab-app-tabs` ("จัดการ Lot" `#` / "สูตรอาหาร" `#media`, sync ใน `route()` ของ lab.js) — โค้ดอยู่ **`lab/media.js`** (โหลดหลัง lab.js,
  ใช้ `window.pslLab` ที่ lab.js เปิดไว้: data/lots/me/reload/helper; lab.js เรียก `window.pslMedia.route(hash)` และ media.js route เองตอนโหลดถ้าเปิดตรงที่ `#media` เพราะข้อมูลอาจโหลดเสร็จก่อนไฟล์นี้)
  — `#media` (`#lab-media`): การ์ด 4 ใบ (สูตรทั้งหมด/ข้อมูลสูตรครบ = มี pH+สาร/กำหนดความเหมาะสมแล้ว/สูตรที่ใช้อยู่ใน LAB ตอนนี้) + แท็บ "รายการสูตรอาหาร" (ค้นหา, `.psl-multi` ขั้น/สายพันธุ์ที่เหมาะ,
  สถานะ, เรียงชื่อ/จำนวน Lot) / "สรุปตามสายพันธุ์และขั้นตอน" (เมทริกซ์ สูตร × ขั้น 1–10B: ช่องฟ้า = กำหนดว่าเหมาะ, ตัวเลข = ใช้จริง เลือกแสดง จำนวน Lot/ขวดที่ผ่านมือ/อัตราปนเปื้อน/อัตราขยาย,
  กรอบส้ม = ใช้จริงนอกที่กำหนด, กรองสายพันธุ์) — `#media/<ชื่อสูตร>` (`#lab-medium`): การ์ด pH/ปริมาตรต่อขวด/ปริมาตรเตรียมต่อครั้ง (+ จำนวนขวดต่อครั้ง)/ใช้กับ Lot, ตารางส่วนประกอบ
  (คำนวณ "ปริมาณต่อการเตรียม N ลิตร" = ความเข้มข้นต่อลิตร × ลิตร), เหมาะกับ (ขั้น/สายพันธุ์/หมายเหตุ), ตาราง "ผลการใช้งานจริง" ราย สายพันธุ์ × ขั้น พร้อมป้าย ตามที่กำหนด/นอกที่กำหนด —
  **"ใช้จริง" ไม่ได้เก็บแยก** คำนวณจากตำแหน่งขวดใน `ledger()` (ยอดยกมา/สร้าง Lot/ย้ายขั้น ที่มี `medium`) ของทุก Lot; อัตราขยาย = ขวดที่ได้ ÷ ขวดที่ย้ายออกจากตำแหน่งที่ใช้สูตรนั้น —
  Modal `#lab-med-modal` สร้าง/แก้ไข: ชื่อ (+ "ตั้งชื่อตามส่วนประกอบ"), รหัส (เช่น M2/M28 — ผู้ใช้กรอกเอง), สูตรพื้นฐาน, pH, ปริมาตรต่อขวด (มล.), ปริมาตรที่เตรียมต่อครั้ง (ลิตร),
  สารที่เติมหลายแถว (`.lab-med-row` ประเภท/สาร/ปริมาณ/หน่วย mg/L·g/L·mL/L·%), ขั้นที่เหมาะ, สายพันธุ์ที่เหมาะ ("ทุกสายพันธุ์" = `'*'` เลือกคู่กับรายตัวไม่ได้), หมายเหตุ, ใช้งาน/ปิดใช้งาน —
  ไม่มีลบสูตร (ปิดใช้งานแทน) — ผู้แก้ได้ = ทุกอีเมลที่กรอกข้อมูล LAB ได้ (`me.canWrite`; ผู้ดูไม่เห็นปุ่ม) — **เชื่อมหน้าจัดการ Lot:** dropdown สูตรใน Modal สร้าง Lot/ย้ายขั้น
  (`mediumOptions()` ใน lab.js) ขึ้น `<optgroup>` "แนะนำ · สายพันธุ์ · ขั้นที่ N" (`mediumFits()` = ขั้นตรง และสายพันธุ์ตรงหรือ `'*'`) ก่อน "สูตรอื่น", ซ่อนสูตรปิดใช้งาน (ยกเว้นค่าเดิม), ต่อท้าย pH
  — **SQL `supabase/migrations/0018_lab_media_master.sql` (รันบน Supabase จริงแล้ว 2026-10-15, สำรองใน scratchpad `live-0018/`):** `rnd_media` + `code` (unique ไม่สนตัวพิมพ์)/`base`/`ph`
  (0–14)/`batch_l`/`fill_ml`/`ingredients jsonb [{kind,name,amount,unit}]`/`fit_steps text[]`/`fit_varieties text[]`/`note`/`active`/`updated_at`/`updated_by` — แยกสูตรพื้นฐาน+สารของ 28 สูตรเดิม
  จากชื่อ (pH/ปริมาตร/ความเหมาะสมว่าง รอ LAB กรอก) — RPC `lab_save_medium(email, bu, old_name, data)` (ตรวจ `lab_resolve_email`, เปลี่ยนชื่อ = แก้ `rnd_lots.start_medium`/`rnd_moves.medium`
  ทุกแถวตาม, audit_log "สร้าง/แก้ไขสูตรอาหาร" เก็บ before/after) — anon execute ได้โดยตั้งใจ (ด่านคืออีเมลเหมือน RPC lab_* อื่น) — **รันผ่าน Management API ต้องแปลงเป็น ASCII:** ข้อความไทย
  → `U&'…'` และ `raise exception U&'…'` ใช้ไม่ได้ (ต้องเป็น literal ธรรมดา) จึงเขียนเป็น `raise exception using message = format(U&'…%s…', args)` — ไฟล์ใน repo เป็นภาษาไทยปกติ (รันใน SQL Editor ได้ตรง)
  — ทดสอบ: Playwright กับฐานข้อมูลจำลอง (สร้าง/แก้ไข/เปลี่ยนชื่อ/validation/optgroup แนะนำ/มือถือ) + กับข้อมูลจริง (stub แค่ด่านอีเมล) — preview: https://claude.ai/artifact/3HfmPC7f3dHxE2Sy3pyAF6
- **หน้า LAB ▸ สูตรอาหาร: แท็บ "การเตรียมอาหาร" (2026-10-20, ผู้ใช้สั่ง 2 ข้อ + ตอบ: แท็บแรกสุด / สร้างสูตรใหม่จากช่องเลือกสูตรได้ / ตัดยอดจากการบันทึกใน LAB /
  เอา "ปริมาตรที่เตรียมต่อครั้ง" ออกจากสูตร / ไม่มีวันหมดอายุ):** แท็บใน `#media` = "การเตรียมอาหาร" (ค่าเริ่มต้น) / "รายการสูตรอาหาร" / "สรุปตามสายพันธุ์และขั้นตอน" —
  **รายการสูตร = master data อย่างเดียว** (ไม่มีปริมาตรเตรียมต่อครั้ง/คอลัมน์ปริมาณที่ต้องชั่ง; `rnd_media.batch_l` เหลือในตารางแต่ฟอร์มไม่ส่งแล้ว — `lab_save_medium` คงค่าเดิมถ้าไม่ส่ง key)
  — **`supabase/migrations/0024_lab_media_preps.sql` (รันบน Supabase จริงแล้ว):** ตาราง `rnd_media_preps` (เลข `MP-YYMM-NNN` ตามเดือนวันที่เตรียม, สูตร FK `rnd_media(name)`,
  วันที่เตรียม [ย้อนหลังได้ `backdated`, อนาคตไม่ได้], ปริมาตร ลิตร, ขนาดขวด 4/8/12 oz, มล./ขวด, จำนวนขวด, pH, ผู้เตรียม, หมายเหตุ, public read) + `rnd_moves.prep_id` / `rnd_lots.start_prep_id`
  — **ใช้ไปแล้ว = ผลรวมขวดที่ได้ (`new_bottles`) ของการย้ายขั้น + ขวดเริ่มต้นของ Lot ที่อ้างใบนี้** (คงเหลือ = ขวดที่เตรียม − ใช้ไป; ไม่เก็บแยก) — RPC `lab_save_prep` (สร้าง/แก้ไข;
  ใบที่ถูกใช้แล้วเปลี่ยนสูตร/ขนาดขวดไม่ได้, ลดขวดต่ำกว่าที่ใช้ไม่ได้, เลื่อนวันเตรียมไปหลังการใช้ครั้งแรกไม่ได้), `lab_delete_prep` (เฉพาะใบที่ยังไม่ถูกใช้), audit ทุกครั้ง —
  `lab_create_lot`/`lab_move_step` มีพารามิเตอร์ท้าย `p_prep default null` (ไม่บังคับ) → `lab_prep_take` (internal) ตรวจ สูตรตรง/ขนาดขวดตรง/วันที่ไม่ก่อนวันเตรียม/ขวดพอ (advisory lock)
  — เปลี่ยนชื่อสูตรแก้ `rnd_media_preps.medium` ตามด้วย — **หน้าเว็บ (`lab/media.js`):** ตาราง (ค้นหา/สูตร/สถานะ ใช้หมดแล้ว·กำลังใช้·ยังไม่ได้ใช้ + เดือน/ปี) → `#prep/<id>` (การ์ด 4 ใบ,
  รายการที่ใช้พร้อมลิงก์ Lot, ปริมาณสารที่ต้องชั่งตามปริมาตรที่เตรียม, ปุ่มแก้ไข/ลบ) — Modal `#lab-prep-modal` แนะนำจำนวนขวด = ลิตร × 1000 ÷ มล./ขวด (จนกว่าจะพิมพ์เอง), ตัวเลือก
  "+ สร้างสูตรใหม่…" เปิด `#lab-med-modal` ซ้อน แล้วเลือกสูตรใหม่ให้ในฟอร์มเตรียมเมื่อบันทึกสำเร็จ — **Modal สร้าง Lot / ย้ายขั้น (`lab/lab.js`)** มีช่อง "อาหารที่เตรียมไว้" (`#ln-prep`/`#mv-prep`):
  เฉพาะใบของสูตรที่เลือก ที่เตรียมไม่หลังวันที่บันทึกและยังเหลือขวด, เลือกใบเก่าสุดให้ก่อน, ย้ายขั้นแล้วขนาดขวดใหม่ตั้งตามใบ, ขวดเกินคงเหลือขึ้น error — ข้อมูลเก่า/ไม่เลือกใบ = ไม่ตัดยอด
- **[ถูกแทนที่ด้วยหัวข้อ "ตั้งสูตรอาหาร" (0032/0033) — ผู้เตรียมสร้างสูตรเองไม่ได้แล้ว, เก็บไว้เป็นประวัติ]** **การเตรียมอาหารบันทึกสารที่ใส่จริง + สูตรอาหารเกิดจากการเตรียม (ดูอย่างเดียว) (2026-10-20, ผู้ใช้สั่ง + ตอบ 4 ข้อ: ปริมาณที่ใส่จริง /
  ส่วนผสมต่าง = สูตรใหม่ / สูตรแนะนำจากประวัติการใช้จริง / สูตรเดิม 28 สูตรแสดงต่อ):** **`supabase/migrations/0025_media_from_preps.sql` (รันบน Supabase จริงแล้ว,
  สำรอง rnd_media/rnd_media_preps ใน scratchpad `live-0025/`)** — `rnd_media_preps.base`/`ingredients` ([{kind,name,amount,unit: mg|g|mL}] ตามลิตรที่เตรียม),
  `rnd_media.source` ('prep' = สร้างจากการเตรียม, null = สูตรเดิม) — `lab_save_prep` รับ `new_medium`/`code`/`base`/`ingredients`: สูตรเดิมต้อง**ส่วนผสมตรง**
  (`lab_media_same`: สูตรพื้นฐานเท่ากัน + สารชุดเดียวกัน ความเข้มข้นต่อลิตรต่างไม่เกิน 1% — **น้ำตาล/วุ้น (kind carbon/gel) ไม่นับเป็นตัวตนของสูตร**, ชื่อสารเทียบแบบตัดช่องว่าง/ไม่สนตัวพิมพ์)
  ไม่ตรง → error ให้บันทึกเป็นสูตรใหม่; `new_medium` → สร้างแถว rnd_media (ส่วนประกอบ = ปริมาณ ÷ ลิตร ไม่รวมน้ำตาล/วุ้น) แต่ถ้าส่วนผสมตรงกับสูตรที่มีอยู่ → error ให้เลือกสูตรนั้น —
  แก้ไขการเตรียมที่สร้างสูตรเองและสูตรยังไม่มีอะไรอื่นใช้ = ส่วนประกอบของสูตรแก้ตาม (แก้เลขพิมพ์ผิด); สูตร source='prep' ที่ไม่มีการเตรียม/Lot/ย้ายขั้นอ้างถึงแล้วถูกลบเอง
  (`lab_media_drop_orphan`) — **`lab_save_medium` ถอนสิทธิ์ทุก role แล้ว (สูตรแก้จากเว็บไม่ได้)** — หน้าเว็บ (`lab/media.js`): Modal เตรียมอาหาร = สูตร (รายการ + "สูตรใหม่ (ตั้งชื่อเอง)"),
  ช่องชื่อสูตรใหม่/รหัส (`#pf-new`, ตั้งชื่อตามส่วนผสมให้เอง) โผล่เมื่อส่วนผสมต่างจากสูตรที่เลือก, สูตรพื้นฐาน, แถวสาร (ประเภท/สาร/ปริมาณ/หน่วย) — เลือกสูตรแล้วเติมสารจาก
  **การเตรียมครั้งล่าสุดของสูตรนั้น** (รวมน้ำตาล/วุ้น, ไม่มีก็ใช้ส่วนประกอบของสูตร) คูณตามลิตร จนกว่าจะแก้แถวเอง, บรรทัด "ต่อลิตร: …" และ `#pf-match` บอกสถานะ ตรงกับสูตร / สูตรใหม่ /
  มีสูตรนี้แล้ว (+ ปุ่ม "ใช้สูตรนี้") / แก้สูตร — `#pf-match` เขียนใหม่เฉพาะเมื่อข้อความเปลี่ยน (ไม่งั้นปุ่มถูกแทนที่ระหว่างคลิกเพราะ blur → change) —
  **รายการสูตร/รายละเอียดสูตรดูอย่างเดียว:** ไม่มีปุ่มสร้าง/แก้สูตร (ลบ `#lab-med-modal`), คอลัมน์ ส่วนประกอบ (ต่อลิตร) / การเตรียม (ครั้ง, ล่าสุด, เหลือ) / ใช้กับขั้น / ใช้กับสายพันธุ์ / ใช้กับ Lot
  (จากตำแหน่งขวดจริง), ตัวกรอง ขั้นที่ใช้/สายพันธุ์ที่ใช้/การเตรียม — หน้ารายละเอียดสูตรมี "ประวัติการเตรียม" (สารที่ใส่ทุกครั้ง), pH/ปริมาตรต่อขวดจากการเตรียมล่าสุด — เมทริกซ์สรุปเหลือแค่ "ใช้จริง"
  (ไม่มี "กำหนดว่าเหมาะ") — `fit_steps`/`fit_varieties` ไม่ใช้แล้ว: Modal สร้าง Lot/ย้ายขั้นจัดกลุ่ม **"เคยใช้ · สายพันธุ์ · ขั้นที่ N"** จากประวัติการใช้จริง (`mediumUsedFor()` ใน lab.js)
  และต่อท้ายตัวเลือกด้วย "เตรียมไว้ N ขวด" — หน้ารายละเอียดการเตรียมแสดง "สารที่ใส่" (ปริมาณจริง + ต่อลิตร)
- **หน้ากรอกข้อมูลเข้าระบบด้วย "เลือกชื่อ + รหัสพนักงาน 6 หลัก" แทนอีเมลอย่างเดียว (2026-10-20, ผู้ใช้สั่ง — แท็บเล็ตกลางใช้ร่วมกัน, เจ้าหน้าที่ < 10 คน):**
  `/entry/`, `/lab/`, `/production/` ใช้ **`entry/staff-auth.js`** ตัวเดียว (`window.pslStaff`): หน้า login = ปุ่มชื่อเจ้าหน้าที่ (RPC `lab_login_list`, ทีมตามหน้า; Portal = ทุกทีม)
  → ช่องรหัส 6 หลัก (ครบ 6 ตัวส่งเอง) → `signInWithPassword` — ลิงก์ "เข้าด้วยบัญชีผู้ใช้ (อีเมล + รหัสผ่าน)" สำหรับ Admin/ผู้มีสิทธิ์ตาม Role —
  client แยกจากเว็บหลัก (`storageKey: 'psl-staff-auth'`, ไม่แก้ supabase-client.js; อ่าน URL/key จาก `window.sb`) จึงเปิด LAB/Production จาก Portal ในแท็บใหม่ได้ไม่ต้องเข้าใหม่ —
  **อยู่ในระบบค้างไว้จนกว่าจะกด "ออกจากระบบ" เอง** (ผู้ใช้สั่ง 2026-10-20 — เดิมออกอัตโนมัติเมื่อไม่ใช้งาน 5 นาที, ลบแล้ว; ออกจากแท็บหนึ่ง = ทุกแท็บกลับหน้า login), ปุ่ม "ออกจากระบบ" แทน "เปลี่ยนอีเมล" —
  ชื่อ/สิทธิ์มาจาก RPC `lab_whoami`/`prod_whoami` (อ่านจาก session) — **บัญชีของเจ้าหน้าที่** (`supabase/migrations/0020_staff_accounts.sql`, **รันบน Supabase จริงแล้ว**, สำรองใน scratchpad `live-auth/`):
  `lab_staff.user_id`/`login_email` — เพิ่มแถว `lab_staff` แล้ว trigger สร้างบัญชี Auth ให้เองด้วย SQL (อีเมลล็อกอินสมมติ `staff-xxxxxxxx@labstaff.psl.invalid` ไม่เปิดอีเมลจริงให้คนนอกเห็น),
  รหัส = bcrypt ใน auth.users, Admin ตั้งรหัสที่ช่อง "รหัสพนักงาน (6 หลัก)" ในฟอร์มเจ้าหน้าที่ (RPC `admin_set_staff_pin`, audit ไม่เก็บตัวรหัส), บัญชีเจ้าหน้าที่ไม่ขึ้นในเมนู "ผู้ใช้" ของ Admin —
  **ช่วงทดสอบทุกคนรหัส 123456** (`DEFAULT_PIN` ใน `lab_staff_ensure_account`) — **ตอนเริ่มใช้จริง:** Admin ตั้งรหัสพนักงานรายคน แล้วเปลี่ยน `DEFAULT_PIN` เป็น null —
  **ขึ้นเว็บจริงแล้ว 2026-10-20 (ผู้ใช้สั่ง "ขึ้นเว็บ") + `supabase/migrations/0021_require_login.sql` (ปิดช่องทางอีเมลอย่างเดียว) รันบน Supabase จริงแล้วหลัง push** (สำรองสิทธิ์/นิยามฟังก์ชันเดิมใน scratchpad `live-auth/before_0021.json`):
  `lab_resolve_email`/`prod_resolve_email`/`lab_viewer_name` เพิ่มเงื่อนไข `auth.uid()` = เจ้าของอีเมล (RPC เขียนทุกตัวยังรับ `p_email` แต่ส่งอีเมลคนอื่นไม่ผ่าน), RPC `lab_*`/`prod_*` ถอนสิทธิ์ anon
  (ยกเว้น `lab_login_list`) — ทดสอบใน transaction ที่ rollback กับฐานข้อมูลจริงแล้ว — ทดสอบหน้าเว็บด้วย Playwright กับข้อมูลจริง: รายชื่อ/รหัสผิด/รหัสถูก/แท็บใหม่/idle/ออกจากระบบ/มือถือ —
  **SQL ที่ส่งผ่าน Management API แปลงเป็น ASCII ด้วยสคริปต์ใน scratchpad `sqlascii.py`** (ข้อความไทย → `U&'…'`, `raise exception '…'` → `raise exception using message = U&'…'`, ตัดคอมเมนต์)
- **[ถูกแทนที่ด้วยหัวข้อ "ตั้งสูตรอาหาร" — `admin_delete_medium` ถอนสิทธิ์แล้ว (0033); `lab_media_same` ยังใช้กันสูตรซ้ำตอนตั้งสูตร]** **เงื่อนไข "ขึ้นสูตรใหม่" + Admin ลบสูตร (2026-10-20, ผู้ใช้สั่ง 4 ข้อ):** ตรวจแล้วด้วย SQL ใน transaction ที่ rollback กับฐานข้อมูลจริง —
  สูตรเดียวกัน = **สูตรพื้นฐานเท่ากัน + ชุดสารเท่ากัน + ความเข้มข้นต่อลิตรต่างกันไม่เกิน 1%** (ปริมาณที่ใส่ ÷ ลิตร, mg↔g แปลงให้, แถวซ้ำชื่อเดียวกันรวมกัน, ชื่อไม่สนช่องว่าง/ตัวพิมพ์,
  น้ำตาล/วุ้นไม่นับ) — **ใส่ปริมาณเท่าเดิมแต่ปริมาตรมากขึ้น = ความเข้มข้นลดลง = ต้องเป็นสูตรใหม่; ปริมาตรมากขึ้นและปริมาณสารเพิ่มตามสัดส่วน = สูตรเดิม**
  (ฟอร์มเตรียมอาหารคูณปริมาณตามลิตรให้อัตโนมัติจนกว่าจะแก้แถวเอง); เพิ่ม/ลดสาร, สูตรพื้นฐานต่าง, ต่าง >1% = ต้องบันทึกเป็นสูตรใหม่; ตั้งชื่อใหม่แต่ส่วนผสมซ้ำสูตรที่มี = ปฏิเสธ —
  **`supabase/migrations/0026_admin_delete_medium.sql` (รันบน Supabase จริงแล้ว, สำรอง rnd_media/preps ใน scratchpad `live-0026/`):** `lab_media_key()` ให้ชื่อสารที่เป็นถ่านกัมมันต์
  (AC/charcoal/Activated charcoal (AC)/ถ่านกัมมันต์) นับเป็นตัวเดียว (ฝั่ง JS `nameKey()` ใน lab/media.js ต้องตรงกัน) —
  RPC `admin_delete_medium(p_name, p_reason)` (เฉพาะ `manage_users`, ต้องมีเหตุผล ≤500 ตัวอักษร, **ลบไม่ได้ถ้ามีการเตรียมอาหาร/Lot/ย้ายขั้นอ้างถึง**, audit_log category `lab` action
  "ลบสูตรอาหาร" เก็บเหตุผล + ข้อมูลสูตรก่อนลบ — ขึ้นในประวัติการแก้ไขของหน้า Admin) — `lab_whoami` คืน `is_admin` → หน้ารายละเอียดสูตรมีปุ่ม "ลบสูตร (Admin)" + modal `#lab-meddel-modal`
  (เจ้าหน้าที่ที่เข้าด้วยชื่อ+รหัสไม่เห็นปุ่ม; Admin ต้องเข้าด้วย "บัญชีผู้ใช้อื่น") — ลบสูตรทดสอบ M001 ออกแล้ว (ไม่มีอะไรอ้างถึง)
- **Portal ผู้กรอกข้อมูล `/entry/` ข้ามหน้าเมื่อมีสิทธิ์เดียว + การ์ดเปิดแท็บเดิม (2026-11-03, ผู้ใช้สั่ง):** `entry.js` `enter()` ถาม `lab_whoami`/`prod_whoami` — เข้าได้**หน้าเดียว**
  (LAB อย่างเดียว หรือ Production อย่างเดียว) → `location.replace` ไปหน้านั้นเลย (ไม่แสดง Portal, กดย้อนกลับไม่วนกลับ); เข้าได้**ทั้งสอง** → แสดงการ์ดให้เลือก; ไม่มีสิทธิ์เลย → ข้อความเดิม —
  **ลิงก์ "← กลับหน้า Portal ผู้กรอกข้อมูล"** (`a.app-back-link` บนสุดของ `.lab-main`, `#lab-portal-link` ใน /lab/ และ `#pd-portal-link` ใน /production/) โชว์เฉพาะบัญชีที่เข้าได้**ทั้งสองหน้า** (lab.js/production.js เรียก whoami ของอีกหน้าหลังเข้าระบบ; มีสิทธิ์หน้าเดียวไม่มีลิงก์ เพราะ Portal จะพากลับมาหน้าเดิม) — **การ์ดบน Portal ไม่เปิดแท็บใหม่แล้ว** (เอา `target=_blank` ออก; ลิงก์ในหัวหน้าเว็บหลัก `#entry-link`/`#admin-link` ยังเปิดแท็บใหม่ตามกติกาเดิม) — ทดสอบ Playwright 4 กรณี (จำลองผลของ whoami)
- **ย้ายการจัดการเจ้าหน้าที่ไปหน้า Planning — migration `0028_plan_staff.sql` (2026-11-03, ผู้ใช้สั่ง; **รันบน Supabase จริงแล้ว 2026-11-05** โดย Session Admin):**
  สิทธิ์ใหม่ `plan_edit` "แก้แผนการผลิต / จัดการเจ้าหน้าที่" (ราย BU, อยู่ในตารางสิทธิ์หน้า Admin — `PERM_DEFS` ใน admin.js + `admin_perm_label` + check constraint ของ `app_role_perms`), Role ตั้งต้น "ผู้จัดการแผน" = plan_edit ของ BU102,
  RPC (security definer, ตรวจ `has_perm('plan_edit', p_bu)` ผ่าน `plan_assert_editor`, revoke จาก public/anon/authenticated แล้ว grant authenticated, audit ผ่าน `admin_log` หมวด "ผู้ใช้/Role" ต่อท้าย "(จากหน้า Planning)"):
  `plan_staff_list(p_bu)` → email/name/position/teams/is_active/has_account · `plan_save_staff(p_bu, p_old_email, p_email, p_name, p_position, p_teams, p_active)` (p_old_email null = เพิ่ม, trigger สร้างบัญชีเข้าระบบเอง; แก้ได้เฉพาะแถวของ p_bu) ·
  `plan_set_staff_pin(p_bu, p_email, p_pin)` (6 หลัก, audit ไม่เก็บรหัส) — **ยังไม่ทำข้อ 3:** ลบเมนู "เจ้าหน้าที่ LAB / Production" ออกจากหน้า Admin + ถอนสิทธิ์ `admin_save_lab_staff`/`admin_set_staff_pin`/`admin_set_staff_position` (จะเป็น 0029)
  รอให้หน้า Planning (`BU102/planning.js` ของ Session เว็บหลัก) เรียก `plan_*` ได้จริงก่อน ไม่งั้นไม่มีที่จัดการเจ้าหน้าที่
  — **ทำต่อแล้ว (2026-11-03, ผู้ใช้สั่งให้ Session เว็บหลักทำส่วนกรอกข้อมูลด้วย "ไม่อยากย้ายไปมา"):** หน้า Planning `#staff` เรียก `plan_staff_list`/`plan_save_staff`/`plan_set_staff_pin` แล้ว,
  เมนู/หน้า/modal "เจ้าหน้าที่ LAB / Production" ถูกลบออกจาก `admin/` (index.html + admin.js ไม่อ่าน `lab_staff` แล้ว) และเขียน `supabase/migrations/0029_revoke_admin_staff.sql`
  (ถอนสิทธิ์ `admin_save_lab_staff`/`admin_set_staff_pin`/`admin_set_staff_position` ทุก signature)
  — **รันบน Supabase จริงแล้ว (2026-11-05, Session Admin):** 0028 → ตรวจ: anon เรียก `plan_*` ไม่ได้ (`has_function_privilege` + เรียกด้วย anon key ได้ 42501),
  authenticated เรียกได้เฉพาะ `plan_staff_list`/`plan_save_staff`/`plan_set_staff_pin` (`plan_assert_editor`/`admin_perm_label` ไม่ grant ใคร), Role "ผู้จัดการแผน" (plan_edit · BU102) ถูกสร้าง
  → ผู้ใช้ตั้ง Role ให้บัญชีตัวเองแล้วทดสอบหน้า Planning เพิ่ม/แก้เจ้าหน้าที่ผ่าน → 0029 → ตรวจ: ทั้ง 3 ฟังก์ชัน authenticated/anon = false (เหลือ postgres/service_role),
  ฟังก์ชันยังอยู่ (ย้อนกลับได้ด้วย grant) — `admin/` ไม่มีโค้ดอ่าน/เขียน `lab_staff` หรือเรียก `admin_save_lab_staff`/`admin_set_staff_*` แล้ว —
  สำรองก่อนรันใน scratchpad ของ Session Admin `live-0028/` (`before.json` = app_roles/app_role_perms/constraint/นิยาม admin_perm_label, `before_0029.json` = ACL เดิม)
- **เลิกใช้สิทธิ์ `lab_view` "ดูข้อมูล LAB" (2026-11-05, ผู้ใช้สั่ง "ทุกคนที่มีบัญชีสามารถเปิดดูได้" + เลือก "บัญชีเว็บทุกคน"):**
  **บัญชีเว็บทุกบัญชีที่ active (แถว `profiles`) เข้า `/lab/` แบบดูอย่างเดียวได้โดยไม่ต้องมี Role** — สิทธิ์เขียนยังคิดจาก `lab_entry`; เจ้าหน้าที่ชื่อ+รหัสยังตามทีมเหมือนเดิม
  (ทีม Production อย่างเดียวยังเข้าหน้า LAB ไม่ได้) — ข้อมูลดิบ `rnd_*` อ่านสาธารณะ (anon select) อยู่แล้ว สิทธิ์นี้จึงกั้นแค่หน้า `/lab/`
  — ฐานข้อมูล: `supabase/migrations/0030_drop_lab_view.sql` (Data Entry เขียน+รัน): `lab_whoami`/`lab_viewer_name` ตัดเงื่อนไข `lab_view`, ลบแถว `app_role_perms` perm = 'lab_view'
  (เดิม 4 แถว BU102: Business 102 / Management / Admin / ผู้จัดการแผน), check constraint `app_role_perms_perm_check` ไม่มี `lab_view`, `admin_perm_label` ตัดบรรทัด lab_view —
  Session Admin ตรวจซ้ำแล้ว — โค้ด: `admin/admin.js` ตัดแถว lab_view ออกจาก `PERM_DEFS` และเงื่อนไข "BU นี้ยังไม่มี LAB" (คง `PERM_LABEL.lab_view` ไว้ให้ประวัติการแก้ไขเก่าแสดงชื่อถูก),
  `app-header.js` (ไฟล์ใช้ร่วม — ผู้ใช้อนุญาต) `#entry-link` ขึ้นกับทุกบัญชีที่ล็อกอิน — ทดสอบ Playwright ด้วย supabase จำลอง (บัญชีมีแค่ manage_users): ตารางสิทธิ์เหลือ 6 แถว, ลิงก์ "หน้าผู้กรอกข้อมูล" แสดง
  — **ห้ามเพิ่ม `lab_view` กลับ** (constraint จะปฏิเสธ) ถ้าต้องจำกัดการดูอีกให้ออกแบบใหม่
- **เข้าระบบหน้ากรอกข้อมูล (/entry/ /lab/ /production/) ด้วย "บัญชีเว็บ" (อีเมล + รหัสผ่าน) อย่างเดียว + โปรไฟล์ผู้ใช้ (2026-11-12, ผู้ใช้สั่ง — แทนที่ระบบเลือกชื่อ + รหัสพนักงาน 6 หลักทั้งหมด):**
  **การเพิ่มเจ้าหน้าที่ในหน้า Planning (`lab_staff`) ไม่มีผลกับการเข้าระบบอีกแล้ว** — เป็นแค่รายชื่อสำหรับจัดงานในแผน; คนจะเข้า/บันทึกได้ต้องให้ Admin สร้างบัญชี (Supabase Dashboard) แล้วกำหนด Role
  (`lab_entry`/`prod_entry`/`lab_recipe`…) — `entry/staff-auth.js` เขียนใหม่: ใช้ `window.sb` ตัวเดียวกับหน้าหลัก (เข้าครั้งเดียวทั้งเว็บ), `mountGate()` = ฟอร์มอีเมล+รหัสผ่าน, API เดิม (`ready/mountGate/signOut/onSignedOut/positionOf`),
  ออกจากระบบ scope local — **`supabase/migrations/0036_web_account_login.sql`** (Planning เขียนตามคำสั่งผู้ใช้; สำรองใน scratchpad `live-0036/`): ลบ trigger `lab_staff_account` + `lab_staff_after_insert`/`lab_staff_ensure_account`/`lab_login_list`/`plan_set_staff_pin`,
  **บัญชีเจ้าหน้าที่ `@labstaff.psl.invalid` ถูก ban (ไม่ลบ) + ปิด profiles**, ตัด `lab_staff.user_id/login_email`; `lab_can_view`/`lab_resolve_email`/`prod_resolve_email`/`lab_whoami`/`prod_whoami` เหลือเส้นทางบัญชีเว็บ (position = ชื่อ Role จาก `my_roles_text()`);
  RPC `my_profile()`/`my_update_profile(text)` (ชื่อที่แสดง 1–80 ตัว) และ `admin_set_user_password(p_user, p_password)` (manage_users, ≥8 ตัว, bcrypt, ตัด session, audit) — `plan_staff_list.has_account` = มีบัญชีเว็บอีเมลตรงกัน —
  **`profile.js` (root)** `window.pslOpenProfile()` modal "โปรไฟล์ของฉัน": แก้ชื่อที่แสดง (ขึ้นเป็นผู้บันทึกในประวัติ), เปลี่ยนรหัสผ่านเอง (ยืนยันรหัสเดิมด้วย client ชั่วคราว แล้ว `updateUser`), อีเมลแก้เองไม่ได้ —
  เมนู "โปรไฟล์ของฉัน" อยู่ในชิปผู้ใช้ของ `app-header.js` และเมนูผู้ใช้ของ /lab/ /production/ /entry/ — **ลืมรหัสผ่าน = ทางหลักทางเดียว:** **[ล้าสมัยตั้งแต่ 0037 (2026-11-26): Admin ไม่ตั้งรหัสให้แล้ว — ใช้ "รีเซ็ตรหัสผ่าน" + หน้าเปิดใช้ครั้งแรก ดูหัวข้อ "Admin เพิ่มผู้ใช้ที่หน้าเว็บ + เปิดใช้ครั้งแรก"]** Admin ตั้งรหัสใหม่ในหน้า Admin (กล่องแก้ไขผู้ใช้ → "ตั้งรหัสผ่านใหม่", มีปุ่มสุ่ม) แล้วผู้ใช้เข้าไปเปลี่ยนเองที่โปรไฟล์ (ไม่มีรีเซ็ตทางอีเมล/SMTP) —
  หน้า Planning `#staff`: ไม่มีช่องรหัสพนักงาน, ป้าย "มีบัญชีเข้าระบบแล้ว"/"ยังไม่มีบัญชีเว็บ"/"ยังไม่ลงทะเบียน" — **ข้อความเก่าในเอกสารนี้เรื่อง "เลือกชื่อ + รหัสพนักงาน", `DEFAULT_PIN` 123456, trigger `lab_staff_account`, "ห้ามลบผู้ใช้ @labstaff", `plan_set_staff_pin`/ช่องรหัสพนักงานใน Planning ถูกแทนที่ด้วยหัวข้อนี้**
- **เข้าหน้ากรอกข้อมูลด้วยบัญชีเว็บ ไม่ต้องเข้าระบบซ้ำ + ลิงก์ "ข้อมูล LAB / Production" ในหัวเว็บ (2026-11-05, Data Entry):**
  `entry/staff-auth.js` ใช้ session ของเจ้าหน้าที่ก่อน (`psl-staff-auth`) ถ้าไม่มีใช้ session ของเว็บหลัก (`window.sb`) — เข้าเว็บหลักอยู่แล้วเปิด `/lab/` `/production/` `/entry/` ได้ทันที
  (`pslStaff.client` = proxy `{rpc, from}` ไปยัง client ที่ใช้อยู่, `usingWebSession()`, "ออกจากระบบ" ออกจาก client ที่ใช้อยู่) — RPC ทุกตัวตรวจจาก `auth.uid()` เหมือนเดิม
  — `app-header.js` (ไฟล์ใช้ร่วม — ผู้ใช้อนุญาต) ลิงก์ `#entry-link` ชื่อ **"ข้อมูล LAB / Production"** โชว์เฉพาะเมื่อ `lab_whoami('BU102')` หรือ `prod_whoami('BU102')` ตอบสำเร็จ
  (ฐานข้อมูลยืนยันว่าเข้าได้จริง — `checkEntry()` cache ต่ออีเมล) ไม่ใช่แค่ล็อกอินแล้ว
- **ตั้งสูตรอาหารโดยหัวหน้าห้องแล็ป + เช็คลิสต์/จุดควบคุม pH ตอนเตรียมอาหาร (2026-11-09, ผู้ใช้สั่ง + ตอบ: สิทธิ์ใหม่ใน Role / ส่งไฟล์รหัสสูตรให้ / pH ต้องกรอกค่าที่วัดได้ทุกครั้ง /
  เช็คลิสต์ติ๊กทีละสารอย่างเดียว):** migration **`0032_lab_recipe.sql`** + **`0033_lab_recipe_phase_delete.sql`** (Data Entry เขียน+รันบน Supabase จริง, สำรองใน scratchpad `live-0032/` `live-0033/`)
  — **สิทธิ์ `lab_recipe` "ตั้งสูตรอาหาร LAB" (ราย BU)** เพิ่มใน `app_role_perms_perm_check` + `admin_perm_label` แล้ว — **ฝั่งหน้า Admin (`PERM_DEFS` ใน `admin/admin.js`) และ Role "หัวหน้าห้องแล็ป"
  เป็นงานของ Session Admin (ส่งข้อความให้ผู้ใช้แล้ว)** — `lab_whoami` คืน `can_recipe` (บัญชีเจ้าหน้าที่ชื่อ+รหัสเป็น false เสมอ เพราะใส่ Role ไม่ได้ → หัวหน้าต้องเข้าด้วยบัญชีเว็บ)
  — **หน้า `/lab/#recipes` "ตั้งสูตรอาหาร"** (`lab/recipes.js`, เมนูซ้าย `#lab-nav-recipes` โชว์เมื่อ `me.canRecipe`; ไม่มีสิทธิ์ = การ์ด `#rcp-denied`): ตาราง รหัส/ชื่อ/Type/ส่วนประกอบ/pH/การเตรียม/สถานะ,
  ตัวกรอง ค้นหา/Type/สถานะ/ความครบของข้อมูล, Modal `#lab-recipe-modal` (ชื่อ, Type บังคับ, สูตรพื้นฐาน, สารต่อลิตร mg/L·g/L·mL/L, วุ้น Agar/Gellan gum เป็นช่วง ต่ำสุด–สูงสุด g/L,
  pH ต่ำสุด–สูงสุด บังคับ [ค่าเริ่มต้น 5.7–5.8] + เป้าหมาย, ปริมาตรต่อขวด, ใช้งาน/ปิด, หมายเหตุ) → RPC `lab_save_recipe(p_bu, p_old_name, p_data)` (ตรวจ `has_perm('lab_recipe')`,
  สูตรใหม่ได้รหัส **`M` + (เลขมากสุด + 1) ไม่เติม 0** ตามไฟล์ของ LAB เช่น M62, กันส่วนผสมซ้ำสูตรที่ใช้งานด้วย `lab_media_same`, **สูตรที่ถูกเตรียม/ใช้กับ Lot แล้วแก้ส่วนผสมไม่ได้** —
  แก้ชื่อได้ [อัปเดต preps/lots/moves ตาม]) — **ลบสูตร** = `lab_delete_recipe(p_bu, p_name, p_reason)` เฉพาะ `lab_recipe`, ต้องมีเหตุผล, ลบได้เฉพาะสูตรที่ไม่มีอะไรอ้างถึง (ไม่งั้นปิดใช้งาน);
  ปุ่มลบในตาราง + `#med-del-btn` หน้ารายละเอียดสูตร ใช้ modal `#lab-meddel-modal` เดิม — **`admin_delete_medium` (0026) ถอนสิทธิ์แล้ว**
  — `rnd_media` คอลัมน์ใหม่: `ph_min`/`ph_max` (`ph` = เป้าหมาย), `phase` (check: Initiation/Multiplication/Callus/Rooting), `created_at`/`created_by`, `source` 'recipe' (ตั้งจากหน้าเว็บ)/'import' (จากไฟล์);
  ingredient มี `amount_max` ได้ (ช่วง เช่นวุ้น)
  — **ผู้เตรียมอาหารเลือกสูตรเท่านั้น** (ลบ "สูตรใหม่ (ตั้งชื่อเอง)"; `lab_save_prep` ปฏิเสธ `new_medium`, ไม่รับสูตรปิดใช้งาน): dropdown จัดกลุ่มตาม Type, ฐานข้อมูลคำนวณปริมาณ = สูตร × ลิตร
  (`lab_recipe_scale`, internal) — แก้ไขรายการเดิมโดยไม่เปลี่ยนสูตร/ปริมาตร = คงปริมาณเดิม — Modal `#lab-prep-modal`: **1. เช็คลิสต์สาร** (`#pf-check`, สูตรพื้นฐาน + สารทีละรายการพร้อมปริมาณที่ต้องชั่ง,
  ต้องติ๊กครบ) → **2. จุดควบคุม pH** (ทำหลังละลายสาร ก่อนเติมวุ้น/นึ่ง: ติ๊กสอบเทียบเครื่อง [บังคับ], pH ก่อนปรับ, สารที่ใช้ปรับ none/NaOH/KOH/HCl, pH หลังปรับ [บังคับ] —
  นอกช่วงของสูตร = บันทึกไม่ได้ + บอกว่าต้องเติมกรด/ด่าง) → **3. เติมวุ้น** (`#pf-gel`, ติ๊กครบ) — `rnd_media_preps` เก็บ `ph_before`/`ph_agent`/`ph_meter_ok`/`checklist_ok` และ `ph_min`/`ph_max`
  ของสูตร ณ วันที่เตรียม — หน้ารายละเอียดการเตรียมแสดงจุดควบคุม pH — CSS `lab-check-*`/`lab-ph-grid`/`lab-prep-recipe`/`lab-rcp-*` ท้าย style.css
  — **ข้อมูลสูตร:** นำเข้าจากไฟล์ผู้ใช้ "Bamboo_tissue_culture_reports - Medium.csv" ด้วย `supabase/seed/tools/gen_media_codes.py <csv> <out.sql>` → `supabase/seed/lab_media_codes_seed.sql` (รันแล้ว):
  MediumID = รหัส (M1–M61, 49 สูตร; แถวซ้ำรวมหมายเหตุ, รหัสที่ไม่มีสูตรข้าม), ช่อง Agar (R)/Gellan (G) → ingredient kind 'gel' ("6.5-7.0 R" = Agar 6.5–7.0 g/L, "2.0 G" = Gellan gum 2.0 g/L,
  M39 "6.5" = Agar), Type → `phase` ("multipications" = Multiplication), Note → `note` — สูตรเดิมที่ส่วนผสมตรง (ไม่นับวุ้น/น้ำตาล) ได้รหัสโดยคงชื่อเดิม (Lot อ้างชื่อ) 25 สูตร, ที่เหลือเพิ่มใหม่ 24 —
  M23 ชื่อเดิมพิมพ์ "0.5 mg/L AC" เปลี่ยนชื่อเป็น "…0.5 g/L charcoal" ตามไฟล์ — **pH ทุกสูตร 5.7–5.8 (ผู้ใช้สั่ง — ไฟล์มีบางสูตร 5.7–6.5; สคริปต์ใช้ 5.7–5.8 เสมอ)** —
  สูตรเดิมที่ไม่มีในไฟล์: ลบ 2 สูตรที่ไม่เคยใช้ (MS + 4.0 mg/L BA + 0.5 mg/L KT, MS + 5.0 mg/L BA + 2.0 mg/L NAA), ปิดใช้งาน `MS + 2.0 mg/L NAA + 0.5 mg/L KT` (มี Lot ใช้ 1 Lot)
  — **เมนู "สูตรอาหาร" เปลี่ยนชื่อเป็น "เตรียมอาหารพืช" (ไอคอนบีกเกอร์) และลบแท็บ "รายการสูตรอาหาร" (ผู้ใช้สั่ง 2026-11-09 — รายการสูตรอยู่หน้าตั้งสูตร)** — `#media` เหลือแท็บ
  การเตรียมอาหาร / สรุปตามสายพันธุ์และขั้นตอน; หน้ารายละเอียดสูตร `#media/<ชื่อ>` ยังอยู่ (ลิงก์จากหน้าตั้งสูตร/เมทริกซ์/การเตรียม) ปุ่มกลับไป `#recipes` ถ้ามีสิทธิ์ตั้งสูตร ไม่งั้น `#media`
  — ทดสอบตรรกะในบล็อกที่ rollback กับฐานข้อมูลจริง (รหัส/ซ้ำ/pH นอกช่วง/ไม่ติ๊ก/แก้ส่วนผสมสูตรที่ใช้แล้ว/ลบ/ไม่มีสิทธิ์ 42501) + Playwright ด้วย supabase จำลอง (scratchpad `t-rcp/`)
- **ฟอร์มตั้งสูตร: สูตรพื้นฐานอยู่ในรายการสาร (2026-11-10, ผู้ใช้สั่ง "ไม่ต้องกรอกสูตรพื้นฐาน ให้มารวมอยู่กับสารในสูตรทั้งหมด"):** ช่อง `#rf-base` ถูกลบ —
  แถวสารใน `#lab-recipe-modal` มีประเภท "สูตรพื้นฐาน (เช่น MS)" (`kind:'base'` ใน `KINDS` ของ `lab/recipes.js`, ชื่อแนะนำจาก `#pf-bases`, ช่องปริมาณ/หน่วยปิด "—") สูตรใหม่ขึ้นแถว MS ให้ก่อน,
  ได้รายการเดียว — ตอนบันทึกแถวนี้ส่งเป็น `p_data.base` เหมือนเดิม (ฐานข้อมูล/RPC ไม่เปลี่ยน) — **Type ↔ ขั้นตอน (ผู้ใช้กำหนด 2026-11-10): Initiation = ขั้นที่ 1–4, Multiplication = 5–9, Rooting = 10B** (Callus และขั้น 10A ไม่ผูก) —
  `PHASE_STEPS`/`phaseOfStep()` ใน lab.js: dropdown สูตรใน Modal สร้าง Lot/ย้ายขั้น กลุ่มแรก = "Type X · ตรงกับขั้นที่ N" (สูตรที่เคยใช้กับสายพันธุ์+ขั้นนี้อยู่บนสุด ต่อท้าย "เคยใช้"),
  กลุ่มสอง = "สูตรอื่น (Type ไม่ตรงขั้นนี้)" ยังเลือกได้ (ไม่บังคับ); ขั้นที่ไม่ผูก = แบบเดิม (เคยใช้/สูตรอื่น) — ป้าย Type ในหน้าตั้งสูตร/เตรียมอาหารต่อท้ายช่วงขั้น, ตารางตั้งสูตรแสดงช่วงขั้นใต้ Type
- **ทะเบียนสายพันธุ์ + ตารางสูตรอาหาร + บันทึกการเตรียมเป็นหน้าเต็มพร้อมแบบร่าง (2026-11-10, ผู้ใช้สั่ง 3 ข้อ):**
  (1) **แหล่งที่มาเป็นข้อมูลของสายพันธุ์** — ฟอร์มสร้าง Lot ไม่มีช่องแหล่งที่มาแล้ว (`#ln-variety-hint` บอกแหล่งที่มาจากทะเบียน, ส่ง `p_source: null`) —
  `supabase/migrations/0035_lab_varieties.sql` (รันบน Supabase จริงแล้ว, สำรองใน scratchpad `live-0035/`): `rnd_varieties.origin` (ตั้งต้นจากรหัส Lot ที่มี; BO/DM69 ยังไม่มี Lot = ว่าง)/`note`/`updated_at`/`updated_by`,
  `lab_create_lot` ใช้ `origin` ของสายพันธุ์ (p_source ใช้เฉพาะเมื่อสายพันธุ์ยังไม่มี origin; ไม่มีทั้งคู่ = error ให้หัวหน้ากำหนดก่อน), RPC `lab_save_variety(p_bu, p_old_code, p_data)` /
  `lab_delete_variety(p_bu, p_code, p_reason)` ตรวจ `has_perm('lab_recipe')` — เปลี่ยนรหัส/ลบไม่ได้ถ้ามี Lot (ปิดใช้งานแทน), audit ทุกครั้ง — `rnd_varieties` อ่านสาธารณะ เขียนผ่าน RPC เท่านั้น (ถอน insert/update/delete ของ anon/authenticated)
  — **เมนู "สายพันธุ์" (`#breeds`, `lab/varieties.js`)** ทุกคนที่เข้าหน้า LAB ดูได้ (รหัส/ชื่อ/แหล่งที่มา/Lot ใน LAB/ขวดคงเหลือ/Lot ทั้งหมด/สถานะ), ปุ่มเพิ่ม/แก้ไข/ลบ + modal `#lab-breed-modal`/`#lab-breeddel-modal` เฉพาะ `me.canRecipe`
  — รายการประเทศ `ORIGINS` อยู่ใน lab.js (`originName()`) — เมนู "จำนวนขวดตามสายพันธุ์" (`#varieties`) เดิมยังอยู่
  (2) **แท็บ "ตารางสูตรอาหาร"** ในเตรียมอาหารพืช (`#med-tab-table`, `renderTable()` ใน media.js): การ์ดต่อสูตรที่ใช้งาน เรียงตาม Type แล้วรหัส — สูตรพื้นฐาน, สารพร้อมปริมาณตามลิตรที่ใส่ (`#rtab-vol`, ค่าเริ่ม 1) + ต่อลิตร,
  วุ้น "เติมหลังปรับ pH", pH, มล./ขวด, หมายเหตุ, ปุ่ม "เตรียมสูตรนี้" (`#prep-new/<รหัส>`) — ช่องค้นหา/ลิตรฟัง `input` เท่านั้น (ฟัง `change` แล้ว blur ตอนกดปุ่มในการ์ดทำให้วาดใหม่จนคลิกหาย)
  (3) **บันทึกการเตรียมอาหารเป็นหน้าเต็ม `#lab-prep-edit` (ไม่ใช่ Modal แล้ว)** — `#prep-new`, `#prep-new/<สูตร>`, `#prep-edit/<เลขที่>` — ทุกการกรอก/ติ๊กบันทึก **แบบร่างใน localStorage อัตโนมัติ**
  (`psl-lab-prep-draft:<อีเมล>:new|edit:<เลขที่>`, debounce 300 ms + ตอน pagehide/ซ่อนแท็บ/ออกจากหน้า) เก็บค่าทุกช่อง + เช็คลิสต์ที่ติ๊ก — เปิดหน้าใหม่กู้คืนเอง + แถบ "กู้คืนแบบร่าง … [เริ่มกรอกใหม่]",
  หน้ารายการมีแถบ "มีแบบร่าง… [กรอกต่อ]" — ลบแบบร่างเมื่อบันทึกสำเร็จ (ไปหน้ารายละเอียดการเตรียม) หรือกด "ยกเลิก" (ถามยืนยัน) — ข้อมูลโหลดใหม่ไม่ล้างฟอร์มที่เปิดอยู่ (`pageKey`) —
  แถบปุ่มล่าง sticky (สถานะแบบร่าง / ยกเลิก / "เตรียมเสร็จ บันทึก"), ช่องติ๊กใหญ่ขึ้นสำหรับแท็บเล็ต — `#lab-prep-modal` ลบแล้ว
- **สูตรอาหารเป็นความลับ — เรียกด้วยรหัส M (2026-11-10, ผู้ใช้สั่ง + เลือก: ลับจริง / ทุกคนที่เข้าหน้า LAB ดูส่วนผสมได้ / สูตรที่ไม่มีรหัสได้ M62):**
  `supabase/migrations/0034_lab_media_secret.sql` (รันบน Supabase จริงแล้ว, สำรองใน scratchpad `live-0034/`): **`rnd_media.name` = รหัส M ทุกสูตร** (เดิมเป็นชื่อที่บอกส่วนผสม เช่น "MS + 1.5 mg/L BA…")
  — `rnd_lots.start_medium`/`rnd_moves.medium`/`rnd_media_preps.medium` เปลี่ยนตาม (FK preps → `on update cascade`), ชื่อเดิมเก็บใน `rnd_media.legacy_name` (แสดงเป็น "ชื่อเดิม" ในหน้ารายละเอียดสูตร)
  — **`rnd_media`/`rnd_media_preps` anon อ่านไม่ได้แล้ว** อ่านได้เฉพาะ authenticated ที่ `lab_can_view()` = true (เจ้าหน้าที่ทีม LAB หรือบัญชีเว็บที่ active — เกณฑ์เดียวกับ `lab_whoami`)
  — `lab_save_recipe` ไม่รับชื่อ: สูตรใหม่ name = code (M63, …), แก้ไขเปลี่ยนชื่อไม่ได้; ฟอร์มตั้งสูตรไม่มีช่องชื่อ — หน้า LAB แสดงรหัส M ทุกที่และเป็นลิงก์ไป `#media/<รหัส>`
  (หน้ารายละเอียด Lot/ตำแหน่ง/Log/ตารางการเตรียม), ตารางตั้งสูตรไม่มีคอลัมน์ส่วนประกอบแล้ว (กดรหัสเข้าไปดู) — **ห้ามตั้งชื่อสูตรเป็นส่วนผสมอีก** —
  ข้อมูลที่ยังมีชื่อส่วนผสมอยู่นอกขอบเขต Data Entry: `BU102/lot-actuals.js` (Excel ของ Report — ไฟล์สาธารณะ, ~178 จุด) และ audit_log เก่า (Admin อ่านได้คนเดียว)
- **⚠️ บัญชีเข้าระบบของเจ้าหน้าที่หายทั้งหมด → หน้า login ขึ้น "ยังไม่มีรายชื่อเจ้าหน้าที่" (พบ 2026-11-06, Session Admin กู้แล้ว):**
  แถว `lab_staff` ยังอยู่ครบ 3 คน แต่ผู้ใช้ใน `auth.users` ที่อีเมล `staff-…@labstaff.psl.invalid` ถูกลบหมด (หลัง 2026-11-05 10:41 UTC — บัญชีของโบ้ที่เพิ่มจากหน้า Planning เวลานั้นก็หาย)
  → FK `lab_staff.user_id … on delete set null` ทำให้ `user_id` ว่าง → `lab_login_list` (กรอง `user_id is not null`) คืนรายการว่าง — **หาตัวผู้ลบไม่ได้** (`auth.audit_log_entries` ว่าง,
  ไม่มี migration ใน repo ลบ) สันนิษฐาน: ลบในหน้า Authentication ของ Supabase Dashboard หรือ Session อื่น (ช่วงเดียวกัน Planning commit c401812 เขียนว่า "Staff do not need a login account" ซึ่ง**ผิด**)
  — **วิธีกู้:** `select public.lab_staff_ensure_account(email, null) from public.lab_staff where user_id is null;` (สร้างบัญชีใหม่ อีเมลล็อกอินเดิม รหัส = `DEFAULT_PIN` 123456 — รหัสที่ตั้งไว้เดิมหาย)
  สำรอง `lab_staff` ก่อนกู้ใน scratchpad ของ Session Admin `live-staff-accounts/` — ตรวจแล้ว: `lab_login_list` คืน 3 ชื่อ, ล็อกอินด้วยรหัส 123456 ผ่าน Auth จริง + `lab_whoami` ถูกต้อง
  — **กฎ:** เจ้าหน้าที่**ต้องมีบัญชี Auth** ถึงจะเข้า `/entry/` `/lab/` `/production/` ได้ — **ห้ามลบผู้ใช้ `@labstaff.psl.invalid` ใน Dashboard**; เพิ่มเจ้าหน้าที่ (หน้า Planning) = trigger `lab_staff_account`
  สร้างบัญชีให้เอง, ตั้งรหัส (`plan_set_staff_pin`) สร้างบัญชีคืนให้ถ้าหาย, ปิดใช้งาน = ชื่อหายจากหน้า login แต่บัญชีคงอยู่, เปลี่ยนอีเมลจริง/ชื่อ ไม่เปลี่ยนอีเมลล็อกอิน —
  หน้า Planning ไม่มีป้าย "ไม่มีบัญชี" แล้ว (c401812) จึงมองไม่เห็นปัญหานี้ — แนะนำผู้ใช้ให้แท็บ Planning ใส่กลับ (`plan_staff_list` คืน `has_account` อยู่แล้ว)
  — **"ต้องเข้าระบบอีกรอบ" ที่ Portal ผู้กรอกข้อมูล ไม่ใช่บั๊ก:** `entry/staff-auth.js` ใช้ session แยก (`storageKey: 'psl-staff-auth'`) ตามที่ผู้ใช้สั่ง 2026-10-20 (แท็บเล็ตกลาง) —
  ถ้าจะให้ session เว็บหลักเข้าต่อได้เลยเป็นงานของ Data Entry
- **สิทธิ์ `lab_recipe` "ตั้งสูตรอาหาร LAB" ในหน้า Admin + Role "หัวหน้าห้องแล็ป" (2026-11-09, ผู้ใช้สั่ง; ฐานข้อมูลโดย Data Entry migration 0032/0033):**
  `admin/admin.js` เพิ่มแถว `lab_recipe` ใน `PERM_DEFS` (ต่อจาก `lab_entry`, ติ๊กได้เฉพาะ BU ที่มี LAB = `LAB_BUS`) + `PERM_LABEL` — Role ตั้งต้น **"หัวหน้าห้องแล็ป"** = `lab_recipe` · BU102 + `lab_entry` · BU102
  (Session Admin สร้างด้วย SQL ตรง สำรองก่อนใน scratchpad `live-lab-recipe/`) — **`admin_delete_medium` (0026) ถูกถอนสิทธิ์แล้วใน 0033:** การลบสูตรอาหารย้ายไปเป็นสิทธิ์ `lab_recipe`
  (ปุ่มลบในหน้า `/lab/`, ต้องมีเหตุผล, ลบได้เฉพาะสูตรที่ยังไม่ถูกใช้) — `manage_users` อย่างเดียวลบสูตรไม่ได้แล้ว
- **Admin เพิ่มผู้ใช้ที่หน้าเว็บ + เปิดใช้ครั้งแรก (ตั้งรหัสผ่านเอง) + รีเซ็ต + ปิดบัญชี — แบบระบบขอใช้งบประมาณ (precise-org/Budgeting) (2026-11-26, ผู้ใช้สั่ง; Session Admin):**
  **ไม่ต้องสร้างบัญชีใน Supabase Dashboard แล้ว และ Admin ไม่เห็น/ไม่ตั้งรหัสผ่านให้ใคร** —
  (1) หน้า Admin เมนู "ผู้ใช้" ปุ่ม `#user-new-btn` "+ เพิ่มผู้ใช้" → modal `#add-user-modal` (อีเมล, ชื่อที่แสดง, Role ไม่บังคับ) → Edge Function `admin-users` `{action:'create'}`
  สร้างบัญชีด้วยรหัสสุ่มที่ไม่มีใครรู้ → สถานะ **"รอตั้งรหัสผ่าน"** (`profiles.password_set_at` = null, ป้าย `.kpi-dash-badge.adm-badge-wait`) + กล่อง `#users-notice` มีลิงก์ให้คัดลอกส่งผู้ใช้
  (`/admin/activate.html?email=…`) (2) **`admin/activate.html` + `activate.js` "เปิดใช้ครั้งแรก"** (ไม่ต้องเข้าระบบ): RPC `admin_activation_status(email)` (anon; not_found/inactive/ready/has_password)
  → ตั้งรหัสผ่านเอง (8–72 ตัว มีตัวอักษร+ตัวเลข ไม่ซ้ำอีเมล) → function `{action:'activate'}` จองสิทธิ์แบบอะตอมมิก ตั้งได้ครั้งเดียว → `pslLogin` เข้าระบบให้ —
  ลิงก์ไปหน้านี้อยู่ในฟอร์มเข้าระบบของหน้า Admin (`.adm-activate-link`) และกล่องเข้าสู่ระบบของหัวเว็บ (`app-header.js`, ผู้ใช้อนุญาต) — **ฟอร์มของ `/lab/` `/production/` `/entry/` (`entry/staff-auth.js`, Data Entry) ยังไม่มีลิงก์**
  (3) **ลืมรหัสผ่าน:** กล่องแก้ไขผู้ใช้ → ปุ่ม `#user-modal-reset` "รีเซ็ตรหัสผ่าน" → function `{action:'reset'}` ล้างรหัสเป็นค่าสุ่ม + ตัด session ทุกเครื่อง → ผู้ใช้ตั้งใหม่ที่หน้าเปิดใช้ครั้งแรก
  (ช่อง "ตั้งรหัสผ่านใหม่" + `admin_set_user_password` ของ 0036 **ถอนสิทธิ์แล้ว** ไม่ลบฟังก์ชัน) — ผู้ใช้ยังเปลี่ยนรหัสเองได้ที่ "โปรไฟล์ของฉัน" (`profile.js`)
  (4) **ปิดใช้งาน:** `admin_set_user` (เพิ่มกฎ "ปิดบัญชีของตัวเองไม่ได้") แล้ว admin.js เรียก function `{action:'sync_ban'}` → ban/ปลด ban ใน Supabase Auth ตาม `profiles.is_active` (เข้าระบบไม่ได้จริง)
  — **ฐานข้อมูล `supabase/migrations/0037_admin_add_user_activate.sql` (รันบน Supabase จริงแล้ว 2026-11-26, dry-run แบบ rollback ก่อน, สำรอง profiles/ACL/นิยามเดิมใน scratchpad `live-0037/`):**
  `profiles.password_set_at` (ค่าเริ่มต้น now() — บัญชีเดิม 6 คน = ตั้งแล้ว; บัญชีที่สร้างใน Dashboard ก็ถือว่าตั้งแล้ว) / `reset_at` / `created_by`, `admin_list_users` คืน `password_set_at`/`created_at`
  (ไม่รวม `@labstaff.psl.invalid`), `admin_activation_status` (anon), **`admin_svc_*` = งานฐานข้อมูลของ function เรียกได้เฉพาะ service_role** (`admin_svc_log`/`after_create`/`after_reset`/
  `claim_activation`/`finish_activation`/`profile_active`) — ตรวจแล้ว: anon เรียก `admin_list_users`/`admin_svc_*`/`admin_set_user_password` ได้ 42501, authenticated เรียก `admin_svc_*` ไม่ได้
  — **Edge Function `supabase/functions/admin-users/index.ts`** (ดัดแปลงจาก `v2-admin-users` ของ Budgeting; ตรวจผู้เรียกด้วย `auth.getUser` + `has_perm('manage_users','*')` ของผู้ใช้เอง;
  service_role key อยู่ในฟังก์ชันเท่านั้น ห้ามอยู่ในหน้าเว็บ) — **deploy:** Dashboard → Edge Functions → ชื่อ `admin-users` → วางไฟล์ → Deploy (ไม่ต้องตั้ง secret) — แก้ไฟล์แล้วต้อง deploy ซ้ำเอง
  (token ของ Claude ไม่มีสิทธิ์ Edge Functions) — ตรวจหลัง deploy (anon, ไม่เปลี่ยนข้อมูล): create/reset → 403, รหัสอ่อน → 400, อีเมลไม่มี → 404, บัญชีตั้งรหัสแล้ว → 409
  — ทดสอบ SQL + function ทุกกรณีกับ Postgres ในเครื่องที่ใช้นิยามจริง (supabase-js จำลอง) และหน้าเว็บด้วย Playwright; **การเพิ่ม/รีเซ็ต/ban กับ Supabase จริง ผู้ใช้ทดสอบเองด้วยบัญชี Admin**
  — **ข้อควรรู้ (เหมือน Budgeting):** ใครรู้อีเมลที่ Admin เพิ่มไว้และเปิดใช้ก่อนเจ้าของ จะได้บัญชีไป → ส่งลิงก์ให้ผู้ใช้ทันทีหลังเพิ่ม, ถ้าผิดปกติให้ปิดใช้งาน/รีเซ็ต และดูประวัติ "เปิดใช้บัญชี";
  หน้าเปิดใช้บอกได้ว่าอีเมลใดมีในระบบ — ลบบัญชียังต้องทำใน Dashboard (หน้า Admin มีแค่ปิดใช้งาน) — ชุดเดียวกันนี้แยกเป็น "Admin Kit" (zip) ให้ผู้ใช้เอาไปใช้กับแอพอื่นด้วย
- **สิทธิ์ `prod_approve` + `prod_soil_recipe` ในหน้า Admin + Role "หัวหน้าการผลิต" / "หัวหน้าสายการผลิตนอกห้องทดลอง" (2026-11-30, งานส่งต่อจากแท็บ Data Entry; ฐานข้อมูลโดย migration 0038/0040):**
  `admin/admin.js` เพิ่มแถวใน `PERM_DEFS` ต่อจาก `prod_entry` + `PERM_LABEL` — **`prod_approve` "อนุมัติ Production (หัวหน้าการผลิต)"** (อนุมัติใบเบิกวัสดุปลูก/สารอาหาร) และ
  **`prod_soil_recipe` "ตั้งสูตรดิน (หัวหน้าสายการผลิตนอกห้องทดลอง)"** (ตั้ง/แก้/ลบสูตรดินที่ `/production/#soil`) — ติ๊กได้เฉพาะ BU102 เหมือน `prod_entry` (เงื่อนไข "BU นี้ยังไม่มี LAB" ใน `renderRoles`) —
  Role ตั้งต้น (Session Admin สร้างด้วย SQL ตรง สำรองก่อนใน scratchpad `live-prod-roles/`, audit "สร้าง Role" ทั้งสอง): **"หัวหน้าการผลิต"** = `prod_entry` + `prod_approve` · BU102,
  **"หัวหน้าสายการผลิตนอกห้องทดลอง"** = `prod_entry` + `prod_soil_recipe` · BU102 — **ยังไม่ได้กำหนดให้ใคร (ผู้ใช้เลือกคนเองที่ Admin → ผู้ใช้ → แก้ไข)**: จนกว่าจะมีคนได้ `prod_soil_recipe`
  จะยังไม่มีใครตั้งสูตรดินได้ (เมนู "เตรียมวัสดุปลูก" เลือกสูตรไม่ได้) และจนกว่าจะมีคนได้ `prod_approve` ใบเบิกจะค้างที่ "รออนุมัติ" — ตรวจแล้ว: constraint + `admin_perm_label` ของฐานข้อมูลมีทั้งสองตัว,
  ประวัติแสดงชื่อไทย, ตารางสิทธิ์ทดสอบด้วย Playwright (ข้อมูลจำลอง)
- **แยกสิทธิ์ตามเมนู + ตารางสิทธิ์จัดกลุ่มตามเมนู — migration `0041_perm_split_by_menu.sql` (Session Admin, ผู้ใช้สั่ง "ทำตามที่คุณเสนอ" 2026-11-30) รันบน Supabase จริงแล้ว (สำรองใน scratchpad `live-0041/`, dry-run แบบ rollback ก่อน):**
  ผู้ใช้ตัดสินใจ 3 ข้อ: (1) แยกสิทธิ์ตามเมนู (2) **ไม่มีสิทธิ์ "ดู" — ทุกบัญชีดูได้เหมือนเดิม** (3) **ทุกสิทธิ์ติ๊กได้ทุก BU** (LAB/Production ของ BU ที่ยังไม่มีหน้าก็ติ๊กไว้ล่วงหน้าได้ — `LAB_BUS` ลบแล้ว) —
  **ตารางสิทธิ์ในหน้า Admin จัดกลุ่มตามเมนู** (`PERM_GROUPS` ใน admin.js; แถวหัวกลุ่ม `.adm-group` มีช่อง "ติ๊กทั้งกลุ่ม" ต่อ BU + สถานะติ๊กบางส่วน): โครงสร้างองค์กร (org_edit, process_edit, **cells_edit**, **staff_edit**) /
  วางแผนและปฏิบัติการ (plan_edit, **load_edit**, **master_edit**) / กรอกข้อมูล LAB (lab_entry, lab_recipe, **lab_variety**) / กรอกข้อมูล Production (prod_entry, prod_approve, prod_soil_recipe) / ระบบ (manage_users) — รวม 14 สิทธิ์ (ข้อเสนอเดิมนับ 13 เพราะยังไม่รวม prod_soil_recipe) —
  ชื่อใหม่: org_edit "แก้ผังองค์กร", process_edit "แก้กระบวนการทำงาน", plan_edit "แก้แผนการผลิต (Batch)" (เดิม "แก้แผนการผลิต / จัดการเจ้าหน้าที่"; ประวัติเก่าคงข้อความเดิม) —
  **ฐานข้อมูล:** check constraint `app_role_perms_perm_check` เพิ่ม 5 สิทธิ์, `admin_perm_label` ครบทุกสิทธิ์, **ย้าย Role เดิมแบบเพิ่มอย่างเดียว (31 รายการ ตรวจแล้วไม่มีสิทธิ์ใดหาย):** process_edit → +cells_edit,
  plan_edit → +staff_edit/load_edit/master_edit, lab_recipe → +lab_variety (ราย BU เดียวกัน) —
  **⚠️ ตัวตรวจสิทธิ์ของ 5 สิทธิ์ใหม่ยังใช้สิทธิ์เดิมอยู่ (เป็นของแท็บอื่น) — สิทธิ์ใหม่ยังไม่มีผลจริงจนกว่าแท็บเจ้าของเมนูจะเปลี่ยนมาตรวจสิทธิ์ใหม่:** หน้า Admin แสดงหมายเหตุสีเหลืองใต้ 5 แถวนั้น (`PENDING_ENFORCE` ใน admin.js — **ลบรายการออกเมื่อแท็บนั้นเปลี่ยนแล้ว**).
  Role เดิมถือทั้งสิทธิ์เดิมและใหม่ จึงสลับตัวตรวจทีละแท็บได้โดยไม่มีใครใช้งานไม่ได้ระหว่างทาง. งานส่งต่อ: **cells_edit** → RLS `process_cells`/`process_cell_meta` (เดิม `has_perm('process_edit')`) + `production-cells.js` (`pslCanEditProcess`) [แท็บกลุ่มการผลิต];
  **staff_edit** → `plan_assert_editor` ของ `plan_staff_list`/`plan_save_staff` + `canManage()` ใน planning.js [แท็บบุคลากร]; **load_edit** / **master_edit** → `plan_state_save` ตรวจ plan_edit ทั้งก้อน (ภาระงาน/ค่ามาตรฐานอยู่ใน plan_state เดียวกัน) ต้องแยกตรวจตามส่วนที่แก้ [แท็บจัดการภาระงาน / ค่ามาตรฐานการผลิต / แผนการผลิต];
  **lab_variety** → `lab_save_variety`/`lab_delete_variety` (เดิม `has_perm('lab_recipe')`) + `lab/varieties.js` [แท็บ Data Entry] — **✅ เสร็จ 2026-12-01** (`0043_lab_variety_perm.sql` รันแล้ว: `lab_save_variety`/`lab_delete_variety` ตรวจ `lab_variety`, `lab_whoami` คืน `can_variety`; commit `c50a606`) — Admin ตรวจในฐานข้อมูลจริงแล้วลบหมายเหตุสีเหลืองของ `lab_variety` ออกจาก `PENDING_ENFORCE` — **หมายเหตุ: ใน repo มี `0043` สองไฟล์ (`0043_lab_variety_perm.sql` ของ Data Entry กับ `0043_staff_edit_enforce.sql` ของแท็บบุคลากร) ทั้งคู่รันแล้ว เนื้อหาไม่เกี่ยวกัน — เลขถัดไปถือเป็น 0044**
- **`plan_state_save` ตรวจสิทธิ์ตามส่วนที่แก้ (Session แผนการผลิต, 2026-12-01, ตามงานส่งต่อจาก 0041) — ฝั่งหน้าเว็บขึ้นแล้ว + `supabase/migrations/0044_plan_state_perm_split.sql` (ผู้ใช้อนุมัติเลข 0044) **รันบน Supabase จริงแล้ว** (สำรองฟังก์ชันเดิมใน scratchpad `live-0044/`; ตรวจ: anon เรียก get/save/required ไม่ได้, authenticated เรียกได้เฉพาะ get/save, ทดสอบ save ด้วยบัญชีจริงใน transaction ที่ rollback — บันทึกข้อมูลเดิมผ่าน/ผู้ไม่มีสิทธิ์ถูกปฏิเสธ):**
  กติกา: `batches` → `plan_edit` · `M`+`g` → `master_edit` · `staff` ขั้นที่ทำได้/% เวลา/ความเร็ว/วันลา → `load_edit` · `staff` เพิ่ม-ลบคน/ชื่อ/อีเมล/ทีม/ใช้งาน → `staff_edit` หรือ `load_edit`
  (หน้าเจ้าหน้าที่เขียนรายชื่อลง plan_state ด้วย; เปลี่ยนทีมทำให้ขั้นที่ทำได้ถูกรีเซ็ตจึงนับเป็นรายชื่อ) · key อื่น → `plan_edit` · แถวแรกของ BU ต้องมีครบ plan+load+master — เทียบ M/g เฉพาะ key ที่มีทั้งสองฝั่ง
  (หน้าเว็บเติมค่าตั้งต้นใหม่ใน M ตอนโหลด ไม่ควรนับเป็นการแก้ของคนที่แก้แค่ Batch) — `plan_state_get` คืน `can_edit` (= มีอย่างน้อยหนึ่งสิทธิ์) + `can_plan/can_load/can_master/can_staff`
  — หน้าเว็บ (`planning.js`): `CLOUD.canPlan/canLoad/canMaster/canStaff` ตั้งใน `setCan(r)` (DB เก่าไม่มีคอลัมน์ = ใช้ `can_edit` แทน); `lockPerm()` ล็อกเฉพาะส่วนของหน้าแผน (ช่อง Batch, ปุ่มเพิ่ม/ลบ Batch, ปุ่มแก้ค่า Master → ดู) —
  **หน้า Master/ภาระงาน/เจ้าหน้าที่ ยังเปิดช่องแก้ตาม `can_edit` (ฝั่งหน้าเว็บของแท็บเหล่านั้นให้เปลี่ยนมาใช้ `CLOUD.canMaster`/`CLOUD.canLoad`/`CLOUD.canStaff` ของตัวเอง)** — ถ้าแก้ส่วนที่ไม่มีสิทธิ์ เซิร์ฟเวอร์ปฏิเสธพร้อมข้อความว่าขาดสิทธิ์อะไร (ขึ้นในแถบ "บันทึกไม่สำเร็จ") —
  แท็บ "แก้ปัญหา": ปุ่ม "ใช้กับแผนจริง" ตรวจสิทธิ์ตามชนิดการเปลี่ยน (Batch→plan, เพดานคน→master, ให้คนช่วย→load, เพิ่มคนใหม่→load/staff)

- **หน่วยการผลิตตรวจสิทธิ์ `cells_edit` แล้ว (2026-12-01, แท็บกลุ่มการผลิต, `0042_cells_edit_rls.sql` รันบน Supabase จริงแล้ว — เลข 0042 ใช้โดยไม่ได้ขอจาก Data Entry ตามงานส่งต่อของ Admin; สำรอง policy เดิมใน scratchpad `before_0042.json`):** write policy ของ `process_cells`/`process_cell_meta` = `has_perm('cells_edit', bu)` (`publish_process_cells` security invoker โดน policy เอง), `production-cells.js` `canEditBU()` = `pslCan('cells_edit', BU)` — ตารางอื่นที่ใช้ process_edit ไม่แตะ; Admin ลบรายการ cells_edit ออกจาก `PENDING_ENFORCE` ได้แล้ว
- **ส่งมอบไม่เกินขวดในขั้น + Production แบ่งรับ 1 ใบเข้าหลาย Batch / ทยอยรับคนละวัน (2026-10-20, ผู้ใช้สั่ง 2 ข้อ + เลือก "รับทยอยคนละวันได้" และ "เพิ่มเข้า Batch ที่มีอยู่แล้วได้ด้วย"):**
  (1) Modal ส่งมอบ (`/lab/`): ช่องจำนวนมี `max` + บรรทัด `#dl-avail` "ส่งได้สูงสุด N ขวด (ขวดที่อยู่ใน Cx · ขั้นที่ y ตอนนี้)", พิมพ์เกินแล้วขึ้นข้อความ + ปุ่มบันทึกกดไม่ได้ (ฐานข้อมูลตรวจซ้ำใน `lab_deliver` อยู่แล้ว)
  — ข้อความ error ต้องตั้งหลัง handler ของ `bindModal()` ที่ล้าง `.adm-error` ทุกครั้งที่พิมพ์ (ใช้ `setTimeout 0`)
  (2) **`supabase/migrations/0022_prod_partial_receipts.sql` (รันบน Supabase จริงแล้ว, สำรองใน scratchpad `live-0022/`):** ตาราง `prod_receipts` = การรับแต่ละครั้ง (ใบ + Lot → Batch, จำนวน, วันที่ — 1 ใบหลายแถว/หลาย Batch, public read),
  สถานะใบใหม่ **'Production รับบางส่วน'** — `prod_receive(..., p_batch default null)`: items `{delivery_no, lot_id, received, close}`, รับได้ไม่เกิน "รอรับ" (ส่ง − รับสะสม), `p_batch` = เติมเข้า Batch เดิม (null = สร้างใหม่),
  ใบปิด ('Production รับแล้ว') เมื่อรับครบ / ติ๊ก `close` / RPC ใหม่ **`prod_close_slip`** (ปุ่ม "ปิดใบ" บนแถวที่รับบางส่วน) — ส่วนที่ไม่ได้รับของใบที่ปิด = เสียตอนรับ;
  ตีกลับได้เฉพาะใบที่ยังไม่ได้รับเลย — `rnd_deliveries.received_bottles` = รับสะสม, `received_on`/`batch_id` = ของการรับครั้งล่าสุด (เก็บให้โค้ดเดิมอ่านได้) — ledger ของ LAB ไม่เปลี่ยน —
  หน้า Production: แถวรอรับแสดงสถานะ/รับแล้ว·รอรับ, Modal "รับเข้า Batch" มี dropdown `#rv-batch` (สร้างใหม่ · PB-… / เติมเข้า PB-…) และต่อแถว "รับครั้งนี้" + ติ๊ก "ปิดใบ"
  (รับครบ = ติ๊กเองและล็อก, ลดจำนวนลงแล้วเอาติ๊กอัตโนมัติออก), ตาราง Batch = วันที่สร้าง/รับล่าสุด/ครั้งที่รับ/ขวดที่รับเข้า, หน้ารายละเอียด Batch = รายการรับแต่ละครั้ง, การ์ด "เสียระหว่างรับ" นับเฉพาะใบที่ปิดแล้ว —
  หน้า LAB: การ์ดส่งมอบเดือนนี้นับจาก `prod_receipts` ตามวันที่รับ, ประวัติส่งมอบนับส่วนที่รับแล้ว/รอรับของใบรับบางส่วน — ทดสอบ SQL ทุกกรณีใน transaction ที่ rollback กับฐานข้อมูลจริง
  และหน้าเว็บด้วย Playwright (ดัก RPC เขียนไว้ ไม่บันทึกจริง)
- **หน้า LAB มี Header + เมนูซ้าย และเปลี่ยนชื่อเป็น "การเพาะพันธุ์" + หน้าเข้าสู่ระบบแบบใหม่ (2026-10-20, ผู้ใช้แนบภาพ 2 ภาพ):**
  `lab/index.html` ห่อด้วย `.app-shell.lab-shell` > `header.app-header` (ชื่อบริษัทไม่เป็นลิงก์ + ชิปผู้ใช้ `#lab-user` ชื่อ/ตำแหน่ง ▾ → เมนู ชื่อ/อีเมล + "ออกจากระบบ" `#lab-switch-btn`)
  + `.app-body` > `nav.app-sidebar#lab-sidebar` ("Navigation", "การเพาะพันธุ์" `#` / "สูตรอาหาร" `#media`, `.is-active` ตั้งใน `route()` แทน `.lab-app-tabs` ที่ลบแล้ว)
  + `main.app-main.lab-main` — **ใช้ class เดียวกับ app-header.js แต่สร้างใน markup เอง** (ผู้ใช้ของหน้านี้คือ session ของ staff-auth.js ไม่ใช่บัญชีเว็บหลัก; ไม่ได้แก้ไฟล์ใช้ร่วม) —
  ชิปผู้ใช้/เมนูซ้าย/hamburger ซ่อนตอนอยู่หน้า login (`setShell()` ใน lab.js) — หัวหน้า "การเพาะพันธุ์" (เดิม "ภาพรวม LAB"; บรรทัด "ผู้บันทึก: …" ถูกแทนด้วยชิป), การ์ด "ส่งมอบสำเร็จ" (เดิม "ส่งมอบ"),
  ปุ่มกลับ "กลับไปการเพาะพันธุ์" — CSS layout เท่านั้น `.lab-shell …` (มือถือ `align-self:stretch` แบบหน้า Admin)
  — **หน้าเข้าสู่ระบบ (staff-auth.js ใช้ร่วม /lab/ /production/ /entry/):** การ์ดกว้าง 840px (`.ent-staff-gate`), 1 แถวต่อ 1 คน (`.ent-staff-row`: ไอคอนสี่เหลี่ยมฟ้า + ชื่อ + ตำแหน่ง),
  ลิงก์ "เข้าด้วยบัญชีผู้ใช้อื่น →"; หน้าใส่รหัสแสดงแถวของคนที่เลือก — หัวข้อของ LAB = "เข้าสู่ระบบจัดการห้องทดลอง" — **ตำแหน่ง** = คอลัมน์ใหม่ `lab_staff.position`
  (`supabase/migrations/0023_staff_position.sql`, **รันบน Supabase จริงแล้ว**: `admin_set_staff_position`, `lab_login_list` คืน name/position/teams/login_email, `lab_whoami`/`prod_whoami` คืน position/staff/teams)
  — Admin กรอกช่อง "ตำแหน่ง" ในฟอร์มเจ้าหน้าที่; ว่าง = แสดงชื่อทีม ("เจ้าหน้าที่ห้องทดลอง"/"เจ้าหน้าที่ Production", `pslStaff.positionOf`) — บัญชีผู้ใช้เว็บ = "บัญชีผู้ใช้", ผู้ดูต่อท้าย "· ดูอย่างเดียว"
  — **/production/ มี Header + เมนูซ้ายแบบเดียวกันแล้ว (2026-10-20, ผู้ใช้สั่ง):** markup/class ชุดเดียวกับ /lab/ (`.app-shell.lab-shell`, id ขึ้นต้น `pd-`: `#pd-user`/`#pd-user-menu`/
  `#pd-switch-btn`/`#pd-sidebar`/`#pd-hamburger`, `setShell()` ใน production.js) — เมนูซ้ายมีรายการเดียว "ภาพรวม Production" (หน้ารายละเอียด Batch ยังอยู่ใต้รายการนี้),
  บรรทัด "ผู้บันทึก: …" ใต้หัวหน้าถูกแทนด้วยชิปผู้ใช้ (ตำแหน่งจาก `prod_whoami`) — /entry/ ยังไม่มี Header/เมนูซ้าย
- **⚠️ ช่วงทดสอบ (Version Test) — ข้อมูลที่กรอกผ่านเว็บตอนนี้เป็นข้อมูลทดสอบ (2026-10-14, ผู้ใช้สั่ง "ขอให้ข้อมูลตอนนี้เป็น Version Test ไปก่อน จนกว่าจะเริ่มใช้งานจริง"
  + เลือก "ป้ายทดสอบ + ล้างตอนใช้จริง" และ "เก็บไว้ ล้างเฉพาะที่กรอกช่วงทดสอบ"):** หน้า `/lab/`, `/production/`, `/entry/` แสดงป้าย
  "เวอร์ชันทดสอบ — ข้อมูลนี้จะถูกล้างเมื่อเริ่มใช้งานจริง" บนสุดของ `.lab-main` (ขึ้นทั้งตอนด่านอีเมลและในแอป) — ป้ายสร้างโดย **`test-mode.js`** (root, โหลดก่อน
  supabase-client.js ในทั้ง 3 หน้า) ใช้ component เดิม `.stale-banner` (+ `.test-mode-banner` ไว้อ้างอิงเท่านั้น ไม่มี CSS) — สวิตช์เดียว `PSL_TEST_MODE`
  ในไฟล์นั้น — ใช้งานทุกอย่างได้ตามปกติ — **ห้ามล้างข้อมูลจนกว่าผู้ใช้จะสั่ง "เริ่มใช้งานจริง"** — ขั้นตอนตอนเริ่มใช้จริง: (1) แจ้งผู้ใช้ว่าจะลบอะไรกี่แถว
  (2) dump `rnd_lots`/`rnd_moves`/`rnd_losses`/`rnd_deliveries`/`rnd_closures`/`prod_batches`/`audit_log` เป็น JSON ไว้ใน scratchpad และส่งให้ผู้ใช้
  (3) ลบเฉพาะแถวที่กรอกผ่านเว็บ (**`created_at is not null`**) ในทรานแซกชันเดียว ลำดับ: (ปลด `rnd_moves.prep_id`/`rnd_lots.start_prep_id` ของแถวยกมา ถ้ามี แล้วลบ `rnd_media_preps` ทั้งหมด — มีแต่จากเว็บ) → `rnd_deliveries` (ปลด `batch_id`) → `prod_batches` (ทั้งหมด
  — มีแต่จากเว็บ) → `rnd_closures` (created_at not null หรือ auto) → `rnd_losses` → `rnd_moves` → `rnd_lots` (Lot ที่สร้างผ่านเว็บ; ลบแถวลูกของ Lot เหล่านี้
  ทุกตารางก่อน) — **เก็บยอดยกมาจาก Excel ไว้** (52 Lot, แถว `rnd_moves` ที่ `created_at is null` 58 แถว 4,275 ขวด) — audit_log หมวด lab/production
  จะลบด้วยหรือไม่ให้ถามผู้ใช้ตอนนั้น (4) ตั้ง `PSL_TEST_MODE = false` แล้ว push (5) ตรวจหน้า LAB ว่ายอดกลับเป็นยอดยกมา — ณ 2026-10-14 มีข้อมูลจากเว็บ: ย้ายขั้น
  1 แถว (BS69-CN-S-100126-000 C0 5→6, 89→100 ขวด), Lot ใหม่/ขวดเสีย/ส่งมอบ/ปิด Lot/Batch = 0 — **ข้อควรระวัง:** Lot ที่ระบบปิดอัตโนมัติช่วงทดสอบ
  (`rnd_closures.auto`) ต้องลบแถวปิดด้วย ไม่งั้น Lot ยกมาจะค้างสถานะปิด
- **Report BU102: ลบ `.section-note` ทั้งหมด + มิติ "ภาพรวมทั้งกระบวนการ" ดึงจากผังกระบวนการสด (2026-10-06, คำสั่ง 2 ข้อ):**
  (1) `<p class="section-note">` ใน `BU102/views/report-view.html` ถูกลบทั้ง 14 จุด (รวมใน modal ตาราง KPI และโน้ตที่ JS เติม
  เช่น `#progress-*-note`/`#rnd-stage-info-note` — JS ทุกจุด null-guard อยู่แล้ว) **ห้ามเติม section-note กลับในหน้า Report** —
  section-note ในหน้า Process ไม่ได้แตะ (นอกขอบเขต) (2) **มิติภาพรวมเลิกใช้ตัวเลข static ของ `Process_PSL102_Data.xlsx` (16 ขั้น/527 วัน/
  35,200 กล้า)** — `renderReportOverview()` ใน flow-engine.js (เรียกท้าย `render()` ทุกครั้ง จึงตามการแก้ผังทันที) สร้าง stat tiles
  (`#overview-stat-tiles`), แถวรวมตาราง KPI (`#overview-kpi-total`), กราฟระยะเวลา (`#overview-duration-chart`), กราฟผลผลิต log
  (`#overview-yield-chart`) และตาราง 03 (`#overview-step-table`) จาก: ขั้นที่/ชื่อขั้น/เลนที่ทำ = กล่อง process ของ dept `main` ใน Supabase
  (`stepKeyOf`, ชื่อตัด "ขั้นที่ N —" และ "<ชื่อเลน>:" ออก, ใช้ชื่อในเลนแรก); วัน/ภาชนะ/ผลผลิต = `PSL_PROCESS_PLAN.main.steps` (fallback วัน
  จาก "N วัน" ใน meta_text); วันสะสมรวมตามเส้นทางหลัก (10A ไม่บวกเพราะวนกลับ); ผลผลิตขั้นต่ำ = qty 10B × ผลคูณ 5 อัตรารอด
  (`KPI_SURVIVAL`, ต้องตรงกับตาราง KPI) — ณ วันทำ: 16 ขั้น (16 = ส่งมอบไผ่สูง 100 ซม. ไม่มีในแผน Excel จึงเป็น "—"), 553 วัน, R&D 1–13 ·
  Production 6–16, 46,464 กล้า → ขั้นต่ำ ≈ 31,759 — สีแท่ง: R&D / Production / ลายทาง R&D+Production (คู่ขนาน, `.sw-both` + SVG pattern)
  — ตาราง KPI 6 แถว (ขั้นที่อ้างอิงยังตรงกับผัง) เหมือนเดิม — footer-note ย้ายเข้าในมิติภาพรวมและแก้ข้อความให้ตรงที่มา — Operation Report
  ไม่ได้แตะ (ยังอ้าง 24,059/19,977 ของแผนเดิมในการ์ด/ตาราง KPI Production)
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
  - **`.compare-card` (ทุกจุดที่ใช้ compareCard() — Management Report ทุกมิติ) ไม่มีแถบสี border-left
    ข้างหน้าอีกต่อไปแล้ว** ตามคำขอผู้ใช้ตรงๆ ("ทุกกล่องประเภทนี้ให้เอาแถบสีข้างหน้าออกให้หมด" พร้อมภาพตัด
    เฉพาะการ์ด "อัตราขยายพันธุ์ต่อรอบ Sub-culture"/"Contamination สะสมทั้งกระบวนการ" ในแท็บ R&D Report
    มาให้ดู) — เดิม `.compare-card{border-left-width:4px;}` แล้วมี `.is-ok`/`.is-off`/`.is-check` override
    เฉพาะสี border-left (เขียว/แดง/ส้มตามผลเทียบเป้า) ต่างจาก 3 ด้านที่เหลือซึ่งเป็นสีเทาปกติ — ลบทั้ง
    `border-left-width:4px` และ 3 บรรทัด `.compare-card.is-ok/is-off/is-check{border-left-color:...}`
    ออกจาก style.css ทั้งหมด เหลือแค่ `border:1px solid var(--line);` เส้นเดียวรอบกล่องเท่ากันทุกด้าน —
    **ตัวเลข "ผลจริง" (`.compare-actual`) ยังคงสีเขียว/แดง/ส้มตามเดิม ไม่ได้ถูกแตะต้อง** (`.compare-card.
    is-ok/is-off/is-check .compare-actual{color:...}` ยังอยู่ครบ) เพราะผู้ใช้ระบุเจาะจงแค่ "แถบสี" (แถบ
    ยาวข้างซ้ายของกล่อง) ไม่ใช่สีตัวเลขข้างใน ยังต้องแยกแยะผ่าน/ไม่ผ่านเป้าได้จากสีตัวเลขเหมือนเดิม — กระทบ
    ทุก `.compare-card` ในเว็บพร้อมกัน (component เดียวใช้ร่วมกันทุกที่ที่มี `compareCard()` เรียก: การ์ด
    Sub-culture/Contamination ในแท็บ R&D, การ์ด Contamination ในแท็บ Production, "ส่งมอบให้ Production",
    "จำนวนกล้าต่อ 1 ล็อตการผลิต") ไม่ต้องแก้ทีละจุด เพราะเป็น CSS class เดียวกันหมด
  - `productionActualProgress`: `hasReachedHandoff: false` เสมอในข้อมูลชุดนี้ (ดูข้อค้นพบด้านบน) —
    ถ้าวันหน้ามีล็อต Brance ไปถึง 10B แล้วจริง ต้องเปลี่ยนเป็น `true` และเติม `lots`/`bottles`/
    `estSeedlings` (สูตร: ขวดที่เร่งรากสำเร็จ × 10 กล้า/ขวด ตาม conversion factor ที่ระบุไว้ใน
    `Process_PSL102_Data.xlsx` เอง ไม่ใช่ตัวเลขที่คิดขึ้นเอง)
  ทุก field ข้างต้นต้องคำนวณใหม่จากไฟล์จริงเสมอถ้าข้อมูลอัปเดต โดยกรอง Brance ก่อนทุกครั้งตามที่อธิบายไว้
  ด้านบน — ไม่ใช่ประมาณการ ยกเว้นค่าที่ระบุชัดเจนว่า "คำนวณจากแผน"/"derived" ซึ่งต้องมีคำอธิบายที่มากำกับ
  ไว้เสมอ (`targetNote`/`note` ในแต่ละ object)
- **Production ทะเบียนกล้าไผ่/หน้า Batch ในห้อง LAB หน้าตาเหมือน R&D (2026-12-14, ผู้ใช้สั่ง):** ตัวกรอง (ค้นหา + ประเภท) อยู่ใต้แท็บเหนือตาราง และตัวเลือก "ประเภท" ตามแท็บ (ในห้อง LAB: รอเปลี่ยนขวด/แม่พันธุ์/เร่งราก, นอกห้อง LAB: เร่งราก/เปลี่ยนถุง/รอเปลี่ยนถุง/ข้อมูลเดิม; `kindsTab` ใน `renderReg`);
  หน้า Batch ที่ `inLab(x)` ใช้เลย์เอาต์เดียวกับ `renderLot` ของ /lab/ (meta, การ์ด 4 ใบ, การ์ดตำแหน่ง `.lab-pos-card` + ปุ่ม, ประวัติ) และโมดัล "ย้ายขั้น" เป็นแบบ R&D (ขวดที่นำมาย้าย = ทั้ง Batch อ่านอย่างเดียว, ขวดที่ได้ + ขนาดแบบ `.lab-seg`, สูตรอาหารสำหรับแม่พันธุ์) — ย้ายบางส่วนของ Batch ยังทำไม่ได้ (`prod_move_batch` ย้ายทั้ง Batch; ถ้าต้องการต้องมี migration 0048); ขวดที่ได้ < ที่นำมาย้าย (ไม่ใช่แม่พันธุ์) = ส่ง p_lost เป็นส่วนต่าง
- **Production: รับจาก R&D เติมเข้า Batch "รอเปลี่ยนขวด" ที่มีอยู่ได้ (2026-12-14, ผู้ใช้สั่ง; `0048_prod_receive_into_existing_batch.sql` รันบน Supabase จริงแล้ว — สำรองฟังก์ชันเดิมใน scratchpad `live-0047/before48.json`):** `prod_receive_rnd` เพิ่มพารามิเตอร์ท้าย `p_batch text default null` (null = สร้างใหม่เหมือนเดิม) — เติมเข้าได้เฉพาะ `in_rnd` ของ BU เดียวกัน สายพันธุ์เดียวกัน และ `prod_batch_left` ≥ 1 (ยังไม่เสร็จสิ้น); ผลคือ `start_qty` เพิ่ม + แถวที่มาใน `prod_batch_sources`; คืน `added: true`. หน้า `/production/` Modal รับเข้ามี dropdown `#rv-batch` (สร้างใหม่ / เติมเข้า PB-… ที่สายพันธุ์ตรงกับใบที่เลือก, กรองจาก start_qty − ที่เปลี่ยนไปแล้ว ส่วนตัวเลขจริงฐานข้อมูลตรวจซ้ำ). **รับจาก Supplier เติมเข้า Batch "รอเปลี่ยนถุง" (`in_sup`) ได้เหมือนกัน (2026-12-14, `0049_prod_receive_supplier_into_existing_batch.sql` รันบน Supabase จริงแล้ว, สำรองฟังก์ชันเดิมใน scratchpad `live-0047/before49.json`):** `prod_receive_supplier` เพิ่ม `p_batch` ท้าย (null = ใหม่) — ต้องเป็น `in_sup` BU เดียวกัน สายพันธุ์ตรงกับที่กรอก (`variety` เทียบหลัง btrim) และ `prod_batch_left` ≥ 1; modal `#nr-sup-modal` มี `#si-batch` กรองตามสายพันธุ์ที่พิมพ์ — **เลข migration ถัดไปคือ 0050.**
- **Production: แบ่งแม่พันธุ์ไปเร่งรากได้หลายครั้ง + เติมเข้า Batch เร่งรากที่แบ่งไว้แล้ว (2026-12-14, ผู้ใช้สั่ง; `0050_prod_split_root_into_existing.sql` รันบน Supabase จริงแล้ว — สำรองฟังก์ชันเดิมใน scratchpad `live-0047/before50.json`):** `prod_split_root` เพิ่มพารามิเตอร์ท้าย `p_target` (null = ตั้ง Batch เร่งรากใหม่เหมือนเดิม; แบ่งซ้ำกี่ครั้งก็ได้ตราบที่แม่พันธุ์ยังมีขวดคงเหลือ) — เติมเข้าได้เฉพาะ Batch `root` ที่แบ่งมาจากแม่พันธุ์ตัวนี้ ยังอยู่ขั้น 10B และมีขวดคงเหลือ (สูตร/ขนาดขวดคงตาม Batch เดิม, `start_qty` เพิ่ม, คืน `added: true`); Modal "แบ่งไปเร่งราก" มี `#sr-target` — **เลข migration ถัดไปคือ 0051**
- **Production: ติดตามสารอาหารรายขวด + ตัดยอดอัตโนมัติตอนเตรียมอาหารพืช (2026-12-14, ผู้ใช้สั่ง + ตอบ: ตั้งปริมาณต่อขวดที่ Item / ตัดอัตโนมัติ / ป้าย "ใกล้หมด" เมื่อเหลือ ≤20%; `0051_prod_chem_bottles.sql` รันบน Supabase จริงแล้ว — สำรองฟังก์ชันเดิมใน scratchpad `live-0047/before51.json`):**
  `prod_materials.pack_qty/pack_unit` (ปริมาณต่อ 1 ขวด; g/mg/kg/mL/L) ตั้งในฟอร์ม Item สารอาหาร (`prod_set_chem_pack`) — อนุมัติใบเบิกของ Item ที่หน่วย = "ขวด" และตั้ง pack_qty แล้ว `prod_decide_request` สร้างแถว `prod_chem_bottles` ขวดละเต็มปริมาณ —
  `prod_save_media_prep` เรียก `prod_chem_apply_prep` (บันทึกใหม่ / แก้ไขที่เปลี่ยนสูตรหรือปริมาตร): จับคู่ชื่อสารในสูตร (ไม่สนช่องว่าง/ตัวพิมพ์) หรือรหัสกับ Item สารอาหาร → หักจากขวดที่เปิดอยู่ ขวดเก่าก่อน แปลงหน่วยให้ ไม่พอ = หักเท่าที่มีและเก็บส่วนขาดเป็นแถว `prod_chem_usage` ที่ bottle_id null (ไม่บล็อกการบันทึก), แก้ไขซ้ำ = คืนยอดเก่าแล้วหักใหม่ —
  `prod_chem_bottle_adjust` ปรับยอดขวด (ต้องมีเหตุผล) — หน้า `/production/#chem`: การ์ด "ขวดใกล้หมด" + ตารางยอดรายขวด (แถบ `.pd-bar`, ป้ายใกล้หมด/หมดแล้ว, ปุ่ม "ปรับยอด"), หน้ารายละเอียดการเตรียมอาหารมี "ตัดยอดสารอาหารรายขวด" — เกณฑ์ใกล้หมด 20% คือค่าคงที่ `LOW_PCT` ใน nursery.js — ยังไม่มีขวดย้อนหลัง (ใบเบิกที่อนุมัติก่อน 0051 ไม่สร้างขวด; ขวดเก่าที่เปิดแล้วต้องรอเบิกใหม่) — **เลข migration ถัดไปคือ 0052**
- **Production: ปรับเกณฑ์ "ใกล้หมด" ของสารอาหารรายขวดได้ต่อรายการ (2026-12-15, ผู้ใช้สั่ง; `0052_prod_chem_low_pct.sql` รันบน Supabase จริงแล้ว — สำรองฟังก์ชันเดิมใน scratchpad `live-0047/before52.json`):** `prod_materials.low_pct` (% ของปริมาณเต็มขวด, 1–99, ค่าตั้งต้น 20) ตั้งในฟอร์ม Item สารอาหาร (ช่อง "เกณฑ์ใกล้หมด (% ของขวด)") ผ่าน `prod_set_chem_pack` พารามิเตอร์ท้าย `p_low_pct` (null = ไม่เปลี่ยน) — nursery.js `lowPctOf(code)` อ่านจาก `MATBY`; `LOW_PCT = 20` เหลือเป็นค่าตั้งต้นเท่านั้น — **เลข migration ถัดไปคือ 0053**
- **Production: รวมการรับเป็นจุดเดียว "รับกล้า" (2026-12-15, ผู้ใช้สั่ง — ฉบับร่างให้ตรวจก่อน; ฝั่งหน้าเว็บอย่างเดียว ไม่มี migration):** เมนูซ้าย "รับจาก R&D"/"รับจาก Supplier" รวมเป็น "รับกล้า" (route `''`, ลบเมนู Supplier — `#sup` ยังเปิดได้เป็น "ประวัติรับจาก Supplier" ลิงก์จากหัวหน้า) — ปุ่ม `#pd-pick-btn` "รับกล้า" เปิด `#pd-pick-modal` (production.js): **ประเภทการรับ** (รับกลุ่มกล้าในขวด / รับกล้าตุ้มตอน) + **รับจาก** (R&D / Supplier; Supplier ให้กรอกชื่อ) → "ถัดไป" เปิดฟอร์มเดิมตามประเภท: ขวด+R&D = เลือกใบส่งมอบในโมดัลแล้ว `openReceive()` (prod_receive_rnd), ตุ้มตอน+Supplier = `pslProdUI.openSupIntake(ชื่อ Supplier)` (prod_receive_supplier) — **ขวด+Supplier และตุ้มตอน+R&D ยังไม่มีใน backend** (ขึ้นข้อความ "ยังไม่เปิดใช้", ปุ่มถัดไปกดไม่ได้) — เนื้อฟอร์ม/RPC เดิมไม่เปลี่ยน; เลข migration ถัดไปยังเป็น 0053
- **Production: รับจาก Supplier เก็บเลขที่ใบสั่งซื้อ (PO) + เลขที่ใบส่งของ (2026-12-15, ผู้ใช้สั่ง "กรอกเลขใบสั่งซื้อ ใบส่ง" — กรอกเลขที่อย่างเดียว ยังไม่มีหน้าใบสั่งซื้อในระบบ; `0053_prod_supplier_po_dn.sql` รันบน Supabase จริงแล้ว — สำรองฟังก์ชันเดิมใน scratchpad `live-0047/before53.json`):** `prod_supplier_intakes.po_no/dn_no`, `prod_receive_supplier` เพิ่มพารามิเตอร์ท้าย `p_po`, `p_dn` (ฐานข้อมูลไม่บังคับ; **ฟอร์มรับจาก Supplier บังคับกรอกทั้งสองช่อง**), ตารางประวัติ `#sup` มีคอลัมน์ "ใบสั่งซื้อ / ใบส่งของ" — ฝั่ง R&D ใช้เลขใบส่งมอบ (`delivery_no`) ที่มีอยู่แล้ว — ถ้าจะทำใบสั่งซื้อในระบบต้องออกแบบเป็นกลุ่ม "จัดซื้อ" แยก — **เลข migration ถัดไปคือ 0054**
- **Production: "รับกล้า" เปลี่ยนเป็นเลือก "รับจาก" ก่อน แล้วเลือก "สิ่งที่รับ" (2026-12-15, ผู้ใช้สั่ง — แทนที่ "ประเภทการรับ" ของหัวข้อรวมการรับด้านบน; ฝั่งหน้าเว็บอย่างเดียว ไม่มี migration):** `#pd-pick-modal`: รับจาก **R&D** → สิ่งที่รับ = กลุ่มยอดในขวด (เลือกใบส่งมอบ → `openReceive()`, Batch รอเปลี่ยนขวด) / **กล้าที่ Hardening แล้ว (เพื่อเปลี่ยนถุง)** (`openSupIntake('R&D','rnd')` — ฟอร์ม `prod_receive_supplier` ด้วย supplier = 'R&D', `p_dn` = เลขที่ใบส่งมอบ/อ้างอิง, `p_po` null, เข้าเป็น Batch รอเปลี่ยนถุง) · รับจาก **Supplier** → ตุ้มตอน (กรอกชื่อ Supplier + PO + ใบส่งของ) — รายการสิ่งที่รับของแต่ละแหล่งอยู่ใน `PK_PROD` (production.js) เพิ่มได้ภายหลัง — **⚠️ กล้า Hardening จาก R&D ยังไม่ผูกกับใบส่งมอบของหน้า LAB** (ไม่มีใบในระบบ, กรอกเลขอ้างอิงเอง) — ถ้าจะให้ R&D ส่งมอบกล้า Hardening ผ่านใบส่งมอบ ต้องให้แท็บ Data Entry LAB เพิ่มฝั่งส่งมอบ (จุดส่งต่อ LAB → Production) แล้วค่อยย้ายมารับด้วยใบ — ประวัติ `#sup` เปลี่ยนชื่อเป็น "ประวัติการรับตุ้มตอน / กล้า Hardening" (รวมแถวที่ supplier = 'R&D')
- **Production: "รับกล้า" เป็นหน้าเดียว (2026-12-23, ผู้ใช้สั่ง — แทนที่ขั้น "ถัดไป"; ฝั่งหน้าเว็บอย่างเดียว ไม่มี migration):** `#pd-pick-modal` เลือก "รับจาก" + "ประเภทการรับ" แล้วฟอร์มของประเภทนั้นแสดงต่อท้ายในหน้าเดียวกัน กรอกครบกด "ยืนยันรับ" (`#pk-next`) ได้เลย — กลุ่มยอดในขวด = ติ๊กใบส่งมอบ + ฟอร์มตรวจรับ/ลายเซ็นเดิม (`#pd-recv-form`); กล้า Hardening/ตุ้มตอน = ฟอร์ม `openSupIntake` เดิม (ผู้ส่ง/Supplier กรอกในฟอร์ม) — **กลไก:** ย้าย DOM ของฟอร์มเดิมเข้า `#pk-body` (`pkMove`) แล้วคืนที่เดิมทุกครั้งที่ปิด/เปลี่ยนประเภท (`pkRestore`), ปุ่มยืนยันสั่งคลิกปุ่มบันทึกของฟอร์มเดิม, สำเร็จแล้วปิดผ่านอีเวนต์ `psl-done` (nursery.js `show()` และ rv-save ยิง) — RPC/validation ไม่เปลี่ยน; `show()` เก็บ error element ไว้ตอนสร้าง เพราะถูกย้ายออกจากโมดัล
- **Production: ฟอร์มรับกล้า Hardening/ตุ้มตอน จัดเป็น 3 หัวข้อตามแบบผู้ใช้ (2026-12-24, ฝั่งหน้าเว็บอย่างเดียว):** `openSupIntake()` ใน nursery.js แบ่ง 01 ข้อมูลการรับ (ผู้ส่ง/ชื่อผู้ส่ง*/ประเภทสินค้า/วันที่/เลขที่ใบส่งมอบหรือใบส่งของ/สายพันธุ์/PO) · 02 ตรวจนับและคัดคุณภาพ (จำนวนที่มาส่ง/หน่วย/แถวสาเหตุที่ไม่ผ่าน+จำนวน เพิ่มได้หลายแถวด้วย "+ เพิ่มเหตุผลที่ไม่ผ่าน") · 03 รับเข้า Batch; ฟุตเตอร์ของ `#pd-pick-modal` มี "จำนวนรับสุทธิ" (`#pk-net`) และปุ่ม "บันทึกรับกล้า" — **ไม่มีคอลัมน์ชื่อผู้ส่งในฐานข้อมูล:** ส่งเป็น `p_note` ขึ้นต้น "ผู้ส่ง: ชื่อ"; หลายเหตุผล = รวมยอดเป็น `p_rejected` และต่อสาเหตุเป็น `p_reason` ("เหตุผล (จำนวน), …") — RPC ไม่เปลี่ยน; ฟอร์มกลุ่มยอดในขวด (ตรวจรับใบส่งมอบ + ลายเซ็น) ยังเป็นแบบเดิม
- **Production: ส่วน 01 และ 03 ของ "รับกล้า" เหมือนกันทั้ง 3 ประเภทด้วย (2026-12-24):** 01 = ผู้ส่ง / ชื่อผู้ส่ง / ประเภทสินค้า / วันที่ / เลขที่ใบส่งมอบ (กลุ่มยอดในขวดเลือกจากใบรอตรวจรับ) / สายพันธุ์ (กลุ่มยอดในขวดแสดงตามใบ `#rv-var` อ่านอย่างเดียว) — เฉพาะ Supplier มีช่องชื่อ Supplier และ PO เพิ่มตามกติกา PO; 03 = Batch ปลายทาง → สรุป → หมายเหตุ (ย้าย `#rv-note` มาไว้ท้ายสุด)
- **Production: ส่วน 02 ของ "รับกล้า" เหมือนกันทั้ง 3 ประเภท (2026-12-24):** กลุ่มยอดในขวดใช้ จำนวนที่มาส่ง (`#rv-sent`, ค่าตั้งต้น = รอรับรวมของใบที่เลือก) + หน่วยขวด + แถวเหตุผลที่ไม่ผ่านหลายแถว (`#rv-rejs`); ระบบแบ่งจำนวนมาส่ง/ไม่ผ่านลงแต่ละใบตามลำดับ (`rvAllocate()`, ช่องต่อใบอ่านอย่างเดียว) แล้วส่ง `p_items` เฉพาะใบที่มีของมาส่ง, `p_reason` = เหตุผลต่อท้ายด้วยจำนวนเมื่อมีหลายข้อ — ไม่ต้องแก้ฐานข้อมูล
- **Production: "รับกล้า" เป็นฟอร์มเดียวตามแบบผู้ใช้ (2026-12-24, ผู้ใช้สั่งแก้ซ้ำ):** ตัวเลือก ผู้ส่ง (R&D/Supplier) และ ประเภทสินค้า ย้ายเข้าไปอยู่ในหัวข้อ 01 ของฟอร์ม (`pkPlace()` ใน production.js ย้าย `#pk-from-f`/`#pk-prod-f` มาแทน field readonly และคืนเมื่อปิด/เปลี่ยนประเภท), มี **ชื่อผู้ส่ง** ทุกประเภท (ส่งเป็น `p_note` ขึ้นต้น "ผู้ส่ง: …"); กลุ่มยอดในขวด: **เลขที่ใบส่งมอบเลือกจากใบรอตรวจรับในฟอร์มเลย** (ติ๊กได้หลายใบ — แสดงฟอร์มตลอด ปุ่มบันทึกกดไม่ได้จนกว่าจะเลือกใบ; เปลี่ยนใบไม่ล้างชื่อ/วันที่ผ่าน `openReceive(true, true)`) ยังต้องเซ็นต่อใบ และสาเหตุที่ไม่ผ่านเป็นข้อเดียวต่อครั้ง (RPC รับเหตุผลเดียว) ส่วน Hardening/ตุ้มตอนมีหลายเหตุผลได้; ช่องผู้ส่ง Supplier ในฟอร์มเปลี่ยนป้ายเป็น "ชื่อ Supplier"
- **Production: ฟอร์มตรวจรับกลุ่มยอดในขวด (`#pd-recv-form`) จัด 01/02/03 แบบเดียวกัน (2026-12-24):** 01 ผู้ส่ง R&D/ประเภทสินค้า/วันที่ · 02 ผลตรวจรับต่อใบ (+ลายเซ็น) + สาเหตุที่ไม่ผ่าน/หมายเหตุ · 03 Batch ปลายทาง; ยังเลือกใบส่งมอบได้หลายใบที่ช่องติ๊กด้านบนของโมดัล; ฟุตเตอร์ "จำนวนรับสุทธิ" แสดงทั้งขวด/ต้น — RPC ไม่เปลี่ยน
- **Production: ตารางใบส่งมอบรอตรวจรับแยกเป็นหน้า `#pending` (2026-12-15, ผู้ใช้สั่ง; ฝั่งหน้าเว็บอย่างเดียว):** หน้า "รับกล้า" เหลือการ์ดสรุป + ประวัติ — การ์ด "ใบส่งมอบรอตรวจรับ" มีลิงก์ `.rr-link-chip` "ดูใบส่งมอบรอตรวจรับ" (กดทั้งการ์ดได้) ไปหน้า `#pending` (`#pd-pending-page`, ปุ่มกลับ `#pd-pending-back`) ซึ่งมีตาราง/ตัวกรอง/ปุ่ม "รับเข้าเป็น Batch" เดิม (id ไม่เปลี่ยน)
- **Production: ประวัติการรับทั้งหมดรวมที่หน้า "รับกล้า" (2026-12-15, ผู้ใช้สั่ง; ฝั่งหน้าเว็บอย่างเดียว):** แท็บ "ประวัติการรับเข้า" ใน `renderStock()` (production.js) รวมการรับจาก R&D (`prod_receipts`, หน่วยขวด) + Supplier/กล้า Hardening (`prod_supplier_intakes`, หน่วยต้น) เรียงวันที่ใหม่→เก่า, คอลัมน์ "รับจาก"/"เอกสาร (ใบส่งมอบ / PO)" — ลบปุ่มไปหน้าประวัติตุ้มตอน, hash `#sup` เด้งกลับ `#rnd` (โค้ด `renderSup` ใน nursery.js ไม่มีทางเข้าแล้ว)
- **Production: การ์ดสรุปหน้า "รับกล้า" รวมทั้ง R&D และ Supplier/Hardening (2026-12-15, ผู้ใช้สั่ง "ปรับการ์ดสรุปใหม่"; `renderStats()` ใน production.js):** ใบส่งมอบรอตรวจรับ (R&D, มีปุ่มไปหน้า #pending) / รับเข้าเดือนนี้ (จำนวนครั้งรวม + แยก R&D ขวด · Supplier/Hardening ต้น) / Batch ที่ตั้งจากการรับเดือนนี้ (`in_rnd` รอเปลี่ยนขวด · `in_sup` รอเปลี่ยนถุง) / ไม่ผ่านเกณฑ์เดือนนี้ (ขวด · ต้น) — ตัดการ์ด "เสียระหว่างรับ" (ใบที่ปิดแล้ว) ออก
- **Production: ผู้ตรวจรับต้องเซ็นชื่อบนแท็บเล็ตทุกครั้งที่ตรวจรับจาก R&D — เซ็นแยกใบ (2026-12-15, ผู้ใช้สั่ง; `0054_prod_receipt_signature.sql` + `0055_prod_receipt_signature_per_slip.sql` รันบน Supabase จริงแล้ว — สำรองฟังก์ชันเดิมใน scratchpad `live-0047/before54.json`, `before55.json`):**
  โมดัล "รับเข้าเป็น Batch" มีช่องวาดลายเซ็นต่อ**ทุกใบส่งมอบ** (canvas + pointer events, `makePad()`/`rvPads` ใน production.js — **อย่าตั้งชื่อตัวแปร `pad` ชนฟังก์ชันเติมเลขศูนย์เดิมของไฟล์**) ต้องเซ็นครบทุกใบก่อนบันทึก (หน้าเว็บบอกเลขใบที่ขาด) —
  ลายเซ็นไปกับแต่ละรายการใน `p_items` (key `signature` = PNG data URL ≤ 400 KB); `prod_receive_rnd` เป็นรุ่น 7 พารามิเตอร์ (ไม่มี `p_signature` แล้ว) ขาดลายเซ็นใบใดใบหนึ่ง = ปฏิเสธทั้งครั้งและไม่เก็บอะไร —
  เก็บลงตาราง **`prod_receipt_signatures`** (`intake_no` PK = เลขรับ RR-…, `delivery_no`, `lot_id`, `signature`, `signed_by`, `signed_at`) — **แยกตารางเพราะ `prod_receipts` อ่านสาธารณะ**; ตารางลายเซ็นอ่านได้เฉพาะ authenticated ไม่ grant เขียน (เขียนผ่าน RPC เท่านั้น) —
  การปิดใบ (`prod_close_slip`) และการรับจาก Supplier/Hardening ยังไม่มีลายเซ็น — หน้าประวัติ "รับกล้า" มีคอลัมน์ "ลายเซ็น" (โหลดเฉพาะรายชื่อเลขรับตอนเปิดหน้า, กด "ดูลายเซ็น" ค่อยดึงรูปมาแสดงใน `#pd-sig-modal`) —
  **ฝั่ง R&D (หน้า LAB) แสดง "รับแล้วพร้อมลายเซ็น" เป็นงานของแท็บ Data Entry LAB: อ่านจาก `prod_receipt_signatures` (where `delivery_no` = เลขใบส่งมอบ; ใบหนึ่งมีได้หลายการรับ/หลายลายเซ็น) — ผู้ใช้ต้องไปสั่งแท็บนั้น** — **เลข migration ถัดไปคือ 0056**
- **Production: เมนู "ใบแจ้งของเข้า" (`#incoming`) (2026-12-15, ผู้ใช้สั่ง "ทำรอบแรกเลย" — ฝั่งหน้าเว็บอย่างเดียว ไม่มี migration):** เมนูซ้ายต่อจาก "รับกล้า" = รายการเอกสารแจ้งว่าจะมีของเข้าเท่าไร — รอบแรกมีเฉพาะใบส่งมอบ R&D (ยุบหน้า `#pending` เดิมเข้ามา, `#pending` redirect มา `#incoming`): การ์ดสรุป 4 ใบ (ค้างรับ/รอตรวจรับ/รับบางส่วน/รับแล้ว·ตีกลับ), ตัวกรอง สถานะ (ค่าตั้งต้น "ค้างรับ")/สายพันธุ์/ค้นหา + เดือน/ปีที่ส่ง, ตารางทุกสถานะมีคอลัมน์ แจ้งส่ง/รับแล้ว/ค้างรับ และปุ่ม "ดูใบ" (เปิดเอกสารกลาง) / "ปิดใบ" / "ตีกลับ" / ติ๊กเลือกเฉพาะใบที่ค้างรับเพื่อ "รับเข้าเป็น Batch" — การ์ด "ใบส่งมอบรอตรวจรับ" ในหน้า "รับกล้า" ลิงก์มาที่เมนูนี้ — **รอบสอง ทำแล้ว (2026-12-15): PO ของ Supplier** — แท็บ "ใบสั่งซื้อ (PO) Supplier" ในหน้า `#incoming` (`production/po.js`, `window.pslProdPO`): ตาราง PO (สั่ง/รับแล้ว/ค้างรับ/สถานะ เปิด·รับบางส่วน·รับครบ·ปิดก่อนครบ), "รับของ" (เปิดฟอร์มรับจาก Supplier พร้อม PO ที่เลือกไว้), "ดู" (ความคืบหน้ารายสายพันธุ์ + ประวัติการรับ), ผู้มีสิทธิ์ **`prod_po` "ออกใบสั่งซื้อ (PO) Production"** ออก/แก้/ปิด/เปิดใหม่/ลบ — **ไม่มีกำหนดส่ง** รับทีละรอบจนครบ; `supabase/migrations/0056_prod_purchase_orders.sql` (รันบน Supabase จริงแล้ว, สำรองใน scratchpad `live-0047/before56.json`): ตาราง `prod_purchase_orders`/`prod_po_lines` (อ่านเฉพาะ authenticated), `prod_supplier_intakes.po_id`, RPC `prod_po_save/close/reopen/delete`, `prod_receive_supplier` เพิ่ม `p_po_id` (14 อาร์กิวเมนต์) — **กติกา:** มี PO เปิดอยู่ของ Supplier+สายพันธุ์นั้น (ยังรับไม่ครบ) → ตอนรับ **ต้องอ้างอิง PO**; รับเกินจำนวนที่สั่ง (นับ มาส่ง−ไม่ผ่านเกณฑ์) ไม่ได้ (ผู้ออก PO ต้องเพิ่มจำนวน); ไม่มี PO ในระบบรับได้ (ช่องเลขที่ PO กระดาษ **ไม่บังคับแล้ว**); PO ครบ/ปิดแล้วไม่ต้องอ้างอิง; รับจาก R&D ไม่ใช้ PO; `prod_whoami` คืน `can_po` — **งานแท็บ Admin:** เพิ่มแถว `prod_po` ใน `PERM_DEFS` (กลุ่มกรอกข้อมูล Production) + `PERM_LABEL` และสร้าง Role (เช่น "จัดซื้อ Production" = `prod_entry` + `prod_po` · BU102) — ไม่มี Role ก็ยังไม่มีใครออก PO ได้ — การ์ดสรุปหน้า "รับกล้า" เปลี่ยนเป็น "รายการรับของเดือนนี้" (ครั้ง · ขวด | ต้น) และ "รายการรอรับ" (ใบ R&D · ขวด | PO Supplier · ต้น, มีปุ่มไปใบแจ้งของเข้า) — **เลข migration ถัดไปคือ 0057**
- **Production: "ใบรับ" = เอกสารใบส่งมอบกลางของแท็บ LAB (`entry/delivery-doc.js`, `window.pslDeliveryDoc`) (2026-12-15, ผู้ใช้สั่ง):** `/production/` โหลดไฟล์นี้ (แก้ไฟล์ไม่ได้ — เป็นของแท็บ Data Entry LAB) หน้าประวัติ "รับกล้า" แถวที่รับจาก R&D มีปุ่ม "ดูใบรับ" (`data-doc`, `openDeliveryDoc()` ใน production.js) เปิดเอกสารพร้อมดูตัวอย่าง/พิมพ์/PDF —
  ประกอบ doc จาก `D.deliveries` (แถวของเลขใบส่งมอบ) + `D.receipts` + ลายเซ็นที่ดึงจาก `prod_receipt_signatures` ตอนเปิด; ตารางผลการตรวจรับในเอกสารแสดงรูปลายเซ็นผู้ตรวจรับทุกครั้งที่รับ; สูตรอาหาร/ขนาดขวดของใบส่งมอบ Production ไม่มีข้อมูล (แสดงขีด) — ช่อง "ผู้ส่ง" ในเอกสารยังไม่มีลายเซ็น: ผู้ใช้จะสั่งให้ฝั่ง LAB เซ็นตอนส่งมอบเอง (งานแท็บ Data Entry LAB)
