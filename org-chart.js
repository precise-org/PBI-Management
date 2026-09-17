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
  function childrenOf(nodeId){
    return NODES.filter(function(n){ return n.parentId === nodeId; })
      .sort(function(a, b){ return (a.order || 0) - (b.order || 0); });
  }
  function siblingsOf(node){
    return NODES.filter(function(n){ return n.levelId === node.levelId && n.parentId === node.parentId; })
      .sort(function(a, b){ return (a.order || 0) - (b.order || 0); });
  }
  function rootNode(){ return LEVELS[0] ? nodesOfLevel(LEVELS[0].id)[0] || null : null; }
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
        // `order` positions a box among its siblings — the other boxes sharing this same
        // parent — since the tree now lays out each parent's children as their own branch
        // (see render()); a new box goes at the end of that branch, not the whole level.
        var mates = NODES.filter(function(n){ return n.levelId === levelId && n.parentId === parentId; });
        var maxOrder = mates.reduce(function(m, n){ return Math.max(m, n.order || 0); }, -1);
        NODES.push({ id: uid('org'), levelId: levelId, parentId: parentId, title: title, owner: owner, detail: detail, order: maxOrder + 1 });
      } else {
        var node = nodeById(dlg.dataset.nodeId);
        node.title = title; node.owner = owner; node.detail = detail;
        if (!isRoot && fParent.value !== node.parentId) {
          // moving to a new parent means joining a different branch — place it at the end of
          // that branch's existing children, same as adding a fresh box there would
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

  /* ---------- drag to reorder siblings (same level, same parent, only) ---------- */
  // the tree now lays out each parent's children as their own branch (a column stacked under
  // it, or — for the root's direct children — a row across the top), so siblings sharing a
  // parent are already grouped together visually; reordering only ever makes sense within that
  // group. Reparenting stays the dropdown's job in the edit dialog, never drag's.

  var dragId = null;
  function onDragStart(e){
    dragId = e.currentTarget.getAttribute('data-node-id');
    e.dataTransfer.effectAllowed = 'move';
    try{ e.dataTransfer.setData('text/plain', dragId); }catch(err){}
    e.currentTarget.classList.add('org-dragging');
  }
  function samePlace(a, b){ return a && b && a.levelId === b.levelId && a.parentId === b.parentId; }
  function onDragOver(e){
    if (!dragId) return;
    var a = nodeById(dragId), b = nodeById(e.currentTarget.getAttribute('data-node-id'));
    if (a === b || !samePlace(a, b)) return;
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
    if (samePlace(a, b)) { e.preventDefault(); card.classList.add('org-drop-ok'); }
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
    if (a === b || !samePlace(a, b)) return;
    e.preventDefault();
    var ids = siblingsOf(a).map(function(n){ return n.id; });
    var from = ids.indexOf(a.id), to = ids.indexOf(b.id);
    ids.splice(from, 1);
    ids.splice(to, 0, a.id);
    ids.forEach(function(id, i){ nodeById(id).order = i; });
    markDirty();
    render();
  }

  /* ---------- render ---------- */

  function nodeCardHTML(node, canEdit){
    var dragTitle = 'ลากไปวางบนกล่องอื่นที่สังกัดใต้กล่องแม่เดียวกันเพื่อสลับตำแหน่ง';
    return '' +
      '<div class="org-node-card"' + (canEdit ? ' draggable="true" title="' + dragTitle + '"' : '') + ' data-node-id="' + node.id + '">' +
        '<div class="org-node-title">' + esc(node.title) + '</div>' +
        '<div class="org-node-owner">ผู้รับผิดชอบ: ' + esc(node.owner || '—') + '</div>' +
        (node.detail ? '<div class="org-node-detail">' + esc(node.detail) + '</div>' : '') +
        (canEdit ? '<button type="button" class="org-node-edit-btn" data-act="edit-node">แก้ไข</button>' : '') +
      '</div>';
  }

  // a branch is one node plus its own subtree, stacked in a column directly beneath it — the
  // root's direct children are the one exception, laid out in a row instead (see render()).
  function branchHTML(node, canEdit){
    var kids = childrenOf(node.id);
    var html = '<div class="org-branch">' + nodeCardHTML(node, canEdit);
    if (kids.length) {
      html += '<div class="org-branch-children">' +
                kids.map(function(k){ return branchHTML(k, canEdit); }).join('') +
              '</div>';
    }
    html += '</div>';
    return html;
  }

  // level management (rename/remove/add-box) no longer has a single row to live on — each
  // level's boxes are scattered across whatever branches they belong to — so it's a small
  // standalone control strip above the tree instead, shown only while editing.
  function levelManagerHTML(canEdit){
    if (!canEdit) return '';
    var rows = LEVELS.map(function(lvl, idx){
      var isRoot = idx === 0;
      return '<div class="org-level-manager-row" data-level-id="' + lvl.id + '">' +
               '<span class="org-level-title">' + esc(lvl.label) + '</span>' +
               '<span class="org-level-tools">' +
                 '<button type="button" data-act="rename-level">แก้ชื่อ</button>' +
                 (LEVELS.length > 1 ? '<button type="button" data-act="remove-level">ลบระดับ</button>' : '') +
                 (!isRoot ? '<button type="button" class="is-primary" data-act="add-node">+ เพิ่มกล่อง</button>' : '') +
               '</span>' +
             '</div>';
    }).join('');
    return '<div class="org-level-manager">' + rows +
             '<div class="org-level-add-row"><button type="button" class="btn" data-act="add-level-row">+ เพิ่มระดับใหม่</button></div>' +
           '</div>';
  }

  function render(){
    var canEdit = isEditor() && editing();
    var html = levelManagerHTML(canEdit);
    var root = rootNode();
    if (!root) {
      html += '<p class="org-level-empty">ยังไม่มีกล่องใน Top Management</p>';
    } else {
      html += nodeCardHTML(root, canEdit);
      var topKids = childrenOf(root.id);
      if (topKids.length) {
        html += '<div class="org-root-children">' +
                  topKids.map(function(k){ return branchHTML(k, canEdit); }).join('') +
                '</div>';
      }
    }
    html += '<div id="org-level-guides" class="org-level-guides"></div>';
    html += '<svg id="org-connector-overlay" class="org-connector-overlay"></svg>';
    tree.innerHTML = html;
    wireCards();
    drawConnectors();
    drawLevelGuides();
  }

  function wireCards(){
    tree.querySelectorAll('.org-level-manager-row [data-act="rename-level"]').forEach(function(btn){
      btn.addEventListener('click', function(){
        renameLevel(btn.closest('.org-level-manager-row').getAttribute('data-level-id'), btn);
      });
    });
    tree.querySelectorAll('.org-level-manager-row [data-act="remove-level"]').forEach(function(btn){
      btn.addEventListener('click', function(){
        removeLevel(btn.closest('.org-level-manager-row').getAttribute('data-level-id'));
      });
    });
    tree.querySelectorAll('.org-level-manager-row [data-act="add-node"]').forEach(function(btn){
      btn.addEventListener('click', function(){
        window.pslOrg.openAddDialog(btn.closest('.org-level-manager-row').getAttribute('data-level-id'));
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

  // orthogonal (elbow) connectors, grouped per parent — matches a standard compact org chart
  // instead of one curve per parent-child pair. Two routing styles:
  //  - the root's own children fan out in a row, so they get a shared horizontal bus: one
  //    stem down from the root, a bus spanning the children's top-center x's, then a drop
  //    into each child's top edge.
  //  - every other node's children stack in a column, so they get a vertical trunk just left
  //    of the stack, with a horizontal spur from the trunk into each child's left edge.
  function drawConnectors(){
    var svg = document.getElementById('org-connector-overlay');
    if (!svg) return;
    var tr = tree.getBoundingClientRect();
    svg.setAttribute('width', tr.width);
    svg.setAttribute('height', tr.height);
    svg.setAttribute('viewBox', '0 0 ' + tr.width + ' ' + tr.height);
    var paths = [];
    var root = rootNode();

    function cardRect(nodeId){
      var el = tree.querySelector('.org-node-card[data-node-id="' + nodeId + '"]');
      return el ? el.getBoundingClientRect() : null;
    }
    function line(x1, y1, x2, y2){
      paths.push('<path d="M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2 + '" class="org-conn-path"></path>');
    }

    NODES.forEach(function(n){
      var kids = childrenOf(n.id);
      if (!kids.length) return;
      var pr = cardRect(n.id);
      if (!pr) return;
      var kidRects = kids.map(function(k){ return cardRect(k.id); }).filter(Boolean);
      if (!kidRects.length) return;
      var pcx = pr.left + pr.width / 2 - tr.left, pby = pr.bottom - tr.top;

      if (root && n.id === root.id) {
        var tops = kidRects.map(function(r){ return r.top - tr.top; });
        var dropY = pby + (Math.min.apply(null, tops) - pby) / 2;
        var xs = kidRects.map(function(r){ return r.left + r.width / 2 - tr.left; });
        line(pcx, pby, pcx, dropY);
        if (kidRects.length > 1) line(Math.min.apply(null, xs), dropY, Math.max.apply(null, xs), dropY);
        kidRects.forEach(function(r){
          var cx = r.left + r.width / 2 - tr.left, cy = r.top - tr.top;
          line(cx, dropY, cx, cy);
        });
      } else {
        var trunkX = Math.min.apply(null, kidRects.map(function(r){ return r.left - tr.left; })) - 14;
        var firstCy = kidRects[0].top - tr.top + kidRects[0].height / 2;
        var lastCy = kidRects[kidRects.length - 1].top - tr.top + kidRects[kidRects.length - 1].height / 2;
        // the branch point (dropY) sits clearly ABOVE the first child, never coincides with it —
        // otherwise the first child's spur is indistinguishable from the parent's own stem, and
        // the connector reads as "parent -> child 1 -> child 2 -> ..." (a chain through child 1)
        // instead of "parent -> trunk -> every child independently", which is what it actually is
        var dropY = pby + Math.max(16, (firstCy - pby) / 2);
        line(pcx, pby, pcx, dropY);
        line(pcx, dropY, trunkX, dropY);
        line(trunkX, Math.min(dropY, firstCy), trunkX, lastCy);
        kidRects.forEach(function(r){
          var cy = r.top - tr.top + r.height / 2, lx = r.left - tr.left;
          line(trunkX, cy, lx, cy);
        });
      }
    });
    svg.innerHTML = paths.join('');
  }

  // level name labels pinned to the left edge, each with a thin divider above it separating it
  // from the level before — positioned at the topmost box of that level (min Y across every
  // node with that levelId), since branch depth varies so a level has no single clean row height
  function drawLevelGuides(){
    var host = document.getElementById('org-level-guides');
    if (!host) return;
    var tr = tree.getBoundingClientRect();
    var bands = [];
    LEVELS.forEach(function(lvl){
      var tops = NODES.filter(function(n){ return n.levelId === lvl.id; })
        .map(function(n){
          var el = tree.querySelector('.org-node-card[data-node-id="' + n.id + '"]');
          return el ? el.getBoundingClientRect().top - tr.top : null;
        })
        .filter(function(y){ return y !== null; });
      if (tops.length) bands.push({ label: lvl.label, startY: Math.min.apply(null, tops) });
    });
    var html = '';
    bands.forEach(function(b, i){
      if (i > 0) html += '<div class="org-level-divider" style="top:' + (b.startY - 18) + 'px;"></div>';
      html += '<div class="org-level-side-label" style="top:' + b.startY + 'px;">' + esc(b.label) + '</div>';
    });
    host.innerHTML = html;
  }
  window.addEventListener('resize', function(){ requestAnimationFrame(function(){ drawConnectors(); drawLevelGuides(); }); });
  // the org view starts `hidden` (process is the default view), so the very first render()
  // above measures every card's getBoundingClientRect() while [hidden]{display:none} makes
  // them all zero-size — the connector lines come out degenerate until something redraws
  // them later (switching edit mode on/off calls render() again while the view is visible).
  // showView() calls this once the view is actually shown so the lines are right the first time.
  window.pslOrg.redraw = function(){ drawConnectors(); drawLevelGuides(); };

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
