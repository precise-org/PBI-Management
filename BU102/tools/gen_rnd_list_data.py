# Build the R&D data-entry workbook (new format) that drives the Report ▸ Operation ▸ R&D pages.
import sys, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
from openpyxl.formatting.rule import FormulaRule

OUT = sys.argv[1]
FONT = 'Sarabun'
NAVY = '1B4F8A'
F_REQ = PatternFill('solid', fgColor=NAVY)          # required header
F_OPT = PatternFill('solid', fgColor='5B7DA8')      # optional header
F_CALC = PatternFill('solid', fgColor='8A8F98')     # auto-calculated header
F_CALC_CELL = PatternFill('solid', fgColor='F1F2F4')
F_EX = PatternFill('solid', fgColor='FFF7DB')       # example rows
F_TITLE = PatternFill('solid', fgColor='E6EEFB')
thin = Side(style='thin', color='D5D9E0')
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
WRAP = Alignment(wrap_text=True, vertical='top')
CENTER = Alignment(horizontal='center', vertical='center', wrap_text=True)
NROWS = 3000   # rows prepared with dropdowns/validation

def f(size=11, bold=False, color='1F2933', italic=False):
    return Font(name=FONT, size=size, bold=bold, color=color, italic=italic)

wb = Workbook()

# ------------------------------------------------------------------ masters
VARIETIES = [
    ('BM', 'Bambusa multiplex (Lour.) Raeusch.', 'ไผ่เลี้ยงลำ'),
    ('BO', 'Bambusa oliveriana Gamble', 'ไผ่หางช้าง'),
    ('BS69', 'Bambusa soldier', ''),
    ('DA69', 'Dendrocalamus asper', 'ไผ่ตง'),
    ('DG69', 'Dendrocalamus giganteus', 'ไผ่ยักษ์ปักกิ่ง'),
    ('DM69', 'Dendrocalamus minor', ''),
    ('DP', 'Dendrocalamus sericeus cl. Phamon', 'ไผ่ฟ้าหม่น'),
    ('DS62', 'Dendrocalamus sericeus Munro 62', 'ไผ่ซางหม่น 62'),
    ('DS63', 'Dendrocalamus sericeus Munro 63', 'ไผ่ซางหม่น 63'),
    ('DS69', 'Dendrocalamus sericeus Munro 69', 'ไผ่ซางหม่น 69'),
    ('DY69', 'Dendrocalamus yingjiangensis', 'ไผ่ยักษ์จีน'),
]
STEPS = [  # key, name, container, plan days, next, counts
    ('1', 'ตัดชิ้นส่วนไผ่ใส่ขวด (Explant)', 'ขวด 4 oz', 45, '2', 'Contamination'),
    ('2', 'เปลี่ยนอาหาร ครั้งที่ 1', 'ขวด 8 oz', 30, '3', 'Contamination'),
    ('3', 'เปลี่ยนอาหาร ครั้งที่ 2', 'ขวด 8 oz', 30, '4', 'Contamination'),
    ('4', 'เปลี่ยนอาหาร ครั้งที่ 3', 'ขวด 8 oz', 30, '5', 'Contamination'),
    ('5', 'Sub-culture #1', 'ขวด 8 oz', 30, '6', 'Contamination, Multiplication'),
    ('6', 'Sub-culture #2', 'ขวด 12 oz', 21, '7', 'Contamination, Multiplication'),
    ('7', 'Sub-culture #3', 'ขวด 12 oz', 21, '8', 'Contamination, Multiplication'),
    ('8', 'Sub-culture #4', 'ขวด 12 oz', 21, '9', 'Contamination, Multiplication'),
    ('9', 'Sub-culture #5', 'ขวด 12 oz', 21, '10A / 10B / ส่งมอบ', 'Contamination, Multiplication, True-to-type, ส่งมอบ'),
    ('10A', 'คัดแม่พันธุ์ (วนกลับขั้นที่ 6 รอบถัดไป)', 'ขวด 12 oz', None, '6 (Cycle ถัดไป)', '—'),
    ('10B', 'เร่งราก (Rooting)', 'ขวด 12 oz', 45, 'ออกนอก LAB', 'Rooting'),
]
MEDIA = ['MS + 2.0 mg/L NAA + 0.5 mg/L KT', 'MS + 1.0 mg/L BA', 'MS + 2.0 mg/L BA + 0.2 mg/L NAA', 'MS + 2.0 mg/L 2,4-D',
         'MS + 1.5 mg/L BA + 0.5 mg/L KT', 'MS + 1.2 mg/L NAA + 0.5 mg/L BA + 0.5 g/L AC', 'MS + 2.0 mg/L NAA',
         'MS + 2.0 mg/L NAA + 0.5 mg/L BA + 0.2 g/L charcoal', 'MS + 2.0 mg/L NAA + 0.5 mg/L BA + 0.5 g/L charcoal',
         'MS + 2.0 mg/L BA', 'MS + 2.0 mg/L BA + 0.5 mg/L NAA', 'MS + 1.0 mg/L BA + 0.2 mg/L NAA',
         'MS + 1.5 mg/L BA + 0.2 mg/L NAA', 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', 'MS + 4.0 mg/L BA + 0.1 mg/L NAA',
         'MS + 2.0 mg/L NAA + 0.5 mg/L BA + 0.3 g/L AC', 'MS + 1.0 mg/L 2,4-D', 'MS + 3.0 mg/L 2,4-D',
         'MS + 3.0 mg/L BA + 2.0 mg/L NAA', 'MS + 4.0 mg/L BA + 0.5 mg/L NAA + 0.5 mg/L AC', 'MS + 3.0 mg/L BA',
         'MS + 4.0 mg/L BA', 'MS + 4.0 mg/L BA + 0.5 mg/L KT', 'MS + 5.0 mg/L BA + 2.0 mg/L NAA',
         'MS + 1.0 mg/L BA + 0.05 mg/L TDZ', 'MS + 2.5 mg/L BA + 0.5 mg/L NAA', '3/4MS + 1.5 mg/L BA + 1.0 mg/L KT',
         'MS + 2.0 mg/L BA + 0.5 mg/L KT']
KPIS = [
    ('Contamination', 'ขั้นที่ 1–9', '≤ 5%', 'ขวดปนเปื้อน (D3) ÷ ขวดที่เข้าขั้น 1–9 (D1 + D2)', 'R&D'),
    ('Multiplication Rate', 'แต่ละขั้นที่ 5–9', '≥ 2 เท่า', 'ขวดที่ได้ในขั้นใหม่ ÷ ขวดดีที่นำมาย้าย (D2, ย้ายเข้าขั้น 5–9)', 'R&D'),
    ('True-to-type', 'ขั้นที่ 9', '≥ 99%', 'ต้นที่ตรงพันธุ์ ÷ ต้นที่ตรวจ (D4)', 'R&D'),
    ('Rooting', 'ขั้นที่ 10B', '≥ 85%', 'ขวดที่ออกรากผ่านเกณฑ์ ÷ ขวดที่ประเมิน (D5)', 'R&D'),
    ('ส่งมอบให้ Production', 'ส่งกลุ่มเยื่อขั้นที่ 9', '264 ขวด/เดือน', 'ผลรวมขวดที่ Production รับแล้ว ตามวันที่รับในเดือนปัจจุบัน (D6)', 'R&D'),
    ('Acclimatization Survival', 'ขั้นที่ 11–12', '≥ 90%', '— (นอก LAB — ข้อมูลจะกำหนดตอนออกแบบหน้า Production)', 'Production'),
    ('Hardening Survival', 'ขั้นที่ 13', '≥ 95%', '— (นอก LAB — ข้อมูลจะกำหนดตอนออกแบบหน้า Production)', 'Production'),
]
TYPES = ['กิ่งพันธุ์', 'เมล็ด']
CYCLES = ['C0', 'C1', 'C2', 'C3']
LOSS_TYPES = ['ปนเปื้อน - เชื้อรา', 'ปนเปื้อน - แบคทีเรีย', 'ปนเปื้อน - ไม่ระบุเชื้อ',
              'ตาย / สีน้ำตาล', 'ไม่เจริญเติบโต', 'ขวดแตก / อุบัติเหตุ', 'อื่นๆ (ระบุในหมายเหตุ)']
TTT_METHODS = ['ลักษณะสัณฐาน', 'Molecular marker (เช่น SSR)', 'อื่นๆ (ระบุในหมายเหตุ)']
DELIV_STATUS = ['รอ Production ยืนยันรับ', 'Production รับแล้ว', 'ตีกลับ']
CLOSE_RESULTS = ['สำเร็จ - ส่งมอบ/ออกนอก LAB ครบ', 'ไม่สำเร็จ - ปนเปื้อนทั้งหมด', 'ไม่สำเร็จ - ตายทั้งหมด',
                 'ไม่สำเร็จ - ไม่ตรงพันธุ์', 'ยุติโดยหัวหน้างาน']
STEP_KEYS = [s[0] for s in STEPS]

# ------------------------------------------------------------------ helpers
def title_block(ws, title, sub, ncols):
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncols)
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=ncols)
    c = ws.cell(1, 1, title); c.font = f(15, True, NAVY); c.fill = F_TITLE
    c.alignment = Alignment(vertical='center', indent=1)
    c = ws.cell(2, 1, sub); c.font = f(10, color='4A5563'); c.fill = F_TITLE
    c.alignment = Alignment(wrap_text=True, vertical='top', indent=1)
    ws.row_dimensions[1].height = 28
    ws.row_dimensions[2].height = 46

def header(ws, row, cols):
    """cols: list of (label, width, kind) kind = req|opt|calc"""
    for i, (label, width, kind) in enumerate(cols, start=1):
        c = ws.cell(row, i, label)
        c.font = f(10.5, True, 'FFFFFF')
        c.fill = {'req': F_REQ, 'opt': F_OPT, 'calc': F_CALC}[kind]
        c.alignment = CENTER; c.border = BOX
        ws.column_dimensions[get_column_letter(i)].width = width
    ws.row_dimensions[row].height = 48

def dv_list(ws, src, col, first, last=None, allow_blank=True, prompt=None):
    last = last or NROWS
    d = DataValidation(type='list', formula1=src, allow_blank=allow_blank, showDropDown=False)
    d.error = 'กรุณาเลือกจากรายการ'; d.errorTitle = 'ค่าไม่อยู่ในรายการ'; d.showErrorMessage = True
    if prompt:
        d.prompt = prompt; d.showInputMessage = True
    ws.add_data_validation(d); d.add(f'{col}{first}:{col}{last}')

def dv_int(ws, col, first):
    d = DataValidation(type='whole', operator='greaterThanOrEqual', formula1='0', allow_blank=True)
    d.error = 'กรอกจำนวนเต็มตั้งแต่ 0 ขึ้นไป'; d.showErrorMessage = True
    ws.add_data_validation(d); d.add(f'{col}{first}:{col}{NROWS}')

def dv_date(ws, col, first):
    d = DataValidation(type='date', operator='between', formula1='DATE(2020,1,1)', formula2='DATE(2035,12,31)', allow_blank=True)
    d.error = 'กรอกวันที่ (วัน/เดือน/ปี ค.ศ.) เช่น 06/10/2026'; d.showErrorMessage = True
    ws.add_data_validation(d); d.add(f'{col}{first}:{col}{NROWS}')

def fmt_cols(ws, first, spec):
    """spec: {col_letter: 'date'|'text'|'int'|'pct'|'x'}"""
    nf = {'date': 'dd/mm/yyyy', 'text': '@', 'int': '#,##0', 'pct': '0.0%', 'x': '0.00"×"'}
    for col, kind in spec.items():
        for r in range(first, first + 400):   # formatting for the first 400 rows (keeps file light)
            ws[f'{col}{r}'].number_format = nf[kind]

def write_rows(ws, first, rows, example=True):
    for ri, row in enumerate(rows):
        for ci, v in enumerate(row, start=1):
            if v is None: continue
            c = ws.cell(first + ri, ci, v)
            c.font = f(10.5, italic=example, color='5C4A12' if example else '1F2933')
            if example: c.fill = F_EX
            c.border = BOX; c.alignment = Alignment(vertical='top', wrap_text=True)

def calc_cells(ws, first, col, formula_fn, n=400):
    for r in range(first, first + n):
        c = ws[f'{col}{r}']
        c.value = formula_fn(r)
        c.fill = F_CALC_CELL; c.font = f(10.5, color='4A5563')

def finish(ws, hdr_row, ncols):
    ws.freeze_panes = ws.cell(hdr_row + 1, 3)
    ws.auto_filter.ref = f'A{hdr_row}:{get_column_letter(ncols)}{NROWS}'
    ws.sheet_view.zoomScale = 100

D = lambda y, m, d: dt.date(y, m, d)

# ================================================================== 0. README
ws = wb.active; ws.title = 'อ่านก่อนกรอก'
ws.sheet_view.showGridLines = False
ws.column_dimensions['A'].width = 4
ws.column_dimensions['B'].width = 30
ws.column_dimensions['C'].width = 62
ws.column_dimensions['D'].width = 26
ws.column_dimensions['E'].width = 30
r = 1
ws.cell(r, 2, 'แบบบันทึกข้อมูล R&D IN-LAB — BU102 Micropropagation').font = f(18, True, NAVY); r += 1
ws.cell(r, 2, 'ข้อมูลชุดนี้ใช้แสดงผลในหน้า Report ▸ Operation ▸ R&D (การ์ด KPI 5 ใบ, ข้อมูลตามขั้นตอน/สายพันธุ์, หน้า Contamination, หน้าส่งมอบ, หน้ารายละเอียด Lot) '
        '— ออกแบบใหม่ทั้งหมด ไม่อิงไฟล์บันทึกรูปแบบเดิม').font = f(11, color='4A5563')
ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5); ws.cell(r, 2).alignment = WRAP; ws.row_dimensions[r].height = 34; r += 2

ws.cell(r, 2, 'กติกาการกรอก (สำคัญ)').font = f(13, True, NAVY); r += 1
RULES = [
    ('1 แถว = 1 เหตุการณ์', 'ทุกครั้งที่ย้ายขั้น/เปลี่ยนอาหาร, ทิ้งขวดเสีย, ตรวจ, ส่งมอบ ให้เพิ่มแถวใหม่เสมอ — ห้ามแก้ทับแถวเดิม (ต้องการประวัติทุกขั้นเพื่อดูว่าช่วงไหนเสียมากสุด)'),
    ('ใส่เลขขั้นทุกแถว', 'ทุกแถวต้องมี "ขั้นที่" (1–9, 10A, 10B) — ข้อมูลเดิมเสียประวัติเพราะเลขขั้นถูกเปลี่ยนในแถวล่าสุดแถวเดียว'),
    ('รหัส Lot ต้องตรงกันทุกแผ่น', 'รหัส Lot ลงทะเบียนครั้งเดียวในแผ่น D1 แล้วใช้รหัสเดิมทุกแผ่น (คัดลอกวาง ห้ามพิมพ์ใหม่ให้ต่างแม้เว้นวรรคเดียว)'),
    ('วันที่ระดับวัน', 'กรอกวัน/เดือน/ปี ค.ศ. (เช่น 06/10/2026) — ใช้นับวันอยู่ในขั้น, กำหนดเปลี่ยนขั้น และยอดส่งมอบรายเดือน'),
    ('นับเป็น "ขวด"', 'ทุกช่องจำนวนนับเป็นขวด ยกเว้นแผ่น D4 (True-to-type) นับเป็น "ต้น/ตัวอย่าง"'),
    ('ขวดเสียบันทึกแยก', 'ขวดปนเปื้อน/ตายที่ทิ้ง ให้บันทึกในแผ่น D3 ทุกครั้งที่ทิ้ง (รวมที่คัดทิ้งตอนย้ายขั้นด้วย) 1 แถวต่อ 1 สาเหตุ'),
    ('ขวดดีที่นำมาย้าย', 'ในแผ่น D2 ใส่เฉพาะขวดดีที่นำไปย้ายจริง (ไม่รวมขวดที่ทิ้ง เพราะบันทึกแล้วใน D3)'),
    ('แยกสายไป 2 ขั้น = 2 แถว', 'เช่น ขั้นที่ 9 แบ่งไป 10A และ 10B ในวันเดียวกัน ให้กรอก 2 แถว (9→10A, 9→10B)'),
    ('Cycle', 'เริ่มต้นเป็น C0 — เมื่อย้าย 10A กลับไปขั้นที่ 6 ให้ใช้ Cycle ถัดไป (C0→C1→C2→C3) ตามผังกระบวนการ'),
    ('ส่งมอบนับเมื่อรับแล้ว', 'ยอดส่งมอบบนหน้า R&D นับเฉพาะแถวที่ Production เปลี่ยนสถานะเป็น "Production รับแล้ว" ใช้จำนวนขวดที่รับจริง และนับเข้าเดือนตามวันที่ Production รับ'),
    ('ช่องสีเทา = ระบบคำนวณ', 'ห้ามพิมพ์ทับ (แสดงไว้ช่วยตรวจทานตอนกรอก)'),
    ('แถวสีเหลือง = ตัวอย่าง', 'ลบแถวตัวอย่างออกก่อนกรอกข้อมูลจริง'),
]
for k, v in RULES:
    a = ws.cell(r, 2, k); a.font = f(11, True); a.alignment = WRAP; a.border = BOX
    b = ws.cell(r, 3, v); b.font = f(11); b.alignment = WRAP; b.border = BOX
    ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=5)
    ws.row_dimensions[r].height = 36; r += 1
r += 1
ws.cell(r, 2, 'สีหัวคอลัมน์').font = f(13, True, NAVY); r += 1
for fill, label in [(F_REQ, 'ต้องกรอก'), (F_OPT, 'กรอกถ้ามี'), (F_CALC, 'ระบบคำนวณ (ห้ามพิมพ์)'), (F_EX, 'แถวตัวอย่าง')]:
    c = ws.cell(r, 2, label); c.fill = fill; c.border = BOX
    c.font = f(11, True, '5C4A12' if fill is F_EX else 'FFFFFF'); r += 1
r += 1
ws.cell(r, 2, 'แผ่นงานในไฟล์นี้').font = f(13, True, NAVY); r += 1
for i, h in enumerate(['แผ่น', 'เก็บอะไร', 'ใครกรอก', 'กรอกเมื่อไร'], start=2):
    c = ws.cell(r, i, h); c.font = f(11, True, 'FFFFFF'); c.fill = F_REQ; c.border = BOX
r += 1
SHEETS = [
    ('M1_สายพันธุ์', 'รายชื่อสายพันธุ์ + รหัส', 'หัวหน้า R&D', 'เมื่อมีสายพันธุ์ใหม่'),
    ('M2_ขั้นตอน', 'ขั้นในห้อง LAB + ระยะเวลาตามแผน (อ้างอิงผังกระบวนการ)', 'ไม่ต้องกรอก', '—'),
    ('M3_สูตรอาหาร', 'รายชื่อสูตรอาหารที่ใช้', 'หัวหน้า R&D', 'เมื่อมีสูตรใหม่'),
    ('M4_เป้าหมายKPI', 'เป้าหมาย 7 ตัวชี้วัด (ตรงกับปุ่ม "KPI & เป้าหมาย")', 'หัวหน้า R&D', 'เมื่อเป้าเปลี่ยน'),
    ('D1_ลงทะเบียนLot', '1 แถวต่อ 1 Lot — ข้อมูลตั้งต้น (= เข้าขั้นที่ 1)', 'เจ้าหน้าที่ LAB', 'วันที่เริ่มเพาะ'),
    ('D2_ย้ายขั้น', '1 แถวต่อการย้ายขั้น/เปลี่ยนอาหาร 1 ครั้ง', 'เจ้าหน้าที่ LAB', 'ทุกครั้งที่ย้าย'),
    ('D3_ขวดเสีย', '1 แถวต่อการทิ้งขวด 1 ครั้ง 1 สาเหตุ', 'เจ้าหน้าที่ LAB', 'ทุกครั้งที่ทิ้ง'),
    ('D4_True-to-type', '1 แถวต่อการตรวจ 1 ครั้ง', 'ผู้ตรวจ/หัวหน้า R&D', 'เมื่อได้ผลตรวจ'),
    ('D5_Rooting', '1 แถวต่อการประเมินการออกราก 1 ครั้ง', 'เจ้าหน้าที่ LAB', 'ครบกำหนดขั้น 10B'),
    ('D6_ส่งมอบ', '1 แถวต่อการส่งมอบ 1 ครั้งต่อ 1 Lot', 'R&D (ผู้ส่ง) + Production (ผู้รับ)', 'วันที่ส่ง / วันที่รับ'),
    ('D7_ปิดLot', '1 แถวต่อ Lot ที่จบ (สำเร็จหรือไม่สำเร็จ)', 'หัวหน้า R&D', 'วันที่ Lot จบ'),
    ('ข้อมูลที่ต้องกรอก', 'คำอธิบายทุกช่อง: หน่วย/ตัวอย่าง/นำไปคำนวณอะไร', 'อ่านอ้างอิง', '—'),
    ('หน้าจอ↔ข้อมูล', 'แต่ละส่วนบนหน้า Report ดึงจากช่องไหน คำนวณอย่างไร', 'อ่านอ้างอิง', '—'),
]
for row in SHEETS:
    for i, v in enumerate(row, start=2):
        c = ws.cell(r, i, v); c.font = f(10.5, i == 2); c.border = BOX; c.alignment = WRAP
    r += 1
r += 1
ws.cell(r, 2, 'รูปแบบรหัส Lot ที่แนะนำ').font = f(13, True, NAVY); r += 1
c = ws.cell(r, 2, '[รหัสสายพันธุ์]-[แหล่งที่มา]-[B=กิ่งพันธุ์ / S=เมล็ด]-[วันเริ่มเพาะ DDMMYY]-[ลำดับ 3 หลัก]   เช่น DS62-TH-B-061026-001')
c.font = f(11); ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5)

# ================================================================== masters sheets
def master(name, title, sub, cols, rows, widths_kind=None):
    ws = wb.create_sheet(name)
    title_block(ws, title, sub, len(cols))
    header(ws, 3, cols)
    write_rows(ws, 4, rows, example=False)
    ws.freeze_panes = 'A4'
    return ws

m1 = master('M1_สายพันธุ์', 'M1 · สายพันธุ์',
            'รายชื่อเริ่มต้นนำมาจากสายพันธุ์ที่มีในห้อง LAB ตอนนี้ — แก้/เพิ่มได้ รหัสสายพันธุ์ต้องไม่ซ้ำ (ใช้ใน dropdown ของแผ่น D1)',
            [('รหัสสายพันธุ์', 16, 'req'), ('ชื่อวิทยาศาสตร์', 40, 'req'), ('ชื่อไทย', 22, 'opt'), ('ใช้งานอยู่', 12, 'req'), ('หมายเหตุ', 34, 'opt')],
            [(c, s, t, 'ใช่', None) for c, s, t in VARIETIES])
for col in 'A': fmt_cols(m1, 4, {col: 'text'})
dv_list(m1, '"ใช่,ไม่ใช่"', 'D', 4, 200)

m2 = master('M2_ขั้นตอน', 'M2 · ขั้นตอนในห้อง LAB (อ้างอิง — ไม่ต้องกรอก)',
            'ระบบดึงชื่อขั้นและระยะเวลาตามแผนจาก "ผังกระบวนการ" บนเว็บ — ตารางนี้แสดงไว้ให้ผู้กรอกเห็นเลขขั้นที่ต้องใช้ ถ้าแก้ผังบนเว็บ ค่าบนหน้า Report จะเปลี่ยนตามผัง',
            [('ขั้นที่', 9, 'calc'), ('ชื่อขั้น', 40, 'calc'), ('ภาชนะ', 13, 'calc'), ('ระยะเวลาตามแผน (วัน)', 14, 'calc'),
             ('ขั้นถัดไปตามปกติ', 20, 'calc'), ('ใช้คำนวณ KPI', 40, 'calc')],
            [(k, n_, c, d if d is not None else 'ไม่มีกำหนด', nx, kp) for k, n_, c, d, nx, kp in STEPS])
fmt_cols(m2, 4, {'A': 'text'})
for rr in range(4, 4 + len(STEPS)): m2[f'A{rr}'].value = str(m2[f'A{rr}'].value)

m3 = master('M3_สูตรอาหาร', 'M3 · สูตรอาหาร',
            'รายชื่อเริ่มต้นนำมาจากสูตรที่ใช้อยู่ — เพิ่มสูตรใหม่ต่อท้ายได้ (ใช้ใน dropdown ของแผ่น D1/D2)',
            [('สูตรอาหาร', 54, 'req'), ('ใช้กับขั้น (ถ้ารู้)', 18, 'opt'), ('หมายเหตุ', 34, 'opt')],
            [(m, None, None) for m in MEDIA])

m4 = master('M4_เป้าหมายKPI', 'M4 · เป้าหมาย KPI (7 ตัวชี้วัด)',
            'ตรงกับหน้าต่าง "KPI & เป้าหมาย" บนหน้า R&D — แก้เป้าที่นี่เมื่อเป้าเปลี่ยน แล้วแจ้งผู้ดูแลเว็บ',
            [('ตัวชี้วัด', 26, 'req'), ('ขอบเขตขั้นตอน', 22, 'req'), ('เป้าหมาย', 16, 'req'), ('คำนวณจาก', 58, 'calc'), ('หน้า', 13, 'calc')],
            KPIS)

# lists for dropdowns (hidden sheet)
lst = wb.create_sheet('_lists')
LISTS = {'A': ('ประเภท', TYPES), 'B': ('Cycle', CYCLES), 'C': ('ประเภทการเสีย', LOSS_TYPES), 'D': ('วิธีตรวจ', TTT_METHODS),
         'E': ('สถานะส่งมอบ', DELIV_STATUS), 'F': ('ผลการปิด Lot', CLOSE_RESULTS), 'G': ('ขั้นที่', STEP_KEYS),
         'H': ('ขั้นที่ส่งมอบ', ['9', '10B'])}
for col, (h, vals) in LISTS.items():
    lst[f'{col}1'] = h
    for i, v in enumerate(vals, start=2):
        lst[f'{col}{i}'] = v; lst[f'{col}{i}'].number_format = '@'
lst.sheet_state = 'hidden'
def L(col):
    n_ = len(LISTS[col][1]) + 1
    return f"_lists!${col}$2:${col}${n_}"
VAR_SRC = "'M1_สายพันธุ์'!$A$4:$A$200"
MED_SRC = "'M3_สูตรอาหาร'!$A$4:$A$300"
LOT_SRC = "'D1_ลงทะเบียนLot'!$A$4:$A$3000"

# ================================================================== D1 Lot
ws = wb.create_sheet('D1_ลงทะเบียนLot')
cols = [('รหัส Lot', 24, 'req'), ('รหัสสายพันธุ์', 14, 'req'), ('ชื่อสายพันธุ์', 30, 'calc'), ('ประเภทเนื้อเยื่อ', 13, 'req'),
        ('วันที่เริ่มเพาะ\n(= เข้าขั้นที่ 1)', 15, 'req'), ('จำนวนขวดเริ่มต้น', 13, 'req'), ('สูตรอาหารเริ่มต้น', 36, 'req'),
        ('แหล่งที่มา\n(ต้นแม่/แปลง/ผู้ส่ง)', 22, 'opt'), ('ผู้บันทึก', 16, 'req'), ('หมายเหตุ', 30, 'opt')]
title_block(ws, 'D1 · ลงทะเบียน Lot', '1 แถวต่อ 1 Lot กรอกครั้งเดียวในวันที่เริ่มเพาะ — แถวนี้นับเป็น "การเข้าขั้นที่ 1" (ไม่ต้องกรอกซ้ำในแผ่น D2)', len(cols))
header(ws, 3, cols)
EX_LOTS = [
    ('DS62-TH-B-050126-001', 'DS62', None, 'กิ่งพันธุ์', D(2026, 1, 5), 50, 'MS + 2.0 mg/L BA + 0.2 mg/L NAA', 'แปลงแม่พันธุ์ A3', 'สมศรี', 'ตัวอย่าง — ลบได้'),
    ('DG69-CN-S-120126-002', 'DG69', None, 'เมล็ด', D(2026, 1, 12), 40, 'MS + 1.0 mg/L BA', 'เมล็ดนำเข้า ล็อต 2025-11', 'สมศรี', 'ตัวอย่าง — ลบได้'),
]
write_rows(ws, 4, EX_LOTS)
calc_cells(ws, 4, 'C', lambda r: f'=IF(B{r}="","",IFERROR(INDEX(\'M1_สายพันธุ์\'!$C$4:$C$200,MATCH(B{r},\'M1_สายพันธุ์\'!$A$4:$A$200,0))&" · "&INDEX(\'M1_สายพันธุ์\'!$B$4:$B$200,MATCH(B{r},\'M1_สายพันธุ์\'!$A$4:$A$200,0)),"ไม่พบรหัส"))')
fmt_cols(ws, 4, {'A': 'text', 'B': 'text', 'E': 'date', 'F': 'int'})
dv_list(ws, VAR_SRC, 'B', 4); dv_list(ws, L('A'), 'D', 4); dv_date(ws, 'E', 4); dv_int(ws, 'F', 4); dv_list(ws, MED_SRC, 'G', 4)
ws.conditional_formatting.add(f'A4:A{NROWS}', FormulaRule(formula=['AND(A4<>"",COUNTIF($A$4:$A$3000,A4)>1)'], fill=PatternFill('solid', fgColor='F8D7DA')))
finish(ws, 3, len(cols))

# ================================================================== D2 transfers
ws = wb.create_sheet('D2_ย้ายขั้น')
cols = [('รหัส Lot', 24, 'req'), ('Cycle', 8, 'req'), ('วันที่ย้าย', 13, 'req'), ('ย้ายจากขั้น', 10, 'req'), ('ย้ายเข้าขั้น', 10, 'req'),
        ('ขวดดีที่นำมาย้าย\n(จากขั้นเดิม)', 15, 'req'), ('ขวดที่ได้ในขั้นใหม่', 14, 'req'), ('สูตรอาหารในขั้นใหม่', 36, 'req'),
        ('อัตราขยาย\n(เท่า)', 11, 'calc'), ('ผู้บันทึก', 14, 'req'), ('หมายเหตุ', 30, 'opt')]
title_block(ws, 'D2 · ย้ายขั้น / เปลี่ยนอาหาร',
            '1 แถวต่อการย้าย 1 ครั้ง (ห้ามแก้ทับแถวเดิม) — "ขวดดีที่นำมาย้าย" ไม่รวมขวดที่ทิ้ง (ขวดทิ้งบันทึกในแผ่น D3) · แบ่งไปหลายขั้นวันเดียวกัน = กรอกหลายแถว', len(cols))
header(ws, 3, cols)
EX_MOVES = [
    ('DS62-TH-B-050126-001', 'C0', D(2026, 2, 19), '1', '2', 44, 44, 'MS + 2.0 mg/L BA + 0.2 mg/L NAA', None, 'สมศรี', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 3, 21), '2', '3', 42, 42, 'MS + 2.0 mg/L BA + 0.2 mg/L NAA', None, 'สมศรี', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 4, 20), '3', '4', 41, 41, 'MS + 2.0 mg/L BA', None, 'สมศรี', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 5, 20), '4', '5', 41, 82, 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', None, 'สมชาย', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 6, 19), '5', '6', 80, 180, 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', None, 'สมชาย', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 7, 10), '6', '7', 180, 400, 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', None, 'สมชาย', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 7, 31), '7', '8', 392, 820, 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', None, 'สมชาย', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 8, 21), '8', '9', 820, 1700, 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', None, 'สมชาย', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 9, 11), '9', '10A', 400, 400, 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', None, 'สมชาย', 'ตัวอย่าง: แบ่งสาย (แถว 1/2)'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 9, 11), '9', '10B', 600, 600, 'MS + 2.0 mg/L NAA + 0.5 mg/L BA + 0.5 g/L charcoal', None, 'สมชาย', 'ตัวอย่าง: แบ่งสาย (แถว 2/2) — อีก 700 ขวดส่งมอบ Production (D6)'),
    ('DS62-TH-B-050126-001', 'C1', D(2026, 9, 25), '10A', '6', 400, 900, 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', None, 'สมชาย', 'ตัวอย่าง: วนกลับขั้นที่ 6 → Cycle ถัดไป (C1)'),
    ('DG69-CN-S-120126-002', 'C0', D(2026, 2, 26), '1', '2', 31, 31, 'MS + 1.0 mg/L BA', None, 'สมศรี', 'ตัวอย่าง'),
]
write_rows(ws, 4, EX_MOVES)
calc_cells(ws, 4, 'I', lambda r: f'=IF(OR(F{r}="",G{r}="",F{r}=0),"",IF(OR(E{r}="5",E{r}="6",E{r}="7",E{r}="8",E{r}="9"),G{r}/F{r},"—"))')
fmt_cols(ws, 4, {'A': 'text', 'B': 'text', 'C': 'date', 'D': 'text', 'E': 'text', 'F': 'int', 'G': 'int', 'I': 'x'})
dv_list(ws, LOT_SRC, 'A', 4); dv_list(ws, L('B'), 'B', 4); dv_date(ws, 'C', 4)
dv_list(ws, L('G'), 'D', 4); dv_list(ws, L('G'), 'E', 4); dv_int(ws, 'F', 4); dv_int(ws, 'G', 4); dv_list(ws, MED_SRC, 'H', 4)
finish(ws, 3, len(cols))

# ================================================================== D3 losses
ws = wb.create_sheet('D3_ขวดเสีย')
cols = [('รหัส Lot', 24, 'req'), ('Cycle', 8, 'req'), ('วันที่ทิ้ง', 13, 'req'), ('ขั้นที่พบ', 10, 'req'), ('ประเภทการเสีย', 24, 'req'),
        ('จำนวนขวดที่ทิ้ง', 13, 'req'), ('นับเป็น\nContamination', 14, 'calc'), ('ผู้บันทึก', 14, 'req'), ('หมายเหตุ', 34, 'opt')]
title_block(ws, 'D3 · ขวดเสีย / ทิ้งขวด',
            'บันทึกทุกครั้งที่ทิ้งขวด (ระหว่างอยู่ในขั้น หรือคัดทิ้งตอนย้ายขั้น) — 1 แถวต่อ 1 สาเหตุ · "ขั้นที่พบ" = ขั้นที่ขวดนั้นอยู่ตอนพบ', len(cols))
header(ws, 3, cols)
EX_LOSS = [
    ('DS62-TH-B-050126-001', 'C0', D(2026, 1, 26), '1', 'ปนเปื้อน - แบคทีเรีย', 4, None, 'สมศรี', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 2, 19), '1', 'ตาย / สีน้ำตาล', 2, None, 'สมศรี', 'ตัวอย่าง: คัดทิ้งตอนย้ายขั้น'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 3, 10), '2', 'ปนเปื้อน - เชื้อรา', 2, None, 'สมศรี', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 4, 20), '3', 'ปนเปื้อน - เชื้อรา', 1, None, 'สมศรี', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 6, 5), '5', 'ปนเปื้อน - ไม่ระบุเชื้อ', 2, None, 'สมชาย', 'ตัวอย่าง'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 7, 31), '7', 'ปนเปื้อน - เชื้อรา', 8, None, 'สมชาย', 'ตัวอย่าง'),
    ('DG69-CN-S-120126-002', 'C0', D(2026, 1, 30), '1', 'ปนเปื้อน - เชื้อรา', 9, None, 'สมศรี', 'ตัวอย่าง'),
    ('DG69-CN-S-120126-002', 'C0', D(2026, 4, 2), '2', 'ปนเปื้อน - เชื้อรา', 31, None, 'สมศรี', 'ตัวอย่าง: ทิ้งหมดแล้วปิด Lot (D7)'),
    ('DS62-TH-B-050126-001', 'C0', D(2026, 10, 5), '10B', 'ไม่เจริญเติบโต', 80, None, 'สมชาย', 'ตัวอย่าง: ไม่ออกราก (D5)'),
]
write_rows(ws, 4, EX_LOSS)
calc_cells(ws, 4, 'G', lambda r: f'=IF(E{r}="","",IF(LEFT(E{r},8)="ปนเปื้อน","ใช่","ไม่"))')
fmt_cols(ws, 4, {'A': 'text', 'B': 'text', 'C': 'date', 'D': 'text', 'F': 'int'})
dv_list(ws, LOT_SRC, 'A', 4); dv_list(ws, L('B'), 'B', 4); dv_date(ws, 'C', 4); dv_list(ws, L('G'), 'D', 4)
dv_list(ws, L('C'), 'E', 4); dv_int(ws, 'F', 4)
finish(ws, 3, len(cols))

# ================================================================== D4 True-to-type
ws = wb.create_sheet('D4_True-to-type')
cols = [('รหัส Lot', 24, 'req'), ('Cycle', 8, 'req'), ('วันที่ได้ผลตรวจ', 14, 'req'), ('ขั้นที่เก็บตัวอย่าง', 12, 'req'),
        ('วิธีตรวจ', 26, 'req'), ('จำนวนตัวอย่างที่ตรวจ\n(ต้น)', 15, 'req'), ('จำนวนที่ตรงพันธุ์\n(ต้น)', 15, 'req'),
        ('True-to-type', 12, 'calc'), ('ผู้ตรวจ / หน่วยตรวจ', 20, 'req'), ('เลขที่รายงานผล', 18, 'opt'), ('หมายเหตุ', 28, 'opt')]
title_block(ws, 'D4 · ผลตรวจ True-to-type', '1 แถวต่อการตรวจ 1 ครั้งของ 1 Lot — ตาม KPI ตรวจที่ขั้นที่ 9 (ก่อนแบ่งไปแม่พันธุ์/เร่งราก)', len(cols))
header(ws, 3, cols)
write_rows(ws, 4, [('DS62-TH-B-050126-001', 'C0', D(2026, 9, 8), '9', 'Molecular marker (เช่น SSR)', 30, 30, None, 'ห้องปฏิบัติการ ABC', 'TT-2026-014', 'ตัวอย่าง')])
calc_cells(ws, 4, 'H', lambda r: f'=IF(OR(F{r}="",G{r}="",F{r}=0),"",G{r}/F{r})')
fmt_cols(ws, 4, {'A': 'text', 'B': 'text', 'C': 'date', 'D': 'text', 'F': 'int', 'G': 'int', 'H': 'pct'})
dv_list(ws, LOT_SRC, 'A', 4); dv_list(ws, L('B'), 'B', 4); dv_date(ws, 'C', 4); dv_list(ws, L('G'), 'D', 4)
dv_list(ws, L('D'), 'E', 4); dv_int(ws, 'F', 4); dv_int(ws, 'G', 4)
finish(ws, 3, len(cols))

# ================================================================== D5 Rooting
ws = wb.create_sheet('D5_Rooting')
cols = [('รหัส Lot', 24, 'req'), ('Cycle', 8, 'req'), ('วันที่ประเมิน', 13, 'req'), ('จำนวนขวดที่ประเมิน', 14, 'req'),
        ('ขวดที่ออกรากผ่านเกณฑ์', 15, 'req'), ('Rooting', 11, 'calc'), ('เกณฑ์ที่ใช้ตัดสิน', 30, 'opt'), ('ผู้ประเมิน', 14, 'req'), ('หมายเหตุ', 30, 'opt')]
title_block(ws, 'D5 · ผลการเร่งราก (ขั้นที่ 10B)', '1 แถวต่อการประเมิน 1 ครั้ง เมื่อ Lot ครบกำหนดอยู่ในขั้น 10B — ขวดที่ไม่ออกรากและถูกทิ้ง ให้บันทึกในแผ่น D3 ด้วย', len(cols))
header(ws, 3, cols)
write_rows(ws, 4, [('DS62-TH-B-050126-001', 'C0', D(2026, 10, 5), 600, 520, None, 'มีราก ≥ 3 ราก ยาว ≥ 1 ซม.', 'สมชาย', 'ตัวอย่าง')])
calc_cells(ws, 4, 'F', lambda r: f'=IF(OR(D{r}="",E{r}="",D{r}=0),"",E{r}/D{r})')
fmt_cols(ws, 4, {'A': 'text', 'B': 'text', 'C': 'date', 'D': 'int', 'E': 'int', 'F': 'pct'})
dv_list(ws, LOT_SRC, 'A', 4); dv_list(ws, L('B'), 'B', 4); dv_date(ws, 'C', 4); dv_int(ws, 'D', 4); dv_int(ws, 'E', 4)
finish(ws, 3, len(cols))

# ================================================================== D6 Delivery
ws = wb.create_sheet('D6_ส่งมอบ')
cols = [('เลขที่ใบส่งมอบ', 16, 'req'), ('รหัส Lot', 24, 'req'), ('Cycle', 8, 'req'), ('วันที่ส่ง', 13, 'req'), ('ส่งจากขั้นที่', 10, 'req'),
        ('จำนวนขวดที่ส่ง', 13, 'req'), ('ผู้ส่ง (R&D)', 14, 'req'), ('สถานะ', 22, 'req'), ('วันที่ Production รับ\n(บังคับเมื่อรับแล้ว)', 16, 'req'),
        ('จำนวนขวดที่รับจริง\n(บังคับเมื่อรับแล้ว)', 15, 'req'), ('ผู้รับ (Production)', 16, 'req'), ('เดือนที่นับยอด', 13, 'calc'),
        ('ขวดที่นับยอด', 12, 'calc'), ('หมายเหตุ', 30, 'opt')]
title_block(ws, 'D6 · ส่งมอบให้ Production',
            'R&D กรอกทันทีทุกครั้งที่ส่ง · Production เติม 3 ช่องฝั่งรับและเปลี่ยนสถานะเป็น "Production รับแล้ว" ในวันที่รับ — การ์ดหน้า R&D นับเฉพาะที่ "รับแล้ว" ใช้ "จำนวนขวดที่รับจริง" และนับเข้าเดือนตาม "วันที่ Production รับ"', len(cols))
header(ws, 3, cols)
write_rows(ws, 4, [
    ('DL-2026-031', 'DS62-TH-B-050126-001', 'C0', D(2026, 9, 11), '9', 670, 'สมชาย', 'Production รับแล้ว', D(2026, 9, 12), 668, 'วิชัย', None, None, 'ตัวอย่าง: รับจริงน้อยกว่าที่ส่ง 2 ขวด (แตก) → นับยอด ก.ย. 668 ขวด'),
    ('DL-2026-036', 'DS62-TH-B-050126-001', 'C0', D(2026, 10, 2), '9', 30, 'สมชาย', 'รอ Production ยืนยันรับ', None, None, None, None, None, 'ตัวอย่าง: ยังไม่นับยอดจนกว่า Production รับ'),
])
calc_cells(ws, 4, 'L', lambda r: f'=IF(H{r}="","",IF(AND(H{r}="Production รับแล้ว",I{r}<>""),TEXT(I{r},"mm/yyyy"),"ไม่นับ"))')
calc_cells(ws, 4, 'M', lambda r: f'=IF(H{r}="","",IF(AND(H{r}="Production รับแล้ว",I{r}<>""),J{r},0))')
fmt_cols(ws, 4, {'A': 'text', 'B': 'text', 'C': 'text', 'D': 'date', 'E': 'text', 'F': 'int', 'I': 'date', 'J': 'int', 'M': 'int'})
dv_list(ws, LOT_SRC, 'B', 4); dv_list(ws, L('B'), 'C', 4); dv_date(ws, 'D', 4); dv_list(ws, L('H'), 'E', 4); dv_int(ws, 'F', 4)
dv_list(ws, L('E'), 'H', 4); dv_date(ws, 'I', 4); dv_int(ws, 'J', 4)
finish(ws, 3, len(cols))

# ================================================================== D7 close lot
ws = wb.create_sheet('D7_ปิดLot')
cols = [('รหัส Lot', 24, 'req'), ('วันที่ปิด Lot', 13, 'req'), ('ขั้นสุดท้ายที่อยู่', 12, 'req'), ('ผลการปิด', 32, 'req'),
        ('ขวดที่เหลือ ณ วันปิด', 14, 'req'), ('ผู้อนุมัติ', 16, 'req'), ('หมายเหตุ', 36, 'opt')]
title_block(ws, 'D7 · ปิด Lot', '1 แถวต่อ Lot ที่จบแล้ว (ไม่มีขวดเหลือในห้อง LAB) — ใช้แสดงสถานะ "สำเร็จ" / "ไม่สำเร็จ" ในหน้ารายละเอียด Lot', len(cols))
header(ws, 3, cols)
write_rows(ws, 4, [('DG69-CN-S-120126-002', D(2026, 4, 2), '2', 'ไม่สำเร็จ - ปนเปื้อนทั้งหมด', 0, 'หัวหน้า R&D', 'ตัวอย่าง: ทิ้งขวดสุดท้ายแล้ว (บันทึกใน D3)')])
fmt_cols(ws, 4, {'A': 'text', 'B': 'date', 'C': 'text', 'E': 'int'})
dv_list(ws, LOT_SRC, 'A', 4); dv_date(ws, 'B', 4); dv_list(ws, L('G'), 'C', 4); dv_list(ws, L('F'), 'D', 4); dv_int(ws, 'E', 4)
finish(ws, 3, len(cols))

# ================================================================== Data dictionary
ws = wb.create_sheet('ข้อมูลที่ต้องกรอก', 1)
cols = [('แผ่น', 16, 'req'), ('ช่อง', 24, 'req'), ('ชนิด / หน่วย', 16, 'req'), ('บังคับ', 9, 'req'), ('ใครกรอก', 16, 'req'),
        ('กรอกเมื่อไร', 18, 'req'), ('ตัวอย่าง', 26, 'req'), ('นำไปใช้ที่ (หน้า / KPI)', 52, 'req')]
title_block(ws, 'คำอธิบายข้อมูลทุกช่อง', 'อ่านคู่กับแผ่น D1–D7 — คอลัมน์ "นำไปใช้ที่" บอกว่าช่องนั้นไปแสดงหรือคำนวณอะไรบนหน้า Report ▸ Operation ▸ R&D', len(cols))
header(ws, 3, cols)
LAB = 'เจ้าหน้าที่ LAB'
DICT = [
    ('D1_ลงทะเบียนLot', 'รหัส Lot', 'ข้อความ', 'ใช่', LAB, 'วันเริ่มเพาะ', 'DS62-TH-B-050126-001', 'ตัวเชื่อมทุกแผ่น · คอลัมน์ Lot ทุกตาราง · ตัวกรอง Lot'),
    ('D1_ลงทะเบียนLot', 'รหัสสายพันธุ์', 'เลือกจาก M1', 'ใช่', LAB, 'วันเริ่มเพาะ', 'DS62', 'ตัวกรองสายพันธุ์ · แท็บข้อมูลตามสายพันธุ์ · หน้ารายละเอียดสายพันธุ์'),
    ('D1_ลงทะเบียนLot', 'ประเภทเนื้อเยื่อ', 'กิ่งพันธุ์ / เมล็ด', 'ใช่', LAB, 'วันเริ่มเพาะ', 'กิ่งพันธุ์', 'ตัวกรองประเภท · ชิปแยกประเภทใต้ค่า KPI'),
    ('D1_ลงทะเบียนLot', 'วันที่เริ่มเพาะ', 'วันที่', 'ใช่', LAB, 'วันเริ่มเพาะ', '05/01/2026', 'วันที่เข้าขั้นที่ 1 · ช่วงวันที่ในหน้ารายละเอียด · นับวันอยู่ในขั้นที่ 1'),
    ('D1_ลงทะเบียนLot', 'จำนวนขวดเริ่มต้น', 'จำนวนเต็ม (ขวด)', 'ใช่', LAB, 'วันเริ่มเพาะ', '50', 'ตัวหาร Contamination ขั้นที่ 1 · ขวดเข้าขั้นที่ 1'),
    ('D1_ลงทะเบียนLot', 'สูตรอาหารเริ่มต้น', 'เลือกจาก M3', 'ใช่', LAB, 'วันเริ่มเพาะ', 'MS + 2.0 mg/L BA + 0.2 mg/L NAA', 'คอลัมน์สูตรอาหารของขั้นที่ 1'),
    ('D1_ลงทะเบียนLot', 'แหล่งที่มา', 'ข้อความ', 'ไม่', LAB, 'วันเริ่มเพาะ', 'แปลงแม่พันธุ์ A3', 'หน้ารายละเอียด Lot (ข้อมูลประกอบ)'),
    ('D2_ย้ายขั้น', 'Cycle', 'C0–C3', 'ใช่', LAB, 'ทุกครั้งที่ย้าย', 'C0', 'แยกรอบวนลูป 10A → 6 ให้ประวัติขั้นไม่ทับกัน'),
    ('D2_ย้ายขั้น', 'วันที่ย้าย', 'วันที่', 'ใช่', LAB, 'ทุกครั้งที่ย้าย', '19/06/2026', 'วันออกจากขั้นเดิม = วันเข้าขั้นใหม่ · อยู่ในขั้นกี่วัน · กำหนดเปลี่ยนขั้น'),
    ('D2_ย้ายขั้น', 'ย้ายจากขั้น / ย้ายเข้าขั้น', '1–9, 10A, 10B', 'ใช่', LAB, 'ทุกครั้งที่ย้าย', '5 → 6', 'ขั้นปัจจุบันของ Lot · แท็บข้อมูลตามขั้นตอน · ประวัติรายขั้น (หน้ารายละเอียด)'),
    ('D2_ย้ายขั้น', 'ขวดดีที่นำมาย้าย', 'จำนวนเต็ม (ขวด)', 'ใช่', LAB, 'ทุกครั้งที่ย้าย', '78', 'ตัวหาร Multiplication · ขวดออกจากขั้นเดิม'),
    ('D2_ย้ายขั้น', 'ขวดที่ได้ในขั้นใหม่', 'จำนวนเต็ม (ขวด)', 'ใช่', LAB, 'ทุกครั้งที่ย้าย', '180', 'ตัวตั้ง Multiplication · ขวดเข้าขั้นใหม่ (ตัวหาร Contamination ของขั้นนั้น) · ขวดคงเหลือ'),
    ('D2_ย้ายขั้น', 'สูตรอาหารในขั้นใหม่', 'เลือกจาก M3', 'ใช่', LAB, 'ทุกครั้งที่ย้าย', 'MS + 4.0 mg/L BA + 0.2 mg/L NAA', 'คอลัมน์สูตรอาหารในตาราง Lot'),
    ('D3_ขวดเสีย', 'วันที่ทิ้ง', 'วันที่', 'ใช่', LAB, 'ทุกครั้งที่ทิ้ง', '31/07/2026', 'ขวดคงเหลือ ณ วันนี้ · ช่วงวันที่'),
    ('D3_ขวดเสีย', 'ขั้นที่พบ', '1–9, 10A, 10B', 'ใช่', LAB, 'ทุกครั้งที่ทิ้ง', '7', 'กราฟ/ตาราง Contamination รายขั้น (ดูว่าช่วงไหนปนเปื้อนสูงสุด)'),
    ('D3_ขวดเสีย', 'ประเภทการเสีย', 'เลือกจากรายการ', 'ใช่', LAB, 'ทุกครั้งที่ทิ้ง', 'ปนเปื้อน - เชื้อรา', 'เฉพาะ "ปนเปื้อน - …" นับเป็น Contamination · ที่เหลือนับเป็นขวดเสียอื่น'),
    ('D3_ขวดเสีย', 'จำนวนขวดที่ทิ้ง', 'จำนวนเต็ม (ขวด)', 'ใช่', LAB, 'ทุกครั้งที่ทิ้ง', '8', 'ตัวตั้ง Contamination · หักออกจากขวดคงเหลือ'),
    ('D4_True-to-type', 'ขั้นที่เก็บตัวอย่าง', '9 (หรือ 10A)', 'ใช่', 'ผู้ตรวจ', 'เมื่อได้ผล', '9', 'การ์ด True-to-type (นับเฉพาะขั้นที่ 9 ตาม KPI)'),
    ('D4_True-to-type', 'จำนวนตัวอย่างที่ตรวจ / ที่ตรงพันธุ์', 'จำนวนเต็ม (ต้น)', 'ใช่', 'ผู้ตรวจ', 'เมื่อได้ผล', '30 / 30', 'True-to-type = ตรงพันธุ์ ÷ ตรวจ (เป้า ≥ 99%)'),
    ('D5_Rooting', 'จำนวนขวดที่ประเมิน / ที่ออกรากผ่านเกณฑ์', 'จำนวนเต็ม (ขวด)', 'ใช่', LAB, 'ครบกำหนด 10B', '590 / 520', 'Rooting = ออกราก ÷ ประเมิน (เป้า ≥ 85%)'),
    ('D5_Rooting', 'เกณฑ์ที่ใช้ตัดสิน', 'ข้อความ', 'ไม่', LAB, 'ครบกำหนด 10B', 'ราก ≥ 3 ราก ยาว ≥ 1 ซม.', 'ข้อมูลประกอบ (ควรใช้เกณฑ์เดียวกันทุก Lot)'),
    ('D6_ส่งมอบ', 'เลขที่ใบส่งมอบ', 'ข้อความ', 'ใช่', 'R&D', 'วันที่ส่ง', 'DL-2026-031', 'ตารางหน้าส่งมอบ · กันบันทึกซ้ำ'),
    ('D6_ส่งมอบ', 'วันที่ส่ง', 'วันที่', 'ใช่', 'R&D', 'วันที่ส่ง', '11/09/2026', 'ตารางหน้าส่งมอบ · ตัวกรองช่วงวันที่ (ไม่ใช้นับยอดการ์ด)'),
    ('D6_ส่งมอบ', 'จำนวนขวดที่ส่ง', 'จำนวนเต็ม (ขวด)', 'ใช่', 'R&D', 'วันที่ส่ง', '670', 'หักออกจากขวดคงเหลือของ Lot · เทียบส่วนต่างส่ง-รับ'),
    ('D6_ส่งมอบ', 'สถานะ', 'เลือกจากรายการ', 'ใช่', 'R&D → Production', 'ส่ง / รับ', 'Production รับแล้ว', 'คอลัมน์สถานะ + ตัวกรองสถานะในหน้าส่งมอบ · นับยอดการ์ดเฉพาะ "Production รับแล้ว"'),
    ('D6_ส่งมอบ', 'วันที่รับ / จำนวนที่รับจริง / ผู้รับ', 'วันที่ / ขวด / ข้อความ', 'ใช่ (เมื่อรับแล้ว)', 'Production', 'วันที่รับ', '12/09/2026 · 668', 'การ์ดส่งมอบ = Σ ขวดที่รับจริง ที่วันที่รับอยู่ในเดือนปัจจุบัน (เป้า 264 ขวด/เดือน) · ส่วนต่างส่ง-รับ'),
    ('D7_ปิดLot', 'ผลการปิด', 'เลือกจากรายการ', 'ใช่', 'หัวหน้า R&D', 'วันที่ Lot จบ', 'ไม่สำเร็จ - ปนเปื้อนทั้งหมด', 'สถานะ สำเร็จ / ไม่สำเร็จ ในหน้ารายละเอียด · ไม่นับ Lot นี้ในขวดคงเหลือ'),
    ('D7_ปิดLot', 'ขั้นสุดท้ายที่อยู่', '1–9, 10A, 10B', 'ใช่', 'หัวหน้า R&D', 'วันที่ Lot จบ', '2', 'แถวขั้นที่แสดงสถานะ "ไม่สำเร็จ"'),
]
write_rows(ws, 4, DICT, example=False)
ws.freeze_panes = 'C4'

# ================================================================== output mapping
ws = wb.create_sheet('หน้าจอ↔ข้อมูล', 2)
cols = [('หน้า', 22, 'req'), ('ส่วนบนหน้า', 30, 'req'), ('สูตร / วิธีได้ค่า', 70, 'req'), ('แผ่นที่ใช้', 18, 'req')]
title_block(ws, 'แต่ละส่วนของหน้า Report ดึงข้อมูลจากไหน', 'ทุกค่ากรองตามตัวกรองบนหน้า (สายพันธุ์ / ประเภท / Lot) ก่อนคำนวณ · ดูหลาย Lot: ค่าหลัก = รวมทุก Lot แล้วหาร, ค่ารอง = เฉลี่ยราย Lot', len(cols))
header(ws, 3, cols)
MAP = [
    ('R&D IN-LAB (ภาพรวม)', 'การ์ด Contamination', 'Σ ขวด "ปนเปื้อน - …" ที่พบในขั้น 1–9 ÷ Σ ขวดที่เข้าขั้น 1–9 (ขวดเริ่มต้นของ D1 + ขวดที่ได้ในขั้นใหม่ของ D2 ที่ย้ายเข้าขั้น 2–9) · เป้า ≤ 5%', 'D1, D2, D3'),
    ('R&D IN-LAB (ภาพรวม)', 'การ์ด Multiplication Rate', 'Σ ขวดที่ได้ในขั้นใหม่ ÷ Σ ขวดดีที่นำมาย้าย เฉพาะแถวที่ย้ายเข้าขั้น 5–9 · เป้า ≥ 2 เท่า', 'D2'),
    ('R&D IN-LAB (ภาพรวม)', 'การ์ด True-to-type', 'Σ ต้นที่ตรงพันธุ์ ÷ Σ ต้นที่ตรวจ (ตัวอย่างขั้นที่ 9) · เป้า ≥ 99%', 'D4'),
    ('R&D IN-LAB (ภาพรวม)', 'การ์ด Rooting', 'Σ ขวดที่ออกรากผ่านเกณฑ์ ÷ Σ ขวดที่ประเมิน · เป้า ≥ 85%', 'D5'),
    ('R&D IN-LAB (ภาพรวม)', 'การ์ดส่งมอบให้ Production', 'Σ ขวดที่รับจริง เฉพาะสถานะ "Production รับแล้ว" ที่วันที่ Production รับอยู่ในเดือนปัจจุบัน เทียบ 264 ขวด/เดือน · ระหว่างเดือนยังไม่ถึงเป้า = "ยังไม่ถึงเป้า"', 'D6'),
    ('R&D IN-LAB (ภาพรวม)', 'วันที่อัปเดตล่าสุด', 'วันที่ล่าสุดที่มีในแผ่น D1–D7', 'D1–D7'),
    ('ข้อมูลตามขั้นตอน / ตามสายพันธุ์', 'จำนวน Lot และขวดในแต่ละขั้น', 'ขั้นปัจจุบัน = "ย้ายเข้าขั้น" ของแถวล่าสุดใน D2 (หรือขั้นที่ 1 ถ้ายังไม่เคยย้าย) · ไม่นับ Lot ที่ปิดแล้ว (D7)', 'D1, D2, D7'),
    ('ข้อมูลตามขั้นตอน / ตามสายพันธุ์', 'ขวดเริ่มต้น / คงเหลือ', 'เริ่มต้น = ขวดตอนเข้าขั้น · คงเหลือ = ขวดตอนเข้าขั้น − ขวดทิ้งในขั้นนั้นหลังวันเข้า (D3) − ขวดที่ย้ายออก/ส่งมอบจากขั้นนั้น (D2, D6)', 'D1, D2, D3, D6'),
    ('ข้อมูลตามขั้นตอน / ตามสายพันธุ์', 'อยู่ในขั้นกี่วัน / ควรเปลี่ยนใน', 'วันนี้ − วันเข้าขั้น · ควรเปลี่ยนใน = ระยะเวลาตามแผน (ผังกระบวนการ) − วันที่อยู่แล้ว (ติดลบ = เลยกำหนด) · 10A ไม่มีกำหนด', 'D1, D2, ผัง'),
    ('ข้อมูลตามขั้นตอน / ตามสายพันธุ์', 'สูตรอาหาร', 'สูตรอาหารของแถวที่ย้ายเข้าขั้นปัจจุบัน (ขั้นที่ 1 = สูตรเริ่มต้นใน D1)', 'D1, D2'),
    ('ดูข้อมูล Contamination', 'กราฟ / ตารางรายขั้นที่ 1–9', 'ต่อขั้น: ขวดปนเปื้อนที่พบในขั้นนั้น ÷ ขวดที่เข้าขั้นนั้น (แสดงตัวเลขอย่างเดียว ไม่ตัดสินผ่าน/ไม่ผ่าน) → เห็นว่าช่วงไหนปนเปื้อนสูงสุด', 'D1, D2, D3'),
    ('ดูข้อมูล Contamination', 'ตาราง Lot', 'ต่อ Lot: ขวดที่ผ่านมือ (Σ ขวดเข้าขั้น 1–9), ขวดปนเปื้อน, % และขวดคงเหลือ', 'D1, D2, D3'),
    ('ดูข้อมูลส่งมอบ', 'ตารางการส่งมอบ + ตัวกรองสถานะ', 'แถวละ 1 การส่งมอบ: วันที่, Lot, สายพันธุ์, ประเภท, ขวดที่ส่ง, สถานะ, ส่วนต่างส่ง-รับ', 'D1, D6'),
    ('รายละเอียด Lot (แท็บใหม่)', 'แถวละ 1 Lot ใน 1 ขั้น', 'วันเข้า (D1/D2) · วันออก (แถวถัดไปที่ย้ายจากขั้นนั้น) · ขวดเข้า / ขวดออก / ขวดเสีย · สถานะ: ย้ายออกแล้ว = สำเร็จ, ยังอยู่ = กำลังดำเนินการ, ปิด Lot ไม่สำเร็จในขั้นนั้น = ไม่สำเร็จ', 'D1, D2, D3, D6, D7'),
]
write_rows(ws, 4, MAP, example=False)
ws.freeze_panes = 'A4'

# order: README, dictionary, mapping, masters, data, hidden lists last
order = ['อ่านก่อนกรอก', 'ข้อมูลที่ต้องกรอก', 'หน้าจอ↔ข้อมูล', 'D1_ลงทะเบียนLot', 'D2_ย้ายขั้น', 'D3_ขวดเสีย', 'D4_True-to-type',
         'D5_Rooting', 'D6_ส่งมอบ', 'D7_ปิดLot', 'M1_สายพันธุ์', 'M2_ขั้นตอน', 'M3_สูตรอาหาร', 'M4_เป้าหมายKPI', '_lists']
wb._sheets = [wb[n_] for n_ in order]
TAB = {'อ่านก่อนกรอก': NAVY, 'ข้อมูลที่ต้องกรอก': NAVY, 'หน้าจอ↔ข้อมูล': NAVY}
for s in wb.worksheets:
    if s.title.startswith('D'): s.sheet_properties.tabColor = '2E8B57'
    elif s.title.startswith('M'): s.sheet_properties.tabColor = '8A8F98'
    elif s.title in TAB: s.sheet_properties.tabColor = TAB[s.title]
wb.active = 0
wb.save(OUT)
print('saved', OUT)
