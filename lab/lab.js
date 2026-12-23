/* lab.js — หน้ากรอกข้อมูล LAB (/lab/) BU102
   - เข้าระบบ: บัญชีเว็บ อีเมล + รหัสผ่าน (../entry/staff-auth.js — session เดียวกับหน้าหลัก) → RPC lab_whoami บอกชื่อ/สิทธิ์ (บันทึกได้ต้องมี Role lab_entry)
     RPC เขียนทุกตัวตรวจซ้ำว่าอีเมลที่ส่งไปเป็นของผู้ที่เข้าระบบอยู่จริง (migration 0021)
   - ภาพรวม: อ่าน rnd_* (public read) แล้วคำนวณสถานะของแต่ละ Lot ในเครื่อง
   - สร้าง Lot: RPC lab_create_lot (ระบบออกรหัส Lot ให้ฝั่งฐานข้อมูล)
   - รายละเอียด Lot (#lot/<id>): ขวดของ Lot อยู่ได้หลายขั้นพร้อมกัน — "ตำแหน่ง" = Cycle + ขั้น นับแบบสมุดบัญชี:
     ยอดยกมา (view lab_lot_opening) + ขวดที่ได้จากการย้ายเข้า − ขวดที่นำมาย้ายออก − ขวดเสีย − ส่งมอบ (ไม่นับที่ถูกตีกลับ)
     กติกาเดียวกับ lab_position_balance ฝั่งฐานข้อมูล (migration 0012) ซึ่งตรวจซ้ำทุกครั้งก่อนบันทึก
     ย้ายขั้น / บันทึกขวดเสีย / ส่งมอบ = RPC lab_move_step / lab_record_loss / lab_deliver */
(function(){
  var staff = window.pslStaff;
  if (!staff) return;
  var sb = staff.client;
  var BU = 'BU102';
  var PLAN = (window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps) || {};
  var STEPS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A', '10B'];
  // ปุ่ม "ย้ายขั้น" ปุ่มเดียว (ผู้ใช้สั่ง 2026-11-25): ไปขั้นใดก็ได้ที่อยู่ถัดไปในลำดับนี้ (รวม 10A/10B, migration 0017)
  //   + จากขั้นที่ 9/10A เลือก "ขั้นที่ 6 ของ Cycle ถัดไป" (Sub-Culture) ได้ในรายการเดียวกัน
  var LAB_ORDER = STEPS;
  // Sub-Culture = จากขั้นที่ 9 หรือ 10A วนกลับขั้นที่ 6 ของ Cycle ถัดไป (สูงสุด C3)
  var SUBCULTURE_STEPS = ['9', '10A'];
  var LAST_CYCLE = 3;
  var CLOSE_REASONS = ['ไม่สำเร็จ - ไม่ตรงพันธุ์', 'ยุติโดยหัวหน้างาน', 'อื่นๆ (ระบุในหมายเหตุ)'];
  // ส่งมอบได้ตั้งแต่ขั้นที่ 6 (Sub#2) — ไม่ต้อง Sub ให้ถึงขั้นที่ 9 (ผู้ใช้สั่ง 2026-11-25)
  var DELIVER_STEPS = ['6', '7', '8', '9', '10B'];
  var SIZES = ['4 oz', '8 oz', '12 oz'];
  var LOSS_TYPES = ['ปนเปื้อน - เชื้อรา', 'ปนเปื้อน - แบคทีเรีย', 'ปนเปื้อน - ไม่ระบุเชื้อ', 'ตาย / สีน้ำตาล',
    'ไม่เจริญเติบโต', 'ขวดแตก / อุบัติเหตุ', 'อื่นๆ (ระบุในหมายเหตุ)'];
  // ชื่อขั้นอ่านสดจากผังกระบวนการ (Main Process) — ใช้ชุดนี้เมื่ออ่านไม่ได้
  var FALLBACK_NAMES = {'1': 'เพาะเลี้ยงเริ่มต้น', '2': 'เปลี่ยนอาหาร ครั้งที่ 1', '3': 'เปลี่ยนอาหาร ครั้งที่ 2',
    '4': 'เปลี่ยนอาหาร ครั้งที่ 3', '5': 'Sub-culture #1', '6': 'Sub-culture #2', '7': 'Sub-culture #3',
    '8': 'Sub-culture #4', '9': 'Sub-culture #5', '10A': 'คัดแม่พันธุ์', '10B': 'เร่งราก (Rooting)'};
  var NAMES = {};
  // ชื่อขั้นเฉพาะหน้า LAB ที่ชนะชื่อในผังกระบวนการ (ผู้ใช้สั่ง 2026-10-12: ขั้นที่ 1 = "เพาะเลี้ยงเริ่มต้น")
  var LAB_NAMES = {'1': 'เพาะเลี้ยงเริ่มต้น'};
  var TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var $ = function(id){ return document.getElementById(id); };
  var me = null;          // {email, name}
  var D = null;           // ข้อมูลจากฐานข้อมูล
  var LOTS = [];          // แถวที่คำนวณแล้ว
  var tissue = 'กิ่งพันธุ์';

  // ---------- helpers ----------
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function n(x){ return Math.round(x).toLocaleString('en-US'); }
  function pad(x){ return (x < 10 ? '0' : '') + x; }
  function iso(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today(){ return iso(new Date()); }
  function dmy(s){ return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—'; }
  function days(a, b){ return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
  function store(k, v){ try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function errText(e){
    var m = (e && (e.message || e.error_description)) || String(e || '');
    if (/lab_whoami|lab_check_email|lab_create_lot|lab_save_medium|lab_move_step|lab_record_loss|lab_deliver|lab_close_lot|lab_lot_opening|schema cache|does not exist/i.test(m)) return 'ระบบกรอกข้อมูล LAB ยังไม่เปิดใช้ในฐานข้อมูล — ติดต่อผู้ดูแลระบบ';
    return m;
  }
  var toastTimer = null;
  function toast(msg, isErr, action){
    var t = $('lab-toast'); t.textContent = msg;
    if (action) { var b = document.createElement('button'); b.type = 'button'; b.className = 'adm-link lab-toast-act'; b.textContent = action.label; b.addEventListener('click', function(){ t.hidden = true; action.run(); }); t.appendChild(document.createTextNode(' ')); t.appendChild(b); }
    t.dataset.act = action ? '1' : ''; t.className = 'adm-toast' + (isErr ? ' is-error' : ''); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.hidden = true; }, action ? 12000 : 3200);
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

  // ---------- เข้าระบบ ----------
  // header/เมนูซ้ายโชว์เฉพาะตอนเข้าระบบแล้ว (หน้า login มีแค่ชื่อบริษัท — ภาพผู้ใช้ 2026-10-20)
  function setShell(on){
    $('lab-user').hidden = !on; $('lab-sidebar').hidden = !on; $('lab-hamburger').hidden = !on;
    if (!on) $('lab-portal-link').hidden = true;
    closeUserMenu(); closeNav();
  }
  function closeUserMenu(){ $('lab-user-menu').hidden = true; $('lab-user-btn').setAttribute('aria-expanded', 'false'); }
  function closeNav(){ $('lab-sidebar').classList.remove('is-open'); $('lab-hamburger').setAttribute('aria-expanded', 'false'); }
  $('lab-user-btn').addEventListener('click', function(ev){
    ev.stopPropagation();
    var open = $('lab-user-menu').hidden;
    $('lab-user-menu').hidden = !open; $('lab-user-btn').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('lab-hamburger').addEventListener('click', function(){
    var open = !$('lab-sidebar').classList.contains('is-open');
    $('lab-sidebar').classList.toggle('is-open', open); $('lab-hamburger').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('lab-sidebar').addEventListener('click', function(ev){ if (ev.target.closest('a')) closeNav(); });
  document.addEventListener('click', function(ev){ if (!$('lab-user').contains(ev.target)) closeUserMenu(); });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape') { closeUserMenu(); closeNav(); } });

  function showGate(msg){
    me = null;
    setShell(false);
    $('lab-loading').hidden = true; $('lab-app').hidden = true;
    staff.mountGate($('lab-gate'), {title: 'เข้าสู่ระบบจัดการห้องทดลอง', team: 'lab', bu: BU, message: msg,
      intro: 'เข้าสู่ระบบด้วยบัญชีผู้ใช้ (อีเมลและรหัสผ่าน) — ทุกการบันทึกจะเก็บชื่อของคุณเป็นผู้บันทึก',
      onSignedIn: function(){ enter(); }});
  }
  function enter(){
    return sb.rpc('lab_whoami', {p_bu: BU}).then(function(r){
      if (r.error) throw r.error;
      me = {email: r.data.email, name: r.data.name, canWrite: r.data.can_write !== false, isAdmin: r.data.is_admin === true, canRecipe: r.data.can_recipe === true, canVariety: r.data.can_variety === true};
      $('lab-nav-recipes').hidden = !me.canRecipe;   // ตั้งสูตรอาหาร — เฉพาะสิทธิ์ lab_recipe (0032)
      // บรรทัดล่างของชิปผู้ใช้ = ตำแหน่งที่ Admin กรอก (ไม่กรอก = ชื่อทีม / บัญชีผู้ใช้) + "ดูอย่างเดียว" ถ้าไม่มีสิทธิ์บันทึก
      var pos = r.data.staff ? staff.positionOf(r.data) : (r.data.position || 'บัญชีผู้ใช้');
      if (!me.canWrite) pos += ' · ดูอย่างเดียว';
      $('lab-who-name').textContent = me.name; $('lab-who-pos').textContent = pos;
      $('lab-menu-name').textContent = me.name; $('lab-menu-sub').textContent = me.email;
      $('lab-new-btn').hidden = !me.canWrite;
      setShell(true);
      // ลิงก์กลับ Portal: โชว์เมื่อบัญชีนี้เข้า Production ได้ด้วย (Portal มีให้เลือก 2 หน้า)
      sb.rpc('prod_whoami', {p_bu: BU}).then(function(x){ portalOk = !x.error && !!me; syncPortalLink(); }, function(){});
      $('lab-gate').hidden = true; $('lab-loading').hidden = true; $('lab-app').hidden = false;
      return loadData();
    }).catch(function(e){ showGate(errText(e)); });
  }
  $('lab-switch-btn').addEventListener('click', function(){ staff.signOut('manual'); });
  $('lab-profile-btn').addEventListener('click', function(){ closeUserMenu(); if (window.pslOpenProfile) window.pslOpenProfile(); });
  // แก้ชื่อที่โปรไฟล์ → เปลี่ยนชื่อบนชิปผู้ใช้ทันที (ชื่อผู้บันทึกในประวัติฝั่งฐานข้อมูลใช้ชื่อใหม่อยู่แล้ว)
  window.addEventListener('psl-profile-changed', function(ev){
    var nm = ev.detail && ev.detail.display_name; if (!nm) return;
    if (me) me.name = nm; $('lab-who-name').textContent = nm; $('lab-menu-name').textContent = nm;
  });
  staff.onSignedOut(function(reason){
    document.querySelectorAll('.modal-overlay').forEach(function(m){ m.hidden = true; });
    location.hash = ''; showGate(staff.reasonText(reason));
  });

  // ---------- ข้อมูล ----------
  function loadData(){
    var T = ['rnd_varieties', 'rnd_media', 'rnd_kpi_targets', 'rnd_lots', 'rnd_moves', 'rnd_losses', 'rnd_deliveries', 'rnd_closures', 'lab_lot_opening', 'prod_receipts', 'rnd_media_preps'];
    var names = Promise.all(['process_roles', 'process_zones', 'process_nodes'].map(function(t){
      return sb.from(t).select('*').eq('bu', BU).then(function(r){ if (r.error) throw r.error; return r.data || []; });
    })).then(function(r){ return stageNamesFrom(r[0], r[1], r[2]); }, function(){ return {}; });
    var adds = fetchAll('rnd_lot_additions').then(function(r){ return r; }, function(){ return []; });   // ตารางเพิ่มใน 0057 — ยังไม่มี = ไม่มีรายการ
    return Promise.all(T.map(fetchAll).concat([names, adds])).then(function(res){
      D = {}; T.forEach(function(t, i){ D[t.replace('rnd_', '')] = res[i]; });
      NAMES = res[T.length] || {}; D.lot_additions = res[T.length + 1] || [];
      compute(); fillFilters(); fillModalOptions(); route(!!CUR);
    }).catch(function(e){ toast('โหลดข้อมูลไม่สำเร็จ: ' + errText(e), true); });
  }
  // เลขขั้นตามที่ผังกระบวนการ (Main Process) นับ — แถวที่มีกล่อง process นับเป็น 1 ขั้น, ขั้นที่ 10 แยก 10A/10B ตาม slot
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
  function stepName(k){ return LAB_NAMES[k] || NAMES[k] || FALLBACK_NAMES[k] || ''; }
  function stepLabel(k){ return k == null ? '?' : k; }
  function stepTitle(k){ return k == null ? 'ไม่ทราบขั้น (ข้อมูลเดิม)' : 'ขั้นที่ ' + stepLabel(k) + (stepName(k) ? ': ' + stepName(k) : ''); }
  function stepIdx(k){ var i = STEPS.indexOf(k); return k == null ? -1 : i < 0 ? 99 : i; }
  function cycleNum(c){ return +(String(c || 'C0').slice(1)) || 0; }
  function planSize(k){ var m = PLAN[k] && /(\d+)\s*oz/i.exec(PLAN[k].stage || ''); return m ? m[1] + ' oz' : null; }
  function group(rows){ var m = {}; rows.forEach(function(r){ (m[r.lot_id] = m[r.lot_id] || []).push(r); }); return m; }
  // แหล่งที่มาของสายพันธุ์ (rnd_varieties.origin, 0035) — ใช้ในรหัส Lot
  var ORIGINS = [['TH', 'ไทย'], ['CN', 'จีน'], ['VN', 'เวียดนาม'], ['LA', 'ลาว'], ['MM', 'เมียนมา'], ['IN', 'อินเดีย'], ['ID', 'อินโดนีเซีย'], ['PH', 'ฟิลิปปินส์'], ['MY', 'มาเลเซีย'], ['TW', 'ไต้หวัน'], ['JP', 'ญี่ปุ่น']];
  function originName(c){ var x = ORIGINS.filter(function(o){ return o[0] === c; })[0]; return c ? c + (x ? ' — ' + x[1] : '') : ''; }
  function varietyOf(code){ return (D.varieties || []).filter(function(x){ return x.code === code; })[0] || null; }
  function varietyName(code){ var v = varietyOf(code); return v ? (v.th_name || v.sci_name || code) : code; }
  function startTotal(lotId){ var l = (D.lots || []).filter(function(r){ return r.lot_id === lotId; })[0]; return (l ? +l.start_bottles || 0 : 0) + ((G && G.addSum && G.addSum[lotId]) || 0); }
  function isNew(r){ return !!r.created_at; }   // บันทึกจากหน้า LAB (แถวเดิมจาก Excel ไม่มี created_at)
  function byWhen(dateKey){
    return function(a, b){
      var x = a[dateKey] + (a.created_at || ''), y = b[dateKey] + (b.created_at || '');
      return x < y ? -1 : x > y ? 1 : (a.id || 0) - (b.id || 0);
    };
  }

  // สมุดบัญชีขวดของ Lot เดียว → ตำแหน่ง (Cycle + ขั้น) พร้อมสถิติของแต่ละตำแหน่งสำหรับตาราง "เส้นทางตามขั้นตอน"
  function ledger(lotId){
    var pos = {}, list = [];
    function at(c, st){
      var k = c + '|' + (st == null ? '' : st);
      if (!pos[k]) { pos[k] = {cycle: c, step: st, bottles: 0, inQty: 0, firstIn: null, since: null, medium: null, size: null,
        contam: 0, other: 0, outs: [], sent: 0, opening: false, lastIn: null, range: null, ev: []}; list.push(pos[k]); }
      return pos[k];
    }
    // วันเริ่มนับของตำแหน่ง (since) = วันเข้าขั้นของ "ชุดที่เก่าสุดที่ยังมีขวดเหลืออยู่" — คำนวณท้ายฟังก์ชันจากชุดขวดเข้า/ออก (เข้าก่อนออกก่อน; ขวดแท็กรายใบไม่ได้ จึงสมมติว่าชุดเก่าถูกหยิบทำก่อน)
    function flow(p, d, q, kind){ if (d && q) p.ev.push({d: d, q: q, k: kind === 'in' ? 0 : 1}); }
    function enter(p, d, q){ if (!p.firstIn || d < p.firstIn) p.firstIn = d; if (!p.lastIn || d >= p.lastIn) p.lastIn = d; flow(p, d, q, 'in'); }
    // ยอดยกมา: 1 แถวต่อตำแหน่ง (Lot หนึ่งมีขวดอยู่หลายขั้นพร้อมกันได้ — ดู 0014_lab_opening_positions.sql)
    (G.opening[lotId] || []).forEach(function(o){
      var p0 = at(o.cycle || 'C0', o.step);
      p0.bottles += +o.bottles || 0; p0.inQty += +o.bottles || 0; p0.opening = true;
      enter(p0, o.since, +o.bottles || 0); p0.medium = o.medium || null; p0.size = o.size || null;
    });
    // ขวดที่เพิ่มเข้า Lot เดิมภายหลัง (0057): เข้าขั้นเริ่มต้นของ Lot รอบ C0 — วันที่เริ่มนับขั้นยังเป็นวันแรกของตำแหน่งนั้น
    (G.additions[lotId] || []).forEach(function(a){
      var pa = at('C0', G.lotStep[lotId] || '1'), q = +a.bottles || 0;
      pa.bottles += q; pa.inQty += q;
      enter(pa, a.added_on, q);
      if (!pa.medium && a.medium) pa.medium = a.medium;
    });
    (G.moves[lotId] || []).filter(isNew).sort(byWhen('moved_on')).forEach(function(m){
      var from = at(m.cycle, m.from_step), to = at(m.to_cycle || m.cycle, m.to_step);
      from.bottles -= +m.good_bottles || 0;
      from.outs.push(m); flow(from, m.moved_on, +m.good_bottles || 0, 'out');
      to.bottles += +m.new_bottles || 0; to.inQty += +m.new_bottles || 0;
      enter(to, m.moved_on, +m.new_bottles || 0);
      if (m.moved_on >= to.lastIn) { to.medium = m.medium || to.medium; to.size = m.new_size || to.size; }
    });
    (G.losses[lotId] || []).filter(isNew).forEach(function(x){
      var p = at(x.cycle, x.step); p.bottles -= +x.bottles || 0; flow(p, x.lost_on, +x.bottles || 0, 'out');
      if (/^ปนเปื้อน/.test(x.loss_type)) p.contam += +x.bottles || 0; else p.other += +x.bottles || 0;
    });
    (G.deliveries[lotId] || []).filter(isNew).forEach(function(d){
      if (d.status === 'ตีกลับ') return;
      var p = at(d.cycle, d.from_step); p.bottles -= +d.sent_bottles || 0; p.sent += +d.sent_bottles || 0; flow(p, d.sent_on, +d.sent_bottles || 0, 'out');
    });
    list.forEach(function(p){
      var q = [];
      p.ev.sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : a.k - b.k; }).forEach(function(e){
        if (e.k === 0) { q.push({d: e.d, q: e.q}); return; }
        var need = e.q; while (need > 0 && q.length) { var t0 = q[0]; if (t0.q > need) { t0.q -= need; need = 0; } else { need -= t0.q; q.shift(); } }
      });
      if (q.length) { p.since = q[0].d; if (q[q.length - 1].d !== q[0].d) p.range = [q[0].d, q[q.length - 1].d]; }
      else p.since = p.lastIn;
      delete p.ev;
    });
    return list.sort(function(a, b){ return cycleNum(a.cycle) - cycleNum(b.cycle) || stepIdx(a.step) - stepIdx(b.step); });
  }

  // สถานะของ 1 ตำแหน่ง (Cycle × ขั้น): kind = unknown | future | noplan | ok (over = วันที่อยู่ในขั้น − กำหนด)
  function posState(p, t){
    if (p.step == null) return {kind: 'unknown'};
    var plan = PLAN[p.step] ? PLAN[p.step].days : 0, inStep = days(p.since, t);
    if (inStep < 0) return {kind: 'future'};
    if (!plan) return {kind: 'noplan'};
    return {kind: 'ok', over: inStep - plan};
  }
  function stFromOver(worst, future, unknown){
    if (worst != null && worst > 0) return {key: 'late', text: 'เลยกำหนด ' + n(worst) + ' วัน', cls: 'is-late'};
    if (worst != null) return {key: 'ontime', text: 'ตามกำหนด', cls: ''};
    if (future) return {key: 'none', text: 'วันที่บันทึกเกินวันนี้', cls: 'is-none'};
    if (unknown) return {key: 'none', text: 'ไม่ทราบขั้น', cls: 'is-none'};
    return {key: 'none', text: 'ไม่มีกำหนด', cls: 'is-none'};
  }

  var G = {};
  function compute(){
    var t = today();
    G = {moves: group(D.moves), losses: group(D.losses), deliveries: group(D.deliveries), opening: group(D.lab_lot_opening || []), additions: group(D.lot_additions || []), lotStep: {}, addSum: {}};
    D.lots.forEach(function(l){ G.lotStep[l.lot_id] = l.start_step || '1'; });
    (D.lot_additions || []).forEach(function(a){ G.addSum[a.lot_id] = (G.addSum[a.lot_id] || 0) + (+a.bottles || 0); });
    var closed = {};
    D.closures.forEach(function(c){ closed[c.lot_id] = c; });
    LOTS = D.lots.map(function(l){
      var c = closed[l.lot_id] || null;
      var all = ledger(l.lot_id);
      var live = all.filter(function(p){ return p.bottles > 0; });
      var remain = live.reduce(function(s, p){ return s + p.bottles; }, 0);
      var inLab = !c && remain > 0;
      // สถานะ = ตำแหน่งที่เลยกำหนดมากที่สุด (กติกาเดียวกับสถานะรายขั้นใน posState)
      var worst = null, unknown = false, noPlan = false, future = false;
      live.forEach(function(p){
        var s = posState(p, t);
        if (s.kind === 'unknown') unknown = true;
        else if (s.kind === 'future') future = true;
        else if (s.kind === 'noplan') noPlan = true;
        else if (worst == null || s.over > worst) worst = s.over;
      });
      var st;
      if (!inLab) st = {key: 'out', text: c ? (c.result || 'ปิด Lot แล้ว') : 'ไม่มีขวดคงเหลือ', cls: 'is-none'};
      else st = stFromOver(worst, future, unknown);
      // รายการย่อยรายขั้นตอน: รวมทุก Cycle ที่อยู่ขั้นเดียวกัน (ขวดรวมกัน, สถานะ = ตัวที่เลยกำหนดมากที่สุดของขั้นนั้น)
      var byStep = {}, groups = [];
      live.forEach(function(p){
        var k = p.step == null ? '?' : p.step, g = byStep[k];
        if (!g) { g = byStep[k] = {step: p.step, bottles: 0, worst: null, unknown: false, future: false}; groups.push(g); }
        g.bottles += p.bottles;
        var s = posState(p, t);
        if (s.kind === 'unknown') g.unknown = true;
        else if (s.kind === 'future') g.future = true;
        else if (s.kind === 'ok' && (g.worst == null || s.over > g.worst)) g.worst = s.over;
      });
      groups.sort(function(a, b){ return stepIdx(a.step) - stepIdx(b.step); });
      groups.forEach(function(g){ g.status = stFromOver(g.worst, g.future, g.unknown); });
      var steps = live.map(function(p){ return p.step; });
      return {lot: l, id: l.lot_id, variety: varietyName(l.variety_code), steps: steps, positions: all, live: live,
              remain: remain, inLab: inLab, status: st, closure: c, groups: groups};
    }).sort(function(a, b){ return a.lot.start_date < b.lot.start_date ? 1 : a.lot.start_date > b.lot.start_date ? -1 : (a.id < b.id ? 1 : -1); });
  }

  // ---------- การ์ดสรุป ----------
  function tile(label, value, sub, cls, extra){
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + label + '</span></div>' +
      '<div class="rr-sum-value ' + (cls || 'is-plain') + '">' + value + '</div><p class="stat-sub">' + sub + '</p>' + (extra || '') + '</div>';
  }
  function renderStats(){
    var inLab = LOTS.filter(function(x){ return x.inLab; });
    var late = inLab.filter(function(x){ return x.status.key === 'late'; }).length;
    var ym = today().slice(0, 7), mon = TH_MONTH[+ym.slice(5, 7) - 1];
    // Production รับเข้าเดือนนี้ = การรับแต่ละครั้ง (prod_receipts — 1 ใบแบ่งรับได้หลายครั้ง) ตามวันที่รับ + ใบเดิมที่รับแล้วแต่ไม่มีแถวการรับ
    var rcSlip = {}; (D.prod_receipts || []).forEach(function(r){ rcSlip[r.delivery_no + '|' + r.lot_id] = 1; });
    var got = (D.prod_receipts || []).filter(function(r){ return (r.received_on || '').slice(0, 7) === ym; })
      .reduce(function(s, r){ return s + (+r.received || 0); }, 0) +
      D.deliveries.filter(function(d){ return d.status === 'Production รับแล้ว' && !rcSlip[d.delivery_no + '|' + d.lot_id] && (d.received_on || '').slice(0, 7) === ym; })
      .reduce(function(s, d){ return s + (+(d.received_bottles != null ? d.received_bottles : d.sent_bottles) || 0); }, 0);
    var tgt = deliveryTarget();
    // อัตราของเสีย = ขวดเสียทุกสาเหตุ ÷ ขวดที่ผ่านมือทั้งหมด — เฉพาะ Lot ที่ยังมีขวดเหลืออยู่ (ไม่นับ Lot ตายหมด/ปิดแล้ว/ส่งมอบครบ)
    // ขวดที่ผ่านมือ = ยอดยกมา + ขวดที่ได้จากการย้ายขั้น (inQty ใน ledger) ; แยกปนเปื้อน ("ปนเปื้อน …") กับสาเหตุอื่น
    var handled = 0, contam = 0, other = 0;
    inLab.forEach(function(x){ x.positions.forEach(function(p){ handled += p.inQty; contam += p.contam; other += p.other; }); });
    var lost = contam + other, waste = handled ? lost / handled * 100 : null;
    $('lab-stats').innerHTML =
      tile('จำนวน Lot ทั้งหมดใน LAB', n(inLab.length) + ' Lot', 'Lot ที่อยู่ในห้อง LAB ไม่รวมส่งมอบและตายหมด', null,
        '<div><button type="button" class="rr-link-chip" data-var-summary>ดูจำนวนขวดตามสายพันธุ์</button></div>') +
      tile('ส่งมอบสำเร็จ', n(got) + ' ขวด / ' + mon, 'ส่งมอบให้ Production' + (tgt ? ' เป้าหมาย ' + tgt + ' ขวด/เดือน' : ''), null,
        '<div><button type="button" class="rr-link-chip" data-deliv-history>ดูประวัติการส่งมอบ</button></div>') +
      tile('Lot ที่เลยกำหนดย้ายขั้น', n(late) + ' Lot', 'Lot ที่อยู่ในห้อง LAB ไม่รวมส่งมอบและตายหมด', late ? 'is-fail' : 'is-plain') +
      tile('อัตราของเสีย', waste == null ? '—' : (Math.round(waste * 10) / 10) + '%',
        'เสียจากปนเปื้อน ' + n(contam) + ' ขวด · เสียจากสาเหตุอื่น ' + n(other) + ' ขวด<br>จากขวดที่ผ่านมือ ' + n(handled) + ' ขวด (เฉพาะ Lot ที่ยังมีขวดเหลือ)', waste > 5 ? 'is-fail' : 'is-plain');
  }

  // ---------- ตาราง ----------
  function opt(v, label, sel){ return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  // ---------- dropdown เลือกได้หลายค่า (.psl-multi — component กลาง ดู style.css) ----------
  function multiSelect(host, onChange){
    var label = host.getAttribute('data-label') || '', all = [], sel = [], searchable = host.hasAttribute('data-search'), qtext = '';
    host.innerHTML = '<button type="button" class="dept-focus-select psl-select psl-multi-btn" aria-haspopup="listbox" aria-expanded="false"></button>' +
      '<div class="psl-multi-panel" role="listbox" aria-multiselectable="true" hidden></div>';
    var btn = host.firstChild, panel = host.lastChild;
    function text(){
      var names = all.filter(function(o){ return sel.indexOf(o.v) >= 0; }).map(function(o){ return o.label; });
      btn.textContent = 'เลือก' + label + ': ' + (!names.length ? 'ทั้งหมด' : names.length <= 1 ? names[0] : names.length + ' รายการ');
      btn.title = names.join(', ');
    }
    function listHtml(){
      var q = qtext.trim().toLowerCase(), rows = all.filter(function(o){ return !q || String(o.label).toLowerCase().indexOf(q) >= 0; });
      return rows.length ? rows.map(function(o){
        return '<label class="psl-multi-opt"><input type="checkbox" value="' + esc(o.v) + '"' + (sel.indexOf(o.v) >= 0 ? ' checked' : '') + '><span>' + esc(o.label) + '</span>' +
          (o.q != null ? '<em class="psl-multi-q">' + esc(o.q) + '</em>' : '') + '</label>';
      }).join('') : '<div class="psl-multi-none">ไม่พบรายการ</div>';
    }
    function draw(){
      panel.innerHTML = '<div class="psl-multi-head"><span>เลือกได้หลายรายการ</span><span class="psl-multi-acts">' +
        (searchable ? '<button type="button" class="adm-link" data-all>เลือกทั้งหมด</button>' : '') +
        '<button type="button" class="adm-link" data-clear' + (sel.length ? '' : ' disabled') + '>ล้างที่เลือก</button></span></div>' +
        (searchable ? '<input type="search" class="psl-multi-search" placeholder="พิมพ์เพื่อค้นหา" aria-label="ค้นหา' + esc(label) + '" value="' + esc(qtext) + '">' : '') +
        '<div class="psl-multi-list">' + listHtml() + '</div>';
    }
    function place(){
      var r = btn.getBoundingClientRect(), room = window.innerHeight - r.bottom - 12;
      panel.style.left = r.left + 'px'; panel.style.top = (r.bottom + 4) + 'px'; panel.style.minWidth = r.width + 'px';
      panel.style.maxHeight = Math.max(160, Math.min(340, room)) + 'px';
    }
    function open(){
      document.querySelectorAll('.psl-multi-panel:not([hidden])').forEach(function(p){ p.hidden = true; p.parentNode.firstChild.setAttribute('aria-expanded', 'false'); });
      qtext = ''; draw(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); place();
      var si = panel.querySelector('.psl-multi-search'); if (si) si.focus();
    }
    function close(){ panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function(){ panel.hidden ? open() : close(); });
    panel.addEventListener('change', function(ev){
      var c = ev.target; if (c.type !== 'checkbox') return;
      // ค้นหาอยู่: เก็บค่าที่เลือกไว้ก่อนหน้าที่ถูกกรองออกจากรายการด้วย
      var shown = [].map.call(panel.querySelectorAll('.psl-multi-list input'), function(i){ return i.value; });
      sel = sel.filter(function(v){ return shown.indexOf(v) < 0; }).concat([].map.call(panel.querySelectorAll('.psl-multi-list input:checked'), function(i){ return i.value; }));
      text(); panel.querySelector('[data-clear]').disabled = !sel.length; onChange();
    });
    panel.addEventListener('input', function(ev){
      if (!ev.target.classList.contains('psl-multi-search')) return;
      qtext = ev.target.value; panel.querySelector('.psl-multi-list').innerHTML = listHtml();
    });
    panel.addEventListener('click', function(ev){
      if (ev.target.closest('[data-all]')) { sel = all.map(function(o){ return o.v; }); text(); draw(); onChange(); return; }
      if (!ev.target.closest('[data-clear]')) return;
      sel = []; text(); draw(); onChange();
    });
    document.addEventListener('click', function(ev){ if (!panel.hidden && !host.contains(ev.target)) close(); });
    document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && !panel.hidden) { close(); btn.focus(); } });
    window.addEventListener('resize', function(){ if (!panel.hidden) place(); });
    window.addEventListener('scroll', function(){ if (!panel.hidden) place(); }, true);
    text();
    return {
      set: function(opts){ all = opts; sel = sel.filter(function(v){ return opts.some(function(o){ return o.v === v; }); }); text(); },
      get: function(){ return sel.slice(); }
    };
  }
  var fVariety = multiSelect($('lab-f-variety'), function(){ renderTable(); });
  var fStep = multiSelect($('lab-f-step'), function(){ renderTable(); });

  var SORT = {key: 'date', dir: 'desc'};   // ค่าตั้งต้น = วันที่เริ่มใหม่สุดก่อน
  function fillFilters(){
    var keep = {t: $('lab-f-status').value, y: $('lab-f-year').value, m: $('lab-f-month').value};
    var names = {}, years = {}; LOTS.forEach(function(x){ names[x.variety] = 1; years[x.lot.start_date.slice(0, 4)] = 1; });
    fVariety.set(Object.keys(names).sort(function(a, b){ return a.localeCompare(b, 'th'); }).map(function(v){ return {v: v, label: v}; }));
    fStep.set(STEPS.map(function(s){ return {v: s, label: 'ขั้นที่ ' + stepLabel(s)}; }).concat([{v: '?', label: 'ไม่ทราบขั้น'}]));
    $('lab-f-status').innerHTML = [['', 'สถานะ: ทั้งหมด'], ['late', 'สถานะ: เลยกำหนด'], ['ontime', 'สถานะ: ตามกำหนด'],
      ['none', 'สถานะ: ไม่มีกำหนด / ไม่ทราบขั้น'], ['out', 'สถานะ: ออกจาก LAB แล้ว']]
      .map(function(o){ return opt(o[0], o[1], o[0] === keep.t); }).join('');
    $('lab-f-year').innerHTML = opt('', 'ปี: ทั้งหมด') + Object.keys(years).sort().reverse()
      .map(function(y){ return opt(y, 'ปี: ' + y, y === keep.y); }).join('');
    $('lab-f-month').innerHTML = opt('', 'เดือน: ทั้งหมด') + TH_MONTH.map(function(m, i){
      var v = (i < 9 ? '0' : '') + (i + 1); return opt(v, 'เดือน: ' + m, v === keep.m); }).join('');
  }
  function sortRows(rows){
    var k = SORT.key, d = SORT.dir === 'asc' ? 1 : -1;
    return rows.slice().sort(function(a, b){
      var c = k === 'remain' ? (a.remain || 0) - (b.remain || 0)
            : k === 'date' ? (a.lot.start_date < b.lot.start_date ? -1 : a.lot.start_date > b.lot.start_date ? 1 : 0)
            : a.id.localeCompare(b.id, 'en', {numeric: true});
      return c ? c * d : a.id.localeCompare(b.id, 'en', {numeric: true});
    });
  }
  function renderTable(){
    var q = $('lab-q').value.trim().toLowerCase(), ft = $('lab-f-status').value, fy = $('lab-f-year').value, fm = $('lab-f-month').value;
    var fv = fVariety.get(), fs = fStep.get();
    var inLab = LOTS.filter(function(x){ return x.inLab; }).length;
    var rows = LOTS.filter(function(x){
      if (ft === 'out' ? x.inLab : !x.inLab) return false;
      if (ft && ft !== 'out' && x.status.key !== ft) return false;
      if (fv.length && fv.indexOf(x.variety) < 0) return false;
      if (fs.length && !fs.some(function(k){ return x.steps.indexOf(k === '?' ? null : k) >= 0; })) return false;
      if (fy && x.lot.start_date.slice(0, 4) !== fy) return false;
      if (fm && x.lot.start_date.slice(5, 7) !== fm) return false;
      if (q && (x.id + ' ' + x.variety + ' ' + x.lot.variety_code).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    rows = sortRows(rows);
    document.querySelectorAll('.lab-table th[data-sort]').forEach(function(th){
      var on = th.getAttribute('data-sort') === SORT.key;
      th.setAttribute('aria-sort', on ? (SORT.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      th.classList.toggle('is-sorted', on);
      th.lastChild.textContent = on ? (SORT.dir === 'asc' ? '▲' : '▼') : '↕';
    });
    $('lab-count').textContent = n(inLab) + ' รายการ';
    $('lab-shown').textContent = 'แสดง ' + n(rows.length) + ' รายการ';
    $('lab-rows').innerHTML = rows.length ? rows.map(function(x){
      var multi = x.inLab && x.groups.length > 1, lot = esc(x.id);
      var main = '<tr class="lab-row' + (multi ? ' has-sub' : '') + '" tabindex="0" data-lot="' + lot + '" title="ดูรายละเอียด Lot">' +
        '<td>' + lot + '</td><td>' + esc(x.variety) + '</td>' +
        '<td>' + (x.remain == null ? '—' : n(x.remain) + ' ขวด') + '</td><td>' + dmy(x.lot.start_date) + '</td>' +
        '<td class="lab-step-cell">' + (multi ? '<span class="lab-sub-count">' + n(x.groups.length) + ' ขั้นตอน</span>' : stepCell(x.steps)) + '</td>' +
        '<td><span class="rr-due ' + x.status.cls + '">' + esc(x.status.text) + '</span></td></tr>';
      if (!multi) return main;
      // รายการย่อย: บรรทัดละขั้นตอน พร้อมจำนวนขวดและสถานะของขั้นนั้น
      return main + x.groups.map(function(g, i){
        return '<tr class="lab-row lab-subrow' + (i === x.groups.length - 1 ? ' is-last' : '') + '" tabindex="-1" data-lot="' + lot + '" title="ดูรายละเอียด Lot">' +
          '<td></td><td></td><td>' + n(g.bottles) + ' ขวด</td><td></td>' +
          '<td class="lab-step-cell">' + stepCell([g.step]) + '</td>' +
          '<td><span class="rr-due ' + g.status.cls + '">' + esc(g.status.text) + '</span></td></tr>';
      }).join('');
    }).join('') : '<tr><td colspan="6"><div class="adm-empty">ไม่พบ Lot ที่ตรงกับตัวกรอง</div></td></tr>';
  }
  ['lab-q', 'lab-f-status', 'lab-f-year', 'lab-f-month'].forEach(function(id){
    $(id).addEventListener(id === 'lab-q' ? 'input' : 'change', renderTable);
  });
  function sortBy(th){
    var k = th.getAttribute('data-sort');
    SORT = k === SORT.key ? {key: k, dir: SORT.dir === 'asc' ? 'desc' : 'asc'} : {key: k, dir: 'asc'};
    renderTable();
  }
  document.querySelectorAll('.lab-table th[data-sort]').forEach(function(th){
    th.addEventListener('click', function(){ sortBy(th); });
    th.addEventListener('keydown', function(ev){ if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); sortBy(th); } });
  });
  $('lab-rows').addEventListener('click', function(ev){
    var tr = ev.target.closest('tr[data-lot]'); if (tr) location.hash = 'lot/' + encodeURIComponent(tr.getAttribute('data-lot'));
  });
  $('lab-rows').addEventListener('keydown', function(ev){
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var tr = ev.target.closest('tr[data-lot]'); if (tr) { ev.preventDefault(); location.hash = 'lot/' + encodeURIComponent(tr.getAttribute('data-lot')); }
  });

  function deliveryTarget(){
    var row = (D.kpi_targets || []).filter(function(k){ return /ส่งมอบ/.test(k.kpi); })[0];
    var m = row && /([\d,]+)/.exec(row.target || '');
    return m ? m[1] : null;
  }

  // ---------- รายละเอียด Lot ----------
  var CUR = null;                 // Lot ที่เปิดอยู่ (แถวใน LOTS)
  function fmtTime(ts){
    var d = new Date(ts);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function posLabel(p){ return p.cycle + ' · ' + stepTitle(p.step); }
  // ขั้นตอนปัจจุบันในตารางรวม: "ขั้นที่ N: ชื่อขั้น" บรรทัดละขั้น (ขั้นเดียวกันคนละ Cycle แสดงครั้งเดียว)
  function stepCell(steps){
    var seen = {}, out = [];
    steps.forEach(function(k){ var key = k == null ? '?' : k; if (seen[key]) return; seen[key] = 1; out.push(k); });
    if (!out.length) return '—';
    return out.map(function(k){
      return '<div>' + (k == null ? 'ไม่ทราบขั้น' : '<b>ขั้นที่ ' + esc(stepLabel(k)) + '</b>' + (stepName(k) ? ' ' + esc(stepName(k)) : '')) + '</div>';
    }).join('');
  }
  // การฟอกฆ่าเชื้อ (rnd_lots.sterilization) → "Ethanol 70% 1 นาที, Clorox 10% 15 นาที"
  function sterText(l){
    var a = Array.isArray(l && l.sterilization) ? l.sterilization : [];
    return a.map(function(it){ return [it.chem, it.conc, it.minutes != null ? n(+it.minutes) + ' นาที' : ''].filter(Boolean).join(' '); }).join(', ');
  }
  // แสดงในหน้ารายละเอียด Lot: ทีละสารตามลำดับที่ใช้ "1) Ethanol 75% · 3 นาที"
  function sterList(l){
    var a = Array.isArray(l && l.sterilization) ? l.sterilization : [];
    if (!a.length) return '<b>ไม่มีข้อมูล</b>';
    return a.map(function(it, i){
      return '<b>' + (a.length > 1 ? (i + 1) + ') ' : '') + esc([it.chem, it.conc].filter(Boolean).join(' ')) + '</b>' +
        (it.minutes != null ? ' · ' + n(+it.minutes) + ' นาที' : '');
    }).join('<span class="lab-ster-sep">→</span>');
  }
  function renderLot(id){
    var x = LOTS.filter(function(r){ return r.id === id; })[0];
    if (!x) { location.hash = ''; return; }
    CUR = x;
    var l = x.lot, v = varietyOf(l.variety_code);
    $('lab-lot-title').textContent = x.id;
    var vname = v ? (v.th_name ? '<b>' + esc(v.th_name) + '</b> <i>' + esc(v.sci_name) + '</i>' : '<b><i>' + esc(v.sci_name) + '</i></b>') : '<b>' + esc(l.variety_code) + '</b>';
    $('lab-lot-meta').innerHTML = '<span>สายพันธุ์ ' + vname + '</span><span>ประเภท <b>' + esc(l.tissue_type) + '</b></span>' +
      '<span>เริ่มเพาะ <b>' + dmy(l.start_date) + '</b></span><span>ขั้นเริ่มต้น <b>ขั้นที่ ' + esc(stepLabel(l.start_step || '1')) + '</b></span>' +
      '<span>แหล่งที่มา <b>' + esc(l.source || '—') + '</b></span>' +
      '<span>สูตรอาหารเริ่มต้น <b>' + (l.start_medium ? medLink(l.start_medium) : 'ไม่มีข้อมูล') + '</b>' + (l.start_prep_id ? ' (' + esc(l.start_prep_id) + ')' : '') + '</span>' +
      '<span>ผู้สร้าง Lot <b>' + esc(l.recorder || '—') + '</b>' + (l.created_at ? ' · ' + dmy(String(l.created_at).slice(0, 10)) : ' · ข้อมูลเดิม') + '</span>' +
      '<span class="is-full">ฟอกฆ่าเชื้อ ' + sterList(l) + '</span>' +
      (x.closure ? '<span>ปิด Lot <b>' + dmy(x.closure.closed_on) + '</b> · ' + esc(x.closure.result || '') + '</span>' : '');
    $('lab-close-lot-btn').hidden = !!x.closure || !me.canWrite;
    $('lab-add-bottles-btn').hidden = !!x.closure || !me.canWrite;

    var lost = (G.losses[x.id] || []).reduce(function(s, r){ return s + (+r.bottles || 0); }, 0);
    var sent = (G.deliveries[x.id] || []).reduce(function(s, r){ return s + (r.status !== 'ตีกลับ' ? +r.sent_bottles || 0 : 0); }, 0);
    var remain = x.closure ? 0 : x.remain;
    var tgt = deliveryTarget();
    $('lab-lot-facts').innerHTML =
      tile('ขวดเริ่มต้น', n(startTotal(x.id)) + ' ขวด', (G.addSum[x.id] ? 'เริ่ม ' + n(l.start_bottles || 0) + ' + เพิ่มภายหลัง ' + n(G.addSum[x.id]) + ' ขวด' : 'จำนวนขวดเริ่มต้นเพาะของ Lot นี้')) +
      tile('ขวดคงเหลือ', n(remain) + ' ขวด', x.closure ? 'ปิด Lot แล้ว' : 'ขวดที่เหลือรอดในกระบวนการ') +
      tile('จำนวนของเสีย', n(lost) + ' ขวด', 'ขวดที่เสียในกระบวนการ', lost ? 'is-fail' : 'is-plain') +
      tile('ส่งมอบ', sent ? n(sent) + ' ขวด' : 'ยังไม่มีการส่งมอบ', 'ส่งมอบให้ Production' + (tgt ? ' เป้าหมาย ' + tgt + ' ขวด/เดือน' : ''));

    renderPositions(x);
    fillRouteFilters(x);
    renderRoute(); renderLog();
  }

  function canSubculture(p){ return SUBCULTURE_STEPS.indexOf(p.step) >= 0 && cycleNum(p.cycle) < LAST_CYCLE; }
  // ขั้นที่ 9 ไปต่อได้ทางเดียวคือเร่งราก (10B) — ผู้ใช้สั่ง 2026-10-14; วนเป็นแม่พันธุ์ใช้ "ทำ Sub-Culture"
  var ROOT_STEP = '10B';
  function moveTargets(p){
    if (p.step === '9') return [{step: ROOT_STEP, cycle: p.cycle}];
    var i = p.step == null ? -1 : LAB_ORDER.indexOf(p.step);
    if (p.step != null && i < 0) return [];
    // 10A ไม่ใช่ปลายทางของการย้ายขั้น (ผู้ใช้สั่ง 2026-11-27) — วนเป็นแม่พันธุ์ใช้ Sub-Culture → ขั้นที่ 6 รอบถัดไป
    return LAB_ORDER.slice(i + 1).filter(function(k){ return k !== '10A'; }).map(function(k){ return {step: k, cycle: p.cycle}; });
  }
  // รายการปลายทางของปุ่ม "ย้ายขั้น" = ขั้นถัดไป + Sub-Culture (ขั้นที่ 6 Cycle ถัดไป) ถ้าทำได้
  function allTargets(p){
    var t = moveTargets(p);
    if (canSubculture(p)) t = t.concat([{step: '6', cycle: 'C' + (cycleNum(p.cycle) + 1)}]);
    return t;
  }
  function renderPositions(x){
    var t = today();
    if (x.closure) { $('lab-pos-list').innerHTML = '<div class="rr-panel lab-pos-empty">Lot นี้ปิดแล้ว (' + esc(x.closure.result || '') + ' · ' + dmy(x.closure.closed_on) + ')</div>'; return; }
    if (!x.live.length) { $('lab-pos-list').innerHTML = '<div class="rr-panel lab-pos-empty">ไม่มีขวดคงเหลือใน Lot นี้</div>'; return; }
    $('lab-pos-list').innerHTML = x.live.map(function(p, i){
      var plan = p.step && PLAN[p.step] ? PLAN[p.step].days : 0, inStep = days(p.since, t);
      var bits = ['Cycle ' + esc(p.cycle), p.range ? 'เข้าขั้น ' + dmy(p.range[0]) + ' – ' + dmy(p.range[1]) + ' (นับจากชุดแรก)' : dmy(p.since)];
      if (plan) bits.push('<span' + (inStep > plan ? ' class="rr-due is-late"' : '') + '>' + n(inStep) + ' วัน จาก ' + plan + '</span>');
      else bits.push(n(inStep) + ' วัน' + (p.step === '10A' ? ' (ไม่มีกำหนดเปลี่ยนขั้น)' : ''));
      if (p.medium) bits.push('สูตรอาหาร ' + medLink(p.medium));
      var btns = [];
      if (me.canWrite && allTargets(p).length) btns.push('<button type="button" class="btn btn-primary" data-act="move" data-pos="' + i + '">ย้ายขั้น</button>');
      if (me.canWrite) btns.push('<button type="button" class="btn" data-act="loss" data-pos="' + i + '">บันทึกขวดเสีย</button>');
      if (me.canWrite && DELIVER_STEPS.indexOf(p.step) >= 0) btns.push('<button type="button" class="btn" data-act="deliver" data-pos="' + i + '">ส่งมอบ</button>');
      return '<article class="rr-panel lab-pos-card"><div class="lab-pos-main">' +
        '<h3 class="lab-pos-title">' + esc(stepTitle(p.step)) + '</h3>' +
        '<p class="lab-pos-sub">' + bits.join(' · ') + '</p>' +
        (btns.length ? '<div class="lab-pos-btns">' + btns.join('') + '</div>' : '') + '</div>' +
        '<div class="lab-pos-count"><b>' + n(p.bottles) + '</b><span>ขวด</span></div></article>';
    }).join('');
  }
  $('lab-pos-list').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-act]'); if (!b || !CUR) return;
    var p = CUR.live[+b.getAttribute('data-pos')]; if (!p) return;
    var act = b.getAttribute('data-act');
    if (act === 'move') openMove(p, false);
    else if (act === 'loss') openLoss(p);
    else if (act === 'deliver') openDeliver(p);
  });
  $('lab-close-lot-btn').addEventListener('click', function(){ if (CUR && !CUR.closure) openClose(); });

  // ---------- แท็บ: เส้นทางตามขั้นตอน / Log ----------
  $('lab-lot-tabs').addEventListener('click', function(ev){
    var b = ev.target.closest('.mini-tab'); if (!b) return;
    [].forEach.call($('lab-lot-tabs').querySelectorAll('.mini-tab'), function(x){
      var on = x === b; x.setAttribute('aria-selected', on ? 'true' : 'false');
      $(x.getAttribute('aria-controls')).hidden = !on;
    });
  });
  function fillRouteFilters(x){
    var keep = {c: $('lab-r-cycle').value, s: $('lab-r-step').value};
    var cycles = [], steps = [];
    x.positions.forEach(function(p){
      if (cycles.indexOf(p.cycle) < 0) cycles.push(p.cycle);
      var k = p.step == null ? '?' : p.step; if (steps.indexOf(k) < 0) steps.push(k);
    });
    cycles.sort(function(a, b){ return cycleNum(a) - cycleNum(b); });
    steps.sort(function(a, b){ return stepIdx(a === '?' ? null : a) - stepIdx(b === '?' ? null : b); });
    $('lab-r-cycle').innerHTML = opt('', 'Cycle: ทั้งหมด') + cycles.map(function(c){ return opt(c, 'Cycle: ' + c, c === keep.c); }).join('');
    $('lab-r-step').innerHTML = opt('', 'เลือกขั้น: ทั้งหมด') + steps.map(function(k){
      return opt(k, 'เลือกขั้น: ' + (k === '?' ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + stepLabel(k)), k === keep.s);
    }).join('');
  }
  ['lab-r-cycle', 'lab-r-step'].forEach(function(id){ $(id).addEventListener('change', renderRoute); });
  function routeStatus(p, x){
    if (p.bottles > 0) {
      if (!x.closure) return '<span class="rr-pill is-wip">กำลังดำเนินการ</span>';
      return /^สำเร็จ/.test(x.closure.result || '') ? '<span class="rr-pill is-ok">ผ่านแล้ว</span>' : '<span class="rr-pill is-fail">ไม่สำเร็จ</span>';
    }
    if (p.outs.length || p.sent) return '<span class="rr-pill is-ok">ผ่านแล้ว</span>';
    return '<span class="rr-pill is-fail">ไม่สำเร็จ</span>';
  }
  function dash(v){ return v ? n(v) : '—'; }
  function renderRoute(){
    var x = CUR; if (!x) return;
    var fc = $('lab-r-cycle').value, fs = $('lab-r-step').value;
    var hasOld = (G.moves[x.id] || []).concat(G.losses[x.id] || [], G.deliveries[x.id] || []).some(function(r){ return !isNew(r); });
    var rows = x.positions.filter(function(p){
      if (fc && p.cycle !== fc) return false;
      if (fs && (p.step == null ? '?' : p.step) !== fs) return false;
      return p.inQty > 0 || p.bottles !== 0 || p.outs.length || p.sent;
    });
    var head = '<tr><th>Cycle</th><th>ขั้น</th><th>เข้าขั้น</th><th class="num">ขวดเข้า</th><th class="num">ปนเปื้อน</th><th class="num">เสียอื่น</th>' +
      '<th>ย้ายขวด (จาก → ไป)</th><th class="num">ส่งมอบ</th><th>สถานะ</th></tr>';
    $('lab-route-body').innerHTML = '<table class="rev-table lab-route-table"><thead>' + head + '</thead><tbody>' + (rows.length ? rows.map(function(p){
      var outs = p.outs.map(function(m){
        var to = (m.to_cycle && m.to_cycle !== m.cycle ? m.to_cycle + ' · ' : '') + stepLabel(m.to_step);
        return n(m.good_bottles) + ' → ' + n(m.new_bottles) + ' (' + esc(to) + ')';
      }).join('<br>');
      return '<tr><td>' + esc(p.cycle) + '</td><td>' + esc(p.step == null ? 'ไม่ทราบขั้น' : stepLabel(p.step) + ' ' + stepName(p.step)) +
        (p.opening && hasOld ? '<span class="lab-note">ยอดยกมาจากข้อมูลเดิม</span>' : '') + '</td>' +
        '<td>' + dmy(p.firstIn) + '</td><td class="num big">' + n(p.inQty) + '</td><td class="num big">' + dash(p.contam) + '</td>' +
        '<td class="num big">' + dash(p.other) + '</td><td>' + (outs || '—') + '</td><td class="num big">' + dash(p.sent) + '</td>' +
        '<td>' + routeStatus(p, x) + '</td></tr>';
    }).join('') : '<tr><td colspan="9"><div class="adm-empty">ไม่มีข้อมูลตามตัวกรอง</div></td></tr>') + '</tbody></table>';
  }
  // Log: ทุกเหตุการณ์ของ Lot — แถวจากหน้า LAB มีเวลาที่กดบันทึก, แถวเดิมจาก Excel มีแค่วันที่อ้างอิง
  function renderLog(){
    var x = CUR; if (!x) return;
    var E = [], l = x.lot;
    function push(r, when, ref, what, where, detail, who){
      E.push({ts: r.created_at || null, sort: (r.created_at || ref + 'T00:00:00'), ref: ref, what: what, where: where, detail: detail, who: who, back: !!r.backdated});
    }
    push(l, null, l.start_date, 'สร้าง Lot', 'C0 · ขั้นที่ ' + stepLabel(l.start_step || '1'), n(l.start_bottles || 0) + ' ขวด' + (l.start_medium ? ' · ' + medLink(l.start_medium) : '') +
      (l.start_prep_id ? ' (' + esc(l.start_prep_id) + ')' : '') +
      (sterText(l) ? ' · ฟอกฆ่าเชื้อ: ' + esc(sterText(l)) : ''), l.recorder);
    (G.additions[x.id] || []).forEach(function(a){
      push(a, null, a.added_on, 'เพิ่มขวดเข้า Lot', 'C0 · ขั้นที่ ' + stepLabel(l.start_step || '1'), n(a.bottles) + ' ขวด' + (a.medium ? ' · ' + medLink(a.medium) : '') + (a.note ? ' · ' + esc(a.note) : ''), a.recorder);
    });
    (G.moves[x.id] || []).forEach(function(m){
      if (!isNew(m) && m.from_step == null && /^ยอดยกมา/.test(m.note || '')) {   // ยอดยกมาตอนเริ่มนับใหม่ (2026-10-09)
        push(m, null, m.moved_on, 'ยอดยกมา', esc(m.to_cycle || m.cycle) + ' · ' + (m.to_step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + stepLabel(m.to_step)),
          n(m.new_bottles || 0) + ' ขวด' + (m.medium ? ' · ' + medLink(m.medium) : '') + ' · ' + esc(m.note), m.recorder);
        return;
      }
      var to = (m.to_cycle && m.to_cycle !== m.cycle ? m.to_cycle + ' · ' : '') + 'ขั้นที่ ' + stepLabel(m.to_step);
      push(m, null, m.moved_on, 'ย้ายขั้น', esc(m.cycle) + ' · ' + (m.from_step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + stepLabel(m.from_step)) + ' → ' + (m.to_step == null ? 'ไม่ทราบขั้น' : esc(to)),
        (m.good_bottles != null ? n(m.good_bottles) + ' ขวด' + (m.good_size ? ' (' + esc(m.good_size) + ')' : '') : '—') + ' → ' +
        (m.new_bottles != null ? n(m.new_bottles) + ' ขวด' + (m.new_size ? ' (' + esc(m.new_size) + ')' : '') : '—') + (m.medium ? ' · ' + medLink(m.medium) : '') +
        (m.prep_id ? ' (' + esc(m.prep_id) + ')' : ''), m.recorder);
    });
    var lossGroups = {};
    (G.losses[x.id] || []).forEach(function(r){
      var k = r.created_at ? r.created_at + '|' + r.step : 'old' + r.id;
      (lossGroups[k] = lossGroups[k] || []).push(r);
    });
    Object.keys(lossGroups).forEach(function(k){
      var g = lossGroups[k], r = g[0];
      push(r, null, r.lost_on, 'บันทึกขวดเสีย', esc(r.cycle) + ' · ' + (r.step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + stepLabel(r.step)),
        g.map(function(x){ return esc(x.loss_type) + ' ' + n(x.bottles) + ' ขวด'; }).join(', '), r.recorder);
    });
    (G.deliveries[x.id] || []).forEach(function(d){
      push(d, null, d.sent_on, 'ส่งมอบ', esc(d.cycle) + ' · ' + (d.from_step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + stepLabel(d.from_step)),
        esc(d.delivery_no) + ' · ' + n(d.sent_bottles) + ' ขวด · ' + esc(d.status) +
        (d.status === 'Production รับบางส่วน' ? ' (รับแล้ว ' + n(d.received_bottles || 0) + ' ขวด)' :
         d.status === 'Production รับแล้ว' && d.received_bottles != null && +d.received_bottles !== +d.sent_bottles ? ' (รับจริง ' + n(d.received_bottles) + ' ขวด)' : '') +
        (d.batch_id ? ' · Batch ' + esc(d.batch_id) : '') +
        (d.status === 'ตีกลับ' ? ' ' + dmy(d.received_on) + (d.reject_reason ? ' — ' + esc(d.reject_reason) : '') + ' · ขวดกลับเข้า Lot' : '') +
        (d.delivery_no ? ' · <button type="button" class="adm-link" data-dl-doc="' + esc(d.delivery_no) + '">ดูตัวอย่างเอกสาร</button>' : ''), d.sender);
    });
    if (x.closure) push(x.closure, null, x.closure.closed_on, x.closure.auto ? 'ปิด Lot อัตโนมัติ' : 'ปิด Lot', esc(x.closure.last_step || '—'),
      esc(x.closure.result || '') + (x.closure.remaining ? ' · คงเหลือ ' + n(x.closure.remaining) + ' ขวด' : '') + (x.closure.note ? ' · ' + esc(x.closure.note) : ''), x.closure.approver);
    E.sort(function(a, b){ return a.sort < b.sort ? 1 : a.sort > b.sort ? -1 : 0; });
    $('lab-log-tab').textContent = 'Log การบันทึก (' + n(E.length) + ')';
    $('lab-log-body').innerHTML = '<table class="rev-table lab-route-table"><thead><tr><th>เวลาที่บันทึก</th><th>วันที่อ้างอิง</th><th>รายการ</th>' +
      '<th>Cycle / ขั้น</th><th>รายละเอียด</th><th>ผู้บันทึก</th></tr></thead><tbody>' + E.map(function(e){
        return '<tr><td>' + (e.ts ? fmtTime(e.ts) : '<span class="lab-note">ข้อมูลเดิม</span>') + '</td><td>' + dmy(e.ref) +
          (e.back ? ' <span class="adm-dirty">บันทึกย้อนหลัง</span>' : '') + '</td><td>' + e.what + '</td><td>' + e.where + '</td><td>' + e.detail +
          '</td><td>' + esc(e.who || '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  // ---------- เอกสารใบส่งมอบ (ดูตัวอย่าง / พิมพ์ / PDF — ../entry/delivery-doc.js ใช้ร่วมกับหน้า Production) ----------
  // 1 ใบส่งมอบ (delivery_no) = 1 เอกสาร; ใบเดียวกันที่มีหลายแถว (หลาย Lot) แสดงเป็นหลายบรรทัด
  // สูตรอาหาร/ขนาดขวดอ่านจากตำแหน่ง (Cycle + ขั้น) ที่ส่งออกมาจาก ledger — ไม่มีข้อมูล = ขีด
  function deliveryDocFor(no){
    var rows = (D.deliveries || []).filter(function(d){ return d.delivery_no === no; });
    if (!rows.length) return null;
    var first = rows[0];
    return {
      delivery_no: no, sent_on: first.sent_on, sender: first.sender, status: first.status, note: first.note,
      receiver: first.receiver, received_on: first.received_on, bu: BU,
      lines: rows.map(function(d){
        var lot = LOTS.filter(function(x){ return x.id === d.lot_id; })[0];
        var pos = lot ? lot.positions.filter(function(p){ return p.cycle === d.cycle && (p.step == null ? null : p.step) === (d.from_step == null ? null : d.from_step); })[0] : null;
        var lt = D.lots.filter(function(l){ return l.lot_id === d.lot_id; })[0];
        return {lot_id: d.lot_id, variety: lot ? lot.variety : '', tissue: lt ? lt.tissue_type : '', cycle: d.cycle, step: d.from_step,
          step_name: d.from_step == null ? '' : stepName(d.from_step), medium: pos && pos.medium, size: pos && pos.size,
          bottles: d.sent_bottles, received_bottles: d.received_bottles};
      })
    };
  }
  // การรับของ Production ตามเลขใบส่งมอบ: แถวการรับ (prod_receipts — ใบหนึ่งรับได้หลายครั้ง) + ลายเซ็นผู้ตรวจรับของแต่ละครั้ง
  // (prod_receipt_signatures อ่านได้เฉพาะผู้เข้าระบบ, ดึงตอนเปิดเอกสารเท่านั้นเพราะเป็นรูป — ดึงไม่ได้ก็แสดงเอกสารต่อโดยไม่มีลายเซ็น)
  function fetchSignatures(no){
    return sb.from('prod_receipt_signatures').select('*').eq('delivery_no', no).then(function(r){ return r.error ? [] : (r.data || []); }, function(){ return []; });
  }
  function attachReceipts(doc, sigs){
    var bySig = {}; sigs.forEach(function(g){ bySig[g.intake_no] = g; });
    var rc = (D.prod_receipts || []).filter(function(r){ return r.delivery_no === doc.delivery_no; });
    var seen = {};
    doc.receipts = rc.map(function(r){
      var g = r.intake_no ? bySig[r.intake_no] : null; if (g) seen[g.intake_no] = 1;
      return {intake_no: r.intake_no, received_on: r.received_on, received: r.received, receiver: r.receiver,
        signed_by: g && g.signed_by, signed_at: g && g.signed_at, signature: g && g.signature};
    });
    // ลายเซ็นที่ไม่มีแถวใน prod_receipts (เช่น การรับถูกจัดการต่อ) — ยังแสดงให้ครบ
    sigs.forEach(function(g){ if (!seen[g.intake_no]) doc.receipts.push({intake_no: g.intake_no, received_on: (g.signed_at || '').slice(0, 10), received: null, signed_by: g.signed_by, signed_at: g.signed_at, signature: g.signature}); });
    var names = []; doc.receipts.forEach(function(r){ var w = r.signed_by || r.receiver; if (w && names.indexOf(w) < 0) names.push(w); });
    if (names.length) doc.receiver = names.join(', ');
    var last = doc.receipts.map(function(r){ return r.received_on || ''; }).sort().pop();
    if (last) doc.received_on = last;
    return doc;
  }
  function openDeliveryDoc(no){
    var doc = deliveryDocFor(no);
    if (!doc) { toast('ไม่พบใบส่งมอบ ' + no, true); return; }
    if (!window.pslDeliveryDoc) { toast('โหลดตัวสร้างเอกสารไม่สำเร็จ — รีเฟรชหน้าแล้วลองใหม่', true); return; }
    return fetchSignatures(no).then(function(sigs){ window.pslDeliveryDoc.open(attachReceipts(doc, sigs)); });
  }
  document.addEventListener('click', function(ev){
    var b = ev.target.closest && ev.target.closest('[data-dl-doc]');
    if (b) { ev.preventDefault(); openDeliveryDoc(b.getAttribute('data-dl-doc')); }
  });

  // ---------- ประวัติการส่งมอบ (#deliveries) ----------
  // ทุกใบส่งมอบจาก rnd_deliveries กรองตามเดือน/ปีของวันที่ส่งมอบ (sent_on) — ยอดรวมไม่นับใบที่ถูกตีกลับ (ขวดกลับเข้า Lot แล้ว)
  var DELIV_STATUS = {'Production รับแล้ว': 'is-ok', 'Production รับบางส่วน': 'is-wip', 'รอ Production ยืนยันรับ': 'is-wip', 'ตีกลับ': 'is-fail'};
  function fillDelivFilters(){
    var keep = {y: $('lab-d-year').value, m: $('lab-d-month').value}, years = {};
    D.deliveries.forEach(function(d){ if (d.sent_on) years[d.sent_on.slice(0, 4)] = 1; });
    $('lab-d-year').innerHTML = opt('', 'ปี: ทั้งหมด') + Object.keys(years).sort().reverse()
      .map(function(y){ return opt(y, 'ปี: ' + y, y === keep.y); }).join('');
    $('lab-d-month').innerHTML = opt('', 'เดือน: ทั้งหมด') + TH_MONTH.map(function(m, i){
      var v = (i < 9 ? '0' : '') + (i + 1); return opt(v, 'เดือน: ' + m, v === keep.m); }).join('');
  }
  function renderDeliveries(){
    var fy = $('lab-d-year').value, fm = $('lab-d-month').value;
    var rows = D.deliveries.filter(function(d){
      var s = d.sent_on || '';
      return (!fy || s.slice(0, 4) === fy) && (!fm || s.slice(5, 7) === fm);
    }).sort(function(a, b){
      return a.sent_on < b.sent_on ? 1 : a.sent_on > b.sent_on ? -1 : (a.delivery_no < b.delivery_no ? 1 : -1);
    });
    var live = rows.filter(function(d){ return d.status !== 'ตีกลับ'; });
    var sum = function(list, f){ return list.reduce(function(s, d){ return s + (+f(d) || 0); }, 0); };
    var sent = sum(live, function(d){ return d.sent_bottles; });
    // รับบางส่วน = นับส่วนที่รับแล้วใน "รับแล้ว" และส่วนที่เหลือใน "รอรับ"
    var rec = live.filter(function(d){ return d.status === 'Production รับแล้ว' || d.status === 'Production รับบางส่วน'; });
    var part = live.filter(function(d){ return d.status === 'Production รับบางส่วน'; });
    var wait = live.filter(function(d){ return d.status === 'รอ Production ยืนยันรับ' || d.status === 'Production รับบางส่วน'; });
    var rej = rows.length - live.length;
    var scope = fm ? 'เดือน ' + TH_MONTH[+fm - 1] + (fy ? ' ' + fy : ' (ทุกปี)') : fy ? 'ปี ' + fy : 'ทั้งหมด';
    $('lab-deliv-stats').innerHTML =
      tile('ส่งมอบรวม', n(sent) + ' ขวด', scope + ' · ' + n(live.length) + ' ใบส่งมอบ (ไม่นับใบที่ถูกตีกลับ)') +
      tile('Production รับแล้ว', n(sum(rec, function(d){ return d.received_bottles != null ? d.received_bottles : d.sent_bottles; })) + ' ขวด',
        n(rec.length) + ' ใบ · นับตามจำนวนที่รับจริง' + (part.length ? ' (รับบางส่วน ' + n(part.length) + ' ใบ)' : '')) +
      tile('รอ Production ยืนยันรับ', n(sum(wait, function(d){ return (+d.sent_bottles || 0) - (d.status === 'Production รับบางส่วน' ? +d.received_bottles || 0 : 0); })) + ' ขวด', n(wait.length) + ' ใบ') +
      tile('ตีกลับ', n(rej) + ' ใบ', 'ขวดกลับเข้า Lot เดิม ไม่นับในยอดส่งมอบ', rej ? 'is-fail' : 'is-plain');
    $('lab-deliv-count').textContent = n(rows.length) + ' รายการ';
    $('lab-deliv-shown').textContent = 'แสดง ' + n(rows.length) + ' รายการ · รวมส่งมอบ ' + n(sent) + ' ขวด';
    $('lab-deliv-rows').innerHTML = rows.length ? rows.map(function(d){
      var lot = LOTS.filter(function(x){ return x.id === d.lot_id; })[0];
      var got = d.status === 'Production รับบางส่วน' ? '<span class="lab-note">รับแล้ว ' + n(d.received_bottles || 0) + '</span>'
        : d.status === 'Production รับแล้ว' && d.received_bottles != null && +d.received_bottles !== +d.sent_bottles
        ? '<span class="lab-note">รับจริง ' + n(d.received_bottles) + '</span>' : '';
      return '<tr><td>' + dmy(d.sent_on) + '</td><td>' + esc(d.delivery_no || '—') + '</td>' +
        '<td><a class="adm-link" href="#lot/' + encodeURIComponent(d.lot_id) + '">' + esc(d.lot_id) + '</a></td>' +
        '<td>' + esc(lot ? lot.variety : '—') + '</td>' +
        '<td>' + esc(d.cycle || '—') + ' · ' + (d.from_step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + stepLabel(d.from_step)) + '</td>' +
        '<td class="num"><b>' + n(d.sent_bottles || 0) + '</b> ' + got + '</td>' +
        '<td><span class="rr-pill ' + (DELIV_STATUS[d.status] || 'is-wip') + '">' + esc(d.status || '—') + '</span></td>' +
        '<td>' + esc(d.sender || '—') + '</td>' +
        '<td>' + (d.delivery_no ? '<button type="button" class="adm-link" data-dl-doc="' + esc(d.delivery_no) + '">ดูเอกสาร</button>' : '—') + '</td></tr>';
    }).join('') : '<tr><td colspan="9"><div class="adm-empty">' + (D.deliveries.length ? 'ไม่มีการส่งมอบในช่วงที่เลือก' : 'ยังไม่มีการส่งมอบ') + '</div></td></tr>';
  }
  ['lab-d-year', 'lab-d-month'].forEach(function(id){ $(id).addEventListener('change', renderDeliveries); });
  $('lab-stats').addEventListener('click', function(ev){
    if (ev.target.closest('[data-deliv-history]')) location.hash = 'deliveries';
    else if (ev.target.closest('[data-var-summary]')) location.hash = 'varieties';
  });
  $('lab-deliv-back').addEventListener('click', function(){ location.hash = ''; });

  // ---------- จำนวนขวดตามสายพันธุ์ (#varieties) ----------
  // ขวดคงเหลือ (remain จาก ledger) ของ Lot ที่อยู่ใน LAB รวมตามสายพันธุ์ แยกกิ่งพันธุ์/เมล็ด — เรียงขวดมาก→น้อย
  function renderVarieties(){
    var by = {}, total = 0, lots = 0;
    LOTS.forEach(function(x){
      if (!x.inLab) return;
      var code = x.lot.variety_code, g = by[code] || (by[code] = {code: code, lots: 0, branch: 0, seed: 0, all: 0});
      g.lots++; g.all += x.remain; total += x.remain; lots++;
      if (x.lot.tissue_type === 'เมล็ด') g.seed += x.remain; else g.branch += x.remain;
    });
    var rows = Object.keys(by).map(function(k){ return by[k]; })
      .sort(function(a, b){ return b.all - a.all || (varietyName(a.code) < varietyName(b.code) ? -1 : 1); });
    var sumB = rows.reduce(function(s, g){ return s + g.branch; }, 0), sumS = total - sumB;
    function cell(v){ return v ? n(v) : '<span class="lab-muted">—</span>'; }
    $('lab-var-count').textContent = n(rows.length) + ' สายพันธุ์';
    $('lab-var-shown').textContent = n(rows.length) + ' สายพันธุ์ · ' + n(lots) + ' Lot · รวม ' + n(total) + ' ขวด';
    $('lab-var-rows').innerHTML = rows.length ? rows.map(function(g){
      var v = varietyOf(g.code);
      var name = v ? (v.th_name ? esc(v.th_name) + (v.sci_name ? ' <i class="lab-muted">' + esc(v.sci_name) + '</i>' : '') : '<i>' + esc(v.sci_name || g.code) + '</i>') : esc(g.code);
      return '<tr><td>' + name + '</td><td class="num">' + n(g.lots) + '</td><td class="num">' + cell(g.branch) + '</td>' +
        '<td class="num">' + cell(g.seed) + '</td><td class="num"><b>' + n(g.all) + '</b></td>' +
        '<td class="num">' + (total ? (Math.round(g.all / total * 1000) / 10) + '%' : '—') + '</td></tr>';
    }).join('') + '<tr class="lab-var-total"><td><b>รวม</b></td><td class="num"><b>' + n(lots) + '</b></td><td class="num"><b>' + n(sumB) +
      '</b></td><td class="num"><b>' + n(sumS) + '</b></td><td class="num"><b>' + n(total) + '</b></td><td class="num"><b>100%</b></td></tr>'
      : '<tr><td colspan="6"><div class="adm-empty">ยังไม่มี Lot ในห้อง LAB</div></td></tr>';
  }
  $('lab-var-back').addEventListener('click', function(){ location.hash = ''; });

  function route(keepScroll){
    var m = /^#lot\/(.+)$/.exec(location.hash), dv = location.hash === '#deliveries', vr = location.hash === '#varieties';
    var md = /^#(media(\/|$)|prep\/|prep-new(\/|$)|prep-edit\/)/.test(location.hash);   // สูตรอาหาร + การเตรียมอาหาร — lab/media.js
    var rc = location.hash === '#recipes';                     // ตั้งสูตรอาหาร — lab/recipes.js
    var br = location.hash === '#breeds';                      // ทะเบียนสายพันธุ์ — lab/varieties.js
    var rp = /^#report(\/|$)/.test(location.hash);                      // รายงาน R&D — lab/report.js
    $('lab-overview').hidden = !!m || dv || vr || md || rc || br || rp; $('lab-lot').hidden = !m; $('lab-deliv').hidden = !dv; $('lab-var').hidden = !vr;
    var navKey = md ? 'media' : rc ? 'recipes' : br ? 'breeds' : rp ? 'report' : 'lots';
    [].forEach.call(document.querySelectorAll('[data-app-tab]'), function(t){
      var on = t.getAttribute('data-app-tab') === navKey;
      t.classList.toggle('is-active', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    if (window.pslMedia) window.pslMedia.route(md ? location.hash : null);
    if (window.pslRecipes) window.pslRecipes.route(rc);
    if (window.pslBreeds) window.pslBreeds.route(br);
    if (window.pslReport) window.pslReport.route(rp, rp ? location.hash.slice(8) : '');
    if (md || rc || br || rp) CUR = null;
    else if (m) renderLot(decodeURIComponent(m[1]));
    else if (dv) { CUR = null; fillDelivFilters(); renderDeliveries(); }
    else if (vr) { CUR = null; renderVarieties(); }
    else { CUR = null; renderStats(); renderTable(); }
    syncPortalLink();
    if (!keepScroll && !rp) window.scrollTo(0, 0);   // รายงาน R&D จัดการตำแหน่งเลื่อนเอง (report.js: จำ/คืนตำแหน่งเมื่อกลับจากหน้าย่อย)
  }
  // ลิงก์กลับ Portal เฉพาะหน้าหลัก (ภาพรวม / เตรียมอาหารพืช / ตั้งสูตร) — หน้าย่อยมีปุ่มกลับของตัวเอง ให้เหลือปุ่มย้อนกลับปุ่มเดียว
  var portalOk = false;
  function syncPortalLink(){
    var h = location.hash, top = h === '' || h === '#' || h === '#media' || h === '#recipes' || h === '#breeds';
    $('lab-portal-link').hidden = !portalOk || !me || !top;
  }
  window.addEventListener('hashchange', function(){ if (D) route(); });
  $('lab-back-btn').addEventListener('click', function(){ location.hash = ''; });

  // ---------- Modal ทั่วไป ----------
  function bindModal(m, onOpenFocus){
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
    return function(){ input.value = today(); input.max = today(); sync(); };
  }
  function segInit(box){
    box.innerHTML = SIZES.map(function(z){ return '<button type="button" class="btn" data-size="' + z + '" aria-pressed="false">' + z + '</button>'; }).join('');
    box.addEventListener('click', function(ev){ var b = ev.target.closest('[data-size]'); if (b) segSet(box, b.getAttribute('data-size')); });
  }
  function segSet(box, v){
    [].forEach.call(box.querySelectorAll('[data-size]'), function(b){
      var on = b.getAttribute('data-size') === v; b.classList.toggle('btn-primary', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    box.setAttribute('data-value', v || '');
  }
  function intOf(el){ var v = el.value.trim(); return /^\d+$/.test(v) ? +v : null; }
  function saving(btn, on, label){ btn.disabled = on; btn.textContent = on ? 'กำลังบันทึก…' : label; }
  function afterSave(msg, action){ return loadData().then(function(){ toast(msg, false, action); }); }
  function checkDate(d, p){
    if (!d) return 'กรุณาระบุวันที่';
    if (d > today()) return 'วันที่ต้องไม่เกินวันนี้';
    if (CUR && d < CUR.lot.start_date) return 'วันที่ต้องไม่ก่อนวันเริ่มเพาะของ Lot (' + dmy(CUR.lot.start_date) + ')';
    return '';
  }

  // ---------- Modal: ย้ายขั้นตอน ----------
  var mvModal = $('lab-move-modal'), mvPos = null, mvDateReset = dateField($('mv-date'));
  bindModal(mvModal);
  segInit($('mv-good-size')); segInit($('mv-new-size'));
  function openMove(p){
    mvPos = p;
    $('lab-move-form').reset(); $('mv-error').textContent = '';
    $('lab-move-title').textContent = mvLabel();
    $('mv-save').textContent = mvLabel();
    var targets = allTargets(p);
    $('mv-to').innerHTML = targets.map(function(t, i){
      return opt(t.step, 'ขั้นที่ ' + stepLabel(t.step) + (stepName(t.step) ? ' — ' + stepName(t.step) : '') +
        (t.cycle !== p.cycle ? ' (Sub-Culture → Cycle ' + t.cycle + ')' : ''), i === 0);
    }).join('');
    mvDateReset();
    $('mv-good').value = p.bottles; $('mv-good').max = p.bottles;
    $('mv-have').textContent = 'มีอยู่ ' + n(p.bottles) + ' ขวด';
    $('mv-new').value = p.bottles;
    segSet($('mv-good-size'), p.size || planSize(p.step) || '8 oz');
    syncMoveTarget();
    syncMoveMedium(p.medium && D.media.some(function(m){ return m.name === p.medium; }) ? p.medium : '');
    mvModal.hidden = false; $('mv-to').focus();
  }
  function mvLabel(){ return 'ย้ายขั้น'; }
  function syncMoveTarget(){ segSet($('mv-new-size'), planSize($('mv-to').value) || $('mv-good-size').getAttribute('data-value') || '8 oz'); }
  $('mv-to').addEventListener('change', function(){ syncMoveTarget(); syncMoveMedium(); });
  $('mv-save').addEventListener('click', function(){
    var p = mvPos, d = $('mv-date').value, good = intOf($('mv-good')), nw = intOf($('mv-new'));
    var gs = $('mv-good-size').getAttribute('data-value'), ns = $('mv-new-size').getAttribute('data-value');
    var err = !$('mv-to').value ? 'กรุณาเลือกขั้นที่จะย้ายไป' : checkDate(d) ||
      (!good ? 'จำนวนขวดที่นำมาย้ายต้องเป็นจำนวนเต็มมากกว่า 0' : good > p.bottles ? 'ขั้นนี้มีอยู่ ' + n(p.bottles) + ' ขวด' :
       !nw ? 'จำนวนขวดที่ได้ต้องเป็นจำนวนเต็มมากกว่า 0' : !gs || !ns ? 'กรุณาเลือกขนาดขวด' : '');
    $('mv-error').textContent = err; if (err) return;
    var btn = $('mv-save'); saving(btn, true);
    sb.rpc('lab_move_step', {p_email: me.email, p_bu: BU, p_lot: CUR.id, p_cycle: p.cycle, p_from_step: p.step, p_to_step: $('mv-to').value,
      p_moved_on: d, p_good: good, p_good_size: gs, p_new: nw, p_new_size: ns, p_medium: $('mv-medium').value || null}).then(function(r){
      saving(btn, false, mvLabel());
      if (r.error) throw r.error;
      mvModal.hidden = true;
      return afterSave('ย้าย ' + n(good) + ' ขวดไปขั้นที่ ' + stepLabel($('mv-to').value) + (r.data.to_cycle !== p.cycle ? ' (' + r.data.to_cycle + ')' : '') + ' แล้ว' +
        (r.data.backdated ? ' (บันทึกย้อนหลัง)' : ''));
    }).catch(function(e){ saving(btn, false, mvLabel()); $('mv-error').textContent = errText(e); });
  });

  // ---------- Modal: บันทึกของเสีย ----------
  var lsModal = $('lab-loss-modal'), lsPos = null, lsDateReset = dateField($('ls-date'));
  bindModal(lsModal);
  function lossRow(){
    return '<div class="lab-loss-row"><select class="dept-focus-select psl-select" data-f="type" aria-label="สาเหตุ">' + opt('', '— สาเหตุ —') +
      LOSS_TYPES.map(function(t){ return opt(t, t); }).join('') + '</select>' +
      '<input type="number" min="1" step="1" inputmode="numeric" placeholder="0" data-f="bottles" aria-label="จำนวนขวด">' +
      '<button type="button" class="btn" data-del aria-label="ลบสาเหตุนี้">✕</button></div>';
  }
  function lossItems(){
    return [].map.call($('ls-rows').querySelectorAll('.lab-loss-row'), function(r){
      return {type: r.querySelector('[data-f="type"]').value, bottles: intOf(r.querySelector('[data-f="bottles"]')), raw: r.querySelector('[data-f="bottles"]').value.trim()};
    });
  }
  function lossSummary(){
    var items = lossItems(), total = 0, contam = 0;
    items.forEach(function(it){ if (it.bottles) { total += it.bottles; if (/^ปนเปื้อน/.test(it.type)) contam += it.bottles; } });
    $('ls-summary').textContent = 'หลังบันทึก: ขั้น ' + stepLabel(lsPos.step) + ' เหลือ ' + n(lsPos.bottles - total) + ' ขวด · นับเป็น Contamination ' + n(contam) + ' ขวด';
  }
  function openLoss(p){
    lsPos = p;
    $('lab-loss-form').reset(); $('ls-error').textContent = '';
    lsDateReset();
    $('ls-rows').innerHTML = lossRow();
    lossSummary();
    lsModal.hidden = false; $('ls-date').focus();
  }
  $('ls-add').addEventListener('click', function(){ $('ls-rows').insertAdjacentHTML('beforeend', lossRow()); lossSummary(); });
  $('ls-rows').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-del]'); if (!b) return;
    if ($('ls-rows').children.length > 1) b.closest('.lab-loss-row').remove();
    else { b.closest('.lab-loss-row').outerHTML = lossRow(); }
    lossSummary();
  });
  ['input', 'change'].forEach(function(t){ $('ls-rows').addEventListener(t, lossSummary); });
  $('ls-save').addEventListener('click', function(){
    var p = lsPos, d = $('ls-date').value, items = lossItems().filter(function(it){ return it.type || it.raw; });
    var total = items.reduce(function(s, it){ return s + (it.bottles || 0); }, 0);
    var bad = items.filter(function(it){ return !it.type || !it.bottles; })[0];
    var err = checkDate(d) || (!items.length ? 'กรุณาระบุสาเหตุและจำนวนขวด' : bad ? (!bad.type ? 'กรุณาเลือกสาเหตุให้ครบทุกแถว' : 'จำนวนขวดต้องเป็นจำนวนเต็มมากกว่า 0') :
      total > p.bottles ? 'ขั้นนี้มีอยู่ ' + n(p.bottles) + ' ขวด — บันทึก ' + n(total) + ' ขวดไม่ได้' : '');
    $('ls-error').textContent = err; if (err) return;
    var btn = $('ls-save'); saving(btn, true);
    sb.rpc('lab_record_loss', {p_email: me.email, p_bu: BU, p_lot: CUR.id, p_cycle: p.cycle, p_step: p.step, p_lost_on: d,
      p_items: items.map(function(it){ return {type: it.type, bottles: it.bottles}; })}).then(function(r){
      saving(btn, false, 'บันทึก');
      if (r.error) throw r.error;
      lsModal.hidden = true;
      return afterSave('บันทึกขวดเสีย ' + n(r.data.total) + ' ขวดแล้ว' + (r.data.backdated ? ' (บันทึกย้อนหลัง)' : '') +
        (r.data.closed ? ' · ขวดหมด ระบบปิด Lot ให้แล้ว (' + r.data.closed + ')' : ''));
    }).catch(function(e){ saving(btn, false, 'บันทึก'); $('ls-error').textContent = errText(e); });
  });

  // ---------- Modal: ส่งมอบ ----------
  var dlModal = $('lab-dl-modal'), dlPos = null, dlDateReset = dateField($('dl-date'));
  bindModal(dlModal);
  // เลขตัวอย่าง — เลขจริงออกโดยฐานข้อมูลตอนบันทึก (DL-YYMM-NNN ตามเดือนของวันที่ส่งมอบ)
  function dlPreview(){
    var d = $('dl-date').value;
    if (!d) { $('dl-no').value = ''; return; }
    var pre = 'DL-' + d.slice(2, 4) + d.slice(5, 7) + '-', max = 0;
    D.deliveries.forEach(function(x){ var m = /^DL-(\d{4})-(\d+)$/.exec(x.delivery_no || ''); if (m && 'DL-' + m[1] + '-' === pre) max = Math.max(max, +m[2]); });
    var seq = String(max + 1); while (seq.length < 3) seq = '0' + seq;
    $('dl-no').value = pre + seq;
  }
  $('dl-date').addEventListener('change', dlPreview); $('dl-date').addEventListener('input', dlPreview);
  function openDeliver(p){
    dlPos = p;
    $('lab-dl-form').reset(); $('dl-error').textContent = '';
    dlDateReset(); dlPreview();
    // ส่งได้ไม่เกินจำนวนขวดที่อยู่ในขั้นนี้ (ฐานข้อมูลตรวจซ้ำใน lab_deliver)
    $('dl-bottles').max = p.bottles;
    $('dl-avail').textContent = 'ส่งได้สูงสุด ' + n(p.bottles) + ' ขวด (ขวดที่อยู่ใน ' + p.cycle + ' · ขั้นที่ ' + stepLabel(p.step) + ' ตอนนี้)';
    $('dl-save').disabled = false;
    dlModal.hidden = false; $('dl-bottles').focus();
  }
  $('dl-bottles').addEventListener('input', function(){
    var b = intOf($('dl-bottles')), over = !!dlPos && b > dlPos.bottles;
    $('dl-save').disabled = over;
    // ตั้งข้อความหลัง handler ของฟอร์ม (bindModal ล้างข้อความ error ทุกครั้งที่พิมพ์)
    setTimeout(function(){ if (over) $('dl-error').textContent = 'เกินจำนวนขวดในขั้นนี้ — ส่งได้สูงสุด ' + n(dlPos.bottles) + ' ขวด'; }, 0);
  });
  $('dl-save').addEventListener('click', function(){
    var p = dlPos, d = $('dl-date').value, b = intOf($('dl-bottles'));
    var err = checkDate(d) || (!b ? 'จำนวนขวดที่ส่งต้องเป็นจำนวนเต็มมากกว่า 0' : b > p.bottles ? 'เกินจำนวนขวดในขั้นนี้ — ส่งได้สูงสุด ' + n(p.bottles) + ' ขวด' : '');
    $('dl-error').textContent = err; if (err) return;
    var btn = $('dl-save'); saving(btn, true);
    sb.rpc('lab_deliver', {p_email: me.email, p_bu: BU, p_lot: CUR.id, p_cycle: p.cycle, p_step: p.step, p_sent_on: d, p_bottles: b}).then(function(r){
      saving(btn, false, 'บันทึกการส่งมอบ');
      if (r.error) throw r.error;
      dlModal.hidden = true;
      var dno = r.data.delivery_no;
      return afterSave('บันทึกการส่งมอบ ' + dno + ' แล้ว' + (r.data.backdated ? ' (บันทึกย้อนหลัง)' : '') +
        (r.data.closed ? ' · ส่งมอบหมด ระบบปิด Lot ให้แล้ว' : ''), {label: 'ดูตัวอย่างเอกสาร', run: function(){ openDeliveryDoc(dno); }});
    }).catch(function(e){ saving(btn, false, 'บันทึกการส่งมอบ'); $('dl-error').textContent = errText(e); });
  });

  // ---------- Modal: ปิด Lot ----------
  var clModal = $('lab-close-modal'), clDateReset = dateField($('cl-date'));
  bindModal(clModal);
  $('cl-result').innerHTML = opt('', '— เลือกเหตุผล —') + CLOSE_REASONS.map(function(r){ return opt(r, r); }).join('');
  function clSync(){ $('cl-note-req').hidden = !/^อื่นๆ/.test($('cl-result').value); }
  $('cl-result').addEventListener('change', clSync);
  function openClose(){
    $('lab-close-form').reset(); $('cl-error').textContent = '';
    clDateReset(); clSync();
    var live = CUR.live;
    $('cl-summary').textContent = 'หลังปิด: ขวดคงเหลือ ' + n(CUR.remain) + ' ขวด' +
      (live.length ? ' (' + live.map(function(p){ return p.cycle + ' ขั้น ' + stepLabel(p.step) + ' · ' + n(p.bottles); }).join(', ') + ')' : '') +
      ' ออกจาก LAB · ปิดแล้วบันทึกต่อไม่ได้';
    clModal.hidden = false; $('cl-result').focus();
  }
  $('cl-save').addEventListener('click', function(){
    var d = $('cl-date').value, r = $('cl-result').value, ap = $('cl-approver').value.trim(), note = $('cl-note').value.trim();
    var err = checkDate(d) || (!r ? 'กรุณาเลือกเหตุผลที่ปิด Lot' : !ap ? 'กรุณาระบุผู้อนุมัติ' : /^อื่นๆ/.test(r) && !note ? 'กรุณาระบุเหตุผลในหมายเหตุ' : '');
    $('cl-error').textContent = err; if (err) return;
    var btn = $('cl-save'); saving(btn, true);
    sb.rpc('lab_close_lot', {p_email: me.email, p_bu: BU, p_lot: CUR.id, p_closed_on: d, p_result: r, p_approver: ap, p_note: note || null}).then(function(res){
      saving(btn, false, 'ปิด Lot');
      if (res.error) throw res.error;
      clModal.hidden = true;
      return afterSave('ปิด Lot ' + CUR.id + ' แล้ว');
    }).catch(function(e){ saving(btn, false, 'ปิด Lot'); $('cl-error').textContent = errText(e); });
  });

  // ---------- Modal: เพิ่มขวดเข้า Lot เดิม (RPC lab_add_lot_bottles, migration 0057) ----------
  var adModal = $('lab-add-modal'), adDateReset = dateField($('ad-date')), adLot = null;
  bindModal(adModal);
  function openAdd(lotId){
    var x = LOTS.filter(function(r){ return r.id === lotId; })[0]; if (!x || x.closure || !me.canWrite) return;
    adLot = x; $('lab-add-form').reset(); $('ad-error').textContent = '';
    adDateReset(); $('ad-date').min = x.lot.start_date;
    $('ad-lot').innerHTML = '<b>' + esc(x.id) + '</b> · ' + esc(varietyName(x.lot.variety_code)) + ' · เข้าขั้นที่ ' + esc(stepLabel(x.lot.start_step || '1')) + ' (C0) · ตอนนี้มีขวดเริ่มต้นรวม ' + n(startTotal(x.id)) + ' ขวด';
    $('ad-medium').innerHTML = mediumOptions(x.lot.variety_code, x.lot.start_step || '1', x.lot.start_medium || '');
    $('ad-medium').value = x.lot.start_medium || '';
    adModal.hidden = false; $('ad-bottles').focus();
  }
  $('lab-add-bottles-btn').addEventListener('click', function(){ if (CUR) openAdd(CUR.id); });
  $('ad-save').addEventListener('click', function(){
    if (!adLot) return;
    var d = $('ad-date').value, q = $('ad-bottles').value.trim();
    var err = !d ? 'กรุณาระบุวันที่' : d > today() ? 'วันที่ต้องไม่เกินวันนี้' : d < adLot.lot.start_date ? 'วันที่ต้องไม่ก่อนวันเริ่มเพาะของ Lot (' + dmy(adLot.lot.start_date) + ')'
      : !/^\d+$/.test(q) || +q <= 0 ? 'จำนวนขวดต้องเป็นจำนวนเต็มมากกว่า 0' : '';
    $('ad-error').textContent = err; if (err) return;
    var btn = $('ad-save'); saving(btn, true);
    sb.rpc('lab_add_lot_bottles', {p_email: me.email, p_bu: BU, p_lot: adLot.id, p_date: d, p_bottles: +q, p_medium: $('ad-medium').value || null, p_note: $('ad-note').value.trim() || null}).then(function(res){
      saving(btn, false, 'เพิ่มขวด');
      if (res.error) throw res.error;
      adModal.hidden = true;
      var id = adLot.id; location.hash = '#lot/' + encodeURIComponent(id);
      return afterSave('เพิ่ม ' + n(+q) + ' ขวด เข้า Lot ' + id + ' แล้ว' + (res.data && res.data.backdated ? ' (บันทึกย้อนหลัง)' : ''));
    }).catch(function(e){ saving(btn, false, 'เพิ่มขวด'); $('ad-error').textContent = errText(e); });
  });
  // ในหน้าสร้าง Lot ใหม่: ถ้าสายพันธุ์นี้มี Lot ที่ยังเดินอยู่แล้ว เสนอให้เพิ่มขวดเข้า Lot เดิมแทน
  function existingHint(){
    var v = $('ln-variety').value, box = $('ln-existing');
    var ls = !v ? [] : LOTS.filter(function(x){ return x.inLab && x.lot.variety_code === v && x.lot.tissue_type === tissue; })
      .sort(function(a, b){ return a.lot.start_date < b.lot.start_date ? 1 : -1; }).slice(0, 4);
    box.hidden = !ls.length;
    box.innerHTML = ls.length ? '<b>สายพันธุ์นี้มี Lot ที่ยังเดินอยู่</b> — ทำเพิ่มของ Lot เดิมได้โดยไม่ต้องสร้างใหม่: ' + ls.map(function(x){
      return '<button type="button" class="adm-link" data-add-lot="' + esc(x.id) + '">' + esc(x.id) + '</button> <span class="rp-mu">(เริ่ม ' + dmy(x.lot.start_date) + ' · ' + n(x.remain) + ' ขวด)</span>'; }).join(' · ') : '';
  }
  $('ln-existing').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-add-lot]'); if (!b) return;
    document.getElementById('lab-new-modal').hidden = true; openAdd(b.getAttribute('data-add-lot'));
  });

  // ---------- Modal: สร้าง Lot ใหม่ ----------
  var modal = $('lab-new-modal');
  function fillModalOptions(){
    $('ln-variety').innerHTML = opt('', '— เลือก —') + D.varieties.filter(function(v){ return v.active; })
      .sort(function(a, b){ return (a.th_name || a.sci_name).localeCompare(b.th_name || b.sci_name, 'th'); })
      .map(function(v){ return opt(v.code, (v.th_name ? v.th_name + ' — ' : '') + v.sci_name + ' (' + v.code + (v.origin ? ' · ' + v.origin : '') + ')'); }).join('');
    $('ln-step').innerHTML = STEPS.map(function(k){ return opt(k, stepTitle(k), k === '1'); }).join('');
    syncNewMedium();
  }
  // ---------- อาหารที่เตรียมไว้ (rnd_media_preps, migration 0024) ----------
  // ใช้ไป = ขวดเริ่มต้นของ Lot ที่เลือกครั้งที่เตรียมนี้ + ขวดที่ได้จากการย้ายขั้นที่เลือกครั้งที่เตรียมนี้
  function prepInfo(){
    var P = {};
    (D.media_preps || []).forEach(function(r){ P[r.prep_id] = {prep: r, used: 0, uses: []}; });
    D.lots.forEach(function(l){
      var x = l.start_prep_id && P[l.start_prep_id]; if (!x) return;
      x.used += +l.start_bottles || 0;
      x.uses.push({on: l.start_date, lot: l.lot_id, what: 'สร้าง Lot', where: 'C0 · ขั้นที่ ' + stepLabel(l.start_step || '1'), n: +l.start_bottles || 0, who: l.recorder, ts: l.created_at});
    });
    D.moves.forEach(function(m){
      var x = m.prep_id && P[m.prep_id]; if (!x) return;
      x.used += +m.new_bottles || 0;
      x.uses.push({on: m.moved_on, lot: m.lot_id, what: m.to_cycle && m.to_cycle !== m.cycle ? 'ทำ Sub-Culture' : 'ย้ายขั้น',
        where: m.cycle + ' · ขั้นที่ ' + stepLabel(m.from_step) + ' → ' + (m.to_cycle && m.to_cycle !== m.cycle ? m.to_cycle + ' · ' : '') + 'ขั้นที่ ' + stepLabel(m.to_step),
        n: +m.new_bottles || 0, who: m.recorder, ts: m.created_at});
    });
    Object.keys(P).forEach(function(k){ var x = P[k]; x.left = (+x.prep.bottles || 0) - x.used; });
    return P;
  }
  function prepLabel(r, left){
    return r.prep_id + ' · เตรียม ' + dmy(r.prepared_on) + ' · ' + r.bottle_size + ' · เหลือ ' + n(left) + ' ขวด';
  }
  // select "อาหารที่เตรียมไว้": เฉพาะสูตรที่เลือก, เตรียมไม่หลังวันที่บันทึก, ยังมีขวดเหลือ — ค่าตั้งต้น = ครั้งที่เตรียมเก่าสุด
  function syncPrep(sel, hint, medium, date, keep){
    var P = prepInfo(), list = Object.keys(P).map(function(k){ return P[k]; }).filter(function(x){
      return x.prep.medium === medium && (!date || x.prep.prepared_on <= date) && (x.left > 0 || x.prep.prep_id === keep);
    }).sort(function(a, b){ return a.prep.prepared_on < b.prep.prepared_on ? -1 : a.prep.prepared_on > b.prep.prepared_on ? 1 : a.prep.prep_id < b.prep.prep_id ? -1 : 1; });
    if (keep == null && list.length) keep = list[0].prep.prep_id;
    sel.innerHTML = opt('', medium ? '— ไม่ระบุครั้งที่เตรียม —' : '— เลือกสูตรอาหารก่อน —', !keep) +
      list.map(function(x){ return opt(x.prep.prep_id, prepLabel(x.prep, x.left), x.prep.prep_id === keep); }).join('');
    sel.disabled = !medium;
    sel._preps = P;
    prepHint(sel, hint);
  }
  function prepHint(sel, hint, count){
    var x = sel.value && sel._preps && sel._preps[sel.value];
    if (sel.disabled) hint.textContent = 'ระบบตัดยอดขวดจากอาหารที่เตรียมไว้ — เลือกสูตรอาหารก่อน';
    else if (!x) hint.textContent = sel.options.length > 1 ? 'ไม่ระบุ = ไม่ตัดยอดจากการเตรียมครั้งใด' :
      'ยังไม่มีการเตรียมสูตรนี้ที่มีขวดเหลือ — บันทึกได้ที่หน้าสูตรอาหาร ▸ การเตรียมอาหาร';
    else hint.textContent = 'ตัดยอดจาก ' + x.prep.prep_id + ' — เหลือ ' + n(x.left) + ' ขวด (' + x.prep.bottle_size + ')' +
      (count > x.left ? ' · ไม่พอสำหรับ ' + n(count) + ' ขวด' : '');
  }
  function prepOf(sel){ return sel.value && sel._preps ? sel._preps[sel.value] : null; }

  // ตัวเลือกสูตรอาหาร: "เคยใช้" = สูตรที่บันทึกกับสายพันธุ์ + ขั้นนี้มาก่อน (จากตำแหน่งขวดของทุก Lot) ขึ้นก่อน แล้วต่อด้วยสูตรอื่น
  // ต่อท้ายจำนวนขวดอาหารที่เตรียมไว้และยังเหลือ — สูตรที่ปิดใช้งานไม่แสดง (ยกเว้นเป็นค่าที่เลือกอยู่เดิม)
  function mediumUsedFor(name, variety, step){
    if (!variety || !step) return false;
    return LOTS.some(function(x){
      return x.lot.variety_code === variety && x.positions.some(function(p){ return p.medium === name && p.step === step; });
    });
  }
  // สูตรอาหารเรียกด้วยรหัส M (ส่วนผสมเป็นความลับ — migration 0034) กดรหัสเพื่อดูรายละเอียด
  function medLink(name){ return '<a class="adm-link" href="#media/' + encodeURIComponent(name) + '">' + esc(name) + '</a>'; }
  // Type ของสูตร ↔ ขั้น (ผู้ใช้กำหนด 2026-11-10) — Callus และขั้น 10A ไม่ผูกกับขั้นใด
  var PHASE_STEPS = {Initiation: ['1','2','3','4'], Multiplication: ['5','6','7','8','9'], Rooting: ['10B']};
  function phaseOfStep(step){
    var k = Object.keys(PHASE_STEPS).filter(function(p){ return PHASE_STEPS[p].indexOf(String(step || '')) >= 0; })[0];
    return k || '';
  }
  function mediumOptions(variety, step, keep){
    var list = (D.media || []).filter(function(m){ return m.active !== false || m.name === keep; })
      .sort(function(a, b){ return a.name.localeCompare(b.name, 'en', {numeric: true}); });
    var used = function(m){ return mediumUsedFor(m.name, variety, step); };
    var ph = phaseOfStep(step);
    function o(m, tag){ return opt(m.name, m.name + (m.phase ? ' · ' + m.phase : '') + (tag ? ' · ' + tag : '') + (m.active === false ? ' (ปิดใช้งาน)' : ''), m.name === keep); }
    var vName = variety ? varietyName(variety) : '';
    if (ph){
      // Type ตรงกับขั้น (Initiation 1–4 / Multiplication 5–9 / Rooting 10B) ขึ้นก่อน — สูตรที่เคยใช้กับสายพันธุ์+ขั้นนี้อยู่บนสุดของกลุ่ม
      var fit = list.filter(function(m){ return m.phase === ph; });
      fit = fit.filter(used).concat(fit.filter(function(m){ return !used(m); }));
      var other = list.filter(function(m){ return m.phase !== ph; });
      return opt('', '— ไม่ระบุ —', !keep) +
        '<optgroup label="' + esc('Type ' + ph + ' · ตรงกับขั้นที่ ' + stepLabel(step)) + '">' + fit.map(function(m){ return o(m, used(m) ? 'เคยใช้' : ''); }).join('') + '</optgroup>' +
        (other.length ? '<optgroup label="สูตรอื่น (Type ไม่ตรงขั้นนี้)">' + other.map(function(m){ return o(m, used(m) ? 'เคยใช้' : ''); }).join('') + '</optgroup>' : '');
    }
    var rec = list.filter(used);
    var rest = list.filter(function(m){ return rec.indexOf(m) < 0; });
    return opt('', '— ไม่ระบุ —', !keep) +
      (rec.length ? '<optgroup label="เคยใช้' + esc((vName ? ' · ' + vName : '') + (step ? ' · ขั้นที่ ' + stepLabel(step) : '')) + '">' + rec.map(function(m){ return o(m); }).join('') + '</optgroup>' +
        '<optgroup label="สูตรอื่น">' + rest.map(function(m){ return o(m); }).join('') + '</optgroup>' : rest.map(function(m){ return o(m); }).join(''));
  }
  function syncNewMedium(){ var el = $('ln-medium'); el.innerHTML = mediumOptions($('ln-variety').value, $('ln-step').value, el.value); }
  function syncMoveMedium(keep){ var el = $('mv-medium'); el.innerHTML = mediumOptions(CUR && CUR.lot.variety_code, $('mv-to').value, keep == null ? el.value : keep); }
  ['ln-variety', 'ln-step'].forEach(function(id){ $(id).addEventListener('change', syncNewMedium); });
  function setTissue(v){
    tissue = v;
    [].forEach.call($('ln-tissue').querySelectorAll('[data-tissue]'), function(b){
      var on = b.getAttribute('data-tissue') === v;
      b.classList.toggle('btn-primary', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    preview();
  }
  function preview(){
    // แหล่งที่มา = ของสายพันธุ์ในทะเบียน (0035) ไม่ต้องกรอกในฟอร์ม
    var v = $('ln-variety').value, vv = varietyOf(v), s = vv && vv.origin, d = $('ln-date').value;
    $('ln-back').hidden = !d || d === today();
    existingHint();
    $('ln-variety-hint').innerHTML = !v ? 'แหล่งที่มามาจากทะเบียนสายพันธุ์ (เมนูสายพันธุ์)' :
      s ? 'แหล่งที่มา: <b>' + esc(originName(s)) + '</b> (จากทะเบียนสายพันธุ์)' :
      '<span class="lab-hint-warn">สายพันธุ์นี้ยังไม่ได้กำหนดแหล่งที่มา — ให้หัวหน้าห้องแล็ปกำหนดในเมนูสายพันธุ์ก่อน</span>';
    if (!v || !d || !s) { $('ln-code').textContent = '–'; return; }
    var re = new RegExp('^' + v.replace(/[^A-Za-z0-9]/g, '') + '-' + s + '-[BS]-\\d{6}-(\\d+)$'), max = 0;
    D.lots.forEach(function(l){ var m = re.exec(l.lot_id); if (m) max = Math.max(max, +m[1]); });
    var seq = String(max + 1); while (seq.length < 3) seq = '0' + seq;
    $('ln-code').textContent = v + '-' + s + '-' + (tissue === 'เมล็ด' ? 'S' : 'B') + '-' + d.slice(8, 10) + d.slice(5, 7) + d.slice(2, 4) + '-' + seq;
  }
  // การฟอกฆ่าเชื้อ: แถวละ 1 สาร (สารเคมี / ความเข้มข้น / ระยะเวลา นาที) — แถวว่างทั้งแถวไม่นับ
  function sterRow(){
    return '<div class="lab-ster-row"><input type="text" maxlength="100" list="ln-ster-chems" placeholder="สารเคมี" data-f="chem" aria-label="สารเคมี">' +
      '<input type="text" maxlength="50" placeholder="เช่น 10%" data-f="conc" aria-label="ความเข้มข้น">' +
      '<input type="number" min="0" step="any" inputmode="decimal" placeholder="นาที" data-f="minutes" aria-label="ระยะเวลา (นาที)">' +
      '<button type="button" class="btn" data-del aria-label="ลบสารนี้">✕</button></div>';
  }
  function sterItems(){
    return [].map.call($('ln-ster-rows').querySelectorAll('.lab-ster-row'), function(r){
      function f(k){ return r.querySelector('[data-f="' + k + '"]').value.trim(); }
      return {chem: f('chem'), conc: f('conc'), minutes: f('minutes')};
    }).filter(function(it){ return it.chem || it.conc || it.minutes; });
  }
  $('ln-ster-add').addEventListener('click', function(){
    $('ln-ster-rows').insertAdjacentHTML('beforeend', sterRow());
    $('ln-ster-rows').lastElementChild.querySelector('input').focus();
  });
  $('ln-ster-rows').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-del]'); if (!b) return;
    if ($('ln-ster-rows').children.length > 1) b.closest('.lab-ster-row').remove();
    else b.closest('.lab-ster-row').outerHTML = sterRow();
  });
  function openModal(){
    $('lab-new-form').reset(); $('ln-error').textContent = '';
    $('ln-ster-rows').innerHTML = sterRow();
    $('ln-date').value = today(); $('ln-date').max = today();
    $('ln-step').value = '1'; syncNewMedium();
    setTissue('กิ่งพันธุ์'); modal.hidden = false; $('ln-variety').focus();
  }
  function closeModal(){ modal.hidden = true; $('lab-new-btn').focus(); }
  $('lab-new-btn').addEventListener('click', openModal);
  $('ln-tissue').addEventListener('click', function(ev){ var b = ev.target.closest('[data-tissue]'); if (b) setTissue(b.getAttribute('data-tissue')); });
  ['ln-variety', 'ln-date'].forEach(function(id){ $(id).addEventListener('change', preview); $(id).addEventListener('input', preview); });
  $('lab-new-form').addEventListener('input', function(){ $('ln-error').textContent = ''; });
  $('lab-new-form').addEventListener('change', function(){ $('ln-error').textContent = ''; });
  [].forEach.call(modal.querySelectorAll('[data-close]'), function(b){ b.addEventListener('click', closeModal); });
  modal.addEventListener('click', function(ev){ if (ev.target === modal) closeModal(); });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && !modal.hidden) closeModal(); });
  $('ln-save').addEventListener('click', function(){
    var v = $('ln-variety').value, d = $('ln-date').value, b = $('ln-bottles').value.trim();
    var vo = varietyOf(v);
    var err = !v ? 'กรุณาเลือกสายพันธุ์' : !(vo && vo.origin) ? 'สายพันธุ์นี้ยังไม่ได้กำหนดแหล่งที่มา — ให้หัวหน้าห้องแล็ปกำหนดในเมนูสายพันธุ์ก่อน' : !d ? 'กรุณาระบุวันที่เริ่มเพาะ' : d > today() ? 'วันที่เริ่มเพาะต้องไม่เกินวันนี้'
      : !/^\d+$/.test(b) || +b <= 0 ? 'จำนวนขวดเริ่มต้นต้องเป็นจำนวนเต็มมากกว่า 0' : '';
    var ster = sterItems();
    if (!err) ster.some(function(it){
      var m = +it.minutes;
      err = !it.chem ? 'กรุณาระบุสารเคมีที่ใช้ฟอกฆ่าเชื้อ' : !it.conc ? 'กรุณาระบุความเข้มข้นของ ' + it.chem
        : !it.minutes || !(m > 0) || m > 1440 ? 'ระยะเวลาของ ' + it.chem + ' ต้องเป็นตัวเลขมากกว่า 0 (นาที)' : '';
      return !!err;
    });
    $('ln-error').textContent = err;
    if (err) return;
    var btn = $('ln-save'); btn.disabled = true; btn.textContent = 'กำลังสร้าง…';
    sb.rpc('lab_create_lot', {p_email: me.email, p_bu: BU, p_variety: v, p_tissue: tissue, p_start: d,
      p_bottles: +b, p_medium: $('ln-medium').value || null, p_source: null,
      p_sterilization: ster.length ? ster.map(function(it){ return {chem: it.chem, conc: it.conc, minutes: +it.minutes}; }) : null,
      p_start_step: $('ln-step').value || '1'}).then(function(r){
      btn.disabled = false; btn.textContent = 'สร้าง Lot';
      if (r.error) throw r.error;
      modal.hidden = true;
      toast('สร้าง Lot ' + r.data.lot_id + ' แล้ว' + (r.data.backdated ? ' (บันทึกย้อนหลัง)' : ''));
      return loadData();
    }).catch(function(e){ btn.disabled = false; btn.textContent = 'สร้าง Lot'; $('ln-error').textContent = errText(e); });
  });

  // ---------- ให้ lab/media.js (หน้าสูตรอาหาร) ใช้ข้อมูล/เครื่องมือชุดเดียวกัน ----------
  window.pslLab = {
    data: function(){ return D; }, lots: function(){ return LOTS; }, me: function(){ return me; }, reload: function(){ return loadData(); },
    BU: BU, STEPS: STEPS, stepName: stepName, stepLabel: stepLabel, stepTitle: stepTitle, varietyName: varietyName, varietyOf: varietyOf,
    esc: esc, n: n, dmy: dmy, opt: opt, toast: toast, errText: errText, multiSelect: multiSelect, bindModal: bindModal, tile: tile, ORIGINS: ORIGINS, originName: originName, mediumUsedFor: mediumUsedFor, phaseOfStep: phaseOfStep,
    today: today, startTotal: startTotal, intOf: intOf, dateField: dateField, segInit: segInit, segSet: segSet, prepInfo: prepInfo, stepLabelRaw: stepLabel
  };

  // ---------- เริ่ม ----------
  // ready() ออกจากระบบเองถ้าไม่ได้ใช้งานเกินเวลา (onSignedOut แสดงหน้า login พร้อมเหตุผลไปแล้ว)
  staff.ready().then(function(s){ if (s) enter(); else if ($('lab-gate').hidden) showGate(''); });
})();
