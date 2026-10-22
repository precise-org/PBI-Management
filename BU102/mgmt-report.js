/* BU102 Management Overview (management-report.html) — user's mockup 2026-10-20 ("9.png").
   Sidebar: Dashboard / งานทั้งหมด / เจ้าหน้าที่ / สารเคมี. Dashboard = R&D | Production tabs, 3 KPI summary cards
   and 5 panels (กระบวนการ / กำหนดเปลี่ยนขวด / ปริมาณงาน / สารเคมี / KPI); every "ดูรายละเอียด"/"รายละเอียด →"
   opens a detail page in the same tab (routed by a bare location.hash token: #lots #survival #delivery
   #schedule #kpi, menus #tasks #staff #staff-<id> #chemicals).

   DATA: everything here is SAMPLE data (Report redesign agreement — design from the output first, label
   "ข้อมูลตัวอย่าง"), generated deterministically below so the dashboard and its detail pages agree.
   Only the structure is real: stage names come from the live Main Process chart (window.pslMainStages,
   set by the loader in management-report.html), days / container size from PSL_PROCESS_PLAN.main. */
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
  // seeded PRNG (mulberry32) — the same sample every load
  function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pick(r, arr){ return arr[Math.floor(r() * arr.length)]; }
  function between(r, a, b){ return a + Math.floor(r() * (b - a + 1)); }
  function shuffle(r, arr){ for (var i = arr.length - 1; i > 0; i--){ var j = Math.floor(r() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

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

  // ---------------------------------------------------------------- sample data
  var VARIETIES = [
    { code: 'DS62', sci: 'Dendrocalamus sericeus Munro 62', th: 'ไผ่ซางหม่น 62', w: 8 },
    { code: 'DA69', sci: 'Dendrocalamus asper', th: 'ไผ่ตง', w: 4 },
    { code: 'DG69', sci: 'Dendrocalamus giganteus', th: 'ไผ่ยักษ์ปักกิ่ง', w: 3 },
    { code: 'DY69', sci: 'Dendrocalamus yingjiangensis', th: 'ไผ่ยักษ์จีน', w: 3 },
    { code: 'BS69', sci: 'Bambusa soldier', th: 'ไผ่ทหาร', w: 3 },
    { code: 'DP69', sci: 'Dendrocalamus sericeus cl. Phamon', th: 'ไผ่ฟ้าหม่น', w: 2 },
    { code: 'BM', sci: 'Bambusa multiplex (Lour.) Raeusch.', th: 'ไผ่เลี้ยงลำ', w: 1 },
    { code: 'BO69', sci: 'Bambusa oliveriana Gamble', th: 'ไผ่หางช้าง', w: 1 }
  ];
  function weighted(r){
    var tot = 0; VARIETIES.forEach(function(v){ tot += v.w; });
    var x = r() * tot;
    for (var i = 0; i < VARIETIES.length; i++){ x -= VARIETIES[i].w; if (x < 0) return VARIETIES[i]; }
    return VARIETIES[0];
  }
  var MEDIA = ['MS + 1.0 mg/L BA', 'MS + 2.0 mg/L BA + 0.5 mg/L KT', 'MS + 3.0 mg/L BA', 'MS + 2.0 mg/L NAA + 0.5 mg/L KT', '½MS + 1.0 mg/L IBA + ถ่าน 2 g/L'];

  function initials(name){ return name.split(/\s+/).map(function(p){ return p.charAt(0); }).join('').slice(0, 2).toUpperCase(); }

  function makeDept(cfg){
    var r = rng(cfg.seed);
    var staff = cfg.staff.map(function(s, i){ return { id: s[0], name: s[1], role: s[2], team: cfg.label, cap: 40, load: s[3], ini: initials(s[1]) }; });
    // lots: status split fixed by construction (mockup: 40 / 10 / 3)
    var statuses = [];
    cfg.split.forEach(function(n, i){ for (var k = 0; k < n; k++) statuses.push(['ok', 'soon', 'late'][i]); });
    shuffle(r, statuses);
    var lots = statuses.map(function(st, i){
      var stage = pick(r, cfg.stageWeights);
      var days = stageDays(stage);
      var remain = st === 'late' ? -between(r, 1, 6) : st === 'soon' ? between(r, 1, 7) : between(r, 8, Math.max(9, days - 2));
      var daysIn = Math.max(0, days - remain);
      var since = addDays(TODAY, -daysIn);
      var start = addDays(since, -((PLAN[stage] && PLAN[stage].dayStart) || 0) - between(r, 0, 20));
      var v = weighted(r);
      var lot = {
        id: cfg.idOf(v, start, i, r), variety: v, type: r() < 0.6 ? 'กิ่งพันธุ์' : 'เมล็ด', stage: stage,
        qty: between(r, cfg.qty[0], cfg.qty[1]), since: since, start: start, days: days, daysIn: daysIn, remain: remain,
        status: st, medium: pick(r, MEDIA), owner: staff[i % staff.length]
      };
      return lot;
    });
    // scale bottle counts to the mockup's total
    var sum = lots.reduce(function(a, l){ return a + l.qty; }, 0), acc = 0;
    lots.forEach(function(l, i){ l.qty = i === lots.length - 1 ? cfg.total - acc : Math.max(5, Math.round(l.qty * cfg.total / sum)); acc += l.qty; });

    // survival by stage (handled → survived)
    var byStage = cfg.stages.map(function(k, i){
      var handled = cfg.handled[i], survived = Math.round(handled * cfg.rates[i]);
      return { key: k, handled: handled, survived: survived };
    });
    var handled = byStage.reduce(function(a, s){ return a + s.handled; }, 0);
    var survived = byStage.reduce(function(a, s){ return a + s.survived; }, 0);
    var lost = handled - survived;
    var reasons = cfg.reasons.map(function(x, i, arr){ return { name: x[0], n: i === arr.length - 1 ? 0 : Math.round(lost * x[1]) }; });
    reasons[reasons.length - 1].n = lost - reasons.slice(0, -1).reduce(function(a, x){ return a + x.n; }, 0);
    var byVariety = VARIETIES.map(function(v, i){
      var h = Math.round(handled * v.w / 25), rate = Math.min(0.95, Math.max(0.5, cfg.survivalBase + (r() - 0.5) * 0.24));
      return { v: v, handled: h, survived: Math.round(h * rate) };
    });

    // deliveries: last 8 months, current month = month to date
    var months = [];
    for (var m = 7; m >= 0; m--){
      var d = new Date(TODAY.getFullYear(), TODAY.getMonth() - m, 1);
      months.push({ y: d.getFullYear(), m: d.getMonth(), v: m === 0 ? cfg.deliveredNow : cfg.deliveredPast[7 - m] });
    }
    var deliveries = [], seq = 1;
    months.forEach(function(mo){
      var left = mo.v, day = 3;
      while (left > 0){
        var n = Math.min(left, between(r, cfg.deliverChunk[0], cfg.deliverChunk[1]));
        var dt = new Date(mo.y, mo.m, day);
        if (dt > TODAY) dt = TODAY;
        var lot = lots[between(r, 0, lots.length - 1)];
        deliveries.push({
          no: cfg.delivPrefix + String(mo.y).slice(-2) + ('0' + (mo.m + 1)).slice(-2) + '-' + ('00' + (seq++)).slice(-3),
          date: dt, lot: lot.id, variety: lot.variety, qty: n,
          status: r() < 0.06 ? 'reject' : 'ok',
          by: lot.owner.name
        });
        left -= n; day += between(r, 2, 5); if (day > 27) day = 27;
      }
    });
    deliveries.sort(function(a, b){ return b.date - a.date; });
    deliveries.forEach(function(x, i){ x.status = i < 2 ? 'wait' : x.status === 'wait' ? 'ok' : x.status; });

    // tasks: one per lot due within 14 days (bottle change) + routine prep work
    var tasks = [];
    lots.forEach(function(l){
      if (l.remain > 14) return;
      tasks.push({ due: addDays(TODAY, l.remain), kind: cfg.moveTask, ref: l.id, stage: l.stage, qty: l.qty, owner: l.owner,
        state: l.remain < 0 ? 'late' : 'todo' });
    });
    cfg.routine.forEach(function(t, i){
      var due = addDays(TODAY, t[1]);
      tasks.push({ due: due, kind: t[0], ref: t[2], stage: '', qty: t[3], owner: staff[t[4] % staff.length], state: t[1] < 0 ? 'done' : 'todo' });
    });
    tasks.sort(function(a, b){ return a.due - b.due; });

    var chems = cfg.chems.map(function(c){
      var weeks = c.use ? c.left / c.use : 99;
      return { name: c.n, cat: c.c, left: c.left, unit: c.u, min: c.min, use: c.use, exp: addDays(TODAY, c.exp),
        days: c.use ? Math.floor(weeks * 7) : null,
        status: c.left <= 0 ? 'out' : c.left <= c.min ? 'low' : c.exp <= 45 ? 'exp' : 'ok' };
    });

    return {
      key: cfg.key, label: cfg.label, unit: cfg.unit, lotWord: cfg.lotWord, lotUnit: cfg.lotUnit, stages: cfg.stages,
      lots: lots, staff: staff, tasks: tasks, chems: chems, kpis: cfg.kpis, scheduleTitle: cfg.scheduleTitle,
      scheduleSub: cfg.scheduleSub, moveTask: cfg.moveTask,
      survival: { target: cfg.survivalTarget, handled: handled, survived: survived, byStage: byStage, byVariety: byVariety, reasons: reasons },
      delivery: { target: cfg.deliveryTarget, to: cfg.deliverTo, unit: cfg.deliverUnit, months: months, items: deliveries },
      workTitle: cfg.workTitle
    };
  }

  var DEPTS = {
    rnd: makeDept({
      key: 'rnd', label: 'R&D', seed: 102, unit: 'ขวด', lotWord: 'ล็อต', lotUnit: 'Lots', total: 6163, split: [40, 10, 3], qty: [20, 260],
      stages: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10B'],
      stageWeights: ['1', '1', '2', '3', '4', '5', '5', '6', '6', '6', '7', '7', '8', '9', '9', '10B'],
      handled: [1820, 1460, 1380, 1290, 1680, 1910, 2040, 1720, 1530, 980],
      rates: [0.58, 0.66, 0.70, 0.72, 0.71, 0.73, 0.72, 0.74, 0.75, 0.70],
      survivalTarget: 80, survivalBase: 0.7,
      reasons: [['ปนเปื้อน - เชื้อรา', 0.46], ['ปนเปื้อน - แบคทีเรีย', 0.27], ['เนื้อเยื่อตาย / ไม่เจริญ', 0.2], ['อื่นๆ', 0]],
      deliveredPast: [420, 510, 380, 640, 590, 610, 450], deliveredNow: 200, deliveryTarget: 600, deliverTo: 'Production', deliverUnit: 'ขวด',
      deliverChunk: [30, 120], delivPrefix: 'DL-',
      idOf: function(v, start, i, r){ return v.code + '-' + (r() < 0.7 ? 'TH' : 'CN') + '-' + (r() < 0.6 ? 'B' : 'S') + '-' + ddmmyy(start) + '-' + ('00' + (i + 1)).slice(-3); },
      staff: [['sk', 'Somchai K.', 'เจ้าหน้าที่เตรียมอาหาร', 110], ['ap', 'Ananda P.', 'เจ้าหน้าที่แลป', 70], ['ks', 'Kanokwan S.', 'เจ้าหน้าที่แลป', 95],
        ['pr', 'Pimchanok R.', 'เจ้าหน้าที่แลป', 85], ['wt', 'Wichai T.', 'เจ้าหน้าที่ฟอกฆ่าเชื้อ', 60], ['nb', 'Nattaya B.', 'หัวหน้าแลป', 120]],
      scheduleTitle: 'กำหนดเปลี่ยนขวด', scheduleSub: 'ล็อตที่ใกล้/ถึงกำหนดเปลี่ยนขวด', moveTask: 'เปลี่ยนขวด',
      workTitle: 'ปริมาณงานของพนักงานในแลป',
      routine: [['เตรียมอาหาร MS', 0, 'MS + 1.0 mg/L BA · 20 ลิตร', 400, 0], ['เตรียมอาหาร MS', 2, 'MS + 2.0 mg/L BA + 0.5 mg/L KT · 15 ลิตร', 300, 0],
        ['ฟอกฆ่าเชื้อชิ้นส่วน', 1, 'ชิ้นส่วนไผ่ซางหม่น 62', 120, 4], ['ล้าง / นึ่งขวด', 3, 'ขวด 8 oz', 500, 4], ['ตรวจนับ Stock สารเคมี', 4, 'ห้องเตรียมอาหาร', 0, 5],
        ['เตรียมอาหาร MS', -2, 'MS + 3.0 mg/L BA · 10 ลิตร', 200, 0], ['ส่งมอบให้ Production', -1, 'DL รอบสัปดาห์', 80, 5]],
      chems: [
        { n: 'MS (Murashige & Skoog)', c: 'สารอาหาร', left: 1.2, u: 'kg', min: 2, use: 0.6, exp: 300 },
        { n: 'Alcohol 70%', c: 'สารฟอกฆ่าเชื้อ', left: 4, u: 'L', min: 10, use: 3, exp: 400 },
        { n: 'Sodium hypochlorite (NaOCl)', c: 'สารฟอกฆ่าเชื้อ', left: 18, u: 'L', min: 8, use: 2.5, exp: 210 },
        { n: 'BA (6-Benzylaminopurine)', c: 'ฮอร์โมนพืช', left: 42, u: 'g', min: 10, use: 1.5, exp: 380 },
        { n: 'NAA (Naphthaleneacetic acid)', c: 'ฮอร์โมนพืช', left: 18, u: 'g', min: 5, use: 0.6, exp: 30 },
        { n: 'Kinetin (KT)', c: 'ฮอร์โมนพืช', left: 9, u: 'g', min: 5, use: 0.4, exp: 260 },
        { n: 'IBA (Indole-3-butyric acid)', c: 'ฮอร์โมนพืช', left: 0, u: 'g', min: 5, use: 0.5, exp: 200 },
        { n: 'Agar', c: 'วุ้น / น้ำตาล', left: 6.5, u: 'kg', min: 3, use: 0.9, exp: 500 },
        { n: 'Sucrose', c: 'วุ้น / น้ำตาล', left: 24, u: 'kg', min: 10, use: 3.2, exp: 600 },
        { n: 'Activated charcoal', c: 'อื่นๆ', left: 2.4, u: 'kg', min: 1, use: 0.2, exp: 700 }
      ],
      kpis: [
        { name: 'Contamination', scope: 'เริ่มต้น - เร่งราก', target: 'น้อยกว่า 10%', actual: '30%', pass: false, trend: [34, 31, 33, 29, 32, 30], unit: '%' },
        { name: 'Multiple rate', scope: 'Sub-Culture', target: '2 เท่า', actual: '2.3', pass: true, trend: [1.8, 2.0, 2.1, 2.4, 2.2, 2.3], unit: '×' },
        { name: 'อัตราการรอด', scope: 'ทุกขั้นในห้อง LAB', target: '80%', actual: null, pass: null, trend: [66, 68, 69, 71, 70, 70], unit: '%', fromSurvival: true },
        { name: 'True-to-type', scope: 'ขั้นตอนที่ 9', target: '99%', actual: '99.4%', pass: true, trend: [99.1, 99.3, 99.0, 99.5, 99.2, 99.4], unit: '%' },
        { name: 'ส่งมอบให้ Production', scope: 'หลังขั้นที่ 9', target: '600 ขวด/เดือน', actual: null, pass: null, trend: null, unit: 'ขวด', fromDelivery: true }
      ]
    }),
    prod: makeDept({
      key: 'prod', label: 'Production', seed: 205, unit: 'ต้น', lotWord: 'Batch', lotUnit: 'Batch', total: 24860, split: [14, 4, 2], qty: [400, 2400],
      stages: ['10B', '11', '12', '13', '14', '15'],
      stageWeights: ['10B', '11', '11', '12', '13', '13', '14', '14', '15'],
      handled: [5200, 6100, 5600, 5100, 4300, 3200],
      rates: [0.8, 0.83, 0.87, 0.9, 0.93, 0.95],
      survivalTarget: 90, survivalBase: 0.88,
      reasons: [['ตายระหว่างปรับสภาพ', 0.48], ['เชื้อราที่ราก/โคน', 0.22], ['ต้นแคระ / คัดทิ้ง', 0.2], ['อื่นๆ', 0]],
      deliveredPast: [6200, 7400, 5800, 8200, 8600, 7900, 7100], deliveredNow: 3200, deliveryTarget: 8000, deliverTo: 'ลูกค้า / เกษตรกร', deliverUnit: 'ต้น',
      deliverChunk: [400, 1600], delivPrefix: 'SO-',
      idOf: function(v, start, i){ return 'PB-' + String(start.getFullYear()).slice(-2) + ('0' + (start.getMonth() + 1)).slice(-2) + '-' + ('00' + (i + 1)).slice(-3); },
      staff: [['ws', 'Wanchai S.', 'หัวหน้าโรงเรือน', 90], ['ry', 'Rattana Y.', 'เจ้าหน้าที่โรงเรือน', 115], ['tc', 'Thanakorn C.', 'เจ้าหน้าที่โรงเรือน', 80], ['ml', 'Malee L.', 'เจ้าหน้าที่ย้ายถุง', 65]],
      scheduleTitle: 'กำหนดย้ายภาชนะ', scheduleSub: 'Batch ที่ใกล้/ถึงกำหนดย้ายขั้น', moveTask: 'ย้ายขั้น / เปลี่ยนภาชนะ',
      workTitle: 'ปริมาณงานของพนักงานโรงเรือน',
      routine: [['ผสมวัสดุปลูก', 0, 'ดิน : แกลบ : ขุยมะพร้าว 2:1:1', 1200, 3], ['ฉีดพ่นปุ๋ยทางใบ', 1, 'Greenhouse 1–2', 0, 1], ['ตรวจโรค / แมลง', 2, 'Greenhouse ทั้งหมด', 0, 0], ['ส่งมอบให้ลูกค้า', -1, 'SO รอบสัปดาห์', 900, 0]],
      chems: [
        { n: 'ปุ๋ยสูตร 15-15-15', c: 'ปุ๋ย', left: 18, u: 'kg', min: 25, use: 6, exp: 500 },
        { n: 'ปุ๋ยละลายช้า (Osmocote)', c: 'ปุ๋ย', left: 40, u: 'kg', min: 15, use: 4, exp: 600 },
        { n: 'Captan (ป้องกันเชื้อรา)', c: 'สารป้องกันโรค', left: 1.5, u: 'kg', min: 2, use: 0.4, exp: 240 },
        { n: 'IBA (ฮอร์โมนเร่งราก)', c: 'ฮอร์โมนพืช', left: 22, u: 'g', min: 5, use: 1, exp: 40 },
        { n: 'ขุยมะพร้าว', c: 'วัสดุปลูก', left: 60, u: 'กระสอบ', min: 20, use: 8, exp: 900 },
        { n: 'ถุงดำ 3 นิ้ว', c: 'วัสดุปลูก', left: 12000, u: 'ใบ', min: 5000, use: 2600, exp: 999 }
      ],
      kpis: [
        { name: 'Acclimatization Survival', scope: 'ขั้นที่ 11–12', target: '90%', actual: '86%', pass: false, trend: [83, 85, 84, 87, 85, 86], unit: '%' },
        { name: 'Hardening Survival', scope: 'ขั้นที่ 13', target: '95%', actual: '96%', pass: true, trend: [94, 95, 96, 95, 97, 96], unit: '%' },
        { name: 'Potting Survival', scope: 'ขั้นที่ 14–15', target: '95%', actual: '93%', pass: false, trend: [92, 94, 93, 92, 94, 93], unit: '%' },
        { name: 'อัตราการรอด', scope: 'ขั้นที่ 10B–15', target: '90%', actual: null, pass: null, trend: [86, 87, 88, 89, 88, 89], unit: '%', fromSurvival: true },
        { name: 'ส่งมอบให้ลูกค้า', scope: 'ขั้นที่ 15', target: '8,000 ต้น/เดือน', actual: null, pass: null, trend: null, unit: 'ต้น', fromDelivery: true }
      ]
    })
  };
  // derived KPI rows (survival / delivery) read the same numbers as the cards
  Object.keys(DEPTS).forEach(function(k){
    var D = DEPTS[k];
    D.kpis.forEach(function(x){
      if (x.fromSurvival){ var s = survivalPct(D); x.actual = Math.round(s) + '%'; x.pass = s >= D.survival.target; }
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
  function statusOf(l){ return l.status === 'late' ? { cls: 'is-late', label: 'เกินกำหนด', text: 'เกินกำหนด: ' + (-l.remain) + ' วัน' }
    : l.status === 'soon' ? { cls: 'is-soon', label: 'ใกล้กำหนด', text: 'ใกล้กำหนด: ' + l.remain + ' วัน' }
    : { cls: 'is-ok', label: 'ในกำหนด', text: 'อีก ' + l.remain + ' วัน' }; }
  function dot(cls, text){ return '<span class="mg-chip ' + cls + '"><i aria-hidden="true"></i>' + text + '</span>'; }
  function stageBadge(k){ return '<span class="mg-stage' + (String(k).length > 2 ? ' is-wide' : '') + '">' + esc(k) + '</span>'; }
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
  function lotPill(l){ var s = statusOf(l); return pill(l.status === 'late' ? 'is-fail' : l.status === 'soon' ? 'is-wip' : 'is-ok', s.label); }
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
      '<span class="mg-sample" title="ตัวเลขในหน้านี้เป็นข้อมูลตัวอย่างสำหรับออกแบบ ยังไม่ได้เชื่อมข้อมูลจริง">ข้อมูลตัวอย่าง</span></div>' +
      (opts.right || '') + '</header>' +
      (opts.noTabs ? '' : '<div class="mini-tab-row mg-tabs" role="tablist" aria-label="เลือกแผนก">' + ['rnd', 'prod'].map(function(k){
        return '<button type="button" class="mini-tab" role="tab" data-dept="' + k + '" aria-selected="' + (state.dept === k) + '">' + esc(DEPTS[k].label) + '</button>';
      }).join('') + '</div>');
  }
  function kpiBtn(){ return '<button type="button" class="btn-kpi-table" data-open-kpi>' + ICON.table + 'ตาราง KPI</button>'; }

  // ---------------------------------------------------------------- dashboard
  function renderDashboard(){
    var d = D(), L = d.lots, s = survivalPct(d), now = monthNow(d);
    var cnt = { ok: 0, soon: 0, late: 0 }, qty = 0;
    L.forEach(function(l){ cnt[l.status]++; qty += l.qty; });
    var sOk = s >= d.survival.target, dOk = now.v >= d.delivery.target;
    var cards = '<p class="mg-label">KPI Summary Cards</p><div class="mg-cards">' +
      card(d.lotWord === 'ล็อต' ? 'ล็อตทั้งหมด' : 'Batch ทั้งหมด', 'lots', fmt(L.length), d.lotUnit + ' ' + fmt(qty) + ' ' + d.unit, '',
        dot('is-ok', cnt.ok + ' ในกำหนด') + dot('is-soon', cnt.soon + ' ใกล้กำหนด') + dot('is-late', cnt.late + ' เกินกำหนด')) +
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
      return '<button type="button" class="mg-proc-row" data-stage="' + esc(k) + '" title="ดู' + d.lotWord + 'ในขั้นที่ ' + esc(k) + '">' + stageBadge(k) +
        '<span class="mg-proc-name"><b>' + esc(stageName(k)) + '</b><i>' + stageDays(k) + ' วัน' + (vs ? ' · ' + esc(vs) : '') + '</i></span>' +
        '<span class="mg-proc-share"><i>อยู่ในขั้นนี้ ' + p + '%</i>' + bar(p, 'is-blue') + '</span>' +
        '<span class="mg-proc-qty">' + fmt(n) + ' ' + d.unit + '</span></button>';
    }).join('');
    var varOpts = [['all', 'ทั้งหมด']].concat(VARIETIES.filter(function(v){ return L.some(function(l){ return l.variety === v; }); }).map(function(v){ return [v.code, v.th]; }));
    var proc = panel({ cls: 'mg-a-proc', icon: ICON.branch, title: 'กระบวนการ', sub: 'ผลดำเนินการปัจจุบัน',
      right: select('mg-dash-var', 'สายพันธุ์', varOpts, vf),
      body: '<div class="mg-proc-head"><span>Stage</span><span>ชื่อขั้นตอน</span></div><div class="mg-proc-list">' + procRows + '</div>' });

    // กำหนดเปลี่ยนขวด
    var due = L.filter(function(l){ return l.status !== 'ok'; }).sort(function(a, b){ return a.remain - b.remain; });
    var dueRows = page('dash-due', due, 3).map(function(l){
      var st = statusOf(l);
      return '<div class="mg-due-row"><div class="mg-due-main"><b class="mg-mono">' + esc(l.id) + '</b>' + varietyCell(l.variety) + '</div>' +
        '<div class="mg-due-qty"><b>' + fmt(l.qty) + ' ' + d.unit + '</b><span>ขั้นตอนที่ ' + esc(l.stage) + '</span></div>' +
        '<div class="mg-due-st ' + st.cls + '"><span>' + esc(st.text) + '</span>' + bar(Math.min(100, l.daysIn / l.days * 100), st.cls) + '</div></div>';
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
      body: '<div class="mg-rows">' + workRows + '</div>' + pager('dash-work', staff.length, 3) });

    // สารเคมี (เหลือน้อย / หมด / ใกล้หมดอายุ)
    var alerts = d.chems.filter(function(c){ return c.status !== 'ok'; });
    var chemRows = page('dash-chem', alerts, 3).map(function(c){
      return '<div class="mg-chem-row"><span class="mg-chem-name"><b>' + esc(c.name) + '</b><i>' + esc(c.cat) + '</i></span>' + chemChip(c) + '</div>';
    }).join('');
    var chem = panel({ cls: 'mg-a-chem', icon: ICON.flask, title: 'สารเคมี', sub: 'Stock สารเคมีใน' + (d.key === 'rnd' ? 'ห้องทดลอง' : 'โรงเรือน'), right: moreLink('chemicals', 'ดูทั้งหมด'),
      body: '<div class="mg-rows">' + (chemRows || '<p class="mg-none">Stock ปกติทุกรายการ</p>') + '</div>' + pager('dash-chem', alerts.length, 3) });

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
  function kpiRow(k){
    var cls = k.pass === true ? 'is-pass' : k.pass === 'pending' ? 'is-warn' : 'is-fail';
    var txt = k.pass === true ? 'ผ่านเกณฑ์' : k.pass === 'pending' ? 'ยังไม่ถึงเป้า' : 'ไม่ผ่านเกณฑ์';
    return '<div class="mg-kpi-row"><span class="mg-kpi-name"><b>' + esc(k.name) + '</b><i>' + esc(k.scope) + '</i></span>' +
      '<span class="mg-kpi-val"><b class="is-target">' + esc(k.target) + '</b><i>เป้าหมาย</i></span>' +
      '<span class="mg-kpi-val"><b class="' + cls + '">' + esc(k.actual) + '</b><i class="' + cls + '">' + txt + '</i></span></div>';
  }

  // ---------------------------------------------------------------- #lots
  function renderLots(){
    var d = D(), f = state.f.lots || (state.f.lots = { v: 'all', s: 'all', st: 'all', m: 'all', y: 'all' });
    var L = d.lots.filter(function(l){
      return (f.v === 'all' || l.variety.code === f.v) && (f.s === 'all' || l.stage === f.s) && (f.st === 'all' || l.status === f.st) && inMonthYear(l.start, f);
    }).sort(function(a, b){ return a.remain - b.remain; });
    var qty = L.reduce(function(a, l){ return a + l.qty; }, 0);
    var c = { ok: 0, soon: 0, late: 0 }; L.forEach(function(l){ c[l.status]++; });
    var word = d.lotWord === 'ล็อต' ? 'ล็อต' : 'Batch';
    var head = tiles([
      tile(word + 'ทั้งหมด', fmt(L.length) + ' <small>' + d.lotUnit + '</small>', fmt(qty) + ' ' + d.unit),
      tile('ในกำหนด', fmt(c.ok), 'เหลือเวลามากกว่า 7 วันในขั้นปัจจุบัน', 'is-pass'),
      tile('ใกล้กำหนด', fmt(c.soon), 'ต้องย้ายขั้นภายใน 7 วัน', 'is-pending'),
      tile('เกินกำหนด', fmt(c.late), 'อยู่ในขั้นนานกว่าแผน', 'is-fail')
    ]);
    var filters = '<div class="mg-filters">' +
      select('mg-lf-v', 'สายพันธุ์', [['all', 'ทั้งหมด']].concat(VARIETIES.map(function(v){ return [v.code, v.th]; })), f.v) +
      select('mg-lf-s', 'ขั้นตอน', [['all', 'ทั้งหมด']].concat(d.stages.map(function(k){ return [k, 'ขั้นที่ ' + k + ' ' + stageName(k)]; })), f.s) +
      select('mg-lf-st', 'สถานะ', [['all', 'ทั้งหมด'], ['ok', 'ในกำหนด'], ['soon', 'ใกล้กำหนด'], ['late', 'เกินกำหนด']], f.st) + '</div>';
    var rows = L.map(function(l){
      var st = statusOf(l);
      return '<tr><td class="mg-mono">' + esc(l.id) + '</td><td>' + varietyCell(l.variety) + '</td><td>' + esc(l.type) + '</td>' +
        '<td><span class="mg-stage-cell">' + stageBadge(l.stage) + esc(stageName(l.stage)) + '</span></td>' +
        '<td class="num">' + fmt(l.qty) + '</td><td class="num">' + l.daysIn + ' / ' + l.days + '</td>' +
        '<td><span class="mg-due-text ' + st.cls + '">' + esc(st.text) + '</span></td><td>' + lotPill(l) + '</td><td>' + esc(l.owner.name) + '</td></tr>';
    });
    return frame([['Dashboard', 'dashboard'], [DASH_PAGES.lots]], word + 'ทั้งหมด', { back: ['dashboard', 'กลับ Dashboard'] }) + head +
      panel({ title: 'ทะเบียน' + word, sub: 'เรียงจากใกล้/เกินกำหนดก่อน · วันที่เริ่มกรองด้วยเดือน/ปี', right: datePicks('mg-lf', d.lots.map(function(l){ return l.start; }), f),
        body: filters + (function(pr){ return table(['รหัส ' + word, 'สายพันธุ์', 'ประเภท', 'ขั้นตอนปัจจุบัน', { t: 'จำนวน (' + d.unit + ')', num: true }, { t: 'วันในขั้น / แผน', num: true }, 'กำหนดย้ายขั้น', 'สถานะ', 'ผู้รับผิดชอบ'], pr.rows) + pr.pager; })(paged('lots', rows)) });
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
      var p = st.handled ? st.survived / st.handled * 100 : 0, x = padL + i * bw + bw * 0.2, bh = y(0) - y(p);
      svg += '<rect x="' + x + '" y="' + y(p) + '" width="' + (bw * 0.6) + '" height="' + bh + '" rx="3" class="' + (p >= S.target ? 'mg-bar-pass' : 'mg-bar-warn') + '"><title>ขั้นที่ ' + st.key + ': ' + p.toFixed(1) + '% (' + fmt(st.survived) + '/' + fmt(st.handled) + ')</title></rect>' +
        '<text x="' + (x + bw * 0.3) + '" y="' + (y(p) - 5) + '" class="mg-val" text-anchor="middle">' + Math.round(p) + '%</text>' +
        '<text x="' + (x + bw * 0.3) + '" y="' + (h - padB + 16) + '" class="mg-axis" text-anchor="middle">ขั้นที่ ' + st.key + '</text>';
    });
    svg += '<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y(S.target) + '" y2="' + y(S.target) + '" class="mg-target-line"/><text x="' + (w - padR) + '" y="' + (y(S.target) - 5) + '" class="mg-target-text" text-anchor="end">เป้าหมาย ' + S.target + '%</text></svg>';
    var legend = '<span class="rr-legend"><i class="mg-sw-pass"></i>ถึงเป้า<i class="mg-sw-warn"></i>ต่ำกว่าเป้า</span>';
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
      panel({ title: 'อัตราการรอดแยกตามขั้นตอน', sub: d.unit + 'ที่รอด ÷ ' + d.unit + 'ที่เข้าขั้นนั้น', right: legend, body: '<div class="rr-chart-wrap">' + svg + '</div>' }) +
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
      return (f.st === 'all' || (f.st === 'due' ? l.status !== 'ok' : l.status === f.st)) && (f.s === 'all' || l.stage === f.s);
    }).sort(function(a, b){ return a.remain - b.remain; });
    var late = d.lots.filter(function(l){ return l.status === 'late'; }), soon = d.lots.filter(function(l){ return l.status === 'soon'; });
    var next14 = d.lots.filter(function(l){ return l.remain >= 0 && l.remain <= 14; });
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
        '<td class="num">' + fmt(l.qty) + '</td><td>' + dmy(l.since) + '</td><td>' + dmy(addDays(l.since, l.days)) + '</td>' +
        '<td><span class="mg-due-st ' + st.cls + ' is-inline"><span>' + esc(st.text) + '</span>' + bar(Math.min(100, l.daysIn / l.days * 100), st.cls) + '</span></td>' +
        '<td>' + esc(l.medium) + '</td><td>' + esc(l.owner.name) + '</td></tr>';
    });
    return frame([['Dashboard', 'dashboard'], [d.scheduleTitle]], d.scheduleTitle, { back: ['dashboard', 'กลับ Dashboard'] }) + head +
      '<div class="rr-panel-gap">' + panel({ title: d.scheduleSub, sub: 'กำหนดย้ายขั้น = วันที่เข้าขั้น + ระยะเวลาตามแผนของขั้นนั้น',
        body: '<div class="mg-filters">' + select('mg-sf-st', 'สถานะ', [['due', 'ใกล้/เกินกำหนด'], ['late', 'เกินกำหนด'], ['soon', 'ใกล้กำหนด'], ['ok', 'ในกำหนด'], ['all', 'ทั้งหมด']], f.st) +
          select('mg-sf-s', 'ขั้นตอน', [['all', 'ทั้งหมด']].concat(d.stages.map(function(k){ return [k, 'ขั้นที่ ' + k + ' ' + stageName(k)]; })), f.s) + '</div>' +
          table(['รหัส ' + d.lotWord, 'สายพันธุ์', 'ขั้นตอน', { t: 'จำนวน (' + d.unit + ')', num: true }, 'เข้าขั้นเมื่อ', 'กำหนดย้ายขั้น', 'สถานะ', 'สูตรอาหารปัจจุบัน', 'ผู้รับผิดชอบ'], rows) }) + '</div>';
  }

  // ---------------------------------------------------------------- #kpi
  function renderKpi(){
    var d = D();
    var months = d.delivery.months.slice(-6);
    var pass = d.kpis.filter(function(k){ return k.pass === true; }).length;
    var head = tiles([
      tile('ตัวชี้วัดทั้งหมด', fmt(d.kpis.length), 'ของ ' + d.label),
      tile('ผ่านเกณฑ์', fmt(pass), 'ผลล่าสุดถึงเป้าหมาย', 'is-pass'),
      tile('ไม่ผ่าน / ยังไม่ถึงเป้า', fmt(d.kpis.length - pass), 'ต้องติดตาม', 'is-fail')
    ]);
    var rows = d.kpis.map(function(k){
      var cls = k.pass === true ? 'is-pass' : k.pass === 'pending' ? 'is-pending' : 'is-fail';
      var trend = k.trend ? k.trend : months.map(function(m){ return m.v; });
      return '<tr><td><b class="mg-kpi-cell">' + esc(k.name) + '</b></td><td>' + esc(k.scope) + '</td><td class="num"><b>' + esc(k.target) + '</b></td>' +
        trend.map(function(v, i){ return '<td class="num' + (i === trend.length - 1 ? ' mg-cur-col' : '') + '">' + (k.unit === '×' ? v.toFixed(1) : fmt(v)) + '</td>'; }).join('') +
        '<td>' + pill(k.pass === true ? 'is-ok' : k.pass === 'pending' ? 'is-wip' : 'is-fail', k.pass === true ? 'ผ่านเกณฑ์' : k.pass === 'pending' ? 'ยังไม่ถึงเป้า' : 'ไม่ผ่านเกณฑ์') + '</td></tr>';
    });
    var mh = months.map(function(m, i){ return { t: TH_MON[m.m] + (i === months.length - 1 ? '*' : ''), num: true }; });
    return frame([['Dashboard', 'dashboard'], [DASH_PAGES.kpi]], 'KPI — ' + d.label, { back: ['dashboard', 'กลับ Dashboard'], right: kpiBtn() }) + head +
      '<div class="rr-panel-gap">' + panel({ title: 'ผลตัวชี้วัดย้อนหลัง 6 เดือน', sub: '* = เดือนปัจจุบันนับถึงวันนี้ · หน่วยตามเป้าหมายของแต่ละตัว',
        body: table(['ตัวชี้วัด', 'ขอบเขต', { t: 'เป้าหมาย', num: true }].concat(mh).concat(['ผลล่าสุด']), rows, 'mg-kpi-table') }) + '</div>';
  }

  // ---------------------------------------------------------------- #tasks
  var TASK_ST = { todo: ['is-wip', 'รอดำเนินการ'], late: ['is-fail', 'เกินกำหนด'], done: ['is-ok', 'เสร็จแล้ว'] };
  function renderTasks(){
    var d = D(), f = state.f.tasks || (state.f.tasks = { k: 'all', o: 'all', st: 'open' });
    var kinds = []; d.tasks.forEach(function(t){ if (kinds.indexOf(t.kind) < 0) kinds.push(t.kind); });
    var T = d.tasks.filter(function(t){
      return (f.k === 'all' || t.kind === f.k) && (f.o === 'all' || t.owner.id === f.o) && (f.st === 'all' || (f.st === 'open' ? t.state !== 'done' : t.state === f.st));
    });
    var today = d.tasks.filter(function(t){ return t.state !== 'done' && t.due.getTime() === TODAY.getTime(); });
    var week = d.tasks.filter(function(t){ return t.state !== 'done' && t.due >= TODAY && t.due <= addDays(TODAY, 7); });
    var late = d.tasks.filter(function(t){ return t.state === 'late'; });
    var done = d.tasks.filter(function(t){ return t.state === 'done'; });
    var head = tiles([
      tile('งานวันนี้', fmt(today.length), dmy(TODAY)),
      tile('งาน 7 วันข้างหน้า', fmt(week.length), 'ถึง ' + dmy(addDays(TODAY, 7))),
      tile('งานเกินกำหนด', fmt(late.length), 'ต้องเร่งดำเนินการ', 'is-fail'),
      tile('เสร็จแล้ว (สัปดาห์นี้)', fmt(done.length), 'บันทึกจากหน้ากรอกข้อมูล', 'is-pass')
    ]);
    var rows = T.map(function(t){
      var dd = Math.round((t.due - TODAY) / 864e5);
      return '<tr><td>' + dmy(t.due) + '<span class="mg-sub">' + (dd === 0 ? 'วันนี้' : dd > 0 ? 'อีก ' + dd + ' วัน' : (t.state === 'done' ? '' : 'เกิน ' + (-dd) + ' วัน')) + '</span></td>' +
        '<td><b>' + esc(t.kind) + '</b></td><td' + (/^[A-Z]{2}/.test(t.ref) ? ' class="mg-mono"' : '') + '>' + esc(t.ref) + '</td><td>' + (t.stage ? stageBadge(t.stage) : '<span class="rr-lp-dash">—</span>') + '</td>' +
        '<td class="num">' + (t.qty ? fmt(t.qty) : '—') + '</td><td><a class="mg-person" href="#staff-' + t.owner.id + '"><span class="mg-avatar is-sm">' + esc(t.owner.ini) + '</span>' + esc(t.owner.name) + '</a></td>' +
        '<td>' + pill(TASK_ST[t.state][0], TASK_ST[t.state][1]) + '</td></tr>';
    });
    return frame([[MENU_PAGES.tasks]], 'งานทั้งหมด') + head +
      '<div class="rr-panel-gap">' + panel({ title: 'รายการงาน', sub: 'งานเปลี่ยน' + (d.key === 'rnd' ? 'ขวด' : 'ภาชนะ') + 'มาจากกำหนดของแต่ละ' + d.lotWord + ' · งานประจำมาจากแผนงาน',
        body: '<div class="mg-filters">' + select('mg-tf-k', 'ประเภทงาน', [['all', 'ทั้งหมด']].concat(kinds.map(function(k){ return [k, k]; })), f.k) +
          select('mg-tf-o', 'ผู้รับผิดชอบ', [['all', 'ทั้งหมด']].concat(d.staff.map(function(p){ return [p.id, p.name]; })), f.o) +
          select('mg-tf-st', 'สถานะ', [['open', 'ยังไม่เสร็จ'], ['late', 'เกินกำหนด'], ['todo', 'รอดำเนินการ'], ['done', 'เสร็จแล้ว'], ['all', 'ทั้งหมด']], f.st) + '</div>' +
          (function(pr){ return table(['กำหนด', 'งาน', 'รายละเอียด / ' + d.lotWord, 'ขั้น', { t: 'จำนวน', num: true }, 'ผู้รับผิดชอบ', 'สถานะ'], pr.rows) + pr.pager; })(paged('tasks', rows)) }) + '</div>';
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
      var cls = k.pass === true ? 'is-pass' : k.pass === 'pending' ? 'is-pending' : 'is-fail';
      return '<tr><th scope="row">' + esc(k.name) + '</th><td class="rr-kpi-scope"><b>' + esc(k.scope) + '</b></td><td class="rr-kpi-target"><b>' + esc(k.target) + '</b></td>' +
        '<td class="rr-kpi-target"><b class="mg-kpi-actual ' + cls + '">' + esc(k.actual) + '</b><span>' + (k.pass === true ? 'ผ่านเกณฑ์' : k.pass === 'pending' ? 'ยังไม่ถึงเป้า' : 'ไม่ผ่านเกณฑ์') + '</span></td></tr>';
    }).join('');
    document.getElementById('mg-kpi-modal-count').textContent = 'ทั้งหมด ' + d.kpis.length + ' ตัวชี้วัด';
  }

  // ---------------------------------------------------------------- route / render
  var RENDER = { dashboard: renderDashboard, lots: renderLots, survival: renderSurvival, delivery: renderDelivery, schedule: renderSchedule, kpi: renderKpi,
    tasks: renderTasks, staff: renderStaff, chemicals: renderChemicals };
  function render(){
    root.innerHTML = RENDER[state.page]();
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
