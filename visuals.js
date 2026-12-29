/* The larger pictures: the dot field behind the name, the digital twin, the dish filter,
   the hash tree, the search comparison and the skills map. Colours come from settings.js. */
(function () {
  "use strict";
  var $ = function (q, r) { return (r || document).querySelector(q); };
  var $$ = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  var css = function (n, el) { return getComputedStyle(el || document.documentElement).getPropertyValue(n).trim(); };
  var ACCENT = css("--accent"), GROUND = css("--background"), ON_ACCENT = css("--on-accent");
  var svgNode = function (tag, a) { var n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (var k in a) n.setAttribute(k, a[k]); return n; };

  /* Keeps a canvas sharp, and calls step(dt) only while it is on screen and has something to do. */
  function scene(canvas, paint, step) {
    var s = { w: 0, h: 0, c: canvas.getContext("2d"), seen: false, raf: 0, last: 0 };
    function size() {
      var d = Math.min(2, devicePixelRatio || 1);
      s.w = canvas.clientWidth; s.h = canvas.clientHeight;
      canvas.width = Math.round(s.w * d); canvas.height = Math.round(s.h * d);
      s.c.setTransform(d, 0, 0, d, 0, 0);
      s.draw();
    }
    s.draw = function () { if (!s.w) return; s.c.clearRect(0, 0, s.w, s.h); paint(s.c, s.w, s.h); };
    s.wake = function () { if (!s.raf && s.seen) { s.last = performance.now(); s.raf = requestAnimationFrame(tick); } };
    function tick(now) {
      s.raf = 0;
      var more = step(Math.min(50, now - s.last)); s.last = now;
      s.draw();
      if (more && s.seen) s.raf = requestAnimationFrame(tick);
    }
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(function (e) { s.seen = e[e.length - 1].isIntersecting; s.wake(); }).observe(canvas);
    return s;
  }

  /* Dot field. It moves for a few seconds, settles, and wakes again when the pointer moves. */
  (function () {
    var hero = $(".hero"), name = $(".name"), t = 0, energy = 1, pointer = null, rings = [];
    var s = scene($("#field"), function (c, w, h) {
      var gap = w < 600 ? 13 : 17, end = name.offsetTop + name.offsetHeight + 40;
      c.fillStyle = ACCENT; c.beginPath();
      for (var y = gap / 2; y < Math.min(h, end); y += gap) for (var x = gap / 2; x < w; x += gap) {
        var v = Math.sin(x * 0.011 + t) + Math.sin(y * 0.019 - t * 0.8) + Math.sin((x + y) * 0.008 + t * 0.6);
        var r = Math.max(0, v * 0.24 + 0.32);
        if (pointer) {
          var p = Math.hypot(x - pointer[0], y - pointer[1]) / 130;
          r += Math.exp(-p * p) * 0.75;
        }
        for (var i = 0; i < rings.length; i++) {
          var q = (Math.hypot(x - rings[i].x, y - rings[i].y) - rings[i].r) / 38;
          r += Math.exp(-q * q) * rings[i].a;
        }
        r *= Math.min(1, (end - y) / 90) * gap * 0.42;
        if (r > 0.35) { r = Math.min(r, gap * 0.47); c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); }
      }
      c.fill();
    }, function (dt) {
      energy *= Math.exp(-dt / 2600);
      t += dt * 0.0011 * Math.min(1, energy * 1.6);
      rings.forEach(function (g) { g.r += dt * 0.75; g.a *= Math.exp(-dt / 700); });
      rings = rings.filter(function (g) { return g.a > 0.03; });
      return !calm.matches && (energy > 0.03 || rings.length > 0);
    });
    if (calm.matches) return;
    var at = function (e) { var b = hero.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    hero.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") { pointer = at(e); energy = 1; s.wake(); } });
    hero.addEventListener("pointerleave", function () { pointer = null; s.draw(); });
    var ring = function (x, y) { rings.push({ x: x, y: y, r: 0, a: 1 }); energy = 1; s.wake(); };
    hero.addEventListener("pointerdown", function (e) { var p = at(e); ring(p[0], p[1]); });
    /* One ring when the cursors finish the name. */
    var watch = new MutationObserver(function () {
      if (name.classList.contains("done")) { watch.disconnect(); ring(name.offsetWidth / 2, name.offsetTop + name.offsetHeight / 2); }
    });
    watch.observe(name, { attributes: true, attributeFilter: ["class"] });
  })();

  /* Digital twin. Wafers alternate between the two etch tools, as they do in ARGUS. */
  (function () {
    var box = $("#twin"), button = $("button", box), score = 0, shown = 0, paused = calm.matches;
    var stations = [["Etch 1", 0, -1], ["Etch 2", 0, 1], ["Deposition", 1, 0], ["Polish", 2, 0], ["Lithography", 3, 0], ["Clean", 4, 0]];
    var wafers = Array.from({ length: 9 }, function (_, i) { return { at: i * 0.72 - 1, lane: i % 2 ? 1 : -1 }; });
    var s = scene($("canvas", box), function (c, w, h) {
      var narrow = w < 640, slope = narrow ? 0.05 : 0.16;
      var u = Math.min(w / 6.9, (h - 54) / (1.52 + 4 * slope));
      var ox = w / 2 - u * 2.06, oy = h - 30 - u * 0.56;
      var P = function (x, y, z) { return [ox + x * u * 1.12 + y * u * 0.36, oy - x * u * slope + y * u * 0.42 - z * u]; };
      var poly = function (pts, fill, stroke) {
        c.beginPath(); pts.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](p[0], p[1]); }); c.closePath();
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
      };
      var laneY = function (x, lane) { return x >= 0.75 ? 0 : x <= 0.25 ? lane : lane * (0.75 - x) * 2; };
      c.lineJoin = "round";
      /* Track */
      c.strokeStyle = css("--line", box); c.lineWidth = 2;
      [-1, 1].forEach(function (lane) {
        c.beginPath();
        for (var x = -0.8; x <= 4.81; x += 0.05) { var p = P(x, laneY(x, lane), 0); c[x === -0.8 ? "moveTo" : "lineTo"](p[0], p[1]); }
        c.stroke();
      });
      var parts = [];
      wafers.forEach(function (f) {
        if (f.at < -0.85) return;
        parts.push({ y: laneY(f.at, f.lane) - 0.01, x: f.at, draw: function () {
          var p = P(f.at, laneY(f.at, f.lane), 0.06);
          c.beginPath(); c.ellipse(p[0], p[1], u * 0.13, u * 0.06, -0.1, 0, 6.2832);
          c.fillStyle = css("--text", box); c.fill();
        } });
      });
      stations.forEach(function (st, i) {
        parts.push({ y: st[2], x: st[1], draw: function () {
          var a = 0.24, b = 0.3, z = i === 4 ? 0.8 : i === 2 ? 0.66 : 0.52, x = st[1], y = st[2];
          var level = i === 0 ? Math.min(1, shown) : 0;
          var front = function (z0, z1) { return [P(x - a, y + b, z0), P(x + a, y + b, z0), P(x + a, y + b, z1), P(x - a, y + b, z1)]; };
          var side = function (z0, z1) { return [P(x - a, y + b, z0), P(x - a, y - b, z0), P(x - a, y - b, z1), P(x - a, y + b, z1)]; };
          var top = [P(x - a, y + b, z), P(x + a, y + b, z), P(x + a, y - b, z), P(x - a, y - b, z)];
          poly(front(0, z), GROUND); poly(side(0, z), GROUND); poly(top, GROUND);
          if (level > 0.01) { poly(front(0, z * level), ACCENT); poly(side(0, z * level), ACCENT); if (level >= 1) poly(top, ACCENT); }
          var edge = level >= 1 ? GROUND : ACCENT;
          poly(front(0, z), null, edge); poly(side(0, z), null, edge); poly(top, null, edge);
        } });
      });
      parts.sort(function (m, n) { return m.y - n.y || n.x - m.x; }).forEach(function (p) { p.draw(); });
      /* Names */
      c.font = "600 " + (narrow ? 13 : 16) + "px Atkinson, sans-serif"; c.textAlign = "center"; c.fillStyle = css("--text", box);
      stations.forEach(function (st, i) {
        var z = i === 4 ? 0.8 : i === 2 ? 0.66 : 0.52, below = st[2] === 1 || (narrow && i % 2 === 1);
        var p = below ? P(st[1], st[2] + 0.3, 0) : P(st[1] + 0.05, st[2] - 0.3, z);
        var text = narrow && i === 4 ? "Litho" : st[0];
        if (i === 0 && shown >= 1) text = "Etch 1: alarm";
        c.fillText(text, Math.max(38, Math.min(w - 38, p[0])), p[1] + (below ? 22 : -10));
      });
    }, function (dt) {
      shown += (score - shown) * Math.min(1, dt / 90);
      if (!paused) wafers.forEach(function (f) {
        f.at += dt * 0.00042;
        if (f.at > 4.9) { f.at -= 0.72 * wafers.length; }
      });
      return !paused || Math.abs(score - shown) > 0.004;
    });
    var label = function () { button.textContent = paused ? "Run the line" : "Pause the line"; };
    label(); button.removeAttribute("aria-pressed");
    button.addEventListener("click", function () { paused = !paused; label(); s.wake(); });
    document.addEventListener("driftscore", function (e) { score = e.detail; if (calm.matches) shown = score; s.wake(); s.draw(); });
  })();

  /* Dish filter. Matching dots spread out to fill the space, the rest shrink away. Once few enough
     are left, each dot bursts into an 8-bit picture of its dish from food-art.js. */
  (function () {
    var box = $("#dishes"), canvas = $("canvas", box), result = $(".result", box), data = window.DISHES;
    var rules = $$("button:not(.all)", box), every = $(".all", box), hover = -1, mask = 0;
    var dots = data.rows.split(";").map(function (r) { var v = r.split(","); return { n: +v[0], price: +v[1], f: +v[2], x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0, g: 0 }; });
    var ready = false, grid = null, ART = window.FOOD_ART, COLS = 16, ROWS = 12;
    /* Each picture becomes a list of dots measured from its centre: x, y and size, in dot spacings. */
    var pictures = data.names.map(function (name) {
      var kind = ART.match.find(function (m) { return new RegExp(m[0], "i").test(name); })[1], out = [];
      ART[kind].forEach(function (line, y) {
        for (var x = 0; x < line.length; x++) if (line[x] !== " ") out.push([x - (COLS - 1) / 2, y - (ROWS - 1) / 2, { "#": 0.46, o: 0.31 }[line[x]] || 0.17]);
      });
      return out;
    });
    function layout(w, h) {
      var hit = dots.filter(function (d) { return (d.f & mask) === mask; }), n = Math.max(1, hit.length);
      var cell = Math.min(170, Math.sqrt(w * h / n));
      while (Math.floor(w / cell) * Math.floor(h / cell) < n) cell *= 0.985;
      var cols = Math.floor(w / cell), named = cell > 104, art = cell > 54, tall = named ? Math.min(cell * 1.35, h / Math.ceil(n / cols)) : cell, pad = named ? 0 : (w - cols * cell) / 2;
      dots.forEach(function (d) { d.tr = 0; d.on = false; });
      if (art) hit.sort(function (a, b) { return a.n - b.n || a.price - b.price; });
      hit.forEach(function (d, i) { d.on = true; d.tx = pad + (i % cols + 0.5) * cell; d.ty = Math.floor(i / cols) * tall + (named ? 0.3 : 0.5) * cell; d.tr = Math.max(1.6, cell * (named ? 0.2 : 0.33)); });
      grid = { cell: cell, tall: tall, cols: cols, pad: pad, hit: hit, named: named, art: art, dot: cell * (named ? 0.74 : 0.86) / COLS };
      return hit.length;
    }
    var s = scene(canvas, function (c, w, h) {
      if (!ready || ready !== w) {
        ready = w; layout(w, h);
        dots.forEach(function (d) { d.x = d.tx; d.y = d.ty; d.r = d.tr; d.g = d.on && grid.art ? 1 : 0; });
      }
      c.fillStyle = ON_ACCENT; c.beginPath();
      dots.forEach(function (d) {
        if (d.g > 0.01) {
          var u = grid.dot * d.g, big = grid.dot * (1 + (1 - d.g) * 1.5);
          pictures[d.n].forEach(function (p) { var x = d.x + p[0] * u, y = d.y + p[1] * u, r = p[2] * big; c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); });
        } else if (d.r > 0.2) { c.moveTo(d.x + d.r, d.y); c.arc(d.x, d.y, d.r, 0, 6.2832); }
      });
      c.fill();
      if (grid.named) {
        /* Few enough left to name each one, once the dots have arrived. */
        c.font = "600 14px Atkinson, sans-serif"; c.textAlign = "center";
        grid.hit.forEach(function (d) {
          if (Math.abs(d.tx - d.x) + Math.abs(d.ty - d.y) > 3) return;
          var lines = [""];
          data.names[d.n].split(" ").forEach(function (word) {
            var last = lines.length - 1, longer = (lines[last] + " " + word).trim();
            if (lines[last] && c.measureText(longer).width > grid.cell - 12) lines.push(word); else lines[last] = longer;
          });
          lines.push("₹" + d.price);
          lines.forEach(function (text, i) { c.fillText(text, d.tx, d.ty + grid.dot * ROWS / 2 + 20 + i * 16); });
        });
      }
      var d = grid.named ? null : grid.hit[hover];
      if (d) {
        var text = data.names[d.n] + ", ₹" + d.price;
        c.font = "700 16px Atkinson, sans-serif"; c.textAlign = "left";
        var tw = c.measureText(text).width + 20, x = Math.max(2, Math.min(w - tw - 2, d.x - tw / 2)), reach = grid.art ? grid.dot * ROWS / 2 : d.r, y = d.y - reach - 38 < 0 ? d.y + reach + 8 : d.y - reach - 38;
        if (!grid.art) { c.beginPath(); c.arc(d.x, d.y, d.r + 3, 0, 6.2832); c.strokeStyle = ACCENT; c.lineWidth = 3; c.stroke(); }
        c.fillStyle = ACCENT; c.fillRect(x - 2, y - 2, tw + 4, 34); c.fillStyle = ON_ACCENT; c.fillRect(x, y, tw, 30);
        c.fillStyle = ACCENT; c.fillText(text, x + 10, y + 20);
      }
    }, function (dt) {
      var k = 1 - Math.exp(-dt / 130), moving = false;
      dots.forEach(function (d) {
        if (d.on) { d.x += (d.tx - d.x) * k; d.y += (d.ty - d.y) * k; }
        d.r += (d.tr - d.r) * k;
        /* The picture opens after its dot arrives, and folds back up before the dot leaves. */
        var open = d.on && grid.art && Math.abs(d.tx - d.x) + Math.abs(d.ty - d.y) < 3 ? 1 : 0;
        d.g = d.on ? d.g + (open - d.g) * k : 0;
        if (Math.abs(open - d.g) > 0.004) moving = true; else d.g = open;
        if (Math.abs(d.tr - d.r) > 0.05 || (d.on && Math.abs(d.tx - d.x) + Math.abs(d.ty - d.y) > 0.3)) moving = true;
      });
      return moving;
    });
    function apply() {
      mask = rules.reduce(function (m, b, i) { return m | (b.getAttribute("aria-pressed") === "true" ? 1 << i : 0); }, 0);
      hover = -1;
      var n = layout(s.w, s.h);
      result.textContent = n.toLocaleString("en-IN") + " of 3,000 dishes match.";
      every.textContent = mask === 63 ? "Clear the rules" : "Apply every rule";
      every.classList.toggle("clear", mask === 63);
      if (calm.matches) { ready = false; s.draw(); } else s.wake();
    }
    rules.forEach(function (b) { b.addEventListener("click", function () { b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true")); apply(); }); });
    var run = 0;
    every.addEventListener("click", function () {
      var on = mask !== 63, mine = ++run;
      if (!on || calm.matches) { rules.forEach(function (b) { b.setAttribute("aria-pressed", String(on)); }); apply(); return; }
      rules.filter(function (b) { return b.getAttribute("aria-pressed") !== "true"; }).forEach(function (b, i) {
        setTimeout(function () { if (mine === run) { b.setAttribute("aria-pressed", "true"); apply(); } }, i * 650);
      });
    });
    canvas.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - grid.pad) / grid.cell), y = Math.floor((e.clientY - r.top) / grid.tall);
      var i = x >= 0 && x < grid.cols ? y * grid.cols + x : -1;
      if (i !== hover) { hover = i; s.draw(); }
    });
    canvas.addEventListener("pointerleave", function () { hover = -1; s.draw(); });
  })();

  /* Hash tree. Real SHA-256 with the leaf and node prefixes from RFC 9162. */
  (function () {
    var box = $("#merkle"), tree = $(".tree", box), result = $(".result", box), undo = $(".undo", box);
    if (!window.crypto || !crypto.subtle) { box.hidden = true; return; }
    var N = 8, bad = -1, signed = null, nodes = [], svg = svgNode("svg", {}), rows = [8, 31, 56, 87], enc = new TextEncoder();
    var hash = function (bytes) { return crypto.subtle.digest("SHA-256", bytes).then(function (b) { return new Uint8Array(b); }); };
    var join = function (p, a, b) { var o = new Uint8Array(1 + a.length + (b ? b.length : 0)); o[0] = p; o.set(a, 1); if (b) o.set(b, 1 + a.length); return o; };
    var hex = function (b, n) { return Array.from(b.slice(0, n || 3)).map(function (v) { return v.toString(16).padStart(2, "0"); }).join(""); };
    var X = function (level, i) { return (i + 0.5) / (1 << level) * 100; };
    tree.append(svg);
    for (var level = 0; level < 4; level++) for (var i = 0; i < 1 << level; i++) {
      var n = document.createElement(level === 3 ? "button" : "span");
      n.className = "node"; n.style.left = X(level, i) + "%"; n.style.top = rows[level] + "%";
      var line = null;
      if (level) { line = svgNode("line", { x1: X(level, i) + "%", y1: rows[level] + "%", x2: X(level - 1, i >> 1) + "%", y2: rows[level - 1] + "%" }); svg.append(line); }
      if (level === 3) { n.type = "button"; n.textContent = i + 1; n.setAttribute("aria-label", "Alter record " + (i + 1)); n.addEventListener("click", pick.bind(null, i)); }
      tree.append(n); nodes.push({ el: n, line: line, level: level, i: i });
    }
    function build() {
      return Promise.all(Array.from({ length: N }, function (_, i) { return hash(join(0, enc.encode("Photo " + (i + 1) + (i === bad ? ", altered" : "")))); })).then(function up(row) {
        if (row.length === 1) return [row];
        var next = [];
        for (var i = 0; i < row.length; i += 2) next.push(hash(join(1, row[i], row[i + 1])));
        return Promise.all(next).then(up).then(function (rest) { return rest.concat([row]); });
      });
    }
    function show() {
      build().then(function (levels) {
        if (!signed) signed = levels;
        nodes.forEach(function (n) {
          var v = levels[n.level][n.i], broken = hex(v, 32) !== hex(signed[n.level][n.i], 32);
          n.el.classList.toggle("bad", broken);
          if (n.line) n.line.classList.toggle("bad", broken);
          if (n.level === 0) n.el.textContent = "Root " + hex(v, 4) + (broken ? ", signed " + hex(signed[0][0], 4) : ", matches");
          else if (n.level < 3) n.el.textContent = hex(v, n.level === 2 ? 2 : 3);
        });
        undo.disabled = bad < 0;
        result.textContent = bad < 0 ? "Pick a record at the bottom to alter it."
          : "Caught. Changing record " + (bad + 1) + " changed every hash above it, so the root no longer matches the signed one.";
      });
    }
    function pick(i) { bad = i; show(); }
    undo.addEventListener("click", function () { bad = -1; show(); nodes[nodes.length - N].el.focus({ preventScroll: true }); });
    show();
  })();

  /* Search comparison. Results are from docs/MACHINE_LEARNING.md in the VeriStream repository. */
  [["Exact hash (SHA-256)", 0], ["Perceptual hash", 51], ["Neural network (MobileNetV2)", 60]].forEach(function (m) {
    var row = document.createElement("div"), p = document.createElement("p"), cells = document.createElement("div");
    var a = document.createElement("span"), b = document.createElement("span");
    a.textContent = m[0]; b.textContent = m[1] + " of 60"; p.append(a, b);
    cells.className = "cells"; cells.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 60; i++) { var c = document.createElement("i"); if (i < m[1]) c.className = "hit"; cells.append(c); }
    row.append(p, cells); $("#found .methods").append(row);
  });

  /* Skills map */
  (function () {
    var section = $("#skills"), map = $(".map", section), svg = $("svg", map), result = $(".result", section);
    var skills = $$("[data-used]", map), projects = $$("[data-project]", map), links = [], pinned = null;
    skills.forEach(function (k) { k.dataset.used.split("|").forEach(function (name) {
      var p = projects.find(function (b) { return b.dataset.project === name; }), path = svgNode("path", {});
      svg.append(path); links.push({ skill: k, project: p, path: path });
    }); });
    function place() {
      var o = map.getBoundingClientRect();
      if (!svg.clientWidth) return;
      links.forEach(function (l) {
        var a = l.project.getBoundingClientRect(), b = l.skill.getBoundingClientRect();
        var x1 = a.right - o.left, y1 = a.top + a.height / 2 - o.top, x2 = b.left - o.left, y2 = b.top + b.height / 2 - o.top, m = (x1 + x2) / 2;
        l.path.setAttribute("d", "M" + x1 + " " + y1 + "C" + m + " " + y1 + " " + m + " " + y2 + " " + x2 + " " + y2);
      });
    }
    function light(b) {
      map.classList.toggle("active", !!b);
      skills.concat(projects).forEach(function (n) { n.classList.toggle("on", n === b); });
      var names = [];
      links.forEach(function (l) {
        var on = l.skill === b || l.project === b;
        l.path.classList.toggle("on", on);
        if (on) { var other = l.skill === b ? l.project : l.skill; other.classList.add("on"); names.push(other.textContent); }
      });
      result.textContent = b ? b.textContent + ": " + names.join(", ") + "." : "";
    }
    skills.concat(projects).forEach(function (b) {
      b.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") light(b); });
      b.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") light(pinned); });
      b.addEventListener("focus", function () { light(b); });
      b.addEventListener("blur", function () { pinned = null; light(null); });
      b.addEventListener("click", function () { pinned = b; light(b); });
    });
    new ResizeObserver(place).observe(map);
    if (document.fonts) document.fonts.ready.then(place);
  })();
})();
