/* BU102 Management Overview (management-report.html) — user's mockup 2026-10-20 ("9.png").
   Sidebar: Dashboard / งานทั้งหมด / เจ้าหน้าที่ / สารเคมี. Dashboard = R&D | Production tabs, 3 KPI summary cards
   and 5 panels (กระบวนการ / กำหนดเปลี่ยนขวด / ปริมาณงาน / สารเคมี / KPI); every "ดูรายละเอียด"/"รายละเอียด →"
   opens a detail page in the same tab (routed by a bare location.hash token: #lots #survival #delivery
   #schedule #kpi, menus #tasks #staff #staff-<id> #chemicals).

   DATA: real but static — R&D from lot-actuals.js (lab Excel), stage names from the live Main Process chart
   (window.pslMainStages), days / container size from PSL_PROCESS_PLAN.main. Not linked to the entry pages
   (/lab/, /production/) yet; anything the file lacks shows "ไม่มีข้อมูล" / Production "รอข้อมูล". */
(function(){
  var root = document.getElementById('mg-root');
  if (!root) return;

  // ---------------------------------------------------------------- helpers
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n){ return Number(n || 0).toLocaleString('en-US'); }
  function pct(n, d){ return d ? Math.round(n / d * 1000) / 10 : 0; }
  var TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var TH_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
  function addDays(d, n){ var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function dmy(d){ return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function ddmmyy(d){ return ('0' + d.getDate()).slice(-2) + ('0' + (d.getMonth() + 1)).slice(-2) + String(d.getFullYear()).slice(-2); }

  var ICON = {
    back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    table: '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="1.5" y="2" width="13" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M1.5 6h13M1.5 10h13M6 2v12M10.5 2v12" stroke="currentColor" stroke-width="1.2"/></svg>',
    branch: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="5" cy="4.5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="15" cy="4.5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5" cy="15.5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 6.5v7M15 6.5c0 4-4 4.5-8.6 7.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    clock: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 6v4.2l2.8 1.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    people: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="7.5" cy="7" r="2.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 16c.7-2.6 2.6-4 5-4s4.3 1.4 5 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M13 4.6a2.6 2.6 0 0 1 0 5M14.6 12.3c1.4.5 2.4 1.7 2.9 3.7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    flask: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 2.5h4M8.6 2.5v5L4 15.4A1.4 1.4 0 0 0 5.2 17.5h9.6a1.4 1.4 0 0 0 1.2-2.1l-4.6-7.9v-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6.2 12h7.6" stroke="currentColor" stroke-width="1.5"/></svg>',
    target: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r=".8" fill="currentColor"/></svg>',
    cal: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 6.5h12M5.5 1.8v2.6M10.5 1.8v2.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    prev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  // ---------------------------------------------------------------- structure (real): stages
  var PLAN = (window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps) || {};
  var FALLBACK_NAMES = {
    '1': 'ตัดชิ้นส่วนไผ่ใส่ขวด', '2': 'เปลี่ยนอาหาร ครั้งที่ 1', '3': 'เปลี่ยนอาหาร ครั้งที่ 2', '4': 'เปลี่ยนอาหาร ครั้งที่ 3',
    '5': 'Sub-culture #1', '6': 'Sub-culture #2', '7': 'Sub-culture #3', '8': 'Sub-culture #4', '9': 'Sub-culture #5',
    '10A': 'คัดแม่พันธุ์', '10B': 'เร่งราก (Rooting)', '11': 'ปรับสภาพ (Acclimatization)', '12': 'ปรับสภาพนอกห้อง LAB',
    '13': 'ลงตะกร้า / เข้า Greenhouse', '14': 'ย้ายลงถุงดำ 3 นิ้ว', '15': 'ย้ายลงถุงดำ 5 นิ้ว'
  };
  function stageName(k){
    var list = window.pslMainStages ? window.pslMainStages() : null;
    if (list) for (var i = 0; i < list.length; i++) if (String(list[i].step) === String(k)) {
      var t = String(list[i].title || '').replace(/^\s*ขั้นที่\s*\S+\s*[—–-]\s*/, '').replace(/^(R&D|Production|LAB)\s*:\s*/i, '').trim();
      if (t) return t;
    }
    return FALLBACK_NAMES[k] || ('ขั้นที่ ' + k);
  }
  function stageDays(k){ var s = PLAN[k]; return (s && s.days) || 30; }
  function stageVessel(k){
    var s = PLAN[k]; var m = s && /(\d+(?:\.\d+)?)\s*(oz|นิ้ว)/.exec(s.stage || '');
    return m ? m[1] + ' ' + m[2] : '';
  }

  // ---------------------------------------------------------------- data (real, static)
  // User 2026-10-22: "ใช้ข้อมูลที่มีอยู่โดยยังไม่เชื่อมกับหน้ากรอกข้อมูล" — R&D reads lot-actuals.js (generated from the
  // lab Excel, the same file the old R&D report used); nothing comes from the /lab/ /production/ entry tables
  // (rnd_* / prod_*) until the user says to connect them. What the file does not hold (staff, chemicals, True-to-type,
  // per-step survival after step 1, Production) is shown as "ไม่มีข้อมูล", never invented.
  var LOTS = window.BU102_LOTS || [], META = window.BU102_LOTS_META || {};
  var R_STAGES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A'];
  var TARGET = { contamination: 5, multiplication: 2, trueToType: 99, survival: 80, delivery: 264 };
  function stepLabel(k){ return k === '10A' ? '10' : String(k); }
  function parseIso(s){ if (!s) return null; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function hasTh(l){ return l.th && l.th !== '-'; }
  var TYPE_TH = { Brance: 'กิ่งพันธุ์', Seed: 'เมล็ด' };
  var VMAP = {}, VARIETIES = [];
  LOTS.forEach(function(l){
    var k = l.v + '|' + (l.th || '');
    if (!VMAP[k]) { VMAP[k] = { code: k, th: hasTh(l) ? l.th : l.v, sci: hasTh(l) ? l.v : '' }; VARIETIES.push(VMAP[k]); }
  });
  VARIETIES.sort(function(a, b){ return a.th.localeCompare(b.th, 'th'); });
  function varietyOf(l){ return VMAP[l.v + '|' + (l.th || '')]; }

  function buildRnd(){
    var lots = [];
    LOTS.forEach(function(l){
      (l.pos || []).forEach(function(p){
        if (p[1] !== 'rd' || R_STAGES.indexOf(p[0]) < 0) return;
        if (p[5] && p[5] >= p[2]) return; // fully delivered
        var since = parseIso(p[3]), days = p[0] === '10A' ? null : ((PLAN[p[0]] && PLAN[p[0]].days) || null);
        var daysIn = since && since <= TODAY ? Math.round((TODAY - since) / 864e5) : null;
        var remain = daysIn != null && days != null ? days - daysIn : null;
        var status = remain == null ? 'none' : remain < 0 ? 'late' : remain <= 7 ? 'soon' : 'ok';
        lots.push({ id: l.id, variety: varietyOf(l), type: TYPE_TH[l.t] || l.t || '—', stage: p[0], qty: p[2] - (p[5] || 0),
          since: since, start: parseIso(l.dt), days: days, daysIn: daysIn, remain: remain, status: status,
          medium: p[4] || l.md || '—', owner: null });
      });
    });
    // survival = bottles not lost (contaminated at step 1 + during transfers + rounds marked ตายหมด) ÷ bottles handled
    var handled = 0, lost = 0, s1 = 0, ic = 0, tc = 0, dead = 0, byV = {};
    LOTS.forEach(function(l){
      var h = l.s + l.h, x = l.ic + l.tc + l.d;
      handled += h; lost += x; s1 += l.s; ic += l.ic; tc += l.tc; dead += l.d;
      var v = varietyOf(l); byV[v.code] = byV[v.code] || { v: v, handled: 0, survived: 0 };
      byV[v.code].handled += h; byV[v.code].survived += h - x;
    });
    // per-step: only step 1 has its own record (started vs contaminated at initial culture)
    var byStage = R_STAGES.map(function(k){ return k === '1' && s1 ? { key: k, handled: s1, survived: s1 - ic } : { key: k, handled: 0, survived: 0, none: true }; });
    var reasons = [{ name: 'ปนเปื้อนตอนเพาะเลี้ยงเริ่มต้น (ขั้นที่ 1)', n: ic }, { name: 'ปนเปื้อนระหว่างเปลี่ยนอาหาร / ย้ายขั้น', n: tc }, { name: 'ตายหมดทั้งรอบ', n: dead }];

    // deliveries to Production (Rooting sheet), dated; last 8 months up to this month
    var items = [];
    LOTS.forEach(function(l){ (l.dv || []).forEach(function(d){
      var dt = parseIso(d[0]); if (!dt || dt > TODAY) return;
      items.push({ no: '—', date: dt, lot: l.id, variety: varietyOf(l), qty: d[1], status: 'ok', by: '—' });
    }); });
    items.sort(function(a, b){ return b.date - a.date; });
    var months = [];
    for (var m = 7; m >= 0; m--){
      var md = new Date(TODAY.getFullYear(), TODAY.getMonth() - m, 1);
      months.push({ y: md.getFullYear(), m: md.getMonth(), v: items.filter(function(x){ return x.date.getFullYear() === md.getFullYear() && x.date.getMonth() === md.getMonth(); })
        .reduce(function(a, x){ return a + x.qty; }, 0) });
    }

    // bottle-change work = lots due within 14 days (no owners in the data)
    var tasks = lots.filter(function(l){ return l.remain != null && l.remain <= 14; }).map(function(l){
      return { due: addDays(TODAY, l.remain), kind: 'เปลี่ยนขวด / ย้ายขั้น', ref: l.id, stage: l.stage, qty: l.qty, owner: null, state: l.remain < 0 ? 'late' : 'todo' };
    }).sort(function(a, b){ return a.due - b.due; });

    var c = handled ? lost / handled * 100 : null;
    var rb = 0, ra = 0; LOTS.forEach(function(l){ (l.r || []).forEach(function(r){ rb += r[1]; ra += r[2]; }); });
    var mr = rb ? ra / rb : null;
    return {
      key: 'rnd', label: 'R&D', unit: 'ขวด', lotWord: 'ล็อต', lotUnit: 'Lots', stages: R_STAGES,
      lots: lots, staff: [], tasks: tasks, chems: [],
      scheduleTitle: 'กำหนดเปลี่ยนขวด', scheduleSub: 'ล็อตที่ใกล้/ถึงกำหนดเปลี่ยนขวด', moveTask: 'เปลี่ยนขวด', workTitle: 'ปริมาณงานของพนักงานในแลป',
      survival: { target: TARGET.survival, handled: handled, survived: handled - lost, byStage: byStage, byVariety: Object.keys(byV).map(function(k){ return byV[k]; }), reasons: reasons },
      delivery: { target: TARGET.delivery, to: 'Production', unit: 'ขวด', months: months, items: items },
      kpis: [
        { name: 'Contamination', scope: 'ขั้นที่ 1–9 (ในห้อง LAB)', target: '≤ ' + TARGET.contamination + '%', actual: c == null ? null : c.toFixed(1) + '%', pass: c == null ? 'none' : c <= TARGET.contamination },
        { name: 'Multiplication Rate', scope: 'Sub-Culture (ขั้นที่ 5–9)', target: '≥ ' + TARGET.multiplication + ' เท่า', actual: mr == null ? null : mr.toFixed(2) + '×', pass: mr == null ? 'none' : mr >= TARGET.multiplication },
        { name: 'อัตราการรอด', scope: 'ทุกขั้นในห้อง LAB', target: TARGET.survival + '%', actual: null, pass: null, fromSurvival: true },
        { name: 'True-to-type', scope: 'ขั้นตอนที่ 9', target: '≥ ' + TARGET.trueToType + '%', actual: null, pass: 'none' },
        { name: 'ส่งมอบให้ Production', scope: 'หลังขั้นที่ 9', target: fmt(TARGET.delivery) + ' ขวด/เดือน', actual: null, pass: null, unit: 'ขวด', fromDelivery: true }
      ]
    };
  }
  var DEPTS = {
    rnd: buildRnd(),
    // no Production data outside the entry pages yet → every Production page shows "รอข้อมูล"
    prod: { key: 'prod', label: 'Production', noData: true, unit: 'ต้น', lotWord: 'Batch', lotUnit: 'Batch', stages: [], lots: [], staff: [], tasks: [], chems: [], kpis: [],
      survival: { target: 90, handled: 0, survived: 0, byStage: [], byVariety: [], reasons: [] }, delivery: { target: 0, months: [], items: [] } }
  };
  // derived KPI rows (survival / delivery) read the same numbers as the cards
  Object.keys(DEPTS).forEach(function(k){
    var D = DEPTS[k];
    D.kpis.forEach(function(x){
      if (x.fromSurvival){ if (!D.survival.handled){ x.pass = 'none'; return; } var s = survivalPct(D); x.actual = s.toFixed(1) + '%'; x.pass = s >= D.survival.target; }
      if (x.fromDelivery){ var n = monthNow(D).v; x.actual = fmt(n) + ' ' + D.delivery.unit; x.pass = n >= D.delivery.target ? true : 'pending'; }
    });
  });
  function survivalPct(D){ return D.survival.handled ? D.survival.survived / D.survival.handled * 100 : 0; }
  function monthNow(D){ return D.delivery.months[D.delivery.months.length - 1]; }

  // ---------------------------------------------------------------- state + routing
  var state = { dept: 'rnd', page: 'dashboard', staffId: null, f: {}, pg: {} };
  try { var sd = localStorage.getItem('psl-mgmt-dept'); if (DEPTS[sd]) state.dept = sd; } catch (e) {}
  var DASH_PAGES = { dashboard: 'Dashboard', lots: 'ล็อตทั้งหมด', survival: 'อัตราการรอด', delivery: 'การส่งมอบ', schedule: 'กำหนดเปลี่ยนขวด', kpi: 'KPI' };
  var MENU_PAGES = { tasks: 'งานทั้งหมด', staff: 'เจ้าหน้าที่', chemicals: 'สารเคมี' };

  function parseHash(){
    var h = (location.hash || '').replace(/^#/, '');
    if (/^staff-[a-z0-9]+$/.test(h)) return { page: 'staff', staffId: h.slice(6) };
    if (DASH_PAGES[h] || MENU_PAGES[h]) return { page: h, staffId: null };
    return { page: 'dashboard', staffId: null };
  }
  function go(token){
    if (('#' + token) === location.hash) route(); else location.hash = token;
  }
  window.addEventListener('hashchange', route);

  function D(){ return DEPTS[state.dept]; }

  // ---------------------------------------------------------------- shared bits
  function statusOf(l){ if (l.status === 'none') return { cls: 'is-none', label: 'ไม่มีกำหนด', text: l.stage === '10A' ? 'ไม่มีกำหนด (วนกลับขั้นที่ 6)' : 'ไม่มีข้อมูลวันที่' };
    return l.status === 'late' ? { cls: 'is-late', label: 'เกินกำหนด', text: 'เกินกำหนด: ' + (-l.remain) + ' วัน' }
    : l.status === 'soon' ? { cls: 'is-soon', label: 'ใกล้กำหนด', text: 'ใกล้กำหนด: ' + l.remain + ' วัน' }
    : { cls: 'is-ok', label: 'ในกำหนด', text: 'อีก ' + l.remain + ' วัน' }; }
  function byDue(a, b){ var x = a.remain == null ? Infinity : a.remain, y = b.remain == null ? Infinity : b.remain; return x - y; }
  function dot(cls, text){ return '<span class="mg-chip ' + cls + '"><i aria-hidden="true"></i>' + text + '</span>'; }
  function stageBadge(k){ var t = stepLabel(k); return '<span class="mg-stage' + (t.length > 2 ? ' is-wide' : '') + '">' + esc(t) + '</span>'; }
  function progress(l){ return l.days && l.daysIn != null ? Math.min(100, l.daysIn / l.days * 100) : 0; }
  function ownerName(o){ return o ? esc(o.name) : '—'; }
  function noDataPanel(title, l1, l2){
    return panel({ title: title, body: '<div class="rr-empty"><span class="rr-empty-icon">' + ICON.table + '</span><b>ไม่มีข้อมูล</b><p>' + l1 + '</p>' +
      (l2 ? '<p class="rr-empty-small">' + l2 + '</p>' : '') + '</div>' });
  }
  function varietyCell(v){ return '<span class="mg-var"><b>' + esc(v.th) + '</b><i>' + esc(v.sci) + '</i></span>'; }
  function select(id, label, opts, val){
    return '<select id="' + id + '" class="dept-focus-select psl-select" aria-label="' + esc(label) + '">' +
      opts.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(label + ': ' + o[1]) + '</option>'; }).join('') + '</select>';
  }
  function datePicks(prefix, items, f){
    var years = [];
    items.forEach(function(d){ var y = d.getFullYear(); if (years.indexOf(y) < 0) years.push(y); });
    years.sort(function(a, b){ return b - a; });
    return '<div class="lab-date-picks">' +
      '<label class="lab-date-pick">' + select(prefix + '-m', 'เดือน', [['all', 'ทั้งหมด']].concat(TH_MONTH.map(function(m, i){ return [i, m]; })), f.m) + ICON.cal + '</label>' +
      '<label class="lab-date-pick">' + select(prefix + '-y', 'ปี', [['all', 'ทั้งหมด']].concat(years.map(function(y){ return [y, y]; })), f.y) + ICON.cal + '</label></div>';
  }
  function inMonthYear(d, f){ return (f.m === 'all' || d.getMonth() === Number(f.m)) && (f.y === 'all' || d.getFullYear() === Number(f.y)); }
  function panel(o){
    return '<section class="rr-panel mg-panel' + (o.cls ? ' ' + o.cls : '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + '>' +
      '<div class="rr-panel-head mg-panel-head"><div class="mg-panel-title">' + (o.icon ? '<span class="mg-panel-icon">' + o.icon + '</span>' : '') +
      '<div><h3 class="rr-panel-title">' + esc(o.title) + '</h3>' + (o.sub ? '<p class="rr-panel-sub">' + esc(o.sub) + '</p>' : '') + '</div></div>' +
      (o.right || '') + '</div>' + o.body + '</section>';
  }
  function moreLink(token, text){ return '<a class="mg-more" href="#' + token + '">' + esc(text || 'รายละเอียด') + ' →</a>'; }
  function pager(key, total, size){
    var pages = Math.max(1, Math.ceil(total / size)), p = Math.min(state.pg[key] || 0, pages - 1);
    state.pg[key] = p;
    if (pages < 2) return '';
    return '<div class="mg-pager"><button type="button" data-pg="' + key + '" data-dir="-1" aria-label="หน้าก่อนหน้า"' + (p === 0 ? ' disabled' : '') + '>' + ICON.prev + '</button>' +
      '<span>' + (p + 1) + '/' + pages + '</span><button type="button" data-pg="' + key + '" data-dir="1" aria-label="หน้าถัดไป"' + (p >= pages - 1 ? ' disabled' : '') + '>' + ICON.next + '</button></div>';
  }
  function paged(key, rows, size){
    size = size || 15;
    return { rows: page(key, rows, size), pager: pager(key, rows.length, size) };
  }
  function page(key, list, size){ var p = state.pg[key] || 0; return list.slice(p * size, p * size + size); }
  function tile(label, value, sub, cls){
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + esc(label) + '</span></div>' +
      '<div class="rr-sum-value ' + (cls || 'is-plain') + '">' + value + '</div>' + (sub ? '<p class="rr-fine">' + sub + '</p>' : '') + '</div>';
  }
  function tiles(list){ return '<div class="stat-tiles mg-tiles">' + list.join('') + '</div>'; }
  function table(head, rows, cls){
    return '<div class="rr-panel-body"><table class="rr-data-table' + (cls ? ' ' + cls : '') + '"><thead><tr>' + head.map(function(h){
      return '<th' + (h.num ? ' class="num"' : '') + '>' + esc(h.t || h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.join('') : '<tr><td colspan="' + head.length + '" class="mg-empty-row">ไม่มีรายการตามตัวกรอง</td></tr>') + '</tbody></table></div>';
  }
  function pill(cls, text){ return '<span class="rr-pill ' + cls + '">' + esc(text) + '</span>'; }
  function lotPill(l){ var s = statusOf(l); return pill(l.status === 'late' ? 'is-fail' : l.status === 'soon' ? 'is-wip' : l.status === 'none' ? 'is-none' : 'is-ok', s.label); }
  function bar(p, cls){ return '<span class="mg-bar ' + (cls || '') + '"><i style="width:' + Math.max(0, Math.min(100, p)) + '%"></i></span>'; }
  function workCls(load){ return load > 100 ? 'is-late' : load >= 90 ? 'is-soon' : 'is-ok'; }

  // ---------------------------------------------------------------- page frame
  function frame(crumb, title, opts){
    opts = opts || {};
    var isDash = state.page === 'dashboard';
    var back = opts.back ? '<button type="button" class="app-back-link mg-back" data-go="' + opts.back[0] + '">' + ICON.back + esc(opts.back[1]) + '</button>' : '';
    return back +
      '<nav class="mg-crumb" aria-label="ตำแหน่งหน้า"><span>Workspace</span>' + crumb.map(function(c, i){
        return '<span aria-hidden="true">/</span>' + (c[1] && i < crumb.length - 1 ? '<a href="#' + c[1] + '">' + esc(c[0]) + '</a>' : '<b>' + esc(c[0]) + '</b>');
      }).join('') + '</nav>' +
      '<header class="org-page-head mg-head"><div class="mg-head-title"><h1 class="org-page-title' + (isDash ? ' mg-caps' : '') + '">' + esc(title) + '</h1>' +
      (META.latestRecord && !D().noData ? '<span class="org-updated" title="ข้อมูลจากไฟล์ Excel ของห้อง LAB ยังไม่ได้เชื่อมกับหน้ากรอกข้อมูล"><i aria-hidden="true"></i><span>ข้อมูลถึง ' + dmy(parseIso(META.latestRecord)) + '</span></span>' : '') + '</div>' +
      (opts.right || '') + '</header>' +
      (opts.noTabs ? '' : '<div class="mini-tab-row mg-tabs" role="tablist" aria-label="เลือกแผนก">' + ['rnd', 'prod'].map(function(k){
        return '<button type="button" class="mini-tab" role="tab" data-dept="' + k + '" aria-selected="' + (state.dept === k) + '">' + esc(DEPTS[k].label) + '</button>';
      }).join('') + '</div>');
  }
  function kpiBtn(){ return '<button type="button" class="btn-kpi-table" data-open-kpi>' + ICON.table + 'ตาราง KPI</button>'; }

  // ---------------------------------------------------------------- dashboard
  function renderDashboard(){
    var d = D(), L = d.lots, s = survivalPct(d), now = monthNow(d);
    var cnt = { ok: 0, soon: 0, late: 0, none: 0 }, qty = 0;
    L.forEach(function(l){ cnt[l.status]++; qty += l.qty; });
    var sOk = s >= d.survival.target, dOk = now.v >= d.delivery.target;
    var cards = '<p class="mg-label">KPI Summary Cards</p><div class="mg-cards">' +
      card(d.lotWord === 'ล็อต' ? 'ล็อตทั้งหมด' : 'Batch ทั้งหมด', 'lots', fmt(L.length), d.lotUnit + ' ' + fmt(qty) + ' ' + d.unit, '',
        dot('is-ok', cnt.ok + ' ในกำหนด') + dot('is-soon', cnt.soon + ' ใกล้กำหนด') + dot('is-late', cnt.late + ' เกินกำหนด') + (cnt.none ? dot('is-none', cnt.none + ' ไม่มีกำหนด') : '')) +
      card('อัตราการรอด', 'survival', Math.round(s) + '%', 'ของจำนวน' + d.unit + 'ทั้งหมดที่เคยทำมา', sOk ? 'is-pass' : 'is-warn', dot('is-target', 'เป้าหมาย ' + d.survival.target + '%')) +
      card('การส่งมอบ', 'delivery', fmt(now.v), d.delivery.unit + ' / ' + TH_MON[now.m], dOk ? 'is-pass' : 'is-warn', dot('is-target', 'เป้าหมาย ' + fmt(d.delivery.target) + ' ' + d.delivery.unit + 'ต่อเดือน')) +
      '</div>';

    // กระบวนการ
    var vf = state.f.dashVar || 'all';
    var inV = L.filter(function(l){ return vf === 'all' || l.variety.code === vf; });
    var tot = inV.reduce(function(a, l){ return a + l.qty; }, 0);
    var procRows = d.stages.map(function(k){
      var n = inV.filter(function(l){ return l.stage === k; }).reduce(function(a, l){ return a + l.qty; }, 0);
      var p = tot ? Math.round(n / tot * 100) : 0, vs = stageVessel(k);
      return '<button type="button" class="mg-proc-row" data-stage="' + esc(k) + '" title="ดู' + d.lotWord + 'ในขั้นที่ ' + esc(stepLabel(k)) + '">' + stageBadge(k) +
        '<span class="mg-proc-name"><b>' + esc(stageName(k)) + '</b><i>' + (k === '10A' ? 'วนกลับขั้นที่ 6' : stageDays(k) + ' วัน') + (vs ? ' · ' + esc(vs) : '') + '</i></span>' +
        '<span class="mg-proc-share"><i>อยู่ในขั้นนี้ ' + p + '%</i>' + bar(p, 'is-blue') + '</span>' +
        '<span class="mg-proc-qty">' + fmt(n) + ' ' + d.unit + '</span></button>';
    }).join('');
    var varOpts = [['all', 'ทั้งหมด']].concat(VARIETIES.filter(function(v){ return L.some(function(l){ return l.variety === v; }); }).map(function(v){ return [v.code, v.th]; }));
    var proc = panel({ cls: 'mg-a-proc', icon: ICON.branch, title: 'กระบวนการ', sub: 'ผลดำเนินการปัจจุบัน',
      right: select('mg-dash-var', 'สายพันธุ์', varOpts, vf),
      body: '<div class="mg-proc-head"><span>Stage</span><span>ชื่อขั้นตอน</span></div><div class="mg-proc-list">' + procRows + '</div>' });

    // กำหนดเปลี่ยนขวด
    var due = L.filter(function(l){ return l.status === 'late' || l.status === 'soon'; }).sort(function(a, b){ return a.remain - b.remain; });
    var dueRows = page('dash-due', due, 3).map(function(l){
      var st = statusOf(l);
      return '<div class="mg-due-row"><div class="mg-due-main"><b class="mg-mono">' + esc(l.id) + '</b>' + varietyCell(l.variety) + '</div>' +
        '<div class="mg-due-qty"><b>' + fmt(l.qty) + ' ' + d.unit + '</b><span>ขั้นตอนที่ ' + esc(stepLabel(l.stage)) + '</span></div>' +
        '<div class="mg-due-st ' + st.cls + '"><span>' + esc(st.text) + '</span>' + bar(progress(l), st.cls) + '</div></div>';
    }).join('');
    var sched = panel({ cls: 'mg-a-due', icon: ICON.clock, title: d.scheduleTitle, sub: d.scheduleSub, right: moreLink('schedule'),
      body: '<div class="mg-rows">' + (dueRows || '<p class="mg-none">ไม่มี' + d.lotWord + 'ที่ใกล้/ถึงกำหนด</p>') + '</div>' + pager('dash-due', due.length, 3) });

    // ปริมาณงาน
    var staff = d.staff.slice().sort(function(a, b){ return b.load - a.load; });
    var workRows = page('dash-work', staff, 3).map(function(p){
      return '<a class="mg-work-row" href="#staff-' + p.id + '"><span class="mg-avatar">' + esc(p.ini) + '</span>' +
        '<span class="mg-work-who"><b>' + esc(p.name) + '</b><i>' + esc(p.role) + '</i></span>' +
        '<span class="mg-work-load ' + workCls(p.load) + '"><span>Workload ' + p.load + '%' + (p.load > 100 ? ' · Overload' : '') + '</span>' + bar(p.load, workCls(p.load)) + '</span></a>';
    }).join('');
    var work = panel({ cls: 'mg-a-work', icon: ICON.people, title: 'ปริมาณงาน', sub: d.workTitle, right: moreLink('staff'),
      body: '<div class="mg-rows">' + (workRows || '<p class="mg-none">ไม่มีข้อมูล — ยังไม่มีข้อมูลเจ้าหน้าที่และงานที่ได้รับ</p>') + '</div>' + pager('dash-work', staff.length, 3) });

    // สารเคมี (เหลือน้อย / หมด / ใกล้หมดอายุ)
    var alerts = d.chems.filter(function(c){ return c.status !== 'ok'; });
    var chemRows = page('dash-chem', alerts, 3).map(function(c){
      return '<div class="mg-chem-row"><span class="mg-chem-name"><b>' + esc(c.name) + '</b><i>' + esc(c.cat) + '</i></span>' + chemChip(c) + '</div>';
    }).join('');
    var chem = panel({ cls: 'mg-a-chem', icon: ICON.flask, title: 'สารเคมี', sub: 'Stock สารเคมีใน' + (d.key === 'rnd' ? 'ห้องทดลอง' : 'โรงเรือน'), right: moreLink('chemicals', 'ดูทั้งหมด'),
      body: '<div class="mg-rows">' + (chemRows || '<p class="mg-none">' + (d.chems.length ? 'Stock ปกติทุกรายการ' : 'ไม่มีข้อมูล — ยังไม่มีข้อมูล Stock สารเคมี') + '</p>') + '</div>' + pager('dash-chem', alerts.length, 3) });

    // KPI
    var kRows = page('dash-kpi', d.kpis, 3).map(kpiRow).join('');
    var kpi = panel({ cls: 'mg-a-kpi', icon: ICON.target, title: 'KPI', sub: 'ตัวชี้วัดของ ' + d.label, right: moreLink('kpi'),
      body: '<div class="mg-rows">' + kRows + '</div>' + pager('dash-kpi', d.kpis.length, 3) });

    return frame([['Dashboard']], 'MANAGEMENT OVERVIEW', { right: kpiBtn() }) + cards +
      '<div class="mg-dash-grid">' + proc + sched + work + chem + kpi + '</div>';

    function card(title, token, big, unitText, cls, chips){
      return '<article class="kpi-dash-card mg-card"><div class="kpi-dash-card-head"><h3 class="kpi-dash-card-title">' + esc(title) + '</h3>' +
        '<a class="rr-link-chip" href="#' + token + '">ดูรายละเอียด</a></div>' +
        '<div class="mg-card-value"><b class="' + (cls || '') + '">' + big + '</b><span>' + esc(unitText) + '</span></div>' +
        '<div class="mg-card-chips">' + chips + '</div></article>';
    }
  }
  function chemChip(c){
    return c.status === 'out' ? dot('is-late', 'หมด') : c.status === 'low' ? dot('is-soon', 'เหลือน้อย') : c.status === 'exp' ? dot('is-soon', 'ใกล้หมดอายุ') : dot('is-ok', 'ปกติ');
  }
  function kpiState(k){ return k.pass === 'none' ? ['is-none', 'ไม่มีข้อมูล', 'is-none'] : k.pass === true ? ['is-pass', 'ผ่านเกณฑ์', 'is-ok'] : k.pass === 'pending' ? ['is-warn', 'ยังไม่ถึงเป้า', 'is-wip'] : ['is-fail', 'ไม่ผ่านเกณฑ์', 'is-fail']; }
  function kpiRow(k){
    var ks = kpiState(k), cls = ks[0], txt = ks[1];
    return '<div class="mg-kpi-row"><span class="mg-kpi-name"><b>' + esc(k.name) + '</b><i>' + esc(k.scope) + '</i></span>' +
      '<span class="mg-kpi-val"><b class="is-target">' + esc(k.target) + '</b><i>เป้าหมาย</i></span>' +
      '<span class="mg-kpi-val"><b class="' + cls + '">' + esc(k.actual == null ? '—' : k.actual) + '</b><i class="' + cls + '">' + txt + '</i></span></div>';
  }

  // ---------------------------------------------------------------- #lots
  function renderLots(){
    var d = D(), f = state.f.lots || (state.f.lots = { v: 'all', s: 'all', st: 'all', m: 'all', y: 'all' });
    var L = d.lots.filter(function(l){
      return (f.v === 'all' || l.variety.code === f.v) && (f.s === 'all' || l.stage === f.s) && (f.st === 'all' || l.status === f.st) && (l.start ? inMonthYear(l.start, f) : f.m === 'all' && f.y === 'all');
    }).sort(byDue);
    var qty = L.reduce(function(a, l){ return a + l.qty; }, 0);
    var c = { ok: 0, soon: 0, late: 0, none: 0 }; L.forEach(function(l){ c[l.status]++; });
    var hasOwner = d.staff.length > 0;
    var word = d.lotWord === 'ล็อต' ? 'ล็อต' : 'Batch';
    var head = tiles([
      tile(word + 'ทั้งหมด', fmt(L.length) + ' <small>' + d.lotUnit + '</small>', fmt(qty) + ' ' + d.unit),
      tile('ในกำหนด', fmt(c.ok), 'เหลือเวลามากกว่า 7 วันในขั้นปัจจุบัน', 'is-pass'),
      tile('ใกล้กำหนด', fmt(c.soon), 'ต้องย้ายขั้นภายใน 7 วัน', 'is-pending'),
      tile('เกินกำหนด', fmt(c.late), 'อยู่ในขั้นนานกว่าแผน', 'is-fail')
    ]);
    var filters = '<div class="mg-filters">' +
      select('mg-lf-v', 'สายพันธุ์', [['all', 'ทั้งหมด']].concat(VARIETIES.map(function(v){ return [v.code, v.th]; })), f.v) +
      select('mg-lf-s', 'ขั้นตอน', [['all', 'ทั้งหมด']].concat(d.stages.map(function(k){ return [k, 'ขั้นที่ ' + stepLabel(k) + ' ' + stageName(k)]; })), f.s) +
      select('mg-lf-st', 'สถานะ', [['all', 'ทั้งหมด'], ['ok', 'ในกำหนด'], ['soon', 'ใกล้กำหนด'], ['late', 'เกินกำหนด'], ['none', 'ไม่มีกำหนด']], f.st) + '</div>';
    var rows = L.map(function(l){
      var st = statusOf(l);
      return '<tr><td class="mg-mono">' + esc(l.id) + '</td><td>' + varietyCell(l.variety) + '</td><td>' + esc(l.type) + '</td>' +
        '<td><span class="mg-stage-cell">' + stageBadge(l.stage) + esc(stageName(l.stage)) + '</span></td>' +
        '<td class="num">' + fmt(l.qty) + '</td><td class="num">' + (l.daysIn == null ? '—' : l.daysIn) + ' / ' + (l.days == null ? '—' : l.days) + '</td>' +
        '<td><span class="mg-due-text ' + st.cls + '">' + esc(st.text) + '</span></td><td>' + lotPill(l) + '</td>' + (hasOwner ? '<td>' + ownerName(l.owner) + '</td>' : '') + '</tr>';
    });
    return frame([['Dashboard', 'dashboard'], [DASH_PAGES.lots]], word + 'ทั้งหมด', { back: ['dashboard', 'กลับ Dashboard'] }) + head +
      panel({ title: 'ทะเบียน' + word, sub: '1 แถว = 1 ' + word + ' ใน 1 ขั้น · เรียงจากใกล้/เกินกำหนดก่อน · วันที่เริ่มกรองด้วยเดือน/ปี', right: datePicks('mg-lf', d.lots.map(function(l){ return l.start; }).filter(Boolean), f),
        body: filters + (function(pr){ return table(['รหัส ' + word, 'สายพันธุ์', 'ประเภท', 'ขั้นตอนปัจจุบัน', { t: 'จำนวน (' + d.unit + ')', num: true }, { t: 'วันในขั้น / แผน', num: true }, 'กำหนดย้ายขั้น', 'สถานะ'].concat(hasOwner ? ['ผู้รับผิดชอบ'] : []), pr.rows) + pr.pager; })(paged('lots', rows)) });
  }

  // ---------------------------------------------------------------- #survival
  function renderSurvival(){
    var d = D(), S = d.survival, s = survivalPct(d), ok = s >= S.target;
    var head = tiles([
      tile('อัตราการรอดรวม', s.toFixed(1) + '%', 'เป้าหมาย ' + S.target + '%', ok ? 'is-pass' : 'is-pending'),
      tile(d.unit + 'ที่เคยทำทั้งหมด', fmt(S.handled), 'นับทุกครั้งที่' + d.unit + 'เข้าขั้นตอน'),
      tile(d.unit + 'ที่รอด', fmt(S.survived), 'ย้ายขั้น / ส่งมอบต่อได้', 'is-plain'),
      tile(d.unit + 'ที่เสีย', fmt(S.handled - S.survived), (100 - s).toFixed(1) + '% ของที่ทำทั้งหมด', 'is-fail')
    ]);
    // bar chart: survival % by stage vs target line
    var w = 640, h = 240, padL = 36, padR = 12, padT = 22, padB = 44, n = S.byStage.length;
    var bw = (w - padL - padR) / n, y = function(v){ return padT + (100 - v) / 100 * (h - padT - padB); };
    var svg = '<svg class="rr-chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="อัตราการรอดแยกตามขั้นตอน">';
    [0, 25, 50, 75, 100].forEach(function(t){ svg += '<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y(t) + '" y2="' + y(t) + '" class="mg-grid-line"/><text x="' + (padL - 6) + '" y="' + (y(t) + 4) + '" class="mg-axis" text-anchor="end">' + t + '%</text>'; });
    S.byStage.forEach(function(st, i){
      var x = padL + i * bw + bw * 0.2;
      if (st.none){
        svg += '<rect x="' + x + '" y="' + (y(0) - 6) + '" width="' + (bw * 0.6) + '" height="6" rx="2" class="mini-chart-bar-empty"><title>ขั้นที่ ' + stepLabel(st.key) + ': ไม่มีข้อมูล</title></rect>' +
          '<text x="' + (x + bw * 0.3) + '" y="' + (h - padB + 16) + '" class="mg-axis" text-anchor="middle">ขั้นที่ ' + stepLabel(st.key) + '</text>';
        return;
      }
      var p = st.handled ? st.survived / st.handled * 100 : 0, bh = y(0) - y(p);
      svg += '<rect x="' + x + '" y="' + y(p) + '" width="' + (bw * 0.6) + '" height="' + bh + '" rx="3" class="' + (p >= S.target ? 'mg-bar-pass' : 'mg-bar-warn') + '"><title>ขั้นที่ ' + stepLabel(st.key) + ': ' + p.toFixed(1) + '% (' + fmt(st.survived) + '/' + fmt(st.handled) + ')</title></rect>' +
        '<text x="' + (x + bw * 0.3) + '" y="' + (y(p) - 5) + '" class="mg-val" text-anchor="middle">' + Math.round(p) + '%</text>' +
        '<text x="' + (x + bw * 0.3) + '" y="' + (h - padB + 16) + '" class="mg-axis" text-anchor="middle">ขั้นที่ ' + stepLabel(st.key) + '</text>';
    });
    svg += '<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y(S.target) + '" y2="' + y(S.target) + '" class="mg-target-line"/><text x="' + (w - padR) + '" y="' + (y(S.target) - 5) + '" class="mg-target-text" text-anchor="end">เป้าหมาย ' + S.target + '%</text></svg>';
    var legend = '<span class="rr-legend"><i class="mg-sw-pass"></i>ถึงเป้า<i class="mg-sw-warn"></i>ต่ำกว่าเป้า<i class="mg-sw-none"></i>ไม่มีข้อมูล</span>';
    var lost = S.handled - S.survived;
    var reasons = S.reasons.map(function(x){ var p = lost ? x.n / lost * 100 : 0;
      return '<div class="mg-reason"><span>' + esc(x.name) + '</span>' + bar(p, 'is-late') + '<b>' + fmt(x.n) + '</b><i>' + p.toFixed(0) + '%</i></div>'; }).join('');
    var vrows = S.byVariety.filter(function(x){ return x.handled; }).sort(function(a, b){ return a.survived / a.handled - b.survived / b.handled; }).map(function(x){
      var p = x.survived / x.handled * 100, pass = p >= S.target;
      return '<tr><td>' + varietyCell(x.v) + '</td><td class="num">' + fmt(x.handled) + '</td><td class="num">' + fmt(x.survived) + '</td><td class="num">' + fmt(x.handled - x.survived) + '</td>' +
        '<td class="num"><span class="rr-rate ' + (pass ? 'is-pass' : 'is-fail') + '">' + p.toFixed(1) + '%</span></td><td>' + pill(pass ? 'is-ok' : 'is-wip', pass ? 'ถึงเป้า' : 'ต่ำกว่าเป้า') + '</td></tr>';
    });
    return frame([['Dashboard', 'dashboard'], [DASH_PAGES.survival]], 'อัตราการรอด', { back: ['dashboard', 'กลับ Dashboard'] }) + head +
      '<div class="rr-two-col">' +
      panel({ title: 'อัตราการรอดแยกตามขั้นตอน', sub: d.unit + 'ที่รอด ÷ ' + d.unit + 'ที่เข้าขั้นนั้น · ข้อมูลรายขั้นมีเฉพาะขั้นที่ 1', right: legend, body: '<div class="rr-chart-wrap">' + svg + '</div>' }) +
      panel({ title: 'สาเหตุที่เสีย', sub: 'รวม ' + fmt(lost) + ' ' + d.unit, body: '<div class="mg-reasons">' + reasons + '</div>' }) + '</div>' +
      '<div class="rr-panel-gap">' + panel({ title: 'อัตราการรอดตามสายพันธุ์', sub: 'เรียงจากต่ำไปสูง', body: table(['สายพันธุ์', { t: 'ทำทั้งหมด', num: true }, { t: 'รอด', num: true }, { t: 'เสีย', num: true }, { t: 'อัตราการรอด', num: true }, 'เทียบเป้า'], vrows) }) + '</div>';
  }

  // ---------------------------------------------------------------- #delivery
  function renderDelivery(){
    var d = D(), X = d.delivery, now = monthNow(d), f = state.f.deliv || (state.f.deliv = { m: 'all', y: 'all', st: 'all' });
    var ytd = X.months.filter(function(m){ return m.y === TODAY.getFullYear(); }).reduce(function(a, m){ return a + m.v; }, 0);
    var waiting = X.items.filter(function(x){ return x.status === 'wait'; });
    var avg = Math.round(X.months.slice(0, -1).reduce(function(a, m){ return a + m.v; }, 0) / (X.months.length - 1));
    var head = tiles([
      tile('ส่งมอบเดือนนี้ (' + TH_MON[now.m] + ')', fmt(now.v) + ' <small>' + X.unit + '</small>', 'เป้าหมาย ' + fmt(X.target) + ' ' + X.unit + '/เดือน · เหลืออีก ' + fmt(Math.max(0, X.target - now.v)), now.v >= X.target ? 'is-pass' : 'is-pending'),
      tile('เฉลี่ยต่อเดือน', fmt(avg) + ' <small>' + X.unit + '</small>', '7 เดือนที่ผ่านมา (ไม่รวมเดือนนี้)'),
      tile('สะสมปี ' + TODAY.getFullYear(), fmt(ytd) + ' <small>' + X.unit + '</small>', 'ส่งให้ ' + X.to),
      tile('รอยืนยันรับ', fmt(waiting.length) + ' <small>ใบ</small>', fmt(waiting.reduce(function(a, x){ return a + x.qty; }, 0)) + ' ' + X.unit, 'is-pending')
    ]);
    var w = 1200, h = 280, padL = 52, padR = 12, padT = 24, padB = 34, n = X.months.length;
    var max = Math.max(X.target * 1.2, Math.max.apply(null, X.months.map(function(m){ return m.v; })));
    var step = Math.pow(10, Math.floor(Math.log10(max / 4))); var tick = Math.ceil(max / 4 / step) * step; max = tick * 4;
    var bw = (w - padL - padR) / n, y = function(v){ return padT + (1 - v / max) * (h - padT - padB); };
    var svg = '<svg class="rr-chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="ยอดส่งมอบรายเดือนเทียบเป้าหมาย">';
    for (var t = 0; t <= 4; t++){ var v = tick * t; svg += '<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="mg-grid-line"/><text x="' + (padL - 6) + '" y="' + (y(v) + 4) + '" class="mg-axis" text-anchor="end">' + fmt(v) + '</text>'; }
    X.months.forEach(function(m, i){
      var x = padL + i * bw + bw * 0.3, cur = i === n - 1, cls = m.v >= X.target ? 'mg-bar-pass' : cur ? 'mg-bar-cur' : 'mg-bar-warn';
      svg += '<rect x="' + x + '" y="' + y(m.v) + '" width="' + (bw * 0.4) + '" height="' + (y(0) - y(m.v)) + '" rx="3" class="' + cls + '"><title>' + TH_MONTH[m.m] + ' ' + m.y + ': ' + fmt(m.v) + ' ' + X.unit + (cur ? ' (ถึงวันนี้)' : '') + '</title></rect>' +
        '<text x="' + (x + bw * 0.2) + '" y="' + (y(m.v) - 6) + '" class="mg-val" text-anchor="middle">' + fmt(m.v) + '</text>' +
        '<text x="' + (x + bw * 0.2) + '" y="' + (h - padB + 18) + '" class="mg-axis" text-anchor="middle">' + TH_MON[m.m] + ' ' + String(m.y).slice(-2) + (cur ? '*' : '') + '</text>';
    });
    svg += '<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y(X.target) + '" y2="' + y(X.target) + '" class="mg-target-line"/><text x="' + (w - padR) + '" y="' + (y(X.target) - 5) + '" class="mg-target-text" text-anchor="end">เป้าหมาย ' + fmt(X.target) + '</text></svg>';
    var items = X.items.filter(function(x){ return inMonthYear(x.date, f) && (f.st === 'all' || x.status === f.st); });
    var stText = { ok: ['is-ok', 'รับแล้ว'], wait: ['is-wip', 'รอยืนยันรับ'], reject: ['is-fail', 'ตีกลับ'] };
    var rows = items.map(function(x){
      return '<tr><td>' + dmy(x.date) + '</td><td class="mg-mono">' + esc(x.no) + '</td><td class="mg-mono">' + esc(x.lot) + '</td><td>' + varietyCell(x.variety) + '</td>' +
        '<td class="num">' + fmt(x.qty) + '</td><td>' + pill(stText[x.status][0], stText[x.status][1]) + '</td><td>' + esc(x.by) + '</td></tr>';
    });
    return frame([['Dashboard', 'dashboard'], [DASH_PAGES.delivery]], 'การส่งมอบ', { back: ['dashboard', 'กลับ Dashboard'] }) + head +
      '<div class="rr-panel-gap">' + panel({ title: 'ยอดส่งมอบรายเดือน', sub: 'ส่งให้ ' + X.to + ' · * = เดือนปัจจุบันนับถึงวันนี้',
        right: '<span class="rr-legend"><i class="mg-sw-pass"></i>ถึงเป้า<i class="mg-sw-warn"></i>ต่ำกว่าเป้า<i class="mg-sw-cur"></i>เดือนนี้</span>', body: '<div class="rr-chart-wrap">' + svg + '</div>' }) + '</div>' +
      '<div class="rr-panel-gap">' + panel({ title: 'ประวัติการส่งมอบ', sub: fmt(items.length) + ' รายการ · ' + fmt(items.reduce(function(a, x){ return a + x.qty; }, 0)) + ' ' + X.unit,
        right: datePicks('mg-df', X.items.map(function(x){ return x.date; }), f),
        body: '<div class="mg-filters">' + select('mg-df-st', 'สถานะ', [['all', 'ทั้งหมด'], ['ok', 'รับแล้ว'], ['wait', 'รอยืนยันรับ'], ['reject', 'ตีกลับ']], f.st) + '</div>' +
          (function(pr){ return table(['วันที่ส่ง', 'เลขที่ใบส่งมอบ', 'รหัส ' + d.lotWord, 'สายพันธุ์', { t: 'จำนวน (' + X.unit + ')', num: true }, 'สถานะ', 'ผู้ส่ง'], pr.rows) + pr.pager; })(paged('deliv', rows)) }) + '</div>';
  }

  // ---------------------------------------------------------------- #schedule
  function renderSchedule(){
    var d = D(), f = state.f.sched || (state.f.sched = { st: 'due', s: 'all' });
    var L = d.lots.filter(function(l){
      return (f.st === 'all' || (f.st === 'due' ? (l.status === 'late' || l.status === 'soon') : l.status === f.st)) && (f.s === 'all' || l.stage === f.s);
    }).sort(byDue);
    var late = d.lots.filter(function(l){ return l.status === 'late'; }), soon = d.lots.filter(function(l){ return l.status === 'soon'; });
    var next14 = d.lots.filter(function(l){ return l.remain != null && l.remain >= 0 && l.remain <= 14; });
    var sumQ = function(a){ return fmt(a.reduce(function(s, l){ return s + l.qty; }, 0)) + ' ' + d.unit; };
    var head = tiles([
      tile('เกินกำหนด', fmt(late.length) + ' <small>' + d.lotUnit + '</small>', sumQ(late), 'is-fail'),
      tile('ใกล้กำหนด (7 วัน)', fmt(soon.length) + ' <small>' + d.lotUnit + '</small>', sumQ(soon), 'is-pending'),
      tile('ต้องทำใน 14 วัน', fmt(next14.length + late.length) + ' <small>' + d.lotUnit + '</small>', 'รวมที่เกินกำหนด · ' + sumQ(next14.concat(late))),
      tile('งานต่อวันโดยเฉลี่ย', (Math.round((next14.length + late.length) / 14 * 10) / 10) + ' <small>' + d.lotUnit + '/วัน</small>', 'ใช้วางแผนกำลังคน')
    ]);
    var rows = L.map(function(l){
      var st = statusOf(l);
      return '<tr><td class="mg-mono">' + esc(l.id) + '</td><td>' + varietyCell(l.variety) + '</td><td><span class="mg-stage-cell">' + stageBadge(l.stage) + esc(stageName(l.stage)) + '</span></td>' +
        '<td class="num">' + fmt(l.qty) + '</td><td>' + (l.since ? dmy(l.since) : '—') + '</td><td>' + (l.since && l.days ? dmy(addDays(l.since, l.days)) : '—') + '</td>' +
        '<td><span class="mg-due-st ' + st.cls + ' is-inline"><span>' + esc(st.text) + '</span>' + bar(progress(l), st.cls) + '</span></td>' +
        '<td>' + esc(l.medium) + '</td>' + (d.staff.length ? '<td>' + ownerName(l.owner) + '</td>' : '') + '</tr>';
    });
    return frame([['Dashboard', 'dashboard'], [d.scheduleTitle]], d.scheduleTitle, { back: ['dashboard', 'กลับ Dashboard'] }) + head +
      '<div class="rr-panel-gap">' + panel({ title: d.scheduleSub, sub: 'กำหนดย้ายขั้น = วันที่เข้าขั้น + ระยะเวลาตามแผนของขั้นนั้น',
        body: '<div class="mg-filters">' + select('mg-sf-st', 'สถานะ', [['due', 'ใกล้/เกินกำหนด'], ['late', 'เกินกำหนด'], ['soon', 'ใกล้กำหนด'], ['ok', 'ในกำหนด'], ['none', 'ไม่มีกำหนด'], ['all', 'ทั้งหมด']], f.st) +
          select('mg-sf-s', 'ขั้นตอน', [['all', 'ทั้งหมด']].concat(d.stages.map(function(k){ return [k, 'ขั้นที่ ' + stepLabel(k) + ' ' + stageName(k)]; })), f.s) + '</div>' +
          table(['รหัส ' + d.lotWord, 'สายพันธุ์', 'ขั้นตอน', { t: 'จำนวน (' + d.unit + ')', num: true }, 'เข้าขั้นเมื่อ', 'กำหนดย้ายขั้น', 'สถานะ', 'สูตรอาหารปัจจุบัน'].concat(d.staff.length ? ['ผู้รับผิดชอบ'] : []), rows) }) + '</div>';
  }

  // ---------------------------------------------------------------- #kpi
  function renderKpi(){
    var d = D();
    var months = d.delivery.months.slice(-6);
    var pass = d.kpis.filter(function(k){ return k.pass === true; }).length, none = d.kpis.filter(function(k){ return k.pass === 'none'; }).length;
    var head = tiles([
      tile('ตัวชี้วัดทั้งหมด', fmt(d.kpis.length), 'ของ ' + d.label),
      tile('ผ่านเกณฑ์', fmt(pass), 'ผลล่าสุดถึงเป้าหมาย', 'is-pass'),
      tile('ไม่ผ่าน / ยังไม่ถึงเป้า', fmt(d.kpis.length - pass - none), 'ต้องติดตาม', 'is-fail'),
      tile('ไม่มีข้อมูล', fmt(none), 'ยังไม่มีการเก็บข้อมูล')
    ]);
    var rows = d.kpis.map(function(k){
      var ks = kpiState(k);
      // only the delivery KPI has a monthly series in the data; the rest show their overall value in the last column
      var trend = k.fromDelivery ? months.map(function(m){ return fmt(m.v); }) : months.map(function(m, i){ return i === months.length - 1 && k.actual != null ? esc(k.actual) : '—'; });
      return '<tr><td><b class="mg-kpi-cell">' + esc(k.name) + '</b></td><td>' + esc(k.scope) + '</td><td class="num"><b>' + esc(k.target) + '</b></td>' +
        trend.map(function(v, i){ return '<td class="num' + (i === trend.length - 1 ? ' mg-cur-col' : '') + '">' + v + '</td>'; }).join('') +
        '<td>' + pill(ks[2], ks[1]) + '</td></tr>';
    });
    var mh = months.map(function(m, i){ return { t: TH_MON[m.m] + (i === months.length - 1 ? '*' : ''), num: true }; });
    return frame([['Dashboard', 'dashboard'], [DASH_PAGES.kpi]], 'KPI — ' + d.label, { back: ['dashboard', 'กลับ Dashboard'], right: kpiBtn() }) + head +
      '<div class="rr-panel-gap">' + panel({ title: 'ผลตัวชี้วัดย้อนหลัง 6 เดือน', sub: '* = เดือนปัจจุบันนับถึงวันนี้ · รายเดือนมีเฉพาะการส่งมอบ ตัวอื่นแสดงผลรวมทั้งหมดในคอลัมน์ล่าสุด',
        body: table(['ตัวชี้วัด', 'ขอบเขต', { t: 'เป้าหมาย', num: true }].concat(mh).concat(['ผลล่าสุด']), rows, 'mg-kpi-table') }) + '</div>';
  }

  // ---------------------------------------------------------------- #tasks
  var TASK_ST = { todo: ['is-wip', 'รอดำเนินการ'], late: ['is-fail', 'เกินกำหนด'], done: ['is-ok', 'เสร็จแล้ว'] };
  function renderTasks(){
    var d = D(), f = state.f.tasks || (state.f.tasks = { k: 'all', o: 'all', st: 'open' });
    var kinds = []; d.tasks.forEach(function(t){ if (kinds.indexOf(t.kind) < 0) kinds.push(t.kind); });
    var T = d.tasks.filter(function(t){
      return (f.k === 'all' || t.kind === f.k) && (f.o === 'all' || (t.owner && t.owner.id === f.o)) && (f.st === 'all' || (f.st === 'open' ? t.state !== 'done' : t.state === f.st));
    });
    var today = d.tasks.filter(function(t){ return t.state !== 'done' && t.due.getTime() === TODAY.getTime(); });
    var week = d.tasks.filter(function(t){ return t.state !== 'done' && t.due >= TODAY && t.due <= addDays(TODAY, 7); });
    var late = d.tasks.filter(function(t){ return t.state === 'late'; });
    var done = d.tasks.filter(function(t){ return t.state === 'done'; });
    var head = tiles([
      tile('งานวันนี้', fmt(today.length), dmy(TODAY)),
      tile('งาน 7 วันข้างหน้า', fmt(week.length), 'ถึง ' + dmy(addDays(TODAY, 7))),
      tile('งานเกินกำหนด', fmt(late.length), 'ต้องเร่งดำเนินการ', 'is-fail'),
      tile('ใกล้กำหนด (14 วัน)', fmt(d.tasks.filter(function(t){ return t.state === 'todo'; }).length), 'ล็อตที่ต้องเปลี่ยนขวด/ย้ายขั้น')
    ]);
    var rows = T.map(function(t){
      var dd = Math.round((t.due - TODAY) / 864e5);
      return '<tr><td>' + dmy(t.due) + '<span class="mg-sub">' + (dd === 0 ? 'วันนี้' : dd > 0 ? 'อีก ' + dd + ' วัน' : (t.state === 'done' ? '' : 'เกิน ' + (-dd) + ' วัน')) + '</span></td>' +
        '<td><b>' + esc(t.kind) + '</b></td><td' + (/^[A-Z]{2}/.test(t.ref) ? ' class="mg-mono"' : '') + '>' + esc(t.ref) + '</td><td>' + (t.stage ? stageBadge(t.stage) : '<span class="rr-lp-dash">—</span>') + '</td>' +
        '<td class="num">' + (t.qty ? fmt(t.qty) : '—') + '</td>' + (d.staff.length ? '<td>' + (t.owner ? '<a class="mg-person" href="#staff-' + t.owner.id + '"><span class="mg-avatar is-sm">' + esc(t.owner.ini) + '</span>' + esc(t.owner.name) + '</a>' : '—') + '</td>' : '') +
        '<td>' + pill(TASK_ST[t.state][0], TASK_ST[t.state][1]) + '</td></tr>';
    });
    return frame([[MENU_PAGES.tasks]], 'งานทั้งหมด') + head +
      '<div class="rr-panel-gap">' + panel({ title: 'รายการงาน', sub: 'งานเปลี่ยน' + (d.key === 'rnd' ? 'ขวด' : 'ภาชนะ') + 'มาจากกำหนดของแต่ละ' + d.lotWord + ' (ภายใน 14 วัน และที่เกินกำหนด) · ยังไม่มีข้อมูลผู้รับผิดชอบและงานประจำ',
        body: '<div class="mg-filters">' + select('mg-tf-k', 'ประเภทงาน', [['all', 'ทั้งหมด']].concat(kinds.map(function(k){ return [k, k]; })), f.k) +
          (d.staff.length ? select('mg-tf-o', 'ผู้รับผิดชอบ', [['all', 'ทั้งหมด']].concat(d.staff.map(function(p){ return [p.id, p.name]; })), f.o) : '') +
          select('mg-tf-st', 'สถานะ', [['open', 'ยังไม่เสร็จ'], ['late', 'เกินกำหนด'], ['todo', 'รอดำเนินการ'], ['done', 'เสร็จแล้ว'], ['all', 'ทั้งหมด']], f.st) + '</div>' +
          (function(pr){ return table(['กำหนด', 'งาน', 'รายละเอียด / ' + d.lotWord, 'ขั้น', { t: 'จำนวน', num: true }].concat(d.staff.length ? ['ผู้รับผิดชอบ'] : []).concat(['สถานะ']), pr.rows) + pr.pager; })(paged('tasks', rows)) }) + '</div>';
  }

  // ---------------------------------------------------------------- #staff / #staff-<id>
  function renderStaff(){
    var d = D();
    var person = state.staffId && d.staff.filter(function(p){ return p.id === state.staffId; })[0];
    if (state.staffId && !person){
      // the other department's person — switch tab instead of showing nothing
      var other = DEPTS[state.dept === 'rnd' ? 'prod' : 'rnd'];
      if (other.staff.some(function(p){ return p.id === state.staffId; })){ state.dept = other.key; return renderStaff(); }
    }
    if (person) return renderPerson(d, person);
    if (!d.staff.length) return frame([[MENU_PAGES.staff]], 'เจ้าหน้าที่') + '<div class="rr-panel-gap">' +
      noDataPanel('ปริมาณงานรายบุคคล', 'ยังไม่มีข้อมูลเจ้าหน้าที่และงานที่ได้รับของทีม ' + esc(d.label), 'จะแสดงเมื่อเชื่อมข้อมูลจากหน้ากรอกข้อมูล') + '</div>';
    var over = d.staff.filter(function(p){ return p.load > 100; });
    var avg = Math.round(d.staff.reduce(function(a, p){ return a + p.load; }, 0) / d.staff.length);
    var open = d.tasks.filter(function(t){ return t.state !== 'done'; });
    var head = tiles([
      tile('เจ้าหน้าที่', fmt(d.staff.length) + ' <small>คน</small>', 'ทีม ' + d.label),
      tile('Overload', fmt(over.length) + ' <small>คน</small>', 'Workload เกิน 100%', 'is-fail'),
      tile('Workload เฉลี่ย', avg + '%', 'ชั่วโมงงานที่ได้รับ ÷ ชั่วโมงทำงาน 40 ชม./สัปดาห์', avg > 100 ? 'is-fail' : avg >= 90 ? 'is-pending' : 'is-pass'),
      tile('งานค้าง', fmt(open.length) + ' <small>งาน</small>', 'ยังไม่เสร็จทั้งทีม')
    ]);
    var rows = d.staff.slice().sort(function(a, b){ return b.load - a.load; }).map(function(p){
      var mine = d.tasks.filter(function(t){ return t.owner === p && t.state !== 'done'; });
      var lots = d.lots.filter(function(l){ return l.owner === p; });
      return '<tr class="mg-click" data-href="#staff-' + p.id + '"><td><a class="mg-person" href="#staff-' + p.id + '"><span class="mg-avatar">' + esc(p.ini) + '</span><span class="mg-work-who"><b>' + esc(p.name) + '</b><i>' + esc(p.role) + '</i></span></a></td>' +
        '<td class="num">' + fmt(mine.length) + '</td><td class="num">' + fmt(lots.length) + '</td><td class="num">' + fmt(lots.reduce(function(a, l){ return a + l.qty; }, 0)) + '</td>' +
        '<td class="num">' + Math.round(p.load * p.cap / 100) + ' / ' + p.cap + '</td>' +
        '<td><span class="mg-work-load ' + workCls(p.load) + ' is-inline"><span>' + p.load + '%' + (p.load > 100 ? ' · Overload' : '') + '</span>' + bar(p.load, workCls(p.load)) + '</span></td></tr>';
    });
    return frame([[MENU_PAGES.staff]], 'เจ้าหน้าที่') + head +
      '<div class="rr-panel-gap">' + panel({ title: 'ปริมาณงานรายบุคคล', sub: 'กดชื่อเพื่อดูงานของแต่ละคน',
        body: table(['เจ้าหน้าที่', { t: 'งานค้าง', num: true }, { t: d.lotWord + 'ที่ดูแล', num: true }, { t: d.unit + 'ที่ดูแล', num: true }, { t: 'ชม. งาน / สัปดาห์', num: true }, 'Workload'], rows) }) + '</div>';
  }
  function renderPerson(d, p){
    var mine = d.tasks.filter(function(t){ return t.owner === p; });
    var lots = d.lots.filter(function(l){ return l.owner === p; }).sort(function(a, b){ return a.remain - b.remain; });
    var head = '<div class="mg-person-card"><span class="mg-avatar is-lg">' + esc(p.ini) + '</span><div><b>' + esc(p.name) + '</b><i>' + esc(p.role) + ' · ทีม ' + esc(d.label) + '</i></div>' +
      '<span class="mg-work-load ' + workCls(p.load) + ' is-wide"><span>Workload ' + p.load + '%' + (p.load > 100 ? ' · Overload' : '') + '</span>' + bar(p.load, workCls(p.load)) + '</span></div>';
    var tRows = mine.map(function(t){
      return '<tr><td>' + dmy(t.due) + '</td><td><b>' + esc(t.kind) + '</b></td><td' + (/^[A-Z]{2}/.test(t.ref) ? ' class="mg-mono"' : '') + '>' + esc(t.ref) + '</td><td class="num">' + (t.qty ? fmt(t.qty) : '—') + '</td><td>' + pill(TASK_ST[t.state][0], TASK_ST[t.state][1]) + '</td></tr>';
    });
    var lRows = lots.map(function(l){
      var st = statusOf(l);
      return '<tr><td class="mg-mono">' + esc(l.id) + '</td><td>' + varietyCell(l.variety) + '</td><td>' + stageBadge(l.stage) + '</td><td class="num">' + fmt(l.qty) + '</td><td><span class="mg-due-text ' + st.cls + '">' + esc(st.text) + '</span></td></tr>';
    });
    return frame([[MENU_PAGES.staff, 'staff'], [p.name]], p.name, { back: ['staff', 'กลับรายชื่อเจ้าหน้าที่'] }) + head +
      '<div class="rr-two-col">' + panel({ title: 'งานที่ได้รับ', sub: fmt(mine.length) + ' งาน', body: table(['กำหนด', 'งาน', 'รายละเอียด', { t: 'จำนวน', num: true }, 'สถานะ'], tRows) }) +
      panel({ title: d.lotWord + 'ที่ดูแล', sub: fmt(lots.length) + ' ' + d.lotUnit, body: table(['รหัส', 'สายพันธุ์', 'ขั้น', { t: d.unit, num: true }, 'กำหนด'], lRows) }) + '</div>';
  }

  // ---------------------------------------------------------------- #chemicals
  function renderChemicals(){
    var d = D(), f = state.f.chem || (state.f.chem = { c: 'all', st: 'all' });
    if (!d.chems.length) return frame([[MENU_PAGES.chemicals]], 'สารเคมี') + '<div class="rr-panel-gap">' +
      noDataPanel('Stock สารเคมี', 'ยังไม่มีข้อมูล Stock สารเคมีของทีม ' + esc(d.label)) + '</div>';
    var cats = []; d.chems.forEach(function(c){ if (cats.indexOf(c.cat) < 0) cats.push(c.cat); });
    var C = d.chems.filter(function(c){ return (f.c === 'all' || c.cat === f.c) && (f.st === 'all' || c.status === f.st); })
      .sort(function(a, b){ var o = { out: 0, low: 1, exp: 2, ok: 3 }; return o[a.status] - o[b.status]; });
    var cnt = function(s){ return d.chems.filter(function(c){ return c.status === s; }).length; };
    var head = tiles([
      tile('รายการทั้งหมด', fmt(d.chems.length), cats.length + ' ประเภท'),
      tile('หมด', fmt(cnt('out')), 'ต้องสั่งซื้อทันที', 'is-fail'),
      tile('เหลือน้อย', fmt(cnt('low')), 'ต่ำกว่าจุดสั่งซื้อ', 'is-pending'),
      tile('ใกล้หมดอายุ', fmt(cnt('exp')), 'ภายใน 45 วัน', 'is-pending')
    ]);
    var rows = C.map(function(c){
      var p = c.min ? Math.min(100, c.left / (c.min * 3) * 100) : 100;
      return '<tr><td><span class="mg-chem-name"><b>' + esc(c.name) + '</b><i>' + esc(c.cat) + '</i></span></td>' +
        '<td class="num"><b>' + fmt(c.left) + '</b> ' + esc(c.unit) + '</td><td class="mg-stock-cell">' + bar(p, c.status === 'out' ? 'is-late' : c.status === 'low' ? 'is-soon' : 'is-ok') + '</td>' +
        '<td class="num">' + fmt(c.min) + ' ' + esc(c.unit) + '</td><td class="num">' + fmt(c.use) + ' ' + esc(c.unit) + '</td>' +
        '<td class="num">' + (c.days == null ? '—' : c.days <= 0 ? '0' : fmt(c.days)) + ' วัน</td><td>' + dmy(c.exp) + '</td><td>' + chemChip(c) + '</td></tr>';
    });
    return frame([[MENU_PAGES.chemicals]], 'สารเคมี') + head +
      '<div class="rr-panel-gap">' + panel({ title: 'Stock สารเคมี' + (d.key === 'rnd' ? 'ในห้องทดลอง' : 'และวัสดุในโรงเรือน'), sub: 'จุดสั่งซื้อ = ระดับต่ำสุดที่ต้องสั่งเพิ่ม · พอใช้อีก = คงเหลือ ÷ ใช้เฉลี่ยต่อสัปดาห์',
        body: '<div class="mg-filters">' + select('mg-cf-c', 'ประเภท', [['all', 'ทั้งหมด']].concat(cats.map(function(c){ return [c, c]; })), f.c) +
          select('mg-cf-st', 'สถานะ', [['all', 'ทั้งหมด'], ['out', 'หมด'], ['low', 'เหลือน้อย'], ['exp', 'ใกล้หมดอายุ'], ['ok', 'ปกติ']], f.st) + '</div>' +
          table(['ชื่อสาร', { t: 'คงเหลือ', num: true }, 'ระดับ Stock', { t: 'จุดสั่งซื้อ', num: true }, { t: 'ใช้เฉลี่ย/สัปดาห์', num: true }, { t: 'พอใช้อีก', num: true }, 'วันหมดอายุ', 'สถานะ'], rows) }) + '</div>';
  }

  // ---------------------------------------------------------------- KPI table modal
  function renderKpiModal(){
    var d = D(), body = document.getElementById('mg-kpi-modal-body');
    if (!body) return;
    document.getElementById('mg-kpi-modal-title').textContent = 'ตาราง KPI — ' + d.label;
    body.innerHTML = d.kpis.map(function(k){
      var ks = kpiState(k), cls = ks[0] === 'is-warn' ? 'is-pending' : ks[0];
      return '<tr><th scope="row">' + esc(k.name) + '</th><td class="rr-kpi-scope"><b>' + esc(k.scope) + '</b></td><td class="rr-kpi-target"><b>' + esc(k.target) + '</b></td>' +
        '<td class="rr-kpi-target"><b class="mg-kpi-actual ' + cls + '">' + esc(k.actual == null ? '—' : k.actual) + '</b><span>' + ks[1] + '</span></td></tr>';
    }).join('') || '<tr><td colspan="4" class="mg-empty-row">รอข้อมูล</td></tr>';
    document.getElementById('mg-kpi-modal-count').textContent = 'ทั้งหมด ' + d.kpis.length + ' ตัวชี้วัด';
  }

  // ---------------------------------------------------------------- route / render
  var RENDER = { dashboard: renderDashboard, lots: renderLots, survival: renderSurvival, delivery: renderDelivery, schedule: renderSchedule, kpi: renderKpi,
    tasks: renderTasks, staff: renderStaff, chemicals: renderChemicals };
  function renderWaiting(){
    var title = state.page === 'dashboard' ? 'MANAGEMENT OVERVIEW' : (DASH_PAGES[state.page] || MENU_PAGES[state.page]);
    return frame(state.page === 'dashboard' ? [['Dashboard']] : [[title]], title, state.page === 'dashboard' || MENU_PAGES[state.page] ? {} : { back: ['dashboard', 'กลับ Dashboard'] }) +
      '<div class="rr-panel-gap"><section class="rr-panel"><div class="rr-empty"><span class="rr-empty-icon">' + ICON.table + '</span><b>รอข้อมูล</b>' +
      '<p>ยังไม่มีข้อมูล ' + esc(D().label) + ' ในชุดข้อมูลที่ใช้อยู่</p><p class="rr-empty-small">จะแสดงเมื่อเชื่อมข้อมูลจากหน้ากรอกข้อมูล</p></div></section></div>';
  }
  function render(){
    root.innerHTML = D().noData ? renderWaiting() : RENDER[state.page]();
    var menu = MENU_PAGES[state.page] ? state.page : 'dashboard';
    document.querySelectorAll('.app-nav-item[data-route]').forEach(function(b){
      var on = b.getAttribute('data-route') === menu;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.title = (state.page === 'dashboard' ? 'Management Overview' : (DASH_PAGES[state.page] || MENU_PAGES[state.page])) + ' — BU102';
    renderKpiModal();
  }
  function route(){
    var p = parseHash(), changed = p.page !== state.page || p.staffId !== state.staffId;
    state.page = p.page; state.staffId = p.staffId;
    render();
    if (changed) window.scrollTo(0, 0);
    if (window.pslCloseMobileMenu) window.pslCloseMobileMenu();
  }
  window.pslRenderMgmt = render;

  // ---------------------------------------------------------------- events (delegated on #mg-root)
  var FILTERS = {
    'mg-dash-var': function(v){ state.f.dashVar = v; },
    'mg-lf-v': function(v){ state.f.lots.v = v; }, 'mg-lf-s': function(v){ state.f.lots.s = v; }, 'mg-lf-st': function(v){ state.f.lots.st = v; },
    'mg-lf-m': function(v){ state.f.lots.m = v; }, 'mg-lf-y': function(v){ state.f.lots.y = v; },
    'mg-df-m': function(v){ state.f.deliv.m = v; }, 'mg-df-y': function(v){ state.f.deliv.y = v; }, 'mg-df-st': function(v){ state.f.deliv.st = v; },
    'mg-sf-st': function(v){ state.f.sched.st = v; }, 'mg-sf-s': function(v){ state.f.sched.s = v; },
    'mg-tf-k': function(v){ state.f.tasks.k = v; }, 'mg-tf-o': function(v){ state.f.tasks.o = v; }, 'mg-tf-st': function(v){ state.f.tasks.st = v; },
    'mg-cf-c': function(v){ state.f.chem.c = v; }, 'mg-cf-st': function(v){ state.f.chem.st = v; }
  };
  root.addEventListener('change', function(e){
    var fn = FILTERS[e.target.id];
    if (!fn) return;
    fn(e.target.value);
    state.pg = {};
    var id = e.target.id; render();
    var el = document.getElementById(id); if (el) el.focus();
  });
  root.addEventListener('click', function(e){
    var t = e.target.closest('[data-dept],[data-pg],[data-go],[data-stage],[data-open-kpi],tr[data-href]');
    if (!t) return;
    if (t.hasAttribute('data-dept')){
      var k = t.getAttribute('data-dept'); if (k === state.dept) return;
      state.dept = k; state.f = {}; state.pg = {};
      try { localStorage.setItem('psl-mgmt-dept', k); } catch (er) {}
      if (state.staffId){ go('staff'); return; }
      render();
    } else if (t.hasAttribute('data-pg')){
      var key = t.getAttribute('data-pg'); state.pg[key] = (state.pg[key] || 0) + Number(t.getAttribute('data-dir')); render();
    } else if (t.hasAttribute('data-go')){
      go(t.getAttribute('data-go'));
    } else if (t.hasAttribute('data-stage')){
      state.f.lots = { v: state.f.dashVar || 'all', s: t.getAttribute('data-stage'), st: 'all', m: 'all', y: 'all' };
      go('lots');
    } else if (t.hasAttribute('data-open-kpi')){
      document.getElementById('mg-kpi-modal').hidden = false;
    } else if (t.matches('tr[data-href]') && !e.target.closest('a')){
      location.hash = t.getAttribute('data-href');
    }
  });
  // KPI modal close (✕ / ปิด / backdrop / Esc)
  document.addEventListener('click', function(e){
    var m = document.getElementById('mg-kpi-modal');
    if (m && !m.hidden && (e.target === m || e.target.closest('[data-close-kpi]'))) m.hidden = true;
  });
  document.addEventListener('keydown', function(e){
    var m = document.getElementById('mg-kpi-modal');
    if (e.key === 'Escape' && m && !m.hidden) m.hidden = true;
  });

  // sidebar items + phone hamburger (this page has no flow-engine.js)
  document.querySelectorAll('.app-nav-item[data-route]').forEach(function(b){
    b.addEventListener('click', function(){ state.f = {}; state.pg = {}; go(b.getAttribute('data-route')); });
  });
  (function(){
    var btn = document.getElementById('app-hamburger-btn'), nav = document.getElementById('app-sidebar-nav');
    if (!btn || !nav) return;
    function close(){ nav.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); }
    window.pslCloseMobileMenu = close;
    btn.addEventListener('click', function(e){ e.stopPropagation(); btn.setAttribute('aria-expanded', nav.classList.toggle('is-open') ? 'true' : 'false'); });
    document.addEventListener('click', function(e){ if (nav.classList.contains('is-open') && !nav.contains(e.target) && !btn.contains(e.target)) close(); });
  })();

  route();
})();
