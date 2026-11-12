/* production.js — หน้ากรอกข้อมูล Production (/production/) BU102
   - เข้าระบบ: บัญชีเว็บ อีเมล + รหัสผ่าน (../entry/staff-auth.js — session เดียวกับหน้าหลัก) → RPC prod_whoami (ต้องมี Role prod_entry)
   - ภาพรวม: ใบส่งมอบจาก R&D ที่ "รอ Production ยืนยันรับ" + ตาราง Batch (prod_batches) + ใบที่ตีกลับ
   - รับเข้า: เลือกได้หลายใบ (ข้าม Lot ได้) → RPC prod_receive เข้า Batch ใหม่ (PB-YYMM-NNN) หรือเติมเข้า Batch ที่มีอยู่
     1 ใบแบ่งรับได้หลายครั้ง/หลาย Batch (prod_receipts, migration 0022) — ใบที่รับไม่ครบเป็น "รับบางส่วน" จนรับครบ หรือผู้รับ "ปิดใบ"
     ใบที่ปิดแล้ว: ส่วนที่ไม่ได้รับ = ของเสียตอนรับ (ไม่คืน R&D)
   - ตีกลับ: RPC prod_reject ทั้งใบพร้อมเหตุผล → ขวดกลับไปที่ขั้นเดิมของ Lot ฝั่ง R&D (ledger ของ LAB ไม่นับใบที่ 'ตีกลับ')
   - ใบส่งมอบเดิม (ก่อนมีหน้านี้) ที่ถือว่ารับแล้วแต่ไม่มี Batch แสดงในตาราง Batch เป็นแถว "ข้อมูลเดิม" แยกตามใบ */
(function(){
  var staff = window.pslStaff;
  if (!staff) return;
  var sb = staff.client;
  var BU = 'BU102';
  var PENDING = 'รอ Production ยืนยันรับ', PARTIAL = 'Production รับบางส่วน', RECEIVED = 'Production รับแล้ว', REJECTED = 'ตีกลับ';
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
    if (/prod_whoami|prod_check_email|prod_receive|prod_close_slip|prod_receipts|prod_reject|prod_batches|batch_id|schema cache|does not exist/i.test(m)) return 'ระบบ Production ยังไม่เปิดใช้ในฐานข้อมูล — ติดต่อผู้ดูแลระบบ';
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

  // ---------- เข้าระบบ ----------
  // header/เมนูซ้ายโชว์เฉพาะตอนเข้าระบบแล้ว (แบบเดียวกับหน้า LAB)
  function setShell(on){
    $('pd-user').hidden = !on; $('pd-sidebar').hidden = !on; $('pd-hamburger').hidden = !on;
    if (!on) $('pd-portal-link').hidden = true;
    closeUserMenu(); closeNav();
  }
  function closeUserMenu(){ $('pd-user-menu').hidden = true; $('pd-user-btn').setAttribute('aria-expanded', 'false'); }
  function closeNav(){ $('pd-sidebar').classList.remove('is-open'); $('pd-hamburger').setAttribute('aria-expanded', 'false'); }
  $('pd-user-btn').addEventListener('click', function(ev){
    ev.stopPropagation();
    var open = $('pd-user-menu').hidden;
    $('pd-user-menu').hidden = !open; $('pd-user-btn').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('pd-hamburger').addEventListener('click', function(){
    var open = !$('pd-sidebar').classList.contains('is-open');
    $('pd-sidebar').classList.toggle('is-open', open); $('pd-hamburger').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('pd-sidebar').addEventListener('click', function(ev){ if (ev.target.closest('a')) closeNav(); });
  document.addEventListener('click', function(ev){ if (!$('pd-user').contains(ev.target)) closeUserMenu(); });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape') { closeUserMenu(); closeNav(); } });

  function showGate(msg){
    me = null;
    setShell(false);
    $('pd-loading').hidden = true; $('pd-app').hidden = true;
    staff.mountGate($('pd-gate'), {title: 'เข้าหน้ากรอกข้อมูล Production', team: 'prod', bu: BU, message: msg,
      intro: 'เข้าสู่ระบบด้วยบัญชีผู้ใช้ (อีเมลและรหัสผ่าน) — ทุกการบันทึกจะเก็บชื่อของคุณเป็นผู้บันทึก',
      onSignedIn: function(){ enter(); }});
  }
  function enter(){
    return sb.rpc('prod_whoami', {p_bu: BU}).then(function(r){
      if (r.error) throw r.error;
      me = {email: r.data.email, name: r.data.name};
      // บรรทัดล่างของชิปผู้ใช้ = ตำแหน่งที่ Admin กรอก (ไม่กรอก = ชื่อทีม / บัญชีผู้ใช้)
      $('pd-who-name').textContent = me.name; $('pd-who-pos').textContent = r.data.staff ? staff.positionOf(r.data) : (r.data.position || 'บัญชีผู้ใช้');
      $('pd-menu-name').textContent = me.name; $('pd-menu-sub').textContent = me.email;
      setShell(true);
      // ลิงก์กลับ Portal: โชว์เมื่อบัญชีนี้เข้า LAB ได้ด้วย (Portal มีให้เลือก 2 หน้า)
      sb.rpc('lab_whoami', {p_bu: BU}).then(function(x){ portalOk = !x.error && !!me; syncPortalLink(); }, function(){});
      $('pd-gate').hidden = true; $('pd-loading').hidden = true; $('pd-app').hidden = false;
      return loadData();
    }).catch(function(e){ showGate(errText(e)); });
  }
  $('pd-switch-btn').addEventListener('click', function(){ staff.signOut('manual'); });
  $('pd-profile-btn').addEventListener('click', function(){ closeUserMenu(); if (window.pslOpenProfile) window.pslOpenProfile(); });
  window.addEventListener('psl-profile-changed', function(ev){
    var nm = ev.detail && ev.detail.display_name; if (!nm) return;
    if (me) me.name = nm; $('pd-who-name').textContent = nm; $('pd-menu-name').textContent = nm;
  });
  staff.onSignedOut(function(reason){
    document.querySelectorAll('.modal-overlay').forEach(function(m){ m.hidden = true; });
    location.hash = ''; showGate(staff.reasonText(reason));
  });

  // ---------- ข้อมูล ----------
  function loadData(){
    var T = ['rnd_varieties', 'rnd_lots', 'rnd_deliveries', 'prod_batches', 'prod_receipts'];
    var names = Promise.all(['process_roles', 'process_zones', 'process_nodes'].map(function(t){
      return sb.from(t).select('*').eq('bu', BU).then(function(r){ if (r.error) throw r.error; return r.data || []; });
    })).then(function(r){ return stageNamesFrom(r[0], r[1], r[2]); }, function(){ return {}; });
    return Promise.all(T.map(fetchAll).concat([names])).then(function(res){
      D = {varieties: res[0], lots: res[1], deliveries: res[2], batches: res[3], receipts: res[4]};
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
    // การรับแต่ละครั้ง (prod_receipts) รวมต่อใบ — got = รับแล้วสะสม, left = ยังไม่ได้รับ
    var bySlip = {};
    D.receipts.forEach(function(r){ (bySlip[r.delivery_no + '|' + r.lot_id] = bySlip[r.delivery_no + '|' + r.lot_id] || []).push(r); });
    D.deliveries.forEach(function(d){
      d._rc = bySlip[keyOf(d)] || [];
      d._got = d._rc.reduce(function(s, r){ return s + (+r.received || 0); }, 0);
      d._left = Math.max(0, (+d.sent_bottles || 0) - d._got);
    });
    PEND = D.deliveries.filter(function(d){ return d.status === PENDING || d.status === PARTIAL; }).sort(sortSent);
    REJ = D.deliveries.filter(function(d){ return d.status === REJECTED; }).sort(function(a, b){ return sortSent(b, a); });
    // ใบที่ไม่อยู่ในรายการรอรับแล้ว ตัดออกจากที่เลือกไว้
    var keep = {}; PEND.forEach(function(d){ if (selected[keyOf(d)]) keep[keyOf(d)] = true; }); selected = keep;
    var SLIP = {}; D.deliveries.forEach(function(d){ SLIP[keyOf(d)] = d; });
    var byBatch = {};
    D.receipts.forEach(function(r){ (byBatch[r.batch_id] = byBatch[r.batch_id] || []).push(r); });
    BATCHES = D.batches.map(function(b){
      var rc = (byBatch[b.batch_id] || []).sort(function(x, y){ return x.received_on < y.received_on ? -1 : x.received_on > y.received_on ? 1 : x.id - y.id; });
      var slips = [];
      rc.forEach(function(r){ var d = SLIP[r.delivery_no + '|' + r.lot_id]; if (d && slips.indexOf(d) < 0) slips.push(d); });
      var last = rc.reduce(function(m, r){ return r.received_on > m ? r.received_on : m; }, b.received_on || '');
      return {id: b.batch_id, batch: b, legacy: false, received_on: b.received_on, last_on: last, receiver: b.receiver, slips: slips, receipts: rc,
              got: rc.reduce(function(s, r){ return s + (+r.received || 0); }, 0)};
    });
    // ข้อมูลเดิม: รับแล้วแต่ไม่มี Batch/การรับ (ก่อนมีหน้านี้) — 1 แถวต่อใบ
    D.deliveries.filter(function(d){ return d.status === RECEIVED && !d._rc.length; }).forEach(function(d){
      var got = d.received_bottles != null ? +d.received_bottles : +d.sent_bottles;
      BATCHES.push({id: null, legacy: true, received_on: d.received_on || d.sent_on, last_on: d.received_on || d.sent_on, receiver: d.receiver,
                    slips: [d], receipts: [], got: got || 0});
    });
    BATCHES.sort(function(a, b){
      return a.last_on < b.last_on ? 1 : a.last_on > b.last_on ? -1 : (a.id || '') < (b.id || '') ? 1 : -1;
    });
  }
  // ใบที่ปิดแล้ว: ส่วนที่ส่งแต่ไม่ได้รับ = เสียตอนรับ
  function lostOf(d){
    if (d.status !== RECEIVED) return 0;
    var got = d._rc.length ? d._got : (d.received_bottles != null ? +d.received_bottles : +d.sent_bottles);
    return Math.max(0, (+d.sent_bottles || 0) - got);
  }

  // ---------- การ์ดสรุป ----------
  function tile(label, value, sub, cls){
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + label + '</span></div>' +
      '<div class="rr-sum-value ' + (cls || 'is-plain') + '">' + value + '</div><p class="stat-sub">' + sub + '</p></div>';
  }
  function renderStats(){
    var pendBottles = PEND.reduce(function(s, d){ return s + d._left; }, 0);
    var partial = PEND.filter(function(d){ return d.status === PARTIAL; }).length;
    var ym = today().slice(0, 7), mon = TH_MONTH[+ym.slice(5, 7) - 1];
    var monthRc = D.receipts.filter(function(r){ return (r.received_on || '').slice(0, 7) === ym; });
    var monthLegacy = BATCHES.filter(function(b){ return b.legacy && (b.received_on || '').slice(0, 7) === ym; });
    var monthGot = monthRc.reduce(function(s, r){ return s + (+r.received || 0); }, 0) + monthLegacy.reduce(function(s, b){ return s + b.got; }, 0);
    var real = BATCHES.filter(function(b){ return !b.legacy; }), legacy = BATCHES.length - real.length;
    var allGot = BATCHES.reduce(function(s, b){ return s + b.got; }, 0);
    var closed = D.deliveries.filter(function(d){ return d.status === RECEIVED; });
    var sentClosed = closed.reduce(function(s, d){ return s + (+d.sent_bottles || 0); }, 0);
    var lost = closed.reduce(function(s, d){ return s + lostOf(d); }, 0);
    var last = BATCHES.length ? BATCHES[0].last_on : null;   // เรียงวันที่รับล่าสุดใหม่ → เก่าแล้ว
    $('pd-stats').innerHTML =
      tile('ใบส่งมอบรอตรวจรับ', n(PEND.length) + ' ใบ', 'รอรับอีก ' + n(pendBottles) + ' ขวด' + (partial ? ' · รับบางส่วนแล้ว ' + n(partial) + ' ใบ' : ''), PEND.length ? 'is-pending' : 'is-plain') +
      tile('รับเข้าเดือนนี้', n(monthGot) + ' ขวด / ' + mon, (monthRc.length || monthLegacy.length) ? n(monthRc.length + monthLegacy.length) + ' ครั้งที่รับ' + (monthLegacy.length ? ' (รวมข้อมูลเดิม)' : '')
        : (last ? 'ยังไม่มีรับเข้าเดือนนี้ · รับล่าสุด ' + dmy(last) : 'ยังไม่มีการรับเข้า')) +
      tile('รับเข้าทั้งหมด', n(allGot) + ' ขวด', n(real.length) + ' Batch' + (legacy ? ' + ข้อมูลเดิม ' + n(legacy) + ' ใบ' : '')) +
      tile('เสียระหว่างรับ', n(lost) + ' ขวด', sentClosed ? 'ส่วนที่ไม่ได้รับของใบที่ปิดแล้ว (' + (Math.round(lost / sentClosed * 1000) / 10) + '% ของที่ส่ง)' : 'ส่วนที่ไม่ได้รับของใบที่ปิดแล้ว', lost ? 'is-fail' : 'is-plain');
  }

  // ---------- ตัวกรอง ----------
  function fillFilters(){
    var keep = {v: $('pd-f-variety').value, bv: $('pd-bf-variety').value, bm: $('pd-bf-month').value};
    var pv = {}, bv = {}, months = {};
    PEND.forEach(function(d){ pv[varietyName(d.lot_id)] = 1; });
    BATCHES.forEach(function(b){
      b.slips.forEach(function(d){ bv[varietyName(d.lot_id)] = 1; });
      (b.receipts.length ? b.receipts.map(function(r){ return r.received_on; }) : [b.received_on]).forEach(function(x){ if (x) months[x.slice(0, 7)] = 1; });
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
        '<td>' + dmy(d.sent_on) + '</td><td class="num"><b>' + n(d.sent_bottles) + '</b>' +
        (d.status === PARTIAL ? '<span class="pd-sub">รับแล้ว ' + n(d._got) + ' · รอรับ ' + n(d._left) + '</span>' : '') + '</td>' +
        '<td>' + (d.status === PARTIAL ? '<span class="rr-pill is-wip">รับบางส่วน</span>' : '<span class="rr-pill">รอตรวจรับ</span>') + '</td>' +
        '<td>' + esc(d.sender || '—') + '</td>' +
        '<td class="pd-act">' + (d.status === PARTIAL ? '<button type="button" class="adm-link" data-close-slip>ปิดใบ</button>'
          : '<button type="button" class="adm-link is-danger" data-reject>ตีกลับ</button>') + '</td></tr>';
    }).join('') : '<tr><td colspan="10"><div class="adm-empty">' + (PEND.length ? 'ไม่พบใบส่งมอบที่ตรงกับตัวกรอง' : 'ไม่มีใบส่งมอบรอตรวจรับ — R&D ส่งมอบจากหน้า LAB แล้วจะขึ้นที่นี่') + '</div></td></tr>';
    var allOn = rows.length && rows.every(function(d){ return selected[keyOf(d)]; });
    $('pd-check-all').checked = !!allOn;
    $('pd-check-all').indeterminate = !allOn && rows.some(function(d){ return selected[keyOf(d)]; });
    $('pd-check-all').disabled = !rows.length;
    syncSelected();
  }
  function selectedSlips(){ return PEND.filter(function(d){ return selected[keyOf(d)]; }); }
  function syncSelected(){
    var s = selectedSlips(), b = s.reduce(function(x, d){ return x + d._left; }, 0);
    $('pd-selected').textContent = s.length ? 'เลือกแล้ว ' + n(s.length) + ' ใบ · รอรับ ' + n(b) + ' ขวด' : '';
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
    if (ev.target.closest('[data-close-slip]')) { openCloseSlip(d); return; }
    if (selected[k]) delete selected[k]; else selected[k] = true;   // คลิกที่แถวหรือ checkbox = สลับเลือก
    renderPending();
  });

  // ---------- ตาราง: Batch / ตีกลับ ----------
  function lotsText(b){
    if (!b.slips.length) return '—';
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
      if (fm && !(b.receipts.length ? b.receipts.some(function(r){ return (r.received_on || '').slice(0, 7) === fm; }) : (b.received_on || '').slice(0, 7) === fm)) return false;
      if (fv && !b.slips.some(function(d){ return varietyName(d.lot_id) === fv; })) return false;
      if (q) {
        var hay = (b.id || 'ข้อมูลเดิม') + ' ' + b.slips.map(function(d){ return d.delivery_no + ' ' + d.lot_id + ' ' + varietyName(d.lot_id); }).join(' ');
        if (hay.toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    });
    $('pd-batch-tab').textContent = 'ตาราง Batch กล้าไผ่ (' + n(BATCHES.length) + ')';
    var head = '<tr><th>รหัส Batch</th><th>วันที่สร้าง</th><th>รับล่าสุด</th><th>ใบส่งมอบ / Lot</th><th>สายพันธุ์</th>' +
      '<th class="num">ครั้งที่รับ</th><th class="num">ขวดที่รับเข้า</th><th>ผู้สร้าง Batch</th></tr>';
    $('pd-batches-body').innerHTML = '<table class="rev-table lab-route-table"><thead>' + head + '</thead><tbody>' + (rows.length ? rows.map(function(b){
      var id = b.legacy ? 'ข้อมูลเดิม<span class="lab-note">' + esc(b.slips[0].delivery_no) + ' · ก่อนมีหน้านี้ ถือว่ารับแล้ว</span>'
        : '<b>' + esc(b.id) + '</b>' + (b.batch.backdated ? '<span class="lab-note">บันทึกย้อนหลัง</span>' : '');
      return '<tr' + (b.legacy ? '' : ' class="lab-row" tabindex="0" data-batch="' + esc(b.id) + '" title="ดูรายละเอียด Batch"') + '>' +
        '<td>' + id + '</td><td>' + dmy(b.received_on) + '</td><td>' + dmy(b.last_on) + '</td><td>' + lotsText(b) + '</td><td>' + varietiesText(b) + '</td>' +
        '<td class="num big">' + (b.legacy ? '1' : n(b.receipts.length)) + '</td><td class="num big">' + n(b.got) + '</td>' +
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
    $('pd-batch-meta').innerHTML = '<span>สร้างเมื่อ <b>' + dmy(b.received_on) + '</b>' + (bt.backdated ? ' <span class="adm-dirty">บันทึกย้อนหลัง</span>' : '') + '</span>' +
      '<span>ผู้สร้าง <b>' + esc(b.receiver || '—') + '</b></span>' +
      (bt.created_at ? '<span>บันทึกเมื่อ <b>' + fmtTime(bt.created_at) + '</b></span>' : '') +
      (bt.note ? '<span>หมายเหตุ <b>' + esc(bt.note) + '</b></span>' : '');
    $('pd-batch-facts').innerHTML =
      tile('ขวดที่รับเข้า', n(b.got) + ' ขวด', 'ขวดตั้งต้นของ Batch นี้') +
      tile('ครั้งที่รับ', n(b.receipts.length) + ' ครั้ง', b.last_on && b.last_on !== b.received_on ? 'รับล่าสุด ' + dmy(b.last_on) : 'รับวันเดียว') +
      tile('ใบส่งมอบ', n(b.slips.length) + ' ใบ', 'จาก ' + n(lots.length) + ' Lot ของ R&amp;D') +
      tile('สายพันธุ์', n(varietiesText(b).split(', ').filter(Boolean).length) + ' สายพันธุ์', varietiesText(b) || '—');
    $('pd-batch-body').innerHTML = '<table class="rev-table lab-route-table"><thead><tr><th>วันที่รับ</th><th>เลขที่ใบส่งมอบ</th><th>รหัส Lot</th><th>สายพันธุ์</th>' +
      '<th>Cycle · ขั้น</th><th class="num">รับครั้งนี้</th><th>สถานะใบ (รับรวม / ส่ง)</th><th>ผู้รับ</th></tr></thead><tbody>' +
      b.receipts.map(function(r){
        var d = b.slips.filter(function(x){ return x.delivery_no === r.delivery_no && x.lot_id === r.lot_id; })[0] || {};
        var nm = d.lot_id ? posTitle(d) : '', lost = d.lot_id ? lostOf(d) : 0;
        var st = d.status === PARTIAL ? '<span class="rr-pill is-wip">รับบางส่วน</span>' : '<span class="rr-pill is-ok">ปิดใบแล้ว</span>';
        return '<tr><td>' + dmy(r.received_on) + (r.backdated ? '<span class="lab-note">บันทึกย้อนหลัง</span>' : '') + '</td>' +
          '<td><b>' + esc(r.delivery_no) + '</b></td><td>' + esc(r.lot_id) + '</td><td>' + esc(varietyName(r.lot_id)) + '</td>' +
          '<td>' + (d.lot_id ? posText(d) : '—') + (nm ? '<span class="lab-note">' + esc(nm) + '</span>' : '') + '</td>' +
          '<td class="num big">' + n(r.received) + '</td>' +
          '<td>' + st + '<span class="lab-note">' + n(d._got || 0) + ' / ' + n(d.sent_bottles || 0) + ' ขวด' +
            (lost ? ' · เสียตอนรับ ' + n(lost) : '') + '</span></td>' +
          '<td>' + esc(r.receiver || '—') + (r.note ? '<span class="lab-note">' + esc(r.note) + '</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function route(keepScroll){
    var m = /^#batch\/(.+)$/.exec(location.hash);
    $('pd-overview').hidden = !!m; $('pd-batch').hidden = !m;
    if (m) renderBatch(decodeURIComponent(m[1]));
    else { CUR = null; renderStats(); renderPending(); renderBatches(); renderRejects(); }
    syncPortalLink();
    if (!keepScroll) window.scrollTo(0, 0);
  }
  // ลิงก์กลับ Portal เฉพาะหน้าภาพรวม — หน้ารายละเอียด Batch มีปุ่มกลับของตัวเอง ให้เหลือปุ่มย้อนกลับปุ่มเดียว
  var portalOk = false;
  function syncPortalLink(){
    $('pd-portal-link').hidden = !portalOk || !me || /^#batch\//.test(location.hash);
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
  // เลขตัวอย่างของ Batch ใหม่ — เลขจริงออกโดยฐานข้อมูลตอนบันทึก (PB-YYMM-NNN ตามเดือนของวันที่รับ)
  function newBatchNo(d){
    if (!d) return '';
    var pre = 'PB-' + d.slice(2, 4) + d.slice(5, 7) + '-', max = 0;
    D.batches.forEach(function(b){ var m = /^PB-(\d{4})-(\d+)$/.exec(b.batch_id || ''); if (m && 'PB-' + m[1] + '-' === pre) max = Math.max(max, +m[2]); });
    var seq = String(max + 1); while (seq.length < 3) seq = '0' + seq;
    return pre + seq;
  }
  // "รับเข้า Batch": สร้างใหม่ (ค่าเริ่มต้น) หรือเติมเข้า Batch ที่มีอยู่แล้ว (ใหม่ → เก่า)
  function rvBatchOptions(){
    var keep = $('rv-batch').value, no = newBatchNo($('rv-date').value);
    $('rv-batch').innerHTML = opt('', 'สร้าง Batch ใหม่' + (no ? ' · ' + no : '')) +
      BATCHES.filter(function(b){ return !b.legacy; }).map(function(b){
        return opt(b.id, 'เติมเข้า ' + b.id + ' · รับแล้ว ' + n(b.got) + ' ขวด · สร้าง ' + dmy(b.received_on), b.id === keep);
      }).join('');
    rvBatchHint();
  }
  function rvBatchHint(){
    var v = $('rv-batch').value;
    $('rv-batch-hint').textContent = v ? 'ขวดที่รับครั้งนี้จะรวมเข้า Batch ' + v + ' ที่มีอยู่แล้ว' : 'ระบบออกเลข Batch ใหม่ให้ตามเดือนของวันที่รับ';
    $('rv-save').textContent = v ? 'รับเข้า ' + v : 'รับเข้าเป็น Batch ใหม่';
  }
  function rvItems(){
    return [].map.call($('rv-items').querySelectorAll('[data-key]'), function(row){
      var inp = row.querySelector('input[type="number"]'), cl = row.querySelector('input[type="checkbox"]');
      return {key: row.getAttribute('data-key'), got: intOf(inp), raw: inp.value.trim(), close: cl.checked, row: row};
    });
  }
  function rvSync(){
    var bySlip = {}; rvSlips.forEach(function(x){ bySlip[keyOf(x)] = x; });
    var got = 0, left = 0, closing = 0, lost = 0;
    rvItems().forEach(function(it){
      var d = bySlip[it.key], g = it.got || 0, full = g >= d._left, cl = it.row.querySelector('input[type="checkbox"]');
      // รับครบส่วนที่เหลือ = ปิดใบเอง; รับไม่ครบ = เลือกได้ว่าจะรอรับส่วนที่เหลือ หรือปิดใบ (ส่วนที่เหลือ = เสียตอนรับ)
      // ติ๊กอัตโนมัติตอนรับครบ (data-auto) — ลดจำนวนลงแล้วเอาออกเอง ให้ผู้รับเป็นคนเลือกปิดใบเองเสมอ
      if (full) { cl.checked = true; cl.setAttribute('data-auto', '1'); }
      else if (cl.getAttribute('data-auto')) { cl.checked = false; cl.removeAttribute('data-auto'); }
      cl.disabled = full;
      it.row.querySelector('.pd-recv-left').textContent = full ? 'รับครบ — ปิดใบ' : cl.checked ? 'ปิดใบ · เสียตอนรับ ' + n(d._left - g) + ' ขวด' : 'รอรับอีก ' + n(d._left - g) + ' ขวด';
      got += g;
      if (full || cl.checked) { closing++; lost += Math.max(0, d._left - g); } else left += d._left - g;
    });
    $('rv-summary').textContent = 'รับครั้งนี้ ' + n(got) + ' ขวด จาก ' + n(rvSlips.length) + ' ใบ' +
      (left ? ' · ยังรอรับอีก ' + n(left) + ' ขวด' : '') + (closing ? ' · ปิดใบ ' + n(closing) + ' ใบ' : '') + (lost ? ' · เสียตอนรับ ' + n(lost) + ' ขวด' : '');
  }
  $('rv-date').addEventListener('change', rvBatchOptions); $('rv-date').addEventListener('input', rvBatchOptions);
  $('rv-batch').addEventListener('change', rvBatchHint);
  ['input', 'change'].forEach(function(t){ $('rv-items').addEventListener(t, rvSync); });
  function openReceive(){
    rvSlips = selectedSlips(); if (!rvSlips.length) return;
    $('pd-recv-form').reset(); $('rv-error').textContent = '';
    rvDateReset(maxDate(rvSlips)); $('rv-batch').value = ''; rvBatchOptions();
    $('rv-items').innerHTML = '<div class="pd-recv-head"><span>ใบส่งมอบ / Lot</span><span class="num">รอรับ</span><span>รับครั้งนี้</span></div>' +
      rvSlips.map(function(d){
        return '<div class="pd-recv-row" data-key="' + esc(keyOf(d)) + '"><div class="pd-recv-src"><b>' + esc(d.delivery_no) + '</b>' +
          '<span>' + esc(d.lot_id) + ' · ' + esc(varietyName(d.lot_id)) + ' · ' + posText(d) + ' · ส่ง ' + dmy(d.sent_on) + ' ' + n(d.sent_bottles) + ' ขวด' +
          (d._got ? ' · รับแล้ว ' + n(d._got) : '') + '</span><span class="pd-recv-left"></span></div>' +
          '<span class="num pd-recv-sent">' + n(d._left) + '</span>' +
          '<div class="pd-recv-in"><input type="number" min="1" max="' + esc(d._left) + '" step="1" inputmode="numeric" value="' + esc(d._left) +
          '" aria-label="จำนวนที่รับครั้งนี้ ' + esc(d.delivery_no) + '">' +
          '<label class="pd-recv-close"><input type="checkbox"> ปิดใบ</label></div></div>';
      }).join('');
    rvSync();
    rvModal.hidden = false; $('rv-date').focus();
  }
  $('pd-receive-btn').addEventListener('click', openReceive);
  $('rv-save').addEventListener('click', function(){
    var d = $('rv-date').value, items = rvItems(), minD = maxDate(rvSlips), target = $('rv-batch').value;
    var bySlip = {}; rvSlips.forEach(function(x){ bySlip[keyOf(x)] = x; });
    var bad = items.filter(function(it){ return !it.got || it.got > bySlip[it.key]._left; })[0];
    var err = !d ? 'กรุณาระบุวันที่รับ' : d > today() ? 'วันที่รับต้องไม่เกินวันนี้' : d < minD ? 'วันที่รับต้องไม่ก่อนวันที่ส่ง (' + dmy(minD) + ')' :
      bad ? (!bad.got ? 'ใบ ' + bySlip[bad.key].delivery_no + ': จำนวนที่รับต้องเป็นจำนวนเต็มมากกว่า 0' +
          (bySlip[bad.key].status === PENDING ? ' (ถ้าไม่รับเลยให้ใช้ "ตีกลับ")' : '')
        : 'ใบ ' + bySlip[bad.key].delivery_no + ': รับได้อีกไม่เกิน ' + n(bySlip[bad.key]._left) + ' ขวด') : '';
    $('rv-error').textContent = err; if (err) return;
    var label = $('rv-save').textContent, btn = $('rv-save'); saving(btn, true);
    sb.rpc('prod_receive', {p_email: me.email, p_bu: BU, p_received_on: d, p_note: $('rv-note').value.trim() || null, p_batch: target || null,
      p_items: items.map(function(it){ var s = bySlip[it.key]; return {delivery_no: s.delivery_no, lot_id: s.lot_id, received: it.got, close: it.close}; })}).then(function(r){
      saving(btn, false, label);
      if (r.error) throw r.error;
      rvModal.hidden = true; selected = {};
      toast((r.data.new_batch ? 'รับเข้า Batch ใหม่ ' : 'รับเพิ่มเข้า ') + r.data.batch_id + ' แล้ว · ' + n(r.data.received) + ' ขวด' +
        (r.data.backdated ? ' (บันทึกย้อนหลัง)' : ''));
      return loadData();
    }).catch(function(e){ saving(btn, false, label); $('rv-error').textContent = errText(e); });
  });

  // ---------- Modal: ปิดใบที่รับไม่ครบ ----------
  var csModal = $('pd-close-modal'), csSlip = null, csDateReset = dateField($('cs-date'));
  bindModal(csModal);
  function openCloseSlip(d){
    csSlip = d;
    $('pd-close-form').reset(); $('cs-error').textContent = '';
    $('cs-no').value = d.delivery_no + ' · ' + d.lot_id;
    var lastRc = d._rc.reduce(function(m, r){ return r.received_on > m ? r.received_on : m; }, d.sent_on);
    csDateReset(lastRc);
    $('cs-summary').textContent = 'รับแล้ว ' + n(d._got) + ' จากที่ส่ง ' + n(d.sent_bottles) + ' ขวด — อีก ' + n(d._left) + ' ขวดจะนับเป็นของเสียตอนรับ';
    csModal.hidden = false; $('cs-note').focus();
  }
  $('cs-save').addEventListener('click', function(){
    var d = $('cs-date').value, note = $('cs-note').value.trim();
    var err = !d ? 'กรุณาระบุวันที่' : d > today() ? 'วันที่ต้องไม่เกินวันนี้' : d < csSlip.sent_on ? 'วันที่ต้องไม่ก่อนวันที่ส่ง (' + dmy(csSlip.sent_on) + ')' : '';
    $('cs-error').textContent = err; if (err) return;
    var btn = $('cs-save'); saving(btn, true);
    sb.rpc('prod_close_slip', {p_email: me.email, p_bu: BU, p_delivery_no: csSlip.delivery_no, p_lot: csSlip.lot_id, p_on: d, p_note: note || null}).then(function(r){
      saving(btn, false, 'ปิดใบ');
      if (r.error) throw r.error;
      csModal.hidden = true; delete selected[keyOf(csSlip)];
      toast('ปิดใบ ' + csSlip.delivery_no + ' แล้ว · รับรวม ' + n(r.data.received) + ' ขวด · เสียตอนรับ ' + n(r.data.lost) + ' ขวด');
      return loadData();
    }).catch(function(e){ saving(btn, false, 'ปิดใบ'); $('cs-error').textContent = errText(e); });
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
  staff.ready().then(function(s){ if (s) enter(); else if ($('pd-gate').hidden) showGate(''); });
})();
