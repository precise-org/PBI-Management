  function toggleIntro(){
    var el = document.getElementById('intro-collapsible');
    var btn = document.getElementById('intro-toggle-btn');
    el.hidden = !el.hidden;
    btn.textContent = el.hidden ? 'แสดงข้อมูลนำ (หัวเอกสาร–สัญลักษณ์ผังงาน)' : 'ซ่อนข้อมูลนำ (หัวเอกสาร–สัญลักษณ์ผังงาน)';
    try{ localStorage.setItem('pslIntroHidden', el.hidden ? '1' : '0'); }catch(e){}
  }
  (function(){
    try{
      if (localStorage.getItem('pslIntroHidden') === '1') { toggleIntro(); }
    }catch(e){}
  })();

    (function(){
      var connections = [
        {from:'node-start', to:'node-stage1'},
        {from:'node-stage1', to:'node-stage2'},
        {from:'node-stage2', to:'node-stage3'},
        {from:'node-stage3', to:'node-stage4'},
        {from:'node-stage4', to:'node-stage5'},
        {from:'node-stage5', to:'node-stage6'},
        {from:'node-stage6', to:'node-stage7'},
        {from:'node-stage7', to:'node-stage8'},
        {from:'node-stage8', to:'node-stage9'},
        {from:'node-stage9', to:'node-decision9'},
        {from:'node-decision9', to:'node-rd-10a', label:'40%'},
        {from:'node-decision9', to:'node-pd-10a', label:'60%'},
        {from:'node-rd-10a', to:'node-rd-10b'},
        {from:'node-pd-10a', to:'node-pd-10b'},
        {from:'node-rd-10b', to:'node-hard-rd-11'},
        {from:'node-pd-10b', to:'node-hard-pd-11'},
        {from:'node-hard-rd-11', to:'node-hard-rd-12'},
        {from:'node-hard-rd-12', to:'node-hard-rd-13'},
        {from:'node-hard-pd-11', to:'node-hard-pd-12'},
        {from:'node-hard-pd-12', to:'node-hard-pd-13'},
        {from:'node-hard-rd-13', to:'node-stage14', label:'ส่งต่อ'},
        {from:'node-hard-pd-13', to:'node-stage14', label:'ส่งต่อ'},
        {from:'node-stage14', to:'node-stage15'},
        {from:'node-stage15', to:'node-stage16'},
        {from:'node-stage16', to:'node-end'}
      ];
      function draw(){
        var grid = document.getElementById('flow-grid');
        var svg = document.getElementById('connector-overlay');
        var gr = grid.getBoundingClientRect();
        svg.setAttribute('width', gr.width);
        svg.setAttribute('height', gr.height);
        svg.setAttribute('viewBox', '0 0 ' + gr.width + ' ' + gr.height);
        Array.prototype.slice.call(svg.querySelectorAll('.conn-path,.conn-label')).forEach(function(el){ el.remove(); });
        connections.forEach(function(c){
          var a = document.getElementById(c.from), b = document.getElementById(c.to);
          if(!a || !b) return;
          var ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
          var d, labelX, labelY;
          if (c.route === 'left' || c.route === 'right') {
            var side = c.route === 'left' ? -1 : 1;
            var routeX = side < 0 ? 16 : gr.width - 16;
            var r = 12;
            var x1 = (side < 0 ? ar.left : ar.right) - gr.left, y1 = ar.top + ar.height/2 - gr.top;
            var x2 = (side < 0 ? br.left : br.right) - gr.left, y2 = br.top + br.height/2 - gr.top;
            var vy1 = Math.min(y1, y2) + r, vy2 = Math.max(y1, y2) - r;
            d = 'M ' + x1 + ' ' + y1 +
                ' L ' + (routeX + side*r) + ' ' + y1 +
                ' Q ' + routeX + ' ' + y1 + ' ' + routeX + ' ' + (y1 < y2 ? vy1 : vy1) +
                ' L ' + routeX + ' ' + (y1 < y2 ? vy2 : vy2) +
                ' Q ' + routeX + ' ' + y2 + ' ' + (routeX + side*r) + ' ' + y2 +
                ' L ' + x2 + ' ' + y2;
            labelX = routeX + side*14; labelY = (y1+y2)/2;
          } else if (c.route === 'early') {
            var x1 = ar.left + ar.width/2 - gr.left, y1 = ar.bottom - gr.top;
            var x2 = br.left + br.width/2 - gr.left, y2 = br.top - gr.top;
            var bendY = y1 + 24;
            d = 'M ' + x1 + ' ' + y1 + ' Q ' + x1 + ' ' + bendY + ', ' + x2 + ' ' + bendY + ' L ' + x2 + ' ' + y2;
            labelX = x2 + 8; labelY = bendY + 14;
          } else {
            var x1 = ar.left + ar.width/2 - gr.left, y1 = ar.bottom - gr.top;
            var x2 = br.left + br.width/2 - gr.left, y2 = br.top - gr.top;
            if (y2 < y1) { y1 = ar.top - gr.top; y2 = br.bottom - gr.top; }
            var midY = (y1 + y2) / 2;
            d = 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
            labelX = (x1+x2)/2 + 8; labelY = midY - 4;
          }
          var path = document.createElementNS('http://www.w3.org/2000/svg','path');
          path.setAttribute('d', d);
          path.setAttribute('class', 'conn-path');
          path.setAttribute('marker-end', 'url(#conn-arrow)');
          svg.appendChild(path);
          if (c.label) {
            var text = document.createElementNS('http://www.w3.org/2000/svg','text');
            text.setAttribute('x', labelX);
            text.setAttribute('y', labelY);
            text.setAttribute('class', 'conn-label');
            if (c.route === 'left' || c.route === 'right') { text.setAttribute('text-anchor', 'middle'); text.setAttribute('transform', 'rotate(-90 ' + labelX + ' ' + labelY + ')'); }
            text.textContent = c.label;
            svg.appendChild(text);
          }
        });
      }
      window.addEventListener('load', draw);
      window.addEventListener('resize', function(){ requestAnimationFrame(draw); });
      if (document.readyState === 'complete') draw();
      setTimeout(draw, 300);
    })();
    function setFocus(dept){
      var grid = document.getElementById('flow-grid');
      if (dept === 'all') { grid.removeAttribute('data-focus'); }
      else { grid.setAttribute('data-focus', dept); }
      document.querySelectorAll('.focus-tab').forEach(function(b){
        b.classList.toggle('active', b.dataset.focus === dept);
      });
      try{ localStorage.setItem('pslFocus', dept); }catch(e){}
    }
    (function(){
      var saved = 'all';
      try{ saved = localStorage.getItem('pslFocus') || 'all'; }catch(e){}
      setFocus(saved);
    })();

  function showView(view){
    var pv = document.getElementById('process-view');
    var rv = document.getElementById('report-view');
    var btn = document.getElementById('report-nav-btn');
    if (view === 'report') { pv.hidden = true; rv.hidden = false; btn.hidden = true; window.scrollTo(0,0); }
    else { pv.hidden = false; rv.hidden = true; btn.hidden = false; window.scrollTo(0,0); }
  }

  var DOC_ICON_SVG = '<svg class="doc-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1h7l3 3v11H3z" class="doc-icon-body"/><path d="M3 12.5 Q4 11 5 12.5 T7 12.5 T9 12.5 T11 12.5 T13 12.5" class="doc-icon-wave"/></svg>';

  function boxDetailSection(label, valueHtml){
    return '<div class="box-detail-section"><div class="box-detail-k">' + label + '</div><div class="box-detail-v">' + valueHtml + '</div></div>';
  }
  function boxDetailDeptClass(dept){
    if (dept === 'R&D') return 'dept-rd-tag';
    if (dept === 'Production') return 'dept-prod-tag';
    return 'dept-both-tag';
  }
  function fmtNum(n){ return n.toLocaleString('en-US'); }

  function openBoxDetail(nodeId){
    var d = STAGE_DETAILS[nodeId];
    if (!d) return;
    var html = '';
    html += '<div class="box-detail-title" id="box-detail-title">' + d.title + '</div>';
    html += '<span class="box-detail-dept ' + boxDetailDeptClass(d.dept) + '">' + d.dept + '</span>';

    if (d.dayStart != null || d.duration != null) {
      var timing = '';
      if (d.dayStart != null) timing += 'เริ่มประมาณวันที่ ' + fmtNum(d.dayStart) + ' ของกระบวนการ';
      if (d.duration != null) timing += (timing ? ' &middot; ' : '') + 'ใช้เวลา ' + fmtNum(d.duration) + ' วัน';
      html += boxDetailSection('ระยะเวลา', timing);
    }
    if (d.formula) html += boxDetailSection('สูตรอาหาร/สูตรดิน', d.formula);
    if (d.steps && d.steps.length) {
      var stepsHtml = d.steps.length > 1
        ? '<ol class="box-detail-steps">' + d.steps.map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>'
        : d.steps[0];
      html += boxDetailSection('รายละเอียดขั้นตอน', stepsHtml);
    }
    if (d.equipment && d.equipment.name) {
      var eq = d.equipment.name;
      if (d.equipment.size) eq += ' (' + d.equipment.size + ')';
      html += boxDetailSection('อุปกรณ์ที่ใช้', eq);
    }
    if (d.layout) html += boxDetailSection('การจัดวาง/พื้นที่จัดเก็บ', d.layout);
    if (d.bottlesFrom != null || d.qtyTo != null || d.rate) {
      var q = '';
      if (d.bottlesFrom != null) q += fmtNum(d.bottlesFrom) + ' ขวด';
      if (d.qtyTo != null) q += (q ? ' &rarr; ' : '') + fmtNum(d.qtyTo) + ' ' + (d.unit || '');
      if (d.rate) q += (q ? ' (' + d.rate + ')' : d.rate);
      html += boxDetailSection('ปริมาณ/อัตราการขยาย', q);
    }
    if (d.note) html += boxDetailSection('หมายเหตุ', d.note);
    if (d.doc) html += boxDetailSection('เอกสารอ้างอิง', '<span class="box-detail-v mono">' + DOC_ICON_SVG + d.doc + '</span>');
    if (d.control) html += boxDetailSection('Control Item', d.control);

    document.getElementById('box-detail-body').innerHTML = html;
    document.getElementById('box-detail-overlay').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeBoxDetail(){
    document.getElementById('box-detail-overlay').hidden = true;
    document.body.style.overflow = '';
  }
  function handleBoxDetailOverlayClick(evt){
    if (evt.target === evt.currentTarget) closeBoxDetail();
  }
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') {
      var ov = document.getElementById('box-detail-overlay');
      if (!ov.hidden) closeBoxDetail();
    }
  });
