/* Applies the theme from settings.js before the page is drawn.
   Add ?theme=green to the address to preview a theme without changing the setting. */
(function () {
  var s = window.SETTINGS;
  var asked = new URLSearchParams(location.search).get("theme");
  var has = function (n) { return Object.prototype.hasOwnProperty.call(s.themes, n); };
  var t = s.themes[has(asked) ? asked : s.theme] || s.themes[Object.keys(s.themes)[0]];

  function luminance(hex) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.replace(/./g, "$&$&");
    var c = [0, 2, 4].map(function (i) {
      var v = parseInt(h.substr(i, 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  var readable = function (hex) { return luminance(hex) > 0.179 ? "#000000" : "#ffffff"; };

  var root = document.documentElement.style;
  root.setProperty("--background", t.background);
  root.setProperty("--accent", t.accent);
  root.setProperty("--on-background", readable(t.background));
  // Text on the accent uses the background colour when that is easy to read.
  var a = luminance(t.accent), b = luminance(t.background);
  var contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  root.setProperty("--on-accent", contrast >= 4.5 ? t.background : readable(t.accent));
  // The brighter of the two colours, for drawing on photos.
  root.setProperty("--bright", luminance(t.background) > luminance(t.accent) ? t.background : t.accent);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t.background;

  // Hide the page for the build animation only when it is going to run.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.documentElement.classList.add("building");
  }
})();
