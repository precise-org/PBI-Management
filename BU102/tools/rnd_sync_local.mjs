// Parse a local copy of BU102_RnD_List_Data.xlsx with the same rules as the Edge Function and print the
// rnd_sync_apply() payload as JSON (for a manual load or for testing the parser).
// usage: NODE_PATH=<dir with xlsx installed> node BU102/tools/rnd_sync_local.mjs <file.xlsx> [trigger] > payload.json
import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { parseWorkbook } from '../../supabase/functions/rnd-excel-sync/core.js';
const require = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url);
const XLSX = require('xlsx');
const out = parseWorkbook(XLSX, readFileSync(process.argv[2]), process.argv[3] || 'manual');
process.stdout.write(JSON.stringify(out));
process.stderr.write(JSON.stringify(out.counts) + '\n' +
  out.issues.filter(i => i.level === 'error').slice(0, 15).map(i => `${i.sheet} แถว ${i.row}: ${i.message}`).join('\n') + '\n');
