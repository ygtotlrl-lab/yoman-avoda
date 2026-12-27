// app/ambience.js — צליל הרקע של הדשבורד: פס קול של מהדורת חדשות, נוצר בקוד (Web Audio), בלי קובץ ובלי רשת
// סולם מז׳ורי בהיר ב-108 פעימות לדקה: תבנית צלילים קצרים שרצה, אקורדים חמים, בס ותוף רכים; שמונה תיבות מלאות ושמונה קלות לסירוגין; פעולה חדשה — שני צלילי פעמון עולים.
var BEAT = 60 / 108, S16 = BEAT / 4, STEP_S = 4;
// לכל שתי תיבות — הבס, ושלושת צלילי האקורד: רה · סול · סי מינור · לה
var CHORDS = [[73.4, 293.7, 370, 440], [98, 293.7, 392, 493.9], [123.5, 293.7, 370, 493.9], [110, 277.2, 329.6, 440]];
var RUN = [0, 2, 1, 2, 3, 2, 1, 2], LEAD = [[0, 880], [6, 740], [12, 880], [16, 987.8], [24, 880]];

function _room(cx) {
  // הד קצר של אולפן — רעש שדועך; מחושב פעם אחת
  var n = Math.floor(cx.sampleRate * 1.4), b = cx.createBuffer(2, n, cx.sampleRate);
  for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
  var v = cx.createConvolver(); v.buffer = b; return v;
}
function _gain(cx, v, to) { var g = cx.createGain(); g.gain.value = v; g.connect(to); return g; }
function _filt(cx, type, f, to) { var b = cx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.connect(to); return b; }
function _note(cx, to, type, f, t, up, hold, down, vol) {
  var o = cx.createOscillator(), g = _gain(cx, 0, to);
  o.type = type; o.frequency.value = f; o.connect(g);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.setValueAtTime(vol, t + up + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + up + hold + down);
  o.start(t); o.stop(t + up + hold + down + 0.05);
  return o;
}
// cx — הקשר השמע (גם Offline, לבדיקה); plan(to) מתזמן את כל הצלילים עד הרגע to
function ambience(cx) {
  var lim = cx.createDynamicsCompressor(), out = _gain(cx, 0, lim), t0 = cx.currentTime, room = _room(cx), send = _gain(cx, 0.5, room), n = 0;
  lim.connect(cx.destination); room.connect(_gain(cx, 0.5, out));
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(0.75, t0 + 1.5);
  var pluck = _filt(cx, 'lowpass', 2400, out), pad = _filt(cx, 'lowpass', 1500, out), hat = _filt(cx, 'highpass', 7000, out);
  pluck.connect(send); pad.connect(send);
  var nb = cx.createBuffer(1, Math.floor(cx.sampleRate * 0.05), cx.sampleRate), nd = nb.getChannelData(0);
  for (var i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd.length, 4);
  function tick(t, v) { var b = cx.createBufferSource(); b.buffer = nb; b.connect(_gain(cx, v, hat)); b.start(t); }
  function step(k, t) {
    var c = CHORDS[(k >> 5) % 4], s = k % 32, q = k % 16, full = (k >> 7) % 2 === 0, x = RUN[k % 8];
    if (!s) for (var i = 1; i < 4; i++) { _note(cx, pad, 'sawtooth', c[i] * 1.002, t, 0.25, 3.2, 1.2, 0.028); _note(cx, pad, 'triangle', c[i] * 0.998, t, 0.25, 3.2, 1.2, 0.05); }
    _note(cx, pluck, 'triangle', x ? c[x] * 2 : c[1], t, 0.004, 0.02, 0.2, q % 4 ? 0.055 : 0.1);
    if (q === 0 || q === 6 || q === 8 || q === 14) _note(cx, out, 'triangle', c[0] * 2, t, 0.008, 0.09, 0.16, 0.14);
    if (q % 4 === 2) tick(t, 0.16); else if (full) tick(t, 0.06);
    if (full && q % 8 === 0) _note(cx, out, 'sine', 140, t, 0.004, 0.02, 0.16, 0.24).frequency.exponentialRampToValueAtTime(65, t + 0.1);
    if (full && (k >> 5) % 4 % 2 === 0) LEAD.forEach(function (l) { if (l[0] === s) bell(l[1], t, 0.045); });
  }
  function bell(f, t, v) { [out, send].forEach(function (to) { _note(cx, to, 'sine', f, t, 0.005, 0.05, 0.7, v); }); _note(cx, out, 'sine', f * 2, t, 0.005, 0.02, 0.3, v * 0.35); }
  return {
    plan: function (to) { for (;; n++) { var t = t0 + 0.1 + n * S16; if (t >= to) return; if (t >= cx.currentTime) step(n, t); } },
    event: function () { var t = cx.currentTime + 0.05; bell(1174.7, t, 0.12); bell(1480, t + BEAT / 2, 0.14); },
    fade: function () { var t = cx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.6); }
  };
}

// הנגן שבמסך: פועל ונעצר, ושותק כשהמסך ברקע
var _cx = null, _am = null, _tm = null;
function _vis() { if (_cx) { if (document.hidden) _cx.suspend(); else _cx.resume(); } }
function soundOn() {
  if (_cx || !(window.AudioContext || window.webkitAudioContext)) return;
  _cx = new (window.AudioContext || window.webkitAudioContext)();
  _am = ambience(_cx);
  function step() { if (_cx && _cx.state === 'running') _am.plan(_cx.currentTime + STEP_S * 2); }
  _cx.resume().then(step); _tm = setInterval(step, STEP_S * 500);
  document.addEventListener('visibilitychange', _vis);
}
function soundOff() {
  if (!_cx) return;
  var c = _cx; _am.fade(); clearInterval(_tm); _cx = _am = null;
  document.removeEventListener('visibilitychange', _vis);
  setTimeout(function () { c.close(); }, 1000);
}
function soundEvent() { if (_am && _cx.state === 'running') _am.event(); }

export { ambience, soundEvent, soundOff, soundOn };
