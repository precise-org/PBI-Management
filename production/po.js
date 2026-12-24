/* Production — ใบสั่งซื้อ (PO) ของ Supplier (migration 0056)
   แท็บ "ใบสั่งซื้อ (PO) Supplier" ในหน้า "ใบแจ้งของเข้า" (#incoming) — PO ไม่มีกำหนดส่ง รับทีละรอบจนครบจำนวนที่สั่ง
   ผู้ออก/แก้/ปิด PO = สิทธิ์ prod_po (me.canPo); ทุกคนที่เข้าหน้า Production ดูได้ + กด "รับของ" ได้
   รับของที่มี PO เปิดอยู่ ต้องอ้างอิง PO (ตรวจทั้งฝั่งหน้าเว็บและฐานข้อมูล) — รับเกินจำนวนที่สั่งไม่ได้ */
(function(){
  'use strict';
  var P = window.pslProd, UI = window.pslProdUI;
  if (!P || !UI) return;
  var esc = P.esc, n = P.n, dmy = P.dmy, opt = P.opt, BU = P.BU;
  var f = {q: '', st: 'open'};

  function D(){ return P.data(); }
  function trim(s){ return String(s == null ? '' : s).trim(); }
  function lower(s){ return trim(s).toLowerCase(); }
  // รับแล้วของ (PO, สายพันธุ์) = Σ(มาส่ง − ไม่ผ่าน) ของการรับที่อ้างอิง PO นี้
  function received(poId, variety){
    return (D().intakes || []).reduce(function(s, i){ return i.po_id === poId && trim(i.variety) === trim(variety) ? s + (+i.sent_qty || 0) - (+i.rejected || 0) : s; }, 0);
  }
  function build(){
    var d = D(); if (!d || !d.pos) return [];
    return d.pos.map(function(po){
      var lines = (d.poLines || []).filter(function(l){ return l.po_id === po.id; }).map(function(l){
        var rec = received(po.id, l.variety);
        return {v: l.variety, qty: +l.qty, cost: l.unit_cost, rec: rec, left: Math.max(0, +l.qty - rec)};
      });
      var ord = lines.reduce(function(s, l){ return s + l.qty; }, 0), rec = lines.reduce(function(s, l){ return s + Math.min(l.rec, l.qty); }, 0);
      return {po: po, lines: lines, ord: ord, rec: rec, left: lines.reduce(function(s, l){ return s + l.left; }, 0)};
    }).sort(function(a, b){ return a.po.issued_on < b.po.issued_on ? 1 : a.po.issued_on > b.po.issued_on ? -1 : b.po.id - a.po.id; });
  }
  function vname(code){ var V = P.vars(), v = V[code]; return v ? (v.th_name || v.sci_name || code) : code; }
  function stOf(x){ return x.po.status === 'closed' ? 'closed' : x.po.status === 'done' ? 'done' : x.rec > 0 ? 'part' : 'open'; }
  function pill(x){
    var s = stOf(x);
    return s === 'closed' ? '<span class="rr-pill is-fail">ปิดก่อนครบ</span>' : s === 'done' ? '<span class="rr-pill is-ok">รับครบ</span>' : s === 'part' ? '<span class="rr-pill is-wip">รับบางส่วน</span>' : '<span class="rr-pill">เปิด · ยังไม่รับ</span>';
  }
  // ใช้กับการ์ด "ค้างรับทั้งหมด" และตัวเลือกอ้างอิง PO ตอนรับ
  function left(){
    var open = build().filter(function(x){ return x.po.status === 'open'; });
    return {po: open.length, qty: open.reduce(function(s, x){ return s + x.left; }, 0)};
  }
  function openFor(supplier, code){
    if (!trim(supplier) || !trim(code)) return [];
    var out = [];
    build().forEach(function(x){
      if (x.po.status !== 'open' || lower(x.po.supplier) !== lower(supplier)) return;
      var l = x.lines.filter(function(l){ return trim(l.v) === trim(code); })[0];
      if (l && l.left > 0) out.push({id: x.po.id, po_no: x.po.po_no, left: l.left});
    });
    return out;
  }

  function render(host){
    var me = P.me(), all = build();
    var q = lower(f.q);
    var rows = all.filter(function(x){
      var s = stOf(x);
      if (f.st === 'open' && !(s === 'open' || s === 'part')) return false;
      if (f.st !== 'open' && f.st !== 'all' && s !== f.st) return false;
      if (q && (x.po.po_no + ' ' + x.po.supplier + ' ' + x.lines.map(function(l){ return l.v + ' ' + vname(l.v); }).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var cnt = function(s){ return all.filter(function(x){ return stOf(x) === s; }).length; };
    var openLeft = all.filter(function(x){ return x.po.status === 'open'; });
    var tiles = P.tile('PO ที่ยังรับอยู่', n(openLeft.length) + ' ใบ', 'ค้างรับรวม ' + n(openLeft.reduce(function(s, x){ return s + x.left; }, 0)) + ' ต้น', openLeft.length ? 'is-pending' : 'is-plain') +
      P.tile('รับบางส่วน', n(cnt('part')) + ' ใบ', 'ยังไม่ครบจำนวนที่สั่ง', 'is-plain') +
      P.tile('รับครบ', n(cnt('done')) + ' ใบ', 'ปิดอัตโนมัติเมื่อรับครบทุกสายพันธุ์', 'is-plain') +
      P.tile('ปิดก่อนครบ', n(cnt('closed')) + ' ใบ', 'ปิดด้วยมือ (ระบุเหตุผล)', cnt('closed') ? 'is-fail' : 'is-plain');
    host.innerHTML = '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' + tiles + '</div>' +
      '<section class="rr-panel rr-panel-gap"><div class="rr-panel-head"><div><h2 class="rr-panel-title">ใบสั่งซื้อ (PO) Supplier</h2>' +
      '<p class="rr-panel-sub">PO ไม่มีกำหนดส่ง — Supplier ส่งตามรอบ ผู้รับกด "รับของ" ทีละรอบจนครบจำนวนที่สั่ง · ถ้ามี PO เปิดอยู่ ตอนรับต้องอ้างอิง PO นั้น และรับเกินจำนวนที่สั่งไม่ได้</p></div>' +
      '<div class="pd-head-actions"><span class="rr-panel-chip">' + n(all.length) + ' ใบ</span>' +
      (me && me.canPo ? '<button type="button" class="btn btn-primary lab-head-btn" data-po-new>' + UI.ICON_PLUS + '<span>ออก PO</span></button>' : '') + '</div></div>' +
      '<div class="rr-panel-filters"><label class="lab-search"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 10.5L14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' +
      '<input type="search" id="po-q" placeholder="ค้นหาเลขที่ PO / Supplier / สายพันธุ์" value="' + esc(f.q) + '"></label>' +
      '<select class="dept-focus-select psl-select" id="po-st" aria-label="เลือกสถานะ">' +
      [['open', 'สถานะ: ยังรับอยู่'], ['all', 'สถานะ: ทั้งหมด'], ['done', 'สถานะ: รับครบ'], ['closed', 'สถานะ: ปิดก่อนครบ']].map(function(o){ return opt(o[0], o[1], o[0] === f.st); }).join('') + '</select></div>' +
      '<div class="rr-panel-body"><table class="rr-data-table lab-table pd-table"><thead><tr><th>เลขที่ PO</th><th>Supplier</th><th>สายพันธุ์ (สั่ง / รับแล้ว)</th><th>วันที่ออก</th><th class="num">สั่ง (ต้น)</th><th class="num">รับแล้ว</th><th class="num">ค้างรับ</th><th>สถานะ</th><th>ออกโดย</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function(x){
        var p = x.po, canRecv = p.status === 'open';
        return '<tr data-po="' + p.id + '"><td><b>' + esc(p.po_no) + '</b></td><td>' + esc(p.supplier) + '</td>' +
          '<td>' + x.lines.map(function(l){ return esc(vname(l.v)) + ' <span class="pd-sub" style="display:inline">' + n(l.qty) + ' / ' + n(l.rec) + '</span>'; }).join('<br>') + '</td>' +
          '<td>' + dmy(p.issued_on) + '</td><td class="num"><b>' + n(x.ord) + '</b></td><td class="num">' + n(x.rec) + '</td><td class="num">' + (p.status === 'open' && x.left ? '<b>' + n(x.left) + '</b>' : '—') + '</td>' +
          '<td>' + pill(x) + (p.status === 'closed' && p.closed_reason ? '<span class="pd-sub">' + esc(p.closed_reason) + '</span>' : '') + '</td><td>' + esc(p.issued_by || '—') + '</td>' +
          '<td class="pd-act">' + (canRecv ? '<button type="button" class="adm-link" data-po-recv>รับของ</button><br>' : '') + '<button type="button" class="adm-link" data-po-view>ดู</button>' +
          (me && me.canPo ? (p.status !== 'closed' ? '<br><button type="button" class="adm-link" data-po-edit>แก้ไข</button>' : '') +
            (p.status === 'open' ? '<br><button type="button" class="adm-link is-danger" data-po-close>ปิด PO</button>' : '') +
            (p.status === 'closed' ? '<br><button type="button" class="adm-link" data-po-reopen>เปิดใหม่</button>' : '') : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="10"><div class="adm-empty">' + (all.length ? 'ไม่พบ PO ที่ตรงกับตัวกรอง' : 'ยังไม่มี PO — ผู้มีสิทธิ์ "ออกใบสั่งซื้อ (PO)" กด "ออก PO" ได้ที่นี่') + '</div></td></tr>') +
      '</tbody></table></div><div class="rr-panel-foot"><span>แสดง ' + n(rows.length) + ' รายการ</span></div></section>';
    var qi = host.querySelector('#po-q');
    qi.oninput = function(){ f.q = qi.value; var pos = qi.selectionStart; render(host); var e = host.querySelector('#po-q'); e.focus(); e.setSelectionRange(pos, pos); };
    host.querySelector('#po-st').onchange = function(){ f.st = this.value; render(host); };
    var nb = host.querySelector('[data-po-new]'); if (nb) nb.onclick = function(){ openForm(null); };
    host.onclick = function(ev){
      var b = ev.target.closest('button'); if (!b) return;
      var tr = b.closest('tr[data-po]'); if (!tr) return;
      var x = all.filter(function(y){ return String(y.po.id) === tr.getAttribute('data-po'); })[0]; if (!x) return;
      if (b.hasAttribute('data-po-view')) openView(x);
      else if (b.hasAttribute('data-po-recv')) UI.openSupIntake(x.po.supplier, 'sup', x.po.id);
      else if (b.hasAttribute('data-po-edit')) openForm(x);
      else if (b.hasAttribute('data-po-close')) openClose(x);
      else if (b.hasAttribute('data-po-reopen')) reopen(x);
    };
  }

  // ---------- ออก/แก้ PO ----------
  function varOptions(cur){
    var V = P.vars(), keys = Object.keys(V);
    if (cur && keys.indexOf(cur) < 0) keys.push(cur);
    return '<option value="">— เลือกสายพันธุ์ —</option>' + keys.map(function(k){ return opt(k, vname(k), k === cur); }).join('');
  }
  function lineRow(l){
    l = l || {};
    return '<div class="lab-med-row pd-po-line"><select class="dept-focus-select psl-select" data-l-var aria-label="สายพันธุ์">' + varOptions(l.v) + '</select>' +
      '<input type="number" data-l-qty inputmode="numeric" min="1" step="1" placeholder="จำนวนสั่ง (ต้น)" value="' + (l.qty || '') + '" aria-label="จำนวนสั่ง">' +
      '<input type="number" data-l-cost inputmode="decimal" min="0" step="0.01" placeholder="ราคา/ต้น (ไม่บังคับ)" value="' + (l.cost == null ? '' : l.cost) + '" aria-label="ราคาต่อต้น">' +
      '<button type="button" class="adm-link is-danger" data-l-del aria-label="ลบรายการ">✕</button></div>';
  }
  function openForm(x){
    var m = UI.modal('po-form-modal', x ? 'แก้ไข PO ' + x.po.po_no : 'ออกใบสั่งซื้อ (PO)', true), edit = !!x, hasRec = edit && x.rec > 0;
    var sups = []; (D().intakes || []).forEach(function(i){ if (i.supplier && i.supplier !== 'R&D' && sups.indexOf(i.supplier) < 0) sups.push(i.supplier); });
    (D().pos || []).forEach(function(p){ if (sups.indexOf(p.supplier) < 0) sups.push(p.supplier); });
    UI.show(m, UI.field('เลขที่ PO', UI.txt('po-no', 'ตามใบสั่งซื้อ เช่น PO-2612-001', edit ? x.po.po_no : ''), {req: true, hint: hasRec ? 'มีการรับของแล้ว — แก้เลขที่ไม่ได้' : 'ไม่ซ้ำกันภายใน BU'}) +
      UI.field('Supplier', UI.txt('po-sup', 'ชื่อ Supplier', edit ? x.po.supplier : '', sups), {req: true, hint: hasRec ? 'มีการรับของแล้ว — แก้ไม่ได้' : ''}) +
      UI.field('วันที่ออก PO', '<input type="date" id="po-on" required data-val="' + esc(edit ? x.po.issued_on : P.today()) + '">', {date: true}) +
      UI.field('หมายเหตุ', UI.txt('po-note', '', edit ? x.po.note || '' : ''), {span: true}) +
      '<div class="lab-span"><b>รายการสายพันธุ์ที่สั่ง</b> <i class="lab-req">*</i><span class="hint" style="display:block">ไม่มีกำหนดส่ง — รับทีละรอบจนครบจำนวน · ลดจำนวนต่ำกว่าที่รับแล้วไม่ได้</span><div id="po-lines" class="lab-med-rows"></div>' +
      '<button type="button" class="btn" id="po-add-line">+ เพิ่มสายพันธุ์</button></div>', edit ? 'บันทึกการแก้ไข' : 'ออก PO', function(fail){
      var lines = [], seen = {}, err = '';
      [].forEach.call(m.querySelectorAll('.pd-po-line'), function(r){
        var v = r.querySelector('[data-l-var]').value, q = r.querySelector('[data-l-qty]').value.trim(), c = r.querySelector('[data-l-cost]').value.trim();
        if (!v && !q && !c) return;
        if (!v) err = err || 'กรุณาเลือกสายพันธุ์ให้ครบทุกรายการ';
        else if (seen[v]) err = err || 'สายพันธุ์ ' + vname(v) + ' ซ้ำ — รวมเป็นรายการเดียว';
        else if (!/^\d+$/.test(q) || +q < 1) err = err || 'จำนวนสั่งของ ' + vname(v) + ' ต้องเป็นจำนวนเต็มมากกว่า 0';
        else if (c !== '' && !(+c >= 0)) err = err || 'ราคาต่อต้นไม่ถูกต้อง';
        seen[v] = 1; lines.push({variety: v, qty: +q, unit_cost: c === '' ? null : +c});
      });
      err = trim($('po-no').value) === '' ? 'กรุณาระบุเลขที่ PO' : trim($('po-sup').value) === '' ? 'กรุณาระบุ Supplier' : err || (!lines.length ? 'ต้องมีรายการสายพันธุ์อย่างน้อย 1 รายการ' : '');
      if (err) { fail(err); return; }
      return UI.rpc('prod_po_save', {p_email: P.me().email, p_bu: BU, p_id: edit ? x.po.id : null, p_data: {po_no: trim($('po-no').value), supplier: trim($('po-sup').value), issued_on: $('po-on').value || null, note: trim($('po-note').value) || null, lines: lines}})
        .then(function(r){ return (edit ? 'บันทึกการแก้ไข PO ' : 'ออก PO ') + r.po_no + ' แล้ว'; });
    });
    var box = m.querySelector('#po-lines');
    (edit ? x.lines.map(function(l){ return {v: l.v, qty: l.qty, cost: l.cost}; }) : [{}]).forEach(function(l){ box.insertAdjacentHTML('beforeend', lineRow(l)); });
    if (hasRec) { m.querySelector('#po-no').readOnly = true; m.querySelector('#po-sup').readOnly = true; }
    m.querySelector('#po-add-line').onclick = function(){ box.insertAdjacentHTML('beforeend', lineRow()); };
    box.onclick = function(ev){ var b = ev.target.closest('[data-l-del]'); if (b && box.children.length > 1) b.closest('.pd-po-line').remove(); };
  }
  function openClose(x){
    var m = UI.modal('po-close-modal', 'ปิด PO ' + x.po.po_no + ' ก่อนครบ');
    UI.show(m, '<p class="lab-span pd-modal-info">ค้างรับอีก ' + n(x.left) + ' ต้น — ปิดแล้วรับของอ้างอิง PO นี้ไม่ได้ (เปิดใหม่ได้ภายหลัง)</p>' + UI.field('เหตุผลที่ปิด', UI.txt('po-reason', ''), {req: true, span: true}), 'ปิด PO', function(fail){
      var r = trim($('po-reason').value); if (!r) { fail('กรุณาระบุเหตุผลที่ปิด PO'); return; }
      return UI.rpc('prod_po_close', {p_email: P.me().email, p_bu: BU, p_id: x.po.id, p_reason: r}).then(function(){ return 'ปิด PO ' + x.po.po_no + ' แล้ว'; });
    });
  }
  function reopen(x){
    if (!confirm('เปิด PO ' + x.po.po_no + ' อีกครั้ง?')) return;
    UI.rpc('prod_po_reopen', {p_email: P.me().email, p_bu: BU, p_id: x.po.id}).then(function(){ P.toast('เปิด PO ' + x.po.po_no + ' อีกครั้งแล้ว'); return P.reload(); }).catch(function(e){ P.toast(P.errText(e), true); });
  }
  function openDelete(x){
    var m = UI.modal('po-del-modal', 'ลบ PO ' + x.po.po_no);
    UI.show(m, '<p class="lab-span pd-modal-info">ลบได้เฉพาะ PO ที่ยังไม่มีการรับของ</p>' + UI.field('เหตุผลที่ลบ', UI.txt('po-del-reason', ''), {req: true, span: true}), 'ลบ PO', function(fail){
      var r = trim($('po-del-reason').value); if (!r) { fail('กรุณาระบุเหตุผลที่ลบ'); return; }
      return UI.rpc('prod_po_delete', {p_email: P.me().email, p_bu: BU, p_id: x.po.id, p_reason: r}).then(function(){ return 'ลบ PO แล้ว'; });
    });
  }
  function $(id){ return document.getElementById(id); }

  // ---------- ดูรายละเอียด ----------
  function openView(x){
    var p = x.po, m = UI.modal('po-view-modal', 'PO ' + p.po_no, true), me = P.me();
    var recs = (D().intakes || []).filter(function(i){ return i.po_id === p.id; }).sort(function(a, b){ return a.received_on < b.received_on ? 1 : -1; });
    UI.show(m, '<p class="lab-span pd-modal-info">' + esc(p.supplier) + ' · ออกวันที่ ' + dmy(p.issued_on) + ' โดย ' + esc(p.issued_by || '—') + ' · ' + pill(x) +
      (p.note ? '<br>' + esc(p.note) : '') + (p.status === 'closed' ? '<br>ปิดเมื่อ ' + dmy(p.closed_on) + ' — ' + esc(p.closed_reason || '') : '') + '</p>' +
      '<div class="lab-span">' + UI.table('', '<th>สายพันธุ์</th><th class="num">สั่ง</th><th class="num">รับแล้ว</th><th class="num">ค้างรับ</th><th class="num">ราคา/ต้น</th>',
        x.lines.map(function(l){ return '<tr><td>' + esc(vname(l.v)) + '</td><td class="num">' + n(l.qty) + '</td><td class="num">' + n(l.rec) + '</td><td class="num">' + (l.left ? '<b>' + n(l.left) + '</b>' : '—') + '</td><td class="num">' + (l.cost == null ? '—' : n(l.cost)) + '</td></tr>'; }), '', 5) + '</div>' +
      '<div class="lab-span"><b>ประวัติการรับ (' + n(recs.length) + ' รอบ)</b>' + UI.table('', '<th>เลขที่รับ</th><th>วันที่</th><th>สายพันธุ์</th><th class="num">มาส่ง</th><th class="num">ไม่ผ่าน</th><th class="num">ผ่านเกณฑ์</th><th>ใบส่งของ</th><th>ผู้รับ</th>',
        recs.map(function(i){ return '<tr><td><b>' + esc(i.intake_no) + '</b></td><td>' + dmy(i.received_on) + '</td><td>' + esc(vname(i.variety)) + '</td><td class="num">' + n(i.sent_qty) + '</td><td class="num">' + n(i.rejected) + '</td><td class="num"><b>' + n(i.sent_qty - i.rejected) + '</b></td><td>' + esc(i.dn_no || '—') + '</td><td>' + esc(i.receiver || '—') + '</td></tr>'; }),
        'ยังไม่มีการรับของ', 8) + '</div>', 'ปิด', function(){ m.hidden = true; return null; });
    [].forEach.call(m.querySelectorAll('.pd-po-del'), function(e){ e.remove(); });
    if (me && me.canPo && !recs.length) {
      var del = document.createElement('button'); del.type = 'button'; del.className = 'btn pd-po-del'; del.textContent = 'ลบ PO';
      del.onclick = function(){ m.hidden = true; openDelete(x); };
      m.querySelector('.adm-modal-foot').insertBefore(del, m.querySelector('.spacer'));
    }
  }

  window.pslProdPO = {render: render, left: left, openFor: openFor};
})();
