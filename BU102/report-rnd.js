/* BU102 Report ▸ Operation ▸ R&D (redesign 2026-10-06) — overview cards, by-stage / by-variety lot
   lists, the "ดูข้อมูล …" detail pages (Contamination, ส่งมอบ — same tab, routed by location.hash) and
   the shared helpers lot-detail.html (the new-tab lot page) reuses.

   Data: window.BU102_LOTS / BU102_LOTS_META (lot-actuals.js, generated from the lab Excel) and the
   step plan (process-plan.js). Step names follow the live Main Process chart (window.pslMainStages,
   cached in localStorage so lot-detail.html can use the same names). Anything the data does not
   hold is shown as "ไม่มีข้อมูล", never a made-up number. Targets = the "KPI & เป้าหมาย" modal. */
(function(){
  var LOTS = window.BU102_LOTS || [];
  var META = window.BU102_LOTS_META || {};
  var PLAN = (window.PSL_PROCESS_PLAN && window.PSL_PROCESS_PLAN.main && window.PSL_PROCESS_PLAN.main.steps) || {};
  var T = {contamination: 5, multiplication: 2, trueToType: 99, deliveryPerMonth: 264};
  // R&D lane of the Process chart: 1–9 → hand over to Production (90%) → step 10 คัดแม่พันธุ์ (loops back to 6).
  // Rooting (10B) and everything outside the LAB is Production's lane now (user 2026-10-07).
  // '10A' stays the data key (lot-actuals / rnd_* tables); the page shows it as step 10 like the chart.
  var STEP_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10A'];
  var FALLBACK_NAMES = {'1': 'ตัดชิ้นส่วนไผ่ใส่ขวด', '2': 'เปลี่ยนอาหาร ครั้งที่ 1', '3': 'เปลี่ยนอาหาร ครั้งที่ 2',
    '4': 'เปลี่ยนอาหาร ครั้งที่ 3', '5': 'Sub-culture #1', '6': 'Sub-culture #2', '7': 'Sub-culture #3',
    '8': 'Sub-culture #4', '9': 'Sub-culture #5', '10A': 'คัดแม่พันธุ์'};
  function stepLabel(k){ return k === '10A' ? '10' : k; }
  var CACHE_KEY = 'psl-bu102-rnd-stage-names';
  var TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var TYPE_LABEL = {Brance: 'กิ่งพันธุ์ (Brance)', Seed: 'เมล็ด (Seed)'};

  /* ---------- helpers (shared with lot-detail.html) ---------- */
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
    return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function n(x){ return Number(x).toLocaleString('en-US'); }
  function dmy(iso){ return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—'; }
  function todayIso(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function daysBetween(a, b){ return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  function pct1(x){ return (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function times(x){ return (Math.round(x * 100) / 100).toFixed(2) + '×'; }
  function mean(a){ return a.reduce(function(s, x){ return s + x; }, 0) / a.length; }
  function hasTh(l){ return l.th && l.th !== '-'; }
  function varietyKey(l){ return l.v + '|' + (l.th || ''); }
  function varietyName(l){ return hasTh(l) ? l.th : l.v; }
  function varietyCell(l){
    return hasTh(l) ? '<b>' + esc(l.th) + '</b><span class="rr-sci">' + esc(l.v) + '</span>' : '<b>' + esc(l.v) + '</b>';
  }
  function typeLabel(t){ return TYPE_LABEL[t] || t || '—'; }
  function lotLost(l){ return l.ic + l.tc + l.d; }
  function lotHandled(l){ return l.s + l.h; }

  function stageNames(){
    var names = {};
    var live = window.pslMainStages ? window.pslMainStages() : null;
    if (live) {
      // Main has an R&D and a Production box for some steps ("Production: Sub-culture #4") —
      // drop the lane prefix and keep the first name found per step
      live.forEach(function(s){
        var name = String(s.title).replace(/^ขั้นที่\s*\S+\s*—\s*/, '').replace(/^(Production|R&D)\s*:\s*/i, '');
        if (!names[s.step]) names[s.step] = name;
      });
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(names)); } catch (e) {}
    } else {
      try { names = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { names = {}; }
    }
    return names;
  }
  function stages(){
    var names = stageNames();
    return STEP_KEYS.map(function(k){
      var days = PLAN[k] && PLAN[k].days ? PLAN[k].days : null;
      return {key: k, name: names[k] || FALLBACK_NAMES[k], plan: k === '10A' ? null : days,
        planNote: k === '10A' ? 'วนกลับขั้นที่ 6' : ''};
    });
  }
  function planText(st){
    if (st.plan == null) return st.key === '10A' ? 'ไม่มีกำหนดเปลี่ยนขั้น · ' + st.planNote : 'ไม่มีระยะเวลาตามแผน';
    return 'ระยะเวลาตามแผน ' + st.plan + ' วัน';
  }
  // where R&D bottles are right now (one row per lot per stage), from lot-actuals.js's pos
  function positions(lots){
    var out = [];
    lots.forEach(function(l){
      (l.pos || []).forEach(function(p){
        if (p[1] !== 'rd' || STEP_KEYS.indexOf(p[0]) === -1) return;
        out.push({lot: l, key: p[0], bottles: p[2], since: p[3], medium: p[4] || l.md, delivered: p[5]});
      });
    });
    return out;
  }
  // days in stage + time left to the planned stage change (left null = no plan for this step)
  function timing(pos, st, today){
    if (!pos.since) return {inStage: null, left: null, future: false};
    var inStage = daysBetween(pos.since, today);
    if (inStage < 0) return {inStage: null, left: null, future: true};
    return {inStage: inStage, left: st.plan == null ? null : st.plan - inStage, future: false};
  }
  function dueHtml(pos, t){
    if (pos.delivered && pos.delivered >= pos.bottles) return '<span class="rr-due is-none">ส่งมอบแล้วทั้งหมด</span>';
    if (t.future) return '<span class="rr-due is-late">วันที่บันทึกเกินวันนี้</span>';
    if (t.inStage == null) return '<span class="rr-due is-none">ไม่มีข้อมูล</span>';
    if (t.left == null) return '<span class="rr-due is-none">ไม่มีกำหนด</span>';
    if (t.left < 0) return '<span class="rr-due is-late">เลยกำหนด ' + n(-t.left) + ' วัน</span>';
    return '<span class="rr-due' + (t.left <= 7 ? ' is-soon' : '') + '">' + n(t.left) + ' วัน</span>';
  }
  function inStageHtml(pos, t){
    if (t.future) return 'ไม่มีข้อมูล<span class="rr-sci is-plain">บันทึกวันที่ ' + dmy(pos.since) + '</span>';
    if (t.inStage == null) return '<span class="rr-due is-none">ไม่มีข้อมูล</span>';
    return n(t.inStage) + ' วัน<span class="rr-sci is-plain">ตั้งแต่ ' + dmy(pos.since) + '</span>';
  }
  var NEWTAB_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 9.5 11 5M7.5 5H11v3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // mode 'stage' → 2nd column = สายพันธุ์; mode 'variety' → 2nd column = ขั้นตอนที่อยู่
  function lotTableHTML(rows, mode, newTabHref, stList, today){
    var byKey = {}; stList.forEach(function(s){ byKey[s.key] = s; });
    var items = rows.map(function(p){ var st = byKey[p.key]; return {p: p, st: st, t: timing(p, st, today)}; })
      .sort(function(a, b){
        var la = a.t.left == null ? Infinity : a.t.left, lb = b.t.left == null ? Infinity : b.t.left;
        return la - lb;
      });
    var head = '<thead><tr><th>Lot</th><th>' + (mode === 'stage' ? 'สายพันธุ์' : 'ขั้นตอนที่อยู่') + '</th><th>ประเภทเนื้อเยื่อ</th><th>สูตรอาหารที่ใช้</th>' +
      '<th class="num">เริ่มต้น (ขวด)</th><th class="num">คงเหลือ (ขวด)</th><th>จำนวนวันในขั้นนี้</th><th>กำหนดเปลี่ยนขั้น</th>' +
      '<th class="rr-newtab-th">' + (newTabHref ? '<a class="rr-newtab" href="' + esc(newTabHref) + '" target="_blank" rel="noopener" title="เปิดรายละเอียดในแท็บใหม่" aria-label="เปิดรายละเอียดในแท็บใหม่">' + NEWTAB_ICON + '</a>' : '') +
      '</th></tr></thead>';
    var body = items.map(function(it){
      var p = it.p;
      var second = mode === 'stage' ? varietyCell(p.lot)
        : '<b>' + esc(it.st.name) + '</b><span class="rr-sci is-plain">ขั้นตอนที่ ' + esc(stepLabel(p.key)) + '</span>';
      return '<tr><td class="mono rr-lot-id">' + esc(p.lot.id) + '</td><td class="rr-stack">' + second + '</td>' +
        '<td>' + typeLabel(p.lot.t) + '</td><td class="rr-formula">' + esc(p.medium || '—') + '</td>' +
        '<td class="num"><b>' + n(p.lot.s) + '</b></td><td class="num"><b>' + n(p.bottles) + '</b></td>' +
        '<td class="rr-stack">' + inStageHtml(p, it.t) + '</td><td>' + dueHtml(p, it.t) + '</td><td></td></tr>';
    }).join('');
    return '<div class="rr-lot-table-wrap"><table class="rr-lot-table">' + head + '<tbody>' + body + '</tbody></table></div>';
  }
  function varieties(lots){
    var seen = {}, out = [];
    lots.forEach(function(l){ var k = varietyKey(l); if (!seen[k]) { seen[k] = 1; out.push({key: k, sci: l.v, th: hasTh(l) ? l.th : '', lot: l}); } });
    return out.sort(function(a, b){ return a.sci.localeCompare(b.sci); });
  }
  // every R&D delivery to Production (Rooting sheet "จำนวนส่งมอบ"), dated; future-dated rows dropped
  function deliveries(lots, today){
    var out = [];
    lots.forEach(function(l){ (l.dv || []).forEach(function(d){ if (d[0] <= today) out.push({lot: l, date: d[0], bottles: d[1]}); }); });
    return out;
  }

  window.PSL_RND = {esc: esc, n: n, dmy: dmy, todayIso: todayIso, daysBetween: daysBetween, typeLabel: typeLabel,
    varietyKey: varietyKey, varietyName: varietyName, varietyCell: varietyCell, stages: stages, stepLabel: stepLabel, planText: planText,
    positions: positions, timing: timing, dueHtml: dueHtml, inStageHtml: inStageHtml, varieties: varieties, LOTS: LOTS, META: META, TH_MONTH: TH_MONTH};

  /* ---------- the Report page itself ---------- */
  var tab = document.getElementById('repsubtab-rnd');
  var home = document.getElementById('rr-rnd-home');
  var host = document.getElementById('rr-rnd-detail');
  if (!tab || !home || !host) return;

  var state = {variety: 'all', openStage: {}, openVariety: {}};
  function lotsFor(v){ return LOTS.filter(function(l){ return v === 'all' || varietyKey(l) === v; }); }

  /* KPI cards */
  function badge(kind, text){ return '<span class="kpi-dash-badge is-' + kind + '">' + text + '</span>'; }
  function verdictBadge(v){
    return v === 'ok' ? badge('ok', 'ผ่านเกณฑ์') : v === 'off' ? badge('off', 'ไม่ผ่านเกณฑ์')
      : v === 'pending' ? badge('pending', 'ยังไม่ถึงเป้า') : badge('check', 'ไม่มีข้อมูล');
  }
  function card(o){
    var cls = {ok: 'is-ok', off: 'is-off', none: 'is-check', pending: 'is-pending'}[o.verdict];
    return '<article class="kpi-dash-card rr-card">' +
      '<div class="kpi-dash-card-head"><div><h3 class="kpi-dash-card-title">' + o.title + '</h3>' +
        '<p class="kpi-dash-card-step">' + o.step + '</p></div>' + verdictBadge(o.verdict) + '</div>' +
      '<div class="kpi-dash-values">' +
        '<div class="kpi-dash-value-block"><span class="kpi-dash-value-label">เป้าหมาย</span><span class="kpi-dash-value">' + o.target + '</span></div>' +
        '<div class="kpi-dash-value-block kpi-dash-value-block-back"><span class="kpi-dash-value-label">ผลจริง</span>' +
          '<span class="kpi-dash-value ' + cls + '">' + (o.verdict === 'none' ? 'ไม่มีข้อมูล' : o.actual) + '</span></div>' +
      '</div>' +
      (o.notes || []).map(function(t){ return '<p class="kpi-dash-note">' + t + '</p>'; }).join('') +
      '<div><button type="button" class="rr-link-chip"' + (o.route ? ' data-route="' + o.route + '"' : ' data-detail="' + esc(o.link) + '"') + '>' + esc(o.link) + '</button></div>' +
    '</article>';
  }
  function contamStats(lots){
    var ls = lots.filter(function(l){ return lotHandled(l) > 0; }), lost = 0, handled = 0;
    ls.forEach(function(l){ lost += lotLost(l); handled += lotHandled(l); });
    return {lots: ls, lost: lost, handled: handled, pooled: handled ? lost / handled : null,
      perLot: ls.length ? mean(ls.map(function(l){ return lotLost(l) / lotHandled(l); })) : null};
  }
  function deliveryMonths(lots, today){
    var cur = today.slice(0, 7), months = {}, total = 0;
    deliveries(lots, today).forEach(function(d){ months[d.date.slice(0, 7)] = (months[d.date.slice(0, 7)] || 0) + d.bottles; total += d.bottles; });
    var first = Object.keys(months).sort()[0] || cur;
    var a = first.split('-').map(Number), b = cur.split('-').map(Number);
    return {cur: cur, curBottles: months[cur] || 0, total: total, first: first, span: (b[0] - a[0]) * 12 + (b[1] - a[1]) + 1};
  }
  function monthLabel(ym){ return TH_MONTH[Number(ym.slice(5, 7)) - 1]; }

  function renderCards(){
    var lots = lotsFor(state.variety), today = todayIso(), html = '';
    var c = contamStats(lots);
    if (c.pooled != null){
      var notes = ['เสีย ' + n(c.lost) + ' จาก ' + n(c.handled) + ' ขวดที่ผ่านมือ'];
      if (c.lots.length > 1) notes.push('เฉลี่ยราย Lot ' + pct1(c.perLot) + ' (' + n(c.lots.length) + ' Lot)');
      html += card({title: 'Contamination', step: 'ตั้งแต่ขั้นที่ 1-9 (เพาะพันธุ์ในห้อง LAB)', target: '≤ ' + T.contamination + '%',
        actual: pct1(c.pooled), verdict: c.pooled * 100 <= T.contamination ? 'ok' : 'off', notes: notes,
        link: 'ดูข้อมูล Contamination', route: '#rnd/contamination'});
    } else {
      html += card({title: 'Contamination', step: 'ตั้งแต่ขั้นที่ 1-9 (เพาะพันธุ์ในห้อง LAB)', target: '≤ ' + T.contamination + '%',
        verdict: 'none', link: 'ดูข้อมูล Contamination', route: '#rnd/contamination'});
    }
    var withR = lots.filter(function(l){ return l.r && l.r.length; }), rb = 0, ra = 0;
    withR.forEach(function(l){ l.r.forEach(function(r){ rb += r[1]; ra += r[2]; }); });
    if (rb > 0){
      var perLot = mean(withR.map(function(l){ var b = 0, a = 0; l.r.forEach(function(r){ b += r[1]; a += r[2]; }); return a / b; }));
      html += card({title: 'Multiplication Rate', step: 'แต่ละขั้นที่ 5-9 (Sub-Culture)', target: '≥ ' + T.multiplication + ' เท่า',
        actual: times(ra / rb), verdict: ra / rb >= T.multiplication ? 'ok' : 'off',
        notes: [n(rb) + ' → ' + n(ra) + ' ขวด'].concat(withR.length > 1 ? ['เฉลี่ยราย Lot ' + times(perLot) + ' (' + n(withR.length) + ' Lot)'] : []),
        link: 'ดูข้อมูล Multiplication'});
    } else {
      html += card({title: 'Multiplication Rate', step: 'แต่ละขั้นที่ 5-9 (Sub-Culture)', target: '≥ ' + T.multiplication + ' เท่า',
        verdict: 'none', link: 'ดูข้อมูล Multiplication'});
    }
    html += card({title: 'True-to-type', step: 'ขั้นตอนที่ 9 (ก่อนส่งมอบและคัดแม่พันธุ์)', target: '≥ ' + T.trueToType + '%',
      verdict: 'none', link: 'ดูข้อมูลการตรวจ True-to-type'});
    var d = deliveryMonths(lots, today), gap = T.deliveryPerMonth - d.curBottles;
    html += card({title: 'ส่งมอบให้ Production', step: 'หลังขั้นที่ 9 (ส่ง 90% · เก็บไว้ 10%)', target: n(T.deliveryPerMonth) + ' ขวด/เดือน',
      actual: n(d.curBottles) + ' ขวด/' + monthLabel(d.cur), verdict: gap <= 0 ? 'ok' : 'pending',
      notes: [(gap <= 0 ? 'ถึงเป้าเดือนนี้แล้ว' : 'ขาดอีก ' + n(gap) + ' ขวด') + ' · นับถึง ' + dmy(today),
        d.total ? 'สะสม ' + n(d.total) + ' ขวด ใน ' + d.span + ' เดือน (' + monthLabel(d.first) + '–' + monthLabel(d.cur) + ' ' + d.cur.slice(0, 4) + ')' : 'ยังไม่มีการส่งมอบ'],
      link: 'ดูข้อมูลส่งมอบ', route: '#rnd/delivery'});
    document.getElementById('rr-cards').innerHTML = html;
  }

  /* by-stage / by-variety lists */
  var CHEV = '<svg class="rr-chev" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function listRow(o, stList, today){
    var empty = !o.rows.length, open = !empty && o.open;
    var bottles = o.rows.reduce(function(s, p){ return s + p.bottles; }, 0);
    var lotIds = {}; o.rows.forEach(function(p){ lotIds[p.lot.id] = 1; });
    return '<div class="rr-item' + (empty ? ' is-empty' : '') + (open ? ' is-open' : '') + '">' +
      '<button type="button" class="rr-row" data-kind="' + o.kind + '" data-key="' + esc(o.key) + '"' + (empty ? ' disabled' : ' aria-expanded="' + open + '"') + '>' +
        '<span class="rr-col-a">' + o.lead + '</span>' +
        '<span class="rr-col-name"><b>' + esc(o.name) + '</b><span>' + esc(o.sub) + '</span></span>' +
        '<span class="rr-col-num">' + (empty ? '—' : n(Object.keys(lotIds).length)) + '</span>' +
        '<span class="rr-col-num">' + (empty ? '—' : n(bottles)) + '</span>' +
        '<span class="rr-col-chev">' + CHEV + '</span>' +
      '</button>' + (open ? lotTableHTML(o.rows, o.kind, o.href, stList, today) : '') + '</div>';
  }
  function renderLists(){
    var today = todayIso(), stList = stages();
    var rows = positions(lotsFor(state.variety));
    document.getElementById('rr-stage-list').innerHTML = stList.map(function(st){
      return listRow({kind: 'stage', key: st.key, open: state.openStage[st.key],
        lead: '<span class="rr-step-no' + (stepLabel(st.key).length > 2 ? ' is-wide' : '') + '">' + esc(stepLabel(st.key)) + '</span>',
        name: st.name, sub: planText(st), rows: rows.filter(function(p){ return p.key === st.key; }),
        href: 'lot-detail.html?stage=' + encodeURIComponent(st.key) + '&v=' + encodeURIComponent(state.variety)}, stList, today);
    }).join('');
    var allRows = positions(LOTS);
    document.getElementById('rr-variety-list').innerHTML = varieties(LOTS).map(function(V, i){
      if (state.variety !== 'all' && V.key !== state.variety) return '';
      return listRow({kind: 'variety', key: V.key, open: state.openVariety[V.key],
        lead: '<span class="rr-no">' + (i + 1) + '</span>', name: V.sci, sub: V.th || '-',
        rows: allRows.filter(function(p){ return varietyKey(p.lot) === V.key; }),
        href: 'lot-detail.html?variety=' + encodeURIComponent(V.key)}, stList, today);
    }).join('');
  }

  function renderHome(){
    renderCards(); renderLists();
    var up = document.getElementById('rr-updated');
    if (up && META.latestRecord) { up.hidden = false; up.lastElementChild.textContent = 'อัพเดตล่าสุด ' + dmy(META.latestRecord); }
  }

  /* ---------- detail pages (same tab) ---------- */
  var BACK = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13 8H3m4-4L3 8l4 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var EMPTY_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9 4.5h6M9 10h6M9 14h6M9 18h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  function pageHead(title, sub){
    return '<div class="rr-detail-head"><div><h2 class="rr-detail-title">' + title + '</h2><p class="rr-detail-sub">' + sub + '</p></div>' +
      '<button type="button" class="btn rr-back-btn" data-back>' + BACK + 'กลับภาพรวม R&amp;D</button></div>';
  }
  function sumHead(title){
    return '<div class="rr-sum-head"><h3 class="rr-sum-title">' + title + '</h3>' +
      (META.latestRecord ? '<span class="org-updated"><i aria-hidden="true"></i><span>อัพเดตล่าสุด ' + dmy(META.latestRecord) + '</span></span>' : '') + '</div>';
  }
  function tile(label, value, sub, o){
    o = o || {};
    return '<div class="stat-tile rr-sum-tile"><div class="rr-sum-tile-head"><span class="rr-sum-label">' + label + '</span>' + (o.badge || '') + '</div>' +
      '<div class="rr-sum-value' + (o.cls ? ' ' + o.cls : '') + '">' + value + '</div><p class="stat-sub">' + sub + '</p></div>';
  }
  function select(id, label, options, value){
    return '<select id="' + id + '" class="dept-focus-select psl-select" aria-label="' + label + '">' + options.map(function(op){
      return '<option value="' + esc(op[0]) + '"' + (String(op[0]) === String(value) ? ' selected' : '') + '>' + label + ': ' + esc(op[1]) + '</option>';
    }).join('') + '</select>';
  }
  function emptyState(title, l1, l2){
    return '<div class="rr-empty"><span class="rr-empty-icon">' + EMPTY_ICON + '</span><b>' + title + '</b><p>' + l1 + '</p>' +
      (l2 ? '<p class="rr-empty-small">' + l2 + '</p>' : '') + '</div>';
  }
  function sortHead(label, key, f, attr, cls){
    var on = f.sort === key, arrow = on ? (f.dir === 'desc' ? '↓' : '↑') : '↕';
    return '<th' + (cls === '' ? '' : ' class="' + (cls || 'num') + '"') + ' aria-sort="' + (on ? (f.dir === 'desc' ? 'descending' : 'ascending') : 'none') + '"><button type="button" class="rr-sort' + (on ? ' is-on' : '') + '" ' + (attr || 'data-sort') + '="' + key + '">' + label + ' <span aria-hidden="true">' + arrow + '</span></button></th>';
  }
  function lotFilter(lots, f){
    var byV = lots.filter(function(l){ return f.v === 'all' || varietyKey(l) === f.v; });
    var types = ['Brance', 'Seed'].filter(function(t){ return byV.some(function(l){ return l.t === t; }); });
    if (types.indexOf(f.t) === -1) f.t = 'all';
    var byT = byV.filter(function(l){ return f.t === 'all' || l.t === f.t; });
    if (!byT.some(function(l){ return l.id === f.l; })) f.l = 'all';
    return {
      v: [['all', 'ทั้งหมด']].concat(varieties(lots).map(function(V){ return [V.key, V.th || V.sci]; })),
      t: [['all', 'ทั้งหมด']].concat(types.map(function(t){ return [t, typeLabel(t)]; })),
      l: [['all', 'ทั้งหมด']].concat(byT.map(function(l){ return [l.id, l.id]; })),
      rows: byT.filter(function(l){ return f.l === 'all' || l.id === f.l; })
    };
  }

  // Contamination — only step 1 has a per-step figure in the data (contaminated ÷ started at
  // initial culture); steps 2–9 have no per-step record, so they show "—" / an empty slot.
  // Per-step numbers are shown, not judged (user 2026-10-06): ≤5% applies to the whole 1–9 span.
  var cf = {v: 'all', t: 'all', l: 'all', s: 'all', sort: 'rate', dir: 'desc', all: false};
  function stepTotals(){
    var out = {};
    ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function(k){ out[k] = null; });
    var s = 0, ic = 0;
    LOTS.forEach(function(l){ s += l.s; ic += l.ic; });
    if (s) out['1'] = {h: s, l: ic};
    return out;
  }
  function contamChart(steps){
    var keys = Object.keys(steps);
    var rates = keys.map(function(k){ return steps[k] ? steps[k].l / steps[k].h * 100 : null; });
    var max = Math.max.apply(null, rates.filter(function(r){ return r != null; }).concat([T.contamination]));
    var top = Math.max(10, Math.ceil(max / 5) * 5);
    var W = 640, H = 460, pl = 40, pr = 8, pt = 26, pb = 34, cw = W - pl - pr, ch = H - pt - pb;
    var slot = cw / keys.length, bw = Math.min(50, slot * 0.72);
    var y = function(v){ return pt + ch - v / top * ch; };
    var svg = '<svg class="rr-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="อัตราการปนเปื้อนตามขั้นตอนที่ 1 ถึง 9">';
    for (var g = 0; g <= top; g += 5) {
      svg += '<line class="chart-grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(g) + '" y2="' + y(g) + '"/>' +
        '<text class="chart-tick" x="' + (pl - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end">' + g + '%</text>';
    }
    keys.forEach(function(k, i){
      var cx = pl + slot * i + slot / 2, r = rates[i];
      svg += '<text class="chart-xlabel" x="' + cx + '" y="' + (H - 12) + '" text-anchor="middle">' + k + '</text>';
      if (r == null) {
        svg += '<rect class="rr-bar-empty" x="' + (cx - bw / 2) + '" y="' + (y(0) - 6) + '" width="' + bw + '" height="6" rx="2"><title>ขั้นที่ ' + k + ': ไม่มีข้อมูล</title></rect>' +
          '<text class="rr-bar-none" x="' + cx + '" y="' + (y(0) - 12) + '" text-anchor="middle">—</text>';
        return;
      }
      var bh = Math.max(2, y(0) - y(r));
      svg += '<rect class="rr-bar" x="' + (cx - bw / 2) + '" y="' + (y(0) - bh) + '" width="' + bw + '" height="' + bh + '" rx="3"><title>ขั้นที่ ' + k + ': ' +
        pct1(r / 100) + ' (เสีย ' + n(steps[k].l) + ' จาก ' + n(steps[k].h) + ' ขวด)</title></rect>' +
        '<text class="rr-bar-val" x="' + cx + '" y="' + (y(0) - bh - 7) + '" text-anchor="middle">' + pct1(r / 100) + '</text>';
    });
    return svg + '</svg>';
  }
  // ขั้นตอนที่ Lot อยู่ตอนนี้ (จาก pos ของ lot-actuals.js): ขั้นที่ขวดอยู่ในห้อง LAB (R&D) ทุกขั้นที่มีขวด; ไม่มี → บอกว่าส่งต่อ Production / ตายหมด / ไม่ทราบ
  // คีย์ขั้นตอนปัจจุบันของ Lot ใช้กรองตาราง (ขั้นใน LAB หลายขั้นได้ / prod / dead / unknown / none)
  function curKeys(l){
    var rd = (l.pos || []).filter(function(p){ return p[1] === 'rd' && STEP_KEYS.indexOf(p[0]) !== -1 && !(p[5] && p[5] >= p[2]); });
    if (rd.length) return rd.map(function(p){ return p[0]; });
    if ((l.pos || []).length) return ['prod'];
    if (l.x === 'dead') return ['dead'];
    if (l.x === 'unknown') return ['unknown'];
    return ['none'];
  }
  var CUR_EXTRA = [['prod', 'ส่งต่อ Production แล้ว'], ['dead', 'ตายหมดแล้ว'], ['unknown', 'ไม่ทราบขั้นตอน'], ['none', 'ไม่มีข้อมูล']];
  function curStepHtml(l, byKey){
    var rd = (l.pos || []).filter(function(p){ return p[1] === 'rd' && STEP_KEYS.indexOf(p[0]) !== -1 && !(p[5] && p[5] >= p[2]); });
    if (rd.length) return rd.sort(function(a, b){ return STEP_KEYS.indexOf(a[0]) - STEP_KEYS.indexOf(b[0]); }).map(function(p){
      var st = byKey[p[0]];
      return '<b>ขั้นที่ ' + esc(stepLabel(p[0])) + '</b>' + (st ? '<span class="rr-sci is-plain">' + esc(st.name) + '</span>' : '');
    }).join('');
    if ((l.pos || []).length) return '<span class="rr-due is-none">ส่งต่อ Production แล้ว</span>';
    if (l.x === 'dead') return '<span class="rr-due is-none">ตายหมดแล้ว</span>';
    if (l.x === 'unknown') return '<span class="rr-due is-none">ไม่ทราบขั้นตอน</span>';
    return '<span class="rr-due is-none">ไม่มีข้อมูล</span>';
  }
  function contamLotPanel(){
    var byKey = {}; stages().forEach(function(s){ byKey[s.key] = s; });
    var o = lotFilter(LOTS, cf);
    var base = o.rows.filter(function(l){ return lotHandled(l) > 0; });
    var present = {}; base.forEach(function(l){ curKeys(l).forEach(function(k){ present[k] = 1; }); });
    var sOpts = [['all', 'ทั้งหมด']].concat(STEP_KEYS.filter(function(k){ return present[k]; }).map(function(k){
      return [k, 'ขั้นที่ ' + stepLabel(k) + (byKey[k] ? ' · ' + byKey[k].name : '')];
    })).concat(CUR_EXTRA.filter(function(x){ return present[x[0]]; }));
    if (!sOpts.some(function(x){ return x[0] === cf.s; })) cf.s = 'all';
    var rows = base.filter(function(l){ return cf.s === 'all' || curKeys(l).indexOf(cf.s) !== -1; }).map(function(l){ return {l: l, rate: lotLost(l) / lotHandled(l) * 100}; });
    rows.sort(function(a, b){ var d = cf.sort === 'lost' ? lotLost(a.l) - lotLost(b.l) : a.rate - b.rate; return cf.dir === 'desc' ? -d : d; });
    var shown = cf.all ? rows : rows.slice(0, 15);
    var body = shown.length ? '<table class="rr-data-table"><thead><tr><th>สายพันธุ์</th><th>ประเภทเนื้อเยื่อ</th><th>Lot</th><th>ขั้นตอนปัจจุบัน</th>' +
        sortHead('อัตราปนเปื้อน', 'rate', cf) + sortHead('ขวดเสีย (ขวด)', 'lost', cf) + '<th>สถานะเทียบเป้าหมาย</th></tr></thead><tbody>' +
        shown.map(function(r){
          var ok = r.rate <= T.contamination;
          return '<tr><td>' + esc(varietyName(r.l)) + '</td><td>' + typeLabel(r.l.t) + '</td><td class="mono rr-lot-id">' + esc(r.l.id) + '</td>' +
            '<td class="rr-stack">' + curStepHtml(r.l, byKey) + '</td>' +
            '<td class="num rr-rate ' + (ok ? 'is-pass' : 'is-fail') + '">' + pct1(r.rate / 100) + '</td>' +
            '<td class="num">' + n(lotLost(r.l)) + ' <span class="rr-of">/ ' + n(lotHandled(r.l)) + '</span></td>' +
            '<td>' + (ok ? badge('ok', 'ผ่านเกณฑ์') : badge('off', 'ไม่ผ่านเกณฑ์')) + '</td></tr>';
        }).join('') + '</tbody></table>' +
        (rows.length > shown.length ? '<button type="button" class="rr-more" data-more>แสดงทั้งหมด ' + n(rows.length) + ' Lot</button>' : '')
      : emptyState('ไม่มีข้อมูล Contamination รายสายพันธุ์และ Lot', 'ไม่มี Lot ที่ตรงกับตัวกรองนี้', 'ลองเปลี่ยนตัวกรองด้านบน');
    return '<section class="rr-panel rr-panel-gap" id="rr-contam-lots"><div class="rr-panel-head"><h3 class="rr-panel-title">ข้อมูล Contamination แยกตามสายพันธุ์</h3>' +
        '<span class="rr-panel-chip">' + (rows.length ? n(rows.length) + ' Lot' : 'ไม่มีรายการ') + '</span></div>' +
      '<div class="rr-panel-filters">' + select('rr-cf-v', 'เลือกสายพันธุ์', o.v, cf.v) + select('rr-cf-t', 'เลือกประเภทเนื้อเยื่อ', o.t, cf.t) + select('rr-cf-l', 'เลือก Lot', o.l, cf.l) + select('rr-cf-s', 'เลือกขั้นตอน', sOpts, cf.s) + '</div>' +
      '<div class="rr-panel-body">' + body + '</div>' +
      '<div class="rr-panel-foot"><span>' + (rows.length ? 'แสดง ' + n(shown.length) + ' จาก ' + n(rows.length) + ' Lot · ขวดเสีย / ขวดที่ผ่านมือของ Lot นั้น (ขั้นที่ 1–9 รวมกัน)' : 'ไม่มีรายการให้แสดง') + '</span><span>หน่วย: % และขวด</span></div></section>';
  }
  function renderContamination(){
    var c = contamStats(LOTS), ok = c.pooled != null && c.pooled * 100 <= T.contamination;
    var rd = positions(LOTS), remain = rd.reduce(function(s, p){ return s + p.bottles; }, 0);
    var lotIds = {}; rd.forEach(function(p){ lotIds[p.lot.id] = 1; });
    var steps = stepTotals();
    var stepRows = Object.keys(steps).map(function(k){
      var s = steps[k];
      return s ? '<tr><td>' + k + '</td><td class="num rr-rate">' + pct1(s.l / s.h) + '</td><td class="num">' + n(s.l) + '</td><td class="num">' + n(s.h) + '</td></tr>'
        : '<tr class="is-none"><td>' + k + '</td><td class="num">—</td><td class="num">—</td><td class="num">—</td></tr>';
    }).join('');
    host.innerHTML = pageHead('Contamination', 'ตั้งแต่ขั้นที่ 1-9 (เพาะพันธุ์ในห้อง LAB)') + sumHead('สรุป Contamination') +
      '<div class="stat-tiles rr-sum-tiles">' +
        tile('เป้าหมาย', '≤ ' + T.contamination + '%', 'เกณฑ์อัตราการปนเปื้อน') +
        (c.pooled == null ? tile('ผลจริง', 'ไม่มีข้อมูล', 'ยังไม่มีบันทึกขวดที่ผ่านมือ', {badge: badge('check', 'ไม่มีข้อมูล')})
          : tile('ผลจริง', pct1(c.pooled), 'ขั้นที่ 1-9 · เสีย ' + n(c.lost) + ' จาก ' + n(c.handled) + ' ขวดที่ผ่านมือ',
              {cls: ok ? 'is-pass' : 'is-fail', badge: ok ? badge('ok', 'ผ่านเกณฑ์') : badge('off', 'ไม่ผ่านเกณฑ์')})) +
        tile('จำนวนขวดที่เหลือ', n(remain) + ' <small>ขวด</small>', 'ขวดที่ยังอยู่ในขั้นตอนของ R&amp;D ตอนนี้ (' + n(Object.keys(lotIds).length) + ' Lot)', {cls: 'is-plain'}) +
      '</div>' +
      '<p class="rr-fine">KPI อ้างอิงค่าที่แสดงในภาพรวม R&amp;D (ทุกสายพันธุ์) ไม่ใช่ผลแยกตามสายพันธุ์หรือ Lot</p>' +
      '<div class="rr-two-col">' +
        '<section class="rr-panel"><div class="rr-panel-head"><h3 class="rr-panel-title">อัตราการปนเปื้อนตามขั้นตอน</h3><span class="rr-panel-meta">ขั้นที่ 1–9</span></div>' +
          '<div class="rr-chart-wrap">' + contamChart(steps) + '</div>' +
          '<p class="rr-panel-note">— = ยังไม่มีข้อมูลรายขั้น · มีข้อมูลแยกขั้นเฉพาะขั้นที่ 1 (ขวดปนเปื้อน ÷ ขวดที่เริ่มเพาะ) · ค่ารายขั้นนำมาบวกกันเป็นผลจริงไม่ได้</p></section>' +
        '<section class="rr-panel"><div class="rr-panel-head"><div><h3 class="rr-panel-title">รายละเอียดขั้นตอนที่ 1–9</h3>' +
          '<p class="rr-panel-sub">แสดงตัวเลขรายขั้นเท่านั้น — เป้าหมาย ≤ ' + T.contamination + '% ใช้ตัดสินผลรวมทั้งช่วงขั้นที่ 1–9</p></div><span class="rr-panel-meta">เพาะพันธุ์ในห้อง LAB</span></div>' +
          '<div class="rr-panel-body"><table class="rr-data-table"><thead><tr><th>ขั้นตอน</th><th class="num">อัตราปนเปื้อน</th><th class="num">ขวดเสีย (ขวด)</th><th class="num">ขวดทั้งหมด (ขวด)</th></tr></thead><tbody>' + stepRows + '</tbody></table></div>' +
          '<div class="rr-panel-foot"><span>— หมายถึงยังไม่มีข้อมูลรายขั้น ไม่ใช่จำนวนศูนย์</span><span>แสดงขั้นตอนที่ 1–9</span></div></section>' +
      '</div>' + contamLotPanel();
  }

  // ส่งมอบให้ Production — current month vs the monthly target; table = every dated delivery
  var df = {v: 'all', t: 'all', l: 'all', m: 'all', y: 'all', sort: 'date', dir: 'desc'};
  var CAL_ICON = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/></svg>';
  function datePick(id, label, options, value){
    return '<label class="lab-date-pick">' + select(id, label, options, value) + CAL_ICON + '</label>';
  }
  function deliveryPanel(){
    var today = todayIso(), withD = LOTS.filter(function(l){ return deliveries([l], today).length; });
    var o = lotFilter(withD, df), ids = {};
    o.rows.forEach(function(l){ ids[l.id] = 1; });
    var all = deliveries(withD, today).filter(function(d){ return ids[d.lot.id]; });
    var years = [], seenY = {};
    all.forEach(function(d){ var y = d.date.slice(0, 4); if (!seenY[y]) { seenY[y] = 1; years.push(y); } });
    years.sort().reverse();
    if (df.y !== 'all' && !seenY[df.y]) df.y = 'all';
    var monthOpts = [['all', 'ทั้งหมด']].concat(TH_MONTH.map(function(m, i){ return [String(i + 1), m]; }));
    var yearOpts = [['all', 'ทั้งหมด']].concat(years.map(function(y){ return [y, y]; }));
    var rows = all.filter(function(d){
      return (df.y === 'all' || d.date.slice(0, 4) === df.y) && (df.m === 'all' || Number(d.date.slice(5, 7)) === Number(df.m));
    }).sort(function(a, b){
      var x = df.sort === 'bottles' ? a.bottles - b.bottles : (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
      if (x === 0) x = a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      return df.dir === 'desc' ? -x : x;
    });
    var total = rows.reduce(function(s, d){ return s + d.bottles; }, 0);
    var body = rows.length ? '<table class="rr-data-table"><thead><tr><th>สายพันธุ์</th><th>Lot</th>' + sortHead('วันที่ส่งมอบ', 'date', df, 'data-dsort', '') + sortHead('จำนวนส่งมอบ (ขวด)', 'bottles', df, 'data-dsort') + '<th>สถานะการส่งมอบ</th></tr></thead><tbody>' +
        rows.map(function(d){
          return '<tr><td>' + esc(varietyName(d.lot)) + '</td><td class="mono rr-lot-id">' + esc(d.lot.id) + '</td><td>' + dmy(d.date) + '</td>' +
            '<td class="num"><b>' + n(d.bottles) + '</b></td><td><span class="rr-due is-none">ไม่มีข้อมูล</span></td></tr>';
        }).join('') + '</tbody></table>'
      : emptyState('ยังไม่มีข้อมูลส่งมอบรายสายพันธุ์', 'ไม่มีการส่งมอบที่ตรงกับตัวกรองนี้', 'ลองเปลี่ยนตัวกรองด้านบน');
    return '<section class="rr-panel rr-panel-gap" id="rr-deliv-lots"><div class="rr-panel-head"><div class="lab-head-title"><h3 class="rr-panel-title">รายละเอียดส่งมอบตามสายพันธุ์</h3>' +
        '<span class="rr-panel-chip">' + (rows.length ? n(rows.length) + ' รายการ' : 'ไม่มีรายการ') + '</span></div>' +
        '<div class="lab-date-picks">' + datePick('rr-df-m', 'เดือน', monthOpts, df.m) + datePick('rr-df-y', 'ปี', yearOpts, df.y) + '</div></div>' +
      '<div class="rr-panel-filters">' + select('rr-df-v', 'เลือกสายพันธุ์', o.v, df.v) + select('rr-df-t', 'เลือกประเภทเนื้อเยื่อ', o.t, df.t) +
        select('rr-df-l', 'เลือก Lot', o.l, df.l) + select('rr-df-s', 'สถานะการส่งมอบ', [['all', 'ทั้งหมด']], 'all') + '</div>' +
      '<div class="rr-panel-body">' + body + '</div>' +
      '<div class="rr-panel-foot"><span>' + (rows.length ? n(rows.length) + ' รายการ · รวม ' + n(total) + ' ขวด · ยังไม่มีข้อมูลสถานะการส่งมอบ' : 'ไม่มีรายการให้แสดง') + '</span><span>หน่วย: ขวด</span></div></section>';
  }
  function renderDelivery(){
    var today = todayIso(), d = deliveryMonths(LOTS, today), gap = T.deliveryPerMonth - d.curBottles, met = gap <= 0;
    host.innerHTML = pageHead('ดูข้อมูลส่งมอบ', 'ส่งกลุ่มเยื่อขั้นที่ 9 • รายละเอียดการส่งมอบให้ Production แยกตามสายพันธุ์และ Lot') + sumHead('สรุปการส่งมอบให้ Production') +
      '<div class="stat-tiles rr-sum-tiles">' +
        tile('เป้าหมาย', n(T.deliveryPerMonth) + ' <small>ขวด/เดือน</small>', 'เป้าหมายการส่งมอบรายเดือน', {cls: 'is-plain'}) +
        tile('ผลจริง', n(d.curBottles) + ' <small>ขวด/' + monthLabel(d.cur) + '</small>', (met ? 'ถึงเป้าเดือนนี้แล้ว' : 'ขาดอีก ' + n(gap) + ' ขวด') + ' · นับถึง ' + dmy(today),
          {cls: met ? 'is-pass' : 'is-pending', badge: met ? badge('ok', 'ผ่านเกณฑ์') : badge('pending', 'ยังไม่ถึงเป้า')}) +
        tile('ยอดส่งมอบสะสม', n(d.total) + ' <small>ขวด</small>',
          d.total ? 'สะสม ' + n(d.total) + ' ขวด ใน ' + d.span + ' เดือน (' + monthLabel(d.first) + '–' + monthLabel(d.cur) + ' ' + d.cur.slice(0, 4) + ')' : 'ยังไม่มีการส่งมอบ', {cls: 'is-plain'}) +
      '</div>' +
      '<p class="rr-fine">KPI แสดงข้อมูลรวมจากภาพรวม R&amp;D (ทุกสายพันธุ์) ไม่ใช่ผลแยกตามสายพันธุ์หรือ Lot</p>' + deliveryPanel();
  }

  /* ---------- routing + events ---------- */
  var ROUTES = {'#rnd/contamination': renderContamination, '#rnd/delivery': renderDelivery};
  function route(){
    var fn = ROUTES[location.hash];
    if (fn) {
      cf.v = df.v = state.variety; cf.t = cf.l = cf.s = df.t = df.l = df.m = df.y = 'all'; df.sort = 'date'; df.dir = 'desc'; cf.all = false;
      if (window.showView) window.showView('report');
      var dim = document.getElementById('report-dim-select');
      if (dim && dim.value !== 'deptreport') { dim.value = 'deptreport'; if (window.showReportDim) window.showReportDim('deptreport'); }
      if (window.showReportTab) window.showReportTab('rnd');
      fn(); home.hidden = true; host.hidden = false;
      window.scrollTo(0, 0);
    } else {
      host.hidden = true; host.innerHTML = ''; home.hidden = false;
    }
  }
  window.addEventListener('hashchange', route);

  function setTab(rowSel, value){
    document.querySelectorAll(rowSel + ' .mini-tab').forEach(function(b){
      var on = b.getAttribute('data-tab') === value;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      var panel = document.getElementById(b.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
  }
  document.getElementById('rr-data-tabs').addEventListener('click', function(e){
    var b = e.target.closest('.mini-tab'); if (b) setTab('#rr-data-tabs', b.getAttribute('data-tab'));
  });
  var sel = document.getElementById('rr-variety');
  sel.innerHTML = '<option value="all">เลือกสายพันธุ์: ทั้งหมด</option>' + varieties(LOTS).map(function(V){
    return '<option value="' + esc(V.key) + '">เลือกสายพันธุ์: ' + esc(V.th || V.sci) + '</option>';
  }).join('');
  sel.addEventListener('change', function(){ state.variety = this.value; renderHome(); });

  var toastTimer;
  function toast(msg){
    var t = document.getElementById('rr-toast');
    if (!t) { t = document.createElement('div'); t.id = 'rr-toast'; t.className = 'rr-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.hidden = true; }, 2600);
  }
  tab.addEventListener('click', function(e){
    var row = e.target.closest('.rr-row');
    if (row && !row.disabled) {
      var bag = row.getAttribute('data-kind') === 'stage' ? state.openStage : state.openVariety, k = row.getAttribute('data-key');
      bag[k] = !bag[k]; renderLists(); return;
    }
    var chip = e.target.closest('.rr-link-chip');
    if (chip) {
      if (chip.getAttribute('data-route')) location.hash = chip.getAttribute('data-route');
      else toast('"' + chip.getAttribute('data-detail') + '" — หน้านี้ยังไม่ได้ออกแบบ');
      return;
    }
    if (e.target.closest('[data-back]')) { history.pushState('', '', location.pathname + location.search); route(); return; }
    var ds = e.target.closest('[data-dsort]');
    if (ds) {
      var dk = ds.getAttribute('data-dsort');
      if (df.sort === dk) df.dir = df.dir === 'desc' ? 'asc' : 'desc'; else { df.sort = dk; df.dir = 'desc'; }
      document.getElementById('rr-deliv-lots').outerHTML = deliveryPanel(); return;
    }
    var sb = e.target.closest('[data-sort]');
    if (sb) {
      var key = sb.getAttribute('data-sort');
      if (cf.sort === key) cf.dir = cf.dir === 'desc' ? 'asc' : 'desc'; else { cf.sort = key; cf.dir = 'desc'; }
      document.getElementById('rr-contam-lots').outerHTML = contamLotPanel(); return;
    }
    if (e.target.closest('[data-more]')) { cf.all = true; document.getElementById('rr-contam-lots').outerHTML = contamLotPanel(); }
  });
  tab.addEventListener('change', function(e){
    var id = e.target.id, v = e.target.value;
    if (id.indexOf('rr-cf-') === 0) {
      cf[id.slice(6)] = v; if (id === 'rr-cf-v') cf.t = cf.l = cf.s = 'all'; if (id === 'rr-cf-t') cf.l = 'all';
      cf.all = false; document.getElementById('rr-contam-lots').outerHTML = contamLotPanel();
    } else if (id.indexOf('rr-df-') === 0 && id !== 'rr-df-s') {
      df[id.slice(6)] = v; if (id === 'rr-df-v') df.t = df.l = 'all'; if (id === 'rr-df-t') df.l = 'all';
      document.getElementById('rr-deliv-lots').outerHTML = deliveryPanel();
    }
  });

  // step names follow the live chart — re-render once the process data has loaded / changed
  window.pslRenderRndReport = function(){ if (!home.hidden) renderLists(); else stageNames(); };
  renderHome();
  route();
})();
