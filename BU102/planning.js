/* BU102 Planning (วางแผนการผลิต) — UI. Engine: planning-engine.js (window.TC). Plan data is shared via Supabase (plan_state_get / plan_state_save, migration 0031). */
(function(){
var S, R, page='plan';
var view={planView:'table', calMonth:null, calDay:null, open:{}, all:false, from:'', to:'', only:false, probsOpen:false, loadTab:'people', month:null, onlyShort:false};
var ICON={edit:'<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',del:'<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',plus:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',eye:'<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',warn:'<svg viewBox="0 0 24 24"><path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18v.01"/></svg>',pin:'<svg viewBox="0 0 24 24"><path d="M9 3h6l-1 6 4 4H6l4-4-1-6zM12 13v8"/></svg>',flow:'<svg viewBox="0 0 24 24"><circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="12" r="2.2"/><path d="M6 7.2v9.6M6 12h4a4 4 0 0 0 4-4V8M15.8 12H14"/></svg>'};
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
/* plan data = 1 row per BU in Supabase (plan_state, migration 0031). Read: any signed-in account. Write: plan_edit (auto-save). */
function normalize(o){if(!(o&&o.M&&o.batches&&o.staff)) return TC.defaults(); var d=TC.defaults(); Object.keys(d.M).forEach(function(k){o.M[k]=Object.assign({},d.M[k],o.M[k]||{})}); o.g=Object.assign({},d.g,o.g||{}); delete o.M['16'].days; o.staff.forEach(function(p){var a=p.stages||(p.stages=[]); if(a.indexOf('14')>=0){['15','16'].forEach(function(k){if(a.indexOf(k)<0)a.push(k)})}}); return o;}
var CLOUD={status:'idle', version:0, canEdit:false, canPlan:false, canLoad:false, canMaster:false, canStaff:false, savedJson:null, saving:false, timer:null, conflict:false, err:'', at:null, by:''};
var SAVE_DELAY=2000;
function RO(){return CLOUD.status!=='ready'||!CLOUD.canEdit;}
/* per-section permissions (migration plan_state_perm_split): can_edit = may save at all; plan_state_save then checks the part that changed —
   batches → plan_edit, M/g → master_edit, staff workload → load_edit, staff roster → staff_edit|load_edit. Older DB (no can_plan…) → fall back to can_edit. */
function setCan(r){
  var e=!!r.can_edit; CLOUD.canEdit=e;
  function f(v){return v==null?e:!!v;}
  CLOUD.canPlan=f(r.can_plan); CLOUD.canLoad=f(r.can_load); CLOUD.canMaster=f(r.can_master); CLOUD.canStaff=f(r.can_staff);
}
function canKey(){return [CLOUD.canEdit,CLOUD.canPlan,CLOUD.canLoad,CLOUD.canMaster,CLOUD.canStaff].join();}
function dirty(){return CLOUD.status==='ready'&&CLOUD.canEdit&&JSON.stringify(S)!==CLOUD.savedJson;}
function save(){ if(RO()||CLOUD.conflict) return; clearTimeout(CLOUD.timer); if(!dirty()){cloudBar(); return;} CLOUD.timer=setTimeout(doSave,SAVE_DELAY); cloudBar(); }
function doSave(){
  clearTimeout(CLOUD.timer); CLOUD.timer=null;
  if(RO()||CLOUD.conflict||CLOUD.saving||!dirty()) {cloudBar(); return;}
  var json=JSON.stringify(S); CLOUD.saving=true; CLOUD.err=''; cloudBar();
  rpc('plan_state_save',{p_bu:BU,p_data:JSON.parse(json),p_version:CLOUD.version}).then(function(r){
    r=(r&&r[0])||{}; CLOUD.saving=false; CLOUD.version=r.version; CLOUD.savedJson=json; CLOUD.at=r.updated_at; CLOUD.by=r.updated_name||'';
    if(dirty()) save(); else cloudBar();
  },function(x){
    CLOUD.saving=false;
    if(x&&(x.code==='40001'||/plan_conflict/.test(x.message||''))) CLOUD.conflict=true; else CLOUD.err=errText(x);
    cloudBar();
  });
}
function loadCloud(quiet){
  if(!window.sb||!signedIn()){CLOUD.status='signedout'; setCan({}); render(); cloudBar(); return Promise.resolve();}
  if(!quiet){CLOUD.status='loading'; render(); cloudBar();}
  return rpc('plan_state_get',{p_bu:BU}).then(function(r){
    r=(r&&r[0])||{};
    if(quiet&&CLOUD.status==='ready'&&r.version===CLOUD.version){var k0=canKey(); setCan(r); cloudBar(); if(canKey()!==k0) render(); return;}
    if(quiet&&CLOUD.status==='ready'&&(dirty()||CLOUD.saving)){var k1=canKey(); setCan(r); cloudBar(); if(canKey()!==k1) render(); return;} /* keep unsaved edits; conflict is caught on save */
    clearTimeout(CLOUD.timer); CLOUD.timer=null; CLOUD.conflict=false; CLOUD.err='';
    S=normalize(r.data?JSON.parse(JSON.stringify(r.data)):null);
    CLOUD.version=r.version||0; setCan(r); CLOUD.at=r.updated_at||null; CLOUD.by=r.updated_name||'';
    CLOUD.savedJson=JSON.stringify(S); CLOUD.status='ready';
    if(!quiet) view.open={};
    refresh(); cloudBar();
  },function(x){ if(quiet) return; CLOUD.status=missingFn(x)?'missing':'error'; CLOUD.err=errText(x); render(); cloudBar(); });
}
function hm(t){if(!t)return ''; var d=new Date(t); return d.getDate()+' '+MON[d.getMonth()]+' '+String(d.getFullYear()).slice(2)+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function cloudBar(){
  var el=$('pl-cloud'); if(!el) return;
  if(CLOUD.status!=='ready'){el.hidden=true; el.innerHTML=''; return;}
  var last=CLOUD.at?'บันทึกล่าสุด '+esc(hm(CLOUD.at))+(CLOUD.by?' โดย '+esc(CLOUD.by):''):'ยังไม่เคยบันทึก (ค่าตั้งต้น)', cls='', msg;
  if(!CLOUD.canEdit) msg='<b>ดูอย่างเดียว</b> — บัญชีนี้ไม่มีสิทธิ์แก้แผนการผลิต · '+last;
  else if(CLOUD.conflict){cls=' w'; msg='มีผู้อื่นบันทึกแผนไปแล้วระหว่างที่คุณแก้ — การแก้ล่าสุดของคุณยังไม่ถูกบันทึก <button class="btn" type="button" id="plReload">โหลดแผนล่าสุด (ทิ้งการแก้ของฉัน)</button>';}
  else if(CLOUD.err){cls=' w'; msg='บันทึกไม่สำเร็จ: '+esc(CLOUD.err)+' <button class="btn" type="button" id="plRetry">ลองอีกครั้ง</button>';}
  else if(CLOUD.saving) msg='กำลังบันทึก…';
  else if(dirty()) msg='มีการแก้ไข — จะบันทึกอัตโนมัติ';
  else msg=CLOUD.at?'บันทึกแล้ว · '+last:'ยังไม่มีแผนในระบบ — ใช้ค่าตั้งต้น แก้แล้วจะบันทึกอัตโนมัติ';
  if(!cls){el.hidden=true; el.innerHTML=''; return;} /* แถบสถานะปกติ (บันทึกล่าสุด/กำลังบันทึก/ดูอย่างเดียว) ไม่แสดง — ผู้ใช้สั่ง 2026-11-06; เหลือเฉพาะชนกัน/บันทึกไม่สำเร็จ */
  el.hidden=false; el.className='pl-cloud'+cls; el.innerHTML='<span class="dot"></span><span>'+msg+'</span>';
  var b=$('plReload'); if(b) b.addEventListener('click',function(){loadCloud();});
  var c=$('plRetry'); if(c) c.addEventListener('click',function(){CLOUD.err=''; doSave();});
}
function renderGate(){
  var st=CLOUD.status, h;
  if(st==='signedout') h='<h2>เข้าสู่ระบบเพื่อดูแผนการผลิต</h2><p>แผนการผลิตเป็นชุดเดียวกันสำหรับทุกคน — กด "เข้าสู่ระบบ" มุมขวาบน แก้ไขได้เฉพาะบัญชีที่มีสิทธิ์ "แก้แผนการผลิต"</p>';
  else if(st==='missing') h='<h2>ฐานข้อมูลยังไม่พร้อม</h2><p>ยังไม่ได้รัน migration 0031 (plan_state) บน Supabase</p>';
  else if(st==='error') h='<h2>โหลดแผนการผลิตไม่สำเร็จ</h2><p>'+esc(CLOUD.err)+'</p><button class="btn" type="button" id="plRetryLoad">ลองอีกครั้ง</button>';
  else h='<p>กำลังโหลดแผนการผลิต…</p>';
  $('pl-root').innerHTML='<div class="pl-gate">'+h+'</div>';
  var b=$('plRetryLoad'); if(b) b.addEventListener('click',function(){loadCloud();});
}
/* view-only: lock every control that edits the plan (batch "show" stays usable — local only, never saved) */
function lockRO(){
  if(!RO()) return;
  document.querySelectorAll('#pl-root [data-m],#pl-root [data-g],#pl-root [data-b],#pl-root [data-p]').forEach(function(el){ if(!/\.show$/.test(el.dataset.b||'')) el.disabled=true; });
  document.querySelectorAll('#pl-root [data-stage]').forEach(function(el){ if(/^แก้(ค่า|ทั้งหมด)$/.test(el.textContent.trim())) el.textContent='ดู'; else if(el.classList.contains('edit')){el.innerHTML=ICON.eye; el.setAttribute('aria-label','ดูค่า Master ขั้นที่ '+el.dataset.stage); el.title='ดูค่า Master';} });
  document.querySelectorAll('#addB,#reset,#pl-root [data-del],#pl-root [data-tog],#pl-root [data-addp],#pl-root [data-pacc],#pl-root [data-pdel]').forEach(function(el){el.hidden=true;});
}
/* section-level lock for people who may save, but not every part of the plan (server enforces the same rules in plan_state_save) */
function lockPerm(){
  if(RO()) return;
  if(!CLOUD.canPlan){
    document.querySelectorAll('#pl-root [data-b]').forEach(function(el){ if(!/\.show$/.test(el.dataset.b||'')) el.disabled=true; });
    document.querySelectorAll('#addB,#pl-root [data-del]').forEach(function(el){el.hidden=true;});
  }
  if(!CLOUD.canMaster){
    document.querySelectorAll('#pl-root [data-stage]').forEach(function(el){ if(/^แก้(ค่า|ทั้งหมด)$/.test(el.textContent.trim())) el.textContent='ดู'; else if(el.classList.contains('edit')){el.innerHTML=ICON.eye; el.setAttribute('aria-label','ดูค่า Master ขั้นที่ '+el.dataset.stage); el.title='ดูค่า Master (ไม่มีสิทธิ์แก้ค่ามาตรฐานการผลิต)';} });
  }
}
function headNote(){
  if(RO()) return ICON.eye+'ดูอย่างเดียว — แก้ไม่ได้';
  var a=[]; if(CLOUD.canPlan) a.push('Batch'); if(CLOUD.canMaster) a.push('ค่า Master');
  return a.length?ICON.edit+'แก้ไข '+a.join(' และ ')+' ได้ในหน้านี้':ICON.eye+'ดูอย่างเดียวในหน้านี้ — แก้ได้เฉพาะส่วนที่มีสิทธิ์';
}
window.addEventListener('beforeunload',function(e){ if(dirty()||CLOUD.saving){ doSave(); e.preventDefault(); e.returnValue=''; } });
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible'&&CLOUD.status==='ready'&&!dirty()&&!CLOUD.saving) loadCloud(true); });
function nf(x){if(x==null||isNaN(x))return '—'; var r=Math.round(x); return Math.abs(x-r)<0.05?r.toLocaleString('en-US'):(Math.round(x*10)/10).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});}
var MON=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'], MONF=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'], WD=['อา','จ','อ','พ','พฤ','ศ','ส'];
function ds(d){if(d==null)return '—'; var t=new Date(d*864e5); return String(t.getUTCDate()).padStart(2,'0')+'/'+String(t.getUTCMonth()+1).padStart(2,'0')+'/'+String(t.getUTCFullYear()).slice(2);}
function dt(d){if(d==null)return '—'; var t=new Date(d*864e5); return t.getUTCDate()+' '+MON[t.getUTCMonth()]+' '+String(t.getUTCFullYear()).slice(2);}
function dr(a,b){if(a==null)return '—'; if(b==null||a===b)return dt(a); var x=new Date(a*864e5), y=new Date(b*864e5); if(x.getUTCFullYear()===y.getUTCFullYear()){ if(x.getUTCMonth()===y.getUTCMonth()) return x.getUTCDate()+'–'+dt(b); return x.getUTCDate()+' '+MON[x.getUTCMonth()]+' – '+dt(b);} return dt(a)+' – '+dt(b);}
function dl(d){if(d==null)return '—'; var t=new Date(d*864e5); return t.getUTCDate()+' '+MON[t.getUTCMonth()]+' '+t.getUTCFullYear();}
function pct(x){return x==null?'':String(Math.round(x*1000)/10)}
function nm(i){var p=S.staff[i]; return p?(p.name||'ไม่มีชื่อ'):'?'}
function recalc(){R=TC.simulate(S); save(); var bad=R.problems.length, c=$('navCnt'); if(c){c.hidden=!bad; c.textContent=bad;}}
function uid(){return 'p'+Date.now().toString(36)+Math.floor(Math.random()*1e4)}

/* navigation — embedded in the BU shell (2026-11-11): the shell owns the menu, the hash and the mobile drawer; showView(page) calls pslPlanning.show(page) */
function show(p){page=p; render();}
function go(p){ if(window.showView) window.showView(p); else show(p); }
window.pslPlanning={show:show, render:function(){render();}};
var lastRendered=null;
function render(){
  if(CLOUD.status!=='ready'){renderGate(); return;}
  // keep scroll position (grid + page) when re-rendering the same page, e.g. after saving a stage's Master values
  var gw=document.querySelector('.gridwrap'), keep=(lastRendered===page)?{x:gw?gw.scrollLeft:0,y:gw?gw.scrollTop:0,px:window.pageXOffset,py:window.pageYOffset}:null;
  if(page==='master') renderMaster(); else if(page==='load') renderLoad(); else if(page==='staff') renderStaff(); else renderPlan();
  lockRO(); lockPerm(); lastRendered=page;
  if(keep){var g2=document.querySelector('.gridwrap'); if(g2){g2.scrollLeft=keep.x; g2.scrollTop=keep.y;} window.scrollTo(keep.px,keep.py);}
}
function refresh(){recalc(); render();}

/* generic change handler */
document.addEventListener('change',function(e){
  var t=e.target, v;
  if(t.closest('#pl-modal')) return;
  if(RO()&&(t.dataset.m||t.dataset.g||t.dataset.p||(t.dataset.b&&!/\.show$/.test(t.dataset.b)))){render(); return;}
  if(!RO()&&!CLOUD.canPlan&&t.dataset.b&&!/\.show$/.test(t.dataset.b)){render(); return;}
  if(t.dataset.m){var p=t.dataset.m.split('.'); v=t.value===''?null:+t.value; if(p[2]==='p'&&v!=null)v=v/100; S.M[p[0]][p[1]]=v; refresh(); return;}
  if(t.dataset.g){v=t.dataset.g==='lateSurv'?+t.value/100:t.value; S.g[t.dataset.g]=v; refresh(); return;}
  if(t.dataset.b){var q=t.dataset.b.split('.'), b=S.batches[+q[0]]; b[q[1]]=q[1]==='bottles'?Math.max(0,+t.value||0):(q[1]==='show'?t.checked:t.value); refresh(); return;}
  if(t.dataset.p){var r=t.dataset.p.split('.'), ps=S.staff[+r[0]]; ps[r[1]]=r[1]==='pct'?Math.max(0,Math.min(100,+t.value||0)):t.value; refresh(); return;}
  if(t.dataset.v){view[t.dataset.v]=t.type==='checkbox'?t.checked:t.value; render(); return;}
});
function armDelete(btn,fn){
  if(!btn.classList.contains('arm')){btn.classList.add('arm'); btn.textContent='ยืนยันลบ'; setTimeout(function(){if(document.body.contains(btn)){btn.classList.remove('arm'); btn.innerHTML=ICON.del}},3000); return;}
  fn();
}

/* master fields per stage */
function masterFields(k){
  var U=TC.BYK[k].unit, a=[];
  if(k==='14'||k==='15') return [['days','จำนวนวันอยู่ในถุง','วัน','นับจากวันย้ายลงถุงถึงวันย้ายขั้นถัดไป (ใช้เป็นทั้งวันที่ย้ายได้และวันหมดอายุ)'],['prod','ถุงต่อคนต่อวัน','ถุง',''],['staff','คนสูงสุดต่อวัน','คน','จำนวนคนที่ลงขั้นนี้พร้อมกันได้ในวันเดียว'],['surv','% รอด','%','คูณกับจำนวนที่ออกจากขั้นนี้',1]];
  if(k==='16') return [['prod','ถุงต่อคนต่อวัน','ถุง',''],['staff','คนสูงสุดต่อวัน','คน','จำนวนคนที่ลงขั้นนี้พร้อมกันได้ในวันเดียว']];
  if(k==='10A') return [['prod','ขวดต่อคนต่อวัน','ขวด',''],['staff','คนสูงสุดต่อวัน','คน','จำนวนคนที่ลงขั้นนี้พร้อมกันได้ในวันเดียว']];
  a.push(['min','Min (วันที่เร็วสุดที่ย้ายออกได้)','วัน','นับจากวันที่ย้ายเข้าขั้นนี้'],['max','Max (วันหมดอายุ)','วัน','เกินจากนี้ถือว่าย้ายไม่ทัน']);
  if(k==='13') a.push(['groups','กอต่อขวด','กอ','ใช้แปลงขวดของขั้นที่ 12 เป็นต้น'],['shoots','ยอดต่อกอ','ยอด',''],['spp','ยอดต่อต้น','ยอด',''],['prod','ต้นต่อคนต่อวัน','ต้น','']);
  else a.push(['prod',(k==='11'||k==='12')?'หน่วยต่อคนต่อวัน':'ขวดต่อคนต่อวัน',(k==='11'||k==='12')?'หน่วย':U,'ค่ากลาง — ตั้งความเร็วรายคนได้ในหน้าเจ้าหน้าที่']);
  a.push(['staff','คนสูงสุดต่อวัน','คน','จำนวนคนที่ลงขั้นนี้พร้อมกันได้ในวันเดียว'],['surv','% รอด','%','คูณกับจำนวนที่ออกจากขั้นนี้',1]);
  if(TC.MULT[k]) a.push(['mult','Multi-rate (เท่า)','เท่า','จำนวนขวดที่ได้ต่อ 1 ขวด']);
  if(k==='9') a.push(['rooting','% ไปเร่งราก (10B)','%','ที่เหลือไปเป็นแม่พันธุ์ 10A · ใช้กับ Batch ที่เลือกออกจาก Sub-culture ก่อนขั้นที่ 9 ด้วย',1]);
  return a;
}
function staffChip(k){var M=S.M[k], n=R&&R.capN?R.capN[k]:null; var t='ใช้ '+M.staff+' คน/วัน'; return n!=null&&n<+M.staff?[t,{w:1,t:'มีคนทำได้ '+n}]:[t];}
function mRead(k){
  var M=S.M[k], U=TC.BYK[k].unit, o=[];
  if(k==='14'||k==='15') return ['อยู่ในถุง '+M.days+' วัน','ได้ '+nf(M.prod)+' ถุง/คน/วัน'].concat(staffChip(k),['อัตราการรอด '+pct(M.surv)+'%']);
  if(k==='16') return ['ไม่มีกำหนดวัน','ได้ '+nf(M.prod)+' ถุง/คน/วัน'].concat(staffChip(k));
  if(k!=='10A') o.push('ระยะ '+M.min+(M.max!==M.min?' - '+M.max:'')+' วัน');
  if(k==='13') o.push(M.groups+'×'+M.shoots+'÷'+M.spp+' ต้น/ขวด');
  o.push('ได้ '+nf(M.prod)+' '+U+'/คน/วัน'); o=o.concat(staffChip(k));
  if(k!=='10A') o.push('อัตราการรอด '+pct(M.surv)+'%');
  if(TC.MULT[k]) o.push('ขยาย ×'+M.mult);
  if(k==='9') o.push('ไป 10B '+pct(M.rooting)+'%');
  return o;
}

/* modal helpers */
function openModal(title,body,onSave,saveLabel){
  $('pl-modal').innerHTML='<div class="modal-overlay" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="modal-panel"><div class="modal-head"><h3>'+esc(title)+'</h3><button class="iconbtn" type="button" data-x aria-label="ปิด">✕</button></div><div class="modal-body">'+body+'<div class="err" id="merr"></div></div><div class="modal-foot"><button class="btn" type="button" data-x>ยกเลิก</button><button class="btn primary" type="button" id="msave">'+(saveLabel||'บันทึก')+'</button></div></div></div>';
  var ov=$('pl-modal').firstChild;
  ov.addEventListener('click',function(e){if(e.target===ov||e.target.closest('[data-x]')) closeModal();});
  $('msave').addEventListener('click',function(){var b=this, m=onSave(); if(m&&typeof m.then==='function'){b.disabled=true; $('merr').textContent=''; m.then(function(err){b.disabled=false; if(err){$('merr').textContent=err; return;} closeModal(); refresh();},function(x){b.disabled=false; $('merr').textContent=(x&&x.message)||'บันทึกไม่สำเร็จ';}); return;} if(m){$('merr').textContent=m; return;} closeModal(); refresh();});
  if(RO()){ $('msave').hidden=true; ov.querySelectorAll('.modal-panel input,.modal-panel select,.modal-panel textarea,.modal-panel button:not([data-x])').forEach(function(el){if(el.id!=='msave') el.disabled=true;}); return; }
  var f=ov.querySelector('input,select'); if(f) f.focus();
}
function closeModal(){$('pl-modal').innerHTML='';}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('pl-modal').firstChild) closeModal();});
function numField(id,label,unit,val,hint){return '<label class="field"><span class="lab">'+esc(label)+'</span><span class="unitwrap"><input class="inp in num" type="number" step="any" id="'+id+'" value="'+(val==null?'':val)+'"><span class="u">'+esc(unit)+'</span></span>'+(hint?'<span class="hint">'+esc(hint)+'</span>':'')+'</label>';}
function editStage(k){
  var s=TC.BYK[k], M=S.M[k], F=masterFields(k), hasStaff=F.some(function(f){return f[0]==='staff'});
  var sel={}, added=[];
  S.staff.forEach(function(p,i){if((p.stages||[]).indexOf(k)>=0) sel[i]=1;});
  var body='<p class="note" style="margin:0 0 12px">'+(s.zone==='lab'?'ห้อง LAB':'นอก LAB')+' · ใช้กับทุก Batch</p><div class="fgrid">'+F.map(function(f){return numField('mf_'+f[0],f[1],f[2],f[4]?pct(M[f[0]]):M[f[0]],f[3])}).join('')+'</div>';
  if(hasStaff) body+='<div class="section-label">เจ้าหน้าที่ที่ทำขั้นนี้ได้</div><div class="pchips" id="pchips"></div><div style="margin-top:8px"><button class="btn sm" type="button" id="padd">'+ICON.plus+'เพิ่มคนใหม่ให้ขั้นนี้</button></div><div class="capnote" id="capnote"></div>';
  function cnt(){return Object.keys(sel).length+added.length;}
  /* adding people raises "คนสูงสุดต่อวัน" to match (never lowers it — removing people keeps the limit you set) */
  function bumpCap(){var el=$('mf_staff'); if(el&&(+el.value||0)<cnt()) el.value=cnt();}
  function drawStaff(){
    if(!hasStaff) return;
    var order=S.staff.map(function(p,i){return i}).sort(function(a,b){return (S.staff[a].team===s.zone?0:1)-(S.staff[b].team===s.zone?0:1)});
    $('pchips').innerHTML=order.map(function(i){var on=!!sel[i]; return '<button type="button" class="pchip'+(on?' on':'')+'" data-pc="'+i+'" aria-pressed="'+on+'">'+esc(S.staff[i].name||'ไม่มีชื่อ')+(S.staff[i].team!==s.zone?' <small>('+(S.staff[i].team==='lab'?'LAB':'นอก LAB')+')</small>':'')+'</button>'}).join('')+
      added.map(function(p,j){return '<button type="button" class="pchip on new" data-pn="'+j+'" title="กดเพื่อเอาออก">'+esc(p.name)+' ✕</button>'}).join('');
    $('pchips').querySelectorAll('[data-pc]').forEach(function(b){b.addEventListener('click',function(){var i=+b.dataset.pc; if(sel[i]) delete sel[i]; else {sel[i]=1; bumpCap();} drawStaff();})});
    $('pchips').querySelectorAll('[data-pn]').forEach(function(b){b.addEventListener('click',function(){added.splice(+b.dataset.pn,1); drawStaff();})});
    capNote();
  }
  function capNote(){
    var cap=+$('mf_staff').value||0, n=cnt(), el=$('capnote');
    if(n<cap){el.className='capnote w'; el.innerHTML='ตั้งคนสูงสุด '+cap+' คน/วัน แต่มีคนทำขั้นนี้ได้ '+n+' คน — ใช้ได้จริงไม่เกิน '+n+' คน/วัน <button class="btn sm" type="button" id="pfill">เพิ่มคนใหม่ให้ครบ '+cap+' คน</button>';
      $('pfill').addEventListener('click',function(){var need=(+$('mf_staff').value||0)-cnt(); for(var j=0;j<need;j++) newPerson(); drawStaff();});}
    else {el.className='capnote'; el.textContent='มีคนทำขั้นนี้ได้ '+n+' คน · ใช้พร้อมกันได้สูงสุด '+cap+' คน/วัน (คนเดียวกันอาจถูกจัดไปทำขั้นอื่นในวันเดียวกัน)';}
  }
  function newPerson(){var base=s.zone==='lab'?'LAB':'นอก LAB', n=S.staff.length+added.length+1; added.push({id:uid()+added.length, name:'คนใหม่ '+n, team:s.zone, stages:[k], pct:100, speed:{}, leave:[]});}
  openModal('ขั้นที่ '+k+' — '+s.name,body,function(){
    var vals={}, bad='';
    F.forEach(function(f){var el=$('mf_'+f[0]), v=el.value===''?null:+el.value; if(v==null||isNaN(v)||v<0) bad='กรอก "'+f[1]+'" เป็นตัวเลข 0 ขึ้นไป'; vals[f[0]]=f[4]&&v!=null?v/100:v;});
    if(bad) return bad;
    if(vals.min!=null&&vals.max!=null&&vals.max<vals.min) return 'Max ต้องไม่น้อยกว่า Min';
    Object.assign(S.M[k],vals);
    if(hasStaff){
      S.staff.forEach(function(p,i){var a=p.stages||(p.stages=[]), j=a.indexOf(k); if(sel[i]&&j<0) a.push(k); if(!sel[i]&&j>=0) a.splice(j,1);});
      added.forEach(function(p){S.staff.push(p)});
    }
  });
  if(hasStaff){drawStaff(); $('mf_staff').addEventListener('input',capNote); $('padd').addEventListener('click',function(){newPerson(); bumpCap(); drawStaff();});}
}

/* ---------- plan page ---------- */
function colsOf(k){var c=k==='1'?['q','move','people']:['q','exp','move','people']; if(k==='9'||S.batches.some(function(b){return TC.subEndOf(b)===k}))c.push('to');  return c;}
var CL={q:'จำนวน',exp:'หมดอายุ',move:'วันที่ย้ายเข้า',people:'คน',to:'ไป 10A / 10B'};
function rangeOn(){return !!(view.from||view.to)}
function inRange(a,b){ if(a==null) return false; var f=view.from?TC.toDay(view.from):-Infinity, t=view.to?TC.toDay(view.to):Infinity; return b>=f && a<=t; }
function visBatches(){return S.batches.map(function(b,i){return i}).filter(function(i){return S.batches[i].show!==false});}
function visStages(){
  if(!(rangeOn()&&view.only)) return TC.STAGES;
  return TC.STAGES.filter(function(s){return visBatches().some(function(i){return R.batches[i].stages[s.k].rows.some(function(r){return inRange(r.d,r.d)})})});
}
function batchProblems(i){return R.problems.filter(function(p){return p.b===i});}
function renderPlan(){
  var vb=visBatches(), st=visStages();
  var bottles=0,mother=0,bags=0,lost=0,rf=null,rt=null;
  vb.forEach(function(i){var b=R.batches[i]; bottles+=+S.batches[i].bottles||0; mother+=b.stages['10A'].total-b.stages['10A'].lost; bags+=b.bags; TC.STAGES.forEach(function(s){lost+=b.stages[s.k].lost}); if(b.readyFrom!=null){rf=rf==null?b.readyFrom:Math.min(rf,b.readyFrom); rt=rt==null?b.readyTo:Math.max(rt,b.readyTo);}});
  var shortN=R.days.filter(function(o){return o.short&&Object.keys(o.short).some(function(k){return o.short[k].why==='people'})}).length;
  var lateN=R.problems.filter(function(p){return p.type==='late'}).length;
  var h='<div class="pl-crumb">'+ICON.flow+'<span>PLANNING</span><span class="sep">/</span><span>แผน Batch</span></div>'+
     '<div class="page-head pl-plan-head"><div><h1 class="page-title">แผน Batch</h1><p class="page-sub">ใส่ Batch และขั้นที่เริ่ม (เช่น ขวดที่เข้ามากลางกระบวนการ) ระบบไล่ต่อทุกขั้นไปทางขวาจนจบ และจัดงานแต่ละวันลงเจ้าหน้าที่จริง</p></div>'+
     '<div class="pl-headnote">'+headNote()+'</div></div>';
  // batch list
  h+='<section class="panel"><div class="panel-head"><div><h2>รายการ Batch <span class="pill mute pl-count">'+S.batches.length+' Batch</span></h2><div class="sub">แก้ในช่องได้เลย · ติ๊ก "แสดง" เพื่อเลือก Batch ที่ดูในตาราง (ทุก Batch ยังใช้คนร่วมกันเสมอ)</div></div><button class="btn primary dark" type="button" id="addB">'+ICON.plus+'เพิ่ม Batch</button></div>'+
     '<div class="tw"><table class="t batch-tbl"><thead><tr><th class="c">แสดง</th><th>Batch ID</th><th>สายพันธุ์</th><th>เริ่มที่ขั้น</th><th title="Sub-culture ทำถึงรอบไหนแล้วแยกไป 10A/10B — ขั้นหลังจากนั้นของ Batch นี้ถูกข้าม">Sub-culture ถึง</th><th class="r">จำนวนที่เข้า</th><th>วันเข้าขั้นตอน</th><th>ผลลัพธ์</th><th>ปัญหา</th><th></th></tr></thead><tbody>'+
     (S.batches.length?S.batches.map(function(b,i){var o=R.batches[i], pb=batchProblems(i), bad=pb.filter(function(p){return p.sev==='bad'}).length;
       return '<tr><td class="c"><input type="checkbox" data-b="'+i+'.show" '+(b.show===false?'':'checked')+' aria-label="แสดง '+esc(b.id)+'"></td>'+
       '<td><input class="inp in" type="text" data-b="'+i+'.id" value="'+esc(b.id)+'" aria-label="Batch ID"></td>'+
       '<td><input class="inp in" type="text" data-b="'+i+'.sp" value="'+esc(b.sp)+'" list="splist" aria-label="สายพันธุ์"></td>'+
       '<td><select class="inp in" data-b="'+i+'.from" aria-label="ขั้นตอนเริ่มต้น" style="width:190px">'+TC.STAGES.map(function(s){return '<option value="'+s.k+'"'+((b.from||'1')===s.k?' selected':'')+'>ขั้นที่ '+s.k+' — '+esc(s.name)+'</option>'}).join('')+'</select></td>'+
       '<td><select class="inp in" data-b="'+i+'.subEnd" aria-label="Sub-culture ถึงรอบ" style="width:150px">'+['5','6','7','8','9'].map(function(k,j){return '<option value="'+k+'"'+(((b.subEnd||'9')===k)?' selected':'')+'>Sub #'+(j+1)+' (ขั้นที่ '+k+')'+(k==='9'?' · ครบ 5':'')+'</option>'}).join('')+'</select></td>'+
       '<td><input class="inp in num" type="number" min="0" step="1" data-b="'+i+'.bottles" value="'+esc(b.bottles)+'" aria-label="จำนวนที่เข้าขั้นเริ่มต้น" style="width:110px"></td>'+
       '<td><input class="inp in" type="date" data-b="'+i+'.start" value="'+esc(b.start)+'" aria-label="วันเริ่ม" style="width:150px"></td>'+
       '<td class="res"><div class="r1">'+(o.bags>0?'ส่งมอบ <b>'+nf(Math.floor(o.bags))+'</b> ถุง · '+dl(o.readyFrom):'ยังไม่ถึงขั้นที่ 16')+'</div><div class="r2">แม่พันธุ์ '+nf(Math.round(o.stages['10A'].total-o.stages['10A'].lost))+' ขวด</div></td>'+
       '<td>'+(pb.length?'<span class="pill '+(bad?'bad':'warn')+'">'+pb.length+' จุด</span>':'<span class="pill ok">ปกติ</span>')+'</td>'+
       '<td class="c"><button class="iconbtn danger" type="button" data-del="'+i+'" aria-label="ลบ Batch">'+ICON.del+'</button></td></tr>';}).join(''):'<tr><td colspan="10" class="empty">ยังไม่มี Batch — กด "เพิ่ม Batch"</td></tr>')+'</tbody></table></div></section>';
  h+='<div class="cards">'+
     card('Batch ที่แสดง', vb.length+'<small>Batch</small>', 'จำนวนที่เข้ารวม '+nf(bottles)+' (นับที่ขั้นเริ่มของแต่ละ Batch)','')+
     card('แม่พันธุ์ขั้นที่ 10A', nf(Math.round(mother))+'<small>ขวด</small>', 'เก็บไว้กลับไปขั้นที่ 6','')+
     card('ส่งมอบเกษตรกร (ขั้นที่ 16)', nf(Math.floor(bags))+'<small>ถุง</small>', rf!=null?'ส่งมอบ '+dl(rf)+' – '+dl(rt):'ยังไม่ถึงขั้นที่ 16', bags>0?'good':'')+
     card('คาดว่าเสียจากย้ายไม่ทัน', nf(Math.round(lost))+'<small>ขวด</small>', (lateN?lateN+' จุดย้ายไม่ทัน':'ย้ายทันทุกจุด')+' · คนไม่พอ '+shortN+' วัน', lost>0?'bad':(shortN?'warn':'good'))+'</div>';
  h+=probsHtml();
  h+=planViewTabs();
  if(view.planView==='cal') h+=calHtml(vb); else if(view.planView==='fix') h+='<div id="pl-fix-host"><p class="muted">กำลังโหลด…</p></div>'; else {
  h+='<div class="pl-sechead"><div><h2>ตารางแผนการผลิต</h2><div class="sub">ติดตามจำนวน วันย้าย และกำลังคนในแต่ละขั้น</div></div>'+
     '<div class="tgroup"><span class="tlabel">แถวรายวัน</span><span class="seg dark"><button type="button" data-all="0" class="'+(view.all?'':'on')+'">ย่อ</button><button type="button" data-all="1" class="'+(view.all?'on':'')+'">กางทุก Batch</button></span></div></div>';
  h+='<div class="toolbar"><div class="tgroup"><span class="tlabel">ช่วงเวลา</span><input class="inp" type="date" data-v="from" value="'+esc(view.from)+'" aria-label="ตั้งแต่"><span class="tlabel">ถึง</span><input class="inp" type="date" data-v="to" value="'+esc(view.to)+'" aria-label="ถึง">'+
     '<label class="chip"><input type="checkbox" data-v="only" '+(view.only?'checked':'')+'>เฉพาะขั้นที่มีงานในช่วงนี้</label>'+(rangeOn()?'<button class="btn sm" type="button" id="clrR">ล้างช่วง</button>':'')+'</div>'+
     '<div class="tgroup pl-mleg"><i class="sw ms"></i>ค่า Master ของแต่ละขั้น · '+((RO()||!CLOUD.canMaster)?'กดเพื่อดู':'กดเพื่อแก้')+'</div></div>';
  h+='<div class="gridwrap"><table class="g" id="grid">'+gridHead(st)+gridBody(st,vb)+'</table></div>';
  h+='<div class="legend"><span><i class="sw late"></i>ย้ายหลังวันหมดอายุ ในห้อง LAB (รอด '+Math.round(S.g.lateSurv*100)+'%)</span><span><i class="sw latew"></i>ย้ายหลังวันหมดอายุ นอก LAB (แจ้งเตือน)</span></div>';
  }
  $('pl-root').innerHTML=h;
  $('addB').addEventListener('click',function(){var n=S.batches.length+1, last=S.batches[S.batches.length-1]; S.batches.push({id:'xx'+n, sp:last?last.sp:'', from:last&&last.from?last.from:'1', subEnd:last&&last.subEnd?last.subEnd:'9', bottles:last?last.bottles:2000, start:last?TC.fromDay(TC.toDay(last.start)+7):TC.fromDay(Math.floor(Date.now()/864e5)), show:true}); refresh();});
  if($('clrR')) $('clrR').addEventListener('click',function(){view.from='';view.to='';render();});
  var pt=$('probsTog'); if(pt) pt.addEventListener('click',function(){view.probsOpen=!view.probsOpen; render();});
  document.querySelectorAll('[data-goto]').forEach(function(b){b.addEventListener('click',function(){gotoStage(b.dataset.goto)})});
  document.querySelectorAll('[data-all]').forEach(function(b){b.addEventListener('click',function(){view.all=b.dataset.all==='1'; view.open={}; render();})});
  document.querySelectorAll('[data-caret]').forEach(function(b){b.addEventListener('click',function(){var i=b.dataset.caret; view.open[i]=!isOpen(i); render();})});
  document.querySelectorAll('[data-stage]').forEach(function(b){b.addEventListener('click',function(){editStage(b.dataset.stage)})});
  document.querySelectorAll('[data-del]').forEach(function(b){b.addEventListener('click',function(){armDelete(b,function(){S.batches.splice(+b.dataset.del,1); view.open={}; refresh();})})});
  wireCal();
}
/* ---------- calendar view of the plan (read-only; the table above stays the editing surface) ---------- */
/* bridge for planning-solver.js (the "แก้ปัญหา" tab, lazy-loaded) */
function missingPerms(ops){
  var m={}; (ops||[]).forEach(function(o){
    if(o.op==='batch'&&!CLOUD.canPlan) m['แก้แผนการผลิต (Batch)']=1;
    else if(o.op==='cap'&&!CLOUD.canMaster) m['แก้ค่ามาตรฐานการผลิต']=1;
    else if(o.op==='tick'&&!CLOUD.canLoad) m['จัดการภาระงาน']=1;
    else if(o.op==='newpeople'&&!(CLOUD.canLoad||CLOUD.canStaff)) m['จัดการภาระงาน หรือจัดการเจ้าหน้าที่']=1;
  }); return Object.keys(m);
}
function canApplyOps(ops){return !RO()&&!missingPerms(ops).length;}
window.pslPlanBridge={S:function(){return S}, R:function(){return R}, canEdit:function(){return !RO()}, canApply:canApplyOps, missingPerms:missingPerms, uid:uid, esc:esc, nf:nf, dl:dl,
  applyOps:function(ops){ if(RO()||!canApplyOps(ops)||!window.pslSolver) return; window.pslSolver.applyOps(S,ops,uid); refresh(); }};
var solverQ=null;
function loadSolver(cb){
  if(window.pslSolver) return cb();
  if(solverQ){solverQ.push(cb); return;}
  solverQ=[cb];
  var sc=document.createElement('script'); sc.src='planning-solver.js?v='+Date.now();
  sc.onload=function(){var q=solverQ; solverQ=null; q.forEach(function(f){f()});};
  sc.onerror=function(){solverQ=null; var h=$('pl-fix-host'); if(h) h.innerHTML='<section class="panel"><div class="empty">โหลดส่วนแก้ปัญหาไม่สำเร็จ — ลองรีเฟรชหน้า</div></section>';};
  document.head.appendChild(sc);
}
function planViewTabs(){
  return '<div class="mini-tab-row" role="tablist"><button class="mini-tab" role="tab" data-pv="table" aria-selected="'+(view.planView!=='cal')+'">ตารางแผน</button><button class="mini-tab" role="tab" data-pv="cal" aria-selected="'+(view.planView==='cal')+'">ปฏิทิน</button><button class="mini-tab" role="tab" data-pv="fix" aria-selected="'+(view.planView==='fix')+'">แก้ปัญหา</button></div>';
}
function calData(vb){
  var map={}, lo=Infinity, hi=-Infinity, shortD={};
  vb.forEach(function(i){var bo=R.batches[i]; TC.STAGES.forEach(function(s){ bo.stages[s.k].rows.forEach(function(r){
    (map[r.d]=map[r.d]||[]).push({b:i,k:s.k,q:r.q,lost:r.lost,late:r.lateQ,exp:r.exp,who:r.whoList||[],wq:r.who||{}});
    if(r.d<lo)lo=r.d; if(r.d>hi)hi=r.d; }); }); });
  R.days.forEach(function(o){ if(o.short&&Object.keys(o.short).some(function(k){return o.short[k].why==='people'})) shortD[o.d]=1; });
  return {map:map,lo:lo,hi:hi,shortD:shortD};
}
function calHtml(vb){
  var D=calData(vb);
  if(!isFinite(D.lo)) return '<section class="panel pl-cal"><div class="empty">ยังไม่มีงานในแผน — เพิ่ม Batch หรือเลือกแสดง Batch ในรายการด้านบน</div></section>';
  var t0=new Date(D.lo*864e5), t1=new Date(D.hi*864e5), m0=t0.getUTCFullYear()*12+t0.getUTCMonth(), m1=t1.getUTCFullYear()*12+t1.getUTCMonth();
  if(view.calMonth==null||view.calMonth<m0||view.calMonth>m1) view.calMonth=m0;
  var y=Math.floor(view.calMonth/12), m=view.calMonth%12, d0=Math.round(Date.UTC(y,m,1)/864e5), n=new Date(Date.UTC(y,m+1,0)).getUTCDate(), lead=new Date(d0*864e5).getUTCDay();
  var h='<section class="panel pl-cal"><div class="panel-head"><div class="monthnav"><button class="iconbtn" type="button" id="cPrev" aria-label="เดือนก่อน" '+(view.calMonth<=m0?'disabled':'')+'>‹</button><b>'+MONF[m]+' '+y+'</b><button class="iconbtn" type="button" id="cNext" aria-label="เดือนถัดไป" '+(view.calMonth>=m1?'disabled':'')+'>›</button></div>'+
    '<span class="muted" style="font-size:12.5px">ตัวเลขในช่อง = ขั้นที่มีงานย้ายเข้า · จำนวนรวมทุก Batch ที่แสดง · กดวันที่เพื่อดูรายละเอียด</span></div>';
  h+='<div class="pl-cal-scroll"><div class="pl-cal-grid" role="grid">'+WD.map(function(w){return '<div class="pl-cal-wd" role="columnheader">'+w+'</div>'}).join('');
  for(var k=0;k<lead;k++) h+='<div class="pl-cal-cell blank"></div>';
  for(var k2=0;k2<n;k2++){
    var d=d0+k2, it=D.map[d]||[], byK={};
    it.forEach(function(x){var o=byK[x.k]=byK[x.k]||{q:0,late:0,lost:0,bs:[]}; o.q+=x.q; o.late+=x.late||0; o.lost+=x.lost||0; if(o.bs.indexOf(x.b)<0)o.bs.push(x.b);});
    var ks=TC.STAGES.map(function(s){return s.k}).filter(function(k){return byK[k]}), cls='pl-cal-cell'+(TC.isWork(S.g,d)?'':' off')+(it.length?' has':'')+(view.calDay===d?' sel':'')+(D.shortD[d]?' short':'');
    h+='<div class="'+cls+'" role="gridcell" tabindex="0" data-cald="'+d+'" aria-label="'+dl(d)+(it.length?' · '+ks.length+' ขั้นที่มีงาน':'')+'"><div class="pl-cal-no">'+(k2+1)+(D.shortD[d]?'<i class="pl-cal-dot" title="คนไม่พอ มีงานค้างไปวันถัดไป"></i>':'')+'</div>'+
      ks.slice(0,4).map(function(k){var o=byK[k], c=o.lost>0.5?' lost':o.late>0.5?' late':''; return '<span class="pl-cal-chip'+c+'" title="ขั้นที่ '+k+' '+esc(TC.BYK[k].name)+' · '+nf(o.q)+' '+TC.BYK[k].unit+' · '+o.bs.map(function(i){return esc(S.batches[i].id||('Batch '+(i+1)))}).join(', ')+(o.lost>0.5?' · เสีย '+nf(o.lost):'')+'"><b>'+k+'</b> '+nf(o.q)+'</span>'}).join('')+
      (ks.length>4?'<span class="pl-cal-more">+'+(ks.length-4)+' ขั้น</span>':'')+'</div>';
  }
  h+='</div></div><div class="legend"><span><i class="sw ms"></i>มีงานย้ายเข้า</span><span><i class="sw late"></i>ย้ายหลังวันหมดอายุ (มีขวดเสีย)</span><span><i class="sw latew"></i>ย้ายหลังวันหมดอายุ นอก LAB</span><span><i class="sw" style="background:var(--pl-off)"></i>วันหยุด</span><span><i class="pl-cal-dot"></i>คนไม่พอ</span></div></section>';
  if(view.calDay!=null) h+=calDetail(D,view.calDay);
  return h;
}
function calDetail(D,d){
  var it=(D.map[d]||[]).slice().sort(function(a,b){return TC.BYK[a.k].i-TC.BYK[b.k].i||a.b-b.b});
  var h='<section class="panel pl-cal-detail"><div class="panel-head"><h2>'+dl(d)+'</h2><span class="muted" style="font-size:12.5px">'+(TC.isWork(S.g,d)?'':'วันหยุด · ')+it.length+' รายการ</span></div>';
  if(!it.length) return h+'<div class="empty">ไม่มีงานย้ายเข้าในวันนี้</div></section>';
  h+='<div class="tw"><table class="t"><thead><tr><th>ขั้นตอน</th><th>Batch</th><th class="r">จำนวน</th><th class="r">เสีย</th><th>หมดอายุ</th><th>คน</th></tr></thead><tbody>'+
    it.map(function(x){var s=TC.BYK[x.k], b=S.batches[x.b]; return '<tr><td><b>ขั้นที่ '+x.k+'</b> · '+esc(s.name)+'</td><td>'+esc(b.id||('Batch '+(x.b+1)))+'</td><td class="r">'+nf(x.q)+' '+s.unit+'</td><td class="r">'+(x.lost>0.5?'<span style="color:var(--pl-bad);font-weight:600">'+nf(x.lost)+'</span>':'—')+'</td><td>'+(x.exp!=null?dl(x.exp)+(x.late>0.5?' <span class="pill bad">เลยกำหนด</span>':''):'—')+'</td><td>'+(x.who.length?x.who.map(nm).map(esc).join(', '):'—')+'</td></tr>';}).join('')+'</tbody></table></div></section>';
  return h;
}
function wireCal(){
  document.querySelectorAll('[data-pv]').forEach(function(b){b.addEventListener('click',function(){view.planView=b.dataset.pv; render();})});
  if(view.planView==='fix'){ loadSolver(function(){ var h=$('pl-fix-host'); if(h&&window.pslSolver) window.pslSolver.mount(h); }); return; }
  if(view.planView!=='cal') return;
  var vb=visBatches(), D=calData(vb);
  function step(dm){view.calMonth+=dm; render();}
  if($('cPrev')) $('cPrev').addEventListener('click',function(){step(-1)});
  if($('cNext')) $('cNext').addEventListener('click',function(){step(1)});
  document.querySelectorAll('[data-cald]').forEach(function(c){
    function pick(){var d=+c.dataset.cald; view.calDay=(view.calDay===d?null:d); render();}
    c.addEventListener('click',pick);
    c.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault(); pick();}});
  });
}
function card(k,v,s,cls){return '<div class="card '+(cls||'')+'"><div class="k">'+k+'</div><div class="v">'+v+'</div><div class="s">'+s+'</div></div>'}
function probsHtml(){
  var P=R.problems.slice().sort(function(a,b){return (a.sev==='bad'?0:1)-(b.sev==='bad'?0:1)});
  if(!P.length) return '<div class="probs"><div class="probs-head"><span class="pico ok">'+ICON.warn+'</span><span class="ttl">ปัญหาที่จะเกิด</span><span class="pill ok">ไม่พบปัญหา</span><span class="muted">ทุกขั้นย้ายทันวันหมดอายุ และคนพอทุกวัน</span></div></div>';
  var bad=P.filter(function(p){return p.sev==='bad'}).length, warn=P.length-bad, open=view.probsOpen;
  function row(p){
    var t=String(p.text||''), c=t.indexOf(': '), tag=c>0?t.slice(0,c):'', body=c>0?t.slice(c+2):t;
    return '<li class="prow '+p.sev+'">'+(tag?'<span class="ptag">'+esc(tag)+'</span>':'')+'<span class="ptx">'+esc(body)+'</span>'+
      (p.k&&TC.BYK[p.k]?'<button class="pgo" type="button" data-goto="'+esc(p.k)+'">ไปยังขั้นที่ '+esc(p.k)+' →</button>':'')+'</li>';
  }
  return '<div class="probs"><div class="probs-head"><span class="pico">'+ICON.warn+'</span><span class="ttl">ปัญหาที่จะเกิด</span>'+(bad?'<span class="pill bad">ร้ายแรง '+bad+'</span>':'')+(warn?'<span class="pill warn">เตือน '+warn+'</span>':'')+
    (P.length>1?'<button class="chev" type="button" id="probsTog" aria-expanded="'+open+'">'+(open?'ย่อรายการ ‹':'ดูทั้งหมด '+P.length+' รายการ ›')+'</button>':'')+'</div>'+
    '<ul class="plist">'+(open?P:P.slice(0,1)).map(row).join('')+'</ul></div>';
}
function gotoStage(k){
  view.planView='table';
  if(visStages().every(function(s){return s.k!==k})){view.only=false;} 
  render();
  var th=document.querySelector('#grid th[data-k="'+k+'"]'), gw=document.querySelector('.gridwrap'); if(!th||!gw) return;
  var stick=0; document.querySelectorAll('#grid thead tr.h1 th.slh').forEach(function(x){stick+=x.offsetWidth});
  gw.scrollLeft=Math.max(0,th.offsetLeft-stick-8);
  gw.scrollIntoView({behavior:'smooth',block:'start'});
  th.classList.add('flash'); setTimeout(function(){th.classList.remove('flash')},1600);
}
function isOpen(i){return view.open[i]!=null?view.open[i]:view.all}
function gridHead(st){
  var h1='<tr class="h1"><th class="sl sl0 slh" colspan="3" style="width:266px"><div class="sth bth"><b>Batch</b>'+ICON.pin+'</div></th>',
      h2='<tr class="h2"><th class="sl sl0 slh" colspan="3" style="width:266px"><div class="mlab"><b>ค่ามาตรฐานการผลิต</b><small>ปรับค่า Master เพื่อคำนวณแผนใหม่ทุก Batch</small></div></th>',
      h3='<tr class="h3"><th class="sl sl0"></th><th class="sl sl1">Batch ID</th><th class="sl sl2">สายพันธุ์</th>';
  st.forEach(function(s){var c=colsOf(s.k);
    h1+='<th class="s0 e '+(s.zone==='out'?'zone-out':'')+'" colspan="'+c.length+'" data-k="'+s.k+'"><div class="sth"><span class="stno">'+s.k+'</span><span class="stt"><b>'+esc(s.name)+'</b><small>ขั้นที่ '+s.k+' · '+(s.zone==='out'?'นอก LAB':'ห้อง LAB')+'</small></span><button class="edit" type="button" data-stage="'+s.k+'" aria-label="แก้ค่า Master ขั้นที่ '+s.k+'" title="แก้ค่า Master">'+ICON.edit+'</button></div></th>';
    h2+='<th class="s0 e" colspan="'+c.length+'"><button class="mread" type="button" data-stage="'+s.k+'" aria-label="แก้ค่า Master ขั้นที่ '+s.k+'">'+mRead(s.k).map(function(x){return typeof x==='string'?'<span>'+esc(x)+'</span>':'<span class="w">'+esc(x.t)+'</span>'}).join('')+'</button></th>';
    c.forEach(function(x,j){h3+='<th class="'+(j===0?'s0 ':'')+(j===c.length-1?'e ':'')+(x==='q'||x==='people'?'r':'')+'"'+(x==='exp'?' title="หมดอายุ = วันย้ายเข้าขั้นก่อนหน้า + Max"':x==='people'?' title="คน = จำนวนคนสูงสุดที่ทำพร้อมกันในวันเดียว (ผลัดกัน = จำนวนคนทั้งหมดที่ผลัดเข้ามาทำตลอดช่วง) · แถวย่อยบอกชื่อ"':'')+'>'+(x==='q'?'จำนวน ('+s.unit+')':x==='ready'?'ส่งมอบ (+'+(S.M['16'].days||0)+' วัน)':CL[x])+'</th>'});
  });
  return '<thead>'+h1+'</tr>'+h2+'</tr>'+h3+'</tr></thead>';
}
function lateCls(s){var src=TC.PREV[s.k]; return TC.BYK[src].zone==='lab'?'late':'latew';}
function gridBody(st,vb){
  var h='<tbody>';
  if(!vb.length) return h+'<tr><td colspan="99" class="empty">ไม่มี Batch ที่แสดง — ติ๊ก "แสดง" ในรายการ Batch</td></tr></tbody>';
  vb.forEach(function(i){
    var b=S.batches[i], o=R.batches[i], open=isOpen(i);
    h+='<tr class="sum"><td class="sl sl0 c"><button class="caret" type="button" data-caret="'+i+'" aria-expanded="'+open+'" aria-label="แถวรายวันของ '+esc(b.id)+'">'+(open?'⌄':'›')+'</button></td><td class="sl sl1">'+esc(b.id)+'</td><td class="sl sl2" title="'+esc(b.sp)+'">'+esc(b.sp)+'</td>';
    st.forEach(function(s){
      var x=o.stages[s.k], dim=rangeOn()&&!inRange(x.start,x.end)?' dim':'';
      var cc=colsOf(s.k); cc.forEach(function(c,j){
        var cls=(j===0?'s0 ':'')+(j===cc.length-1?'e ':'')+dim, v='', tt='';
        if(c==='q'){v=x.rows.length?nf(x.total):'—'; if(x.lost>0.5)v+='<span class="lost" title="คาดว่าเสียจากย้ายไม่ทัน">เสีย '+nf(Math.round(x.lost))+'</span>'; else if(x.lateQ) v+='<span class="flag" title="ย้ายไม่ทัน '+nf(x.lateQ)+'">!</span>'; cls+=' r';}
        else if(c==='exp') v=dt(x.exp);
        else if(c==='move'){v=x.rows.length?dr(x.start,x.end)+'<small class="dd">'+x.rows.length+' วัน</small>':'—'; if(x.lateQ){cls+=' '+lateCls(s); tt='ย้ายไม่ทัน '+nf(x.lateQ)+' (ช้าสุด '+x.lateD+' วัน)';}}
        else if(c==='people'){v=x.people?(x.peakPeople||x.people)+' คน'+(x.people>(x.peakPeople||0)?'<small class="dd">ผลัดกัน '+x.people+' คน</small>':''):'—'; cls+=' r'; tt=Object.keys(x.who||{}).map(function(w){return nm(+w)+' '+nf(x.who[w])}).join(', ');}
        else if(c==='to') v=x.rows.length&&(x.to10A+x.to10B)>0.5?'10A '+nf(Math.round(x.to10A))+' / 10B '+nf(Math.round(x.to10B)):'—';
        else if(c==='ready') v=o.readyFrom!=null?ds(o.readyFrom)+' – '+ds(o.readyTo):'—';
        h+='<td class="'+cls+'"'+(tt?' title="'+esc(tt)+'"':'')+'>'+v+'</td>';
      });
    });
    h+='</tr>';
    if(!open) return;
    for(var r=0;r<o.maxRows;r++){
      h+='<tr class="sub"><td class="sl sl0"></td><td class="sl sl1">แถว '+(r+1)+'</td><td class="sl sl2"></td>';
      st.forEach(function(s){
        var x=o.stages[s.k], row=x.rows[r], dim=row&&rangeOn()&&!inRange(row.d,row.d)?' dim':'';
        var cc=colsOf(s.k); cc.forEach(function(c,j){
          var cls=(j===0?'s0 ':'')+(j===cc.length-1?'e ':'')+dim, v='', tt='';
          if(!row){h+='<td class="'+cls+' na"></td>';return;}
          if(c==='q'){v=nf(row.q); if(row.lost>0.5) v+='<span class="lost">เสีย '+nf(Math.round(row.lost))+'</span>'; cls+=' r';}
          else if(c==='exp') v=dt(row.exp);
          else if(c==='move'){v=dt(row.d); if(row.lateQ){cls+=' '+lateCls(s); tt='เลยวันหมดอายุ '+row.lateD+' วัน ('+nf(row.lateQ)+')';} else if(row.wait>0) tt='รอคิว '+row.wait+' วัน (พร้อมย้ายตั้งแต่ '+ds(row.ready)+')';}
          else if(c==='people'){v=row.whoList.map(nm).join(', '); cls+=' who'; tt=row.whoList.map(function(w){return nm(w)+' '+nf(row.who[w])}).join(', ');}
          else if(c==='to') v=!(row.to10A>0.5||row.to10B>0.5)?'—':row.to10A>0.5&&row.to10B>0.5?'10A '+nf(Math.round(row.to10A))+' / 10B '+nf(Math.round(row.to10B)):row.to10A>0.5?'10A':'10B';
          else if(c==='ready') v=ds(row.d+(+S.M['16'].days||0));
          h+='<td class="'+cls+'"'+(tt?' title="'+esc(tt)+'"':'')+'>'+v+'</td>';
        });
      });
      h+='</tr>';
    }
  });
  return h+'</tbody>';
}

/* ---------- staff page ---------- */
function zoneStages(z){return TC.STAGES.filter(function(s){return s.zone===z}).map(function(s){return s.k});}
function personUtil(i){var pl=R.pload[i]||{}, ks=Object.keys(pl), sum=0; ks.forEach(function(d){sum+=pl[d].frac}); return {days:ks.length, avg:ks.length?sum/ks.length:0};}
/* ---------- staff accounts: lab_staff of this BU via plan_* RPCs (migration 0028) ----------
   An S.staff entry with .email is linked to a real account (name/team/active come from the database);
   entries without .email are names that exist only in this plan (samples / "คนใหม่") until registered. */
var BU=(window.FLOW_CONFIG&&window.FLOW_CONFIG.bu)||'BU102', ACC={status:'idle', list:[], msg:''};
function canManage(){return !!(window.pslCan&&window.pslCan('plan_edit',BU));}
function signedIn(){return !!(window.pslIsSignedIn&&window.pslIsSignedIn());}
function teamOfAcct(t){return (t||[]).indexOf('lab')>=0?'lab':'out';}
function stagesForTeams(t){t=t||[]; var a=[]; if(t.indexOf('lab')>=0)a=a.concat(zoneStages('lab')); if(t.indexOf('prod')>=0)a=a.concat(zoneStages('out')); return a;}
function personStages(p){var t=p.acct&&p.acct.teams; return t&&t.indexOf('lab')>=0&&t.indexOf('prod')>=0?TC.STAGES.map(function(s){return s.k}):zoneStages(p.team);}
function teamText(t){return (t||[]).map(function(x){return x==='lab'?'LAB':'Production'}).join(' / ')||'—';}
function errText(x){return (x&&(x.message||x.details))||'เกิดข้อผิดพลาด';}
function missingFn(x){return !!x&&(x.code==='PGRST202'||x.code==='42883'||/could not find the function/i.test(x.message||''));}
function rpc(fn,args){return Promise.resolve(window.sb.rpc(fn,args)).then(function(r){if(r&&r.error) throw r.error; return r?r.data:null;});}
function loadAccounts(){
  if(!window.sb||!signedIn()){ACC.status='signedout'; afterAcc(); return;}
  if(!canManage()){ACC.status='noperm'; afterAcc(); return;}
  ACC.status='loading'; afterAcc();
  rpc('plan_staff_list',{p_bu:BU}).then(function(list){ACC.list=list||[]; ACC.status='ok'; syncStaff(); afterAcc();},
    function(x){ACC.status=missingFn(x)?'missing':'error'; ACC.msg=errText(x); afterAcc();});
}
function afterAcc(){ if(page==='staff') renderStaff(); }
function syncStaff(){
  ACC.list.forEach(function(a){
    var em=String(a.email||'').toLowerCase(), p=S.staff.filter(function(x){return x.email===em})[0];
    if(!p){p={id:uid(), email:em, name:a.name, team:teamOfAcct(a.teams), stages:stagesForTeams(a.teams), pct:100, speed:{}, leave:[]}; S.staff.push(p);}
    p.name=a.name; p.off=!a.is_active;
    p.acct={position:a.position||'', teams:a.teams||[], active:!!a.is_active, hasAccount:!!a.has_account};
  });
  S.staff.forEach(function(p){ if(p.email&&!ACC.list.some(function(a){return String(a.email).toLowerCase()===p.email})){ delete p.email; delete p.acct; p.off=false; } });
  recalc();
}
function accNote(){
  var st=ACC.status;
  if(st==='ok') return '';
  if(st==='loading'||st==='idle') return '<div class="acc-note">กำลังโหลดรายชื่อเจ้าหน้าที่จากระบบ…</div>';
  if(st==='signedout') return '<div class="acc-note">เข้าสู่ระบบ (ปุ่มมุมขวาบน) ด้วยบัญชีที่มีสิทธิ์ <b>แก้แผนการผลิต / จัดการเจ้าหน้าที่</b> เพื่อเพิ่มเจ้าหน้าที่ แก้อีเมล ชื่อ ตำแหน่ง และทีม — ตอนนี้แสดงรายชื่อที่จำไว้ในเบราว์เซอร์นี้</div>';
  if(st==='noperm') return '<div class="acc-note w">บัญชีนี้ยังไม่มีสิทธิ์ "แก้แผนการผลิต / จัดการเจ้าหน้าที่" ของ '+esc(BU)+' — ให้ Admin เพิ่ม Role "ผู้จัดการแผน" ให้ในหน้าจัดการผู้ใช้</div>';
  if(st==='missing') return '<div class="acc-note w">ฐานข้อมูลยังไม่พร้อม: ยังไม่ได้รัน migration 0028 (plan_staff) บน Supabase</div>';
  return '<div class="acc-note w">โหลดรายชื่อเจ้าหน้าที่ไม่สำเร็จ: '+esc(ACC.msg)+'</div>';
}
function editAccount(i,zone){
  var p=i>=0?S.staff[i]:null, oldEmail=p&&p.email?p.email:null, a=(p&&p.acct)||{};
  var teams=oldEmail?(a.teams||[]):[(p?p.team:zone)==='out'?'prod':'lab'];
  var body='<div class="fgrid">'+
    '<label class="field"><span class="lab">ชื่อพนักงาน</span><input class="inp in" type="text" id="ac_name" maxlength="120" value="'+esc(p?p.name:'')+'"></label>'+
    '<label class="field"><span class="lab">อีเมล (ไม่บังคับ)</span><input class="inp in" type="email" id="ac_email" autocomplete="off" value="'+esc(oldEmail||'')+'" placeholder="name@precise.co.th"><span class="hint">เว้นว่าง = เป็นรายชื่อในแผนเท่านั้น · ถ้าใส่ อีเมลใช้ระบุตัวเจ้าหน้าที่ในแผน ไม่มีผลกับการเข้าระบบ (ต้องให้ Admin สร้างบัญชีเว็บ + กำหนด Role ให้อีเมลนี้)'+(oldEmail?' · เจ้าหน้าที่ที่ลงทะเบียนแล้วต้องมีอีเมล':'')+'</span></label>'+
    '<label class="field"><span class="lab">ตำแหน่ง</span><input class="inp in" type="text" id="ac_pos" maxlength="80" value="'+esc(a.position||(p&&p.position)||'')+'" placeholder="เช่น หัวหน้าห้องทดลอง"><span class="hint">เว้นว่าง = แสดงชื่อทีม</span></label>'+
    '<div class="field"><span class="lab">ทีม</span><div class="chkrow"><label class="chip"><input type="checkbox" id="ac_lab"'+(teams.indexOf('lab')>=0?' checked':'')+'>LAB</label><label class="chip"><input type="checkbox" id="ac_prod"'+(teams.indexOf('prod')>=0?' checked':'')+'>Production</label></div><span class="hint">ในแผน LAB = ทีมห้อง LAB, Production = ทีมนอก LAB (ไม่ผูกกับสิทธิ์เข้าระบบ)</span></div>'+
    (oldEmail?'<div class="field"><span class="lab">สถานะ</span><label class="chip"><input type="checkbox" id="ac_active"'+(a.active!==false?' checked':'')+'>ใช้งานอยู่</label><span class="hint">ปิดใช้งาน = ไม่ถูกจัดงานในแผน</span></div>':'')+
    '</div>'+(p&&!oldEmail?'<p class="note">ลงทะเบียน "'+esc(p.name)+'" เป็นเจ้าหน้าที่ในแผน — ขั้นที่ทำได้ เวลา % และวันลาในแผนยังเหมือนเดิม</p>':'');
  var title=oldEmail?'แก้ไขเจ้าหน้าที่':p?'ลงทะเบียนเจ้าหน้าที่':'เพิ่มเจ้าหน้าที่';
  openModal(title,body,function(){
    var em=$('ac_email').value.trim().toLowerCase(), name=$('ac_name').value.trim(), pos=$('ac_pos').value.trim(), tm=[];
    if($('ac_lab').checked) tm.push('lab'); if($('ac_prod').checked) tm.push('prod');
    if(!name) return 'กรอกชื่อพนักงาน';
    if(em&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return 'กรอกอีเมลให้ถูกต้อง';
    if(oldEmail&&!em) return 'เจ้าหน้าที่ที่ลงทะเบียนแล้วต้องมีอีเมล';
    if(!tm.length) return 'เลือกทีมอย่างน้อย 1 ทีม';
    var active=$('ac_active')?$('ac_active').checked:true;
    if(!em){ /* ไม่มีอีเมล = รายชื่อในแผนเท่านั้น ไม่เรียก RPC */
      var nt0=teamOfAcct(tm);
      if(!p){p={id:uid(), name:name, team:nt0, stages:stagesForTeams(tm), pct:100, speed:{}, leave:[]}; S.staff.push(p);}
      else if(nt0!==p.team){p.team=nt0; p.stages=stagesForTeams(tm); p.speed={};}
      p.name=name; p.position=pos; save(); return null;
    }
    return rpc('plan_save_staff',{p_bu:BU,p_old_email:oldEmail,p_email:em,p_name:name,p_position:pos,p_teams:tm,p_active:active}).then(function(){
      // link the plan entry right away (loadAccounts below refreshes has_account from the web accounts)
      if(!p){p={id:uid(), name:name, team:teamOfAcct(tm), stages:stagesForTeams(tm), pct:100, speed:{}, leave:[]}; S.staff.push(p);}
      var nt=teamOfAcct(tm), teamsChanged=String((a.teams||[]).slice().sort())!==String(tm.slice().sort());
      if(oldEmail&&teamsChanged){p.team=nt; p.stages=stagesForTeams(tm); p.speed={};}
      else if(!oldEmail&&nt!==p.team){p.team=nt; p.stages=stagesForTeams(tm); p.speed={};}
      p.email=em; p.name=name; p.off=!active; p.acct={position:pos, teams:tm, active:active, hasAccount:!!a.hasAccount};
      oldEmail=em; a=p.acct; save();
    }).then(function(){ loadAccounts(); return null; }, function(x){ loadAccounts(); return errText(x); });
  },oldEmail?'บันทึก':p?'ลงทะเบียน':'เพิ่มเจ้าหน้าที่');
}
function renderStaff(){
  var man=ACC.status==='ok';
  var h='<div class="page-head"><div><h1 class="page-title">เจ้าหน้าที่</h1><p class="page-sub">เจ้าหน้าที่ LAB / Production ของ '+esc(BU)+' — เพิ่มและแก้ชื่อ (อีเมลไม่บังคับ) ตำแหน่ง ทีม ได้ที่นี่ · รายชื่อนี้ใช้จัดงานในแผนเท่านั้น ไม่มีผลกับการเข้าระบบ (การเข้าระบบ/สิทธิ์ ให้ Admin สร้างบัญชีและกำหนด Role) · ขั้นที่ทำได้ เวลา % ความเร็ว และวันลา ใช้จัดงานในแผน</p></div></div>'+accNote();
  ['lab','out'].forEach(function(z){
    var list=S.staff.map(function(p,i){return {p:p,i:i}}).filter(function(x){return x.p.team===z});
    h+='<section class="panel"><div class="panel-head"><div><h2>'+(z==='lab'?'ทีมห้อง LAB':'ทีมนอก LAB (Production)')+' <span class="muted" style="font-weight:400">('+list.length+' คน)</span></h2><div class="sub">กดเลขขั้นเพื่อเปิด/ปิดว่าคนนี้ทำขั้นนั้นได้ · เวลา % = สัดส่วนเวลาที่ให้กับงานนี้ต่อวัน</div></div>'+
       (man?'<button class="btn primary" type="button" data-addp="'+z+'">'+ICON.plus+'เพิ่มเจ้าหน้าที่</button>':'')+'</div>'+
       '<div class="tw"><table class="t staff-tbl"><thead><tr><th>ชื่อ</th><th>สถานะ</th><th>ขั้นที่ทำได้</th><th class="r">เวลา %</th><th>ความเร็ว / วันลา</th><th>งานในแผน</th><th></th></tr></thead><tbody>'+
       (list.length?list.map(function(x){var p=x.p, i=x.i, a=p.acct||{}, u=personUtil(i), sp=Object.keys(p.speed||{}).filter(function(k){return +p.speed[k]>0}), lv=(p.leave||[]).filter(function(r){return r.from});
         var sub=p.email?esc((a.position||teamText(a.teams))+' · '+p.email):esc((p.position?p.position+' · ':'')+'ชื่อในแผนเท่านั้น');
         var acc=p.email?(a.active===false?'<span class="pill mute">ปิดใช้งาน</span>':'<span class="pill ok">ใช้งาน</span>')+(a.hasAccount?'<span class="muted">มีบัญชีเข้าระบบแล้ว</span>':'<span class="pill warn">ยังไม่มีบัญชีเว็บ</span>'):'<span class="pill warn">ยังไม่ลงทะเบียน</span>';
         var act=man?'<button class="linkbtn" type="button" data-pacc="'+i+'">'+(p.email?'แก้ไข':'ลงทะเบียน')+'</button>':'';
         return '<tr class="'+(p.off?'off':'')+'"><td><div class="pname">'+esc(p.name||'ไม่มีชื่อ')+'</div><div class="psub">'+sub+'</div></td>'+
         '<td><div class="acc">'+acc+act+'</div></td>'+
         '<td><div class="stchips">'+personStages(p).map(function(k){var on=(p.stages||[]).indexOf(k)>=0; return '<button type="button" class="stchip'+(on?' on':'')+'" data-tog="'+i+'.'+k+'" aria-pressed="'+on+'">'+k+'</button>'}).join('')+'</div></td>'+
         '<td class="r"><input class="inp in num pc" type="number" min="0" max="100" step="5" data-p="'+i+'.pct" value="'+(p.pct==null?100:p.pct)+'" aria-label="เวลา %"></td>'+
         '<td style="font-size:12.5px">'+(sp.length?'เร็วพิเศษ: '+sp.map(function(k){return 'ขั้น '+k+' '+nf(p.speed[k])}).join(', '):'<span class="muted">ความเร็วค่ากลาง</span>')+'<br>'+(lv.length?'ลา '+lv.length+' ช่วง':'<span class="muted">ไม่มีวันลา</span>')+' · <button class="linkbtn" type="button" data-pedit="'+i+'">แก้</button></td>'+
         '<td><div class="util">'+(p.off?'<span class="muted">ไม่จัดงาน (ปิดใช้งาน)</span>':u.days?'<span class="bar"><i style="width:'+Math.min(100,Math.round(u.avg*100))+'%"></i></span>'+u.days+' วัน · เฉลี่ย '+Math.round(u.avg*100)+'%':'<span class="muted">ไม่มีงาน</span>')+'</div></td>'+
         '<td class="c">'+(p.email?'':'<button class="iconbtn danger" type="button" data-pdel="'+i+'" aria-label="ลบ '+esc(p.name)+' ออกจากแผน">'+ICON.del+'</button>')+'</td></tr>';}).join(''):'<tr><td colspan="7" class="empty">ยังไม่มีคนในทีมนี้</td></tr>')+'</tbody></table></div></section>';
  });
  $('pl-root').innerHTML=h;
  document.querySelectorAll('[data-tog]').forEach(function(b){b.addEventListener('click',function(){var q=b.dataset.tog.split('.'), p=S.staff[+q[0]], a=p.stages||(p.stages=[]), j=a.indexOf(q[1]); if(j>=0)a.splice(j,1); else a.push(q[1]); refresh();})});
  document.querySelectorAll('[data-addp]').forEach(function(b){b.addEventListener('click',function(){editAccount(-1,b.dataset.addp)})});
  document.querySelectorAll('[data-pacc]').forEach(function(b){b.addEventListener('click',function(){editAccount(+b.dataset.pacc)})});
  document.querySelectorAll('[data-pedit]').forEach(function(b){b.addEventListener('click',function(){editPerson(+b.dataset.pedit)})});
  document.querySelectorAll('[data-pdel]').forEach(function(b){b.addEventListener('click',function(){armDelete(b,function(){S.staff.splice(+b.dataset.pdel,1); refresh();})})});
}
function editPerson(i){
  var p=S.staff[i], ZS=personStages(p), lv=(p.leave||[]).slice();
  function lvRows(){return lv.map(function(r,j){return '<div class="lvrow"><input class="inp in" type="date" data-lf="'+j+'" value="'+esc(r.from)+'" aria-label="ลาตั้งแต่"><span class="muted">ถึง</span><input class="inp in" type="date" data-lt="'+j+'" value="'+esc(r.to||r.from)+'" aria-label="ลาถึง"><button class="iconbtn danger" type="button" data-lx="'+j+'" aria-label="ลบช่วงลา">✕</button></div>'}).join('')||'<p class="muted" style="margin:0 0 6px">ยังไม่มีวันลา</p>';}
  var linked=!!p.email;
  var body='<div class="fgrid"><label class="field"><span class="lab">ชื่อ</span><input class="inp in" type="text" id="pe_name" value="'+esc(p.name)+'"'+(linked?' disabled':'')+'>'+(linked?'<span class="hint">ชื่อ/ทีมแก้ที่ "แก้ไขบัญชี"</span>':'')+'</label>'+
    (linked?'':'<label class="field"><span class="lab">ทีม</span><select class="inp" id="pe_team"><option value="lab"'+(p.team==='lab'?' selected':'')+'>ห้อง LAB</option><option value="out"'+(p.team==='out'?' selected':'')+'>นอก LAB</option></select><span class="hint">ย้ายทีมแล้วขั้นที่ทำได้จะตั้งเป็นทุกขั้นของทีมใหม่</span></label>')+'</div>'+
    '<div class="section-label">ความเร็วรายคน (เว้นว่าง = ใช้ค่ากลางของขั้น)</div><div class="fgrid">'+ZS.map(function(k){return '<label class="field"><span class="lab">ขั้นที่ '+k+'</span><span class="unitwrap"><input class="inp in num" type="number" min="0" step="any" data-sp="'+k+'" value="'+(p.speed&&+p.speed[k]>0?p.speed[k]:'')+'" placeholder="'+S.M[k].prod+'"><span class="u">/วัน</span></span></label>'}).join('')+'</div>'+
    '<div class="section-label">วันลา / วันไม่อยู่</div><div id="lvbox">'+lvRows()+'</div><button class="btn sm" type="button" id="lvadd">'+ICON.plus+'เพิ่มช่วงวันลา</button>';
  openModal('แก้ข้อมูล '+(p.name||''),body,function(){
    var name=linked?p.name:$('pe_name').value.trim(); if(!name) return 'กรอกชื่อ';
    var bad=''; lv.forEach(function(r){if(!r.from) bad='กรอกวันที่เริ่มลาให้ครบ'; else if(r.to&&r.to<r.from) bad='วันสิ้นสุดลาต้องไม่ก่อนวันเริ่ม';}); if(bad) return bad;
    var sp={}; document.querySelectorAll('[data-sp]').forEach(function(el){if(el.value!==''&&+el.value>0) sp[el.dataset.sp]=+el.value;});
    var team=linked?p.team:$('pe_team').value;
    p.name=name; p.speed=team===p.team?sp:{}; if(team!==p.team){p.team=team; p.stages=zoneStages(team);} p.leave=lv.map(function(r){return {from:r.from,to:r.to||r.from}});
  });
  function bindLv(){
    document.querySelectorAll('[data-lf]').forEach(function(el){el.addEventListener('change',function(){lv[+el.dataset.lf].from=el.value; if(!lv[+el.dataset.lf].to) lv[+el.dataset.lf].to=el.value;})});
    document.querySelectorAll('[data-lt]').forEach(function(el){el.addEventListener('change',function(){lv[+el.dataset.lt].to=el.value;})});
    document.querySelectorAll('[data-lx]').forEach(function(el){el.addEventListener('click',function(){lv.splice(+el.dataset.lx,1); $('lvbox').innerHTML=lvRows(); bindLv();})});
  }
  bindLv();
  $('lvadd').addEventListener('click',function(){lv.push({from:'',to:''}); $('lvbox').innerHTML=lvRows(); bindLv(); var f=$('lvbox').querySelectorAll('input[type=date]'); if(f.length) f[f.length-2].focus();});
}

/* ---------- load page ---------- */
function renderLoad(){
  var h='<div class="page-head"><div><h1 class="page-title">ภาระงาน</h1><p class="page-sub">งานที่ระบบจัดให้แต่ละคน (รวมทุก Batch) และวันที่คนไม่พอ</p></div></div>';
  h+='<div class="mini-tab-row" role="tablist"><button class="mini-tab" role="tab" data-lt2="people" aria-selected="'+(view.loadTab==='people')+'">ตามคน (ปฏิทิน)</button><button class="mini-tab" role="tab" data-lt2="stage" aria-selected="'+(view.loadTab==='stage')+'">ตามวัน</button></div>';
  h+='<div id="loadPane"></div>';
  $('pl-root').innerHTML=h;
  document.querySelectorAll('[data-lt2]').forEach(function(b){b.addEventListener('click',function(){view.loadTab=b.dataset.lt2; renderLoad();})});
  if(view.loadTab==='stage') paneDays(); else panePeople();
}
function monthsWithWork(){var set={}; R.days.forEach(function(o){var t=new Date(o.d*864e5); set[t.getUTCFullYear()*12+t.getUTCMonth()]=1}); return Object.keys(set).map(Number).sort(function(a,b){return a-b});}
function panePeople(){
  var ms=monthsWithWork(), el=$('loadPane');
  if(!ms.length){el.innerHTML='<div class="panel empty">ยังไม่มีงานในแผน</div>';return;}
  if(view.month==null||ms.indexOf(view.month)<0) view.month=ms[0];
  var y=Math.floor(view.month/12), m=view.month%12, d0=Math.round(Date.UTC(y,m,1)/864e5), n=new Date(Date.UTC(y,m+1,0)).getUTCDate(), idx=ms.indexOf(view.month);
  var h='<section class="panel"><div class="panel-head"><div class="monthnav"><button class="iconbtn" type="button" id="mPrev" aria-label="เดือนก่อน" '+(idx<=0?'disabled':'')+'>‹</button><b>'+MONF[m]+' '+y+'</b><button class="iconbtn" type="button" id="mNext" aria-label="เดือนถัดไป" '+(idx>=ms.length-1?'disabled':'')+'>›</button></div><span class="muted" style="font-size:12.5px">ตัวเลขในช่อง = ขั้นที่ทำ · สีเข้ม = ใช้เวลามาก · วางเมาส์ดูจำนวน</span></div>';
  h+='<div class="tw"><table class="hm"><thead><tr><th class="nm">เจ้าหน้าที่</th>';
  for(var k=0;k<n;k++){var d=d0+k, wd=new Date(d*864e5).getUTCDay(); h+='<th>'+(k+1)+'<small>'+WD[wd]+'</small></th>';}
  h+='<th>รวมเดือนนี้</th></tr></thead><tbody>';
  ['lab','out'].forEach(function(z){
    var list=S.staff.map(function(p,i){return i}).filter(function(i){return S.staff[i].team===z});
    if(!list.length) return;
    h+='<tr class="team"><td class="nm" colspan="'+(n+2)+'">'+(z==='lab'?'ทีมห้อง LAB':'ทีมนอก LAB')+'</td></tr>';
    list.forEach(function(i){
      var p=S.staff[i], pl=R.pload[i]||{}, lv=(p.leave||[]).filter(function(r){return r.from}).map(function(r){return [TC.toDay(r.from),TC.toDay(r.to||r.from)]}), days=0, sum=0;
      h+='<tr><td class="nm">'+esc(p.name)+'</td>';
      for(var k=0;k<n;k++){var d=d0+k, x=pl[d], cls='d', txt='', tt=dl(d);
        if(lv.some(function(r){return d>=r[0]&&d<=r[1]})){cls+=' lv'; txt='ลา'; tt+=' · ลา';}
        else if(!TC.isWork(S.g,d)){cls+=' off'; tt+=' · วันหยุด';}
        if(x){days++; sum+=x.frac; var f=x.frac; cls+=f>=0.95?' l3':f>=0.5?' l2':' l1'; var ks=[]; x.items.forEach(function(it){if(ks.indexOf(it.k)<0)ks.push(it.k)}); txt=ks.join('/'); tt+=' · '+Math.round(f*100)+'% · '+x.items.map(function(it){return 'ขั้น '+it.k+' '+esc(S.batches[it.b]?S.batches[it.b].id:'')+' '+nf(it.q)}).join(', ');}
        h+='<td class="'+cls+'" title="'+tt+'">'+txt+'</td>';}
      h+='<td class="tot">'+(days?days+' วัน · '+Math.round(sum/days*100)+'%':'—')+'</td></tr>';
    });
  });
  h+='</tbody></table></div><div class="hmleg"><span><i style="background:var(--pl-heat1)"></i>น้อยกว่าครึ่งวัน</span><span><i style="background:var(--pl-heat2)"></i>ครึ่งวันขึ้นไป</span><span><i style="background:var(--pl-heat3)"></i>เต็มวัน</span><span><i style="background:var(--pl-leave)"></i>ลา</span><span><i style="background:var(--pl-off);border:1px solid var(--pl-line)"></i>วันหยุด</span></div></section>';
  // shortage this month
  var sh=R.days.filter(function(o){return o.d>=d0&&o.d<d0+n&&o.short&&Object.keys(o.short).some(function(k){return o.short[k].why==='people'})});
  h+='<section class="panel"><div class="panel-head"><h2>วันที่คนไม่พอในเดือนนี้</h2>'+(sh.length?'<span class="pill warn">'+sh.length+' วัน</span>':'<span class="pill ok">ไม่มี</span>')+'</div>'+
     (sh.length?'<div class="tw"><table class="t"><thead><tr><th>วันที่</th><th>งานที่ค้างไปวันถัดไป</th></tr></thead><tbody>'+sh.map(function(o){return '<tr><td>'+dl(o.d)+'</td><td>'+Object.keys(o.short).filter(function(k){return o.short[k].why==='people'}).map(function(k){return 'ขั้นที่ '+k+' '+nf(o.short[k].q)+' '+TC.BYK[k].unit}).join(' · ')+'</td></tr>'}).join('')+'</tbody></table></div>':'<p class="muted" style="margin:0">ทุกงานที่พร้อมย้ายมีคนทำในวันนั้น</p>')+'</section>';
  $('loadPane').innerHTML=h;
  if($('mPrev')) $('mPrev').addEventListener('click',function(){view.month=ms[idx-1]; panePeople();});
  if($('mNext')) $('mNext').addEventListener('click',function(){view.month=ms[idx+1]; panePeople();});
}
function paneDays(){
  var D=R.days, rows=D.filter(function(o){return !view.onlyShort||(o.short&&Object.keys(o.short).length)});
  var labN=S.staff.filter(function(p){return p.team==='lab'}).length, outN=S.staff.length-labN;
  var h='<div class="two"><section class="panel"><div class="panel-head"><h2>ห้อง LAB — คนที่ทำงานต่อวัน</h2></div><div class="chartbox" id="chLab"></div></section><section class="panel"><div class="panel-head"><h2>นอก LAB — คนที่ทำงานต่อวัน</h2></div><div class="chartbox" id="chOut"></div></section></div>';
  h+='<section class="panel"><div class="toolbar"><label class="chip"><input type="checkbox" data-v="onlyShort" '+(view.onlyShort?'checked':'')+'>เฉพาะวันที่มีงานค้าง</label><span class="muted" style="font-size:12.5px">'+rows.length+' วัน · ตัวเลข = คน (จำนวนที่ย้าย)</span></div><div class="tw" style="max-height:60vh;overflow:auto"><table class="t"><thead><tr><th>วันที่</th>'+TC.STAGES.map(function(s){return '<th class="r">'+s.k+'</th>'}).join('')+'<th class="r">คน LAB</th><th class="r">คนนอก LAB</th><th>งานค้าง</th></tr></thead><tbody>'+
     (rows.length?rows.map(function(o){var sk=o.short?Object.keys(o.short):[]; return '<tr class="'+(sk.length?'short':'')+'"><td style="white-space:nowrap">'+dl(o.d)+'</td>'+TC.STAGES.map(function(s){var x=o.st[s.k]; return '<td class="r" style="white-space:nowrap">'+(x?x.p+' <span class="muted">('+nf(x.q)+')</span>':'')+'</td>'}).join('')+'<td class="r"><b>'+o.labN+'</b>/'+labN+'</td><td class="r"><b>'+o.outN+'</b>/'+outN+'</td><td style="white-space:nowrap">'+sk.map(function(k){return k+': '+nf(o.short[k].q)+(o.short[k].why==='cap'?' (ติดคนสูงสุด/วัน)':'')}).join(', ')+'</td></tr>'}).join(''):'<tr><td colspan="19" class="empty">ไม่มีวัน</td></tr>')+'</tbody></table></div></section>';
  $('loadPane').innerHTML=h;
  bars($('chLab'),D,'labN',labN); bars($('chOut'),D,'outN',outN);
}
function bars(el,D,f,team){
  var pts=D.filter(function(o){return o[f]>0}); if(!pts.length){el.innerHTML='<p class="muted">ไม่มีงาน</p>';return;}
  var d0=pts[0].d, d1=pts[pts.length-1].d+1, W=Math.max(320,el.clientWidth||520), H=200, pl=32, pb=24, pt=14;
  var mx=Math.max(team,1)*1.12, X=function(d){return pl+(d-d0)/(d1-d0)*(W-pl-8)}, Y=function(v){return pt+(H-pt-pb)*(1-v/mx)}, bw=Math.max(1.2,(W-pl-8)/(d1-d0)-1), s='';
  for(var k=0;k<=4;k++){var v=Math.round(mx*k/4); s+='<line x1="'+pl+'" x2="'+(W-8)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="var(--pl-line-soft)"/><text x="'+(pl-6)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+v+'</text>';}
  pts.forEach(function(o){var v=o[f], sh=o.short&&Object.keys(o.short).some(function(k){return o.short[k].why==='people'&&o.short[k].z===(f==='labN'?'lab':'out')}); s+='<rect x="'+X(o.d)+'" y="'+Y(v)+'" width="'+bw+'" height="'+(Y(0)-Y(v))+'" fill="'+(sh?'var(--pl-warn)':'var(--pl-accent)')+'" rx="1"><title>'+dl(o.d)+': '+v+' คน'+(sh?' · มีงานค้าง':'')+'</title></rect>';});
  s+='<line x1="'+pl+'" x2="'+(W-8)+'" y1="'+Y(team)+'" y2="'+Y(team)+'" stroke="var(--pl-ink)" stroke-dasharray="5 4" stroke-width="1.2"/><text x="'+(W-10)+'" y="'+(Y(team)-5)+'" text-anchor="end">มีคน '+team+'</text>';
  var t=new Date(d0*864e5); t.setUTCDate(1); var stepM=Math.max(1,Math.ceil((d1-d0)/30.4/Math.max(2,Math.floor(W/70))));
  while(t.getTime()/864e5<=d1){var dd=Math.round(t.getTime()/864e5); if(dd>=d0&&t.getUTCMonth()%stepM===0) s+='<text x="'+X(dd)+'" y="'+(H-6)+'">'+MON[t.getUTCMonth()]+' '+String(t.getUTCFullYear()).slice(2)+'</text>'; t.setUTCMonth(t.getUTCMonth()+1);}
  el.innerHTML='<svg width="'+W+'" height="'+H+'" role="img" aria-label="คนที่ทำงานต่อวัน">'+s+'</svg><div class="hmleg"><span><i style="background:var(--pl-accent)"></i>งานเสร็จในวัน</span><span><i style="background:var(--pl-warn)"></i>คนไม่พอ มีงานค้างไปวันถัดไป</span></div>';
}

/* ---------- master page ---------- */
function renderMaster(){
  var g=S.g, h='<div class="page-head"><div><h1 class="page-title">ค่ามาตรฐานการผลิต</h1><p class="page-sub">ค่าเดียวกับหัวตารางในหน้าแผน Batch — แก้ที่ไหนก็ได้ผลเหมือนกัน</p></div></div>';
  h+='<section class="panel"><div class="panel-head"><h2>ตั้งค่าทั่วไป</h2></div><div class="fgrid">'+
    '<label class="field"><span class="lab">วันทำงาน</span><select class="inp" data-g="work"><option value="all"'+(g.work==='all'?' selected':'')+'>ทุกวัน</option><option value="sun"'+(g.work==='sun'?' selected':'')+'>หยุดวันอาทิตย์</option><option value="satsun"'+(g.work==='satsun'?' selected':'')+'>หยุดเสาร์–อาทิตย์</option></select><span class="hint">วันหยุดไม่จัดงานย้าย แต่ยังนับวันหมดอายุ</span></label>'+
    '<label class="field"><span class="lab">% รอดเมื่อย้ายหลังวันหมดอายุ (ห้อง LAB)</span><span class="unitwrap"><input class="inp in num" type="number" step="any" data-g="lateSurv" value="'+pct(g.lateSurv)+'"><span class="u">%</span></span><span class="hint">นอก LAB แจ้งเตือนอย่างเดียว ไม่หักจำนวน</span></label>'+
    '<div class="field"><span class="lab">จำนวนคน</span><span>ห้อง LAB '+S.staff.filter(function(p){return p.team==='lab'}).length+' คน · นอก LAB '+S.staff.filter(function(p){return p.team==='out'}).length+' คน</span><span class="hint"><button class="linkbtn" type="button" id="toStaff">จัดการรายชื่อในหน้าเจ้าหน้าที่</button></span></div>'+
    '</div></section>';
  var rows=TC.STAGES.map(function(s){
    var M=S.M[s.k], f=masterFields(s.k).map(function(x){return x[0]});
    function c(k,isPct){return '<td class="r">'+(f.indexOf(k)<0?'<span class="muted">—</span>':'<input class="inp in num" type="number" step="any" data-m="'+s.k+'.'+k+(isPct?'.p':'')+'" value="'+(isPct?pct(M[k]):(M[k]==null?'':M[k]))+'" aria-label="'+k+' ขั้นที่ '+s.k+'">')+'</td>';}
    var extra=s.k==='9'?'ไป 10B '+pct(M.rooting)+'% · ที่เหลือ 10A':s.k==='13'?M.groups+' กอ/ขวด × '+M.shoots+' ยอด/กอ ÷ '+M.spp+' ยอด/ต้น':(s.k==='14'||s.k==='15')?'อยู่ในถุง '+M.days+' วัน (ใช้เป็น Min/Max)':s.k==='16'?'ไม่มีกำหนดวัน — วันที่ในขั้นนี้คือวันส่งมอบ':s.k==='10A'?'ยังไม่จำลองรอบวนกลับขั้นที่ 6':'';
    return '<tr><td><b>'+s.k+'</b></td><td>'+esc(s.name)+'</td><td>'+(s.zone==='lab'?'LAB':'นอก LAB')+'</td>'+c('min')+c('max')+c('prod')+c('staff')+'<td class="r">'+(function(){var n=R.capN[s.k]; return '<span'+(n<+M.staff?' style="color:var(--pl-warn);font-weight:700"':'')+'>'+n+'</span>'})()+'</td>'+c('surv',1)+c('mult')+'<td style="font-size:12.5px">'+(extra?esc(extra)+' · ':'')+'<button class="linkbtn" type="button" data-stage="'+s.k+'">แก้ทั้งหมด</button></td></tr>';
  }).join('');
  h+='<section class="panel"><div class="panel-head"><h2>ค่าต่อขั้น</h2></div><div class="tw"><table class="t m-tbl"><thead><tr><th>ขั้น</th><th>ชื่อ</th><th>โซน</th><th class="r">Min วัน</th><th class="r">Max วัน</th><th class="r">ต่อคน/วัน</th><th class="r">คนสูงสุด/วัน</th><th class="r">มีคนทำได้</th><th class="r">% รอด</th><th class="r">Multi</th><th>ค่าเฉพาะขั้น</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<p class="note">Min/Max = จำนวนวันที่ขวดอยู่ในขั้นนั้นก่อนย้ายไปขั้นถัดไป · % รอด และ Multi คูณกับจำนวนที่ออกจากขั้นนั้น · ขั้นที่ 12 → 13 แปลงขวดเป็นต้นด้วย กอ/ขวด × ยอด/กอ ÷ ยอด/ต้น</p>'+
    '<div style="margin-top:12px"><button class="btn" type="button" id="reset">คืนค่าเริ่มต้นทั้งหมด</button></div></section>';
  $('pl-root').innerHTML=h;
  $('toStaff').addEventListener('click',function(){go('staff')});
  document.querySelectorAll('[data-stage]').forEach(function(b){b.addEventListener('click',function(){editStage(b.dataset.stage)})});
  $('reset').addEventListener('click',function(e){var b=e.target; if(!b.dataset.arm){b.dataset.arm='1'; b.textContent='กดอีกครั้งเพื่อยืนยัน (Batch และเจ้าหน้าที่จะกลับเป็นค่าเริ่มต้นด้วย)'; return;} S=TC.defaults(); view.open={}; refresh(); loadAccounts();});
}

S=TC.defaults(); R=TC.simulate(S);
var dl0=document.createElement('datalist'); dl0.id='splist'; dl0.innerHTML=['Yingjiangensis','Dendrocalamus asper','Dendrocalamus giganteus','Bambusa beecheyana','Dendrocalamus sinicus'].map(function(x){return '<option value="'+x+'">'}).join(''); document.body.appendChild(dl0);
function boot(){ /* already loaded → refresh quietly (no "loading" screen, never overwrite unsaved edits) */ var q=CLOUD.status==='ready'; return loadCloud(q).then(q?function(){}:loadAccounts); }
var prevAuth=window.pslOnAuthChange; window.pslOnAuthChange=function(){ if(prevAuth) prevAuth(); boot(); };
if(window.pslAuthReady) window.pslAuthReady.then(boot); else boot();
render();
})();
