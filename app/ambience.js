// app/ambience.js — צליל הרקע של הדשבורד: שש מנגינות של מהדורת חדשות, ובכל כניסה הבאה בתור — שלוש שנוצרות בקוד (Web Audio), ושלושה קבצים (FILES, מ-Pixabay — רישיון לשימוש חופשי) שמתנגנים בלופ
// שלוש שבקוד (TUNES) בסולם מז׳ורי בהיר: תבנית צלילים קצרים שרצה, אקורדים חמים, בס ותוף רכים; שמונה תיבות מלאות ושמונה קלות לסירוגין; פעולה חדשה — שני צלילי פעמון עולים.
var STEP_S = 4;
// מנגינה: bpm · chords — לכל שתי תיבות הבס ושלושת צלילי האקורד · run — התבנית שרצה (0 — צליל האקורד הנמוך, 1–3 — אוקטבה מעליו, null — שקט) · acc — הצלילים המודגשים · bass · kick · hat — הצעדים בתיבה (16) · lead — [צעד, תדר] בכל אחד מארבעת האקורדים · voice — הכלי של המנגינה
var TUNES = [
  // מהדורה — רה מז׳ור: רה · סול · סי מינור · לה
  { bpm: 108, chords: [[73.4, 293.7, 370, 440], [98, 293.7, 392, 493.9], [123.5, 293.7, 370, 493.9], [110, 277.2, 329.6, 440]], run: [0, 2, 1, 2, 3, 2, 1, 2], acc: [0, 4, 8, 12], bass: [0, 6, 8, 14], kick: [0, 8], hat: [2, 6, 10, 14], voice: 'bell',
    lead: [[[0, 880], [6, 740], [12, 880], [16, 987.8], [24, 880]], [], [[0, 880], [6, 740], [12, 880], [16, 987.8], [24, 880]], []] },
  // מבזק — סול מז׳ור, מהיר: מיתרים קצרים וכלי נשיפה; סול · דו · רה · מי מינור
  { bpm: 122, chords: [[98, 293.7, 392, 493.9], [130.8, 261.6, 329.6, 392], [73.4, 293.7, 370, 440], [82.4, 329.6, 392, 493.9]], run: [1, 1, null, 1, 2, null, 1, null, 3, 3, null, 3, 2, null, 1, null], acc: [0, 3, 8, 11], bass: [0, 3, 8, 11, 14], kick: [0, 4, 8, 12], hat: [2, 6, 10, 14], voice: 'horn',
    lead: [[[0, 587.3], [4, 784], [12, 740], [16, 784]], [[8, 659.3], [12, 784], [16, 1046.5]], [[0, 880], [8, 740], [16, 587.3]], [[8, 784], [12, 740], [16, 659.3]]] },
  // חדשות העולם — פה מז׳ור, אוורירי: מרימבה בשלוש־שלוש־שתיים ופעמון רחב; פה · לה מינור · סי במול · דו
  { bpm: 114, chords: [[87.3, 349.2, 440, 523.3], [110, 329.6, 440, 523.3], [116.5, 349.2, 466.2, 587.3], [130.8, 329.6, 392, 523.3]], run: [1, null, 3, 2, null, 3, 1, null, 2, null, 3, 1, null, 3, 2, 3], acc: [0, 3, 6, 11], bass: [0, 6, 12], kick: [0, 6, 8], hat: [4, 12, 14], voice: 'bell',
    lead: [[[4, 1046.5], [10, 880], [16, 698.5]], [[4, 784], [10, 880], [20, 659.3]], [[0, 932.3], [6, 880], [12, 698.5], [22, 784]], [[4, 784], [16, 1046.5]]] }
];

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
function ambience(cx, tune) {
  var T = TUNES[tune % TUNES.length], S16 = 15 / T.bpm;
  var lim = cx.createDynamicsCompressor(), out = _gain(cx, 0, lim), t0 = cx.currentTime, room = _room(cx), send = _gain(cx, 0.5, room), n = 0;
  lim.connect(cx.destination); room.connect(_gain(cx, 0.5, out));
  out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(0.75, t0 + 1.5);
  var pluck = _filt(cx, 'lowpass', 2400, out), pad = _filt(cx, 'lowpass', 1500, out), hat = _filt(cx, 'highpass', 7000, out);
  pluck.connect(send); pad.connect(send);
  var nb = cx.createBuffer(1, Math.floor(cx.sampleRate * 0.05), cx.sampleRate), nd = nb.getChannelData(0);
  for (var i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd.length, 4);
  function tick(t, v) { var b = cx.createBufferSource(); b.buffer = nb; b.connect(_gain(cx, v, hat)); b.start(t); }
  function step(k, t) {
    var h = (k >> 5) % 4, c = T.chords[h], s = k % 32, q = k % 16, full = (k >> 7) % 2 === 0, x = T.run[k % T.run.length], long = S16 * 32;
    if (!s) for (var i = 1; i < 4; i++) { _note(cx, pad, 'sawtooth', c[i] * 1.002, t, 0.25, long - 1.2, 1.2, 0.028); _note(cx, pad, 'triangle', c[i] * 0.998, t, 0.25, long - 1.2, 1.2, 0.05); }
    if (x != null) _note(cx, pluck, 'triangle', x ? c[x] * 2 : c[1], t, 0.004, 0.02, 0.2, T.acc.indexOf(q) < 0 ? 0.055 : 0.1);
    if (T.bass.indexOf(q) >= 0) _note(cx, out, 'triangle', c[0] * 2, t, 0.008, 0.09, 0.16, 0.14);
    if (T.hat.indexOf(q) >= 0) tick(t, 0.16); else if (full) tick(t, 0.06);
    if (full && T.kick.indexOf(q) >= 0) _note(cx, out, 'sine', 140, t, 0.004, 0.02, 0.16, 0.24).frequency.exponentialRampToValueAtTime(65, t + 0.1);
    if (full) T.lead[h].forEach(function (l) { if (l[0] === s) (T.voice === 'horn' ? horn : bell)(l[1], t, 0.045); });
  }
  function horn(f, t, v) { _note(cx, pad, 'sawtooth', f, t, 0.03, 0.22, 0.35, v * 1.3); _note(cx, pad, 'triangle', f / 2, t, 0.03, 0.22, 0.35, v * 1.6); }
  function bell(f, t, v) { [out, send].forEach(function (to) { _note(cx, to, 'sine', f, t, 0.005, 0.05, 0.7, v); }); _note(cx, out, 'sine', f * 2, t, 0.005, 0.02, 0.3, v * 0.35); }
  return {
    plan: function (to) { for (;; n++) { var t = t0 + 0.1 + n * S16; if (t >= to) return; if (t >= cx.currentTime) step(n, t); } },
    event: function () { var t = cx.currentTime + 0.05; bell(1174.7, t, 0.12); bell(1480, t + 0.28, 0.14); },
    fade: function () { var t = cx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.6); }
  };
}

// הנגן שבמסך: פועל ונעצר, ושותק כשהמסך ברקע
var _cx = null, _am = null, _tm = null;
function _vis() { if (_cx) { if (document.hidden) _cx.suspend(); else _cx.resume(); } }
var FILES = ['news1.mp3', 'news2.mp3', 'news3.mp3'], TUNES_N = TUNES.length + FILES.length;
// מנגינה מקובץ — אותו ממשק; בלי צליל לפעולה חדשה, שלא יצרום על המנגינה. קובץ שלא נטען — המנגינה הראשונה שבקוד
function _file(cx, name) {
  var out = _gain(cx, 1, cx.destination), alt = null;
  fetch(new URL(name, import.meta.url)).then(function (r) { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then(function (b) { return cx.decodeAudioData(b); }).then(function (b) {
    var s = cx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(out); s.start();
  }).catch(function () { if (cx.state !== 'closed') alt = ambience(cx, 0); });
  return {
    plan: function (to) { if (alt) alt.plan(to); }, event: function () { if (alt) alt.event(); },
    fade: function () { if (alt) alt.fade(); out.gain.setValueAtTime(1, cx.currentTime); out.gain.linearRampToValueAtTime(0, cx.currentTime + 0.6); }
  };
}
function soundOn(tune) {
  if (_cx || !(window.AudioContext || window.webkitAudioContext)) return;
  _cx = new (window.AudioContext || window.webkitAudioContext)();
  _am = tune < TUNES.length ? ambience(_cx, tune) : _file(_cx, FILES[tune - TUNES.length]);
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

export { TUNES_N, ambience, soundEvent, soundOff, soundOn };
