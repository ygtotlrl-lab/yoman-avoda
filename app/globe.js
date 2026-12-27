// app/globe.js — הגלובוס החי שבדשבורד: כדור הארץ מרושת שמסתובב בנחת על צירו, ואורות שנעים על קווי הרשת
// מי שפעיל ב-3 השעות האחרונות מחובר אליו בקו בצבע האפליקציה שלו, ואצל מי שמחובר עכשיו נע לאורכו אור; פעולה חדשה — גל מישראל.
// ציור ב-canvas, עד 30 פריימים בשנייה, ורק כשהוא נראה; מי שביקש להפחית תנועה — תמונה אחת, בלי תנועה.
// היבשות — נקודות על רשת של 3 מעלות (81 עד -57, ובכל קו רוחב 120·cos נקודות), ביט לנקודה; נגזר מ-Natural Earth 110m, נחלת הכלל.
var LAND = 'B4IAvIAAC8CZAHzgB+g+ucDD//f/Tsd///P/iYD////G/xAAZ///0AP8YAQ///8QAP/eAA////xAAH//AB/////AAAP/9AB/////gAAB//wADu9///gAAAf/wABywv//8AAAAf/gAAwH7//5AAAAB/+AAAMB///8IAAAAP/AAAPwP///xAAAAAP7AAAP//v//8AAAAAA8IAAD//+///wAAAAAA4AAAD//3w//4AAAAAAHIAAAf///B54AAAAAAAHiAAA//++Dh4QAAAAAAA4AAA///sAweAAAAAAAACAAAH//+AECwAAAAAAAAH8AAP//+AAEEAAAAAAAAD+AAPf/8AAAAAAAAAAAAH/AAAP/4AAQwAAAAAAAAP/AAAP/gAANwAAAAAAAAP/8AAP/AAAE0cQAAAAAAP/+AAH+AAAAAOAAAAAAAf/8AAP+AAAAAKAAAAAAA//gAA/4AAAAAAAAAAAAD/4AAP+QAAAPIAAAAAAAf+AAH+YAAAP4AQAAAAA/4AAP4gAAD/wQAAAAAH+AAB/MAAA/+AAAAAAD+AAA+AAAB/+AAAAAAP4AADwAAAP/gAAAAAH4AABgAAAMfAAAAAAeAAAAAAAADgQAAAAYAAAAAAAAACAAAAMAAAAAAAAIEAAAAwAAAAAAAAEAAABgAAAAAAAAAAAAgAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAA';
var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
var RAD = Math.PI / 180, HOME = [31.8, 35], SPIN = 6 * RAD, TILT = 20 * RAD, NOD = 16 * RAD, FRAME = 1000 / 31;
var CYAN = '110,196,255', GOLD = '255,206,122';

function _vec(la, lo) { la *= RAD; lo *= RAD; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; }
function _landPts() {
  var o = [], k = 0;
  for (var la = 81; la >= -57; la -= 3) {
    var c = Math.round(120 * Math.cos(la * RAD));
    for (var i = 0; i < c; i++, k++) if (B64.indexOf(LAND.charAt(k / 6 | 0)) >> (5 - k % 6) & 1) o.push(_vec(la, -180 + (i + 0.5) * 360 / c));
  }
  return o;
}
function _gridLines() {
  var o = [], la, lo, l;
  for (lo = 0; lo < 180; lo += 20) { l = []; for (la = 0; la <= 360; la += 8) l.push(_vec(la, lo)); o.push(l); }
  for (la = -60; la <= 60; la += 20) { l = []; for (lo = 0; lo <= 360; lo += 8) l.push(_vec(la, lo)); o.push(l); }
  return o;
}
// נקודת אור רכה, מצוירת פעם אחת לכל צבע
var _glows = {};
function _glow(rgb) {
  if (_glows[rgb]) return _glows[rgb];
  var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
  var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(' + rgb + ',.95)'); g.addColorStop(0.45, 'rgba(' + rgb + ',.28)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (_glows[rgb] = c);
}

// cv — ה-canvas; spot() — מקום הכדור בתוכו: {x, y, r}; links() — הקווים: [{x, y, rgb, live}] במידות ה-canvas
function globe(cv, spot, links) {
  var cx = cv.getContext('2d'), land = _landPts(), grid = _gridLines(), home = _vec(HOME[0], HOME[1]);
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, seen = true, raf = 0, last = 0, t0 = performance.now(), rot = -HOME[1] * RAD - 0.35, lights = [], next = 0, wave = -9, L = [], G = { x: 0, y: 0, r: 0 }, W = 0, H = 0, back = null;
  var ct = Math.cos(TILT), st = Math.sin(TILT), cn = Math.cos(NOD), sn = Math.sin(NOD);

  function size() {
    var d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    W = w; H = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cx.setTransform(d, 0, 0, d, 0, 0);
    G = spot(w, h); L = links();
    // הגוף וההילה אינם משתנים — מצוירים פעם אחת לכל גודל
    back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height;
    var b = back.getContext('2d'); b.setTransform(d, 0, 0, d, 0, 0);
    var halo = Math.min(G.r * 1.5, h / 2, w / 2), g = b.createRadialGradient(G.x, G.y, G.r * 0.92, G.x, G.y, halo);
    g.addColorStop(0, 'rgba(70,150,235,.34)'); g.addColorStop(0.35, 'rgba(60,130,220,.12)'); g.addColorStop(1, 'rgba(60,130,220,0)');
    b.fillStyle = g; b.beginPath(); b.arc(G.x, G.y, halo, 0, 7); b.fill();
    g = b.createRadialGradient(G.x - G.r * 0.4, G.y - G.r * 0.45, G.r * 0.1, G.x, G.y, G.r);
    g.addColorStop(0, '#14365F'); g.addColorStop(0.6, '#0A1D38'); g.addColorStop(1, '#071327');
    b.fillStyle = g; b.beginPath(); b.arc(G.x, G.y, G.r, 0, 7); b.fill();
    b.strokeStyle = 'rgba(' + CYAN + ',.55)'; b.lineWidth = 1.2; b.stroke();
  }
  // סיבוב סביב הציר, הטיית הציר והרכנה קלה אל הצופה; z חיובי — הצד הקרוב
  var cr = 1, sr = 0;
  function put(p) {
    var x = p[0] * cr + p[2] * sr, z = p[2] * cr - p[0] * sr, y = p[1], y2 = y * cn - z * sn, z2 = z * cn + y * sn;
    return [G.x + (x * ct - y2 * st) * G.r, G.y - (x * st + y2 * ct) * G.r, z2];
  }
  function dot(rgb, x, y, r, a) { cx.globalAlpha = a; cx.drawImage(_glow(rgb), x - r, y - r, r * 2, r * 2); }

  function draw(now) {
    var t = (now - t0) / 1000, i, k, p, q;
    cr = Math.cos(rot); sr = Math.sin(rot);
    cx.clearRect(0, 0, W, H); cx.globalAlpha = 1;
    cx.drawImage(back, 0, 0, W, H);
    // הרשת — הצד הרחוק חיוור, והקרוב מעליו
    var far = new Path2D(), near = new Path2D();
    for (i = 0; i < grid.length; i++) for (p = put(grid[i][0]), k = 1; k < grid[i].length; k++, p = q) {
      q = put(grid[i][k]); var path = p[2] + q[2] > 0 ? near : far; path.moveTo(p[0], p[1]); path.lineTo(q[0], q[1]);
    }
    cx.lineWidth = 0.8; cx.strokeStyle = 'rgba(' + CYAN + ',.09)'; cx.stroke(far);
    var s = Math.max(1.1, G.r / 78);
    cx.fillStyle = 'rgb(' + CYAN + ')';
    for (i = 0; i < land.length; i++) { p = put(land[i]); if (p[2] > 0) { cx.globalAlpha = 0.25 + 0.6 * p[2]; cx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); } }
    cx.globalAlpha = 1; cx.strokeStyle = 'rgba(' + CYAN + ',.26)'; cx.stroke(near);
    // אורות שנעים על קווי הרשת
    if (!still && t > next && lights.length < 6) { lights.push({ l: grid[Math.random() * grid.length | 0], a: Math.random() * 45, v: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3), t: t, d: 4 + Math.random() * 3 }); next = t + 0.7 + Math.random() * 1.3; }
    lights = lights.filter(function (o) { return t - o.t < o.d; });
    lights.forEach(function (o) {
      var f = Math.sin((t - o.t) / o.d * Math.PI);
      for (var j = 0; j < 5; j++) {
        var at = ((o.a + (t - o.t) * o.v - j * 0.28 * Math.sign(o.v)) % 45 + 45) % 45, n = at | 0, u = at - n, A = o.l[n], B = o.l[n + 1], v = put([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u]);
        if (v[2] > -0.05) dot(CYAN, v[0], v[1], G.r * (j ? 0.035 : 0.085), f * (j ? 0.5 - j * 0.09 : 1));
      }
    });
    // ישראל — נקודת זהב, וגל ממנה; גל חזק כשנרשמה פעולה חדשה
    p = put(home);
    if (p[2] > 0) {
      var c = still ? 0.4 : t % 3.2 / 3.2;
      dot(GOLD, p[0], p[1], G.r * 0.13, 0.95); cx.strokeStyle = 'rgb(' + GOLD + ')'; cx.lineWidth = 1.2;
      cx.globalAlpha = (1 - c) * 0.7 * p[2]; cx.beginPath(); cx.arc(p[0], p[1], G.r * 0.24 * c, 0, 7); cx.stroke();
      if (t - wave < 1.8) { c = Math.max(0, t - wave) / 1.8; cx.globalAlpha = 1 - c; cx.lineWidth = 2; cx.beginPath(); cx.arc(p[0], p[1], G.r * 0.7 * c, 0, 7); cx.stroke(); }
    }
    // פעולה חדשה — גם טבעת זהב סביב הכדור, שנראית כשישראל בצד השני
    if (t - wave < 1.8) { var q = Math.max(0, t - wave) / 1.8; cx.globalAlpha = (1 - q) * 0.9; cx.strokeStyle = 'rgb(' + GOLD + ')'; cx.lineWidth = 2.5 - q; cx.beginPath(); cx.arc(G.x, G.y, G.r * (1 + 0.16 * q), 0, 7); cx.stroke(); }
    // הקווים אל מי שפעיל עכשיו
    L.forEach(function (o, n) {
      var an = Math.atan2(o.y - G.y, o.x - G.x), ex = G.x + Math.cos(an) * G.r, ey = G.y + Math.sin(an) * G.r, mx = (o.x + ex) / 2, my = o.y;
      cx.globalAlpha = o.live ? 0.9 : 0.28; cx.strokeStyle = o.rgb; cx.lineWidth = o.live ? 1.6 : 1; cx.beginPath(); cx.moveTo(o.x, o.y); cx.quadraticCurveTo(mx, my, ex, ey); cx.stroke();
      // האור נע רק אצל מי שמחובר עכשיו
      if (!o.live) return;
      for (var j = 0; j < 3; j++) {
        var u = still ? 0.5 : (t / 2.6 + n * 0.37 + j / 3) % 1, w = 1 - u;
        dot(CYAN, w * w * o.x + 2 * w * u * mx + u * u * ex, w * w * o.y + 2 * w * u * my + u * u * ey, 7, Math.sin(u * Math.PI));
      }
      dot(CYAN, ex, ey, 8, 1);
    });
    cx.globalAlpha = 1;
  }
  function tick(now) {
    raf = 0;
    if (!seen || document.hidden) return;
    if (now - last >= FRAME - 4) { rot += SPIN * Math.min(0.1, (now - (last || now)) / 1000); last = now; if (W) draw(now); }
    raf = requestAnimationFrame(tick);
  }
  function go() { if (still) { if (W) draw(performance.now()); return; } if (!raf) { last = 0; raf = requestAnimationFrame(tick); } }
  var ro = new ResizeObserver(function () { size(); go(); }), io = new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen) go(); });
  ro.observe(cv); io.observe(cv); document.addEventListener('visibilitychange', go);
  return {
    links: function () { if (W) { L = links(); go(); } },
    wave: function () { wave = (performance.now() - t0) / 1000; },
    stop: function () { seen = false; if (raf) cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', go); }
  };
}

export { globe };
