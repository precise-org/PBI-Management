/* /production/ — เตรียมอาหารพืช (#fprep…) · เตรียมวัสดุปลูก (#sprep…) · สูตรดิน (#soil) — migration 0040 (Data Entry, ผู้ใช้สั่ง 2026-11-27)
   - เตรียมอาหารพืช: สูตรชุดเดียวกับ R&D (rnd_media รหัส M) แบบเดียวกับหน้า LAB — เช็คลิสต์สาร → จุดควบคุม pH → เติมวุ้น, หน้าเต็ม + แบบร่างในเครื่อง
     บันทึกการเตรียมอย่างเดียว (ไม่ตัดสต็อก — สต็อกสารอาหารตัดตอนหัวหน้าการผลิตอนุมัติใบเบิก) ไม่ผูก Batch
   - สูตรดิน: ตั้งได้เฉพาะสิทธิ์ prod_soil_recipe (หัวหน้าสายการผลิตนอกห้องทดลอง) — คนอื่นดูได้
   - เตรียมวัสดุปลูก: เลือกสูตรดิน + ปริมาณ → เช็คลิสต์ส่วนประกอบ (สูตร × ปริมาณ ÷ ปริมาณที่ได้ต่อสูตร) — บันทึกอย่างเดียว
   ใช้ window.pslProd (production.js) และ window.pslProdUI (nursery.js) */
(function(){
  'use strict';
  var P = window.pslProd, U = window.pslProdUI;
  if (!P || !U) return;
  var BU = P.BU, esc = P.esc, n = P.n, dmy = P.dmy, today = P.today, opt = P.opt, tile = P.tile;
  var $ = function(id){ return document.getElementById(id); };
  var host = null, cur = '';
  var SIZES = ['4 oz', '8 oz', '12 oz'];
  var KINDS = {pgr: 'สารควบคุมการเจริญเติบโต', carbon: 'น้ำตาล', gel: 'วุ้น', vitamin: 'วิตามิน/สารอินทรีย์', other: 'อื่นๆ'};
  var AGENT = {none: 'ไม่ต้องปรับ', NaOH: 'ปรับด้วย NaOH', KOH: 'ปรับด้วย KOH', HCl: 'ปรับด้วย HCl'};
  var TO_PREP = {'mg/L': ['mg', 1], 'g/L': ['g', 1], 'mL/L': ['mL', 1], '%': ['g', 10]};   // ต้องตรงกับ lab_recipe_scale (0032)
  var SOIL_UNITS = ['ลิตร', 'กก.', 'กระสอบ', 'ถุง', 'ส่วน', 'ตะกร้า'];
  function D(){ return P.data(); }
  function me(){ return P.me(); }
  function num(v){ return v == null || v === '' ? '' : String(Math.round(+v * 10000) / 10000); }
  function amt(i){ return num(i.amount) + (i.amount_max != null ? '–' + num(i.amount_max) : ''); }
  function media(){ return D().media || []; }
  function byName(nm){ return media().filter(function(m){ return m.name === nm; })[0] || null; }
  function soils(){ return (D().soilRecipes || []).slice().sort(function(a, b){ return (+(/\d+/.exec(a.code) || [0])[0]) - (+(/\d+/.exec(b.code) || [0])[0]); }); }
  function soilBy(c){ return soils().filter(function(r){ return r.code === c; })[0] || null; }
  function mprep(id){ return (D().mediaPreps || []).filter(function(r){ return r.prep_id === id; })[0] || null; }
  function sprep(id){ return (D().soilPreps || []).filter(function(r){ return r.prep_no === id; })[0] || null; }
  function sortPreps(list, key){ return list.slice().sort(function(a, b){ return a.prepared_on < b.prepared_on ? 1 : a.prepared_on > b.prepared_on ? -1 : (a[key] < b[key] ? 1 : -1); }); }
  var ICON_BACK = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13 8H3.5M7.5 4L3.5 8l4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function back(href, label){ return '<a class="adm-link lab-back" href="' + href + '">' + ICON_BACK + label + '</a>'; }
  function metaRow(items){ return '<div class="lab-lot-meta">' + items.filter(Boolean).join('') + '</div>'; }

  // ---------- แบบร่างในเครื่อง (กติกาเดียวกับหน้าเตรียมอาหารของ LAB) ----------
  function draftKey(kind, key){ var m = me(); return 'psl-prod-' + kind + '-draft:' + ((m && m.email) || '') + ':' + key; }
  function readDraft(kind, key){ try { var x = JSON.parse(localStorage.getItem(draftKey(kind, key)) || 'null'); return x && x.v === 1 ? x : null; } catch (e) { return null; } }
  function clearDraft(kind, key){ try { localStorage.removeItem(draftKey(kind, key)); } catch (e) {} }
  function hhmm(t){ var d = new Date(t); function p(x){ return (x < 10 ? '0' : '') + x; } return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  // form = ฟอร์มของหน้า, extra() = ค่าพิเศษ (เช่นขนาดขวด) — คืน {queue, flush, stop}
  function draftWriter(kind, key, form, extra, stateEl){
    var timer = null, stopped = false;
    function snap(){
      var v = {}; [].forEach.call(form.querySelectorAll('input[id], select[id], textarea[id]'), function(el){ v[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
      return {v: 1, at: Date.now(), vals: v, extra: extra ? extra() : null,
        checks: [].map.call(form.querySelectorAll('[data-chk]:checked'), function(c){ return c.getAttribute('data-chk'); })};
    }
    function write(){
      timer = null; if (stopped) return;
      try { localStorage.setItem(draftKey(kind, key), JSON.stringify(snap())); } catch (e) { stateEl.textContent = 'บันทึกแบบร่างในเครื่องไม่ได้ (พื้นที่เบราว์เซอร์เต็มหรือถูกปิด)'; return; }
      var t = new Date(); function p(x){ return (x < 10 ? '0' : '') + x; }
      stateEl.textContent = 'บันทึกแบบร่างอัตโนมัติแล้ว ' + p(t.getHours()) + ':' + p(t.getMinutes()) + ':' + p(t.getSeconds());
    }
    function queue(){ if (timer) clearTimeout(timer); timer = setTimeout(write, 300); }
    function flush(){ if (timer) { clearTimeout(timer); write(); } }
    ['input', 'change'].forEach(function(t){ form.addEventListener(t, function(ev){ if (ev.target.closest('[data-seg]')) return; queue(); }); });
    form.addEventListener('click', function(ev){ if (ev.target.closest('[data-seg] button')) setTimeout(queue, 0); });
    return {queue: queue, flush: flush, stop: function(){ stopped = true; if (timer) clearTimeout(timer); timer = null; }, pending: function(){ return !!timer; }};
  }
  var activeDraft = null;
  window.addEventListener('pagehide', function(){ if (activeDraft) activeDraft.flush(); });
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'hidden' && activeDraft) activeDraft.flush(); });
  function restoreVals(form, d, skip){
    Object.keys(d.vals || {}).forEach(function(id){
      if (skip && skip.indexOf(id) >= 0) return;
      var el = $(id); if (!el || !form.contains(el) || el.disabled || el.readOnly) return;
      if (el.type === 'checkbox') el.checked = !!d.vals[id]; else el.value = d.vals[id];
    });
  }
  function restoreChecks(form, d){ [].forEach.call(form.querySelectorAll('[data-chk]'), function(c){ c.checked = (d.checks || []).indexOf(c.getAttribute('data-chk')) >= 0; }); }
  function draftBanner(d, onReset){
    var b = $('pl-draft'); if (!b) return;
    b.hidden = !d;
    b.innerHTML = d ? '<span>กู้คืนแบบร่างที่กรอกไว้ล่าสุด ' + esc(hhmm(d.at)) + ' — กรอกต่อได้เลย</span><button type="button" class="btn" id="pl-draft-reset">เริ่มกรอกใหม่ (ลบแบบร่าง)</button>' : '';
    if (d) $('pl-draft-reset').onclick = function(){ if (confirm('ลบแบบร่างที่กรอกไว้ แล้วเริ่มกรอกใหม่?')) onReset(); };
  }
  function listDraftNote(kind, href, label){
    var d = readDraft(kind, 'new');
    return d ? '<div class="stale-banner lab-draft-banner"><span>มีแบบร่าง' + label + 'ที่ยังไม่บันทึก (กรอกล่าสุด ' + esc(hhmm(d.at)) + ')</span><a class="btn btn-primary" href="' + href + '">กรอกต่อ</a></div>' : '';
  }

  // ---------- โครงหน้าเต็ม ----------
  function formPage(o){
    return back(o.back, o.backLabel) +
      '<header class="org-page-head lab-head"><div><h1 class="org-page-title">' + o.title + '</h1><p class="lab-lot-meta">กรอกไปพร้อมกับเตรียมได้เลย — ระบบบันทึกแบบร่างในเครื่องนี้ให้อัตโนมัติ ปิดหน้าหรือกดพลาดก็กลับมาทำต่อได้ จนกว่าจะกด "' + o.save + '"</p></div></header>' +
      '<div class="stale-banner lab-draft-banner" id="pl-draft" hidden></div>' +
      '<section class="rr-panel lab-prep-page"><div class="rr-panel-body"><form class="lab-form-grid" id="pl-form" novalidate>' + o.body +
      '<div class="adm-error lab-span" id="pl-error" role="alert"></div></form></div>' +
      '<div class="lab-prep-foot"><span class="lab-draft-state" id="pl-draft-state" role="status"></span><span class="spacer"></span>' +
      '<button type="button" class="btn" id="pl-cancel">ยกเลิก</button><button type="button" class="btn btn-primary" id="pl-save">' + o.save + '</button></div></section>';
  }
  function fld(label, inner, o){
    o = o || {};
    return '<label class="adm-field' + (o.span ? ' lab-span' : '') + '"><span>' + label + (o.req ? ' <i class="lab-req">*</i>' : '') +
      (o.date ? ' <span class="adm-dirty" data-back hidden>บันทึกย้อนหลัง</span>' : '') + '</span>' + inner + (o.hint || o.hintId ? '<span class="hint"' + (o.hintId ? ' id="' + o.hintId + '"' : '') + '>' + (o.hint || '') + '</span>' : '') + '</label>';
  }
  function checkRow(key, label, amount){
    return '<label class="lab-check-item"><input type="checkbox" data-chk="' + key + '"><span>' + label + '</span>' + (amount ? '<b class="lab-check-amt">' + amount + '</b>' : '') + '</label>';
  }
  function progress(box, prog){
    var all = box.querySelectorAll('[data-chk]'), on = box.querySelectorAll('[data-chk]:checked');
    prog.textContent = all.length ? 'ติ๊กแล้ว ' + on.length + '/' + all.length : '';
    prog.className = 'lab-check-prog' + (all.length && on.length === all.length ? ' is-done' : '');
    return [on.length, all.length];
  }
  function segSet(box, v){
    [].forEach.call(box.querySelectorAll('button'), function(b){ var on = b.getAttribute('data-size') === v; b.classList.toggle('btn-primary', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    box.setAttribute('data-value', v || '');
  }
  function leaveForm(kind, key, dw, backHref){
    var has = !!readDraft(kind, key) || dw.pending();
    if (has && !confirm('ยกเลิกการบันทึกนี้และลบแบบร่างที่กรอกไว้?')) return;
    dw.stop(); clearDraft(kind, key); activeDraft = null; pageKey = null; location.hash = backHref;
  }
  var pageKey = null;

  // =============== เตรียมอาหารพืช ===============
  var fF = {q: '', m: ''};
  function renderFList(){
    var list = sortPreps(D().mediaPreps || [], 'prep_id'), ym = today().slice(0, 7);
    var mon = list.filter(function(r){ return (r.prepared_on || '').slice(0, 7) === ym; });
    var used = {}; list.forEach(function(r){ used[r.medium] = true; });
    var q = fF.q.trim().toLowerCase();
    var rows = list.filter(function(r){
      return (!fF.m || r.medium === fF.m) && (!q || [r.prep_id, r.medium, r.preparer, r.note].join(' ').toLowerCase().indexOf(q) >= 0);
    }).map(function(r){
      return '<tr><td><a class="adm-link" href="#fprep/' + encodeURIComponent(r.prep_id) + '"><b>' + esc(r.prep_id) + '</b></a></td><td>' + dmy(r.prepared_on) +
        (r.backdated ? ' <span class="adm-dirty">ย้อนหลัง</span>' : '') + '</td><td><b>' + esc(r.medium) + '</b>' + (r.base ? '<span class="pd-sub">' + esc(r.base) + '</span>' : '') + '</td>' +
        '<td class="num">' + esc(num(r.volume_l)) + '</td><td class="num">' + n(r.bottles) + ' <span class="pd-sub">' + esc(r.bottle_size) + '</span></td>' +
        '<td class="num">' + esc(num(r.ph)) + '</td><td>' + esc(r.preparer || '—') + '</td></tr>';
    });
    host.innerHTML = U.head('เตรียมอาหารพืช', 'ใช้สูตรอาหารชุดเดียวกับ R&amp;D (รหัส M) — บันทึกการเตรียมอย่างเดียว ไม่ตัดสต็อก (สต็อกสารอาหารตัดตอนอนุมัติใบเบิก)') +
      listDraftNote('fprep', '#fprep-new', 'การเตรียมอาหาร') +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('เตรียมเดือนนี้', n(mon.length) + ' ครั้ง', 'ทั้งหมด ' + n(list.length) + ' ครั้ง') +
        tile('ปริมาตรเดือนนี้', num(mon.reduce(function(s, r){ return s + (+r.volume_l || 0); }, 0)) + ' ลิตร', '') +
        tile('ขวดที่ได้เดือนนี้', n(mon.reduce(function(s, r){ return s + (+r.bottles || 0); }, 0)) + ' ขวด', '') + '</div>' +
      U.panel('รายการเตรียมอาหาร', '',
        '<div class="lab-route-filters pd-route-filters"><label class="lab-search"><input type="search" id="fl-q" placeholder="ค้นหาเลขที่ / สูตร / ผู้เตรียม" value="' + esc(fF.q) + '" aria-label="ค้นหา"></label>' +
        '<select class="dept-focus-select psl-select" id="fl-m" aria-label="สูตร">' + opt('', 'สูตร: ทั้งหมด', !fF.m) +
          Object.keys(used).sort(function(a, b){ return a.localeCompare(b, 'en', {numeric: true}); }).map(function(m){ return opt(m, 'สูตร: ' + m, m === fF.m); }).join('') + '</select></div>' +
        U.table('', '<th>เลขที่</th><th>วันที่เตรียม</th><th>สูตร</th><th class="num">ลิตร</th><th class="num">ขวดที่ได้</th><th class="num">pH</th><th>ผู้เตรียม</th>',
          rows, list.length ? 'ไม่พบรายการตามตัวกรอง' : 'ยังไม่มีการเตรียมอาหาร — กด "บันทึกการเตรียมอาหาร"', 7),
        '<a class="btn btn-primary lab-head-btn" href="#fprep-new">' + U.ICON_PLUS + 'บันทึกการเตรียมอาหาร</a>');
    $('fl-q').oninput = function(){ fF.q = this.value; var pos = this.selectionStart; renderFList(); var e = $('fl-q'); e.focus(); try { e.setSelectionRange(pos, pos); } catch (x) {} };
    $('fl-m').onchange = function(){ fF.m = this.value; renderFList(); };
  }
  function renderFDetail(id){
    var r = mprep(id);
    if (!r) { host.innerHTML = back('#fprep', 'กลับไปเตรียมอาหารพืช') + U.head('ไม่พบรายการเตรียมอาหาร', esc(id)); return; }
    var ing = r.ingredients || [];
    host.innerHTML = back('#fprep', 'กลับไปเตรียมอาหารพืช') +
      U.head('การเตรียมอาหาร ' + esc(r.prep_id), '', '<a class="btn lab-head-btn" href="#fprep-edit/' + encodeURIComponent(r.prep_id) + '">แก้ไข</a>') +
      metaRow(['<span>สูตร <b>' + esc(r.medium) + '</b></span>', '<span>เตรียมวันที่ <b>' + dmy(r.prepared_on) + '</b>' + (r.backdated ? ' <span class="adm-dirty">บันทึกย้อนหลัง</span>' : '') + '</span>',
        '<span>ผู้เตรียม <b>' + esc(r.preparer || '—') + '</b></span>', '<span>บันทึกโดย ' + esc(r.recorder || '—') + (r.updated_at ? ' · แก้ไขล่าสุด ' + dmy(r.updated_at.slice(0, 10)) : '') + '</span>',
        r.note ? '<span>หมายเหตุ ' + esc(r.note) + '</span>' : '']) +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('ขวดที่ได้', n(r.bottles) + ' ขวด', 'ขวด ' + esc(r.bottle_size) + (r.fill_ml != null ? ' · ขวดละ ' + esc(num(r.fill_ml)) + ' มล.' : '')) +
        tile('ปริมาตรที่เตรียม', esc(num(r.volume_l)) + ' ลิตร', r.checklist_ok ? 'ติ๊กเช็คลิสต์สารครบ' : '') +
        tile('pH หลังปรับ', esc(num(r.ph)), [r.ph_before != null ? 'ก่อนปรับ ' + esc(num(r.ph_before)) : '', esc(AGENT[r.ph_agent] || r.ph_agent || ''),
          r.ph_min != null && r.ph_max != null ? 'ช่วงของสูตร ' + esc(num(r.ph_min)) + '–' + esc(num(r.ph_max)) : '', r.ph_meter_ok ? 'สอบเทียบเครื่องแล้ว' : ''].filter(Boolean).join(' · ')) + '</div>' +
      U.panel('สารที่ใส่', 'ปริมาณที่ใส่จริงใน ' + esc(num(r.volume_l)) + ' ลิตร',
        U.table('', '<th>สาร</th><th class="num">ปริมาณที่ใส่</th><th class="num">ต่อลิตร</th>',
          (r.base ? ['<tr><td><b>' + esc(r.base) + '</b> <span class="lab-med-muted">สูตรพื้นฐาน</span></td><td class="num">ตามสูตร</td><td class="num">—</td></tr>'] : []).concat(ing.map(function(i){
            return '<tr><td><b>' + esc(i.name) + '</b> <span class="lab-med-muted">' + esc(KINDS[i.kind] || 'อื่นๆ') + '</span></td><td class="num">' + esc(amt(i)) + ' ' + esc(i.unit) +
              '</td><td class="num">' + esc(amt({amount: i.amount / r.volume_l, amount_max: i.amount_max != null ? i.amount_max / r.volume_l : null})) + ' ' + esc(i.unit) + '/L</td></tr>';
          })), 'ไม่ได้บันทึกสารที่ใส่', 3)) + chemUsagePanel(r);
  }
  // ตัดยอดสารอาหารรายขวดตามการเตรียมนี้ (migration 0051)
  function chemUsagePanel(r){
    var us = (D().chemUsage || []).filter(function(u){ return u.prep_id === r.prep_id; });
    if (!us.length) return '';
    var mats = {}; (D().materials || []).forEach(function(m){ mats[m.code] = m; });
    var rows = us.map(function(u){
      var m = mats[u.code] || {};
      return '<tr><td><b>' + esc(u.code) + '</b><span class="pd-sub">' + esc(m.name || '') + '</span></td><td>' + (u.bottle_id ? 'ขวด #' + u.bottle_id : '<span class="rr-pill is-fail">ขวดไม่พอ</span>') +
        '</td><td class="num">' + esc(num(+(+u.qty).toFixed(4))) + ' ' + esc(u.unit) + '</td></tr>';
    });
    var short = us.some(function(u){ return !u.bottle_id; });
    return U.panel('ตัดยอดสารอาหารรายขวด', short ? 'มีสารที่ขวดที่เบิกไว้ไม่พอ — เบิกขวดใหม่ แล้วปรับยอดขวดให้ตรงตามจริง' : 'หักจากขวดที่เปิดอยู่ (ขวดเก่าก่อน)',
      U.table('', '<th>สารอาหาร</th><th>ตัดจาก</th><th class="num">ปริมาณที่ใช้</th>', rows, '', 3));
  }
  function mediaOptions(keep){
    var list = media().filter(function(m){ return m.active !== false || m.name === keep; }).sort(function(a, b){ return a.name.localeCompare(b.name, 'en', {numeric: true}); });
    var groups = [['Initiation', 'Initiation'], ['Multiplication', 'Multiplication · เลี้ยงต้น/แม่พันธุ์'], ['Callus', 'Callus'], ['Rooting', 'Rooting · เร่งราก'], ['', 'ยังไม่ระบุช่วงที่ใช้']];
    return opt('', '— เลือกสูตรอาหาร —', !keep) + groups.map(function(g){
      var xs = list.filter(function(m){ return (m.phase || '') === g[0]; });
      return xs.length ? '<optgroup label="' + esc(g[1]) + '">' + xs.map(function(m){ return opt(m.name, m.name + (m.base ? ' · ' + m.base : ''), m.name === keep); }).join('') + '</optgroup>' : '';
    }).join('');
  }
  function scaled(m, vol){
    return (m.ingredients || []).filter(function(i){ return TO_PREP[i.unit]; }).map(function(i){
      var t = TO_PREP[i.unit], f = function(v){ return Math.round(+v * t[1] * vol * 1e6) / 1e6; };
      return {kind: i.kind, name: i.name, unit: t[0], amount: f(i.amount), amount_max: i.amount_max != null ? f(i.amount_max) : null, perL: i};
    });
  }
  function openFForm(key){
    if (pageKey === key) return;
    var editing = null;
    if (key !== 'new') { editing = mprep(key.slice(5)); if (!editing) { P.toast('ไม่พบรายการเตรียมอาหาร ' + key.slice(5), true); location.replace('#fprep'); return; } }
    pageKey = key;
    var r = editing || {};
    host.innerHTML = formPage({back: editing ? '#fprep/' + encodeURIComponent(r.prep_id) : '#fprep', backLabel: editing ? 'กลับไปรายการ ' + esc(r.prep_id) : 'กลับไปเตรียมอาหารพืช (แบบร่างยังเก็บไว้)',
      title: editing ? 'แก้ไขการเตรียมอาหาร ' + esc(r.prep_id) : 'บันทึกการเตรียมอาหารพืช', save: editing ? 'บันทึกการแก้ไข' : 'เตรียมเสร็จ บันทึก', body:
      fld('สูตรอาหาร', '<select class="dept-focus-select psl-select" id="ff-medium">' + mediaOptions(r.medium || '') + '</select>', {span: true, req: true, hint: 'สูตรชุดเดียวกับ R&amp;D (หัวหน้าห้องแล็ปตั้งไว้) — ปริมาณสารคำนวณจากสูตร × ลิตรที่เตรียม'}) +
      '<div class="lab-span lab-prep-recipe" id="ff-recipe" role="status"></div>' +
      fld('วันที่เตรียม', '<input type="date" id="ff-date" required>', {req: true, date: true, hint: 'ไม่ใช่วันนี้ = ติดป้าย "บันทึกย้อนหลัง"'}) +
      fld('ปริมาตรที่เตรียม (ลิตร)', '<input type="number" id="ff-volume" min="0" step="any" inputmode="decimal" placeholder="เช่น 2">', {req: true}) +
      '<fieldset class="lab-span lab-check-box"><legend>1. เช็คลิสต์สาร <span class="lab-check-prog" id="ff-check-prog"></span></legend><p class="hint" id="ff-check-hint"></p><div class="lab-check-list" id="ff-check"></div></fieldset>' +
      '<fieldset class="lab-span lab-check-box"><legend>2. จุดควบคุม pH <span class="lab-check-prog" id="ff-ph-range"></span></legend>' +
        '<p class="hint">วัดและปรับ pH หลังละลายสารในข้อ 1 ครบ ก่อนเติมวุ้นและก่อนนึ่งฆ่าเชื้อ</p>' +
        '<label class="lab-check-item"><input type="checkbox" id="ff-ph-meter"><span>สอบเทียบเครื่องวัด pH ด้วยบัฟเฟอร์มาตรฐานแล้ววันนี้ <i class="lab-req">*</i></span></label>' +
        '<div class="lab-ph-grid"><label class="adm-field"><span>pH ก่อนปรับ</span><input type="number" id="ff-ph-before" min="0" max="14" step="0.01" inputmode="decimal" placeholder="เช่น 5.2"></label>' +
        '<label class="adm-field"><span>สารที่ใช้ปรับ</span><select class="dept-focus-select psl-select" id="ff-ph-agent"><option value="none">ไม่ต้องปรับ</option><option value="NaOH">NaOH (เพิ่ม pH)</option><option value="KOH">KOH (เพิ่ม pH)</option><option value="HCl">HCl (ลด pH)</option></select></label>' +
        '<label class="adm-field"><span>pH หลังปรับ (ค่าที่วัดได้) <i class="lab-req">*</i></span><input type="number" id="ff-ph" min="0" max="14" step="0.01" inputmode="decimal" placeholder="เช่น 5.8"></label></div>' +
        '<div class="lab-prep-match" id="ff-ph-status" role="status"></div></fieldset>' +
      '<fieldset class="lab-span lab-check-box" id="ff-gel-box" hidden><legend>3. เติมวุ้น (หลังปรับ pH) <span class="lab-check-prog" id="ff-gel-prog"></span></legend><div class="lab-check-list" id="ff-gel"></div></fieldset>' +
      '<div class="adm-field" role="group" aria-label="ขนาดขวด"><span>ขนาดขวด <i class="lab-req">*</i></span><div class="lab-seg" id="ff-size" data-seg>' +
        SIZES.map(function(z){ return '<button type="button" class="btn" data-size="' + z + '" aria-pressed="false">' + z + '</button>'; }).join('') + '</div></div>' +
      fld('ปริมาตรอาหารต่อขวด (มล.)', '<input type="number" id="ff-fill" min="0" step="any" inputmode="decimal" placeholder="เช่น 25">') +
      fld('จำนวนขวดที่ได้', '<input type="number" id="ff-bottles" min="1" step="1" inputmode="numeric" placeholder="0">', {req: true, hint: '', hintId: 'ff-bottles-hint'}) +
      fld('ผู้เตรียม', '<input type="text" id="ff-by" maxlength="100" autocomplete="off">', {req: true}) +
      fld('หมายเหตุ', '<input type="text" id="ff-note" maxlength="500" autocomplete="off">')});
    var form = $('pl-form'), touched = !!editing;
    var resetDate = P.dateField($('ff-date')); resetDate();
    if (editing) {
      $('ff-date').value = r.prepared_on; $('ff-date').dispatchEvent(new Event('change'));
      $('ff-volume').value = num(r.volume_l); $('ff-fill').value = r.fill_ml != null ? num(r.fill_ml) : ''; $('ff-bottles').value = r.bottles;
      $('ff-ph').value = num(r.ph); $('ff-ph-before').value = r.ph_before != null ? num(r.ph_before) : ''; $('ff-ph-agent').value = r.ph_agent || 'none';
      $('ff-ph-meter').checked = !!r.ph_meter_ok; $('ff-by').value = r.preparer || ''; $('ff-note').value = r.note || '';
    } else { $('ff-by').value = (me() && me().name) || ''; }
    segSet($('ff-size'), r.bottle_size || '8 oz');
    $('ff-size').addEventListener('click', function(ev){ var b = ev.target.closest('[data-size]'); if (b) segSet($('ff-size'), b.getAttribute('data-size')); });
    function keepOld(){ return !!(editing && $('ff-medium').value === editing.medium && +$('ff-volume').value === +editing.volume_l); }
    function checklist(){
      var m = byName($('ff-medium').value), vol = +$('ff-volume').value, old = keepOld(), main = '', gel = '';
      if (m && vol > 0) {
        var list = old ? (editing.ingredients || []) : scaled(m, vol), base = old ? editing.base : m.base;
        if (base) main += checkRow('base', 'สูตรพื้นฐาน <b>' + esc(base) + '</b> ตามสูตร สำหรับ ' + esc(num(vol)) + ' ลิตร', '');
        list.forEach(function(i, k){
          var row = checkRow('i' + k, '<b>' + esc(i.name) + '</b> <span class="lab-med-muted">' + esc(KINDS[i.kind] || 'อื่นๆ') + (i.perL ? ' · ' + esc(amt(i.perL)) + ' ' + esc(i.perL.unit) : '') + '</span>', esc(amt(i)) + ' ' + esc(i.unit));
          if (i.kind === 'gel') gel += row; else main += row;
        });
      }
      $('ff-check').innerHTML = main; $('ff-gel').innerHTML = gel; $('ff-gel-box').hidden = !gel;
      $('ff-check-hint').textContent = !m || !(vol > 0) ? 'เลือกสูตรและใส่ปริมาตรที่เตรียมก่อน' : old ? 'ปริมาณตามที่บันทึกไว้ครั้งแรก (ไม่ได้เปลี่ยนสูตร/ปริมาตร)' : 'ติ๊กทีละรายการเมื่อชั่ง/ตวงและใส่แล้ว — ต้องครบทุกรายการจึงบันทึกได้';
      if (old && editing.checklist_ok !== false) [].forEach.call(form.querySelectorAll('[data-chk]'), function(c){ c.checked = true; });
      checks();
    }
    function checks(){ var a = progress($('ff-check'), $('ff-check-prog')), g = progress($('ff-gel'), $('ff-gel-prog')); return a[1] > 0 && a[0] === a[1] && g[0] === g[1]; }
    function recipe(){
      var m = byName($('ff-medium').value);
      if (!m) { $('ff-recipe').innerHTML = ''; $('ff-ph-range').textContent = ''; ph(); return; }
      var has = m.ph_min != null && m.ph_max != null;
      $('ff-recipe').innerHTML = [m.phase ? '<span>ช่วงที่ใช้ <b>' + esc(m.phase) + '</b></span>' : '', '<span>สูตรพื้นฐาน <b>' + esc(m.base || 'ไม่ระบุ') + '</b></span>',
        has ? '<span>pH ที่ยอมรับ <b>' + esc(num(m.ph_min)) + '–' + esc(num(m.ph_max)) + '</b></span>' : '<span class="rr-pill is-wip">ยังไม่มีช่วง pH ของสูตร</span>',
        m.fill_ml != null ? '<span>ขวดละ <b>' + esc(num(m.fill_ml)) + '</b> มล.</span>' : ''].filter(Boolean).join('');
      $('ff-ph-range').textContent = has ? 'ช่วงที่ยอมรับ ' + num(m.ph_min) + '–' + num(m.ph_max) : '';
      ph();
    }
    function ph(){
      var m = byName($('ff-medium').value), v = $('ff-ph').value.trim(), s = {ok: false, msg: ''};
      if (m && v !== '') {
        if (!(+v >= 0 && +v <= 14)) s.msg = '<span class="rr-pill is-fail">ค่าไม่ถูกต้อง</span> pH ต้องอยู่ระหว่าง 0–14';
        else if (m.ph_min == null || m.ph_max == null) s = {ok: true, msg: '<span class="rr-pill is-wip">บันทึกได้</span> สูตรนี้ยังไม่มีช่วง pH'};
        else if (+v < +m.ph_min || +v > +m.ph_max) s.msg = '<span class="rr-pill is-fail">นอกช่วง</span> pH ' + esc(num(v)) + (+v < +m.ph_min ? ' ต่ำกว่าช่วง — เติม NaOH/KOH ทีละน้อยแล้ววัดใหม่' : ' สูงกว่าช่วง — เติม HCl ทีละน้อยแล้ววัดใหม่');
        else s = {ok: true, msg: '<span class="rr-pill is-ok">อยู่ในช่วง</span> pH ' + esc(num(v)) + ' อยู่ในช่วง ' + esc(num(m.ph_min)) + '–' + esc(num(m.ph_max))};
      }
      $('ff-ph-status').innerHTML = s.msg; return s;
    }
    function bottles(){
      var v = +$('ff-volume').value, f = +$('ff-fill').value, s = v > 0 && f > 0 ? Math.floor(v * 1000 / f) : null;
      $('ff-bottles-hint').textContent = s ? 'คำนวณได้ประมาณ ' + n(s) + ' ขวด (' + num(v) + ' ลิตร ÷ ' + num(f) + ' มล.)' : '';
      if (s && !touched) $('ff-bottles').value = s;
    }
    form.addEventListener('change', function(ev){ if (ev.target.matches('[data-chk]')) checks(); });
    $('ff-medium').onchange = function(){ var m = byName(this.value); if (m && m.fill_ml != null && !editing) { $('ff-fill').value = num(m.fill_ml); bottles(); } recipe(); checklist(); };
    $('ff-volume').oninput = function(){ checklist(); bottles(); };
    $('ff-fill').oninput = bottles;
    $('ff-bottles').oninput = function(){ touched = true; };
    $('ff-ph').oninput = $('ff-ph-before').oninput = ph; $('ff-ph-agent').onchange = ph;
    var dw = draftWriter('fprep', key, form, function(){ return {size: $('ff-size').getAttribute('data-value'), touched: touched}; }, $('pl-draft-state'));
    activeDraft = dw;
    function start(d){
      if (d) {
        restoreVals(form, d); if (d.extra) { if (d.extra.size) segSet($('ff-size'), d.extra.size); touched = !!d.extra.touched; }
        $('ff-date').dispatchEvent(new Event('change'));
      }
      recipe(); checklist(); if (d) { restoreChecks(form, d); checks(); }
      bottles(); ph();
      draftBanner(d, function(){ dw.stop(); clearDraft('fprep', key); pageKey = null; openFForm(key); });
      $('pl-draft-state').textContent = d ? 'แบบร่างล่าสุด ' + hhmm(d.at) : 'ระบบจะบันทึกแบบร่างให้อัตโนมัติเมื่อเริ่มกรอก';
    }
    start(readDraft('fprep', key));
    $('pl-cancel').onclick = function(){ leaveForm('fprep', key, dw, editing ? '#fprep/' + encodeURIComponent(editing.prep_id) : '#fprep'); };
    $('pl-save').onclick = function(){
      var sel = $('ff-medium').value, d = $('ff-date').value, vol = $('ff-volume').value.trim(), fill = $('ff-fill').value.trim(), bt = P.intOf($('ff-bottles')),
          v = $('ff-ph').value.trim(), v0 = $('ff-ph-before').value.trim(), size = $('ff-size').getAttribute('data-value'), by = $('ff-by').value.trim(), s = ph(), ok = checks();
      var err = !sel ? 'กรุณาเลือกสูตรอาหาร' : !d ? 'กรุณาระบุวันที่เตรียม' : d > today() ? 'วันที่เตรียมต้องไม่เกินวันนี้' : !(+vol > 0) ? 'ปริมาตรที่เตรียมต้องมากกว่า 0 ลิตร' :
        !ok ? 'กรุณาติ๊กเช็คลิสต์สารให้ครบทุกรายการ (ข้อ 1' + ($('ff-gel-box').hidden ? '' : ' และข้อ 3') + ')' : !$('ff-ph-meter').checked ? 'กรุณายืนยันว่าสอบเทียบเครื่องวัด pH แล้ว' :
        v === '' ? 'กรุณากรอกค่า pH ที่วัดได้หลังปรับ' : v0 !== '' && !(+v0 >= 0 && +v0 <= 14) ? 'ค่า pH ก่อนปรับต้องอยู่ระหว่าง 0–14' : !s.ok ? 'pH หลังปรับอยู่นอกช่วงของสูตร — ปรับ pH ใหม่ก่อนบันทึก' :
        !size ? 'กรุณาเลือกขนาดขวด' : fill && !(+fill > 0) ? 'ปริมาตรต่อขวดต้องมากกว่า 0' : !bt ? 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0' : !by ? 'กรุณาระบุผู้เตรียม' : '';
      $('pl-error').textContent = err; if (err) return;
      var btn = this, label = btn.textContent; P.saving(btn, true);
      U.rpc('prod_save_media_prep', {p_email: me().email, p_bu: BU, p_prep_id: editing ? editing.prep_id : null, p_data: {medium: sel, prepared_on: d, volume_l: vol,
        bottle_size: size, fill_ml: fill, bottles: bt, checklist_ok: true, ph_meter_ok: true, ph_before: v0, ph_agent: $('ff-ph-agent').value, ph: v, preparer: by, note: $('ff-note').value.trim()}})
        .then(function(id){
          dw.stop(); clearDraft('fprep', key); activeDraft = null;   // pageKey คงไว้ระหว่างโหลดใหม่ ไม่ให้ฟอร์มถูกสร้างซ้ำ
          P.toast((editing ? 'แก้ไข ' : 'บันทึกการเตรียมอาหาร ') + id + ' แล้ว' + (!editing && d !== today() ? ' (บันทึกย้อนหลัง)' : ''));
          return P.reload().then(function(){ location.hash = '#fprep/' + encodeURIComponent(id); });
        }).catch(function(e){ P.saving(btn, false, label); $('pl-error').textContent = P.errText(e); });
    };
  }

  // =============== สูตรดิน ===============
  function compText(r){ return (r.components || []).map(function(c){ return esc(c.name) + ' ' + esc(num(c.amount)) + ' ' + esc(c.unit); }).join(' · '); }
  function renderSoil(){
    var can = !!(me() && me().canSoilRecipe), list = soils(), used = {};
    (D().soilPreps || []).forEach(function(p){ used[p.recipe] = (used[p.recipe] || 0) + 1; });
    var rows = list.map(function(r){
      return '<tr><td><b>' + esc(r.code) + '</b></td><td><b>' + esc(r.name) + '</b>' + (r.note ? '<span class="pd-sub">' + esc(r.note) + '</span>' : '') + '</td>' +
        '<td class="num">' + esc(num(r.yield_qty)) + ' ' + esc(r.yield_unit) + '</td><td>' + compText(r) + '</td><td class="num">' + n(used[r.code] || 0) + '</td>' +
        '<td>' + (r.active ? '<span class="rr-pill is-ok">ใช้งาน</span>' : '<span class="rr-pill is-none">ปิดใช้งาน</span>') + '</td>' +
        '<td class="pd-act">' + (r.active ? '<a class="adm-link" href="#sprep-new/' + encodeURIComponent(r.code) + '">เตรียมสูตรนี้</a> ' : '') +
          (can ? '<button type="button" class="adm-link" data-act="soil-edit" data-code="' + esc(r.code) + '">แก้ไข</button>' +
            (!used[r.code] ? ' <button type="button" class="adm-link is-danger" data-act="soil-del" data-code="' + esc(r.code) + '">ลบ</button>' : '') : '') + '</td></tr>';
    });
    host.innerHTML = U.head('สูตรดิน', 'สูตรวัสดุปลูกที่ใช้เตรียมดิน — ตั้ง/แก้ไขได้เฉพาะหัวหน้าสายการผลิตนอกห้องทดลอง' + (can ? '' : ' (บัญชีนี้ดูได้อย่างเดียว)')) +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('สูตรที่ใช้งาน', n(list.filter(function(r){ return r.active; }).length) + ' สูตร', 'ทั้งหมด ' + n(list.length) + ' สูตร') +
        tile('เตรียมวัสดุปลูกแล้ว', n((D().soilPreps || []).length) + ' ครั้ง', 'ดูที่เมนูเตรียมวัสดุปลูก') + '</div>' +
      U.panel('รายการสูตรดิน', 'ส่วนประกอบสำหรับปริมาณที่ได้ต่อสูตร 1 ครั้ง',
        U.table('pd-table', '<th>รหัส</th><th>ชื่อสูตร</th><th class="num">ได้ต่อสูตร</th><th>ส่วนประกอบ</th><th class="num">เตรียมแล้ว</th><th>สถานะ</th><th></th>',
          rows, can ? 'ยังไม่มีสูตรดิน — กด "ตั้งสูตรดิน"' : 'ยังไม่มีสูตรดิน — รอหัวหน้าสายการผลิตนอกห้องทดลองตั้งสูตร', 7),
        can ? '<button type="button" class="btn btn-primary lab-head-btn" data-act="soil-new">' + U.ICON_PLUS + 'ตั้งสูตรดิน</button>' : '');
  }
  function openSoil(code){
    var r = code ? soilBy(code) : null, mats = U.mat().filter(function(x){ return x.m.kind !== 'chem' && x.m.active; });
    var matOpts = function(v){ return opt('', '— ไม่ผูกสต็อก —', !v) + mats.map(function(x){ return opt(x.m.code, x.m.code + ' · ' + x.m.name, x.m.code === v); }).join(''); };
    var row = function(c){ c = c || {};
      return '<div class="lab-med-row"><input type="text" data-f="name" placeholder="ส่วนประกอบ เช่น พีทมอส" value="' + esc(c.name || '') + '" aria-label="ส่วนประกอบ">' +
        '<select class="dept-focus-select psl-select" data-f="kind" aria-label="วัสดุในสต็อก">' + matOpts(c.material) + '</select>' +
        '<input type="number" data-f="amount" step="any" min="0" placeholder="ปริมาณ" value="' + esc(c.amount != null ? num(c.amount) : '') + '" aria-label="ปริมาณ">' +
        '<input type="text" data-f="unit" list="sl-units" placeholder="หน่วย" value="' + esc(c.unit || '') + '" aria-label="หน่วย">' +
        '<button type="button" class="btn" data-f="del" aria-label="ลบแถว">✕</button></div>'; };
    var m = U.modal('pl-soil-modal', r ? 'แก้ไขสูตรดิน · ' + code : 'ตั้งสูตรดิน', true);
    U.show(m, U.field('ชื่อสูตร', U.txt('sl-name', 'เช่น ดินถุง 3 นิ้ว', r && r.name), {req: true, span: true}) +
      U.field('ปริมาณที่ได้ต่อสูตร', '<input type="number" id="sl-yq" step="any" min="0" value="' + esc(r ? num(r.yield_qty) : '100') + '">', {req: true}) +
      U.field('หน่วย', U.txt('sl-yu', 'เช่น ลิตร', r ? r.yield_unit : 'ลิตร', SOIL_UNITS), {req: true}) +
      '<div class="adm-field lab-span"><span>ส่วนประกอบ <i class="lab-req">*</i></span><div class="pd-soil-rows" id="sl-rows">' + ((r && r.components.length ? r.components : [{}, {}]).map(row).join('')) + '</div>' +
        '<datalist id="sl-units">' + SOIL_UNITS.map(function(u){ return '<option value="' + esc(u) + '">'; }).join('') + '</datalist>' +
        '<button type="button" class="adm-link" id="sl-add">+ เพิ่มส่วนประกอบ</button><span class="hint">ปริมาณของแต่ละส่วนสำหรับปริมาณที่ได้ต่อสูตร — ผูกกับวัสดุในสต็อกได้ (ไม่บังคับ)</span></div>' +
      (r ? U.field('สถานะ', U.sel('sl-active', [['1', 'ใช้งาน'], ['0', 'ปิดใช้งาน']], r.active ? '1' : '0')) : '') +
      U.field('หมายเหตุ', U.txt('sl-note', '', r && r.note), {span: !r}), r ? 'บันทึก' : 'ตั้งสูตร', function(fail){
      var comps = [].map.call($('sl-rows').querySelectorAll('.lab-med-row'), function(x){
        return {name: x.querySelector('[data-f=name]').value.trim(), material: x.querySelector('[data-f=kind]').value || null,
                amount: x.querySelector('[data-f=amount]').value.trim(), unit: x.querySelector('[data-f=unit]').value.trim()};
      }).filter(function(c){ return c.name || c.amount || c.unit; });
      var bad = comps.filter(function(c){ return !c.name || !(+c.amount > 0) || !c.unit; })[0];
      var err = !$('sl-name').value.trim() ? 'กรุณาระบุชื่อสูตร' : !(+$('sl-yq').value > 0) ? 'ปริมาณที่ได้ต่อสูตรต้องมากกว่า 0' : !$('sl-yu').value.trim() ? 'กรุณาระบุหน่วย' :
        !comps.length ? 'ใส่ส่วนประกอบอย่างน้อย 1 รายการ' : bad ? 'ส่วนประกอบทุกแถวต้องมีชื่อ ปริมาณมากกว่า 0 และหน่วย' : '';
      if (err) { fail(err); return; }
      return U.rpc('prod_save_soil_recipe', {p_bu: BU, p_old_code: r ? code : null, p_data: {name: $('sl-name').value.trim(), yield_qty: $('sl-yq').value.trim(),
        yield_unit: $('sl-yu').value.trim(), components: comps, note: $('sl-note').value.trim(), active: r ? $('sl-active').value === '1' : true}})
        .then(function(c){ return (r ? 'บันทึกสูตรดิน ' : 'ตั้งสูตรดิน ') + c + ' แล้ว'; });
    });
    $('sl-add').onclick = function(){ $('sl-rows').insertAdjacentHTML('beforeend', row()); };
    $('sl-rows').onclick = function(ev){ var d = ev.target.closest('[data-f=del]'); if (d && $('sl-rows').children.length > 1) d.closest('.lab-med-row').remove(); };
  }
  function delSoil(code){
    var r = soilBy(code); if (!r) return;
    var m = U.modal('pl-soildel-modal', 'ลบสูตรดิน · ' + code);
    U.show(m, '<p class="lab-span pd-modal-info">' + esc(r.name) + ' — ลบได้เฉพาะสูตรที่ยังไม่เคยใช้เตรียม (สูตรที่ใช้แล้วให้ปิดใช้งานแทน)</p>' +
      U.field('เหตุผลที่ลบ', U.txt('sd-reason'), {req: true, span: true}), 'ลบสูตร', function(fail){
      var why = $('sd-reason').value.trim(); if (!why) { fail('กรุณาระบุเหตุผลที่ลบ'); return; }
      return U.rpc('prod_delete_soil_recipe', {p_bu: BU, p_code: code, p_reason: why}).then(function(){ return 'ลบสูตรดิน ' + code + ' แล้ว'; });
    });
  }

  // =============== เตรียมวัสดุปลูก ===============
  var sF = {q: '', r: ''};
  function renderSList(){
    var list = sortPreps(D().soilPreps || [], 'prep_no'), ym = today().slice(0, 7);
    var mon = list.filter(function(r){ return (r.prepared_on || '').slice(0, 7) === ym; });
    var q = sF.q.trim().toLowerCase();
    var rows = list.filter(function(r){
      return (!sF.r || r.recipe === sF.r) && (!q || [r.prep_no, r.recipe, r.recipe_name, r.preparer, r.note].join(' ').toLowerCase().indexOf(q) >= 0);
    }).map(function(r){
      return '<tr><td><a class="adm-link" href="#sprep/' + encodeURIComponent(r.prep_no) + '"><b>' + esc(r.prep_no) + '</b></a></td><td>' + dmy(r.prepared_on) +
        (r.backdated ? ' <span class="adm-dirty">ย้อนหลัง</span>' : '') + '</td><td><b>' + esc(r.recipe) + '</b><span class="pd-sub">' + esc(r.recipe_name) + '</span></td>' +
        '<td class="num">' + esc(num(r.qty)) + ' ' + esc(r.unit) + '</td><td>' + esc(r.preparer || '—') + '</td><td>' + esc(r.note || '') + '</td></tr>';
    });
    var mu = {}; mon.forEach(function(r){ mu[r.unit] = (mu[r.unit] || 0) + (+r.qty || 0); });
    host.innerHTML = U.head('เตรียมวัสดุปลูก', 'เตรียมดินตามสูตรดิน — บันทึกการเตรียมอย่างเดียว ไม่ตัดสต็อก (สต็อกวัสดุตัดตอนอนุมัติใบเบิก)') +
      listDraftNote('sprep', '#sprep-new', 'การเตรียมวัสดุปลูก') +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' +
        tile('เตรียมเดือนนี้', n(mon.length) + ' ครั้ง', 'ทั้งหมด ' + n(list.length) + ' ครั้ง') +
        tile('ปริมาณเดือนนี้', Object.keys(mu).length ? Object.keys(mu).map(function(u){ return esc(num(mu[u])) + ' ' + esc(u); }).join(' · ') : '—', '') +
        tile('สูตรดินที่ใช้งาน', n(soils().filter(function(r){ return r.active; }).length) + ' สูตร', 'ตั้งสูตรที่เมนูสูตรดิน') + '</div>' +
      U.panel('รายการเตรียมวัสดุปลูก', '',
        '<div class="lab-route-filters pd-route-filters"><label class="lab-search"><input type="search" id="sl-q" placeholder="ค้นหาเลขที่ / สูตร / ผู้เตรียม" value="' + esc(sF.q) + '" aria-label="ค้นหา"></label>' +
        '<select class="dept-focus-select psl-select" id="sl-r" aria-label="สูตรดิน">' + opt('', 'สูตรดิน: ทั้งหมด', !sF.r) +
          soils().map(function(r){ return opt(r.code, 'สูตรดิน: ' + r.code + ' · ' + r.name, r.code === sF.r); }).join('') + '</select></div>' +
        U.table('', '<th>เลขที่</th><th>วันที่เตรียม</th><th>สูตรดิน</th><th class="num">ปริมาณ</th><th>ผู้เตรียม</th><th>หมายเหตุ</th>',
          rows, list.length ? 'ไม่พบรายการตามตัวกรอง' : 'ยังไม่มีการเตรียมวัสดุปลูก', 6),
        '<a class="btn btn-primary lab-head-btn" href="#sprep-new">' + U.ICON_PLUS + 'บันทึกการเตรียมวัสดุปลูก</a>');
    $('sl-q').oninput = function(){ sF.q = this.value; var pos = this.selectionStart; renderSList(); var e = $('sl-q'); e.focus(); try { e.setSelectionRange(pos, pos); } catch (x) {} };
    $('sl-r').onchange = function(){ sF.r = this.value; renderSList(); };
  }
  function renderSDetail(id){
    var r = sprep(id);
    if (!r) { host.innerHTML = back('#sprep', 'กลับไปเตรียมวัสดุปลูก') + U.head('ไม่พบรายการเตรียมวัสดุปลูก', esc(id)); return; }
    host.innerHTML = back('#sprep', 'กลับไปเตรียมวัสดุปลูก') +
      U.head('การเตรียมวัสดุปลูก ' + esc(r.prep_no), '', '<a class="btn lab-head-btn" href="#sprep-edit/' + encodeURIComponent(r.prep_no) + '">แก้ไข</a>') +
      metaRow(['<span>สูตรดิน <b>' + esc(r.recipe) + ' · ' + esc(r.recipe_name) + '</b></span>', '<span>เตรียมวันที่ <b>' + dmy(r.prepared_on) + '</b>' + (r.backdated ? ' <span class="adm-dirty">บันทึกย้อนหลัง</span>' : '') + '</span>',
        '<span>ผู้เตรียม <b>' + esc(r.preparer || '—') + '</b></span>', '<span>บันทึกโดย ' + esc(r.recorder || '—') + (r.updated_at ? ' · แก้ไขล่าสุด ' + dmy(r.updated_at.slice(0, 10)) : '') + '</span>',
        r.note ? '<span>หมายเหตุ ' + esc(r.note) + '</span>' : '']) +
      '<div class="stat-tiles rr-sum-tiles lab-sum-tiles">' + tile('ปริมาณที่เตรียม', esc(num(r.qty)) + ' ' + esc(r.unit), r.checklist_ok ? 'ติ๊กเช็คลิสต์ส่วนประกอบครบ' : '') + '</div>' +
      U.panel('ส่วนประกอบที่ใช้', 'ตามสูตร × ปริมาณที่เตรียม', U.table('', '<th>ส่วนประกอบ</th><th>วัสดุในสต็อก</th><th class="num">ปริมาณที่ใช้</th>',
        (r.components || []).map(function(c){ return '<tr><td><b>' + esc(c.name) + '</b></td><td>' + esc(c.material || '—') + '</td><td class="num">' + esc(num(c.amount)) + ' ' + esc(c.unit) + '</td></tr>'; }),
        'ไม่มีส่วนประกอบ', 3));
  }
  function openSForm(key, preset){
    if (pageKey === key) return;
    var editing = null;
    if (key !== 'new') { editing = sprep(key.slice(5)); if (!editing) { P.toast('ไม่พบรายการเตรียมวัสดุปลูก ' + key.slice(5), true); location.replace('#sprep'); return; } }
    var act = soils().filter(function(r){ return r.active || (editing && r.code === editing.recipe); });
    if (!act.length) { P.toast('ยังไม่มีสูตรดินที่ใช้งาน — ให้หัวหน้าสายการผลิตนอกห้องทดลองตั้งสูตรที่เมนูสูตรดินก่อน', true); location.replace('#sprep'); return; }
    pageKey = key;
    var r = editing || {};
    host.innerHTML = formPage({back: editing ? '#sprep/' + encodeURIComponent(r.prep_no) : '#sprep', backLabel: editing ? 'กลับไปรายการ ' + esc(r.prep_no) : 'กลับไปเตรียมวัสดุปลูก (แบบร่างยังเก็บไว้)',
      title: editing ? 'แก้ไขการเตรียมวัสดุปลูก ' + esc(r.prep_no) : 'บันทึกการเตรียมวัสดุปลูก', save: editing ? 'บันทึกการแก้ไข' : 'เตรียมเสร็จ บันทึก', body:
      fld('สูตรดิน', '<select class="dept-focus-select psl-select" id="sf-recipe">' + opt('', '— เลือกสูตรดิน —', !r.recipe) +
        act.map(function(x){ return opt(x.code, x.code + ' · ' + x.name + ' (ได้ ' + num(x.yield_qty) + ' ' + x.yield_unit + ')', x.code === (r.recipe || preset)); }).join('') + '</select>', {span: true, req: true}) +
      fld('วันที่เตรียม', '<input type="date" id="sf-date" required>', {req: true, date: true, hint: 'ไม่ใช่วันนี้ = ติดป้าย "บันทึกย้อนหลัง"'}) +
      fld('ปริมาณที่เตรียม <span id="sf-unit"></span>', '<input type="number" id="sf-qty" min="0" step="any" inputmode="decimal" placeholder="เช่น 200">', {req: true}) +
      '<fieldset class="lab-span lab-check-box"><legend>เช็คลิสต์ส่วนประกอบ <span class="lab-check-prog" id="sf-check-prog"></span></legend><p class="hint" id="sf-check-hint"></p><div class="lab-check-list" id="sf-check"></div></fieldset>' +
      fld('ผู้เตรียม', '<input type="text" id="sf-by" maxlength="100" autocomplete="off">', {req: true}) +
      fld('หมายเหตุ', '<input type="text" id="sf-note" maxlength="500" autocomplete="off" placeholder="เช่น ใช้กับเปลี่ยนถุง 3 นิ้ว">')});
    var form = $('pl-form');
    P.dateField($('sf-date'))();
    if (editing) { $('sf-date').value = r.prepared_on; $('sf-date').dispatchEvent(new Event('change')); $('sf-qty').value = num(r.qty); $('sf-by').value = r.preparer || ''; $('sf-note').value = r.note || ''; }
    else $('sf-by').value = (me() && me().name) || '';
    function keepOld(){ return !!(editing && $('sf-recipe').value === editing.recipe && +$('sf-qty').value === +editing.qty); }
    function checklist(){
      var rc = soilBy($('sf-recipe').value), q = +$('sf-qty').value, old = keepOld();
      $('sf-unit').textContent = rc ? '(' + rc.yield_unit + ')' : '';
      var list = rc && q > 0 ? (old ? editing.components : rc.components.map(function(c){ return {name: c.name, unit: c.unit, material: c.material, amount: Math.round(c.amount * q / rc.yield_qty * 10000) / 10000}; })) : [];
      $('sf-check').innerHTML = list.map(function(c, k){ return checkRow('c' + k, '<b>' + esc(c.name) + '</b>' + (c.material ? ' <span class="lab-med-muted">' + esc(c.material) + '</span>' : ''), esc(num(c.amount)) + ' ' + esc(c.unit)); }).join('');
      $('sf-check-hint').textContent = !rc || !(q > 0) ? 'เลือกสูตรดินและใส่ปริมาณที่เตรียมก่อน' : old ? 'ปริมาณตามที่บันทึกไว้ครั้งแรก (ไม่ได้เปลี่ยนสูตร/ปริมาณ)' :
        'สูตร ' + rc.code + ' ได้ ' + num(rc.yield_qty) + ' ' + rc.yield_unit + ' ต่อสูตร — ติ๊กทีละรายการเมื่อใส่แล้ว ต้องครบทุกรายการจึงบันทึกได้';
      if (old && editing.checklist_ok !== false) [].forEach.call(form.querySelectorAll('[data-chk]'), function(c){ c.checked = true; });
      checks();
    }
    function checks(){ var a = progress($('sf-check'), $('sf-check-prog')); return a[1] > 0 && a[0] === a[1]; }
    form.addEventListener('change', function(ev){ if (ev.target.matches('[data-chk]')) checks(); });
    $('sf-recipe').onchange = checklist; $('sf-qty').oninput = checklist;
    var dw = draftWriter('sprep', key, form, null, $('pl-draft-state'));
    activeDraft = dw;
    var d = readDraft('sprep', key);
    if (d) { restoreVals(form, d); $('sf-date').dispatchEvent(new Event('change')); }
    checklist(); if (d) { restoreChecks(form, d); checks(); }
    draftBanner(d, function(){ dw.stop(); clearDraft('sprep', key); pageKey = null; openSForm(key); });
    $('pl-draft-state').textContent = d ? 'แบบร่างล่าสุด ' + hhmm(d.at) : 'ระบบจะบันทึกแบบร่างให้อัตโนมัติเมื่อเริ่มกรอก';
    $('pl-cancel').onclick = function(){ leaveForm('sprep', key, dw, editing ? '#sprep/' + encodeURIComponent(editing.prep_no) : '#sprep'); };
    $('pl-save').onclick = function(){
      var rc = $('sf-recipe').value, dt = $('sf-date').value, q = $('sf-qty').value.trim(), by = $('sf-by').value.trim();
      var err = !rc ? 'กรุณาเลือกสูตรดิน' : !dt ? 'กรุณาระบุวันที่เตรียม' : dt > today() ? 'วันที่เตรียมต้องไม่เกินวันนี้' : !(+q > 0) ? 'ปริมาณที่เตรียมต้องมากกว่า 0' :
        !checks() ? 'กรุณาติ๊กเช็คลิสต์ส่วนประกอบให้ครบทุกรายการ' : !by ? 'กรุณาระบุผู้เตรียม' : '';
      $('pl-error').textContent = err; if (err) return;
      var btn = this, label = btn.textContent; P.saving(btn, true);
      U.rpc('prod_save_soil_prep', {p_email: me().email, p_bu: BU, p_prep_no: editing ? editing.prep_no : null,
        p_data: {recipe: rc, prepared_on: dt, qty: q, checklist_ok: true, preparer: by, note: $('sf-note').value.trim()}})
        .then(function(id){
          dw.stop(); clearDraft('sprep', key); activeDraft = null;
          P.toast((editing ? 'แก้ไข ' : 'บันทึกการเตรียมวัสดุปลูก ') + id + ' แล้ว' + (!editing && dt !== today() ? ' (บันทึกย้อนหลัง)' : ''));
          return P.reload().then(function(){ location.hash = '#sprep/' + encodeURIComponent(id); });
        }).catch(function(e){ P.saving(btn, false, label); $('pl-error').textContent = P.errText(e); });
    };
  }

  // ---------- route ----------
  function route(h, el){
    host = el; cur = h;
    var m;
    if (!/^(fprep|sprep)-(new|edit)/.test(h)) { if (activeDraft) activeDraft.flush(); activeDraft = null; pageKey = null; }
    if (h === 'fprep') renderFList();
    else if (h === 'fprep-new') openFForm('new');
    else if ((m = /^fprep-edit\/(.+)$/.exec(h))) openFForm('edit:' + decodeURIComponent(m[1]));
    else if ((m = /^fprep\/(.+)$/.exec(h))) renderFDetail(decodeURIComponent(m[1]));
    else if (h === 'soil') renderSoil();
    else if (h === 'sprep') renderSList();
    else if ((m = /^sprep-new(?:\/(.+))?$/.exec(h))) openSForm('new', m[1] ? decodeURIComponent(m[1]) : '');
    else if ((m = /^sprep-edit\/(.+)$/.exec(h))) openSForm('edit:' + decodeURIComponent(m[1]));
    else if ((m = /^sprep\/(.+)$/.exec(h))) renderSDetail(decodeURIComponent(m[1]));
  }
  function act(k, el){
    if (k === 'soil-new') openSoil(null);
    else if (k === 'soil-edit') openSoil(el.getAttribute('data-code'));
    else if (k === 'soil-del') delSoil(el.getAttribute('data-code'));
  }
  window.pslProdPlant = {route: route, act: act};
  // nursery.js route ไปก่อนไฟล์นี้โหลด — เปิดตรงที่หน้าเหล่านี้ต้อง render เองอีกครั้ง
  if (P.data() && /^#(fprep|sprep|soil)/.test(location.hash) && window.pslProdRoute) window.pslProdRoute(location.hash.replace(/^#/, ''));
})();
