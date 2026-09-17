/* Shared Organization-chart engine. Each BU page that wants one supplies window.ORG_DATA
   (seed levels + nodes) and window.ORG_OVERRIDES (the last published snapshot, or null).
   Reuses window.pslIsEditor()/pslGetToken() from flow-engine.js for the shared login, and
   window.pslOpenInlineEditor for the single-field "rename level" editor — this file does
   nothing if the page has no #org-tree/#org-toolbar (e.g. BU101, which has no org chart yet). */
(function(){
  var FLOW = window.FLOW_CONFIG || {};
  var BASE = window.ORG_DATA || { levels: [], nodes: [] };
  var OVERRIDES = window.ORG_OVERRIDES || null;

  function clone(x){ return JSON.parse(JSON.stringify(x)); }

  // unlike the process flow (a diff layered on static HTML), the org chart has no static
  // skeleton to preserve — the published snapshot (or the seed data, before anyone has ever
  // published) IS the whole state, so edits just mutate this array in place
  var STATE = clone(OVERRIDES || BASE);
  var LEVELS = STATE.levels || [];
  var NODES = STATE.nodes || [];
  var isDirty = false;

  var tree = document.getElementById('org-tree');
  var toolbar = document.getElementById('org-toolbar');
  if (!tree || !toolbar) return;

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function uid(prefix){ return prefix + '-' + Math.random().toString(36).slice(2, 8); }
  function levelIndex(levelId){
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === levelId) return i;
    return -1;
  }
  function nodesOfLevel(levelId){ return NODES.filter(function(n){ return n.levelId === levelId; }); }
  function childrenOf(nodeId){ return NODES.filter(function(n){ return n.parentId === nodeId; }); }
  function siblingsOf(node){
    return NODES.filter(function(n){ return n.levelId === node.levelId && n.parentId === node.parentId; })
      .sort(function(a, b){ return (a.order || 0) - (b.order || 0); });
  }
  function nodeById(id){
    for (var i = 0; i < NODES.length; i++) if (NODES[i].id === id) return NODES[i];
    return null;
  }
  function markDirty(){ isDirty = true; }
  window.pslOrgIsDirty = function(){ return isDirty; };

  function isEditor(){ return !!(window.pslIsEditor && window.pslIsEditor()); }
  function editing(){ return tree.hasAttribute('data-editing'); }

  window.pslOrg = window.pslOrg || {};
  // the currently PUBLISHED org snapshot (or the seed data, if never published) — untouched by
  // in-session edits to LEVELS/NODES, so flow-engine's backup button always captures something
  // actually live, never unpublished work in progress
  window.pslOrg.publishedState = function(){ return clone(OVERRIDES || BASE); };

  /* ---------- edit-mode toggle (mirrors #edit-flow-btn: logged in isn't enough on its own) ---------- */

  function syncToolbar(){
    var on = isEditor();
    var editBtn = document.getElementById('edit-org-btn');
    if (editBtn) editBtn.hidden = !on;
    var addLevelBtn = document.getElementById('org-add-level-btn');
    if (addLevelBtn) addLevelBtn.hidden = !(on && editing());
    var pubBtn = document.getElementById('org-publish-btn');
    if (pubBtn) pubBtn.hidden = !on;
    render();
  }
  window.pslOrg.syncToolbar = syncToolbar;

  window.pslOrg.forceEditOff = function(){
    tree.removeAttribute('data-editing');
    var editBtn = document.getElementById('edit-org-btn');
    if (editBtn) { editBtn.classList.remove('is-on'); editBtn.textContent = 'แก้ไของค์กร'; }
  };

  window.pslOrg.toggleEditMode = function(){
    var on = editing();
    if (on) tree.removeAttribute('data-editing');
    else tree.setAttribute('data-editing', '1');
    var editBtn = document.getElementById('edit-org-btn');
    if (editBtn) {
      editBtn.classList.toggle('is-on', !on);
      editBtn.textContent = on ? 'แก้ไของค์กร' : 'เสร็จสิ้นการแก้ไข';
    }
    syncToolbar();
  };

  /* ---------- level rows: add / rename / remove ---------- */

  window.pslOrg.addLevel = function(){
    LEVELS.push({ id: uid('lvl'), label: 'ระดับใหม่' });
    markDirty();
    render();
  };

  function renameLevel(levelId, btnEl){
    var lvl = LEVELS.filter(function(l){ return l.id === levelId; })[0];
    if (!lvl || !window.pslOpenInlineEditor) return;
    var r = btnEl.getBoundingClientRect();
    window.pslOpenInlineEditor(r.left + window.scrollX, r.bottom + window.scrollY + 6, lvl.label,
      'ชื่อระดับนี้', function(v){
        if (!v) return;
        lvl.label = v;
        markDirty();
        render();
      });
  }

  // safe by construction: a level can only reach 0 nodes once nothing below it still points
  // up into it either (a node can never be deleted while it still has children), so removing
  // an empty level never orphans a parentId reference in the level below
  function removeLevel(levelId){
    if (LEVELS.length <= 1) { alert('ต้องมีอย่างน้อย 1 ระดับ'); return; }
    if (nodesOfLevel(levelId).length > 0) {
      alert('ลบระดับนี้ไม่ได้ เพราะยังมีกล่องอยู่ในระดับนี้ — ย้ายหรือลบกล่องออกก่อน');
      return;
    }
    if (!confirm('ลบระดับนี้ออกจากผัง?')) return;
    LEVELS = LEVELS.filter(function(l){ return l.id !== levelId; });
    markDirty();
    render();
  }

  /* ---------- node add / edit / delete dialog ---------- */

  var dlg = document.getElementById('org-node-dialog');
  var fTitle = dlg && dlg.querySelector('[data-f="title"]');
  var fOwner = dlg && dlg.querySelector('[data-f="owner"]');
  var fDetail = dlg && dlg.querySelector('[data-f="detail"]');
  var fParentGroup = dlg && dlg.querySelector('[data-f-group="parent"]');
  var fParent = dlg && dlg.querySelector('[data-f="parent"]');
  var dlgTitleEl = dlg && dlg.querySelector('[data-dialog-title]');
  var deleteBtn = dlg && dlg.querySelector('[data-act="delete"]');

  function openNodeDialog(mode, levelId, nodeId){
    if (!dlg) return;
    dlg.dataset.mode = mode;
    dlg.dataset.levelId = levelId;
    dlg.dataset.nodeId = nodeId || '';
    var idx = levelIndex(levelId);
    var isRoot = idx === 0;
    dlgTitleEl.textContent = mode === 'add' ? 'เพิ่มกล่อง' : 'แก้ไขกล่อง';
    var node = mode === 'edit' ? nodeById(nodeId) : null;
    fTitle.value = node ? node.title || '' : '';
    fOwner.value = node ? node.owner || '' : '';
    fDetail.value = node ? node.detail || '' : '';
    if (isRoot) {
      fParentGroup.hidden = true;
    } else {
      fParentGroup.hidden = false;
      var parentLevel = LEVELS[idx - 1];
      var options = nodesOfLevel(parentLevel.id);
      fParent.innerHTML = options.map(function(n){
        return '<option value="' + n.id + '">' + esc(n.title) + '</option>';
      }).join('');
      fParent.value = (node && node.parentId) || (options[0] && options[0].id) || '';
    }
    deleteBtn.hidden = !(mode === 'edit' && !isRoot);
    dlg.hidden = false;
    fTitle.focus();
  }

  window.pslOrg.openAddDialog = function(levelId){
    var idx = levelIndex(levelId);
    if (idx > 0 && nodesOfLevel(LEVELS[idx - 1].id).length === 0) {
      alert('ต้องมีกล่องในระดับก่อนหน้าอย่างน้อย 1 กล่อง ก่อนเพิ่มกล่องในระดับนี้');
      return;
    }
    openNodeDialog('add', levelId, null);
  };
  window.pslOrg.openEditDialog = function(nodeId){
    var node = nodeById(nodeId);
    if (node) openNodeDialog('edit', node.levelId, nodeId);
  };

  if (dlg) {
    dlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ dlg.hidden = true; });

    dlg.querySelector('[data-act="save"]').addEventListener('click', function(){
      var levelId = dlg.dataset.levelId;
      var mode = dlg.dataset.mode;
      var title = fTitle.value.trim();
      if (!title) { fTitle.focus(); return; }
      var owner = fOwner.value.trim();
      var detail = fDetail.value.trim();
      var isRoot = levelIndex(levelId) === 0;

      if (mode === 'add') {
        var parentId = isRoot ? null : fParent.value;
        var sibs = NODES.filter(function(n){ return n.levelId === levelId && n.parentId === parentId; });
        var maxOrder = sibs.reduce(function(m, n){ return Math.max(m, n.order || 0); }, -1);
        NODES.push({ id: uid('org'), levelId: levelId, parentId: parentId, title: title, owner: owner, detail: detail, order: maxOrder + 1 });
      } else {
        var node = nodeById(dlg.dataset.nodeId);
        node.title = title; node.owner = owner; node.detail = detail;
        if (!isRoot && fParent.value !== node.parentId) {
          var newSibs = NODES.filter(function(n){ return n.levelId === levelId && n.parentId === fParent.value && n.id !== node.id; });
          var newMax = newSibs.reduce(function(m, n){ return Math.max(m, n.order || 0); }, -1);
          node.parentId = fParent.value;
          node.order = newMax + 1;
        }
      }
      markDirty();
      dlg.hidden = true;
      render();
    });

    deleteBtn.addEventListener('click', function(){
      var nodeId = dlg.dataset.nodeId;
      if (childrenOf(nodeId).length > 0) {
        alert('ลบกล่องนี้ไม่ได้ เพราะยังมีกล่องระดับถัดไปสังกัดอยู่ — ย้ายหรือลบกล่องเหล่านั้นก่อน');
        return;
      }
      if (!confirm('ลบกล่องนี้ออกจากผัง?')) return;
      NODES = NODES.filter(function(n){ return n.id !== nodeId; });
      markDirty();
      dlg.hidden = true;
      render();
    });

    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && !dlg.hidden) dlg.hidden = true;
    });
  }

  /* ---------- drag to reorder/reparent within a level ---------- */
  // any two boxes in the SAME LEVEL can be dragged onto each other — dropping across parent
  // groups reparents the dragged box to the target's parent (same effect as the "สังกัดใต้"
  // dropdown in the edit dialog, but positioned exactly where dropped instead of appended to
  // the end) and reorders it there; dropping within the same parent group is a plain reorder.
  // Cross-level drops stay blocked (parentId must always point at the level above).

  var dragId = null;
  function onDragStart(e){
    dragId = e.currentTarget.getAttribute('data-node-id');
    e.dataTransfer.effectAllowed = 'move';
    try{ e.dataTransfer.setData('text/plain', dragId); }catch(err){}
    e.currentTarget.classList.add('org-dragging');
  }
  function sameLevel(a, b){ return a && b && a.levelId === b.levelId; }
  function onDragOver(e){
    if (!dragId) return;
    var a = nodeById(dragId), b = nodeById(e.currentTarget.getAttribute('data-node-id'));
    if (a === b || !sameLevel(a, b)) return;
    e.preventDefault();
  }
  // dragenter/dragleave give live hover feedback (valid-drop highlight vs blocked-drop outline)
  // while a card is dragged over another — separate from onDragOver, which only needs to gate
  // whether drop() is allowed to fire and stays silent otherwise.
  function onDragEnter(e){
    if (!dragId) return;
    var card = e.currentTarget;
    var a = nodeById(dragId), b = nodeById(card.getAttribute('data-node-id'));
    if (a === b) return;
    if (sameLevel(a, b)) { e.preventDefault(); card.classList.add('org-drop-ok'); }
    else { card.classList.add('org-drop-blocked'); }
  }
  function onDragLeave(e){
    e.currentTarget.classList.remove('org-drop-ok', 'org-drop-blocked');
  }
  function onDragEnd(e){
    dragId = null;
    tree.querySelectorAll('.org-node-card').forEach(function(card){
      card.classList.remove('org-dragging', 'org-drop-ok', 'org-drop-blocked');
    });
  }
  function onDrop(e){
    if (!dragId) return;
    var a = nodeById(dragId), b = nodeById(e.currentTarget.getAttribute('data-node-id'));
    dragId = null;
    if (a === b || !sameLevel(a, b)) return;
    e.preventDefault();
    if (a.parentId !== b.parentId) {
      // leaving the old parent group: close the gap so its remaining siblings stay 0..n-1
      var oldSiblings = siblingsOf(a).filter(function(n){ return n.id !== a.id; });
      oldSiblings.forEach(function(n, i){ n.order = i; });
      a.parentId = b.parentId;
    }
    var ids = siblingsOf(b).map(function(n){ return n.id; });
    ids.splice(ids.indexOf(a.id), 1);
    ids.splice(ids.indexOf(b.id), 0, a.id);
    ids.forEach(function(id, i){ nodeById(id).order = i; });
    markDirty();
    render();
  }

  /* ---------- render ---------- */

  function nodeCardHTML(node, canEdit){
    var dragTitle = 'ลากไปวางบนกล่องอื่นในเลเวลเดียวกันเพื่อสลับตำแหน่ง (ถ้าวางบนกล่องที่สังกัดคนละกลุ่ม จะย้ายไปสังกัดใต้กลุ่มนั้นด้วย)';
    return '' +
      '<div class="org-node-card"' + (canEdit ? ' draggable="true" title="' + dragTitle + '"' : '') + ' data-node-id="' + node.id + '">' +
        '<div class="org-node-title">' + esc(node.title) + '</div>' +
        '<div class="org-node-owner">ผู้รับผิดชอบ: ' + esc(node.owner || '—') + '</div>' +
        (node.detail ? '<div class="org-node-detail">' + esc(node.detail) + '</div>' : '') +
        (canEdit ? '<button type="button" class="org-node-edit-btn" data-act="edit-node">แก้ไข</button>' : '') +
      '</div>';
  }

  function render(){
    var canEdit = isEditor() && editing();
    var html = '';
    LEVELS.forEach(function(lvl, idx){
      var isRoot = idx === 0;
      var nodes = nodesOfLevel(lvl.id);
      html += '<div class="org-level" data-level-id="' + lvl.id + '">';
      html += '<div class="org-level-head">' +
                '<span class="org-level-title">' + esc(lvl.label) + '</span>' +
                (canEdit ? (
                  '<span class="org-level-tools">' +
                    '<button type="button" data-act="rename-level">แก้ชื่อ</button>' +
                    (LEVELS.length > 1 ? '<button type="button" data-act="remove-level">ลบระดับ</button>' : '') +
                    (!isRoot ? '<button type="button" class="is-primary" data-act="add-node">+ เพิ่มกล่อง</button>' : '') +
                  '</span>'
                ) : '') +
              '</div>';
      if (nodes.length === 0) {
        html += '<div class="org-level-row"><p class="org-level-empty">ยังไม่มีกล่องในระดับนี้</p></div>';
      } else if (isRoot) {
        html += '<div class="org-level-row org-level-row-root">' +
                  nodes.map(function(n){ return nodeCardHTML(n, canEdit); }).join('') +
                '</div>';
      } else {
        var byParent = {};
        nodes.forEach(function(n){ (byParent[n.parentId] = byParent[n.parentId] || []).push(n); });
        html += '<div class="org-level-row">';
        Object.keys(byParent).forEach(function(parentId){
          var group = byParent[parentId].sort(function(a, b){ return (a.order || 0) - (b.order || 0); });
          html += '<div class="org-parent-group" data-parent-id="' + parentId + '">' +
                    group.map(function(n){ return nodeCardHTML(n, canEdit); }).join('') +
                  '</div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    if (canEdit) {
      html += '<div class="org-level-add-row"><button type="button" class="btn" data-act="add-level-row">+ เพิ่มระดับใหม่</button></div>';
    }
    html += '<svg id="org-connector-overlay" class="org-connector-overlay"></svg>';
    tree.innerHTML = html;
    wireCards();
    drawConnectors();
  }

  function wireCards(){
    tree.querySelectorAll('[data-act="rename-level"]').forEach(function(btn){
      btn.addEventListener('click', function(){
        renameLevel(btn.closest('.org-level').getAttribute('data-level-id'), btn);
      });
    });
    tree.querySelectorAll('[data-act="remove-level"]').forEach(function(btn){
      btn.addEventListener('click', function(){
        removeLevel(btn.closest('.org-level').getAttribute('data-level-id'));
      });
    });
    tree.querySelectorAll('[data-act="add-node"]').forEach(function(btn){
      btn.addEventListener('click', function(){
        window.pslOrg.openAddDialog(btn.closest('.org-level').getAttribute('data-level-id'));
      });
    });
    tree.querySelectorAll('[data-act="add-level-row"]').forEach(function(btn){
      btn.addEventListener('click', function(){ window.pslOrg.addLevel(); });
    });
    tree.querySelectorAll('.org-node-card').forEach(function(card){
      card.addEventListener('dragstart', onDragStart);
      card.addEventListener('dragover', onDragOver);
      card.addEventListener('dragenter', onDragEnter);
      card.addEventListener('dragleave', onDragLeave);
      card.addEventListener('dragend', onDragEnd);
      card.addEventListener('drop', onDrop);
      var editBtn = card.querySelector('[data-act="edit-node"]');
      if (editBtn) editBtn.addEventListener('click', function(){
        window.pslOrg.openEditDialog(card.getAttribute('data-node-id'));
      });
    });
  }

  function drawConnectors(){
    var svg = document.getElementById('org-connector-overlay');
    if (!svg) return;
    var tr = tree.getBoundingClientRect();
    svg.setAttribute('width', tr.width);
    svg.setAttribute('height', tr.height);
    svg.setAttribute('viewBox', '0 0 ' + tr.width + ' ' + tr.height);
    var paths = [];
    NODES.forEach(function(n){
      if (!n.parentId) return;
      var a = tree.querySelector('[data-node-id="' + n.parentId + '"]');
      var b = tree.querySelector('[data-node-id="' + n.id + '"]');
      if (!a || !b) return;
      var ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
      var x1 = ar.left + ar.width / 2 - tr.left, y1 = ar.bottom - tr.top;
      var x2 = br.left + br.width / 2 - tr.left, y2 = br.top - tr.top;
      var midY = (y1 + y2) / 2;
      var d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
      paths.push('<path d="' + d + '" class="org-conn-path"></path>');
    });
    svg.innerHTML = paths.join('');
  }
  window.addEventListener('resize', function(){ requestAnimationFrame(drawConnectors); });
  // the org view starts `hidden` (process is the default view), so the very first render()
  // above measures every card's getBoundingClientRect() while [hidden]{display:none} makes
  // them all zero-size — the connector lines come out degenerate until something redraws
  // them later (switching edit mode on/off calls render() again while the view is visible).
  // showView() calls this once the view is actually shown so the lines are right the first time.
  window.pslOrg.redraw = drawConnectors;

  /* ---------- publish (same contents API flow as overrides.js) ---------- */

  function b64(str){
    var bytes = new TextEncoder().encode(str), bin = '';
    bytes.forEach(function(b){ bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  function api(path, opts){
    return window.pslGitApi(window.pslGetToken() || '', path, opts);
  }
  function fileBody(){
    return '/* บันทึกจากหน้าเว็บ — ผัง Organization ทั้งหมด (levels + nodes) ไม่ใช่ diff\n' +
           '   ไฟล์นี้ถูกเขียนทับทั้งไฟล์ทุกครั้งที่กดบันทึก — null แปลว่ายังไม่เคยบันทึก ใช้ org-data.js เป็นค่าตั้งต้น */\n' +
           'window.ORG_OVERRIDES = ' + JSON.stringify({ levels: LEVELS, nodes: NODES }, null, 2) + ';\n';
  }
  window.pslOrg.publish = function(){
    if (!isEditor()) { var ab = document.getElementById('auth-btn'); if (ab) ab.click(); return; }
    if (!FLOW.repo) return;
    var statusEl = document.getElementById('org-publish-status');
    function say(msg, kind){
      if (!statusEl) return;
      statusEl.hidden = !msg;
      statusEl.textContent = msg || '';
      statusEl.className = 'publish-status' + (kind ? ' is-' + kind : '');
    }
    say('กำลังบันทึก…');
    var branch = FLOW.branch || 'main';
    var path = (FLOW.bu || 'BU') + '/org-overrides.js';
    var content = fileBody();
    api(path + '?ref=' + encodeURIComponent(branch))
      .then(function(r){ return r.status === 404 ? null : r.json(); })
      .then(function(existing){
        var body = { message: 'อัปเดตผัง Organization จากหน้าเว็บ', content: b64(content), branch: branch };
        if (existing && existing.sha) body.sha = existing.sha;
        return api(path, { method: (body.sha ? 'PUT' : 'POST'), body: JSON.stringify(body) });
      })
      .then(function(r){
        if (r.ok) return r.json();
        return r.json().then(function(e){ throw new Error(r.status + ' — ' + ((e && e.message) || 'ปฏิเสธคำขอ')); });
      })
      .then(function(){
        say('บันทึกแล้ว — Codeberg Pages จะ deploy ใหม่ภายใน 1–2 นาที', 'ok');
        isDirty = false;
        // this tab already has these edits applied locally — don't let the live-update watcher
        // below mistake the server catching up for someone else's edit, same pattern as
        // flow-engine's pslMarkOverridesFresh
        if (window.pslOrg.markOverridesFresh) window.pslOrg.markOverridesFresh(content);
        // the just-published snapshot is now the baseline a future backup should capture
        OVERRIDES = clone({ levels: LEVELS, nodes: NODES });
      })
      .catch(function(err){ say('บันทึกไม่สำเร็จ: ' + window.pslScrubSecrets(err.message), 'error'); });
  };

  /* ---------- toolbar buttons (created here, same pattern as flow-engine's add-box/publish btns) ---------- */

  (function(){
    function mkBtn(id, text, className){
      var b = document.createElement('button');
      b.type = 'button'; b.id = id; b.className = className; b.textContent = text;
      toolbar.appendChild(b);
      return b;
    }
    var editBtn = mkBtn('edit-org-btn', 'แก้ไของค์กร', 'edit-flow-btn');
    editBtn.setAttribute('data-editor-only', '');
    editBtn.hidden = !isEditor();
    editBtn.addEventListener('click', function(){ window.pslOrg.toggleEditMode(); });

    var addLevelBtn = mkBtn('org-add-level-btn', '+ เพิ่มระดับ', 'btn btn-primary');
    addLevelBtn.hidden = true;
    addLevelBtn.addEventListener('click', function(){ window.pslOrg.addLevel(); });

    if (FLOW.repo) {
      var pubBtn = mkBtn('org-publish-btn', 'บันทึกขึ้นเว็บ', 'btn btn-primary');
      pubBtn.hidden = true;
      pubBtn.addEventListener('click', function(){ window.pslOrg.publish(); });
    }
  })();

  /* ---------- live update: other open pages pick up a published org change on their own —
     same pattern as flow-engine's pslCheckLiveOverrides, kept as a separate watcher because
     org-overrides.js is a different file with its own script tag ---------- */
  (function(){
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    var scriptEl = document.querySelector('script[src*="org-overrides.js"]');
    if (!scriptEl) return;
    var url = scriptEl.src;
    var baseline = null; // the org-overrides.js text this page was rendered from

    function bust(u){ return u + (u.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now(); }

    // don't yank the page away from someone mid-action — wait for a natural pause instead
    function midEdit(){
      if (isDirty) return true;
      if (editing()) return true;
      var d = document.getElementById('org-node-dialog');
      if (d && !d.hidden) return true;
      var ie = document.getElementById('inline-editor');
      if (ie && !ie.hidden) return true;
      return false;
    }

    function showBanner(){
      var b = document.getElementById('org-live-update-banner');
      if (b) { b.hidden = false; return; }
      b = document.createElement('div');
      b.id = 'org-live-update-banner';
      b.className = 'stale-banner live-update-banner';
      b.innerHTML = '<strong>มีผัง Organization เวอร์ชันใหม่จากเครื่องอื่น</strong>' +
        '<span>มีคนบันทึกการแก้ไขขึ้นเว็บ — ทำงานที่ค้างอยู่ให้เสร็จก่อน แล้วกดปุ่มเพื่อโหลดเวอร์ชันล่าสุด</span>';
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'edit-flow-btn';
      btn.style.alignSelf = 'flex-start';
      btn.textContent = 'โหลดเวอร์ชันล่าสุด';
      btn.addEventListener('click', function(){ location.reload(); });
      b.appendChild(btn);
      var host = document.getElementById('org-view') || document.body;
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

    window.pslOrg.checkLiveOverrides = check; // exposed for tests, not a normal call site
    // the tab that just published already has these edits applied — treat its own write as the new baseline
    window.pslOrg.markOverridesFresh = function(text){
      baseline = text;
      var b = document.getElementById('org-live-update-banner');
      if (b) b.hidden = true;
    };
  })();

  syncToolbar();
})();
