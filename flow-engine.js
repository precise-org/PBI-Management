  /* Shared flow engine. Each BU page supplies window.FLOW_CONFIG
     (bu id) and its own STAGE_DETAILS. */
  var FLOW = window.FLOW_CONFIG || {};
  var STAGE_DETAILS = window.STAGE_DETAILS || {};
  function skey(name){ return 'psl:' + (FLOW.bu || 'BU') + ':' + name; }

  /* Forge error bodies used to quote a git token back verbatim — kept in case any error
     message anywhere still echoes something token-shaped; harmless no-op otherwise now
     that Process flow no longer writes through pslGitApi/the git-write Edge Function at
     all (see below) — Org Chart already didn't. */
  window.pslScrubSecrets = function(msg){
    return String(msg == null ? '' : msg)
      .replace(/gh[pousr]_[A-Za-z0-9]{20,}/g, '[token ถูกซ่อนไว้]')
      .replace(/github_pat_[A-Za-z0-9_]{20,}/g, '[token ถูกซ่อนไว้]')
      .replace(/\b[0-9a-f]{40,64}\b/g, '[token ถูกซ่อนไว้]');
  };

  /* First-load reads for both charts. supabase-js makes every query wait for auth to finish
     initialising, so a persisted session whose token refresh hangs (tab left open for hours,
     flaky network) used to keep BOTH charts on "loading…" forever — not even the public data
     arrived. pslLoadChartData(makeQueries, onData) runs the queries on window.sb as usual; if
     they plus pslAuthReady haven't finished within FALLBACK_MS it re-runs them on a
     session-less client (public read RLS) and renders read-only. Edit rights catch up on their
     own once auth does finish: supabase-client.js calls pslOnAuthChange → applyEditorState →
     pslSyncEditToolbar, which re-renders both charts. Only the first result is used.
     makeQueries(client) returns an array of query promises; onData(results) gets their
     results, or null if a query came back with an error. */
  var CHART_LOAD_FALLBACK_MS = 4000;
  var publicReadClient = null;
  function getPublicReadClient(){
    if (publicReadClient) return publicReadClient;
    var sb = window.sb;
    if (!sb || !window.supabase || !sb.supabaseUrl || !sb.supabaseKey) return null;
    publicReadClient = window.supabase.createClient(sb.supabaseUrl, sb.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'psl-public-read' }
    });
    return publicReadClient;
  }
  window.pslLoadChartData = function(makeQueries, onData){
    var settled = false;
    function finish(results){
      if (settled) return;
      settled = true;
      var bad = !results || results.some(function(r){ return !r || r.error; });
      onData(bad ? null : results);
    }
    Promise.all(makeQueries(window.sb).concat([window.pslAuthReady || Promise.resolve()]))
      .then(function(all){ finish(all.slice(0, -1)); }, function(){ finish(null); });
    setTimeout(function(){
      if (settled) return;
      var c = getPublicReadClient();
      if (!c) return;
      Promise.all(makeQueries(c)).then(finish, function(){ finish(null); });
    }, CHART_LOAD_FALLBACK_MS);
  };

  /* ---------- Process flow: data lives in Supabase (process_roles/zones/nodes/
     connections), not a static-HTML-plus-diff model. #flow-grid starts EMPTY in the
     HTML — everything inside it (dept headers, lane heads, zone bands, boxes, row
     dividers) is built by render() below from these four arrays, the same way
     org-chart.js builds #org-tree from its own NODES/LEVELS arrays. A full publish
     (publishProcess()) always sends the complete current arrays — there is no diff/
     replay/tombstone concept anymore, so there is also no "DRAFT vs OVERRIDES" split:
     isDirty just means "these in-memory arrays differ from what's in Postgres." */
  var grid = document.getElementById('flow-grid');
  var ROLES = [], ZONES = [], NODES = [], CONNECTIONS = [];
  var isDirty = false;
  function markDirty(){ isDirty = true; }
  window.pslIsDirty = function(){ return isDirty; };
  // stale-banner.js calls this with a key name from the old diff model ('stageEdits') —
  // the argument is meaningless now, kept only so that call site doesn't need to change
  window.pslHasLocalDraft = function(){ return isDirty; };

  function roleById(id){ return ROLES.filter(function(r){ return r.id === id; })[0] || null; }
  function zoneById(id){ return ZONES.filter(function(z){ return z.id === id; })[0] || null; }
  function nodeById(id){ return NODES.filter(function(n){ return n.id === id; })[0] || null; }
  function deptOfRole(roleId){ var r = roleById(roleId); return r ? r.dept : 'main'; }
  // the processes the dept dropdown offers, in order: Main Process (Excel "16-ตอนC0") plus the
  // three mother-stock loops (C1–C3) that 10A feeds — each cycle's 10A becomes Stage 5 of the
  // next one, so a cycle's own work starts at ขั้นที่ 6 (firstStep) and its step badges count
  // from there. The old R&D/Production processes were retired (their rows deleted in Supabase);
  // a dept only shows up in the dropdown once it has at least one Role in the data.
  var PROCESS_DEPTS = [
    { key:'main', label:'Main Process (C0)', short:'Main Process', firstStep:1, next:'Cycle 1' },
    { key:'c1', label:'Cycle 1 — วนลูปจาก 10A ของ Main Process', short:'Cycle 1', firstStep:6, next:'Cycle 2' },
    { key:'c2', label:'Cycle 2 — วนลูปจาก 10A ของ Cycle 1', short:'Cycle 2', firstStep:6, next:'Cycle 3' },
    { key:'c3', label:'Cycle 3 — วนลูปจาก 10A ของ Cycle 2', short:'Cycle 3', firstStep:6, next:null }
  ];
  // the process charts ("ผัง") are user-managed now (user, 2026-10-22: tabs instead of the dropdown,
  // "+ เพิ่มผังกระบวนการ", rename/delete a tab) — rows of process_flows (migration 0027), one per
  // process_roles.dept key. A BU with no rows there yet falls back to the built-in list above
  // (Main Process + every Cycle that has data); the first add/rename turns that list into real rows.
  var FLOWS = [];
  var NEXT_FLOW = { main: 'c1', c1: 'c2', c2: 'c3' };
  function builtinFlow(key){ return PROCESS_DEPTS.filter(function(d){ return d.key === key; })[0] || null; }
  function flowList(){
    if (FLOWS.length) return FLOWS.slice().sort(function(a, b){ return a.seq - b.seq; });
    var avail = PROCESS_DEPTS.filter(function(d){ return d.key === 'main' || ROLES.some(function(r){ return r.dept === d.key; }); });
    return avail.map(function(d, i){
      // "(C0)" only means something next to Cycle 1–3 — a BU without cycles just says Main Process
      return { key: d.key, label: avail.length > 1 && d.key === 'main' ? 'Main Process (C0)' : d.short, seq: i, first_step: d.firstStep };
    });
  }
  function deptMeta(key){
    var f = flowList().filter(function(x){ return x.key === key; })[0];
    if (!f) return null;
    var nx = NEXT_FLOW[key] && flowList().filter(function(x){ return x.key === NEXT_FLOW[key]; })[0];
    return { key: f.key, label: f.label, short: f.label, firstStep: f.first_step || 1, next: nx ? nx.label : null };
  }
  function deptOrder(key){ var i = flowList().map(function(d){ return d.key; }).indexOf(key); return i === -1 ? 99 : i; }
  function firstStepOf(key){ var m = deptMeta(key); return m ? m.firstStep : 1; }
  window.pslProcessDepts = PROCESS_DEPTS;
  window.pslProcessFlows = flowList;
  // logging in already means "logged in to edit" — there is no separate "แก้ไขผัง" mode to turn
  // on first any more (removed per user request: every editor-gated control, from the kebab
  // menu to +เพิ่มกล่อง/+เพิ่ม Section/+เพิ่มเส้นเชื่อม to Role/Section rename-delete, now depends
  // on isEditor() alone)
  // process_edit for THIS page's BU (Role permissions, /admin/) — org_edit is org-chart.js's own check
  function isEditor(){ return !!(window.pslCanEditProcess && window.pslCanEditProcess()); }
  // ทั่วไป/แก้ไข switch on the Process page too now (user's QWP mockup — same pattern as the
  // Org chart's orgMode): logging in alone no longer shows edit controls; an editor flips the
  // toggle to "แก้ไข" first. Never persisted; a non-editor is always 'general'.
  var processMode = 'general'; // 'general' | 'edit'
  function procCanEdit(){ return isEditor() && processMode === 'edit'; }
  window.pslProcessCanEdit = procCanEdit;
  window.pslSetProcessMode = function(mode){
    processMode = mode === 'edit' ? 'edit' : 'general';
    render();
  };

  // small white glyphs for the square icon buttons on boxes / Role heads / Section bars
  var ICONS = {
    doc: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 5h8M4 8h8M4 11h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
    edit: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13l.8-3.2 6.6-6.6 2.4 2.4-6.6 6.6z" fill="currentColor"/></svg>',
    lane: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3v4.5A2.5 2.5 0 006.5 10H12M9.6 7.6L12 10l-2.4 2.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    link: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5h9M9.6 3.1L12 5.5 9.6 7.9M13 10.5H4M6.4 8.1L4 10.5l2.4 2.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    trash: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 4.8h9M6.4 4.8V3.3h3.2v1.5M4.8 4.8l.6 8h5.2l.6-8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    plus: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    copy: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.2" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M3 10.2V4a1 1 0 011-1h6.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/></svg>',
    save: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M3 2h8.6L14 4.4V13a1 1 0 01-1 1H3a1 1 0 01-1-1V3a1 1 0 011-1zm2 1.2v2.9h5V3.2zm-.2 5.9v3.7h6.4V9.1z"/></svg>',
    caret: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5L8 10l3.5-3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    summary: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.8h5.2L12.5 5v8.2a1 1 0 01-1 1H4a1 1 0 01-1-1v-10.4a1 1 0 011-1z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none"/><path d="M9 2v3.2h3.3M5.5 8.5h5M5.5 11h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/></svg>',
    download: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v7.2M5 6.8l3 3 3-3M3 11.5v1.5h10v-1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    upload: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V2.8M5 5.5l3-3 3 3M3 11.5v1.5h10v-1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
  };
  window.pslIcons = ICONS;
  function iconBtn(cls, act, icon, label, extra){
    return '<button type="button" class="' + cls + '" data-act="' + act + '" title="' + label + '" aria-label="' + label + '"' + (extra || '') + '>' + ICONS[icon] + '</button>';
  }

  var processDataLoaded = false;
  // #process-flow-tabs — one tab per chart (flowList()); in แก้ไข mode each tab gets a pencil
  // (ชื่อ + เลขขั้นแรก) and a bin (not Main Process), plus "+ เพิ่มผังกระบวนการ" at the end
  function syncFlowTabs(canEdit){
    var want = grid.getAttribute('data-focus');
    var list = flowList();
    if (processDataLoaded && !list.some(function(d){ return d.key === want; })) {
      want = list.length ? list[0].key : 'main';
      grid.setAttribute('data-focus', want);
    }
    var row = document.getElementById('process-flow-tabs');
    if (!row) return;
    if (!processDataLoaded && !list.some(function(d){ return d.key === want; })) {
      list = list.concat([{ key: want, label: '…', seq: 99 }]); // remembered tab until data arrives
    }
    row.innerHTML = list.map(function(d){
      var on = d.key === want;
      return '<span class="proc-flow-tab">' +
        '<button type="button" class="mini-tab" role="tab" aria-selected="' + on + '" data-flow="' + esc(d.key) + '">' + esc(d.label) + '</button>' +
        (canEdit ? iconBtn('qwp-icon is-light is-blue', 'flow-rename', 'edit', 'แก้ไขชื่อผัง "' + d.label + '"', ' data-flow-key="' + esc(d.key) + '"') +
          (d.key === 'main' ? '' : iconBtn('qwp-icon is-light is-red', 'flow-delete', 'trash', 'ลบผัง "' + d.label + '"', ' data-flow-key="' + esc(d.key) + '"')) : '') +
        '</span>';
    }).join('') +
      (canEdit ? '<button type="button" class="proc-flow-add" data-act="flow-add">' + ICONS.plus + '<span>เพิ่มผังกระบวนการ</span></button>' : '');
  }
  function materializeFlows(){
    if (!FLOWS.length) FLOWS = flowList().map(function(d){ return { key: d.key, label: d.label, seq: d.seq, first_step: d.first_step || 1 }; });
  }
  function newFlowKey(){
    var k;
    do { k = 'f-' + Math.random().toString(36).slice(2, 8); } while (flowList().some(function(d){ return d.key === k; }));
    return k;
  }
  function parseFirstStep(v, dflt){
    var n = parseInt(v, 10);
    return n >= 1 && n <= 99 ? n : dflt;
  }
  var FIRST_STEP_HINT = 'เริ่มนับเลขขั้นที่ (เช่น 1 — ผังวนลูปแม่พันธุ์ใช้ 6)';
  (function(){
    var row = document.getElementById('process-flow-tabs');
    if (!row) return;
    row.addEventListener('click', function(e){
      var tab = e.target.closest('[data-flow]');
      if (tab) { if (window.setFocus) window.setFocus(tab.getAttribute('data-flow')); return; }
      var btn = e.target.closest('[data-act]');
      if (!btn || !procCanEdit() || !window.pslOpenInlineEditor) return;
      var act = btn.getAttribute('data-act'), r = btn.getBoundingClientRect();
      var x = r.left + window.scrollX, y = r.bottom + window.scrollY + 6;
      if (act === 'flow-add') {
        window.pslOpenInlineEditor(x, y, '', 'ชื่อผังกระบวนการใหม่', function(v, st){
          if (!v) return;
          materializeFlows();
          var key = newFlowKey();
          FLOWS.push({ key: key, label: v.slice(0, 80), seq: FLOWS.reduce(function(m, f){ return Math.max(m, f.seq); }, -1) + 1,
            first_step: parseFirstStep(st, 1) });
          markDirty();
          window.setFocus(key);
        }, null, { value: '1', hint: FIRST_STEP_HINT });
        return;
      }
      var key = btn.getAttribute('data-flow-key'), meta = deptMeta(key);
      if (!meta) return;
      if (act === 'flow-rename') {
        window.pslOpenInlineEditor(x, y, meta.label, 'ชื่อผังกระบวนการ', function(v, st){
          if (!v) return;
          materializeFlows();
          var f = FLOWS.filter(function(d){ return d.key === key; })[0];
          if (!f) return;
          f.label = v.slice(0, 80);
          f.first_step = parseFirstStep(st, f.first_step || 1);
          markDirty(); render();
        }, null, { value: String(meta.firstStep), hint: FIRST_STEP_HINT });
      } else if (act === 'flow-delete') {
        var roleIds = ROLES.filter(function(rr){ return rr.dept === key; }).map(function(rr){ return rr.id; });
        var nodeIds = NODES.filter(function(n){ return roleIds.indexOf(n.role_id) !== -1; }).map(function(n){ return n.id; });
        if (!confirm('ลบผัง "' + meta.label + '"?\n\nบทบาท ' + roleIds.length + ' รายการ กล่อง ' + nodeIds.length +
          ' กล่อง และเส้นเชื่อมของผังนี้จะถูกลบด้วย — มีผลบนเว็บเมื่อกด "บันทึก" (ก่อนบันทึก รีเฟรชหน้าเพื่อยกเลิกได้)')) return;
        materializeFlows();
        FLOWS = FLOWS.filter(function(d){ return d.key !== key; });
        ROLES = ROLES.filter(function(rr){ return rr.dept !== key; });
        NODES = NODES.filter(function(n){ return nodeIds.indexOf(n.id) === -1; });
        CONNECTIONS = CONNECTIONS.filter(function(c){ return nodeIds.indexOf(c.from_node_id) === -1 && nodeIds.indexOf(c.to_node_id) === -1; });
        markDirty();
        if (grid.getAttribute('data-focus') === key) window.setFocus(flowList()[0].key);
        else render();
      }
    });
  })();

  // BU102/process-summary.html ("สรุปกระบวนการ", opened in a new tab from the Process page) has no
  // #flow-grid — only the overview report, which renderReportOverview() builds from the same data
  var summaryOnly = !grid && !!document.getElementById('overview-stat-tiles');
  function fetchProcessState(){
    if ((!grid && !summaryOnly) || !FLOW.hasProcessDb) return Promise.resolve();
    var bu = FLOW.bu || 'BU';
    return new Promise(function(done){
      window.pslLoadChartData(function(c){
        return [
          c.from('process_roles').select('*').eq('bu', bu).order('seq'),
          c.from('process_zones').select('*').eq('bu', bu).order('seq'),
          c.from('process_nodes').select('*').eq('bu', bu).order('row_order').order('slot'),
          c.from('process_connections').select('*').eq('bu', bu),
          // optional — a project without migration 0027 just gets the built-in list
          c.from('process_flows').select('*').eq('bu', bu).order('seq').then(function(r){ return r.error ? { data: [] } : r; })
        ];
      }, done);
    }).then(function(results){
      if (!results) {
        if (!processDataLoaded && grid) grid.innerHTML = '<p class="org-level-empty process-load-error" style="grid-column:1/-1; padding:24px 0;">โหลดผังกระบวนการไม่สำเร็จ — ลองรีเฟรชหน้านี้อีกครั้ง</p>';
        return;
      }
      ROLES = results[0].data || [];
      ZONES = results[1].data || [];
      NODES = results[2].data || [];
      CONNECTIONS = results[3].data || [];
      FLOWS = results[4].data || [];
      isDirty = false;
      processDataLoaded = true;
      if (grid) render(); else renderReportOverview();
    });
  }
  // a BU without hasProcessDb (e.g. BU101 — not migrated yet) keeps its static "coming soon"
  // placeholder markup untouched: render() only ever runs for a page that opted in, so it
  // never wipes a static scaffold with an empty (never-fetched) set of arrays
  if (FLOW.hasProcessDb) {
    render(); // shows an (empty) grid immediately, before the fetch below resolves
    fetchProcessState();
  }
  if (summaryOnly && !FLOW.hasProcessDb) {
    var tiles0 = document.getElementById('overview-stat-tiles');
    tiles0.innerHTML = '<p class="org-level-empty">ยังไม่มีผังกระบวนการของ Business นี้</p>';
  }

  function processRowsForPublish(){
    return {
      p_bu: FLOW.bu || 'BU',
      p_roles: ROLES.map(function(r){ return { id: r.id, dept: r.dept, name: r.name, tag: r.tag, seq: r.seq }; }),
      p_zones: ZONES.map(function(z){ return { id: z.id, label: z.label, seq: z.seq }; }),
      p_nodes: NODES.map(function(n){
        return { id: n.id, role_id: n.role_id, zone_id: n.zone_id, row_order: n.row_order, slot: n.slot,
          step_label: n.step_label, shape: n.shape, title: n.title, meta_text: n.meta_text,
          detail_overrides: n.detail_overrides || null };
      }),
      p_connections: CONNECTIONS.map(function(c){
        return { id: c.id, from_node_id: c.from_node_id, to_node_id: c.to_node_id, label: c.label,
          route: c.route || null, label_dx: c.label_dx };
      }),
      // null = leave process_flows alone (a BU still on the built-in list)
      p_flows: FLOWS.length ? FLOWS.map(function(f){ return { key: f.key, label: f.label, seq: f.seq, first_step: f.first_step || 1 }; }) : null
    };
  }

  function publishProcess(){
    return window.sb.rpc('publish_process', processRowsForPublish()).then(function(res){
      if (res.error) throw new Error(res.error.message || 'บันทึกไม่สำเร็จ');
      isDirty = false;
    });
  }
  window.pslPublishProcess = publishProcess;

  // used by the backup/restore flow — same shape publishProcess() sends, so a restore is
  // just "replace these 4 arrays with the backup's, then publish" (see the dialog IIFE below)
  window.pslPublishedProcessState = function(){
    return JSON.parse(JSON.stringify({ roles: ROLES, zones: ZONES, nodes: NODES, connections: CONNECTIONS, flows: FLOWS }));
  };
  window.pslRestoreProcessFromBackup = function(data){
    ROLES = data.roles || []; ZONES = data.zones || []; NODES = data.nodes || []; CONNECTIONS = data.connections || [];
    if (data.flows) FLOWS = data.flows; // older backups have no chart list — keep the current one
    return publishProcess();
  };

  window.addEventListener('beforeunload', function(e){
    if (!isDirty && !(window.pslOrgIsDirty && window.pslOrgIsDirty()) && !(window.pslCells && window.pslCells.isDirty())) return;
    e.preventDefault();
    e.returnValue = ''; // the browser shows its own generic text regardless of this value
  });

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- render(): builds #flow-grid's entire dynamic content from ROLES/ZONES/
     NODES/CONNECTIONS. Every add/move/delete of a role, zone, or node just mutates one
     of those arrays and calls this again — no shift-math, no replay order, because the
     whole grid is thrown away and rebuilt fresh every time (same principle as
     org-chart.js's render(), just for a grid layout instead of a tree). ---------- */

  // QWP mockup style: a solid full-width Section bar over a pale tint of the same hue, with thin
  // lane separator lines in between — the first Section is the mockup's green, later ones cycle
  var ZONE_PALETTE = [
    { bar: '#52BA8E', soft: '#ECFDF5', line: '#8FD3B6' },
    // later Sections: muted, easy-on-the-eye tones (user: "โทนสบายตาไม่แสบตา")
    { bar: '#6A8DB8', soft: '#F1F5FA', line: '#B7C9DE' },
    { bar: '#B8925A', soft: '#FAF5EC', line: '#DCC7A6' },
    { bar: '#8C7DB8', soft: '#F4F2F9', line: '#C7BEDD' },
    { bar: '#5E9C94', soft: '#EFF6F5', line: '#AFCFCB' }
  ];
  function zoneStyleVars(idx){
    var c = ZONE_PALETTE[idx % ZONE_PALETTE.length];
    return '--zone:' + c.bar + ';--zone-soft:' + c.soft + ';--zone-line:' + c.line + ';';
  }

  function boxInnerHTML(shape, label, meta){
    if (shape === 'decision') {
      return '<div class="diamond-inner"><strong>' + esc(label) + '</strong><span class="shape-split">' + esc(meta || '') + '</span></div>';
    }
    return '<strong>' + esc(label) + '</strong><span class="shape-meta">' + esc(meta || '') + '</span>';
  }

  function nodeBoxHTML(n){
    var inner = boxInnerHTML(n.shape, n.title, n.meta_text);
    return '<div class="shape-' + n.shape + '" id="' + n.id + '" data-node-id="' + n.id + '">' + inner + '</div>';
  }

  // #connector-overlay is a plain static SVG shell (defs/marker only — draw() repopulates its
  // actual <path>/<text> children separately from CONNECTIONS) but it lives INSIDE #flow-grid
  // in the markup, so wiping grid.innerHTML on every render() would silently delete it unless
  // EVERY branch that sets grid.innerHTML rebuilds it — including renderMainProcess(), which
  // has no connector lines of its own to draw but still must not delete the element other code
  // (the edge-label click handler further down, draw() itself) unconditionally looks up via
  // document.getElementById('connector-overlay') and assumes always exists
  var CONNECTOR_OVERLAY_SHELL_HTML = '<svg id="connector-overlay"><defs>' +
    '<marker id="conn-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
    '<path d="M0,0 L10,5 L0,10 z" class="conn-marker"/></marker></defs></svg>';

  function render(){
    // a BU without hasProcessDb (e.g. BU101 — not migrated yet) keeps its static "coming
    // soon" placeholder markup untouched — every call site funnels through here (the
    // initial load, every CRUD mutation, setFocus()'s tab switch, window.pslProcessRender),
    // so guarding it once here is the one place that actually protects all of them
    if (!grid || !FLOW.hasProcessDb) return;
    // wipe every previously-rendered element; static scaffolding outside #flow-grid
    // (the focus bar, dialogs, etc.) lives elsewhere in the page and is untouched
    grid.innerHTML = '';

    if (!isEditor()) processMode = 'general'; // logout never leaves the page stuck in "แก้ไข"
    var canEdit = procCanEdit();
    document.body.classList.toggle('is-process-edit', canEdit);
    syncProcessToolbar(canEdit);
    // 'main' | 'c1' | 'c2' | 'c3' — equal peer processes (PROCESS_DEPTS), always set (see
    // setFocus()); each has its own Role/box/connection data and uses this exact same render()
    syncFlowTabs(canEdit);
    var focus = grid.getAttribute('data-focus');

    var rolesVisible = ROLES.filter(function(r){ return !focus || r.dept === focus; })
      .slice().sort(function(a, b){ return a.dept === b.dept ? a.seq - b.seq : deptOrder(a.dept) - deptOrder(b.dept); });
    var roleOrder = {};
    rolesVisible.forEach(function(r, i){ roleOrder[r.id] = i; });

    var html = CONNECTOR_OVERLAY_SHELL_HTML;

    // ---- the table: No. | ผังกระบวนการ | ผู้รับผิดชอบ | รายละเอียดขั้นตอน | Input | Output | จุดควบคุม | เอกสาร ----
    html += '<table class="proc-table"><colgroup><col class="pt-c-no"><col class="pt-c-chart"><col class="pt-c-role">' +
      '<col class="pt-c-detail"><col class="pt-c-dur"><col class="pt-c-in"><col class="pt-c-out"><col class="pt-c-ctl"><col class="pt-c-doc"></colgroup>' +
      '<thead class="proc-thead"><tr><th>No.</th><th>ผังกระบวนการ</th><th>ผู้รับผิดชอบ</th><th>รายละเอียดขั้นตอนการปฏิบัติงาน</th><th>ระยะเวลาที่ใช้</th>' +
      '<th>Input</th><th>Output</th><th>จุดควบคุม / ข้อกำหนด</th><th>เอกสาร / แบบฟอร์มที่เกี่ยวข้อง</th></tr></thead><tbody>';

    var zonesSorted = ZONES.slice().sort(function(a, b){ return a.seq - b.seq; });
    // "ขั้นที่ N" is counted here, never typed — runs across every zone in this flow (not reset per
    // zone). A row is a step only if it holds a process box; start/end/decision-only rows get no number
    var stepCounter = firstStepOf(focus) - 1; // a Cycle's own flow opens at ขั้นที่ 6

    zonesSorted.forEach(function(z, zi){
      var vars = zoneStyleVars(zi);
      var nodesInZone = NODES.filter(function(n){ return n.zone_id === z.id && (!focus || deptOfRole(n.role_id) === focus); });
      var distinctRows = [];
      nodesInZone.forEach(function(n){ if (distinctRows.indexOf(n.row_order) === -1) distinctRows.push(n.row_order); });
      distinctRows.sort(function(a, b){ return a - b; });

      html += '<tr class="proc-zone"><td colspan="9"><div class="phase-head" data-zone="' + z.id + '" data-zone-label="' + esc(z.label) + '" style="' + vars + '">' +
        '<span class="phase-head-title">' + esc(z.label) + '</span>' +
        (canEdit ? '<span class="phase-head-tools">' +
          iconBtn('lane-tool phase-tool qwp-icon is-light is-blue', 'rename-zone', 'edit', 'แก้ไขชื่อพื้นที่') +
          iconBtn('lane-tool phase-tool qwp-icon is-light is-red', 'remove-zone', 'trash', 'ลบพื้นที่นี้') +
          '</span>' : '') +
        '</div></td></tr>';

      if (!distinctRows.length) {
        html += '<tr class="proc-empty"><td colspan="9" data-phase="' + z.id + '">ยังไม่มีขั้นตอนในพื้นที่นี้</td></tr>';
      }
      distinctRows.forEach(function(ro){
        var rowNodes = nodesInZone.filter(function(n){ return n.row_order === ro; })
          .sort(function(a, b){ return (roleOrder[a.role_id] - roleOrder[b.role_id]) || (a.slot - b.slot); });
        var procNodes = rowNodes.filter(function(n){ return n.shape === 'process'; });
        var stepLabel = '';
        if (procNodes.length) { stepCounter++; stepLabel = String(stepCounter); }
        var roleIds = [];
        rowNodes.forEach(function(n){ if (roleIds.indexOf(n.role_id) === -1) roleIds.push(n.role_id); });

        var boxes = rowNodes.map(function(n){
          return '<div class="lane-cell" data-dept="' + deptOfRole(n.role_id) + '" data-phase="' + z.id + '">' + nodeBoxHTML(n) + '</div>';
        }).join('');
        var rolesHtml = canEdit
          ? rowNodes.map(function(n){
              var r = roleById(n.role_id);
              return '<div class="pt-role-item"><input class="pt-role-in" list="pt-roles-dl" data-pt-role-node="' + n.id + '" value="' + esc(r ? r.name : '') +
                '" placeholder="ผู้รับผิดชอบ" title="พิมพ์ชื่อบทบาท — ชื่อใหม่จะสร้างบทบาทให้เอง"></div>';
            }).join('')
          : roleIds.map(function(id){
              var r = roleById(id);
              return r ? '<div class="pt-role-item"><b>' + esc(r.name) + '</b>' + (r.tag ? '<span>' + esc(r.tag) + '</span>' : '') + '</div>' : '';
            }).join('');
        html += '<tr class="proc-row" data-phase="' + z.id + '" data-row="' + ro + '" style="' + vars + '">' +
          '<td class="pt-no">' + esc(stepLabel) + (canEdit ? '<div class="pt-rowtools">' +
            iconBtn('lane-tool qwp-icon is-blue', 'row-up', 'caret', 'ย้ายทั้งแถวขึ้น', ' data-zone="' + z.id + '" data-row="' + ro + '"') +
            iconBtn('lane-tool qwp-icon is-blue', 'row-down', 'caret', 'ย้ายทั้งแถวลง', ' data-zone="' + z.id + '" data-row="' + ro + '"') + '</div>' : '') + '</td>' +
          '<td class="pt-chart"><div class="pt-flow">' + boxes + '</div></td>' +
          '<td class="pt-role">' + rolesHtml + '</td>' +
          ptCols().map(function(col){ return '<td class="pt-cell">' + ptCellHTML(col, procNodes, canEdit) + '</td>'; }).join('') +
          '</tr>';
      });
      if (canEdit) {
        html += '<tr class="proc-add"><td colspan="9"><button type="button" class="lane-tool zone-add-proc" data-act="add-box" data-zone="' + z.id +
          '"><span class="qwp-icon is-blue">' + ICONS.plus + '</span><span>เพิ่มกระบวนการ</span></button></td></tr>';
      }
    });
    html += '</tbody></table>';
    if (canEdit) html += '<datalist id="pt-roles-dl">' + rolesVisible.map(function(r){ return '<option value="' + esc(r.name) + '">'; }).join('') + '</datalist>';

    if (canEdit) {
      html += '<button type="button" class="lane-tool zone-add" data-act="add-zone"><span class="qwp-icon is-blue">' + ICONS.plus + '</span><span>เพิ่มพื้นที่</span></button>';
    }

    grid.innerHTML = html;
    grid.classList.add('is-qwp'); // box / connector look shared with the earlier QWP style
    grid.classList.add('is-table');
    grid.style.display = '';
    grid.style.gridTemplateColumns = '';
    grid.style.minWidth = '';

    // ---- box icon row: ทั่วไป = the doc icon (ดูรายละเอียด); แก้ไข = edit / connect / move /
    // delete, straight on the box (QWP mockup — replaces the old ⓘ + kebab menu) ----
    var hasConnDialog = !!document.getElementById('add-conn-dialog');
    grid.querySelectorAll('[data-node-id]').forEach(function(box){
      var nodeId = box.getAttribute('data-node-id');
      var n = nodeById(nodeId);
      if (canEdit) {
        var ttl = box.querySelector('strong');
        if (ttl) { ttl.className = 'pt-title-edit'; ttl.setAttribute('contenteditable', 'plaintext-only'); ttl.setAttribute('spellcheck', 'false'); ttl.setAttribute('data-title-node', nodeId); }
      }
      var actions = document.createElement('div');
      actions.className = 'box-actions';
      actions.setAttribute('data-node-id-actions', nodeId);
      actions.innerHTML = canEdit
        ? (hasConnDialog ? iconBtn('box-icon qwp-icon is-blue', 'box-connect', 'edit', 'แก้ไข (รูปแบบสัญลักษณ์ / เส้นเชื่อม)') : '') +
          iconBtn('box-icon qwp-icon is-red', 'box-delete', 'trash', 'ลบกล่องนี้')
        : ''; // ทั่วไป: ไม่มีปุ่มบนกล่องแล้ว — รายละเอียดอยู่ในคอลัมน์ข้างๆ
      box.appendChild(actions);
      if (canEdit && n && n.detail_overrides && !n.detail_overrides.wiImport) {
        box.classList.add('is-edited');
        var badge = document.createElement('span');
        badge.className = 'edited-badge';
        badge.textContent = 'แก้ไขแล้ว';
        box.insertBefore(badge, actions);
      }
      // on-box purple tag (e.g. "↺ กลับไปขั้นที่ …") — the rich detail's loopTag, editable on
      // every box through "แก้ไขข้อมูล"; the 10A boxes get a default one from baseDetailFor()
      var rich = n ? richDetailFor(n) : null;
      if (rich && rich.loopTag) {
        var loopBadge = document.createElement('span');
        loopBadge.className = 'loop-badge';
        if (rich.note) loopBadge.title = rich.note;
        loopBadge.textContent = rich.loopTag;
        box.insertBefore(loopBadge, actions);
      }
    });

    if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
    if (window.pslRebuildPhaseTabs) window.pslRebuildPhaseTabs();
    renderReportOverview();
    if (window.pslRenderRndReport) window.pslRenderRndReport();
    if (window.pslRenderMgmt) window.pslRenderMgmt(); // Management Report menus (BU102) — step names come from this chart
    if (window.pslCells) window.pslCells.refreshSteps(); // production-cells.js — step names/lanes come from this chart
  }
  window.pslProcessRender = render;

  /* ---------- table cells (ผังกระบวนการแบบตาราง) — รายละเอียด / Input / Output / จุดควบคุม / เอกสาร ----------
     อ่าน-เขียนจาก detail_overrides ของกล่อง Process เดียวกับฟอร์ม "แก้ไขข้อมูล" และเอกสาร WI (ไม่มี schema ใหม่):
     steps · io.inputs / io.outputs (ตั้งต้นจากเส้นเชื่อม+แผน) · control, io.reject · doc, references, io.record.
     โหมดแก้ไข: พิมพ์ในเซลล์ได้เลย (เก็บเป็นร่างในหน้า จนกด "บันทึก" ถึงขึ้นให้คนอื่นเห็น) */
  function ptCols(){ return [
    { key: 'steps', fields: [{ path: 'steps', type: 'list', ordered: true }] },
    { key: 'dur', fields: [{ path: 'duration', type: 'num' }] },
    { key: 'in', fields: [{ path: 'io.inputs', type: 'plain', kind: 'inputs' }] },
    { key: 'out', fields: [{ path: 'io.outputs', type: 'plain', kind: 'outputs' }] },
    { key: 'ctl', fields: [{ path: 'control', type: 'text', label: 'จุดควบคุม / KPI' },
      { path: 'io.reject', type: 'text', label: 'ไม่ผ่านเกณฑ์ / ของเสีย' }] },
    { key: 'doc', fields: [{ path: 'doc', type: 'text', label: 'เลขที่เอกสาร' },
      { path: 'references', type: 'list', label: 'เอกสารอ้างอิง' },
      { path: 'io.record', type: 'text', label: 'แบบบันทึก / หลักฐาน' }] }
  ]; }
  function ptGet(obj, path){
    return path.split('.').reduce(function(o, k){ return o == null ? o : o[k]; }, obj);
  }
  function ptSet(obj, path, value){
    var parts = path.split('.'), o = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!o[parts[i]] || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
      o = o[parts[i]];
    }
    o[parts[parts.length - 1]] = value;
  }
  // the rows a box shows right now: its own saved io rows, else the ones derived from the chart/plan
  function ptRows(n, kind){
    var d = richDetailFor(n) || {};
    var own = d.io && d.io[kind];
    return (own && own.length) ? own : wiDerivedIO(n, d)[kind];
  }
  function ptValue(n, f){
    if (f.type === 'rows') return ptRows(n, f.kind);
    if (f.type === 'plain') return ptRows(n, f.kind).map(function(r){ return (r.item || '') + (r.qty ? ' ' + r.qty : ''); }).filter(Boolean).join('\n');
    var d = richDetailFor(n) || {};
    return ptGet(d, f.path);
  }
  function ptRowText(r){ return (r.item || '') + (r.qty || r.criteria ? ' | ' + (r.qty || '') : '') + (r.criteria ? ' | ' + r.criteria : ''); }
  function ptFieldHTML(n, f, canEdit, single){
    if (f.type === 'nodetitle') {
      if (!canEdit) return '';
      return '<div class="pt-field"><span class="pt-k">ชื่อกล่อง</span><input class="pt-edit pt-edit-line" data-pt-node="' + n.id +
        '" data-pt-path="@title" data-pt-type="nodetitle" value="' + esc(n.title || '') + '"></div>';
    }
    var v = ptValue(n, f);
    var lab = f.label ? '<span class="pt-k">' + esc(f.label) + '</span>' : '';
    if (canEdit && f.type === 'num') {
      return '<div class="pt-field"><input class="pt-edit pt-edit-line pt-edit-num" inputmode="decimal" data-pt-node="' + n.id + '" data-pt-path="duration" data-pt-type="num" value="' +
        esc(v == null ? '' : v) + '" placeholder="วัน"></div>';
    }
    if (canEdit) {
      var text = f.type === 'plain' ? (v || '') : f.type === 'rows' ? (v || []).map(ptRowText).join('\n') : f.type === 'list' ? (v || []).join('\n') : (v == null ? '' : String(v));
      var rowsN = Math.max(4, Math.min(14, text.split('\n').length + 1));
      return '<div class="pt-field">' + lab + '<textarea class="pt-edit" data-pt-node="' + n.id + '" data-pt-path="' + f.path + '" data-pt-type="' + f.type +
        '" rows="' + rowsN + '" placeholder="' + (f.type === 'list' ? 'พิมพ์ได้เลย (1 บรรทัด = 1 ข้อ)' : 'พิมพ์ได้เลย') + '">' + esc(text) + '</textarea></div>';
    }
    var body = '';
    if (f.type === 'plain') {
      if (v) body = '<div class="pt-txt">' + esc(v) + '</div>';
    } else if (f.type === 'num') {
      if (v != null && v !== '') body = '<div class="pt-txt">' + esc(v) + ' วัน</div>';
    } else if (f.type === 'rows') {
      if (v && v.length) {
        body = '<ul class="pt-ul">' + v.map(function(r){
          return '<li>' + esc(r.item || '') + (r.qty ? ' <span class="pt-q">' + esc(r.qty) + '</span>' : '') +
            (r.criteria ? ' <span class="pt-crit">เกณฑ์: ' + esc(r.criteria) + '</span>' : '') +
            (r.to ? ' <span class="pt-to">→ ' + esc(r.to) + '</span>' : '') + '</li>';
        }).join('') + '</ul>';
      }
    } else if (f.type === 'list') {
      if (v && v.length) body = '<' + (f.ordered ? 'ol' : 'ul') + ' class="' + (f.ordered ? 'pt-ol' : 'pt-ul') + '">' +
        v.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</' + (f.ordered ? 'ol' : 'ul') + '>';
    } else if (v) body = '<div class="pt-txt">' + esc(v) + '</div>';
    return body ? '<div class="pt-field">' + lab + body + '</div>' : '';
  }
  function ptCellHTML(col, procNodes, canEdit){
    if (!procNodes.length) return '<span class="pt-empty">—</span>';
    var multi = procNodes.length > 1;
    var out = procNodes.map(function(n){
      var inner = col.fields.map(function(f){ return ptFieldHTML(n, f, canEdit); }).join('');
      if (!inner) return '';
      return '<div class="pt-node">' + (multi ? '<span class="pt-node-k">' + esc(wiTitle(n.title) || n.title) + '</span>' : '') + inner + '</div>';
    }).join('');
    return out || '<span class="pt-empty">—</span>';
  }
  // typing in a cell — write into the box's detail_overrides (no re-render: the textarea keeps focus);
  // nothing is visible to others until "บันทึก"
  grid && grid.addEventListener('keydown', function(evt){
    if (evt.key === 'Enter' && evt.target.closest && evt.target.closest('[data-title-node]')) { evt.preventDefault(); evt.target.blur(); }
  });
  grid && grid.addEventListener('input', function(evt){
    var te = evt.target.closest ? evt.target.closest('[data-title-node]') : null;
    if (te && procCanEdit()) {
      var tn = nodeById(te.getAttribute('data-title-node'));
      if (tn) { tn.title = te.textContent.replace(/\s+/g, ' '); markDirty(); }
      return;
    }
    var ta = evt.target.closest ? evt.target.closest('.pt-edit') : null;
    if (!ta || !procCanEdit()) return;
    ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px';
    var n = nodeById(ta.getAttribute('data-pt-node'));
    if (!n) return;
    var path = ta.getAttribute('data-pt-path'), type = ta.getAttribute('data-pt-type');
    if (type === 'nodetitle') {
      n.title = ta.value; markDirty();
      var bt = grid.querySelector('[data-node-id="' + n.id + '"] > strong, [data-node-id="' + n.id + '"] strong');
      if (bt) bt.textContent = n.title;
      return;
    }
    var lines = ta.value.split('\n');
    var ov = n.detail_overrides ? JSON.parse(JSON.stringify(n.detail_overrides)) : {};
    var value;
    if (type === 'num') { var num = parseFloat(ta.value.replace(/,/g, '')); value = isNaN(num) ? '' : num; }
    else if (type === 'list') value = lines.map(function(x){ return x.trim(); }).filter(Boolean);
    else if (type === 'plain') {
      var pk = path.split('.')[1];
      var cur0 = ptValue(n, { type: 'plain', kind: pk });
      var ls = lines.map(function(x){ return x.trim(); }).filter(Boolean);
      value = ls.join('\n') === cur0 && !(n.detail_overrides && n.detail_overrides.io && n.detail_overrides.io[pk]) ? null : ls.map(function(x){ return { item: x }; });
      var derived = wiDerivedIO(n, richDetailFor(n) || {})[pk].map(function(r){ return (r.item || '') + (r.qty ? ' ' + r.qty : ''); }).filter(Boolean).join('\n');
      if (ls.join('\n') === derived) value = null;
    }
    else if (type === 'rows') {
      var kind = path.split('.')[1];
      var cur = ptRows(n, kind);
      value = lines.map(function(x){ return x.trim(); }).filter(Boolean).map(function(ln, i){
        var parts = ln.split('|');
        return Object.assign({}, cur[i] || {}, { item: parts[0].trim(), qty: (parts[1] || '').trim(), criteria: parts.slice(2).join('|').trim() });
      });
      // identical to what the chart/plan derives → not an override, keep following them
      if (rowsKey(value) === rowsKey(wiDerivedIO(n, richDetailFor(n) || {})[kind])) value = null;
    } else value = ta.value.replace(/\s+$/, '');
    ptSet(ov, path, value);
    n.detail_overrides = ov;
    markDirty();
  });

  // typing a Role name in the ผู้รับผิดชอบ column — an existing name re-points the box, a new name creates the Role
  grid && grid.addEventListener('change', function(evt){
    var inp = evt.target.closest ? evt.target.closest('.pt-role-in') : null;
    if (!inp || !procCanEdit()) return;
    var n = nodeById(inp.getAttribute('data-pt-role-node'));
    if (!n) return;
    var name = inp.value.trim(), old = roleById(n.role_id);
    if (!name) { inp.value = old ? old.name : ''; return; }
    var dept = deptOfRole(n.role_id);
    var role = ROLES.filter(function(r){ return r.dept === dept && r.name.toLowerCase() === name.toLowerCase(); })[0];
    if (!role) {
      var seqs = ROLES.filter(function(r){ return r.dept === dept; }).map(function(r){ return r.seq; });
      role = { id: nextRoleId(), dept: dept, name: name, tag: null, seq: seqs.length ? Math.max.apply(null, seqs) + 1 : 0 };
      ROLES.push(role);
    }
    if (role.id === n.role_id) return;
    if (NODES.some(function(m){ return m !== n && m.zone_id === n.zone_id && m.row_order === n.row_order && m.role_id === role.id && m.slot === n.slot; })) {
      alert('บทบาทนี้มีกล่องอยู่ในขั้นนี้แล้ว — เลือกบทบาทอื่น');
      inp.value = old ? old.name : '';
      return;
    }
    n.role_id = role.id;
    // a Role nobody uses any more is just clutter now that Roles are typed in the column
    ROLES = ROLES.filter(function(r){ return r.dept !== dept || NODES.some(function(m){ return m.role_id === r.id; }); });
    markDirty(); render();
  });
  // move a whole step row (every box in it, its data travels with the boxes) up/down; past a Section edge it joins the next Section
  grid && grid.addEventListener('click', function(evt){
    var b = evt.target.closest ? evt.target.closest('[data-act="row-up"],[data-act="row-down"]') : null;
    if (!b || !procCanEdit()) return;
    evt.preventDefault(); evt.stopPropagation();
    var focus = grid.getAttribute('data-focus'), up = b.getAttribute('data-act') === 'row-up';
    var zid = b.getAttribute('data-zone'), ro = +b.getAttribute('data-row');
    var mine = NODES.filter(function(n){ return deptOfRole(n.role_id) === focus; });
    function rowsOf(z){ var r = []; mine.forEach(function(n){ if (n.zone_id === z && r.indexOf(n.row_order) < 0) r.push(n.row_order); }); return r.sort(function(a, c){ return a - c; }); }
    var rows = rowsOf(zid), i = rows.indexOf(ro), j = i + (up ? -1 : 1);
    var inRow = mine.filter(function(n){ return n.zone_id === zid && n.row_order === ro; });
    if (j >= 0 && j < rows.length) {
      var other = mine.filter(function(n){ return n.zone_id === zid && n.row_order === rows[j]; });
      var tmp = rows[j];
      other.forEach(function(n){ n.row_order = ro; });
      inRow.forEach(function(n){ n.row_order = tmp; });
    } else {
      var zs = ZONES.slice().sort(function(a, c){ return a.seq - c.seq; }), zi = zs.map(function(z){ return z.id; }).indexOf(zid), nz = zs[zi + (up ? -1 : 1)];
      if (!nz) return;
      var rr = NODES.filter(function(n){ return n.zone_id === nz.id; }).map(function(n){ return n.row_order; });
      inRow.forEach(function(n){ n.zone_id = nz.id; n.row_order = up ? (rr.length ? Math.max.apply(null, rr) + 1 : 0) : -1; });
      renumberZone(nz.id); renumberZone(zid);
    }
    markDirty(); render();
  }, true);

  // mode toggle + "บันทึก" split button live in the static .focus-bar (built once by the
  // dialogs IIFE further down) — render() just syncs their visibility to the current state
  function syncProcessToolbar(canEdit){
    var toggle = document.getElementById('process-mode-toggle');
    if (toggle) {
      toggle.hidden = !isEditor();
      toggle.querySelectorAll('button').forEach(function(b){
        b.classList.toggle('is-active', b.getAttribute('data-mode') === processMode);
      });
    }
    // Export / Import WI (.xlsx) — editors in แก้ไข mode only (user, 2026-11-11)
    ['process-wi-export-btn', 'process-wi-import-btn'].forEach(function(id){
      var b = document.getElementById(id);
      if (b) b.hidden = !canEdit;
    });
    var save = document.getElementById('process-save-split');
    if (save) {
      save.hidden = !canEdit;
      if (!canEdit) { var m = document.getElementById('process-save-menu'); if (m) m.hidden = true; }
    }
  }

  /* ---------- role (Role/lane) CRUD — mutates ROLES, renumbers seq, re-renders ---------- */

  function nextRoleId(){
    var n = 0;
    ROLES.forEach(function(r){ var m = /^role-x(\d+)$/.exec(r.id); if (m) n = Math.max(n, +m[1]); });
    return 'role-x' + (n + 1);
  }
  function addRole(dept, name, tag){
    var seq = ROLES.filter(function(r){ return r.dept === dept; }).length
      ? Math.max.apply(null, ROLES.filter(function(r){ return r.dept === dept; }).map(function(r){ return r.seq; })) + 1
      : 0;
    var role = { id: nextRoleId(), dept: dept, name: name, tag: tag || null, seq: seq };
    ROLES.push(role);
    markDirty(); render();
    return role;
  }
  function renameRole(id, name){
    var r = roleById(id); if (!r) return;
    r.name = name; markDirty(); render();
  }
  function setRoleTag(id, tag){
    var r = roleById(id); if (!r) return;
    r.tag = tag || null; markDirty(); render();
  }
  function removeRole(id){
    if (NODES.some(function(n){ return n.role_id === id; })) {
      alert('ลบไม่ได้ — เลนนี้ยังมีกล่อง Process อยู่ ให้ย้ายกล่องออกก่อน');
      return;
    }
    ROLES = ROLES.filter(function(r){ return r.id !== id; });
    markDirty(); render();
  }
  window.pslLanes = {
    list: function(){ return ROLES.slice().sort(function(a, b){ return a.dept === b.dept ? a.seq - b.seq : deptOrder(a.dept) - deptOrder(b.dept); })
      .map(function(r){ return { id: r.id, name: r.name, dept: r.dept }; }); }
  };

  /* ---------- zone (Section) CRUD — mutates ZONES, re-renders ---------- */

  function nextZoneId(){
    var n = 0;
    ZONES.forEach(function(z){ var m = /^zone-x(\d+)$/.exec(z.id); if (m) n = Math.max(n, +m[1]); });
    return 'zone-x' + (n + 1);
  }
  function pslAddZone(label){
    var seq = ZONES.length ? Math.max.apply(null, ZONES.map(function(z){ return z.seq; })) + 1 : 0;
    var zone = { id: nextZoneId(), label: label, seq: seq };
    ZONES.push(zone);
    markDirty(); render();
    return zone.id;
  }
  function pslRenameZone(id, label){
    var z = zoneById(id); if (!z) return;
    z.label = label; markDirty(); render();
  }
  function pslRemoveZone(id){
    if (NODES.some(function(n){ return n.zone_id === id; })) {
      alert('ลบไม่ได้ — Section นี้ยังมีขั้นตอนอยู่ ให้ย้ายหรือลบขั้นตอนออกก่อน');
      return;
    }
    ZONES = ZONES.filter(function(z){ return z.id !== id; });
    markDirty(); render();
  }
  window.pslAddZone = pslAddZone;
  window.pslRenameZone = pslRenameZone;
  window.pslRemoveZone = pslRemoveZone;
  window.pslZoneList = function(){
    return ZONES.slice().sort(function(a, b){ return a.seq - b.seq; }).map(function(z){ return { id: z.id, name: z.label }; });
  };

  /* ---------- node (Process box) CRUD — mutates NODES, renumbers row_order within the
     affected zone (never global — see the schema note in 0002_process_flow.sql for why),
     re-renders. No shift-math: adding/removing a row just changes which array index a
     node sits at, and render() above recomputes every visible grid-row from scratch. ---------- */

  function renumberZone(zoneId){
    // collapse this zone's node row_order values to a clean 0..N sequence, preserving
    // relative order, so gaps left by a delete or an insert-between never accumulate
    var inZone = NODES.filter(function(n){ return n.zone_id === zoneId; });
    var rows = [];
    inZone.forEach(function(n){ if (rows.indexOf(n.row_order) === -1) rows.push(n.row_order); });
    rows.sort(function(a, b){ return a - b; });
    var map = {};
    rows.forEach(function(r, i){ map[r] = i; });
    inZone.forEach(function(n){ n.row_order = map[n.row_order]; });
  }

  function nextNodeId(){ return 'node-custom-' + Date.now().toString(36); }

  // opts: {label, meta, roleId, zoneId, afterRowOrder, mode, shape, detail}. detail = the new
  // node's detail_overrides (a duplicate's copied content), else null. mode is 'after' (default —
  // insert a brand-new row right after the anchor, -1 = "start of zone") or 'same' (join the
  // anchor's EXACT existing row_order as a step-pair, e.g. BU102's 10A/10B — afterRowOrder here
  // is the row to join, not "insert after"; roleId must be the anchor node's own role_id, which
  // pslNextRowChoices already guarantees for its mode:'same' entries). No manual step number any
  // more, render() counts it. Returns the new node's id, or null if 'same' couldn't find room
  // (both slots already taken — a race with another edit, since the dropdown only offers rows
  // with a free slot at the time it was built).
  // mode 'beside' = join the anchor's existing row (same step) but in the lane picked in "วางในเลน"
  // — a box side by side with another one, in a different Role. Needs that lane to be empty in
  // the row (a second box in the same lane is a step-pair, which is mode 'same')
  var BESIDE_TAKEN_MSG = 'เลนที่เลือกมีกล่องอยู่ในขั้นนี้แล้ว — เลือกเลนอื่น หรือใช้ "จับคู่กับ …" ถ้าต้องการวางคู่ในเลนเดียวกัน';
  function addNode(opts){
    var zoneId = opts.zoneId;
    var mode = opts.mode || 'after';
    var id = nextNodeId();
    if (mode === 'same' || mode === 'beside') {
      var rowOrder = opts.afterRowOrder;
      var occupants = NODES.filter(function(n){ return n.zone_id === zoneId && n.row_order === rowOrder && n.role_id === opts.roleId; });
      if (mode === 'beside' && occupants.length) { alert(BESIDE_TAKEN_MSG); return null; }
      if (occupants.length >= 2) {
        alert('แถวนี้มีกล่องครบคู่แล้ว (สูงสุด 2 กล่องต่อบทบาทต่อขั้นตอน) กรุณาเลือกตำแหน่งอื่น');
        return null;
      }
      var slot = occupants.some(function(n){ return n.slot === 0; }) ? 1 : 0;
      NODES.push({
        id: id, role_id: opts.roleId, zone_id: zoneId, row_order: rowOrder, slot: slot,
        shape: opts.shape || 'process', title: opts.label,
        meta_text: opts.meta || null, detail_overrides: opts.detail || null
      });
      // row_order set for this zone is unchanged (we joined an existing row, not created a
      // new one) — no gap introduced, so renumberZone() has nothing to do here
      markDirty(); render();
      return id;
    }
    var inZone = NODES.filter(function(n){ return n.zone_id === zoneId; });
    var rows = []; inZone.forEach(function(n){ if (rows.indexOf(n.row_order) === -1) rows.push(n.row_order); });
    rows.sort(function(a, b){ return a - b; });
    // splice a fresh row_order in right after the chosen anchor (fractional, cleaned up
    // by renumberZone() right after — simplest way to "insert between" without a special case)
    var insertAt = opts.afterRowOrder == null || opts.afterRowOrder < 0 ? (rows.length ? rows[0] - 1 : 0) : opts.afterRowOrder + 0.5;
    NODES.push({
      id: id, role_id: opts.roleId, zone_id: zoneId, row_order: insertAt, slot: 0,
      shape: opts.shape || 'process', title: opts.label,
      meta_text: opts.meta || null, detail_overrides: opts.detail || null
    });
    renumberZone(zoneId);
    markDirty(); render();
    return id;
  }
  window.pslAddBox = addNode;

  // opts: same shape as addNode's, used both to change a box's Role/Zone/Step and its shape.
  // Returns true/false (or null if the node itself vanished) so the dialog only closes on
  // success — a 'same' request that lost the race for the last free slot leaves it open so
  // the user can immediately pick a different anchor.
  function moveNode(id, opts){
    var n = nodeById(id); if (!n) return null;
    var oldZone = n.zone_id;
    var mode = opts.mode || 'after';

    if (mode === 'same' || mode === 'beside') {
      var zoneId = opts.zoneId;
      var rowOrder = opts.afterRowOrder;
      var occupants = NODES.filter(function(x){ return x.zone_id === zoneId && x.row_order === rowOrder && x.role_id === opts.roleId && x.id !== id; });
      if (mode === 'beside' && occupants.length) { alert(BESIDE_TAKEN_MSG); return false; }
      if (occupants.length >= 2) {
        alert('แถวนี้มีกล่องครบคู่แล้ว (สูงสุด 2 กล่องต่อบทบาทต่อขั้นตอน) กรุณาเลือกตำแหน่งอื่น');
        return false;
      }
      var slot = occupants.some(function(x){ return x.slot === 0; }) ? 1 : 0;
      n.role_id = opts.roleId;
      n.zone_id = zoneId;
      n.shape = opts.shape || n.shape;
      n.row_order = rowOrder;
      n.slot = slot;
      // joining an existing row leaves that zone's row_order set unchanged — only the zone
      // this node came FROM might now have a gap to close
      if (oldZone !== zoneId) renumberZone(oldZone);
      markDirty(); render();
      if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
      return true;
    }

    n.role_id = opts.roleId;
    n.zone_id = opts.zoneId;
    n.shape = opts.shape || n.shape;
    // step numbers are counted at render time from row position + shape now — nothing to
    // write back here any more (see render()'s stepCounter)
    var inZone = NODES.filter(function(x){ return x.zone_id === opts.zoneId && x.id !== id; });
    var rows = []; inZone.forEach(function(x){ if (rows.indexOf(x.row_order) === -1) rows.push(x.row_order); });
    rows.sort(function(a, b){ return a - b; });
    n.row_order = opts.afterRowOrder == null || opts.afterRowOrder < 0 ? (rows.length ? rows[0] - 1 : 0) : opts.afterRowOrder + 0.5;
    n.slot = 0;
    renumberZone(opts.zoneId);
    if (oldZone !== opts.zoneId) renumberZone(oldZone);
    markDirty(); render();
    if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
    return true;
  }
  window.pslMoveBox = moveNode;

  function removeNode(id){
    var n = nodeById(id); if (!n) return;
    var zoneId = n.zone_id;
    NODES = NODES.filter(function(x){ return x.id !== id; });
    // a deleted node's own connections would otherwise publish as dangling references
    CONNECTIONS = CONNECTIONS.filter(function(c){ return c.from_node_id !== id && c.to_node_id !== id; });
    renumberZone(zoneId);
    markDirty(); render();
    if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
  }
  window.pslRemoveBox = removeNode;

  // the add/move-box dialog's "วางถัดจาก" list: one flat, zone-grouped list of every
  // current row (each a {roleId-agnostic} anchor identified by zoneId+row_order), plus
  // a "start of this zone" anchor per zone (even an empty one) — mirrors pslNextRowChoices
  // from the old DOM-based system exactly in shape, just sourced from NODES/ZONES arrays.
  // deptFilter scopes the candidate rows to one dept's own nodes only — zones themselves are
  // shared BU-wide (the same "ในห้อง LAB"/"นอกห้อง LAB" bands apply to every dept), but a
  // zone's row_order sequence is compacted globally across ALL depts sharing it (see
  // renumberZone()), so without this filter a dept with fewer rows in a zone than another
  // would see "phantom" anchor entries — for rows that don't actually correspond to any row
  // of its own.
  // The label counts the step number exactly the same way render() does (same rowNodes-has-a-
  // 'process'-shape test, same running counter across every zone in seq order, never reset
  // per zone) so this dropdown always agrees with what's actually painted on the grid — it also
  // names the row's own box(es), since a bare number alone (the old step_label text) doesn't
  // say what's actually at that anchor.
  // excludeNodeId (used only when re-opening this list for the "ย้ายตำแหน่ง" dialog on an
  // EXISTING node) hides that node from occupancy checks below, so a box already sitting at
  // some row never blocks itself from being offered as its own move target.
  // Each row can ALSO surface one or more mode:'same' entries — "จับคู่กับ <box>" — one per
  // existing node in that row whose OWN role still has a free slot. This is what makes
  // step-pairs like BU102's "10A"/"10B" (two boxes stacked in one lane/cell) actually
  // reachable from the UI: before this, addNode()/moveNode() always computed a brand-new
  // row_order (a +0.5 offset immediately collapsed by renumberZone()) and hardcoded
  // slot:0, so there was structurally no way to land a second box on an already-occupied
  // (zone_id, role_id, row_order) triple — the exact combination process_nodes' own
  // `unique(bu, zone_id, role_id, row_order, slot)` constraint defines a step-pair by. A
  // pair requires the SAME role_id too (not just the same visual row), because two nodes at
  // the same row_order but different roles are just two ordinary boxes in the same "step"
  // across different lanes, not a pair sharing one lane — so occupancy here is checked per
  // (role_id, zone_id, row_order), and the option carries that node's own role_id so the
  // save handler can force the new/moved box into the exact same lane, regardless of
  // whatever the separate Role <select> happens to show.
  window.pslNextRowChoices = function(zoneIdFilter, deptFilter, excludeNodeId){
    var out = [];
    var stepCounter = firstStepOf(deptFilter) - 1;
    ZONES.slice().sort(function(a, b){ return a.seq - b.seq; }).forEach(function(z){
      var include = !zoneIdFilter || z.id === zoneIdFilter;
      if (include) out.push({ zone: z.id, rowOrder: -1, mode: 'after', label: 'ต้นโซนนี้ (ก่อนขั้นตอนแรก)' });
      var inZone = NODES.filter(function(n){ return n.zone_id === z.id && (!deptFilter || deptOfRole(n.role_id) === deptFilter); });
      var rows = []; inZone.forEach(function(n){ if (rows.indexOf(n.row_order) === -1) rows.push(n.row_order); });
      rows.sort(function(a, b){ return a - b; });
      rows.forEach(function(ro){
        var rowNodes = inZone.filter(function(n){ return n.row_order === ro; });
        var titles = rowNodes.map(function(n){ return n.title; }).join(' + ');
        var stepText;
        if (rowNodes.some(function(n){ return n.shape === 'process'; })) {
          stepCounter++;
          stepText = 'ขั้นที่ ' + stepCounter;
        } else {
          stepText = '(ไม่มีเลขขั้น)';
        }
        if (include) {
          // "วางถัดจาก" shows just the box name(s), no auto step-number prefix — per the user's
          // explicit ask ("เลือกชื่อกล่องไม่ต้องเอาขั้นตอนข้างหน้ามา"): the computed step counter
          // duplicated whatever a box's own title already said (e.g. seed titles like "คัดแม่พันธุ์"
          // that got renamed later through the UI to already start with "ขั้นที่ 10A —" themselves),
          // so showing both was redundant. stepText is still computed above for the "จับคู่กับ"
          // option below, which keeps its own step reference (in parens, not a leading prefix).
          out.push({ zone: z.id, rowOrder: ro, mode: 'after', label: titles });
          // "วางข้างๆ" — same row, a different lane: offered while at least one lane of this dept
          // is still empty in the row (the node being moved doesn't count as occupying it)
          var freeRoles = ROLES.filter(function(r){
            return (!deptFilter || r.dept === deptFilter) &&
              !rowNodes.some(function(x){ return x.role_id === r.id && x.id !== excludeNodeId; });
          }).map(function(r){ return r.id; });
          if (freeRoles.length) {
            out.push({ zone: z.id, rowOrder: ro, mode: 'beside', freeRoles: freeRoles,
              label: 'วางข้างๆ "' + titles + '" (ขั้นเดียวกัน คนละเลน)' });
          }
          rowNodes.forEach(function(n){
            if (n.id === excludeNodeId) return;
            var sameRoleOccupants = rowNodes.filter(function(x){ return x.role_id === n.role_id && x.id !== excludeNodeId; });
            if (sameRoleOccupants.length >= 2) return; // that lane's pair (slot 0+1) is already full
            out.push({ zone: z.id, rowOrder: ro, mode: 'same', roleId: n.role_id,
              label: 'จับคู่กับ "' + n.title + '" (' + stepText + ')' });
          });
        }
      });
    });
    return out;
  };

  /* ---------- editor login: Supabase Auth, per-user accounts (admin/editor roles),
     site-wide — replaces the old shared-password-decrypts-a-token vault entirely.
     window.pslIsEditor()/pslLogin()/pslLogout() are defined in supabase-client.js
     (which must load before this file); this IIFE only wires the login dialog's UI
     and keeps applyEditorState()/pslSyncEditToolbar() in sync with auth changes,
     including ones that happen asynchronously (a session finishing its check on
     page load, or an external logout) via window.pslOnAuthChange. */
  (function(){
    // being logged in IS being in edit mode now — there's no separate "แก้ไขผัง" toggle any
    // more, so the only thing left to do when auth state changes is re-render both grids (their
    // own render() derives canEdit from isEditor() directly and adds/removes every editor-only
    // control — lane/phase tools, kebab menus, +เพิ่มกล่อง/+เพิ่ม Section/+เพิ่มเส้นเชื่อม — as
    // part of the HTML they generate, so a plain DOM sweep can't handle those on its own)
    window.pslSyncEditToolbar = function(){
      if (window.pslProcessRender) window.pslProcessRender();
      if (window.pslOrg && window.pslOrg.syncToolbar) window.pslOrg.syncToolbar();
      if (window.pslCells) window.pslCells.sync();
    };

    function applyEditorState(on){
      document.body.classList.toggle('is-editor', on);
      document.querySelectorAll('[data-editor-only]').forEach(function(el){ el.hidden = !on; });
      // the header's login button / user menu (app-header.js) follows "signed in", not "may edit here"
      if (window.pslHeaderSync) window.pslHeaderSync();
      // logging out mid-edit shouldn't leave an inline editor (role/zone rename, edge label)
      // open and unusable behind now-hidden controls
      if (!on && window.pslCloseInlineEditor) window.pslCloseInlineEditor();
      window.pslSyncEditToolbar();
    }

    window.pslApplyEditorState = applyEditorState;

    applyEditorState(false); // safe default until the Supabase session check below resolves
    // auth state resolves asynchronously (unlike the old memory-only vault, which was
    // always synchronously correct) — re-sync on the initial check and on every future
    // login/logout, wherever they're triggered from (this also cascades into
    // org-chart.js's own toolbar, since pslSyncEditToolbar() calls pslOrg.syncToolbar())
    window.pslOnAuthChange = function(){ applyEditorState(window.pslIsEditor()); };
    // supabase-client.js's onAuthStateChange callback (which calls window.pslOnAuthChange)
    // can fire its very first ('INITIAL_SESSION') event in the gap BETWEEN <script> tags —
    // e.g. while the browser is still fetching/parsing THIS file — i.e. before the assignment
    // above has even run yet. When that happens the call is a silent no-op (supabase-client.js
    // just checks `if (window.pslOnAuthChange)`), role/session end up correctly resolved, but
    // the UI never gets told — e.g. an already-logged-in visitor's editor-only buttons
    // (gated by isEditor() read fresh at their own creation time, further down this same file)
    // show up correctly, while #auth-btn's label (which ONLY ever updates from inside
    // applyEditorState) stays stuck on "เข้าสู่ระบบ" forever, since that one-time event already
    // fired and won't fire again until the next real login/logout. window.pslAuthReady is a
    // Promise, not a plain callback, so it doesn't have this race — chaining onto it here
    // re-syncs once auth genuinely finishes resolving regardless of whether pslOnAuthChange
    // was ready in time for the original event (a harmless redundant call if it was).
    if (window.pslAuthReady) window.pslAuthReady.then(function(){ applyEditorState(window.pslIsEditor()); });

    // the login dialog and the user menu live in app-header.js (shared by every page with the header)
  })();

  function introLabel(btn, hidden){
    var what = btn.getAttribute('data-intro-label');
    return (hidden ? 'แสดงข้อมูลนำ' : 'ซ่อนข้อมูลนำ') + (what ? ' (' + what + ')' : '');
  }
  function toggleIntro(){
    var el = document.getElementById('intro-collapsible');
    var btn = document.getElementById('intro-toggle-btn');
    el.hidden = !el.hidden;
    btn.textContent = introLabel(btn, el.hidden);
  }
  // the intro is reference material, so every visit opens on the flow itself
  (function(){
    var el = document.getElementById('intro-collapsible');
    var btn = document.getElementById('intro-toggle-btn');
    if (!el || !btn) return;
    el.hidden = true;
    btn.textContent = introLabel(btn, true);
  })();


  // sub-tabs inside the process page ("Process กิ่งพันธุ์" vs "Oprins Mapping"), styled as small
  // underline tabs (see .mini-tab in style.css) rather than buttons — mutually exclusive panels,
  // matched by id convention #subtab-{name} / #tab-{name}-btn. Pages without this pair (no
  // #subtab-cutting) just no-op, so this is safe to load on BUs that don't have the sub-tabs yet.
  // Not persisted — like the intro toggle, every visit starts back on "cutting".
  // takes the clicked button itself (not a name string) — generic over any number of
  // mini-tab buttons in a row, each pointing at a panel via its own data-subtab (an optional
  // data-dept-focus, unused by the current 2-tab row, is still honored for a future BU that
  // wants a tab to also drive setFocus() the way an earlier iteration of this row did)
  function showProcessTab(btn){
    var name = btn.getAttribute('data-subtab');
    var panels = document.querySelectorAll('[id^="subtab-"]');
    if (!panels.length) return;
    panels.forEach(function(p){ p.hidden = (p.id !== 'subtab-' + name); });
    var row = btn.closest('.mini-tab-row');
    if (row) row.querySelectorAll('.mini-tab').forEach(function(b){
      b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
    });
    var dept = btn.getAttribute('data-dept-focus');
    if (dept && window.setFocus) window.setFocus(dept);
  }

  // --app-header-h (the sticky header's measured height) is kept up to date by app-header.js


    (function(){
      // connections now live in the CONNECTIONS array (fetched from process_connections,
      // mutated in memory, republished on save) — no more base-table-plus-diff merging
      window.pslAddConnection = function(from, to, label){
        if (!from || !to || from === to) return;
        if (window.pslConnectionExists && window.pslConnectionExists(from, to)) return;
        CONNECTIONS.push({ id: 'conn-x' + Date.now().toString(36), from_node_id: from, to_node_id: to, label: label || null, route: null, label_dx: null });
        markDirty();
        if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      };
      window.pslRemoveConnection = function(from, to){
        CONNECTIONS = CONNECTIONS.filter(function(c){ return !(c.from_node_id === from && c.to_node_id === to); });
        markDirty();
        if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      };
      window.pslConnectionExists = function(from, to){
        return CONNECTIONS.some(function(c){ return c.from_node_id === from && c.to_node_id === to; });
      };

      // a decision's box is the full lane width but its visible diamond (.diamond-inner) is
      // narrower — side-to-side routes must start/end at the diamond's own vertex, not the box edge
      function visRect(el){ var dm = el.classList.contains('shape-decision') && el.querySelector('.diamond-inner'); return (dm || el).getBoundingClientRect(); }
      function laneColOf(el){ var cell = el.closest('.lane-cell'); return cell ? cell.style.gridColumn : ''; }
      // กล่องอื่นทั้งหมดบนผัง (ยกเว้นต้นทาง/ปลายทาง) เป็นพิกัดใน grid — ใช้กันเส้นทะลุกล่อง
      function nodeRects(a, b){
        var grid = document.getElementById('flow-grid'), gr = grid.getBoundingClientRect(), out = [];
        Array.prototype.forEach.call(grid.querySelectorAll('[data-node-id]'), function(el){
          if (el === a || el === b) return;
          var r = visRect(el);
          if (r.width === 0 && r.height === 0) return;
          out.push({ left: r.left - gr.left, right: r.right - gr.left, top: r.top - gr.top, bottom: r.bottom - gr.top });
        });
        return out;
      }
      function hitsBox(x, yA, yB, a, b){
        var lo = Math.min(yA, yB) + 1, hi = Math.max(yA, yB) - 1;
        return nodeRects(a, b).some(function(r){ return x > r.left && x < r.right && r.bottom > lo && r.top < hi; });
      }
      function draw(){
        var grid = document.getElementById('flow-grid');
        var svg = document.getElementById('connector-overlay');
        if (!grid || !svg) return; // e.g. the load-error message replaced the grid's contents
        var gr = grid.getBoundingClientRect();
        svg.setAttribute('width', gr.width);
        svg.setAttribute('height', gr.height);
        svg.setAttribute('viewBox', '0 0 ' + gr.width + ' ' + gr.height);
        Array.prototype.slice.call(svg.querySelectorAll('.conn-path,.conn-hit,.conn-label')).forEach(function(el){ el.remove(); });
        CONNECTIONS.forEach(function(cRow){
          var c = { from: cRow.from_node_id, to: cRow.to_node_id, label: cRow.label, route: cRow.route, labelDx: cRow.label_dx };
          var a = document.getElementById(c.from), b = document.getElementById(c.to);
          if(!a || !b) return;
          var ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
          // a box hidden by the R&D/Production tab filter (display:none, possibly via a
          // display:none ancestor) collapses to a zero-size rect — skip its connector instead
          // of drawing a line collapsed to (0,0)
          if ((ar.width === 0 && ar.height === 0) || (br.width === 0 && br.height === 0)) return;
          // เส้นฉาก (orthogonal) ทุกเส้น — เดินตรงแล้วหักมุม 90° ไม่ใช้เส้นโค้ง bezier/quadratic
          var d, labelX, labelY, labelMid = false, labelSide = 0;
          // กติกา (ผู้ใช้กำหนด): ปลายทางอยู่ข้างล่าง → เส้นลงจากขอบล่างกล่อง; เส้นย้อนขึ้น/ปลายทางไม่ได้อยู่
          // ข้างล่าง (หรือเส้นดิ่งจะทะลุกล่องอื่น) → เดินเส้นด้านข้าง: ออกข้างกล่องต้นทาง → ดิ่งข้างกล่อง → เข้าข้างปลายทาง
          var sideRoute = c.route === 'left' || c.route === 'right';
          var isSameRow = ar.top < br.bottom && br.top < ar.bottom;
          if (!sideRoute && !isSameRow && br.top < ar.bottom) sideRoute = true;   // ปลายทางอยู่สูงกว่า = เส้นย้อน
          if (!sideRoute && isSameRow && !(br.left >= ar.right || br.right <= ar.left)) sideRoute = true;
          if (!sideRoute && isSameRow && (br.left >= ar.right || br.right <= ar.left)) {
            // กล่องอยู่แถวเดียวกันคนละเลน (วางข้างๆ กัน) — ต่อขอบข้างถึงขอบข้างแนวนอน
            var toRight = br.left >= ar.right, av = visRect(a), bv = visRect(b);
            var x1 = (toRight ? av.right : av.left) - gr.left, y1 = av.top + av.height/2 - gr.top;
            var x2 = (toRight ? bv.left : bv.right) - gr.left, y2 = bv.top + bv.height/2 - gr.top;
            var midX = (x1 + x2) / 2;
            d = Math.abs(y2 - y1) < 1 ? 'M ' + x1 + ' ' + y1 + ' H ' + x2 : 'M ' + x1 + ' ' + y1 + ' H ' + midX + ' V ' + y2 + ' H ' + x2;
            labelX = midX + (c.labelDx != null ? c.labelDx : 0); labelY = Math.min(y1, y2) - 6; labelMid = true;
          } else if (!sideRoute && a.classList.contains('shape-decision') && br.top >= ar.bottom && laneColOf(a) !== laneColOf(b)) {
            // ทางแยกจากกล่องตัดสินใจไปเลนอื่น — ออกจากมุมข้างของเพชร วิ่งแนวนอนแล้วลงเข้าขอบบนปลายทาง
            var toRight2 = (br.left + br.width/2) > (ar.left + ar.width/2);
            var av2 = visRect(a);
            var x1 = (toRight2 ? av2.right : av2.left) - gr.left, y1 = av2.top + av2.height/2 - gr.top;
            var x2 = br.left + br.width/2 - gr.left, y2 = br.top - gr.top;
            if (hitsBox(x2, y1, y2, a, b)) sideRoute = true;
            else {
              d = 'M ' + x1 + ' ' + y1 + ' H ' + x2 + ' V ' + y2;
              labelX = (x1 + x2) / 2 + (c.labelDx != null ? c.labelDx : 0); labelY = y1 - 6; labelMid = true;
            }
          } else if (!sideRoute) {
            var x1 = ar.left + ar.width/2 - gr.left, y1 = ar.bottom - gr.top;
            var x2 = br.left + br.width/2 - gr.left, y2 = br.top - gr.top;
            // จุดหักมุมอยู่ใกล้ต้นทาง (แตกกิ่งแบบต้นไม้ เช่น 10A/10B) — ไม่เกินครึ่งทางกันเลยปลายทาง
            var jogY = c.route === 'early' ? y1 + 24 : y1 + Math.min(24, Math.abs(y2 - y1) / 2);
            var straight = Math.abs(x2 - x1) < 1;
            // เส้นดิ่งที่จะทะลุกล่องอื่นระหว่างทาง (เช่นข้ามแถวในเลนเดียวกัน) → ย้ายไปเดินด้านข้างแทน
            if (straight ? hitsBox(x1, y1, y2, a, b) : (hitsBox(x1, y1, jogY, a, b) || hitsBox(x2, jogY, y2, a, b))) sideRoute = true;
            else if (straight) {
              d = 'M ' + x1 + ' ' + y1 + ' V ' + y2;
              labelX = x1 + 8; labelY = y1 + 13;
            } else {
              d = 'M ' + x1 + ' ' + y1 + ' V ' + jogY + ' H ' + x2 + ' V ' + y2;
              // ป้ายวางข้างช่วงดิ่งสุดท้าย ใต้มุมหัก (label_dx เดิมใช้เลื่อนแนวนอนได้ เช่น -34 = ไปซ้ายของเส้น)
              labelX = x2 + (c.labelDx != null ? c.labelDx : 6);
              labelY = jogY + 14;
            }
          }
          if (sideRoute) {
            // เส้นด้านข้าง (default ซ้าย; route 'right' = ขวา) — ดิ่งห่างจากขอบกล่องที่ยื่นออกมาที่สุดในช่วงนั้น 18px
            var side = c.route === 'right' ? 1 : -1;
            var av3 = visRect(a), bv3 = visRect(b);
            var y1 = av3.top + av3.height/2 - gr.top, y2 = bv3.top + bv3.height/2 - gr.top;
            var x1 = (side < 0 ? av3.left : av3.right) - gr.left, x2 = (side < 0 ? bv3.left : bv3.right) - gr.left;
            var edge = side < 0 ? Math.min(x1, x2) : Math.max(x1, x2);
            var lo = Math.min(y1, y2), hi = Math.max(y1, y2);
            var spanL = Math.min(av3.left, bv3.left) - gr.left, spanR = Math.max(av3.right, bv3.right) - gr.left;
            nodeRects(a, b).forEach(function(r){
              if (r.bottom <= lo || r.top >= hi || r.right <= spanL || r.left >= spanR) return;
              edge = side < 0 ? Math.min(edge, r.left) : Math.max(edge, r.right);
            });
            var vx = edge + side * 18;
            vx = Math.max(4, Math.min(gr.width - 4, vx));
            d = 'M ' + x1 + ' ' + y1 + ' H ' + vx + ' V ' + y2 + ' H ' + x2;
            labelX = vx + side * 6 + (c.labelDx != null ? c.labelDx : 0); labelY = (y1 + y2) / 2;
            labelSide = side;
          }
          var edgeKey = c.from + '|' + c.to;
          var label = c.label;
          var path = document.createElementNS('http://www.w3.org/2000/svg','path');
          path.setAttribute('d', d);
          path.setAttribute('class', 'conn-path');
          path.setAttribute('marker-end', 'url(#conn-arrow)');
          path.setAttribute('data-edge', edgeKey);
          path.setAttribute('data-label-x', labelX);
          path.setAttribute('data-label-y', labelY);
          svg.appendChild(path);
          // the visible line is ~1.3px — far too thin to click; a wide transparent twin on top
          // takes the clicks/hover in แก้ไข mode (CSS turns its pointer-events on only there)
          var hit = document.createElementNS('http://www.w3.org/2000/svg','path');
          hit.setAttribute('d', d);
          hit.setAttribute('class', 'conn-hit');
          hit.setAttribute('data-edge', edgeKey);
          var nameOf = function(id){ var n = nodeById(id); return n ? normTitle(n.title) || n.title : id; };
          var tip = document.createElementNS('http://www.w3.org/2000/svg','title');
          tip.textContent = 'คลิกเพื่อแก้ไข/ลบเส้นเชื่อม: ' + nameOf(c.from) + ' → ' + nameOf(c.to);
          hit.appendChild(tip);
          svg.appendChild(hit);
          if (label) {
            var text = document.createElementNS('http://www.w3.org/2000/svg','text');
            text.setAttribute('x', labelX);
            text.setAttribute('y', labelY);
            text.setAttribute('class', 'conn-label');
            text.setAttribute('data-edge', edgeKey);
            if (labelMid) text.setAttribute('text-anchor', 'middle');
            if (labelSide) text.setAttribute('text-anchor', labelSide < 0 ? 'end' : 'start');
            text.textContent = label;
            svg.appendChild(text);
          }
        });
      }
      window.addEventListener('load', draw);
      window.addEventListener('resize', function(){ requestAnimationFrame(draw); });
      if (document.readyState === 'complete') draw();
      setTimeout(draw, 300);
      window.pslRedrawConnectors = draw;
    })();

    function setFocus(dept){
      var grid = document.getElementById('flow-grid');
      if (!grid) return; // สรุปกระบวนการ page — no chart to filter
      // Main Process and Cycle 1–3 are equal peer processes (PROCESS_DEPTS) — data-focus is
      // always set to exactly one of them, never removed
      grid.setAttribute('data-focus', dept);
      try{ localStorage.setItem(skey('focus'), dept); }catch(e){}
      // this note used to explain what each dept's colored header band meant — that band is
      // gone now (per user request, no more color bar above the Role row), so it only ever
      // needs to explain the still-true step-pair/scroll/placeholder-doc-code points now
      var noteEl = document.getElementById('dept-color-note');
      if (noteEl) {
        var dmeta = deptMeta(dept);
        var pairNote = 'ขั้นที่ 10 วางกล่อง A (คัดแม่พันธุ์) และ B (เร่งราก) คู่กันในเลนเดียว เพราะเป็นผลผลิตชุดเดียวกันที่แบ่งสัดส่วนกัน';
        var tail = ' — ผังกว้างกว่าจอ เลื่อนดูด้านข้างได้ — รหัสเอกสารอ้างอิงในแต่ละกล่อง Process เป็นตัวอย่างที่สมมติขึ้นเพื่อแสดงรูปแบบ ยังไม่ใช่เลขที่เอกสารจริงของบริษัท';
        var hardeningNote = dmeta && /^c\d$/.test(dept)
          ? dmeta.short + ' คือรอบวนลูปแม่พันธุ์: 10A ของรอบก่อนกลายเป็น Stage 5 จึงเริ่มทำงานที่ขั้นที่ 6 (Sub-culture #2) — ' : '';
        noteEl.textContent = hardeningNote + pairNote + tail;
      }
      // render() itself is dept-aware (reads this same data-focus attribute) and rebuilds the
      // whole grid — including hiding the other department's roles/nodes and collapsing their
      // column tracks — so switching tabs is just one call, not a separate column-collapse step
      if (window.pslProcessRender) window.pslProcessRender();
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){ if (window.pslRedrawConnectors) window.pslRedrawConnectors(); });
      });
    }

    function setPhase(phase){
      var grid = document.getElementById('flow-grid');
      var phaseSel = document.getElementById('phase-focus-select');
      if (phaseSel) {
        if (!Array.prototype.some.call(phaseSel.options, function(o){ return o.value === phase; })) phase = 'all';
        phaseSel.value = phase;
      }
      if (phase === 'all') { grid.removeAttribute('data-phase-focus'); }
      else { grid.setAttribute('data-phase-focus', phase); }
      // dimming is per-element so a BU can declare any number of zones
      grid.querySelectorAll('[data-phase], .phase-head[data-zone]').forEach(function(el){
        var zone = el.getAttribute('data-phase') || el.getAttribute('data-zone');
        el.classList.toggle('is-zone-dim', phase !== 'all' && zone !== phase);
      });
      document.querySelectorAll('.focus-tabs[data-group="phase"] .focus-tab').forEach(function(b){
        b.classList.toggle('active', b.dataset.phaseFocus === phase);
      });
      try{ localStorage.setItem(skey('phase'), phase); }catch(e){}
    }

    // the zones this page actually declares — shared with the add-box dialog's zone picker
    window.pslZoneList = function(){
      var grid = document.getElementById('flow-grid');
      var zones = [];
      if (!grid) return zones;
      grid.querySelectorAll('.phase-head[data-zone]').forEach(function(h){
        zones.push({
          id: h.getAttribute('data-zone'),
          name: h.getAttribute('data-zone-label') || (h.querySelector('.phase-head-title') || h).textContent.trim()
        });
      });
      return zones;
    };

    // Section names are user-editable text now, so they need escaping wherever they land in markup
    function escZoneName(s){
      return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }

    // build the area filter from the zones this page actually declares — re-run whenever a
    // Section is added or renamed at runtime, not just once at load
    function buildPhaseTabs(){
      var bar = document.querySelector('.focus-tabs[data-group="phase"]');
      var grid = document.getElementById('flow-grid');
      if (!bar || !grid) return;
      var zones = window.pslZoneList();
      if (!zones.length) { bar.hidden = true; return; }
      bar.hidden = false;
      // a BU still on its static placeholder grid (no hasProcessDb) keeps the original pill-tab row;
      // BUs with process data have no area filter any more
      if (!FLOW.hasProcessDb) {
        var th = '<span class="focus-tab-group-label">พื้นที่</span>' +
                 '<button type="button" class="focus-tab active" data-phase-focus="all" onclick="setPhase(\'all\')">ทั้งหมด</button>';
        zones.forEach(function(z){
          var head = grid.querySelector('.phase-head[data-zone="' + z.id + '"]');
          var colour = (head.getAttribute('style') || '').match(/--zone:\s*([^;]+)/);
          th += '<button type="button" class="focus-tab tab-zone" data-phase-focus="' + z.id + '"' +
                (colour ? ' style="--zone:' + colour[1] + '"' : '') +
                ' onclick="setPhase(\'' + z.id + '\')">' + escZoneName(z.name) + '</button>';
        });
        bar.innerHTML = th;
        var sp = 'all';
        try{ sp = localStorage.getItem(skey('phase')) || 'all'; }catch(e){}
        setPhase(sp);
        return;
      }
      // the "เลือกพื้นที่" dropdown was removed (user, 2026-10-16) — every area always shows at full
      // colour; 'all' also clears a filter remembered in localStorage from before
      bar.innerHTML = '';
      bar.hidden = true;
      setPhase('all');
    }
    window.pslRebuildPhaseTabs = buildPhaseTabs;
    buildPhaseTabs();

    (function(){
      // "Main Process" (dept 'main' — the primary, independently editable process for the whole
      // BU) is the default view, the first tab in #process-flow-tabs
      // — R&D/Production (their own dept-specific sub-processes) are picked from the same dropdown
      var savedDept = 'main';
      try{
        var v = localStorage.getItem(skey('focus'));
        // any chart key (user charts load later); old 'rd'/'prod'/'all' values fall back to Main
        if (v && /^[a-z0-9_-]{1,40}$/.test(v) && ['rd', 'prod', 'all'].indexOf(v) === -1) savedDept = v;
      }catch(e){}
      setFocus(savedDept);
    })();

  // Menus that live inside the BU page (2026-11-11): Planning and Management Report are no longer separate pages/links.
  // A menu = a hash token (#org #process #cells #plan #load #master #staff #dashboard #tasks #chemicals + the Report detail pages);
  // several tokens share one container (#planning-view / #mgmt-view) and are drawn by that engine's show(token).
  // The hash is kept in sync (replaceState) so a reload / shared link stays on the same menu instead of jumping back to the first one.
  var VIEW_HOST = { plan:'planning', load:'planning', master:'planning', staff:'planning',
    dashboard:'mgmt', tasks:'mgmt', chemicals:'mgmt', lots:'mgmt', survival:'mgmt', delivery:'mgmt', schedule:'mgmt', kpi:'mgmt' };
  var VIEW_NAV = { lots:'dashboard', survival:'dashboard', delivery:'dashboard', schedule:'dashboard', kpi:'dashboard' };
  // เมนู Report ซ่อนไว้ก่อน (ผู้ใช้สั่ง 2026-11-11) — ปุ่มถูกคอมเมนต์ออกจาก index.html และ token เหล่านี้เปิดไม่ได้ (ลิงก์ #dashboard ฯลฯ ตกกลับไปเมนูแรก)
  var PSL_HIDDEN_VIEWS = { dashboard:1, tasks:1, chemicals:1, lots:1, survival:1, delivery:1, schedule:1, kpi:1 };
  function viewExists(v){ return !!v && !PSL_HIDDEN_VIEWS[v] && !!document.getElementById((VIEW_HOST[v] || v) + '-view'); }
  function showView(view, fromNav, fromHash){
    if (!viewExists(view)) return;
    var host = VIEW_HOST[view] || view, navKey = VIEW_NAV[view] || view;
    document.querySelectorAll('[id$="-view"]').forEach(function(el){
      el.hidden = (el.id !== host + '-view');
    });
    var btn = document.getElementById('report-nav-btn'); // older pages without the sidebar still have this
    if (btn) btn.hidden = (host !== 'process');
    var navBtn = null;
    document.querySelectorAll('.app-nav-item[data-view]').forEach(function(el){
      var on = el.getAttribute('data-view') === navKey;
      el.classList.toggle('is-active', on);
      if (on) navBtn = el;
    });
    // BU without the engine (BU101/103/104): the container holds an empty-state card — name it after the menu
    var pend = document.querySelector('#' + host + '-view [data-pending-title]');
    if (pend && navBtn) pend.textContent = navBtn.textContent.replace(/\s+/g, ' ').trim();
    if (host === 'planning'){
      if (window.pslPlanning) window.pslPlanning.show(view);
      else if (window.pslLoadPlanning) window.pslLoadPlanning(function(){ if (window.pslPlanning) window.pslPlanning.show(view); }); // BU102: โหลด Planning engine ตอนเปิดเมนูครั้งแรก
    }
    if (host === 'mgmt' && window.pslMgmt) window.pslMgmt.show(view, !!fromNav);
    if (!fromHash){ try { history.replaceState(null, '', '#' + view); } catch (e) {} }
    window.scrollTo(0,0);
    if (window.pslCloseMobileMenu) window.pslCloseMobileMenu();
    // a view that starts hidden renders its connector lines (if any) against zero-size,
    // [hidden]-collapsed boxes — redraw once it's actually visible so they're right immediately,
    // not just after something else (like toggling edit mode) happens to redraw them later
    if (view === 'org' && window.pslOrg && window.pslOrg.redraw) requestAnimationFrame(window.pslOrg.redraw);
    if (view === 'process' && window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
  }
  // reload / link opened with #token → open that menu (called by the last <script> of index.html, after Planning/Report engines are loaded)
  window.pslRestoreView = function(){
    var h = (location.hash || '').replace(/^#/, '');
    if (h && viewExists(h)) showView(h, false, true);
  };
  window.addEventListener('hashchange', function(){
    var h = (location.hash || '').replace(/^#/, '');
    if (viewExists(h)) showView(h, false, true);
  });

  // small-screen "hamburger" toggle for the sidebar menu — the sidebar itself becomes a
  // dropdown panel at that width (see the max-width:760px rules in style.css)
  (function(){
    var btn = document.getElementById('app-hamburger-btn');
    var sidebar = document.getElementById('app-sidebar-nav');
    if (!btn || !sidebar) return;
    function close(){
      sidebar.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    }
    window.pslCloseMobileMenu = close;
    btn.addEventListener('click', function(evt){
      evt.stopPropagation();
      var open = sidebar.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function(evt){
      if (!sidebar.classList.contains('is-open')) return;
      if (sidebar.contains(evt.target) || btn.contains(evt.target)) return;
      close();
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape') close();
    });
  })();

  function boxDetailDeptClass(dept){
    if (dept === 'R&D') return 'dept-rd-tag';
    if (dept === 'Production') return 'dept-prod-tag';
    if (dept === 'Main Process' || /^Cycle \d/.test(dept)) return 'dept-main-tag';
    return 'dept-both-tag';
  }
  function fmtNum(n){ return n.toLocaleString('en-US'); }
  function fmtPlanNum(n){ return (+n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function planRowsHtml(rows){
    return '<dl class="box-detail-plan">' + rows.filter(function(r){ return r[1] != null && r[1] !== ''; }).map(function(r){
      return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>';
    }).join('') + '</dl>';
  }
  // one Excel row of 16-ตอนC0…C3, values exactly as the sheet has them (see process-plan.js)
  function planDetailHtml(p){
    var num = function(v, unit){ return v == null ? null : fmtPlanNum(v) + (unit ? ' ' + esc(unit) : ''); };
    return planRowsHtml([
      ['จำนวนภาชนะ', num(p.containers, p.container || 'ขวด')],
      ['จำนวน batch', num(p.batch)],
      ['จำนวนต่อ' + esc(p.container || 'ขวด'), num(p.perContainer)],
      ['จำนวนเนื้อเยื่อ/กล้า', num(p.qty, p.qtyUnit)],
      ['สัดส่วนที่แบ่งมา', p.share != null ? fmtPlanNum(p.share * 100) + '%' : null],
      ['ผลผลิตหลังเร่งราก', num(p.yieldQty, p.yieldUnit)],
      ['เปลี่ยนขวด', p.changeBottle ? esc(p.changeBottle) : null],
      ['เปลี่ยนสูตรอาหาร', p.changeFormula ? esc(p.changeFormula) : null],
      ['อุปกรณ์/พื้นที่', p.equipment ? esc(p.equipment) : null],
      ['Station number', num(p.station)],
      ['จำนวนคน', p.people != null ? (typeof p.people === 'number' ? fmtPlanNum(p.people) : esc(p.people)) : null],
      ['จำนวนชั่วโมง', p.hours != null ? (typeof p.hours === 'number' ? fmtPlanNum(p.hours) : esc(p.hours)) : null],
      ['หมายเหตุ (Excel)', p.note ? esc(p.note) : null]
    ]);
  }
  function planSummaryHtml(sm){
    return planRowsHtml([
      ['Input', fmtPlanNum(sm.inputBatch) + ' Batch · ' + fmtPlanNum(sm.inputQty) + ' Explant'],
      ['Output — Stock', fmtPlanNum(sm.stockQty) + ' Explant (' + fmtPlanNum(sm.stockShare * 100) + '%)'],
      ['Output — Production', fmtPlanNum(sm.productionQty) + ' Explant'],
      ['ระยะเวลา', fmtPlanNum(sm.days) + ' วัน · ' + fmtPlanNum(sm.months) + ' เดือน · ' + fmtPlanNum(sm.years) + ' ปี']
    ]);
  }

  // rich documentation for a node is detail_overrides (if the editor has customized it)
  // else STAGE_DETAILS[id] (the static reference file, untouched — built-in nodes only)
  // else null (a custom node nobody has added detail to yet)
  // A box of Main Process or a Cycle usually has no STAGE_DETAILS entry of its own under its
  // live id (cycle boxes are node-c1-*, UI-added boxes node-custom-*), so its reference detail
  // is borrowed from the matching original box: first by the step number counted exactly like
  // render() does (step 10's pair split by slot: 0 → 10A, 1 → 10B), then by normalized title
  // (strip a "ขั้นที่ N —" prefix and a "[สาย R&D]"-style suffix). Step 15 has no web
  // reference any more: the Excel plan (Process_LAB_R6) replaced "ถุง 7 นิ้ว ออกกลางแจ้ง" with
  // "ถุงดำ 5 นิ้ว" and dropped step 16, so borrowing the old entry would describe the wrong step.
  var MAIN_STEP_SOURCE = { 1:'node-stage1', 2:'node-stage2', 3:'node-stage3', 4:'node-stage4', 5:'node-stage5',
    6:'node-stage6', 7:'node-stage7', 8:'node-stage8', 9:'node-stage9', 11:'node-hard-rd-11', 12:'node-hard-rd-12',
    13:'node-hard-rd-13', 14:'node-stage14' };
  // notes on these source entries talk about the old R&D→Production handoff/merge only
  var SOURCE_NOTE_DROP = { 'node-hard-rd-13':1, 'node-stage14':1 };
  function isFlowDept(d){ return !!deptMeta(d); }
  function normTitle(t){
    return String(t || '').replace(/^\s*ขั้นที่\s*[0-9A-Za-z]+\s*[—–-]\s*/, '')
      .replace(/\s*\[(สาย )?(R&D|Production)\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // the step number render() paints for this box's row (null for a decision/terminator-only row)
  function stepOfNode(node){
    var dept = deptOfRole(node.role_id);
    var zones = ZONES.slice().sort(function(a, b){ return a.seq - b.seq; });
    var counter = firstStepOf(dept) - 1, found = null, done = false;
    zones.forEach(function(z){
      if (done) return;
      var inZone = NODES.filter(function(n){ return n.zone_id === z.id && deptOfRole(n.role_id) === dept; });
      var rows = [];
      inZone.forEach(function(n){ if (rows.indexOf(n.row_order) === -1) rows.push(n.row_order); });
      rows.sort(function(a, b){ return a - b; });
      rows.forEach(function(ro){
        if (done) return;
        var rowNodes = inZone.filter(function(n){ return n.row_order === ro; });
        var isStep = rowNodes.some(function(n){ return n.shape === 'process'; });
        if (isStep) counter++;
        if (z.id === node.zone_id && ro === node.row_order) { found = isStep ? counter : null; done = true; }
      });
    });
    return found;
  }
  // "6", "10A", "10B", "15" … — the key the Excel plan (PSL_PROCESS_PLAN) uses per step
  function stepKeyOf(node){
    if (node.shape !== 'process') return null;
    var st = stepOfNode(node);
    if (st == null) return null;
    if (st === 10) return node.slot === 1 ? '10B' : '10A';
    return String(st);
  }
  function mainSourceId(node){
    var key = stepKeyOf(node);
    if (key === '10A') return 'node-main-10a';
    if (key === '10B') return 'node-rd-10b';
    if (key && MAIN_STEP_SOURCE[key]) return MAIN_STEP_SOURCE[key];
    if (key === '15') return null;
    var t = normTitle(node.title);
    if (!t) return null;
    var pool = NODES.filter(function(n){ return n.id !== node.id && !isFlowDept(deptOfRole(n.role_id)) && STAGE_DETAILS[n.id]; });
    var hit = pool.filter(function(n){ return normTitle(n.title) === t; })[0];
    if (hit) return hit.id;
    var ids = Object.keys(STAGE_DETAILS).filter(function(id){ return id.indexOf('node-main-') !== 0; });
    return ids.filter(function(id){ return normTitle(STAGE_DETAILS[id].title) === t; })[0] || null;
  }
  // Main Process's numbered steps as the org chart's "Stage ที่เกี่ยวข้อง" picklist — live from
  // NODES (so it follows edits to Main), labelled with the step render() paints. null until
  // the process data has loaded (org-chart.js then falls back / waits).
  window.pslMainStages = function(){
    if (!FLOW.hasProcessDb || !processDataLoaded) return null;
    var keyNum = function(k){ return parseInt(k, 10) + (/B$/.test(k) ? 0.2 : /A$/.test(k) ? 0.1 : 0); };
    return NODES.filter(function(n){ return deptOfRole(n.role_id) === 'main'; }).map(function(n){
      var k = stepKeyOf(n);
      return k ? { id: n.id, step: k, title: 'ขั้นที่ ' + k + ' — ' + normTitle(n.title), dept: 'Main Process', lane: (roleById(n.role_id) || {}).name || '' } : null;
    }).filter(Boolean).sort(function(a, b){ return keyNum(a.step) - keyNum(b.step); });
  };
  // Report ▸ "ภาพรวมทั้งกระบวนการ" — built from the live Main Process chart (step numbers, box
  // names, which lane runs each step) + its Excel plan (days/containers/output, the same numbers
  // "ดูรายละเอียด" shows), so the overview can never drift from the chart again. Re-rendered on
  // every render(), so edits to Main show up here too.
  var KPI_SURVIVAL = [0.95, 0.99, 0.85, 0.90, 0.95]; // Contamination, True-to-type, Rooting, Acclimatization, Hardening
  function renderReportOverview(){
    var tiles = document.getElementById('overview-stat-tiles');
    if (!tiles || !FLOW.hasProcessDb || !processDataLoaded) return;
    var P = window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main;
    var plan = (P && planReady()) ? P.steps : {};
    var fmt = function(v, dp){ return Number(v).toLocaleString('en-US', { maximumFractionDigits: dp == null ? 2 : dp }); };
    var keyNum = function(k){ return parseInt(k, 10) + (/B$/.test(k) ? 0.2 : /A$/.test(k) ? 0.1 : 0); };
    var roles = ROLES.filter(function(r){ return r.dept === 'main'; }).sort(function(a, b){ return a.seq - b.seq; });
    var roleIdx = {}; roles.forEach(function(r, i){ roleIdx[r.id] = i; });
    var byKey = {};
    NODES.forEach(function(n){
      if (deptOfRole(n.role_id) !== 'main' || n.shape !== 'process') return;
      var k = stepKeyOf(n); if (!k) return;
      (byKey[k] = byKey[k] || { key: k, nodes: [] }).nodes.push(n);
    });
    var steps = Object.keys(byKey).sort(function(a, b){ return keyNum(a) - keyNum(b); }).map(function(k){
      var e = byKey[k];
      e.nodes.sort(function(a, b){ return (roleIdx[a.role_id] || 0) - (roleIdx[b.role_id] || 0); });
      var lanes = [];
      e.nodes.forEach(function(n){ var i = roleIdx[n.role_id]; if (i != null && lanes.indexOf(i) === -1) lanes.push(i); });
      lanes.sort();
      var t = normTitle(e.nodes[0].title);
      roles.forEach(function(r){ t = t.replace(new RegExp('^' + r.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*'), ''); });
      var pl = plan[k] || null;
      var days = pl && pl.days != null ? pl.days : null;
      if (days == null) { var m = /(\d+)\s*วัน/.exec(e.nodes[0].meta_text || ''); if (m) days = +m[1]; }
      return { key: k, num: parseInt(k, 10), title: t, lanes: lanes, plan: pl, days: days, loop: /A$/.test(k) };
    });
    if (!steps.length) return;
    // cumulative days along the main path (10A loops back to step 6, so it adds no time)
    var cum = 0;
    steps.forEach(function(s){ if (!s.loop && s.days != null) cum += s.days; s.cum = s.loop ? null : cum; });
    var totalDays = cum;
    var laneName = function(s){ return s.lanes.map(function(i){ return roles[i].name; }).join(' + ') || '—'; };
    var laneCls = function(s){ return s.lanes.length > 1 ? 'both' : (s.lanes[0] === 1 ? 'prod' : 'rd'); };
    var nums = []; steps.forEach(function(s){ if (nums.indexOf(s.num) === -1) nums.push(s.num); });
    // which steps each lane runs, e.g. "R&D ขั้นที่ 1–13 · Production ขั้นที่ 6–16"
    var laneRanges = roles.map(function(r, i){
      var ns = steps.filter(function(s){ return s.lanes.indexOf(i) !== -1; }).map(function(s){ return s.num; });
      if (!ns.length) return null;
      var lo = Math.min.apply(null, ns), hi = Math.max.apply(null, ns);
      return esc(r.name) + ' ขั้นที่ ' + lo + (hi > lo ? '–' + hi : '');
    }).filter(Boolean).join(' · ');
    var p1 = plan['1'], p9 = plan['9'], p10b = plan['10B'];
    var surv = KPI_SURVIVAL.reduce(function(a, b){ return a * b; }, 1);
    var tile = function(label, value, unit, sub){
      return '<div class="stat-tile"><span class="stat-label">' + label + '</span>' +
        '<span class="stat-value">' + value + ' <span class="stat-unit">' + unit + '</span></span>' +
        (sub ? '<span class="stat-sub">' + sub + '</span>' : '') + '</div>';
    };
    var lastNum = nums[nums.length - 1];
    var html = tile('ระยะเวลารวมทั้งกระบวนการ', fmt(totalDays, 0), 'วัน', '≈ ' + fmt(totalDays / 30, 1) + ' เดือน จากขั้นที่ 1 ถึงขั้นที่ ' + lastNum) +
      tile('จำนวนขั้นตอนหลัก', nums.length, 'Stage', laneRanges);
    if (p1 && p9 && p1.containers) html += tile('อัตราขยายพันธุ์ (ขั้นที่ 1→9)', '×' + fmt(p9.containers / p1.containers, 1), 'เท่า',
      fmt(p1.containers, 0) + ' → ' + fmt(p9.containers, 0) + ' ขวด ก่อนแบ่งไปขั้นที่ 10A/10B');
    if (p10b) {
      html += tile('ผลผลิตกล้าไผ่ต่อรอบ', fmt(p10b.qty, 0), 'กล้า', 'ณ ขั้นที่ 10B' + (p10b.share != null ? ' (แบ่ง ' + fmt(p10b.share * 100, 0) + '% จากขั้นที่ 9)' : '') + ' — ก่อนคิด KPI');
      html += tile('ผลผลิตขั้นต่ำตาม KPI (ทั้งกระบวนการ)', fmt(Math.round(p10b.qty * surv), 0), 'กล้า',
        fmt(p10b.qty, 0) + ' × ' + fmt(surv * 100, 1) + '% — คูณสะสมจาก Contamination, True-to-type, Rooting, Acclimatization, Hardening (ดูตาราง KPI ด้านล่าง)');
    }
    tiles.innerHTML = html;
    var kpiTotal = document.getElementById('overview-kpi-total');
    if (kpiTotal && p10b) kpiTotal.innerHTML = '<td></td><td colspan="3"><b>ผลผลิตขั้นต่ำที่ควรได้รับทั้งกระบวนการ</b> = ' + fmt(p10b.qty, 0) +
      ' กล้า (ขั้นที่ 10B) × ' + fmt(surv * 100, 2) + '% (ผลคูณของ 5 อัตรารอด ไม่รวม Multiplication Rate)</td><td class="mono"><b>≈ ' + fmt(Math.round(p10b.qty * surv), 0) + ' กล้า</b></td>';

    // legend — one entry per lane combination actually present
    var seen = {};
    steps.forEach(function(s){ seen[laneCls(s)] = seen[laneCls(s)] || laneName(s); });
    var legend = ['rd', 'both', 'prod'].filter(function(c){ return seen[c]; }).map(function(c){
      return '<span class="legend-swatch sw-' + c + '"></span>' + esc(seen[c]) + (c === 'both' ? ' (คู่ขนาน)' : '');
    }).join(' ');
    document.querySelectorAll('#reportdim-overview .overview-legend').forEach(function(el){ el.innerHTML = legend; });
    var pattern = function(id){
      return '<defs><pattern id="' + id + '" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
        '<rect width="4" height="8" class="bar-rd"/><rect x="4" width="4" height="8" class="bar-prod"/></pattern></defs>';
    };
    var fillAttr = function(s, id){ return laneCls(s) === 'both' ? ' fill="url(#' + id + ')"' : ' class="bar-' + laneCls(s) + '"'; };

    // timeline — each step's width proportional to its days
    var timed = steps.filter(function(s){ return !s.loop && s.days > 0; });
    var dHost = document.getElementById('overview-duration-chart');
    if (dHost && timed.length) {
      var W = 860, x0 = 16, gap = 2, span = W - 2 * x0 - gap * (timed.length - 1);
      var sc = span / totalDays, x = x0, svg = '', narrow = [], runs = [];
      timed.forEach(function(s){
        var w = s.days * sc;
        svg += '<rect x="' + x.toFixed(1) + '" y="66" width="' + Math.max(w, 0.4).toFixed(1) + '" height="56"' + fillAttr(s, 'ov-both-d') + '><title>ขั้นที่ ' + s.key + ' — ' + esc(s.title) + ' (' + esc(laneName(s)) + '): ' + s.days + ' วัน — สะสม ' + s.cum + ' วัน</title></rect>';
        if (w >= 22) {
          svg += '<text x="' + (x + w / 2).toFixed(1) + '" y="98.0" text-anchor="middle" class="chart-val-inverse">' + s.days + '</text>' +
            '<text x="' + (x + w / 2).toFixed(1) + '" y="138.0" text-anchor="middle" class="chart-xlabel">' + s.key + '</text>';
          if (narrow.length) { runs.push(narrow); narrow = []; }
        } else narrow.push({ s: s, mid: x + w / 2 });
        x += w + gap;
      });
      if (narrow.length) runs.push(narrow);
      runs.forEach(function(r){
        var mid = (r[0].mid + r[r.length - 1].mid) / 2;
        var lbl = 'ขั้นที่ ' + r[0].s.key + (r.length > 1 ? '–' + r[r.length - 1].s.key : '') + ' · ' + r.map(function(o){ return o.s.days; }).join('+') + ' วัน';
        svg += '<line x1="' + mid.toFixed(1) + '" y1="64" x2="' + mid.toFixed(1) + '" y2="50" class="chart-leader"/>' +
          '<text x="' + mid.toFixed(1) + '" y="44.0" text-anchor="middle" class="chart-val">' + lbl + '</text>';
      });
      svg += '<line x1="' + x0 + '" y1="154" x2="' + (W - x0) + '" y2="154" class="chart-axis"/>';
      for (var t = 0; t <= totalDays; t += 100) {
        var tx = x0 + t * sc;
        svg += '<line x1="' + tx.toFixed(1) + '" y1="150" x2="' + tx.toFixed(1) + '" y2="158" class="chart-axis"/>' +
          '<text x="' + tx.toFixed(1) + '" y="170.0" text-anchor="middle" class="chart-tick">' + t + ' วัน</text>';
      }
      dHost.innerHTML = '<svg viewBox="0 0 860 180" role="img" aria-label="แถบเวลาแสดงระยะเวลาของแต่ละขั้นตอนตามสัดส่วน รวม ' + totalDays + ' วัน" class="duration-chart timeline-chart">' + pattern('ov-both-d') + svg + '</svg>';
    }

    // output per step (log scale)
    var yielded = steps.filter(function(s){ return !s.loop && s.plan && s.plan.qty > 0; });
    var yHost = document.getElementById('overview-yield-chart');
    if (yHost && yielded.length) {
      var qs = yielded.map(function(s){ return s.plan.qty; });
      var lo = Math.pow(10, Math.floor(Math.log10(Math.min.apply(null, qs))));
      var hi = Math.pow(10, Math.ceil(Math.log10(Math.max.apply(null, qs))));
      var L = 56, R = 844, T = 16, B = 286, ySc = function(v){ return B - (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) * (B - T); };
      var ysvg = '';
      for (var g = lo; g <= hi; g *= 10) ysvg += '<line x1="' + L + '" y1="' + ySc(g).toFixed(1) + '" x2="' + R + '" y2="' + ySc(g).toFixed(1) + '" class="chart-grid"/>' +
        '<text x="' + (L - 8) + '" y="' + (ySc(g) + 4).toFixed(1) + '" text-anchor="end" class="chart-tick">' + fmt(g, 0) + '</text>';
      var slot = (R - L) / yielded.length, bw = Math.min(24, slot - 8);
      yielded.forEach(function(s, i){
        var cx = L + slot * (i + 0.5), top = ySc(s.plan.qty), x1 = cx - bw / 2, x2 = cx + bw / 2, r = 4;
        var unit = s.plan.qtyUnit || 'กล้า';
        ysvg += '<path d="M ' + (x1 + r).toFixed(1) + ' ' + top.toFixed(1) + ' H ' + (x2 - r).toFixed(1) + ' Q ' + x2.toFixed(1) + ' ' + top.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + (top + r).toFixed(1) +
          ' V ' + B + ' H ' + x1.toFixed(1) + ' V ' + (top + r).toFixed(1) + ' Q ' + x1.toFixed(1) + ' ' + top.toFixed(1) + ' ' + (x1 + r).toFixed(1) + ' ' + top.toFixed(1) + ' Z"' + fillAttr(s, 'ov-both-y') + '>' +
          '<title>ขั้นที่ ' + s.key + ' — ' + esc(s.title) + ' (' + esc(laneName(s)) + '): ' + fmt(s.plan.qty, 0) + ' ' + esc(unit) + (s.days != null ? ' — ใช้เวลา ' + s.days + ' วัน (สะสม ' + s.cum + ' วัน)' : '') + '</title></path>' +
          '<text x="' + cx.toFixed(1) + '" y="' + (top - 6).toFixed(1) + '" text-anchor="middle" class="chart-val">' + fmt(s.plan.qty, 0) + '</text>' +
          '<text x="' + cx.toFixed(1) + '" y="302.0" text-anchor="middle" class="chart-xlabel">' + s.key + '</text>';
      });
      ysvg += '<line x1="' + L + '" y1="' + B + '" x2="' + R + '" y2="' + B + '" class="chart-axis"/>';
      yHost.innerHTML = '<svg viewBox="0 0 860 320" role="img" aria-label="กราฟแท่งแสดงจำนวนผลผลิตของแต่ละขั้นตอนบนสเกลลอการิทึม" class="duration-chart yield-chart">' + pattern('ov-both-y') + ysvg + '</svg>';
    }

    // per-step table
    var tbody = document.getElementById('overview-step-table');
    if (tbody) tbody.innerHTML = steps.map(function(s){
      var pl = s.plan, cont = '—', out = '—';
      if (pl) {
        if (pl.containers > 0) cont = fmt(pl.containers) + ' ' + esc(pl.container || 'ขวด');
        if (pl.qty > 0) out = fmt(pl.qty, 0) + ' ' + esc(pl.qtyUnit || 'กล้า');
        if (pl.share != null) out += ' (แบ่ง ' + fmt(pl.share * 100, 0) + '%)';
        if (s.loop && pl.note) out += ' — ' + esc(pl.note);
      }
      return '<tr><td class="mono">' + s.key + '</td><td>' + esc(s.title) + '</td><td>' + esc(laneName(s)) + '</td>' +
        '<td class="mono">' + (s.loop ? '—' : (s.days != null ? s.days : '—')) + '</td><td class="mono">' + (s.cum != null && s.days != null ? s.cum : '—') + '</td>' +
        '<td class="mono">' + cont + '</td><td>' + out + '</td></tr>';
    }).join('');
  }
  window.pslRenderReportOverview = renderReportOverview;
  // The Excel plan only describes the restructured flow (Main 15 steps + Cycle 1–3), which the
  // 0005 SQL seed lays down — until it has run (no Cycle roles in the data yet) Main still has
  // its old 16 steps, so the plan stays out rather than pinning ถุง 5 นิ้ว data on the 7-inch box.
  // Also ready when Main's step 14 is the new 3-inch bag step — the Cycle roles may be gone from
  // the data (flows renamed/removed), which must not hide the plan and its charts. (The old
  // 16-step Main had 7-inch bags there; step 16 itself has no plan row either way.)
  function planReady(){
    if (ROLES.some(function(r){ return r.dept === 'c1'; })) return true;
    return NODES.some(function(n){
      return deptOfRole(n.role_id) === 'main' && n.shape === 'process' && stepKeyOf(n) === '14' && /3\s*นิ้ว/.test(n.title || '');
    });
  }
  function isFlowStart(node){
    if (node.shape !== 'terminator') return false;
    var dept = deptOfRole(node.role_id);
    var zseq = {}; ZONES.forEach(function(z){ zseq[z.id] = z.seq; });
    var first = NODES.filter(function(n){ return deptOfRole(n.role_id) === dept; })
      .sort(function(a, b){ return (zseq[a.zone_id] - zseq[b.zone_id]) || (a.row_order - b.row_order) || (a.slot - b.slot); })[0];
    return first && first.id === node.id;
  }
  function planFor(node){
    var P = window.PSL_PROCESS_PLAN, dept = deptOfRole(node.role_id);
    if (!P || !P[dept] || !planReady()) return null;
    var k = stepKeyOf(node);
    return (k && P[dept].steps[k]) || null;
  }
  function planSummaryFor(node){
    var P = window.PSL_PROCESS_PLAN, dept = deptOfRole(node.role_id);
    if (!P || !P[dept] || !planReady() || !isFlowStart(node)) return null;
    return P[dept].summary || null;
  }
  function baseDetailFor(node){
    // a box imported from a WI Excel file carries all of its own content — no reference
    // fallback (otherwise blank fields would show another process's details by step number)
    if (node.detail_overrides && node.detail_overrides.wiImport) return null;
    var dept = deptOfRole(node.role_id);
    var d = null;
    if (STAGE_DETAILS[node.id]) d = JSON.parse(JSON.stringify(STAGE_DETAILS[node.id]));
    else if (isFlowDept(dept)) {
      var srcId = mainSourceId(node);
      var src = srcId && STAGE_DETAILS[srcId];
      if (src) {
        d = JSON.parse(JSON.stringify(src));
        d.title = String(d.title || '').replace(/\s*\[(สาย )?(R&D|Production)\]\s*$/, '');
        if (SOURCE_NOTE_DROP[srcId]) delete d.note;
      }
    }
    // Excel plan figures (Process_LAB_R6) win over the older web reference for timing and
    // quantities; an editor's own detail_overrides still win over both (see richDetailFor)
    var plan = planFor(node), summary = planSummaryFor(node);
    if (plan || summary) {
      d = d || {};
      if (plan) {
        d.plan = plan;
        if (plan.days != null) d.duration = plan.days;
        if (plan.dayStart != null) d.dayStart = plan.dayStart;
        if (plan.soil) d.formula = plan.soil;
      }
      if (summary) d.summary = summary;
    }
    if (d && isFlowDept(dept)) d.dept = deptMeta(dept).short;
    // default purple tag on the 10A box ITSELF (id ending in "-10a" is the established naming
    // for that box in every process; matching on note text false-positived onto neighbours that
    // merely mention the loop). Per the Excel plan, 10A becomes Stage 5 of the next round,
    // whose own work starts at ขั้นที่ 6 (Sub-culture #2) — the next Cycle. Editable/clearable.
    if (/-10a$/i.test(node.id)) {
      var dm = deptMeta(dept);
      d = d || {};
      d.loopTag = '↺ กลับไป Sub-culture #2 (ขั้นที่ 6)' + (dm && dm.next && planReady() ? ' → ' + dm.next : '');
    }
    return d;
  }
  function isBlank(v){
    if (v == null || v === '') return true;
    if (Array.isArray(v)) return !v.length;
    if (typeof v === 'object') return Object.keys(v).every(function(k){ return isBlank(v[k]); });
    return false;
  }
  // detail_overrides wins field-by-field, but a blank field falls back to the reference detail —
  // an override saved while no reference existed (e.g. only a title typed in) must not hide it
  function richDetailFor(node){
    var out = mergedDetailFor(node);
    // loopTag '' (own property) = the editor removed a default tag on purpose — unlike every
    // other field, a blank here must not fall back to the reference value
    var ov = node.detail_overrides;
    if (out && ov && ov.loopTag === '') { out = JSON.parse(JSON.stringify(out)); out.loopTag = ''; }
    return out;
  }
  function mergedDetailFor(node){
    var base = baseDetailFor(node);
    var ov = node.detail_overrides;
    if (!ov || isBlank(ov)) return base || null;
    if (!base) return ov;
    var out = JSON.parse(JSON.stringify(base));
    Object.keys(ov).forEach(function(k){
      if (isBlank(ov[k])) return;
      // Excel plan/summary edits hold only the changed figures — merge them over the sheet's
      if ((k === 'plan' || k === 'summary') && out[k] && typeof ov[k] === 'object') {
        Object.keys(ov[k]).forEach(function(f){ if (!isBlank(ov[k][f])) out[k][f] = ov[k][f]; });
        if (k === 'plan' && ov.plan.days != null && isBlank(ov.duration)) out.duration = ov.plan.days;
      } else out[k] = ov[k];
    });
    return out;
  }
  /* ---------- "ดูรายละเอียด" = เอกสาร WI (Work Instruction) ใน modal กลางจอ (ผู้ใช้สั่ง 2026-10-22) ----------
     หัวเอกสาร → 1. Input → 2. ขั้นตอนปฏิบัติ → 3. Output → 4. จุดควบคุม → 5. ข้อมูลตามแผน/หมายเหตุ.
     Input/Output ตั้งต้นคำนวณเอง: แหล่งที่มา/ปลายทาง = เส้นเชื่อมในผัง (ข้ามกล่องตัดสินใจ ใช้ป้ายเส้น เช่น 90%),
     จำนวน = แผนการผลิตของกล่องต้นทาง (Input) และของกล่องนี้ (Output); เกณฑ์รับ/ผ่าน วิธีตรวจ ของเสีย บันทึก
     ผู้รับผิดชอบ กรอกเองในฟอร์ม "แก้ไขข้อมูล" (detail_overrides.io) — แถวที่กรอกแทนแถวอัตโนมัติทั้งชุด
     #box-detail-overlay (แผงด้านข้าง) ยังใช้กับกล่องผังองค์กร (org-chart.js) เหมือนเดิม */
  function vesselOf(p){
    var m = p && /(\d+(?:\.\d+)?)\s*(oz|นิ้ว)/.exec(p.stage || '');
    return m ? m[1] + ' ' + m[2] : '';
  }
  function planOutText(p){
    if (!p) return '';
    var unit = p.container || 'ขวด', parts = [];
    if (p.containers) parts.push(fmtPlanNum(p.containers) + ' ' + unit + (vesselOf(p) ? ' ' + vesselOf(p) : ''));
    if (p.qty != null) parts.push(fmtPlanNum(p.qty) + ' ' + (p.qtyUnit || '') + (p.perContainer ? ' (' + fmtPlanNum(p.perContainer) + '/' + unit + ')' : ''));
    if (p.yieldQty != null) parts.push('ผลผลิต ' + fmtPlanNum(p.yieldQty) + ' ' + (p.yieldUnit || ''));
    return parts.join(' · ');
  }
  function wiTitle(t){ return normTitle(t).replace(/^(R&D|Production|LAB)\s*:\s*/i, ''); }
  function wiNodeName(u){
    if (!u) return '';
    var k = stepKeyOf(u);
    return (k ? 'ขั้นที่ ' + k + ' · ' : '') + (wiTitle(u.title) || u.title || '');
  }
  // neighbours through the chart's connections; a decision box is looked through (its branch label kept)
  function wiNeighbours(n, dir){
    var from = dir === 'in' ? 'to_node_id' : 'from_node_id', to = dir === 'in' ? 'from_node_id' : 'to_node_id';
    var out = [], seen = {};
    function add(node, label){ if (!node || seen[node.id]) return; seen[node.id] = 1; out.push({ node: node, label: label || '' }); }
    CONNECTIONS.filter(function(c){ return c[from] === n.id; }).forEach(function(c){
      var m = nodeById(c[to]);
      if (!m) return;
      if (m.shape === 'decision') {
        CONNECTIONS.filter(function(x){ return x[from] === m.id; }).forEach(function(x){
          if (x[to] !== n.id) add(nodeById(x[to]), dir === 'in' ? c.label : x.label);
        });
      } else add(m, c.label);
    });
    return out;
  }
  // default acceptance / pass criteria per step (user, 2026-10-22: "เติมเกณฑ์รับเข้าและเกณฑ์ผ่านให้แต่ละขั้น")
  // — taken from the BU's KPI targets (Contamination ≤5% over steps 1–9, Multiplication ≥2×/round,
  // True-to-type ≥99%, Rooting ≥85%, Acclimatization ≥90%, Hardening ≥95%, Potting ≥95%) and the
  // per-step checks in stage-details.js. Only for the built-in LAB processes (Main/C1–C3) whose step
  // numbers mean these steps; a box's own io rows saved from the edit form still replace them.
  var CRIT_CLEAN_IN = 'ขวดไม่มีเชื้อรา/แบคทีเรีย เนื้อเยื่อยังเขียวมีชีวิต';
  var CRIT_SUB_IN = 'ขวดไม่ปนเปื้อน กอมียอดสมบูรณ์พอแยกได้';
  var CRIT_SUB_OUT = 'ไม่ปนเปื้อน · อัตราขยาย ≥2 เท่า/รอบ (ขวดที่ได้ ÷ ขวดดีที่นำมาย้าย)';
  var CRIT_COUNT = 'ตรวจด้วยตาทุกขวด แยกขวดเสียออก · นับขวดก่อน/หลังบันทึกในระบบ LAB';
  var WI_CRITERIA = {
    '1': { in: 'ชิ้นส่วนไผ่สด ไม่ช้ำ/ไม่มีแผลเน่า ผ่านการฟอกฆ่าเชื้อครบตามขั้นตอน', inCheck: 'ตรวจด้วยตา + บันทึกการฟอกฆ่าเชื้อตอนสร้าง Lot',
           out: 'ไม่ปนเปื้อน (เป้า Contamination สะสมขั้นที่ 1–9 ≤5%) เนื้อเยื่อไม่ดำ' },
    '2': { in: CRIT_CLEAN_IN, inCheck: CRIT_COUNT, out: 'ไม่ปนเปื้อน ยอดเริ่มแตก/ยืด เนื้อเยื่อไม่ดำ' },
    '3': { in: CRIT_CLEAN_IN, inCheck: CRIT_COUNT, out: 'ไม่ปนเปื้อน ยอดแตก/ยืดเพิ่ม เนื้อเยื่อไม่ดำ' },
    '4': { in: CRIT_CLEAN_IN, inCheck: CRIT_COUNT, out: 'ไม่ปนเปื้อน มียอดพร้อมขยายจำนวน' },
    '5': { in: CRIT_SUB_IN, inCheck: CRIT_COUNT, out: CRIT_SUB_OUT },
    '6': { in: CRIT_SUB_IN, inCheck: CRIT_COUNT, out: CRIT_SUB_OUT },
    '7': { in: CRIT_SUB_IN, inCheck: CRIT_COUNT, out: CRIT_SUB_OUT },
    '8': { in: CRIT_SUB_IN, inCheck: CRIT_COUNT, out: CRIT_SUB_OUT },
    '9': { in: CRIT_SUB_IN, inCheck: CRIT_COUNT, out: CRIT_SUB_OUT + ' · True-to-type ≥99% ก่อนส่งมอบ/คัดแม่พันธุ์ (สุ่มตรวจลักษณะ)' },
    '10A': { in: 'ขวดจากขั้นที่ 9 ไม่ปนเปื้อน ผ่าน True-to-type ≥99%', inCheck: 'สุ่มตรวจลักษณะทางสัณฐานก่อนคัด',
             out: 'แม่พันธุ์ไม่ปนเปื้อน ยอดแข็งแรง True-to-type ≥99%' },
    '10B': { in: 'ขวดไม่ปนเปื้อน ยอดสูงพอเร่งราก', inCheck: CRIT_COUNT,
             out: 'ออกราก ≥85% ของต้น (Rooting) ไม่ปนเปื้อน' },
    '11': { in: 'ต้นมีรากจากขั้นที่ 10B ขวดไม่ปนเปื้อน', inCheck: 'ตรวจด้วยตาทุกขวดก่อนย้ายออกนอก LAB',
            out: 'ต้นไม่เหี่ยว/ไม่เน่า (เป้า Acclimatization Survival ขั้นที่ 11–12 ≥90%)' },
    '12': { in: 'ต้นผ่านการปรับอุณหภูมิ ไม่เหี่ยว', inCheck: 'ตรวจด้วยตาทุกต้น',
            out: 'รากสะอาดไม่มีวุ้นติด แช่ยากันเชื้อราครบเวลา (เป้ารอด ขั้นที่ 11–12 ≥90%)' },
    '13': { in: 'ต้นล้างรากแล้ว รากไม่เน่า', inCheck: 'ตรวจด้วยตาทุกต้นก่อนลงตะกร้า',
            out: 'Hardening Survival ≥95% ต้นตั้งตัวได้ ใบไม่เหลือง' },
    '14': { in: 'ต้นผ่าน Hardening แข็งแรง ไม่มีโรค/แมลง', inCheck: 'ตรวจด้วยตาทุกต้นก่อนย้ายถุง',
            out: 'Potting Survival ≥95% ต้นตั้งตัวในถุง 3 นิ้ว' },
    '15': { in: 'ต้นจากถุง 3 นิ้ว แข็งแรง ไม่มีโรค/แมลง', inCheck: 'ตรวจด้วยตาทุกต้นก่อนเปลี่ยนถุง',
            out: 'ต้นรอด สมบูรณ์ ไม่มีโรค/แมลง พร้อมส่งมอบ' }
  };
  var CRIT_MEDIA = { crit: 'เตรียมตามสูตร ผ่านการนึ่งฆ่าเชื้อ ไม่มีเชื้อขึ้นก่อนใช้ ขนาดขวดตรงตามขั้น', check: 'ตรวจใบเตรียมอาหาร (เมนูสูตรอาหาร) + ตรวจขวดด้วยตา' };
  var CRIT_SOIL = { crit: 'วัสดุปลูกตามสูตร ความชื้นพอเหมาะ ไม่มีวัชพืช/ศัตรูพืช', check: 'ตรวจด้วยตาก่อนใช้' };
  function wiCriteriaFor(n){
    if (DETAIL_PROFILE === 'factory' || n.shape !== 'process') return null;
    if (['main', 'c1', 'c2', 'c3'].indexOf(deptOfRole(n.role_id)) === -1 || !window.PSL_PROCESS_PLAN) return null;
    var key = stepKeyOf(n);
    return key ? WI_CRITERIA[key] || null : null;
  }
  function wiApplyCriteria(n, rowsIn, rowsOut, mediaRow){
    var c = wiCriteriaFor(n);
    if (!c) return;
    rowsIn.forEach(function(r){
      if (r === mediaRow) { var m = /วัสดุปลูก/.test(r.item) ? CRIT_SOIL : CRIT_MEDIA; r.criteria = m.crit; r.check = m.check; }
      else { r.criteria = c.in; r.check = c.inCheck; }
    });
    rowsOut.forEach(function(r){ r.criteria = c.out; });
  }
  function wiDerivedIO(n, d){
    var plan = d.plan, rowsIn = [], rowsOut = [];
    var factory = DETAIL_PROFILE === 'factory';
    if (factory) {
      (d.inputs || []).forEach(function(x){ if (x) rowsIn.push({ item: x }); });
    }
    wiNeighbours(n, 'in').forEach(function(u){
      var up = u.node, qty;
      if (up.shape === 'terminator') {
        var sm = planSummaryFor(up);
        qty = sm && sm.inputQty != null ? fmtPlanNum(sm.inputQty) + ' Explant' : '';
      } else qty = planOutText(planFor(up));
      if (u.label) qty = (qty ? qty + ' · ' : '') + 'สัดส่วน ' + u.label;
      rowsIn.push({ item: (up.shape === 'terminator' ? '' : 'ผลผลิตจาก') + wiNodeName(up), qty: qty });
    });
    var mediaRow = null;
    if (!factory && n.shape === 'process' && (d.formula || vesselOf(plan))) {
      rowsIn.push(mediaRow = { item: d.formula && plan && plan.soil ? 'วัสดุปลูก' : 'อาหารเพาะเลี้ยง / ภาชนะใหม่',
        qty: [d.formula, vesselOf(plan) ? 'ขวด ' + vesselOf(plan) : ''].filter(Boolean).join(' · ') });
    }
    var outItem, outQty;
    if (factory) { outItem = d.outputs || 'ผลผลิตของขั้นนี้'; outQty = d.yieldRate ? 'Yield ' + d.yieldRate : ''; }
    else {
      outItem = (d.unit || (plan && plan.qtyUnit)) ? (d.unit || plan.qtyUnit) + (plan && plan.containers ? 'ใน' + (plan.container || 'ขวด') : '') : 'ผลผลิตของขั้นนี้';
      outQty = planOutText(plan);
      if (!outQty && (d.bottlesFrom != null || d.qtyTo != null)) {
        outQty = [d.qtyTo != null ? fmtNum(d.qtyTo) + ' ' + (d.unit || '') : '', d.rate || ''].filter(Boolean).join(' · ');
      }
    }
    var downs = wiNeighbours(n, 'out');
    if (!downs.length) rowsOut.push({ item: outItem, qty: outQty });
    downs.forEach(function(v){
      rowsOut.push({ item: outItem, qty: [outQty && downs.length === 1 ? outQty : '', v.label ? 'สัดส่วน ' + v.label : ''].filter(Boolean).join(' · ') || outQty,
        to: wiNodeName(v.node) });
    });
    if (n.shape !== 'process') {
      // start box → only what it hands on; end box → only what arrives
      if (!downs.length) rowsOut = [];
      if (!wiNeighbours(n, 'in').length) rowsIn = [];
    }
    wiApplyCriteria(n, rowsIn, rowsOut, mediaRow);
    return { inputs: rowsIn, outputs: rowsOut };
  }
  window.pslWiDerivedIO = function(nodeId){ var n = nodeById(nodeId); return n ? wiDerivedIO(n, richDetailFor(n) || {}) : null; };

  function wiTable(cols, rows, emptyText){
    if (!rows.length) return '<p class="wi-empty">' + esc(emptyText) + '</p>';
    return '<div class="wi-table-wrap"><table class="wi-table"><thead><tr><th class="wi-no">#</th>' +
      cols.map(function(c){ return '<th>' + esc(c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function(r, i){
        return '<tr><td class="wi-no">' + (i + 1) + '</td>' + cols.map(function(c){
          var v = r[c[0]];
          return '<td>' + (v ? esc(v) : '<span class="wi-tbd">' + (c[2] || '—') + '</span>') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function wiSection(no, title, sub, body){
    return '<section class="wi-sec"><header class="wi-sec-head"><span class="wi-sec-no">' + no + '</span><div><h4>' + esc(title) + '</h4>' +
      (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></header>' + body + '</section>';
  }
  function wiDl(rows){
    rows = rows.filter(function(r){ return r[1]; });
    if (!rows.length) return '';
    return '<dl class="wi-dl">' + rows.map(function(r){ return '<dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
  }
  // table without the running-number column (definitions, revision history, sign-off)
  function wiPlainTable(cols, rows){
    return '<div class="wi-table-wrap"><table class="wi-table"><thead><tr>' +
      cols.map(function(c){ return '<th>' + esc(c[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function(r){
        return '<tr>' + cols.map(function(c){
          var v = r[c[0]];
          return '<td>' + (v ? esc(v) : '<span class="wi-tbd">' + (c[2] || '—') + '</span>') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  // "คำ = ความหมาย" lines → [{term, mean}] (a line without = / : is a term on its own)
  function wiDefRows(list){
    return (list || []).filter(Boolean).map(function(line){
      var m = /^\s*(.+?)\s*(?:=|:|：|—|–)\s*(.+)$/.exec(String(line));
      return m ? { term: m[1], mean: m[2] } : { term: String(line).trim(), mean: '' };
    });
  }
  function wiSignRows(sg){
    sg = sg || {};
    return [
      { role: 'ผู้จัดทำ', name: sg.prepared || '', date: sg.preparedDate || '' },
      { role: 'ผู้ตรวจสอบ', name: sg.reviewed || '', date: sg.reviewedDate || '' },
      { role: 'ผู้อนุมัติ', name: sg.approved || '', date: sg.approvedDate || '' }
    ];
  }
  function wiModal(){
    var m = document.getElementById('wi-modal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'wi-modal';
    m.className = 'modal-overlay wi-modal';
    m.hidden = true;
    m.innerHTML = '<div class="modal-panel wi-panel" role="dialog" aria-modal="true" aria-labelledby="wi-title">' +
      '<div class="wi-body" id="wi-body"></div>' +
      '<div class="wi-foot"><span class="wi-foot-note" id="wi-foot-note"></span><div class="wi-foot-btns">' +
      '<button type="button" class="btn org-tool-btn" id="wi-export-btn">Export PDF</button>' +
      '<button type="button" class="btn org-tool-btn" id="wi-edit-btn" hidden>แก้ไขข้อมูล</button>' +
      '<button type="button" class="btn btn-primary" data-wi-close>ปิด</button></div></div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function(e){
      if (e.target === m || e.target.closest('[data-wi-close]')) closeWiModal();
    });
    m.querySelector('#wi-export-btn').addEventListener('click', function(){
      var btn = this;
      btn.disabled = true; btn.textContent = 'กำลังสร้าง PDF…';
      exportWiPdf(m.dataset.nodeId).catch(function(err){
        console.error('WI export failed', err);
        alert('สร้าง PDF ไม่สำเร็จ: ' + (err && err.message ? err.message : err));
      }).then(function(){ btn.disabled = false; btn.textContent = 'Export PDF'; });
    });
    m.querySelector('#wi-edit-btn').addEventListener('click', function(){
      var id = m.dataset.nodeId; closeWiModal(); openEditModal(id);
    });
    return m;
  }
  // Export the open WI document as an A4 PDF: the document body is re-laid out off-screen at a
  // fixed page width, rendered to canvas (html-to-image — the same libraries as the chart's
  // Export PDF, loaded on first use) and sliced into pages only between rows/blocks, never
  // through a line of text. Page header/footer text is drawn on canvas, so jsPDF needs no Thai font.
  function exportWiPdf(nodeId){
    var n = nodeById(nodeId);
    var src = document.getElementById('wi-body');
    if (!n || !src || !window.pslLoadExportLibs) return Promise.reject(new Error('ยังโหลดหน้าไม่เสร็จ'));
    var PAGE_W = 760;
    var host = document.createElement('div');
    host.className = 'wi-body wi-print';
    host.style.width = PAGE_W + 'px';
    host.innerHTML = src.innerHTML;
    Array.prototype.forEach.call(host.querySelectorAll('[data-wi-close]'), function(b){ b.remove(); });
    document.body.appendChild(host);
    function frames(){ return new Promise(function(r){ requestAnimationFrame(function(){ requestAnimationFrame(r); }); }); }
    return window.pslLoadExportLibs().then(frames).then(function(){
      var hr = host.getBoundingClientRect();
      var blocks = [];
      host.querySelectorAll('.wi-head, .wi-sec-head, tr, li, dt, dd, p, .wi-sub-k, .wi-empty').forEach(function(el){
        var r = el.getBoundingClientRect();
        if (!r.height) return;
        // a section heading never ends a page on its own
        var extra = el.classList.contains('wi-sec-head') ? 70 : 0;
        blocks.push({ top: r.top - hr.top, bottom: r.bottom - hr.top + extra });
      });
      var w = host.scrollWidth, h = host.scrollHeight;
      // the copy sits off-screen; render it in place
      var opts = { pixelRatio: 2, backgroundColor: '#ffffff', width: w, height: h, style: { position: 'static', left: 'auto', top: 'auto' } };
      return window.htmlToImage.toCanvas(host, opts).catch(function(){
        return window.htmlToImage.toCanvas(host, Object.assign({ skipFonts: true }, opts));
      }).then(function(cv){ return { cv: cv, w: w, h: h, blocks: blocks }; });
    }).then(function(cap){
      host.remove();
      var k = cap.cv.width / cap.w;
      var margin = 24, footerH = 26;
      var pageW = cap.w + margin * 2, pageH = pageW * 297 / 210;
      function canCut(y){ return !cap.blocks.some(function(b){ return y > b.top + 1 && y < b.bottom - 1; }); }
      var cuts = cap.blocks.map(function(b){ return Math.max(0, b.top - 4); }).filter(canCut);
      cuts.push(cap.h);
      var slices = [], start = 0;
      while (start < cap.h - 1) {
        var limit = start + pageH - margin * 2 - footerH, best = 0;
        cuts.forEach(function(y){ if (y > start + 40 && y <= limit && y > best) best = y; });
        var end = best || Math.min(limit, cap.h);
        slices.push([start, end]);
        start = end;
      }
      var p2 = function(x){ return (x < 10 ? '0' : '') + x; };
      var now = new Date();
      var stamp = p2(now.getDate()) + '/' + p2(now.getMonth() + 1) + '/' + now.getFullYear() + ' ' + p2(now.getHours()) + ':' + p2(now.getMinutes());
      var key = stepKeyOf(n);
      var flow = deptMeta(deptOfRole(n.role_id));
      var label = 'Work Instruction' + (key ? ' · ขั้นที่ ' + key : '') + (flow ? ' · ' + flow.label : '');
      var pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      slices.forEach(function(sl, i){
        var c = document.createElement('canvas');
        c.width = Math.round(pageW * k); c.height = Math.round(pageH * k);
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.scale(k, k);
        ctx.drawImage(cap.cv, 0, sl[0] * k, cap.cv.width, (sl[1] - sl[0]) * k, margin, margin, cap.w, sl[1] - sl[0]);
        ctx.fillStyle = '#7A8896'; ctx.font = '400 10px Sarabun, Tahoma, sans-serif'; ctx.textBaseline = 'top';
        var fy = pageH - margin - 10;
        ctx.fillText((FLOW.bu || '') + ' · ' + label + ' · Export ' + stamp, margin, fy);
        var pg = 'หน้า ' + (i + 1) + '/' + slices.length;
        ctx.fillText(pg, pageW - margin - ctx.measureText(pg).width, fy);
        if (i) pdf.addPage();
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
      });
      // ASCII-only file name: BU102_WI_Main_Step6_2026-10-22.pdf
      var fk = deptOfRole(n.role_id) || 'main';
      fk = fk === 'main' ? 'Main' : fk.toUpperCase().replace(/[^A-Z0-9]+/g, '');
      var day = now.getFullYear() + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate());
      pdf.save((FLOW.bu || 'BU') + '_WI_' + fk + (key ? '_Step' + String(key).replace(/[^A-Za-z0-9]+/g, '') : '') + '_' + day + '.pdf');
    }, function(err){ host.remove(); throw err; });
  }
  function closeWiModal(){
    var m = document.getElementById('wi-modal');
    if (!m || m.hidden) return false;
    m.hidden = true;
    document.body.style.overflow = '';
    return true;
  }

  function openBoxDetail(nodeId){
    var n = nodeById(nodeId);
    if (!n) return;
    var rich = richDetailFor(n);
    var d = rich ? JSON.parse(JSON.stringify(rich)) : {};
    var boxDept = deptOfRole(n.role_id);
    if (!d.dept) d.dept = boxDept === 'prod' ? 'Production' : (deptMeta(boxDept) ? deptMeta(boxDept).short : 'R&D');
    var factory = DETAIL_PROFILE === 'factory';
    var key = stepKeyOf(n), plan = d.plan || null;
    var io = d.io || {};
    var auto = wiDerivedIO(n, d);
    var ins = (io.inputs && io.inputs.length) ? io.inputs : auto.inputs;
    var outs = (io.outputs && io.outputs.length) ? io.outputs : auto.outputs;
    var isProc = n.shape === 'process';
    var name = wiTitle(n.title) || wiTitle(d.title) || n.title || '';
    var html = '';

    // ---- head ----
    html += '<header class="wi-head"><div class="wi-head-top"><div>' +
      '<span class="wi-kicker">Work Instruction · ' + esc(FLOW.bu || '') + '</span>' +
      '<h3 class="wi-title" id="wi-title">' + (key ? 'ขั้นที่ ' + esc(key) + ' — ' : '') + esc(name) + '</h3></div>' +
      '<button type="button" class="modal-close-btn" data-wi-close aria-label="ปิด">✕</button></div>';
    var meta = [
      ['เลขที่เอกสาร', d.doc ? esc(d.doc) : '<span class="wi-tbd">ยังไม่ระบุ</span>'],
      ['หน่วยงาน', '<span class="box-detail-dept ' + boxDetailDeptClass(d.dept) + '">' + esc(d.dept) + '</span>'],
      ['ระยะเวลา', d.duration != null ? fmtNum(d.duration) + ' วัน' : (factory && d.cycleTime ? esc(d.cycleTime) : '')],
      ['เริ่มวันที่', d.dayStart != null ? fmtNum(d.dayStart) + (plan && plan.cycle ? ' ของรอบ' : ' ของกระบวนการ') : ''],
      ['ภาชนะ', vesselOf(plan) ? 'ขวด ' + esc(vesselOf(plan)) : (d.equipment && d.equipment.size ? esc(d.equipment.size) : '')],
      [factory ? 'กำลังการผลิต' : 'สูตรอาหาร', factory ? esc(d.capacity || '') : esc(d.formula || '')],
      ['ผู้รับผิดชอบ', esc(io.responsible || '')],
      ['Rev.', esc(d.rev || '')],
      ['วันที่บังคับใช้', esc(d.effectiveDate || '')]
    ].filter(function(r){ return r[1]; });
    html += '<div class="wi-meta">' + meta.map(function(r){ return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div></header>';

    var no = 0;
    // ---- 1–2. purpose / scope, definitions / references ----
    var purpose = d.purpose || '', scope = d.scope || '';
    if (isProc || purpose || scope) {
      html += wiSection(++no, 'วัตถุประสงค์และขอบเขต', '', wiDl([
        ['วัตถุประสงค์', purpose ? '<span class="wi-note">' + esc(purpose) + '</span>' : '<span class="wi-tbd">ยังไม่ระบุ</span>'],
        ['ขอบเขต', scope ? '<span class="wi-note">' + esc(scope) + '</span>' : '<span class="wi-tbd">ยังไม่ระบุ</span>']
      ]));
    }
    var defs = wiDefRows(d.definitions), refs = (d.references || []).filter(Boolean);
    if (isProc || defs.length || refs.length) {
      html += wiSection(++no, 'คำนิยามและเอกสารอ้างอิง', '',
        '<div class="wi-sub-k">คำนิยาม</div>' + (defs.length ? wiPlainTable([['term', 'คำ'], ['mean', 'ความหมาย']], defs)
          : '<p class="wi-empty">ยังไม่มีคำนิยาม — เพิ่มได้ที่ "แก้ไขข้อมูล"</p>') +
        '<div class="wi-sub-k">เอกสารอ้างอิง</div>' + (refs.length ? '<ol class="wi-steps">' + refs.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>'
          : '<p class="wi-empty">ยังไม่มีเอกสารอ้างอิง</p>'));
    }
    // ---- 3. input ----
    if (isProc || ins.length) {
      html += wiSection(++no, 'Input — สิ่งที่รับเข้าขั้นตอน',
        io.inputs && io.inputs.length ? '' : 'รายการและจำนวนตั้งต้นดึงจากเส้นเชื่อมในผังและแผนการผลิต' + (wiCriteriaFor(n) ? ' · เกณฑ์ตั้งต้นจากเป้า KPI (แก้ได้ในแก้ไขข้อมูล)' : ''),
        wiTable([['item', 'รายการ'], ['qty', 'จำนวน / สเปก'], ['criteria', 'เกณฑ์รับเข้า', 'ยังไม่กำหนด'], ['check', 'วิธีตรวจ / ผู้ตรวจ', 'ยังไม่กำหนด']],
          ins, 'ยังไม่มีเส้นเชื่อมเข้าขั้นนี้'));
    }
    // ---- 2. steps ----
    if (isProc || (d.steps && d.steps.length)) {
      var steps = (d.steps || []).filter(Boolean);
      var body = steps.length
        ? '<ol class="wi-steps">' + steps.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>'
        : '<p class="wi-empty">ยังไม่มีขั้นตอนปฏิบัติ — เพิ่มได้ที่ "แก้ไขข้อมูล"</p>';
      var eq = d.equipment && d.equipment.name ? esc(d.equipment.name) + (d.equipment.size ? ' (' + esc(d.equipment.size) + ')' : '') : '';
      var people = plan && plan.people != null ? esc(typeof plan.people === 'number' ? fmtPlanNum(plan.people) + ' คน' : plan.people) : '';
      body += wiDl([
        [factory ? 'เครื่องจักร/อุปกรณ์' : 'อุปกรณ์', eq],
        [factory ? 'ไลน์ผลิต/พื้นที่' : 'การจัดวาง/พื้นที่', esc(d.layout || (plan && plan.equipment) || '')],
        ['พารามิเตอร์ควบคุม', (d.params || []).length ? esc(d.params.join(' · ')) : ''],
        ['กำลังคน', [people, plan && plan.hours != null ? esc(typeof plan.hours === 'number' ? fmtPlanNum(plan.hours) + ' ชม.' : plan.hours) : '',
          plan && plan.station != null ? 'Station ' + esc(plan.station) : ''].filter(Boolean).join(' · ')],
        [factory ? 'กะทำงาน' : '', factory ? esc(d.shift || '') : ''],
        ['ความปลอดภัย/PPE', esc(d.safety || '')]
      ]);
      html += wiSection(++no, 'ขั้นตอนปฏิบัติงาน', '', body);
    }
    // ---- 3. output ----
    if (isProc || outs.length) {
      html += wiSection(++no, 'Output — ผลผลิตที่ส่งต่อ',
        io.outputs && io.outputs.length ? '' : 'จำนวนตามแผนการผลิตของขั้นนี้ · ปลายทางจากเส้นเชื่อมในผัง',
        wiTable([['item', 'รายการ'], ['qty', 'จำนวน / สเปก'], ['criteria', 'เกณฑ์ผ่าน', 'ยังไม่กำหนด'], ['to', 'ส่งต่อไป', 'สิ้นสุดกระบวนการ']],
          outs, 'ขั้นนี้ไม่มีผลผลิตส่งต่อ'));
    }
    // ---- 4. control ----
    var ctl = wiDl([
      ['Control Item / KPI', esc(d.control || '')],
      ['เกณฑ์คุณภาพ (Spec)', (d.qcSpec || []).length ? esc(d.qcSpec.join(' · ')) : ''],
      ['ไม่ผ่านเกณฑ์ / ของเสีย', esc(io.reject || d.byproducts || '')],
      ['แบบบันทึก / หลักฐาน', esc(io.record || '')],
      ['สาธารณูปโภค', esc(d.utilities || '')]
    ]);
    if (isProc || ctl) html += wiSection(++no, 'จุดควบคุมและการจัดการ', '', ctl ||
      '<p class="wi-empty">ยังไม่กำหนดจุดควบคุม — เพิ่มได้ที่ "แก้ไขข้อมูล"</p>');
    // ---- 5. plan / notes ----
    var extra = '';
    if (plan) extra += '<div class="wi-sub-k">ข้อมูลตามแผนการผลิต (Excel)</div>' + planDetailHtml(plan);
    if (d.summary) extra += '<div class="wi-sub-k">สรุปผลของรอบ (สรุป16-ตอน)</div>' + planSummaryHtml(d.summary);
    if (d.note) extra += '<div class="wi-sub-k">หมายเหตุ</div><p class="wi-note">' + esc(d.note) + '</p>';
    if (extra) html += wiSection(++no, 'ข้อมูลประกอบ', '', extra);
    // ---- last. revision history + sign-off ----
    var revs = (d.revHistory || []).filter(function(r){ return r && (r.rev || r.date || r.change || r.by); });
    var sg = d.sign || {};
    var signRows = wiSignRows(sg);
    if (isProc || revs.length || signRows.some(function(r){ return r.name || r.date; })) {
      html += wiSection(++no, 'ประวัติการแก้ไขและการลงนาม', '',
        '<div class="wi-sub-k">ประวัติการแก้ไข</div>' + (revs.length ? wiPlainTable([['rev', 'Rev.'], ['date', 'วันที่'], ['change', 'รายการแก้ไข'], ['by', 'ผู้แก้ไข']], revs)
          : '<p class="wi-empty">ยังไม่มีประวัติการแก้ไข</p>') +
        '<div class="wi-sub-k">การลงนาม</div>' + wiPlainTable([['role', 'บทบาท'], ['name', 'ชื่อ — ตำแหน่ง', 'ยังไม่ระบุ'], ['date', 'วันที่', '—']], signRows));
    }

    var m = wiModal();
    m.dataset.nodeId = nodeId;
    document.getElementById('wi-body').innerHTML = html;
    document.getElementById('wi-edit-btn').hidden = !procCanEdit();
    document.getElementById('wi-foot-note').textContent = n.detail_overrides && n.detail_overrides.wiImport ? 'นำเข้าจากไฟล์ WI (Excel)'
      : n.detail_overrides && !isBlank(n.detail_overrides) ? 'มีการแก้ไขข้อมูลจากค่าตั้งต้น' : '';
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('wi-body').scrollTop = 0;
  }
  /* ---------- WI เป็นไฟล์ Excel (.xlsx) — Export / Import (ผู้ใช้สั่ง 2026-11-11) ----------
     1 ไฟล์ = 1 ผังกระบวนการ: แผ่น "ผังกระบวนการ" (ข้อมูลหัว + วิธีใช้), "ขั้นตอน" (1 แถว = 1 กล่อง: รูปแบบ/พื้นที่/
     แถวที่/บทบาท/ชื่อ + ข้อมูล WI ทุกหัวข้อ), "Input"/"Output" (หลายแถวต่อกล่อง อ้างด้วยรหัสกล่อง), "เส้นเชื่อม",
     "บทบาท", "พื้นที่". Import = สร้างเป็นผังใหม่ (แท็บใหม่) เสมอ ไม่แตะผังเดิม — มีผลบนเว็บเมื่อกด "บันทึก".
     หัวคอลัมน์จับคู่ด้วยข้อความก่อนวงเล็บ จึงเรียง/เพิ่ม/ลบคอลัมน์ได้ (WI เดิมกรอกลงเทมเพลตได้) — ใช้ได้เฉพาะโหมดแก้ไข */
  var WI_XLSX_FORMAT = 'PSL-WI-1';
  var WI_XLSX_LIB = ['XLSX', 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'];
  var WI_SHAPE_TH = { process: 'กระบวนการ', terminator: 'เริ่มต้น/สิ้นสุด', decision: 'ตัดสินใจ' };
  // [key, header, width, profile (null = every BU), list = 1 line per item]
  var WI_STEP_COLS = [
    ['ref', 'รหัสกล่อง (ใช้อ้างในแผ่นอื่น)', 12], ['step', 'ขั้นที่ (ระบบนับให้เอง)', 10],
    ['shape', 'รูปแบบ (กระบวนการ / เริ่มต้น/สิ้นสุด / ตัดสินใจ)', 16], ['zone', 'พื้นที่', 18],
    ['row', 'แถวที่ (เลขเดียวกัน = ขั้นเดียวกัน)', 10], ['lane', 'บทบาท (เลน)', 20],
    ['title', 'ชื่อบนกล่อง', 30], ['meta', 'ข้อมูลย่อบนกล่อง', 22], ['loopTag', 'แท็กสีม่วงบนกล่อง', 18],
    ['doc', 'เลขที่เอกสาร', 14], ['dept', 'หน่วยงาน', 14], ['io.responsible', 'ผู้รับผิดชอบ', 18],
    ['rev', 'Rev.', 8], ['effectiveDate', 'วันที่บังคับใช้', 14],
    ['purpose', 'วัตถุประสงค์', 36], ['scope', 'ขอบเขต', 36],
    ['definitions', 'คำนิยาม (1 บรรทัด = 1 คำ รูปแบบ คำ = ความหมาย)', 36, null, true],
    ['references', 'เอกสารอ้างอิง (1 บรรทัด = 1 รายการ)', 30, null, true],
    ['duration', 'ระยะเวลา (วัน)', 10, 'lab'], ['dayStart', 'เริ่มวันที่ (ของกระบวนการ)', 10, 'lab'],
    ['formula', 'สูตรอาหาร / สูตรดิน', 20, 'lab'],
    ['cycleTime', 'Cycle time', 14, 'factory'], ['capacity', 'กำลังการผลิต', 14, 'factory'], ['shift', 'กะทำงาน', 12, 'factory'],
    ['steps', 'ขั้นตอนปฏิบัติงาน (1 บรรทัด = 1 ขั้น)', 50, null, true],
    ['equipment.name', 'อุปกรณ์ / เครื่องจักร', 22], ['equipment.size', 'ขนาดภาชนะ / อุปกรณ์', 16],
    ['layout', 'การจัดวาง / พื้นที่ทำงาน', 22], ['params', 'พารามิเตอร์ควบคุม (1 บรรทัด = 1 ค่า)', 30, null, true],
    ['safety', 'ความปลอดภัย / PPE', 22], ['control', 'Control Item / KPI', 30],
    ['qcSpec', 'เกณฑ์คุณภาพ Spec (1 บรรทัด = 1 เกณฑ์)', 26, null, true],
    ['io.reject', 'ไม่ผ่านเกณฑ์ / ของเสีย', 26], ['io.record', 'แบบบันทึก / หลักฐาน', 22],
    ['utilities', 'สาธารณูปโภค', 16, 'factory'], ['note', 'หมายเหตุ', 30],
    ['sign.prepared', 'ผู้จัดทำ (ชื่อ — ตำแหน่ง)', 22], ['sign.preparedDate', 'วันที่จัดทำ', 12],
    ['sign.reviewed', 'ผู้ตรวจสอบ (ชื่อ — ตำแหน่ง)', 22], ['sign.reviewedDate', 'วันที่ตรวจสอบ', 12],
    ['sign.approved', 'ผู้อนุมัติ (ชื่อ — ตำแหน่ง)', 22], ['sign.approvedDate', 'วันที่อนุมัติ', 12]
  ];
  var WI_REV_COLS = [['ref', 'รหัสกล่อง', 12], ['step', 'ขั้นที่ (อ้างอิง)', 8], ['title', 'ชื่อกล่อง (อ้างอิง)', 26],
    ['rev', 'Rev.', 8], ['date', 'วันที่', 14], ['change', 'รายการแก้ไข', 40], ['by', 'ผู้แก้ไข', 20]];
  var WI_IN_COLS = [['ref', 'รหัสกล่อง', 12], ['step', 'ขั้นที่ (อ้างอิง)', 8], ['title', 'ชื่อกล่อง (อ้างอิง)', 26],
    ['item', 'รายการ', 30], ['qty', 'จำนวน / สเปก', 26], ['criteria', 'เกณฑ์รับเข้า', 36], ['check', 'วิธีตรวจ / ผู้ตรวจ', 30]];
  var WI_OUT_COLS = [['ref', 'รหัสกล่อง', 12], ['step', 'ขั้นที่ (อ้างอิง)', 8], ['title', 'ชื่อกล่อง (อ้างอิง)', 26],
    ['item', 'รายการ', 30], ['qty', 'จำนวน / สเปก', 26], ['criteria', 'เกณฑ์ผ่าน', 36], ['to', 'ส่งต่อไป', 30]];
  var WI_CONN_COLS = [['from', 'จากกล่อง (รหัส)', 14], ['to', 'ไปกล่อง (รหัส)', 14], ['label', 'ป้ายบนเส้น (เช่น 90%)', 16],
    ['fromTitle', 'ชื่อกล่องต้นทาง (อ้างอิง)', 30], ['toTitle', 'ชื่อกล่องปลายทาง (อ้างอิง)', 30]];
  var WI_ROLE_COLS = [['seq', 'ลำดับ', 8], ['name', 'ชื่อบทบาท (เลน)', 28], ['tag', 'Tag', 18]];
  var WI_ZONE_COLS = [['seq', 'ลำดับ', 8], ['name', 'ชื่อพื้นที่', 28]];
  // other header wordings accepted on import (an existing WI typed into the template)
  var WI_HEAD_ALIAS = { 'รหัส': 'ref', 'เลน': 'lane', 'บทบาท': 'lane', 'ชื่อกระบวนการ': 'title', 'ชื่อขั้นตอน': 'title',
    'ชื่อกล่อง': 'title', 'แถว': 'row', 'ลำดับแถว': 'row', 'ขั้นตอนปฏิบัติ': 'steps', 'ขั้นตอนย่อย': 'steps', 'อุปกรณ์': 'equipment.name',
    'ผู้ตรวจ': 'check', 'วิธีตรวจ': 'check', 'ปลายทาง': 'to', 'จาก': 'from', 'ไป': 'to', 'ถึง': 'to', 'ป้าย': 'label' };
  function wiColsFor(cols){
    return cols.filter(function(c){ return !c[3] || c[3] === DETAIL_PROFILE; });
  }
  function wiHeadKey(h){ return String(h == null ? '' : h).replace(/\s*\(.*$/, '').replace(/\s+/g, ' ').trim().toLowerCase(); }

  function loadLibOnce(name, src){
    if (window[name]) return Promise.resolve();
    return new Promise(function(resolve, reject){
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function(){ reject(new Error('โหลดไลบรารี Excel ไม่ได้ — ตรวจการเชื่อมต่ออินเทอร์เน็ต')); };
      document.head.appendChild(s);
    });
  }
  function loadXlsxLib(){ return loadLibOnce(WI_XLSX_LIB[0], WI_XLSX_LIB[1]); }

  // a chart's boxes in reading order: Section (seq) → row → lane (Role seq) → slot; rowNo runs 1..N over the chart
  function flowNodesInOrder(key){
    var roleSeq = {};
    ROLES.forEach(function(r){ roleSeq[r.id] = r.seq; });
    var out = [], rowNo = 0;
    ZONES.slice().sort(function(a, b){ return a.seq - b.seq; }).forEach(function(z){
      var inZ = NODES.filter(function(n){ return n.zone_id === z.id && deptOfRole(n.role_id) === key; });
      var rows = [];
      inZ.forEach(function(n){ if (rows.indexOf(n.row_order) === -1) rows.push(n.row_order); });
      rows.sort(function(a, b){ return a - b; }).forEach(function(ro){
        rowNo++;
        inZ.filter(function(n){ return n.row_order === ro; })
          .sort(function(a, b){ return (roleSeq[a.role_id] - roleSeq[b.role_id]) || (a.slot - b.slot); })
          .forEach(function(n){ out.push({ node: n, zone: z, row: rowNo }); });
      });
    });
    return out;
  }
  // the Input/Output rows the WI document shows: the box's own rows if saved, else the automatic ones
  function wiIoOf(n){
    var d = richDetailFor(n) || {};
    var io = d.io || {}, auto = wiDerivedIO(n, d);
    return {
      d: d,
      inputs: (io.inputs && io.inputs.length) ? io.inputs : auto.inputs,
      outputs: (io.outputs && io.outputs.length) ? io.outputs : auto.outputs
    };
  }
  function wiStamp(now, withTime){
    var p2 = function(x){ return (x < 10 ? '0' : '') + x; };
    return withTime
      ? p2(now.getDate()) + '/' + p2(now.getMonth() + 1) + '/' + now.getFullYear() + ' ' + p2(now.getHours()) + ':' + p2(now.getMinutes())
      : now.getFullYear() + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate());
  }
  function wiFileKey(key){
    return !key || key === 'main' ? 'Main' : (key.toUpperCase().replace(/[^A-Z0-9]+/g, '') || 'Flow');
  }

  // Export = a printable WI document per process box (A4 portrait, ExcelJS — SheetJS CE cannot write styles / page
  // setup) + the data sheets Import reads (hidden at the end): ผังกระบวนการ (visible cover), WI … (1 sheet per process box),
  // then ขั้นตอน / Input / Output / ประวัติการแก้ไข / เส้นเชื่อม / บทบาท / พื้นที่ (hidden)
  var WI_EXCELJS_LIB = ['ExcelJS', 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'];
  function loadExcelJsLib(){ return loadLibOnce(WI_EXCELJS_LIB[0], WI_EXCELJS_LIB[1]); }
  // plain-text version of the WI "ข้อมูลตามแผนการผลิต" rows (planDetailHtml without markup)
  function wiPlanPairs(p){
    var num = function(v, unit){ return v == null ? '' : fmtPlanNum(v) + (unit ? ' ' + unit : ''); };
    return [
      ['จำนวนภาชนะ', num(p.containers, p.container || 'ขวด')], ['จำนวน batch', num(p.batch)],
      ['จำนวนต่อ' + (p.container || 'ขวด'), num(p.perContainer)], ['จำนวนเนื้อเยื่อ/กล้า', num(p.qty, p.qtyUnit)],
      ['สัดส่วนที่แบ่งมา', p.share != null ? fmtPlanNum(p.share * 100) + '%' : ''], ['ผลผลิตหลังเร่งราก', num(p.yieldQty, p.yieldUnit)],
      ['เปลี่ยนขวด', p.changeBottle || ''], ['เปลี่ยนสูตรอาหาร', p.changeFormula || ''], ['อุปกรณ์/พื้นที่', p.equipment || ''],
      ['Station number', num(p.station)], ['จำนวนคน', p.people != null ? (typeof p.people === 'number' ? fmtPlanNum(p.people) : p.people) : ''],
      ['จำนวนชั่วโมง', p.hours != null ? (typeof p.hours === 'number' ? fmtPlanNum(p.hours) : p.hours) : ''], ['หมายเหตุ (Excel)', p.note || '']
    ].filter(function(r){ return r[1] !== ''; });
  }
  function wiSummaryPairs(sm){
    return [
      ['Input', fmtPlanNum(sm.inputBatch) + ' Batch · ' + fmtPlanNum(sm.inputQty) + ' Explant'],
      ['Output — Stock', fmtPlanNum(sm.stockQty) + ' Explant (' + fmtPlanNum(sm.stockShare * 100) + '%)'],
      ['Output — Production', fmtPlanNum(sm.productionQty) + ' Explant'],
      ['ระยะเวลา', fmtPlanNum(sm.days) + ' วัน · ' + fmtPlanNum(sm.months) + ' เดือน · ' + fmtPlanNum(sm.years) + ' ปี']
    ];
  }

  // lays out one WI document on a worksheet — the same sections/numbers as the on-screen WI (openBoxDetail)
  function wiFillSheet(ws, x, ctx){
    var n = x.node, io = wiIoOf(n), d = io.d, plan = d.plan || null, factory = DETAIL_PROFILE === 'factory';
    var key = stepKeyOf(n), role = roleById(n.role_id) || {};
    var name = wiTitle(n.title) || wiTitle(d.title) || n.title || '';
    var boxDept = deptOfRole(n.role_id);
    var dept = d.dept || (boxDept === 'prod' ? 'Production' : (deptMeta(boxDept) ? deptMeta(boxDept).short : 'R&D'));
    var W = [5, 20, 24, 22, 30, 24];            // A..F (characters)
    var NAVY = 'FF1E3A5F', SEC = 'FFE3EBF5', HEAD = 'FFF1F5F9', LINE = 'FFB4BFCB', SOFT = 'FF6B7B8C';
    var FONT = 'Tahoma';
    W.forEach(function(w, i){ ws.getColumn(i + 1).width = w; });
    var thin = { style: 'thin', color: { argb: LINE } };
    var box = { top: thin, left: thin, bottom: thin, right: thin };
    function vis(str){ return String(str == null ? '' : str).replace(/[ัิ-ฺ็-๎]/g, ''); }
    function lines(str, w){
      var t = 0;
      String(str == null ? '' : str).split('\n').forEach(function(l){ t += Math.max(1, Math.ceil(vis(l).length / Math.max(1, w - 1))); });
      return t;
    }
    function span(c1, c2){ var w = 0; for (var i = c1; i <= c2; i++) w += W[i - 1]; return w; }
    // cells: [[c1, c2, value, {bold, fill, align, color, size, border, italic}], …] on one new row; height from the longest text
    function put(cells, minH){
      var r = ws.addRow([]), rn = r.number, maxLines = 1;
      cells.forEach(function(c){
        var cell = ws.getCell(rn, c[0]);
        if (c[1] > c[0]) ws.mergeCells(rn, c[0], rn, c[1]);
        var o = c[3] || {};
        cell.value = c[2] == null ? '' : c[2];
        cell.font = { name: FONT, size: o.size || 10, bold: !!o.bold, italic: !!o.italic, color: { argb: o.color || 'FF1F2933' } };
        cell.alignment = { vertical: o.v || 'top', horizontal: o.align || 'left', wrapText: true };
        if (o.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: o.fill } };
        if (o.border !== false) for (var i = c[0]; i <= c[1]; i++) ws.getCell(rn, i).border = box;
        maxLines = Math.max(maxLines, lines(c[2], span(c[0], c[1])) * (o.size && o.size > 11 ? 1.4 : 1));
      });
      r.height = Math.max(minH || 0, Math.ceil(maxLines * 13.5) + 4);
      acc += r.height;
      return r;
    }
    // rows are laid out at a fitted width of 1 page (~0.8 scale on A4), so ~880pt of row height fills a printed page;
    // a section never starts in the last stretch of a page — its heading would be orphaned (the sign-off block needs more room)
    var PAGE_CAP = 880, acc = 0;
    function gap(h){ var r = ws.addRow([]); r.height = h || 8; acc += r.height; return r; }
    var sectionNo = 0;
    function section(title, sub, need){
      var g = gap(8);
      if (acc + (need || 90) > PAGE_CAP && acc > 120) { g.addPageBreak(); acc = 0; }
      put([[1, 1, ++sectionNo, { bold: true, align: 'center', v: 'middle', fill: NAVY, color: 'FFFFFFFF' }],
        [2, 6, title + (sub ? '   ·   ' + sub : ''), { bold: true, v: 'middle', fill: SEC, color: NAVY, size: 11 }]], 20);
    }
    function sub(t){ put([[1, 6, t, { bold: true, color: NAVY, fill: HEAD }]]); }
    function empty(t){ put([[1, 6, t, { italic: true, color: SOFT }]]); }
    function kv(label, value){ if (value === '' || value == null) return; put([[1, 2, label, { bold: true, fill: HEAD }], [3, 6, value]]); }
    // table: header row + rows; cols = [[c1, c2, key, label, fallback?], …]; first col "#" is added by the caller via cols
    function table(cols, rows){
      put(cols.map(function(c){ return [c[0], c[1], c[3], { bold: true, fill: HEAD, align: c[2] === '#' ? 'center' : 'left', v: 'middle' }]; }), 18);
      rows.forEach(function(r, i){
        put(cols.map(function(c){
          if (c[2] === '#') return [c[0], c[1], i + 1, { align: 'center' }];
          var v = r[c[2]];
          return v ? [c[0], c[1], v] : [c[0], c[1], c[4] || '—', { color: SOFT, italic: !!c[4] }];
        }));
      });
    }

    // ---- title block ----
    put([[1, 6, 'WORK INSTRUCTION (WI)   ·   ' + (FLOW.bu || '') + '   ·   ' + ctx.flowLabel, { size: 9, color: 'FFC9D6E6', fill: NAVY, border: false, v: 'middle' }]], 18);
    put([[1, 6, (key ? 'ขั้นที่ ' + key + ' — ' : '') + name, { size: 15, bold: true, color: 'FFFFFFFF', fill: NAVY, border: false, v: 'middle' }]], 32);
    // ---- header table (pairs) ----
    var hdr = [
      ['เลขที่เอกสาร', d.doc || 'ยังไม่ระบุ'], ['หน่วยงาน', dept],
      ['Rev.', d.rev || ''], ['วันที่บังคับใช้', d.effectiveDate || ''],
      ['ระยะเวลา', d.duration != null ? fmtNum(d.duration) + ' วัน' : (factory && d.cycleTime ? d.cycleTime : '')],
      ['เริ่มวันที่', d.dayStart != null ? fmtNum(d.dayStart) + (plan && plan.cycle ? ' ของรอบ' : ' ของกระบวนการ') : ''],
      ['ภาชนะ', vesselOf(plan) ? 'ขวด ' + vesselOf(plan) : (d.equipment && d.equipment.size ? d.equipment.size : '')],
      [factory ? 'กำลังการผลิต' : 'สูตรอาหาร', factory ? (d.capacity || '') : (d.formula || '')],
      ['ผู้รับผิดชอบ', (d.io && d.io.responsible) || ''], ['บทบาท / พื้นที่', [role.name, x.zone.label].filter(Boolean).join(' · ')]
    ];
    gap(6);
    for (var h = 0; h < hdr.length; h += 2) {
      var a = hdr[h], b = hdr[h + 1];
      put([[1, 2, a[0], { bold: true, fill: HEAD }], [3, 3, a[1] || '—', (a[1] === 'ยังไม่ระบุ' || !a[1]) ? { color: SOFT, italic: a[1] === 'ยังไม่ระบุ' } : {}],
        [4, 4, b[0], { bold: true, fill: HEAD }], [5, 6, b[1] || '—', b[1] ? {} : { color: SOFT }]]);
    }
    // ---- 1 purpose / scope ----
    var isProc = n.shape === 'process';
    section('วัตถุประสงค์และขอบเขต');
    put([[1, 2, 'วัตถุประสงค์', { bold: true, fill: HEAD }], [3, 6, d.purpose || 'ยังไม่ระบุ', d.purpose ? {} : { color: SOFT, italic: true }]]);
    put([[1, 2, 'ขอบเขต', { bold: true, fill: HEAD }], [3, 6, d.scope || 'ยังไม่ระบุ', d.scope ? {} : { color: SOFT, italic: true }]]);
    // ---- 2 definitions / references ----
    section('คำนิยามและเอกสารอ้างอิง');
    sub('คำนิยาม');
    var defs = wiDefRows(d.definitions), refs = (d.references || []).filter(Boolean);
    if (defs.length) {
      table([[1, 1, '#', '#'], [2, 3, 'term', 'คำ'], [4, 6, 'mean', 'ความหมาย']], defs);
    } else empty('ยังไม่มีคำนิยาม');
    sub('เอกสารอ้างอิง');
    if (refs.length) refs.forEach(function(r, i){ put([[1, 1, i + 1, { align: 'center' }], [2, 6, r]]); });
    else empty('ยังไม่มีเอกสารอ้างอิง');
    // ---- 3 input ----
    section('Input — สิ่งที่รับเข้าขั้นตอน', 'เกณฑ์รับเข้าและวิธีตรวจของแต่ละรายการ');
    if (io.inputs.length) table([[1, 1, '#', '#'], [2, 3, 'item', 'รายการ'], [4, 4, 'qty', 'จำนวน / สเปก'], [5, 5, 'criteria', 'เกณฑ์รับเข้า', 'ยังไม่กำหนด'], [6, 6, 'check', 'วิธีตรวจ / ผู้ตรวจ', 'ยังไม่กำหนด']], io.inputs);
    else empty('ยังไม่มีเส้นเชื่อมเข้าขั้นนี้');
    // ---- 4 steps ----
    section('ขั้นตอนปฏิบัติงาน');
    var steps = (d.steps || []).filter(Boolean);
    if (steps.length) steps.forEach(function(s, i){ put([[1, 1, i + 1, { align: 'center', bold: true }], [2, 6, s]]); });
    else empty('ยังไม่มีขั้นตอนปฏิบัติ');
    var eq = d.equipment && d.equipment.name ? d.equipment.name + (d.equipment.size ? ' (' + d.equipment.size + ')' : '') : '';
    var people = plan && plan.people != null ? (typeof plan.people === 'number' ? fmtPlanNum(plan.people) + ' คน' : plan.people) : '';
    kv(factory ? 'เครื่องจักร/อุปกรณ์' : 'อุปกรณ์', eq);
    kv(factory ? 'ไลน์ผลิต/พื้นที่' : 'การจัดวาง/พื้นที่', d.layout || (plan && plan.equipment) || '');
    kv('พารามิเตอร์ควบคุม', (d.params || []).filter(Boolean).join('\n'));
    kv('กำลังคน', [people, plan && plan.hours != null ? (typeof plan.hours === 'number' ? fmtPlanNum(plan.hours) + ' ชม.' : plan.hours) : '',
      plan && plan.station != null ? 'Station ' + plan.station : ''].filter(Boolean).join(' · '));
    if (factory) kv('กะทำงาน', d.shift || '');
    kv('ความปลอดภัย/PPE', d.safety || '');
    // ---- 5 output ----
    section('Output — ผลผลิตที่ส่งต่อ', 'เกณฑ์ผ่านและปลายทางของแต่ละรายการ');
    if (io.outputs.length) table([[1, 1, '#', '#'], [2, 3, 'item', 'รายการ'], [4, 4, 'qty', 'จำนวน / สเปก'], [5, 5, 'criteria', 'เกณฑ์ผ่าน', 'ยังไม่กำหนด'], [6, 6, 'to', 'ส่งต่อไป', 'สิ้นสุดกระบวนการ']], io.outputs);
    else empty('ขั้นนี้ไม่มีผลผลิตส่งต่อ');
    // ---- 6 control ----
    section('จุดควบคุมและการจัดการ');
    var ctlRows = [['Control Item / KPI', d.control || ''], ['เกณฑ์คุณภาพ (Spec)', (d.qcSpec || []).filter(Boolean).join('\n')],
      ['ไม่ผ่านเกณฑ์ / ของเสีย', (d.io && d.io.reject) || d.byproducts || ''], ['แบบบันทึก / หลักฐาน', (d.io && d.io.record) || ''], ['สาธารณูปโภค', d.utilities || '']]
      .filter(function(r){ return r[1]; });
    if (ctlRows.length) ctlRows.forEach(function(r){ kv(r[0], r[1]); }); else empty('ยังไม่กำหนดจุดควบคุม');
    // ---- 7 plan / notes ----
    var planPairs = plan ? wiPlanPairs(plan) : [], sumPairs = d.summary ? wiSummaryPairs(d.summary) : [];
    if (planPairs.length || sumPairs.length || d.note) {
      section('ข้อมูลประกอบ');
      if (planPairs.length) { sub('ข้อมูลตามแผนการผลิต (Excel)'); planPairs.forEach(function(r){ kv(r[0], r[1]); }); }
      if (sumPairs.length) { sub('สรุปผลของรอบ (สรุป16-ตอน)'); sumPairs.forEach(function(r){ kv(r[0], r[1]); }); }
      if (d.note) { sub('หมายเหตุ'); put([[1, 6, d.note]]); }
    }
    // ---- last: revision history + sign-off ----
    section('ประวัติการแก้ไขและการลงนาม', '', 250);
    sub('ประวัติการแก้ไข');
    var revs = (d.revHistory || []).filter(function(r){ return r && (r.rev || r.date || r.change || r.by); });
    if (revs.length) table([[1, 2, 'rev', 'Rev.'], [3, 3, 'date', 'วันที่'], [4, 5, 'change', 'รายการแก้ไข'], [6, 6, 'by', 'ผู้แก้ไข']], revs);
    else empty('ยังไม่มีประวัติการแก้ไข');
    sub('การลงนาม');
    put([[1, 2, 'บทบาท', { bold: true, fill: HEAD }], [3, 4, 'ชื่อ — ตำแหน่ง / ลายมือชื่อ', { bold: true, fill: HEAD }], [5, 5, 'ลายมือชื่อ', { bold: true, fill: HEAD }], [6, 6, 'วันที่', { bold: true, fill: HEAD }]], 18);
    wiSignRows(d.sign).forEach(function(r){
      put([[1, 2, r.role, { bold: true }], [3, 4, r.name || '', {}], [5, 5, '', {}], [6, 6, r.date || '', {}]], 34);
    });

    ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.65, header: 0.25, footer: 0.3 } };
    var fx = function(t){ return String(t).replace(/&/g, '&&'); };
    ws.headerFooter.oddFooter = '&L&8' + fx((FLOW.bu || '') + ' · Work Instruction · ' + (key ? 'ขั้นที่ ' + key + ' ' : '') + name) +
      '&C&8' + fx(d.doc ? d.doc + (d.rev ? ' Rev.' + d.rev : '') : '') + '&R&8หน้า &P / &N';
    ws.views = [{ showGridLines: false }];
  }

  function exportWiXlsx(){
    var key = grid && grid.getAttribute('data-focus');
    var meta = deptMeta(key);
    if (!meta) return Promise.reject(new Error('ยังไม่ได้เลือกผังกระบวนการ'));
    var list = flowNodesInOrder(key);
    if (!list.length) return Promise.reject(new Error('ผังนี้ยังไม่มีกล่องให้ Export'));
    return loadExcelJsLib().then(function(){
      var now = new Date();
      var refOf = {};
      list.forEach(function(x, i){ refOf[x.node.id] = 'B' + (i < 9 ? '0' : '') + (i + 1); });
      var stepCols = wiColsFor(WI_STEP_COLS);
      var stepRows = [stepCols.map(function(c){ return c[1]; })];
      var inRows = [WI_IN_COLS.map(function(c){ return c[1]; })];
      var outRows = [WI_OUT_COLS.map(function(c){ return c[1]; })];
      var revRows = [WI_REV_COLS.map(function(c){ return c[1]; })];
      list.forEach(function(x){
        var n = x.node, io = wiIoOf(n), d = io.d, ov = n.detail_overrides || {};
        var role = roleById(n.role_id) || {};
        var stepNo = stepKeyOf(n) || '';
        var title = n.title || '';
        var val = {
          ref: refOf[n.id], step: stepNo, shape: WI_SHAPE_TH[n.shape] || n.shape, zone: x.zone.label, row: x.row,
          lane: role.name || '', title: title, meta: n.meta_text || '', loopTag: d.loopTag || '',
          // หน่วยงาน defaults to the chart's own name — only a typed-in one is worth carrying over
          dept: ov.dept || ''
        };
        stepRows.push(stepCols.map(function(c){
          if (c[0] in val) return val[c[0]];
          var v = getPath(d, c[0]);
          if (v == null) return '';
          if (Array.isArray(v)) return v.filter(Boolean).join('\n');
          return typeof v === 'object' ? '' : v;
        }));
        io.inputs.forEach(function(r){ inRows.push([refOf[n.id], stepNo, title, r.item || '', r.qty || '', r.criteria || '', r.check || '']); });
        io.outputs.forEach(function(r){ outRows.push([refOf[n.id], stepNo, title, r.item || '', r.qty || '', r.criteria || '', r.to || '']); });
        (d.revHistory || []).forEach(function(r){
          if (r && (r.rev || r.date || r.change || r.by)) revRows.push([refOf[n.id], stepNo, title, r.rev || '', r.date || '', r.change || '', r.by || '']);
        });
      });
      var connRows = [WI_CONN_COLS.map(function(c){ return c[1]; })];
      CONNECTIONS.forEach(function(c){
        if (!refOf[c.from_node_id] || !refOf[c.to_node_id]) return;
        connRows.push([refOf[c.from_node_id], refOf[c.to_node_id], c.label || '',
          (nodeById(c.from_node_id) || {}).title || '', (nodeById(c.to_node_id) || {}).title || '']);
      });
      var roleRows = [WI_ROLE_COLS.map(function(c){ return c[1]; })];
      ROLES.filter(function(r){ return r.dept === key; }).sort(function(a, b){ return a.seq - b.seq; })
        .forEach(function(r, i){ roleRows.push([i + 1, r.name || '', r.tag || '']); });
      var zoneRows = [WI_ZONE_COLS.map(function(c){ return c[1]; })];
      var usedZones = [];
      list.forEach(function(x){ if (usedZones.indexOf(x.zone) === -1) usedZones.push(x.zone); });
      usedZones.forEach(function(z, i){ zoneRows.push([i + 1, z.label || '']); });

      var wb = new window.ExcelJS.Workbook();
      wb.creator = 'ProcessCap'; wb.created = now;
      var used = {};
      function sheetName(base){
        var nm = String(base).replace(/[\\\/\?\*\[\]:]/g, ' ').replace(/\s+/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31).trim() || 'WI';
        var out = nm, i = 2;
        while (used[out.toLowerCase()]) { var suf = ' ' + i++; out = nm.slice(0, 31 - suf.length).trim() + suf; }
        used[out.toLowerCase()] = 1;
        return out;
      }
      var FONT = 'Tahoma';
      // ---- cover (read by Import: label in column A, value in column B) ----
      var wiList = list.filter(function(x){ return x.node.shape === 'process'; });
      var cover = wb.addWorksheet(sheetName('ผังกระบวนการ'));
      var info = [
        ['เอกสาร Work Instruction (WI) — ผังกระบวนการ', ''],
        ['รูปแบบไฟล์', WI_XLSX_FORMAT],
        ['BU', FLOW.bu || ''],
        ['ชื่อผังกระบวนการ', meta.label],
        ['เริ่มนับเลขขั้นที่', meta.firstStep],
        ['Export เมื่อ', wiStamp(now, true)],
        ['จำนวนเอกสาร WI', wiList.length + ' ฉบับ (1 แผ่นงานต่อ 1 กระบวนการ — แผ่น "WI …")'],
        ['', ''],
        ['วิธีใช้ไฟล์นี้', ''],
        ['แผ่นงาน WI', 'เอกสาร WI ของแต่ละกระบวนการ จัดหน้า A4 แนวตั้งพร้อมพิมพ์ — ใช้อ่าน/พิมพ์/ลงนาม (แก้ไขที่แผ่นนี้ไม่ถูกนำเข้ากลับเว็บ)'],
        ['แผ่นข้อมูล (ซ่อนอยู่)', 'ขั้นตอน / Input / Output / ประวัติการแก้ไข / เส้นเชื่อม / บทบาท / พื้นที่ — ข้อมูลต้นทางที่ Import อ่าน; คลิกขวาที่แท็บแผ่นงานแล้วเลือก "Unhide" (ยกเลิกการซ่อน) เพื่อแก้ไข'],
        ['ขั้นตอน', '1 แถว = 1 กล่องในผัง — "แถวที่" เลขเดียวกัน = อยู่ขั้นเดียวกัน (คนละบทบาทวางข้างกัน / บทบาทเดียวกันวางคู่ได้สูงสุด 2 กล่อง) — "ขั้นที่" ระบบนับให้เองจากกล่องรูปแบบกระบวนการ'],
        ['Input / Output / ประวัติการแก้ไข', 'หลายแถวต่อกล่องได้ อ้างกล่องด้วย "รหัสกล่อง" จากแผ่นขั้นตอน — คอลัมน์ "(อ้างอิง)" ไว้อ่านอย่างเดียว ไม่ถูกนำเข้า'],
        ['เส้นเชื่อม', 'ลูกศรจากกล่องหนึ่งไปอีกกล่อง อ้างด้วยรหัสกล่อง'],
        ['บทบาท / พื้นที่', 'ลำดับของเลน และรายชื่อพื้นที่ — พื้นที่ที่ชื่อตรงกับพื้นที่ที่มีบนเว็บแล้วจะใช้ร่วมกัน'],
        ['Import', 'ปุ่ม Import WI ในโหมดแก้ไขของหน้าผังกระบวนการ สร้างไฟล์นี้เป็น "ผังใหม่" (แท็บใหม่) — มีผลบนเว็บเมื่อกดบันทึก'],
        ['ข้อความหลายบรรทัด', 'ในช่องเดียวกด Alt+Enter เพื่อขึ้นบรรทัดใหม่ (ขั้นตอนปฏิบัติงาน / พารามิเตอร์ / Spec / คำนิยาม / เอกสารอ้างอิง = 1 บรรทัดต่อ 1 รายการ)']
      ];
      cover.getColumn(1).width = 32; cover.getColumn(2).width = 100;
      info.forEach(function(r, i){
        var row = cover.addRow(r);
        row.getCell(1).font = { name: FONT, size: i === 0 ? 14 : 10, bold: true, color: { argb: i === 0 ? 'FF1E3A5F' : 'FF334155' } };
        row.getCell(2).font = { name: FONT, size: 10 };
        row.getCell(1).alignment = { vertical: 'top', wrapText: true };
        row.getCell(2).alignment = { vertical: 'top', wrapText: true, horizontal: 'left' };
        if (r[0] === 'วิธีใช้ไฟล์นี้') row.getCell(1).font = { name: FONT, size: 11, bold: true, color: { argb: 'FF1E3A5F' } };
        if (r[1] && String(r[1]).length > 90) row.height = Math.ceil(String(r[1]).length / 90) * 14 + 4;
      });
      cover.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
      // ---- one printable WI per process box ----
      wiList.forEach(function(x){
        var n = x.node, st = stepKeyOf(n);
        var ws = wb.addWorksheet(sheetName('WI ' + (st ? st + ' ' : '') + (wiTitle(n.title) || n.title || refOf[n.id])));
        wiFillSheet(ws, x, { flowLabel: meta.label });
      });
      // ---- data sheets (hidden) ----
      function dataSheet(name, rows, cols){
        var ws = wb.addWorksheet(sheetName(name), { state: 'hidden' });
        ws.addRows(rows);
        cols.forEach(function(c, i){ ws.getColumn(i + 1).width = c[2] || 14; });
        var hr = ws.getRow(1);
        hr.eachCell(function(cell){
          cell.font = { name: FONT, size: 10, bold: true };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3EBF5' } };
          cell.alignment = { vertical: 'middle', wrapText: true };
        });
        for (var r = 2; r <= rows.length; r++) ws.getRow(r).eachCell({ includeEmpty: false }, function(cell){
          cell.font = { name: FONT, size: 10 };
          cell.alignment = { vertical: 'top', wrapText: true };
        });
        ws.views = [{ state: 'frozen', ySplit: 1 }];
      }
      dataSheet('ขั้นตอน', stepRows, stepCols);
      dataSheet('Input', inRows, WI_IN_COLS);
      dataSheet('Output', outRows, WI_OUT_COLS);
      dataSheet('ประวัติการแก้ไข', revRows, WI_REV_COLS);
      dataSheet('เส้นเชื่อม', connRows, WI_CONN_COLS);
      dataSheet('บทบาท', roleRows, WI_ROLE_COLS);
      dataSheet('พื้นที่', zoneRows, WI_ZONE_COLS);
      return wb.xlsx.writeBuffer();
    }).then(function(buf){
      // ASCII-only file name: BU102_WI_Main_2026-11-11.xlsx
      var fname = (FLOW.bu || 'BU') + '_WI_' + wiFileKey(key) + '_' + wiStamp(new Date()) + '.xlsx';
      var blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      setTimeout(function(){ a.remove(); URL.revokeObjectURL(a.href); }, 4000);
    });
  }
  window.pslExportWiXlsx = exportWiXlsx;

  // reads a WI workbook into {label, firstStep, roles, zones, boxes, conns, errors, warnings} — pure,
  // nothing is changed until applyWiImport()
  function parseWiWorkbook(wb, fileName){
    var X = window.XLSX, errors = [], warnings = [];
    function findSheet(names){
      var keys = Object.keys(wb.Sheets);
      for (var i = 0; i < names.length; i++) {
        var want = names[i].toLowerCase();
        var hit = keys.filter(function(k){ return k.trim().toLowerCase() === want; })[0];
        if (hit) return wb.Sheets[hit];
      }
      return null;
    }
    function table(names, cols){
      var ws = findSheet(names);
      if (!ws) return null;
      var aoa = X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false, blankrows: false });
      if (!aoa.length) return [];
      var dict = {};
      cols.forEach(function(c){ dict[wiHeadKey(c[1])] = c[0]; });
      var colKey = aoa[0].map(function(h){
        var k = wiHeadKey(h);
        if (!k) return null;
        if (dict[k]) return dict[k];
        var a = WI_HEAD_ALIAS[k];
        return a && cols.some(function(c){ return c[0] === a; }) ? a : null;
      });
      return aoa.slice(1).map(function(r, i){
        var o = { _row: i + 2 };
        colKey.forEach(function(k, ci){
          if (!k || o[k] != null && o[k] !== '') return;
          o[k] = String(r[ci] == null ? '' : r[ci]).replace(/\r\n?/g, '\n').trim();
        });
        return o;
      }).filter(function(o){ return Object.keys(o).some(function(k){ return k !== '_row' && o[k]; }); });
    }
    // header sheet: label in column A, value in column B
    var info = {};
    var infoWs = findSheet(['ผังกระบวนการ', 'ข้อมูล', 'info']);
    if (infoWs) X.utils.sheet_to_json(infoWs, { header: 1, defval: '', raw: false }).forEach(function(r){
      var k = wiHeadKey(r[0]);
      if (k && info[k] == null) info[k] = String(r[1] == null ? '' : r[1]).trim();
    });
    var allStepCols = WI_STEP_COLS; // any BU's columns are read, whatever this page's profile
    var steps = table(['ขั้นตอน', 'steps'], allStepCols);
    if (!steps) { errors.push('ไม่พบแผ่นงาน "ขั้นตอน" — ใช้ไฟล์ที่ Export WI จากหน้านี้เป็นเทมเพลต'); return { errors: errors, warnings: warnings }; }
    steps = steps.filter(function(s){
      if (s.title) return true;
      warnings.push('แผ่นขั้นตอน แถว ' + s._row + ': ไม่มีชื่อบนกล่อง — ข้าม');
      return false;
    });
    if (!steps.length) { errors.push('แผ่นงาน "ขั้นตอน" ไม่มีกล่องที่มีชื่อเลย'); return { errors: errors, warnings: warnings }; }

    var roleRows = table(['บทบาท', 'roles'], WI_ROLE_COLS) || [];
    var zoneRows = table(['พื้นที่', 'zones'], WI_ZONE_COLS) || [];
    var roles = [], zones = [];
    function addUnique(arr, name, extra){
      name = String(name || '').trim();
      if (!name) return null;
      var hit = arr.filter(function(x){ return x.name === name; })[0];
      if (!hit) { hit = Object.assign({ name: name }, extra || {}); arr.push(hit); }
      return hit;
    }
    roleRows.slice().sort(function(a, b){ return (parseFloat(a.seq) || 0) - (parseFloat(b.seq) || 0); })
      .forEach(function(r){ addUnique(roles, r.name, { tag: r.tag || null }); });
    zoneRows.slice().sort(function(a, b){ return (parseFloat(a.seq) || 0) - (parseFloat(b.seq) || 0); })
      .forEach(function(z){ addUnique(zones, z.name); });

    function parseShape(v){
      v = String(v || '').trim().toLowerCase();
      if (!v) return 'process';
      if (/ตัดสินใจ|decision|เพชร/.test(v)) return 'decision';
      if (/เริ่ม|สิ้นสุด|จบ|terminator|start|end/.test(v)) return 'terminator';
      return 'process';
    }
    var refs = {}, boxes = [];
    steps.forEach(function(s, i){
      var ref = s.ref || ('ROW' + s._row);
      if (refs[ref]) { errors.push('รหัสกล่อง "' + ref + '" ซ้ำ (แถว ' + refs[ref]._row + ' และ ' + s._row + ')'); return; }
      var lane = addUnique(roles, s.lane || (roles[0] && roles[0].name) || 'ผู้ปฏิบัติงาน');
      var zone = addUnique(zones, s.zone || (zones[0] && zones[0].name) || 'พื้นที่ปฏิบัติงาน');
      var rowNum = parseFloat(s.row);
      var ov = { wiImport: true };
      allStepCols.forEach(function(c){
        var k = c[0];
        if (['ref', 'step', 'shape', 'zone', 'row', 'lane', 'title', 'meta'].indexOf(k) !== -1) return;
        var v = s[k];
        if (!v) return;
        if (c[4]) v = v.split('\n').map(function(x){ return x.replace(/^\s*(?:\d+[.)]|[-•])\s*/, '').trim(); }).filter(Boolean);
        else if ((k === 'duration' || k === 'dayStart') && /^-?\d+(?:\.\d+)?$/.test(v.replace(/,/g, ''))) v = parseFloat(v.replace(/,/g, ''));
        setPath(ov, k, v);
      });
      var box = { ref: ref, _row: s._row, order: i, shape: parseShape(s.shape), title: s.title.slice(0, 200), meta: s.meta || null,
        lane: lane, zone: zone, rowNum: isNaN(rowNum) ? null : rowNum, ov: ov };
      refs[ref] = box;
      boxes.push(box);
    });
    function ioRows(names, cols, field){
      (table(names, cols) || []).forEach(function(r){
        var box = refs[r.ref];
        if (!box) { warnings.push('แผ่น ' + names[0] + ' แถว ' + r._row + ': ไม่พบรหัสกล่อง "' + (r.ref || '') + '" — ข้าม'); return; }
        var row = {};
        cols.forEach(function(c){ if (['ref', 'step', 'title'].indexOf(c[0]) === -1 && r[c[0]]) row[c[0]] = r[c[0]]; });
        if (!Object.keys(row).length) return;
        box.ov.io = box.ov.io || {};
        (box.ov.io[field] = box.ov.io[field] || []).push(row);
      });
    }
    ioRows(['Input'], WI_IN_COLS, 'inputs');
    ioRows(['Output'], WI_OUT_COLS, 'outputs');
    (table(['ประวัติการแก้ไข', 'revisions'], WI_REV_COLS) || []).forEach(function(r){
      var box = refs[r.ref];
      if (!box) { warnings.push('แผ่น ประวัติการแก้ไข แถว ' + r._row + ': ไม่พบรหัสกล่อง "' + (r.ref || '') + '" — ข้าม'); return; }
      var row = {};
      ['rev', 'date', 'change', 'by'].forEach(function(k){ if (r[k]) row[k] = r[k]; });
      if (Object.keys(row).length) (box.ov.revHistory = box.ov.revHistory || []).push(row);
    });
    var conns = [], seen = {};
    (table(['เส้นเชื่อม', 'connections'], WI_CONN_COLS) || []).forEach(function(r){
      var a = refs[r.from], b = refs[r.to];
      if (!a || !b) { warnings.push('แผ่นเส้นเชื่อม แถว ' + r._row + ': ไม่พบรหัสกล่อง "' + (!a ? r.from : r.to) + '" — ข้าม'); return; }
      if (a === b || seen[a.ref + '>' + b.ref]) return;
      seen[a.ref + '>' + b.ref] = 1;
      conns.push({ from: a, to: b, label: r.label || null });
    });
    // rows: boxes with the same แถวที่ in the same Section share a row; no number = its own row
    zones.forEach(function(z){
      var inZ = boxes.filter(function(b){ return b.zone === z; });
      var keyed = inZ.map(function(b){ return { b: b, k: b.rowNum != null ? b.rowNum : 1e9 + b.order }; })
        .sort(function(p, q){ return p.k - q.k || p.b.order - q.b.order; });
      var ro = -1, last = null;
      keyed.forEach(function(p){
        if (p.k !== last) { ro++; last = p.k; }
        p.b.row_order = ro;
      });
      // at most 2 boxes per lane per row (a step-pair); a 3rd is an error
      var count = {};
      inZ.forEach(function(b){
        var k = b.row_order + '|' + b.lane.name;
        b.slot = count[k] || 0;
        count[k] = b.slot + 1;
        if (b.slot === 2) errors.push('พื้นที่ "' + z.name + '" แถวที่ ' + (b.rowNum != null ? b.rowNum : '-') + ' บทบาท "' + b.lane.name + '" มีกล่องเกิน 2 กล่อง (แถว ' + b._row + ')');
      });
    });
    var label = (info[wiHeadKey('ชื่อผังกระบวนการ')] || String(fileName || '').replace(/\.[^.]+$/, '') || 'ผังจาก WI').slice(0, 80);
    var fs = parseInt(info[wiHeadKey('เริ่มนับเลขขั้นที่')], 10);
    return { label: label, firstStep: fs >= 1 && fs <= 99 ? fs : 1, roles: roles, zones: zones, boxes: boxes, conns: conns,
      errors: errors, warnings: warnings };
  }

  function applyWiImport(p){
    materializeFlows();
    var key = newFlowKey();
    var labels = flowList().map(function(f){ return f.label; });
    var label = p.label;
    for (var k = 1; labels.indexOf(label) !== -1; k++) label = p.label + ' (นำเข้า' + (k > 1 ? ' ' + k : '') + ')';
    FLOWS.push({ key: key, label: label, seq: FLOWS.reduce(function(m, f){ return Math.max(m, f.seq); }, -1) + 1, first_step: p.firstStep });
    p.roles.forEach(function(r, i){
      var role = { id: nextRoleId(), dept: key, name: r.name.slice(0, 80), tag: r.tag || null, seq: i };
      ROLES.push(role);
      r.id = role.id;
    });
    var norm = function(s){ return String(s || '').replace(/\s+/g, ' ').trim(); };
    p.zones.forEach(function(z){
      var hit = ZONES.filter(function(x){ return norm(x.label) === norm(z.name); })[0];
      if (!hit) {
        hit = { id: nextZoneId(), label: z.name.slice(0, 80), seq: ZONES.length ? Math.max.apply(null, ZONES.map(function(x){ return x.seq; })) + 1 : 0 };
        ZONES.push(hit);
      }
      z.id = hit.id;
    });
    var suffix = key.replace(/^f-/, '');
    p.boxes.forEach(function(b, i){
      b.id = 'node-wi-' + suffix + '-' + (i + 1);
      NODES.push({ id: b.id, role_id: b.lane.id, zone_id: b.zone.id, row_order: b.row_order, slot: b.slot,
        shape: b.shape, title: b.title, meta_text: b.meta, detail_overrides: b.ov });
    });
    p.conns.forEach(function(c, i){
      CONNECTIONS.push({ id: 'conn-wi-' + suffix + '-' + (i + 1), from_node_id: c.from.id, to_node_id: c.to.id, label: c.label, route: null, label_dx: null });
    });
    markDirty();
    window.setFocus(key);
    return label;
  }

  function importWiXlsx(file){
    if (!procCanEdit()) return Promise.reject(new Error('ต้องอยู่ในโหมดแก้ไขก่อน'));
    return loadXlsxLib().then(function(){
      return new Promise(function(resolve, reject){
        var fr = new FileReader();
        fr.onload = function(){ resolve(fr.result); };
        fr.onerror = function(){ reject(new Error('อ่านไฟล์ไม่ได้')); };
        fr.readAsArrayBuffer(file);
      });
    }).then(function(buf){
      var wb;
      try { wb = window.XLSX.read(new Uint8Array(buf), { type: 'array' }); }
      catch (e) { throw new Error('ไฟล์นี้ไม่ใช่ไฟล์ Excel ที่อ่านได้'); }
      var p = parseWiWorkbook(wb, file.name);
      var warn = p.warnings.length ? '\n\nข้อควรทราบ (' + p.warnings.length + '):\n- ' + p.warnings.slice(0, 8).join('\n- ') +
        (p.warnings.length > 8 ? '\n- … อีก ' + (p.warnings.length - 8) + ' รายการ' : '') : '';
      if (p.errors.length) {
        alert('นำเข้าไม่ได้ — แก้ไฟล์แล้วลองใหม่:\n- ' + p.errors.slice(0, 10).join('\n- ') + warn);
        return null;
      }
      var newZones = p.zones.filter(function(z){
        return !ZONES.some(function(x){ return String(x.label || '').replace(/\s+/g, ' ').trim() === z.name; });
      }).length;
      var procs = p.boxes.filter(function(b){ return b.shape === 'process'; }).length;
      if (!confirm('นำเข้า WI เป็นผังใหม่ "' + p.label + '"?\n\n' +
        'กล่อง ' + p.boxes.length + ' กล่อง (กระบวนการ ' + procs + ') · บทบาท ' + p.roles.length + ' · เส้นเชื่อม ' + p.conns.length +
        (newZones ? ' · พื้นที่ใหม่ ' + newZones : '') +
        '\nผังเดิมไม่ถูกแตะ — มีผลบนเว็บเมื่อกด "บันทึก" (ก่อนบันทึก รีเฟรชหน้าเพื่อยกเลิกได้)' + warn)) return null;
      return applyWiImport(p);
    });
  }
  window.pslImportWiXlsx = importWiXlsx;

  // Export PDF's extra pages: every process box of the chart with what it takes in and hands on
  // (the same Input/Output rows as its WI document)
  function wiIoReportHtml(key){
    var list = flowNodesInOrder(key).filter(function(x){ return x.node.shape === 'process'; });
    if (!list.length) return '';
    var meta = deptMeta(key);
    var html = '<header class="wi-head"><div class="wi-head-top"><div>' +
      '<span class="wi-kicker">Input / Output ของแต่ละกระบวนการ · ' + esc(FLOW.bu || '') + '</span>' +
      '<h3 class="wi-title">' + esc(meta ? meta.label : '') + '</h3></div></div></header>';
    list.forEach(function(x){
      var n = x.node, io = wiIoOf(n);
      var key2 = stepKeyOf(n);
      var role = roleById(n.role_id) || {};
      html += wiSection(key2 || '–', wiTitle(n.title) || n.title || '', [role.name, x.zone.label].filter(Boolean).join(' · '),
        '<div class="wi-sub-k">Input — สิ่งที่รับเข้า</div>' +
        wiTable([['item', 'รายการ'], ['qty', 'จำนวน / สเปก'], ['criteria', 'เกณฑ์รับเข้า', 'ยังไม่กำหนด']], io.inputs, 'ไม่มีรายการรับเข้า') +
        '<div class="wi-sub-k">Output — ผลผลิตที่ส่งต่อ</div>' +
        wiTable([['item', 'รายการ'], ['qty', 'จำนวน / สเปก'], ['criteria', 'เกณฑ์ผ่าน', 'ยังไม่กำหนด'], ['to', 'ส่งต่อไป', 'สิ้นสุดกระบวนการ']],
          io.outputs, 'ไม่มีผลผลิตส่งต่อ'));
    });
    return html;
  }
  window.pslWiIoReportHtml = wiIoReportHtml;

  function closeBoxDetail(){
    document.getElementById('box-detail-overlay').hidden = true;
    document.body.style.overflow = '';
  }
  function handleBoxDetailOverlayClick(evt){
    if (evt.target === evt.currentTarget) closeBoxDetail();
  }
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Escape') return;
    if (!document.getElementById('kebab-menu').hidden) { closeKebabMenu(); return; }
    if (!document.getElementById('edit-overlay').hidden) { closeEditModal(); return; }
    if (closeWiModal()) return;
    var ov = document.getElementById('box-detail-overlay');
    if (!ov.hidden) closeBoxDetail();
  });

  /* ---------- editing a Process box ---------- */

  var editingNodeId = null;

  var SHAPES = ['process', 'terminator', 'decision'];
  var SHAPE_OPTIONS = [
    { value:'process', label:'กล่องกระบวนการ (Process)' },
    { value:'terminator', label:'จุดเริ่มต้น/สิ้นสุด (Terminator)' },
    { value:'decision', label:'จุดตัดสินใจ (Decision)' }
  ];
  window.pslShapeOptions = SHAPE_OPTIONS;

  // `basic:true` marks the fields that make sense on EVERY shape, including terminator
  // (start/end) and decision boxes — not just process steps. openEditModal() shows the full
  // list for shape 'process' but only the basic-marked fields otherwise (per user request:
  // start/end boxes should be able to edit name + a basic description, without the full
  // battery of Process-only fields like formula/equipment/quantities that don't apply to them)
  var DETAIL_PROFILE = FLOW.detailProfile || 'lab';
  // ฟอร์ม "แก้ไขข้อมูล" เรียงตามหัวข้อของเอกสาร WI ใน "ดูรายละเอียด" (openBoxDetail) — ผู้ใช้สั่ง 2026-10-22
  // ("ให้อ้างอิงเป็นหัวข้อตาม Modal ดูรายละเอียด … ข้อมูลจะออกเป็นเอกสาร WI"): `wi` = เลขหัวข้อ (หรือ 'head' =
  // หัวเอกสาร), `collapsed` = พับไว้ (แผน Excel). ฟิลด์เดิมที่ WI ไม่แสดง (title ชื่อเต็ม — WI ใช้ชื่อบนกล่อง, equipment.type, bottlesFrom/qtyTo/unit/
  // rate, วัตถุดิบ/ผลผลิตของโรงงาน) ไม่อยู่ในฟอร์มแล้ว — ค่าที่เคยบันทึกยังเก็บไว้ (saveEditModal)
  var IO_IN_FIELD = { key:'io.inputs', label:'รายการที่รับเข้า', type:'rows', wide:true,
    cols:[['item', 'รายการ'], ['qty', 'จำนวน / สเปก'], ['criteria', 'เกณฑ์รับเข้า'], ['check', 'วิธีตรวจ / ผู้ตรวจ']],
    hint:'ตั้งต้นจากเส้นเชื่อมในผังและแผนการผลิต — ลบทุกแถว = กลับไปใช้ค่าอัตโนมัติ' };
  var IO_OUT_FIELD = { key:'io.outputs', label:'ผลผลิตที่ส่งต่อ', type:'rows', wide:true,
    cols:[['item', 'รายการ'], ['qty', 'จำนวน / สเปก'], ['criteria', 'เกณฑ์ผ่าน'], ['to', 'ส่งต่อไป']],
    hint:'ตั้งต้นจากแผนการผลิตของขั้นนี้และเส้นเชื่อมออก — ลบทุกแถว = กลับไปใช้ค่าอัตโนมัติ' };
  var ON_CHART_GROUP = { title:'แสดงบนผังกระบวนการ', fields:[
    { key:'shape', label:'รูปแบบสัญลักษณ์', type:'select', options:SHAPE_OPTIONS, basic:true },
    { key:'boxLabel', label:'ชื่อบนกล่อง', type:'text', basic:true },
    { key:'boxMeta', label:'ข้อมูลย่อบนกล่อง (หรือข้อความแบ่งสัดส่วน ถ้าเป็นจุดตัดสินใจ)', type:'text', wide:true, hint:'เช่น 45 วัน · M2 · 4oz', basic:true },
    { key:'loopTag', label:'แท็กสีม่วงบนกล่อง', type:'text', wide:true, hint:'เช่น ↺ กลับไปขั้นที่ 6 — เว้นว่าง = ไม่แสดงแท็ก', basic:true }
  ]};
  var NOTE_GROUP = { wi:5, title:'ข้อมูลประกอบ', fields:[
    { key:'note', label:'หมายเหตุ', type:'textarea', wide:true, basic:true }
  ]};
  // หัวข้อมาตรฐานของเอกสาร WI ที่เพิ่มตามคำสั่งผู้ใช้ 2026-11-11 ("Export ออกมาไม่เหมือน WI"): วัตถุประสงค์+ขอบเขต,
  // Rev.+วันที่บังคับใช้+ประวัติการแก้ไข, ลงนาม จัดทำ/ตรวจสอบ/อนุมัติ, คำนิยาม+เอกสารอ้างอิง — เก็บใน detail_overrides ทุก BU
  var REV_FIELD = { key:'rev', label:'Rev. (ฉบับที่)', type:'text', hint:'เช่น 00, 01' };
  var EFFECTIVE_FIELD = { key:'effectiveDate', label:'วันที่บังคับใช้', type:'text', hint:'เช่น 01/12/2026' };
  var OBJ_GROUP = { wi:'obj', title:'วัตถุประสงค์และขอบเขต', fields:[
    { key:'purpose', label:'วัตถุประสงค์', type:'textarea', wide:true, hint:'ทำขั้นตอนนี้เพื่ออะไร' },
    { key:'scope', label:'ขอบเขต', type:'textarea', wide:true, hint:'ใช้กับงาน/พื้นที่/ผลิตภัณฑ์ใด และเริ่ม–จบที่จุดไหน' }
  ]};
  var DEF_GROUP = { wi:'def', title:'คำนิยามและเอกสารอ้างอิง', fields:[
    { key:'definitions', label:'คำนิยาม', type:'textarea', wide:true, list:true, hint:'1 บรรทัด = 1 คำ รูปแบบ  คำ = ความหมาย' },
    { key:'references', label:'เอกสารอ้างอิง', type:'textarea', wide:true, list:true, hint:'1 บรรทัด = 1 รายการ เช่น WI-102-05 การเตรียมอาหารเพาะเลี้ยง' }
  ]};
  var REV_GROUP = { wi:'rev', title:'ประวัติการแก้ไข', fields:[
    { key:'revHistory', label:'ประวัติการแก้ไขเอกสาร', type:'rows', wide:true,
      cols:[['rev', 'Rev.'], ['date', 'วันที่'], ['change', 'รายการแก้ไข'], ['by', 'ผู้แก้ไข']],
      hint:'เพิ่มแถวทุกครั้งที่ออกฉบับใหม่' }
  ]};
  var SIGN_GROUP = { wi:'rev', title:'การลงนาม', fields:[
    { key:'sign.prepared', label:'ผู้จัดทำ (ชื่อ — ตำแหน่ง)', type:'text' },
    { key:'sign.preparedDate', label:'วันที่จัดทำ', type:'text' },
    { key:'sign.reviewed', label:'ผู้ตรวจสอบ (ชื่อ — ตำแหน่ง)', type:'text' },
    { key:'sign.reviewedDate', label:'วันที่ตรวจสอบ', type:'text' },
    { key:'sign.approved', label:'ผู้อนุมัติ (ชื่อ — ตำแหน่ง)', type:'text' },
    { key:'sign.approvedDate', label:'วันที่อนุมัติ', type:'text' }
  ]};
  var LAB_EDIT_GROUPS = [
    ON_CHART_GROUP,
    { wi:'head', title:'หัวเอกสาร', fields:[
      { key:'doc', label:'เลขที่เอกสาร', type:'text', hint:'เช่น WI-102-06' },
      { key:'dept', label:'หน่วยงาน', type:'text' },
      { key:'io.responsible', label:'ผู้รับผิดชอบ', type:'text', hint:'เช่น เจ้าหน้าที่แลป / หัวหน้าแลป' },
      { key:'duration', label:'ระยะเวลา (วัน)', type:'number' },
      { key:'dayStart', label:'เริ่มวันที่ (ของกระบวนการ)', type:'number' },
      { key:'formula', label:'สูตรอาหาร / สูตรดิน', type:'text' },
      REV_FIELD, EFFECTIVE_FIELD
    ]},
    { wi:1, title:'Input — สิ่งที่รับเข้าขั้นตอน', fields:[IO_IN_FIELD] },
    { wi:2, title:'ขั้นตอนปฏิบัติงาน', fields:[
      { key:'steps', label:'ขั้นตอนย่อย', type:'textarea', wide:true, list:true, hint:'1 บรรทัด = 1 ขั้นตอน (เรียงตามลำดับที่ทำ)' },
      { key:'equipment.name', label:'อุปกรณ์', type:'text' },
      { key:'equipment.size', label:'ขนาดภาชนะ/อุปกรณ์', type:'text' },
      { key:'layout', label:'การจัดวาง / พื้นที่', type:'text', wide:true },
      { key:'params', label:'พารามิเตอร์ควบคุม', type:'textarea', wide:true, list:true, hint:'1 บรรทัด = 1 ค่า เช่น อุณหภูมิห้อง 25±2°C' },
      { key:'safety', label:'ความปลอดภัย / PPE', type:'text', wide:true }
    ]},
    { wi:3, title:'Output — ผลผลิตที่ส่งต่อ', fields:[IO_OUT_FIELD] },
    { wi:4, title:'จุดควบคุมและการจัดการ', fields:[
      { key:'control', label:'Control Item / KPI', type:'textarea', wide:true },
      { key:'io.reject', label:'ไม่ผ่านเกณฑ์ / ของเสีย', type:'textarea', wide:true, hint:'เช่น ขวดปนเปื้อน → นึ่งฆ่าเชื้อแล้วทิ้ง บันทึกสาเหตุในหน้า LAB' },
      { key:'io.record', label:'แบบบันทึก / หลักฐาน', type:'text', wide:true, hint:'เช่น บันทึกย้ายขั้นในหน้า LAB' }
    ]},
    NOTE_GROUP,
    // Excel plan figures (process-plan.js) — editable here; only the values that differ from
    // the sheet are stored in detail_overrides (see saveEditModal), so untouched ones keep
    // following the Excel file when it's regenerated
    { wi:5, title:'ข้อมูลตามแผนการผลิต (Excel)', plan:true, collapsed:true, fields:[
      { key:'plan.containers', label:'จำนวนภาชนะ', type:'number' },
      { key:'plan.container', label:'หน่วยภาชนะ', type:'text' },
      { key:'plan.batch', label:'จำนวน batch', type:'number' },
      { key:'plan.perContainer', label:'จำนวนต่อภาชนะ', type:'number' },
      { key:'plan.qty', label:'จำนวนเนื้อเยื่อ/กล้า', type:'number' },
      { key:'plan.qtyUnit', label:'หน่วย (เนื้อเยื่อ/กล้า)', type:'text' },
      { key:'plan.share', label:'สัดส่วนที่แบ่งมา (%)', type:'number', pct:true },
      { key:'plan.yieldQty', label:'ผลผลิตหลังเร่งราก', type:'number' },
      { key:'plan.yieldUnit', label:'หน่วยผลผลิต', type:'text' },
      { key:'plan.changeBottle', label:'เปลี่ยนขวด', type:'text' },
      { key:'plan.changeFormula', label:'เปลี่ยนสูตรอาหาร', type:'text' },
      { key:'plan.equipment', label:'อุปกรณ์/พื้นที่', type:'text', wide:true },
      { key:'plan.station', label:'Station number', type:'text', numeric:true },
      { key:'plan.people', label:'จำนวนคน', type:'text', numeric:true },
      { key:'plan.hours', label:'จำนวนชั่วโมง', type:'text', numeric:true },
      { key:'plan.note', label:'หมายเหตุ (Excel)', type:'textarea', wide:true }
    ]},
    // the round totals (สรุป16-ตอน) shown on each process's start box only
    { wi:5, title:'สรุปผลของรอบ (Excel)', summary:true, fields:[
      { key:'summary.inputBatch', label:'Input (Batch)', type:'number', basic:true },
      { key:'summary.inputQty', label:'Input (Explant)', type:'number', basic:true },
      { key:'summary.stockQty', label:'Output — Stock (Explant)', type:'number', basic:true },
      { key:'summary.stockShare', label:'สัดส่วน Stock (%)', type:'number', pct:true, basic:true },
      { key:'summary.productionQty', label:'Output — Production (Explant)', type:'number', basic:true },
      { key:'summary.days', label:'ระยะเวลา (วัน)', type:'number', basic:true },
      { key:'summary.months', label:'ระยะเวลา (เดือน)', type:'number', basic:true },
      { key:'summary.years', label:'ระยะเวลา (ปี)', type:'number', basic:true }
    ]}
  ];
  // BU101 — pulp/fibre mill + packaging (FLOW_CONFIG.detailProfile = 'factory'): same WI
  // sections, but no bottles/varieties/media/Excel plan — throughput, machines, quality instead
  var FACTORY_EDIT_GROUPS = [
    { title:'แสดงบนผังกระบวนการ', fields:ON_CHART_GROUP.fields.map(function(f){
      if (f.key === 'boxMeta') return Object.assign({}, f, { hint:'เช่น 4 ชม./batch · 20 ตัน/วัน' });
      if (f.key === 'loopTag') return Object.assign({}, f, { hint:'เช่น ↺ ส่งกลับไปขั้นที่ 3 — เว้นว่าง = ไม่แสดงแท็ก' });
      return f;
    })},
    { wi:'head', title:'หัวเอกสาร', fields:[
      { key:'doc', label:'เลขที่เอกสาร (WI/SOP)', type:'text' },
      { key:'dept', label:'หน่วยงาน', type:'text' },
      { key:'io.responsible', label:'ผู้รับผิดชอบ', type:'text', hint:'เช่น หัวหน้ากะ / ช่างประจำเครื่อง' },
      { key:'cycleTime', label:'ระยะเวลา (Cycle time)', type:'text', hint:'เช่น 4 ชม./batch' },
      { key:'capacity', label:'กำลังการผลิต', type:'text', hint:'เช่น 20 ตัน/วัน' },
      REV_FIELD, EFFECTIVE_FIELD
    ]},
    { wi:1, title:'Input — สิ่งที่รับเข้าขั้นตอน', fields:[IO_IN_FIELD] },
    { wi:2, title:'ขั้นตอนปฏิบัติงาน', fields:[
      { key:'steps', label:'ขั้นตอนย่อย', type:'textarea', wide:true, list:true, hint:'1 บรรทัด = 1 ขั้นตอน (เรียงตามลำดับที่ทำ)' },
      { key:'equipment.name', label:'เครื่องจักร / อุปกรณ์', type:'text' },
      { key:'equipment.size', label:'ขนาด / กำลังเครื่อง', type:'text' },
      { key:'layout', label:'ไลน์ผลิต / พื้นที่', type:'text' },
      { key:'shift', label:'กะทำงาน', type:'text', hint:'เช่น 2 กะ × 12 ชม.' },
      { key:'params', label:'พารามิเตอร์ควบคุม', type:'textarea', wide:true, list:true, hint:'1 บรรทัด = 1 ค่า เช่น อุณหภูมิ 160–170°C' },
      { key:'safety', label:'ความปลอดภัย / PPE', type:'text', wide:true }
    ]},
    { wi:3, title:'Output — ผลผลิตที่ส่งต่อ', fields:[IO_OUT_FIELD] },
    { wi:4, title:'จุดควบคุมและการจัดการ', fields:[
      { key:'control', label:'Control Item / KPI', type:'textarea', wide:true },
      { key:'qcSpec', label:'เกณฑ์คุณภาพ (Spec)', type:'textarea', wide:true, list:true, hint:'1 บรรทัด = 1 เกณฑ์ เช่น ความชื้น ≤ 10%' },
      { key:'io.reject', label:'ไม่ผ่านเกณฑ์ / ของเสีย', type:'textarea', wide:true, hint:'เช่น น้ำดำ ส่งไปหม้อเผา' },
      { key:'io.record', label:'แบบบันทึก / หลักฐาน', type:'text' },
      { key:'utilities', label:'สาธารณูปโภค (น้ำ ไฟ ไอน้ำ)', type:'text' }
    ]},
    NOTE_GROUP
  ];
  // headings of the WI document sections (openBoxDetail) — the edit form uses the same ones
  // [title, sub, number shown] — the numbers match the WI document / Excel sheet (openBoxDetail, exportWiXlsx)
  var WI_FORM_SECTIONS = {
    head: ['หัวเอกสาร', 'ข้อมูลที่แสดงในตารางหัวเอกสาร WI', 'WI'],
    obj: ['วัตถุประสงค์และขอบเขต', '', '1'],
    def: ['คำนิยามและเอกสารอ้างอิง', '', '2'],
    1: ['Input — สิ่งที่รับเข้าขั้นตอน', 'เกณฑ์รับเข้าและวิธีตรวจของแต่ละรายการ', '3'],
    2: ['ขั้นตอนปฏิบัติงาน', '', '4'],
    3: ['Output — ผลผลิตที่ส่งต่อ', 'เกณฑ์ผ่านและปลายทางของแต่ละรายการ', '5'],
    4: ['จุดควบคุมและการจัดการ', '', '6'],
    5: ['ข้อมูลประกอบ', '', '7'],
    rev: ['ประวัติการแก้ไขและการลงนาม', 'ส่วนท้ายเอกสาร WI', '8']
  };
  var EDIT_GROUPS = DETAIL_PROFILE === 'factory' ? FACTORY_EDIT_GROUPS : LAB_EDIT_GROUPS;

  function getPath(obj, path){
    return path.split('.').reduce(function(o, k){ return (o == null) ? null : o[k]; }, obj);
  }
  function setPath(obj, path, value){
    var parts = path.split('.');
    var last = parts.pop();
    var target = parts.reduce(function(o, k){
      if (o[k] == null) o[k] = {};
      return o[k];
    }, obj);
    target[last] = value;
  }

  function closeKebabMenu(){
    var menu = document.getElementById('kebab-menu');
    menu.hidden = true;
    var open = document.querySelector('.kebab-btn[aria-expanded="true"]');
    if (open) open.setAttribute('aria-expanded', 'false');
  }

  function toggleKebabMenu(nodeId, btn){
    var menu = document.getElementById('kebab-menu');
    var wasOpen = !menu.hidden && btn.getAttribute('aria-expanded') === 'true';
    closeKebabMenu();
    if (wasOpen) return;

    var kNode = nodeById(nodeId);
    var isEdited = !!(kNode && kNode.detail_overrides);
    menu.innerHTML = '';
    function item(text, handler, danger){
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.textContent = text;
      if (danger) b.className = 'is-danger';
      b.addEventListener('click', function(){ closeKebabMenu(); handler(); });
      menu.appendChild(b);
    }
    item('ดูรายละเอียด', function(){ openBoxDetail(nodeId); });
    item('แก้ไขข้อมูล', function(){ openEditModal(nodeId); });
    item('ย้ายตำแหน่ง (Role/Zone/ขั้นตอน)', function(){
      if (window.pslOpenMoveDialog) window.pslOpenMoveDialog(nodeId);
    });
    if (isEdited) menu.appendChild(document.createElement('hr'));
    if (isEdited) item('คืนค่าเดิม', function(){ revertNode(nodeId); }, true);
    menu.appendChild(document.createElement('hr'));
    item('ลบกล่องนี้', function(){
      if (confirm('ลบกล่องนี้ออกจากผัง? การลบนี้ย้อนกลับไม่ได้')) window.pslRemoveBox(nodeId);
    }, true);

    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    var r = btn.getBoundingClientRect();
    var left = r.left + window.scrollX;
    var top = r.bottom + window.scrollY + 4;
    if (left + menu.offsetWidth > window.scrollX + document.documentElement.clientWidth - 8) {
      left = window.scrollX + document.documentElement.clientWidth - menu.offsetWidth - 8;
    }
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }

  document.addEventListener('click', function(evt){
    var menu = document.getElementById('kebab-menu');
    if (menu.hidden) return;
    if (!menu.contains(evt.target) && !evt.target.closest('.kebab-btn')) closeKebabMenu();
  });
  window.addEventListener('scroll', closeKebabMenu, true);

  function fieldInputId(key){ return 'edit-f-' + key.replace(/\./g, '-'); }
  function escAttr(v){ return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function wiEditRowHtml(cols, r){
    r = r || {};
    return '<div class="wi-edit-row">' + cols.map(function(c){
      return '<input type="text" data-col="' + c[0] + '" value="' + escAttr(r[c[0]]) + '" aria-label="' + escAttr(c[1]) + '">';
    }).join('') + '<button type="button" class="wi-edit-del" data-rows-del aria-label="ลบแถว">✕</button></div>';
  }
  function readRows(el){
    var cols = el.getAttribute('data-cols').split(',');
    var out = [];
    Array.prototype.forEach.call(el.querySelectorAll('.wi-edit-row:not(.is-head)'), function(row){
      var r = {}, any = false;
      cols.forEach(function(c){
        var inp = row.querySelector('[data-col="' + c + '"]');
        var v = inp ? inp.value.trim() : '';
        if (v) { r[c] = v; any = true; }
      });
      if (any) out.push(r);
    });
    return out;
  }
  function rowsKey(rows){
    return JSON.stringify((rows || []).map(function(r){
      var o = {}; Object.keys(r).sort().forEach(function(k){ if (r[k]) o[k] = String(r[k]).trim(); }); return o;
    }).filter(function(o){ return Object.keys(o).length; }));
  }
  document.addEventListener('click', function(e){
    var add = e.target.closest('[data-rows-add]');
    if (add) {
      var box = add.closest('.wi-edit-rows');
      var group = EDIT_GROUPS.reduce(function(a, g){ return a.concat(g.fields); }, []).filter(function(f){ return f.key === box.getAttribute('data-key'); })[0];
      if (!group) return;
      add.insertAdjacentHTML('beforebegin', wiEditRowHtml(group.cols, {}));
      var last = add.previousElementSibling.querySelector('input');
      if (last) last.focus();
      return;
    }
    var del = e.target.closest('[data-rows-del]');
    if (del) del.closest('.wi-edit-row').remove();
  });

  function openEditModal(nodeId){
    var n = nodeById(nodeId);
    if (!n) return;
    var rich = richDetailFor(n) || {};
    var d = JSON.parse(JSON.stringify(rich));
    // the "แสดงบนผังกระบวนการ"/shape fields always reflect the LIVE node (title/meta/shape are
    // their own always-current columns, not part of the rich-detail override blob) — everything
    // else in the form comes from richDetailFor() (detail_overrides || STAGE_DETAILS[id] || {})
    d.boxLabel = n.title;
    d.boxMeta = n.meta_text || '';
    d.shape = n.shape;
    editingNodeId = nodeId;
    document.getElementById('edit-node-id').textContent = nodeId;
    // a WI-imported box's content IS its detail_overrides — "คืนค่าเดิม" would wipe it, not restore anything
    document.getElementById('edit-reset-btn').hidden = !n.detail_overrides || !!n.detail_overrides.wiImport;

    // a terminator (start/end) or decision box only ever needs its name + a basic
    // description — the Process-only groups (formula/steps/equipment/quantities/etc.) never
    // applied to them in the first place, so hide those groups entirely rather than showing a
    // form full of fields with no meaning for this shape. Judged by the box's CURRENT shape at
    // open time — switching the shape dropdown mid-edit doesn't reshuffle the form live, same
    // as every other field here (only takes effect after re-opening once saved).
    var isBasicShape = n.shape !== 'process';
    var groupsToShow = EDIT_GROUPS.map(function(group){
      // the round summary belongs to a process's start box only (where the detail shows it)
      if (group.summary && !d.summary) return null;
      var fields = isBasicShape ? group.fields.filter(function(f){ return f.basic; }) : group.fields;
      if (!fields.length) return null;
      return Object.assign({}, group, { fields: fields });
    }).filter(Boolean);

    var body = document.getElementById('edit-body');
    var autoIO = wiDerivedIO(n, d);
    function fieldHtml(f){
        var raw = getPath(d, f.key);
        if (f.type === 'rows') {
          var rows = (Array.isArray(raw) && raw.length) ? raw : (autoIO[f.key.split('.')[1]] || []);
          return '<div class="edit-field is-wide"><label>' + f.label + '</label>' +
            '<div class="wi-edit-rows" id="' + fieldInputId(f.key) + '" data-key="' + f.key + '" data-cols="' + f.cols.map(function(c){ return c[0]; }).join(',') + '">' +
            '<div class="wi-edit-row is-head">' + f.cols.map(function(c){ return '<span>' + c[1] + '</span>'; }).join('') + '<span></span></div>' +
            rows.map(function(r){ return wiEditRowHtml(f.cols, r); }).join('') +
            '<button type="button" class="wi-edit-add" data-rows-add>+ เพิ่มแถว</button></div>' +
            (f.hint ? '<span class="hint">' + f.hint + '</span>' : '') + '</div>';
        }
        var value;
        if (f.list) value = (Array.isArray(raw) ? raw : (raw ? [raw] : [])).join('\n');
        else if (f.type === 'select') value = raw || f.options[0].value;
        else if (f.pct && raw != null && raw !== '') value = String(+(raw * 100).toFixed(6));
        else if (f.type === 'number' && typeof raw === 'number') value = String(+raw.toFixed(6));
        else value = (raw == null) ? '' : String(raw);
        var esc = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        var id = fieldInputId(f.key);
        var control;
        if (f.type === 'textarea') control = '<textarea id="' + id + '" data-key="' + f.key + '">' + esc + '</textarea>';
        else if (f.type === 'select') control = '<select id="' + id + '" data-key="' + f.key + '">' + f.options.map(function(o){
          return '<option value="' + o.value + '"' + (o.value === value ? ' selected' : '') + '>' + o.label + '</option>';
        }).join('') + '</select>';
        else control = '<input id="' + id + '" data-key="' + f.key + '" type="' + f.type + '" value="' + esc + '">';
        return '<div class="edit-field' + (f.wide ? ' is-wide' : '') + '">' +
          '<label for="' + id + '">' + f.label + '</label>' + control +
          (f.hint ? '<span class="hint">' + f.hint + '</span>' : '') + '</div>';
    }
    // same numbered headings as the WI document (wiSection); groups sharing a number (5 =
    // note + Excel plan + round summary) sit under one heading, the Excel plan folded away
    var prevWi = null;
    body.innerHTML = groupsToShow.map(function(group){
      var rowHtml = '<div class="edit-row">' + group.fields.map(fieldHtml).join('') + '</div>';
      var head = '';
      if (isBasicShape && group.wi) {
        // start/end/decision boxes: no WI sections, just a plain description block
        if (group.wi !== prevWi) head = '<div class="edit-group-title">รายละเอียดเบื้องต้น</div>';
      } else if (group.wi && group.wi !== prevWi) {
        var sec = WI_FORM_SECTIONS[group.wi];
        head = '<header class="wi-sec-head edit-sec-head"><span class="wi-sec-no">' + sec[2] + '</span>' +
          '<div><h4>' + sec[0] + '</h4>' + (sec[1] ? '<p>' + sec[1] + '</p>' : '') + '</div></header>';
      } else if (!group.wi) head = '<div class="edit-group-title">' + group.title + '</div>';
      var firstOfSec = group.wi !== prevWi;
      prevWi = group.wi;
      if (group.collapsed) {
        return head + '<details class="edit-group edit-fold"><summary>' + group.title + '</summary>' + rowHtml + '</details>';
      }
      var sub = (!firstOfSec && group.wi) ? '<div class="edit-sub-title">' + group.title + '</div>' : '';
      return '<div class="edit-group' + (group.wi && !isBasicShape ? ' is-wi' : '') + '">' + head + sub + rowHtml + '</div>';
    }).join('');

    document.getElementById('edit-overlay').hidden = false;
    document.body.style.overflow = 'hidden';
    var first = body.querySelector('input, textarea');
    if (first) first.focus();
  }

  function closeEditModal(){
    document.getElementById('edit-overlay').hidden = true;
    document.body.style.overflow = '';
    editingNodeId = null;
  }
  function handleEditOverlayClick(evt){
    if (evt.target === evt.currentTarget) closeEditModal();
  }

  function readEditForm(){
    // EDIT_GROUPS covers every STAGE_DETAILS-shaped field there is, so there's no need to
    // clone a baseline first — starting from {} and filling in exactly what the form has
    // produces the same complete shape (see saveEditModal(), which then splits this back
    // into the node's own title/meta/shape columns vs. its detail_overrides blob)
    var detail = {};
    var equipment = {};
    EDIT_GROUPS.forEach(function(group){
      group.fields.forEach(function(f){
        var el = document.getElementById(fieldInputId(f.key));
        if (!el) return;
        if (f.type === 'rows') { var rv = readRows(el); setPath(detail, f.key, rv.length ? rv : null); return; }
        var raw = el.value.trim();
        var value;
        if (f.list) {
          value = raw ? raw.split('\n').map(function(s){ return s.trim(); }).filter(Boolean) : [];
        } else if (f.type === 'number') {
          value = raw === '' ? null : Number(raw.replace(/,/g, ''));
          if (value != null && isNaN(value)) value = null;
          if (value != null && f.pct) value = +(value / 100).toFixed(8);
        } else if (f.numeric && raw !== '' && !isNaN(Number(raw.replace(/,/g, '')))) {
          value = Number(raw.replace(/,/g, '')); // e.g. Station 5400 stays a number, "120 ขวด/คน" stays text
        } else {
          value = raw === '' ? null : raw;
        }
        if (f.key.indexOf('equipment.') === 0) equipment[f.key.split('.')[1]] = value;
        else setPath(detail, f.key, value);
      });
    });
    var hasEquipment = Object.keys(equipment).some(function(k){ return equipment[k] != null; });
    detail.equipment = hasEquipment ? equipment : null;
    if (detail.boxLabel == null) detail.boxLabel = '';
    if (detail.boxMeta == null) detail.boxMeta = '';
    return detail;
  }

  function saveEditModal(){
    if (!editingNodeId) return;
    var nodeId = editingNodeId;
    var n = nodeById(nodeId);
    if (!n) { closeEditModal(); return; }
    var detail = readEditForm();
    n.title = detail.boxLabel || '';
    n.meta_text = detail.boxMeta || null;
    n.shape = detail.shape || 'process';
    var rich = Object.assign({}, detail);
    delete rich.boxLabel; delete rich.boxMeta; delete rich.shape;
    // plan/summary: store only what the editor actually changed vs the Excel figures (merged
    // field-by-field in richDetailFor), so the rest keeps following process-plan.js
    var base = baseDetailFor(n) || {};
    ['plan', 'summary'].forEach(function(k){
      if (!rich[k]) return;
      var b = base[k] || {}, diff = {};
      Object.keys(rich[k]).forEach(function(f){
        var v = rich[k][f], bv = b[f];
        var same = (v == null && (bv == null || bv === '')) ||
          (typeof v === 'number' && typeof bv === 'number' ? Math.abs(v - bv) <= 1e-6 * Math.max(1, Math.abs(bv)) : v === bv);
        if (!same) diff[f] = v;
      });
      var prev = n.detail_overrides && n.detail_overrides[k];
      if (prev) Object.keys(prev).forEach(function(f){ if (!(f in rich[k]) && !(f in diff)) diff[f] = prev[f]; });
      if (Object.keys(diff).length) rich[k] = diff; else delete rich[k];
    });
    // Input/Output rows the form prefilled from the chart + plan and nobody changed are not an
    // override — drop them so they keep following the connections/Excel plan
    if (rich.io) {
      var autoIO = wiDerivedIO(n, richDetailFor(n) || {});
      ['inputs', 'outputs'].forEach(function(k){
        if (rich.io[k] && rowsKey(rich.io[k]) === rowsKey(autoIO[k])) rich.io[k] = null;
      });
      if (isBlank(rich.io)) delete rich.io;
    }
    // emptied a tag that has a default (10A) → store '' so it stays hidden (see richDetailFor)
    if (rich.loopTag == null) {
      if (base.loopTag) rich.loopTag = ''; else delete rich.loopTag;
    }
    // keep saved values of fields this form doesn't show (fields dropped when the form was
    // reorganised around the WI sections, or the Process-only ones on a start/end box) —
    // otherwise opening and saving would silently wipe them
    var prevOv = n.detail_overrides || {};
    var shown = EDIT_GROUPS.reduce(function(a, g){ return a.concat(g.fields); }, [])
      .filter(function(f){ return document.getElementById(fieldInputId(f.key)); })
      .map(function(f){ return f.key; });
    Object.keys(prevOv).forEach(function(k){
      var sub = shown.filter(function(x){ return x.indexOf(k + '.') === 0; });
      if (shown.indexOf(k) >= 0) return;
      if (!sub.length) { if (!(k in rich) || rich[k] == null) rich[k] = prevOv[k]; return; }
      var pv = prevOv[k];
      if (!pv || typeof pv !== 'object' || Array.isArray(pv)) return;
      Object.keys(pv).forEach(function(f){
        if (sub.indexOf(k + '.' + f) >= 0 || pv[f] == null) return;
        if (!rich[k] || typeof rich[k] !== 'object') rich[k] = {};
        if (rich[k][f] == null) rich[k][f] = pv[f];
      });
    });
    n.detail_overrides = rich;
    markDirty();
    closeEditModal();
    render();
    if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
  }

  function resetEditForm(){
    if (!editingNodeId) return;
    var nodeId = editingNodeId;
    revertNode(nodeId);
    openEditModal(nodeId);
  }

  // "คืนค่าเดิม" only clears the rich-detail override back to STAGE_DETAILS[id] (or nothing,
  // for a custom node) — it does not also revert title/meta/shape, since there is no
  // independent "original" retained once Supabase is the single source of truth. A mis-edit
  // before publish is a page reload away; the JSON backup/restore feature covers post-publish.
  function revertNode(nodeId){
    var n = nodeById(nodeId);
    if (!n) return;
    n.detail_overrides = null;
    markDirty();
    render();
    if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
  }

  /* ---------- editable lanes, role names, Sections and edge labels ---------- */
  // render() builds fresh .lane-head/.phase-head markup (with data-role-id/data-zone
  // attributes) on every call, so this wiring is pure event delegation on #flow-grid plus
  // a small generic inline editor — none of it holds onto element references across a
  // re-render the way the old static-HTML version did.

  (function(){
    var grid = document.getElementById('flow-grid');
    // a BU without hasProcessDb (e.g. BU101 — not migrated yet) keeps its static "coming
    // soon" placeholder markup inert: none of this wiring should touch it or its ROLES/
    // ZONES arrays, which stay permanently empty for that page
    if (!grid || !FLOW.hasProcessDb) return;

    /* --- the small inline editor (also used by the add-role/add-Section/add-connection
       dialogs below and by the box-detail "แก้ไขข้อมูล" flow's siblings) --- */

    var editor = document.getElementById('inline-editor');
    var editorTarget = null;
    var editorOnDelete = null;

    // optional second field (Role name + its tag in one form) — built here instead of in each
    // page's #inline-editor markup so BU101/BU102 HTML stay untouched; hidden unless a caller
    // passes `second`, so every single-field caller (Section rename, edge label, org-chart's
    // renameLevel via window.pslOpenInlineEditor) behaves exactly as before
    var editorInput = editor.querySelector('input');
    var editorSecond = document.createElement('div');
    editorSecond.className = 'inline-editor-second';
    editorSecond.hidden = true;
    editorSecond.innerHTML = '<span class="inline-editor-hint"></span>' +
      '<input type="text" aria-label="ค่าที่ต้องการแก้ไข (ช่องที่ 2)">';
    editor.insertBefore(editorSecond, editor.querySelector('.inline-editor-actions'));
    var editorSecondInput = editorSecond.querySelector('input');

    // onDelete is optional — pass it to also offer a "ลบ" action (used for connector lines,
    // not for lane/Section renames, which never delete anything from here)
    // second (optional) = {value, hint}: onSave then receives (firstValue, secondValue)
    function openEditor(x, y, value, hint, onSave, onDelete, second){
      editor.querySelector('.inline-editor-hint').textContent = hint;
      var input = editorInput;
      input.value = value;
      editorTarget = onSave;
      editorOnDelete = onDelete || null;
      var delBtn = editor.querySelector('[data-act="delete"]');
      if (delBtn) delBtn.hidden = !onDelete;
      editorSecond.hidden = !second;
      if (second) {
        editorSecond.querySelector('.inline-editor-hint').textContent = second.hint || '';
        editorSecondInput.value = second.value || '';
      }
      editor.hidden = false;
      editor.style.left = Math.max(8, Math.min(x, window.scrollX + document.documentElement.clientWidth - 250)) + 'px';
      editor.style.top = y + 'px';
      input.focus();
      input.select();
    }
    function closeEditor(){ editor.hidden = true; editorTarget = null; editorOnDelete = null; }
    function commitEditor(){
      var fn = editorTarget, v1 = editorInput.value.trim();
      var v2 = editorSecond.hidden ? undefined : editorSecondInput.value.trim();
      closeEditor();
      if (fn) fn(v1, v2);
    }
    function deleteViaEditor(){
      var fn = editorOnDelete;
      closeEditor();
      if (fn) fn();
    }
    editor.querySelector('[data-act="save"]').addEventListener('click', commitEditor);
    editor.querySelector('[data-act="cancel"]').addEventListener('click', closeEditor);
    var editorDeleteBtn = editor.querySelector('[data-act="delete"]');
    if (editorDeleteBtn) editorDeleteBtn.addEventListener('click', deleteViaEditor);
    [editorInput, editorSecondInput].forEach(function(inp){
      inp.addEventListener('keydown', function(e){
        if (e.key === 'Enter') { e.preventDefault(); commitEditor(); }
        if (e.key === 'Escape') { e.preventDefault(); closeEditor(); }
      });
    });

    window.pslCloseInlineEditor = closeEditor;
    window.pslOpenInlineEditor = openEditor;

    /* --- wiring: Role (lane) and Section (zone) tool buttons, edge labels, edit-mode toggle --- */

    // box icon row (see render()): doc = ดูรายละเอียด; edit/connect/move/delete in แก้ไข mode
    grid.addEventListener('click', function(evt){
      var btn = evt.target.closest('.box-icon');
      if (!btn) return;
      evt.preventDefault();
      evt.stopPropagation();
      var box = btn.closest('[data-node-id]');
      if (!box) return;
      var nodeId = box.getAttribute('data-node-id');
      var act = btn.getAttribute('data-act');
      if (act === 'box-detail') { openBoxDetail(nodeId); return; }
      if (!procCanEdit()) return;
      if (act === 'box-edit') openEditModal(nodeId);
      else if (act === 'box-connect') { if (window.pslOpenAddConnDialog) window.pslOpenAddConnDialog(nodeId); }
      else if (act === 'box-move') { if (window.pslOpenMoveDialog) window.pslOpenMoveDialog(nodeId); }
      else if (act === 'box-duplicate') { if (window.pslOpenDuplicateDialog) window.pslOpenDuplicateDialog(nodeId); }
      else if (act === 'box-delete') {
        if (confirm('ลบกล่องนี้ออกจากผัง? การลบนี้ย้อนกลับไม่ได้')) window.pslRemoveBox(nodeId);
      }
    });

    grid.addEventListener('click', function(evt){
      var btn = evt.target.closest('.lane-tool');
      if (!btn) return;
      evt.preventDefault();
      evt.stopPropagation();
      var r = btn.getBoundingClientRect();

      // +เพิ่มกล่อง Process/+เพิ่ม Section/+เพิ่มเส้นเชื่อม now live in .dept-header-tools (see
      // render()) instead of a persistent button in the focus-bar — their dialogs/logic are
      // exposed on window by the "add-box/add-Section/add-connection dialogs" IIFE further down
      var act = btn.getAttribute('data-act');
      if (act === 'add-box') { if (window.pslOpenAddBoxDialog) window.pslOpenAddBoxDialog(btn.getAttribute('data-zone')); return; }
      if (act === 'add-zone') { if (window.pslOpenAddZonePrompt) window.pslOpenAddZonePrompt(r); return; }
      if (act === 'add-conn') { if (window.pslOpenAddConnDialog) window.pslOpenAddConnDialog(); return; }

      var TAG_HINT = 'Tag ใต้ชื่อบทบาท (เช่น IN-LAB / NON-LAB, เว้นว่าง = ไม่แสดง)';
      if (btn.classList.contains('lane-add')) {
        var dept = btn.getAttribute('data-dept');
        // name + tag in one form (one editor, two fields) — an empty tag is fine, no badge
        openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, '', 'ชื่อบทบาทใหม่', function(v, tag){
          if (!v) return;
          addRole(dept, v, tag);
        }, null, {value: '', hint: TAG_HINT});
        return;
      }
      if (btn.classList.contains('phase-tool')) {
        var phead = btn.closest('.phase-head');
        if (!phead) return;
        var zoneId = phead.getAttribute('data-zone');
        if (btn.getAttribute('data-act') === 'remove-zone') {
          if (window.pslRemoveZone) window.pslRemoveZone(zoneId);
          return;
        }
        var z = zoneById(zoneId);
        openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, z ? z.label : '', 'ชื่อพื้นที่', function(v){
          if (v && window.pslRenameZone) window.pslRenameZone(zoneId, v);
        });
        return;
      }
      var head = btn.closest('.lane-head');
      if (!head) return;
      var roleId = head.getAttribute('data-role-id');
      var role = roleById(roleId);
      if (!role) return;
      if (btn.getAttribute('data-act') === 'rename') {
        // the pencil edits both Role fields in one form: name (required) + tag below it —
        // unlike the name, a blank tag is a deliberate choice ("no badge"), so it's always applied
        openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, role.name, 'ชื่อบทบาท', function(v, t){
          if (!v) return;
          if (v !== role.name) renameRole(roleId, v);
          if ((t || '') !== (role.tag || '')) setRoleTag(roleId, t);
        }, null, {value: role.tag || '', hint: TAG_HINT});
      } else if (btn.getAttribute('data-act') === 'remove') {
        removeRole(roleId);
      }
    });

    // edge labels: click the number, or the line itself to add one — looks up/updates the
    // matching row in the CONNECTIONS array directly (no more separate edgeLabels overlay map)
    // BUG FOUND AND FIXED: this used to bind directly to #connector-overlay (`document.
    // getElementById('connector-overlay').addEventListener(...)`), but render() rebuilds
    // #flow-grid's ENTIRE innerHTML (including the connector-overlay SVG shell) on every
    // single edit — add/move/remove a box, add a Role/Section, publish, switch dept, etc. —
    // which tears down and recreates that SVG element as a brand-new DOM node each time. A
    // listener bound directly to the ORIGINAL element from page load becomes permanently
    // orphaned the moment the very first render() after initial load runs, silently
    // attached to a node no longer in the document — clicking a label/line afterward does
    // nothing at all, with no error to notice. Delegating on `grid` (#flow-grid itself,
    // which render() only ever repopulates via innerHTML, never replaces as an element)
    // fixes this the same way the .lane-tool click delegation just above already does —
    // confirmed via Playwright that deleting a connection line now actually works after
    // other edits have already triggered a re-render, not just on a freshly-loaded page.
    grid.addEventListener('click', function(evt){
      if (!procCanEdit()) return;
      var el = evt.target.closest('[data-edge]');
      if (!el) return;
      var key = el.getAttribute('data-edge');
      var path = document.querySelector('#connector-overlay path.conn-path[data-edge="' + key + '"]');
      var gr = grid.getBoundingClientRect();
      var x = gr.left + window.scrollX + parseFloat(path.getAttribute('data-label-x'));
      var y = gr.top + window.scrollY + parseFloat(path.getAttribute('data-label-y'));
      var parts = key.split('|');
      var conn = CONNECTIONS.filter(function(c){ return c.from_node_id === parts[0] && c.to_node_id === parts[1]; })[0];
      openEditor(x, y + 8, conn ? (conn.label || '') : '', 'ตัวเลข/ข้อความบนเส้น (เว้นว่าง = ไม่แสดง)', function(v){
        if (!conn) return;
        conn.label = v || null;
        markDirty();
        if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      }, function(){
        if (!confirm('ลบเส้นเชื่อมนี้ออกจากผัง? การลบนี้ย้อนกลับไม่ได้')) return;
        if (window.pslRemoveConnection) window.pslRemoveConnection(parts[0], parts[1]);
      });
    });

    // hovering a line (its wide hit path) or its label lights up the whole connection
    function hotEdge(key, on){
      grid.querySelectorAll('#connector-overlay [data-edge]').forEach(function(el){
        el.classList.toggle('is-hot', on && el.getAttribute('data-edge') === key);
      });
    }
    grid.addEventListener('mouseover', function(evt){
      var el = evt.target.closest && evt.target.closest('#connector-overlay [data-edge]');
      if (el && procCanEdit()) hotEdge(el.getAttribute('data-edge'), true);
    });
    grid.addEventListener('mouseout', function(evt){
      var el = evt.target.closest && evt.target.closest('#connector-overlay [data-edge]');
      if (el) hotEdge(null, false);
    });

    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && !editor.hidden) closeEditor();
    });
  })();

  /* The report is still a fixed set of numbers, so say so once the flow has been edited. */
  (function(){
    var banner = document.getElementById('stale-banner');
    if (!banner) return;
    function refresh(){
      banner.hidden = !window.pslHasLocalDraft('stageEdits');
    }
    refresh();
    window.pslRefreshStaleBanner = refresh;
  })();

  /* ---------- Report page: top-level dimension picker (dropdown) ---------- */
  // The Report page now has several independent "dimensions" (ภาพรวม/Operation Report — Progress is
  // now the first tab inside Operation Report, see showReportTab,
  // more to come e.g. การเงิน) that used to be stacked vertically in one long scroll. A native
  // <select id="report-dim-select"> now picks which one is visible, generic over
  // [id^="reportdim-"] the same way showProcessTab()/showReportTab() are generic over their own
  // prefixes — adding a new dimension later only needs a new <option> + `#reportdim-xxx` div,
  // no change here. No persistence (same convention as showView()/showProcessTab()): always
  // reopens on "overview" (the option/div marked as the non-hidden default in static HTML).
  function showReportDim(name){
    var panels = document.querySelectorAll('[id^="reportdim-"]');
    if (!panels.length) return;
    panels.forEach(function(p){ p.hidden = (p.id !== 'reportdim-' + name); });
  }

  /* ---------- R&D Report / Production Report sub-tabs on the Management Report page ---------- */
  // same id convention as showProcessTab (#repsubtab-{name} / #tab-{name}-btn) but its own prefix
  // and its own function, so switching one tab group never touches the other's hidden/aria-selected
  // state — the two live on different pages of the same site (report-view vs process-view) but
  // both stay in the DOM at once, so a shared selector would cross-contaminate them.
  function showReportTab(name){
    var panels = document.querySelectorAll('[id^="repsubtab-"]');
    if (!panels.length) return;
    panels.forEach(function(p){
      var isTarget = p.id === 'repsubtab-' + name;
      p.hidden = !isTarget;
      var btn = document.getElementById('tab-' + p.id.slice('repsubtab-'.length) + '-btn');
      if (btn) btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    });
  }

  /* ---------- R&D Report / Production Report content ---------- */
  // Replaces the old single combined "plan vs actual" section (compare-grid + per-step funnel +
  // per-variety funnels + loss bars), which mixed R&D and Production together and — after the
  // Type=Brance filter below was applied for the first time — turned out to have been counting
  // Seed-type lots too. See BU102/actuals.js's own header comment for what filtering to Brance
  // actually found: real Stage-tagged data for the Brance line barely exists past initial
  // culture, and none of it reaches Production's hand-off point yet. That absence is the report,
  // not a rendering bug — every "ไม่มีข้อมูลจริง" cell below is deliberate, not a missing case.
  (function(){
    var A = window.BU102_ACTUALS;
    var D = A && A.byDeptReport;
    if (!A || !D) return;

    function num(v){ return Number(v).toLocaleString('en-US'); }
    function el(tag, cls, html){
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      return e;
    }
    function compareCard(host, label, plan, actual, detail, note, verdict){
      var card = el('div', 'compare-card is-' + (verdict || 'check'));
      card.appendChild(el('span', 'compare-label', label));
      var pair = el('div', 'compare-pair');
      pair.appendChild(el('span', 'compare-plan', '<i>เป้าหมายตาม Process</i>' + plan));
      pair.appendChild(el('span', 'compare-actual', '<i>ผลจริง</i>' + actual));
      card.appendChild(pair);
      if (detail) card.appendChild(el('span', 'compare-detail', detail));
      if (note) card.appendChild(el('span', 'compare-note', note));
      host.appendChild(card);
      return card;
    }
    function esc(s){
      return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }
    // R&D Dashboard card (repsubtab-rnd's #rnd-compare only — Production keeps the older
    // .compare-card layout) — status badge top-right, short "ขั้นที่ N" subtitle under the
    // title, target/actual side by side. verdict is 'ok'/'off'/'mixed'/'none' ('none' = no real
    // data at all, distinct from 'mixed' = one lot Type passes and the other doesn't).
    function kpiDashBadge(verdict){
      if (verdict === 'ok') return { cls: 'is-ok', text: 'ผ่านเกณฑ์' };
      if (verdict === 'off') return { cls: 'is-off', text: 'ไม่ผ่านเกณฑ์' };
      if (verdict === 'mixed') return { cls: 'is-check', text: 'ผลผสม' };
      return { cls: 'is-check', text: 'ไม่มีข้อมูล' };
    }
    function kpiDashCard(host, opts){
      var badge = kpiDashBadge(opts.verdict);
      var card = el('div', 'kpi-dash-card');
      card.innerHTML =
        '<div class="kpi-dash-card-head">' +
          '<div><h4 class="kpi-dash-card-title">' + esc(opts.title) + '</h4>' +
            (opts.step ? '<p class="kpi-dash-card-step">' + esc(opts.step) + '</p>' : '') + '</div>' +
          '<span class="kpi-dash-badge ' + badge.cls + '">' + esc(badge.text) + '</span>' +
        '</div>' +
        '<div class="kpi-dash-values">' +
          '<div class="kpi-dash-value-block"><span class="kpi-dash-value-label">เป้าหมายตาม PROCESS</span><span class="kpi-dash-value">' + opts.plan + '</span></div>' +
          '<div class="kpi-dash-value-block kpi-dash-value-block-back"><span class="kpi-dash-value-label">ผลจริง</span><span class="kpi-dash-value ' + (opts.actualClass || '') + '">' + opts.actualHtml + '</span></div>' +
        '</div>' +
        // secondary type breakdown (Seed, when a card also reports Brance as its headline actual)
        // renders as its own compact row BELOW the main target/actual grid, not squeezed into the
        // "ผลจริง" column as a second stacked line — that earlier approach broke the card's
        // single-number visual rhythm (target and headline actual no longer sat on the same
        // baseline/size once actual grew to two lines) per the user's direct UX complaint with a
        // screenshot ("แบบที่ฉันทำในส่วนเนื้อหา KPI จะไม่ได้วางแบบนี้").
        (opts.secondaryHtml ? '<div class="kpi-dash-secondary">' + opts.secondaryHtml + '</div>' : '') +
        (opts.note ? '<p class="kpi-dash-note">' + opts.note + '</p>' : '');
      if (opts.tooltip) card.title = opts.tooltip;
      host.appendChild(card);
      return card;
    }
    // shared shape for the 4 "may have no real data at all" cards (True-to-type/Rooting/
    // Acclimatization/Hardening) — mirrors survivalCard()'s null-handling exactly, just renders
    // into the new kpiDashCard() markup instead of compareCard()'s.
    function survivalDashCard(host, label, field, dir, step){
      var planText = (dir === '<=' ? '≤ ' : '≥ ') + field.planPct + '%';
      var hasData = field.actualPct != null;
      var verdict = !hasData ? 'none'
        : (dir === '<=' ? (field.actualPct <= field.planPct ? 'ok' : 'off')
                         : (field.actualPct >= field.planPct ? 'ok' : 'off'));
      var noteLines = [];
      if (field.seed && field.seed.lotsReaching10B != null) {
        noteLines.push('เมล็ด: มีล็อตถึงขั้นนี้จริง ' + field.seed.lotsReaching10B + ' ล็อต (ส่งมอบแล้ว ' +
          Number(field.seed.deliveredBottles).toLocaleString('en-US') + ' ขวด) แต่ยังไม่มีอัตรารอดที่ตรงนิยาม KPI นี้');
      }
      var card = kpiDashCard(host, {
        title: label, step: step, plan: planText,
        actualHtml: esc(hasData ? field.actualPct + '%' : 'ยังไม่มีข้อมูลจริง'),
        actualClass: verdict === 'none' ? 'is-check' : (verdict === 'ok' ? 'is-ok' : 'is-off'),
        verdict: verdict, note: noteLines.join('<br>') || null
      });
      if (field.note) card.title = field.seed ? field.note + ' | ' + field.seed.note : field.note;
    }
    window.pslOpenKpiTableModal = function(which){
      var m = document.getElementById('kpi-table-modal-' + which);
      if (m) m.hidden = false;
    };
    window.pslCloseKpiTableModal = function(which){
      var m = document.getElementById('kpi-table-modal-' + which);
      if (m) m.hidden = true;
    };
    document.addEventListener('keydown', function(evt){
      if (evt.key !== 'Escape') return;
      ['rnd', 'production', 'oprins'].forEach(function(w){
        var m = document.getElementById('kpi-table-modal-' + w);
        if (m && !m.hidden) m.hidden = true;
      });
    });
    document.addEventListener('click', function(evt){
      // KPI-table modals only — other .modal-overlay users (e.g. #psl-saved-modal, which must stay
      // open while a save is in flight) handle their own backdrop clicks
      var t = evt.target;
      if (t.classList && t.classList.contains('modal-overlay') && /^kpi-table-modal-/.test(t.id || '')) t.hidden = true;
    });
    // one card per KPI-table row (Contamination/True-to-type/Rooting/Acclimatization/Hardening/
    // Potting/Outdoor/Commercial) — all share the same "≥X%"/"≤X%" vs actual-or-none shape, so a
    // null actualPct (no real Brance lot ever reached that stage, not a 0% failure) renders as
    // "ยังไม่มีข้อมูลจริง" with a neutral 'check' verdict instead of a red/green one.
    // stepText ("วัดที่ขั้นที่ ...", matching the KPI table's own "เกิดขึ้นที่ขั้นตอน" column for that
    // row) replaces the old long yellow-box explanation of WHY there's no data — the full reasoning
    // (field.note) still rides along as the card's title attribute so it's a hover away, not gone.
    // field.seed (only set on rootingRate so far) means Seed-type lots DO reach this stage — noted
    // as an extra detail line even when it still has no valid actualPct of its own (see rootingRate's
    // own note for why: the Rooting sheet records a multiplication count, not a survival rate).
    function survivalCard(host, label, field, dir, stepText){
      var planText = (dir === '<=' ? '≤ ' : '≥ ') + field.planPct + '%';
      var actualText = field.actualPct == null ? 'ยังไม่มีข้อมูลจริง' : field.actualPct + '%';
      var verdict = field.actualPct == null ? 'check'
        : (dir === '<=' ? (field.actualPct <= field.planPct ? 'ok' : 'off')
                         : (field.actualPct >= field.planPct ? 'ok' : 'off'));
      var lines = [];
      if (stepText) lines.push(stepText);
      if (field.seed) {
        lines.push('เมล็ด: มีล็อตถึงขั้นนี้จริง ' + field.seed.lotsReaching10B + ' ล็อต (ส่งมอบแล้ว ' +
          Number(field.seed.deliveredBottles).toLocaleString('en-US') + ' ขวด) แต่ยังไม่มีอัตรารอดที่ตรงนิยาม KPI นี้');
      }
      var card = compareCard(host, label, planText, actualText, lines.join('<br>') || null, null, verdict);
      if (field.note) card.title = field.seed ? field.note + ' | ' + field.seed.note : field.note;
    }
    // The stage list follows the CURRENT Main Process (BU102/process-plan.js, generated from the
    // Process Excel — 15 steps since 2026-09-30): planned cumulative days = that step's dayStart +
    // days, steps 13-15 take their new names (ลงตะกร้า / ถุงดำ 3 นิ้ว / ถุงดำ 5 นิ้ว — matching the
    // Main boxes the cycles seed renamed), and old step 16 (no longer in the Process) is dropped.
    // The real-data side (rnd/production medians) is untouched. Without process-plan.js the
    // original actuals.js list renders as before.
    function reportStages(){
      var plan = window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps;
      if (!plan) return D.durationByStage;
      var RENAMED = { '13': 1, '14': 1, '15': 1 };
      return D.durationByStage.filter(function(s){ return plan[s.step]; }).map(function(s){
        var p = plan[s.step], out = Object.assign({}, s);
        out.planCumDays = s.isStart ? 0 : (s.step === '10A' ? null : p.dayStart + p.days);
        if (RENAMED[s.step]) out.label = 'ขั้นที่ ' + s.step + ' — ' + p.stage;
        return out;
      });
    }
    // ---------- Stage Information (both tabs) ----------
    // Vertical list of the CURRENT Process's stages for one department; each row says how many lots
    // and bottles sit in that stage right now (from BU102_LOTS[].pos — the "ล่าสุด" Transfer rows,
    // every Rooting row, and step 1 for never-transferred lots, see gen_lot_actuals.py) and opens
    // into a per-lot table: variety, type, medium, bottles started / remaining, days in the stage
    // (counted to today) and days left before the next change per the plan's stage duration
    // (PSL_PROCESS_PLAN.main.steps[step].days). Empty stages stay listed (laid out by Process, not
    // by whatever data exists).
    var stageInfoOpen = { rnd: {}, production: {} };
    var TYPE_LABEL = { Brance: 'กิ่งพันธุ์ (Brance)', Seed: 'เมล็ด (Seed)' };
    function thDate(iso){ return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—'; }
    function daysBetween(fromIso, toDate){
      var f = new Date(fromIso + 'T00:00:00');
      return Math.round((toDate - f) / 86400000);
    }
    function renderStageInfo(dept, lots){
      var host = document.getElementById(dept + '-stage-info');
      var noteEl = document.getElementById(dept + '-stage-info-note');
      if (!host) return;
      var plan = (window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps) || {};
      var posDept = dept === 'rnd' ? 'rd' : 'prod';
      var stages = reportStages().filter(function(s){
        return dept === 'rnd' ? (s.isStart || Object.prototype.hasOwnProperty.call(s, 'rnd'))
                              : Object.prototype.hasOwnProperty.call(s, 'production');
      });
      var now = new Date(); var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var byStage = {};
      lots.forEach(function(l){
        (l.pos || []).forEach(function(p){
          if (p[1] !== posDept) return;
          (byStage[p[0]] = byStage[p[0]] || []).push({ lot: l, stage: p[0], bottles: p[2], since: p[3], medium: p[4], delivered: p[5] });
        });
      });
      var open = stageInfoOpen[dept];
      host.innerHTML = stages.map(function(s){
        var rows = (byStage[s.step] || []).slice().sort(function(a, b){ return (a.since || '') < (b.since || '') ? -1 : 1; });
        var lotIds = {}; rows.forEach(function(r){ lotIds[r.lot.id] = 1; });
        var nLots = Object.keys(lotIds).length;
        var nBottles = rows.reduce(function(t, r){ return t + r.bottles; }, 0);
        var planDays = plan[s.step] && plan[s.step].days;
        var overdueLots = {};
        var body = rows.map(function(r){
          var future = r.since && new Date(r.since + 'T00:00:00') > today;
          var inDays = r.since ? daysBetween(r.since, today) : null;
          var dueHtml;
          if (r.delivered && r.delivered >= r.bottles) dueHtml = '<span class="stage-info-due">ส่งมอบแล้วทั้งหมด</span>';
          else if (!planDays) dueHtml = '<span class="stage-info-muted">' + (s.step === '10A' ? 'วนกลับขั้นที่ 6 (ไม่มีกำหนดเปลี่ยน)' : 'ไม่มีระยะเวลาตามแผน') + '</span>';
          else if (inDays == null || future) dueHtml = '<span class="stage-info-muted">—</span>';
          else {
            var left = planDays - inDays;
            if (left < 0) overdueLots[r.lot.id] = 1;
            dueHtml = left < 0 ? '<span class="stage-info-due is-late">เลยกำหนด ' + num(-left) + ' วัน</span>'
              : '<span class="stage-info-due' + (left <= 7 ? ' is-soon' : '') + '">' + (left === 0 ? 'ครบกำหนดวันนี้' : 'อีก ' + num(left) + ' วัน') + '</span>';
          }
          var inHtml = !r.since ? '—'
            : future ? '<span class="stage-info-due is-late">วันที่บันทึก ' + thDate(r.since) + ' เกินวันนี้</span>'
            : num(inDays) + ' วัน<br><span class="stage-info-muted">ตั้งแต่ ' + thDate(r.since) + '</span>';
          var variety = r.lot.th && r.lot.th !== '-' ? esc(r.lot.th) + '<br><span class="stage-info-muted">' + esc(r.lot.v) + '</span>' : esc(r.lot.v);
          return '<tr><td class="mono">' + esc(r.lot.id) + '</td><td>' + variety + '</td><td>' + esc(TYPE_LABEL[r.lot.t] || r.lot.t) + '</td>' +
            '<td>' + esc(r.medium || r.lot.md || '—') + '</td>' +
            '<td class="num">' + num(r.lot.s) + '</td>' +
            '<td class="num">' + num(r.bottles) + (r.delivered ? '<br><span class="stage-info-muted">ส่งมอบแล้ว ' + num(r.delivered) + '</span>' : '') + '</td>' +
            '<td>' + inHtml + '</td><td>' + dueHtml + '</td></tr>';
        }).join('');
        var overdue = Object.keys(overdueLots).length;
        var label = String(s.label).replace(/^ขั้นที่\s*\S+\s*—\s*/, '');
        var isOpen = !!open[s.step] && rows.length;
        return '<div class="stage-info-item' + (rows.length ? '' : ' is-empty') + (isOpen ? ' is-open' : '') + '" data-step="' + esc(s.step) + '">' +
          '<button type="button" class="stage-info-row"' + (rows.length ? '' : ' disabled') + ' aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
            '<span class="stage-info-marker" aria-hidden="true"></span>' +
            '<span class="stage-info-title"><span class="stage-info-no">ขั้นที่ ' + esc(s.step) + '</span>' +
              '<span class="stage-info-name">' + esc(label) + '</span>' +
              '<span class="stage-info-plan">' + (planDays ? 'ระยะเวลาตามแผน ' + planDays + ' วัน' : (s.step === '10A' ? 'วนกลับไปขั้นที่ 6' : '')) + '</span></span>' +
            '<span class="stage-info-stats">' + (rows.length
              ? '<span><b>' + num(nLots) + '</b> Lot</span><span><b>' + num(nBottles) + '</b> ขวด</span>' +
                (overdue ? '<span class="stage-info-late-chip">เลยกำหนด ' + overdue + ' Lot</span>' : '')
              : '<span class="stage-info-muted">ไม่มี Lot ในขั้นนี้</span>') + '</span>' +
            (rows.length ? '<span class="stage-info-chev" aria-hidden="true">›</span>' : '') +
          '</button>' +
          (rows.length ? '<div class="stage-info-detail"' + (isOpen ? '' : ' hidden') + '><div class="table-wrap"><table class="rev-table report-table stage-info-table">' +
            '<thead><tr><th>Lot</th><th>สายพันธุ์</th><th>ประเภทเนื้อเยื่อ</th><th>สูตรอาหารที่ใช้</th><th>เริ่มต้น (ขวด)</th><th>คงเหลือ (ขวด)</th><th>อยู่ในขั้นนี้</th><th>ควรเปลี่ยนใน</th></tr></thead>' +
            '<tbody>' + body + '</tbody></table></div></div>' : '') +
        '</div>';
      }).join('');
      host.querySelectorAll('.stage-info-row:not([disabled])').forEach(function(btn){
        btn.addEventListener('click', function(){
          var item = btn.parentNode, step = item.getAttribute('data-step');
          var detail = item.querySelector('.stage-info-detail');
          var nowOpen = detail.hidden;
          detail.hidden = !nowOpen; item.classList.toggle('is-open', nowOpen);
          btn.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
          open[step] = nowOpen;
        });
      });
      if (noteEl) {
        var meta = window.BU102_LOTS_META || {};
        var dead = lots.filter(function(l){ return l.x === 'dead'; }).length;
        var unknown = lots.filter(function(l){ return l.x === 'unknown'; }).length;
        noteEl.innerHTML = 'นับจากบันทึกล่าสุดของแต่ละ Lot (แถวสถานะ "ล่าสุด" ในแท็บ Transfer, ทุกแถวในแท็บ Rooting และขั้นที่ 1 สำหรับ Lot ที่ยังไม่เคยเปลี่ยนอาหาร) — ' +
          'ข้อมูลล่าสุด ' + thDate(meta.latestRecord) + ', นับวันถึงวันนี้ ' + thDate(today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2)) +
          ' · "ควรเปลี่ยนใน" = ระยะเวลาตามแผนของขั้นนั้น (Process ปัจจุบัน) ลบด้วยจำนวนวันที่อยู่ในขั้นแล้ว' +
          (dept === 'rnd' ? ' · ใช้ตัวกรองด้านบน' : '') +
          (dead ? ' · ไม่นับ Lot ที่ตายหมด ' + dead + ' Lot' : '') +
          (unknown ? ' · ข้อมูลไม่ระบุสถานะล่าสุด ' + unknown + ' Lot' : '') +
          (meta.futureRecords && meta.futureRecords.length ? ' · พบวันที่บันทึกเกินวันนี้ (' + meta.futureRecords.map(thDate).join(', ') + ') ควรตรวจสอบข้อมูล' : '');
      }
    }

    // ---------- R&D tab ----------
    // redesigned 2026-10-06 — rendered by BU102/report-rnd.js (cards, by-stage/by-variety lists,
    // "ดูข้อมูล …" detail pages); nothing for the R&D tab is built here anymore.

    // ---------- Production tab ----------
    // card order matches the 8-row "ฝั่ง Production (ขั้นที่ 5-16)" KPI table above it exactly —
    // no separate Multiplication Rate card here since that table doesn't have that row either
    // (same reason as R&D's table: it's a growth rate, not a survival rate, so it's excluded
    // from every cumulative-product KPI table on this page, not just R&D's)
    var prodHost = document.getElementById('production-compare');
    if (prodHost) {
      // Production IN-LAB (ขั้นที่ 5–10B) / OUT-LAB (ขั้นที่ 11 เป็นต้นไป) / Stage Information — โครงเดียวกับแท็บ R&D
      var prodOutHost = document.getElementById('production-outlab-compare') || prodHost;
      var PC = D.contaminationCumulative;
      var pContamOk = PC.actualPct <= PC.planPct;
      var prodContamCard = kpiDashCard(prodHost, {
        title: 'Contamination', step: 'ขั้นที่ 5–9', plan: '≤ ' + PC.planPct + '%',
        actualHtml: esc(PC.actualPct + '%'), actualClass: pContamOk ? 'is-ok' : 'is-off',
        verdict: pContamOk ? 'ok' : 'off',
        note: 'เสีย ' + num(A.losses.totalLost) + ' จาก ' + num(A.losses.totalHandled) + ' ขวดที่ผ่านมือ (สาย Production)'
      });
      prodContamCard.title = PC.note;
      survivalDashCard(prodHost, 'True-to-type', D.trueToType, '>=', 'ขั้นที่ 9');
      survivalDashCard(prodHost, 'Rooting', D.rootingRate, '>=', 'ขั้นที่ 10B');
      survivalDashCard(prodOutHost, 'Acclimatization Survival', D.acclimatizationSurvival, '>=', 'ขั้นที่ 11–12');
      survivalDashCard(prodOutHost, 'Hardening Survival', D.hardeningSurvivalRate, '>=', 'ขั้นที่ 13');
      survivalDashCard(prodOutHost, 'Potting 3″ Survival', D.pottingSurvival, '>=', 'ขั้นที่ 14');
      survivalDashCard(prodOutHost, 'Outdoor 7″ Survival', D.outdoorSurvival, '>=', 'ขั้นที่ 15');
      survivalDashCard(prodOutHost, 'Commercial Product Rate', D.commercialProductRate, '>=', 'ขั้นที่ 16');

      // จำนวนกล้าต่อ 1 ล็อตการผลิต — ย้ายขึ้นมาจากการ์ดท้ายแท็บ (รูปแบบเดียวกับ Contamination)
      var fs = D.finalStageTarget, pp = D.productionActualProgress;
      var fsCard = kpiDashCard(prodOutHost, {
        title: 'จำนวนกล้าต่อ 1 ล็อตการผลิต', step: 'Stage สุดท้าย (หัก KPI แล้ว)',
        plan: '≈ ' + num(fs.perCycleSeedlings) + ' กล้า/รอบ',
        actualHtml: esc(pp.hasReachedHandoff ? num(pp.estSeedlings) + ' กล้า' : 'ยังไม่มีข้อมูลจริง'),
        actualClass: pp.hasReachedHandoff ? 'is-ok' : 'is-check',
        verdict: pp.hasReachedHandoff ? 'ok' : 'none',
        note: num(fs.baseSeedlingsAt10B) + ' กล้าที่ขั้นที่ 10B × ' + fs.cumulativeKpiMultiplier + '%'
      });
      fsCard.title = fs.note + ' | ' + pp.note;

      renderStageInfo('production', window.BU102_LOTS || []);
    }
  })();

  /* ---------- "ความคืบหน้าการผลิตจริง" (Progress) section ----------
     Separate axis from the R&D/Production block below: that block is per-department and
     Brance-only; this one is ALSO per-department (R&D/Production, matching the real Process
     handoff topology at step 9 and again the purchased-ตุ้มตอน channel feeding Production's
     14-16 directly) but covers BOTH Brance and Seed, plus the outdoor Hardening-to-seedling
     stage that had no real data anywhere on the site before. Data lives in
     window.BU102_PROGRESS (BU102/actuals.js, split into .rnd / .production) — see that
     file's own header comment for exactly how each number was derived. */
  (function(){
    var P = window.BU102_PROGRESS;
    if (!P) return;
    var R = P.rnd, PD = P.production;

    function num(v){ return Number(v).toLocaleString('en-US'); }
    function esc(s){
      return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }
    // scientific-name convention: italicize just the Genus+species binomial (first two
    // words) with a closing period; anything after (clone/cultivar number, author
    // citation) stays upright and un-italicized, e.g. "Dendrocalamus sericeus. Munro 62".
    function sciName(full){
      var parts = String(full || '').split(' ');
      var binomial = parts.slice(0, 2).join(' ');
      var rest = parts.slice(2).join(' ');
      return '<i>' + esc(binomial) + '</i>.' + (rest ? ' ' + esc(rest) : '');
    }

    var topoEl = document.getElementById('progress-topology-note');
    if (topoEl) topoEl.innerHTML = esc(P.topology);
    var rndScopeEl = document.getElementById('progress-rnd-scope-note');
    if (rndScopeEl) rndScopeEl.innerHTML = esc(R.scopeNote);
    var prodScopeEl = document.getElementById('progress-production-scope-note');
    if (prodScopeEl) prodScopeEl.innerHTML = esc(PD.scopeNote);

    var statHost = document.getElementById('progress-stat-tiles');
    if (statHost) {
      var totalWip = R.byType.Brance.totalLots + R.byType.Seed.totalLots;
      statHost.innerHTML =
        '<div class="stat-tile"><span class="stat-label">ล็อตที่กำลังดำเนินการอยู่ (R&amp;D, สาย Lab)</span>' +
          '<span class="stat-value">' + num(totalWip) + ' <span class="stat-unit">ล็อต</span></span>' +
          '<span class="stat-sub">กิ่งพันธุ์ ' + num(R.byType.Brance.totalLots) + ' + เมล็ด ' + num(R.byType.Seed.totalLots) + '</span></div>' +
        '<div class="stat-tile"><span class="stat-label">R&amp;D ส่งมอบให้ Production แล้ว</span>' +
          '<span class="stat-value">' + num(R.kpi.deliveredToProduction.total) + ' <span class="stat-unit">ขวด</span></span>' +
          '<span class="stat-sub">ทั้งหมดเป็นล็อตสายเมล็ด — สายกิ่งพันธุ์ยังไม่มีล็อตไหนถูกส่งมอบ</span></div>' +
        '<div class="stat-tile"><span class="stat-label">Production ส่งมอบกล้าไผ่ให้เกษตรกร (ภาพรวมบริษัท)</span>' +
          '<span class="stat-value">' + num(PD.deliveryOverview.deliveredToDate) + ' <span class="stat-unit">ต้น</span></span>' +
          '<span class="stat-sub">' + PD.deliveryOverview.pctOfTarget + '% ของเป้าปี ' + PD.deliveryOverview.targetYear + '</span></div>';
    }

    // reuse the existing .spc-* Stage-progress-chart classes from durationChart() above —
    // same "one row per Stage" visual, just keyed on current WIP lot count instead of a
    // historical duration stat.
    var PLAN_STAGES = [
      { step: '1', label: 'ตัดชิ้นส่วนไผ่ใส่ขวด' }, { step: '2', label: 'เปลี่ยนอาหาร ครั้งที่ 1' },
      { step: '3', label: 'เปลี่ยนอาหาร ครั้งที่ 2' }, { step: '4', label: 'เปลี่ยนอาหาร ครั้งที่ 3' },
      { step: '5', label: 'Sub-culture #1' }, { step: '6', label: 'Sub-culture #2' },
      { step: '7', label: 'Sub-culture #3' }, { step: '9', label: 'Sub-culture #5' },
      { step: '10B', label: 'เร่งราก (Rooting)' }
    ];
    function renderWip(host, typeData, typeLabel){
      if (!host) return;
      var byStage = {};
      (typeData.wip || []).forEach(function(w){ byStage[w.stage] = w.lots; });
      var html = PLAN_STAGES.map(function(s){
        var lots = byStage[s.step] || 0;
        return '<div class="spc-step' + (lots > 0 ? ' is-actual' : '') + '">' +
          '<div class="spc-marker"></div>' +
          '<div class="spc-body">' +
            '<div class="spc-step-no">ขั้นที่ ' + esc(s.step) + '</div>' +
            '<div class="spc-label">' + esc(s.label) + '</div>' +
            '<div class="spc-actual' + (lots > 0 ? ' is-ok' : ' is-none') + '">' +
              (lots > 0 ? lots + ' ล็อต' : 'ไม่มีล็อตค้างอยู่') +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
      host.innerHTML = '<p style="font-weight:600;margin:0 0 8px;">' + esc(typeLabel) +
        ' — รวม ' + typeData.totalLots + ' ล็อต</p><div class="spc-row">' + html + '</div>';
    }
    renderWip(document.getElementById('progress-wip-brance'), R.byType.Brance, 'สายกิ่งพันธุ์ (Brance)');
    renderWip(document.getElementById('progress-wip-seed'), R.byType.Seed, 'สายเมล็ด (Seed)');
    var wipNoteEl = document.getElementById('progress-wip-note');
    if (wipNoteEl) {
      wipNoteEl.innerHTML = R.wipNote + '<br><b>ประมาณการวันที่เหลือถึงขั้นสุดท้าย (ขั้นที่ 16) นับจากขั้นปัจจุบัน:</b> ' +
        Object.keys(R.projectedCompletion.estRemainingDaysByStage).map(function(k){
          return 'ขั้นที่ ' + k + ' ≈ อีก ' + R.projectedCompletion.estRemainingDaysByStage[k] + ' วัน';
        }).join(' · ') + ' — ' + R.projectedCompletion.note;
    }

    var varietyBody = document.querySelector('#progress-variety-table tbody');
    if (varietyBody) {
      function furthestLabel(furthestSeen){
        var keys = Object.keys(furthestSeen);
        var best = keys.reduce(function(b, k){
          var kn = k === '10B' ? 10.5 : parseFloat(k);
          var bn = b === '10B' ? 10.5 : parseFloat(b);
          return kn > bn ? k : b;
        }, keys[0]);
        return 'ขั้นที่ ' + best;
      }
      varietyBody.innerHTML = R.byVariety.map(function(v){
        var typesText = Object.keys(v.types).map(function(t){
          return (t === 'Brance' ? 'กิ่งพันธุ์' : 'เมล็ด') + ' ' + v.types[t];
        }).join(', ');
        var totalLots = Object.keys(v.types).reduce(function(s, t){ return s + v.types[t]; }, 0);
        return '<tr><td>' + sciName(v.variety) + (v.thai ? '<br><span class="placeholder">' + esc(v.thai) + '</span>' : '') + '</td>' +
          '<td>' + esc(typesText) + '</td><td class="mono">' + totalLots + '</td>' +
          '<td class="mono">' + num(v.totalQty) + '</td><td>' + esc(furthestLabel(v.furthestSeen)) + '</td></tr>';
      }).join('');
    }

    var rndKpiHost = document.getElementById('progress-rnd-kpi-tiles');
    if (rndKpiHost) {
      var dp = R.kpi.deliveredToProduction;
      rndKpiHost.innerHTML =
        '<div class="stat-tile"><span class="stat-label">ส่งมอบแล้ว — กิ่งพันธุ์</span>' +
          '<span class="stat-value">' + num(dp.brance) + ' <span class="stat-unit">ขวด</span></span></div>' +
        '<div class="stat-tile"><span class="stat-label">ส่งมอบแล้ว — เมล็ด</span>' +
          '<span class="stat-value">' + num(dp.seed) + ' <span class="stat-unit">ขวด</span></span></div>' +
        '<div class="stat-tile"><span class="stat-label">รวมส่งมอบให้ Production</span>' +
          '<span class="stat-value">' + num(dp.total) + ' <span class="stat-unit">ขวด</span></span></div>';
      var rndKpiNoteEl = document.getElementById('progress-rnd-kpi-note');
      if (rndKpiNoteEl) rndKpiNoteEl.innerHTML = esc(dp.note);
    }

    var survivalBody = document.querySelector('#progress-survival-table tbody');
    if (survivalBody && PD.hardeningSurvival) {
      var hs = PD.hardeningSurvival;
      var noteEl = document.getElementById('progress-survival-note');
      if (noteEl) noteEl.textContent = hs.note;
      survivalBody.innerHTML = hs.varieties.map(function(v){
        var weekCells = [1, 2, 3, 4].map(function(w){
          var wk = v.weeks.filter(function(x){ return x.week === w; })[0];
          return '<td class="mono">' + (wk ? wk.survived + ' ต้น (' + wk.pct + '%)' : '—') + '</td>';
        }).join('');
        return '<tr><td>' + sciName(v.variety) + (v.thai ? '<br><span class="placeholder">' + esc(v.thai) + '</span>' : '') + '</td>' +
          '<td class="mono">' + v.initial + '</td>' + weekCells +
          '<td class="mono"><b>' + v.avgPct + '%</b></td></tr>';
      }).join('');
    }

    var delivHost = document.getElementById('progress-delivery-tiles');
    if (delivHost) {
      var d = PD.deliveryOverview;
      delivHost.innerHTML =
        '<div class="stat-tile"><span class="stat-label">ส่งมอบสะสม (ณ ' + d.asOfDate + ')</span>' +
          '<span class="stat-value">' + num(d.deliveredToDate) + ' <span class="stat-unit">ต้น</span></span>' +
          '<span class="stat-sub">' + esc(d.source) + '</span></div>' +
        '<div class="stat-tile"><span class="stat-label">เป้าหมายปี ' + d.targetYear + '</span>' +
          '<span class="stat-value">' + num(d.target) + ' <span class="stat-unit">ต้น</span></span>' +
          '<span class="stat-sub">จากไฟล์แผนชนิดไผ่สำหรับส่งเสริม (ทั้งหมดจากสายกิ่งตอน)</span></div>' +
        '<div class="stat-tile"><span class="stat-label">% ของเป้าหมาย</span>' +
          '<span class="stat-value">' + d.pctOfTarget + '<span class="stat-unit">%</span></span>' +
          '<span class="stat-sub">เหลืออีก ~3.5 เดือนในปี ' + d.targetYear + '</span></div>';
      var delivNoteEl = document.getElementById('progress-delivery-note');
      if (delivNoteEl) {
        delivNoteEl.innerHTML = d.note + '<br><b>เป้าปี 2570 (2027) ที่ตั้งไว้:</b> รวม ' + num(d.target2027.total) +
          ' ต้น (กิ่งตอน ' + num(d.target2027['กิ่งตอน']) + ' + แล็ปเพาะเลี้ยงเนื้อเยื่อ ' + num(d.target2027['แล็ปเพาะเลี้ยงเนื้อเยื่อ']) + ')';
      }
    }
  })();

  /* ---------- the add-box/add-Section/add-connection dialogs, and publishing to Supabase ---------- */
  // No more shift-math, tombstones, or replay order here — addNode/moveNode/removeNode (and
  // addRole/pslAddZone/etc, all defined near the top of this file) mutate the ROLES/ZONES/
  // NODES/CONNECTIONS arrays directly and call render(); this IIFE only wires the dialog UI
  // around them, mirroring how org-chart.js's own add/edit dialogs are just thin wrappers
  // around its NODES/LEVELS mutations.

  (function(){
    // modal สถานะการบันทึก ใช้ร่วมกันทั้งผัง Process และผัง Organization (org-chart.js) — ขึ้นทันทีที่กด "บันทึก"
    // ในสถานะ "กำลังบันทึก…" (spinner, ปิดไม่ได้ระหว่างรอ — ระยะเวลาเท่ากับการบันทึกจริง) แล้วเปลี่ยนเป็น
    // "บันทึกสำเร็จ" (ค้าง SAVED_MODAL_MS แล้วหายเอง, คลิก/Esc ปิดก่อนได้) หรือ "บันทึกไม่สำเร็จ" (ค้างจนกว่าจะกดปิด)
    // window.pslSaveModal.saving() / .success() / .error(msg) — pslShowSavedModal() เดิม = success()
    // IIFE แยกของตัวเอง ไม่อยู่ในบล็อก publish ของผัง Process (ซึ่ง return ทันทีถ้าไม่มี hasProcessDb) เพราะ BU101
    // ไม่มีผัง Process แต่มีผัง Organization ที่ใช้ modal นี้
    var SAVED_MODAL_MS = 500, savedModal = null, savedTimer = null, state = '';
    var ICONS = {
      saving: '<span class="save-toast-spinner"></span>',
      ok: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
      error: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 7v6"/><path d="M12 17h.01"/></svg>'
    };
    function hideSavedModal(){
      if (state === 'saving') return; // still waiting on the server — closing would hide the outcome
      clearTimeout(savedTimer);
      if (savedModal) savedModal.hidden = true;
      state = '';
    }
    function ensureModal(){
      if (savedModal) return;
      savedModal = document.createElement('div');
      savedModal.className = 'modal-overlay save-toast-overlay';
      savedModal.id = 'psl-saved-modal';
      savedModal.hidden = true;
      savedModal.innerHTML = '<div class="modal-panel save-toast" role="status" aria-live="polite">' +
        '<span class="save-toast-icon" aria-hidden="true"></span>' +
        '<p class="save-toast-title"></p>' +
        '<p class="save-toast-sub"></p>' +
        '<button type="button" class="btn save-toast-close" hidden>ปิด</button></div>';
      savedModal.addEventListener('click', hideSavedModal);
      document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && savedModal && !savedModal.hidden) hideSavedModal(); });
      document.body.appendChild(savedModal);
    }
    function setState(next, title, sub){
      ensureModal();
      clearTimeout(savedTimer);
      state = next;
      var panel = savedModal.querySelector('.save-toast');
      panel.className = 'modal-panel save-toast is-' + next;
      panel.setAttribute('role', next === 'error' ? 'alert' : 'status');
      panel.setAttribute('aria-busy', next === 'saving' ? 'true' : 'false');
      panel.querySelector('.save-toast-icon').innerHTML = ICONS[next];
      panel.querySelector('.save-toast-title').textContent = title;
      panel.querySelector('.save-toast-sub').textContent = sub;
      panel.querySelector('.save-toast-close').hidden = next !== 'error';
      savedModal.classList.toggle('is-busy', next === 'saving');
      if (next === 'ok') savedTimer = setTimeout(hideSavedModal, SAVED_MODAL_MS);
      savedModal.hidden = false;
    }
    window.pslSaveModal = {
      saving: function(){ setState('saving', 'กำลังบันทึก…', 'กรุณารอสักครู่ อย่าเพิ่งปิดหน้านี้'); },
      success: function(){ setState('ok', 'บันทึกสำเร็จ', 'เพจอื่นที่เปิดอยู่จะอัปเดตให้อัตโนมัติ'); },
      error: function(msg){ setState('error', 'บันทึกไม่สำเร็จ', msg || 'ลองกดบันทึกอีกครั้ง'); }
    };
    window.pslShowSavedModal = window.pslSaveModal.success;
  })();

  (function(){
    var bar = document.querySelector('.focus-bar');
    var grid = document.getElementById('flow-grid');
    var dlg = document.getElementById('add-box-dialog');
    if (!bar || !grid || !dlg || !FLOW.hasProcessDb) return;

    var ICONS = window.pslIcons || {};
    // QWP mockup toolbar: ทั่วไป/แก้ไข switch on the left (editors only), the pickers + a
    // "บันทึก" split button on the right — the split's caret holds สำรองข้อมูล/คืนค่า. Their
    // visibility is synced on every render() (syncProcessToolbar), not by the [data-editor-only]
    // sweep, because they depend on the แก้ไข mode, not just on being logged in.
    var toggle = document.createElement('div');
    toggle.className = 'org-mode-toggle proc-mode-toggle';
    toggle.id = 'process-mode-toggle';
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', 'โหมดการแสดงผล');
    toggle.hidden = true;
    toggle.innerHTML = '<button type="button" data-mode="general" class="is-active">ทั่วไป</button>' +
      '<button type="button" data-mode="edit">แก้ไข</button>';
    toggle.addEventListener('click', function(e){
      var b = e.target.closest('button[data-mode]');
      if (b && window.pslSetProcessMode) window.pslSetProcessMode(b.getAttribute('data-mode'));
    });
    bar.insertBefore(toggle, bar.firstChild);

    bar.classList.add('is-qwp');
    var right = bar.querySelector('.focus-bar-right') || bar;
    var split = document.createElement('div');
    split.className = 'proc-save-split';
    split.id = 'process-save-split';
    split.hidden = true;
    split.innerHTML =
      '<button type="button" class="btn btn-primary proc-save-main" id="publish-btn">' + (ICONS.save || '') + '<span>บันทึก</span></button>' +
      '<button type="button" class="btn btn-primary proc-save-caret" id="process-save-caret" aria-haspopup="true" aria-expanded="false" aria-label="ตัวเลือกการบันทึกเพิ่มเติม">' + (ICONS.caret || '▾') + '</button>' +
      '<div class="proc-save-menu" id="process-save-menu" role="menu" hidden>' +
        '<button type="button" role="menuitem" id="backup-btn">สำรองข้อมูล (ดาวน์โหลดไฟล์)</button>' +
        '<button type="button" role="menuitem" id="restore-btn">คืนค่าจากไฟล์สำรอง</button>' +
      '</div>';
    right.appendChild(split);

    // "Export ▾" — one button with a dropdown (user, 2026-11-11: "ปุ่ม Export ให้อยู่รวมกัน แล้วเป็น Dropdown"):
    // Export PDF (everyone — a viewing/sharing action, the chart whose tab is selected) and Export WI
    // (.xlsx, แก้ไข mode only — synced in syncProcessToolbar). The button reuses .org-tool-btn and the
    // menu reuses the บันทึก split's .proc-save-menu (rule 7); wired here so every BU gets it.
    var exportWrap = document.createElement('div');
    exportWrap.id = 'process-export-dd';
    exportWrap.style.cssText = 'position:relative; display:inline-flex;';
    exportWrap.innerHTML =
      '<button type="button" class="btn org-tool-btn" id="process-export-btn" aria-haspopup="true" aria-expanded="false">' +
        (ICONS.download || '') + '<span>Export</span>' + (ICONS.caret || '▾') + '</button>' +
      '<div class="proc-save-menu" id="process-export-menu" role="menu" hidden>' +
        '<button type="button" role="menuitem" id="process-export-pdf">Export PDF (ผังกระบวนการ)</button>' +
        '<button type="button" role="menuitem" id="process-wi-export-btn" hidden title="ดาวน์โหลดผังที่เลือกเป็นไฟล์ Excel (WI) — แก้แล้ว Import กลับเป็นผังใหม่ได้">Export WI (Excel)</button>' +
      '</div>';
    right.insertBefore(exportWrap, split);
    var exportBtn = exportWrap.querySelector('#process-export-btn');
    var exportMenu = exportWrap.querySelector('#process-export-menu');
    function setExportMenu(open){
      exportMenu.hidden = !open;
      exportBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    exportBtn.addEventListener('click', function(e){
      e.stopPropagation();
      if (!exportBtn.disabled) setExportMenu(exportMenu.hidden);
    });
    document.addEventListener('click', function(e){ if (!exportMenu.hidden && !exportWrap.contains(e.target)) setExportMenu(false); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !exportMenu.hidden) setExportMenu(false); });

    // "สรุปกระบวนการ" (user's mockup 2026-10-16) — the old sidebar page "ข้อมูลกระบวนการ" moved to its own
    // page, opened in a new tab; only BUs whose flow-data.js names one (FLOW_CONFIG.summaryPage)
    if (FLOW.summaryPage) {
      var summaryLink = document.createElement('a');
      summaryLink.id = 'process-summary-btn';
      summaryLink.className = 'btn org-tool-btn';
      summaryLink.href = FLOW.summaryPage;
      summaryLink.target = '_blank'; summaryLink.rel = 'noopener';
      summaryLink.innerHTML = (ICONS.summary || '') + '<span>สรุปกระบวนการ</span>';
      right.insertBefore(summaryLink, split);
    }
    // Import WI (.xlsx) — a WI workbook into a NEW chart tab (never over an existing one). แก้ไข mode only
    var wiImportBtn = document.createElement('button');
    wiImportBtn.type = 'button'; wiImportBtn.id = 'process-wi-import-btn'; wiImportBtn.className = 'btn org-tool-btn'; wiImportBtn.hidden = true;
    wiImportBtn.innerHTML = (ICONS.upload || '') + '<span>Import WI</span>';
    wiImportBtn.title = 'นำเข้าไฟล์ Excel (WI) เป็นผังกระบวนการใหม่ — มีผลเมื่อกดบันทึก';
    right.insertBefore(wiImportBtn, split);
    var wiFile = document.createElement('input');
    wiFile.type = 'file'; wiFile.accept = '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    wiFile.hidden = true; wiFile.id = 'process-wi-file';
    right.appendChild(wiFile);
    // busy state shows on the toolbar button itself (Export ▾ / Import WI) while the file is made/read
    function busy(btn, text, errName, run){
      if (btn.disabled) return;
      var lab = btn.querySelector('span'), orig = lab.textContent;
      btn.disabled = true; lab.textContent = text;
      run().catch(function(err){
        console.error(errName + ' failed', err);
        alert(errName + ' ไม่สำเร็จ: ' + (err && err.message ? err.message : err));
      }).then(function(){ btn.disabled = false; lab.textContent = orig; });
    }
    exportMenu.querySelector('#process-export-pdf').addEventListener('click', function(){
      setExportMenu(false);
      busy(exportBtn, 'กำลังสร้าง PDF…', 'สร้าง PDF', exportProcessPdf);
    });
    exportMenu.querySelector('#process-wi-export-btn').addEventListener('click', function(){
      setExportMenu(false);
      busy(exportBtn, 'กำลังสร้างไฟล์…', 'Export WI', window.pslExportWiXlsx);
    });
    wiImportBtn.addEventListener('click', function(){ wiFile.value = ''; wiFile.click(); });
    wiFile.addEventListener('change', function(){
      var f = wiFile.files && wiFile.files[0];
      if (f) busy(wiImportBtn, 'กำลังอ่านไฟล์…', 'Import WI', function(){ return window.pslImportWiXlsx(f); });
    });

    // Libraries load only on the first click, so ordinary page views don't pay for them.
    // html-to-image renders the live grid (boxes, Thai text, SVG connectors) through the
    // browser itself; jsPDF wraps the result. All text on the pages is drawn on canvas, so
    // jsPDF never needs a Thai font.
    var EXPORT_LIBS = [
      ['htmlToImage', 'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js'],
      ['jspdf', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js']
    ];
    function loadExportLib(name, src){
      if (window[name]) return Promise.resolve();
      return new Promise(function(resolve, reject){
        var s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = function(){ reject(new Error('โหลดไลบรารีสำหรับสร้าง PDF ไม่ได้ — ตรวจการเชื่อมต่ออินเทอร์เน็ต')); };
        document.head.appendChild(s);
      });
    }
    // also used by the WI document's Export PDF (exportWiPdf)
    window.pslLoadExportLibs = function(){
      return Promise.all(EXPORT_LIBS.map(function(l){ return loadExportLib(l[0], l[1]); }));
    };
    function nextFrames(){
      return new Promise(function(r){ requestAnimationFrame(function(){ requestAnimationFrame(r); }); });
    }
    function pad2(n){ return (n < 10 ? '0' : '') + n; }

    function exportProcessPdf(){
      var wasEdit = !!(window.pslProcessCanEdit && window.pslProcessCanEdit());
      var phaseSel = document.getElementById('phase-focus-select');
      var curFlow = window.pslProcessFlows ? window.pslProcessFlows().filter(function(f){ return f.key === grid.getAttribute('data-focus'); })[0] : null;
      var procLabel = curFlow ? curFlow.label : '';
      var titleEl = document.querySelector('#process-view .org-page-title');
      var pageTitle = titleEl ? titleEl.textContent.trim() : 'Business Process';
      var updEl = document.getElementById('process-updated');
      var updated = updEl && !updEl.hidden ? updEl.textContent.trim() : '';

      function restore(){
        grid.classList.remove('is-exporting');
        if (wasEdit && window.pslSetProcessMode) window.pslSetProcessMode('edit');
        if (phaseSel && typeof window.setPhase === 'function') window.setPhase(phaseSel.value);
        if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      }

      return Promise.all(EXPORT_LIBS.map(function(l){ return loadExportLib(l[0], l[1]); })).then(function(){
        // export the ทั่วไป look (no edit icons) with every area at full colour
        if (wasEdit) window.pslSetProcessMode('general');
        return nextFrames();
      }).then(function(){
        grid.classList.add('is-exporting');
        if (window.pslRedrawConnectors) window.pslRedrawConnectors();
        return nextFrames();
      }).then(function(){
        var gr = grid.getBoundingClientRect();
        var gridW = grid.scrollWidth, gridH = grid.scrollHeight;
        // boxes/bars a page break must not cut through
        var blocks = [];
        grid.querySelectorAll('.proc-row, .proc-empty, .phase-head, .proc-thead, .zone-add, .zone-add-proc').forEach(function(el){
          var r = el.getBoundingClientRect();
          if (!r.height) return;
          // an area bar never ends a page on its own — keep it with (most of) its first row
          var extra = el.classList.contains('phase-head') ? 60 : 0;
          blocks.push({ top: r.top - gr.top, bottom: r.bottom - gr.top + extra });
        });
        var headBottom = 0;
        grid.querySelectorAll('.proc-thead').forEach(function(el){
          headBottom = Math.max(headBottom, el.getBoundingClientRect().bottom - gr.top);
        });
        var ratio = Math.min(2, Math.sqrt(40e6 / Math.max(1, gridW * gridH)));
        var opts = { pixelRatio: ratio, backgroundColor: '#ffffff', width: gridW, height: gridH };
        return window.htmlToImage.toCanvas(grid, opts).catch(function(){
          // web-font embedding is the usual failure point; fall back to the browser's fonts
          return window.htmlToImage.toCanvas(grid, Object.assign({ skipFonts: true }, opts));
        }).then(function(src){
          return { src: src, gridW: gridW, gridH: gridH, blocks: blocks, headBottom: headBottom };
        });
      }).then(function(cap){
        restore();
        return captureIo().then(function(io){ buildPdf(cap, io); });
      }, function(err){
        restore();
        throw err;
      });

      // pages after the chart: each process box's Input/Output (user, 2026-11-11) — laid out
      // off-screen as a WI-style document at A4-portrait width, sliced only between rows
      function captureIo(){
        var html = window.pslWiIoReportHtml ? window.pslWiIoReportHtml(grid.getAttribute('data-focus')) : '';
        if (!html) return Promise.resolve(null);
        var host = document.createElement('div');
        host.className = 'wi-body wi-print';
        host.style.width = '760px';
        host.innerHTML = html;
        document.body.appendChild(host);
        return nextFrames().then(function(){
          var hr = host.getBoundingClientRect(), blocks = [];
          host.querySelectorAll('.wi-head, .wi-sec-head, .wi-sub-k, tr, .wi-empty').forEach(function(el){
            var r = el.getBoundingClientRect();
            if (!r.height) return;
            // a process heading / "Input"/"Output" label never ends a page on its own
            var extra = el.classList.contains('wi-sec-head') ? 110 : el.classList.contains('wi-sub-k') ? 60 : 0;
            blocks.push({ top: r.top - hr.top, bottom: r.bottom - hr.top + extra });
          });
          var w = host.scrollWidth, h = host.scrollHeight;
          var opts = { pixelRatio: Math.min(2, 30000 / Math.max(1, h)), backgroundColor: '#ffffff', width: w, height: h,
            style: { position: 'static', left: 'auto', top: 'auto' } };
          return window.htmlToImage.toCanvas(host, opts).catch(function(){
            return window.htmlToImage.toCanvas(host, Object.assign({ skipFonts: true }, opts));
          }).then(function(cv){ host.remove(); return { cv: cv, w: w, h: h, blocks: blocks }; });
        }).catch(function(err){ host.remove(); throw err; });
      }

      function buildPdf(cap, io){
        var k = cap.src.width / cap.gridW;              // canvas px per CSS px
        var margin = 28, footerH = 30, titleH = 64, headGap = 8;
        var landscape = cap.gridW > 1300;
        var pageW = cap.gridW + margin * 2;
        var pageH = pageW * (landscape ? 210 / 297 : 297 / 210);
        var repeatH = cap.headBottom ? cap.headBottom + headGap : 0;

        // page breaks only where no box/bar is cut
        function canCut(y){
          return !cap.blocks.some(function(b){ return y > b.top + 1 && y < b.bottom - 1; });
        }
        var cuts = cap.blocks.map(function(b){ return Math.max(0, b.top - 6); }).filter(canCut);
        cuts.push(cap.gridH);
        var slices = [];
        var start = 0;
        while (start < cap.gridH - 1) {
          var avail = pageH - margin * 2 - footerH - (slices.length ? repeatH : titleH);
          var limit = start + avail;
          var best = 0;
          cuts.forEach(function(y){ if (y > start + 40 && y <= limit && y > best) best = y; });
          var end = best || Math.min(limit, cap.gridH);
          slices.push([start, end]);
          start = end;
        }

        // Input/Output pages: A4 portrait, cut only where no row/heading is split
        var ioMargin = 24, ioFooter = 26, ioSlices = [], ioPageW = 0, ioPageH = 0;
        if (io) {
          ioPageW = io.w + ioMargin * 2; ioPageH = ioPageW * 297 / 210;
          var ioCanCut = function(y){ return !io.blocks.some(function(b){ return y > b.top + 1 && y < b.bottom - 1; }); };
          var ioCuts = io.blocks.map(function(b){ return Math.max(0, b.top - 4); }).filter(ioCanCut);
          ioCuts.push(io.h);
          var s0 = 0;
          while (s0 < io.h - 1) {
            var lim = s0 + ioPageH - ioMargin * 2 - ioFooter, bst = 0;
            ioCuts.forEach(function(y){ if (y > s0 + 40 && y <= lim && y > bst) bst = y; });
            var e0 = bst || Math.min(lim, io.h);
            ioSlices.push([s0, e0]);
            s0 = e0;
          }
        }
        var totalPages = slices.length + ioSlices.length;

        var now = new Date();
        var stamp = pad2(now.getDate()) + '/' + pad2(now.getMonth() + 1) + '/' + now.getFullYear() +
          ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());
        var fontStack = 'Kanit, Sarabun, Tahoma, sans-serif';
        var pdf = new window.jspdf.jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
        var mmW = landscape ? 297 : 210, mmH = landscape ? 210 : 297;

        slices.forEach(function(sl, i){
          var c = document.createElement('canvas');
          c.width = Math.round(pageW * k);
          c.height = Math.round(pageH * k);
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.scale(k, k);
          var y = margin;
          ctx.textBaseline = 'top';
          if (i === 0) {
            ctx.fillStyle = '#1B2A3A';
            ctx.font = '600 20px ' + fontStack;
            ctx.fillText(pageTitle, margin, y);
            ctx.fillStyle = '#5B6B7A';
            ctx.font = '400 13px ' + fontStack;
            ctx.fillText([procLabel, updated].filter(Boolean).join('   ·   '), margin, y + 30);
            y += titleH;
          } else if (repeatH) {
            // repeat the Role header row so later pages still say which lane is which
            ctx.drawImage(cap.src, 0, 0, cap.src.width, cap.headBottom * k, margin, y, cap.gridW, cap.headBottom);
            y += repeatH;
          }
          var h = sl[1] - sl[0];
          ctx.drawImage(cap.src, 0, sl[0] * k, cap.src.width, h * k, margin, y, cap.gridW, h);
          ctx.fillStyle = '#7A8896';
          ctx.font = '400 11px ' + fontStack;
          var fy = pageH - margin - 12;
          ctx.fillText((FLOW.bu || '') + ' · ' + procLabel + ' · Export ' + stamp, margin, fy);
          var pg = 'หน้า ' + (i + 1) + '/' + totalPages;
          ctx.fillText(pg, pageW - margin - ctx.measureText(pg).width, fy);
          if (i) pdf.addPage();
          pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, mmW, mmH);
        });
        ioSlices.forEach(function(sl, j){
          var ki = io.cv.width / io.w;
          var c = document.createElement('canvas');
          c.width = Math.round(ioPageW * ki); c.height = Math.round(ioPageH * ki);
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
          ctx.scale(ki, ki);
          ctx.drawImage(io.cv, 0, sl[0] * ki, io.cv.width, (sl[1] - sl[0]) * ki, ioMargin, ioMargin, io.w, sl[1] - sl[0]);
          ctx.fillStyle = '#7A8896'; ctx.font = '400 10px Sarabun, Tahoma, sans-serif'; ctx.textBaseline = 'top';
          var fy = ioPageH - ioMargin - 10;
          ctx.fillText((FLOW.bu || '') + ' · ' + procLabel + ' · Input / Output · Export ' + stamp, ioMargin, fy);
          var pg = 'หน้า ' + (slices.length + j + 1) + '/' + totalPages;
          ctx.fillText(pg, ioPageW - ioMargin - ctx.measureText(pg).width, fy);
          pdf.addPage('a4', 'portrait');
          pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
        });

        var day = now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
        // ASCII-only name (the tab label is Thai text): BU102_Process_Main_2026-10-08.pdf
        var key = grid.getAttribute('data-focus') || '';
        key = key === 'main' || !key ? 'Main' : key.toUpperCase().replace(/[^A-Z0-9]+/g, '');
        pdf.save((FLOW.bu || 'BU') + '_Process_' + key + '_' + day + '.pdf');
      }
    }

    var saveMenu = split.querySelector('#process-save-menu');
    var saveCaret = split.querySelector('#process-save-caret');
    saveCaret.addEventListener('click', function(e){
      e.stopPropagation();
      saveMenu.hidden = !saveMenu.hidden;
      saveCaret.setAttribute('aria-expanded', saveMenu.hidden ? 'false' : 'true');
    });
    saveMenu.addEventListener('click', function(){ saveMenu.hidden = true; saveCaret.setAttribute('aria-expanded', 'false'); });
    document.addEventListener('click', function(e){
      if (!saveMenu.hidden && !split.contains(e.target)) { saveMenu.hidden = true; saveCaret.setAttribute('aria-expanded', 'false'); }
    });

    var connDlg = document.getElementById('add-conn-dialog');
    // matches org-chart.js's own publish behavior (direct publish, no confirm dialog)
    var pubBtn = split.querySelector('#publish-btn');
    var backupBtn = split.querySelector('#backup-btn');
    var restoreBtn = split.querySelector('#restore-btn');
    if (window.pslProcessRender) window.pslProcessRender(); // sync the new toolbar's visibility now

    // role names and step labels are editable, so they reach this markup as untrusted text
    function esc(s){
      return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }

    var shapeField = dlg.querySelector('[data-f="shape"]');
    shapeField.innerHTML = (window.pslShapeOptions || []).map(function(o){
      return '<option value="' + o.value + '">' + esc(o.label) + '</option>';
    }).join('');

    // one unified list spanning every Section, grouped under an <optgroup> per Section — the
    // Section itself is never a separate field the user picks: it's implied by whichever
    // anchor they choose here. Each option's value is "zoneId|rowOrder" (rowOrder -1 = "start
    // of this zone") — a single string that carries the (zone, row) pair addNode/moveNode need
    // as one atomic unit, so two boxes placed at "the same anchor" can never end up with
    // inconsistent zone/row_order values (see the schema note in 0002_process_flow.sql).
    // option values are always the 4-part "zoneId|rowOrder|mode|roleId" string (roleId empty
    // for mode:'after', since that mode places the box under whatever the separate Role
    // <select> says; mode:'same' always carries the pair-anchor's own role_id — see the save
    // handler below and the comment on pslNextRowChoices)
    function afterOptVal(r){ return r.zone + '|' + r.rowOrder + '|' + r.mode + '|' + (r.roleId || ''); }
    function afterOptHTML(r){
      return '<option value="' + afterOptVal(r) + '"' + (r.freeRoles ? ' data-free-roles="' + r.freeRoles.join(',') + '"' : '') +
        '>' + esc(r.label) + '</option>';
    }

    // excludeId: pass the node's own id when reopening this for "ย้ายตำแหน่ง" on an EXISTING
    // node, so it never appears as a mode:'same' pairing target for itself
    function populateAfterChoices(excludeId){
      var afterField = dlg.querySelector('[data-f="after"]');
      // scoped to the current dept — see the comment on pslNextRowChoices for why
      var choices = window.pslNextRowChoices(null, grid.getAttribute('data-focus'), excludeId); // [{zone, rowOrder, mode, roleId, label}]
      var zones = window.pslZoneList(); // [{id, name}]
      if (!zones.length) {
        afterField.innerHTML = choices.map(afterOptHTML).join('');
        return;
      }
      var byZone = {};
      choices.forEach(function(r){ (byZone[r.zone] = byZone[r.zone] || []).push(r); });
      afterField.innerHTML = zones.map(function(z){
        var rows = byZone[z.id] || [];
        if (!rows.length) return '';
        return '<optgroup label="' + esc(z.name) + '">' +
          rows.map(afterOptHTML).join('') +
          '</optgroup>';
      }).join('');
    }

    function populateCol(){
      // scoped to whichever dept (Main/R&D/Production) is currently open — a box added while
      // viewing Main Process should only ever be placeable under a Main Process Role, same as
      // R&D/Production already only ever show their own Roles here
      var focus = grid.getAttribute('data-focus');
      dlg.querySelector('[data-f="col"]').innerHTML = window.pslLanes.list()
        .filter(function(l){ return l.dept === focus; })
        .map(function(l){ return '<option value="' + l.id + '">' + esc(l.name) + '</option>'; }).join('');
    }

    // zoneId: passed by a Section's own "+ เพิ่มกระบวนการ" button — preselects "วางถัดจาก" to
    // the last row of that Section so the new box lands at its end by default
    window.pslOpenAddBoxDialog = function(zoneId){
      if (!window.pslCanEditProcess()) { document.getElementById('auth-btn').click(); return; }
      dlg.dataset.mode = 'add';
      dlg.dataset.editId = '';
      dlg.querySelector('[data-dialog-title]').textContent = 'เพิ่มกล่อง Process';
      dlg.querySelector('[data-act="add"]').textContent = 'เพิ่มกล่อง';
      dlg.querySelectorAll('[data-f-group="content"]').forEach(function(l){ l.hidden = false; });
      populateCol();
      populateAfterChoices();
      shapeField.value = 'process';
      ['label', 'meta'].forEach(function(f){ dlg.querySelector('[data-f="' + f + '"]').value = ''; });
      if (zoneId) {
        var afterField = dlg.querySelector('[data-f="after"]');
        var bestOpt = null, bestRo = null;
        Array.prototype.forEach.call(afterField.options, function(o){
          var parts = o.value.split('|');
          if (parts[0] !== zoneId || parts[2] !== 'after') return;
          var ro = parseFloat(parts[1]);
          if (bestRo == null || ro > bestRo) { bestRo = ro; bestOpt = o; }
        });
        if (bestOpt) afterField.value = bestOpt.value;
      }
      dlg.hidden = false;
      dlg.querySelector('[data-f="label"]').focus();
    };

    // reuses the same dialog to reassign an EXISTING box's Role/Zone/Stage and/or symbol —
    // content (label/meta) is edited separately, through "แก้ไขข้อมูล", so those fields stay hidden here
    window.pslOpenMoveDialog = function(nodeId){
      if (!window.pslCanEditProcess()) { document.getElementById('auth-btn').click(); return; }
      var n = nodeById(nodeId);
      if (!n) return;

      dlg.dataset.mode = 'move';
      dlg.dataset.editId = nodeId;
      dlg.querySelector('[data-dialog-title]').textContent = 'ย้ายตำแหน่ง / เปลี่ยนรูปแบบ';
      dlg.querySelector('[data-act="add"]').textContent = 'ย้าย/บันทึก';
      dlg.querySelectorAll('[data-f-group="content"]').forEach(function(l){ l.hidden = true; });
      populateCol();
      populateAfterChoices(nodeId);
      dlg.querySelector('[data-f="col"]').value = n.role_id;

      // default "after" to the anchor immediately above the box's current spot (same zone,
      // largest row_order still less than the box's own, mode 'after' only — never
      // pre-select a mode:'same' pairing automatically), so opening the move dialog starts
      // near where the box already is instead of the very first option
      var afterField = dlg.querySelector('[data-f="after"]');
      var best = null;
      Array.prototype.forEach.call(afterField.options, function(o){
        var parts = o.value.split('|');
        if (parts[0] !== n.zone_id || parts[2] !== 'after') return;
        var ro = parseFloat(parts[1]);
        if (ro < n.row_order && (best == null || ro > best)) best = ro;
      });
      if (best != null) afterField.value = n.zone_id + '|' + best + '|after|';
      // a box that shares its row with others (a pair partner in its own lane, or boxes in other
      // lanes) defaults to staying in that row — otherwise just saving a shape change would
      // quietly split it off into a new row of its own
      var rowMates = NODES.filter(function(x){ return x.id !== n.id && x.zone_id === n.zone_id && x.row_order === n.row_order &&
        deptOfRole(x.role_id) === deptOfRole(n.role_id); });
      if (rowMates.length) {
        var pairVal = n.zone_id + '|' + n.row_order + '|same|' + n.role_id;
        var besideVal = n.zone_id + '|' + n.row_order + '|beside|';
        var hasOpt = function(v){ return Array.prototype.some.call(afterField.options, function(o){ return o.value === v; }); };
        if (rowMates.some(function(x){ return x.role_id === n.role_id; }) && hasOpt(pairVal)) afterField.value = pairVal;
        else if (hasOpt(besideVal)) afterField.value = besideVal;
      }

      shapeField.value = n.shape;
      dlg.hidden = false;
    };

    // "วางสำเนา" — same dialog again: the user picks the lane + position first (defaults: the
    // original's lane, right after its row), name/meta/shape prefilled from the original. The
    // copy takes ALL of the original's content as its own detail_overrides (a snapshot of the
    // effective detail, taken before inserting — reference/Excel data is keyed by step number,
    // so a copy placed at another step would otherwise show that step's data instead).
    // Connections are never copied. Works for every shape.
    window.pslOpenDuplicateDialog = function(nodeId){
      if (!window.pslCanEditProcess()) { document.getElementById('auth-btn').click(); return; }
      var n = nodeById(nodeId);
      if (!n) return;
      dlg.dataset.mode = 'duplicate';
      dlg.dataset.editId = nodeId;
      dlg.querySelector('[data-dialog-title]').textContent = 'วางสำเนากล่อง';
      dlg.querySelector('[data-act="add"]').textContent = 'วางสำเนา';
      dlg.querySelectorAll('[data-f-group="content"]').forEach(function(l){ l.hidden = false; });
      populateCol();
      populateAfterChoices();
      dlg.querySelector('[data-f="col"]').value = n.role_id;
      var afterField = dlg.querySelector('[data-f="after"]');
      var v = n.zone_id + '|' + n.row_order + '|after|';
      if (Array.prototype.some.call(afterField.options, function(o){ return o.value === v; })) afterField.value = v;
      shapeField.value = n.shape;
      dlg.querySelector('[data-f="label"]').value = n.title || '';
      dlg.querySelector('[data-f="meta"]').value = n.meta_text || '';
      dlg.hidden = false;
      dlg.querySelector('[data-f="label"]').focus();
    };

    // rect is the clicked +เพิ่ม Section button's own bounding box (from render()'s click
    // delegation), used to anchor the inline editor popup right under wherever it was clicked
    window.pslOpenAddZonePrompt = function(rect){
      if (!window.pslCanEditProcess()) { document.getElementById('auth-btn').click(); return; }
      var r = rect || { left: 0, bottom: 0 };
      window.pslOpenInlineEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, '',
        'ชื่อพื้นที่ใหม่ (เช่น คลังสินค้า)', function(v){
          if (v && window.pslAddZone) window.pslAddZone(v);
        });
    };

    if (connDlg) {
      // fromNodeId: passed by a box's own connect icon — preselects "จาก" to that box
      window.pslOpenAddConnDialog = function(fromNodeId){
        if (!window.pslCanEditProcess()) { document.getElementById('auth-btn').click(); return; }
        // scoped to the current dept only, per the user's explicit request that every picker
        // on this page show just its own dept's boxes — note this means a cross-dept
        // convergence like the seed's conn-28/29 (node-hard-rd-13 -> node-stage14, a
        // Production-owned box) can no longer be newly created from this dialog; it can still
        // be viewed/edited as existing data, just not authored fresh from the "wrong" tab
        var focus = grid.getAttribute('data-focus');
        var opts = NODES.filter(function(n){ return deptOfRole(n.role_id) === focus; })
          .map(function(n){
            return '<option value="' + n.id + '">' + esc(n.title) + '</option>';
          }).join('');
        connDlg.querySelector('[data-f="from"]').innerHTML = opts;
        connDlg.querySelector('[data-f="to"]').innerHTML = opts;
        if (fromNodeId) {
          connDlg.querySelector('[data-f="from"]').value = fromNodeId;
          // default the target to the next box in reading order instead of the list's first item
          var toSel = connDlg.querySelector('[data-f="to"]');
          var ids = Array.prototype.map.call(toSel.options, function(o){ return o.value; });
          var i = ids.indexOf(fromNodeId);
          if (i > -1 && ids[i + 1]) toSel.value = ids[i + 1];
        }
        connDlg.querySelector('[data-f="label"]').value = '';
        // opened from a box's pencil: shape + (optional) new connection from this box in one dialog
        var h3 = connDlg.querySelector('h3'), addBtn = connDlg.querySelector('[data-act="add"]');
        var shapeLbl = connDlg.querySelector('[data-f-group="shape"]');
        if (!shapeLbl) {
          shapeLbl = document.createElement('label');
          shapeLbl.setAttribute('data-f-group', 'shape');
          shapeLbl.innerHTML = 'รูปแบบสัญลักษณ์<select data-f="shape">' + (window.pslShapeOptions || []).map(function(o){
            return '<option value="' + o.value + '">' + esc(o.label) + '</option>';
          }).join('') + '</select>';
          h3.insertAdjacentElement('afterend', shapeLbl);
        }
        shapeLbl.hidden = !fromNodeId;
        connDlg.dataset.fromNode = fromNodeId || '';
        h3.textContent = fromNodeId ? 'แก้ไขกล่อง' : 'เพิ่มเส้นเชื่อม Process';
        addBtn.textContent = fromNodeId ? 'บันทึก' : 'เพิ่มเส้นเชื่อม';
        if (fromNodeId) {
          var fn = nodeById(fromNodeId);
          shapeLbl.querySelector('select').value = fn ? fn.shape : 'process';
          var toSel2 = connDlg.querySelector('[data-f="to"]');
          toSel2.insertAdjacentHTML('afterbegin', '<option value="">— ไม่เพิ่มเส้นเชื่อม —</option>');
          toSel2.value = '';
        }
        connDlg.hidden = false;
      };
      connDlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ connDlg.hidden = true; });
      connDlg.querySelector('[data-act="add"]').addEventListener('click', function(){
        var from = connDlg.querySelector('[data-f="from"]').value;
        var to = connDlg.querySelector('[data-f="to"]').value;
        if (connDlg.dataset.fromNode) {
          var bn = nodeById(connDlg.dataset.fromNode);
          var nsh = connDlg.querySelector('[data-f="shape"]').value;
          if (bn && nsh && nsh !== bn.shape) { bn.shape = nsh; markDirty(); render(); }
          if (!to || to === from) { connDlg.hidden = true; return; }
        }
        if (!from || !to || from === to) return;
        var label = connDlg.querySelector('[data-f="label"]').value.trim();
        if (window.pslAddConnection) window.pslAddConnection(from, to, label);
        connDlg.hidden = true;
      });
    }

    // when the chosen anchor is a mode:'same' pairing, sync the Role <select> to reflect the
    // lane it will actually land in — purely cosmetic (the save handler below always uses the
    // anchor's own roleId for mode:'same', regardless of what the select shows), but leaving
    // the select showing a mismatched Role would look like a bug when the pair lands elsewhere
    dlg.querySelector('[data-f="after"]').addEventListener('change', function(){
      var parts = this.value.split('|');
      var colSel = dlg.querySelector('[data-f="col"]');
      if (parts[2] === 'same' && parts[3]) colSel.value = parts[3];
      // 'beside' needs an empty lane in that row — if the lane shown is taken, jump to the first free one
      if (parts[2] === 'beside') {
        var free = (this.selectedOptions[0] && this.selectedOptions[0].dataset.freeRoles || '').split(',').filter(Boolean);
        if (free.length && free.indexOf(colSel.value) === -1) colSel.value = free[0];
      }
    });

    dlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ dlg.hidden = true; });
    dlg.querySelector('[data-act="add"]').addEventListener('click', function(){
      var shape = shapeField.value || 'process';
      var afterParts = dlg.querySelector('[data-f="after"]').value.split('|');
      var zoneId = afterParts[0];
      var afterRowOrder = parseFloat(afterParts[1]);
      var mode = afterParts[2] || 'after';
      // mode:'same' always uses the pair anchor's own role_id (a pair must share a lane), not
      // whatever the separate Role <select> happens to show
      var roleId = (mode === 'same' && afterParts[3]) ? afterParts[3] : dlg.querySelector('[data-f="col"]').value;

      if (dlg.dataset.mode === 'move') {
        var moved = window.pslMoveBox(dlg.dataset.editId, { roleId: roleId, zoneId: zoneId, afterRowOrder: afterRowOrder, mode: mode, shape: shape });
        if (moved) dlg.hidden = true; // stays open on a rejected 'same' (row filled since the list was built) so the user can retry
        return;
      }

      var label = dlg.querySelector('[data-f="label"]').value.trim();
      if (!label) { dlg.querySelector('[data-f="label"]').focus(); return; }
      var detail = null;
      if (dlg.dataset.mode === 'duplicate') {
        var src = nodeById(dlg.dataset.editId);
        var srcRich = src ? richDetailFor(src) : null;
        if (srcRich && !isBlank(srcRich)) {
          detail = JSON.parse(JSON.stringify(srcRich));
          delete detail.dept; // derived from the lane the copy lands in
          if (!detail.loopTag && src.detail_overrides && src.detail_overrides.loopTag === '') detail.loopTag = '';
        }
      }
      var added = window.pslAddBox({
        detail: detail,
        label: label,
        meta: dlg.querySelector('[data-f="meta"]').value.trim(),
        roleId: roleId,
        zoneId: zoneId,
        afterRowOrder: afterRowOrder,
        mode: mode,
        shape: shape
      });
      if (added) dlg.hidden = true;
    });

    if (!pubBtn) return;

    // matches org-chart.js's window.pslOrg.publish exactly: publish immediately on click, no
    // confirm dialog in between (per user request — the old #publish-dialog step is gone, along
    // with every reference to it: the Escape handler below and the live-update watcher's
    // midEdit() list) — status shows inline via #process-publish-status instead of inside a dialog
    var pubStatusEl = document.getElementById('process-publish-status');
    function say(msg, kind){
      if (!pubStatusEl) return;
      pubStatusEl.hidden = !msg;
      pubStatusEl.textContent = msg || '';
      pubStatusEl.className = 'publish-status' + (kind ? ' is-' + kind : '');
    }

    // "อัพเดตล่าสุด" pill in the Business Process header (#process-updated) — process_meta's
    // updated_at, which publish_process already bumps on every save (migration 0002)
    function showProcessUpdated(ts){
      var el = document.getElementById('process-updated');
      if (!el || !ts) return;
      var d = new Date(ts);
      if (isNaN(d)) return;
      function p2(n){ return (n < 10 ? '0' : '') + n; }
      el.querySelector('span').textContent = 'อัพเดตล่าสุด ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();
      el.hidden = false;
    }
    if (window.sb && document.getElementById('process-updated')) {
      Promise.resolve(window.sb.from('process_meta').select('*').eq('bu', FLOW.bu || 'BU')).then(function(res){
        var row = res && !res.error && res.data && res.data[0];
        if (row) showProcessUpdated(row.updated_at);
      }, function(){});
    }

    pubBtn.addEventListener('click', function(){
      if (!window.pslCanEditProcess()) { document.getElementById('auth-btn').click(); return; }
      var SM = window.pslSaveModal;
      if (SM) { say(''); SM.saving(); } else say('กำลังบันทึก…');
      window.pslPublishProcess()
        .then(function(){
          say('');
          if (SM) SM.success();
          showProcessUpdated(new Date());
          // this tab already has these edits applied locally — don't let the live-update
          // subscription below mistake the server catching up for someone else's edit
          if (window.pslMarkProcessOverridesFresh) window.pslMarkProcessOverridesFresh();
        })
        .catch(function(err){
          var msg = window.pslScrubSecrets(err.message);
          if (SM) SM.error(msg); else say('บันทึกไม่สำเร็จ: ' + msg, 'error');
        });
    });

    /* ---------- backup: download the currently-published state as a JSON file the editor
       keeps themselves — there is otherwise no way to undo a publish once it has gone out, so
       this is the safety net a person takes before making a risky edit ---------- */
    if (backupBtn) backupBtn.addEventListener('click', function(){
      var payload = {
        type: 'psl-backup',
        version: 2, // v2: processOverrides is {roles,zones,nodes,connections} from Supabase,
                    // not the old git-diff shape ({stageEdits,lanes,...}) — a v1 backup file
                    // predates this migration and cannot be restored with this build
        bu: FLOW.bu || '',
        exportedAt: new Date().toISOString(),
        processOverrides: window.pslPublishedProcessState ? window.pslPublishedProcessState() : null,
        orgOverrides: (window.pslOrg && window.pslOrg.publishedState) ? window.pslOrg.publishedState() : null
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'psl-backup-' + (FLOW.bu || 'BU') + '-' + payload.exportedAt.replace(/[:.]/g, '-') + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });

    /* ---------- restore: publish a previously-downloaded backup file back over the current
       published state (both Process flow and Org Chart go through their own Supabase RPC now —
       neither touches git any more) — the only undo path, since a publish otherwise cannot be
       reverted from the page itself ---------- */
    if (restoreBtn) {
      var restoreInput = document.createElement('input');
      restoreInput.type = 'file';
      restoreInput.accept = 'application/json,.json';
      restoreInput.hidden = true;
      document.body.appendChild(restoreInput);

      restoreBtn.addEventListener('click', function(){
        if (!window.pslCanEditProcess()) { document.getElementById('auth-btn').click(); return; }
        restoreInput.value = '';
        restoreInput.click();
      });

      restoreInput.addEventListener('change', function(){
        var file = restoreInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(){
          var data;
          try { data = JSON.parse(String(reader.result)); }
          catch (e) { alert('ไฟล์นี้ไม่ใช่ไฟล์สำรองที่ถูกต้อง (เปิดอ่านเป็น JSON ไม่ได้)'); return; }
          if (!data || data.type !== 'psl-backup' || (!data.processOverrides && !data.orgOverrides)) {
            alert('ไฟล์นี้ไม่ใช่ไฟล์สำรองข้อมูลของเว็บนี้ หรือไม่มีข้อมูลให้คืนค่า (ไฟล์สำรองเก่าจากก่อนย้ายผัง Process ไป Supabase ใช้กับเวอร์ชันนี้ไม่ได้แล้ว)');
            return;
          }
          if (data.bu && FLOW.bu && data.bu !== FLOW.bu &&
              !confirm('ไฟล์นี้สำรองมาจาก ' + data.bu + ' แต่หน้านี้คือ ' + FLOW.bu + ' — ยืนยันจะคืนค่าทับข้อมูลของ ' + FLOW.bu + ' หรือไม่?')) {
            return;
          }
          var when = data.exportedAt ? new Date(data.exportedAt).toLocaleString('th-TH') : 'ไม่ทราบเวลา';
          if (!confirm('จะคืนค่าเว็บกลับไปเป็นข้อมูลที่สำรองไว้เมื่อ ' + when + ' ทับข้อมูลปัจจุบันบนเว็บทันที — ต้องการดำเนินการต่อหรือไม่?')) return;

          var jobs = [];
          if (data.processOverrides && window.pslRestoreProcessFromBackup) {
            jobs.push(window.pslRestoreProcessFromBackup(data.processOverrides));
          }
          if (data.orgOverrides && window.pslOrg && window.pslOrg.restoreFromBackup) {
            jobs.push(window.pslOrg.restoreFromBackup(data.orgOverrides));
          }

          restoreBtn.disabled = true;
          Promise.all(jobs)
            .then(function(){
              alert('คืนค่าสำเร็จ — กำลังโหลดหน้าล่าสุด');
              location.reload();
            })
            .catch(function(err){
              restoreBtn.disabled = false;
              alert('คืนค่าไม่สำเร็จ: ' + window.pslScrubSecrets(err.message));
            });
        };
        reader.readAsText(file);
      });
    }

    document.addEventListener('keydown', function(e){
      if (e.key !== 'Escape') return;
      dlg.hidden = true;
    });
  })();

  /* ---------- live update: other open pages pick up a published change on their own, via
     Supabase Realtime on process_meta (bumped once per publish_process call) instead of the
     old 30s poll of overrides.js's raw text — matches org-chart.js's own Realtime pattern ---------- */

  (function(){
    if (!FLOW.hasProcessDb || !window.sb) return;
    var suppressUntil = 0; // this tab's own publish echoing back — ignore it briefly instead of reloading itself

    function midEdit(){
      // an unpublished draft never survives a refresh — never auto-reload it away silently
      if (window.pslIsDirty && window.pslIsDirty()) return true;
      return ['add-box-dialog', 'edit-overlay', 'kebab-menu', 'box-detail-overlay']
        .some(function(id){ var el = document.getElementById(id); return el && !el.hidden; });
    }

    function showBanner(){
      var b = document.getElementById('live-update-banner');
      if (b) { b.hidden = false; return; }
      b = document.createElement('div');
      b.id = 'live-update-banner';
      b.className = 'stale-banner live-update-banner';
      b.innerHTML = '<strong>มีผังเวอร์ชันใหม่จากเครื่องอื่น</strong>' +
        '<span>มีคนบันทึกการแก้ไขขึ้นเว็บ — ทำงานที่ค้างอยู่ให้เสร็จก่อน แล้วกดปุ่มเพื่อโหลดเวอร์ชันล่าสุด</span>';
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'edit-flow-btn';
      btn.style.alignSelf = 'flex-start';
      btn.textContent = 'โหลดเวอร์ชันล่าสุด';
      btn.addEventListener('click', function(){ location.reload(); });
      b.appendChild(btn);
      var host = document.getElementById('process-view') || document.body;
      host.insertBefore(b, host.firstChild);
    }

    window.sb.channel('process-' + (FLOW.bu || 'BU'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'process_meta', filter: 'bu=eq.' + (FLOW.bu || 'BU') }, function(){
        if (Date.now() < suppressUntil) return;
        if (midEdit()) { showBanner(); return; }
        location.reload();
      })
      .subscribe();

    window.pslMarkProcessOverridesFresh = function(){
      suppressUntil = Date.now() + 5000;
      var b = document.getElementById('live-update-banner');
      if (b) b.hidden = true;
    };
  })();
