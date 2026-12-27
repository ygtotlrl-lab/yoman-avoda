// app/ambience.js — צליל הרקע של הדשבורד: שלושה ג׳ינגלים של מהדורת חדשות (מ-Pixabay — רישיון לשימוש חופשי), כל אחד שלוש פעמים ברצף ואז הבא בתור, וחוזר חלילה
// הקבצים ברשימת הקליפה (sw.js), ולכן מתנגנים גם בלי רשת; הצליל שותק כשהמסך ברקע.
var TUNES = ['news1.mp3', 'news2.mp3', 'news3.mp3'], TIMES = 3;
var _cx = null, _out = null;
function _vis() { if (_cx) { if (document.hidden) _cx.suspend(); else _cx.resume(); } }
// tune — הראשונה; onTune — נקראת בכל מנגינה שמתחילה
function soundOn(tune, onTune) {
  if (_cx || !window.AudioContext) return;
  var cx = _cx = new AudioContext(), out = _out = cx.createGain();
  out.connect(cx.destination); cx.resume();
  function play(n) {
    n %= TUNES.length;
    fetch(new URL(TUNES[n], import.meta.url)).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (b) { return cx.decodeAudioData(b); }).then(function (b) {
      if (_cx !== cx) return;
      var s = cx.createBufferSource(), t = cx.currentTime + 0.05;
      s.buffer = b; s.loop = true; s.connect(out); s.start(t); s.stop(t + b.duration * TIMES);
      s.onended = function () { if (_cx === cx) play(n + 1); };
      onTune(n);
    }).catch(function (e) { console.warn('[ambience]', e); });
  }
  play(tune);
  document.addEventListener('visibilitychange', _vis);
}
function soundOff() {
  if (!_cx) return;
  var c = _cx, t = c.currentTime;
  _out.gain.setValueAtTime(1, t); _out.gain.linearRampToValueAtTime(0, t + 0.6);
  _cx = _out = null;
  document.removeEventListener('visibilitychange', _vis);
  setTimeout(function () { c.close(); }, 800);
}

export { TUNES, soundOff, soundOn };
