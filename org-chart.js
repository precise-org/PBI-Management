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
  // hard cap on tiers (user request: "ต้องการให้เพิ่มได้ 4 ระดับเท่านั้น") — every card sits in
  // exactly the tier matching its depth in the parentId chain (root = tier 0), so a card's blue
  // level-name bar always names its real tier. A 4th tier row is created on demand (see
  // ensureLevel) the first time a box is added under a tier-3 box, and persisted by publish like
  // any other org_levels row — no SQL migration needed.
  var MAX_LEVELS = 4;
  // names a brand-new BU's tiers get (same as BU102's) — editable via "แก้ไขระดับ"
  var DEFAULT_LEVEL_LABELS = ['Top Management', 'แผนก', 'ทีม'];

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
  // returns LEVELS[idx], creating it (and any missing tier before it) when idx is still inside
  // MAX_LEVELS — null past the cap. New tiers get a placeholder name the editor renames through
  // "แก้ชื่อระดับ" like any other tier.
  function ensureLevel(idx){
    if (idx < 0 || idx >= MAX_LEVELS) return null;
    while (LEVELS.length <= idx) {
      var n = LEVELS.length + 1;
      var id = 'lvl-' + n;
      while (levelIndex(id) > -1) id = uid('lvl');
      LEVELS.push({ id: id, label: DEFAULT_LEVEL_LABELS[n - 1] || 'ระดับ ' + n });
    }
    return LEVELS[idx];
  }
  // older data could nest a box under another box of the SAME tier (the pre-4-tier "+" on team
  // cards did exactly that — e.g. a strain box under "R&D Lab", both lvl-team). Re-derive every
  // node's tier from its depth instead, so such a box lands in tier 4 and gets tier 4's bar.
  // Not marked dirty: it's the same tree, just labelled correctly; the next publish persists it.
  function normalizeTiers(){
    NODES.forEach(function(n){
      var depth = 0, cur = n, seen = {};
      while (cur && cur.parentId && !seen[cur.id]) {
        seen[cur.id] = true;
        cur = nodeById(cur.parentId);
        if (cur) depth++;
      }
      var lvl = ensureLevel(Math.min(depth, MAX_LEVELS - 1));
      if (lvl) n.levelId = lvl.id;
    });
  }
  function markDirty(){ isDirty = true; }
  window.pslOrgIsDirty = function(){ return isDirty; };

  // logging in already means "logged in to edit" — there is no separate "แก้ไของค์กร" mode to
  // turn on first any more (removed per user request, matching flow-engine.js's own Process
  // page: every editor-gated control depends on isEditor() alone)
  // org_edit for THIS page's BU (Role permissions, /admin/)
  function isEditor(){ return !!(window.pslCanEditOrg && window.pslCanEditOrg()); }

  // ทั่วไป/แก้ไข mode switch — ORG CHART PAGE ONLY, re-introduced per explicit user request
  // (a Figma-style mockup showing 2 distinct states, with a real switch on the page, not just
  // "before/after login") even though the rest of the site — Process flow, and every other
  // isEditor()-gated action on this very page (publish/backup/restore buttons) — still follows
  // the earlier "login = ready to edit immediately" decision documented above. orgMode only
  // ever matters once isEditor() is already true: a non-editor never sees the toggle at all and
  // always gets the 'general' rendering, so this can never grant edit UI to someone without the
  // role to use it — see orgCanEdit() below, which every local canEdit variable in this file
  // reads from instead of isEditor() alone now.
  var orgMode = 'general'; // 'general' | 'edit'
  function orgCanEdit(){ return isEditor() && orgMode === 'edit'; }

  window.pslOrg = window.pslOrg || {};
  window.pslOrg.publishedState = function(){ return clone(PUBLISHED); };

  /* ---------- re-render on auth change — org-publish-btn's own visibility is handled by the
     shared [data-editor-only] sweep in flow-engine.js's applyEditorState(), same as
     publish-btn/backup-btn/restore-btn on the Process page; this just needs to rebuild the
     tree so canEdit (now isEditor() alone) is reflected in its cards/buttons right away ---------- */

  function syncToolbar(){
    var modeToggle = document.getElementById('org-mode-toggle');
    if (modeToggle) {
      modeToggle.hidden = !isEditor();
      // losing editor mid-session (logout) always drops back to 'general' — otherwise the
      // toggle would reappear already stuck on "แก้ไข" next time someone logs in, showing edit
      // controls for a split second before this same function's isEditor() check catches up
      if (!isEditor() && orgMode !== 'general') {
        orgMode = 'general';
        modeToggle.querySelectorAll('button').forEach(function(b){
          b.classList.toggle('is-active', b.getAttribute('data-mode') === 'general');
        });
      }
    }
    render();
  }
  window.pslOrg.syncToolbar = syncToolbar;

  /* ---------- level rows: rename only, still no add/remove-level UI in this file — LEVELS
     itself is pure Supabase data (org_levels rows for this BU), so the actual level COUNT is
     whatever got seeded there, not a number hardcoded here. BU102 was locked at exactly 3
     (Top Management / ฝ่าย-แผนก / ทีม-บุคคล) until a 4th ("ทีม/หน่วยย่อย") was seeded per user
     request — every loop here already reads LEVELS.length, not a literal 3, so that seed was
     the only change needed; nothing in this file assumes a fixed level count. ---------- */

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

  /* ---------- node add dialog ---------- */
  // Only ever used for mode 'add' now — reparenting/deleting an EXISTING node moved into the
  // node-detail overlay's edit form (renderNodeDetailEdit below), alongside title/owner/detail/
  // Stage, so every card has exactly one entry point ("แก้ไขบทบาท"/"ดูรายละเอียด"), matching the
  // reference mockup. This dialog used to also serve a mode==='edit' (reparent-only) job, opened
  // from a second "เปลี่ยนสังกัด" card button — that button and mode are gone; nothing calls this
  // with anything but 'add' any more.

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

  // forcedParentId (only ever passed for mode==='add') is the per-card "+" shortcut — it fixes
  // "สังกัดใต้" to the exact box that was clicked and hides the dropdown entirely. It's also the
  // ONLY way to add a same-tier child (see openAddDialogFor's fallback below): the dropdown
  // always lists LEVELS[idx-1] (the tier ABOVE levelId), which is wrong when the real parent is
  // in the SAME tier as levelId — so a forced parent skips building that dropdown altogether
  // rather than risk it not even containing the real parent. The gutter's own generic
  // "+ เพิ่มกล่อง" (openAddDialog below) never passes this, so it keeps the free-pick dropdown
  // exactly as before (that path only ever inserts into the next tier down, never same-tier).
  // levelIdx is passed alongside levelId for the per-card "+" under a tier-3 box, where tier 4
  // may not exist yet — levelId is then '' and save creates the tier via ensureLevel(levelIdx),
  // so cancelling the dialog never leaves an empty tier behind
  function openNodeDialog(levelId, forcedParentId, levelIdx){
    if (!dlg) return;
    dlg.dataset.levelId = levelId || '';
    dlg.dataset.levelIdx = levelIdx != null ? String(levelIdx) : '';
    dlg.dataset.forcedParentId = forcedParentId || '';
    var idx = levelId ? levelIndex(levelId) : levelIdx;
    var isRoot = idx === 0;
    var forcedParentNode = forcedParentId ? nodeById(forcedParentId) : null;
    dlgTitleEl.textContent = forcedParentNode ? 'เพิ่มกล่องใต้ "' + forcedParentNode.title + '"' : 'เพิ่มกล่อง';
    fTitleGroup.hidden = fOwnerGroup.hidden = fDetailGroup.hidden = false;
    fReparentNote.hidden = true;
    fTitle.value = '';
    fOwner.value = '';
    fDetail.value = '';
    if (isRoot || forcedParentId) {
      fParentGroup.hidden = true;
    } else {
      var parentLevel = LEVELS[idx - 1];
      var options = nodesOfLevel(parentLevel.id);
      fParent.innerHTML = options.map(function(n){
        return '<option value="' + n.id + '">' + esc(n.title) + '</option>';
      }).join('');
      fParent.value = (options[0] && options[0].id) || '';
      fParentGroup.hidden = false;
    }
    deleteBtn.hidden = true;
    dlg.hidden = false;
    fTitle.focus();
  }

  window.pslOrg.openAddDialog = function(levelId){
    var idx = levelIndex(levelId);
    if (idx > 0 && nodesOfLevel(LEVELS[idx - 1].id).length === 0) {
      alert('ต้องมีกล่องในระดับก่อนหน้าอย่างน้อย 1 กล่อง ก่อนเพิ่มกล่องในระดับนี้');
      return;
    }
    openNodeDialog(levelId);
  };

  // per-card "+" (see nodeCardHTML/canAddChild) — adds a box directly under THIS node, always in
  // the next tier down (never the same tier); tier 4 is the last, so its cards carry no "+"
  window.pslOrg.openAddDialogFor = function(nodeId){
    var node = nodeById(nodeId);
    if (!node) return;
    var idx = levelIndex(node.levelId);
    if (idx < 0 || idx + 1 >= MAX_LEVELS) return;
    var nextLevel = LEVELS[idx + 1];
    openNodeDialog(nextLevel ? nextLevel.id : '', nodeId, idx + 1);
  };

  if (dlg) {
    dlg.querySelector('[data-act="cancel"]').addEventListener('click', function(){ dlg.hidden = true; });

    dlg.querySelector('[data-act="save"]').addEventListener('click', function(){
      var levelId = dlg.dataset.levelId;
      var forcedParentId = dlg.dataset.forcedParentId || '';
      var title = fTitle.value.trim();
      if (!title) { fTitle.focus(); return; }
      if (!levelId) {
        var newLvl = ensureLevel(parseInt(dlg.dataset.levelIdx, 10));
        if (!newLvl) { dlg.hidden = true; return; }
        levelId = newLvl.id;
      }
      var isRoot = levelIndex(levelId) === 0;
      var owner = fOwner.value.trim();
      var detail = fDetail.value.trim();
      // the dropdown is skipped entirely when forcedParentId is set (see openNodeDialog) —
      // read the real parent from there instead of fParent.value in that case
      var parentId = isRoot ? null : (forcedParentId || fParent.value);
      // `order` positions a box among its siblings — the other boxes sharing this same
      // parent — since the tree now lays out each parent's children as their own branch
      // (see render()); a new box goes at the end of that branch, not the whole level.
      var mates = NODES.filter(function(n){ return n.levelId === levelId && n.parentId === parentId; });
      var maxOrder = mates.reduce(function(m, n){ return Math.max(m, n.order || 0); }, -1);
      NODES.push({ id: uid('org'), levelId: levelId, parentId: parentId, title: title, owner: owner, detail: detail, order: maxOrder + 1 });
      markDirty();
      dlg.hidden = true;
      render();
    });

    // deleteBtn stays permanently hidden (see openNodeDialog) — deleting an existing node moved
    // into renderNodeDetailEdit's own "ลบกล่องนี้" button below, so this dialog only ever adds.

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

  // "Stage ที่เกี่ยวข้อง" lists Main Process's numbered steps, live from the process data
  // (window.pslMainStages in flow-engine.js), so it always matches the Main flow on the web.
  // A BU without process data (BU101) falls back to its static STAGE_DETAILS catalogue.
  function mainStages(){ return window.pslMainStages ? window.pslMainStages() : null; }
  function stageChoices(){
    var main = mainStages();
    if (main) return main;
    return Object.keys(STAGE_DETAILS).map(function(id){
      var d = STAGE_DETAILS[id];
      return d && d.title ? { id: id, title: d.title, dept: d.dept || 'อื่นๆ' } : null;
    }).filter(Boolean);
  }
  // a box picked before Main existed holds old R&D/Production stage ids (node-stage5,
  // node-rd-10a…) — map each to the Main step with the same number ("ขั้นที่ 5…" → 5)
  function resolveStageId(id){
    var main = mainStages();
    if (!main) return id;
    if (main.some(function(c){ return c.id === id; })) return id;
    var d = STAGE_DETAILS[id];
    var m = d && String(d.title || '').match(/^\s*ขั้นที่\s*(\d+[AB]?)/);
    var hit = m && main.filter(function(c){ return c.step === m[1]; })[0];
    return hit ? hit.id : null;
  }
  function chosenStages(node){
    var byId = {}, out = [];
    stageChoices().forEach(function(c){ byId[c.id] = c; });
    (node.stages || []).forEach(function(id){
      var c = byId[resolveStageId(id)];
      if (c && out.indexOf(c) === -1) out.push(c);
    });
    return out;
  }
  function stageTagClass(c){
    return c.dept === 'Production' ? 'is-prod' : c.dept === 'Main Process' ? 'is-main' : 'is-rd';
  }

  function renderNodeDetailView(node){
    var canEdit = orgCanEdit();
    var html = '<div class="box-detail-title" id="box-detail-title">' + esc(node.title) + '</div>';
    html += detailRow('ผู้รับผิดชอบ', esc(node.owner || '—'));
    html += detailRow('รายละเอียดงาน', node.detail
      ? esc(node.detail).replace(/\n/g, '<br>')
      : '<span class="placeholder">ยังไม่ได้ระบุ</span>');
    var chosen = chosenStages(node);
    var stagesHtml;
    if (chosen.length) {
      stagesHtml = '<ul class="org-detail-stage-tags">' + chosen.map(function(c){
        return '<li class="org-detail-stage-tag ' + stageTagClass(c) + '">' + esc(c.title) + '</li>';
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
    chosenStages(node).forEach(function(c){ checked[c.id] = true; });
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

    // reparenting only makes sense below the root — there is no level above levels[0] to move
    // Top Management's one box into. Folded in here (instead of a second "เปลี่ยนสังกัด" card
    // button, which the reference mockup never shows — every card has exactly one link) so the
    // card stays single-link while the capability isn't lost.
    var idx = levelIndex(node.levelId);
    var isRoot = idx === 0;
    // tier above only — every box sits exactly one tier below its parent (see normalizeTiers),
    // so moving it under a box of that same tier above keeps its whole subtree's tiers valid
    var parentGroups = (isRoot || idx < 1) ? [] : [LEVELS[idx - 1]].map(function(lvl){
      return { label: lvl.label, nodes: nodesOfLevel(lvl.id) };
    }).filter(function(g){ return g.nodes.length; });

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
    if (!isRoot) {
      html += '<label class="org-detail-edit-label" style="margin-top:10px;">สังกัดใต้' +
        '<select id="org-detail-edit-parent" class="box-detail-field">' +
          parentGroups.map(function(g){
            return '<optgroup label="' + esc(g.label) + '">' + g.nodes.map(function(n){
              return '<option value="' + esc(n.id) + '"' + (n.id === node.parentId ? ' selected' : '') + '>' + esc(n.title) + '</option>';
            }).join('') + '</optgroup>';
          }).join('') +
        '</select>' +
      '</label>';
    }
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
      var parentSel = document.getElementById('org-detail-edit-parent');
      if (parentSel && parentSel.value !== node.parentId) {
        // moving to a new parent means joining a different branch — place it at the end of
        // that branch's existing children, same as adding a fresh box there would
        var newSibs = NODES.filter(function(n){ return n.levelId === node.levelId && n.parentId === parentSel.value && n.id !== node.id; });
        var newMax = newSibs.reduce(function(m, n){ return Math.max(m, n.order || 0); }, -1);
        node.parentId = parentSel.value;
        node.order = newMax + 1;
      }
      var ids = [];
      document.querySelectorAll('#org-detail-stage-list input[type="checkbox"]:checked').forEach(function(cb){ ids.push(cb.value); });
      node.stages = ids;
      markDirty();
      render(); // rebuilds the cards too, so the updated title/owner/job detail show on the card right away
      renderNodeDetailView(node);
    });
  }

  // delete a box straight from its card (trash icon, edit mode, non-root) — no longer lives inside
  // the "แก้ไขบทบาท" form
  function deleteNode(node){
    if (!node) return;
    if (childrenOf(node.id).length > 0) {
      alert('ลบกล่องนี้ไม่ได้ เพราะยังมีกล่องระดับถัดไปสังกัดอยู่ — ย้ายหรือลบกล่องเหล่านั้นก่อน');
      return;
    }
    if (!confirm('ลบกล่องนี้ออกจากผัง?')) return;
    NODES = NODES.filter(function(n){ return n.id !== node.id; });
    markDirty();
    render();
  }

  function openNodeDetail(nodeId, startInEdit){
    var node = nodeById(nodeId);
    var overlay = document.getElementById('box-detail-overlay');
    var body = document.getElementById('box-detail-body');
    if (!node || !overlay || !body) return;
    // the org chart is the only user of #box-detail-overlay now (Process boxes use the WI modal),
    // so it renders as the shared centered modal (.modal-overlay/.modal-panel) instead of the old
    // side drawer — classes added here so the BU shell markup doesn't need to change
    overlay.classList.add('modal-overlay');
    var panel = overlay.querySelector('.box-detail-panel');
    if (panel) panel.classList.add('modal-panel');
    // "แก้ไขบทบาท" (edit mode) skips the read-first view and opens straight into the edit form;
    // "ดูรายละเอียด" (general mode) still opens to the view as always
    if (startInEdit) renderNodeDetailEdit(node); else renderNodeDetailView(node);
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  /* ---------- drag to reorder siblings (same level, same parent, only) ---------- */
  // the tree now lays out each parent's children as their own branch (a column stacked under
  // it, or — for the root's direct children — a row across the top), so siblings sharing a
  // parent are already grouped together visually; reordering only ever makes sense within that
  // group. Reparenting stays the "สังกัดใต้" dropdown's job (in the node-detail edit form now,
  // see renderNodeDetailEdit above), never drag's.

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
    var idx = levelIndex(node.levelId);
    // "+" (at the end of the level bar) on tiers 1–3 in edit mode — tier 4 is the last tier
    // (MAX_LEVELS), so its cards can't take children
    var canAddChild = canEdit && idx > -1 && idx < MAX_LEVELS - 1;
    // the blue bar is the tier's own name (org_levels.label) on every card — renaming a tier via
    // "แก้ชื่อระดับ" renames the bar on every card of that tier at once
    var badgeText = idx > -1 ? LEVELS[idx].label : '';
    // tier class drives card width/min-height (see .org-node-card.is-tier-N in CSS) — root and
    // DEPARTMENT cards are the tall ones in the mockup, tier 3/4 cards are compact
    var tier = idx < 0 ? 3 : Math.min(idx, 3);
    var addBtn = canAddChild ? '<button type="button" class="org-node-add-btn" data-act="add-child" title="เพิ่มกล่องใต้กล่องนี้" aria-label="เพิ่มกล่องใต้กล่องนี้">+</button>' : '';
    var delBtn = (canEdit && idx > 0) ? '<button type="button" class="qwp-icon is-red org-node-del-btn" data-act="delete-node" title="ลบกล่องนี้" aria-label="ลบกล่องนี้"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 4.8h9M6.4 4.8V3.3h3.2v1.5M4.8 4.8l.6 8h5.2l.6-8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg></button>' : '';
    var titleHtml = '<div class="org-node-title">' + esc(node.title) + '</div>';
    return '' +
      '<div class="org-node-card is-tier-' + tier + '"' +
        (canEdit ? ' draggable="true" title="' + dragTitle + '"' : '') + ' data-node-id="' + node.id + '">' +
        (badgeText
          ? '<div class="org-node-head"><span class="org-node-badge">' + esc(badgeText) + '</span>' + addBtn + '</div>' + titleHtml
          : titleHtml) +
        '<div class="org-node-owner">ผู้รับผิดชอบ: ' + esc(node.owner || '—') + '</div>' +
        // "ทั่วไป" mode shows no job description on the card, so every card in a tier comes out the
        // same size; the full text is still one click away in "ดูรายละเอียด"
        (canEdit && node.detail ? '<div class="org-node-detail" title="' + esc(node.detail) + '">' + esc(node.detail) + '</div>' : '') +
        '<div class="org-node-actions">' +
          // "แก้ไขบทบาท" in edit mode jumps straight into the edit sub-view (see openNodeDetail's
          // startInEdit param below) instead of the read-first "ดูรายละเอียด" flow — same overlay,
          // same data-act, just a different label/entry point depending on canEdit. This is now
          // the card's ONLY link (matches the reference mockup — one link per card, never two):
          // reparenting/deleting a node moved INTO this same edit form (see renderNodeDetailEdit's
          // "สังกัดใต้"/"ลบกล่องนี้" below) instead of a second "เปลี่ยนสังกัด" button on the card.
          '<button type="button" class="org-node-detail-btn" data-act="view-detail">' +
            (canEdit ? 'แก้ไขบทบาท' : 'ดูรายละเอียด') + '<span class="org-node-detail-chev" aria-hidden="true">›</span>' +
          '</button>' +
          delBtn +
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
    } else if (levelIndex(node.levelId) === 1) {
      // a DEPARTMENT with nothing under it gets an explicit note instead of an empty column
      // (matches the reference mockup's "Admin" column)
      html += '<p class="org-branch-empty">ไม่มีส่วนงานย่อยเพิ่มเติม</p>';
    }
    html += '</div>';
    return html;
  }

  function render(){
    if (!dataLoaded) {
      tree.innerHTML = '<p class="org-level-empty">กำลังโหลดผัง Organization…</p>';
      return;
    }
    var canEdit = orgCanEdit();
    // level management (rename/add-box) used to live in a standalone control strip above the
    // tree — moved per user request to sit right next to each level's own name tab in the left
    // gutter instead (see drawLevelGuides()), since that tab already tracks each level's exact
    // position — no separate strip needed at all now.
    var html = '';
    var root = rootNode();
    if (!root) {
      // a BU with no chart yet (BU103/104 at rollout): editors start it from the top box
      html += '<div class="org-empty-state"><p class="org-level-empty">ยังไม่มีผังองค์กรของธุรกิจนี้</p>' +
        (canEdit ? '<button type="button" class="btn btn-primary" id="org-add-root-btn">+ เพิ่มกล่องบนสุด</button>' : '') +
        '</div>';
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
    var addRootBtn = document.getElementById('org-add-root-btn');
    if (addRootBtn) addRootBtn.addEventListener('click', function(){ openNodeDialog(LEVELS[0] ? LEVELS[0].id : '', null, 0); });
    wireCards();
    drawConnectors();
    drawLevelGuides();
  }

  function wireCards(){
    // rename-level/add-node buttons now render inside drawLevelGuides()'s own #org-level-guides
    // (next to each level's name tab), which rebuilds its innerHTML on every redraw — so they're
    // wired there, not here, same as everything else drawLevelGuides() owns.
    tree.querySelectorAll('.org-node-card').forEach(function(card){
      card.addEventListener('dragstart', onDragStart);
      card.addEventListener('dragover', onDragOver);
      card.addEventListener('dragenter', onDragEnter);
      card.addEventListener('dragleave', onDragLeave);
      card.addEventListener('dragend', onDragEnd);
      card.addEventListener('drop', onDrop);
      var addBtn = card.querySelector('[data-act="add-child"]');
      if (addBtn) addBtn.addEventListener('click', function(){
        window.pslOrg.openAddDialogFor(card.getAttribute('data-node-id'));
      });
      var delNodeBtn = card.querySelector('[data-act="delete-node"]');
      if (delNodeBtn) delNodeBtn.addEventListener('click', function(e){
        e.stopPropagation();
        deleteNode(nodeById(card.getAttribute('data-node-id')));
      });
      var detailBtn = card.querySelector('[data-act="view-detail"]');
      if (detailBtn) detailBtn.addEventListener('click', function(){
        openNodeDetail(card.getAttribute('data-node-id'), orgCanEdit());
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
        // matches the reference mockup: children sit indented to the right of their parent
        // (.org-branch-children's padding-left), and the trunk drops straight out of the
        // parent's BOTTOM edge in the gap between the parent's left edge and the children's —
        // so it never runs behind any card — then a spur runs right into each child's left
        // edge at its vertical center.
        var kidLeft = Math.min.apply(null, kidRects.map(function(r){ return r.left - tr.left; }));
        var trunkX = Math.round((pr.left - tr.left + kidLeft) / 2) + 0.5;
        var lastCy = kidRects[kidRects.length - 1].top - tr.top + kidRects[kidRects.length - 1].height / 2;
        line(trunkX, pby, trunkX, lastCy);
        kidRects.forEach(function(r){
          var cy = r.top - tr.top + r.height / 2, lx = r.left - tr.left;
          line(trunkX, cy, lx, cy);
        });
      }
    });
    svg.innerHTML = paths.join('');
  }

  // Draws nothing on the tree any more — the reference mockup has no level dividers and no
  // left-side level-name gutter (cards' own badges say which tier a box belongs to; see
  // nodeCardHTML). It only syncs the toolbar's "แก้ชื่อระดับ" menu visibility, since it runs on
  // every render/mode-switch with canEdit at hand. The old per-level "+ เพิ่มกล่อง" is gone —
  // fully redundant with the per-card "+": root's "+" adds the first department, a department's
  // "+" adds the first team under it.
  function drawLevelGuides(){
    var host = document.getElementById('org-level-guides');
    if (!host) return;
    var canEdit = orgCanEdit();
    host.innerHTML = '';

    // "บันทึกขึ้นเว็บ" belongs to แก้ไข mode only (user request) — hidden in ทั่วไป even for an
    // editor, so it isn't in the [data-editor-only] sweep any more
    var saveSplit = document.getElementById('org-save-split');
    if (saveSplit) {
      saveSplit.hidden = !canEdit;
      if (!canEdit) { var sm = document.getElementById('org-save-menu'); if (sm) sm.hidden = true; }
    }

    var renameBtn = document.getElementById('org-rename-level-btn');
    if (renameBtn) {
      renameBtn.hidden = !canEdit;
      if (!canEdit) {
        var renameMenu = document.getElementById('org-rename-level-menu');
        if (renameMenu) renameMenu.hidden = true;
      }
    }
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
    // modal สถานะการบันทึกตัวเดียวกับผัง Process (flow-engine.js): กำลังบันทึก → สำเร็จ/ไม่สำเร็จ
    // ถ้าไม่มี (หน้าที่ไม่โหลด flow-engine) ใช้ข้อความ inline เดิม
    var SM = window.pslSaveModal;
    if (SM) { say(''); SM.saving(); } else say('กำลังบันทึก…');
    publishToSupabase(LEVELS, NODES).then(function(){
      if (SM) SM.success();
      else say('บันทึกแล้ว — ทุกคนที่เปิดหน้านี้อยู่จะเห็นข้อมูลใหม่ทันที', 'ok');
      isDirty = false;
      // this tab already has these edits applied locally — don't let the realtime watcher
      // below mistake its own write echoing back for someone else's edit
      if (window.pslOrg.markOverridesFresh) window.pslOrg.markOverridesFresh();
      PUBLISHED = clone({ levels: LEVELS, nodes: NODES });
      showUpdated(new Date());
    }).catch(function(err){
      if (SM) SM.error(err.message); else say('บันทึกไม่สำเร็จ: ' + err.message, 'error');
    });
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
    // layout per the Business Chart mockup: ทั่วไป/แก้ไข switch on the left; on the right
    // ดูเต็มจอ (everyone), then แก้ไขระดับ + a "บันทึก" split button (แก้ไข mode only — synced
    // by drawLevelGuides() on every render). The split's caret holds สำรองข้อมูล/คืนค่า, which
    // just proxy to the Process page's own #backup-btn/#restore-btn (one backup file already
    // covers both charts) — a BU without them (BU101, no process DB yet) gets no caret.
    var ICONS = window.pslIcons || {};
    var FS_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
    toolbar.classList.add('is-v2');
    toolbar.innerHTML = '';
    var right = document.createElement('div');
    right.className = 'org-toolbar-right';

    // ทั่วไป/แก้ไข mode switch — only ever meaningful once isEditor() is already true (hidden/
    // reset to 'general' by syncToolbar() the moment that isn't the case any more, e.g. logout)
    var modeToggle = document.createElement('div');
    modeToggle.className = 'org-mode-toggle';
    modeToggle.id = 'org-mode-toggle';
    modeToggle.setAttribute('role', 'group');
    modeToggle.setAttribute('aria-label', 'โหมดการแสดงผล');
    modeToggle.hidden = !isEditor();
    modeToggle.innerHTML =
      '<button type="button" data-mode="general" class="is-active">ทั่วไป</button>' +
      '<button type="button" data-mode="edit">แก้ไข</button>';
    toolbar.appendChild(modeToggle);
    toolbar.appendChild(right);
    modeToggle.querySelectorAll('button').forEach(function(btn){
      btn.addEventListener('click', function(){
        orgMode = btn.getAttribute('data-mode');
        modeToggle.querySelectorAll('button').forEach(function(b){ b.classList.toggle('is-active', b === btn); });
        render();
      });
    });

    function iconBtn(id, icon, text){
      var b = document.createElement('button');
      b.type = 'button'; b.id = id; b.className = 'btn org-tool-btn';
      b.innerHTML = icon + '<span></span>';
      b.querySelector('span').textContent = text;
      return b;
    }

    // fullscreen is a viewing convenience, not an edit action — visible to everyone, editor or not
    var fsBtn = iconBtn('org-fullscreen-btn', FS_ICON, 'ดูเต็มจอ');
    right.appendChild(fsBtn);
    fsBtn.addEventListener('click', function(){
      if (document.fullscreenElement === tree) {
        if (document.exitFullscreen) document.exitFullscreen();
      } else if (tree.requestFullscreen) {
        tree.requestFullscreen();
      }
    });
    document.addEventListener('fullscreenchange', function(){
      fsBtn.querySelector('span').textContent = document.fullscreenElement === tree ? 'ออกจากเต็มจอ' : 'ดูเต็มจอ';
    });

    // แก้ไขระดับ (rename a level) — lists the LEVELS and reuses renameLevel()'s existing
    // pslOpenInlineEditor flow unchanged
    var renameWrap = document.createElement('div');
    renameWrap.className = 'org-rename-level-wrap';
    right.appendChild(renameWrap);
    var renameBtn = iconBtn('org-rename-level-btn', ICONS.edit || '', 'แก้ไขชื่อระดับ');
    renameBtn.hidden = true;
    renameWrap.appendChild(renameBtn);
    var renameMenu = document.createElement('div');
    renameMenu.id = 'org-rename-level-menu';
    renameMenu.className = 'org-rename-level-menu';
    renameMenu.hidden = true;
    renameWrap.appendChild(renameMenu);
    function closeRenameMenu(){ renameMenu.hidden = true; }
    renameBtn.addEventListener('click', function(){
      if (!renameMenu.hidden) { closeRenameMenu(); return; }
      renameMenu.innerHTML = LEVELS.map(function(l){
        return '<button type="button" data-level-id="' + l.id + '">' + esc(l.label) + '</button>';
      }).join('');
      renameMenu.querySelectorAll('button').forEach(function(btn){
        btn.addEventListener('click', function(){
          renameLevel(btn.getAttribute('data-level-id'), btn);
          closeRenameMenu();
        });
      });
      renameMenu.hidden = false;
    });

    // บันทึก split button — main half is #org-publish-btn (same id/handler as before)
    var hasBackup = !!document.getElementById('backup-btn');
    var split = document.createElement('div');
    split.className = 'proc-save-split org-save-split' + (hasBackup ? '' : ' is-solo');
    split.id = 'org-save-split';
    split.hidden = !orgCanEdit(); // re-synced on every render by drawLevelGuides()
    split.innerHTML =
      '<button type="button" class="btn btn-primary proc-save-main" id="org-publish-btn">' + (ICONS.save || '') + '<span>บันทึก</span></button>' +
      (hasBackup
        ? '<button type="button" class="btn btn-primary proc-save-caret" id="org-save-caret" aria-haspopup="true" aria-expanded="false" aria-label="ตัวเลือกการบันทึกเพิ่มเติม">' + (ICONS.caret || '▾') + '</button>' +
          '<div class="proc-save-menu" id="org-save-menu" role="menu" hidden>' +
            '<button type="button" role="menuitem" data-proxy="backup-btn">สำรองข้อมูล (ดาวน์โหลดไฟล์)</button>' +
            '<button type="button" role="menuitem" data-proxy="restore-btn">คืนค่าจากไฟล์สำรอง</button>' +
          '</div>'
        : '');
    right.appendChild(split);
    split.querySelector('#org-publish-btn').addEventListener('click', function(){ window.pslOrg.publish(); });
    var saveMenu = split.querySelector('#org-save-menu');
    var saveCaret = split.querySelector('#org-save-caret');
    function closeSaveMenu(){ if (saveMenu) { saveMenu.hidden = true; saveCaret.setAttribute('aria-expanded', 'false'); } }
    if (saveCaret) {
      saveCaret.addEventListener('click', function(e){
        e.stopPropagation();
        saveMenu.hidden = !saveMenu.hidden;
        saveCaret.setAttribute('aria-expanded', saveMenu.hidden ? 'false' : 'true');
      });
      saveMenu.addEventListener('click', function(e){
        var item = e.target.closest('[data-proxy]');
        closeSaveMenu();
        var target = item && document.getElementById(item.getAttribute('data-proxy'));
        if (target) target.click();
      });
    }
    document.addEventListener('click', function(e){
      if (!renameMenu.hidden && !renameBtn.contains(e.target) && !renameMenu.contains(e.target)) closeRenameMenu();
      if (saveMenu && !saveMenu.hidden && !split.contains(e.target)) closeSaveMenu();
    });
  })();

  /* ---------- "อัพเดตล่าสุด" badge (#org-updated, BU102 header) — org_meta.updated_at, bumped by
     publish_org_chart (migration 0004_org_meta.sql). Before that SQL runs the table doesn't
     exist, the query errors, and the badge simply stays hidden. ---------- */
  function showUpdated(ts){
    var el = document.getElementById('org-updated');
    if (!el || !ts) return;
    var d = new Date(ts);
    if (isNaN(d)) return;
    function p2(n){ return (n < 10 ? '0' : '') + n; }
    el.querySelector('span').textContent = 'อัพเดตล่าสุด ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();
    el.hidden = false;
  }
  window.pslOrg.showUpdated = showUpdated;
  if (window.sb && document.getElementById('org-updated')) {
    Promise.resolve(window.sb.from('org_meta').select('*').eq('bu', FLOW.bu || 'BU')).then(function(res){
      var row = res && !res.error && res.data && res.data[0];
      if (row) showUpdated(row.updated_at);
    }, function(){});
  }

  /* ---------- live update: Supabase Realtime instead of the 30s-poll-a-JS-file trick
     org-overrides.js used — any INSERT/UPDATE/DELETE on this BU's rows (from any browser,
     any tab) arrives here within a second or two, same reload-or-banner UX as before. ---------- */
  (function(){
    if (!window.sb) return;
    var suppressUntil = 0; // this tab's own publish landing back via realtime isn't "someone else's edit"

    // don't yank the page away from someone mid-action — wait for a natural pause instead
    function midEdit(){
      if (isDirty) return true;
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
    // pslLoadChartData (flow-engine.js) falls back to a session-less read after a few seconds
    // if auth is stuck, so a hanging token refresh can't leave the chart on "loading…" forever
    return new Promise(function(done){
      var bu = FLOW.bu || 'BU';
      var makeQueries = function(c){
        return [
          c.from('org_levels').select('*').eq('bu', bu).order('seq'),
          c.from('org_nodes').select('*').eq('bu', bu)
        ];
      };
      if (window.pslLoadChartData) { window.pslLoadChartData(makeQueries, done); return; }
      Promise.all(makeQueries(window.sb).concat([window.pslAuthReady || Promise.resolve()]))
        .then(function(all){ done(all.slice(0, 2)); }, function(){ done(null); });
    }).then(function(results){
      var levelsRes = results && results[0], nodesRes = results && results[1];
      if (!results || levelsRes.error || nodesRes.error) {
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
      // PUBLISHED = exactly what Supabase holds (backups capture real rows), taken before
      // normalizeTiers relabels any same-tier-nested box into tier 4 in memory
      PUBLISHED = clone({ levels: LEVELS, nodes: NODES });
      normalizeTiers();
      dataLoaded = true;
      syncToolbar(); // calls render() with the real data + resolved editor state
    });
  }

  render(); // shows the "กำลังโหลด…" placeholder immediately, before the fetch above resolves
  loadAndRender();
})();
