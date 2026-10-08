/* production.js — หน้ากรอกข้อมูล Production (/production/) BU102
   - ด่านอีเมล: RPC prod_check_email (ไม่มี session/รหัสผ่าน) แบบเดียวกับหน้า LAB — จำอีเมลไว้ในเครื่อง แต่ตรวจกับฐานข้อมูลทุกครั้ง
   - ภาพรวม: ใบส่งมอบจาก R&D ที่ "รอ Production ยืนยันรับ" + ตาราง Batch (prod_batches) + ใบที่ตีกลับ
   - รับเข้า: เลือกได้หลายใบ (ข้าม Lot ได้) → RPC prod_receive สร้าง Batch เดียว (PB-YYMM-NNN) และจำว่ามาจากใบ/Lot ไหน
     จำนวนที่รับจริง ≤ ที่ส่ง ส่วนต่าง = ของเสียตอนรับ (ไม่คืน R&D)
   - ตีกลับ: RPC prod_reject ทั้งใบพร้อมเหตุผล → ขวดกลับไปที่ขั้นเดิมของ Lot ฝั่ง R&D (ledger ของ LAB ไม่นับใบที่ 'ตีกลับ')
   - ใบส่งมอบเดิม (ก่อนมีหน้านี้) ที่ถือว่ารับแล้วแต่ไม่มี Batch แสดงในตาราง Batch เป็นแถว "ข้อมูลเดิม" แยกตามใบ */
(function(){
  var sb = window.sb;
  if (!sb) return;
  var BU = 'BU102';
  var EMAIL_KEY = 'psl-prod-email';
  var PENDING = 'รอ Production ยืนยันรับ', RECEIVED = 'Production รับแล้ว', REJECTED = 'ตีกลับ';
  var REJECT_REASONS = ['คุณภาพไม่ผ่าน / ขวดปนเปื้อน', 'จำนวนไม่ตรงกับใบส่งมอบ', 'ยังไม่ถึงเกณฑ์ส่งมอบ', 'อื่นๆ (ระบุในหมายเหตุ)'];
  var FALLBACK_NAMES = {'1': 'ตัดชิ้นส่วนไผ่ใส่ขวด', '2': 'เปลี่ยนอาหาร ครั้งที่ 1', '3': 'เปลี่ยนอาหาร ครั้งที่ 2',
    '4': 'เปลี่ยนอาหาร ครั้งที่ 3', '5': 'Sub-culture #1', '6': 'Sub-culture #2', '7': 'Sub-culture #3',
    '8': 'Sub-culture #4', '9': 'Sub-culture #5', '10A': 'คัดแม่พันธุ์', '10B': 'เร่งราก (Rooting)'};
  var TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var NAMES = {};
  var $ = function(id){ return document.getElementById(id); };
  var me = null, D = null;
  var LOTS = {}, VARS = {};
  var PEND = [], BATCHES = [], REJ = [];
  var selected = {};       // key "delivery_no|lot_id" → true
  var CUR = null;          // Batch ที่เปิดอยู่

  // ---------- helpers ----------
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function n(x){ return Math.round(+x || 0).toLocaleString('en-US'); }
  function pad(x){ return (x < 10 ? '0' : '') + x; }
  function iso(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today(){ return iso(new Date()); }
  function dmy(s){ return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—'; }
  function fmtTime(ts){
    var d = new Date(ts);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function store(k, v){ try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function errText(e){
    var m = (e && (e.message || e.error_description)) || String(e || '');
    if (/prod_check_email|prod_receive|prod_reject|prod_batches|batch_id|schema cache|does not exist/i.test(m)) return 'ระบบ Production ยังไม่เปิดใช้ในฐานข้อมูล — ติดต่อผู้ดูแลระบบ';
    return m;
  }
  var toastTimer = null;
  function toast(msg, isErr){
    var t = $('pd-toast'); t.textContent = msg; t.className = 'adm-toast' + (isErr ? ' is-error' : ''); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.hidden = true; }, 3200);
  }
  function fetchAll(table){
    var out = [];
    function page(from){
      return sb.from(table).select('*').range(from, from + 999).then(function(r){
        if (r.error) throw r.error;
        out = out.concat(r.data || []);
        return (r.data || []).length === 1000 ? page(from + 1000) : out;
      });
    }
    return page(0);
  }
  function opt(v, label, sel){ return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function keyOf(d){ return d.delivery_no + '|' + d.lot_id; }
  function stepLabel(k){ return k == null ? '?' : k === '10A' ? '10' : k; }
  function stepName(k){ return NAMES[k] || FALLBACK_NAMES[k] || ''; }
  function posText(d){ return esc(d.cycle || 'C0') + ' · ' + (d.from_step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + esc(stepLabel(d.from_step))); }
  function posTitle(d){ return d.from_step == null ? '' : stepName(d.from_step); }
  function lotOf(id){ return LOTS[id] || null; }
  function varietyName(lotId){
    var l = lotOf(lotId); if (!l) return '—';
    var v = VARS[l.variety_code];
    return v ? (v.th_name || v.sci_name || l.variety_code) : l.variety_code;
  }
  function tissueOf(lotId){ var l = lotOf(lotId); return l ? l.tissue_type : ''; }

  // ---------- ด่านอีเมล ----------
  function showGate(msg){
    $('pd-loading').hidden = true; $('pd-app').hidden = true; $('pd-gate').hidden = false;
    $('pd-gate-error').textContent = msg || '';
    var saved = load(EMAIL_KEY); if (saved && !$('pd-gate-email').value) $('pd-gate-email').value = saved;
    $('pd-gate-email').focus();
  }
  function enter(email, silent){
    $('pd-gate-btn').disabled = true;
    return sb.rpc('prod_check_email', {p_email: email, p_bu: BU}).then(function(r){
      $('pd-gate-btn').disabled = false;
      if (r.error) throw r.error;
      me = {email: r.data.email, name: r.data.name};
      store(EMAIL_KEY, me.email);
      $('pd-who-name').textContent = me.name;
      $('pd-who-email').textContent = me.name !== me.email ? '(' + me.email + ')' : '';
      $('pd-gate').hidden = true; $('pd-loading').hidden = true; $('pd-app').hidden = false;
      return loadData();
    }).catch(function(e){
      $('pd-gate-btn').disabled = false;
      if (silent) store(EMAIL_KEY, null);
      showGate(silent ? '' : errText(e));
    });
  }
  $('pd-gate').addEventListener('submit', function(ev){
    ev.preventDefault();
    var v = $('pd-gate-email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('pd-gate-error').textContent = 'กรุณากรอกอีเมลให้ถูกต้อง'; return; }
    enter(v, false);
  });
  $('pd-switch-btn').addEventListener('click', function(){
    me = null; store(EMAIL_KEY, null); $('pd-gate-email').value = ''; location.hash = ''; showGate('');
  });

  // ---------- ข้อมูล ----------
  function loadData(){
    var T = ['rnd_varieties', 'rnd_lots', 'rnd_deliveries', 'prod_batches'];
    var names = Promise.all(['process_roles', 'process_zones', 'process_nodes'].map(function(t){
      return sb.from(t).select('*').eq('bu', BU).then(function(r){ if (r.error) throw r.error; return r.data || []; });
    })).then(function(r){ return stageNamesFrom(r[0], r[1], r[2]); }, function(){ return {}; });
    return Promise.all(T.map(fetchAll).concat([names])).then(function(res){
      D = {varieties: res[0], lots: res[1], deliveries: res[2], batches: res[3]};
      NAMES = res[T.length] || {};
      compute(); fillFilters(); route(!!CUR);
    }).catch(function(e){ toast('โหลดข้อมูลไม่สำเร็จ: ' + errText(e), true); });
  }
  // เลขขั้นตามที่ผังกระบวนการ (Main Process) นับ — กติกาเดียวกับหน้า LAB
  function stageNamesFrom(roles, zones, nodes){
    var seq = {};
    roles.forEach(function(r){ if (r.dept === 'main') seq[r.id] = r.seq; });
    var mn = nodes.filter(function(x){ return x.role_id in seq; });
    var counter = 0, names = {};
    zones.slice().sort(function(a, b){ return a.seq - b.seq; }).forEach(function(z){
      var inZ = mn.filter(function(x){ return x.zone_id === z.id; });
      var rows = [];
      inZ.forEach(function(x){ if (rows.indexOf(x.row_order) < 0) rows.push(x.row_order); });
      rows.sort(function(a, b){ return a - b; }).forEach(function(ro){
        var procs = inZ.filter(function(x){ return x.row_order === ro && x.shape === 'process'; });
        if (!procs.length) return;
        counter++;
        procs.sort(function(a, b){ return seq[a.role_id] - seq[b.role_id]; }).forEach(function(x){
          var k = counter === 10 ? (x.slot === 1 ? '10B' : '10A') : String(counter);
          var t = String(x.title || '').replace(/^\s*ขั้นที่\s*\S+\s*[—–-]\s*/, '').replace(/\s*\[(สาย )?(R&D|Production)\]\s*/g, ' ')
            .replace(/^(Production|R&D)\s*:\s*/i, '').replace(/\s+/g, ' ').trim();
          if (t && !names[k]) names[k] = t;
        });
      });
    });
    return names;
  }

  function compute(){
    LOTS = {}; D.lots.forEach(function(l){ LOTS[l.lot_id] = l; });
    VARS = {}; D.varieties.forEach(function(v){ VARS[v.code] = v; });
    var sortSent = function(a, b){ return a.sent_on < b.sent_on ? -1 : a.sent_on > b.sent_on ? 1 : a.delivery_no < b.delivery_no ? -1 : 1; };
    PEND = D.deliveries.filter(function(d){ return d.status === PENDING; }).sort(sortSent);
    REJ = D.deliveries.filter(function(d){ return d.status === REJECTED; }).sort(function(a, b){ return sortSent(b, a); });
    // ใบที่ไม่อยู่ในรายการรอรับแล้ว ตัดออกจากที่เลือกไว้
    var keep = {}; PEND.forEach(function(d){ if (selected[keyOf(d)]) keep[keyOf(d)] = true; }); selected = keep;
    var bySlip = {};
    D.deliveries.forEach(function(d){ if (d.batch_id) (bySlip[d.batch_id] = bySlip[d.batch_id] || []).push(d); });
    BATCHES = D.batches.map(function(b){
      var slips = (bySlip[b.batch_id] || []).sort(sortSent);
      return {id: b.batch_id, batch: b, legacy: false, received_on: b.received_on, receiver: b.receiver, slips: slips,
              sent: slips.reduce(function(s, d){ return s + (+d.sent_bottles || 0); }, 0),
              got: slips.reduce(function(s, d){ return s + (+d.received_bottles || 0); }, 0)};
    });
    // ข้อมูลเดิม: รับแล้วแต่ไม่มี Batch (ก่อนมีหน้านี้) — 1 แถวต่อใบ
    D.deliveries.filter(function(d){ return d.status === RECEIVED && !d.batch_id; }).forEach(function(d){
      var got = d.received_bottles != null ? +d.received_bottles : +d.sent_bottles;
      BATCHES.push({id: null, legacy: true, received_on: d.received_on || d.sent_on, receiver: d.receiver, slips: [d],
                    sent: +d.sent_bottles || 0, got: got || 0});
    });
    BATCHES.sort(function(a, b){
      return a.received_on < b.received_on ? 1 : a.received_on > b.received_on ? -1 : (a.id || '') < (b.id || '') ? 1 : -1;
    });
  }

  // ---------- การ์ดสรุป ----------
  function tile(label, value, sub, cls){
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + label + '</span></div>' +
      '<div class="rr-sum-value ' + (cls || 'is-plain') + '">' + value + '</div><p class="stat-sub">' + sub + '</p></div>';
  }
  function renderStats(){
    var pendBottles = PEND.reduce(function(s, d){ return s + (+d.sent_bottles || 0); }, 0);
    var ym = today().slice(0, 7), mon = TH_MONTH[+ym.slice(5, 7) - 1];
    var thisMonth = BATCHES.filter(function(b){ return (b.received_on || '').slice(0, 7) === ym; });
    var monthGot = thisMonth.reduce(function(s, b){ return s + b.got; }, 0);
    var real = BATCHES.filter(function(b){ return !b.legacy; }), legacy = BATCHES.length - real.length;
    var allGot = BATCHES.reduce(function(s, b){ return s + b.got; }, 0);
    var sentAll = BATCHES.reduce(function(s, b){ return s + b.sent; }, 0);
    var lost = sentAll - allGot;
    var last = BATCHES.length ? BATCHES[0].received_on : null;   // เรียงวันที่รับใหม่ → เก่าแล้ว
    $('pd-stats').innerHTML =
      tile('ใบส่งมอบรอตรวจรับ', n(PEND.length) + ' ใบ', 'รวม ' + n(pendBottles) + ' ขวดที่ R&D ส่งมา', PEND.length ? 'is-pending' : 'is-plain') +
      tile('รับเข้าเดือนนี้', n(monthGot) + ' ขวด / ' + mon, thisMonth.length ? n(thisMonth.length) + ' รายการ' + (thisMonth.some(function(b){ return b.legacy; }) ? ' (รวมข้อมูลเดิม)' : '')
        : (last ? 'ยังไม่มีรับเข้าเดือนนี้ · รับล่าสุด ' + dmy(last) : 'ยังไม่มีการรับเข้า')) +
      tile('รับเข้าทั้งหมด', n(allGot) + ' ขวด', n(real.length) + ' Batch' + (legacy ? ' + ข้อมูลเดิม ' + n(legacy) + ' ใบ' : '')) +
      tile('เสียระหว่างรับ', n(lost) + ' ขวด', sentAll ? 'ส่วนต่างที่ส่ง − รับจริง (' + (Math.round(lost / sentAll * 1000) / 10) + '% ของที่ส่ง)' : 'ส่วนต่างที่ส่ง − รับจริง', lost ? 'is-fail' : 'is-plain');
  }

  // ---------- ตัวกรอง ----------
  function fillFilters(){
    var keep = {v: $('pd-f-variety').value, bv: $('pd-bf-variety').value, bm: $('pd-bf-month').value};
    var pv = {}, bv = {}, months = {};
    PEND.forEach(function(d){ pv[varietyName(d.lot_id)] = 1; });
    BATCHES.forEach(function(b){
      b.slips.forEach(function(d){ bv[varietyName(d.lot_id)] = 1; });
      if (b.received_on) months[b.received_on.slice(0, 7)] = 1;
    });
    function vopts(set, sel){
      return opt('', 'เลือกสายพันธุ์: ทั้งหมด') + Object.keys(set).sort(function(a, b){ return a.localeCompare(b, 'th'); })
        .map(function(v){ return opt(v, 'เลือกสายพันธุ์: ' + v, v === sel); }).join('');
    }
    $('pd-f-variety').innerHTML = vopts(pv, keep.v);
    $('pd-bf-variety').innerHTML = vopts(bv, keep.bv);
    $('pd-bf-month').innerHTML = opt('', 'เดือนที่รับ: ทั้งหมด') + Object.keys(months).sort().reverse().map(function(m){
      return opt(m, 'เดือนที่รับ: ' + TH_MONTH[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4), m === keep.bm);
    }).join('');
  }

  // ---------- ตาราง: รอตรวจรับ ----------
  function pendRows(){
    var q = $('pd-q').value.trim().toLowerCase(), fv = $('pd-f-variety').value;
    return PEND.filter(function(d){
      if (fv && varietyName(d.lot_id) !== fv) return false;
      if (q && (d.delivery_no + ' ' + d.lot_id + ' ' + varietyName(d.lot_id)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function renderPending(){
    var rows = pendRows();
    $('pd-pending-count').textContent = n(PEND.length) + ' ใบ';
    $('pd-pending-shown').textContent = 'แสดง ' + n(rows.length) + ' รายการ';
    $('pd-pending-rows').innerHTML = rows.length ? rows.map(function(d){
      var k = keyOf(d), on = !!selected[k], nm = posTitle(d);
      return '<tr class="pd-row' + (on ? ' is-selected' : '') + '" data-key="' + esc(k) + '">' +
        '<td class="pd-check"><input type="checkbox" data-pick aria-label="เลือก ' + esc(d.delivery_no) + '"' + (on ? ' checked' : '') + '></td>' +
        '<td><b>' + esc(d.delivery_no) + '</b></td><td>' + esc(d.lot_id) + '</td>' +
        '<td>' + esc(varietyName(d.lot_id)) + (tissueOf(d.lot_id) ? '<span class="pd-sub">' + esc(tissueOf(d.lot_id)) + '</span>' : '') + '</td>' +
        '<td>' + posText(d) + (nm ? '<span class="pd-sub">' + esc(nm) + '</span>' : '') + '</td>' +
        '<td>' + dmy(d.sent_on) + '</td><td class="num"><b>' + n(d.sent_bottles) + '</b></td><td>' + esc(d.sender || '—') + '</td>' +
        '<td class="pd-act"><button type="button" class="adm-link is-danger" data-reject>ตีกลับ</button></td></tr>';
    }).join('') : '<tr><td colspan="9"><div class="adm-empty">' + (PEND.length ? 'ไม่พบใบส่งมอบที่ตรงกับตัวกรอง' : 'ไม่มีใบส่งมอบรอตรวจรับ — R&D ส่งมอบจากหน้า LAB แล้วจะขึ้นที่นี่') + '</div></td></tr>';
    var allOn = rows.length && rows.every(function(d){ return selected[keyOf(d)]; });
    $('pd-check-all').checked = !!allOn;
    $('pd-check-all').indeterminate = !allOn && rows.some(function(d){ return selected[keyOf(d)]; });
    $('pd-check-all').disabled = !rows.length;
    syncSelected();
  }
  function selectedSlips(){ return PEND.filter(function(d){ return selected[keyOf(d)]; }); }
  function syncSelected(){
    var s = selectedSlips(), b = s.reduce(function(x, d){ return x + (+d.sent_bottles || 0); }, 0);
    $('pd-selected').textContent = s.length ? 'เลือกแล้ว ' + n(s.length) + ' ใบ · ' + n(b) + ' ขวด' : '';
    $('pd-receive-btn').disabled = !s.length;
    $('pd-receive-label').textContent = s.length ? 'รับเข้าเป็น Batch (' + n(s.length) + ' ใบ)' : 'รับเข้าเป็น Batch';
  }
  ['pd-q', 'pd-f-variety'].forEach(function(id){ $(id).addEventListener(id === 'pd-q' ? 'input' : 'change', renderPending); });
  $('pd-check-all').addEventListener('change', function(){
    var on = this.checked;
    pendRows().forEach(function(d){ if (on) selected[keyOf(d)] = true; else delete selected[keyOf(d)]; });
    renderPending();
  });
  $('pd-pending-rows').addEventListener('click', function(ev){
    var tr = ev.target.closest('tr[data-key]'); if (!tr) return;
    var k = tr.getAttribute('data-key');
    var d = PEND.filter(function(x){ return keyOf(x) === k; })[0]; if (!d) return;
    if (ev.target.closest('[data-reject]')) { openReject(d); return; }
    if (selected[k]) delete selected[k]; else selected[k] = true;   // คลิกที่แถวหรือ checkbox = สลับเลือก
    renderPending();
  });

  // ---------- ตาราง: Batch / ตีกลับ ----------
  function lotsText(b){
    var lots = [];
    b.slips.forEach(function(d){ if (lots.indexOf(d.lot_id) < 0) lots.push(d.lot_id); });
    return n(b.slips.length) + ' ใบ · ' + n(lots.length) + ' Lot' +
      '<span class="pd-sub">' + esc(lots.slice(0, 2).join(', ') + (lots.length > 2 ? ' +' + (lots.length - 2) : '')) + '</span>';
  }
  function varietiesText(b){
    var v = [];
    b.slips.forEach(function(d){ var x = varietyName(d.lot_id); if (v.indexOf(x) < 0) v.push(x); });
    return esc(v.join(', '));
  }
  // ตาราง Batch / ใบที่ตีกลับ — รูปแบบเดียวกับ "เส้นทางตามขั้นตอน / Log การบันทึก" ของหน้ารายละเอียด Lot (LAB): แท็บ + ตัวกรองนอกกล่อง + rev-table หัวเข้ม
  $('pd-tabs').addEventListener('click', function(ev){
    var b = ev.target.closest('.mini-tab'); if (!b) return;
    [].forEach.call($('pd-tabs').querySelectorAll('.mini-tab'), function(x){
      var on = x === b; x.setAttribute('aria-selected', on ? 'true' : 'false');
      $(x.getAttribute('aria-controls')).hidden = !on;
    });
  });
  function renderBatches(){
    var q = $('pd-bq').value.trim().toLowerCase(), fv = $('pd-bf-variety').value, fm = $('pd-bf-month').value;
    var rows = BATCHES.filter(function(b){
      if (fm && (b.received_on || '').slice(0, 7) !== fm) return false;
      if (fv && !b.slips.some(function(d){ return varietyName(d.lot_id) === fv; })) return false;
      if (q) {
        var hay = (b.id || 'ข้อมูลเดิม') + ' ' + b.slips.map(function(d){ return d.delivery_no + ' ' + d.lot_id + ' ' + varietyName(d.lot_id); }).join(' ');
        if (hay.toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    });
    $('pd-batch-tab').textContent = 'ตาราง Batch กล้าไผ่ (' + n(BATCHES.length) + ')';
    var head = '<tr><th>รหัส Batch</th><th>วันที่รับ</th><th>ใบส่งมอบ / Lot</th><th>สายพันธุ์</th><th class="num">ขวดที่ส่ง</th>' +
      '<th class="num">ขวดที่รับจริง</th><th class="num">เสียระหว่างรับ</th><th>ผู้รับ</th></tr>';
    $('pd-batches-body').innerHTML = '<table class="rev-table lab-route-table"><thead>' + head + '</thead><tbody>' + (rows.length ? rows.map(function(b){
      var diff = b.sent - b.got;
      var id = b.legacy ? 'ข้อมูลเดิม<span class="lab-note">' + esc(b.slips[0].delivery_no) + ' · ก่อนมีหน้านี้ ถือว่ารับแล้ว</span>'
        : '<b>' + esc(b.id) + '</b>' + (b.batch.backdated ? '<span class="lab-note">บันทึกย้อนหลัง</span>' : '');
      return '<tr' + (b.legacy ? '' : ' class="lab-row" tabindex="0" data-batch="' + esc(b.id) + '" title="ดูรายละเอียด Batch"') + '>' +
        '<td>' + id + '</td><td>' + dmy(b.received_on) + '</td><td>' + lotsText(b) + '</td><td>' + varietiesText(b) + '</td>' +
        '<td class="num big">' + n(b.sent) + '</td><td class="num big">' + n(b.got) + '</td><td class="num big">' + (diff > 0 ? '<span class="pd-sub is-fail">' + n(diff) + '</span>' : '—') + '</td>' +
        '<td>' + esc(b.legacy ? '—' : (b.receiver || '—')) + '</td></tr>';
    }).join('') : '<tr><td colspan="8"><div class="adm-empty">' + (BATCHES.length ? 'ไม่มีข้อมูลตามตัวกรอง' : 'ยังไม่มี Batch — เลือกใบส่งมอบด้านบนแล้วกด "รับเข้าเป็น Batch"') + '</div></td></tr>') + '</tbody></table>';
  }
  ['pd-bq', 'pd-bf-variety', 'pd-bf-month'].forEach(function(id){ $(id).addEventListener(id === 'pd-bq' ? 'input' : 'change', renderBatches); });
  function openBatchRow(ev){
    var tr = ev.target.closest('tr[data-batch]'); if (!tr) return;
    if (ev.type === 'keydown') { if (ev.key !== 'Enter' && ev.key !== ' ') return; ev.preventDefault(); }
    location.hash = 'batch/' + encodeURIComponent(tr.getAttribute('data-batch'));
  }
  $('pd-batches-body').addEventListener('click', openBatchRow);
  $('pd-batches-body').addEventListener('keydown', openBatchRow);
  function renderRejects(){
    $('pd-reject-tab').textContent = 'ใบที่ตีกลับ (' + n(REJ.length) + ')';
    var head = '<tr><th>เลขที่ใบส่งมอบ</th><th>รหัส Lot</th><th>สายพันธุ์</th><th>Cycle · ขั้น</th><th>วันที่ส่ง</th><th>วันที่ตีกลับ</th>' +
      '<th class="num">จำนวนขวด</th><th>เหตุผล</th><th>ผู้ตีกลับ</th></tr>';
    $('pd-reject-body').innerHTML = '<table class="rev-table lab-route-table"><thead>' + head + '</thead><tbody>' + (REJ.length ? REJ.map(function(d){
      return '<tr><td><b>' + esc(d.delivery_no) + '</b></td><td>' + esc(d.lot_id) + '</td><td>' + esc(varietyName(d.lot_id)) + '</td>' +
        '<td>' + posText(d) + '</td><td>' + dmy(d.sent_on) + '</td><td>' + dmy(d.received_on) + '</td><td class="num big">' + n(d.sent_bottles) + '</td>' +
        '<td>' + esc(d.reject_reason || d.note || '—') + '</td><td>' + esc(d.receiver || '—') + '</td></tr>';
    }).join('') : '<tr><td colspan="9"><div class="adm-empty">ยังไม่มีใบที่ตีกลับ</div></td></tr>') + '</tbody></table>';
  }

  // ---------- รายละเอียด Batch ----------
  function renderBatch(id){
    var b = BATCHES.filter(function(x){ return x.id === id; })[0];
    if (!b) { location.hash = ''; return; }
    CUR = b;
    var bt = b.batch, lots = [];
    b.slips.forEach(function(d){ if (lots.indexOf(d.lot_id) < 0) lots.push(d.lot_id); });
    $('pd-batch-title').textContent = 'Batch ' + b.id;
    $('pd-batch-meta').innerHTML = '<span>วันที่รับ <b>' + dmy(b.received_on) + '</b>' + (bt.backdated ? ' <span class="adm-dirty">บันทึกย้อนหลัง</span>' : '') + '</span>' +
      '<span>ผู้รับ <b>' + esc(b.receiver || '—') + '</b></span>' +
      (bt.created_at ? '<span>บันทึกเมื่อ <b>' + fmtTime(bt.created_at) + '</b></span>' : '') +
      (bt.note ? '<span>หมายเหตุ <b>' + esc(bt.note) + '</b></span>' : '');
    var diff = b.sent - b.got;
    $('pd-batch-facts').innerHTML =
      tile('ใบส่งมอบ', n(b.slips.length) + ' ใบ', 'จาก ' + n(lots.length) + ' Lot ของ R&D') +
      tile('ขวดที่ R&amp;D ส่ง', n(b.sent) + ' ขวด', 'ตามใบส่งมอบ') +
      tile('ขวดที่รับจริง', n(b.got) + ' ขวด', 'ขวดตั้งต้นของ Batch นี้') +
      tile('เสียระหว่างรับ', n(diff) + ' ขวด', b.sent ? (Math.round(diff / b.sent * 1000) / 10) + '% ของที่ส่ง' : '—', diff ? 'is-fail' : 'is-plain');
    $('pd-batch-body').innerHTML = '<table class="rev-table lab-route-table"><thead><tr><th>เลขที่ใบส่งมอบ</th><th>รหัส Lot</th><th>สายพันธุ์</th>' +
      '<th>ประเภท</th><th>Cycle · ขั้น</th><th>วันที่ส่ง</th><th class="num">ส่ง</th><th class="num">รับจริง</th><th class="num">ส่วนต่าง</th><th>ผู้ส่ง</th></tr></thead><tbody>' +
      b.slips.map(function(d){
        var df = (+d.sent_bottles || 0) - (+d.received_bottles || 0), nm = posTitle(d);
        return '<tr><td><b>' + esc(d.delivery_no) + '</b></td><td>' + esc(d.lot_id) + '</td><td>' + esc(varietyName(d.lot_id)) + '</td>' +
          '<td>' + esc(tissueOf(d.lot_id) || '—') + '</td><td>' + posText(d) + (nm ? '<span class="lab-note">' + esc(nm) + '</span>' : '') + '</td>' +
          '<td>' + dmy(d.sent_on) + '</td><td class="num big">' + n(d.sent_bottles) + '</td><td class="num big">' + n(d.received_bottles) + '</td>' +
          '<td class="num big">' + (df ? '<span class="rr-due is-late">' + n(df) + '</span>' : '—') + '</td><td>' + esc(d.sender || '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function route(keepScroll){
    var m = /^#batch\/(.+)$/.exec(location.hash);
    $('pd-overview').hidden = !!m; $('pd-batch').hidden = !m;
    if (m) renderBatch(decodeURIComponent(m[1]));
    else { CUR = null; renderStats(); renderPending(); renderBatches(); renderRejects(); }
    if (!keepScroll) window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function(){ if (D) route(); });
  $('pd-back-btn').addEventListener('click', function(){ location.hash = ''; });

  // ---------- Modal ทั่วไป ----------
  function bindModal(m){
    [].forEach.call(m.querySelectorAll('[data-close]'), function(b){ b.addEventListener('click', function(){ m.hidden = true; }); });
    m.addEventListener('click', function(ev){ if (ev.target === m) m.hidden = true; });
    document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && !m.hidden) m.hidden = true; });
    var form = m.querySelector('form'), err = m.querySelector('.adm-error');
    ['input', 'change'].forEach(function(t){ form.addEventListener(t, function(){ err.textContent = ''; }); });
  }
  function dateField(input){
    var badge = input.closest('.adm-field').querySelector('[data-back]');
    function sync(){ badge.hidden = !input.value || input.value === today(); }
    input.addEventListener('input', sync); input.addEventListener('change', sync);
    return function(min){ input.value = today(); input.max = today(); input.min = min || ''; sync(); };
  }
  function intOf(el){ var v = el.value.trim(); return /^\d+$/.test(v) ? +v : null; }
  function saving(btn, on, label){ btn.disabled = on; btn.textContent = on ? 'กำลังบันทึก…' : label; }
  function maxDate(list){ return list.reduce(function(m, d){ return d.sent_on > m ? d.sent_on : m; }, ''); }

  // ---------- Modal: รับเข้าเป็น Batch ----------
  var rvModal = $('pd-recv-modal'), rvSlips = [], rvDateReset = dateField($('rv-date'));
  bindModal(rvModal);
  // เลขตัวอย่าง — เลขจริงออกโดยฐานข้อมูลตอนบันทึก (PB-YYMM-NNN ตามเดือนของวันที่รับ)
  function rvPreview(){
    var d = $('rv-date').value;
    if (!d) { $('rv-no').value = ''; return; }
    var pre = 'PB-' + d.slice(2, 4) + d.slice(5, 7) + '-', max = 0;
    D.batches.forEach(function(b){ var m = /^PB-(\d{4})-(\d+)$/.exec(b.batch_id || ''); if (m && 'PB-' + m[1] + '-' === pre) max = Math.max(max, +m[2]); });
    var seq = String(max + 1); while (seq.length < 3) seq = '0' + seq;
    $('rv-no').value = pre + seq;
  }
  function rvItems(){
    return [].map.call($('rv-items').querySelectorAll('[data-key]'), function(row){
      var inp = row.querySelector('input');
      return {key: row.getAttribute('data-key'), got: intOf(inp), raw: inp.value.trim()};
    });
  }
  function rvSummary(){
    var sent = 0, got = 0;
    rvSlips.forEach(function(d){ sent += +d.sent_bottles || 0; });
    rvItems().forEach(function(it){ got += it.got || 0; });
    var lost = sent - got;
    $('rv-summary').textContent = 'Batch นี้: ' + n(rvSlips.length) + ' ใบ · รับจริง ' + n(got) + ' จากที่ส่ง ' + n(sent) + ' ขวด' +
      (lost > 0 ? ' · เสียระหว่างรับ ' + n(lost) + ' ขวด' : '');
  }
  $('rv-date').addEventListener('change', rvPreview); $('rv-date').addEventListener('input', rvPreview);
  ['input', 'change'].forEach(function(t){ $('rv-items').addEventListener(t, rvSummary); });
  function openReceive(){
    rvSlips = selectedSlips(); if (!rvSlips.length) return;
    $('pd-recv-form').reset(); $('rv-error').textContent = '';
    rvDateReset(maxDate(rvSlips)); rvPreview();
    $('rv-items').innerHTML = '<div class="pd-recv-head"><span>ใบส่งมอบ / Lot</span><span class="num">ส่ง</span><span>รับจริง</span></div>' +
      rvSlips.map(function(d){
        return '<div class="pd-recv-row" data-key="' + esc(keyOf(d)) + '"><div class="pd-recv-src"><b>' + esc(d.delivery_no) + '</b>' +
          '<span>' + esc(d.lot_id) + ' · ' + esc(varietyName(d.lot_id)) + ' · ' + posText(d) + ' · ส่ง ' + dmy(d.sent_on) + '</span></div>' +
          '<span class="num pd-recv-sent">' + n(d.sent_bottles) + '</span>' +
          '<input type="number" min="1" max="' + esc(d.sent_bottles) + '" step="1" inputmode="numeric" value="' + esc(d.sent_bottles) +
          '" aria-label="จำนวนที่รับจริง ' + esc(d.delivery_no) + '"></div>';
      }).join('');
    rvSummary();
    rvModal.hidden = false; $('rv-date').focus();
  }
  $('pd-receive-btn').addEventListener('click', openReceive);
  $('rv-save').addEventListener('click', function(){
    var d = $('rv-date').value, items = rvItems(), minD = maxDate(rvSlips);
    var bySlip = {}; rvSlips.forEach(function(x){ bySlip[keyOf(x)] = x; });
    var bad = items.filter(function(it){ return !it.got || it.got > +bySlip[it.key].sent_bottles; })[0];
    var err = !d ? 'กรุณาระบุวันที่รับ' : d > today() ? 'วันที่รับต้องไม่เกินวันนี้' : d < minD ? 'วันที่รับต้องไม่ก่อนวันที่ส่ง (' + dmy(minD) + ')' :
      bad ? (!bad.got ? 'ใบ ' + bySlip[bad.key].delivery_no + ': จำนวนที่รับต้องเป็นจำนวนเต็มมากกว่า 0 (ถ้าไม่รับเลยให้ใช้ "ตีกลับ")'
        : 'ใบ ' + bySlip[bad.key].delivery_no + ': รับได้ไม่เกินที่ส่ง (' + n(bySlip[bad.key].sent_bottles) + ' ขวด)') : '';
    $('rv-error').textContent = err; if (err) return;
    var btn = $('rv-save'); saving(btn, true);
    sb.rpc('prod_receive', {p_email: me.email, p_bu: BU, p_received_on: d, p_note: $('rv-note').value.trim() || null,
      p_items: items.map(function(it){ var s = bySlip[it.key]; return {delivery_no: s.delivery_no, lot_id: s.lot_id, received: it.got}; })}).then(function(r){
      saving(btn, false, 'รับเข้าเป็น Batch');
      if (r.error) throw r.error;
      rvModal.hidden = true; selected = {};
      toast('รับเข้า Batch ' + r.data.batch_id + ' แล้ว · ' + n(r.data.received) + ' ขวด' + (r.data.backdated ? ' (บันทึกย้อนหลัง)' : ''));
      return loadData();
    }).catch(function(e){ saving(btn, false, 'รับเข้าเป็น Batch'); $('rv-error').textContent = errText(e); });
  });

  // ---------- Modal: ตีกลับ ----------
  var rjModal = $('pd-rej-modal'), rjSlip = null, rjDateReset = dateField($('rj-date'));
  bindModal(rjModal);
  $('rj-reason').innerHTML = opt('', '— เลือกเหตุผล —') + REJECT_REASONS.map(function(r){ return opt(r, r); }).join('');
  function rjSync(){ $('rj-note-req').hidden = !/^อื่นๆ/.test($('rj-reason').value); }
  $('rj-reason').addEventListener('change', rjSync);
  function openReject(d){
    rjSlip = d;
    $('pd-rej-form').reset(); $('rj-error').textContent = '';
    $('rj-no').value = d.delivery_no;
    rjDateReset(d.sent_on); rjSync();
    $('rj-summary').textContent = n(d.sent_bottles) + ' ขวดจะกลับไปที่ Lot ' + d.lot_id + ' (' + (d.cycle || 'C0') + ' ขั้นที่ ' + stepLabel(d.from_step) + ') ฝั่ง R&D';
    rjModal.hidden = false; $('rj-reason').focus();
  }
  $('rj-save').addEventListener('click', function(){
    var d = $('rj-date').value, r = $('rj-reason').value, note = $('rj-note').value.trim();
    var err = !d ? 'กรุณาระบุวันที่' : d > today() ? 'วันที่ต้องไม่เกินวันนี้' : d < rjSlip.sent_on ? 'วันที่ตีกลับต้องไม่ก่อนวันที่ส่ง (' + dmy(rjSlip.sent_on) + ')' :
      !r ? 'กรุณาเลือกเหตุผลที่ตีกลับ' : /^อื่นๆ/.test(r) && !note ? 'กรุณาระบุเหตุผลในหมายเหตุ' : '';
    $('rj-error').textContent = err; if (err) return;
    var reason = /^อื่นๆ/.test(r) ? note : r + (note ? ' — ' + note : '');
    var btn = $('rj-save'); saving(btn, true);
    sb.rpc('prod_reject', {p_email: me.email, p_bu: BU, p_delivery_no: rjSlip.delivery_no, p_lot: rjSlip.lot_id, p_on: d, p_reason: reason}).then(function(res){
      saving(btn, false, 'ตีกลับ');
      if (res.error) throw res.error;
      rjModal.hidden = true; delete selected[keyOf(rjSlip)];
      toast('ตีกลับ ' + rjSlip.delivery_no + ' แล้ว · ' + n(res.data.returned) + ' ขวดกลับ R&D' + (res.data.reopened ? ' (เปิด Lot กลับให้แล้ว)' : ''));
      return loadData();
    }).catch(function(e){ saving(btn, false, 'ตีกลับ'); $('rj-error').textContent = errText(e); });
  });

  // ---------- เริ่ม ----------
  var saved = load(EMAIL_KEY);
  if (saved) enter(saved, true); else showGate('');
})();
