(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var K = window.SGK, clamp = K.clamp, smooth = K.smooth;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var RATES = { front: 85, carcass: 48, back: 22, top: 140, edge: 0.6, hinge: 2.2, runner: 14 };
  var NS = 'http://www.w3.org/2000/svg';

  function money(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
  function el(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function bill(table, q) {
    var body = $('tbody', table); body.textContent = '';
    q.rows.forEach(function (r) {
      var tr = body.insertRow(), th = document.createElement('th');
      th.scope = 'row'; th.textContent = r[0]; tr.appendChild(th);
      tr.insertCell().textContent = r[1] + ' ' + r[2];
      tr.insertCell().textContent = money(r[3]);
    });
    $('tfoot td', table).textContent = money(q.total);
  }
  function fillTrack(i) { i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min) * 100 + '%'); }
  $$('input[type=range]').forEach(function (i) { fillTrack(i); i.addEventListener('input', function () { fillTrack(i); }); });

  function options(layout, width, side, island) {
    var iw = clamp(Math.round((width - (layout === 'L' ? 1700 : 900)) * 0.6 / 50) * 50, 1200, 2400);
    var ix = layout === 'L' ? Math.max(1750, (width + 620 - iw) / 2) : (width - iw) / 2;
    return { layout: layout, width: width, side: side, island: island, iw: iw, ix: ix, iz: 610 + 1150 + 600 };
  }

  /* ---------- story ---------- */
  var hero = K.plan(options('L', 4200, 3000, false));
  $$('[data-n=panels]').forEach(function (n) { n.textContent = hero.panels.length; });
  $$('[data-n=sheets]').forEach(function (n) { n.textContent = hero.sheets.length; });
  bill($('#story-bill'), K.quote(hero, RATES));

  var stage = $('#stage-canvas'), story = $('#story'), steps = $$('.step'), copies = $$('.copy'), labels = $('#labels');
  var view, tryView, storyOn = true, tryOn = false;
  try {
    view = new K.View(stage);
    tryView = new K.View($('#try-canvas'));
  } catch (e) {
    view = tryView = null;
    stage.hidden = true; $('.fallback').hidden = false;
    $('#hero-hint').hidden = true;
  }

  var RED = [197, 46, 41], LIGHT = [242, 243, 244], INK = [23, 25, 27];
  // one entry per step: background, wall colour and where everything stands
  var KEYS = [
    { bg: RED, wall: [205, 52, 46], mode: 'on-red', s: { grow: 1, explode: 0, open: 0, sheets: 0, walls: 1, shade: 0.34, yaw: 0.62, pitch: 0.3, hw: 2.75, hh: 1.75, ty: 1.0 } },
    { bg: LIGHT, wall: [225, 228, 230], mode: 'on-light', s: { grow: 0, explode: 0, open: 0, sheets: 0, walls: 0.02, shade: 0.12, yaw: 0, pitch: 1.5, hw: 2.45, hh: 1.95, ty: 0 } },
    { bg: LIGHT, wall: [232, 234, 236], mode: 'on-light', s: { grow: 1, explode: 0, open: 0, sheets: 0, walls: 1, shade: 0.24, yaw: 0.72, pitch: 0.42, hw: 2.75, hh: 1.8, ty: 1.0 } },
    { bg: LIGHT, wall: [232, 234, 236], mode: 'on-light', s: { grow: 1, explode: 1, open: 0, sheets: 0, walls: 0, shade: 0.12, yaw: 0.66, pitch: 0.4, hw: 3.6, hh: 2.3, ty: 1.25 } },
    { bg: INK, wall: [40, 43, 46], mode: 'on-dark', s: { grow: 1, explode: 1, open: 0, sheets: 1, walls: 0, shade: 0, yaw: 0, pitch: 0.02, hw: 0, hh: 0, ty: 1.2 } },
    { bg: INK, wall: [40, 43, 46], mode: 'on-dark', s: { grow: 1, explode: 1, open: 0, sheets: 1, walls: 0, shade: 0, yaw: -0.5, pitch: 0.1, hw: 0, hh: 0, ty: 1.2 } }
  ];

  // phone framing per step: centre x, centre y, width, height of the free area
  var PHONE = [[0.5, 0.7, 0.94, 0.4], [0.56, 0.37, 0.8, 0.42], [0.5, 0.36, 0.94, 0.42], [0.5, 0.36, 0.94, 0.42], [0.5, 0.36, 0.94, 0.46], [0.5, 0.245, 0.94, 0.27]];
  var tags = [];
  function tag(text, cls, x, y, z) {
    var s = document.createElement('span'); s.textContent = text; s.className = cls; labels.appendChild(s);
    tags.push({ n: s, x: x, y: y, z: z });
  }
  if (view) {
    view.setModel(hero); view.interact();
    hero.runs.forEach(function (run) {
      run.units.forEach(function (u) {
        if (u.type === 'filler') return;
        var m = u.lx + u.w / 2;
        if (run.id === 'A') tag(u.type === 'corner' ? '1050' : String(u.w), '', (u.type === 'corner' ? 0.835 : m / 1000), 0.02, 0.3);
        else tag(String(u.w), '', 0.3, 0.02, (hero.opt.side - m) / 1000);
      });
    });
    tag('4200 mm', 'wall', 2.1, 0, -0.32); tag('3000 mm', 'wall side', -0.36, 0, 1.5);
  }

  function progress() {
    var top = story.getBoundingClientRect().top, vh = innerHeight, y = -top, p = 0;
    for (var i = 0; i < steps.length - 1; i++) {
      var end = steps[i + 1].offsetTop - vh;               // copy i leaves its pin here
      if (y > end) p = i + clamp((y - end) / vh, 0, 1);
    }
    return p;
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function rgb(a, b, t) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(mix(a[i], b[i], t)); }).join() + ')'; }

  var mode = '', intro = still ? 1 : 0, bgNow = '';
  function setStory(p, now) {
    var i = Math.min(KEYS.length - 1, Math.floor(p)), j = Math.min(KEYS.length - 1, i + 1), f = p - i, t = smooth(f);
    var a = KEYS[i], b = KEYS[j], bt = smooth((f - 0.3) / 0.4);
    var bg = rgb(a.bg, b.bg, bt);
    if (bg !== bgNow) { story.style.backgroundColor = bgNow = bg; }
    var md = bt < 0.5 ? a.mode : b.mode;
    if (md !== mode) { document.body.classList.remove('on-red', 'on-light', 'on-dark'); document.body.classList.add(md); mode = md; }
    // each text fades out as it leaves its pin, so two never compete
    copies.forEach(function (c, n) {
      var d = p - n, o = d >= 0 ? (n === copies.length - 1 ? 1 : clamp(1 - (d - 0.12) / 0.33, 0, 1)) : clamp((d + 0.5) / 0.35, 0, 1);
      c.style.opacity = o; c.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    });
    if (!view) return;
    view.wallMat.color.set(rgb(a.wall, b.wall, bt)).convertSRGBToLinear();
    var mob = view.W < 821, T = view.t, k;
    view.sheetCols = mob ? 3 : 3;
    var sp = view.sheetSpot(0);
    for (k in a.s) {
      var va = a.s[k], vb = b.s[k];
      if (k === 'hw' || k === 'hh') { va = va || sp[k] + 0.1; vb = vb || sp[k] + 0.1; }
      T[k] = mix(va, vb, t);
    }
    T.tx = view.center.x; T.tz = view.center.z;
    if (mob) ['cx', 'cy', 'rw', 'rh'].forEach(function (q, n) { T[q] = mix(PHONE[i][n], PHONE[j][n], t); });
    else { T.cx = mix(i === 0 ? 0.725 : 0.71, 0.71, t); T.rw = 0.54; T.cy = 0.53; T.rh = 0.8; }
    // entrance: the kitchen stands up, then doors and drawers show what they do
    if (intro < 1) { T.grow = Math.min(T.grow, smooth(intro * 1.5)); }
    var show = clamp((intro - 0.6) / 0.4, 0, 1);
    if (i === 0) T.open = still ? 0 : Math.sin(show * Math.PI) * 0.9 * (1 - t);
    if (!still && !view.touched) T.yaw += Math.sin(now / 3800) * 0.07 * (i === 1 && f < 0.5 ? 0 : 1) * (p > 3.6 ? 0.4 : 1);
    if (p > 0.5) { view.drag.yaw *= 0.9; view.drag.pitch *= 0.9; view.model.fronts.forEach(function (x) { x.target = 0; }); }
  }
  function placeTags(p) {
    var o = clamp(1 - Math.abs(p - 1) * 4, 0, 1) * clamp((view.v.pitch - 1.25) * 6, 0, 1);
    labels.style.opacity = o;
    if (o > 0) tags.forEach(function (t) {
      var q = view.project(t.x, t.y, t.z);
      t.n.style.transform = 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px) translate(-50%,-50%)';
    });
  }

  $$('[data-finish]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-finish]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (view) view.paint(b.dataset.finish);
    });
  });

  /* ---------- planner ---------- */
  var unit = 'mm', model, shown = { cabs: 0, panels: 0, sheets: 0, total: 0 }, goal = {}, wLayout = '';
  var width = $('#width'), side = $('#side'), island = $('#island'), picked = $('#picked');
  function len(mm) { return unit === 'mm' ? Math.round(mm) + ' mm' : (Math.round(mm / 25.4 * 4) / 4) + '″'; }
  function num(mm) { return unit === 'mm' ? String(Math.round(mm)) : String(Math.round(mm / 25.4 * 4) / 4); }
  function rates() {
    var r = Object.assign({}, RATES);
    ['front', 'carcass', 'top'].forEach(function (k) { var v = parseFloat($('#r-' + k).value); r[k] = v >= 0 ? v : 0; });
    return r;
  }
  function replan() {
    var layout = $('[name=layout]:checked').value;
    width.min = layout === 'U' ? 2800 : 2400;
    fillTrack(width);
    $('#side-row').hidden = layout === 'straight';
    $('#island-row').hidden = layout === 'U';
    $('#o-width').textContent = len(width.value); $('#o-side').textContent = len(side.value);
    model = K.plan(options(layout, +width.value, +side.value, island.checked));
    if (tryView) {
      tryView.setModel(model);
      if (layout !== wLayout && wLayout && !still) tryView.v.grow = 0;
      wLayout = layout;
      frameTry();
    }
    picked.textContent = 'Click any cabinet';
    reprice();
  }
  function reprice() {
    var q = K.quote(model, rates());
    goal = { cabs: model.count, panels: model.panels.length, sheets: model.sheets.length, total: q.total };
    model.q = q;
    compare(Math.round(q.total));
    tabContent();
  }
  // what the last change and all changes since the mark add or save
  var settled = null, mark = null, idle;
  function diff(v) { v = Math.round(v); return v ? money(Math.abs(v)) + (v > 0 ? ' more' : ' less') : 'no difference'; }
  function compare(total) {
    if (mark === null) { settled = mark = total; return; }
    clearTimeout(idle);
    $('#delta').textContent = 'Last change: ' + diff(total - settled) + '. All changes: ' + diff(total - mark) + '.';
    idle = setTimeout(function () { settled = total; }, 700);
  }
  $('#mark').addEventListener('click', function () {
    clearTimeout(idle); settled = mark = Math.round(model.q.total);
    $('#delta').textContent = 'Comparing from ' + money(mark) + '.';
  });

  function frameTry() {
    var o = model.opt, L = o.layout, T = tryView.t, ex = T.explode;
    var isl = o.island && L !== 'U';
    var s = L === 'straight' ? (isl ? 2400 : 600) : Math.max(o.side, isl ? 2400 : 0);
    T.yaw = L === 'U' ? 0.12 : L === 'L' ? 0.62 : 0.42;
    T.pitch = L === 'U' ? 0.62 : isl ? 0.5 : 0.36;
    var y = Math.abs(T.yaw);
    T.hw = (o.width * Math.cos(y) + s * Math.sin(y)) / 2000 * (1.1 + 0.3 * ex);
    T.hh = (1.35 * Math.cos(T.pitch) + s / 2000 * Math.sin(T.pitch) * 1.1) * (1.02 + 0.25 * ex);
    T.tx = tryView.center.x; T.tz = tryView.center.z; T.ty = 1.0 + 0.15 * ex;
    T.cx = 0.5; T.cy = 0.47; T.rw = 0.92; T.rh = 0.84; T.grow = 1; T.shade = 0.24; T.walls = 1 - smooth(ex * 2.5);
  }
  $('#controls').addEventListener('submit', function (e) { e.preventDefault(); });
  $('#controls').addEventListener('input', function (e) {
    if (e.target.name === 'unit') unit = e.target.value;
    if (e.target.id.indexOf('r-') === 0) reprice(); else replan();
  });
  $$('[data-pfinish]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-pfinish]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if (tryView) tryView.paint(b.dataset.pfinish);
    });
  });
  $('#explode').addEventListener('input', function () { if (tryView) { tryView.t.explode = this.value / 100; frameTry(); } });
  $('#open-all').addEventListener('click', function () {
    var on = this.getAttribute('aria-pressed') !== 'true';
    this.setAttribute('aria-pressed', String(on)); this.textContent = on ? 'Close all' : 'Open all';
    if (tryView) { tryView.t.open = on ? 1 : 0; if (!on) model.fronts.forEach(function (f) { f.target = 0; }); }
  });
  if (tryView) {
    tryView.finish = 'oak';
    tryView.wallMat.color.set('#dfe2e4').convertSRGBToLinear();
    tryView.interact(function (p) {
      var c = p.cab;
      picked.textContent = c.no ? 'No. ' + c.no + '  ' + c.name + ', ' + num(c.w) + ' × ' + num(c.h) + ' × ' + num(c.d) + (unit === 'mm' ? ' mm' : ' in') : c.name || p.name;
      if (!c.no) picked.textContent = p.name;
    });
  }

  // tabs
  var tabs = $$('[role=tab]'), tab = 't-3d';
  function choose(b, focus) {
    tab = b.id;
    tabs.forEach(function (t) {
      var on = t === b; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) b.focus();
    tabContent(true);
    if (tab === 't-3d' && tryView) tryView.resize();
  }
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () { choose(b); });
    b.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); choose(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
  function tabContent(fresh) {
    if (tab === 't-draw') drawing($('#p-draw'), fresh);
    if (tab === 't-sheets') cutting($('#p-sheets'));
    if (tab === 't-price') {
      var p = $('#p-price');
      if (!p.firstChild) {
        var t = $('#story-bill').cloneNode(true); t.removeAttribute('id');
        $('caption', t).textContent = 'Your demo kitchen at your rates. Back board, edge band and hardware use example prices.';
        p.appendChild(t);
      }
      bill($('table', p), model.q);
    }
  }

  /* ---------- client PDF preview ---------- */
  var cName = $('#c-name'), cColor = $('#c-color'), cPrice = $('#c-price');
  function brand() {
    var c = cColor.value, n = parseInt(c.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
    $$('.page').forEach(function (p) { p.style.setProperty('--c', c); p.style.setProperty('--on', lum > 0.6 ? '#17191b' : '#fff'); });
    $$('[data-c=name]').forEach(function (b) { b.textContent = cName.value.trim() || 'Your Studio'; });
    $('#c-total').textContent = money(Math.max(0, parseFloat(cPrice.value) || 0));
  }
  function proposal() {
    var o = model.opt, on = $('[data-pfinish][aria-pressed=true]'), cv = $('#c-view'), ctx = cv.getContext('2d');
    $('#c-layout').textContent = { straight: 'Straight', L: 'L-shape', U: 'U-shape' }[o.layout] + ', ' + len(o.width) + (o.layout === 'straight' ? '' : ' × ' + len(o.side));
    $('#c-cabs').textContent = model.count;
    $('#c-front').textContent = on.textContent; $('#c-chip').className = 'sw-' + on.dataset.pfinish;
    function put(src, w, h) {
      // a tall phone view has empty space above and below the kitchen
      var ch = Math.min(h, w * 0.74), sy = clamp(h * 0.47 - ch / 2, 0, h - ch), s = Math.min(cv.width / w, cv.height / ch);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(src, 0, sy, w, ch, (cv.width - w * s) / 2, (cv.height - ch * s) / 2, w * s, ch * s);
    }
    if (tryView) {
      if (!tryView.W) tryView.resize();
      var T = tryView.t, ex = T.explode, v = Object.assign({}, tryView.v);
      T.explode = 0; frameTry(); Object.assign(tryView.v, T); tryView.v.open = 0;
      tryView.frame(0, false);
      if (tryView.W) put(tryView.canvas, tryView.canvas.width, tryView.canvas.height);
      T.explode = ex; frameTry(); Object.assign(tryView.v, v);
    } else { var im = new Image(); im.onload = function () { put(im, im.width, im.height); }; im.src = 'kitchen.jpg'; }
    var svg = $('#c-plan'), isl = o.island && o.layout !== 'U', ph = o.layout === 'straight' ? (isl ? 2700 : 700) : Math.max(o.side, isl ? 2700 : 0);
    svg.textContent = ''; svg.setAttribute('viewBox', '-80 -80 ' + (o.width + 160) + ' ' + (ph + 160));
    model.cabs.forEach(function (c) {
      if (c.type === 'wall') return;
      var d = c.d + 19, r = c.run === 'A' ? [c.x, 0, c.w, d] : c.run === 'B' ? [0, c.z - c.w, d, c.w] : c.run === 'C' ? [c.x - d, c.z, d, c.w] : [c.x - c.w, c.z - d, c.w, d];
      el('rect', { x: r[0], y: r[1], width: Math.max(1, r[2]), height: Math.max(1, r[3]) }, svg);
    });
    el('path', { d: (o.layout === 'straight' ? 'M0 0' : 'M0 ' + o.side + 'V0') + 'H' + o.width + (o.layout === 'U' ? 'V' + o.side : '') }, svg);
  }
  $('#brand-form').addEventListener('submit', function (e) { e.preventDefault(); });
  $('#brand-form').addEventListener('input', brand); brand();

  function cutting(box) {
    box.textContent = '';
    var names = { front: 'Fronts, 19 mm', carcass: 'Carcass, 18 mm', back: 'Backs, 8 mm' };
    model.sheets.forEach(function (s) {
      var fig = document.createElement('figure'), svg = el('svg', { viewBox: '0 0 ' + K.SHEET.l + ' ' + K.SHEET.w, role: 'img', 'aria-label': names[s.mat] });
      s.items.forEach(function (it) {
        var r = el('rect', { x: it.x, y: it.y, width: it.l, height: it.b, 'class': 'm-' + s.mat }, svg);
        el('title', {}, r, (it.p.cab.no ? 'No. ' + it.p.cab.no + ' ' : '') + it.p.name + ', ' + num(it.p.L) + ' × ' + num(it.p.B));
      });
      var cap = document.createElement('figcaption'), a = document.createElement('span'), b = document.createElement('span');
      a.textContent = names[s.mat]; b.textContent = Math.round(s.used * 100) + '% used';
      cap.append(a, b); fig.append(svg, cap); box.appendChild(fig);
    });
  }

  // floor plan plus one elevation per wall, from the same cabinets
  function drawing(box, animate) {
    box.textContent = '';
    var o = model.opt, runs = model.runs, H = K.TALL_H, gap = 900, x0 = 300, y0 = 420;
    var lens = { A: o.width, B: o.side, C: o.side }, total = 0;
    runs.forEach(function (r) { total += lens[r.id] + gap; });
    var planW = o.width, planH = o.layout === 'straight' ? (o.island ? 2700 : 650) : Math.max(o.side, o.island && o.layout !== 'U' ? 2700 : 0);
    var vw = Math.max(total - gap, planW + 3000) + 700, vh = H + planH + 1900;
    var svg = el('svg', { viewBox: '0 0 ' + vw + ' ' + vh, 'class': 'dwg' + (animate && !still ? ' draw' : ''), role: 'img', 'aria-label': 'Wall elevations and floor plan with dimensions' });
    var n = 0;
    function R(x, y, w, h, c) { var r = el('rect', { x: x, y: y, width: Math.max(1, w), height: Math.max(1, h), 'class': c || '', pathLength: 1 }, svg); r.style.animationDelay = Math.min(1.2, n++ * 0.008) + 's'; }
    function P(d, c) { var r = el('path', { d: d, 'class': c || '', pathLength: 1 }, svg); r.style.animationDelay = Math.min(1.2, n++ * 0.008) + 's'; }
    function Tx(x, y, s, c) { el('text', { x: x, y: y, 'class': c || '' }, svg, s); }
    var ox = x0;
    runs.forEach(function (run) {
      var base = y0 + H, L = lens[run.id];
      Tx(ox, y0 - 170, 'Wall ' + run.id, 'title');
      P('M' + (ox - 80) + ' ' + base + 'H' + (ox + L + 80));
      model.parts.forEach(function (p) {
        if (p.cab.run !== run.id) return;
        var px = ox + p.cab.lx + p.c[0] - p.s[0] / 2, py = base - p.c[1] - p.s[1] / 2;
        if (p.mat === 'front') R(px, py, p.s[0], p.s[1], p.name === 'Toe kick' ? 'thin fill' : '');
        else if (/^(Worktop|Hood|Hood duct|Oven|Window|Tap)$/.test(p.name)) R(px, py, p.s[0], p.s[1], p.name === 'Window' ? 'thin' : 'fill');
      });
      model.cabs.forEach(function (c) {
        if (c.run !== run.id || c.type === 'filler') return;
        Tx(ox + c.lx + c.w / 2, base - c.y - c.h / 2 + 45, c.no, 'no');
      });
      var dy = base + 160;
      run.units.forEach(function (u) {
        var a = ox + u.lx, b = a + u.w;
        P('M' + a + ' ' + (dy - 45) + 'v90M' + b + ' ' + (dy - 45) + 'v90M' + a + ' ' + dy + 'H' + b, 'dim');
        if (u.w >= 250) Tx((a + b) / 2, dy + 125, num(u.w));
      });
      P('M' + ox + ' ' + (dy + 190) + 'v90M' + (ox + L) + ' ' + (dy + 190) + 'v90M' + ox + ' ' + (dy + 235) + 'H' + (ox + L), 'dim');
      Tx(ox + L / 2, dy + 365, len(L));
      ox += L + gap;
    });
    var py0 = y0 + H + 1050, k = x0;
    Tx(k, py0 - 150, 'Floor plan', 'title');
    P('M' + k + ' ' + (py0 + planH) + 'V' + py0 + 'H' + (k + o.width) + (o.layout === 'U' ? 'V' + (py0 + planH) : ''));
    model.cabs.forEach(function (c) {
      if (c.type === 'wall') return;
      var d = c.d + 19;
      if (c.run === 'A') { R(k + c.x, py0, c.w, d); Tx(k + c.x + c.w / 2, py0 + 320, c.type === 'filler' ? '' : c.no, 'no'); }
      if (c.run === 'B') { R(k, py0 + c.z - c.w, d, c.w); Tx(k + 280, py0 + c.z - c.w / 2 + 25, c.type === 'filler' ? '' : c.no, 'no'); }
      if (c.run === 'C') { R(k + c.x - d, py0 + c.z, d, c.w); Tx(k + c.x - 280, py0 + c.z + c.w / 2 + 25, c.type === 'filler' ? '' : c.no, 'no'); }
      if (c.run === 'I') { R(k + c.x - c.w, py0 + c.z - d, c.w, d); Tx(k + c.x - c.w / 2, py0 + c.z - 260, c.no, 'no'); }
    });
    box.appendChild(svg);
  }

  /* ---------- library ---------- */
  var LIB = [['straight-base', 'Straight base'], ['drawer-base', 'Drawer base'], ['sink-base', 'Sink base'], ['spice-pullout', 'Spice pull-out'], ['waste-pullout', 'Waste pull-out'],
    ['base-corner', 'Corner base'], ['base-diagonal', 'Diagonal base'], ['base-blind', 'Blind base'], ['oven-tower', 'Oven tower'], ['tall-larder', 'Tall larder'], ['pullout-larder', 'Pull-out larder'], ['walkin-larder', 'Walk-in larder'],
    ['wall-straight', 'Straight wall'], ['wall-hood', 'Range hood'], ['wall-glass', 'Glass rack'], ['wall-bottle', 'Bottle grid'], ['wall-corner', 'Corner wall'], ['wall-diagonal', 'Diagonal wall'], ['wall-blind', 'Blind wall']];
  var shelf = $('#shelf');
  LIB.forEach(function (c, i) {
    var f = document.createElement('figure'), im = new Image(), t = document.createElement('figcaption');
    im.src = 'cabinets/' + c[0] + '.webp'; im.alt = c[1] + ' kitchen cabinet, 3D model'; im.draggable = false; t.textContent = c[1];
    f.append(im, t); f.style.transitionDelay = Math.min(i, 9) * 60 + 'ms'; shelf.appendChild(f);
  });
  var grab = null;
  shelf.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') grab = { x: e.clientX, s: shelf.scrollLeft }; });
  addEventListener('pointermove', function (e) { if (grab) shelf.scrollLeft = grab.s - (e.clientX - grab.x); });
  addEventListener('pointerup', function () { grab = null; });

  /* ---------- Gola and grip ---------- */
  var gola = $('#gola'), movers = [];
  [['Gola rail, fixed', 0], ['Grip Profile, moving', 370]].forEach(function (cfg, i) {
    var g = el('g', { transform: 'translate(' + cfg[1] + ' 0)' }, gola);
    el('text', { x: 0, y: 24 }, g, cfg[0]);
    el('path', { d: 'M0 50H190V68H0ZM0 352H190V370H0ZM0 68H10V352H0Z', 'class': 'board' }, g);
    var m = el('g', {}, g);
    var top = i ? 84 : 122;
    el('path', { d: 'M30 ' + (top + 40) + 'H40V322H30ZM170 ' + (top + 40) + 'H180V322H170ZM40 306H170V314H40Z', 'class': 'board' }, m);
    el('path', { d: 'M194 ' + top + 'H212V368H194Z', 'class': 'face' }, m);
    if (i) el('path', { d: 'M190 128V80H228V96', 'class': 'rail' }, m);
    else el('path', { d: 'M208 72H168V112H190', 'class': 'rail' }, g);
    movers.push(m);
  });
  $('#pull').addEventListener('input', function () { var x = this.value * 1.25; movers.forEach(function (m) { m.setAttribute('transform', 'translate(' + x + ' 0)'); }); });

  /* ---------- grain ---------- */
  var gc = $('#grain-canvas'), gx = gc.getContext('2d'), tile = document.createElement('canvas'), turn = 0, turnTo = 0, rep = 600, repTo = 600;
  (function () {
    tile.width = 512; tile.height = 1024;
    var c = tile.getContext('2d'), seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    c.fillStyle = '#c4965f'; c.fillRect(0, 0, 512, 1024);
    for (var i = 0; i < 520; i++) {
      var x = rnd() * 512, a = rnd() * 7, ph = rnd() * 6.28, w = 0.5 + rnd() * rnd() * 7;
      c.strokeStyle = rnd() > 0.45 ? 'rgba(94,54,22,' + (0.05 + rnd() * 0.17) + ')' : 'rgba(255,226,180,' + (0.05 + rnd() * 0.14) + ')';
      c.lineWidth = w;
      [-512, 0, 512].forEach(function (o) {
        c.beginPath();
        for (var y = 0; y <= 1024; y += 32) c.lineTo(x + o + Math.sin(y / 1024 * 6.2832 + ph) * a + Math.sin(y / 1024 * 12.5664 + ph * 2) * a * 0.4, y);
        c.stroke();
      });
    }
  })();
  function grain() {
    var W = gc.width, H = gc.height, S = 0.72, pat = gx.createPattern(tile, 'repeat'); // S: px per mm
    gx.clearRect(0, 0, W, H);
    var fr = [[0, 0, 300, 600], [300, 0, 300, 600], [600, 0, 900, 150], [600, 150, 900, 225], [600, 375, 900, 225]];
    gx.fillStyle = '#17191b'; gx.fillRect(0, 40, 1500 * S, 600 * S + 62);
    gx.fillStyle = '#eceae5'; gx.fillRect(-6, 20, 1500 * S + 12, 26);
    fr.forEach(function (f, i) {
      var x = f[0] * S + 2, y = 50 + f[1] * S + 2, w = f[2] * S - 4, h = f[3] * S - 4, k = rep * S / 512;
      gx.save(); gx.beginPath(); gx.rect(x, y, w, h); gx.clip();
      gx.translate(x + w / 2, y + h / 2); gx.rotate(turn * Math.PI / 2); gx.translate(-i * 97, i * 61); gx.scale(k, k);
      gx.fillStyle = pat; gx.fillRect(-9000, -9000, 18000, 18000); gx.restore();
      gx.fillStyle = '#17191b';
      if (i < 2) gx.fillRect(i ? x + 14 : x + w - 20, y + 24, 6, 120); else gx.fillRect(x + w / 2 - 70, y + 20, 140, 6);
    });
  }
  $('#repeat').addEventListener('input', function () { repTo = +this.value; $('#o-repeat').textContent = repTo + ' mm'; });
  $$('[name=grain]').forEach(function (r) { r.addEventListener('change', function () { turnTo = +r.value; }); });
  grain();

  /* ---------- video, price per kitchen ---------- */
  $('#play').addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/JfD9XeUrvY0?autoplay=1';
    f.title = 'SG Kitchen PRO video';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    $('#player').replaceChildren(f); f.focus();
  });
  function per() {
    var n = +$('#kpy').value, d = function (v) { return '$' + v.toFixed(2); };
    $('#o-kpy').textContent = n;
    $('#k-year').textContent = d(59 / n) + ' per kitchen';
    $('#k-life').textContent = d(169 / (n * 5)) + ' per kitchen over 5 years';
    $('#kpy-line').textContent = n === 1 ? 'One kitchen a year: $59 for the tools.' : n + ' kitchens a year puts PRO at ' + d(59 / n) + ' each.';
  }
  $('#kpy').addEventListener('input', per); per();

  /* ---------- loop ---------- */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.target === story) { storyOn = e.isIntersecting; }
      else if (e.target.id === 'client-pdf') { if (e.isIntersecting) proposal(); }
      else if (e.target.id === 'p-3d') tryOn = e.isIntersecting;
      else if (e.isIntersecting) { shelf.classList.add('in'); io.unobserve(shelf); }
    });
  });
  io.observe(story); io.observe($('#p-3d')); io.observe($('#client-pdf')); io.observe(shelf);
  addEventListener('resize', function () { if (view) { view.resize(); tryView.resize(); } });
  replan();

  var last = performance.now(), first = true, tryShown = false;
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var b = story.getBoundingClientRect().bottom;
    document.body.classList.toggle('in-story', b > 72);
    if (storyOn) {
      if (intro < 1) intro = Math.min(1, intro + dt / 4.2);
      var p = progress();
      setStory(p, now);
      if (view) {
        if (first) { var g = still ? 1 : 0; Object.assign(view.v, view.t); view.v.grow = p > 0 ? view.t.grow : g; first = false; }
        view.frame(dt, still); placeTags(p);
      }
    }
    if (tryOn && tryView) {
      if (!tryView.W) tryView.resize();
      if (!tryShown) { tryShown = true; Object.assign(tryView.v, tryView.t); if (!still) tryView.v.grow = 0; }
      tryView.frame(dt, still);
    }
    for (var k in goal) {
      var d = goal[k] - shown[k];
      if (d) {
        shown[k] = Math.abs(d) < 0.6 || still ? goal[k] : shown[k] + d * Math.min(1, dt * 9);
        $('#s-' + k).textContent = k === 'total' ? money(shown[k]) : Math.round(shown[k]);
      }
    }
    if (Math.abs(turnTo - turn) > 0.001 || Math.abs(repTo - rep) > 0.5) {
      turn = still ? turnTo : turn + (turnTo - turn) * Math.min(1, dt * 9); rep = still ? repTo : rep + (repTo - rep) * Math.min(1, dt * 12);
      grain();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.SGK.debug = { view: view, tryView: tryView };
})();
