/* lab.js — หน้ากรอกข้อมูล LAB (/lab/) BU102
   - ด่านอีเมล: RPC lab_check_email (ไม่มี session/รหัสผ่าน) — จำอีเมลไว้ในเครื่อง (localStorage) เพื่อไม่ต้องกรอกทุกครั้ง
     แต่ตรวจกับฐานข้อมูลใหม่ทุกครั้งที่เปิดหน้า และ RPC เขียนทุกตัวตรวจซ้ำเอง
   - ภาพรวม: อ่าน rnd_* (public read) แล้วคำนวณสถานะของแต่ละ Lot ในเครื่อง
   - สร้าง Lot: RPC lab_create_lot (ระบบออกรหัส Lot ให้ฝั่งฐานข้อมูล) */
(function(){
  var sb = window.sb;
  if (!sb) return;
  var BU = 'BU102';
  var EMAIL_KEY = 'psl-lab-email';
  var PLAN = (window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps) || {};
  var STEPS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A', '10B'];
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
    if (/lab_check_email|lab_create_lot|schema cache|does not exist/i.test(m)) return 'ระบบกรอกข้อมูล LAB ยังไม่เปิดใช้ในฐานข้อมูล — ติดต่อผู้ดูแลระบบ';
    return m;
  }
  var toastTimer = null;
  function toast(msg, isErr){
    var t = $('lab-toast'); t.textContent = msg; t.className = 'adm-toast' + (isErr ? ' is-error' : ''); t.hidden = false;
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

  // ---------- ด่านอีเมล ----------
  function showGate(msg){
    $('lab-loading').hidden = true; $('lab-app').hidden = true; $('lab-gate').hidden = false;
    $('lab-gate-error').textContent = msg || '';
    var saved = load(EMAIL_KEY); if (saved && !$('lab-gate-email').value) $('lab-gate-email').value = saved;
    $('lab-gate-email').focus();
  }
  function enter(email, silent){
    $('lab-gate-btn').disabled = true;
    return sb.rpc('lab_check_email', {p_email: email, p_bu: BU}).then(function(r){
      $('lab-gate-btn').disabled = false;
      if (r.error) throw r.error;
      me = {email: r.data.email, name: r.data.name};
      store(EMAIL_KEY, me.email);
      $('lab-who-name').textContent = me.name;
      $('lab-who-email').textContent = me.name !== me.email ? '(' + me.email + ')' : '';
      $('lab-gate').hidden = true; $('lab-loading').hidden = true; $('lab-app').hidden = false;
      return loadData();
    }).catch(function(e){
      $('lab-gate-btn').disabled = false;
      if (silent) store(EMAIL_KEY, null);
      showGate(silent ? '' : errText(e));
    });
  }
  $('lab-gate').addEventListener('submit', function(ev){
    ev.preventDefault();
    var v = $('lab-gate-email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('lab-gate-error').textContent = 'กรุณากรอกอีเมลให้ถูกต้อง'; return; }
    enter(v, false);
  });
  $('lab-switch-btn').addEventListener('click', function(){
    me = null; store(EMAIL_KEY, null); $('lab-gate-email').value = ''; location.hash = ''; showGate('');
  });

  // ---------- ข้อมูล ----------
  function loadData(){
    var T = ['rnd_varieties', 'rnd_media', 'rnd_kpi_targets', 'rnd_lots', 'rnd_moves', 'rnd_losses', 'rnd_deliveries', 'rnd_closures'];
    return Promise.all(T.map(fetchAll)).then(function(res){
      D = {}; T.forEach(function(t, i){ D[t.replace('rnd_', '')] = res[i]; });
      compute(); fillFilters(); fillModalOptions(); route();
    }).catch(function(e){ toast('โหลดข้อมูลไม่สำเร็จ: ' + errText(e), true); });
  }
  function group(rows){ var m = {}; rows.forEach(function(r){ (m[r.lot_id] = m[r.lot_id] || []).push(r); }); return m; }
  function varietyName(code){
    var v = (D.varieties || []).filter(function(x){ return x.code === code; })[0];
    return v ? (v.th_name || v.sci_name || code) : code;
  }
  function compute(){
    var t = today();
    var moves = group(D.moves), losses = group(D.losses), dlv = group(D.deliveries), closed = {};
    D.closures.forEach(function(c){ closed[c.lot_id] = c; });
    LOTS = D.lots.map(function(l){
      var mv = (moves[l.lot_id] || []).slice().sort(function(a, b){ return a.moved_on < b.moved_on ? -1 : a.moved_on > b.moved_on ? 1 : a.id - b.id; });
      var last = mv[mv.length - 1] || null;
      var since = last ? last.moved_on : l.start_date;
      var step = last ? (last.to_step || null) : '1';
      var base = last ? (last.new_bottles != null ? last.new_bottles : last.good_bottles) : l.start_bottles;
      var after = function(d){ return last ? d > since : d >= since; };
      var lost = (losses[l.lot_id] || []).reduce(function(s, x){ return s + (after(x.lost_on) ? +x.bottles || 0 : 0); }, 0);
      var sent = (dlv[l.lot_id] || []).reduce(function(s, x){ return s + (x.status !== 'ตีกลับ' && after(x.sent_on) ? +x.sent_bottles || 0 : 0); }, 0);
      var remain = base == null ? null : Math.max(0, base - lost - sent);
      var c = closed[l.lot_id] || null;
      var inLab = !c && (remain == null || remain > 0);
      var plan = step && PLAN[step] ? PLAN[step].days : 0;
      var inStep = days(since, t);
      var st;
      if (!inLab) st = {key: 'out', text: c ? (c.result || 'ปิด Lot แล้ว') : 'ไม่มีขวดคงเหลือ', cls: 'is-none'};
      else if (inStep < 0) st = {key: 'none', text: 'วันที่บันทึกเกินวันนี้', cls: 'is-none'};
      else if (!step) st = {key: 'none', text: 'ไม่ทราบขั้น', cls: 'is-none'};
      else if (!plan) st = {key: 'none', text: 'ไม่มีกำหนด', cls: 'is-none'};
      else if (inStep > plan) st = {key: 'late', text: 'เลยกำหนด ' + n(inStep - plan) + ' วัน', cls: 'is-late'};
      else st = {key: 'ontime', text: 'ตามกำหนด', cls: ''};
      return {lot: l, id: l.lot_id, variety: varietyName(l.variety_code), step: step, since: since, remain: remain,
              inLab: inLab, status: st, closure: c, inStep: inStep, plan: plan};
    }).sort(function(a, b){ return a.lot.start_date < b.lot.start_date ? 1 : a.lot.start_date > b.lot.start_date ? -1 : (a.id < b.id ? 1 : -1); });
  }

  // ---------- การ์ดสรุป ----------
  function tile(label, value, sub, cls){
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + label + '</span></div>' +
      '<div class="rr-sum-value ' + (cls || 'is-plain') + '">' + value + '</div><p class="stat-sub">' + sub + '</p></div>';
  }
  function renderStats(){
    var inLab = LOTS.filter(function(x){ return x.inLab; });
    var late = inLab.filter(function(x){ return x.status.key === 'late'; }).length;
    var ym = today().slice(0, 7), mon = TH_MONTH[+ym.slice(5, 7) - 1];
    var got = D.deliveries.filter(function(d){ return d.status === 'Production รับแล้ว' && (d.received_on || '').slice(0, 7) === ym; })
      .reduce(function(s, d){ return s + (+(d.received_bottles != null ? d.received_bottles : d.sent_bottles) || 0); }, 0);
    var tgtRow = (D.kpi_targets || []).filter(function(k){ return /ส่งมอบ/.test(k.kpi); })[0];
    var tgt = tgtRow && /([\d,]+)/.exec(tgtRow.target || '');
    var started = D.lots.reduce(function(s, l){ return s + (+l.start_bottles || 0); }, 0);
    var lost = D.losses.reduce(function(s, x){ return s + (+x.bottles || 0); }, 0);
    var waste = started ? lost / started * 100 : null;
    $('lab-stats').innerHTML =
      tile('จำนวน Lot ทั้งหมดใน LAB', n(inLab.length) + ' Lot', 'Lot ที่อยู่ในห้อง LAB ไม่รวมที่ส่งมอบแล้ว') +
      tile('ส่งมอบ', n(got) + ' ขวด / ' + mon, 'ส่งมอบให้ Production' + (tgt ? ' เป้าหมาย ' + tgt[1] + ' ขวด/เดือน' : '')) +
      tile('Lot ที่เลยกำหนดย้ายขั้น', n(late) + ' Lot', 'Lot ที่อยู่ในห้อง LAB ไม่รวมที่ส่งมอบแล้ว', late ? 'is-fail' : 'is-plain') +
      tile('อัตราของเสีย', waste == null ? '—' : (Math.round(waste * 10) / 10) + '%', 'คิดจากขวดทั้งหมดที่มีการเริ่มเพาะพันธุ์', waste > 5 ? 'is-fail' : 'is-plain');
  }

  // ---------- ตาราง ----------
  function opt(v, label, sel){ return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function fillFilters(){
    var keep = {v: $('lab-f-variety').value, s: $('lab-f-step').value, t: $('lab-f-status').value};
    var names = {}; LOTS.forEach(function(x){ names[x.variety] = 1; });
    $('lab-f-variety').innerHTML = opt('', 'เลือกสายพันธุ์: ทั้งหมด') + Object.keys(names).sort(function(a, b){ return a.localeCompare(b, 'th'); })
      .map(function(v){ return opt(v, 'เลือกสายพันธุ์: ' + v, v === keep.v); }).join('');
    $('lab-f-step').innerHTML = opt('', 'เลือกขั้น: ทั้งหมด') + STEPS.map(function(s){ return opt(s, 'เลือกขั้น: ขั้นที่ ' + s, s === keep.s); }).join('') +
      opt('?', 'เลือกขั้น: ไม่ทราบขั้น', keep.s === '?');
    $('lab-f-status').innerHTML = [['', 'สถานะ: ทั้งหมด'], ['late', 'สถานะ: เลยกำหนด'], ['ontime', 'สถานะ: ตามกำหนด'],
      ['none', 'สถานะ: ไม่มีกำหนด / ไม่ทราบขั้น'], ['out', 'สถานะ: ออกจาก LAB แล้ว']]
      .map(function(o){ return opt(o[0], o[1], o[0] === keep.t); }).join('');
  }
  function renderTable(){
    var q = $('lab-q').value.trim().toLowerCase(), fv = $('lab-f-variety').value, fs = $('lab-f-step').value, ft = $('lab-f-status').value;
    var inLab = LOTS.filter(function(x){ return x.inLab; }).length;
    var rows = LOTS.filter(function(x){
      if (ft === 'out' ? x.inLab : !x.inLab) return false;
      if (ft && ft !== 'out' && x.status.key !== ft) return false;
      if (fv && x.variety !== fv) return false;
      if (fs && (fs === '?' ? x.step : x.step !== fs)) return false;
      if (q && (x.id + ' ' + x.variety + ' ' + x.lot.variety_code).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    $('lab-count').textContent = n(inLab) + ' รายการ';
    $('lab-shown').textContent = 'แสดง ' + n(rows.length) + ' รายการ';
    $('lab-rows').innerHTML = rows.length ? rows.map(function(x){
      return '<tr class="lab-row" tabindex="0" data-lot="' + esc(x.id) + '" title="ดูรายละเอียด Lot">' +
        '<td>' + esc(x.id) + '</td><td>' + esc(x.variety) + '</td>' +
        '<td>' + (x.remain == null ? '—' : n(x.remain) + ' ขวด') + '</td><td>' + dmy(x.lot.start_date) + '</td>' +
        '<td>' + esc(x.step || '—') + '</td><td><span class="rr-due ' + x.status.cls + '">' + esc(x.status.text) + '</span></td></tr>';
    }).join('') : '<tr><td colspan="6"><div class="adm-empty">ไม่พบ Lot ที่ตรงกับตัวกรอง</div></td></tr>';
  }
  ['lab-q', 'lab-f-variety', 'lab-f-step', 'lab-f-status'].forEach(function(id){
    $(id).addEventListener(id === 'lab-q' ? 'input' : 'change', renderTable);
  });
  $('lab-rows').addEventListener('click', function(ev){
    var tr = ev.target.closest('tr[data-lot]'); if (tr) location.hash = 'lot/' + encodeURIComponent(tr.getAttribute('data-lot'));
  });
  $('lab-rows').addEventListener('keydown', function(ev){
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var tr = ev.target.closest('tr[data-lot]'); if (tr) { ev.preventDefault(); location.hash = 'lot/' + encodeURIComponent(tr.getAttribute('data-lot')); }
  });

  // ---------- รายละเอียด Lot (ชั่วคราว รอแบบ) ----------
  function renderLot(id){
    var x = LOTS.filter(function(r){ return r.id === id; })[0];
    if (!x) { location.hash = ''; return; }
    $('lab-lot-title').textContent = x.id;
    $('lab-lot-sub').textContent = x.variety + ' · ' + x.lot.tissue_type + ' · แหล่งที่มา ' + (x.lot.source || '—');
    $('lab-lot-facts').innerHTML =
      tile('ขั้นตอนปัจจุบัน', x.step ? 'ขั้นที่ ' + esc(x.step) : '—', 'ตั้งแต่ ' + dmy(x.since)) +
      tile('จำนวนขวดที่เหลือ', x.remain == null ? '—' : n(x.remain) + ' ขวด', 'เริ่มต้น ' + n(x.lot.start_bottles || 0) + ' ขวด') +
      tile('สถานะ', esc(x.status.text), x.plan ? 'กำหนดอยู่ขั้นนี้ ' + x.plan + ' วัน' : '&nbsp;', x.status.key === 'late' ? 'is-fail' : 'is-plain') +
      tile('วันที่เริ่ม', dmy(x.lot.start_date), esc(x.lot.start_medium || 'ไม่ระบุสูตรอาหาร'));
  }
  function route(){
    var m = /^#lot\/(.+)$/.exec(location.hash);
    $('lab-overview').hidden = !!m; $('lab-lot').hidden = !m;
    if (m) renderLot(decodeURIComponent(m[1])); else { renderStats(); renderTable(); }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function(){ if (D) route(); });
  $('lab-back-btn').addEventListener('click', function(){ location.hash = ''; });

  // ---------- Modal: สร้าง Lot ใหม่ ----------
  var modal = $('lab-new-modal');
  function fillModalOptions(){
    $('ln-variety').innerHTML = opt('', '— เลือก —') + D.varieties.filter(function(v){ return v.active; })
      .sort(function(a, b){ return (a.th_name || a.sci_name).localeCompare(b.th_name || b.sci_name, 'th'); })
      .map(function(v){ return opt(v.code, (v.th_name ? v.th_name + ' — ' : '') + v.sci_name + ' (' + v.code + ')'); }).join('');
    $('ln-medium').innerHTML = opt('', '— ไม่ระบุ —') + D.media.map(function(m){ return opt(m.name, m.name); }).join('');
  }
  function setTissue(v){
    tissue = v;
    [].forEach.call($('ln-tissue').querySelectorAll('[data-tissue]'), function(b){
      var on = b.getAttribute('data-tissue') === v;
      b.classList.toggle('btn-primary', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    preview();
  }
  function preview(){
    var v = $('ln-variety').value, s = $('ln-source').value, d = $('ln-date').value;
    $('ln-back').hidden = !d || d === today();
    if (!v || !d) { $('ln-code').textContent = '–'; return; }
    var re = new RegExp('^' + v.replace(/[^A-Za-z0-9]/g, '') + '-' + s + '-[BS]-\\d{6}-(\\d+)$'), max = 0;
    D.lots.forEach(function(l){ var m = re.exec(l.lot_id); if (m) max = Math.max(max, +m[1]); });
    var seq = String(max + 1); while (seq.length < 3) seq = '0' + seq;
    $('ln-code').textContent = v + '-' + s + '-' + (tissue === 'เมล็ด' ? 'S' : 'B') + '-' + d.slice(8, 10) + d.slice(5, 7) + d.slice(2, 4) + '-' + seq;
  }
  function openModal(){
    $('lab-new-form').reset(); $('ln-error').textContent = '';
    $('ln-date').value = today(); $('ln-date').max = today();
    setTissue('กิ่งพันธุ์'); modal.hidden = false; $('ln-variety').focus();
  }
  function closeModal(){ modal.hidden = true; $('lab-new-btn').focus(); }
  $('lab-new-btn').addEventListener('click', openModal);
  $('ln-tissue').addEventListener('click', function(ev){ var b = ev.target.closest('[data-tissue]'); if (b) setTissue(b.getAttribute('data-tissue')); });
  ['ln-variety', 'ln-source', 'ln-date'].forEach(function(id){ $(id).addEventListener('change', preview); $(id).addEventListener('input', preview); });
  $('lab-new-form').addEventListener('input', function(){ $('ln-error').textContent = ''; });
  $('lab-new-form').addEventListener('change', function(){ $('ln-error').textContent = ''; });
  [].forEach.call(modal.querySelectorAll('[data-close]'), function(b){ b.addEventListener('click', closeModal); });
  modal.addEventListener('click', function(ev){ if (ev.target === modal) closeModal(); });
  document.addEventListener('keydown', function(ev){ if (ev.key === 'Escape' && !modal.hidden) closeModal(); });
  $('ln-save').addEventListener('click', function(){
    var v = $('ln-variety').value, d = $('ln-date').value, b = $('ln-bottles').value.trim();
    var err = !v ? 'กรุณาเลือกสายพันธุ์' : !d ? 'กรุณาระบุวันที่เริ่มเพาะ' : d > today() ? 'วันที่เริ่มเพาะต้องไม่เกินวันนี้'
      : !/^\d+$/.test(b) || +b <= 0 ? 'จำนวนขวดเริ่มต้นต้องเป็นจำนวนเต็มมากกว่า 0' : '';
    $('ln-error').textContent = err;
    if (err) return;
    var btn = $('ln-save'); btn.disabled = true; btn.textContent = 'กำลังสร้าง…';
    sb.rpc('lab_create_lot', {p_email: me.email, p_bu: BU, p_variety: v, p_tissue: tissue, p_start: d,
      p_bottles: +b, p_medium: $('ln-medium').value || null, p_source: $('ln-source').value}).then(function(r){
      btn.disabled = false; btn.textContent = 'สร้าง Lot';
      if (r.error) throw r.error;
      modal.hidden = true;
      toast('สร้าง Lot ' + r.data.lot_id + ' แล้ว' + (r.data.backdated ? ' (บันทึกย้อนหลัง)' : ''));
      return loadData();
    }).catch(function(e){ btn.disabled = false; btn.textContent = 'สร้าง Lot'; $('ln-error').textContent = errText(e); });
  });

  // ---------- เริ่ม ----------
  var saved = load(EMAIL_KEY);
  if (saved) enter(saved, true); else showGate('');
})();
