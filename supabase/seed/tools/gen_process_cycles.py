#!/usr/bin/env python3
"""Generates BU102/process-plan.js and supabase/seed/process_cycles_seed.sql from the
production-plan workbook (Process_LAB_R6_*.xlsx, tabs 16-ตอนC0 / 16 -ตอน C1 / 16-ตอนC2 /
16-ตอนC3 / สรุป16-ตอน).

Values are copied exactly as the sheets hold them — nothing is recomputed except dayStart
(the running sum of the Days column, in step order). The Cycle flows mirror the live Main
Process layout (R&D + Production lanes, the ส่งมอบ/แบ่ง decisions after step 9) from the
2026-09-30 site backup, starting at step 6 because 10A of the previous round becomes Stage 5.

usage: python3 gen_process_cycles.py <workbook.xlsx>   (run from the repo root)
"""
import json, os, re, sys
import openpyxl

SHEETS = [('main', '16-ตอนC0'), ('c1', '16 -ตอน C1'), ('c2', '16-ตอนC2'), ('c3', '16-ตอนC3')]
STEP_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A', '10B', '11', '12', '13', '14', '15']


def txt(v):
    if v is None or isinstance(v, (int, float)):
        return None
    v = str(v).strip()
    return v or None


def num(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def check(v):
    t = txt(v)
    if t is None:
        return None
    return t.replace('√', '✓ ').strip()


def read_sheet(ws, cycle):
    steps, last = {}, None
    for r in range(3, ws.max_row + 1):
        b = ws.cell(r, 2).value
        if b is None:
            # a label-less row right after 10B carries the seedling count after rooting
            if last == '10B' and num(ws.cell(r, 9).value) is not None and txt(ws.cell(r, 10).value):
                steps['10B']['yieldQty'] = ws.cell(r, 9).value
                steps['10B']['yieldUnit'] = txt(ws.cell(r, 10).value)
            continue
        key = str(b).strip()
        if key not in STEP_ORDER:
            continue
        last = key
        c = lambda col: ws.cell(r, col).value
        g = c(7)
        soil = txt(c(12)) if key in ('13', '14', '15') else None
        p = {
            'stage': txt(c(3)),
            'share': num(c(4)),
            'days': num(c(5)),
            'containers': num(c(6)),
            'batch': num(g),
            'container': txt(g),
            'perContainer': num(c(8)),
            'qty': num(c(9)),
            'qtyUnit': txt(c(10)),
            'changeBottle': check(c(11)),
            'changeFormula': None if soil else check(c(12)),
            'soil': soil,
            'note': ' · '.join(x for x in (txt(c(13)), txt(c(19))) if x) or None,
            'equipment': txt(c(14)),
            'station': num(c(16)),
            'people': c(17) if c(17) is not None else None,
            'hours': c(18) if c(18) is not None else None,
        }
        if cycle and key in ('1', '2', '3', '4', '5'):
            continue  # a Cycle's own work starts at step 6 (10A of the previous round = Stage 5)
        p = {k: v for k, v in p.items() if v is not None}
        if cycle:
            p['cycle'] = True
        steps[key] = p
    # dayStart = running sum of Days in step order; 10A/10B both open right after step 9
    t = 0
    for key in STEP_ORDER:
        if key not in steps:
            continue
        s = steps[key]
        if key == '10B':
            s['dayStart'] = steps.get('10A', {}).get('dayStart', t)
            t = s['dayStart'] + (s.get('days') or 0)
            continue
        s['dayStart'] = t
        if key != '10A':
            t += s.get('days') or 0
    return steps


def read_summary(ws):
    out = {}
    for r in range(8, 12):
        cyc = ws.cell(r, 9).value
        if cyc is None:
            continue
        key = ['main', 'c1', 'c2', 'c3'][int(cyc)]
        v = lambda col: ws.cell(r, col).value
        out[key] = {'inputBatch': v(10), 'inputQty': v(16), 'stockQty': v(18), 'stockShare': v(20),
                    'productionQty': v(21), 'days': v(23), 'months': v(24), 'years': v(25)}
    return out


def build_plan(wb):
    summary = read_summary(wb['สรุป16-ตอน'])
    plan = {}
    for dept, sheet in SHEETS:
        plan[dept] = {'sheet': sheet, 'steps': read_sheet(wb[sheet], dept != 'main'), 'summary': summary.get(dept)}
    align_summary_to_sheets(plan)
    return plan


def align_summary_to_sheets(plan):
    # The user's rule (2026-10-02, "ให้ยึดเลขตามในแท็บC2"): when the สรุป16-ตอน tab disagrees with
    # a cycle's own sheet, the cycle sheet wins. Concretely: a cycle's output (stock = production,
    # 50/50 split) is its sheet's 10B yield, and the next cycle's input is that same number, with
    # its batch count recomputed by the summary's own formula (input ÷ 220 per batch). This only
    # touches cells that actually disagree (C2 → C3 in Process_LAB_R1: 734,424 vs sheet 743,424).
    order = [d for d, _ in SHEETS]
    for i, dept in enumerate(order):
        sm = plan[dept].get('summary')
        yq = plan[dept]['steps'].get('10B', {}).get('yieldQty')
        if dept == 'main' or not sm or yq is None:
            continue
        old = sm['stockQty']
        if sm['stockQty'] != sm['productionQty'] or old == yq:
            continue
        sm['stockQty'] = sm['productionQty'] = yq
        sm['sheetOverride'] = 'stock/production %s → %s ตามแท็บ %s' % (old, yq, plan[dept]['sheet'])
        if i + 1 < len(order):
            nxt = plan[order[i + 1]].get('summary')
            if nxt and nxt['inputQty'] == old:
                nxt['inputQty'] = yq
                nxt['inputBatch'] = yq / 220
                nxt['sheetOverride'] = 'input %s → %s ตามแท็บ %s' % (old, yq, plan[dept]['sheet'])


def q(v):
    return 'null' if v is None else "'" + str(v).replace("'", "''") + "'"


def pct(x):
    return '%g%%' % round(x * 100, 2)


def seed_sql(plan):
    L = []
    w = L.append
    w("-- Generated by supabase/seed/tools/gen_process_cycles.py from %s" % SOURCE)
    w("-- (tabs 16-ตอนC0…C3, สรุป16-ตอน). Run ONCE in the Supabase SQL Editor, after")
    w("-- migrations/0005_process_cycles.sql. Safe to re-run (every step is delete-then-insert or")
    w("-- an update by id). What it does, per the request of 2026-09-30:")
    w("--   1. deletes the R&D Process and Production Process (dept rd/prod: 7 Roles, their boxes")
    w("--      and lines) — a site backup from 2026-09-30 09:56 still holds them if ever needed.")
    w("--   2. updates Main Process to the Excel tab 16-ตอนC0: steps 13–15 renamed (ลงตะกร้า/เข้า")
    w("--      Greenhouse, ถุงดำ 3 นิ้ว 120 วัน, ถุงดำ 5 นิ้ว 90 วัน), step 16 removed, day counts on the")
    w("--      box labels aligned (step 5 → 30 วัน, step 11 → 3 วัน, 10A/10B show their 50/50 split).")
    w("--   3. adds Cycle 1/2/3 (dept c1/c2/c3) — the 10A mother-stock loop: 10A of the previous")
    w("--      round becomes Stage 5, so each Cycle starts at step 6 and otherwise follows the Main")
    w("--      boxes, lanes (R&D / Production) and lines.")
    w("begin;")
    w("")
    w("-- 1. retire R&D / Production")
    w("delete from process_connections c where c.bu = 'BU102' and exists (")
    w("  select 1 from process_nodes n join process_roles r on r.bu = n.bu and r.id = n.role_id")
    w("  where n.bu = 'BU102' and r.dept in ('rd','prod') and n.id in (c.from_node_id, c.to_node_id));")
    w("delete from process_nodes n where n.bu = 'BU102' and n.role_id in (")
    w("  select id from process_roles where bu = 'BU102' and dept in ('rd','prod'));")
    w("delete from process_roles where bu = 'BU102' and dept in ('rd','prod');")
    w("")
    m = plan['main']['steps']
    w("-- 2. Main Process per 16-ตอนC0")
    upd = [
        ('node-main-stage5', None, '%s วัน · M28 · 8oz' % m['5']['days']),
        ('node-main-10a', None, 'แบ่ง %s · วนกลับขั้นที่ 6 · 12oz' % pct(m['10A']['share'])),
        ('node-main-10b', None, 'แบ่ง %s · %s วัน · M31 · 12oz' % (pct(m['10B']['share']), m['10B']['days'])),
        ('node-main-hard-11', None, '%s วัน' % m['11']['days']),
        ('node-main-hard-12', None, '%s วัน' % m['12']['days']),
        ('node-main-hard-13', 'ขั้นที่ 13 — ลงตะกร้า / เข้า Greenhouse', '%s วัน · %s' % (m['13']['days'], m['13']['soil'])),
        ('node-main-stage14', 'ขั้นที่ 14 — ย้ายถุงดำ 3 นิ้ว (แปลงอนุบาล)', '%s วัน · %s' % (m['14']['days'], m['14']['soil'])),
        ('node-main-stage15', 'ขั้นที่ 15 — เปลี่ยนถุงดำ 5 นิ้ว', '%s วัน · %s' % (m['15']['days'], m['15']['soil'])),
    ]
    for nid, title, meta in upd:
        sets = ["meta_text = %s" % q(meta)] + (["title = %s" % q(title)] if title else [])
        w("update process_nodes set %s where bu = 'BU102' and id = %s;" % (', '.join(sets), q(nid)))
    w("delete from process_connections where bu = 'BU102' and (from_node_id = 'node-main-stage16' or to_node_id = 'node-main-stage16');")
    w("delete from process_nodes where bu = 'BU102' and id = 'node-main-stage16';")
    w("delete from process_connections where bu = 'BU102' and id = 'conn-main-19';")
    w("insert into process_connections (bu, id, from_node_id, to_node_id, label, route, label_dx) values")
    w("  ('BU102', 'conn-main-19', 'node-main-stage15', 'node-main-end', null, null, null);")
    w("")
    w("-- 3. Cycle 1/2/3")
    w("delete from process_connections c where c.bu = 'BU102' and exists (")
    w("  select 1 from process_nodes n join process_roles r on r.bu = n.bu and r.id = n.role_id")
    w("  where n.bu = 'BU102' and r.dept in ('c1','c2','c3') and n.id in (c.from_node_id, c.to_node_id));")
    w("delete from process_nodes where bu = 'BU102' and role_id in (select id from process_roles where bu = 'BU102' and dept in ('c1','c2','c3'));")
    w("delete from process_roles where bu = 'BU102' and dept in ('c1','c2','c3');")
    prev = {'c1': 'Main Process', 'c2': 'Cycle 1', 'c3': 'Cycle 2'}
    for dept in ('c1', 'c2', 'c3'):
        s = plan[dept]['steps']
        rd, pd = 'lane-%s-rd' % dept, 'lane-%s-prod' % dept
        nid = lambda k: 'node-%s-%s' % (dept, k)
        # (key, role, zone, row_order, slot, step_label, shape, title, meta)
        nodes = [
            ('start', rd, 'lab', 0, 0, None, 'terminator', 'เริ่มต้น: รับแม่พันธุ์จาก 10A ของ ' + prev[dept], None),
            ('stage6', rd, 'lab', 1, 0, 'ขั้นที่ 6', 'process', 'ขั้นที่ 6 — Sub-culture #2', '%s วัน · M28 · 12oz' % s['6']['days']),
            ('stage7', rd, 'lab', 2, 0, 'ขั้นที่ 7', 'process', 'ขั้นที่ 7 — Sub-culture #3', '%s วัน · M28 · 12oz' % s['7']['days']),
            ('stage8', rd, 'lab', 3, 0, 'ขั้นที่ 8', 'process', 'ขั้นที่ 8 — Sub-culture #4', '%s วัน · M28 · 12oz' % s['8']['days']),
            ('stage9', rd, 'lab', 4, 0, 'ขั้นที่ 9', 'process', 'ขั้นที่ 9 — Sub-culture #5', '%s วัน · M28 · 12oz' % s['9']['days']),
            ('deliver', rd, 'lab', 5, 0, None, 'decision', 'ส่งมอบกล้าไผ่', 'ส่งกล้าไผ่ให้ Production เป็นจำนวน xxx ขวด'),
            ('split', rd, 'lab', 6, 0, None, 'decision', 'แบ่งเพื่อทำแม่พันธุ์', None),
            ('prod-receive', pd, 'lab', 6, 0, None, 'terminator', 'Production: รับกล้าไผ่', None),
            ('10a', rd, 'lab', 7, 0, 'ขั้นที่ 10', 'process', 'ขั้นที่ 10A — คัดแม่พันธุ์', 'แบ่ง %s · วนกลับขั้นที่ 6 · 12oz' % pct(s['10A']['share'])),
            ('10b', rd, 'lab', 7, 1, 'ขั้นที่ 10', 'process', 'ขั้นที่ 10B — เร่งราก (Rooting)', 'แบ่ง %s · %s วัน · M31 · 12oz' % (pct(s['10B']['share']), s['10B']['days'])),
            ('hard-11', rd, 'field', 0, 0, 'ขั้นที่ 11', 'process', 'ขั้นที่ 11 — ปรับอุณหภูมิ เตรียม Hardening', '%s วัน' % s['11']['days']),
            ('hard-12', rd, 'field', 1, 0, 'ขั้นที่ 12', 'process', 'ขั้นที่ 12 — ล้างราก + แช่ยากันเชื้อรา', '%s วัน' % s['12']['days']),
            ('hard-13', rd, 'field', 2, 0, 'ขั้นที่ 13', 'process', 'ขั้นที่ 13 — ลงตะกร้า / เข้า Greenhouse', '%s วัน · %s' % (s['13']['days'], s['13']['soil'])),
            ('stage14', pd, 'field', 3, 0, 'ขั้นที่ 14', 'process', 'ขั้นที่ 14 — ย้ายถุงดำ 3 นิ้ว (แปลงอนุบาล)', '%s วัน · %s' % (s['14']['days'], s['14']['soil'])),
            ('stage15', pd, 'field', 4, 0, 'ขั้นที่ 15', 'process', 'ขั้นที่ 15 — เปลี่ยนถุงดำ 5 นิ้ว', '%s วัน · %s' % (s['15']['days'], s['15']['soil'])),
            ('end', pd, 'field', 5, 0, None, 'terminator', 'สิ้นสุด: ส่งมอบกล้าไผ่เพื่อปลูก', None),
        ]
        links = [('start', 'stage6'), ('stage6', 'stage7'), ('stage7', 'stage8'), ('stage8', 'stage9'),
                 ('stage9', 'deliver'), ('deliver', 'prod-receive'), ('deliver', 'split'), ('split', '10a'),
                 ('split', '10b'), ('10b', 'hard-11'), ('hard-11', 'hard-12'), ('hard-12', 'hard-13'),
                 ('hard-13', 'stage14'), ('stage14', 'stage15'), ('stage15', 'end')]
        label = {'c1': 'Cycle 1', 'c2': 'Cycle 2', 'c3': 'Cycle 3'}[dept]
        w("")
        w("-- %s (%s)" % (label, plan[dept]['sheet']))
        w("insert into process_roles (bu, id, dept, name, tag, seq) values")
        w("  ('BU102', %s, %s, 'R&D', null, 0)," % (q(rd), q(dept)))
        w("  ('BU102', %s, %s, 'Production', null, 1);" % (q(pd), q(dept)))
        w("insert into process_nodes (bu, id, role_id, zone_id, row_order, slot, step_label, shape, title, meta_text, detail_overrides) values")
        rows = ["  ('BU102', %s, %s, %s, %d, %d, %s, %s, %s, %s, null)" % (q(nid(k)), q(role), q(zone), ro, sl, q(lbl), q(shape), q(title), q(meta))
                for k, role, zone, ro, sl, lbl, shape, title, meta in nodes]
        w(',\n'.join(rows) + ';')
        w("insert into process_connections (bu, id, from_node_id, to_node_id, label, route, label_dx) values")
        rows = ["  ('BU102', %s, %s, %s, null, null, null)" % (q('conn-%s-%02d' % (dept, i + 1)), q(nid(a)), q(nid(b)))
                for i, (a, b) in enumerate(links)]
        w(',\n'.join(rows) + ';')
    w("")
    w("insert into process_meta (bu, updated_at) values ('BU102', now())")
    w("  on conflict (bu) do update set updated_at = excluded.updated_at;")
    w("")
    w("commit;")
    return '\n'.join(L) + '\n'


def seed_parts(sql):
    # The same seed cut into small files to run one at a time in the Supabase SQL Editor (the whole
    # file failed there with "syntax error at end of input" while psql runs it cleanly). No
    # begin/commit: each part is a few statements and safe to re-run on its own, in order.
    body = sql.split('begin;\n', 1)[1].rsplit('commit;', 1)[0]
    s1, rest = body.split('-- 2. ', 1)
    s2, rest = rest.split('-- 3. ', 1)
    cycles = rest.split('\n-- Cycle ')[1:]
    meta = cycles[-1].split('\ninsert into process_meta', 1)
    cycles[-1] = meta[0]
    meta_sql = 'insert into process_meta' + meta[1]
    out = [('retire R&D / Production', s1.split('\n', 1)[1]),
           ('Main Process', '-- 2. ' + s2)]
    for i, c in enumerate(cycles):
        dept = 'c%d' % (i + 1)
        clear = ("delete from process_connections c where c.bu = 'BU102' and exists (\n"
                 "  select 1 from process_nodes n join process_roles r on r.bu = n.bu and r.id = n.role_id\n"
                 "  where n.bu = 'BU102' and r.dept = '%s' and n.id in (c.from_node_id, c.to_node_id));\n"
                 "delete from process_nodes where bu = 'BU102' and role_id in (select id from process_roles where bu = 'BU102' and dept = '%s');\n"
                 "delete from process_roles where bu = 'BU102' and dept = '%s';\n") % (dept, dept, dept)
        out.append(('Cycle %d' % (i + 1), clear + '-- Cycle ' + c.rstrip() + '\n'))
    out[-1] = (out[-1][0], out[-1][1] + '\n' + meta_sql.strip() + '\n')
    files = []
    for i, (title, text) in enumerate(out):
        head = ('-- process_cycles_seed part %d of %d: %s. Generated by gen_process_cycles.py from %s\n'
                '-- Run the parts in order, each in its own SQL Editor tab, after 0005_process_cycles.sql.\n'
                % (i + 1, len(out), title, SOURCE))
        files.append(head + text.strip() + '\n')
    return files


def plan_js(plan):
    body = json.dumps(plan, ensure_ascii=False, indent=1)
    return ("// Generated by supabase/seed/tools/gen_process_cycles.py from " + SOURCE + " —\n"
            "// the production plan per process (Main = tab 16-ตอนC0, Cycle 1–3 = 16-ตอนC1…C3) keyed by\n"
            "// step (\"6\", \"10A\", …), plus each round's totals from สรุป16-ตอน. Values are the sheet's own,\n"
            "// unrounded; flow-engine.js shows them in each box's \"ดูรายละเอียด\". Regenerate, don't hand-edit.\n"
            "window.PSL_PROCESS_PLAN = " + body + ";\n")


SOURCE = 'Process_LAB workbook'

if __name__ == '__main__':
    SOURCE = re.sub(r'^[0-9a-f]{8}-', '', os.path.basename(sys.argv[1]))
    wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
    plan = build_plan(wb)
    open('BU102/process-plan.js', 'w').write(plan_js(plan))
    open('supabase/seed/process_cycles_seed.sql', 'w').write(seed_sql(plan))
    os.makedirs('supabase/seed/process_cycles_seed_parts', exist_ok=True)
    for i, text in enumerate(seed_parts(seed_sql(plan))):
        open('supabase/seed/process_cycles_seed_parts/part%d.sql' % (i + 1), 'w').write(text)
    print('ok', {k: sorted(v['steps'].keys(), key=STEP_ORDER.index) for k, v in plan.items()})
