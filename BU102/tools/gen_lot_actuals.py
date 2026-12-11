#!/usr/bin/env python3
"""Generate BU102/lot-actuals.js — per-lot records behind the R&D IN-LAB filters
(สายพันธุ์ / ประเภทเนื้อเยื่อ / Lot) on the Report page.

usage: python3 BU102/tools/gen_lot_actuals.py Bamboo_tissue_culture_reports_v2.xlsx > BU102/lot-actuals.js

Same formulas as the aggregates in actuals.js (so the unfiltered totals reproduce them exactly):
  handled = s + h: Quantity (Bottle) of การเพาะเลี้ยงเริ่มต้น + Before (Bot.) of every Transfer and Rooting row
  lost    = Contamination (Bot.) of การเพาะเลี้ยงเริ่มต้น + Contaminations (Bot.) of Transfer
            + Before (Bot.) of Transfer rows whose Status is "ตายหมด"
  rounds  = Transfer rows whose state is 5-9 (Sub-culture #1-5, the Multiplication Rate KPI's scope)
  pos     = where the lot's bottles are right now, for the Stage Information section:
            Transfer rows marked Status "ล่าสุด" (state + Production_R&D tag + Survival bottles),
            every Rooting row (stage 10B), and step 1 for lots never transferred that still have
            survivors — dead lots ("ตายหมด") and lots with no "ล่าสุด" row are left out
Transfer/Rooting have no Type/Variety column — they join to the lot via Preparation ID."""
import sys, json, re, datetime
import openpyxl

def num(v):
    try: return float(v)
    except (TypeError, ValueError): return 0.0

def day(v):
    return v.strftime('%Y-%m-%d') if isinstance(v, (datetime.date, datetime.datetime)) else None

def text(v):
    v = str(v).strip() if v is not None else ''
    return '' if v in ('-', 'None') else v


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

wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
H, rows = sheet(wb, 'การเพาะเลี้ยงเริ่มต้น')
lots = {}
for r in rows:
    pid, typ = prep_id(r, H), r[H['Type']]
    if not pid or typ not in ('Brance', 'Seed'):
        continue
    L = lots.setdefault(pid, {'id': pid, 'v': (r[H['Variety']] or '').strip(), 'th': (r[H['Thai name']] or '').strip(),
                              't': typ, 's': 0, 'ic': 0, 'h': 0, 'tc': 0, 'd': 0, 'rt': 0, 'dl': 0, 'r': [],
                              'dt': day(r[H['Days']]), 'md': text(r[H['Media']]), 'sv': 0, 'pos': [], 'dm': {}, 'dv': [],
                              '_tr': 0, '_dead': 0})
    L['s'] += num(r[H['Quantity (Bottle)']]); L['ic'] += num(r[H['Contamination (Bot.)']])
    L['sv'] += num(r[H['Survivals (Bot.)']])

T, rows = sheet(wb, 'Transfer')
for r in rows:
    L = lots.get(r[T['Preparation ID (PK)']])
    if not L: continue
    b, a = r[T['Before (Bot.)']], r[T['After (Bot.)']]
    L['h'] += num(b); L['tc'] += num(r[T['Contaminations (Bot.)']]); L['_tr'] += 1
    status = str(r[T['Status ']] or '')
    if 'ตาย' in status: L['d'] += num(b); L['_dead'] = 1
    st = r[T['state']]
    if isinstance(st, float) and st.is_integer(): st = int(st)
    st = str(st).strip() if st is not None else ''
    if status.strip() == 'ล่าสุด':
        surv = r[T['Survival ']]
        bottles = num(surv) if isinstance(surv, (int, float)) else num(a)
        dept = 'prod' if str(r[T['Production_R&D']] or '').lower().startswith('prod') else 'rd'
        if bottles > 0 and st:
            L['pos'].append([st.upper(), dept, bottles, day(r[T['Date']]), text(r[T['New Media']]), 0])
    if st in ('5', '6', '7', '8', '9') and b not in (None, '') and a not in (None, ''):
        L['r'].append([st, num(b), num(a)])

R, rows = sheet(wb, 'Rooting')
for r in rows:
    L = lots.get(r[R['Preparation ID (PK)']])
    if not L: continue
    L['h'] += num(r[R['Before (Bot.)']]); L['rt'] = 1; L['dl'] += num(r[R['จำนวนส่งมอบ']])
    dlv, d = num(r[R['จำนวนส่งมอบ']]), day(r[R['Date']])
    if dlv and d: L['dm'][d[:7]] = L['dm'].get(d[:7], 0) + dlv
    dept = 'prod' if str(r[R['Production_R&D']] or '').lower().startswith('prod') else 'rd'
    if dlv and d: L['dv'].append([d, int(dlv) if float(dlv).is_integer() else dlv, dept])
    if num(r[R['After (Bot.)']]) > 0:
        L['pos'].append(['10B', dept, num(r[R['After (Bot.)']]), d, text(r[R['Rooting Media']]), dlv])

# never transferred although step 1 (STEP1_DAYS days) ran out before the last date of the file -> died at step 1
# (user decision 2026-10-08, same rule as migrate_old_to_list_data.py; KNOWN_DEAD = "All Died" in the old
# "First generation" sheet while exactly at the limit)
STEP1_DAYS = 45
KNOWN_DEAD = {'DG69-CN-S-040826-010'}
_today = datetime.date.today().isoformat()   # dates here are ISO strings
_seen = [L['dt'] for L in lots.values() if L['dt']] + [p[3] for L in lots.values() for p in L['pos'] if p[3]]
CUTOFF = datetime.date.fromisoformat(max(d for d in _seen if d <= _today))
for L in lots.values():
    # never transferred and still alive -> still at step 1 (initial culture, R&D)
    if not L['_tr'] and not L['pos'] and L['sv'] > 0:
        if L['dt'] and ((CUTOFF - datetime.date.fromisoformat(L['dt'])).days > STEP1_DAYS or L['id'] in KNOWN_DEAD):
            L['d'] += L['sv']; L['_dead'] = 1
        else:
            L['pos'].append(['1', 'rd', L['sv'], L['dt'], L['md'], 0])

def clean(L):
    for k in ('s', 'ic', 'h', 'tc', 'd', 'dl', 'sv'):
        L[k] = int(L[k]) if float(L[k]).is_integer() else L[k]
    L['pos'] = [[p[0], p[1], int(p[2]) if float(p[2]).is_integer() else p[2], p[3], p[4], int(p[5])] for p in L['pos']]
    L['dm'] = {k: int(v) for k, v in sorted(L['dm'].items())}
    L['dv'] = sorted(L['dv'])
    # dead = marked "ตายหมด", or never transferred with no survivors at step 1
    gone = L['_dead'] or (not L['_tr'] and L['sv'] <= 0)
    L['x'] = '' if L['pos'] else ('dead' if gone else 'unknown')
    del L['_tr'], L['_dead']
    L['r'] = [[s, int(b) if b.is_integer() else b, int(a) if a.is_integer() else a] for s, b, a in L['r']]
    return L

out = [clean(L) for L in sorted(lots.values(), key=lambda x: x['id'])]
print('// Generated by BU102/tools/gen_lot_actuals.py from ' + sys.argv[1].split('/')[-1] + ' on ' +
      datetime.date.today().isoformat() + ' — regenerate, don\'t hand-edit.')
print('// One record per lot (Preparation ID): v/th = variety (scientific/Thai), t = Type (Brance|Seed),')
print('// s = bottles started, ic = contaminated at step 1, h = bottles entering every Transfer/Rooting')
print('// round (handled after step 1 — total handled = s + h), tc = contaminated during transfers, d = bottles of rounds marked "ตายหมด",')
print('// rt = 1 if the lot reached Rooting (10B), dl = bottles delivered from Rooting,')
print('// r = Sub-culture rounds [state 5-9, before, after], dt = lot start date, md = starting medium,')
print('// sv = bottles surviving step 1, pos = current positions [stage, rd|prod, bottles, since, medium,')
print('// delivered], dm = bottles delivered from Rooting by month, dv = each delivery [date, bottles, rd|prod],')
print('// x = dead|unknown when no position.')
print('// Read by the R&D/Production report (IN-LAB filters + Stage Information) in flow-engine.js.')
today = datetime.date.today().isoformat()
dates = [p[3] for L in out for p in L['pos'] if p[3]]
past = [d for d in dates if d <= today]
print('window.BU102_LOTS_META = ' + json.dumps({'source': sys.argv[1].split('/')[-1], 'generated': today,
      'latestRecord': max(past) if past else None,
      'futureRecords': sorted(set(d for d in dates if d > today))}, ensure_ascii=False) + ';')
print('window.BU102_LOTS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';')
