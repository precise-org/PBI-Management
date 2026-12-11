/* BU102 Planning — "แก้ปัญหา" tab (what-if solver). Loaded lazily by planning.js the first time the tab is opened.
   Never touches the real plan until the user presses "ใช้กับแผนจริง": every option is a list of small operations (ops) replayed on a COPY of the plan,
   re-simulated with TC.simulate (planning-engine.js, unchanged). State lives in this module only (lost on reload, by design). */
(function(){
var TC=window.TC, B=window.pslPlanBridge;
function $(id){return document.getElementById(id)}
function clone(o){return JSON.parse(JSON.stringify(o))}
var esc=B.esc, nf=B.nf, dl=B.dl;
var LETTERS=['A','B','C','D'], MAX_SCEN=4;
var ST={sel:null, goal:'zero', goalDate:'', lev:{idle:1,cap:1,newp:1,shift:1,reduce:1,sub:1}, maxNew:4, maxShift:30, minPct:50,
  sugg:null, running:false, prog:'', token:0, scen:[], editing:null, baseKey:null, base:null, notice:''};
var host=null;

/* ---------- ops ---------- */
function findBatch(S,bid){for(var i=0;i<S.batches.length;i++) if(S.batches[i].id===bid) return S.batches[i]; return null;}
function zoneStages(z){return TC.STAGES.filter(function(s){return s.zone===z}).map(function(s){return s.k});}
function capableN(S,k){return S.staff.filter(function(p){return !p.off&&(p.stages||[]).indexOf(k)>=0&&(p.pct==null||+p.pct>0)}).length;}
function applyOps(S,ops,uid){
  (ops||[]).forEach(function(o){
    if(o.op==='batch'){var b=findBatch(S,o.bid); if(b) b[o.f]=(o.f==='bottles')?Math.max(0,+o.val||0):o.val;}
    else if(o.op==='cap'){if(S.M[o.k]) S.M[o.k].staff=+o.val;}
    else if(o.op==='tick'){var p=S.staff.filter(function(x){return x.id===o.pid})[0]; if(p){p.stages=p.stages||[]; if(p.stages.indexOf(o.k)<0) p.stages.push(o.k);}}
    else if(o.op==='newpeople'){for(var j=0;j<o.n;j++){S.staff.push({id:(uid?uid():'sx'+Math.random().toString(36).slice(2,8))+j, name:'คนใหม่ '+(S.staff.length+1), team:o.zone, stages:zoneStages(o.zone), pct:100, speed:{}, leave:[]});}}
  });
  return S;
}
var SUBN={'5':1,'6':2,'7':3,'8':4,'9':5};
function descOp(o){
  if(o.op==='batch'){
    if(o.f==='bottles') return esc(o.bid)+' จำนวนที่เข้า '+nf(o.from)+' → '+nf(o.val);
    if(o.f==='start'){var dd=TC.toDay(o.val)-TC.toDay(o.from); return esc(o.bid)+' วันเริ่ม '+dl(TC.toDay(o.from))+' → '+dl(TC.toDay(o.val))+' ('+(dd>=0?'+':'')+dd+' วัน)';}
    if(o.f==='subEnd') return esc(o.bid)+' Sub-culture ถึง #'+SUBN[o.from||'9']+' → #'+SUBN[o.val||'9'];
    if(o.f==='from') return esc(o.bid)+' เริ่มที่ขั้น '+esc(o.from||'1')+' → '+esc(o.val);
  }
  if(o.op==='cap') return 'ขั้นที่ '+o.k+' คนสูงสุดต่อวัน '+o.from+' → '+o.val;
  if(o.op==='tick') return 'ให้ '+esc(o.name||'?')+' ทำขั้นที่ '+o.k+' ด้วย';
  if(o.op==='newpeople') return 'เพิ่มคนใหม่ '+o.n+' คน ('+(o.zone==='lab'?'ห้อง LAB':'นอก LAB')+')';
  return '';
}
/* diff of an edited copy against the live plan -> ops */
function diffOps(base,Sx,keep){
  var ops=(keep||[]).slice();
  Sx.batches.forEach(function(b){var o=findBatch(base,b.id); if(!o) return;
    ['bottles','start','subEnd','from'].forEach(function(f){var a=o[f]==null?(f==='subEnd'?'9':f==='from'?'1':o[f]):o[f], c=b[f]==null?(f==='subEnd'?'9':f==='from'?'1':b[f]):b[f]; if(String(a)!==String(c)) ops.push({op:'batch',bid:b.id,f:f,from:a,val:c});});});
  TC.STAGES.forEach(function(s){var a=+base.M[s.k].staff, c=+Sx.M[s.k].staff; if(base.M[s.k].staff!=null&&a!==c) ops.push({op:'cap',k:s.k,from:a,val:c});});
  return ops;
}

/* ---------- metrics ---------- */
function sig(p){return p.type+'|'+(p.type==='late'?p.b+'|'+p.k:p.type==='short'?p.z:(p.k||''));}
function metrics(Sx,sigs){
  var r=TC.simulate(Sx), lost=0, bags=0, last=null, bad=0, warn=0, left=0;
  r.batches.forEach(function(b){TC.STAGES.forEach(function(s){lost+=b.stages[s.k].lost}); bags+=b.bags; if(b.readyTo!=null) last=last==null?b.readyTo:Math.max(last,b.readyTo);});
  r.problems.forEach(function(p){ if(p.sev==='bad')bad++; else warn++; if(sigs&&sigs[sig(p)]) left++; });
  var shortN=r.days.filter(function(o){return o.short&&Object.keys(o.short).some(function(k){return o.short[k].why==='people'})}).length;
  return {lost:lost,bags:bags,last:last,bad:bad,warn:warn,left:left,shortN:shortN,people:Sx.staff.length,r:r};
}
function solvable(){return B.R().problems.filter(function(p){return p.type==='late'||p.type==='short'||p.type==='nobody'||p.type==='stuck'||p.type==='cap'});}
function initSel(){if(ST.sel==null){ST.sel={}; solvable().forEach(function(p){ST.sel[sig(p)]=1});}}
function selSigs(){initSel(); var m={}; solvable().forEach(function(p){if(ST.sel[sig(p)]) m[sig(p)]=1}); return m;}
function selKey(){return Object.keys(selSigs()).sort().join(',')+'|'+ST.goal;}

/* ---------- state sync ---------- */
function liveKey(){return JSON.stringify(B.S());}
function rebuildScen(sc){var Sx=applyOps(clone(B.S()),sc.ops,B.uid); sc.S=Sx; sc.m=metrics(Sx,selSigs()); sc.m.r=null;}
function ensureFresh(){
  var k=liveKey()+'#'+Object.keys(selSigs()).sort().join(',');
  if(ST.baseKey===k && ST.base) return;
  var first=ST.baseKey==null; ST.baseKey=k;
  var m=metrics(B.S(),selSigs()); ST.base=m; ST.base.r=null;
  ST.scen.forEach(rebuildScen);
  if(!first&&ST.scen.length) ST.notice='แผนจริงหรือปัญหาที่เลือกเปลี่ยนไป — คำนวณทางเลือกใหม่ทั้งหมดแล้ว';
  ST.sugg=ST.sugg&&first?ST.sugg:null;
}

/* ---------- suggestion generation ---------- */
function focus(sigsObj){
  var R=B.R(), S=B.S(), stages={}, bats={}, hasLate=false;
  R.problems.forEach(function(p){
    if(!sigsObj[sig(p)]) return;
    if(p.type==='late'){stages[p.k]=1; bats[p.b]=1; hasLate=true;}
    else if(p.type==='nobody'||p.type==='stuck'||p.type==='cap'){stages[p.k]=1;}
    else if(p.type==='short'){Object.keys(R.short).forEach(function(d){Object.keys(R.short[d]).forEach(function(k){var x=R.short[d][k]; if(x.why==='people'&&x.z===p.z) stages[k]=1;});});}
  });
  var bl=Object.keys(bats).map(Number);
  if(!bl.length){ bl=S.batches.map(function(b,i){return i}).filter(function(i){return S.batches[i].show!==false}); bl.sort(function(a,b){return TC.toDay(S.batches[b].start)-TC.toDay(S.batches[a].start)}); bl=bl.slice(0,4); }
  var ks=Object.keys(stages).sort(function(a,b){return TC.BYK[a].i-TC.BYK[b].i});
  return {stages:ks, batches:bl, hasLate:hasLate};
}
function utilOf(i){
  var R=B.R(), pl=R.pload[i]||{}, sum=0; Object.keys(pl).forEach(function(d){sum+=pl[d].frac});
  var ds=R.days.length?(R.days[R.days.length-1].d-R.days[0].d+1):1; return sum/Math.max(1,ds);
}
function candidates(F){
  var S=B.S(), C=[], L=ST.lev, zones={}, zs=[];
  F.stages.forEach(function(k){zones[TC.BYK[k].zone]=1}); zs=Object.keys(zones);
  function capOps(stages,extra){ var ops=[]; stages.forEach(function(k){var have=capableN(S,k)+(extra&&extra[k]||0), cap=+S.M[k].staff; if(S.M[k].staff!=null&&cap<have) ops.push({op:'cap',k:k,from:cap,val:have});}); return ops; }
  if(L.idle) zs.forEach(function(z){
    var ks=F.stages.filter(function(k){return TC.BYK[k].zone===z});
    var ppl=S.staff.map(function(p,i){return {p:p,i:i,u:utilOf(i)}}).filter(function(x){return !x.p.off&&x.p.team===z&&ks.some(function(k){return (x.p.stages||[]).indexOf(k)<0})}).sort(function(a,b){return a.u-b.u}).slice(0,3);
    ppl.forEach(function(x){
      var miss=ks.filter(function(k){return (x.p.stages||[]).indexOf(k)<0}), ex={}; miss.forEach(function(k){ex[k]=1});
      var ops=miss.map(function(k){return {op:'tick',pid:x.p.id,name:x.p.name,k:k}}).concat(capOps(miss,ex));
      C.push({kind:'idle',title:'ให้ '+x.p.name+' ช่วยทำขั้นที่ '+miss.join(', '),ops:ops,cost:miss.length+ops.length-miss.length});
    });
  });
  if(L.cap){var co=capOps(F.stages); if(co.length) C.push({kind:'cap',title:'เพิ่มเพดานคนสูงสุดต่อวัน ขั้นที่ '+co.map(function(o){return o.k}).join(', '),ops:co,cost:co.length});}
  if(L.newp){
    var sets=zs.map(function(z){return [z]}); if(zs.length>1) sets.push(zs.slice());
    sets.forEach(function(set){ for(var n=1;n<=ST.maxNew;n++){
      var ops=[], ex={}; set.forEach(function(z){ops.push({op:'newpeople',zone:z,n:n}); zoneStages(z).forEach(function(k){ex[k]=n});});
      var ks=F.stages.filter(function(k){return set.indexOf(TC.BYK[k].zone)>=0}); ops=ops.concat(capOps(ks,ex));
      C.push({kind:'newp',title:'เพิ่มคนใหม่ '+n+' คน ('+set.map(function(z){return z==='lab'?'ห้อง LAB':'นอก LAB'}).join(' + ')+')'+(set.length>1?' ทีมละ '+n+' คน':''),ops:ops,cost:2*n*set.length});
    }});
  }
  F.batches.forEach(function(bi){
    var b=S.batches[bi]; if(!b) return;
    if(L.shift) [7,14,21,30].forEach(function(d){ if(d>ST.maxShift) return; var ns=TC.fromDay(TC.toDay(b.start)+d);
      C.push({kind:'shift',title:'เลื่อนวันเริ่ม '+b.id+' ไป '+d+' วัน',ops:[{op:'batch',bid:b.id,f:'start',from:b.start,val:ns}],cost:d/10}); });
    if(L.reduce) [0.9,0.8,0.7,0.6,0.5].forEach(function(f){ if(f*100<ST.minPct-1e-9) return; var nb=Math.round((+b.bottles||0)*f);
      C.push({kind:'reduce',bi:bi,f:f,title:'ลดจำนวน '+b.id+' เหลือ '+nf(nb)+' ('+Math.round(f*100)+'%)',ops:[{op:'batch',bid:b.id,f:'bottles',from:b.bottles,val:nb}],cost:(1-f)*10}); });
    if(L.sub){ var cur=b.subEnd||'9', fi=TC.BYK[b.from||'1'].i; ['8','7','6','5'].forEach(function(e){ if(+e>=+cur) return; if(fi>TC.BYK[e].i && fi<=TC.BYK['9'].i) return;
      C.push({kind:'sub',title:'ลดรอบ Sub-culture ของ '+b.id+' ให้ทำถึง #'+SUBN[e]+' (ขั้นที่ '+e+')',ops:[{op:'batch',bid:b.id,f:'subEnd',from:cur,val:e}],cost:2*(+cur-+e)}); }); }
  });
  return C;
}
function meets(m,base){
  if(ST.goal==='zero') return m.lost<0.5;
  if(ST.goal==='min') return m.lost<base.lost-0.5;
  if(ST.goal==='date') return !!ST.goalDate&&m.last!=null&&m.last<=TC.toDay(ST.goalDate)&&m.left===0;
  return m.left===0; // least change: just solve the selected problems
}
function cmp(base){
  return function(a,b){
    var ma=meets(a.m,base)?0:1, mb=meets(b.m,base)?0:1; if(ma!==mb) return ma-mb;
    var g=ST.goal;
    if(g==='date'){ var d=(a.m.last||1e9)-(b.m.last||1e9); if(d) return d; }
    if(g==='least'){ if(a.cost!==b.cost) return a.cost-b.cost; }
    if(Math.abs(a.m.lost-b.m.lost)>0.5) return a.m.lost-b.m.lost;
    if(a.m.left!==b.m.left) return a.m.left-b.m.left;
    return a.cost-b.cost;
  };
}
function improves(m,base){return m.left<base.left||m.lost<base.lost-0.5||m.shortN<base.shortN||m.bad<base.bad;}
function runSuggest(){
  var sg=selSigs(); if(!Object.keys(sg).length){ST.sugg=[]; ST.prog=''; rerender(); return;}
  if(ST.goal==='date'&&!ST.goalDate){ST.prog='เลือกวันที่ส่งมอบก่อน'; rerender(); return;}
  ensureFresh();
  var F=focus(sg), C=candidates(F), tok=++ST.token, out=[], base=ST.base, S=B.S(), i=0;
  ST.running=true; ST.sugg=null; rerender();
  function evalOne(c){ var Sx=applyOps(clone(S),c.ops,B.uid), m=metrics(Sx,sg); m.r=null; return {kind:c.kind,title:c.title,ops:c.ops,cost:c.cost,m:m,bi:c.bi,f:c.f}; }
  function bisect(bi,passF){ // refine the largest pass of "reduce bottles"
    var b=S.batches[bi], lo=passF, hi=Math.min(1,passF+0.1), best=null;
    if(passF>=1) return null;
    for(var k=0;k<3;k++){ var mid=(lo+hi)/2, nb=Math.round((+b.bottles||0)*mid), Sx=clone(S); Sx.batches[bi].bottles=nb; var m=metrics(Sx,sg); m.r=null;
      if(meets(m,base)){lo=mid; best={kind:'reduce',title:'ลดจำนวน '+b.id+' เหลือ '+nf(nb)+' ('+Math.round(mid*100)+'%) — มากที่สุดที่ยังได้ตามเป้า',ops:[{op:'batch',bid:b.id,f:'bottles',from:b.bottles,val:nb}],cost:(1-mid)*10,m:m};} else hi=mid; }
    return best;
  }
  var passByB={};
  function step(){
    if(tok!==ST.token) return;
    var t0=Date.now();
    while(i<C.length && Date.now()-t0<60){ var r=evalOne(C[i]); if(improves(r.m,base)) out.push(r); if(C[i].kind==='reduce'&&meets(r.m,base)){ var q=passByB[C[i].bi]; if(q==null||C[i].f>q) passByB[C[i].bi]=C[i].f; } i++; }
    ST.prog='กำลังคำนวณ '+i+'/'+C.length;
    if(i<C.length){ rerenderProg(); setTimeout(step,0); return; }
    Object.keys(passByB).forEach(function(bi){var r=bisect(+bi,passByB[bi]); if(r&&r.m.lost<=base.lost) out.push(r);});
    out.sort(cmp(base)); ST.sugg=out.slice(0,8); ST.prog=''; ST.running=false; rerender();
  }
  setTimeout(step,10);
}

/* ---------- scenarios ---------- */
function addScen(ops,label){
  if(ST.scen.length>=MAX_SCEN) return null;
  var used={}; ST.scen.forEach(function(s){used[s.id]=1});
  var id=LETTERS.filter(function(l){return !used[l]})[0], sc={id:id,ops:clone(ops)}; rebuildScen(sc); ST.scen.push(sc); return sc;
}
function opsKeyOf(ops){return JSON.stringify(ops);}

/* ---------- rendering ---------- */
function goalLabel(){return {zero:'ไม่เสียขวดเลย',min:'เสียน้อยที่สุด',date:'ส่งมอบเสร็จภายในวันที่กำหนด',least:'เปลี่ยนแปลงน้อยที่สุด'}[ST.goal];}
function probSection(){
  var P=solvable(), sev={bad:'ร้ายแรง',warn:'เตือน'};
  initSel();
  var h='<section class="panel"><div class="panel-head"><div><h2>1. เลือกปัญหาที่อยากแก้</h2><div class="sub">ระบบลองหาวิธีแก้เฉพาะปัญหาที่ติ๊กไว้ — ตัวเลขทั้งหมดมาจากการคำนวณแผนซ้ำจริง ไม่ได้เดา</div></div>'+
    (P.length?'<div class="tgroup"><button class="btn sm" type="button" data-fx="all">เลือกทั้งหมด</button><button class="btn sm" type="button" data-fx="none">ล้างที่เลือก</button></div>':'')+'</div>';
  if(!P.length) return h+'<p class="muted" style="margin:0">ไม่พบปัญหาที่แก้ได้ด้วยวิธีเหล่านี้ — ยังสร้างทางเลือกเองเพื่อทดลองปรับแผนได้ในส่วนที่ 4</p></section>';
  h+='<ul class="plist pl-fix-probs">'+P.map(function(p){var sg=sig(p); return '<li class="prow '+p.sev+'"><label class="pl-fix-pick"><input type="checkbox" data-fsel="'+esc(sg)+'" '+(ST.sel[sg]?'checked':'')+'><span class="ptx">'+esc(p.text)+'</span></label></li>';}).join('')+'</ul></section>';
  return h;
}
function goalSection(){
  var g=ST.goal, L=ST.lev;
  function radio(v,t){return '<label class="chip"><input type="radio" name="fxgoal" value="'+v+'" '+(g===v?'checked':'')+'>'+t+'</label>';}
  function lev(k,t){return '<label class="chip"><input type="checkbox" data-flev="'+k+'" '+(L[k]?'checked':'')+'>'+t+'</label>';}
  return '<section class="panel"><div class="panel-head"><div><h2>2. เป้าหมายและวิธีที่อนุญาต</h2></div></div>'+
    '<div class="pl-fix-row"><span class="tlabel">เป้าหมาย</span>'+radio('zero','ไม่เสียขวดเลย')+radio('min','เสียน้อยที่สุด')+radio('date','ส่งมอบเสร็จภายในวันที่')+(g==='date'?'<input class="inp" type="date" id="fxDate" value="'+esc(ST.goalDate)+'" aria-label="วันที่ส่งมอบเสร็จ">':'')+radio('least','เปลี่ยนแปลงน้อยที่สุด')+'</div>'+
    '<div class="pl-fix-row"><span class="tlabel">วิธีที่อนุญาต</span>'+lev('idle','ให้คนที่ว่างช่วย')+lev('cap','เพิ่มเพดานคน')+lev('newp','เพิ่มคนใหม่')+lev('shift','เลื่อนวันเริ่ม')+lev('reduce','ลดจำนวน')+lev('sub','ลดรอบ Sub')+'</div>'+
    '<div class="pl-fix-row"><span class="tlabel">ข้อจำกัด</span><label class="pl-fix-lim">เพิ่มคนใหม่ไม่เกิน <input class="inp in num" type="number" min="1" max="10" step="1" data-flim="maxNew" value="'+ST.maxNew+'"> คน</label>'+
    '<label class="pl-fix-lim">เลื่อนวันเริ่มไม่เกิน <input class="inp in num" type="number" min="7" max="120" step="1" data-flim="maxShift" value="'+ST.maxShift+'"> วัน</label>'+
    '<label class="pl-fix-lim">ลดจำนวนไม่ต่ำกว่า <input class="inp in num" type="number" min="10" max="100" step="5" data-flim="minPct" value="'+ST.minPct+'"> %</label></div>'+
    '<div style="margin-top:12px"><button class="btn primary dark" type="button" id="fxRun" '+(ST.running?'disabled':'')+'>ให้ระบบแนะนำ</button> <span class="muted" id="fxProg" style="font-size:12.5px">'+esc(ST.prog)+'</span></div></section>';
}
function fmtM(m){return 'เสีย '+nf(m.lost)+' ขวด · ส่งมอบ '+(m.last!=null?dl(m.last):'—')+' · ปัญหาที่เลือกเหลือ '+m.left;}
function suggSection(){
  var h='<section class="panel"><div class="panel-head"><div><h2>3. วิธีแก้ที่ระบบแนะนำ</h2><div class="sub">เป้าหมาย: '+esc(goalLabel())+' · เรียงตามผลที่ดีที่สุดก่อน</div></div></div>';
  if(ST.running) return h+'<p class="muted" style="margin:0" id="fxWait">กำลังลองวิธีต่างๆ… '+esc(ST.prog)+'</p></section>';
  if(ST.sugg==null) return h+'<p class="muted" style="margin:0">เลือกปัญหาและเป้าหมายด้านบน แล้วกด "ให้ระบบแนะนำ"</p></section>';
  if(!ST.sugg.length) return h+'<p class="muted" style="margin:0">ไม่พบวิธีที่ช่วยให้ดีขึ้นด้วยวิธีที่อนุญาต — ลองเปิดวิธีเพิ่ม ขยายข้อจำกัด หรือสร้างทางเลือกเองในส่วนที่ 4</p></section>';
  var base=ST.base, ok=ST.sugg.some(function(s){return meets(s.m,base)});
  if(!ok) h+='<p class="muted" style="margin:0 0 8px">ไม่พบวิธีที่ถึงเป้าหมาย — แสดงวิธีที่ดีที่สุดที่เจอ</p>';
  h+='<div class="pl-fix-list">'+ST.sugg.map(function(s,i){
    var m=s.m, mt=meets(m,base), full=ST.scen.length>=MAX_SCEN, has=ST.scen.some(function(x){return opsKeyOf(x.ops)===opsKeyOf(s.ops)});
    return '<div class="pl-fix-item"><div class="pl-fix-main"><div class="pl-fix-title"><b>'+esc(s.title)+'</b> '+(mt?'<span class="pill ok">ถึงเป้า</span>':'<span class="pill warn">ไม่ถึงเป้า</span>')+'</div>'+
      '<div class="pl-fix-sub">เสีย '+nf(Math.round(base.lost))+' → <b>'+nf(Math.round(m.lost))+'</b> ขวด · ส่งมอบเสร็จ '+(base.last!=null?dl(base.last):'—')+' → <b>'+(m.last!=null?dl(m.last):'—')+'</b> · ปัญหาที่เลือกเหลือ '+base.left+' → <b>'+m.left+'</b></div>'+
      '<div class="pl-fix-ops">'+s.ops.map(function(o){return descOp(o)}).filter(Boolean).join(' · ')+'</div></div>'+
      '<div class="pl-fix-act"><button class="btn sm" type="button" data-fview="'+i+'" '+(has||full?'disabled':'')+' title="'+(has?'เพิ่มในตารางเปรียบเทียบแล้ว':full?'ทางเลือกเต็ม '+MAX_SCEN+' ช่อง — ลบก่อน':'เพิ่มเข้าตารางเปรียบเทียบ')+'">'+(has?'ดูผลแล้ว':'ดูผล')+'</button></div></div>';
  }).join('')+'</div></section>';
  return h;
}
function best(vals,dir){ // indexes of best values (dir -1 = lower better, 1 = higher better)
  var ok=vals.map(function(v,i){return {v:v,i:i}}).filter(function(x){return x.v!=null}); if(ok.length<2) return {};
  var b=ok.reduce(function(a,x){return (dir<0?x.v<a:x.v>a)?x.v:a},ok[0].v), uniq={}; ok.forEach(function(x){uniq[x.v]=1}); if(Object.keys(uniq).length<2) return {};
  var o={}; ok.forEach(function(x){if(x.v===b)o[x.i]=1}); return o;
}
function compareSection(){
  var cols=[{id:null,label:'ปัจจุบัน',m:ST.base,ops:[]}].concat(ST.scen.map(function(s){return {id:s.id,label:'ทางเลือก '+s.id,m:s.m,ops:s.ops,sc:s}}));
  var h='<section class="panel"><div class="panel-head"><div><h2>4. เปรียบเทียบทางเลือก</h2><div class="sub">ทางเลือกทำงานบนสำเนาของแผน — แผนจริงไม่เปลี่ยนจนกว่าจะกด "ใช้กับแผนจริง" · เทียบได้ไม่เกิน '+MAX_SCEN+' ทางเลือก</div></div>'+
    '<button class="btn sm" type="button" id="fxNew" '+(ST.scen.length>=MAX_SCEN?'disabled':'')+'>+ สร้างทางเลือกเอง</button></div>';
  if(ST.notice) h+='<p class="muted" style="margin:0 0 8px">'+esc(ST.notice)+'</p>';
  if(!ST.scen.length) return h+'<p class="muted" style="margin:0">ยังไม่มีทางเลือก — กด "ดูผล" ที่วิธีแนะนำ หรือ "+ สร้างทางเลือกเอง"</p></section>';
  function row(label,get,dir,fmt){var vals=cols.map(function(c){return get(c.m)}), bst=dir?best(vals,dir):{}; return '<tr><th scope="row">'+label+'</th>'+cols.map(function(c,i){return '<td class="'+(bst[i]?'pl-fix-best':'')+'">'+fmt(get(c.m),c.m)+'</td>'}).join('')+'</tr>';}
  h+='<div class="tw"><table class="t pl-fix-cmp"><thead><tr><th></th>'+cols.map(function(c){return '<th>'+esc(c.label)+'</th>'}).join('')+'</tr></thead><tbody>'+
    row('ขวดที่เสีย',function(m){return Math.round(m.lost)},-1,function(v){return nf(v)})+
    row('ส่งมอบ (ถุง)',function(m){return Math.floor(m.bags)},1,function(v){return nf(v)})+
    row('ส่งมอบเสร็จวันที่',function(m){return m.last},-1,function(v){return v!=null?dl(v):'—'})+
    row('ปัญหาที่เหลือ',function(m){return m.bad*1000+m.warn},-1,function(v,m){return '<span class="pill '+(m.bad?'bad':m.warn?'warn':'ok')+'">'+(m.bad||m.warn?'ร้ายแรง '+m.bad+' · เตือน '+m.warn:'ไม่พบปัญหา')+'</span>'})+
    row('ปัญหาที่เลือกเหลือ',function(m){return m.left},-1,function(v){return v})+
    row('วันที่คนไม่พอ',function(m){return m.shortN},-1,function(v){return v})+
    row('คนที่เพิ่ม',function(m){return m.people-ST.base.people},0,function(v){return v?'+'+v+' คน':'—'})+
    '<tr><th scope="row">สิ่งที่เปลี่ยน</th>'+cols.map(function(c){return '<td class="pl-fix-chg">'+(c.ops.length?'<ul>'+c.ops.map(function(o){return '<li>'+descOp(o)+'</li>'}).join('')+'</ul>':'<span class="muted">—</span>')+'</td>'}).join('')+'</tr>'+
    '<tr><th scope="row"></th>'+cols.map(function(c){return '<td>'+(c.sc?'<div class="pl-fix-btns"><button class="btn sm" type="button" data-fedit="'+c.id+'">แก้เอง</button>'+(B.canEdit()?(B.canApply(c.sc.ops)?'<button class="btn sm primary dark" type="button" data-fuse="'+c.id+'">ใช้กับแผนจริง</button>':'<button class="btn sm" type="button" disabled title="ต้องมีสิทธิ์: '+esc(B.missingPerms(c.sc.ops).join(', '))+'">ใช้กับแผนจริง</button>'):'')+'<button class="iconbtn danger" type="button" data-fdel="'+c.id+'" aria-label="ลบทางเลือก '+c.id+'">✕</button></div>':'')+'</td>'}).join('')+'</tr>'+
    '</tbody></table></div></section>';
  return h;
}
function editSection(){
  var sc=ST.scen.filter(function(s){return s.id===ST.editing})[0]; if(!sc) return '';
  var Sx=sc.S, base=B.S();
  var labN=0,outN=0; sc.ops.forEach(function(o){if(o.op==='newpeople'){ if(o.zone==='lab')labN+=o.n; else outN+=o.n; }});
  var subOpts=function(cur){return ['5','6','7','8','9'].map(function(k){return '<option value="'+k+'"'+((cur||'9')===k?' selected':'')+'>Sub #'+SUBN[k]+' (ขั้นที่ '+k+')</option>'}).join('')};
  var fromOpts=function(cur){return TC.STAGES.map(function(s){return '<option value="'+s.k+'"'+((cur||'1')===s.k?' selected':'')+'>ขั้นที่ '+s.k+'</option>'}).join('')};
  var h='<section class="panel pl-fix-edit"><div class="panel-head"><div><h2>แก้ทางเลือก '+sc.id+' เอง</h2><div class="sub">ปรับค่าแล้วกด "คำนวณใหม่" — ไม่กระทบแผนจริง</div></div><button class="btn sm" type="button" id="fxEditClose">ปิด</button></div>';
  h+='<div class="tw"><table class="t"><thead><tr><th>Batch</th><th class="r">จำนวนที่เข้า</th><th>วันเข้าขั้นตอน</th><th>เริ่มที่ขั้น</th><th>Sub-culture ถึง</th></tr></thead><tbody>'+
    Sx.batches.map(function(b,i){return '<tr><td>'+esc(b.id)+'</td><td class="r"><input class="inp in num" type="number" min="0" step="1" data-fe="'+i+'.bottles" value="'+esc(b.bottles)+'" style="width:110px"></td><td><input class="inp in" type="date" data-fe="'+i+'.start" value="'+esc(b.start)+'" style="width:150px"></td><td><select class="inp in" data-fe="'+i+'.from">'+fromOpts(b.from)+'</select></td><td><select class="inp in" data-fe="'+i+'.subEnd">'+subOpts(b.subEnd)+'</select></td></tr>';}).join('')+'</tbody></table></div>';
  h+='<div class="pl-fix-row" style="margin-top:12px"><label class="pl-fix-lim">เพิ่มคนใหม่ ห้อง LAB <input class="inp in num" type="number" min="0" max="20" step="1" id="feLab" value="'+labN+'"> คน</label><label class="pl-fix-lim">เพิ่มคนใหม่ นอก LAB <input class="inp in num" type="number" min="0" max="20" step="1" id="feOut" value="'+outN+'"> คน</label></div>';
  h+='<details class="edit-fold" style="margin-top:8px"><summary>คนสูงสุดต่อวันของแต่ละขั้น</summary><div class="pl-fix-caps">'+TC.STAGES.map(function(s){return Sx.M[s.k].staff==null?'':'<label>ขั้นที่ '+s.k+' <input class="inp in num" type="number" min="0" step="1" data-fcap="'+s.k+'" value="'+esc(Sx.M[s.k].staff)+'"></label>'}).join('')+'</div></details>';
  h+='<div style="margin-top:12px"><button class="btn primary dark" type="button" id="fxRecalc">คำนวณใหม่</button></div></section>';
  return h;
}
function paint(){
  host.innerHTML='<div class="pl-fix">'+probSection()+goalSection()+suggSection()+compareSection()+editSection()+'</div>';
  wire();
}
function rerender(){ if(!host||!document.body.contains(host)) return; paint(); }
function rerenderProg(){var el=$('fxProg'); if(el) el.textContent=ST.prog; var w=$('fxWait'); if(w) w.textContent='กำลังลองวิธีต่างๆ… '+ST.prog;}

function wire(){
  host.querySelectorAll('[data-fsel]').forEach(function(c){c.addEventListener('change',function(){ST.sel[c.dataset.fsel]=c.checked?1:0; ST.sugg=null; ST.token++; ST.running=false; ensureFresh(); rerender();});});
  host.querySelectorAll('[data-fx]').forEach(function(b){b.addEventListener('click',function(){ solvable().forEach(function(p){ST.sel[sig(p)]=b.dataset.fx==='all'?1:0}); ST.sugg=null; ensureFresh(); rerender(); });});
  host.querySelectorAll('input[name="fxgoal"]').forEach(function(r){r.addEventListener('change',function(){ST.goal=r.value; ST.sugg=null; rerender();});});
  if($('fxDate')) $('fxDate').addEventListener('change',function(e){ST.goalDate=e.target.value; ST.sugg=null;});
  host.querySelectorAll('[data-flev]').forEach(function(c){c.addEventListener('change',function(){ST.lev[c.dataset.flev]=c.checked?1:0; ST.sugg=null;});});
  host.querySelectorAll('[data-flim]').forEach(function(i){i.addEventListener('change',function(){var v=+i.value; if(!(v>0)) v=i.dataset.flim==='maxNew'?4:i.dataset.flim==='maxShift'?30:50; ST[i.dataset.flim]=v; ST.sugg=null;});});
  if($('fxRun')) $('fxRun').addEventListener('click',runSuggest);
  host.querySelectorAll('[data-fview]').forEach(function(b){b.addEventListener('click',function(){var s=ST.sugg[+b.dataset.fview]; if(!s) return; if(addScen(s.ops)) ST.notice=''; rerender();});});
  if($('fxNew')) $('fxNew').addEventListener('click',function(){var sc=addScen([]); if(sc){ST.editing=sc.id; ST.notice='';} rerender();});
  host.querySelectorAll('[data-fedit]').forEach(function(b){b.addEventListener('click',function(){ST.editing=b.dataset.fedit; rerender(); var e=host.querySelector('.pl-fix-edit'); if(e) e.scrollIntoView({behavior:'smooth',block:'nearest'});});});
  host.querySelectorAll('[data-fdel]').forEach(function(b){b.addEventListener('click',function(){ST.scen=ST.scen.filter(function(s){return s.id!==b.dataset.fdel}); if(ST.editing===b.dataset.fdel) ST.editing=null; rerender();});});
  host.querySelectorAll('[data-fuse]').forEach(function(b){b.addEventListener('click',function(){
    var sc=ST.scen.filter(function(s){return s.id===b.dataset.fuse})[0]; if(!sc||!B.canApply(sc.ops)) return;
    if(!sc.ops.length){alert('ทางเลือกนี้ยังไม่มีการเปลี่ยนแปลง'); return;}
    var txt=sc.ops.map(function(o){return '• '+descOp(o).replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')}).join('\n');
    if(!confirm('จะนำการเปลี่ยนแปลงต่อไปนี้ไปใช้กับแผนจริง (บันทึกอัตโนมัติ):\n\n'+txt+'\n\nต้องการดำเนินการต่อหรือไม่?')) return;
    ST.scen=ST.scen.filter(function(s){return s!==sc}); if(ST.editing===sc.id) ST.editing=null; ST.sugg=null; ST.notice='นำทางเลือก '+sc.id+' ไปใช้กับแผนจริงแล้ว';
    B.applyOps(sc.ops); // refresh() re-mounts this tab
  });});
  if($('fxEditClose')) $('fxEditClose').addEventListener('click',function(){ST.editing=null; rerender();});
  if($('fxRecalc')) $('fxRecalc').addEventListener('click',function(){
    var sc=ST.scen.filter(function(s){return s.id===ST.editing})[0]; if(!sc) return;
    var Sx=clone(B.S()); applyOps(Sx,sc.ops.filter(function(o){return o.op==='tick'}),B.uid);
    host.querySelectorAll('[data-fe]').forEach(function(el){var q=el.dataset.fe.split('.'), b=Sx.batches[+q[0]]; if(b) b[q[1]]=q[1]==='bottles'?Math.max(0,+el.value||0):el.value;});
    host.querySelectorAll('[data-fcap]').forEach(function(el){var v=+el.value; if(el.value!==''&&v>=0) Sx.M[el.dataset.fcap].staff=v;});
    var keep=sc.ops.filter(function(o){return o.op==='tick'}), ops=diffOps(B.S(),Sx,keep);
    var ln=Math.max(0,Math.round(+$('feLab').value||0)), on=Math.max(0,Math.round(+$('feOut').value||0));
    if(ln) ops.push({op:'newpeople',zone:'lab',n:ln}); if(on) ops.push({op:'newpeople',zone:'out',n:on});
    sc.ops=ops; rebuildScen(sc); ST.notice=''; rerender();
  });
}

window.pslSolver={
  applyOps:applyOps,
  mount:function(h){ host=h; try{ ensureFresh(); }catch(e){ h.innerHTML='<section class="panel"><div class="empty">คำนวณไม่สำเร็จ: '+esc(e.message||e)+'</div></section>'; return; } paint(); }
};
})();
