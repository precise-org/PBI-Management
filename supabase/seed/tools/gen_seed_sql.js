// Converts process_dump.json (machine-extracted from the live page) into seed SQL for
// supabase/seed/process_flow_seed.sql. Adds only the genuinely new fields the old model
// didn't have: zone_id (already present per node) + row_order (zone-scoped, computed
// here from each node's absolute grid-row) + slot (already captured in the dump).
const fs = require('fs');
const path = require('path');

const dump = JSON.parse(fs.readFileSync(path.join(__dirname, 'process_dump.json'), 'utf8'));
const BU = dump.bu;

function sqlStr(v) {
  if (v == null || v === '') return 'null';
  return "'" + String(v).replace(/'/g, "''") + "'";
}
function sqlNum(v) {
  return v == null ? 'null' : String(v);
}

// ---- roles ----
const roleRows = dump.roles.map(r => ({
  id: r.id, dept: r.dept, name: r.name, tag: r.tag, seq: r.col,
}));

// ---- zones (seq = display order top-to-bottom, from rowStart) ----
const zoneRows = dump.zones
  .slice()
  .sort((a, b) => a.rowStart - b.rowStart)
  .map((z, i) => ({ id: z.id, label: z.label, seq: i }));

// ---- nodes: row_order is LOCAL to each zone ----
const byZone = {};
dump.nodes.forEach(n => { (byZone[n.zone] = byZone[n.zone] || []).push(n); });

const colToRole = {};
dump.roles.forEach(r => { colToRole[r.col] = r.id; });

const nodeRows = [];
Object.keys(byZone).forEach(zoneId => {
  const nodesInZone = byZone[zoneId];
  const distinctRows = Array.from(new Set(nodesInZone.map(n => n.row))).sort((a, b) => a - b);
  const rowIndex = {};
  distinctRows.forEach((r, i) => { rowIndex[r] = i; });
  nodesInZone.forEach(n => {
    nodeRows.push({
      id: n.id,
      role_id: colToRole[n.col],
      zone_id: zoneId,
      row_order: rowIndex[n.row],
      slot: n.slot,
      step_label: n.stepLabel,
      shape: n.shape,
      title: n.title,
      meta_text: n.meta || null,
      // BU102/overrides.js's stageEdits is {} on the live site as of this migration (no rich-
      // detail overrides published yet) -- null here is correct for now. If that ever becomes
      // non-empty before this ships, re-run with stageEdits folded in per node id.
      detail_overrides: null,
    });
  });
});

// ---- connections: fold in the 2 tuned labelDx hints ----
const tunedByKey = {};
dump.tunedConnections.forEach(c => { tunedByKey[c.from + '|' + c.to] = c; });
const connRows = dump.connections.map((c, i) => {
  const tuned = tunedByKey[c.from + '|' + c.to];
  return {
    id: 'conn-' + String(i + 1).padStart(2, '0'),
    from_node_id: c.from,
    to_node_id: c.to,
    label: c.label || null,
    route: tuned ? tuned.route : null,
    label_dx: tuned ? tuned.labelDx : null,
  };
});

let sql = '';
sql += '-- ProcessCap — one-time seed for BU102\'s Process flow (supabase/migrations/0002_process_flow.sql)\n';
sql += '-- Generated from the live page\'s own parsed model (see scratchpad/dump_process_state.js),\n';
sql += '-- not hand-transcribed — run supabase/seed/process_flow_verify.js against this file + a\n';
sql += '-- fresh dump before trusting it. Run ONCE in the Supabase SQL Editor, after 0002_process_flow.sql.\n\n';

sql += '-- ---------- roles (7 lanes, seq = original column number) ----------\n';
sql += 'insert into public.process_roles (bu, id, dept, name, tag, seq) values\n';
sql += roleRows.map(r =>
  `  (${sqlStr(BU)}, ${sqlStr(r.id)}, ${sqlStr(r.dept)}, ${sqlStr(r.name)}, ${sqlStr(r.tag)}, ${sqlNum(r.seq)})`
).join(',\n') + ';\n\n';

sql += '-- ---------- zones (2: ในห้อง LAB, นอกห้อง LAB) ----------\n';
sql += 'insert into public.process_zones (bu, id, label, seq) values\n';
sql += zoneRows.map(z =>
  `  (${sqlStr(BU)}, ${sqlStr(z.id)}, ${sqlStr(z.label)}, ${sqlNum(z.seq)})`
).join(',\n') + ';\n\n';

sql += `-- ---------- nodes (${nodeRows.length}) — row_order is LOCAL to each zone ----------\n`;
sql += 'insert into public.process_nodes (bu, id, role_id, zone_id, row_order, slot, step_label, shape, title, meta_text, detail_overrides) values\n';
sql += nodeRows.map(n =>
  `  (${sqlStr(BU)}, ${sqlStr(n.id)}, ${sqlStr(n.role_id)}, ${sqlStr(n.zone_id)}, ${sqlNum(n.row_order)}, ${sqlNum(n.slot)}, ${sqlStr(n.step_label)}, ${sqlStr(n.shape)}, ${sqlStr(n.title)}, ${sqlStr(n.meta_text)}, null)`
).join(',\n') + ';\n\n';

sql += `-- ---------- connections (${connRows.length}) — route/label_dx null except the 2 hand-tuned ones ----------\n`;
sql += 'insert into public.process_connections (bu, id, from_node_id, to_node_id, label, route, label_dx) values\n';
sql += connRows.map(c =>
  `  (${sqlStr(BU)}, ${sqlStr(c.id)}, ${sqlStr(c.from_node_id)}, ${sqlStr(c.to_node_id)}, ${sqlStr(c.label)}, ${sqlStr(c.route)}, ${sqlNum(c.label_dx)})`
).join(',\n') + ';\n\n';

sql += '-- process_meta gets its first row on the first real publish from the app -- no seed needed here.\n';

const outPath = path.join(__dirname, 'process_flow_seed.sql');
fs.writeFileSync(outPath, sql);
console.log('Wrote', outPath);
console.log(roleRows.length, 'roles,', zoneRows.length, 'zones,', nodeRows.length, 'nodes,', connRows.length, 'connections');

// dump the intermediate structured data too, for the verification script
fs.writeFileSync(path.join(__dirname, 'seed_structured.json'), JSON.stringify({ roleRows, zoneRows, nodeRows, connRows }, null, 2));
