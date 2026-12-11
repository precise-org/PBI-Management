# PBI-Management (ProcessCap) — คู่มือ Theme & UI (สำหรับ Session อื่นที่ต้องใช้หน้าตาเดียวกัน)

เอกสารนี้สรุปภาษาออกแบบ (design language) ของเว็บ ProcessCap — ค่าที่ระบุ **ดึงจาก `style.css` จริง** (ณ 2026-11-12)
ถ้าสงสัยว่าค่าไหนเปลี่ยนไป ให้เปิด `style.css` ดูต้นฉบับเสมอ ไฟล์นี้เป็นแผนที่ ไม่ใช่ต้นฉบับ

## 0. ก่อนเริ่มทำงานทุกครั้ง

1. ทำงานใน repo `precise-org/PBI-Management` branch `main` (`git pull --no-rebase origin main`) — เว็บจริง https://precise-org.github.io/PBI-Management/
   (Codeberg `ChadaF/ProcessCap` และ GitHub `chadapaffy/ProcessCap` เป็นของเก่า ห้าม push)
2. อ่าน `CLAUDE.md` ทั้งไฟล์ โดยเฉพาะหัวข้อ **"วิธีสั่งงานแก้ UI/UX"** (กฎ 7 ข้อ), **"การแบ่ง Session"**, **"เมนูซ้ายของ BU"**
3. ไฟล์ใช้ร่วม (`style.css` ส่วน component กลาง, `app-header.js`, `supabase-client.js`, `CLAUDE.md`) **ถามผู้ใช้ก่อนแก้**
4. ก่อน push: `git pull --no-rebase origin main` แล้ว `git push origin main` ห้าม force push

## 1. หลักการ (สำคัญที่สุด)

- **Component ชนิดเดียวกันต้องหน้าตาเหมือนกันทุกหน้า** (CLAUDE.md กฎข้อ 7 — กฎถาวร) — ก่อนทำ dropdown/ปุ่ม/แท็บ/หัวหน้า/สวิตช์/modal ใหม่
  ให้หา class ที่มีอยู่แล้วแล้ว **reuse ตรงๆ** ห้ามสร้าง variant ต่อหน้า
- ถ้าต้องต่างจริง (ตำแหน่ง/ระยะ) ให้เติม **modifier ที่แตะแค่ layout** เช่น `.report-head-select{margin-left:auto}` — ห้ามแตะขนาด/ฟอนต์/สี
- ตรวจด้วย Playwright เทียบ `getComputedStyle` กับ component ตัวเดิมในหน้าอื่นทุกครั้ง
- ธีมบังคับสว่าง: `<html data-theme="light">` ทุกหน้า (ใน `style.css` มี token dark อยู่ด้วยแต่ไม่ได้ใช้งานจริง)
- ไม่มี build step — HTML/CSS/JS ล้วน, stylesheet เดียวทั้งเว็บ (`style.css`); CSS เฉพาะเมนูแยกไฟล์ได้ (เช่น `BU102/planning.css`) แต่ต้อง scope ใต้ id ของ view
- Component ใหม่ที่ผู้ใช้สั่ง ให้เก็บ CSS ไว้ในกลุ่ม prefix ของ Session ตัวเอง (`pl-*`, `rr-*`/`mg-*`, `lab-*`/`pd-*`/`ent-*`, `adm-*`) ท้ายไฟล์

## 2. ฟอนต์

โหลดจาก Google Fonts (ใส่ใน `<head>` ทุกหน้า):

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kanit:wght@400;500;600;700&family=Sarabun:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap">
```

| ใช้กับ | ฟอนต์ |
|---|---|
| เนื้อความ/ฟอร์ม/ตาราง/เมนู (ค่าเริ่มต้นของ `body`) | **Sarabun** (fallback `Noto Sans Thai`, sans-serif) |
| หัวข้อ `h1–h3`, ตัวเลขเด่น (`.stat-value`), หัวการ์ด/KPI | **Kanit** |
| ตัวเลขรหัส/โค้ด (`.mono`) | **IBM Plex Mono** |

ขนาดที่ใช้บ่อย: ชื่อหน้า **22px** (ทุกหน้า) · หัวข้อย่อยในหน้า **18px** · หัวแผง `.rr-panel-title` 16.5px · ตัวเนื้อหา/ตาราง 13px ·
เมนู 13px · ป้ายเล็ก/คำอธิบาย 11–12.5px · ตัวเลขใน stat tile 28px (Kanit 700)

## 3. สี (token ใน `:root` ของ `style.css`)

| Token | ค่า | ใช้กับ |
|---|---|---|
| `--paper` | `#F4F7FB` | พื้นหลังหน้า |
| `--surface` | `#FFFFFF` | การ์ด/แผง/หัว/เมนู |
| `--surface-2` | `#EDF2F8` | hover, พื้นรอง, ปุ่ม disabled |
| `--ink` | `#16233A` | ตัวอักษรหลัก |
| `--ink-soft` | `#5B6A80` | ตัวอักษรรอง/คำอธิบาย |
| `--line` | `#DDE4EE` | เส้นขอบทั่วไป |
| `--line-strong` | `#BFCAD9` | เส้นขอบปุ่ม/ช่องกรอก |
| `--brand` / `--brand-soft` | `#1B4F8A` / `#E8EFF7` | ปุ่มหลัก, แท็บที่เลือก, สวิตช์ ทั่วไป/แก้ไข |
| `--rd` / `--prod` / `--main-dept` | `#1B4F8A` / `#0E6E7F` / `#6B4FA0` | สีประจำสาย R&D / Production / Main Process (แท็ก/แถบ) |
| `--decision` / `-soft` | `#8E6B1C` / `#F6EFDC` | กล่องตัดสินใจ/คำเตือนโทนเหลือง |
| `--shadow` | `0 1px 2px rgba(22,35,58,.06), 0 4px 14px rgba(22,35,58,.06)` | เงาการ์ด |

ภายใน `.app-shell` (หน้า BU101–104 และหน้าที่มี header กลาง): `--app-accent:#2563EB`, `--app-accent-soft:#EAF1FE`, `--app-brand-text:#1A9AD6`
→ ใช้กับเมนูซ้ายที่เลือกอยู่ ไอคอนผู้ใช้ ปุ่มกลับ

สีสถานะ (ป้าย `.rr-pill`): ok `#E3F6EC/#15803D` · wip `#FFF1D6/#B45309` · fail `#FDE8E8/#C53030` · none = `--paper`/`--ink-soft`
สีลบ/อันตราย: `#9B2C2C` (ghost), `#DC2626` (ไอคอนถังขยะ), ออกจากระบบ `#B42318`

Token เฉพาะ view (scope ใต้ id — ห้ามใช้นอกขอบเขต): `--pl-*` (`#planning-view`, `--pl-navy:#1E3A5F`), `--mg-*` (`#mgmt-view`), `--org-accent:#2563EB` (`.org-tree`)

กฎ: **ห้ามใช้ hex ตรงๆ ใน component ใหม่ถ้ามี token** — และถ้าต้องการสีใหม่ ให้ถามผู้ใช้ก่อน

## 4. โครงหน้า (App Shell)

```html
<div class="app-shell">
  <header class="app-header"></header>            <!-- เนื้อหาสร้างโดย app-header.js -->
  <div class="app-body">
    <nav class="app-sidebar" id="app-sidebar-nav">
      <span class="app-nav-label">โครงสร้างองค์กร</span>
      <button class="app-nav-item is-active" data-view="org" onclick="showView('org', true)"><svg/>ผังองค์กร</button>
      <span class="app-nav-label is-group">วางแผนและปฏิบัติการ</span> …
    </nav>
    <main class="app-main">
      <a class="app-back-link" href="../">← กลับหน้า Portal</a>
      <div id="org-view">…</div>
    </main>
  </div>
</div>
```

- Header: สูง ≥72px, พื้นขาว, เส้นล่าง `--line`, sticky; ซ้าย = "Precise Bamboo Bioindustries" (Sarabun 700 21px, ไม่มีโลโก้) ขวา = ปุ่มเข้าสู่ระบบ/ชิปผู้ใช้ — **สร้างโดย `app-header.js` ห้ามเขียนซ้ำเอง**
  (โหลดหลัง `supabase-client.js`)
- เมนูซ้าย: กว้าง 216px, sticky ใต้ header (`top:var(--app-header-h)` — ค่าวัดด้วย JS ห้าม hardcode), หัวกลุ่ม `.app-nav-label` (11px uppercase), กลุ่มที่ 2+ ใช้ `.is-group`,
  รายการ `.app-nav-item` (13px, ไอคอน 20px, active = พื้นฟ้าอ่อนตัวน้ำเงิน)
- เนื้อหา `.app-main`: padding `20px clamp(16px,4vw,48px) 56px`
- หน้าที่มี header แต่ไม่มีเมนูซ้าย: `.app-main.app-main-solo` (กว้างสูงสุด 1376px, `.is-wide` = เต็มจอ gutter แคบ)
- มือถือ: เมนูซ้ายซ่อน → `.app-hamburger`

## 5. Component กลาง (ใช้ class เหล่านี้ตรงๆ)

| Component | Class | ข้อกำหนด |
|---|---|---|
| **หัวหน้า** | `.org-page-head` > `.org-page-title` | ชื่อหน้า 22px/700 ทุกหน้า, ป้าย/ตัวเลือกวางขวาแถวเดียวกัน (`justify-content:space-between`, wrap ได้) |
| **Dropdown** | `.dept-focus-select.psl-select` | Sarabun 13px, สูง ~37px, มุม 8px, ขอบ `--line`, ลูกศร SVG — ห้ามทำ dropdown แบบอื่น. วางชิดขวา = `margin-left:auto` |
| **Multi-select** | `.psl-multi` | ปุ่ม = `.psl-select`, panel ติ๊ก (position:fixed) |
| **ตัวกรองวันที่** | `.lab-date-picks` > `.lab-date-pick` | **เดือน + ปี เป็น dropdown 2 ตัวแยกกัน (ค.ศ.) — ห้ามใช้ช่วงวันที่ (date range)** |
| **แท็บย่อย** | `.mini-tab-row` > `.mini-tab[aria-selected]` | 13.5px/600, เส้นใต้สี `--brand` เมื่อเลือก |
| **สวิตช์ ทั่วไป/แก้ไข** | `.org-mode-toggle` (ปุ่ม `.is-active`) | พิลล์สองช่อง, ที่เลือก = พื้น `--brand` ตัวขาว |
| **ปุ่ม** | `.btn`, `.btn-primary`, `.btn-ghost-danger`, `.btn-kpi-table`, `.org-tool-btn` | `.btn` 13px/600 มุม 6px; primary = พื้น `--brand`; disabled เป็นเทา (มีกฎกลางแล้ว); `.btn-kpi-table` = พื้น `--ink` มุม 10px Kanit |
| **ปุ่มบันทึกแบบแยก** | `.proc-save-split.org-save-split` | "บันทึก ▾" เมนูสำรอง/คืนค่า |
| **ไอคอนบนกล่อง** | `.qwp-icon.is-blue` / `.is-red` / `.is-light` | ดินสอ=น้ำเงิน ถังขยะ=แดง |
| **Modal** | `.modal-overlay` > `.modal-panel` (+ `.modal-head`, `.modal-close-btn`) | พื้นมืด `rgba(20,20,15,.45)`, panel กว้างสูงสุด 760px มุม 14px; modal สถานะบันทึก = `.save-toast` |
| **การ์ดตัวเลข** | `.stat-tiles` > `.stat-tile.rr-sum-tile` (`.stat-label/.stat-value/.stat-sub`) | พื้นขาว ขอบ `--line` มุม 12px เงา `--shadow` |
| **การ์ด KPI** | `.kpi-dash-grid` (3 คอลัมน์, `.is-two` = 2) > `.kpi-dash-card` | หัว Kanit 14.5px/600 |
| **แผง/ตาราง** | `.rr-panel` (+ `.rr-panel-head/.rr-panel-title/.rr-panel-filters`) + `.rr-data-table` (หรือ `.rev-table`) | แผงมุม 14px `overflow:hidden`; ตาราง 13px |
| **ป้ายสถานะ** | `.rr-pill.is-ok/.is-wip/.is-fail/.is-none` | |
| **ฟอร์ม** | `.adm-field` (label + input/select) | |
| **สถานะว่าง** | `.rr-empty` | ใช้กับ "ยังไม่มีข้อมูล/รอข้อมูล" |
| **แบนเนอร์เตือน** | `.stale-banner` | |

ข้อความที่ไม่มีข้อมูล: ขึ้น "ไม่มีข้อมูล"/"—"/"รอข้อมูล" **ห้ามแต่งตัวเลขขึ้นเอง**

## 6. ภาษาและเนื้อหา

- UI เป็นภาษาไทยเป็นหลัก คงคำศัพท์เฉพาะทางภาษาอังกฤษตามที่ใช้อยู่ (Batch, Lot, Master Data ฯลฯ)
- วันที่แสดงปี ค.ศ. รูปแบบ `DD/MM/YYYY` (ผัง/ป้ายอัพเดตล่าสุด) หรือวันไทยย่อ (`4 ม.ค. 27` ในตาราง Planning)
- ตัวเลขในตารางที่ต้องเรียงหลัก ใช้ `font-variant-numeric: tabular-nums`

## 7. การทดสอบก่อนส่งงาน

- Playwright + Chromium: `NODE_PATH=/opt/node22/lib/node_modules node script.js` (`/opt/pw-browsers/chromium`)
- เทียบ `getComputedStyle` (font-family/size/height/border-radius/color) ของ component ใหม่กับตัวเดิมในหน้าอื่น
- ทดสอบที่ความกว้าง ~1440px และ ~390px (มือถือ)
- sandbox โหลด `cdn.jsdelivr.net` (supabase-js) ไม่ได้ ต้อง route ไปไฟล์ local
- ถ้าผู้ใช้บอก "ยังไม่เปลี่ยน" ทั้งที่ Playwright ผ่าน → สงสัย cache ก่อน (GitHub Pages `max-age=600`; ตอนอยู่ Codeberg `max-age=60, stale-while-revalidate=3600`; ให้กด hard refresh)

## 8. การสั่งงาน UI ให้ตรงจุด (สรุปจาก CLAUDE.md)

1. เรียก element ด้วยชื่อ class/ชื่อจริงในโค้ด ไม่ใช้คำกว้างๆ ที่ซ้ำหลายจุด (เช่น "กล่อง KPI")
2. "นอกกรอบ = ไม่เปลี่ยนเลย" เป็นค่าเริ่มต้น
3. ภาพ mockup แนบเป็นรูปในแชท (ไม่ใช่ลิงก์ Figma)
4. คำสั่งหลายจุดแยกเป็นข้อ 1. 2. 3.
5. คำสั่งที่เสี่ยง revert งานเดิม → ถามยืนยันก่อน

## 9. ไฟล์ต้นฉบับที่ควรอ่านเมื่อต้องการรายละเอียด

| ไฟล์ | เนื้อหา |
|---|---|
| `style.css` | token (`:root` บรรทัดแรก), `.app-*` (≈บรรทัด 833–925), `.btn*` (≈490), `.psl-select` (≈571–590), `.mini-tab*` (≈1066), `.modal-*` (≈1240), `.org-page-head`/`.org-mode-toggle` (≈1337–1381), `.rr-*` (≈1670–1740), `.kpi-dash-*` (≈1136–1200) |
| `app-header.js` | Header กลาง + กล่องล็อกอิน |
| `BU102/index.html` | ตัวอย่าง shell เต็ม (sidebar 4 หมวด, pslLoadView, early boot script) |
| `BU102/planning.css` | ตัวอย่างการ scope CSS ใต้ `#planning-view` |
| `CLAUDE.md` | ประวัติการตัดสินใจ UI ทั้งหมด (ยาวมาก — อ่านหัวข้อที่เกี่ยวกับงานตัวเอง) |
