/* Fills in links from settings.js and runs the two project demos. */
(function () {
  "use strict";
  var S = window.SETTINGS, $ = function (q, r) { return (r || document).querySelector(q); };
  var $$ = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };

  $$("[data-setting]").forEach(function (a) {
    var key = a.dataset.setting, v = S[key];
    if (!v) return;
    a.href = key === "email" ? "mailto:" + v : v;
    a.hidden = false;
  });
  if (S.photo) {
    var img = new Image();
    img.alt = "Akarsh Naik"; img.src = S.photo;
    $(".portrait").replaceChildren(img);
  }

  /* Drift demo. Same CUSUM settings as ARGUS: k 1.2, decay 0.75 or 0.95, alarm above 15. */
  (function () {
    var box = $("#drift"), N = 200, ONSET = 60, K = 1.2, LIMIT = 15, timer = 0;
    var calm = matchMedia("(prefers-reduced-motion: reduce)");
    function noise() {
      var s = 11;
      var r = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
      return Array.from({ length: N }, function () { return 0.75 * Math.sqrt(-2 * Math.log(r())) * Math.cos(6.2832 * r()); });
    }
    function run(kind) {
      var score = 0, alarm = -1;
      var z = noise().map(function (v, i) {
        var t = i - ONSET;
        if (t < 0 || !kind) return v;
        return v + (kind === "step" ? 3 : kind === "ramp" ? 0.04 * t : 1.5 * Math.sin(6.2832 * t / 50));
      });
      var c = z.map(function (v, i) {
        var d = Math.abs(v);
        score = Math.max(0, score * (d < K ? 0.75 : 0.95) + d - K);
        if (score > LIMIT && alarm < 0) alarm = i;
        return score;
      });
      return { z: z, c: c, alarm: alarm };
    }
    var ySignal = function (v) { return 30 - v * 4.2; };
    var yScore = function (v) { return 98 - Math.min(v, 24) * 1.65; };
    function draw(d, n) {
      var line = function (a, y) { return a.slice(0, n).map(function (v, i) { return (i * 200 / (N - 1)).toFixed(1) + "," + y(v).toFixed(1); }).join(" "); };
      $(".signal", box).setAttribute("points", line(d.z, ySignal));
      $(".score", box).setAttribute("points", line(d.c, yScore));
      document.dispatchEvent(new CustomEvent("driftscore", { detail: d.c[n - 1] / LIMIT }));
    }
    var limit = $(".limit", box), onset = $(".onset", box), result = $(".result", box);
    limit.setAttribute("y1", yScore(LIMIT)); limit.setAttribute("y2", yScore(LIMIT));
    onset.setAttribute("x1", ONSET * 200 / (N - 1)); onset.setAttribute("x2", ONSET * 200 / (N - 1));
    draw(run(null), N);

    function finish(d, kind) {
      result.textContent = d.alarm >= 0
        ? "Alarm " + (d.alarm - ONSET) + " readings after the fault began."
        : "No alarm. CUSUM misses this kind of fault, which is why Argus also runs an LSTM autoencoder.";
    }
    $$("button", box).forEach(function (b) {
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () {
        cancelAnimationFrame(timer);
        $$("button", box).forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
        var d = run(b.dataset.fault), start = performance.now();
        onset.removeAttribute("hidden");
        if (calm.matches) { draw(d, N); finish(d); return; }
        result.textContent = "Fault added. Watching…";
        (function tick(now) {
          var n = Math.min(N, ONSET + Math.floor(Math.max(0, now - start) / 22));
          draw(d, n);
          if (d.alarm >= 0 && n > d.alarm && result.textContent.indexOf("Alarm") !== 0) finish(d);
          if (n < N) timer = requestAnimationFrame(tick); else finish(d);
        })(start);
      });
    });
  })();

  $("#compare button").addEventListener("click", function () {
    var on = $("#compare").classList.toggle("only-changes");
    this.setAttribute("aria-pressed", String(on));
  });

  /* Tamper demo. Compares a fingerprint of the whole picture with a 16 by 16 grid of areas. */
  (function () {
    var box = $("#tamper"), view = $("canvas", box), v = view.getContext("2d"), result = $(".result", box);
    var W = view.width, H = view.height, G = 16, TW = W / G, TH = H / G, LIMIT = 14;
    var pic = document.createElement("canvas"); pic.width = W; pic.height = H;
    var p = pic.getContext("2d", { willReadFrequently: true }), original, turn = 0;
    var photo = new Image();
    var css = function (n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); };

    function changedTiles() {
      var now = p.getImageData(0, 0, W, H).data, sum = new Float64Array(G * G), exact = true;
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
        var i = (y * W + x) * 4;
        var d = Math.abs(now[i] - original[i]) + Math.abs(now[i + 1] - original[i + 1]) + Math.abs(now[i + 2] - original[i + 2]);
        if (d) { exact = false; sum[Math.floor(y / TH) * G + Math.floor(x / TW)] += d / 3; }
      }
      var tiles = [];
      sum.forEach(function (s, i) { if (s / (TW * TH) > LIMIT) tiles.push(i); });
      return { exact: exact, tiles: tiles };
    }
    function check() {
      var r = changedTiles(), n = r.tiles.length;
      v.drawImage(pic, 0, 0);
      v.strokeStyle = css("--bright"); v.lineWidth = 2;
      r.tiles.forEach(function (i) { v.strokeRect((i % G) * TW + 1, Math.floor(i / G) * TH + 1, TW - 2, TH - 2); });
      result.textContent = r.exact ? "Untouched. Exact match, no areas changed."
        : n ? "The exact match is broken, and " + n + " of 256 areas were edited."
        : "The exact match is broken, but it’s still the same photo. No areas were edited.";
    }
    function reset() { turn++; p.drawImage(photo, 0, 0, W, H); check(); }
    photo.onload = function () { p.drawImage(photo, 0, 0, W, H); original = p.getImageData(0, 0, W, H).data; check(); };
    photo.src = window.SAMPLE_PHOTO;

    var spots = [[150, 110], [270, 60], [70, 190], [310, 200]], spot = 0;
    $$("button", box).forEach(function (b) {
      b.addEventListener("click", function () {
        if (!original) return;
        if (b.dataset.do === "reset") return reset();
        if (b.dataset.do === "edit") {
          var s = spots[spot++ % spots.length];
          p.fillStyle = css("--bright"); p.beginPath(); p.arc(s[0], s[1], 26, 0, 7); p.fill();
          return check();
        }
        var mine = ++turn, small = new Image();
        small.onload = function () { if (mine === turn) { p.drawImage(small, 0, 0); check(); } };
        small.src = pic.toDataURL("image/jpeg", 0.35);
      });
    });

    var last = null;
    function at(e) { var r = view.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
    function stroke(to) {
      p.strokeStyle = css("--bright"); p.lineWidth = 14; p.lineCap = "round";
      p.beginPath(); p.moveTo(last[0], last[1]); p.lineTo(to[0] + 0.01, to[1]); p.stroke();
      last = to; check();
    }
    view.addEventListener("pointerdown", function (e) { if (!original) return; last = at(e); view.setPointerCapture(e.pointerId); stroke(last); });
    view.addEventListener("pointermove", function (e) { if (last) stroke(at(e)); });
    ["pointerup", "pointercancel"].forEach(function (n) { view.addEventListener(n, function () { last = null; }); });
  })();
})();
