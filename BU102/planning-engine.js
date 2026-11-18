/* BU102 Planning — simulation engine (formulas of the Excel sheet 'Tussue Culture' + per-person daily assignment). */
var TC = (function () {
  var STAGES = [
    { k: '1', name: 'ตัดชิ้นส่วนใส่ขวด', zone: 'lab', unit: 'ขวด' },
    { k: '2', name: 'เปลี่ยนอาหาร ครั้งที่ 1', zone: 'lab', unit: 'ขวด' },
    { k: '3', name: 'เปลี่ยนอาหาร ครั้งที่ 2', zone: 'lab', unit: 'ขวด' },
    { k: '4', name: 'เปลี่ยนอาหาร ครั้งที่ 3', zone: 'lab', unit: 'ขวด' },
    { k: '5', name: 'Sub-culture #1', zone: 'lab', unit: 'ขวด' },
    { k: '6', name: 'Sub-culture #2', zone: 'lab', unit: 'ขวด' },
    { k: '7', name: 'Sub-culture #3', zone: 'lab', unit: 'ขวด' },
    { k: '8', name: 'Sub-culture #4', zone: 'lab', unit: 'ขวด' },
    { k: '9', name: 'Sub-culture #5', zone: 'lab', unit: 'ขวด' },
    { k: '10A', name: 'แม่พันธุ์ (กลับไปขั้นที่ 6)', zone: 'lab', unit: 'ขวด' },
    { k: '10B', name: 'เร่งราก', zone: 'lab', unit: 'ขวด' },
    { k: '11', name: 'เตรียม Hardening', zone: 'out', unit: 'ขวด' },
    { k: '12', name: 'ล้างราก', zone: 'out', unit: 'ขวด' },
    { k: '13', name: 'Hardening', zone: 'out', unit: 'ต้น' },
    { k: '14', name: 'ย้ายลงถุง 3 นิ้ว', zone: 'out', unit: 'ถุง' },
    { k: '15', name: 'ย้ายลงถุง 5 นิ้ว', zone: 'out', unit: 'ถุง' },
    { k: '16', name: 'ส่งมอบเกษตรกร', zone: 'out', unit: 'ถุง' }
  ];
  var BYK = {}; STAGES.forEach(function (s, i) { s.i = i; BYK[s.k] = s; });
  var NEXT = { '1': ['2'], '2': ['3'], '3': ['4'], '4': ['5'], '5': ['6'], '6': ['7'], '7': ['8'], '8': ['9'], '9': ['10A', '10B'], '10A': [], '10B': ['11'], '11': ['12'], '12': ['13'], '13': ['14'], '14': ['15'], '15': ['16'], '16': [] };
  var PREV = {}; Object.keys(NEXT).forEach(function (k) { NEXT[k].forEach(function (t) { PREV[t] = k; }); });
  var MULT = { '6': 1, '7': 1, '8': 1, '9': 1 };            // stages whose output is multiplied
  var ROUNDUP = { '2': 1, '3': 1, '4': 1, '5': 1, '6': 1, '7': 1, '8': 1, '9': 1, '10A': 1, '10B': 1, '13': 1 };

  function defaults() {
    var M = {};
    function m(k, min, max, prod, staff, surv, mult) { M[k] = { min: min, max: max, prod: prod, staff: staff, surv: surv, mult: mult || 1 }; }
    m('1', 30, 45, 150, 4, 0.995);
    ['2', '3', '4', '5'].forEach(function (k) { m(k, 30, 30, 150, 4, 0.995); });
    ['6', '7', '8', '9'].forEach(function (k) { m(k, 14, 21, 150, 4, 0.995, 2); });
    M['9'].rooting = 0.5;
    m('10A', 14, 21, 150, 4, 0.995);
    m('10B', 45, 45, 150, 4, 0.85);
    m('11', 1, 3, 9000, 1, 0.85);
    m('12', 1, 1, 5000, 2, 0.85);
    m('13', 30, 45, 10000, 5, 0.85); M['13'].groups = 4; M['13'].shoots = 20; M['13'].spp = 3;
    M['14'] = { days: 120, prod: 800, staff: 10, surv: 0.9 };
    M['15'] = { days: 90, prod: 800, staff: 10, surv: 0.9 };
    M['16'] = { prod: 800, staff: 10 };
    return {
      M: M,
      g: { work: 'all', lateSurv: 0.6 },
      staff: defaultStaff(),
      batches: [{ id: 'xx1', sp: 'Yingjiangensis', from: '1', bottles: 2000, start: '2027-01-01', show: true }]
    };
  }

  function defaultStaff() {
    var lab = ['ก้อย', 'จอย', 'ดาว', 'ปุ้ย'], out = ['เก่ง', 'ชัย', 'ต้อม', 'นิด', 'ป้อม', 'มด', 'ยุ้ย', 'หนึ่ง', 'อ้อ', 'เอก'];
    var L = STAGES.filter(function (s) { return s.zone === 'lab'; }).map(function (s) { return s.k; }),
      O = STAGES.filter(function (s) { return s.zone === 'out'; }).map(function (s) { return s.k; });
    var n = 0;
    return lab.map(function (x) { return { id: 'p' + (++n), name: x, team: 'lab', stages: L.slice(), pct: 100, speed: {}, leave: [] }; })
      .concat(out.map(function (x) { return { id: 'p' + (++n), name: x, team: 'out', stages: O.slice(), pct: 100, speed: {}, leave: [] }; }));
  }
  function toDay(s) { var p = String(s).split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); }
  function fromDay(d) { var t = new Date(d * 864e5); return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0'); }
  function dow(d) { return new Date(d * 864e5).getUTCDay(); }
  function isWork(g, d) { var w = dow(d); return g.work === 'satsun' ? (w !== 0 && w !== 6) : g.work === 'sun' ? w !== 0 : true; }

  // factor from stage s output into its next stage
  function outFactor(M, s) {
    var f = M[s].surv == null ? 1 : M[s].surv;
    if (MULT[s]) f *= M[s].mult;
    if (s === '12') f *= M['13'].groups * M['13'].shoots / M['13'].spp;
    return f;
  }

  // last Sub-culture stage of a batch ('5'..'9'): that stage hands over to 10A/10B exactly like stage 9 does.
  // Stages after it are skipped for the batch. Invalid / earlier-than-start values fall back to '9'.
  function subEndOf(b) {
    var e = b && b.subEnd, f = b && b.from ? b.from : '1';
    if (!(e === '5' || e === '6' || e === '7' || e === '8' || e === '9')) return '9';
    if (BYK[f] && BYK[f].i <= BYK['9'].i && BYK[f].i > BYK[e].i) return '9';
    return e;
  }
  function run(S, thr) {
    var M = S.M, g = S.g, B = S.batches;
    var Q = {}; STAGES.forEach(function (s) { Q[s.k] = []; });
    var res = B.map(function () { var o = {}; STAGES.forEach(function (s) { o[s.k] = {}; }); return o; });
    var em = B.map(function () { return {}; });
    var c9 = B.map(function () { return 0; });
    var finals = B.map(function () { return []; });
    var load = {}, pload = {}, short = {};
    var PP = (S.staff || []).map(function (p, i) {
      var can = {}; (p.stages || []).forEach(function (k) { can[k] = 1; });
      var lv = (p.leave || []).filter(function (r) { return r && r.from; }).map(function (r) { return [toDay(r.from), toDay(r.to || r.from)]; });
      return { i: i, can: can, pct: p.off ? 0 : (p.pct == null ? 100 : +p.pct) / 100, speed: p.speed || {}, lv: lv };
    });
    var capable = {}; STAGES.forEach(function (s) { capable[s.k] = PP.some(function (p) { return p.can[s.k] && p.pct > 0; }); });
    function onLeave(p, d) { return p.lv.some(function (r) { return d >= r[0] && d <= r[1]; }); }
    B.forEach(function (b, i) {
      var q = Math.max(0, +b.bottles || 0); if (!q || !b.start) return;
      // b.from = stage where this batch enters (default '1'); runs on through every later stage
      Q[BYK[b.from] ? b.from : '1'].push({ b: i, q: q, ready: toDay(b.start), exp: null, srcLab: false });
    });
    function emit(i, s, t, x, d) {
      var e = em[i][t] = em[i][t] || { exact: 0, sent: 0 };
      e.exact += x;
      var ns = ROUNDUP[t] ? Math.ceil(e.exact - 1e-7) : e.exact, amt = ns - e.sent;
      if (amt <= 1e-9) return;
      e.sent = ns;
      var mn = M[s].min != null ? +M[s].min : +M[s].days || 0, mx = M[s].max != null ? +M[s].max : +M[s].days || 0;
      var ready = d + mn, exp = d + mx, arr = Q[t], last = arr[arr.length - 1];
      if (last && last.b === i && last.ready === ready && last.exp === exp) last.q += amt;
      else arr.push({ b: i, q: amt, ready: ready, exp: exp, srcLab: BYK[s].zone === 'lab' });
    }
    function record(p, k, d, take, pi) {
      var late = p.exp != null && d > p.exp, lost = late && p.srcLab ? take * (1 - g.lateSurv) : 0, alive = take - lost;
      var R = res[p.b][k], r = R[d] || (R[d] = { d: d, q: 0, lost: 0, lateQ: 0, lateD: 0, exp: null, ready: d, wait: 0, to10A: 0, to10B: 0, who: {} });
      r.q += take; r.lost += lost; r.who[pi] = (r.who[pi] || 0) + take;
      var pd = pload[pi] = pload[pi] || {}, pdd = pd[d] = pd[d] || { frac: 0, items: [] };
      pdd.frac += take / speedOf(pi, k); pdd.items.push({ k: k, b: p.b, q: take });
      if (late) { r.lateQ += take; r.lateD = Math.max(r.lateD, d - p.exp); }
      if (p.exp != null) r.exp = r.exp == null ? p.exp : Math.min(r.exp, p.exp);
      r.ready = Math.min(r.ready, p.ready); r.wait = Math.max(r.wait, d - p.ready);
      var ld = load[d] = load[d] || {}; ld[k] = (ld[k] || 0) + take;
      var f = outFactor(M, k);
      if (k === '16') { finals[p.b].push({ d: d, q: alive }); return; }
      if (k === subEndOf(B[p.b])) {
        var lim = thr ? thr[p.b] : Infinity, a = Math.max(0, Math.min(alive, lim - c9[p.b]));
        c9[p.b] += alive; r.to10A += a; r.to10B += alive - a;
        if (a > 0) emit(p.b, k, '10A', a * f, d);
        if (alive - a > 0) emit(p.b, k, '10B', (alive - a) * f, d);
        return;
      }
      NEXT[k].forEach(function (t) { emit(p.b, k, t, alive * f, d); });
    }
    function speedOf(pi, k) { var v = +PP[pi].speed[k]; return v > 0 ? v : (+M[k].prod || 0); }
    function nextReady(after) {
      var m = Infinity; STAGES.forEach(function (s) { if (!capable[s.k]) return; Q[s.k].forEach(function (p) { if (p.q > 1e-9) m = Math.min(m, Math.max(p.ready, after)); }); }); return m;
    }
    var d = nextReady(-Infinity), guard = 0;
    while (d < Infinity && guard++ < 6000) {
      if (!isWork(g, d)) { d++; continue; }
      var did = false, rem = PP.map(function (p) { return onLeave(p, d) ? 0 : p.pct; }), on = {}, cand = [];
      STAGES.forEach(function (s) {
        on[s.k] = [];
        if (!capable[s.k]) return;
        Q[s.k].forEach(function (p) { if (p.q > 1e-9 && p.ready <= d) cand.push({ p: p, k: s.k }); });
      });
      cand.sort(function (a, b) {
        var ea = a.p.exp == null ? Infinity : a.p.exp, eb = b.p.exp == null ? Infinity : b.p.exp;
        return ea - eb || BYK[b.k].i - BYK[a.k].i || a.p.b - b.p.b || a.p.ready - b.p.ready;
      });
      cand.forEach(function (c) {
        var k = c.k, mx = +M[k].staff > 0 ? +M[k].staff : Infinity;
        while (c.p.q > 1e-9) {
          var pi = -1, j;
          for (j = 0; j < on[k].length; j++) if (rem[on[k][j]] > 1e-9) { pi = on[k][j]; break; }
          if (pi < 0 && on[k].length < mx) {
            PP.forEach(function (p) { if (p.can[k] && rem[p.i] > 1e-9 && on[k].indexOf(p.i) < 0 && speedOf(p.i, k) > 0 && (pi < 0 || rem[p.i] > rem[pi] + 1e-9)) pi = p.i; });
            if (pi >= 0) on[k].push(pi);
          }
          if (pi < 0) break;
          var sp = speedOf(pi, k), capQ = rem[pi] * sp, take = c.p.q <= capQ + 1e-9 ? c.p.q : Math.floor(capQ + 1e-9);
          if (take <= 1e-9) { rem[pi] = 0; continue; }
          rem[pi] -= take / sp; c.p.q -= take; did = true;
          record(c.p, k, d, take, pi);
        }
        if (c.p.q > 1e-9) {
          var why = on[k].length >= mx ? 'cap' : 'people', z = BYK[k].zone, sh = short[d] = short[d] || {};
          sh[k] = { q: (sh[k] ? sh[k].q : 0) + c.p.q, why: why, z: z };
        }
      });
      STAGES.forEach(function (s) { Q[s.k] = Q[s.k].filter(function (p) { return p.q > 1e-6; }); });
      d = did ? d + 1 : nextReady(d + 1);
    }
    var stuck = {}; STAGES.forEach(function (s) { Q[s.k].forEach(function (p) { stuck[s.k] = (stuck[s.k] || 0) + p.q; }); });
    return { res: res, c9: c9, finals: finals, load: load, stuck: stuck, pload: pload, short: short, capable: capable };
  }

  function simulate(S) {
    var r = run(S, null), thr = null;
    for (var pass = 0; pass < 4; pass++) {
      var nt = r.c9.map(function (c, i) { return (1 - (S.M['9'].rooting == null ? 0.5 : S.M['9'].rooting)) * c; });
      if (thr && nt.every(function (v, i) { return Math.abs(v - thr[i]) < 1e-6; })) break;
      thr = nt; r = run(S, thr);
    }
    // summaries
    var M = S.M, g = S.g;
    r.batches = S.batches.map(function (b, i) {
      var out = { stages: {}, maxRows: 0 };
      STAGES.forEach(function (s) {
        var rows = Object.keys(r.res[i][s.k]).map(function (k) { return r.res[i][s.k][k]; }).sort(function (a, c) { return a.d - c.d; });
        var whoAll = {};
        rows.forEach(function (x) { x.whoList = Object.keys(x.who).map(Number); x.people = x.whoList.length; x.whoList.forEach(function (w) { whoAll[w] = (whoAll[w] || 0) + x.who[w]; }); });
        var tot = 0, lost = 0, lateQ = 0, lateD = 0, wait = 0, exp = null, a = 0, bq = 0;
        rows.forEach(function (x) { tot += x.q; lost += x.lost; lateQ += x.lateQ; lateD = Math.max(lateD, x.lateD); wait = Math.max(wait, x.wait); if (x.exp != null) exp = exp == null ? x.exp : Math.min(exp, x.exp); a += x.to10A; bq += x.to10B; });
        out.stages[s.k] = { rows: rows, total: tot, lost: lost, lateQ: lateQ, lateD: lateD, wait: wait, exp: exp, to10A: a, to10B: bq,
          start: rows.length ? rows[0].d : null, end: rows.length ? rows[rows.length - 1].d : null,
          people: Object.keys(whoAll).length, who: whoAll,
          peakPeople: rows.reduce(function (m, x) { return Math.max(m, x.people); }, 0) };
        out.maxRows = Math.max(out.maxRows, rows.length);
      });
      var f = r.finals[i]; out.bags = f.reduce(function (s, x) { return s + x.q; }, 0);
      out.readyFrom = f.length ? f[0].d : null; out.readyTo = f.length ? f[f.length - 1].d : null;
      return out;
    });
    // load per day / zone
    var days = Object.keys(r.load).map(Number).sort(function (a, b) { return a - b; });
    r.days = days.map(function (d) {
      var o = { d: d, st: {}, lab: {}, out: {} };
      STAGES.forEach(function (s) { var q = r.load[d][s.k]; if (q) o.st[s.k] = { q: q, who: {} }; });
      Object.keys(r.pload).forEach(function (pi) {
        var x = r.pload[pi][d]; if (!x) return;
        x.items.forEach(function (it) { o.st[it.k].who[pi] = 1; o[BYK[it.k].zone][pi] = 1; });
      });
      STAGES.forEach(function (s) { if (o.st[s.k]) o.st[s.k].p = Object.keys(o.st[s.k].who).length; });
      o.labN = Object.keys(o.lab).length; o.outN = Object.keys(o.out).length; o.short = r.short[d] || null;
      return o;
    });
    // problems
    var P = [];
    r.batches.forEach(function (bo, i) {
      var id = S.batches[i].id || ('Batch ' + (i + 1));
      STAGES.forEach(function (s) {
        var x = bo.stages[s.k]; if (!x.lateQ) return;
        var src = PREV[s.k], lab = src && BYK[src].zone === 'lab';
        P.push({ type: 'late', b: i, k: s.k, sev: lab ? 'bad' : 'warn', q: x.lateQ, lost: x.lost, dd: x.lateD,
          text: id + ' · ขั้นที่ ' + s.k + ': ย้ายไม่ทันวันหมดอายุของขั้นที่ ' + src + ' ' + nf(x.lateQ) + ' ' + BYK[src].unit + ' (ช้าสุด ' + x.lateD + ' วัน)' + (lab ? ' → คาดว่าเสีย ' + nf(x.lost) : ' — แจ้งเตือนเท่านั้น') });
      });
    });
    ['lab', 'out'].forEach(function (z) {
      var ds = Object.keys(r.short).map(Number).filter(function (d) { return Object.keys(r.short[d]).some(function (k) { return r.short[d][k].z === z && r.short[d][k].why === 'people'; }); }).sort(function (a, b) { return a - b; });
      if (!ds.length) return;
      var mx = 0, st = {};
      ds.forEach(function (d) { Object.keys(r.short[d]).forEach(function (k) { var x = r.short[d][k]; if (x.z === z && x.why === 'people') { mx = Math.max(mx, x.q); st[k] = 1; } }); });
      P.push({ type: 'short', z: z, sev: 'warn', n: ds.length, from: ds[0], to: ds[ds.length - 1],
        text: (z === 'lab' ? 'ห้อง LAB' : 'นอก LAB') + ': คนไม่พอ ' + ds.length + ' วัน (' + fromDay(ds[0]) + ' ถึง ' + fromDay(ds[ds.length - 1]) + ') งานค้างสูงสุด ' + nf(mx) + ' หน่วย/วัน · ขั้นที่ ' + Object.keys(st).sort(function (a, b) { return BYK[a].i - BYK[b].i; }).join(', ') });
    });
    STAGES.forEach(function (s) {
      if (!r.capable[s.k] && r.stuck[s.k] > 1e-6) P.push({ type: 'nobody', sev: 'bad', k: s.k, text: 'ขั้นที่ ' + s.k + ': ไม่มีเจ้าหน้าที่ที่ทำขั้นนี้ได้ — งาน ' + nf(r.stuck[s.k]) + ' ' + s.unit + ' ค้างอยู่' });
      else if (r.stuck[s.k] > 1e-6) P.push({ type: 'stuck', sev: 'bad', k: s.k, text: 'ขั้นที่ ' + s.k + ': มีงานค้างที่จัดลงวันไม่ได้ ' + nf(r.stuck[s.k]) + ' ' + s.unit });
    });
    S.batches.forEach(function (b, i) {
      var e = b.subEnd;
      if ((e === '5' || e === '6' || e === '7' || e === '8') && subEndOf(b) !== e)
        P.push({ type: 'subend', b: i, sev: 'warn', text: (b.id || ('Batch ' + (i + 1))) + ': เริ่มที่ขั้นที่ ' + (b.from || '1') + ' ซึ่งอยู่หลังขั้น Sub-culture สุดท้ายที่เลือก (ขั้นที่ ' + e + ') — ใช้ขั้นที่ 9 แทน' });
    });
    r.capN = {};
    STAGES.forEach(function (s) {
      var n = (S.staff || []).filter(function (p) { return !p.off && (p.stages || []).indexOf(s.k) >= 0 && (p.pct == null || +p.pct > 0); }).length, cap = +S.M[s.k].staff;
      r.capN[s.k] = n;
      var used = r.batches.some(function (b) { return b.stages[s.k].rows.length; });
      if (used && n > 0 && cap > n) P.push({ type: 'cap', sev: 'warn', k: s.k, text: 'ขั้นที่ ' + s.k + ': ตั้งคนสูงสุด ' + cap + ' คน/วัน แต่มีเจ้าหน้าที่ทำขั้นนี้ได้ ' + n + ' คน — ใช้ได้จริงไม่เกิน ' + n + ' คน/วัน (เพิ่มคนได้ที่ "แก้ค่า" ของขั้นนี้)' });
    });
    r.problems = P;
    return r;
  }
  function nf(x) { return Math.round(x).toLocaleString('en-US'); }

  return { subEndOf: subEndOf, STAGES: STAGES, BYK: BYK, NEXT: NEXT, PREV: PREV, MULT: MULT, defaults: defaults, simulate: simulate, toDay: toDay, fromDay: fromDay, isWork: isWork, outFactor: outFactor };
})();
if (typeof module !== 'undefined') module.exports = TC;
