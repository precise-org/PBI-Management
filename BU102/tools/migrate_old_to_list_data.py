#!/usr/bin/env python3
"""Move the old R&D tracking workbook into the new data-entry workbook (D1–D7).

usage: python3 BU102/tools/migrate_old_to_list_data.py <Bamboo_tissue_culture_reports_v2.xlsx> <out.xlsx>

Builds a fresh workbook with gen_rnd_list_data.py, drops its example rows, and fills the D sheets
from the old sheets "การเพาะเลี้ยงเริ่มต้น" / "Transfer" / "Rooting". Every migrated row carries
"ข้อมูลเดิม" in its note column. What the old data can't say is left blank, never guessed:
  - step numbers of Transfer rows: only the "state" written on a row is used (the old file kept
    it mostly on the latest row; "Rolls" doesn't match state consistently, so it isn't used)
  - Transfer contamination belongs to the step the bottles were moved INTO (it is counted off
    After: 63 after − 3 contaminated = 60 before of the next round)
  - rows marked "ตายหมด" are losses of the whole lot (D3) plus a closed lot (D7), not moves
  - old deliveries (Rooting "จำนวนส่งมอบ", Transfer "จำนวนส่งมอบ (ขวด)") count as
    "Production รับแล้ว" on the send date (user decision 2026-10-07)
  - no True-to-type (D4) or rooting-success (D5) data exists in the old file
Only lots whose Type is Brance or Seed are migrated."""
import sys, os, re, datetime, subprocess, collections
import openpyxl
from openpyxl.styles import Font

SRC, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
subprocess.run([sys.executable, os.path.join(HERE, 'gen_rnd_list_data.py'), OUT], check=True, stdout=subprocess.DEVNULL)

NOTE = 'ข้อมูลเดิม'
WHO = 'ข้อมูลเดิม'
TYPE = {'Brance': 'กิ่งพันธุ์', 'Seed': 'เมล็ด'}


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def intish(v):
    v = num(v)
    return int(v) if v.is_integer() else v


def day(v):
    return v.date() if isinstance(v, datetime.datetime) else (v if isinstance(v, datetime.date) else None)


def text(v):
    v = str(v).strip() if v is not None else ''
    return '' if v in ('-', 'None') else v


def step(v):
    if v is None or str(v).strip() == '':
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip().upper()



def prep_id(r, H):
    """Preparation ID of a starting-culture row. A few rows have a typo in that cell (e.g. the variety name
    "Dendrocalamus asper" instead of the code) — then rebuild it the way the sheet builds every other ID:
    Variety ID + start date (DDMMYY) + Lots, e.g. DA69-CN-S + 09/04/2026 + 006 -> DA69-CN-S-090426-006."""
    pid = str(r[H['Preparation ID (PK)']] or '').strip()
    if not pid or re.search(r'-\d{6}-\d+$', pid):
        return pid
    vid, d, lot = str(r[H['Variety ID (FK)']] or '').strip(), r[H['Days']], str(r[H['Lots']] or '').strip()
    if vid and lot and isinstance(d, (datetime.date, datetime.datetime)):
        return '%s-%s-%s' % (vid, d.strftime('%d%m%y'), lot)
    return pid

def sheet(wb, name):
    # the source file renamed some sheets over time (e.g. "การเพาะเลี้ยงเริ่มต้น(ขั้นที่1)") -> match by prefix
    if name not in wb.sheetnames:
        name = next(n for n in wb.sheetnames if n.startswith(name))
    rows = list(wb[name].iter_rows(values_only=True))
    return {h: i for i, h in enumerate(rows[0])}, rows[1:]


src = openpyxl.load_workbook(SRC, read_only=True, data_only=True)
out = openpyxl.load_workbook(OUT)

# variety code by scientific name, from M1 of the new workbook
m1 = out['M1_สายพันธุ์']
VAR = {}
for r in m1.iter_rows(min_row=4, values_only=True):
    if r[0]:
        VAR[str(r[1]).strip().lower()] = r[0]

# ---------------------------------------------------------------- lots (D1)
H, rows = sheet(src, 'การเพาะเลี้ยงเริ่มต้น')
lots = collections.OrderedDict()
unknown_var = set()
for r in rows:
    pid, typ = prep_id(r, H), r[H['Type']]
    if not pid or typ not in TYPE:
        continue
    sci = text(r[H['Variety']])
    code = VAR.get(sci.lower())
    if not code:
        unknown_var.add(sci)
    L = lots.get(pid)
    if not L:
        vid = text(r[H['Variety ID (FK)']]).split('-')
        L = lots[pid] = {'id': pid, 'code': code or sci, 'type': TYPE[typ], 'date': day(r[H['Days']]),
                         'qty': 0.0, 'cont': 0.0, 'surv': 0.0, 'media': text(r[H['Media']]),
                         'src': vid[1] if len(vid) > 1 else '', 'note': text(r[H['Note']])}
    L['qty'] += num(r[H['Quantity (Bottle)']])
    L['cont'] += num(r[H['Contamination (Bot.)']])
    L['surv'] += num(r[H['Survivals (Bot.)']])
    d = day(r[H['Days']])
    if d and (not L['date'] or d < L['date']):
        L['date'] = d

D1, D2, D3, D6, D7 = [], [], [], [], []
for L in lots.values():
    D1.append([L['id'], L['code'], None, L['type'], L['date'], intish(L['qty']), L['media'],
               L['src'], WHO, (NOTE + (' · ' + L['note'] if L['note'] else ''))])
    if L['cont'] > 0:
        D3.append([L['id'], 'C0', L['date'], '1', 'ปนเปื้อน - ไม่ระบุเชื้อ', intish(L['cont']), None, WHO,
                   NOTE + ': ปนเปื้อนตอนเพาะเลี้ยงเริ่มต้น (ไม่มีวันที่พบจริง ใช้วันเริ่มเพาะ)'])

# ---------------------------------------------------------------- transfers (D2/D3/D6/D7)
T, rows = sheet(src, 'Transfer')
moved = collections.Counter()
dead = {}
dl_no = 0
for r in sorted(rows, key=lambda r: (str(r[T['Preparation ID (PK)']] or ''), day(r[T['Date']]) or datetime.date.min)):
    pid = r[T['Preparation ID (PK)']]
    if pid not in lots:
        continue
    d = day(r[T['Date']])
    status = text(r[T['Status ']])
    st = step(r[T['state']])
    b, a, c = num(r[T['Before (Bot.)']]), num(r[T['After (Bot.)']]), num(r[T['Contaminations (Bot.)']])
    tag = text(r[T['Production_R&D']])
    if 'ตาย' in status:
        if b > 0:
            D3.append([pid, 'C0', d, st, 'ตาย / สีน้ำตาล', intish(b), None, WHO, NOTE + ': แถวสถานะ "ตายหมด"'])
        dead[pid] = (d, st)
        continue
    moved[pid] += 1
    D2.append([pid, 'C0', d, '', st, intish(b), intish(a) if a else None, text(r[T['New Media']]), None, WHO,
               NOTE + (': ไม่ทราบเลขขั้น' if not st else '') + (' · ' + tag if tag else '')])
    if c > 0:
        D3.append([pid, 'C0', d, st, 'ปนเปื้อน - ไม่ระบุเชื้อ', intish(c), None, WHO,
                   NOTE + (': ไม่ทราบเลขขั้น' if not st else '')])
    q = num(r[T['จำนวนส่งมอบ (ขวด)']])
    if q > 0:
        dl_no += 1
        D6.append(['DL-OLD-%03d' % dl_no, pid, 'C0', d, st, intish(q), WHO, 'Production รับแล้ว', d, intish(q), WHO,
                   None, None, NOTE + ': ถือว่ารับแล้ววันที่ส่ง'])

R, rows = sheet(src, 'Rooting')
for r in sorted(rows, key=lambda r: (str(r[R['Preparation ID (PK)']] or ''), day(r[R['Date']]) or datetime.date.min)):
    pid = r[R['Preparation ID (PK)']]
    if pid not in lots:
        continue
    d = day(r[R['Date']])
    b, a = num(r[R['Before (Bot.)']]), num(r[R['After (Bot.)']])
    tag = text(r[R['Production_R&D']])
    moved[pid] += 1
    D2.append([pid, 'C0', d, '', '10B', intish(b), intish(a) if a else None, text(r[R['Rooting Media']]), None, WHO,
               NOTE + (' · ' + tag if tag else '')])
    q = num(r[R['จำนวนส่งมอบ']])
    if q > 0:
        dl_no += 1
        D6.append(['DL-OLD-%03d' % dl_no, pid, 'C0', d, '10B', intish(q), WHO, 'Production รับแล้ว', d, intish(q), WHO,
                   None, None, NOTE + ': ถือว่ารับแล้ววันที่ส่ง' + (' · ' + tag if tag else '')])

for pid, (d, st) in dead.items():
    D7.append([pid, d, st, 'ไม่สำเร็จ - ตายทั้งหมด', 0, WHO, NOTE + ': แถวสถานะ "ตายหมด"'])

# never moved past step 1 although step 1 (STEP1_DAYS days in the process chart) ran out before the last date of
# the file -> nothing was transferred, so the lot died at step 1 (user decision 2026-10-08). The file has no death
# date: use the step-1 due date. KNOWN_DEAD = lots exactly at the limit that the old "First generation" sheet
# (v2 file, since deleted) marked "All Died".
STEP1_DAYS = 45
KNOWN_DEAD = {'DG69-CN-S-040826-010'}
today = datetime.date.today()
seen = [L['date'] for L in lots.values() if L['date']] + [r[2] for r in D2 + D3 if isinstance(r[2], datetime.date)]
cutoff = max(d for d in seen if d <= today)
for L in lots.values():
    pid = L['id']
    if pid in dead or moved[pid] or L['surv'] <= 0 or not L['date']:
        continue
    if (cutoff - L['date']).days > STEP1_DAYS or pid in KNOWN_DEAD:
        due = min(L['date'] + datetime.timedelta(days=STEP1_DAYS), cutoff)
        left = intish(max(L['qty'] - L['cont'], 0))
        why = NOTE + ': ไม่มีการย้ายขั้นหลังครบกำหนดขั้นที่ 1 (%d วัน) — ถือว่าตายหมด ใช้วันครบกำหนดเป็นวันที่' % STEP1_DAYS
        if left:
            D3.append([pid, 'C0', due, '1', 'ตาย / สีน้ำตาล', left, None, WHO, why])
        D7.append([pid, due, '1', 'ไม่สำเร็จ - ตายทั้งหมด', 0, WHO, why])
for L in lots.values():
    # never moved and nothing survived step 1 -> lost at step 1
    if L['id'] not in dead and not moved[L['id']] and L['surv'] <= 0:
        D7.append([L['id'], L['date'], '1', 'ไม่สำเร็จ - ปนเปื้อนทั้งหมด', 0, WHO,
                   NOTE + ': ไม่มีขวดรอดจากการเพาะเลี้ยงเริ่มต้น (ไม่มีวันที่ปิดจริง ใช้วันเริ่มเพาะ)'])

# ---------------------------------------------------------------- write
CALC = {'D1_ลงทะเบียนLot': {'C'}, 'D2_ย้ายขั้น': {'I'}, 'D3_ขวดเสีย': {'G'}, 'D6_ส่งมอบ': {'L', 'M'}, 'D7_ปิดLot': set()}
DATE = {'D1_ลงทะเบียนLot': 'E', 'D2_ย้ายขั้น': 'C', 'D3_ขวดเสีย': 'C', 'D6_ส่งมอบ': 'DI', 'D7_ปิดLot': 'B'}
FONT = Font(name='Sarabun', size=10.5, color='1F2933')


def write(name, data):
    ws = out[name]
    calc = CALC[name]
    # formulas of the first calc rows are templates: re-point them at each row
    tmpl = {c: ws[c + '4'].value for c in calc}
    for r in range(4, ws.max_row + 1):           # wipe example rows
        for cell in ws[r]:
            if cell.column_letter not in calc:
                cell.value = None
                cell.fill = openpyxl.styles.PatternFill()
    for i, row in enumerate(data):
        r = 4 + i
        for j, v in enumerate(row):
            col = openpyxl.utils.get_column_letter(j + 1)
            cell = ws[col + str(r)]
            if col in calc:
                cell.value = re.sub(r'(?<![$A-Z])([A-Z])4\b', r'\g<1>' + str(r), tmpl[col]) if tmpl[col] and r > 403 else cell.value
                continue
            cell.value = v
            cell.font = FONT
            if col in DATE[name]:
                cell.number_format = 'dd/mm/yyyy'
            elif isinstance(v, str):
                cell.number_format = '@'


for name, data in (('D1_ลงทะเบียนLot', D1), ('D2_ย้ายขั้น', D2), ('D3_ขวดเสีย', D3), ('D6_ส่งมอบ', D6), ('D7_ปิดLot', D7)):
    write(name, data)
for name in ('D4_True-to-type', 'D5_Rooting'):
    ws = out[name]
    for r in range(4, ws.max_row + 1):
        for cell in ws[r]:
            if cell.data_type != 'f':
                cell.value = None
                cell.fill = openpyxl.styles.PatternFill()
out.save(OUT)
print('lots', len(D1), 'moves', len(D2), 'losses', len(D3), 'deliveries', len(D6), 'closed', len(D7),
      'unknown varieties', sorted(unknown_var), file=sys.stderr)
