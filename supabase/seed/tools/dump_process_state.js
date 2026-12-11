// Loads the CURRENT live BU102 process page (real overrides.js applied) and walks the
// already-parsed in-memory model flow-engine.js itself builds, dumping roles/zones/nodes/
// connections as JSON for seed-SQL generation. Per the plan: generate, don't hand-transcribe.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

  await page.route('**://fonts.googleapis.com/**', r => r.abort());
  await page.route('**://fonts.gstatic.com/**', r => r.abort());
  await page.route('**cdn.jsdelivr.net/npm/@supabase/**', r =>
    r.fulfill({ path: path.join(__dirname, 'mock-supabase.js'), contentType: 'application/javascript' })
  );
  await page.addInitScript(() => { window.__mockDb = { org_levels: [], org_nodes: [] }; });

  const filePath = 'file://' + path.resolve('/home/user/ProcessCap/BU102/index.html');
  await page.goto(filePath, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  await page.evaluate(() => { window.showView('process'); });
  await page.waitForTimeout(300);

  const dump = await page.evaluate(() => {
    const grid = document.getElementById('flow-grid');

    function rowOf(el) {
      const m = (el.getAttribute('style') || '').match(/grid-row:\s*(-?\d+)/);
      return m ? parseInt(m[1], 10) : null;
    }
    function colOf(el) {
      const m = (el.getAttribute('style') || '').match(/grid-column:\s*(-?\d+)/);
      return m ? parseInt(m[1], 10) : null;
    }

    // roles (lanes)
    const roles = window.pslLanes.list(); // [{col, name, dept}]
    // pull tag + explicit lane-id straight from the DOM since list() omits them
    const roleFull = roles.map(r => {
      const head = grid.querySelector('.lane-head[style*="grid-column:' + r.col + ';"]');
      const tagEl = head ? head.querySelector('.lane-head-tag') : null;
      return {
        col: r.col,
        id: head ? head.getAttribute('data-lane-id') : null,
        dept: r.dept,
        name: r.name,
        tag: tagEl ? tagEl.textContent.trim() : null,
      };
    });

    // zones
    const zones = window.pslZoneList().map(z => {
      const zoneDiv = grid.querySelector('.phase-zone[data-zone="' + z.id + '"]');
      const m = zoneDiv ? (zoneDiv.getAttribute('style') || '').match(/grid-row:\s*(\d+)\s*\/\s*(\d+)/) : null;
      return { id: z.id, label: z.name, rowStart: m ? +m[1] : null, rowEnd: m ? +m[2] : null };
    }).sort((a, b) => (a.rowStart || 0) - (b.rowStart || 0));

    // nodes: every process/decision/terminator box, with its cell's row/col + zone + step-pair slot
    const nodeEls = Array.prototype.slice.call(
      grid.querySelectorAll('.shape-process[id], .shape-decision[id], .shape-terminator[id]')
    );
    const nodes = nodeEls.map(node => {
      const cell = node.closest('.lane-cell');
      const row = cell ? rowOf(cell) : null;
      const col = cell ? colOf(cell) : null;
      const pair = node.closest('.step-pair');
      let slot = 0;
      if (pair) {
        const siblings = Array.prototype.slice.call(
          pair.querySelectorAll('.shape-process, .shape-decision, .shape-terminator')
        );
        slot = siblings.indexOf(node);
      }
      const badge = row != null ? grid.querySelector('.step-badge[style*="grid-row:' + row + ';"]') : null;
      const shape = ['process', 'decision', 'terminator'].filter(s => node.classList.contains('shape-' + s))[0];
      const labelEl = node.querySelector('strong');
      const metaEl = node.querySelector('.shape-meta, .shape-split');
      const phase = cell ? cell.getAttribute('data-phase') : null;
      return {
        id: node.id,
        row: row,
        col: col,
        slot: slot,
        stepLabel: badge ? badge.textContent.trim() : null,
        shape: shape,
        title: labelEl ? labelEl.textContent.trim() : '',
        meta: metaEl ? metaEl.textContent.trim() : '',
        zone: phase,
        dept: cell ? cell.getAttribute('data-dept') : null,
        hasStageDetails: !!(window.STAGE_DETAILS && window.STAGE_DETAILS[node.id]),
      };
    });

    // connections: the authoritative merged list (FLOW.connections + connEdits), via the
    // same pslConnectionExists/effectiveConnections machinery the renderer itself uses —
    // reconstruct via pslNodeList + checking every declared FLOW.connections plus reading
    // rendered <path data-edge> elements (drawn by draw(), which already calls
    // effectiveConnections() internally) so we get the truly-current set without needing
    // effectiveConnections() to be separately exposed on window.
    const paths = Array.prototype.slice.call(document.querySelectorAll('#connector-overlay .conn-path'));
    const connections = paths.map(p => {
      const edge = p.getAttribute('data-edge') || '';
      const [from, to] = edge.split('|');
      const labelEl = document.querySelector('#connector-overlay .conn-label[data-edge="' + edge + '"]');
      return { from: from, to: to, label: labelEl ? labelEl.textContent : '' };
    });

    // hand-tuned routing hints live only in FLOW.connections (route/labelDx) — flag them
    const tunedConnections = (window.FLOW_CONFIG.connections || [])
      .filter(c => c.route || c.labelDx != null)
      .map(c => ({ from: c.from, to: c.to, route: c.route || null, labelDx: c.labelDx != null ? c.labelDx : null }));

    return {
      bu: window.FLOW_CONFIG.bu,
      roles: roleFull,
      zones: zones,
      nodes: nodes,
      connections: connections,
      tunedConnections: tunedConnections,
      nodeCount: nodes.length,
      connectionCount: connections.length,
    };
  });

  fs.writeFileSync(path.join(__dirname, 'process_dump.json'), JSON.stringify(dump, null, 2));
  console.log('Dumped', dump.nodeCount, 'nodes,', dump.connectionCount, 'connections,',
    dump.roles.length, 'roles,', dump.zones.length, 'zones to process_dump.json');
  console.log('Tuned connections (need manual visual review):', JSON.stringify(dump.tunedConnections, null, 2));

  await browser.close();
})();
