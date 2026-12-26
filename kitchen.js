/* Demo kitchen for the landing page.
   planKitchen()  room size -> cabinets -> individual panels
   nest()         panels -> stock sheets
   KitchenView    draws the panels with three.js and moves them between states
   All sizes in this file are millimetres until they reach the GPU. */
(function () {
  'use strict';

  var T = 18, FT = 19, DEPTH = 560, TOE = 100, CARC = 760, TOPT = 40;
  var CTOP = TOE + CARC, WORK = CTOP + TOPT;
  var WALL_Y = 1450, WALL_H = 720, WALL_D = 330, TALL_H = WALL_Y + WALL_H;
  var SHEET = { l: 2800, w: 2070, kerf: 4, trim: 10 };

  function r50(v) { return Math.floor(v / 50) * 50; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- planning ---------- */

  // Split free wall length into cabinets of 50 mm steps; what is left becomes a filler.
  function fill(len) {
    if (len < 5) return [];
    if (len < 150) return [{ type: 'filler', w: len }];
    if (len < 300) {
      var s = r50(len), a = [{ type: 'spice', w: s }];
      if (len - s > 4) a.push({ type: 'filler', w: len - s });
      return a;
    }
    var n = Math.ceil(len / 900), w = r50(len / n), out = [];
    for (var i = 0; i < n; i++) out.push({ type: i % 2 ? 'drawers' : 'base', w: w });
    var rest = len - w * n;
    while (rest >= 50) { out[Math.floor(rest / 50) % n].w += 50; rest -= 50; }
    if (rest > 4) out.push({ type: 'filler', w: rest });
    return out;
  }

  function spread(free) {
    if (free < 0) return null;
    var c = free >= 900 ? clamp(r50(free * 0.3), 300, 900) : 0;
    var b = free - c, a = 0;
    if (b > 900) { a = r50(b / 2); b -= a; }
    return { first: a, mid: b, last: c };
  }

  function planRuns(o) {
    var W = o.width, S = o.side, runs = [];
    var talls = [];
    if (o.layout === 'straight') {
      var small = W < 2800;
      talls = W >= 3700 ? ['oven', 'fridge'] : ['fridge'];
      var sk = small ? 600 : 800, hb = small ? 600 : 800;
      var f = spread(W - sk - 600 - hb - 600 * talls.length);
      runs.push({ id: 'A', start: 0, units: [].concat(fill(f.first), { type: 'sink', w: sk }, { type: 'dw', w: 600 },
        fill(f.mid), { type: 'hob', w: hb }, fill(f.last), talls.map(function (t) { return { type: t, w: 600 }; })) });
    } else if (o.layout === 'L') {
      talls = W >= 3700 ? ['oven', 'fridge'] : ['fridge'];
      var h2 = W < 2700 ? 600 : 800;
      var fa = W - 1050 - h2 - 600 * talls.length;
      var last = fa >= 900 ? 300 : 0;
      runs.push({ id: 'A', start: 0, units: [].concat({ type: 'corner', w: 1050 }, fill(fa - last), { type: 'hob', w: h2 },
        fill(last), talls.map(function (t) { return { type: t, w: 600 }; })) });
      var LB = S - 620, s2 = LB < 1400 ? 600 : 800, fb = LB - s2 - 600;
      var b1 = fb > 600 ? r50(fb / 2) : 0;
      // left run is listed from the far (front) end towards the corner
      runs.push({ id: 'B', start: 620, units: [].concat(fill(b1).reverse(), { type: 'dw', w: 600 }, { type: 'sink', w: s2 }, fill(fb - b1)) });
    } else {
      var dwA = W >= 3500, sU = W - 2100 - (dwA ? 600 : 0) >= 800 ? 800 : 600;
      var ra = W - 2100 - sU - (dwA ? 600 : 0), ra1 = ra >= 600 ? r50(ra / 2) : 0;
      runs.push({ id: 'A', start: 0, units: [].concat({ type: 'corner', w: 1050 }, fill(ra1), { type: 'sink', w: sU },
        dwA ? { type: 'dw', w: 600 } : [], fill(ra - ra1), { type: 'cornerR', w: 1050 }) });
      var LU = S - 620, rb = LU - 600 - (dwA ? 0 : 600), rb1 = rb >= 600 ? r50(rb / 2) : 0;
      runs.push({ id: 'B', start: 620, units: [].concat(fill(rb1), { type: 'hob', w: 600 }, fill(rb - rb1), dwA ? [] : { type: 'dw', w: 600 }) });
      var n = LU >= 2100 ? 2 : 1;
      runs.push({ id: 'C', start: 620, units: [].concat(fill(LU - 600 * n), n > 1 ? { type: 'oven', w: 600 } : [], { type: 'fridge', w: 600 }) });
    }
    return runs;
  }

  /* ---------- panels ---------- */

  function planKitchen(o) {
    var W = o.width, S = o.side;
    var cabs = [], parts = [], fronts = [], tops = 0, hinges = 0, runners = 0, legs = 0;

    function cabinet(type, name, w, run, lx, y, h, d) {
      var c = { type: type, name: name, w: w, h: h, d: d, run: run, y: y, no: cabs.length + 1, lx: lx };
      if (run === 'A') { c.x = lx; c.z = 0; c.rot = 0; }
      if (run === 'B') { c.x = 0; c.z = S - lx; c.rot = Math.PI / 2; }
      if (run === 'C') { c.x = W; c.z = lx; c.rot = -Math.PI / 2; }
      if (run === 'I') { c.x = o.ix + o.iw - lx; c.z = o.iz; c.rot = Math.PI; }
      cabs.push(c);
      return c;
    }
    function front(cab, kind) { var f = { cab: cab, kind: kind, open: 0, target: 0, id: fronts.length }; fronts.push(f); return f; }
    // x,y,z = lower-left-back corner in the cabinet; ex = travel when taken apart
    function add(cab, name, mat, x, y, z, w, h, d, ex, extra) {
      var p = { cab: cab, name: name, mat: mat, c: [x + w / 2, y + h / 2, z + d / 2], s: [w, h, d], ex: ex || [0, 0, 0] };
      if (extra) for (var k in extra) p[k] = extra[k];
      parts.push(p);
      return p;
    }
    function hinged(cab, x, y, w, h, zf, right, name, exz) {
      var f = front(cab, 'door');
      var px = right ? x + w : x;
      var m = { front: f, hinge: [px, zf], dir: right ? 1 : -1 };
      add(cab, name || 'Door', 'front', x + 1.5, y + 1.5, zf, w - 3, h - 3, FT, [0, 0, exz || 420], m);
      hinges += h > 1500 ? 4 : h > 900 ? 3 : 2;
      var hy = cab.y > 1000 ? y + 40 : (cab.h > 1200 ? (y < 900 ? y + h - 260 : y + 60) : y + h - 210);
      add(cab, 'Handle', 'metal', right ? x + 34 : x + w - 46, hy, zf + FT, 12, 160, 28, [0, 0, exz || 420], m);
      return f;
    }
    function doorPair(cab, x, y, w, h, zf, exz) {
      if (w >= 600) { hinged(cab, x, y, w / 2, h, zf, false, 'Door left', exz); hinged(cab, x + w / 2, y, w / 2, h, zf, true, 'Door right', exz); }
      else hinged(cab, x, y, w, h, zf, cab.run === 'A' && cab.lx < W / 2, 'Door', exz);
    }
    function drawer(cab, x, y, w, h, zf, i, name) {
      var f = front(cab, 'drawer');
      var m = { front: f, slide: 420 }, e = 330 + i * 130;
      add(cab, name || 'Drawer front', 'front', x + 1.5, y + 1.5, zf, w - 3, h - 3, FT, [0, 0, e + 90], m);
      add(cab, 'Handle', 'metal', x + w / 2 - 90, y + h - 44, zf + FT, 180, 12, 28, [0, 0, e + 90], m);
      var bh = clamp(h - 90, 90, 200), bw = w - 2 * T - 26, bx = x + T + 13, by = y + 28, bz = zf - 502;
      add(cab, 'Drawer side', 'carcass', bx, by, bz, 15, bh, 500, [-30, 0, e], m);
      add(cab, 'Drawer side', 'carcass', bx + bw - 15, by, bz, 15, bh, 500, [30, 0, e], m);
      add(cab, 'Drawer back', 'carcass', bx + 15, by, bz, bw - 30, bh, 15, [0, 0, e - 70], m);
      add(cab, 'Drawer inner front', 'carcass', bx + 15, by, bz + 485, bw - 30, bh, 15, [0, 0, e + 30], m);
      add(cab, 'Drawer bottom', 'back', bx + 15, by + 10, bz + 15, bw - 30, 8, 470, [0, -40, e], m);
      runners++;
    }
    function carcass(cab, o2) {
      var w = cab.w, h = cab.h, d = cab.d, y = cab.y;
      add(cab, 'Side left', 'carcass', 0, y, 0, T, h, d, [-55, 0, 0]);
      add(cab, 'Side right', 'carcass', w - T, y, 0, T, h, d, [55, 0, 0]);
      add(cab, 'Bottom', 'carcass', T, y, 0, w - 2 * T, T, d, [0, -45, 0]);
      if (o2.fullTop) add(cab, 'Top', 'carcass', T, y + h - T, 0, w - 2 * T, T, d, [0, 130, 0]);
      else {
        add(cab, 'Top rail front', 'carcass', T, y + h - T, d - 100, w - 2 * T, T, 100, [0, 130, 0]);
        add(cab, 'Top rail back', 'carcass', T, y + h - T, 20, w - 2 * T, T, 100, [0, 130, 0]);
      }
      add(cab, 'Back', 'back', T, y + T, 8, w - 2 * T, h - 2 * T, 8, [0, 0, -230]);
      (o2.shelves || []).forEach(function (sy, i) {
        add(cab, 'Shelf', 'carcass', T + 1, y + sy, 20, w - 2 * T - 2, T, d - 45, [0, 20 + i * 12, 130]);
      });
      if (o2.toe !== false) {
        add(cab, 'Toe kick', 'front', 0, 8, d - 50, w, TOE - 10, T, [0, -20, 230]);
        legs += w >= 900 ? 6 : 4;
      }
    }

    var fz = DEPTH;
    var runs = planRuns(o);

    function buildUnit(u, run, lx) {
      var c, w = u.w;
      if (u.type === 'filler') {
        c = cabinet('filler', 'Filler', w, run, lx, TOE, CARC, DEPTH);
        add(c, 'Filler', 'front', 0, TOE, fz, w, CARC, FT, [0, 0, 420]);
        return c;
      }
      if (u.type === 'fridge' || u.type === 'oven') {
        c = cabinet(u.type, u.type === 'fridge' ? 'Fridge housing' : 'Oven tower', w, run, lx, TOE, TALL_H - TOE, DEPTH);
        if (u.type === 'fridge') {
          carcass(c, { fullTop: true, shelves: [1690] });
          add(c, 'Fridge', 'white', 30, TOE + 30, 40, w - 60, 1640, 500, [0, 0, 160]);
          hinged(c, 0, TOE, w, 1080, fz, run === 'C' ? false : true, 'Door lower', 560);
          hinged(c, 0, TOE + 1080, w, c.h - 1080, fz, run === 'C' ? false : true, 'Door upper', 560);
        } else {
          carcass(c, { fullTop: true, shelves: [640, 1240, 1640] });
          drawer(c, 0, TOE, w, 320, fz, 0, 'Drawer front');
          drawer(c, 0, TOE + 320, w, 320, fz, 1, 'Drawer front');
          add(c, 'Oven', 'black', 6, TOE + 655, 60, w - 12, 585, DEPTH - 40, [0, 0, 380]);
          add(c, 'Oven handle', 'steel', 60, TOE + 1130, DEPTH + 20, w - 120, 16, 34, [0, 0, 380]);
          add(c, 'Oven panel', 'steel', 6, TOE + 1170, DEPTH + 19, w - 12, 70, 4, [0, 0, 380]);
          hinged(c, 0, TOE + 1242, w, c.h - 1242, fz, false, 'Door upper', 560);
        }
        return c;
      }
      if (u.type === 'dw') {
        c = cabinet('dw', 'Dishwasher', w, run, lx, TOE, CARC, DEPTH);
        add(c, 'Dishwasher', 'steel', 4, 20, 20, w - 8, CTOP - 40, DEPTH - 30, [0, 0, 120]);
        add(c, 'Appliance front', 'front', 1.5, TOE + 1.5, fz, w - 3, CARC - 3, FT, [0, 0, 480]);
        add(c, 'Handle', 'metal', w / 2 - 90, CTOP - 50, fz + FT, 180, 12, 28, [0, 0, 480]);
        add(c, 'Toe kick', 'front', 0, 8, DEPTH - 50, w, TOE - 10, T, [0, -20, 230]);
        return c;
      }
      if (u.type === 'corner' || u.type === 'cornerR') {
        c = cabinet('corner', 'Blind corner base', w, run, lx, TOE, CARC, DEPTH);
        var R = u.type === 'cornerR', bl = 620;
        carcass(c, { shelves: [360] });
        add(c, 'Blind panel', 'carcass', R ? w - bl + 2 : T, TOE + T, fz - T - 2, bl - T - 2, CARC - 2 * T, T, [0, 0, 210]);
        hinged(c, R ? 0 : bl, TOE, w - bl, CARC, fz, !R);
        add(c, 'Corner filler', 'front', R ? w - bl : bl - 41, TOE, fz, 41, CARC, FT, [0, 0, 300]);
        return c;
      }
      if (u.type === 'spice') {
        c = cabinet('spice', 'Spice pull-out', w, run, lx, TOE, CARC, DEPTH);
        carcass(c, {});
        var f = front(c, 'drawer'), m = { front: f, slide: 420 };
        add(c, 'Pull-out front', 'front', 1.5, TOE + 1.5, fz, w - 3, CARC - 3, FT, [0, 0, 480], m);
        add(c, 'Handle', 'metal', w / 2 - 6, CTOP - 210, fz + FT, 12, 160, 28, [0, 0, 480], m);
        [140, 420].forEach(function (by) { add(c, 'Basket', 'steel', T + 12, TOE + by, 40, w - 2 * T - 24, 60, 480, [0, 0, 330], m); });
        runners++;
        return c;
      }
      if (u.type === 'hob' || u.type === 'drawers') {
        c = cabinet(u.type, u.type === 'hob' ? 'Hob drawer base' : 'Drawer base', w, run, lx, TOE, CARC, DEPTH);
        carcass(c, {});
        var hs = [310, 290, 160], y = TOE;
        hs.forEach(function (hh, i) { drawer(c, 0, y, w, hh, fz, i); y += hh; });
        return c;
      }
      c = cabinet(u.type, u.type === 'sink' ? 'Sink base' : 'Straight base', w, run, lx, TOE, CARC, DEPTH);
      carcass(c, { shelves: u.type === 'sink' ? [] : [360] });
      doorPair(c, 0, TOE, w, CARC, fz);
      return c;
    }

    function wallUnit(run, lx, w, blind) {
      var c = cabinet('wall', blind ? 'Blind corner wall' : 'Wall cabinet', w, run, lx, WALL_Y, WALL_H, WALL_D);
      carcass(c, { fullTop: true, shelves: [240, 470], toe: false });
      if (blind) hinged(c, blind === 'R' ? 0 : 372, WALL_Y, w - 372, WALL_H, WALL_D, blind !== 'R', 'Door', 300);
      else doorPair(c, 0, WALL_Y, w, WALL_H, WALL_D, 300);
      return c;
    }

    function surface(run, lx, w, mat, name, y, h, z, d, ex) {
      var c = { type: 'surface', name: name, w: w, h: h, d: d, run: run, y: y, no: 0, lx: lx };
      if (run === 'A') { c.x = lx; c.z = 0; c.rot = 0; }
      if (run === 'B') { c.x = 0; c.z = S - lx; c.rot = Math.PI / 2; }
      if (run === 'C') { c.x = W; c.z = lx; c.rot = -Math.PI / 2; }
      if (run === 'I') { c.x = o.ix + o.iw - lx; c.z = o.iz; c.rot = Math.PI; }
      return add(c, name, mat, 0, y, z, w, h, d, ex);
    }

    var windowRun = null;
    runs.forEach(function (run) {
      var list = run.units, lx = run.id === 'B' ? 0 : run.start;
      var topFrom = lx, topTo = lx, inTop = false;
      list.forEach(function (u, i) {
        u.lx = lx;
        var c = buildUnit(u, run.id, lx);
        u.cab = c;
        var tall = u.type === 'fridge' || u.type === 'oven';
        if (!tall) { if (!inTop) { topFrom = lx; inTop = true; } topTo = lx + u.w; }
        if (u.type === 'sink') {
          windowRun = { run: run.id, lx: lx, w: u.w };
          surface(run.id, lx + u.w / 2 - 270, 540, 'steel', 'Sink', WORK - 1, 5, 90, 420, [0, 560, 0]);
          surface(run.id, lx + u.w / 2 - 240, 480, 'dark', 'Sink bowl', WORK, 5, 120, 360, [0, 560, 0]);
          surface(run.id, lx + u.w / 2 - 12, 24, 'steel', 'Tap', WORK, 300, 55, 24, [0, 620, 0]);
          surface(run.id, lx + u.w / 2 - 12, 24, 'steel', 'Tap', WORK + 278, 22, 60, 190, [0, 620, 0]);
          surface(run.id, lx + 20, u.w - 40, 'white', 'Window frame', 1130, 960, 6, 40, [0, 0, 0]);
          surface(run.id, lx + 70, u.w - 140, 'glass', 'Window', 1180, 860, 10, 40, [0, 0, 0]);
          surface(run.id, lx + u.w / 2 - 14, 28, 'white', 'Window bar', 1180, 860, 12, 42, [0, 0, 0]);
        } else if (u.type === 'hob') {
          surface(run.id, lx + u.w / 2 - 290, 580, 'black', 'Hob', WORK, 7, 60, 500, [0, 560, 0]);
          [[-190, 110], [40, 110], [-190, 330], [40, 330]].forEach(function (q) {
            surface(run.id, lx + u.w / 2 + q[0], 150, 'ring', 'Zone', WORK + 7, 1, q[1], 150, [0, 560, 0]);
          });
          surface(run.id, lx + u.w / 2 - 300, 600, 'black', 'Hood', 1560, 50, 10, 480, [0, 420, 160]);
          surface(run.id, lx + u.w / 2 - 130, 260, 'black', 'Hood duct', 1610, 560, 10, 260, [0, 420, 160]);
        }
        lx += u.w;
      });
      // wall cabinets: joints follow the floor cabinets
      list.forEach(function (u, i) {
        if (['sink', 'hob', 'fridge', 'oven'].indexOf(u.type) >= 0) return;
        if (u.type === 'corner') return wallUnit(run.id, u.lx, u.w, 'L');
        if (u.type === 'cornerR') return wallUnit(run.id, u.lx, u.w, 'R');
        if (u.w < 300) return;
        wallUnit(run.id, u.lx, u.w);
      });
      if (inTop) {
        var d = 610;
        surface(run.id, topFrom, topTo - topFrom, 'top', 'Worktop', CTOP, TOPT, 0, d, [0, 560, 0]);
        var bf = run.id === 'C' ? 0 : topFrom, bt = run.id === 'B' ? S : topTo; // backsplash runs into the corner
        surface(run.id, bf, bt - bf, 'top', 'Backsplash', WORK, WALL_Y - WORK, 0, 5, [0, 0, -300]);
        tops += (topTo - topFrom) * d / 1e6;
        // close the corner: the side runs start behind the back run's worktop
      }
    });

    // narrow wall cabinets close the corner on the side walls
    if (o.layout !== 'straight') wallUnit('B', S - 620, 248);
    if (o.layout === 'U') wallUnit('C', 372, 248);

    if (o.island && o.layout !== 'U') {
      var iw = o.iw, n = iw >= 1800 ? 3 : 2, uw = iw / n;
      for (var i = 0; i < n; i++) buildUnit({ type: i === 1 && n === 3 ? 'base' : 'drawers', w: uw }, 'I', i * uw);
      surface('I', 0, iw, 'front', 'Island back panel', 0, CTOP, -FT, FT, [0, 0, -260]);
      surface('I', -20, iw + 40, 'top', 'Worktop', CTOP, TOPT, -320, 920, [0, 560, 0]);
      tops += (iw + 40) * 920 / 1e6;
    }

    // travel of whole cabinets when the kitchen is taken apart
    var mx = W / 2;
    parts.forEach(function (p) {
      var c = p.cab, v = [0, 0, 0], mid = c.lx + c.w / 2;
      if (c.run === 'A') v = [(mid - mx) * 0.34 + (o.layout === 'L' ? 260 : 0), 0, -100];
      if (c.run === 'B') v = [-420, 0, (S - mid - 620) * 0.34 + 120];
      if (c.run === 'C') v = [420, 0, (mid - 620) * 0.34 + 120];
      if (c.run === 'I') v = [-(mid - (o.iw || 0) / 2) * 0.34, 0, 420];
      v[1] = c.y > 1000 && c.type === 'wall' ? 420 : 60;
      p.cex = v;
    });

    var panels = parts.filter(function (p) { return p.mat === 'front' || p.mat === 'carcass' || p.mat === 'back'; });
    panels.forEach(function (p) {
      // longest direction = cutting length, thinnest = thickness; fronts keep vertical grain
      var ax = [0, 1, 2].sort(function (a, b) { return p.s[b] - p.s[a]; });
      if (p.mat === 'front' && p.s[2] <= FT && p.name !== 'Toe kick' && p.name !== 'Island back panel' && p.s[1] > 120) ax = [1, 0, 2];
      p.axes = ax; p.L = p.s[ax[0]]; p.B = p.s[ax[1]]; p.t = p.s[ax[2]];
    });

    var edge = 0;
    panels.forEach(function (p) { if (p.mat === 'front') edge += 2 * (p.L + p.B); else if (p.mat === 'carcass') edge += p.L; });

    var sheets = nest(panels);
    return {
      opt: o, cabs: cabs, parts: parts, panels: panels, fronts: fronts, sheets: sheets, runs: runs,
      topArea: tops, edge: edge / 1000, hinges: hinges, runners: runners, legs: legs, window: windowRun,
      count: cabs.filter(function (c) { return c.type !== 'filler' && c.type !== 'dw'; }).length
    };
  }

  /* ---------- sheet nesting: rows across the sheet, first row that fits ---------- */

  function nest(panels) {
    var UL = SHEET.l - 2 * SHEET.trim, UW = SHEET.w - 2 * SHEET.trim, sheets = [];
    function pack(mat, list) {
      var mine = [];
      list.forEach(function (p) {
        var L = Math.min(p.L, UL), B = p.B, best = null;
        mine.forEach(function (sh) {
          sh.rows.forEach(function (row) {
            var score = (row.h - B) * L + (UL - row.x - L) * 0.02;
            if (B <= row.h && row.x + L <= UL && (!best || score < best.score)) best = { sh: sh, row: row, score: score };
          });
        });
        // a row much taller than the board is only used when no new row fits
        if (!best || best.row.h - B > 60) mine.some(function (sh) {
          if (sh.y + B > UW) return false;
          var row = { y: sh.y, h: B, x: 0 }; sh.rows.push(row); sh.y += B + SHEET.kerf;
          best = { sh: sh, row: row }; return true;
        });
        if (!best) {
          var n = { mat: mat, rows: [{ y: 0, h: B, x: 0 }], y: B + SHEET.kerf, items: [], used: 0 };
          mine.push(n); best = { sh: n, row: n.rows[0] };
        }
        best.sh.items.push({ p: p, x: SHEET.trim + best.row.x, y: SHEET.trim + best.row.y, l: L, b: B });
        best.row.x += L + SHEET.kerf; best.sh.used += L * B / (SHEET.l * SHEET.w);
      });
      return mine;
    }
    ['front', 'carcass', 'back'].forEach(function (mat) {
      var list = panels.filter(function (p) { return p.mat === mat; }), best = null;
      [function (a, b) { return b.B - a.B || b.L - a.L; }, function (a, b) { return b.L * b.B - a.L * a.B; }, function (a, b) { return b.L - a.L || b.B - a.B; }].forEach(function (order) {
        var r = pack(mat, list.slice().sort(order));
        if (!best || r.length < best.length) best = r;
      });
      sheets = sheets.concat(best || []);
    });
    sheets.forEach(function (s, i) { s.items.forEach(function (it) { it.p.sheet = { i: i, x: it.x, y: it.y }; }); });
    return sheets;
  }

  function quote(m, r) {
    var n = { front: 0, carcass: 0, back: 0 };
    m.sheets.forEach(function (s) { n[s.mat]++; });
    var rows = [
      ['Front board, 19 mm', n.front, 'sheets', n.front * r.front],
      ['Carcass board, 18 mm', n.carcass, 'sheets', n.carcass * r.carcass],
      ['Back board, 8 mm', n.back, 'sheets', n.back * r.back],
      ['Worktop', +m.topArea.toFixed(1), 'm²', m.topArea * r.top],
      ['Edge band', Math.ceil(m.edge), 'm', Math.ceil(m.edge) * r.edge],
      ['Hinges', m.hinges, 'pcs', m.hinges * r.hinge],
      ['Drawer runners', m.runners, 'pairs', m.runners * r.runner]
    ];
    return { rows: rows, total: rows.reduce(function (a, b) { return a + b[3]; }, 0) };
  }

  /* ---------- 3D ---------- */

  var FINISH = {
    white: { name: 'White', front: '#f1efea', grain: 0, carcass: '#d8b98f', top: '#2b2d30' },
    oak: { name: 'Oak', front: '#c79a66', grain: 1, carcass: '#efece6', top: '#eceae5' },
    walnut: { name: 'Walnut', front: '#6f4a33', grain: 1, carcass: '#e8e2d8', top: '#e9e6df' },
    graphite: { name: 'Graphite', front: '#45494d', grain: 0, carcass: '#d8b98f', top: '#d9d6cf' },
    red: { name: 'Red', front: '#c52e29', grain: 0, carcass: '#efece6', top: '#2b2d30' }
  };
  var THING = { metal: '#26282b', steel: '#b4b9bd', black: '#17191b', dark: '#6d7276', white: '#fafafa', glass: '#cfe6f2', ring: '#3a3d41', back: '#e9d9bd' };
  var CAP = 900;

  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function outBack(t) { t = clamp(t, 0, 1) - 1; return 1 + 2.1 * t * t * t + 1.1 * t * t; }

  function KitchenView(canvas) {
    var THREE = window.THREE;
    this.canvas = canvas;
    var g = this.gl = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    g.outputEncoding = THREE.sRGBEncoding;
    g.shadowMap.enabled = true;
    g.shadowMap.type = THREE.PCFSoftShadowMap;
    var sc = this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(26, 1, 0.5, 80);

    // soft studio reflections
    var env = new THREE.Scene(), eg = new THREE.BoxGeometry(1, 1, 1);
    function lamp(x, y, z, sx, sy, sz, v) {
      var b = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
      b.position.set(x, y, z); b.scale.set(sx, sy, sz); env.add(b);
    }
    lamp(0, 0, 0, 40, 40, 40, 0.4); lamp(0, 16, 4, 18, 0.5, 14, 1.5); lamp(16, 5, 6, 0.5, 12, 10, 0.95); lamp(-16, 5, 8, 0.5, 9, 5, 0.9);
    var pm = new THREE.PMREMGenerator(g);
    sc.environment = pm.fromScene(env, 0.035).texture;
    pm.dispose();

    var sun = this.sun = new THREE.DirectionalLight(0xfff6ea, 0.95);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = 5;
    var c = sun.shadow.camera; c.left = c.bottom = -5; c.right = c.top = 5; c.near = 1; c.far = 24;
    sc.add(sun, sun.target);

    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.26 }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.receiveShadow = true; sc.add(this.shadow);

    this.wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, envMapIntensity: 0.75 });
    this.wallA = new THREE.Mesh(eg, this.wallMat); this.wallB = new THREE.Mesh(eg, this.wallMat);
    this.wallA.receiveShadow = this.wallB.receiveShadow = true;
    sc.add(this.wallA, this.wallB);

    // every panel is one instance of a unit box; edges and wood grain are drawn in the shader
    var geo = new THREE.BoxGeometry(1, 1, 1);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); // grain axis, grain strength, gloss, seed
    geo.setAttribute('look', this.look);
    var mat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
    mat.onBeforeCompile = function (s) {
      s.vertexShader = s.vertexShader.replace('#include <common>',
        '#include <common>\nattribute vec4 look; varying vec4 vLook; varying vec3 vBox; varying vec3 vSz; varying vec3 vFace;')
        .replace('#include <begin_vertex>',
          '#include <begin_vertex>\nvLook=look; vBox=position; vFace=abs(normal); vSz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec4 vLook; varying vec3 vBox; varying vec3 vSz; varying vec3 vFace;\n' +
        'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' +
        'float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <color_fragment>',
          '#include <color_fragment>\n' +
          'vec3 q=(vBox+.5)*vSz;\n' +
          'if(vLook.y>.01){vec2 uv; if(vLook.x<.5)uv=vec2(q.x,q.y+q.z);else if(vLook.x<1.5)uv=vec2(q.y,q.x+q.z);else uv=vec2(q.z,q.x+q.y);uv+=vLook.w*7.;' +
          'float w=n2(vec2(uv.x*.7,uv.y*4.))*1.1; float a=n2(vec2(uv.x*2.2,uv.y*42.+w*6.)); float b=n2(vec2(uv.x*9.,uv.y*260.)); float ring=.5+.5*sin((uv.y*38.+w*7.));' +
          'diffuseColor.rgb*=1.-vLook.y*(.3*a+.14*b+.07*ring-.12);}\n' +
          'vec3 ed=(.5-abs(vBox))*vSz+vFace*10.; float em=min(min(ed.x,ed.y),ed.z);\n' +
          'vec3 fw=fwidth(vBox*vSz); float px=max(max(fw.x*(1.-vFace.x),fw.y*(1.-vFace.y)),fw.z*(1.-vFace.z));\n' +
          'float ln=(1.-smoothstep(px*.5,px*1.5,em))*.62*(1.-smoothstep(.006,.016,px));\n' +
          'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.16,ln);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.14,vLook.z);');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, CAP);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    sc.add(this.mesh);

    this.ray = new THREE.Raycaster();
    // current values, eased towards target every frame
    this.v = { grow: 0, explode: 0, open: 0, sheets: 0, walls: 1, yaw: 0.6, pitch: 0.3, tx: 0, ty: 1, tz: 0, hw: 3, hh: 2, cx: 0.5, cy: 0.5, rw: 0.9, rh: 0.9, shade: 0.26 };
    this.t = Object.assign({}, this.v);
    this.drag = { yaw: 0, pitch: 0 };
    this.sheetCols = 4;
    this.finish = 'white';
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion();
    this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
    this.resize();
  }

  KitchenView.prototype.resize = function () {
    var w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.W = w; this.H = h;
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.75 : 2));
    this.gl.setSize(w, h, false);
    this.cam.aspect = w / h;
  };

  KitchenView.prototype.setModel = function (m, keepOpen) {
    var THREE = window.THREE, self = this;
    this.model = m;
    var n = 0;
    m.sheets.forEach(function (s, i) { s.i = i; });
    this.items = m.parts.slice(0, CAP - m.sheets.length);
    this.items.forEach(function (p, i) {
      p.q = new THREE.Quaternion().setFromAxisAngle(self._up, p.cab.rot);
      p.seed = (i * 0.618) % 1;
      if (p.axes) {
        // box axes on the flat sheet: length to the right, width up, thickness to the viewer
        var a = p.axes, cols = [null, null, null];
        cols[a[0]] = new THREE.Vector3(1, 0, 0); cols[a[1]] = new THREE.Vector3(0, 1, 0); cols[a[2]] = new THREE.Vector3(0, 0, 1);
        var det = cols[0].clone().cross(cols[1]).dot(cols[2]);
        if (det < 0) cols[a[2]].multiplyScalar(-1);
        p.sq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(cols[0], cols[1], cols[2]));
      }
      n = Math.max(n, p.cab.no);
    });
    this.nCab = n;
    var o = m.opt;
    this.center = { x: o.width / 2000, z: (o.layout === 'straight' ? 600 : o.side) / 2000 };
    if (o.island && o.layout !== 'U') this.center.z = Math.max(this.center.z, (o.iz) / 2000);
    this.sun.position.set(this.center.x + 3.2, 7.5, this.center.z + 6.5);
    this.sun.target.position.set(this.center.x, 0.6, this.center.z);
    this.hasB = o.layout !== 'straight';
    this.paint();
  };

  KitchenView.prototype.paint = function (finish) {
    var THREE = window.THREE, F = FINISH[finish || this.finish], self = this;
    if (finish) this.finish = finish;
    var col = new THREE.Color();
    this.items.forEach(function (p, i) {
      var hex = p.mat === 'front' ? F.front : p.mat === 'carcass' ? F.carcass : p.mat === 'top' ? F.top : THING[p.mat];
      col.set(hex).convertSRGBToLinear();
      var wood = p.mat === 'front' ? F.grain : (p.mat === 'carcass' && F.carcass === '#d8b98f') ? 0.35 : 0;
      var ax = p.axes ? p.axes[0] : 0;
      if (p.mat === 'front') { var j = 0.97 + 0.06 * p.seed; col.multiplyScalar(F.grain ? j : 1); }
      self.mesh.setColorAt(i, col);
      self.look.setXYZW(i, ax, wood, p.mat === 'black' || p.mat === 'glass' || p.mat === 'steel' ? 1 : p.mat === 'top' ? 0.55 : p.mat === 'front' && !F.grain ? 0.35 : 0, p.seed);
    });
    this.model.sheets.forEach(function (s, k) {
      var i = self.items.length + k;
      col.set(s.mat === 'front' ? F.front : s.mat === 'carcass' ? F.carcass : THING.back).convertSRGBToLinear().multiplyScalar(0.32);
      self.mesh.setColorAt(i, col); self.look.setXYZW(i, 0, 0, 0, 0);
    });
    this.mesh.count = this.items.length + this.model.sheets.length;
    this.mesh.instanceColor.needsUpdate = true;
    this.look.needsUpdate = true;
  };

  KitchenView.prototype.sheetSpot = function (i) {
    var n = this.model.sheets.length, cols = Math.min(this.sheetCols, n), rows = Math.ceil(n / cols), gx = 3.0, gy = 2.27;
    var r = Math.floor(i / cols), c = i % cols, inRow = r === rows - 1 ? n - cols * (rows - 1) : cols;
    return { x: this.center.x + (c - (inRow - 1) / 2) * gx, y: 1.2 + ((rows - 1) / 2 - r) * gy, hw: cols * gx / 2, hh: rows * gy / 2 };
  };

  KitchenView.prototype.frame = function (dt, instant) {
    if (!this.model || !this.W) return;
    var v = this.v, t = this.t, k = instant ? 1 : 1 - Math.exp(-dt * 6.5), key;
    for (key in t) v[key] += (t[key] - v[key]) * k;
    var self = this, m = this._m, q = this._q, q2 = this._q2, P = this._p, S = this._s, up = this._up;
    var N = this.items.length, e = v.explode;

    this.model.fronts.forEach(function (f) { f.open += (f.target - f.open) * (instant ? 1 : 1 - Math.exp(-dt * 7)); });

    for (var i = 0; i < N; i++) {
      var p = this.items[i], c = p.cab, lx = p.c[0], ly = p.c[1], lz = p.c[2], ang = 0;
      var g = c.no ? outBack(v.grow * 1.9 - 0.9 * (c.no / this.nCab)) : smooth(v.grow * 2.4 - 1.4);
      if (v.grow > 0.999) g = 1;
      if (p.front) {
        var f = p.front, op = Math.max(f.open, smooth(v.open * 1.6 - 0.6 * ((f.id * 0.37) % 1)));
        if (p.slide) lz += p.slide * op;
        else {
          ang = p.dir * op * 1.75;
          var dx = lx - p.hinge[0], dz = lz - p.hinge[1], ca = Math.cos(ang), sa = Math.sin(ang);
          lx = p.hinge[0] + dx * ca + dz * sa; lz = p.hinge[1] - dx * sa + dz * ca;
        }
      }
      lx += p.ex[0] * e; ly += p.ex[1] * e; lz += p.ex[2] * e;
      var cr = Math.cos(c.rot), sr = Math.sin(c.rot);
      P.set((c.x + lx * cr + lz * sr + p.cex[0] * e) / 1000, Math.max(0.002, (ly + p.cex[1] * e) / 1000 * Math.max(g, 0.012)), (c.z - lx * sr + lz * cr + p.cex[2] * e) / 1000);
      q.setFromAxisAngle(up, c.rot + ang);
      S.set(p.s[0] / 1000, p.s[1] / 1000 * Math.max(g, 0.012), p.s[2] / 1000);
      if (v.sheets > 0.001) {
        if (p.sheet) {
          var sp = this.sheetSpot(p.sheet.i), delay = (p.sheet.i / this.model.sheets.length) * 0.35 + p.seed * 0.2;
          var s = smooth((v.sheets * 1.55 - delay));
          var tx = sp.x + (p.sheet.x + p.L / 2 - SHEET.l / 2) / 1000, ty = sp.y + (p.sheet.y + p.B / 2 - SHEET.w / 2) / 1000, tz = this.center.z + 0.03;
          var arc = Math.sin(s * Math.PI) * (0.8 + p.seed);
          P.set(P.x + (tx - P.x) * s, P.y + (ty - P.y) * s, P.z + (tz - P.z) * s + arc);
          q2.copy(p.sq); q.slerp(q2, s);
        } else S.multiplyScalar(Math.max(0.0001, 1 - smooth(v.sheets * 3)));
      }
      m.compose(P, q, S);
      this.mesh.setMatrixAt(i, m);
    }
    this.model.sheets.forEach(function (s, k2) {
      var sp = self.sheetSpot(k2), a = smooth(v.sheets * 2.4 - 0.5 - 0.4 * k2 / self.model.sheets.length);
      P.set(sp.x, sp.y, self.center.z); q.set(0, 0, 0, 1); S.set(SHEET.l / 1000 * Math.max(a, 0.0001), SHEET.w / 1000 * Math.max(a, 0.0001), 0.016);
      m.compose(P, q, S); self.mesh.setMatrixAt(N + k2, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;

    var o = this.model.opt, wh = 2.45 * smooth(v.walls), pad = 0.0;
    this.wallA.visible = wh > 0.01; this.wallB.visible = wh > 0.01 && this.hasB;
    this.wallA.scale.set(o.width / 1000 + 0.1 + pad, Math.max(wh, 0.001), 0.1); this.wallA.position.set(o.width / 2000 - (this.hasB ? 0.05 : 0), wh / 2, -0.055);
    this.wallB.scale.set(0.1, Math.max(wh, 0.001), o.side / 1000); this.wallB.position.set(-0.055, wh / 2, o.side / 2000);
    this.shadow.material.opacity = v.shade * (1 - smooth(v.sheets * 2));
    this.shadow.visible = this.shadow.material.opacity > 0.01;

    var cam = this.cam, tanV = Math.tan(cam.fov * Math.PI / 360), tanH = tanV * this.W / this.H;
    var dist = Math.max(v.hw / (tanH * v.rw), v.hh / (tanV * v.rh));
    var yaw = v.yaw + this.drag.yaw, pitch = clamp(v.pitch + this.drag.pitch, 0.02, 1.5);
    cam.position.set(v.tx + dist * Math.sin(yaw) * Math.cos(pitch), v.ty + dist * Math.sin(pitch), v.tz + dist * Math.cos(yaw) * Math.cos(pitch));
    cam.near = Math.max(0.2, dist - 9); cam.far = dist + 14;
    cam.lookAt(v.tx, v.ty, v.tz);
    cam.setViewOffset(this.W, this.H, (0.5 - v.cx) * this.W, (0.5 - v.cy) * this.H, this.W, this.H);
    this.gl.render(this.scene, cam);
  };

  KitchenView.prototype.pick = function (px, py) {
    var r = this.canvas.getBoundingClientRect();
    this.cam.updateMatrixWorld();
    this.ray.setFromCamera({ x: (px - r.left) / r.width * 2 - 1, y: 1 - (py - r.top) / r.height * 2 }, this.cam);
    var hit = this.ray.intersectObject(this.mesh)[0];
    return hit && hit.instanceId < this.items.length ? this.items[hit.instanceId] : null;
  };

  KitchenView.prototype.toggle = function (p) {
    var f = p.front;
    if (!f) this.model.fronts.some(function (x) { if (x.cab === p.cab) { f = x; return true; } return false; });
    if (f) f.target = f.target ? 0 : 1;
    return f;
  };

  KitchenView.prototype.project = function (x, y, z) {
    var p = this._p.set(x, y, z).project(this.cam);
    return { x: (p.x + 1) / 2 * this.W, y: (1 - p.y) / 2 * this.H };
  };

  // drag turns the kitchen, a click opens what was clicked
  KitchenView.prototype.interact = function (onPick) {
    var self = this, d = null, cv = this.canvas, last = 0;
    cv.addEventListener('pointerdown', function (ev) { if (ev.button) return; d = { x: ev.clientX, y: ev.clientY, m: 0, id: ev.pointerId }; });
    window.addEventListener('pointermove', function (ev) {
      if (d && ev.pointerId === d.id) {
        var dx = ev.clientX - d.x, dy = ev.clientY - d.y;
        d.m += Math.abs(dx) + Math.abs(dy); d.x = ev.clientX; d.y = ev.clientY;
        if (d.m > 5) {
          self.drag.yaw = clamp(self.drag.yaw - dx * 0.006, -1.1, 1.1);
          if (ev.pointerType === 'mouse') self.drag.pitch = clamp(self.drag.pitch + dy * 0.004, -0.4, 0.9);
          cv.classList.add('grabbing'); self.touched = true;
        }
      } else if (!d && ev.target === cv && ev.timeStamp - last > 60) {
        last = ev.timeStamp;
        var p = self.v.sheets < 0.05 && self.model ? self.pick(ev.clientX, ev.clientY) : null;
        cv.style.cursor = p && (p.front || p.cab.no) ? 'pointer' : 'grab';
      }
    });
    function up(ev) {
      if (!d || ev.pointerId !== d.id) return;
      cv.classList.remove('grabbing');
      if (d.m <= 5 && ev.type === 'pointerup' && self.v.sheets < 0.05) {
        var p = self.pick(ev.clientX, ev.clientY);
        if (p) { self.toggle(p); if (onPick) onPick(p, ev); }
      }
      d = null;
    }
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  window.SGK = { plan: planKitchen, quote: quote, View: KitchenView, FINISH: FINISH, SHEET: SHEET, WORK: WORK, TALL_H: TALL_H, clamp: clamp, smooth: smooth };
})();
