/* Shared Organization-chart engine. Levels + nodes live in Supabase (org_levels/
   org_nodes tables, RLS-gated: public read, admin/editor write) — reads window.sb
   (the Supabase client from supabase-client.js, which must load first) instead of
   window.ORG_DATA/window.ORG_OVERRIDES. Reuses window.pslIsEditor()/pslAuthReady
   from supabase-client.js for the shared per-user login, and window.pslOpenInlineEditor
   for the single-field "rename level" editor — this file does nothing if the page has
   no #org-tree/#org-toolbar (e.g. BU103/BU104, which have no org chart yet). */
(function(){
  var FLOW = window.FLOW_CONFIG || {};
  // the real Stage catalogue from the Process flow (BU102's stage-details.js) — read-only here,
  // just a picklist source for "Stage ที่เกี่ยวข้อง" below. Empty on a BU with no Process yet
  // (e.g. BU101), which just means that picklist renders empty — not an error.
  var STAGE_DETAILS = window.STAGE_DETAILS || {};

  function clone(x){ return JSON.parse(JSON.stringify(x)); }

  // populated asynchronously by loadAndRender() below, once Supabase answers — render()
  // shows a loading placeholder until dataLoaded flips true, rather than a misleading
  // "empty" state
  var LEVELS = [];
  var NODES = [];
  var dataLoaded = false;
  // the last snapshot actually confirmed in Supabase (at load, and again after every
  // successful publish) — kept separate from the in-memory draft (LEVELS/NODES, mutated
  // by every edit) so flow-engine's backup button always captures something truly live,
  // never unpublished work in progress. Same role window.FLOW_OVERRIDES's clone played
  // for Process flow, and OVERRIDES used to play here before this migrated off git.
  var PUBLISHED = { levels: [], nodes: [] };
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
  window.pslOrg.publishedState = function(){ return clone(PUBLISHED); };

  /* ---------- edit-mode toggle (mirrors #edit-flow-btn: logged in isn't enough on its own) ---------- */

  function syncToolbar(){
    var on = isEditor();
    var editBtn = document.getElementById('edit-org-btn');
    if (editBtn) editBtn.hidden = !on;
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

  /* ---------- level rows: rename only — the org chart is fixed at these 3 levels (Top
     Management / ฝ่าย-แผนก / ทีม-บุคคล), no adding or removing levels ---------- */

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

  /* ---------- node add dialog / reparent dialog / delete ---------- */
  // This dialog now serves two very different jobs, gated by `mode`: 'add' still collects the
  // full set of fields for a brand-new box (title/owner/detail/parent), but 'edit' — opened from
  // the card's "เปลี่ยนสังกัด" button — shows ONLY the parent picker. Title/owner/detail/Stage on
  // an EXISTING box are edited exclusively through the node-detail overlay's edit mode
  // (openNodeDetail → renderNodeDetailEdit below), not here — see the user's explicit split:
  // this dialog = reparent only, the detail overlay = everything else about the box.

  var dlg = document.getElementById('org-node-dialog');
  var fTitle = dlg && dlg.querySelector('[data-f="title"]');
  var fOwner = dlg && dlg.querySelector('[data-f="owner"]');
  var fDetail = dlg && dlg.querySelector('[data-f="detail"]');
  var fTitleGroup = dlg && dlg.querySelector('[data-f-group="title"]');
  var fOwnerGroup = dlg && dlg.querySelector('[data-f-group="owner"]');
  var fDetailGroup = dlg && dlg.querySelector('[data-f-group="detail"]');
  var fReparentNote = dlg && dlg.querySelector('[data-f-group="reparent-note"]');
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
    var isAdd = mode === 'add';
    dlgTitleEl.textContent = isAdd ? 'เพิ่มกล่อง' : 'เปลี่ยนสังกัด';
    fTitleGroup.hidden = fOwnerGroup.hidden = fDetailGroup.hidden = !isAdd;
    fReparentNote.hidden = isAdd;
    var node = isAdd ? null : nodeById(nodeId);
    fTitle.value = isAdd ? '' : (node.title || '');
    fOwner.value = isAdd ? '' : (node.owner || '');
    fDetail.value = isAdd ? '' : (node.detail || '');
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
    (isAdd ? fTitle : fParent).focus();
  }

  window.pslOrg.openAddDialog = function(levelId){
    var idx = levelIndex(levelId);
    if (idx > 0 && nodesOfLevel(LEVELS[idx - 1].id).length === 0) {
      alert('ต้องมีกล่องในระดับก่อนหน้าอย่างน้อย 1 กล่อง ก่อนเพิ่มกล่องในระดับนี้');
      return;
    }
    openNodeDialog('add', levelId, null);
  };
  // "เปลี่ยนสังกัด" — never offered on the root card (nothing above it to reparent into), so this
  // is only ever reached for a non-root node; openNodeDialog still guards isRoot defensively.
  window.pslOrg.openReparentDialog = function(nodeId){
    var node = nodeById(nodeId);
    if (node) openNodeDialog('edit', node.levelId, nodeId);
  };

  if (dlg) {
    dlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ dlg.hidden = true; });

    dlg.querySelector('[data-act="save"]').addEventListener('click', function(){
      var levelId = dlg.dataset.levelId;
      var mode = dlg.dataset.mode;
      var isRoot = levelIndex(levelId) === 0;

      if (mode === 'add') {
        var title = fTitle.value.trim();
        if (!title) { fTitle.focus(); return; }
        var owner = fOwner.value.trim();
        var detail = fDetail.value.trim();
        var parentId = isRoot ? null : fParent.value;
        // `order` positions a box among its siblings — the other boxes sharing this same
        // parent — since the tree now lays out each parent's children as their own branch
        // (see render()); a new box goes at the end of that branch, not the whole level.
        var mates = NODES.filter(function(n){ return n.levelId === levelId && n.parentId === parentId; });
        var maxOrder = mates.reduce(function(m, n){ return Math.max(m, n.order || 0); }, -1);
        NODES.push({ id: uid('org'), levelId: levelId, parentId: parentId, title: title, owner: owner, detail: detail, order: maxOrder + 1 });
      } else if (!isRoot) {
        var node = nodeById(dlg.dataset.nodeId);
        if (fParent.value !== node.parentId) {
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

  /* ---------- node detail overlay (view + edit, separate modes) ---------- */
  // Reuses flow-engine.js's #box-detail-overlay/#box-detail-body — the same panel Process boxes
  // use for "ดูรายละเอียด" — instead of building a second overlay. Its close button, backdrop
  // click and Escape key are already wired there (closeBoxDetail()/handleBoxDetailOverlayClick())
  // and work no matter who filled #box-detail-body, so none of that needs to be re-implemented.

  function detailRow(label, valueHtml){
    return '<div class="box-detail-section"><div class="box-detail-k">' + label + '</div><div class="box-detail-v">' + valueHtml + '</div></div>';
  }

  // the real Stage catalogue as a flat picklist, grouped by dept for the edit-mode checklist —
  // built lazily once (STAGE_DETAILS never changes at runtime) rather than on every render
  var stageChoicesCache = null;
  function stageChoices(){
    if (stageChoicesCache) return stageChoicesCache;
    stageChoicesCache = Object.keys(STAGE_DETAILS).map(function(id){
      var d = STAGE_DETAILS[id];
      return d && d.title ? { id: id, title: d.title, dept: d.dept || 'อื่นๆ' } : null;
    }).filter(Boolean);
    return stageChoicesCache;
  }

  function renderNodeDetailView(node){
    var canEdit = isEditor() && editing();
    var html = '<div class="box-detail-title" id="box-detail-title">' + esc(node.title) + '</div>';
    html += detailRow('ผู้รับผิดชอบ', esc(node.owner || '—'));
    html += detailRow('รายละเอียดงาน', node.detail
      ? esc(node.detail).replace(/\n/g, '<br>')
      : '<span class="placeholder">ยังไม่ได้ระบุ</span>');
    var chosen = (node.stages || []).map(function(id){ return STAGE_DETAILS[id] ? { id: id, d: STAGE_DETAILS[id] } : null; }).filter(Boolean);
    var stagesHtml;
    if (chosen.length) {
      stagesHtml = '<ul class="org-detail-stage-tags">' + chosen.map(function(c){
        return '<li class="org-detail-stage-tag ' + (c.d.dept === 'Production' ? 'is-prod' : 'is-rd') + '">' + esc(c.d.title) + '</li>';
      }).join('') + '</ul>';
    } else {
      stagesHtml = '<span class="placeholder">ยังไม่ได้ระบุ Stage ที่เกี่ยวข้อง</span>';
    }
    html += detailRow('Stage ที่เกี่ยวข้อง (ตาม Process)', stagesHtml);
    if (canEdit) {
      html += '<div class="box-detail-actions"><button type="button" class="btn btn-primary" id="org-detail-edit-btn">แก้ไขรายละเอียด</button></div>';
    }
    document.getElementById('box-detail-body').innerHTML = html;
    if (canEdit) {
      document.getElementById('org-detail-edit-btn').addEventListener('click', function(){ renderNodeDetailEdit(node); });
    }
  }

  function renderNodeDetailEdit(node){
    var groups = {};
    var order = [];
    stageChoices().forEach(function(c){
      if (!groups[c.dept]) { groups[c.dept] = []; order.push(c.dept); }
      groups[c.dept].push(c);
    });
    var checked = {};
    (node.stages || []).forEach(function(id){ checked[id] = true; });
    var listHtml = order.length
      ? order.map(function(dept){
          return '<div class="org-detail-stage-group">' +
            '<div class="org-detail-stage-group-title">' + esc(dept) + '</div>' +
            groups[dept].map(function(c){
              return '<label class="org-detail-stage-check">' +
                '<input type="checkbox" value="' + esc(c.id) + '"' + (checked[c.id] ? ' checked' : '') + '>' +
                '<span>' + esc(c.title) + '</span></label>';
            }).join('') +
          '</div>';
        }).join('')
      : '<p class="placeholder">ยังไม่มี Stage ของ Process ให้เลือก</p>';

    var html = '<div class="box-detail-title" id="box-detail-title">แก้ไขรายละเอียด</div>';
    html += '<label class="org-detail-edit-label">ชื่อกล่อง' +
      '<input type="text" id="org-detail-edit-title" class="box-detail-field" value="' + esc(node.title || '') + '">' +
    '</label>';
    html += '<label class="org-detail-edit-label" style="margin-top:10px;">ผู้รับผิดชอบ' +
      '<input type="text" id="org-detail-edit-owner" class="box-detail-field" value="' + esc(node.owner || '') + '">' +
    '</label>';
    html += '<label class="org-detail-edit-label" style="margin-top:10px;">รายละเอียดงาน' +
      '<textarea id="org-detail-edit-text" class="box-detail-field" rows="4">' + esc(node.detail || '') + '</textarea>' +
    '</label>';
    html += '<div class="box-detail-k" style="margin-top:14px;">Stage ที่เกี่ยวข้อง (เลือกได้มากกว่า 1)</div>';
    html += '<div class="org-detail-stage-list" id="org-detail-stage-list">' + listHtml + '</div>';
    html += '<div class="side-dialog-actions" style="margin-top:16px;">' +
      '<button type="button" class="btn" id="org-detail-cancel-btn">ยกเลิก</button>' +
      '<button type="button" class="btn btn-primary" id="org-detail-save-btn">บันทึก</button>' +
    '</div>';

    document.getElementById('box-detail-body').innerHTML = html;
    document.getElementById('org-detail-cancel-btn').addEventListener('click', function(){ renderNodeDetailView(node); });
    document.getElementById('org-detail-save-btn').addEventListener('click', function(){
      var titleField = document.getElementById('org-detail-edit-title');
      var title = titleField.value.trim();
      if (!title) { titleField.focus(); return; }
      node.title = title;
      node.owner = document.getElementById('org-detail-edit-owner').value.trim();
      node.detail = document.getElementById('org-detail-edit-text').value.trim();
      var ids = [];
      document.querySelectorAll('#org-detail-stage-list input[type="checkbox"]:checked').forEach(function(cb){ ids.push(cb.value); });
      node.stages = ids;
      markDirty();
      render(); // rebuilds the cards too, so the updated title/owner/job detail show on the card right away
      renderNodeDetailView(node);
    });
  }

  function openNodeDetail(nodeId){
    var node = nodeById(nodeId);
    var overlay = document.getElementById('box-detail-overlay');
    var body = document.getElementById('box-detail-body');
    if (!node || !overlay || !body) return;
    renderNodeDetailView(node);
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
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
    // reparenting only makes sense below the root — there is no level above levels[0] to move
    // Top Management's one box into — so the root card never gets this button at all
    var canReparent = canEdit && levelIndex(node.levelId) > 0;
    return '' +
      '<div class="org-node-card"' + (canEdit ? ' draggable="true" title="' + dragTitle + '"' : '') + ' data-node-id="' + node.id + '">' +
        '<div class="org-node-title">' + esc(node.title) + '</div>' +
        '<div class="org-node-owner">ผู้รับผิดชอบ: ' + esc(node.owner || '—') + '</div>' +
        (node.detail ? '<div class="org-node-detail">' + esc(node.detail) + '</div>' : '') +
        '<div class="org-node-actions">' +
          '<button type="button" class="org-node-detail-btn" data-act="view-detail">ดูรายละเอียด</button>' +
          (canReparent ? '<button type="button" class="org-node-edit-btn" data-act="reparent-node">เปลี่ยนสังกัด</button>' : '') +
        '</div>' +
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

  // level management (rename/add-box) no longer has a single row to live on — each level's
  // boxes are scattered across whatever branches they belong to — so it's a small standalone
  // control strip above the tree instead, shown only while editing. The org chart is fixed at
  // exactly these 3 levels, so there's no add/remove-level button here — rename only.
  function levelManagerHTML(canEdit){
    if (!canEdit) return '';
    var rows = LEVELS.map(function(lvl, idx){
      var isRoot = idx === 0;
      return '<div class="org-level-manager-row" data-level-id="' + lvl.id + '">' +
               '<span class="org-level-title">' + esc(lvl.label) + '</span>' +
               '<span class="org-level-tools">' +
                 '<button type="button" data-act="rename-level">แก้ชื่อ</button>' +
                 (!isRoot ? '<button type="button" class="is-primary" data-act="add-node">+ เพิ่มกล่อง</button>' : '') +
               '</span>' +
             '</div>';
    }).join('');
    return '<div class="org-level-manager">' + rows + '</div>';
  }

  function render(){
    if (!dataLoaded) {
      tree.innerHTML = '<p class="org-level-empty">กำลังโหลดผัง Organization…</p>';
      return;
    }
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
    tree.querySelectorAll('.org-level-manager-row [data-act="add-node"]').forEach(function(btn){
      btn.addEventListener('click', function(){
        window.pslOrg.openAddDialog(btn.closest('.org-level-manager-row').getAttribute('data-level-id'));
      });
    });
    tree.querySelectorAll('.org-node-card').forEach(function(card){
      card.addEventListener('dragstart', onDragStart);
      card.addEventListener('dragover', onDragOver);
      card.addEventListener('dragenter', onDragEnter);
      card.addEventListener('dragleave', onDragLeave);
      card.addEventListener('dragend', onDragEnd);
      card.addEventListener('drop', onDrop);
      var reparentBtn = card.querySelector('[data-act="reparent-node"]');
      if (reparentBtn) reparentBtn.addEventListener('click', function(){
        window.pslOrg.openReparentDialog(card.getAttribute('data-node-id'));
      });
      var detailBtn = card.querySelector('[data-act="view-detail"]');
      if (detailBtn) detailBtn.addEventListener('click', function(){
        openNodeDetail(card.getAttribute('data-node-id'));
      });
    });
    // level 2 no longer wraps to a second row when it overflows — it scrolls sideways instead
    // (see .org-root-children) — the connector lines and left-side level labels are computed
    // from live getBoundingClientRect() positions, so they need a redraw as that scrolls too,
    // same as the resize listener below.
    var rootChildren = tree.querySelector('.org-root-children');
    if (rootChildren) rootChildren.addEventListener('scroll', function(){ drawConnectors(); drawLevelGuides(); }, { passive: true });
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
        // exit from the parent's own LEFT edge (at its vertical center), not its bottom —
        // every card shares the same width, so a drop from bottom-CENTER runs straight down
        // the same x as the first child's center and passes directly behind that card (same
        // z-index stacking issue as any card covering a line under it) until reaching the
        // trunk jog. Exiting from the side never crosses under any card at all.
        var pMidY = pr.top - tr.top + pr.height / 2, pLeftX = pr.left - tr.left;
        line(pLeftX, pMidY, trunkX, pMidY);
        line(trunkX, Math.min(pMidY, firstCy), trunkX, lastCy);
        kidRects.forEach(function(r){
          var cy = r.top - tr.top + r.height / 2, lx = r.left - tr.left;
          line(trunkX, cy, lx, cy);
        });
      }
    });
    svg.innerHTML = paths.join('');
  }

  // a thin divider between consecutive levels, positioned at the topmost box of the LOWER level
  // (min Y across every node with that levelId), since branch depth varies so a level has no
  // single clean row height — level NAMES themselves are a sticky tab strip now (org-level-tabs
  // in render()), not positioned per-Y, because pinning labels to a Y scrolls them out of view
  // on a tall tree; this only draws the dividers.
  // each level's name sits in a dedicated left gutter (.org-tree's own padding-left — see CSS)
  // that the tree's actual content never draws into, so it can never cover a connector line —
  // that's exactly what happened with the previous "all 3 tabs bunched at top-left" version:
  // the tab strip's own width reached past column 1's connector trunk (closest to the left
  // edge) and visually erased it while stuck. Each label is wrapped in a band spanning from
  // that level's own topmost box down to the next level's topmost box (or the tree's bottom
  // for the last one), with the label itself `position:sticky` inside that band — so it stays
  // pinned in front of its own level's row while scrolling through it, and is naturally pushed
  // out by the next band once you scroll past this level's territory (standard sticky-within-
  // a-bounded-parent behavior), instead of a fixed generic strip that never moves.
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
      var endY = (i + 1 < bands.length) ? bands[i + 1].startY : tr.height;
      var bandHeight = Math.max(0, endY - b.startY);
      html += '<div class="org-level-band" style="top:' + b.startY + 'px; height:' + bandHeight + 'px;">' +
                '<span class="org-level-tab">' + esc(b.label) + '</span>' +
              '</div>';
    });
    host.innerHTML = html;
  }
  window.addEventListener('resize', function(){ requestAnimationFrame(function(){ drawConnectors(); drawLevelGuides(); }); });
  // Kanit (used for .org-node-title) loads async over the network — if it finishes after the
  // first draw, text can re-wrap and change a card's height, shifting every box below it without
  // any resize/scroll event firing to trigger a redraw. Connector lines and level-tab bands would
  // then stay baked in at their pre-font positions, drifting away from where the boxes actually
  // ended up. Re-measure once the real fonts are confirmed in.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function(){ drawConnectors(); drawLevelGuides(); });
  }
  // the org view starts `hidden` (process is the default view), so the very first render()
  // above measures every card's getBoundingClientRect() while [hidden]{display:none} makes
  // them all zero-size — the connector lines come out degenerate until something redraws
  // them later (switching edit mode on/off calls render() again while the view is visible).
  // showView() calls this once the view is actually shown so the lines are right the first time.
  window.pslOrg.redraw = function(){ drawConnectors(); drawLevelGuides(); };

  /* ---------- publish: one Postgres transaction via the publish_org_chart RPC, not git.
     Full snapshot overwrite of this BU's rows (delete-then-insert), same "not a diff"
     semantics org-overrides.js always had — see migration 0001_org_chart.sql for why
     this is safe (security invoker: the RPC's DELETE/INSERT run as the caller, so
     org_levels_write/org_nodes_write RLS enforces the role check for free). ---------- */

  function levelsToRows(levels){
    return levels.map(function(l, i){ return { id: l.id, label: l.label, seq: i }; });
  }
  function nodesToRows(nodes){
    return nodes.map(function(n){
      return {
        id: n.id, level_id: n.levelId, parent_id: n.parentId || null,
        title: n.title || null, owner: n.owner || null, detail: n.detail || null,
        order: n.order || 0, stages: n.stages || []
      };
    });
  }
  function publishToSupabase(levels, nodes){
    return window.sb.rpc('publish_org_chart', {
      p_bu: FLOW.bu || 'BU',
      p_levels: levelsToRows(levels),
      p_nodes: nodesToRows(nodes)
    }).then(function(res){
      if (res.error) throw new Error(res.error.message || 'บันทึกไม่สำเร็จ');
    });
  }

  window.pslOrg.publish = function(){
    if (!isEditor()) { var ab = document.getElementById('auth-btn'); if (ab) ab.click(); return; }
    var statusEl = document.getElementById('org-publish-status');
    function say(msg, kind){
      if (!statusEl) return;
      statusEl.hidden = !msg;
      statusEl.textContent = msg || '';
      statusEl.className = 'publish-status' + (kind ? ' is-' + kind : '');
    }
    say('กำลังบันทึก…');
    publishToSupabase(LEVELS, NODES).then(function(){
      say('บันทึกแล้ว — ทุกคนที่เปิดหน้านี้อยู่จะเห็นข้อมูลใหม่ทันที', 'ok');
      isDirty = false;
      // this tab already has these edits applied locally — don't let the realtime watcher
      // below mistake its own write echoing back for someone else's edit
      if (window.pslOrg.markOverridesFresh) window.pslOrg.markOverridesFresh();
      PUBLISHED = clone({ levels: LEVELS, nodes: NODES });
    }).catch(function(err){ say('บันทึกไม่สำเร็จ: ' + err.message, 'error'); });
  };

  // used by flow-engine.js's backup-restore flow (org data has its own key in a backup
  // file, `orgOverrides`, but no longer writes to org-overrides.js via git — restoring it
  // means calling this same RPC with the backup's levels/nodes instead)
  window.pslOrg.restoreFromBackup = function(data){
    // backup files already store {levelId, parentId, ...} — the same shape
    // nodesToRows()/levelsToRows() expect, so no extra mapping needed here
    return publishToSupabase(data.levels || [], data.nodes || []);
  };

  /* ---------- toolbar buttons (created here, same pattern as flow-engine's add-box/publish btns) ---------- */

  (function(){
    function mkBtn(id, text, className){
      var b = document.createElement('button');
      b.type = 'button'; b.id = id; b.className = className; b.textContent = text;
      toolbar.appendChild(b);
      return b;
    }
    // fullscreen is a viewing convenience, not an edit action — visible to everyone, editor or not
    var fsBtn = mkBtn('org-fullscreen-btn', 'ดูเต็มจอ', 'btn');
    fsBtn.addEventListener('click', function(){
      if (document.fullscreenElement === tree) {
        if (document.exitFullscreen) document.exitFullscreen();
      } else if (tree.requestFullscreen) {
        tree.requestFullscreen();
      }
    });
    document.addEventListener('fullscreenchange', function(){
      fsBtn.textContent = document.fullscreenElement === tree ? 'ออกจากเต็มจอ' : 'ดูเต็มจอ';
    });

    var editBtn = mkBtn('edit-org-btn', 'แก้ไของค์กร', 'edit-flow-btn');
    editBtn.setAttribute('data-editor-only', '');
    editBtn.hidden = !isEditor();
    editBtn.addEventListener('click', function(){ window.pslOrg.toggleEditMode(); });

    var pubBtn = mkBtn('org-publish-btn', 'บันทึกขึ้นเว็บ', 'btn btn-primary');
    pubBtn.hidden = true;
    pubBtn.addEventListener('click', function(){ window.pslOrg.publish(); });
  })();

  /* ---------- live update: Supabase Realtime instead of the 30s-poll-a-JS-file trick
     org-overrides.js used — any INSERT/UPDATE/DELETE on this BU's rows (from any browser,
     any tab) arrives here within a second or two, same reload-or-banner UX as before. ---------- */
  (function(){
    if (!window.sb) return;
    var suppressUntil = 0; // this tab's own publish landing back via realtime isn't "someone else's edit"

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

    function handleChange(){
      if (Date.now() < suppressUntil) return;
      if (midEdit()) { showBanner(); return; }
      location.reload();
    }

    var buFilter = 'bu=eq.' + (FLOW.bu || 'BU');
    window.sb.channel('org-chart-' + (FLOW.bu || 'BU'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'org_nodes', filter: buFilter }, handleChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'org_levels', filter: buFilter }, handleChange)
      .subscribe();

    // the tab that just published already has these edits applied — ignore the realtime
    // echo of its own write for a few seconds instead of reloading itself
    window.pslOrg.markOverridesFresh = function(){
      suppressUntil = Date.now() + 5000;
      var b = document.getElementById('org-live-update-banner');
      if (b) b.hidden = true;
    };
  })();

  /* ---------- initial load: fetch this BU's levels/nodes from Supabase, wait for the
     auth check too (so the very first render already knows canEdit, instead of flashing
     read-only UI and re-rendering a moment later), then render for the first time. ---------- */
  function loadAndRender(){
    return Promise.all([
      window.sb.from('org_levels').select('*').eq('bu', FLOW.bu || 'BU').order('seq'),
      window.sb.from('org_nodes').select('*').eq('bu', FLOW.bu || 'BU'),
      window.pslAuthReady || Promise.resolve()
    ]).then(function(results){
      var levelsRes = results[0], nodesRes = results[1];
      if (levelsRes.error || nodesRes.error) {
        tree.innerHTML = '<p class="org-level-empty">โหลดผัง Organization ไม่สำเร็จ — ลองรีเฟรชหน้านี้อีกครั้ง</p>';
        return;
      }
      LEVELS = (levelsRes.data || []).map(function(r){ return { id: r.id, label: r.label }; });
      NODES = (nodesRes.data || []).map(function(r){
        return {
          id: r.id, levelId: r.level_id, parentId: r.parent_id,
          title: r.title, owner: r.owner, detail: r.detail,
          order: r.order, stages: r.stages || []
        };
      });
      PUBLISHED = clone({ levels: LEVELS, nodes: NODES });
      dataLoaded = true;
      syncToolbar(); // calls render() with the real data + resolved editor state
    });
  }

  render(); // shows the "กำลังโหลด…" placeholder immediately, before the fetch above resolves
  loadAndRender();
})();
