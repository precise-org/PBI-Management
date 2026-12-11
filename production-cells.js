/* production-cells.js — เมนู "กลุ่มการผลิต" (Cell > Flow > Flexible) ของหน้า BU
   ข้อมูลอยู่ใน Supabase: process_cells (1 แถวต่อ Cell) + process_cell_meta (เป้าหมายส่งมอบ/วันที่อัพเดต)
   — migration 0019_production_cells.sql. No-op ถ้าหน้าไม่มี #cells-view.
   ต้องโหลดหลัง flow-engine.js: ใช้ pslLoadChartData / pslMainStages / pslSaveModal / pslCan('cells_edit')
   สิทธิ์แก้ไข = cells_edit ของ BU นี้ (แยกจาก process_edit ตั้งแต่ migration 0041/0042) + สวิตช์ ทั่วไป/แก้ไข แบบหน้าอื่น
   แก้ในหน้า = ร่างในเครื่อง จนกว่าจะกด "บันทึก" (publish_process_cells เขียนทับทั้งก้อนของ BU) */
(function(){
  var view = document.getElementById('cells-view');
  if (!view) return;
  var FLOW = window.FLOW_CONFIG || {};
  var BU = FLOW.bu || 'BU';

  // สีประจำ Cell: โทนหม่น ไม่แสบตา (ผู้ใช้ขอ "Random" 2026-10-19) — สลับโทนร้อน/เย็นให้ Cell ที่อยู่ติดกันต่างกันชัด
  // ผูกกับลำดับใน Flow จึงคงที่ทุกครั้งที่เปิดหน้า
  var PALETTE = ['#6FA8A0', '#C98B8B', '#8E9CC9', '#D1A85E', '#B48EAD', '#9DB37A', '#6E9BC2', '#C49A6C', '#7FB5A3', '#A68FC2'];
  var FLEX_KEYS = [['main', 'Main', 'Main'], ['c1', 'Cycle C1', 'C1'], ['c2', 'Cycle C2', 'C2'], ['c3', 'Cycle C3', 'C3'],
                   ['brance', 'กิ่งพันธุ์', 'กิ่งพันธุ์'], ['seed', 'เมล็ด', 'เมล็ด']];
  var EQ_KINDS = ['เครื่องจักร', 'พื้นที่/ห้อง', 'ชั้นวาง/ภาชนะ', 'อื่นๆ'];

  var CELLS = [], TARGET = null, PUBLISHED = null, PUBLISHED_TARGET = null;
  var loaded = false, loadError = false, dirty = false;
  var mode = 'general', current = null, editing = null;

  function $(id){ return document.getElementById(id); }
  function $$(sel, root){ return Array.prototype.slice.call((root || view).querySelectorAll(sel)); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function fmt(n){ return Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  function has(v){ return v !== null && v !== undefined && v !== '' && !isNaN(Number(v)); }
  function canEditBU(){ return !!(window.pslCan && window.pslCan('cells_edit', BU)); }
  function canEdit(){ return canEditBU() && mode === 'edit'; }
  function keyNum(k){ return parseInt(k, 10) + (/B$/.test(k) ? 0.2 : /A$/.test(k) ? 0.1 : 0); }
  function color(i){ return PALETTE[i % PALETTE.length]; }
  function markDirty(){ dirty = true; syncTools(); }
  var ICONS = window.pslIcons || {};
  var ARROW = '<svg class="cl-flow-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h10.5M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---------- ขั้นตอนของ Main Process (สดจากผังกระบวนการ) ----------
  function liveSteps(){
    var list = window.pslMainStages ? window.pslMainStages() : null;
    if (!list) return null;
    var by = {}, out = [];
    list.forEach(function(s){
      var e = by[s.step];
      if (!e){ e = by[s.step] = { key: s.step, title: s.title.replace(/^ขั้นที่ \S+ — /, '').replace(/^Production:\s*/, ''), lanes: [] }; out.push(e); }
      if (s.lane && e.lanes.indexOf(s.lane) === -1) e.lanes.push(s.lane);
    });
    return out;
  }
  function stepInfo(key){
    var live = liveSteps() || [];
    var s = live.filter(function(x){ return x.key === key; })[0];
    var plan = window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps;
    var p = plan && plan[key];
    return { key: key, title: s ? s.title : null, lanes: s ? s.lanes : [], days: p && has(p.days) ? Number(p.days) : null, inChart: !!s };
  }
  function allStepKeys(){
    var live = liveSteps();
    var keys = live ? live.map(function(s){ return s.key; }) : [];
    CELLS.forEach(function(c){ c.steps.forEach(function(k){ if (keys.indexOf(k) === -1) keys.push(k); }); });
    return keys.sort(function(a, b){ return keyNum(a) - keyNum(b); });
  }
  function cycleDays(c){
    var sum = 0, any = false;
    c.steps.forEach(function(k){ var d = stepInfo(k).days; if (d != null){ sum += d; any = true; } });
    return any ? sum : null;
  }

  // ---------- คำนวณ ----------
  function people(c){ return (c.members || []).reduce(function(a, m){ return a + (Number(m.count) || 0); }, 0); }
  function demand(){ var v = $('cells-demand').value; return v === '' ? null : Math.max(0, Number(v) || 0); }
  function load(c){ var d = demand(); return (has(c.capacity_week) && Number(c.capacity_week) > 0 && d != null) ? d / Number(c.capacity_week) * 100 : null; }
  function loadCls(p){ return p == null ? '' : p > 100 ? 'is-over' : p > 85 ? 'is-warn' : ''; }
  function loadPill(c){
    var p = load(c);
    if (!has(c.capacity_week)) return '<span class="rr-pill cl-pill-none">ยังไม่มีข้อมูล</span>';
    if (p == null) return '<span class="rr-pill cl-pill-none">ไม่มีเป้าหมาย</span>';
    return p > 100 ? '<span class="rr-pill is-fail">คอขวด</span>' : p > 85 ? '<span class="rr-pill is-wip">ใกล้เต็ม</span>' : '<span class="rr-pill is-ok">รับได้</span>';
  }
  function withCap(){ return CELLS.filter(function(c){ return has(c.capacity_week); }); }
  function bottleneck(){
    var w = withCap(); if (!w.length) return null;
    return w.reduce(function(m, c){ return Number(c.capacity_week) < Number(m.capacity_week) ? c : m; });
  }
  function isHot(c){ var b = bottleneck(); var p = load(c); return b === c && p != null && p > 100; }
  function loopTarget(c){
    if (c.steps.indexOf('10A') === -1) return null;
    return CELLS.filter(function(x){ return x.steps.indexOf('6') > -1; })[0] || null;
  }
  function stepChips(c){
    if (!c.steps.length) return '<span class="cl-empty-text">ยังไม่ได้เลือกขั้นตอน</span>';
    return c.steps.map(function(k){ var s = stepInfo(k); return '<span class="cl-chip' + (s.inChart ? '' : ' is-off') + '" title="' + esc(s.title || 'ไม่พบขั้นนี้ในผังกระบวนการ') + '">ขั้น ' + esc(k) + '</span>'; }).join('');
  }
  function tile(label, value, sub){
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="stat-label">' + label + '</span></div>' +
      '<div class="stat-value">' + value + '</div><div class="cl-sub">' + sub + '</div></div>';
  }

  // ---------- ภาพรวม ----------
  function renderList(){
    if (!loaded){
      $('cells-grid').innerHTML = '<p class="cl-loading">' + (loadError ? 'โหลดข้อมูลกลุ่มการผลิตไม่สำเร็จ — ลองรีเฟรช' : 'กำลังโหลด…') + '</p>';
      return;
    }
    var keys = allStepKeys(), live = liveSteps();
    var covered = {}; CELLS.forEach(function(c){ c.steps.forEach(function(k){ covered[k] = 1; }); });
    var liveKeys = live ? live.map(function(s){ return s.key; }) : keys;
    var n = liveKeys.filter(function(k){ return covered[k]; }).length;
    var b = bottleneck(), missing = CELLS.length - withCap().length;
    $('cells-tiles').innerHTML =
      tile('Cell ทั้งหมด', CELLS.length, 'กลุ่มการผลิต') +
      tile('ขั้นตอนที่จัดเข้า Cell แล้ว', n + ' / ' + liveKeys.length, n === liveKeys.length ? 'ครบทุกขั้นตอนของ Main Process' : 'ยังมี ' + (liveKeys.length - n) + ' ขั้นที่ไม่อยู่ใน Cell ใดเลย') +
      tile('กำลังผลิตของทั้งสาย', b ? fmt(b.capacity_week) : '—', b ? 'ขวด / สัปดาห์ (ตาม Cell ที่ต่ำที่สุด)' + (missing ? ' · ยังไม่มีข้อมูล ' + missing + ' Cell' : '') : 'ยังไม่มีข้อมูลกำลังผลิต') +
      tile('คอขวดตอนนี้', b ? 'Cell ' + esc(b.id) : '—', b ? esc(b.name) : 'กรอกกำลังผลิตของแต่ละ Cell ก่อน');

    $('cells-flowline').innerHTML = CELLS.length ? '<span>Flow:</span>' + CELLS.map(function(c){
      return '<b class="' + (isHot(c) ? 'is-hot' : '') + '" title="' + esc(c.name) + '">' + esc(c.id) + '</b>';
    }).join(ARROW) : '';

    var html = CELLS.map(function(c, i){
      var p = load(c), lp = loopTarget(c);
      var eq = (c.equipment || []).filter(function(e){ return e && e.name; });
      return '<div class="cl-card' + (isHot(c) ? ' is-bottleneck' : '') + '" role="button" tabindex="0" data-cell="' + i + '" aria-label="Cell ' + esc(c.id) + ' ' + esc(c.name) + '">' +
        '<div class="cl-card-top" style="background:' + color(i) + '"></div>' +
        '<div class="cl-card-body">' +
          '<div class="cl-card-head"><div><div class="cl-order">CELL ' + esc(c.id) + ' · ลำดับที่ ' + (i + 1) + '</div><h3>' + esc(c.name) + '</h3></div>' + loadPill(c) + '</div>' +
          '<div class="cl-chips">' + stepChips(c) + '</div>' +
          '<div class="cl-kpis">' +
            '<div class="cl-kpi"><span>กำลังผลิต</span><b>' + (has(c.capacity_week) ? fmt(c.capacity_week) + '<small>ขวด/สัปดาห์</small>' : '—') + '</b></div>' +
            '<div class="cl-kpi"><span>ภาระงาน</span><b>' + (p != null ? Math.round(p) + '<small>%</small>' : '—') + '</b></div>' +
            '<div class="cl-kpi"><span>คน</span><b>' + ((c.members || []).length ? people(c) + '<small>คน</small>' : '—') + '</b></div>' +
          '</div>' +
          '<div class="cl-bar"><i class="' + loadCls(p) + '" style="width:' + (p == null ? 0 : Math.min(100, p)) + '%"></i></div>' +
          '<div class="cl-line"><span>ทีม</span><span>' + (c.team ? esc(c.team) : '<span class="cl-empty-text">ยังไม่มีข้อมูล</span>') + '</span></div>' +
          '<div class="cl-line"><span>อุปกรณ์</span><span>' + (eq.length ? eq.slice(0, 2).map(function(e){ return esc(e.name) + (Number(e.qty) > 1 ? ' ×' + fmt(e.qty) : ''); }).join(', ') + (eq.length > 2 ? ' +' + (eq.length - 2) : '') : '<span class="cl-empty-text">ยังไม่มีข้อมูล</span>') + '</span></div>' +
          '<div class="cl-line"><span>รองรับ</span><span class="cl-chips">' + ((c.flex || []).length ? FLEX_KEYS.map(function(k){ return '<span class="cl-chip' + (c.flex.indexOf(k[0]) > -1 ? '' : ' is-off') + '">' + k[2] + '</span>'; }).join('') : '<span class="cl-empty-text">ยังไม่ระบุ</span>') + '</span></div>' +
          '<div class="cl-card-foot">' + (lp ? '<span class="cl-loop">↺ วนกลับ Cell ' + esc(lp.id) + '</span>' : '<span></span>') +
            (canEdit()
              ? '<span class="cl-card-tools"><button type="button" class="qwp-icon is-blue" data-cl-edit="' + i + '" title="แก้ไขข้อมูล Cell ' + esc(c.id) + '" aria-label="แก้ไขข้อมูล Cell ' + esc(c.id) + '">' + (ICONS.edit || '✎') + '</button>' +
                '<button type="button" class="qwp-icon is-red" data-cl-del="' + i + '" title="ลบ Cell ' + esc(c.id) + '" aria-label="ลบ Cell ' + esc(c.id) + '">' + (ICONS.trash || '×') + '</button></span>'
              : '<span class="cl-more">ดูรายละเอียด' + CHEV + '</span>') + '</div>' +
        '</div></div>';
    }).join('');
    if (canEdit()) html += '<button type="button" class="cl-addcard" id="cells-add"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 9.5v13M9.5 16h13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>เพิ่ม Cell</span></button>';
    if (!html) html = '<p class="cl-loading">ยังไม่มี Cell — เข้าสู่ระบบแล้วสลับเป็น "แก้ไข" เพื่อเพิ่ม Cell</p>';
    $('cells-grid').innerHTML = '<svg class="cl-links" id="cells-links" aria-hidden="true"></svg>' + html;
    drawLinks();
  }

  // ---------- เส้นเชื่อม Cell ตามลำดับ Flow ----------
  // แถวเดียวกัน = ลูกศรแนวนอนขอบขวา→ขอบซ้าย; ขึ้นแถวใหม่ = ลงจากขอบล่าง → แนวนอนกลางช่องว่าง → ลงเข้าขอบบน
  function drawLinks(){
    var grid = $('cells-grid'), svg = $('cells-links');
    if (!grid || !svg) return;
    var g = grid.getBoundingClientRect();
    var cards = $$('.cl-card', grid);
    if (!g.width || cards.length < 2){ svg.innerHTML = ''; return; }
    var R = cards.map(function(el){
      var r = el.getBoundingClientRect();
      return { l: r.left - g.left, t: r.top - g.top, r: r.right - g.left, b: r.bottom - g.top };
    });
    var GAP = 4, AH = 7, out = '';
    function head(x, y, dir){ // หัวลูกศรแบบเปิด (ตามภาพ): dir = 'r' | 'd'
      return dir === 'r' ? 'M' + (x - AH) + ' ' + (y - AH) + 'L' + x + ' ' + y + 'L' + (x - AH) + ' ' + (y + AH)
                         : 'M' + (x - AH) + ' ' + (y - AH) + 'L' + x + ' ' + y + 'L' + (x + AH) + ' ' + (y - AH);
    }
    for (var i = 0; i < R.length - 1; i++){
      var a = R[i], b = R[i + 1], d, h;
      if (Math.abs(a.t - b.t) < 4 && b.l > a.r){
        var y = (Math.max(a.t, b.t) + Math.min(a.b, b.b)) / 2, x2 = b.l - GAP;
        d = 'M' + (a.r + GAP) + ' ' + y + 'H' + x2; h = head(x2, y, 'r');
      } else if (b.t > a.b){
        var x1 = (a.l + a.r) / 2, xb = (b.l + b.r) / 2, y2 = b.t - GAP, my = (a.b + b.t) / 2;
        d = Math.abs(x1 - xb) < 1 ? 'M' + x1 + ' ' + (a.b + GAP) + 'V' + y2
                                  : 'M' + x1 + ' ' + (a.b + GAP) + 'V' + my + 'H' + xb + 'V' + y2;
        h = head(xb, y2, 'd');
      } else continue;
      out += '<path class="cl-link-line" d="' + d + '"/><path class="cl-link-head" d="' + h + '"/>';
    }
    svg.setAttribute('width', g.width); svg.setAttribute('height', g.height);
    svg.setAttribute('viewBox', '0 0 ' + g.width + ' ' + g.height);
    svg.innerHTML = out;
  }
  // วาดใหม่เมื่อขนาดกริดเปลี่ยน — ครอบคลุม resize, ฟอนต์โหลดเสร็จ, และตอนเมนูนี้ถูกเปิด (จากซ่อน = กว้าง 0)
  if (window.ResizeObserver) new ResizeObserver(function(){ drawLinks(); }).observe($('cells-grid'));
  else window.addEventListener('resize', drawLinks);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawLinks);

  // ---------- รายละเอียด ----------
  function renderDetail(){
    var c = CELLS[current];
    if (!c) return showList();
    var p = load(c), d = demand(), days = cycleDays(c), eq = (c.equipment || []).filter(function(e){ return e && e.name; });
    $('cells-d-title').innerHTML = '<i class="cl-dot is-lg" style="background:' + color(current) + '"></i>Cell ' + esc(c.id) + ' · ' + esc(c.name);
    $('cells-d-tiles').innerHTML =
      tile('กำลังผลิต', has(c.capacity_week) ? fmt(c.capacity_week) : '—', has(c.capacity_week) ? 'ขวด / สัปดาห์' : 'ยังไม่มีข้อมูล') +
      tile('ภาระงานเทียบเป้าหมาย', p != null ? Math.round(p) + '%' : '—', p != null ? 'เป้าหมายส่งมอบ ' + fmt(d) + ' ขวด/สัปดาห์ · ' + (p > 100 ? 'เกินกำลัง ' + fmt(d - c.capacity_week) + ' ขวด' : 'เหลือกำลัง ' + fmt(c.capacity_week - d) + ' ขวด') : (d == null ? 'ยังไม่ได้ตั้งเป้าหมายส่งมอบ' : 'ยังไม่มีข้อมูลกำลังผลิต')) +
      tile('ระยะเวลาต่อรอบ', days != null ? fmt(days) + ' วัน' : '—', days != null ? 'รวมตามแผนของขั้นตอนใน Cell' : 'ไม่มีระยะเวลาตามแผน') +
      tile('คน / ทีม', (c.members || []).length ? people(c) + ' คน' : '—', c.team ? esc(c.team) : 'ยังไม่มีข้อมูล');

    $('cells-d-step-count').textContent = c.steps.length + ' ขั้น';
    $('cells-d-steps').innerHTML = c.steps.length ? c.steps.map(function(k){
      var s = stepInfo(k);
      return '<tr' + (s.inChart ? '' : ' class="is-none"') + '><td><b>' + esc(k) + '</b></td><td>' + (s.title ? esc(s.title) : 'ไม่พบขั้นนี้ในผังกระบวนการ') + '</td>' +
        '<td class="num">' + (s.days != null ? fmt(s.days) : '—') + '</td><td>' + (s.lanes.length ? esc(s.lanes.join(' · ')) : '—') + '</td></tr>';
    }).join('') : emptyRow(4, 'ยังไม่ได้เลือกขั้นตอน');

    $('cells-d-eq-count').textContent = eq.length + ' รายการ';
    $('cells-d-equip').innerHTML = eq.length ? eq.map(function(e){
      return '<tr><td>' + esc(e.name) + '</td><td>' + esc(e.kind || '—') + '</td><td class="num">' + (has(e.qty) ? fmt(e.qty) : '—') + '</td><td class="cl-muted">' + (e.note ? esc(e.note) : '—') + '</td></tr>';
    }).join('') : emptyRow(4, 'ยังไม่มีข้อมูล');

    var mem = (c.members || []).filter(function(m){ return m && m.role; });
    $('cells-d-team-name').textContent = c.team || 'ยังไม่ได้ระบุชื่อทีม';
    $('cells-d-people').textContent = people(c) + ' คน';
    $('cells-d-team').innerHTML = mem.length ? mem.map(function(m){
      return '<tr><td>' + esc(m.role) + '</td><td class="num">' + (has(m.count) ? fmt(m.count) : '—') + '</td><td>' + (m.shift ? esc(m.shift) : '—') + '</td></tr>';
    }).join('') : emptyRow(3, 'ยังไม่มีข้อมูล');

    var prev = CELLS[current - 1], next = CELLS[current + 1], lp = loopTarget(c);
    $('cells-d-flow').innerHTML =
      (prev ? '<span class="cl-chip">Cell ' + esc(prev.id) + ' · ' + esc(prev.name) + '</span>' : '<span class="cl-muted">เริ่มต้นสาย</span>') + ARROW +
      '<span class="cl-chip is-me">Cell ' + esc(c.id) + '</span>' + ARROW +
      (next ? '<span class="cl-chip">Cell ' + esc(next.id) + ' · ' + esc(next.name) + '</span>' : '<span class="cl-muted">ส่งมอบ</span>') +
      (lp ? '<span class="cl-loop cl-loop-row">↺ ขั้น 10A วนกลับขั้น 6 ใน Cell ' + esc(lp.id) + ' (Cycle C1–C3)</span>' : '');

    $('cells-d-change').textContent = has(c.changeover_min) ? 'เวลาปรับเปลี่ยนเมื่อสลับประเภท ' + fmt(c.changeover_min) + ' นาที' : 'เวลาปรับเปลี่ยนเมื่อสลับประเภท: ยังไม่มีข้อมูล';
    $('cells-d-flex').innerHTML = FLEX_KEYS.map(function(k){
      var y = (c.flex || []).indexOf(k[0]) > -1;
      return '<div class="cl-flexitem"><span>' + k[1] + '</span>' + (y ? '<span class="cl-yes">✓</span>' : '<span class="cl-no">—</span>') + '</div>';
    }).join('') + (c.note ? '<p class="cl-note-line">หมายเหตุ: ' + esc(c.note) + '</p>' : '');
  }
  function emptyRow(cols, text){ return '<tr class="is-none"><td colspan="' + cols + '">' + text + '</td></tr>'; }

  // ปุ่ม "บันทึก ▾" แบบเดียวกับหน้าผังองค์กร (.proc-save-split) — ▾ = สำรองข้อมูล / คืนค่า (ไฟล์ JSON ของ Cell)
  $$('button.cl-save').forEach(function(b){
    var split = document.createElement('div');
    split.className = 'proc-save-split org-save-split cl-save';
    split.hidden = true;
    split.innerHTML =
      '<button type="button" class="btn btn-primary proc-save-main" data-cl-save>' + (ICONS.save || '') + '<span>บันทึก</span></button>' +
      '<button type="button" class="btn btn-primary proc-save-caret" data-cl-caret aria-haspopup="true" aria-expanded="false" aria-label="ตัวเลือกการบันทึกเพิ่มเติม">' + (ICONS.caret || '▾') + '</button>' +
      '<div class="proc-save-menu" role="menu" hidden>' +
        '<button type="button" role="menuitem" data-cl-backup>สำรองข้อมูล (ดาวน์โหลดไฟล์)</button>' +
        '<button type="button" role="menuitem" data-cl-restore>คืนค่าจากไฟล์สำรอง</button>' +
      '</div>';
    b.parentNode.replaceChild(split, b);
  });
  var restoreInput = document.createElement('input');
  restoreInput.type = 'file'; restoreInput.accept = '.json,application/json'; restoreInput.hidden = true;
  view.appendChild(restoreInput);
  function closeSaveMenus(except){
    $$('.cl-save .proc-save-menu').forEach(function(m){
      if (m === except) return;
      m.hidden = true;
      var c = m.parentNode.querySelector('[data-cl-caret]'); if (c) c.setAttribute('aria-expanded', 'false');
    });
  }
  function backup(){
    var data = { type: 'psl-cells-backup', version: 1, bu: BU, savedAt: new Date().toISOString(),
      weekly_target: PUBLISHED_TARGET, cells: JSON.parse(PUBLISHED || '[]').map(function(c, i){ return payloadRow(c, i); }) };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = BU + '_cells_backup_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  restoreInput.addEventListener('change', function(){
    var f = restoreInput.files && restoreInput.files[0];
    restoreInput.value = '';
    if (!f || !canEdit()) return;
    f.text().then(function(txt){
      var d;
      try { d = JSON.parse(txt); } catch (e) { d = null; }
      if (!d || d.type !== 'psl-cells-backup' || !Array.isArray(d.cells)) { alert('ไฟล์นี้ไม่ใช่ไฟล์สำรองข้อมูลกลุ่มการผลิต'); return; }
      var when = d.savedAt ? new Date(d.savedAt).toLocaleString('th-TH') : '-';
      var msg = 'คืนค่าข้อมูลกลุ่มการผลิตจากไฟล์สำรอง (' + when + ', ' + d.cells.length + ' Cell)?\nข้อมูลบนเว็บตอนนี้จะถูกเขียนทับทั้งหมด';
      if (d.bu && d.bu !== BU) msg += '\n\n⚠ ไฟล์นี้เป็นของ ' + d.bu + ' ไม่ใช่ ' + BU;
      if (!confirm(msg)) return;
      var SM = window.pslSaveModal;
      if (SM) SM.saving();
      var target = has(d.weekly_target) ? Number(d.weekly_target) : null;
      Promise.resolve(window.sb.rpc('publish_process_cells', { p_bu: BU, p_cells: d.cells, p_target: target })).then(function(res){
        if (res && res.error) throw res.error;
        if (SM) SM.success();
        dirty = false; current = null;
        $('cells-detail').hidden = true; $('cells-list').hidden = false;
        load_();
      }).catch(function(err){
        if (SM) SM.error(err && err.message ? err.message : String(err)); else alert('คืนค่าไม่สำเร็จ: ' + (err && err.message));
      });
    });
  });

  function syncTools(){
    var ed = canEditBU();
    if (!ed && mode === 'edit') mode = 'general';
    $$('.cl-toolbar').forEach(function(t){ t.hidden = !ed; });
    $$('.cl-mode').forEach(function(t){
      $$('button', t).forEach(function(b){ b.classList.toggle('is-active', b.getAttribute('data-mode') === mode); });
    });
    $$('.cl-save').forEach(function(b){ b.hidden = !canEdit(); });
    if (!canEdit()) closeSaveMenus();
    $('cells-d-edit').hidden = !canEdit();
  }
  function rerender(){ syncTools(); if (current === null) renderList(); else renderDetail(); }
  function showList(){ current = null; $('cells-detail').hidden = true; $('cells-list').hidden = false; rerender(); }
  function showDetail(i){ current = i; $('cells-list').hidden = true; $('cells-detail').hidden = false; rerender(); window.scrollTo(0, 0); }

  // ---------- โหลด / บันทึก ----------
  function normRow(r){
    return { id: r.id, name: r.name || '', steps: (r.steps || []).slice().sort(function(a, b){ return keyNum(a) - keyNum(b); }),
      equipment: r.equipment || [], team: r.team || '', members: r.members || [],
      capacity_week: has(r.capacity_week) ? Number(r.capacity_week) : null, flex: r.flex || [],
      changeover_min: has(r.changeover_min) ? Number(r.changeover_min) : null, note: r.note || '' };
  }
  function showUpdated(ts){
    var el = $('cells-updated');
    var d = ts ? new Date(ts) : null;
    if (!el || !d || isNaN(d)) return;
    function p2(n){ return (n < 10 ? '0' : '') + n; }
    el.querySelector('span').textContent = 'อัพเดตล่าสุด ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();
    el.hidden = false;
  }
  function load_(){
    if (!window.pslLoadChartData || !window.sb){ loadError = true; renderList(); return; }
    window.pslLoadChartData(function(c){
      return [c.from('process_cells').select('*').eq('bu', BU).order('seq'), c.from('process_cell_meta').select('*').eq('bu', BU)];
    }, function(res){
      if (!res){ loadError = true; renderList(); return; }
      CELLS = (res[0].data || []).map(normRow);
      var meta = (res[1].data || [])[0];
      TARGET = meta && has(meta.weekly_target) ? Number(meta.weekly_target) : null;
      $('cells-demand').value = TARGET == null ? '' : TARGET;
      if (meta) showUpdated(meta.updated_at);
      PUBLISHED = JSON.stringify(CELLS); PUBLISHED_TARGET = TARGET;
      loaded = true; dirty = false;
      rerender();
    });
  }
  function payloadRow(c, i){
    return { id: c.id, seq: i, name: c.name, steps: c.steps, equipment: c.equipment, team: c.team || null,
      members: c.members, capacity_week: c.capacity_week, flex: c.flex, changeover_min: c.changeover_min, note: c.note || null };
  }
  function payload(){ return CELLS.map(payloadRow); }
  function save(){
    if (!canEdit()) return;
    var SM = window.pslSaveModal;
    if (SM) SM.saving();
    var d = demand();
    Promise.resolve(window.sb.rpc('publish_process_cells', { p_bu: BU, p_cells: payload(), p_target: d })).then(function(res){
      if (res && res.error) throw res.error;
      dirty = false; TARGET = d; PUBLISHED = JSON.stringify(CELLS); PUBLISHED_TARGET = d;
      showUpdated(res && res.data ? res.data : new Date());
      if (SM) SM.success();
      rerender();
    }).catch(function(err){
      if (SM) SM.error(err && err.message ? err.message : String(err)); else alert('บันทึกไม่สำเร็จ: ' + (err && err.message));
    });
  }

  // ---------- ฟอร์ม ----------
  function nextId(){
    var used = CELLS.map(function(c){ return c.id; });
    for (var i = 0; i < 26; i++){ var ch = String.fromCharCode(65 + i); if (used.indexOf(ch) === -1) return ch; }
    return 'X' + Date.now().toString(36);
  }
  function takenBy(k){ for (var i = 0; i < CELLS.length; i++){ if (i !== editing && CELLS[i].steps.indexOf(k) > -1) return CELLS[i]; } return null; }
  function equipRow(e){
    e = e || {};
    return '<div class="cl-row"><input type="text" class="eq-n" value="' + esc(e.name) + '" placeholder="ชื่ออุปกรณ์ / พื้นที่" aria-label="ชื่ออุปกรณ์">' +
      '<select class="eq-t" aria-label="ประเภท">' + EQ_KINDS.map(function(t){ return '<option' + (t === e.kind ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
      '<input type="number" class="eq-q" min="0" value="' + (has(e.qty) ? e.qty : '') + '" placeholder="จำนวน" aria-label="จำนวน">' +
      '<input type="text" class="eq-note" value="' + esc(e.note) + '" placeholder="หมายเหตุ" aria-label="หมายเหตุ">' +
      '<button type="button" class="cl-iconbtn" data-cl-remove aria-label="ลบแถว">&times;</button></div>';
  }
  function memberRow(m){
    m = m || {};
    return '<div class="cl-row cl-row-3"><input type="text" class="mb-r" value="' + esc(m.role) + '" placeholder="ตำแหน่ง" aria-label="ตำแหน่ง">' +
      '<input type="number" class="mb-c" min="0" value="' + (has(m.count) ? m.count : '') + '" placeholder="จำนวนคน" aria-label="จำนวนคน">' +
      '<input type="text" class="mb-s" value="' + esc(m.shift) + '" placeholder="กะ เช่น เช้า" aria-label="กะ">' +
      '<button type="button" class="cl-iconbtn" data-cl-remove aria-label="ลบแถว">&times;</button></div>';
  }
  function openModal(i){
    if (!canEdit()) return;
    editing = i;
    var c = i >= 0 ? CELLS[i] : { id: '', name: '', steps: [], equipment: [], team: '', members: [], capacity_week: null, flex: [], changeover_min: null, note: '' };
    $('cells-modal-title').textContent = i >= 0 ? 'แก้ไข Cell ' + c.id : 'เพิ่ม Cell';
    $('cf-name').value = c.name;
    var count = CELLS.length + (i >= 0 ? 0 : 1), cur = i >= 0 ? i : CELLS.length, opts = '';
    for (var k = 0; k < count; k++) opts += '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>ลำดับที่ ' + (k + 1) + '</option>';
    $('cf-order').innerHTML = opts;
    $('cf-steps').innerHTML = allStepKeys().map(function(key){
      var t = takenBy(key), s = stepInfo(key);
      return '<label class="' + (t ? 'is-taken' : '') + '" title="' + (t ? 'อยู่ใน Cell ' + esc(t.id) + ' แล้ว' : '') + '"><input type="checkbox" value="' + esc(key) + '"' + (c.steps.indexOf(key) > -1 ? ' checked' : '') + (t ? ' disabled' : '') + '><span>ขั้น ' + esc(key) + (s.title ? ' · ' + esc(s.title) : '') + '</span></label>';
    }).join('') || '<span class="cl-muted">ยังโหลดขั้นตอนจากผังกระบวนการไม่เสร็จ</span>';
    $('cf-equip').innerHTML = (c.equipment.length ? c.equipment : [null]).map(equipRow).join('');
    $('cf-team').value = c.team;
    $('cf-members').innerHTML = (c.members.length ? c.members : [null]).map(memberRow).join('');
    $('cf-cap').value = has(c.capacity_week) ? c.capacity_week : '';
    $('cf-change').value = has(c.changeover_min) ? c.changeover_min : '';
    $('cf-flex').innerHTML = FLEX_KEYS.map(function(k){ return '<label><input type="checkbox" value="' + k[0] + '"' + (c.flex.indexOf(k[0]) > -1 ? ' checked' : '') + '><span>' + k[1] + '</span></label>'; }).join('');
    $('cf-note').value = c.note;
    $('cf-delete').hidden = i < 0;
    $('cells-modal').hidden = false;
    $('cf-name').focus();
  }
  function closeModal(){ $('cells-modal').hidden = true; editing = null; }
  function num(v){ return v === '' || v == null ? null : (isNaN(Number(v)) ? null : Number(v)); }
  function commitModal(){
    var name = $('cf-name').value.trim();
    if (!name){ $('cf-name').focus(); return; }
    var old = editing >= 0 ? CELLS[editing] : null;
    var c = {
      id: old ? old.id : nextId(), name: name,
      steps: $$('#cf-steps input:checked').map(function(x){ return x.value; }).sort(function(a, b){ return keyNum(a) - keyNum(b); }),
      equipment: $$('#cf-equip .cl-row').map(function(r){
        var n = r.querySelector('.eq-n').value.trim();
        return n ? { name: n, kind: r.querySelector('.eq-t').value, qty: num(r.querySelector('.eq-q').value), note: r.querySelector('.eq-note').value.trim() } : null;
      }).filter(Boolean),
      team: $('cf-team').value.trim(),
      members: $$('#cf-members .cl-row').map(function(r){
        var n = r.querySelector('.mb-r').value.trim();
        return n ? { role: n, count: num(r.querySelector('.mb-c').value), shift: r.querySelector('.mb-s').value.trim() } : null;
      }).filter(Boolean),
      capacity_week: num($('cf-cap').value), changeover_min: num($('cf-change').value),
      flex: $$('#cf-flex input:checked').map(function(x){ return x.value; }),
      note: $('cf-note').value.trim()
    };
    var wasCurrent = current !== null;
    if (old) CELLS.splice(editing, 1);
    var to = Math.min(Number($('cf-order').value) || 0, CELLS.length);
    CELLS.splice(to, 0, c);
    closeModal();
    markDirty();
    if (wasCurrent) current = to;
    rerender();
  }

  // ---------- events ----------
  view.addEventListener('click', function(e){
    var t = e.target;
    var m = t.closest('.cl-mode button[data-mode]');
    if (m){ mode = m.getAttribute('data-mode') === 'edit' && canEditBU() ? 'edit' : 'general'; rerender(); return; }
    var caret = t.closest('[data-cl-caret]');
    if (caret){
      var menu = caret.parentNode.querySelector('.proc-save-menu');
      closeSaveMenus(menu);
      menu.hidden = !menu.hidden;
      caret.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
      return;
    }
    if (t.closest('[data-cl-backup]')){ closeSaveMenus(); return backup(); }
    if (t.closest('[data-cl-restore]')){ closeSaveMenus(); if (canEdit()) restoreInput.click(); return; }
    if (t.closest('[data-cl-save]')){ closeSaveMenus(); return save(); }
    var ed = t.closest('[data-cl-edit]');
    if (ed) return openModal(Number(ed.getAttribute('data-cl-edit')));
    var del = t.closest('[data-cl-del]');
    if (del){
      var di = Number(del.getAttribute('data-cl-del')), dc = CELLS[di];
      if (dc && canEdit() && confirm('ลบ Cell ' + dc.id + ' · ' + dc.name + '?\n(มีผลบนเว็บเมื่อกด "บันทึก")')){ CELLS.splice(di, 1); markDirty(); rerender(); }
      return;
    }
    if (t.closest('#cells-add')) return openModal(-1);
    if (t.closest('#cells-d-edit')) return openModal(current);
    if (t.closest('#cells-back')) return showList();
    var card = t.closest('[data-cell]');
    if (card) return showDetail(Number(card.getAttribute('data-cell')));
    if (t.closest('[data-cl-close]') || t === $('cells-modal')) return closeModal();
    var rm = t.closest('[data-cl-remove]');
    if (rm){ rm.parentNode.remove(); return; }
    if (t.closest('#cf-equip-add')) return $('cf-equip').insertAdjacentHTML('beforeend', equipRow());
    if (t.closest('#cf-member-add')) return $('cf-members').insertAdjacentHTML('beforeend', memberRow());
    if (t.closest('#cf-ok')) return commitModal();
    if (t.closest('#cf-delete') && editing >= 0){
      CELLS.splice(editing, 1); closeModal(); markDirty(); showList();
    }
  });
  $('cells-demand').addEventListener('input', function(){
    if (canEdit()) markDirty();
    rerender();
  });
  view.addEventListener('keydown', function(e){
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('cl-card')){
      e.preventDefault(); showDetail(Number(e.target.getAttribute('data-cell')));
    }
  });
  document.addEventListener('click', function(e){ if (!e.target.closest('.cl-save')) closeSaveMenus(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !$('cells-modal').hidden) closeModal(); });
  // เมนูซ้าย "กลุ่มการผลิต" = กลับหน้าภาพรวมเสมอ
  var navBtn = document.querySelector('.app-nav-item[data-view="cells"]');
  if (navBtn) navBtn.addEventListener('click', function(){ if (current !== null) showList(); });

  window.pslCells = {
    sync: rerender,          // flow-engine.js pslSyncEditToolbar() — สิทธิ์เปลี่ยน
    refreshSteps: function(){ if (loaded) rerender(); }, // flow-engine.js render() — ผังกระบวนการโหลด/แก้แล้ว
    isDirty: function(){ return dirty; }
  };
  load_();
})();
