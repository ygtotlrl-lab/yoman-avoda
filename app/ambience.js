// app/ambience.js — צליל הרקע של הדשבורד: נוצר בקוד (Web Audio), בלי קובץ ובלי רשת
// שכבה נמוכה ונושמת, אקורדים איטיים שמתחלפים כל 12 שניות, פעימה עמומה, ומדי פעם צליל מכ״ם רחוק; פעולה חדשה — שני צלילים עולים.
var CHORDS = [[146.8, 220, 293.7, 349.2], [116.5, 233.1, 293.7, 440], [98, 196, 293.7, 466.2], [110, 220, 277.2, 392]];
var PINGS = [1174.7, 880, 1396.9, 1046.5], CHORD_S = 12, STEP_S = 4;

function _room(cx) {
  // הד של אולם — רעש שדועך; מחושב פעם אחת
  var n = Math.floor(cx.sampleRate * 4), b = cx.createBuffer(2, n, cx.sampleRate);
  for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
  var v = cx.createConvolver(); v.buffer = b; return v;
}
function _gain(cx, v, to) { var g = cx.createGain(); g.gain.value = v; g.connect(to); return g; }
function _note(cx, to, type, f, t, up, hold, down, vol) {
  var o = cx.createOscillator(), g = _gain(cx, 0, to);
  o.type = type; o.frequency.value = f; o.connect(g);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + up); g.gain.setValueAtTime(vol, t + up + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + up + hold + down);
  o.start(t); o.stop(t + up + hold + down + 0.1);
  return o;
}
// cx — הקשר השמע (גם Offline, לבדיקה); מחזיר את התזמון של כל קטע זמן
function ambience(cx) {
  var lim = cx.createDynamicsCompressor(), out = _gain(cx, 0, lim), room = _room(cx), wet = _gain(cx, 0.5, out), send = _gain(cx, 1, room), t0 = cx.currentTime;
  lim.connect(cx.destination); room.connect(wet);
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(0.8, t0 + 4);
  // השכבה הנמוכה — מסונן שנפתח ונסגר לאט; ההרמוניות נשמעות גם ברמקול של טלפון
  var lp = cx.createBiquadFilter(), low = _gain(cx, 0.1, out), lfo = cx.createOscillator(), dep = _gain(cx, 190, lp.frequency);
  lp.type = 'lowpass'; lp.frequency.value = 430; lp.Q.value = 2; lp.connect(low); lp.connect(_gain(cx, 0.12, send));
  lfo.frequency.value = 0.06; lfo.connect(dep); lfo.start(t0);
  [73.4, 73.7, 110.1, 146.5].forEach(function (f, i) { var o = cx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(_gain(cx, i < 2 ? 0.55 : 0.28, lp)); o.start(t0); });
  var soft = cx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1100; soft.connect(_gain(cx, 0.7, out)); soft.connect(_gain(cx, 0.8, send));
  var chord = 0, nextC = t0 + 0.5, nextB = t0 + 3, nextP = t0 + 6;
  function plan(to) {
    for (; nextC < to; nextC += CHORD_S) { CHORDS[chord++ % CHORDS.length].forEach(function (f, i) { _note(cx, soft, 'triangle', f * (1 + (i % 2 ? 0.0015 : -0.0015)), nextC + i * 0.35, 4.5, 4, 8, i ? 0.05 : 0.07); }); }
    for (; nextB < to; nextB += 3) [0, 0.34].forEach(function (d, i) { var o = _note(cx, out, 'sine', 95, nextB + d, 0.015, 0.03, 0.42, i ? 0.13 : 0.2); o.frequency.exponentialRampToValueAtTime(52, nextB + d + 0.3); });
    for (; nextP < to; nextP += 8 + Math.random() * 6) ping(PINGS[Math.random() * PINGS.length | 0], nextP, 0.035);
  }
  function ping(f, t, v) { _note(cx, send, 'sine', f, t, 0.01, 0.04, 1.6, v); _note(cx, out, 'sine', f, t, 0.01, 0.02, 0.9, v * 0.4); }
  return { plan: plan, event: function () { var t = cx.currentTime + 0.05; ping(880, t, 0.07); ping(1174.7, t + 0.22, 0.09); }, fade: function () { var t = cx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.8); } };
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
