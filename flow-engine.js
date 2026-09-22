  /* Shared flow engine. Each BU page supplies window.FLOW_CONFIG
     (bu id + connection table) and its own STAGE_DETAILS. */
  var FLOW = window.FLOW_CONFIG || {};
  var STAGE_DETAILS = window.STAGE_DETAILS || {};
  function skey(name){ return 'psl:' + (FLOW.bu || 'BU') + ':' + name; }

  /* Where published edits get written. Codeberg runs Forgejo — whose contents API takes the
     same shape GitHub's does (GET/PUT /repos/{owner}/{repo}/contents/{path}, body {message,
     content(base64), branch, sha}) — but the actual PAT for that API now lives only as a
     Supabase Edge Function secret (see supabase/functions/git-write), never in this browser.
     Process flow's overrides.js and the backup-restore flow are the only things still written
     this way; window.pslGitApi(path, content, message) (defined in supabase-client.js) is the
     one place that calls the Edge Function, so it stays the single choke point for git writes.
     Org Chart data no longer touches git at all — see org-chart.js's direct Supabase calls. */
  /* Forge error bodies quote the token back at you verbatim — Forgejo's reply to a GitHub PAT
     is "token is malformed: ... [sha: github_pat_...]", repeated three times. Those messages go
     straight into the page, so a screenshot or a shoulder-glance leaks a live credential. Scrub
     anything token-shaped before any of them is shown. */
  window.pslScrubSecrets = function(msg){
    return String(msg == null ? '' : msg)
      .replace(/gh[pousr]_[A-Za-z0-9]{20,}/g, '[token ถูกซ่อนไว้]')
      .replace(/github_pat_[A-Za-z0-9_]{20,}/g, '[token ถูกซ่อนไว้]')
      .replace(/\b[0-9a-f]{40,64}\b/g, '[token ถูกซ่อนไว้]');
  };

  /* window.pslGitApi(path, content, message) is now defined in supabase-client.js —
     it calls the git-write Edge Function instead of Codeberg directly, since no
     browser holds a git token anymore. Kept as the single choke point per this
     file's original convention, just relocated so it can live next to the
     Supabase session it depends on. */

  /* Edits live in two places: overrides.js holds what has been published to the site for
     everyone; an in-memory draft holds what this browser has changed since. The draft always
     wins over the published copy so work in progress is never hidden — but it is only ever
     in memory, never written to localStorage, so it does not survive a refresh: an unpublished
     draft is a "this browser, right now" thing, not something to leave lying around silently
     overriding the published copy forever. beforeunload warns before it would be lost. */
  var OVERRIDES = window.FLOW_OVERRIDES || {};
  var DRAFT_KEYS = ['stageEdits', 'lanes', 'edgeLabels', 'laneLayout', 'addedBoxes', 'zones', 'removedNodes', 'boxMoves', 'connEdits'];
  var DRAFT = {};
  var isDirty = false;
  DRAFT_KEYS.forEach(function(name){
    // a draft saved before this browser understood "unpublished = discarded on refresh"
    // would otherwise sit in localStorage forever, silently overriding the published copy
    try{ localStorage.removeItem(skey(name)); }catch(e){}
  });
  function loadState(name){
    if (Object.prototype.hasOwnProperty.call(DRAFT, name)) {
      return DRAFT[name] == null ? null : JSON.parse(JSON.stringify(DRAFT[name]));
    }
    return OVERRIDES[name] ? JSON.parse(JSON.stringify(OVERRIDES[name])) : null;
  }
  function saveState(name, value){
    DRAFT[name] = value;
    isDirty = true;
  }
  window.pslIsDirty = function(){ return isDirty; };
  window.pslHasLocalDraft = function(name){
    return Object.prototype.hasOwnProperty.call(DRAFT, name) &&
      DRAFT[name] && Object.keys(DRAFT[name]).length > 0;
  };
  // the currently PUBLISHED baseline (what overrides.js holds on the server right now, as far as
  // this tab knows) — deliberately excludes the in-memory draft, so a backup always captures
  // something that is actually live, never unpublished work in progress
  window.pslPublishedFlowState = function(){
    return JSON.parse(JSON.stringify(OVERRIDES));
  };
  // called once a publish succeeds: the draft is now exactly what's on the server, so it
  // becomes the new published baseline instead of just vanishing — anything edited after
  // this point still has something correct underneath it to merge with
  window.pslClearDraft = function(newBaseline){
    OVERRIDES = newBaseline ? JSON.parse(JSON.stringify(newBaseline)) : {};
    DRAFT = {};
    isDirty = false;
  };
  window.addEventListener('beforeunload', function(e){
    if (!isDirty && !(window.pslOrgIsDirty && window.pslOrgIsDirty())) return;
    e.preventDefault();
    e.returnValue = ''; // the browser shows its own generic text regardless of this value
  });

  /* ---------- editor login: Supabase Auth, per-user accounts (admin/editor roles),
     site-wide — replaces the old shared-password-decrypts-a-token vault entirely.
     window.pslIsEditor()/pslLogin()/pslLogout() are defined in supabase-client.js
     (which must load before this file); this IIFE only wires the login dialog's UI
     and keeps applyEditorState()/pslSyncEditToolbar() in sync with auth changes,
     including ones that happen asynchronously (a session finishing its check on
     page load, or an external logout) via window.pslOnAuthChange. */
  (function(){
    // add/remove-Process-box tools and the Section tools only make sense once "แก้ไขผัง" is
    // on — being logged in alone (`on`) is not enough, matching how lane tools already work
    window.pslSyncEditToolbar = function(){
      var grid = document.getElementById('flow-grid');
      var editing = !!(grid && grid.hasAttribute('data-editing'));
      var on = window.pslIsEditor && window.pslIsEditor();
      ['add-box-btn', 'add-zone-btn', 'add-conn-btn'].forEach(function(id){
        var btn = document.getElementById(id);
        if (btn) btn.hidden = !(on && editing);
      });
      if (window.pslOrg && window.pslOrg.syncToolbar) window.pslOrg.syncToolbar();
    };

    function applyEditorState(on){
      document.body.classList.toggle('is-editor', on);
      document.querySelectorAll('[data-editor-only]').forEach(function(el){ el.hidden = !on; });
      var btn = document.getElementById('auth-btn');
      if (btn) {
        btn.textContent = on ? (window.pslCurrentUserEmail ? (window.pslCurrentUserEmail() + ' · ออกจากระบบ') : 'ออกจากระบบ') : 'เข้าสู่ระบบ';
        btn.classList.toggle('is-editor', on);
      }
      if (!on) {
        var grid = document.getElementById('flow-grid');
        if (grid) grid.removeAttribute('data-editing');
        var efb = document.getElementById('edit-flow-btn');
        if (efb) { efb.classList.remove('is-on'); efb.textContent = 'แก้ไขผัง'; }
        if (window.pslOrg && window.pslOrg.forceEditOff) window.pslOrg.forceEditOff();
      }
      window.pslSyncEditToolbar();
    }
    window.pslApplyEditorState = applyEditorState;

    applyEditorState(false); // safe default until the Supabase session check below resolves
    // auth state resolves asynchronously (unlike the old memory-only vault, which was
    // always synchronously correct) — re-sync on the initial check and on every future
    // login/logout, wherever they're triggered from (this also cascades into
    // org-chart.js's own toolbar, since pslSyncEditToolbar() calls pslOrg.syncToolbar())
    window.pslOnAuthChange = function(){ applyEditorState(window.pslIsEditor()); };

    var authBtn = document.getElementById('auth-btn');
    var dlg = document.getElementById('auth-dialog');
    if (!authBtn || !dlg) return;

    var submitBtn = dlg.querySelector('[data-act="submit"]');
    var status = dlg.querySelector('[data-auth-status]');

    function say(msg, kind){
      status.textContent = msg || '';
      status.className = 'publish-status' + (kind ? ' is-' + kind : '');
    }
    function openDialog(){
      dlg.querySelectorAll('input').forEach(function(i){ i.value = ''; });
      say('');
      dlg.hidden = false;
      dlg.querySelector('[data-f="email"]').focus();
    }

    authBtn.addEventListener('click', function(){
      if (window.pslIsEditor()) {
        if (!confirm('ออกจากระบบ?')) return;
        window.pslLogout().then(function(){ applyEditorState(false); });
        return;
      }
      openDialog();
    });
    dlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ dlg.hidden = true; });
    submitBtn.addEventListener('click', function(){
      var email = dlg.querySelector('[data-f="email"]').value.trim();
      var password = dlg.querySelector('[data-f="password"]').value;
      if (!email || !password) { say('ใส่อีเมลและรหัสผ่านก่อน', 'error'); return; }
      say('กำลังเข้าสู่ระบบ…');
      window.pslLogin(email, password).then(function(){
        if (!window.pslIsEditor()) {
          say('เข้าสู่ระบบสำเร็จ แต่ยังไม่มีสิทธิ์แก้ไข — รอ admin ตั้งสิทธิ์ให้ก่อน', 'error');
          return;
        }
        applyEditorState(true);
        dlg.hidden = true;
      }).catch(function(err){
        say('เข้าสู่ระบบไม่สำเร็จ: ' + (err && err.message ? err.message : 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'), 'error');
      });
    });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape') dlg.hidden = true; });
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

  // sections 01-03 of the Management Report (the Process-plan charts/tables shared by both
  // departments) — collapsed behind a button rather than deleted, same "hidden until asked
  // for" treatment as the intro block above. #process-data-collapsible is already `hidden` in
  // the static HTML and the button's static label already matches that, so unlike toggleIntro()
  // there is no init pass needed here — there is nothing to force closed on load.
  function toggleProcessData(){
    var el = document.getElementById('process-data-collapsible');
    var btn = document.getElementById('process-data-toggle-btn');
    if (!el || !btn) return;
    el.hidden = !el.hidden;
    btn.textContent = (el.hidden ? 'แสดง' : 'ซ่อน') + 'ข้อมูลตาม Process — 01–03';
  }

  // sub-tabs inside the process page ("Process กิ่งพันธุ์" vs "Oprins Mapping"), styled as small
  // underline tabs (see .mini-tab in style.css) rather than buttons — mutually exclusive panels,
  // matched by id convention #subtab-{name} / #tab-{name}-btn. Pages without this pair (no
  // #subtab-cutting) just no-op, so this is safe to load on BUs that don't have the sub-tabs yet.
  // Not persisted — like the intro toggle, every visit starts back on "cutting".
  function showProcessTab(name){
    var panels = document.querySelectorAll('[id^="subtab-"]');
    if (!panels.length) return;
    panels.forEach(function(p){
      var isTarget = p.id === 'subtab-' + name;
      p.hidden = !isTarget;
      var btn = document.getElementById('tab-' + p.id.slice('subtab-'.length) + '-btn');
      if (btn) btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    });
  }

  // the sidebar and the focus-bar (dept/area filter tabs) both stick below the sticky header —
  // measured, not hardcoded, since the header's own height changes when it wraps to two lines
  // on a narrow screen
  (function(){
    var header = document.querySelector('.app-header');
    if (!header) return;
    function sync(){
      document.documentElement.style.setProperty('--app-header-h', header.getBoundingClientRect().height + 'px');
    }
    sync();
    window.addEventListener('load', sync);
    window.addEventListener('resize', sync);
    // Kanit/Sarabun (Google Fonts, loaded async) can change the header's own text metrics after
    // this first sync ran on a fallback font — e.g. the logo/header no longer wraps the same way
    // once the real font is in, changing header height — and neither 'load' nor 'resize' fires
    // for that. Anything sticky below the header (including org-chart.js's own level tabs) would
    // stay pinned to the stale height until the user happened to resize their window. Re-sync
    // once the real fonts are actually in.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
  })();

    (function(){
      // the base connection table (FLOW.connections) plus whatever's been added/removed at
      // runtime — recomputed on every redraw so edits take effect immediately
      function loadConnEdits(){ return loadState('connEdits') || { added: [], removed: [] }; }
      function saveConnEdits(ce){ saveState('connEdits', ce); }
      function effectiveConnections(){
        var ce = loadConnEdits();
        var removedSet = {};
        (ce.removed || []).forEach(function(k){ removedSet[k] = true; });
        var base = (FLOW.connections || []).filter(function(c){ return !removedSet[c.from + '|' + c.to]; });
        return base.concat(ce.added || []);
      }
      window.pslAddConnection = function(from, to, label){
        if (!from || !to || from === to) return;
        if (window.pslConnectionExists && window.pslConnectionExists(from, to)) return;
        var ce = loadConnEdits();
        ce.added = (ce.added || []).concat([{ from: from, to: to, label: label || '' }]);
        saveConnEdits(ce);
        if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      };
      window.pslRemoveConnection = function(from, to){
        var ce = loadConnEdits();
        var key = from + '|' + to;
        var wasAdded = (ce.added || []).some(function(c){ return (c.from + '|' + c.to) === key; });
        if (wasAdded) {
          ce.added = ce.added.filter(function(c){ return (c.from + '|' + c.to) !== key; });
        } else {
          ce.removed = (ce.removed || []).concat([key]);
        }
        saveConnEdits(ce);
        if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      };
      window.pslConnectionExists = function(from, to){
        return effectiveConnections().some(function(c){ return c.from === from && c.to === to; });
      };
      // every box currently in the flow, for the add-connector dialog's from/to pickers
      window.pslNodeList = function(){
        var grid = document.getElementById('flow-grid');
        var list = [];
        if (!grid) return list;
        grid.querySelectorAll('.shape-process[id], .shape-decision[id], .shape-terminator[id]').forEach(function(el){
          var lbl = el.querySelector('strong');
          list.push({ id: el.id, label: (lbl ? lbl.textContent : el.id).trim() });
        });
        return list;
      };

      function draw(){
        var grid = document.getElementById('flow-grid');
        var svg = document.getElementById('connector-overlay');
        var gr = grid.getBoundingClientRect();
        svg.setAttribute('width', gr.width);
        svg.setAttribute('height', gr.height);
        svg.setAttribute('viewBox', '0 0 ' + gr.width + ' ' + gr.height);
        Array.prototype.slice.call(svg.querySelectorAll('.conn-path,.conn-label')).forEach(function(el){ el.remove(); });
        effectiveConnections().forEach(function(c){
          var a = document.getElementById(c.from), b = document.getElementById(c.to);
          if(!a || !b) return;
          var ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
          // a box hidden by the R&D/Production tab filter (display:none, possibly via a
          // display:none ancestor) collapses to a zero-size rect — skip its connector instead
          // of drawing a line collapsed to (0,0)
          if ((ar.width === 0 && ar.height === 0) || (br.width === 0 && br.height === 0)) return;
          var d, labelX, labelY;
          if (c.route === 'left' || c.route === 'right') {
            var side = c.route === 'left' ? -1 : 1;
            var routeX = side < 0 ? 16 : gr.width - 16;
            var r = 12;
            var x1 = (side < 0 ? ar.left : ar.right) - gr.left, y1 = ar.top + ar.height/2 - gr.top;
            var x2 = (side < 0 ? br.left : br.right) - gr.left, y2 = br.top + br.height/2 - gr.top;
            var vy1 = Math.min(y1, y2) + r, vy2 = Math.max(y1, y2) - r;
            d = 'M ' + x1 + ' ' + y1 +
                ' L ' + (routeX + side*r) + ' ' + y1 +
                ' Q ' + routeX + ' ' + y1 + ' ' + routeX + ' ' + (y1 < y2 ? vy1 : vy1) +
                ' L ' + routeX + ' ' + (y1 < y2 ? vy2 : vy2) +
                ' Q ' + routeX + ' ' + y2 + ' ' + (routeX + side*r) + ' ' + y2 +
                ' L ' + x2 + ' ' + y2;
            labelX = routeX + side*14; labelY = (y1+y2)/2;
          } else if (c.route === 'early') {
            var x1 = ar.left + ar.width/2 - gr.left, y1 = ar.bottom - gr.top;
            var x2 = br.left + br.width/2 - gr.left, y2 = br.top - gr.top;
            var bendY = y1 + 24;
            d = 'M ' + x1 + ' ' + y1 + ' Q ' + x1 + ' ' + bendY + ', ' + x2 + ' ' + bendY + ' L ' + x2 + ' ' + y2;
            labelX = x2 + 8; labelY = bendY + 14;
          } else {
            var x1 = ar.left + ar.width/2 - gr.left, y1 = ar.bottom - gr.top;
            var x2 = br.left + br.width/2 - gr.left, y2 = br.top - gr.top;
            if (y2 < y1) { y1 = ar.top - gr.top; y2 = br.bottom - gr.top; }
            var midY = (y1 + y2) / 2;
            d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
            // sit the label near the source, clear of the row divider that runs through the midpoint
            labelX = (x1+x2)/2 + (c.labelDx != null ? c.labelDx : 10);
            labelY = y1 + (y2 > y1 ? 13 : -13);
          }
          var edgeKey = c.from + '|' + c.to;
          var label = window.pslEdgeLabelFor ? window.pslEdgeLabelFor(edgeKey, c.label) : c.label;
          var path = document.createElementNS('http://www.w3.org/2000/svg','path');
          path.setAttribute('d', d);
          path.setAttribute('class', 'conn-path');
          path.setAttribute('marker-end', 'url(#conn-arrow)');
          path.setAttribute('data-edge', edgeKey);
          path.setAttribute('data-label-x', labelX);
          path.setAttribute('data-label-y', labelY);
          svg.appendChild(path);
          if (label) {
            var text = document.createElementNS('http://www.w3.org/2000/svg','text');
            text.setAttribute('x', labelX);
            text.setAttribute('y', labelY);
            text.setAttribute('class', 'conn-label');
            text.setAttribute('data-edge', edgeKey);
            if (c.route === 'left' || c.route === 'right') { text.setAttribute('text-anchor', 'middle'); text.setAttribute('transform', 'rotate(-90 ' + labelX + ' ' + labelY + ')'); }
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

    (function(){
      var grid = document.getElementById('flow-grid');
      if (!grid) return;

      // lanes can be renamed and added at runtime, so read the department off the lane head
      function deptForColumn(col){
        var head = grid.querySelector('.lane-head[style*="grid-column:' + col + ';"]');
        return (head && head.classList.contains('lane-head-prod')) ? 'prod' : 'rd';
      }

      function parseGridStyle(el){
        var style = el.getAttribute('style') || '';
        var rowM = style.match(/grid-row:\s*([^;]+);/);
        var colM = style.match(/grid-column:\s*([^;]+);/);
        function parseRange(str){
          var parts = str.split('/').map(function(s){ return parseInt(s.trim(), 10); });
          if (parts.length === 1) return [parts[0], parts[0]];
          return [parts[0], parts[1] - 1];
        }
        return {
          row: rowM ? parseRange(rowM[1]) : null,
          col: colM ? parseRange(colM[1]) : null
        };
      }

      function getRowOccupancy(row, excludeEl){
        var occupied = {};
        var els = grid.querySelectorAll('.lane-cell, .callout');
        Array.prototype.forEach.call(els, function(el){
          if (el === excludeEl) return;
          var g = parseGridStyle(el);
          if (!g.row || !g.col) return;
          if (g.row[0] <= row && row <= g.row[1]) {
            for (var c = g.col[0]; c <= g.col[1]; c++) occupied[c] = true;
          }
        });
        return occupied;
      }

      function getLaneColumnBounds(){
        return window.pslLanes.roleHeads().map(function(head){
          var r = head.getBoundingClientRect();
          return { col: window.pslLanes.columnOf(head), left: r.left, right: r.right };
        });
      }

      function columnForClientX(x, bounds){
        for (var i = 0; i < bounds.length; i++) {
          if (x >= bounds[i].left && x < bounds[i].right) return bounds[i].col;
        }
        if (bounds.length && x < bounds[0].left) return bounds[0].col;
        if (bounds.length && x >= bounds[bounds.length - 1].right) return bounds[bounds.length - 1].col;
        return null;
      }

      function isDraggableCell(el){
        if (!el.classList.contains('lane-cell')) return false;
        var g = parseGridStyle(el);
        if (!g.col || g.col[0] !== g.col[1]) return false; // skip colspan (decision nodes)
        return !!el.querySelector('.shape-process');
      }

      function loadLayout(){ return loadState('laneLayout') || {}; }
      function saveLayout(layout){ saveState('laneLayout', layout); }

      function applySavedLayout(){
        var layout = loadLayout();
        Object.keys(layout).forEach(function(nodeId){
          var node = document.getElementById(nodeId);
          if (!node) return;
          var cell = node.closest('.lane-cell');
          if (!cell || !isDraggableCell(cell)) return;
          var col = layout[nodeId];
          var style = cell.getAttribute('style');
          style = style.replace(/grid-column:\s*[^;]+;/, 'grid-column:' + col + ';');
          cell.setAttribute('style', style);
          cell.setAttribute('data-dept', deptForColumn(col));
        });
      }
      applySavedLayout();

      var draggedCell = null;
      var dropTargetEl = null;

      // also called for any box added at runtime (pslAddBox), so it can be dragged like the rest
      function wireDragForCell(cell){
        if (!isDraggableCell(cell)) return;
        cell.setAttribute('draggable', 'true');
        cell.addEventListener('dragstart', function(evt){
          if (!window.pslIsEditor || !window.pslIsEditor()) { evt.preventDefault(); return; } // moving a box is an edit, same as anything else in the kebab menu
          draggedCell = cell;
          cell.classList.add('is-dragging');
          evt.dataTransfer.effectAllowed = 'move';
          try{ evt.dataTransfer.setData('text/plain', cell.querySelector('[id^="node-"]').id); }catch(e){}
        });
        cell.addEventListener('dragend', function(){
          cell.classList.remove('is-dragging');
          if (dropTargetEl) { dropTargetEl.classList.remove('lane-cell-drop-target', 'is-blocked'); dropTargetEl = null; }
          draggedCell = null;
        });
      }

      Array.prototype.forEach.call(grid.querySelectorAll('.lane-cell'), wireDragForCell);
      window.pslMakeDraggable = wireDragForCell;

      grid.addEventListener('dragover', function(evt){
        if (!draggedCell) return;
        evt.preventDefault();
        var g = parseGridStyle(draggedCell);
        var row = g.row[0];
        var bounds = getLaneColumnBounds();
        var targetCol = columnForClientX(evt.clientX, bounds);
        if (dropTargetEl) { dropTargetEl.classList.remove('lane-cell-drop-target', 'is-blocked'); dropTargetEl = null; }
        if (targetCol == null) return;
        var occupied = getRowOccupancy(row, draggedCell);
        var blocked = !!occupied[targetCol];
        var head = grid.querySelector('.lane-head[style*="grid-column:' + targetCol + ';"]');
        if (head) {
          head.classList.add('lane-cell-drop-target');
          if (blocked) head.classList.add('is-blocked');
          dropTargetEl = head;
        }
        evt.dataTransfer.dropEffect = blocked ? 'none' : 'move';
      });

      grid.addEventListener('drop', function(evt){
        if (!draggedCell) return;
        evt.preventDefault();
        var g = parseGridStyle(draggedCell);
        var row = g.row[0];
        var bounds = getLaneColumnBounds();
        var targetCol = columnForClientX(evt.clientX, bounds);
        if (targetCol == null) return;
        var occupied = getRowOccupancy(row, draggedCell);
        if (occupied[targetCol]) return; // blocked, ignore drop
        if (targetCol === g.col[0]) return; // no-op, same column

        var style = draggedCell.getAttribute('style');
        style = style.replace(/grid-column:\s*[^;]+;/, 'grid-column:' + targetCol + ';');
        draggedCell.setAttribute('style', style);
        draggedCell.setAttribute('data-dept', deptForColumn(targetCol));

        var nodeEl = draggedCell.querySelector('[id^="node-"]');
        if (nodeEl) {
          var layout = loadLayout();
          layout[nodeEl.id] = targetCol;
          saveLayout(layout);
        }

        requestAnimationFrame(function(){
          requestAnimationFrame(function(){ if (window.pslRedrawConnectors) window.pslRedrawConnectors(); });
        });
      });
    })();
    function setFocus(dept){
      var grid = document.getElementById('flow-grid');
      if (dept === 'all') { grid.removeAttribute('data-focus'); }
      else { grid.setAttribute('data-focus', dept); }
      document.querySelectorAll('.focus-tabs[data-group="dept"] .focus-tab').forEach(function(b){
        b.classList.toggle('active', b.dataset.focus === dept);
      });
      try{ localStorage.setItem(skey('focus'), dept); }catch(e){}
      // collapse the hidden department's own column tracks to 0px (pslLanes isn't defined yet
      // during the very first call at page load — applyTemplate() runs once on its own setup to
      // cover that case) then recompute connectors, since switching tabs now actually hides/shows
      // boxes (not just dims them) and moves every remaining box's rect; two frames so layout has
      // settled after both the display:none and grid-template-columns changes
      if (window.pslLanes && window.pslLanes.applyTemplate) window.pslLanes.applyTemplate();
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){ if (window.pslRedrawConnectors) window.pslRedrawConnectors(); });
      });
    }

    function setPhase(phase){
      var grid = document.getElementById('flow-grid');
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
      var html = '<span class="focus-tab-group-label">พื้นที่</span>' +
                 '<button type="button" class="focus-tab active" data-phase-focus="all" onclick="setPhase(\'all\')">ทั้งหมด</button>';
      zones.forEach(function(z){
        var head = grid.querySelector('.phase-head[data-zone="' + z.id + '"]');
        var colour = (head.getAttribute('style') || '').match(/--zone:\s*([^;]+)/);
        html += '<button type="button" class="focus-tab tab-zone" data-phase-focus="' + z.id + '"' +
                (colour ? ' style="--zone:' + colour[1] + '"' : '') +
                ' onclick="setPhase(\'' + z.id + '\')">' + escZoneName(z.name) + '</button>';
      });
      bar.innerHTML = html;
      var savedPhase = 'all';
      try{ savedPhase = localStorage.getItem(skey('phase')) || 'all'; }catch(e){}
      setPhase(savedPhase);
    }
    window.pslRebuildPhaseTabs = buildPhaseTabs;
    buildPhaseTabs();

    (function(){
      var savedDept = 'all';
      try{ savedDept = localStorage.getItem(skey('focus')) || 'all'; }catch(e){}
      setFocus(savedDept);
    })();

  function showView(view){
    document.querySelectorAll('[id$="-view"]').forEach(function(el){
      el.hidden = (el.id !== view + '-view');
    });
    var btn = document.getElementById('report-nav-btn'); // older pages without the sidebar still have this
    if (btn) btn.hidden = (view !== 'process');
    document.querySelectorAll('.app-nav-item[data-view]').forEach(function(el){
      el.classList.toggle('is-active', el.getAttribute('data-view') === view);
    });
    window.scrollTo(0,0);
    if (window.pslCloseMobileMenu) window.pslCloseMobileMenu();
    // a view that starts hidden renders its connector lines (if any) against zero-size,
    // [hidden]-collapsed boxes — redraw once it's actually visible so they're right immediately,
    // not just after something else (like toggling edit mode) happens to redraw them later
    if (view === 'org' && window.pslOrg && window.pslOrg.redraw) requestAnimationFrame(window.pslOrg.redraw);
    if (view === 'process' && window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
  }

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

  var DOC_ICON_SVG = '<svg class="doc-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1h7l3 3v11H3z" class="doc-icon-body"/><path d="M3 12.5 Q4 11 5 12.5 T7 12.5 T9 12.5 T11 12.5 T13 12.5" class="doc-icon-wave"/></svg>';

  function boxDetailSection(label, valueHtml){
    return '<div class="box-detail-section"><div class="box-detail-k">' + label + '</div><div class="box-detail-v">' + valueHtml + '</div></div>';
  }
  function boxDetailDeptClass(dept){
    if (dept === 'R&D') return 'dept-rd-tag';
    if (dept === 'Production') return 'dept-prod-tag';
    return 'dept-both-tag';
  }
  function fmtNum(n){ return n.toLocaleString('en-US'); }

  function openBoxDetail(nodeId){
    var d = STAGE_DETAILS[nodeId];
    if (!d) return;
    var html = '';
    html += '<div class="box-detail-title" id="box-detail-title">' + d.title + '</div>';
    html += '<span class="box-detail-dept ' + boxDetailDeptClass(d.dept) + '">' + d.dept + '</span>';

    if (d.dayStart != null || d.duration != null) {
      var timing = '';
      if (d.dayStart != null) timing += 'เริ่มประมาณวันที่ ' + fmtNum(d.dayStart) + ' ของกระบวนการ';
      if (d.duration != null) timing += (timing ? ' &middot; ' : '') + 'ใช้เวลา ' + fmtNum(d.duration) + ' วัน';
      html += boxDetailSection('ระยะเวลา', timing);
    }
    if (d.formula) html += boxDetailSection('สูตรอาหาร/สูตรดิน', d.formula);
    if (d.steps && d.steps.length) {
      var stepsHtml = d.steps.length > 1
        ? '<ol class="box-detail-steps">' + d.steps.map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>'
        : d.steps[0];
      html += boxDetailSection('รายละเอียดขั้นตอน', stepsHtml);
    }
    if (d.equipment && d.equipment.name) {
      var eq = d.equipment.name;
      if (d.equipment.size) eq += ' (' + d.equipment.size + ')';
      html += boxDetailSection('อุปกรณ์ที่ใช้', eq);
    }
    if (d.layout) html += boxDetailSection('การจัดวาง/พื้นที่จัดเก็บ', d.layout);
    if (d.bottlesFrom != null || d.qtyTo != null || d.rate) {
      var q = '';
      if (d.bottlesFrom != null) q += fmtNum(d.bottlesFrom) + ' ขวด';
      if (d.qtyTo != null) q += (q ? ' &rarr; ' : '') + fmtNum(d.qtyTo) + ' ' + (d.unit || '');
      if (d.rate) q += (q ? ' (' + d.rate + ')' : d.rate);
      html += boxDetailSection('ปริมาณ/อัตราการขยาย', q);
    }
    if (d.note) html += boxDetailSection('หมายเหตุ', d.note);
    if (d.doc) html += boxDetailSection('เอกสารอ้างอิง', '<span class="box-detail-v mono">' + DOC_ICON_SVG + d.doc + '</span>');
    if (d.control) html += boxDetailSection('Control Item', d.control);

    document.getElementById('box-detail-body').innerHTML = html;
    document.getElementById('box-detail-overlay').hidden = false;
    document.body.style.overflow = 'hidden';
  }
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
    var ov = document.getElementById('box-detail-overlay');
    if (!ov.hidden) closeBoxDetail();
  });

  /* ---------- editing a Process box ---------- */

  var ORIGINAL_DETAILS = {};
  var editingNodeId = null;

  var SHAPES = ['process', 'terminator', 'decision'];
  var SHAPE_OPTIONS = [
    { value:'process', label:'กล่องกระบวนการ (Process)' },
    { value:'terminator', label:'จุดเริ่มต้น/สิ้นสุด (Terminator)' },
    { value:'decision', label:'จุดตัดสินใจ (Decision)' }
  ];
  window.pslShapeOptions = SHAPE_OPTIONS;

  var EDIT_GROUPS = [
    { title:'รูปแบบสัญลักษณ์', fields:[
      { key:'shape', label:'รูปแบบสัญลักษณ์', type:'select', options:SHAPE_OPTIONS }
    ]},
    { title:'แสดงบนผังกระบวนการ', fields:[
      { key:'boxLabel', label:'ชื่อบนกล่อง', type:'text', wide:true },
      { key:'boxMeta', label:'ข้อมูลย่อบนกล่อง (หรือข้อความแบ่งสัดส่วน ถ้าเป็นจุดตัดสินใจ)', type:'text', wide:true, hint:'เช่น 45 วัน · M2 · 4oz' }
    ]},
    { title:'ข้อมูลทั่วไป', fields:[
      { key:'title', label:'ชื่อเต็มของขั้นตอน', type:'text', wide:true },
      { key:'dept', label:'หน่วยงานที่รับผิดชอบ', type:'text' },
      { key:'doc', label:'เอกสารอ้างอิง', type:'text' }
    ]},
    { title:'ระยะเวลา', fields:[
      { key:'dayStart', label:'เริ่มวันที่ (ของกระบวนการ)', type:'number' },
      { key:'duration', label:'ใช้เวลา (วัน)', type:'number' }
    ]},
    { title:'การดำเนินงาน', fields:[
      { key:'formula', label:'สูตรอาหาร/สูตรดิน', type:'text', wide:true },
      { key:'steps', label:'รายละเอียดขั้นตอน', type:'textarea', wide:true, hint:'1 บรรทัด = 1 ขั้นตอนย่อย' }
    ]},
    { title:'อุปกรณ์และการจัดวาง', fields:[
      { key:'equipment.name', label:'ชื่ออุปกรณ์', type:'text' },
      { key:'equipment.type', label:'ประเภท', type:'text' },
      { key:'equipment.size', label:'ขนาด', type:'text' },
      { key:'layout', label:'การจัดวาง/พื้นที่จัดเก็บ', type:'text', wide:true }
    ]},
    { title:'ปริมาณและอัตราการขยาย', fields:[
      { key:'bottlesFrom', label:'จำนวนตั้งต้น (ขวด)', type:'number' },
      { key:'qtyTo', label:'ผลผลิตที่ได้', type:'number' },
      { key:'unit', label:'หน่วยของผลผลิต', type:'text' },
      { key:'rate', label:'อัตราการขยาย', type:'text' }
    ]},
    { title:'อื่นๆ', fields:[
      { key:'note', label:'หมายเหตุ', type:'textarea', wide:true },
      { key:'control', label:'Control Item', type:'textarea', wide:true }
    ]}
  ];

  function labelEl(node){ return node.querySelector('strong'); }
  function metaEl(node){ return node.querySelector('.shape-meta, .shape-split'); }

  function currentShape(node){
    for (var i = 0; i < SHAPES.length; i++){ if (node.classList.contains('shape-' + SHAPES[i])) return SHAPES[i]; }
    return 'process';
  }
  // rebuilds a box's inner skeleton for a different symbol (Process/Terminator/Decision),
  // preserving the info/kebab action buttons. Operates on a node reference directly so it also
  // works on a box that's momentarily detached from the document (mid-reposition).
  function applyShapeTemplateToNode(node, shape){
    if (!node || SHAPES.indexOf(shape) === -1 || currentShape(node) === shape) return;
    var actions = node.querySelector('.box-actions');
    SHAPES.forEach(function(s){ node.classList.remove('shape-' + s); });
    node.classList.add('shape-' + shape);
    node.innerHTML = shape === 'decision'
      ? '<div class="diamond-inner"><strong></strong><span class="shape-split"></span></div>'
      : '<strong></strong><span class="shape-meta"></span>';
    if (actions) node.appendChild(actions);
  }
  // label/meta text is re-applied by applyDetailToBox right after this runs, from STAGE_DETAILS,
  // so switching shapes never loses the underlying data even though the DOM is rebuilt from scratch
  function applyShapeTemplate(nodeId, shape){
    applyShapeTemplateToNode(document.getElementById(nodeId), shape);
  }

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

  function loadEdits(){ return loadState('stageEdits') || {}; }
  function saveEdits(edits){ saveState('stageEdits', edits); }

  function applyDetailToBox(nodeId, detail){
    var node = document.getElementById(nodeId);
    if (!node) return;
    if (detail.shape) applyShapeTemplate(nodeId, detail.shape);
    var lbl = labelEl(node);
    if (lbl && detail.boxLabel != null) lbl.textContent = detail.boxLabel;
    var meta = metaEl(node);
    if (meta && detail.boxMeta != null) meta.textContent = detail.boxMeta;
  }

  function markEdited(nodeId, isEdited){
    var node = document.getElementById(nodeId);
    if (!node) return;
    node.classList.toggle('is-edited', isEdited);
    var badge = node.querySelector('.edited-badge');
    if (isEdited && !badge) {
      badge = document.createElement('span');
      badge.className = 'edited-badge';
      badge.textContent = 'แก้ไขแล้ว';
      node.insertBefore(badge, node.querySelector('.box-actions'));
    } else if (!isEdited && badge) {
      badge.remove();
    }
  }

  function registerNode(nodeId){
    var node = document.getElementById(nodeId);
    if (!node || node.querySelector('.box-actions')) return;
    var base = JSON.parse(JSON.stringify(STAGE_DETAILS[nodeId]));
    var lbl = labelEl(node), meta = metaEl(node);
    base.boxLabel = lbl ? lbl.textContent : '';
    base.boxMeta = meta ? meta.textContent : '';
    base.shape = currentShape(node);
    ORIGINAL_DETAILS[nodeId] = base;
    STAGE_DETAILS[nodeId] = JSON.parse(JSON.stringify(base));

    // a box added at runtime has no info button yet, so make one
    var info = node.querySelector('.info-btn');
    if (!info) {
      info = document.createElement('button');
      info.type = 'button';
      info.className = 'info-btn';
      info.setAttribute('aria-label', 'ดูข้อมูลอ้างอิงโดยละเอียด');
      info.textContent = 'ⓘ';
      info.addEventListener('click', function(){ openBoxDetail(nodeId); });
      node.appendChild(info);
    }
    var actions = document.createElement('div');
    actions.className = 'box-actions';
    node.insertBefore(actions, info);
    actions.appendChild(info);

    var kebab = document.createElement('button');
    kebab.type = 'button';
    kebab.className = 'kebab-btn';
    kebab.setAttribute('aria-label', 'เมนูตัวเลือกของขั้นตอนนี้');
    kebab.setAttribute('aria-expanded', 'false');
    kebab.setAttribute('draggable', 'false');
    kebab.setAttribute('data-editor-only', ''); // editing a step's data needs an unlocked token
    kebab.hidden = !(window.pslIsEditor && window.pslIsEditor());
    kebab.innerHTML = '<span></span><span></span><span></span>';
    kebab.addEventListener('click', function(evt){
      evt.stopPropagation();
      toggleKebabMenu(nodeId, kebab);
    });
    actions.appendChild(kebab);
  }
  window.pslRegisterNode = registerNode;

  (function initEditing(){
    Object.keys(STAGE_DETAILS).forEach(registerNode);

    var edits = loadEdits();
    Object.keys(edits).forEach(function(nodeId){
      if (!ORIGINAL_DETAILS[nodeId]) return;
      STAGE_DETAILS[nodeId] = edits[nodeId];
      applyDetailToBox(nodeId, edits[nodeId]);
      markEdited(nodeId, true);
    });
    if (window.pslRedrawConnectors) window.pslRedrawConnectors();
  })();

  // a mousedown on a button must not start a lane drag
  document.addEventListener('mousedown', function(evt){
    var btn = evt.target.closest('button');
    if (!btn) return;
    var cell = btn.closest('.lane-cell[draggable="true"]');
    if (!cell) return;
    cell.setAttribute('draggable', 'false');
    document.addEventListener('mouseup', function restore(){
      cell.setAttribute('draggable', 'true');
      document.removeEventListener('mouseup', restore);
    });
  });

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

    var isEdited = !!loadEdits()[nodeId];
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

  function openEditModal(nodeId){
    var d = STAGE_DETAILS[nodeId];
    if (!d) return;
    editingNodeId = nodeId;
    document.getElementById('edit-node-id').textContent = nodeId;
    document.getElementById('edit-reset-btn').hidden = !loadEdits()[nodeId];

    var body = document.getElementById('edit-body');
    body.innerHTML = EDIT_GROUPS.map(function(group){
      var fields = group.fields.map(function(f){
        var raw = getPath(d, f.key);
        var value;
        if (f.key === 'steps') value = (raw || []).join('\n');
        else if (f.type === 'select') value = raw || f.options[0].value;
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
      }).join('');
      return '<div class="edit-group"><div class="edit-group-title">' + group.title + '</div>' +
        '<div class="edit-row">' + fields + '</div></div>';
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
    var detail = JSON.parse(JSON.stringify(ORIGINAL_DETAILS[editingNodeId]));
    detail.equipment = null;
    var equipment = {};
    EDIT_GROUPS.forEach(function(group){
      group.fields.forEach(function(f){
        var el = document.getElementById(fieldInputId(f.key));
        if (!el) return;
        var raw = el.value.trim();
        var value;
        if (f.key === 'steps') {
          value = raw ? raw.split('\n').map(function(s){ return s.trim(); }).filter(Boolean) : [];
        } else if (f.type === 'number') {
          value = raw === '' ? null : Number(raw);
          if (value != null && isNaN(value)) value = null;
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
    var detail = readEditForm();
    STAGE_DETAILS[nodeId] = detail;
    var edits = loadEdits();
    edits[nodeId] = detail;
    saveEdits(edits);
    applyDetailToBox(nodeId, detail);
    markEdited(nodeId, true);
    closeEditModal();
    if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
    if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
  }

  function resetEditForm(){
    if (!editingNodeId) return;
    var nodeId = editingNodeId;
    revertNode(nodeId);
    openEditModal(nodeId);
  }

  function revertNode(nodeId){
    var original = ORIGINAL_DETAILS[nodeId];
    if (!original) return;
    STAGE_DETAILS[nodeId] = JSON.parse(JSON.stringify(original));
    var edits = loadEdits();
    delete edits[nodeId];
    saveEdits(edits);
    applyDetailToBox(nodeId, original);
    markEdited(nodeId, false);
    if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
    if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
  }

  /* ---------- editable lanes, role names and edge labels ---------- */

  (function(){
    var grid = document.getElementById('flow-grid');
    if (!grid) return;

    var customSeq = 0;

    function esc(s){
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function colOf(el){
      var m = (el.getAttribute('style') || '').match(/grid-column:\s*(-?\d+)/);
      return m ? parseInt(m[1], 10) : null;
    }
    function roleHeads(){
      return Array.prototype.slice.call(grid.querySelectorAll('.lane-head'))
        .filter(function(h){ return colOf(h) >= 2; })
        .sort(function(a, b){ return colOf(a) - colOf(b); });
    }
    function deptOf(head){ return head.classList.contains('lane-head-prod') ? 'prod' : 'rd'; }
    function nameOf(head){
      var n = head.querySelector('.lane-head-name');
      return n ? n.textContent.trim() : head.textContent.trim();
    }
    function setName(head, name){
      var n = head.querySelector('.lane-head-name');
      if (n) n.textContent = name;
    }
    // the small badge under a Role's name (e.g. "IN-LAB" / "NON-LAB") — free text, optional
    function tagOf(head){
      var t = head.querySelector('.lane-head-tag');
      return t ? t.textContent.trim() : '';
    }
    function setTag(head, tag){
      var t = head.querySelector('.lane-head-tag');
      if (!tag) { if (t) t.remove(); return; }
      if (!t) {
        t = document.createElement('span');
        t.className = 'lane-head-tag';
        // keep the badge between the name and the (edit-mode-only) tool buttons, matching
        // the static markup order — appending after the tools would sit the badge below them
        var tools = head.querySelector('.lane-head-tools');
        if (tools) head.insertBefore(t, tools); else head.appendChild(t);
      }
      t.textContent = tag;
    }

    window.pslLanes = {
      roleHeads: roleHeads, columnOf: colOf,
      deptOfColumn: function(col){
        var h = grid.querySelector('.lane-head[style*="grid-column:' + col + ';"]');
        return h && h.classList.contains('lane-head-prod') ? 'prod' : 'rd';
      },
      list: function(){
        return roleHeads().map(function(h){
          return { col: colOf(h), name: nameOf(h), dept: deptOf(h) };
        });
      },
      applyTemplate: applyTemplate
    };
    // run once at setup so the grid's actual (possibly runtime-edited) lane widths — and any
    // R&D/Production tab filter already applied by setFocus() before this ran — are reflected
    // immediately, not just after the next lane add/rename/remove
    applyTemplate();

    /* --- edge label overrides --- */
    var edgeLabels = loadState('edgeLabels') || {};
    window.pslEdgeLabelFor = function(key, fallback){
      return Object.prototype.hasOwnProperty.call(edgeLabels, key) ? edgeLabels[key] : fallback;
    };
    function saveEdges(){ saveState('edgeLabels', edgeLabels); }

    /* --- column bookkeeping --- */

    // shift every grid-column at or past `from` one track to the right (or left when dir is -1)
    function shiftColumns(from, dir){
      Array.prototype.forEach.call(grid.children, function(el){
        if (el.classList.contains('dept-header')) return; // recomputed from the lanes instead
        var style = el.getAttribute('style') || '';
        var m = style.match(/grid-column:\s*([^;]+);/);
        if (!m) return;
        var parts = m[1].split('/').map(function(x){ return x.trim(); });
        var next;
        if (parts.length === 1) {
          var n = parseInt(parts[0], 10);
          if (isNaN(n) || n < from) return;
          next = String(n + dir);
        } else {
          var a = parseInt(parts[0], 10), b = parseInt(parts[1], 10);
          if (isNaN(a) || isNaN(b) || b < 0) return; // leave full-width spans (1 / -1) alone
          if (b <= from) return;
          if (a >= from) { a += dir; b += dir; } else { b += dir; }
          next = a + ' / ' + b;
        }
        el.setAttribute('style', style.replace(/grid-column:\s*[^;]+;/, 'grid-column:' + next + ';'));
      });
    }

    function laneHasPair(col){
      return !!grid.querySelector('.lane-cell[style*="grid-column:' + col + ';"] .step-pair');
    }
    function laneIsEmpty(col){
      // .callout markers (e.g. "merge the two lines") are decorative spans, not Process boxes —
      // they widen to cover a newly-inserted lane automatically, so they must not count as content
      return !Array.prototype.some.call(grid.querySelectorAll('.lane-cell'), function(el){
        var m = (el.getAttribute('style') || '').match(/grid-column:\s*(\d+)(?:\s*\/\s*(\d+))?/);
        if (!m) return false;
        var a = parseInt(m[1], 10), b = m[2] ? parseInt(m[2], 10) - 1 : a;
        return a <= col && col <= b;
      });
    }

    // dept-aware: when the R&D/Production tab filter (data-focus on #flow-grid, see setFocus()
    // in the other IIFE) hides a lane's boxes, its own column track collapses to 0px too instead
    // of just sitting there blank — reads roleHeads()/deptOf() live so it never hardcodes which
    // column belongs to which department, same as the rest of this file's convention.
    function applyTemplate(){
      var heads = roleHeads();
      var focus = grid.getAttribute('data-focus');
      var tracks = ['64px'], min = 64;
      heads.forEach(function(h){
        if (focus && deptOf(h) !== focus) { tracks.push('0px'); return; }
        var wide = laneHasPair(colOf(h));
        tracks.push(wide ? 'minmax(310px,2fr)' : 'minmax(140px,1fr)');
        min += wide ? 310 : 140;
      });
      grid.style.gridTemplateColumns = tracks.join(' ');
      grid.style.minWidth = (min + heads.length * 8 + 80) + 'px';
    }

    function syncDeptHeaders(){
      [['rd', '.dept-rd'], ['prod', '.dept-prod']].forEach(function(pair){
        var heads = roleHeads().filter(function(h){ return deptOf(h) === pair[0]; });
        var el = grid.querySelector('.dept-header' + pair[1]);
        if (!el) return;
        if (!heads.length) { el.hidden = true; return; }
        el.hidden = false;
        el.setAttribute('style', 'grid-row:1;grid-column:' + colOf(heads[0]) + ' / ' + (colOf(heads[heads.length - 1]) + 1) + ';');
      });
    }

    function redraw(){
      if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
    }

    /* --- lane operations --- */

    function addLane(dept, name, id, tag, silent){
      var heads = roleHeads();
      var mine = heads.filter(function(h){ return deptOf(h) === dept; });
      var at;
      if (mine.length) at = colOf(mine[mine.length - 1]) + 1;
      else if (dept === 'rd') at = 2;
      else at = (heads.length ? colOf(heads[heads.length - 1]) + 1 : 2);

      shiftColumns(at, 1);

      var head = document.createElement('div');
      head.className = 'lane-head lane-head-' + dept;
      head.setAttribute('style', 'grid-row:2;grid-column:' + at + ';');
      head.setAttribute('data-lane-id', id || ('lane-x' + (++customSeq)));
      head.innerHTML = '<span class="lane-head-name">' + esc(name) + '</span>';
      grid.appendChild(head);
      decorate(head);
      if (tag) setTag(head, tag);
      syncDeptHeaders();
      applyTemplate();
      if (!silent) { persist(); redraw(); }
      return head;
    }

    function removeLane(head){
      var col = colOf(head);
      if (!laneIsEmpty(col)) {
        alert('ลบไม่ได้ — เลนนี้ยังมีกล่อง Process อยู่ ให้ย้ายกล่องออกก่อน (ลากกล่องไปเลนอื่น)');
        return;
      }
      head.remove();
      shiftColumns(col + 1, -1);
      syncDeptHeaders();
      applyTemplate();
      persist();
      redraw();
    }

    function persist(){
      saveState('lanes', {
        lanes: roleHeads().map(function(h){
          return {
            id: h.getAttribute('data-lane-id'),
            dept: deptOf(h),
            name: nameOf(h),
            tag: tagOf(h),
            custom: h.getAttribute('data-lane-id').indexOf('lane-x') === 0
          };
        })
      });
    }

    /* --- edit affordances --- */

    function decorate(head){
      if (head.querySelector('.lane-head-tools')) return;
      var tools = document.createElement('span');
      tools.className = 'lane-head-tools';
      tools.innerHTML = '<button type="button" class="lane-tool" data-act="rename" title="เปลี่ยนชื่อ Role">แก้ชื่อ</button>' +
                        '<button type="button" class="lane-tool" data-act="rename-tag" title="เปลี่ยนข้อความใต้ชื่อ Role (เช่น IN-LAB / NON-LAB)">แก้ Tag</button>' +
                        '<button type="button" class="lane-tool" data-act="remove" title="ลบเลนนี้">ลบ</button>';
      head.appendChild(tools);
    }

    // Sections (phase-head/phase-zone pairs) get the same "แก้ชื่อ" affordance as a Role lane —
    // called both for the zones already in the page markup and for ones added later at runtime
    function decoratePhaseHead(head){
      if (head.querySelector('.phase-head-tools')) return;
      var tools = document.createElement('span');
      tools.className = 'phase-head-tools';
      tools.innerHTML = '<button type="button" class="lane-tool phase-tool" data-act="rename-zone" title="เปลี่ยนชื่อ Section">แก้ชื่อ</button>' +
                        '<button type="button" class="lane-tool phase-tool" data-act="remove-zone" title="ลบ Section นี้">ลบ</button>';
      head.appendChild(tools);
    }
    window.pslDecoratePhaseHead = decoratePhaseHead;

    (function init(){
      // wrap each role name so renaming does not disturb the tag or the tool buttons
      roleHeads().forEach(function(h){
        if (!h.getAttribute('data-lane-id')) h.setAttribute('data-lane-id', 'lane-b' + colOf(h));
        if (!h.querySelector('.lane-head-name')) {
          var tag = h.querySelector('.lane-head-tag');
          var text = h.innerHTML.replace(/<span class="lane-head-tag">[\s\S]*?<\/span>/, '')
                                .replace(/<br\s*\/?>/gi, ' ').trim();
          h.innerHTML = '<span class="lane-head-name"></span>' + (tag ? tag.outerHTML : '');
          h.querySelector('.lane-head-name').textContent = text.replace(/&amp;/g, '&');
        }
        decorate(h);
      });

      grid.querySelectorAll('.phase-head[data-zone]').forEach(decoratePhaseHead);

      [['rd', '.dept-rd'], ['prod', '.dept-prod']].forEach(function(pair){
        var el = grid.querySelector('.dept-header' + pair[1]);
        if (!el || el.querySelector('.lane-add')) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lane-tool lane-add';
        btn.setAttribute('data-dept', pair[0]);
        btn.textContent = '+ เพิ่ม Role';
        el.appendChild(btn);
      });

      // replay saved lanes: first the added ones, then every name + tag
      var saved = loadState('lanes');
      if (saved && saved.lanes) {
        saved.lanes.forEach(function(l){
          if (!l.custom || grid.querySelector('[data-lane-id="' + l.id + '"]')) return;
          var n = parseInt(String(l.id).replace('lane-x', ''), 10);
          if (!isNaN(n) && n > customSeq) customSeq = n;
          addLane(l.dept, l.name, l.id, l.tag, true);
        });
        saved.lanes.forEach(function(l){
          var h = grid.querySelector('[data-lane-id="' + l.id + '"]');
          if (!h) return;
          setName(h, l.name);
          // older saved lanes have no `tag` key at all — leave those role's badge untouched
          // rather than reading it as "clear the tag" (only an explicit '' means "no tag")
          if (Object.prototype.hasOwnProperty.call(l, 'tag')) setTag(h, l.tag);
        });
      }
      applyTemplate();
      syncDeptHeaders();
      redraw();
    })();

    /* --- the small inline editor --- */

    var editor = document.getElementById('inline-editor');
    var editorTarget = null;
    var editorOnDelete = null;

    // onDelete is optional — pass it to also offer a "ลบ" action (used for connector lines,
    // not for lane/Section renames, which never delete anything from here)
    function openEditor(x, y, value, hint, onSave, onDelete){
      editor.querySelector('.inline-editor-hint').textContent = hint;
      var input = editor.querySelector('input');
      input.value = value;
      editorTarget = onSave;
      editorOnDelete = onDelete || null;
      var delBtn = editor.querySelector('[data-act="delete"]');
      if (delBtn) delBtn.hidden = !onDelete;
      editor.hidden = false;
      editor.style.left = Math.max(8, Math.min(x, window.scrollX + document.documentElement.clientWidth - 250)) + 'px';
      editor.style.top = y + 'px';
      input.focus();
      input.select();
    }
    function closeEditor(){ editor.hidden = true; editorTarget = null; editorOnDelete = null; }
    function commitEditor(){
      if (editorTarget) editorTarget(editor.querySelector('input').value.trim());
      closeEditor();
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
    editor.querySelector('input').addEventListener('keydown', function(e){
      if (e.key === 'Enter') { e.preventDefault(); commitEditor(); }
      if (e.key === 'Escape') { e.preventDefault(); closeEditor(); }
    });

    window.pslCloseInlineEditor = closeEditor;
    window.pslOpenInlineEditor = openEditor;

    /* --- wiring --- */

    grid.addEventListener('click', function(evt){
      var btn = evt.target.closest('.lane-tool');
      if (!btn) return;
      evt.preventDefault();
      evt.stopPropagation();
      var r = btn.getBoundingClientRect();

      if (btn.classList.contains('lane-add')) {
        var dept = btn.getAttribute('data-dept');
        openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, '', 'ชื่อ Role ใหม่', function(v){
          if (!v) return;
          // added (and persisted) with the name alone first, so cancelling the tag step below
          // never leaves a Role that exists on screen but was never actually saved
          var head = addLane(dept, v);
          // then chain straight into the tag prompt so a new Role gets the same "IN-LAB / NON-LAB"
          // style badge the built-in Roles have, instead of only ever getting one via "แก้ Tag" later —
          // deferred a tick because commitEditor() closes the (shared) editor right after this
          // callback returns, which would instantly hide the very prompt we're about to open
          setTimeout(function(){
            openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, '',
              'ข้อความใต้ชื่อ Role (เช่น IN-LAB / NON-LAB, เว้นว่างได้)', function(tag){
                if (!tag) return;
                setTag(head, tag);
                persist();
                redraw();
              });
          }, 0);
        });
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
        var current = phead.getAttribute('data-zone-label') ||
          (phead.querySelector('.phase-head-title') || phead).textContent.trim();
        openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, current, 'ชื่อ Section', function(v){
          if (v && window.pslRenameZone) window.pslRenameZone(zoneId, v);
        });
        return;
      }
      var head = btn.closest('.lane-head');
      if (!head) return;
      if (btn.getAttribute('data-act') === 'rename') {
        openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, nameOf(head), 'ชื่อ Role', function(v){
          if (!v) return;
          setName(head, v);
          persist();
          redraw();
        });
      } else if (btn.getAttribute('data-act') === 'rename-tag') {
        // unlike the name, an empty tag is a valid, deliberate choice (no badge shown) —
        // only Cancel/Escape skips this callback entirely, so blank here means "clear it"
        openEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, tagOf(head),
          'ข้อความใต้ชื่อ Role (เช่น IN-LAB / NON-LAB, เว้นว่าง = ไม่แสดง)', function(v){
            setTag(head, v);
            persist();
            redraw();
          });
      } else if (btn.getAttribute('data-act') === 'remove') {
        removeLane(head);
      }
    });

    // edge labels: click the number, or the line itself to add one
    document.getElementById('connector-overlay').addEventListener('click', function(evt){
      if (!grid.hasAttribute('data-editing')) return;
      var el = evt.target.closest('[data-edge]');
      if (!el) return;
      var key = el.getAttribute('data-edge');
      var path = document.querySelector('#connector-overlay path[data-edge="' + key + '"]');
      var gr = grid.getBoundingClientRect();
      var x = gr.left + window.scrollX + parseFloat(path.getAttribute('data-label-x'));
      var y = gr.top + window.scrollY + parseFloat(path.getAttribute('data-label-y'));
      var current = window.pslEdgeLabelFor(key, '') || '';
      var parts = key.split('|');
      openEditor(x, y + 8, current, 'ตัวเลข/ข้อความบนเส้น (เว้นว่าง = ไม่แสดง)', function(v){
        edgeLabels[key] = v;
        saveEdges();
        redraw();
      }, function(){
        if (!confirm('ลบเส้นเชื่อมนี้ออกจากผัง? การลบนี้ย้อนกลับไม่ได้')) return;
        if (window.pslRemoveConnection) window.pslRemoveConnection(parts[0], parts[1]);
      });
    });

    document.getElementById('edit-flow-btn').addEventListener('click', function(){
      var on = grid.hasAttribute('data-editing');
      if (on) { grid.removeAttribute('data-editing'); closeEditor(); }
      else grid.setAttribute('data-editing', '1');
      this.classList.toggle('is-on', !on);
      this.textContent = on ? 'แก้ไขผัง' : 'เสร็จสิ้นการแก้ไข';
      if (window.pslSyncEditToolbar) window.pslSyncEditToolbar();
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
  // The Report page now has several independent "dimensions" (ภาพรวม/Progress/R&D-Production,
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
    }
    function esc(s){
      return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }
    // one horizontal step per Stage: what it is (label), whether real Brance-lot data ever
    // reached it (dot filled vs hollow), and — for the one step with the deepest real evidence —
    // a highlighted ring, so "ทำถึงจุดไหนจริง" reads at a glance instead of scanning a table.
    // Real data here is sparse and non-contiguous (only isolated Stages have any Brance lots
    // tagged at all — see actuals.js's own header note), so "filled" means "has evidence for
    // this Stage specifically", not "reached and passed", and dots are never implied continuous.
    function durationChart(host, dept){
      if (!host) return;
      var furthestId = D.productionActualProgress && D.productionActualProgress.furthestRealStage;
      var deptLabel = dept === 'rnd' ? 'R&D' : 'Production';
      var html = D.durationByStage.map(function(s){
        // presence of the key (not its value) is what says a stage is in this department's
        // scope at all — a stage with no node for this dept in the real swimlane (e.g. 1-4
        // have no Production box, 14-16 have no R&D box) omits the key entirely; `null` means
        // the stage IS this dept's own work but no real Brance-lot evidence reached it yet.
        var inScope = s.isStart || Object.prototype.hasOwnProperty.call(s, dept);
        var label = String(s.label).replace(/^ขั้นที่\s*\S+\s*—\s*/, '');
        if (!inScope) {
          return '<div class="spc-step is-outscope">' +
            '<div class="spc-marker"></div>' +
            '<div class="spc-body">' +
              '<div class="spc-step-no">ขั้นที่ ' + esc(s.step) + '</div>' +
              '<div class="spc-label">' + esc(label) + '</div>' +
              '<div class="spc-plan">อยู่นอกขอบเขตของ ' + deptLabel + '</div>' +
            '</div>' +
          '</div>';
        }
        var d = s[dept];
        var hasActual = s.isStart || !!d;
        var isFurthest = !s.isStart && s.step === furthestId && !!d;
        var planText = s.isStart ? 'จุดเริ่มต้นกระบวนการ'
          : (s.planCumDays == null ? 'แผน: ไม่ระบุวันสะสม' : 'แผน: ' + s.planCumDays + ' วัน (สะสม)');
        var actualHtml = s.isStart ? '' :
          '<div class="spc-actual' + (d ? ' is-ok' : ' is-none') + '">' +
            (d ? 'จริง ' + d.medianDays + ' วัน (พิสัย ' + d.minDays + '–' + d.maxDays + ', n=' + d.n + ')' : 'ยังไม่มีข้อมูลจริง') +
          '</div>';
        return '<div class="spc-step' + (hasActual ? ' is-actual' : '') + (isFurthest ? ' is-furthest' : '') + '">' +
          '<div class="spc-marker"></div>' +
          '<div class="spc-body">' +
            '<div class="spc-step-no">ขั้นที่ ' + esc(s.step) + '</div>' +
            '<div class="spc-label">' + esc(label) + '</div>' +
            '<div class="spc-plan">' + planText + '</div>' +
            actualHtml +
          '</div>' +
        '</div>';
      }).join('');
      host.innerHTML = '<div class="spc-row">' + html + '</div>';
    }
    // the compact "ผลกล้า/ผลผลิต" readout appended under each chart — R&D's output is what it
    // delivers to Production (bottles); Production's is the seedling count at the final Stage.
    // Both numbers already exist in byDeptReport (computed and explained in actuals.js) — this
    // just surfaces them next to the chart instead of only in the separate compare-cards below.
    function durationOutcome(host, dept){
      if (!host) return;
      var badge, planText, actualHtml;
      if (dept === 'rnd') {
        var dl = D.deliveryToProduction;
        badge = 'ผลผลิตส่งมอบ Production';
        planText = 'เป้าตามแผน ≈ ' + num(dl.targetPerMonthApprox) + ' ขวด/เดือน';
        actualHtml = '<span class="spc-outcome-actual' + (dl.actualCumulativeBottles > 0 ? ' is-ok' : ' is-none') + '">จริงสะสม ' +
          num(dl.actualCumulativeBottles) + ' ขวด</span>';
      } else {
        var pp = D.productionActualProgress, fs = D.finalStageTarget;
        badge = 'ผลกล้าที่ได้ (Stage สุดท้าย)';
        planText = 'เป้าตามแผน ≈ ' + num(fs.perCycleSeedlings) + ' กล้า/รอบ';
        actualHtml = pp.hasReachedHandoff
          ? '<span class="spc-outcome-actual is-ok">จริง ' + num(pp.estSeedlings) + ' กล้า</span>'
          : '<span class="spc-outcome-actual is-none">ยังไม่มีข้อมูลจริงถึงจุดนี้ — ไกลสุด: ' + esc(pp.furthestRealStageLabel) + '</span>';
      }
      host.innerHTML = '<span class="spc-outcome-badge">' + badge + '</span>' +
        '<div class="spc-outcome-body"><span class="spc-outcome-plan">' + planText + '</span>' + actualHtml + '</div>';
    }

    // ---------- R&D tab ----------
    var rndHost = document.getElementById('rnd-compare');
    if (rndHost) {
      compareCard(rndHost, 'อัตราขยายพันธุ์ต่อรอบ Sub-culture',
        '≥ ' + D.multiplicationRate.planX + '×', D.multiplicationRate.actualX + '×',
        num(A.transfer.stagedBefore) + ' ขวด → ' + num(A.transfer.stagedAfter) + ' ขวด (' +
          A.transfer.stagedRounds + ' รอบที่มี Stage กำกับ)',
        D.multiplicationRate.note,
        D.multiplicationRate.actualX >= D.multiplicationRate.planX ? 'ok' : 'off');
      compareCard(rndHost, 'Contamination สะสมทั้งกระบวนการ',
        '≤ ' + D.contaminationCumulative.planPct + '%', D.contaminationCumulative.actualPct + '%',
        'เสีย ' + num(A.losses.totalLost) + ' จาก ' + num(A.losses.totalHandled) + ' ขวดที่ผ่านมือ',
        D.contaminationCumulative.note,
        D.contaminationCumulative.actualPct <= D.contaminationCumulative.planPct ? 'ok' : 'off');

      durationChart(document.getElementById('rnd-duration-chart'), 'rnd');
      durationOutcome(document.getElementById('rnd-duration-outcome'), 'rnd');
      document.getElementById('rnd-duration-note').textContent = D.durationNote;

      var dl = D.deliveryToProduction;
      var delivHost = document.getElementById('rnd-delivery-compare');
      compareCard(delivHost, 'ส่งมอบให้ Production (ขวด/เดือน, เฉลี่ย)',
        '≈ ' + num(dl.targetPerMonthApprox) + ' ขวด/เดือน', num(dl.actualCumulativeBottles) + ' ขวด (สะสม)',
        dl.actualByMonth.length ? dl.actualByMonth.map(function(m){ return m.month + ': ' + num(m.bottles) + ' ขวด'; }).join(' · ')
                                 : 'ไม่มีเดือนไหนมีการส่งมอบเลย',
        dl.targetNote, 'check');
      document.getElementById('rnd-delivery-note').textContent = dl.actualNote;
      document.getElementById('rnd-lotsize-note').innerHTML =
        '<b>ขนาดล็อตเฉลี่ยของ R&D:</b> ' + D.avgLotSize.meanBottles + ' ขวด/ล็อต (มัธยฐาน ' +
        D.avgLotSize.medianBottles + ' ขวด, พิสัย ' + D.avgLotSize.minBottles + '–' + D.avgLotSize.maxBottles +
        ' ขวด, นับจาก ' + D.avgLotSize.lotsWithQty + ' ใน ' + D.avgLotSize.totalLots + ' ล็อตที่มีข้อมูลปริมาณ)';
    }

    // ---------- Production tab ----------
    var prodHost = document.getElementById('production-compare');
    if (prodHost) {
      compareCard(prodHost, 'Contamination สะสมทั้งกระบวนการ',
        '≤ ' + D.contaminationCumulative.planPct + '%', D.contaminationCumulative.actualPct + '%',
        null, D.contaminationCumulative.note,
        D.contaminationCumulative.actualPct <= D.contaminationCumulative.planPct ? 'ok' : 'off');

      durationChart(document.getElementById('production-duration-chart'), 'production');
      durationOutcome(document.getElementById('production-duration-outcome'), 'production');
      document.getElementById('production-duration-note').textContent = D.durationNote;

      var fs = D.finalStageTarget;
      var pp = D.productionActualProgress;
      var fsHost = document.getElementById('production-finalstage-compare');
      compareCard(fsHost, 'จำนวนกล้าต่อ 1 ล็อตการผลิต (Stage สุดท้าย, หัก KPI แล้ว)',
        '≈ ' + num(fs.perCycleSeedlings) + ' กล้า/รอบ',
        pp.hasReachedHandoff ? num(pp.estSeedlings) + ' กล้า' : 'ยังไม่มีข้อมูลจริง',
        num(fs.baseSeedlingsAt10B) + ' กล้าที่ Stage 10B × ' + fs.cumulativeKpiMultiplier + '%',
        fs.note, 'check');
      document.getElementById('production-finalstage-note').innerHTML =
        '<b>ความคืบหน้าจริงตอนนี้:</b> ไกลสุดที่มีข้อมูล = ' + pp.furthestRealStageLabel + '<br>' + pp.note;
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

  /* ---------- adding a Process box, and publishing edits to the site ---------- */

  (function(){
    var grid = document.getElementById('flow-grid');
    if (!grid) return;

    function esc(s){
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function rowOf(el){
      var m = (el.getAttribute('style') || '').match(/grid-row:\s*(-?\d+)/);
      return m ? parseInt(m[1], 10) : null;
    }
    function colOf(el){
      var m = (el.getAttribute('style') || '').match(/grid-column:\s*(-?\d+)/);
      return m ? parseInt(m[1], 10) : null;
    }

    // mirror of the column shifter: open a gap at `from` so a new step can sit there
    function shiftRows(from, dir){
      Array.prototype.forEach.call(grid.children, function(el){
        var style = el.getAttribute('style') || '';
        var m = style.match(/grid-row:\s*([^;]+);/);
        if (!m) return;
        var parts = m[1].split('/').map(function(x){ return x.trim(); });
        var next;
        if (parts.length === 1) {
          var n = parseInt(parts[0], 10);
          if (isNaN(n) || n < from) return;
          next = String(n + dir);
        } else {
          var a = parseInt(parts[0], 10), b = parseInt(parts[1], 10);
          if (isNaN(a) || isNaN(b) || b < 0) return;  // leave full-height spans alone
          if (b < from) return; // a span ending exactly at `from` still needs to grow to include it
          if (a >= from) { a += dir; b += dir; } else { b += dir; }
          next = a + ' / ' + b;
        }
        el.setAttribute('style', style.replace(/grid-row:\s*[^;]+;/, 'grid-row:' + next + ';'));
      });
    }

    function lastContentRow(){
      var max = 0;
      Array.prototype.forEach.call(grid.querySelectorAll('.lane-cell, .step-badge, .callout'), function(el){
        var r = rowOf(el);
        if (r != null && r > max) max = r;
      });
      return max;
    }

    // true if some OTHER cell still occupies this row — a row commonly holds parallel R&D/
    // Production boxes side by side, so removing one box must not assume the row is now empty
    function rowHasContent(row, excludeCell){
      return Array.prototype.some.call(grid.querySelectorAll('.lane-cell, .callout'), function(el){
        if (el === excludeCell) return false;
        return rowOf(el) === row;
      });
    }

    function boxInnerHTML(shape, label, meta){
      if (shape === 'decision') {
        return '<div class="diamond-inner"><strong>' + esc(label) + '</strong><span class="shape-split">' + esc(meta || '') + '</span></div>';
      }
      return '<strong>' + esc(label) + '</strong><span class="shape-meta">' + esc(meta || '') + '</span>';
    }

    // which zone a row falls in, so a new box inherits the right area filter
    function zoneForRow(row){
      var found = null;
      grid.querySelectorAll('.phase-zone[data-zone]').forEach(function(z){
        var m = (z.getAttribute('style') || '').match(/grid-row:\s*(\d+)\s*\/\s*(\d+)/);
        if (m && row >= +m[1] && row < +m[2]) found = z.getAttribute('data-zone');
      });
      return found;
    }

    function addBox(opts){
      var at = opts.afterRow + 1;
      shiftRows(at, 1);

      var id = 'node-custom-' + Date.now().toString(36);
      var dept = window.pslLanes.deptOfColumn(opts.col);
      var shape = opts.shape || 'process';

      var badge = document.createElement('div');
      badge.className = 'step-badge';
      badge.setAttribute('style', 'grid-row:' + at + ';grid-column:1;');
      badge.textContent = opts.step || 'ขั้นใหม่';

      var cell = document.createElement('div');
      cell.className = 'lane-cell';
      cell.setAttribute('data-dept', dept);
      cell.setAttribute('style', 'grid-row:' + at + ';grid-column:' + opts.col + ';');
      cell.innerHTML = '<div class="shape-' + shape + '" id="' + id + '">' + boxInnerHTML(shape, opts.label, opts.meta) + '</div>';

      var divider = document.createElement('div');
      divider.className = 'row-divider';
      divider.setAttribute('style', 'grid-row:' + at + ';');

      grid.appendChild(badge); grid.appendChild(cell); grid.appendChild(divider);
      if (window.pslMakeDraggable) window.pslMakeDraggable(cell);

      var zone = zoneForRow(at);
      if (zone) { badge.setAttribute('data-phase', zone); cell.setAttribute('data-phase', zone); }
      removeZonePlaceholder(zone);

      STAGE_DETAILS[id] = {
        title: opts.label, dept: dept === 'prod' ? 'Production' : 'R&D',
        dayStart: null, duration: null, formula: null, steps: [],
        equipment: null, layout: null, rate: null, unit: null,
        bottlesFrom: null, qtyTo: null, note: null, doc: null, control: null,
        boxLabel: opts.label, boxMeta: opts.meta || '', shape: shape
      };
      if (window.pslRegisterNode) window.pslRegisterNode(id);

      var edits = loadEdits();
      edits[id] = STAGE_DETAILS[id];
      saveEdits(edits);
      saveAddedBoxes(getAddedBoxes().concat([{
        id: id, step: badge.textContent, label: opts.label, meta: opts.meta || '',
        col: opts.col, afterRow: opts.afterRow, shape: shape
      }]));

      if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      return id;
    }

    // a zone that had no Process boxes yet (a brand-new BU) shows a "still empty" placeholder —
    // once a real box lands there it isn't empty any more, so the placeholder has to go
    function removeZonePlaceholder(zone){
      if (!zone) return;
      var ph = grid.querySelector('.zone-placeholder[data-phase="' + zone + '"]');
      if (ph) ph.remove();
    }

    /* ---------- Sections (zones): a Process box only ever exists under a Role (lane), a
       Stage (row position) and a Section — so a brand-new Section has to be a first-class,
       addable/renameable thing too, not something baked into the page markup. A new Section
       always appends at the very end of the flow: a phase-head row plus a still-empty
       placeholder row, exactly the shape an empty built-in zone (e.g. BU101's) already has. */
    var zoneSeq = 0;
    var ZONE_PALETTE = ['decision', 'handover', 'loop', 'rd', 'prod'];

    function addZoneDOM(id, label, colorVar){
      var headRow = lastContentRow() + 1;
      var phRow = headRow + 1;

      var zoneDiv = document.createElement('div');
      zoneDiv.className = 'phase-zone';
      zoneDiv.setAttribute('data-zone', id);
      zoneDiv.setAttribute('style', '--zone:var(--' + colorVar + ');--zone-soft:var(--' + colorVar + '-soft);' +
        'grid-row:' + headRow + ' / ' + (headRow + 2) + ';grid-column:1 / -1;');

      var head = document.createElement('div');
      head.className = 'phase-head';
      head.setAttribute('data-zone', id);
      head.setAttribute('data-zone-label', label);
      head.setAttribute('style', '--zone:var(--' + colorVar + ');grid-row:' + headRow + ';grid-column:1 / -1;');
      head.innerHTML = '<span class="phase-head-dot"></span><span class="phase-head-title">' + esc(label) + '</span>';

      var ph = document.createElement('div');
      ph.className = 'zone-placeholder';
      ph.setAttribute('data-phase', id);
      ph.setAttribute('style', 'grid-row:' + phRow + ';grid-column:1 / -1;');
      ph.textContent = 'ยังไม่มีขั้นตอนในโซนนี้';

      grid.appendChild(zoneDiv); grid.appendChild(head); grid.appendChild(ph);
      if (window.pslDecoratePhaseHead) window.pslDecoratePhaseHead(head);
      return head;
    }

    function persistZones(){
      saveState('zones', window.pslZoneList().map(function(z){
        return { id: z.id, label: z.name, custom: z.id.indexOf('zone-x') === 0 };
      }));
    }

    function addZone(label){
      var id = 'zone-x' + (++zoneSeq);
      var used = window.pslZoneList().length;
      addZoneDOM(id, label, ZONE_PALETTE[used % ZONE_PALETTE.length]);
      persistZones();
      if (window.pslRebuildPhaseTabs) window.pslRebuildPhaseTabs();
      if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
      return id;
    }

    function renameZone(id, label){
      var head = grid.querySelector('.phase-head[data-zone="' + id + '"]');
      if (!head) return;
      head.setAttribute('data-zone-label', label);
      var title = head.querySelector('.phase-head-title');
      if (title) title.textContent = label;
      persistZones();
      if (window.pslRebuildPhaseTabs) window.pslRebuildPhaseTabs();
    }

    window.pslAddZone = addZone;
    window.pslRenameZone = renameZone;

    // replay Sections that were added or renamed in an earlier session or published to the
    // site — this has to run before boxes replay below, since a box's zone (and whether it
    // clears that zone's "still empty" placeholder) depends on the zone already existing
    // pure DOM removal of a Section (no persistence) — shared by the interactive delete and by
    // replaying a Section that was deleted in an earlier session (present in the static markup,
    // but no longer listed in the saved zones snapshot)
    function removeZoneDOM(id){
      var head = grid.querySelector('.phase-head[data-zone="' + id + '"]');
      var zoneDiv = grid.querySelector('.phase-zone[data-zone="' + id + '"]');
      if (!head || !zoneDiv) return false;
      var m = (zoneDiv.getAttribute('style') || '').match(/grid-row:\s*(\d+)\s*\/\s*(\d+)/);
      if (!m) return false;
      var headRow = +m[1], span = +m[2] - +m[1];
      var placeholder = grid.querySelector('.zone-placeholder[data-phase="' + id + '"]');
      head.remove();
      if (placeholder) placeholder.remove();
      zoneDiv.remove();
      shiftRows(headRow + span, -span);
      return true;
    }

    function removeZone(id){
      var hasContent = Array.prototype.some.call(
        grid.querySelectorAll('.lane-cell[data-phase="' + id + '"], .callout[data-phase="' + id + '"]'),
        function(){ return true; }
      );
      if (hasContent) {
        alert('ลบไม่ได้ — Section นี้ยังมีขั้นตอนอยู่ ให้ย้ายหรือลบขั้นตอนออกก่อน');
        return;
      }
      if (!removeZoneDOM(id)) return;
      persistZones();
      if (window.pslRebuildPhaseTabs) window.pslRebuildPhaseTabs();
      if (window.pslRedrawConnectors) requestAnimationFrame(window.pslRedrawConnectors);
    }
    window.pslRemoveZone = removeZone;

    (function replayZones(){
      var saved = loadState('zones');
      if (!saved) return;
      saved.forEach(function(z){
        if (!z.custom || grid.querySelector('.phase-head[data-zone="' + z.id + '"]')) return;
        var n = parseInt(String(z.id).replace('zone-x', ''), 10);
        if (!isNaN(n) && n > zoneSeq) zoneSeq = n;
        var used = grid.querySelectorAll('.phase-head[data-zone]').length;
        addZoneDOM(z.id, z.label, ZONE_PALETTE[used % ZONE_PALETTE.length]);
      });
      saved.forEach(function(z){
        var head = grid.querySelector('.phase-head[data-zone="' + z.id + '"]');
        if (!head) return;
        head.setAttribute('data-zone-label', z.label);
        var title = head.querySelector('.phase-head-title');
        if (title) title.textContent = z.label;
      });
      // a Section present in the static markup but missing from this (non-null, so authoritative)
      // saved snapshot was deleted in an earlier session and published — remove it here too
      var keepIds = {};
      saved.forEach(function(z){ keepIds[z.id] = true; });
      Array.prototype.slice.call(grid.querySelectorAll('.phase-head[data-zone]')).forEach(function(head){
        var zid = head.getAttribute('data-zone');
        if (!keepIds[zid]) removeZoneDOM(zid);
      });
      if (window.pslRebuildPhaseTabs) window.pslRebuildPhaseTabs();
    })();

    // pure DOM removal of a Process box (no persistence) — shared by the interactive delete and
    // by replaying a box that was deleted in an earlier session
    function removeBoxDOM(id){
      var node = document.getElementById(id);
      if (!node) return false;
      var cell = node.closest('.lane-cell');
      if (!cell) return false;
      var at = rowOf(cell);
      if (at == null) return false;
      var pair = node.closest('.step-pair');
      var sharesCell = pair && pair.querySelectorAll('.shape-process, .shape-decision, .shape-terminator').length > 1;
      if (sharesCell) {
        node.remove();
      } else {
        cell.remove();
        if (!rowHasContent(at)) {
          var badge = grid.querySelector('.step-badge[style*="grid-row:' + at + ';"]');
          if (badge) badge.remove();
          var divider = grid.querySelector('.row-divider[style*="grid-row:' + at + ';"]');
          if (divider) divider.remove();
          shiftRows(at + 1, -1);
        }
      }
      delete STAGE_DETAILS[id];
      delete ORIGINAL_DETAILS[id];
      return true;
    }

    (function replayRemovedNodes(){
      (loadState('removedNodes') || []).forEach(function(id){ removeBoxDOM(id); });
    })();

    // pure DOM reposition of a Process box (no persistence) — shared by the interactive move
    // and by replaying a box that was moved in an earlier session. Returns the box's new
    // afterRow/shape/step/label/meta (as actually applied) for the caller to persist, or null
    // if the box no longer exists.
    function moveBoxDOM(id, opts){
      var node = document.getElementById(id);
      if (!node) return null;
      var oldCell = node.closest('.lane-cell');
      if (!oldCell) return null;
      var oldRow = rowOf(oldCell);
      var pair = node.closest('.step-pair');
      var sharesCell = pair && pair.querySelectorAll('.shape-process, .shape-decision, .shape-terminator').length > 1;

      var oldBadgeEl = grid.querySelector('.step-badge[style*="grid-row:' + oldRow + ';"]');
      var oldBadgeText = oldBadgeEl ? oldBadgeEl.textContent : 'ขั้นใหม่';
      var label = (labelEl(node) || {}).textContent || '';
      var metaText = (metaEl(node) || {}).textContent || '';
      var shape = opts.shape || currentShape(node);

      var removedRow = false;
      if (sharesCell) {
        node.remove();
      } else {
        oldCell.remove();
        if (!rowHasContent(oldRow)) {
          if (oldBadgeEl) oldBadgeEl.remove();
          var oldDivider = grid.querySelector('.row-divider[style*="grid-row:' + oldRow + ';"]');
          if (oldDivider) oldDivider.remove();
          shiftRows(oldRow + 1, -1);
          removedRow = true;
        }
      }

      // the target row the caller computed may itself have shifted if the old position's row
      // was removed above and sat before it
      var targetAfterRow = opts.afterRow;
      if (removedRow && targetAfterRow > oldRow) targetAfterRow -= 1;
      var at = targetAfterRow + 1;
      shiftRows(at, 1);

      applyShapeTemplateToNode(node, shape);
      var lbl = labelEl(node); if (lbl) lbl.textContent = label;
      var meta = metaEl(node); if (meta) meta.textContent = metaText;

      var dept = window.pslLanes.deptOfColumn(opts.col);
      var cell = document.createElement('div');
      cell.className = 'lane-cell';
      cell.setAttribute('data-dept', dept);
      cell.setAttribute('style', 'grid-row:' + at + ';grid-column:' + opts.col + ';');
      cell.appendChild(node);

      var badge = document.createElement('div');
      badge.className = 'step-badge';
      badge.setAttribute('style', 'grid-row:' + at + ';grid-column:1;');
      badge.textContent = opts.step || oldBadgeText;

      var divider = document.createElement('div');
      divider.className = 'row-divider';
      divider.setAttribute('style', 'grid-row:' + at + ';');

      grid.appendChild(badge); grid.appendChild(cell); grid.appendChild(divider);
      if (window.pslMakeDraggable) window.pslMakeDraggable(cell);

      var zone = zoneForRow(at);
      if (zone) { badge.setAttribute('data-phase', zone); cell.setAttribute('data-phase', zone); }
      removeZonePlaceholder(zone);

      if (STAGE_DETAILS[id]) STAGE_DETAILS[id].shape = shape;

      return { afterRow: targetAfterRow, col: opts.col, shape: shape, step: badge.textContent, label: label, meta: metaText };
    }

    (function replayBoxMoves(){
      var moves = loadState('boxMoves') || {};
      Object.keys(moves).forEach(function(id){
        if (!document.getElementById(id)) return;
        moveBoxDOM(id, moves[id]);
      });
    })();

    function getAddedBoxes(){ return loadState('addedBoxes') || []; }
    function saveAddedBoxes(list){ saveState('addedBoxes', list); }

    // replay boxes that were added in an earlier session or published to the site
    (function replay(){
      // applySavedLayout() (in the drag-setup IIFE) already ran before this box existed, so a
      // previous drag of this same box has to be re-applied here from the saved layout directly
      var savedLayout = loadState('laneLayout') || {};
      getAddedBoxes().forEach(function(b){
        if (document.getElementById(b.id)) return;
        var col = savedLayout[b.id] || b.col;
        var at = b.afterRow + 1;
        var shape = b.shape || 'process';
        shiftRows(at, 1);
        var badge = document.createElement('div');
        badge.className = 'step-badge';
        badge.setAttribute('style', 'grid-row:' + at + ';grid-column:1;');
        badge.textContent = b.step;
        var cell = document.createElement('div');
        cell.className = 'lane-cell';
        cell.setAttribute('data-dept', window.pslLanes.deptOfColumn(col));
        cell.setAttribute('style', 'grid-row:' + at + ';grid-column:' + col + ';');
        cell.innerHTML = '<div class="shape-' + shape + '" id="' + b.id + '">' + boxInnerHTML(shape, b.label, b.meta) + '</div>';
        var divider = document.createElement('div');
        divider.className = 'row-divider';
        divider.setAttribute('style', 'grid-row:' + at + ';');
        grid.appendChild(badge); grid.appendChild(cell); grid.appendChild(divider);
        if (window.pslMakeDraggable) window.pslMakeDraggable(cell);
        var zone = zoneForRow(at);
        if (zone) { badge.setAttribute('data-phase', zone); cell.setAttribute('data-phase', zone); }
        removeZonePlaceholder(zone);
        if (!STAGE_DETAILS[b.id]) {
          STAGE_DETAILS[b.id] = { title: b.label, dept: 'R&D', dayStart: null, duration: null,
            formula: null, steps: [], equipment: null, layout: null, rate: null, unit: null,
            bottlesFrom: null, qtyTo: null, note: null, doc: null, control: null,
            boxLabel: b.label, boxMeta: b.meta || '', shape: shape };
        }
        if (window.pslRegisterNode) window.pslRegisterNode(b.id);
      });
    })();

    // any Process box can be deleted now, not just ones added through this same feature —
    // removeBoxDOM already tells apart a shared row/step-pair from a box that's the row's sole
    // occupant, so the row only actually closes up when nothing else needs it
    function removeBox(id){
      if (!removeBoxDOM(id)) return;
      var isCustom = id.indexOf('node-custom-') === 0;
      var edits = loadEdits();
      if (edits[id]) { delete edits[id]; saveEdits(edits); }
      var layout = loadState('laneLayout') || {};
      if (layout[id]) { delete layout[id]; saveState('laneLayout', layout); }
      var moves = loadState('boxMoves') || {};
      if (moves[id]) { delete moves[id]; saveState('boxMoves', moves); }
      if (isCustom) {
        saveAddedBoxes(getAddedBoxes().filter(function(b){ return b.id !== id; }));
      } else {
        var removed = loadState('removedNodes') || [];
        if (removed.indexOf(id) === -1) saveState('removedNodes', removed.concat([id]));
      }

      if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){ if (window.pslRedrawConnectors) window.pslRedrawConnectors(); });
      });
    }

    // reassigns a box's Role (lane/column), Stage (row position) and/or Section (via the target
    // row's zone), and optionally its symbol — the same three things the add-box dialog asks for
    function moveBox(id, opts){
      var result = moveBoxDOM(id, opts);
      if (!result) return;
      var isCustom = id.indexOf('node-custom-') === 0;

      var edits = loadEdits();
      if (edits[id]) { edits[id].shape = result.shape; saveEdits(edits); }

      var layout = loadState('laneLayout') || {};
      if (layout[id]) { delete layout[id]; saveState('laneLayout', layout); }

      if (isCustom) {
        var list = getAddedBoxes().filter(function(b){ return b.id !== id; });
        list.push({ id: id, step: result.step, label: result.label, meta: result.meta,
          col: result.col, afterRow: result.afterRow, shape: result.shape });
        saveAddedBoxes(list);
      } else {
        var moves = loadState('boxMoves') || {};
        moves[id] = { col: result.col, afterRow: result.afterRow, shape: result.shape, step: result.step };
        saveState('boxMoves', moves);
      }

      if (window.pslRefreshStaleBanner) window.pslRefreshStaleBanner();
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){ if (window.pslRedrawConnectors) window.pslRedrawConnectors(); });
      });
    }

    window.pslAddBox = addBox;
    window.pslRemoveBox = removeBox;
    window.pslMoveBox = moveBox;
    window.pslFlowState = function(){
      return {
        stageEdits: loadEdits(),
        lanes: loadState('lanes'),
        edgeLabels: loadState('edgeLabels'),
        laneLayout: loadState('laneLayout'),
        addedBoxes: getAddedBoxes(),
        zones: loadState('zones'),
        removedNodes: loadState('removedNodes'),
        boxMoves: loadState('boxMoves'),
        connEdits: loadState('connEdits')
      };
    };
    window.pslNextRowChoices = function(zoneId){
      var seen = {};
      Array.prototype.forEach.call(grid.querySelectorAll('.step-badge'), function(b){
        var r = rowOf(b);
        if (r != null) seen[r] = b.textContent.trim();
      });
      var out = [];
      // every zone needs at least one valid anchor even with zero Process boxes in it yet
      // (a brand-new BU's zones start out completely empty) — the zone's own header row does
      window.pslZoneList().forEach(function(z){
        var head = grid.querySelector('.phase-head[data-zone="' + z.id + '"]');
        var r = head && rowOf(head);
        if (r != null) out.push({ row: r, label: 'ต้นโซนนี้ (ก่อนขั้นตอนแรก)', zone: z.id });
      });
      Object.keys(seen).map(Number).sort(function(a, b){ return a - b; }).forEach(function(r){
        out.push({ row: r, label: seen[r], zone: zoneForRow(r) });
      });
      var lastRow = lastContentRow();
      out.push({ row: lastRow, label: 'ท้ายสุดของผัง', zone: zoneForRow(lastRow) });
      if (zoneId) out = out.filter(function(r){ return r.zone === zoneId; });
      return out;
    };
  })();

  /* ---------- the add-box form, and publishing edits back to the repository ---------- */

  (function(){
    var bar = document.querySelector('.focus-bar');
    var grid = document.getElementById('flow-grid');
    var dlg = document.getElementById('add-box-dialog');
    var pubDlg = document.getElementById('publish-dialog');
    if (!bar || !grid || !dlg || !pubDlg) return;

    function mkBtn(id, text){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'edit-flow-btn is-extra'; b.id = id; b.textContent = text;
      b.setAttribute('data-editor-only', '');
      b.hidden = !(window.pslIsEditor && window.pslIsEditor());
      bar.appendChild(b);
      return b;
    }
    var addBtn = mkBtn('add-box-btn', '+ เพิ่มกล่อง Process');
    var zoneBtn = mkBtn('add-zone-btn', '+ เพิ่ม Section');
    var connDlg = document.getElementById('add-conn-dialog');
    var connBtn = connDlg ? mkBtn('add-conn-btn', '+ เพิ่มเส้นเชื่อม') : null;
    // a Process box only ever exists under a Role, a Stage and a Section — so all of these
    // need "แก้ไขผัง" (edit mode) on, same as the lane tools, not just being logged in
    addBtn.hidden = zoneBtn.hidden = !(window.pslIsEditor && window.pslIsEditor() && grid.hasAttribute('data-editing'));
    if (connBtn) connBtn.hidden = addBtn.hidden;
    var pubBtn = FLOW.repo ? mkBtn('publish-btn', 'บันทึกขึ้นเว็บ') : null;
    // backup/restore are safety nets around publishing, not part of editing the flow itself —
    // visible whenever logged in, same as pubBtn, no need for "แก้ไขผัง" edit mode
    var backupBtn = FLOW.repo ? mkBtn('backup-btn', 'สำรองข้อมูล') : null;
    var restoreBtn = FLOW.repo ? mkBtn('restore-btn', 'คืนค่า') : null;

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

    // one unified list spanning every Section, grouped under an <optgroup> per Section —
    // the Section itself is never a separate field the user picks: it's implied by whichever
    // anchor row they choose here, and `addBox`/`moveBox` derive it straight from that row
    // (zoneForRow(at)) regardless. An earlier version filtered this list down to a single
    // Section chosen from its own dropdown (defaulting to the LAST one), which meant every
    // earlier Section's steps were invisible until you noticed and changed that dropdown first —
    // in effect, inserting a step anywhere but the very end of the flow looked impossible.
    function populateAfterChoices(){
      var afterField = dlg.querySelector('[data-f="after"]');
      var choices = window.pslNextRowChoices(null);
      var zones = window.pslZoneList();
      if (!zones.length) {
        afterField.innerHTML = choices.map(function(r){
          return '<option value="' + r.row + '">' + esc(r.label) + '</option>';
        }).join('');
        return;
      }
      var byZone = {};
      choices.forEach(function(r){
        var key = r.zone || '';
        (byZone[key] = byZone[key] || []).push(r);
      });
      afterField.innerHTML = zones.map(function(z){
        var rows = (byZone[z.id] || []).sort(function(a, b){ return a.row - b.row; });
        if (!rows.length) return '';
        return '<optgroup label="' + esc(z.name) + '">' +
          rows.map(function(r){ return '<option value="' + r.row + '">' + esc(r.label) + '</option>'; }).join('') +
          '</optgroup>';
      }).join('');
    }

    function populateCol(){
      dlg.querySelector('[data-f="col"]').innerHTML = window.pslLanes.list().map(function(l){
        return '<option value="' + l.col + '">' + esc(l.name) + ' (' + (l.dept === 'prod' ? 'Production' : 'R&D') + ')</option>';
      }).join('');
    }

    addBtn.addEventListener('click', function(){
      if (!window.pslIsEditor()) { document.getElementById('auth-btn').click(); return; }
      dlg.dataset.mode = 'add';
      dlg.dataset.editId = '';
      dlg.querySelector('[data-dialog-title]').textContent = 'เพิ่มกล่อง Process';
      dlg.querySelector('[data-act="add"]').textContent = 'เพิ่มกล่อง';
      dlg.querySelectorAll('[data-f-group="content"]').forEach(function(l){ l.hidden = false; });
      populateCol();
      populateAfterChoices();
      shapeField.value = 'process';
      ['label', 'meta', 'step'].forEach(function(f){ dlg.querySelector('[data-f="' + f + '"]').value = ''; });
      dlg.hidden = false;
      dlg.querySelector('[data-f="label"]').focus();
    });

    // reuses the same dialog to reassign an EXISTING box's Role/Zone/Stage and/or symbol —
    // content (label/meta) is edited separately, through "แก้ไขข้อมูล", so those fields stay hidden here
    window.pslOpenMoveDialog = function(nodeId){
      if (!window.pslIsEditor()) { document.getElementById('auth-btn').click(); return; }
      var node = document.getElementById(nodeId);
      if (!node) return;
      var cell = node.closest('.lane-cell');
      var colM = (cell.getAttribute('style') || '').match(/grid-column:\s*(\d+)/);
      var curCol = colM ? colM[1] : null;
      var rowM = (cell.getAttribute('style') || '').match(/grid-row:\s*(\d+)/);
      var curRow = rowM ? parseInt(rowM[1], 10) : null;
      var curShape = ['process', 'terminator', 'decision'].filter(function(s){
        return node.classList.contains('shape-' + s);
      })[0] || 'process';

      dlg.dataset.mode = 'move';
      dlg.dataset.editId = nodeId;
      dlg.querySelector('[data-dialog-title]').textContent = 'ย้ายตำแหน่ง / เปลี่ยนรูปแบบ';
      dlg.querySelector('[data-act="add"]').textContent = 'ย้าย/บันทึก';
      dlg.querySelectorAll('[data-f-group="content"]').forEach(function(l){ l.hidden = true; });
      populateCol();
      populateAfterChoices();
      if (curCol) dlg.querySelector('[data-f="col"]').value = curCol;
      if (curRow != null) {
        // default "after" to the anchor immediately above the box's current spot, so opening
        // the move dialog starts near where the box already is instead of the very first option
        var afterField = dlg.querySelector('[data-f="after"]');
        var best = null;
        Array.prototype.forEach.call(afterField.options, function(o){
          var r = parseInt(o.value, 10);
          if (r < curRow && (best == null || r > best)) best = r;
        });
        if (best != null) afterField.value = String(best);
      }
      shapeField.value = curShape;
      dlg.querySelector('[data-f="step"]').value = '';
      dlg.hidden = false;
    };

    zoneBtn.addEventListener('click', function(){
      if (!window.pslIsEditor()) { document.getElementById('auth-btn').click(); return; }
      var r = zoneBtn.getBoundingClientRect();
      window.pslOpenInlineEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, '',
        'ชื่อ Section ใหม่ (เช่น คลังสินค้า)', function(v){
          if (v && window.pslAddZone) window.pslAddZone(v);
        });
    });

    if (connBtn) {
      connBtn.addEventListener('click', function(){
        if (!window.pslIsEditor()) { document.getElementById('auth-btn').click(); return; }
        var opts = window.pslNodeList().map(function(n){
          return '<option value="' + n.id + '">' + esc(n.label) + '</option>';
        }).join('');
        connDlg.querySelector('[data-f="from"]').innerHTML = opts;
        connDlg.querySelector('[data-f="to"]').innerHTML = opts;
        connDlg.querySelector('[data-f="label"]').value = '';
        connDlg.hidden = false;
      });
      connDlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ connDlg.hidden = true; });
      connDlg.querySelector('[data-act="add"]').addEventListener('click', function(){
        var from = connDlg.querySelector('[data-f="from"]').value;
        var to = connDlg.querySelector('[data-f="to"]').value;
        if (!from || !to || from === to) return;
        var label = connDlg.querySelector('[data-f="label"]').value.trim();
        if (window.pslAddConnection) window.pslAddConnection(from, to, label);
        connDlg.hidden = true;
      });
    }

    dlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ dlg.hidden = true; });
    dlg.querySelector('[data-act="add"]').addEventListener('click', function(){
      var shape = shapeField.value || 'process';
      var col = parseInt(dlg.querySelector('[data-f="col"]').value, 10);
      var afterRow = parseInt(dlg.querySelector('[data-f="after"]').value, 10);
      var step = dlg.querySelector('[data-f="step"]').value.trim();

      if (dlg.dataset.mode === 'move') {
        window.pslMoveBox(dlg.dataset.editId, { col: col, afterRow: afterRow, shape: shape, step: step || undefined });
        dlg.hidden = true;
        return;
      }

      var label = dlg.querySelector('[data-f="label"]').value.trim();
      if (!label) { dlg.querySelector('[data-f="label"]').focus(); return; }
      window.pslAddBox({
        label: label,
        meta: dlg.querySelector('[data-f="meta"]').value.trim(),
        step: step,
        col: col,
        afterRow: afterRow,
        shape: shape
      });
      dlg.hidden = true;
    });

    if (!pubBtn) return;

    // the actual git write happens inside the git-write Edge Function — this tab never holds
    // any git token, only the Supabase session pslGitApi() sends along as a bearer JWT
    function say(msg, kind){
      var box = pubDlg.querySelector('.publish-status');
      box.textContent = msg || '';
      box.className = 'publish-status' + (kind ? ' is-' + kind : '');
    }

    pubBtn.addEventListener('click', function(){
      if (!window.pslIsEditor()) { document.getElementById('auth-btn').click(); return; }
      pubDlg.querySelector('[data-f="msg"]').value = 'อัปเดตผัง ' + (FLOW.bu || '') + ' จากหน้าเว็บ';
      say('');
      pubDlg.hidden = false;
    });
    pubDlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ pubDlg.hidden = true; });

    function fileBody(){
      return '/* บันทึกจากหน้าเว็บ — เก็บเฉพาะส่วนที่แก้ไปจากผังต้นฉบับ\n' +
             '   ไฟล์นี้ถูกเขียนทับทั้งไฟล์ทุกครั้งที่กดบันทึก */\n' +
             'window.FLOW_OVERRIDES = ' + JSON.stringify(window.pslFlowState(), null, 2) + ';\n';
    }

    pubDlg.querySelector('[data-act="publish"]').addEventListener('click', function(){
      if (!window.pslIsEditor()) { say('ต้องเข้าสู่ระบบก่อน', 'error'); return; }
      var msg = pubDlg.querySelector('[data-f="msg"]').value.trim() || 'อัปเดตผังจากหน้าเว็บ';
      var path = (FLOW.bu || 'BU') + '/overrides.js';

      say('กำลังบันทึก…');
      var content = fileBody();
      // the GET-sha-then-PUT/POST dance against Codeberg now happens entirely inside
      // the git-write Edge Function (see supabase/functions/git-write) — this just
      // hands over the final content and lets the server do the rest
      window.pslGitApi(path, content, msg)
        .then(function(){
          say('บันทึกแล้ว — Codeberg Pages จะ deploy ใหม่ภายใน 1–2 นาที', 'ok');
          // this tab already has these edits applied locally — don't let the
          // live-update watcher below mistake the server catching up for someone else's edit
          if (window.pslMarkOverridesFresh) window.pslMarkOverridesFresh(content);
          // the draft just became the published baseline — no more "unsaved changes" warning,
          // and anything edited from here has something correct underneath it to merge with
          window.pslClearDraft(window.pslFlowState());
        })
        .catch(function(err){ say('บันทึกไม่สำเร็จ: ' + window.pslScrubSecrets(err.message), 'error'); });
    });

    /* ---------- backup: download the currently-published state as a JSON file the editor
       keeps themselves — there is otherwise no way to undo a publish once it has gone out, so
       this is the safety net a person takes before making a risky edit ---------- */
    if (backupBtn) backupBtn.addEventListener('click', function(){
      var payload = {
        type: 'psl-backup',
        version: 1,
        bu: FLOW.bu || '',
        exportedAt: new Date().toISOString(),
        flowOverrides: window.pslPublishedFlowState ? window.pslPublishedFlowState() : null,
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
       published state (both Process flow's overrides.js via git and Org Chart's Supabase
       tables via RPC, whichever the file has) — the only undo path, since a publish otherwise
       cannot be reverted from the page itself ---------- */
    if (restoreBtn) {
      var restoreInput = document.createElement('input');
      restoreInput.type = 'file';
      restoreInput.accept = 'application/json,.json';
      restoreInput.hidden = true;
      document.body.appendChild(restoreInput);

      restoreBtn.addEventListener('click', function(){
        if (!window.pslIsEditor()) { document.getElementById('auth-btn').click(); return; }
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
          if (!data || data.type !== 'psl-backup' || (!data.flowOverrides && !data.orgOverrides)) {
            alert('ไฟล์นี้ไม่ใช่ไฟล์สำรองข้อมูลของเว็บนี้ หรือไม่มีข้อมูลให้คืนค่า');
            return;
          }
          if (data.bu && FLOW.bu && data.bu !== FLOW.bu &&
              !confirm('ไฟล์นี้สำรองมาจาก ' + data.bu + ' แต่หน้านี้คือ ' + FLOW.bu + ' — ยืนยันจะคืนค่าทับข้อมูลของ ' + FLOW.bu + ' หรือไม่?')) {
            return;
          }
          var when = data.exportedAt ? new Date(data.exportedAt).toLocaleString('th-TH') : 'ไม่ทราบเวลา';
          if (!confirm('จะคืนค่าเว็บกลับไปเป็นข้อมูลที่สำรองไว้เมื่อ ' + when + ' ทับข้อมูลปัจจุบันบนเว็บทันที — ต้องการดำเนินการต่อหรือไม่?')) return;

          var jobs = [];
          if (data.flowOverrides) {
            var flowContent = '/* คืนค่าจากไฟล์สำรอง (' + when + ') ผ่านหน้าเว็บ\n' +
              '   ไฟล์นี้ถูกเขียนทับทั้งไฟล์ทุกครั้งที่กดบันทึก */\n' +
              'window.FLOW_OVERRIDES = ' + JSON.stringify(data.flowOverrides, null, 2) + ';\n';
            jobs.push(window.pslGitApi((FLOW.bu || 'BU') + '/overrides.js', flowContent, 'คืนค่าผังจากไฟล์สำรอง (' + when + ')'));
          }
          // org data no longer goes through git at all — restoring it means calling the same
          // publish_org_chart RPC "บันทึกขึ้นเว็บ" uses, just with the backup's levels/nodes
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
      pubDlg.hidden = true;
    });
  })();

  /* ---------- live update: other open pages pick up a published change on their own ---------- */

  (function(){
    // only meaningful once the page is actually served (fetch of overrides.js needs a real origin)
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    // the tag is written with a cache-busting query string (see index.html), so match loosely
    var scriptEl = document.querySelector('script[src*="overrides.js"]');
    if (!scriptEl) return;
    var url = scriptEl.src;
    var baseline = null; // the overrides.js text this page was rendered from

    function bust(u){ return u + (u.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now(); }

    // don't yank the page away from someone mid-action — wait for a natural pause instead
    function midEdit(){
      // an unpublished draft never survives a refresh — never auto-reload it away silently
      if (window.pslIsDirty && window.pslIsDirty()) return true;
      var grid = document.getElementById('flow-grid');
      if (grid && grid.hasAttribute('data-editing')) return true;
      return ['add-box-dialog', 'publish-dialog', 'edit-overlay', 'kebab-menu', 'box-detail-overlay']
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

    function check(){
      if (document.visibilityState !== 'visible') return;
      fetch(bust(url), { cache: 'no-store' })
        .then(function(r){ return r.ok ? r.text() : null; })
        .then(function(text){
          if (text == null) return;
          if (baseline === null) { baseline = text; return; } // first read just establishes the baseline
          if (text === baseline) return;
          if (midEdit()) { showBanner(); return; }
          location.reload();
        })
        .catch(function(){});
    }

    check();
    setInterval(check, 30000);
    document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') check(); });

    window.pslCheckLiveOverrides = check; // exposed for tests, not a normal call site
    // the tab that just published already has these edits applied — treat its own write as the new baseline
    window.pslMarkOverridesFresh = function(text){
      baseline = text;
      var b = document.getElementById('live-update-banner');
      if (b) b.hidden = true;
    };
  })();
