/* delivery-doc.js — เอกสาร "ใบส่งมอบกล้าไผ่ (R&D → Production)" : ดูตัวอย่าง / พิมพ์ / บันทึกเป็น PDF
   (2026-12-15, แท็บ Data Entry LAB — ตามคำขอของแท็บ Production)
   ใช้ร่วมกัน 2 หน้า: /lab/ (ใบที่ LAB ส่ง) และ /production/ (ใบที่รับเข้า) — โหลดหลัง supabase-client.js ไม่ต้องพึ่ง library อื่นในหน้า
   (PDF: html-to-image + jsPDF จาก jsdelivr โหลดตอนกด "บันทึกเป็น PDF" ครั้งแรกเท่านั้น)

   window.pslDeliveryDoc.open(doc)
     doc = {
       delivery_no: 'DL-2612-001',     // เลขที่ใบส่งมอบ (ต้องมี)
       sent_on: '2026-12-15',          // วันที่ส่ง
       sender: 'ชื่อผู้ส่ง',            // ผู้ส่ง (R&D) — พิมพ์ใต้ช่องลงนาม
       status: 'รอ Production ยืนยันรับ',   // ไม่ใส่ก็ได้
       receiver, received_on,           // ไม่ใส่ก็ได้ — ถ้ามี พิมพ์ใต้ช่องลงนามผู้รับ
       note: '',                        // หมายเหตุ (ไม่ใส่ก็ได้)
       bu: 'BU102', org: 'Precise Bamboo Bioindustries',   // ส่วนหัวเอกสาร (ไม่ใส่ = ค่าตั้งต้น)
       lines: [{lot_id, variety, tissue, cycle, step, step_name, medium, size, bottles, received_bottles}]   // 1 บรรทัดต่อ 1 Lot/ตำแหน่ง
     }
   window.pslDeliveryDoc.render(doc) → HTML ของหน้า A4 (ใช้ฝังในหน้าอื่นได้)
   CSS ฝังไว้ในไฟล์นี้เอง (คลาส dd-*) ไม่แตะ style.css */
(function(){
  if (window.pslDeliveryDoc) return;

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function n(x){ return Math.round(+x || 0).toLocaleString('en-US'); }
  function pad(x){ return (x < 10 ? '0' : '') + x; }
  function dmy(s){ return s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) + '/' + String(s).slice(0, 4) : '—'; }
  function nowText(){ var d = new Date(); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  var CSS = '' +
    '.dd-overlay{position:fixed; inset:0; z-index:1000; background:rgba(15,23,42,.55); display:flex; flex-direction:column; align-items:center;}' +
    '.dd-overlay[hidden]{display:none;}' +
    '.dd-bar{width:100%; box-sizing:border-box; display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:12px 20px; background:#fff; border-bottom:1px solid var(--line,#e2e8f0);}' +
    '.dd-bar-title{font-family:Kanit,sans-serif; font-weight:500; font-size:16px; margin-right:auto;}' +
    '.dd-bar .btn{white-space:nowrap;}' +
    '.dd-err{color:#c0392b; font-size:13px; width:100%; margin:0;}' +
    '.dd-err:empty{display:none;}' +
    '.dd-scroll{flex:1; width:100%; overflow:auto; padding:20px 12px 40px; box-sizing:border-box;}' +
    /* หน้า A4 = 210×297mm ที่ 96dpi → 794×1123px */
    '.dd-page{width:794px; height:1123px; margin:0 auto; background:#fff; color:#111827; box-sizing:border-box; padding:48px 52px 40px; position:relative;' +
      ' font-family:Sarabun,Tahoma,sans-serif; font-size:14px; line-height:1.45; box-shadow:0 4px 24px rgba(15,23,42,.25); display:flex; flex-direction:column;}' +
    '.dd-head{display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #1B4F8A; padding-bottom:12px;}' +
    '.dd-org{font-family:Kanit,sans-serif; font-size:15px; font-weight:500; color:#1B4F8A;}' +
    '.dd-org small{display:block; font-family:Sarabun,sans-serif; font-weight:400; font-size:12px; color:#6b7280;}' +
    '.dd-title{font-family:Kanit,sans-serif; font-size:24px; font-weight:600; margin:0; text-align:right; line-height:1.2;}' +
    '.dd-title small{display:block; font-family:Sarabun,sans-serif; font-weight:400; font-size:13px; color:#6b7280; margin-top:2px;}' +
    '.dd-meta{display:grid; grid-template-columns:repeat(2,1fr); gap:8px 28px; margin:18px 0 16px;}' +
    '.dd-meta div{display:flex; gap:8px; border-bottom:1px dotted #9ca3af; padding-bottom:3px;}' +
    '.dd-meta span{color:#6b7280; flex:0 0 96px;}' +
    '.dd-meta b{font-weight:600; word-break:break-word;}' +
    '.dd-table{width:100%; border-collapse:collapse; margin-top:4px; font-size:13px;}' +
    '.dd-table th{background:#eef3f9; border:1px solid #9ca3af; padding:6px 7px; font-weight:600; text-align:left;}' +
    '.dd-table td{border:1px solid #9ca3af; padding:6px 7px; vertical-align:top;}' +
    '.dd-table .num{text-align:right; white-space:nowrap;}' +
    '.dd-table tfoot td{font-weight:600; background:#f8fafc;}' +
    '.dd-note{margin:14px 0 0; font-size:13px;}' +
    '.dd-note b{font-weight:600;}' +
    '.dd-spacer{flex:1;}' +
    '.dd-sign{display:grid; grid-template-columns:1fr 1fr; gap:36px; margin-top:28px;}' +
    '.dd-sign-box{border:1px solid #9ca3af; border-radius:4px; padding:10px 14px 12px; min-height:150px; display:flex; flex-direction:column;}' +
    '.dd-sign-role{font-family:Kanit,sans-serif; font-weight:500; font-size:14px;}' +
    '.dd-sign-role small{font-family:Sarabun,sans-serif; font-weight:400; color:#6b7280; margin-left:4px;}' +
    '.dd-sign-line{margin-top:auto; border-top:1px solid #111827; padding-top:5px; text-align:center; font-size:13px;}' +
    '.dd-sign-name{min-height:18px; text-align:center; font-weight:500; margin-top:4px;}' +
    '.dd-sign-date{margin-top:6px; font-size:13px; color:#374151;}' +
    '.dd-recv-fill{margin-top:6px; font-size:13px; color:#374151;}' +
    '.dd-foot{margin-top:18px; padding-top:6px; border-top:1px solid #d1d5db; display:flex; justify-content:space-between; font-size:11px; color:#6b7280;}' +
    /* พิมพ์: ซ่อนทุกอย่างยกเว้นหน้าเอกสาร */
    '@page{size:A4; margin:0;}' +
    '@media print{' +
      'body.dd-printing > *:not(.dd-overlay){display:none !important;}' +
      'body.dd-printing{background:#fff !important; margin:0 !important; padding:0 !important;}' +
      'body.dd-printing .dd-overlay{position:static; background:none; display:block; inset:auto;}' +
      'body.dd-printing .dd-bar{display:none !important;}' +
      'body.dd-printing .dd-scroll{overflow:visible; padding:0; height:auto;}' +
      'body.dd-printing .dd-page{box-shadow:none; margin:0; zoom:1 !important; page-break-after:avoid;}' +
    '}';

  function sizeText(s){ return s ? String(s) : '—'; }

  function render(doc){
    var lines = doc.lines || [], total = 0, recvTotal = 0, hasRecv = false;
    lines.forEach(function(l){ total += +l.bottles || 0; if (l.received_bottles != null) { hasRecv = true; recvTotal += +l.received_bottles || 0; } });
    var rowsHtml = lines.length ? lines.map(function(l, i){
      var stepTxt = (l.cycle || '—') + ' · ' + (l.step == null ? 'ไม่ทราบขั้น' : 'ขั้นที่ ' + esc(l.step) + (l.step_name ? ' ' + esc(l.step_name) : ''));
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(l.lot_id || '—') + '</td><td>' + esc(l.variety || '—') + '</td><td>' + esc(l.tissue || '—') + '</td>' +
        '<td>' + stepTxt + '</td><td>' + esc(l.medium || '—') + '</td><td>' + esc(sizeText(l.size)) + '</td><td class="num">' + n(l.bottles) + '</td></tr>';
    }).join('') : '<tr><td colspan="8" style="text-align:center;color:#6b7280">ไม่มีรายการ</td></tr>';
    var recvLine = '';
    if (doc.status === 'Production รับแล้ว' || doc.status === 'Production รับบางส่วน' || hasRecv) {
      recvLine = '<div class="dd-recv-fill">จำนวนที่รับจริง: ' + (hasRecv ? '<b>' + n(recvTotal) + ' ขวด</b>' : '..............') + '</div>';
    } else recvLine = '<div class="dd-recv-fill">จำนวนที่รับจริง: .............. ขวด</div>';
    return '<div class="dd-page">' +
      '<div class="dd-head"><div class="dd-org">' + esc(doc.org || 'Precise Bamboo Bioindustries') +
        '<small>' + esc(doc.bu ? 'หน่วยธุรกิจ ' + doc.bu + ' · ' : '') + 'ห้องทดลอง R&amp;D / LAB</small></div>' +
        '<h2 class="dd-title">ใบส่งมอบกล้าไผ่<small>R&amp;D (LAB) → Production</small></h2></div>' +
      '<div class="dd-meta">' +
        '<div><span>เลขที่ใบส่งมอบ</span><b>' + esc(doc.delivery_no || '—') + '</b></div>' +
        '<div><span>วันที่ส่งมอบ</span><b>' + dmy(doc.sent_on) + '</b></div>' +
        '<div><span>ผู้ส่ง (R&amp;D)</span><b>' + esc(doc.sender || '—') + '</b></div>' +
        '<div><span>สถานะ</span><b>' + esc(doc.status || '—') + '</b></div>' +
      '</div>' +
      '<table class="dd-table"><thead><tr><th style="width:30px">#</th><th>รหัส Lot</th><th>สายพันธุ์</th><th>ประเภท</th><th>Cycle · ขั้น</th><th>สูตรอาหาร</th><th>ขนาดขวด</th><th class="num">จำนวนขวด</th></tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody>' +
      '<tfoot><tr><td colspan="7" style="text-align:right">รวมทั้งสิ้น</td><td class="num">' + n(total) + ' ขวด</td></tr></tfoot></table>' +
      (doc.note ? '<p class="dd-note"><b>หมายเหตุ:</b> ' + esc(doc.note) + '</p>' : '') +
      '<div class="dd-spacer"></div>' +
      '<div class="dd-sign">' +
        '<div class="dd-sign-box"><div class="dd-sign-role">ผู้ส่ง<small>(R&amp;D / LAB)</small></div>' +
          '<div class="dd-sign-name">' + esc(doc.sender || '') + '</div>' +
          '<div class="dd-sign-line">ลายมือชื่อ</div>' +
          '<div class="dd-sign-date">วันที่ ' + (doc.sent_on ? dmy(doc.sent_on) : '____ / ____ / ________') + '</div></div>' +
        '<div class="dd-sign-box"><div class="dd-sign-role">ผู้รับ<small>(Production)</small></div>' +
          recvLine +
          '<div class="dd-sign-name">' + esc(doc.receiver || '') + '</div>' +
          '<div class="dd-sign-line">ลายมือชื่อ</div>' +
          '<div class="dd-sign-date">วันที่ ' + (doc.received_on ? dmy(doc.received_on) : '____ / ____ / ________') + '</div></div>' +
      '</div>' +
      '<div class="dd-foot"><span>' + esc(doc.delivery_no || '') + ' · ใบส่งมอบกล้าไผ่</span><span>พิมพ์เมื่อ ' + nowText() + '</span></div>' +
    '</div>';
  }

  // ---------- PDF ----------
  var LIBS = [
    ['htmlToImage', 'https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js'],
    ['jspdf', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js']
  ];
  function loadLib(name, src){
    if (window[name]) return Promise.resolve();
    return new Promise(function(resolve, reject){
      var s = document.createElement('script'); s.src = src; s.onload = resolve;
      s.onerror = function(){ reject(new Error('โหลดไลบรารีสำหรับสร้าง PDF ไม่ได้ — ตรวจการเชื่อมต่ออินเทอร์เน็ต หรือใช้ปุ่ม "พิมพ์" แล้วเลือกบันทึกเป็น PDF')); };
      document.head.appendChild(s);
    });
  }
  function frames(){ return new Promise(function(r){ requestAnimationFrame(function(){ requestAnimationFrame(r); }); }); }
  function safeName(s){ return String(s || 'delivery').replace(/[^A-Za-z0-9._-]+/g, '_'); }

  function exportPdf(doc){
    return Promise.all(LIBS.map(function(l){ return loadLib(l[0], l[1]); })).then(function(){
      // วาดจากสำเนาขนาดจริง (ไม่ย่อ/ขยายตามหน้าจอ) นอกจอ — ตัวอย่างที่เห็นอาจถูก zoom ให้พอดีจอ
      var host = document.createElement('div');
      host.style.cssText = 'position:fixed; left:-10000px; top:0; width:794px; height:1123px;';
      host.innerHTML = render(doc);
      document.body.appendChild(host);
      var page = host.firstChild;
      var opts = {pixelRatio: 2, backgroundColor: '#ffffff', width: 794, height: 1123};
      return frames().then(function(){
        return window.htmlToImage.toCanvas(page, opts).catch(function(){
          return window.htmlToImage.toCanvas(page, Object.assign({skipFonts: true}, opts));   // ฟอนต์เว็บฝังไม่ได้ → ใช้ฟอนต์ของเบราว์เซอร์
        });
      }).then(function(canvas){
        host.remove();
        var J = window.jspdf.jsPDF, pdf = new J({orientation: 'portrait', unit: 'mm', format: 'a4'});
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297);
        pdf.save(safeName(doc.delivery_no) + '.pdf');
      }, function(e){ host.remove(); throw e; });
    });
  }

  // ---------- Modal ----------
  var CSS_DONE = false, overlay = null, current = null;
  function ensureCss(){
    if (CSS_DONE) return; CSS_DONE = true;
    var st = document.createElement('style'); st.id = 'dd-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  function fit(){
    if (!overlay || overlay.hidden) return;
    var page = overlay.querySelector('.dd-page'), box = overlay.querySelector('.dd-scroll');
    if (!page) return;
    var avail = box.clientWidth - 24;
    page.style.zoom = avail < 794 ? String(Math.max(0.3, avail / 794)) : '';
  }
  function close(){
    if (!overlay) return;
    overlay.hidden = true; overlay.innerHTML = '';
    document.body.classList.remove('dd-printing');
    document.removeEventListener('keydown', onKey);
  }
  function onKey(ev){ if (ev.key === 'Escape') close(); }
  function open(doc){
    ensureCss();
    current = doc;
    if (!overlay) {
      overlay = document.createElement('div'); overlay.className = 'dd-overlay'; overlay.id = 'dd-modal'; overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true'); overlay.setAttribute('aria-label', 'ตัวอย่างใบส่งมอบ');
      document.body.appendChild(overlay);
      window.addEventListener('resize', fit);
      overlay.addEventListener('click', function(ev){
        var b = ev.target.closest && ev.target.closest('[data-dd]');
        if (ev.target === overlay || (ev.target.classList && ev.target.classList.contains('dd-scroll'))) { close(); return; }
        if (!b) return;
        var act = b.getAttribute('data-dd'), err = overlay.querySelector('#dd-err');
        if (act === 'close') close();
        else if (act === 'print') { document.body.classList.add('dd-printing'); setTimeout(function(){ window.print(); }, 30); }
        else if (act === 'pdf') {
          var old = b.textContent; b.disabled = true; b.textContent = 'กำลังสร้าง PDF…'; err.textContent = '';
          exportPdf(current).catch(function(e){ err.textContent = (e && e.message) || 'สร้าง PDF ไม่สำเร็จ'; }).then(function(){ b.disabled = false; b.textContent = old; });
        }
      });
      window.addEventListener('afterprint', function(){ document.body.classList.remove('dd-printing'); });
    }
    overlay.innerHTML =
      '<div class="dd-bar"><span class="dd-bar-title">ตัวอย่างใบส่งมอบ ' + esc(doc.delivery_no || '') + '</span>' +
        '<button type="button" class="btn" data-dd="pdf">บันทึกเป็น PDF</button>' +
        '<button type="button" class="btn btn-primary" data-dd="print">พิมพ์</button>' +
        '<button type="button" class="btn" data-dd="close">ปิด</button>' +
        '<p class="dd-err" id="dd-err" role="alert"></p></div>' +
      '<div class="dd-scroll">' + render(doc) + '</div>';
    overlay.hidden = false;
    document.addEventListener('keydown', onKey);
    fit();
    var pb = overlay.querySelector('[data-dd="print"]'); if (pb) pb.focus();
  }

  window.pslDeliveryDoc = {open: open, render: render, exportPdf: exportPdf, css: CSS};
})();
