// Structural diff: process_dump.json (ground truth, from the live page) vs.
// seed_structured.json (what gen_seed_sql.js actually wrote into the seed SQL).
// Exit non-zero on any mismatch.
const fs = require('fs');
const path = require('path');

const dump = JSON.parse(fs.readFileSync(path.join(__dirname, 'process_dump.json'), 'utf8'));
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed_structured.json'), 'utf8'));

let errors = [];

// 1. counts
if (dump.nodes.length !== seed.nodeRows.length) errors.push(`node count: dump=${dump.nodes.length} seed=${seed.nodeRows.length}`);
if (dump.connections.length !== seed.connRows.length) errors.push(`connection count: dump=${dump.connections.length} seed=${seed.connRows.length}`);
if (dump.roles.length !== seed.roleRows.length) errors.push(`role count: dump=${dump.roles.length} seed=${seed.roleRows.length}`);
if (dump.zones.length !== seed.zoneRows.length) errors.push(`zone count: dump=${dump.zones.length} seed=${seed.zoneRows.length}`);

// 2. per-node: title/meta/step_label/shape match; role dept matches; zone matches
const seedNodeById = {}; seed.nodeRows.forEach(n => { seedNodeById[n.id] = n; });
const roleById = {}; seed.roleRows.forEach(r => { roleById[r.id] = r; });
dump.nodes.forEach(n => {
  const s = seedNodeById[n.id];
  if (!s) { errors.push(`node ${n.id}: missing from seed`); return; }
  if (s.title !== n.title) errors.push(`node ${n.id}: title mismatch "${s.title}" vs "${n.title}"`);
  if ((s.meta_text || '') !== (n.meta || '')) errors.push(`node ${n.id}: meta mismatch`);
  if ((s.step_label || null) !== (n.stepLabel || null)) errors.push(`node ${n.id}: step_label mismatch`);
  if (s.shape !== n.shape) errors.push(`node ${n.id}: shape mismatch`);
  if (s.zone_id !== n.zone) errors.push(`node ${n.id}: zone mismatch`);
  if (s.slot !== n.slot) errors.push(`node ${n.id}: slot mismatch`);
  const role = roleById[s.role_id];
  if (!role) { errors.push(`node ${n.id}: role_id ${s.role_id} not found in roleRows`); return; }
  if (role.dept !== n.dept) errors.push(`node ${n.id}: role dept mismatch (${role.dept} vs ${n.dept})`);
});

// 3. row ordering preserved WITHIN each (zone, role): the sequence of node ids sorted by
// absolute row in the dump must match the sequence sorted by row_order in the seed
const dumpByZoneRole = {};
dump.nodes.forEach(n => {
  const key = n.zone + '|' + n.col;
  (dumpByZoneRole[key] = dumpByZoneRole[key] || []).push(n);
});
Object.keys(dumpByZoneRole).forEach(key => {
  const dumpSeq = dumpByZoneRole[key].slice().sort((a, b) => a.row - b.row || a.slot - b.slot).map(n => n.id);
  const seedSeq = dumpByZoneRole[key]
    .map(n => seedNodeById[n.id])
    .filter(Boolean)
    .sort((a, b) => a.row_order - b.row_order || a.slot - b.slot)
    .map(n => n.id);
  if (JSON.stringify(dumpSeq) !== JSON.stringify(seedSeq)) {
    errors.push(`lane ${key}: row order mismatch\n  dump: ${dumpSeq.join(',')}\n  seed: ${seedSeq.join(',')}`);
  }
});

// 4. every connection's endpoints exist as node ids in the seed
const nodeIds = new Set(seed.nodeRows.map(n => n.id));
seed.connRows.forEach(c => {
  if (!nodeIds.has(c.from_node_id)) errors.push(`connection ${c.id}: from_node_id ${c.from_node_id} not a known node`);
  if (!nodeIds.has(c.to_node_id)) errors.push(`connection ${c.id}: to_node_id ${c.to_node_id} not a known node`);
});

// 5. uniqueness of (zone_id, role_id, row_order, slot) -- must match the DB constraint
const seenCells = new Set();
seed.nodeRows.forEach(n => {
  const key = [n.zone_id, n.role_id, n.row_order, n.slot].join('|');
  if (seenCells.has(key)) errors.push(`duplicate cell (zone,role,row_order,slot): ${key} -- would violate the unique constraint`);
  seenCells.add(key);
});

// 6. every node's hasStageDetails flag: built-in nodes (title matches a STAGE_DETAILS entry
// per the dump) shouldn't accidentally collide with the reserved "node-custom-" id prefix
dump.nodes.forEach(n => {
  if (n.id.indexOf('node-custom-') === 0) errors.push(`seeded node ${n.id} uses the reserved custom-id prefix`);
});

if (errors.length) {
  console.error('VERIFY FAILED:\n' + errors.join('\n'));
  process.exit(1);
} else {
  console.log('VERIFY OK —', dump.nodes.length, 'nodes,', dump.connections.length, 'connections,',
    dump.roles.length, 'roles,', dump.zones.length, 'zones all match, no cell collisions, no dangling connections.');
}
