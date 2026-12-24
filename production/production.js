/* production.js — หน้ากรอกข้อมูล Production (/production/) BU102 — โครงหน้า + เข้าระบบ + "รับจาก R&D"
   - เข้าระบบ: บัญชีเว็บ อีเมล + รหัสผ่าน (../entry/staff-auth.js) → RPC prod_whoami (ต้องมี Role prod_entry; can_approve = prod_approve)
   - รับจาก R&D (route '' ): ใบส่งมอบที่รอรับ → "รับเข้าเป็น Batch" (RPC prod_receive_rnd, migration 0047) = ตรวจรับ (ผ่าน/ไม่ผ่าน/ปิดใบ)
     → Batch "รอเปลี่ยนขวด" (kind in_rnd) จำนวน = ผ่านเกณฑ์ (ไม่ผ่าน = เสียตอนรับ); การเปลี่ยนขวด/แยกเนื้อเยื่อบันทึกทยอยทีหลังที่หน้า Batch
     (prod_convert_rnd ใน nursery.js) — แท็บ "ประวัติการรับเข้า" = แถว prod_receipts (RR-YYMM-NNN) + Batch ที่ตั้งจากการรับนั้น;
     ของที่ค้างในคลังจากก่อน 0046 ยังนำเข้า Batch ได้ที่ปุ่ม "นำของค้างเข้า Batch" ในทะเบียนกล้าไผ่ (nursery.js → prod_batch_from_rnd)
   - ปิดใบที่รับไม่ครบ (prod_close_slip) / ตีกลับทั้งใบ (prod_reject) เหมือนเดิม
   - หน้าอื่น (รับจาก Supplier / ทะเบียนกล้าไผ่ / รายละเอียด Batch / สต็อกวัสดุ / เบิกใช้วัสดุ) อยู่ใน nursery.js ผ่าน window.pslProd
   - Batch ช่วงทดสอบเดิม (prod_receive รับแล้วเป็น Batch ทันที, ก่อน 0038) = prod_batches.kind 'legacy' */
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
  var me = null, D = null, SIG = {};
  var LOTS = {}, VARS = {};
  var PEND = [], REJ = [], STOCK = [];
  var selected = {};       // ใบส่งมอบที่ติ๊ก: key "delivery_no|lot_id" → true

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
    if (/prod_whoami|prod_receive_|prod_intake_rnd|prod_close_slip|prod_receipts|prod_reject|prod_batches|prod_supplier_intakes|prod_batch_|prod_po|prod_purchase|prod_material|prod_requisitions|schema cache|does not exist/i.test(m)) return 'ระบบ Production ยังไม่เปิดใช้ในฐานข้อมูล — ติดต่อผู้ดูแลระบบ';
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
      me = {email: r.data.email, name: r.data.name, canApprove: !!r.data.can_approve, canSoilRecipe: !!r.data.can_soil_recipe, canPo: !!r.data.can_po};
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
    var T = ['rnd_varieties', 'rnd_lots', 'rnd_deliveries', 'prod_batches', 'prod_receipts', 'prod_supplier_intakes', 'prod_batch_sources',
      'prod_batch_events', 'prod_materials', 'prod_requisitions', 'prod_material_moves', 'rnd_media',
      'prod_media_preps', 'prod_soil_recipes', 'prod_soil_preps', 'prod_chem_bottles', 'prod_chem_usage', 'prod_purchase_orders', 'prod_po_lines'];
    var names = Promise.all(['process_roles', 'process_zones', 'process_nodes'].map(function(t){
      return sb.from(t).select('*').eq('bu', BU).then(function(r){ if (r.error) throw r.error; return r.data || []; });
    })).then(function(r){ return stageNamesFrom(r[0], r[1], r[2]); }, function(){ return {}; });
    var sigs = sb.from('prod_receipt_signatures').select('intake_no,signed_by,signed_at').then(function(r){ return r.error ? [] : (r.data || []); }, function(){ return []; });
    return Promise.all(T.map(fetchAll).concat([names, sigs])).then(function(res){
      D = {varieties: res[0], lots: res[1], deliveries: res[2], batches: res[3], receipts: res[4], intakes: res[5], sources: res[6],
           events: res[7], materials: res[8], requisitions: res[9], matMoves: res[10], media: res[11],
           mediaPreps: res[12], soilRecipes: res[13], soilPreps: res[14], bottles: res[15], chemUsage: res[16], pos: res[17], poLines: res[18]};
      NAMES = res[T.length] || {};
      SIG = {}; (res[T.length + 1] || []).forEach(function(x){ SIG[x.intake_no] = x; });
      compute(); fillFilters(); route(true);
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
    // การตรวจรับแต่ละครั้ง (prod_receipts) รวมต่อใบ — got = ตรวจรับแล้วสะสม (ผ่าน + ไม่ผ่านเกณฑ์), left = ยังไม่ได้ตรวจรับ
    var bySlip = {};
    D.receipts.forEach(function(r){ (bySlip[r.delivery_no + '|' + r.lot_id] = bySlip[r.delivery_no + '|' + r.lot_id] || []).push(r); });
    D.deliveries.forEach(function(d){
      d._rc = bySlip[keyOf(d)] || [];
      d._pass = d._rc.reduce(function(s, r){ return s + (+r.received || 0); }, 0);
      d._got = d._rc.reduce(function(s, r){ return s + (+r.received || 0) + (+r.rejected || 0); }, 0);
      d._left = Math.max(0, (+d.sent_bottles || 0) - d._got);
    });
    PEND = D.deliveries.filter(function(d){ return d.status === PENDING || d.status === PARTIAL; }).sort(sortSent);
    REJ = D.deliveries.filter(function(d){ return d.status === REJECTED; }).sort(function(a, b){ return sortSent(b, a); });
    var keep = {}; PEND.forEach(function(d){ if (selected[keyOf(d)]) keep[keyOf(d)] = true; }); selected = keep;
    // สต็อกรับเข้า = แถวตรวจรับที่ยังไม่มี Batch (หลัง 0038) − ที่นำไปตั้ง Batch แล้ว
    var used = {};
    (D.sources || []).forEach(function(x){ if (x.receipt_id != null) used[x.receipt_id] = (used[x.receipt_id] || 0) + (+x.qty || 0) + (+x.lost || 0); });
    STOCK = D.receipts.filter(function(r){ return !r.batch_id && r.intake_no; }).map(function(r){
      var bt = (D.sources || []).filter(function(x){ return x.receipt_id === r.id && x.qty > 0; }).map(function(x){ return x.batch_id; });
      return {r: r, left: Math.max(0, (+r.received || 0) - (used[r.id] || 0)), batches: bt.filter(function(b, i){ return bt.indexOf(b) === i; })};
    }).sort(function(a, b){ return a.r.received_on < b.r.received_on ? 1 : a.r.received_on > b.r.received_on ? -1 : b.r.id - a.r.id; });
  }
  // ใบที่ปิดแล้ว: ส่วนที่ส่งแต่ไม่ผ่านเกณฑ์/ไม่ได้รับ = เสียตอนรับ
  function lostOf(d){
    if (d.status !== RECEIVED) return 0;
    var pass = d._rc.length ? d._pass : (d.received_bottles != null ? +d.received_bottles : +d.sent_bottles);
    return Math.max(0, (+d.sent_bottles || 0) - pass);
  }

  // ---------- การ์ดสรุป ----------
  function tile(label, value, sub, cls, extra){
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + label + '</span></div>' +
      '<div class="rr-sum-value ' + (cls || 'is-plain') + '">' + value + '</div><p class="stat-sub">' + sub + '</p>' + (extra || '') + '</div>';
  }
  document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('[data-pend-page]')) location.hash = 'incoming'; });
  function renderStats(){
    // สรุปเดือนนี้ — รวมทั้งรับจาก R&D (หน่วยขวด) และ Supplier / กล้า Hardening (หน่วยต้น)
    var pendBottles = PEND.reduce(function(s, d){ return s + d._left; }, 0);
    var partial = PEND.filter(function(d){ return d.status === PARTIAL; }).length;
    var ym = today().slice(0, 7), mon = TH_MONTH[+ym.slice(5, 7) - 1];
    var inM = function(d){ return (d || '').slice(0, 7) === ym; };
    var rc = D.receipts.filter(function(r){ return r.intake_no && inM(r.received_on); });
    var sp = (D.intakes || []).filter(function(i){ return inM(i.received_on); });
    var rcPass = rc.reduce(function(s, r){ return s + (+r.received || 0); }, 0), rcRej = rc.reduce(function(s, r){ return s + (+r.rejected || 0); }, 0);
    var spPass = sp.reduce(function(s, i){ return s + (+i.sent_qty || 0) - (+i.rejected || 0); }, 0), spRej = sp.reduce(function(s, i){ return s + (+i.rejected || 0); }, 0);
    var bm = D.batches.filter(function(b){ return (b.kind === 'in_rnd' || b.kind === 'in_sup') && inM(b.received_on); });
    var bmRd = bm.filter(function(b){ return b.kind === 'in_rnd'; }).length;
    var poL = window.pslProdPO ? window.pslProdPO.left() : {po: 0, qty: 0};
    var rej = (rcRej ? n(rcRej) + ' ขวด' : '') + (rcRej && spRej ? ' · ' : '') + (spRej ? n(spRej) + ' ต้น' : '');
    $('pd-stats').innerHTML =
      tile('รายการรับของเดือนนี้ (' + mon + ')', n(rc.length + sp.length) + ' รายการ', (rc.length || sp.length) ? 'R&D ' + n(rc.length) + ' ครั้ง · ' + n(rcPass) + ' ขวด | Supplier / Hardening ' + n(sp.length) + ' ครั้ง · ' + n(spPass) + ' ต้น (ผ่านเกณฑ์)' : 'ยังไม่มีการรับเดือนนี้', (rc.length || sp.length) ? '' : 'is-plain') +
      tile('รายการรอรับ', n(PEND.length + poL.po) + ' รายการ', 'R&D ' + n(PEND.length) + ' ใบ · ' + n(pendBottles) + ' ขวด | Supplier PO ' + n(poL.po) + ' ใบ · ' + n(poL.qty) + ' ต้น', (PEND.length + poL.po) ? 'is-pending' : 'is-plain', '<div><button type="button" class="rr-link-chip" data-pend-page>ดูใบแจ้งของเข้า</button></div>') +
      tile('Batch ที่ตั้งจากการรับเดือนนี้', n(bm.length) + ' Batch', bm.length ? 'รอเปลี่ยนขวด ' + n(bmRd) + ' · รอเปลี่ยนถุง ' + n(bm.length - bmRd) : 'รับแล้วเป็น Batch ทันที') +
      tile('ไม่ผ่านเกณฑ์เดือนนี้', rej || '0', 'นับเป็นของเสียตอนรับ', rej ? 'is-fail' : 'is-plain');
  }

  // ---------- ตัวกรอง ----------
  var ST_OPEN = 'open';   // ค้างรับ = รอรับ + รับบางส่วน (ค่าตั้งต้น)
  var STATUS_OPTS = [[ST_OPEN, 'สถานะ: ค้างรับ'], ['all', 'สถานะ: ทั้งหมด'], [PENDING, 'สถานะ: รอตรวจรับ'], [PARTIAL, 'สถานะ: รับบางส่วน'], [RECEIVED, 'สถานะ: รับแล้ว'], [REJECTED, 'สถานะ: ตีกลับ']];
  function fillFilters(){
    var keep = $('pd-f-variety').value, pv = {};
    D.deliveries.forEach(function(d){ pv[varietyName(d.lot_id)] = 1; });
    $('pd-f-variety').innerHTML = opt('', 'เลือกสายพันธุ์: ทั้งหมด') + Object.keys(pv).sort(function(a, b){ return a.localeCompare(b, 'th'); })
      .map(function(v){ return opt(v, 'เลือกสายพันธุ์: ' + v, v === keep); }).join('');
    var ks = $('pd-f-status').value;
    $('pd-f-status').innerHTML = STATUS_OPTS.map(function(o){ return opt(o[0], o[1], (ks || ST_OPEN) === o[0]); }).join('');
    var km = $('pd-f-month').value, ky = $('pd-f-year').value, ys = {};
    D.deliveries.forEach(function(d){ if (d.sent_on) ys[d.sent_on.slice(0, 4)] = 1; });
    $('pd-f-month').innerHTML = opt('', 'เดือน: ทั้งหมด') + TH_MONTH.map(function(m, i){ var v = String(i + 1); return opt(v, 'เดือน: ' + m, v === km); }).join('');
    $('pd-f-year').innerHTML = opt('', 'ปี: ทั้งหมด') + Object.keys(ys).sort().reverse().map(function(y){ return opt(y, 'ปี: ' + y, y === ky); }).join('');
  }
  function statusPill(d){
    return d.status === PARTIAL ? '<span class="rr-pill is-wip">รับบางส่วน</span>' : d.status === RECEIVED ? '<span class="rr-pill is-ok">รับแล้ว</span>'
      : d.status === REJECTED ? '<span class="rr-pill is-fail">ตีกลับ</span>' : '<span class="rr-pill">รอตรวจรับ</span>';
  }
  var isOpen = function(d){ return d.status === PENDING || d.status === PARTIAL; };

  // ---------- ตาราง: ใบแจ้งของเข้า ----------
  function pendRows(){
    var q = $('pd-q').value.trim().toLowerCase(), fv = $('pd-f-variety').value, fs = $('pd-f-status').value,
        fm = $('pd-f-month').value, fy = $('pd-f-year').value;
    return D.deliveries.filter(function(d){
      if (fs === ST_OPEN ? !isOpen(d) : (fs && fs !== 'all' && d.status !== fs)) return false;
      if (fv && varietyName(d.lot_id) !== fv) return false;
      if (fm && +(d.sent_on || '').slice(5, 7) !== +fm) return false;
      if (fy && (d.sent_on || '').slice(0, 4) !== fy) return false;
      if (q && (d.delivery_no + ' ' + d.lot_id + ' ' + varietyName(d.lot_id)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function(a, b){ return a.sent_on < b.sent_on ? 1 : a.sent_on > b.sent_on ? -1 : (a.delivery_no < b.delivery_no ? 1 : -1); });
  }
  document.addEventListener('click', function(ev){ var b = ev.target.closest && ev.target.closest('[data-in-tab]'); if (b) { inTab = b.getAttribute('data-in-tab'); renderPending(); } });
  function renderIncomingStats(){
    var by = function(st){ return D.deliveries.filter(function(d){ return d.status === st; }); };
    var sum = function(arr, f){ return arr.reduce(function(s, d){ return s + f(d); }, 0); };
    var poLeft = window.pslProdPO ? window.pslProdPO.left() : {po: 0, qty: 0};
    var open = PEND, wait = by(PENDING), part = by(PARTIAL), done = by(RECEIVED), rej = by(REJECTED);
    $('pd-in-stats').innerHTML =
      tile('ค้างรับทั้งหมด', n(sum(open, function(d){ return d._left; })) + ' ขวด' + (poLeft.qty ? ' + ' + n(poLeft.qty) + ' ต้น' : ''), n(open.length) + ' ใบส่งมอบ R&D · PO Supplier ' + n(poLeft.po) + ' ใบ (ค้าง ' + n(poLeft.qty) + ' ต้น)', open.length ? 'is-pending' : 'is-plain') +
      tile('รอตรวจรับ', n(wait.length) + ' ใบ', 'ยังไม่เคยรับ ' + n(sum(wait, function(d){ return +d.sent_bottles || 0; })) + ' ขวด', wait.length ? 'is-pending' : 'is-plain') +
      tile('รับบางส่วน', n(part.length) + ' ใบ', 'รับแล้ว ' + n(sum(part, function(d){ return d._got; })) + ' · ค้าง ' + n(sum(part, function(d){ return d._left; })) + ' ขวด', 'is-plain') +
      tile('รับแล้ว / ตีกลับ', n(done.length) + ' / ' + n(rej.length) + ' ใบ', 'รับครบ ' + n(done.length) + ' ใบ · ตีกลับ ' + n(rej.length) + ' ใบ', rej.length ? 'is-fail' : 'is-plain');
  }
  var inTab = 'rnd';
  function renderPending(){
    var rows = pendRows();
    renderIncomingStats();
    [].forEach.call(document.querySelectorAll('[data-in-tab]'), function(b){ b.setAttribute('aria-selected', b.getAttribute('data-in-tab') === inTab ? 'true' : 'false'); });
    $('pd-in-rnd').hidden = inTab !== 'rnd'; $('pd-in-po').hidden = inTab !== 'po';
    if (inTab === 'po' && window.pslProdPO) window.pslProdPO.render($('pd-in-po'));
    $('pd-pending-count').textContent = n(D.deliveries.length) + ' ใบ';
    $('pd-pending-shown').textContent = 'แสดง ' + n(rows.length) + ' รายการ';
    $('pd-pending-rows').innerHTML = rows.length ? rows.map(function(d){
      var k = keyOf(d), open = isOpen(d), on = open && !!selected[k], nm = posTitle(d);
      var got = open ? d._got : (d.status === REJECTED ? 0 : (d._rc.length ? d._got : (d.received_bottles != null ? +d.received_bottles : +d.sent_bottles)));
      var left = open ? d._left : 0;
      return '<tr class="pd-row' + (on ? ' is-selected' : '') + '" data-key="' + esc(k) + '">' +
        '<td class="pd-check">' + (open ? '<input type="checkbox" data-pick aria-label="เลือก ' + esc(d.delivery_no) + '"' + (on ? ' checked' : '') + '>' : '') + '</td>' +
        '<td><b>' + esc(d.delivery_no) + '</b><span class="pd-sub">R&amp;D · ' + esc(d.lot_id) + '</span></td>' +
        '<td>' + esc(varietyName(d.lot_id)) + (tissueOf(d.lot_id) ? '<span class="pd-sub">' + esc(tissueOf(d.lot_id)) + '</span>' : '') + '</td>' +
        '<td>' + posText(d) + (nm ? '<span class="pd-sub">' + esc(nm) + '</span>' : '') + '</td>' +
        '<td>' + dmy(d.sent_on) + '</td><td class="num"><b>' + n(d.sent_bottles) + '</b></td>' +
        '<td class="num">' + n(got) + '</td><td class="num">' + (left ? '<b>' + n(left) + '</b>' : '—') + '</td>' +
        '<td>' + statusPill(d) + '</td><td>' + esc(d.sender || '—') + '</td>' +
        '<td class="pd-act"><button type="button" class="adm-link" data-view-doc>ดูใบ</button>' +
        (d.status === PARTIAL ? '<br><button type="button" class="adm-link" data-close-slip>ปิดใบ</button>'
          : d.status === PENDING ? '<br><button type="button" class="adm-link is-danger" data-reject>ตีกลับ</button>' : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="10"><div class="adm-empty">' + (D.deliveries.length ? 'ไม่พบใบที่ตรงกับตัวกรอง' : 'ยังไม่มีใบส่งมอบ — R&D ส่งมอบจากหน้า LAB แล้วจะขึ้นที่นี่') + '</div></td></tr>';
    var pick = rows.filter(isOpen);
    var allOn = pick.length && pick.every(function(d){ return selected[keyOf(d)]; });
    $('pd-check-all').checked = !!allOn;
    $('pd-check-all').indeterminate = !allOn && pick.some(function(d){ return selected[keyOf(d)]; });
    $('pd-check-all').disabled = !pick.length;
    syncSelected();
  }
  function selectedSlips(){ return PEND.filter(function(d){ return selected[keyOf(d)]; }); }
  function syncSelected(){
    var s = selectedSlips(), b = s.reduce(function(x, d){ return x + d._left; }, 0);
    $('pd-selected').textContent = s.length ? 'เลือกแล้ว ' + n(s.length) + ' ใบ · รอรับ ' + n(b) + ' ขวด' : '';
    $('pd-receive-btn').disabled = !s.length;
    $('pd-receive-label').textContent = s.length ? 'รับเข้าเป็น Batch (' + n(s.length) + ' ใบ)' : 'รับเข้าเป็น Batch';
  }
  ['pd-q', 'pd-f-variety', 'pd-f-status', 'pd-f-month', 'pd-f-year'].forEach(function(id){ $(id).addEventListener(id === 'pd-q' ? 'input' : 'change', renderPending); });
  $('pd-check-all').addEventListener('change', function(){
    var on = this.checked;
    pendRows().filter(isOpen).forEach(function(d){ if (on) selected[keyOf(d)] = true; else delete selected[keyOf(d)]; });
    renderPending();
  });
  $('pd-pending-rows').addEventListener('click', function(ev){
    var tr = ev.target.closest('tr[data-key]'); if (!tr) return;
    var k = tr.getAttribute('data-key');
    var d = D.deliveries.filter(function(x){ return keyOf(x) === k; })[0]; if (!d) return;
    if (ev.target.closest('[data-view-doc]')) { openDeliveryDoc(d.delivery_no); return; }
    if (!isOpen(d)) return;
    if (ev.target.closest('[data-reject]')) { openReject(d); return; }
    if (ev.target.closest('[data-close-slip]')) { openCloseSlip(d); return; }
    if (selected[k]) delete selected[k]; else selected[k] = true;   // คลิกที่แถวหรือ checkbox = สลับเลือก
    renderPending();
  });

  // ---------- แท็บ: สต็อกรับเข้า / ใบที่ตีกลับ ----------
  $('pd-tabs').addEventListener('click', function(ev){
    var b = ev.target.closest('.mini-tab'); if (!b) return;
    [].forEach.call($('pd-tabs').querySelectorAll('.mini-tab'), function(x){
      var on = x === b; x.setAttribute('aria-selected', on ? 'true' : 'false');
      $(x.getAttribute('aria-controls')).hidden = !on;
    });
  });
  function renderStock(){
    // ประวัติการรับทั้งหมด = รับจาก R&D (ใบส่งมอบ, หน่วยขวด) + รับจาก Supplier / กล้า Hardening (หน่วยต้น) เรียงวันที่ใหม่→เก่า
    var rd = D.receipts.filter(function(r){ return r.intake_no; }).map(function(r){
      var bt = (D.sources || []).filter(function(x){ return x.receipt_id === r.id && x.qty > 0; }).map(function(x){ return x.batch_id; });
      if (r.batch_id) bt.push(r.batch_id);
      return {on: r.received_on, no: r.intake_no, dno: r.delivery_no, from: 'R&D', unit: 'ขวด', back: r.backdated,
        doc: esc(r.delivery_no) + '<span class="pd-sub">' + esc(r.lot_id) + '</span>', variety: varietyName(r.lot_id),
        pass: +r.received || 0, rej: +r.rejected || 0, why: r.reject_reason, batches: bt, who: r.receiver};
    });
    var sp = (D.intakes || []).map(function(i){
      var bt = (D.sources || []).filter(function(x){ return x.intake_no === i.intake_no && x.batch_id; }).map(function(x){ return x.batch_id; });
      var v = VARS[i.variety];
      var isRd = i.supplier === 'R&D';
      return {on: i.received_on, no: i.intake_no, from: isRd ? 'R&D (กล้า Hardening)' : esc(i.supplier), unit: 'ต้น', back: i.backdated,
        doc: isRd ? esc(i.dn_no || '—') : (i.po_no ? esc(i.po_no) : '—') + '<span class="pd-sub">ใบส่งของ ' + (i.dn_no ? esc(i.dn_no) : '—') + '</span>',
        variety: v ? (v.th_name || v.sci_name || i.variety) : i.variety,
        pass: (+i.sent_qty || 0) - (+i.rejected || 0), rej: +i.rejected || 0, why: i.reject_reason, batches: bt, who: i.receiver};
    });
    var rows = rd.concat(sp).sort(function(a, b){ return a.on < b.on ? 1 : a.on > b.on ? -1 : (a.no < b.no ? 1 : -1); });
    $('pd-stock-tab').textContent = 'ประวัติการรับเข้า (' + n(rows.length) + ')';
    $('pd-stock-body').innerHTML = '<table class="rr-data-table lab-table pd-table"><thead><tr><th>เลขที่รับ</th><th>วันที่รับ</th><th>รับจาก</th><th>เอกสาร (ใบส่งมอบ / PO)</th><th>สายพันธุ์</th>' +
      '<th class="num">ผ่านเกณฑ์</th><th class="num">ไม่ผ่าน</th><th>Batch ที่ตั้ง</th><th>ผู้รับ</th><th>ใบรับ / ลายเซ็น</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function(x){
        var bt = x.batches.filter(function(b, i){ return x.batches.indexOf(b) === i; });
        return '<tr><td><b>' + esc(x.no) + '</b>' + (x.back ? '<span class="pd-sub">บันทึกย้อนหลัง</span>' : '') + '</td><td>' + dmy(x.on) + '</td><td>' + x.from + '</td>' +
          '<td>' + x.doc + '</td><td>' + esc(x.variety) + '</td>' +
          '<td class="num">' + n(x.pass) + ' <span class="pd-sub">' + x.unit + '</span></td><td class="num">' + (x.rej ? n(x.rej) + (x.why ? '<span class="pd-sub is-fail">' + esc(x.why) + '</span>' : '') : '—') + '</td>' +
          '<td>' + (bt.length ? bt.map(function(b){ return '<a class="adm-link" href="#batch/' + encodeURIComponent(b) + '">' + esc(b) + '</a>'; }).join(', ') : '—') + '</td>' +
          '<td>' + esc(x.who || '—') + '</td><td>' + (x.from === 'R&D' ? '<button type="button" class="adm-link" data-doc="' + esc(x.dno) + '">ดูใบรับ</button>' + (SIG[x.no] ? '<br><button type="button" class="adm-link" data-sig="' + esc(x.no) + '">ดูลายเซ็น</button>' : '') : '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="10"><div class="adm-empty">ยังไม่มีประวัติการรับเข้า — กด "รับกล้า"</div></td></tr>') + '</tbody></table>';
  }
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

  // ---------- route ----------
  // '' = รับจาก R&D (ไฟล์นี้) · #sup #reg #batch/<id> #stock #req #chem #chemreq = nursery.js · #fprep… #sprep… #soil = plant.js
  function navKey(){
    var h = location.hash.replace(/^#/, '');
    if (/^batch\//.test(h)) return 'reg';
    var m = /^(fprep|sprep)(-new|-edit)?(\/|$)/.exec(h);
    if (m) return m[1];
    if (h === 'incoming' || h === 'pending') return 'incoming';
    if (h === 'sup') return 'rnd';   // ประวัติรับจาก Supplier อยู่ใต้เมนู "รับกล้า"
    return ['incoming', 'sup', 'reg', 'stock', 'req', 'chem', 'chemreq', 'soil'].indexOf(h) >= 0 ? h : 'rnd';
  }
  function route(keepScroll){
    var k = navKey();
    [].forEach.call($('pd-sidebar').querySelectorAll('[data-pd-nav]'), function(a){
      var on = a.getAttribute('data-pd-nav') === k;
      a.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var hh = location.hash.replace(/^#/, '');
    if (hh === 'sup') { location.replace('#rnd'); return; }
    if (hh === 'pending') { location.replace('#incoming'); return; }
    var ov = k === 'rnd', pg = k === 'incoming';
    $('pd-overview').hidden = !ov; $('pd-pending-page').hidden = !pg; $('pd-nursery').hidden = ov || pg;
    if (ov || pg) { renderStats(); renderPending(); renderStock(); renderRejects(); }
    else if (window.pslProdRoute) window.pslProdRoute(location.hash.replace(/^#/, ''));
    syncPortalLink();
    if (!keepScroll) window.scrollTo(0, 0);
  }
  // ลิงก์กลับ Portal เฉพาะหน้า "รับจาก R&D" — หน้าอื่นมีเมนูซ้าย/ปุ่มกลับของตัวเอง
  var portalOk = false;
  function syncPortalLink(){
    var h = location.hash.replace(/^#/, '');
    $('pd-portal-link').hidden = !portalOk || !me || navKey() !== 'rnd' || h === 'sup';
    $('pd-sup-back').hidden = h !== 'sup';
  }
  window.addEventListener('hashchange', function(){ if (D) route(); });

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
  // ต่อใบ: ผ่านเกณฑ์ + ไม่ผ่านเกณฑ์ (เสียตอนรับ) ≤ ที่รอรับ · ติ๊ก "ปิดใบ" = ส่วนที่เหลือเสียตอนรับ
  // ของที่ผ่านเกณฑ์ → ตัดแยกเนื้อเยื่อได้ Y ขวด → เร่งราก (10B) + แม่พันธุ์ (ขั้นที่ 6) = Y → ตั้ง Batch ทันที (RPC prod_receive_rnd, migration 0046)
  var RV_REASONS = ['ปนเปื้อน', 'ขวดแตก / เสียหายระหว่างขนส่ง', 'ไม่ตรงพันธุ์', 'ต้นไม่สมบูรณ์', 'อื่นๆ (ระบุในหมายเหตุ)'];
  var RV_SIZES = ['4 oz', '8 oz', '12 oz'];
  var rvModal = $('pd-recv-modal'), rvSlips = [], rvDateReset = dateField($('rv-date'));
  bindModal(rvModal);
  function rvAddRej(){
    var d = document.createElement('div'); d.className = 'pd-rej-row';
    d.innerHTML = '<label class="adm-field"><span>สาเหตุที่ไม่ผ่าน</span><select class="dept-focus-select psl-select" data-rr="r">' + opt('', '— ไม่มี / เลือกสาเหตุ —') + RV_REASONS.map(function(r){ return opt(r, r); }).join('') + '</select></label>' +
      '<label class="adm-field"><span>จำนวนที่ไม่ผ่าน</span><input type="number" data-rr="c" inputmode="numeric" step="1" min="0" placeholder="ระบุจำนวน"></label>';
    $('rv-rejs').appendChild(d);
  }
  $('rv-rej-add').addEventListener('click', rvAddRej);
  function rvRejRows(){
    var rows = [], total = 0, bad = '';
    [].forEach.call($('rv-rejs').querySelectorAll('.pd-rej-row'), function(r){
      var rs = r.querySelector('[data-rr=r]').value, cv = r.querySelector('[data-rr=c]').value.trim();
      if (!rs && cv === '') return;
      if (!rs) { bad = 'กรุณาเลือกสาเหตุที่ไม่ผ่านให้ครบทุกแถว'; return; }
      if (!/^\d+$/.test(cv) || +cv < 1) { bad = 'จำนวนที่ไม่ผ่านต้องเป็นจำนวนเต็มมากกว่า 0'; return; }
      rows.push({r: rs, c: +cv}); total += +cv;
    });
    return {rows: rows, total: total, bad: bad};
  }
  function rvItems(){
    return [].map.call($('rv-items').querySelectorAll('[data-key]'), function(row){
      var ins = row.querySelectorAll('input[type="number"]'), cl = row.querySelector('input[type="checkbox"]');
      return {key: row.getAttribute('data-key'), got: intOf(ins[0]), rej: ins[1].value.trim() === '' ? 0 : intOf(ins[1]), close: cl.checked, row: row};
    });
  }
  function rvAllocate(){
    var sent = intOf($('rv-sent')) || 0, remRej = rvRejRows().total;
    [].forEach.call($('rv-items').querySelectorAll('[data-key]'), function(row){
      var d = rvSlips.filter(function(x){ return keyOf(x) === row.getAttribute('data-key'); })[0]; if (!d) return;
      var arr = Math.min(d._left, sent); sent -= arr;
      var r = Math.min(arr, remRej); remRej -= r;
      var ins = row.querySelectorAll('input[type="number"]'); ins[0].value = arr - r; ins[1].value = r; ins[0].readOnly = ins[1].readOnly = true;
    });
  }
  function rvSync(){
    rvAllocate();
    var bySlip = {}; rvSlips.forEach(function(x){ bySlip[keyOf(x)] = x; });
    var got = 0, rej = 0, left = 0, closing = 0, lost = 0;
    rvItems().forEach(function(it){
      var d = bySlip[it.key], g = (it.got || 0) + (it.rej || 0), full = g >= d._left, cl = it.row.querySelector('input[type="checkbox"]');
      if (full) { cl.checked = true; cl.setAttribute('data-auto', '1'); }
      else if (cl.getAttribute('data-auto')) { cl.checked = false; cl.removeAttribute('data-auto'); }
      cl.disabled = full;
      it.row.querySelector('.pd-recv-left').textContent = full ? 'ตรวจรับครบ — ปิดใบ' : cl.checked ? 'ปิดใบ · เสียตอนรับเพิ่ม ' + n(d._left - g) + ' ขวด' : 'รอรับอีก ' + n(d._left - g) + ' ขวด';
      got += it.got || 0; rej += it.rej || 0;
      if (full || cl.checked) { closing++; lost += Math.max(0, d._left - g); } else left += Math.max(0, d._left - g);
    });
    var pkn = $('pk-net'); if (pkn && $('pk-from') && $('pk-prod').value === 'bottle') pkn.textContent = n(got);
    var vn = []; rvSlips.forEach(function(d){ var v = varietyName(d.lot_id); if (vn.indexOf(v) < 0) vn.push(v); }); $('rv-var').value = vn.join(', ');
    $('rv-summary').textContent = 'ผ่านเกณฑ์ ' + n(got) + ' ขวด' + (rej ? ' · ไม่ผ่าน ' + n(rej) + ' ขวด' : '') + ' จาก ' + n(rvSlips.length) + ' ใบ' +
      (got > 0 ? ' → เข้า Batch "รอเปลี่ยนขวด" ' + n(got) + ' ขวด (บันทึกการเปลี่ยนขวดที่ทะเบียนกล้าไผ่ ทยอยได้)' : ' · ไม่มีของผ่านเกณฑ์ จึงไม่สร้าง Batch') +
      (left ? ' · ยังรอรับอีก ' + n(left) + ' ขวด' : '') + (closing ? ' · ปิดใบ ' + n(closing) + ' ใบ' : '') + (lost ? ' · เสียตอนรับเพิ่ม ' + n(lost) + ' ขวด' : '');
  }
  ['input', 'change'].forEach(function(t){ $('pd-recv-form').addEventListener(t, rvSync); });
  function openReceive(embed, keep){
    rvSlips = selectedSlips(); if (!rvSlips.length && embed !== true) return;
    $('rv-error').textContent = '';
    if (keep) $('rv-date').min = maxDate(rvSlips);
    else { $('pd-recv-form').reset(); rvDateReset(maxDate(rvSlips)); $('rv-rejs').innerHTML = ''; rvAddRej(); }
    $('rv-sent').value = rvSlips.reduce(function(a, d){ return a + d._left; }, 0) || '';
    $('rv-items').innerHTML = '<div class="pd-recv-head pd-recv-3"><span>ใบส่งมอบ / Lot</span><span class="num">รอรับ</span><span>ผ่านเกณฑ์</span><span>ไม่ผ่าน</span></div>' +
      rvSlips.map(function(d){
        return '<div class="pd-recv-row pd-recv-3" data-key="' + esc(keyOf(d)) + '"><div class="pd-recv-src"><b>' + esc(d.delivery_no) + '</b>' +
          '<span>' + esc(d.lot_id) + ' · ' + esc(varietyName(d.lot_id)) + ' · ' + posText(d) + ' · ส่ง ' + dmy(d.sent_on) + ' ' + n(d.sent_bottles) + ' ขวด' +
          (d._got ? ' · ตรวจรับแล้ว ' + n(d._got) : '') + '</span><span class="pd-recv-left"></span></div>' +
          '<span class="num pd-recv-sent">' + n(d._left) + '</span>' +
          '<div class="pd-recv-in"><input type="number" min="0" max="' + esc(d._left) + '" step="1" inputmode="numeric" value="' + esc(d._left) +
          '" aria-label="ผ่านเกณฑ์ ' + esc(d.delivery_no) + '">' +
          '<label class="pd-recv-close"><input type="checkbox"> ปิดใบ</label></div>' +
          '<div class="pd-recv-in"><input type="number" min="0" max="' + esc(d._left) + '" step="1" inputmode="numeric" value="0" aria-label="ไม่ผ่านเกณฑ์ ' + esc(d.delivery_no) + '"></div>' +
          '<div class="pd-recv-sign"><span class="pd-recv-sign-label">ลายเซ็นผู้ตรวจรับ — ' + esc(d.delivery_no) + ' <i class="lab-req">*</i></span>' +
          '<div class="pd-sign"><canvas width="600" height="150" aria-label="ช่องเซ็นชื่อผู้ตรวจรับ ' + esc(d.delivery_no) + '"></canvas><span class="pd-sign-hint">เซ็นชื่อในกรอบด้วยนิ้วหรือปากกา</span></div>' +
          '<div class="pd-sign-tools"><button type="button" class="btn" data-sign-clear>ล้างลายเซ็น</button><span class="hint">ผู้ตรวจรับ: <b>' + esc(me ? me.name : '') + '</b></span></div></div></div>';
      }).join('');
    rvPads = {};
    [].forEach.call($('rv-items').querySelectorAll('[data-key]'), function(row){
      rvPads[row.getAttribute('data-key')] = makePad(row.querySelector('canvas'), row.querySelector('.pd-sign-hint'), row.querySelector('[data-sign-clear]'));
    });
    var vars = {}; rvSlips.forEach(function(d){ var l = lotOf(d.lot_id); if (l) vars[l.variety_code] = 1; });
    var childQty = {}; (D.sources || []).forEach(function(s){ if (s.parent_batch) childQty[s.parent_batch] = (childQty[s.parent_batch] || 0) + (+s.qty || 0) + (+s.lost || 0); });
    var open = (D.batches || []).filter(function(b){ return b.kind === 'in_rnd' && vars[b.variety] && (+b.start_qty || 0) - (childQty[b.batch_id] || 0) > 0; })
      .sort(function(a, b){ return a.batch_id < b.batch_id ? 1 : -1; });
    $('rv-batch').innerHTML = opt('', 'สร้าง Batch ใหม่') + open.map(function(b){
      return opt(b.batch_id, 'เติมเข้า ' + b.batch_id + ' · ' + (function(){ var v = VARS[b.variety]; return v ? (v.th_name || v.sci_name || b.variety) : b.variety; })() + ' · ตั้งต้น ' + n(b.start_qty) + ' ขวด · ' + dmy(b.received_on)); }).join('');
    rvSync();
    if (embed === true) return;
    rvModal.hidden = false; $('rv-date').focus();
  }
  // ---------- ลายเซ็นผู้ตรวจรับ (วาดบนแท็บเล็ต เก็บเป็นรูป PNG) ----------
  function makePad(cv, hintEl, clearBtn){
    var ctx = cv.getContext('2d'), down = false, ink = false, last = null;
    function pt(e){ var r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height}; }
    function style(){ ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1f2a44'; }
    function hint(){ hintEl.hidden = ink; }
    function clear(){ ctx.clearRect(0, 0, cv.width, cv.height); ink = false; last = null; hint(); }
    cv.addEventListener('pointerdown', function(e){
      e.preventDefault(); down = true; last = pt(e); style();
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      ctx.beginPath(); ctx.arc(last.x, last.y, 1.2, 0, 6.3); ctx.fillStyle = '#1f2a44'; ctx.fill(); ink = true; hint();
    });
    cv.addEventListener('pointermove', function(e){
      if (!down) return; e.preventDefault(); var p = pt(e);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p;
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function(t){ cv.addEventListener(t, function(){ down = false; }); });
    clearBtn.addEventListener('click', clear);
    return {clear: clear, has: function(){ return ink; }, data: function(){
      var o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height;
      var c = o.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, o.width, o.height); c.drawImage(cv, 0, 0);
      return o.toDataURL('image/png');
    }};
  }
  var rvPads = {};   // key ใบส่งมอบ → ช่องเซ็นของใบนั้น (เซ็นแยกใบ)
  $('rv-items').addEventListener('pointerdown', function(e){ if (e.target.closest('canvas')) $('rv-error').textContent = ''; });
  // ---------- ใบรับ = เอกสารใบส่งมอบ (entry/delivery-doc.js ใช้ร่วมกับหน้า LAB) พร้อมผลตรวจรับและลายเซ็นผู้ตรวจรับทุกครั้ง ----------
  function openDeliveryDoc(no){
    var rows = (D.deliveries || []).filter(function(d){ return d.delivery_no === no; });
    if (!rows.length) { toast('ไม่พบใบส่งมอบ ' + no, true); return; }
    if (!window.pslDeliveryDoc) { toast('โหลดตัวสร้างเอกสารไม่สำเร็จ — รีเฟรชหน้าแล้วลองใหม่', true); return; }
    var first = rows[0];
    var doc = {delivery_no: no, sent_on: first.sent_on, sender: first.sender, status: first.status, note: first.note, bu: BU,
      lines: rows.map(function(d){
        return {lot_id: d.lot_id, variety: varietyName(d.lot_id), tissue: tissueOf(d.lot_id), cycle: d.cycle, step: d.from_step,
          step_name: d.from_step == null ? '' : stepName(d.from_step), bottles: d.sent_bottles, received_bottles: d.received_bottles};
      })};
    return sb.from('prod_receipt_signatures').select('*').eq('delivery_no', no).then(function(r){ return r.error ? [] : (r.data || []); }, function(){ return []; }).then(function(sigs){
      var bySig = {}; sigs.forEach(function(g){ bySig[g.intake_no] = g; });
      doc.receipts = D.receipts.filter(function(r){ return r.delivery_no === no && r.intake_no; }).map(function(r){
        var g = bySig[r.intake_no];
        return {intake_no: r.intake_no, received_on: r.received_on, received: r.received, receiver: r.receiver,
          signed_by: g && g.signed_by, signed_at: g && g.signed_at, signature: g && g.signature};
      });
      var names = []; doc.receipts.forEach(function(r){ var w = r.signed_by || r.receiver; if (w && names.indexOf(w) < 0) names.push(w); });
      if (names.length) doc.receiver = names.join(', ');
      var last = doc.receipts.map(function(r){ return r.received_on || ''; }).sort().pop(); if (last) doc.received_on = last;
      window.pslDeliveryDoc.open(doc);
    });
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('[data-doc]'); if (b) { e.preventDefault(); openDeliveryDoc(b.getAttribute('data-doc')); }
  });
  var sgModal = $('pd-sig-modal'); bindModal(sgModal);
  $('pd-stock-body').addEventListener('click', function(e){
    var b = e.target.closest('[data-sig]'); if (!b) return;
    var no = b.getAttribute('data-sig'); $('pd-sig-error').textContent = ''; $('pd-sig-img').removeAttribute('src'); $('pd-sig-meta').textContent = 'กำลังโหลด…'; sgModal.hidden = false;
    sb.from('prod_receipt_signatures').select('signature,signed_by,signed_at,delivery_no').eq('intake_no', no).limit(1).then(function(r){
      if (r.error) throw r.error;
      var x = (r.data || [])[0]; if (!x) { $('pd-sig-meta').textContent = ''; $('pd-sig-error').textContent = 'ไม่พบลายเซ็นของเลขที่รับนี้'; return; }
      $('pd-sig-img').src = x.signature;
      $('pd-sig-meta').textContent = 'เลขที่รับ ' + no + ' · ใบส่งมอบ ' + x.delivery_no + ' · เซ็นโดย ' + x.signed_by + ' · ' + dmy((x.signed_at || '').slice(0, 10));
    }).catch(function(er){ $('pd-sig-meta').textContent = ''; $('pd-sig-error').textContent = errText(er); });
  });
  $('pd-receive-btn').addEventListener('click', function(){ openReceive(); });
  $('rv-save').addEventListener('click', function(){
    rvAllocate();
    var who = $('rv-who').value.trim(), d = $('rv-date').value, items = rvItems().filter(function(it){ return (it.got || 0) + (it.rej || 0) > 0; }), minD = maxDate(rvSlips), rr = rvRejRows(), note = $('rv-note').value.trim();
    var sentN = intOf($('rv-sent')) || 0, totLeft = rvSlips.reduce(function(a, x){ return a + x._left; }, 0), reason = rr.rows.map(function(x){ return (/^อื่นๆ/.test(x.r) ? note : x.r) + (rr.rows.length > 1 ? ' (' + n(x.c) + ')' : ''); }).join(', ');
    var bySlip = {}; rvSlips.forEach(function(x){ bySlip[keyOf(x)] = x; });
    var bad = items.filter(function(it){ return it.got == null || it.rej == null || it.got + it.rej < 1 || it.got + it.rej > bySlip[it.key]._left; })[0];
    var anyRej = items.some(function(it){ return it.rej > 0; });
    var pass = items.reduce(function(s, it){ return s + (it.got || 0); }, 0);
    // 1 Batch = สายพันธุ์เดียว — ตรวจเฉพาะใบที่มีของผ่านเกณฑ์
    var vs = {}; items.forEach(function(it){ if (it.got > 0) { var l = lotOf(bySlip[it.key].lot_id); vs[l ? l.variety_code : bySlip[it.key].lot_id] = 1; } });
    var err = !rvSlips.length ? 'กรุณาเลือกเลขที่ใบส่งมอบที่รอตรวจรับ' : !who ? 'กรุณาระบุชื่อผู้ส่ง' : !d ? 'กรุณาระบุวันที่รับ' : d > today() ? 'วันที่รับต้องไม่เกินวันนี้' : d < minD ? 'วันที่รับต้องไม่ก่อนวันที่ส่ง (' + dmy(minD) + ')' :
      bad ? 'ใบ ' + bySlip[bad.key].delivery_no + ': ผ่าน + ไม่ผ่านต้องเป็นจำนวนเต็ม 1 ถึง ' + n(bySlip[bad.key]._left) + ' ขวด' :
      rr.bad ? rr.bad : !(sentN >= 1) ? 'จำนวนที่มาส่งต้องเป็นจำนวนเต็มมากกว่า 0' : sentN > totLeft ? 'จำนวนที่มาส่ง (' + n(sentN) + ') มากกว่าที่รอรับในใบที่เลือก (' + n(totLeft) + ')' : rr.total > sentN ? 'ไม่ผ่านเกณฑ์ (' + n(rr.total) + ') มากกว่าจำนวนที่มาส่ง' : rr.rows.some(function(x){ return /^อื่นๆ/.test(x.r); }) && !note ? 'กรุณาระบุสาเหตุในหมายเหตุ' :
      Object.keys(vs).length > 1 ? 'ใบที่มีของผ่านเกณฑ์เป็นคนละสายพันธุ์ — 1 Batch = สายพันธุ์เดียว เลือกรับทีละสายพันธุ์' :
      items.filter(function(it){ return !rvPads[it.key] || !rvPads[it.key].has(); })[0] ? 'กรุณาเซ็นชื่อผู้ตรวจรับให้ครบทุกใบ (ใบ ' + bySlip[items.filter(function(it){ return !rvPads[it.key] || !rvPads[it.key].has(); })[0].key].delivery_no + ')' :
      '';
    $('rv-error').textContent = err; if (err) return;
    var why = reason;
    var btn = $('rv-save'), label = btn.textContent; saving(btn, true);
    sb.rpc('prod_receive_rnd', {p_email: me.email, p_bu: BU, p_on: d, p_reason: anyRej ? why : null, p_note: 'ผู้ส่ง: ' + who + (note ? ' · ' + note : ''), p_batch: $('rv-batch').value || null,
      p_items: items.map(function(it){ var s = bySlip[it.key]; return {delivery_no: s.delivery_no, lot_id: s.lot_id, received: it.got, rejected: it.rej, close: it.close, signature: rvPads[it.key].data()}; })}).then(function(r){
      saving(btn, false, label);
      if (r.error) throw r.error;
      rvModal.hidden = true; rvModal.dispatchEvent(new Event('psl-done', {bubbles: true})); selected = {};
      var o = r.data || {};
      toast(o.batch_id && o.added ? 'เติมเข้า Batch ' + o.batch_id + ' แล้ว · ' + n(pass) + ' ขวด (รอเปลี่ยนขวด)' + (o.backdated ? ' (บันทึกย้อนหลัง)' : '')
        : o.batch_id
        ? 'รับเข้าเป็น Batch ' + o.batch_id + ' แล้ว · ' + n(pass) + ' ขวด (รอเปลี่ยนขวด)' + (o.backdated ? ' (บันทึกย้อนหลัง)' : '')
        : 'บันทึกการรับแล้ว · ไม่มีของผ่านเกณฑ์ จึงไม่สร้าง Batch' + (o.backdated ? ' (บันทึกย้อนหลัง)' : ''));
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
    $('cs-summary').textContent = 'ตรวจรับแล้ว ' + n(d._got) + ' จากที่ส่ง ' + n(d.sent_bottles) + ' ขวด — อีก ' + n(d._left) + ' ขวดจะนับเป็นของเสียตอนรับ';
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

  // ---------- ใช้ร่วมกับ nursery.js ----------
  window.pslProd = {
    sb: sb, setInTab: function(t){ inTab = t; renderPending(); }, BU: BU, me: function(){ return me; }, data: function(){ return D; }, reload: loadData, toast: toast, errText: errText,
    esc: esc, n: n, dmy: dmy, today: today, fmtTime: fmtTime, opt: opt, tile: tile, bindModal: bindModal, dateField: dateField,
    saving: saving, intOf: intOf, varietyName: varietyName, lotOf: lotOf, stepName: stepName, names: function(){ return NAMES; },
    vars: function(){ return VARS; }
  };


  // ---------- Modal: รับกล้า — เลือก "รับจาก" ก่อน แล้วเลือก "สิ่งที่รับ" (แต่ละแหล่งมีได้มากกว่า 1 อย่าง เพิ่มต่อได้) ----------
  // R&D: กลุ่มยอดในขวด (ตรวจรับใบส่งมอบ → openReceive) · กล้า Hardening แล้ว (รอเปลี่ยนถุง → ฟอร์มรับกล้า) · Supplier: ตุ้มตอน (ฟอร์มรับจาก Supplier)
  var pkModal = $('pd-pick-modal');
  bindModal(pkModal);
  var PK_PROD = {
    rnd: [['bottle', 'กลุ่มยอดในขวด'], ['hard', 'กล้าที่ Hardening แล้ว (เพื่อเปลี่ยนถุง)']],
    sup: [['plug', 'ตุ้มตอน']]
  };
  var PK_INFO = {
    bottle: 'ตรวจรับใบส่งมอบจาก R&D เป็น Batch "รอเปลี่ยนขวด"',
    hard: 'กรอกผลตรวจรับกล้าที่ Hardening แล้วจาก R&D เป็น Batch "รอเปลี่ยนถุง"',
    plug: 'ตรวจรับตุ้มตอนจาก Supplier เป็น Batch "รอเปลี่ยนถุง" (กรอกเลขที่ใบสั่งซื้อและใบส่งของ)'
  };
  // ฟอร์มของแต่ละประเภทการรับ (rv / ตุ้มตอน-Hardening) ย้ายเข้ามาแสดงในหน้านี้ — กรอกครบแล้วกด "ยืนยันรับ" ได้เลย
  var pkMoved = [];
  function pkRestore(){ while (pkMoved.length) { var x = pkMoved.pop(); if (x.replaced && x.node.parentNode) x.node.parentNode.replaceChild(x.replaced, x.node); x.parent.insertBefore(x.node, x.next); } }
  function pkMove(node){ pkMoved.push({node: node, parent: node.parentNode, next: node.nextSibling}); $('pk-body').appendChild(node); }
  // วาง field ของหน้าเลือก (ผู้ส่ง/ประเภทสินค้า/ใบส่งมอบ) เข้าไปในหัวข้อ 01 ของฟอร์ม — mode: replace | before | append
  function pkPlace(node, target, mode){
    pkMoved.push({node: node, parent: node.parentNode, next: node.nextSibling, replaced: mode === 'replace' ? target : null});
    if (mode === 'replace') target.parentNode.replaceChild(node, target);
    else if (mode === 'before') target.parentNode.insertBefore(node, target);
    else target.appendChild(node);
  }
  function pkFill(){
    var f = $('pk-from').value;
    $('pk-prod').innerHTML = PK_PROD[f].map(function(o){ return opt(o[0], o[1]); }).join('');
    pkSync();
  }
  function pkSync(){
    var f = $('pk-from').value, t = $('pk-prod').value, ui = window.pslProdUI;
    pkRestore();
    $('pk-slips-wrap').hidden = t !== 'bottle';
    $('pk-info').textContent = PK_INFO[t] || ''; $('pk-error').textContent = '';
    var go = $('pk-next'); go.disabled = false; $('pk-net-wrap').hidden = false; $('pk-net-u').textContent = t === 'bottle' ? 'ขวด' : 'ต้น'; if (t !== 'bottle') $('pk-net').textContent = '0';
    var form = null;
    if (t === 'bottle') {
      openReceive(true); form = $('pd-recv-form'); pkMove(form);
      pkPlace($('pk-from-f'), $('rv-f-from'), 'replace'); pkPlace($('pk-prod-f'), $('rv-f-type'), 'replace');
      pkPlace($('pk-slips-wrap'), $('rv-slips-slot'), 'append');
      go.disabled = !selectedSlips().length;
    } else if (ui && ui.openSupIntake) {
      ui.openSupIntake(f === 'rnd' ? 'R&D' : '', f === 'rnd' ? 'rnd' : undefined);
      var m = $('nr-sup-modal'); m.hidden = true;
      form = m.querySelector('form');
      pkMove(form); pkMove(m.querySelector('.adm-error'));
      var fs = form.querySelectorAll('label.adm-field');
      pkPlace($('pk-prod-f'), fs[2], 'replace');
      if (f === 'rnd') pkPlace($('pk-from-f'), fs[0], 'replace'); else pkPlace($('pk-from-f'), fs[0], 'before');
    }
  }
  function pkSlips(){
    $('pk-slips').innerHTML = PEND.length ? PEND.map(function(d){
      var k = keyOf(d);
      return '<label class="pd-pick-row"><input type="checkbox" data-pk="' + esc(k) + '"' + (selected[k] ? ' checked' : '') + '> <span><b>' + esc(d.delivery_no) + '</b> · ' + esc(d.lot_id) + ' · ' +
        esc(varietyName(d.lot_id)) + ' · รอรับ ' + n(d._left) + ' ขวด</span></label>';
    }).join('') : '<div class="adm-empty">ไม่มีใบส่งมอบรอตรวจรับ — R&amp;D ส่งมอบจากหน้า LAB แล้วจะขึ้นที่นี่</div>';
  }
  $('pd-pick-btn').addEventListener('click', function(){
    pkRestore();
    $('pk-from').innerHTML = opt('rnd', 'R&D') + opt('sup', 'Supplier');
    $('pk-error').textContent = ''; pkSlips(); pkFill(); pkModal.hidden = false;
  });
  new MutationObserver(function(){ if (pkModal.hidden) pkRestore(); }).observe(pkModal, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('psl-done', function(){ if (!pkModal.hidden) pkModal.hidden = true; });
  $('pk-from').addEventListener('change', pkFill);
  $('pk-prod').addEventListener('change', pkSync);
  $('pk-slips').addEventListener('change', function(ev){
    var k = ev.target.getAttribute('data-pk'); if (!k) return;
    if (ev.target.checked) selected[k] = true; else delete selected[k];
    renderPending(); openReceive(true, true); $('pk-next').disabled = !selectedSlips().length;
  });
  $('pk-next').addEventListener('click', function(){
    var t = $('pk-prod').value;
    if (t === 'bottle') { $('rv-save').click(); return; }
    var m = $('nr-sup-modal'), b = m && m.querySelector('[data-save]'); if (b) b.click();
  });
  window.pslProdPick = function(){ $('pd-pick-btn').click(); };

  // ---------- เริ่ม ----------
  staff.ready().then(function(s){ if (s) enter(); else if ($('pd-gate').hidden) showGate(''); });
})();
