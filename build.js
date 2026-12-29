/* The cursors that assemble the page.
   Any element with data-by is a job for the cursor of that name. data-how says how it is built:
   words appear one by one (default), "draw" opens a box, "stretch" pulls a heading to its full width. */
(function () {
  "use strict";
  var root = document.documentElement;
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  var all = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };
  var byId = function (id) { return document.getElementById(id); };

  /* The name is fitted to the window by changing letter width as well as size. */
  var name = document.querySelector(".name"), letters = all("span", name), nameWidth = 100;
  function setName(w) { letters.forEach(function (l) { l.style.fontStretch = w + "%"; }); }
  function fitName() {
    var room = name.parentElement.clientWidth - parseFloat(getComputedStyle(name.parentElement).paddingLeft) * 2 - 6;
    var measure = function (w) {
      setName(w);
      return letters.reduce(function (sum, l) { return sum + l.getBoundingClientRect().width; }, 0) / 100;
    };
    name.style.fontSize = "100px";
    var narrow = measure(50), wide = measure(150);
    var size = Math.min(innerHeight * 0.44, room * 0.62);
    size = Math.max(room / wide, Math.min(room / narrow, size));
    var lo = 50, hi = 150;
    for (var i = 0; i < 9; i++) { var mid = (lo + hi) / 2; if (measure(mid) * size > room) hi = mid; else lo = mid; }
    nameWidth = lo; setName(lo); name.style.fontSize = size + "px";
  }
  fitName();
  if (document.fonts) document.fonts.load("900 100px Anybody").then(fitName, function () {});
  var lastWidth = innerWidth;
  addEventListener("resize", function () { if (innerWidth !== lastWidth) { lastWidth = innerWidth; fitName(); } });

  /* Letters under the pointer widen and their neighbours give up the space. */
  name.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse" || calm.matches || root.classList.contains("building") && !name.classList.contains("done")) return;
    var pull = letters.map(function (l) {
      var r = l.getBoundingClientRect(), d = (e.clientX - r.left - r.width / 2) / (innerWidth * 0.13);
      return Math.exp(-d * d);
    });
    var mean = pull.reduce(function (a, b) { return a + b; }) / pull.length;
    var reach = Math.min(45, (nameWidth - 50) / mean);
    letters.forEach(function (l, i) { l.style.fontStretch = Math.max(50, Math.min(150, nameWidth + reach * (pull[i] - mean))) + "%"; });
  });
  name.addEventListener("pointerleave", function () { if (!root.classList.contains("building") || name.classList.contains("done")) setName(nameWidth); });

  if (!root.classList.contains("building")) return;

  var stage = byId("stage"), bar = byId("bar"), barText = byId("bar-text");
  var small = innerWidth < 820, roles = ["type", "copy", "layout", "image", "link"];
  var cursors = [], blocks = [], jobs = [], speed = 1, running = true, mouse = null, clock = 0, quiet = 0;

  function el(html) { var t = document.createElement("template"); t.innerHTML = html; return t.content.firstChild; }
  roles.forEach(function (role, i) {
    var node = el('<div class="cursor idle"><svg viewBox="0 0 22 26"><path d="M1 1l19 11-8.500 2.200L7.500 23z"/></svg><b>' + role + "</b></div>");
    stage.appendChild(node);
    cursors.push({ role: role, node: node, x: innerWidth * (0.1 + i * 0.2), y: innerHeight + 60, job: null });
  });

  /* Wrap words so they can appear one at a time without moving the layout. */
  function splitWords(node) {
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), texts = [], words = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    texts.forEach(function (t) {
      var f = document.createDocumentFragment();
      t.data.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { f.append(part); return; }
        var s = document.createElement("span"); s.className = "w"; s.textContent = part; f.append(s); words.push(s);
      });
      t.replaceWith(f);
    });
    return words;
  }
  function joinWords(node) {
    all(".w", node).forEach(function (s) { s.replaceWith(s.textContent); });
    node.normalize();
  }

  all("[data-block]").forEach(function (section) {
    blocks.push({ section: section, title: section.dataset.block, state: "waiting", left: 0 });
  });

  function startBlock(b) {
    b.state = "building";
    all("[data-by]", b.section).forEach(function (node) {
      b.left++;
      jobs.push({ block: b, node: node, role: node.dataset.by, how: node.dataset.how || "words", phase: "queued", t: 0 });
    });
  }
  function beginJob(j, c) {
    var slow = j.block === blocks[0] ? 2.1 : 1;
    j.phase = "travel"; j.t = 0; j.cursor = c; c.job = j; j.from = [c.x, c.y];
    var r = j.node.getBoundingClientRect();
    j.travel = Math.min(460, 170 + Math.hypot(r.left - c.x, r.top - c.y) * 0.35);
    j.box = el('<div class="box"><i></i><i></i><i></i><i></i></div>');
    j.box.style.opacity = 0; stage.appendChild(j.box);
    if (j.how === "words") { j.words = splitWords(j.node); j.time = Math.min(1000, 180 + j.words.length * 30); }
    else if (j.how === "stretch") {
      j.isName = j.node === name;
      j.full = j.isName ? nameWidth : parseFloat(getComputedStyle(j.node).fontStretch) || 100;
      j.node.style.minHeight = r.height + "px";
      j.time = j.isName ? 1500 : 750;
    } else j.time = 650;
    j.time *= slow; j.travel *= slow;
  }
  function endJob(j) {
    if (j.phase === "done") return;
    j.phase = "done";
    if (j.words) joinWords(j.node);
    j.node.style.clipPath = ""; j.node.style.minHeight = "";
    if (j.how === "stretch") { if (j.isName || j.node === name) setName(nameWidth); else j.node.style.fontStretch = ""; }
    j.node.classList.add("on", "done");
    if (j.box) j.box.remove();
    if (j.cursor) j.cursor.job = null;
    if (--j.block.left === 0) j.block.state = "done";
  }
  function finishBlock(b) {
    if (b.state === "done") return;
    if (b.state === "waiting") startBlock(b);
    jobs.filter(function (j) { return j.block === b; }).forEach(endJob);
    jobs = jobs.filter(function (j) { return j.phase !== "done"; });
  }
  function stop() {
    if (!running) return;
    running = false;
    blocks.forEach(finishBlock);
    root.classList.remove("building");
    var hadFocus = bar.contains(document.activeElement);
    bar.hidden = true; stage.replaceChildren();
    if (hadFocus) { var h = document.querySelector(".home"); h.focus({ preventScroll: true }); }
  }

  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  function place(j, dt) {
    var c = j.cursor, r = j.node.getBoundingClientRect(), pad = 6;
    var L = r.left - pad, T = r.top - pad, R = r.right + pad, B = r.bottom + pad, w = R - L, h = B - T;
    j.t += dt;
    if (j.phase === "travel") {
      var p = Math.min(1, j.t / j.travel), e = ease(p), bend = Math.sin(p * Math.PI) * 26;
      c.x = j.from[0] + (L - j.from[0]) * e + bend; c.y = j.from[1] + (T - j.from[1]) * e - bend;
      if (p < 1) return;
      j.phase = "work"; j.t = 0; j.node.classList.add("on");
    }
    var q = Math.min(1, j.t / j.time), k = ease(q);
    j.box.style.opacity = 1;
    if (j.how === "words") {
      var n = Math.ceil(q * j.words.length), last = j.words[Math.max(0, n - 1)];
      for (var i = 0; i < n; i++) j.words[i].classList.add("in");
      if (last) { var a = last.getBoundingClientRect(); c.x = a.right + 2; c.y = a.top + a.height * 0.45; }
    } else if (j.how === "draw") {
      j.node.style.clipPath = "inset(0 " + (1 - k) * 100 + "% " + (1 - k) * 100 + "% 0)";
      w *= k; h *= k; c.x = L + w; c.y = T + h;
    } else {
      var width = 50 + (j.full - 50) * k;
      if (j.isName) setName(width); else j.node.style.fontStretch = width + "%";
      var end = j.isName ? letters[letters.length - 1].getBoundingClientRect().right : textRight(j.node);
      w = end + pad - L; c.x = L + w; c.y = T + h * 0.5;
    }
    j.box.style.transform = "translate(" + L + "px," + T + "px)";
    j.box.style.width = w + "px"; j.box.style.height = h + "px";
    if (q === 1) endJob(j);
  }
  function textRight(node) { var g = document.createRange(); g.selectNodeContents(node); return g.getBoundingClientRect().right; }

  function rest(c, i, dt) {
    /* With a mouse, idle cursors hang around it at a distance. Without one, they leave.
       They also stay out of the way of the demos. */
    var show = mouse && quiet < 2600 && !busyHere, a = clock / 2600 + i * 1.2566;
    if (show) {
      var f = 1 - Math.exp(-dt / 260);
      c.x += (mouse[0] + Math.cos(a) * 120 - c.x) * f; c.y += (mouse[1] + Math.sin(a) * 96 - c.y) * f;
    }
    c.node.style.opacity = show ? 0.55 : 0;
  }

  var before = 0, ready = false, shown = "", busyHere = false;
  function frame(now) {
    if (!running) return;
    var real = Math.min(50, now - before || 16), dt = real * speed; before = now;
    clock += real; quiet += real;
    try {
      blocks.forEach(function (b) {
        if (b.state === "done") return;
        var r = b.section.getBoundingClientRect();
        if (r.bottom < 0) finishBlock(b);
        else if (b.state === "waiting" && ready && r.top < innerHeight * 0.72) startBlock(b);
      });
      jobs.forEach(function (j) {
        if (j.phase !== "queued") return;
        /* Start a job once it is on screen, so nothing is built where nobody can see it. */
        var r = j.node.getBoundingClientRect();
        if (r.top > innerHeight * 0.96) return;
        if (r.bottom < 0) { endJob(j); return; }
        var c = cursors.find(function (c) { return !c.job && c.role === j.role; });
        if (c) beginJob(j, c);
      });
      var backlog = jobs.filter(function (j) { return j.phase === "queued" && j.node.getBoundingClientRect().top < innerHeight * 0.96; }).length;
      jobs.forEach(function (j) { if (j.phase === "travel" || j.phase === "work") place(j, dt * (j.block === blocks[0] ? 1 : 1 + backlog * 0.18)); });
      jobs = jobs.filter(function (j) { return j.phase !== "done"; });

      cursors.forEach(function (c, i) {
        c.node.classList.toggle("idle", !c.job);
        if (c.job) c.node.style.opacity = 1; else rest(c, i, dt);
        c.node.style.transform = "translate(" + c.x + "px," + c.y + "px)";
      });
      var busy = cursors.filter(function (c) { return c.job; });
      if (busy.length) {
        var text = busy.length + (busy.length === 1 ? " cursor" : " cursors") + (small ? " at work" : " building " + busy[0].job.block.title);
        if (text !== shown) barText.textContent = shown = text;
        bar.hidden = false; bar.dataset.last = clock;
      } else if (clock - (bar.dataset.last || 0) > 900 && !bar.contains(document.activeElement)) bar.hidden = true;
    } catch (err) { stop(); throw err; }
    requestAnimationFrame(frame);
  }

  addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") { mouse = [e.clientX, e.clientY]; quiet = 0; busyHere = !!(e.target.closest && e.target.closest("figure, .demo")); } }, { passive: true });
  document.addEventListener("focusin", function (e) {
    var s = e.target.closest("[data-block]");
    blocks.forEach(function (b) { if (b.section === s) finishBlock(b); });
  });
  byId("skip").addEventListener("click", stop);
  byId("speed").addEventListener("click", function () { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; this.textContent = speed + "×"; this.setAttribute("aria-label", "Animation speed, " + speed + " times"); });
  addEventListener("keydown", function (e) { if (e.key === "Escape") stop(); });
  addEventListener("beforeprint", stop);
  calm.addEventListener("change", function () { if (calm.matches) stop(); });
  var replay = byId("replay");
  replay.hidden = false;
  replay.addEventListener("click", function () { history.scrollRestoration = "manual"; scrollTo({ top: 0, behavior: "instant" }); location.href = location.pathname + location.search; });

  var go = function () { ready = true; };
  if (document.fonts) document.fonts.ready.then(function () { fitName(); go(); }, go); 
  setTimeout(go, 1500);
  requestAnimationFrame(frame);
})();
