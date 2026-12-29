// app/screens/usage.js — «דשבורד»: מי עבד, איפה וכמה, בכל האפליקציות — חי, מהמסדים (פונקציית השרת sh-usage); לקריאה בלבד
// הנתונים — שורות לשעה: a פעולות [אפליקציה, אדם, שעה, סוג, מספר] · u זמן [אפליקציה, אדם, שעה, סוג, שניות, כניסות, מכשיר] · l כניסה אחרונה [אפליקציה, אדם, שעה, סוג, מכשיר]; שעה — מספר השעות מ-1970.
// כל התקופות, הסינונים והמדדים מחושבים כאן מאותן שורות, ולכן מעבר ביניהם מיידי; הרענון מביא רק את השעתיים האחרונות.
import { errMsg, fnUrl } from '../../core/util.js';
import { esc } from '../../core/ui.js';
import { stIcon } from '../../core/icons.js';
import { lsGet, lsSet } from '../../core/storage.js';
import { gauthIsAdmin, gauthUser } from '../../core/gauth.js';
import { MSG_USAGE_TITLE } from '../constants.js';
import { globe } from '../globe.js';
import { TUNES, soundOff, soundOn } from '../ambience.js';
import { icon } from '../icons.js';
import { getSB } from '../domain.js';

var US_APPS = { 'hanhala-ruchanit': 'הנהלה רוחנית', 'gius': 'גיוס', 'yoman-avoda': 'יומן עבודה', 'gius-rag': 'גיוס · רמת אביב ג׳', 'ha-kupa': 'הקופה', 'shiurim': 'שיעורים', 'schar-limud': 'שכר לימוד' };
var US_PERS = [['24', '24 שעות'], ['7', '7 ימים'], ['30', '30 יום'], ['all', 'משחר ההיסטוריה'], ['day', 'יום מסוים']];
var US_METS = [['ppl', 'אנשים'], ['time', 'זמן מסך'], ['dev', 'מכשירים'], ['act', 'פעולות']];
var US_POLL_MS = 30000, US_FULL_MS = 10 * 60000, US_PRE_MS = 5 * 60000, US_TRY_MS = 25000, US_H = 150;
// המטמון — כל 30 הימים, כך שהמסך נפתח מלא גם בלי רשת; המפתח במרשם המכשיר (LS_CFG.keys)
var US_LS = 'ya_usage_last', US_SND = 'ya_usage_sound', US_TUNE = 'ya_usage_tune', US_DEV = 'ya_usage_dev', USAGE_LS_KEYS = [US_LS, US_SND, US_TUNE, US_DEV];
// פעיל — נראה ב-3 השעות האחרונות; מחובר עכשיו — בשתי הדקות וחצי האחרונות (המדידה נשלחת פעם בדקה)
var US_ACT_MS = 3 * 3600000, US_LIVE_MS = 150000;

var U = { open: false, per: '24', day: null, m: 'ppl', app: null, sel: null, play: null, rows: null, lo: 0, names: {}, hw: {}, s: [], missing: [], at: 0, start: 0, full: 0, busy: false, err: '', cnt: {} };
var _poll = null, _playT = null, _drag = null, _globe = null, _clkT = null, _theme = '';
var US_BG = '#050B16', US_SIDE = 3; // הרקע של המסך, וכמה אנשים בכל צד של הגלובוס
function _el(id) { return document.getElementById(id); }

// ── שעות וימים, בשעון ירושלים ──
var _fmtH = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }), _hc = {};
function _h(h) {
  if (_hc[h]) return _hc[h];
  var p = {};
  _fmtH.formatToParts(new Date(h * 3600000)).forEach(function (x) { p[x.type] = x.value; });
  return (_hc[h] = { d: p.year + '-' + p.month + '-' + p.day, h: Number(p.hour) });
}
function _nowH() { return Math.floor(Date.now() / 3600000); }
function _dayStart(h) { return h - _h(h).h; }
function _dayBack(h, n) { var s = _dayStart(h); while (n-- > 0) s = _dayStart(s - 1); return s; }
function _dLbl(d) { var p = d.split('-'); return Number(p[2]) + '.' + Number(p[1]); }
function _hLbl(h) { return h + ':00'; }

function _range() {
  var n = _nowH(), s = U.start || 0, a;
  if (U.per === '24') return [n - 23, n];
  if (U.per === 'day') { a = U.day; var e = a; while (e < n && _h(e + 1).d === _h(a).d) e++; return [a, e]; }
  if (U.per === 'all') return [s, n];
  return [Math.max(s, _dayBack(n, U.per === '7' ? 6 : 29)), n];
}
// התקופה הקודמת — המקבילה שלפניה, באותו אורך; ביום מסוים — אותן שעות ביום שלפניו; null — «משחר ההיסטוריה», ותקופה שמתחילה לפני תחילת המדידה (השוואה לחלק מתקופה מטעה)
function _prev() {
  var r = _range(), a, b;
  if (U.per === 'day') { a = _dayStart(r[0] - 1); b = a + (r[1] - r[0]); }
  else if (U.per === '24') { a = r[0] - 24; b = r[1] - 24; }
  else if (U.per === '7' || U.per === '30') { a = _dayBack(_dayBack(_nowH(), U.per === '7' ? 6 : 29), Number(U.per)); b = a + (r[1] - r[0]); }
  else return null;
  return a < U.start ? null : [a, b];
}
function _buckets(r) {
  var o = [], h;
  if (r[1] - r[0] < 26) { for (h = r[0]; h <= r[1]; h++) o.push({ a: h, b: h, l: _hLbl(_h(h).h) }); return o; }
  // יותר משלושה חודשים — עמודה לחודש, ובלעדיהם — ליום
  var mon = r[1] - r[0] > 92 * 24;
  for (h = r[0]; h <= r[1]; h++) {
    var d = _h(h).d, k = mon ? d.slice(0, 7) : d, x = o[o.length - 1];
    if (x && x.d === k) x.b = h; else o.push({ a: h, b: h, d: k, mon: mon, l: mon ? Number(k.slice(5)) + '/' + k.slice(2, 4) : _dLbl(d) });
  }
  return o;
}
// החלון שמוצג עכשיו — הנגן, השעות שנבחרו בציר או התקופה כולה
function _win(bs) {
  if (U.play != null) return [bs[0].a, bs[Math.min(U.play, bs.length - 1)].b];
  return U.sel ? [bs[U.sel[0]].a, bs[U.sel[1]].b] : [bs[0].a, bs[bs.length - 1].b];
}

// ── תצוגת מכשירים — שמות המכשירים במקום האנשים, למסך שאחרים רואים ──
// כל שורה עוברת מהאדם למכשיר שלו, וכל המסך מצויר מאותן שורות; המספרים אינם משתנים — האדם נשאר בסוף השורה (_o) לספירה בלבד.
// מכשיר — כמו בספירה (_devs): מזהה אחד, או אותו דגם אצל אותו אדם. פעולה אינה נושאת מכשיר — היא של המכשיר שהיה פעיל אז אצל אותו אדם, באותה אפליקציה ובאותו סוג.
var _devOn = false, _dv = null;
function _o(x) { return x._o || x[1]; }
function _data() {
  if (!_devOn) return { a: U.rows.a, u: U.rows.u, l: U.rows.l, s: U.s };
  if (_dv && _dv.rows === U.rows && _dv.of === U.s) return _dv;
  var up = {}, use = {}, info = {}, V = _dv = { rows: U.rows, of: U.s, a: [], u: [], l: [], s: [], names: {}, pic: {} };
  function top(k) { while (up[k] && up[k] !== k) k = up[k]; return k; }
  function note(k, h, e) { (use[k] = use[k] || []).push([h, e]); }
  function near(k, h) { var b = null; (use[k] || []).forEach(function (x) { if (!b || Math.abs(x[0] - h) < Math.abs(b[0] - h)) b = x; }); return b && b[1]; }
  var seen = [];
  ['u', 'l'].forEach(function (k) { U.rows[k].forEach(function (x) { if (_human(x[1])) seen.push([k, x, x[k === 'u' ? 6 : 4]]); }); });
  function key(w, d) { var h = U.hw[d]; return h.indexOf('#') > 0 ? h : w + '|' + h; }
  seen.forEach(function (q) { if (!U.hw[q[2]]) return; var a = top(key(q[1][1], q[2])), b = top('d:' + q[2]); up[a] = a; up[b] = a; });
  function ent(w, d) { return d && U.hw[d] && up['d:' + d] ? 'e:' + top('d:' + d) : null; }
  function put(k, x, e, kind) {
    if (!e) { e = 'e:?' + x[1]; }
    var y = x.slice(); y[1] = e; y._o = x[1]; V[k].push(y);
    if (k !== 's') { var i = info[e] = info[e] || { from: x[2], kind: kind }; if (x[2] < i.from) i.from = x[2]; }
    return e;
  }
  seen.forEach(function (q) { var x = q[1], e = ent(x[1], q[2]); if (e) { note(x[0] + '|' + x[1] + '|' + x[3], x[2], e); note(x[1] + '|' + x[3], x[2], e); note(x[1], x[2], e); } });
  function guess(x) { return near(x[0] + '|' + x[1] + '|' + x[3], x[2]) || near(x[1] + '|' + x[3], x[2]) || near(x[1], x[2]); }
  seen.forEach(function (q) { put(q[0], q[1], ent(q[1][1], q[2]) || guess(q[1]), q[1][3]); });
  U.rows.a.forEach(function (x) { if (_human(x[1])) put('a', x, guess(x), x[3]); else V.a.push(x); });
  ['u', 'l'].forEach(function (k) { U.rows[k].forEach(function (x) { if (!_human(x[1])) V[k].push(x); }); });
  U.s.forEach(function (x) { if (_human(x[1])) put('s', x, ent(x[1], x[3]) || near(x[1], x[2] / 3600000)); });
  // השם — הדגם; כמה מכשירים מאותו דגם — ממוספרים, הוותיק ראשון
  var by = {};
  Object.keys(info).sort(function (a, b) { return info[a].from - info[b].from || (a < b ? -1 : 1); }).forEach(function (e) {
    var h = e.charAt(2) === '?' ? '' : e.indexOf('#') > 0 ? e.slice(2) : e.slice(e.lastIndexOf('|') + 1), t = h ? _hwName(h) : 'מכשיר', n = by[t] = (by[t] || 0) + 1;
    V.names[e] = t + (n > 1 ? ' ' + n : '');
    V.pic[e] = h.indexOf('#') > 0 || info[e].kind === 'pc' ? 'pc' : /^(SM-[XT]|iPad)/.test(h) ? 'tablet' : 'phone';
  });
  return V;
}
function _devSet(on) { _devOn = on; lsSet(US_DEV, on ? '1' : '0'); }

// ── החישוב ──
function _human(w) { return w !== 'model' && w !== 'gate'; }
function _name(w) { return _devOn && _dv && _dv.names[w] ? _dv.names[w] : _devOn && w !== 'model' && w !== 'gate' ? 'מכשיר' : w === 'model' ? 'מודל' : w === 'gate' ? 'משתמשים חיצוניים' : U.names[w] || 'לא ידוע'; }
function _seg(k) { return k === 'app' || k === 'model' || k === 'gate' ? k : 'web'; }
// כמה מכשירים — מזהה המכשיר נבדל בכל אפליקציה, והמכשיר עצמו (U.hw: דגם, או מחשב ומספרו) אחד לכולן.
// אותו דגם אצל אותו אדם — מכשיר אחד, אלא אם באפליקציה אחת נראו שניים; מכשיר משותף לכמה אנשים — אחד.
// מכשיר שעוד לא הזדהה — הערכה: המספר הגבוה שבאחת האפליקציות, ולא מעבר למה שהזדהה אצל אותו אדם באותו סוג.
function _devs(list) {
  var up = {}, G = {}, known = {}, n = 0, names = {};
  function top(k) { while (up[k] && up[k] !== k) k = up[k]; return k; }
  function key(x) { var h = U.hw[x.d]; return !h ? '?' + x.w + '|' + x.q : h.indexOf('#') > 0 ? h : x.w + '|' + h; }
  list.forEach(function (x) { var a = top(key(x)), b = top('d:' + x.d); up[a] = a; up[b] = a; });
  list.forEach(function (x) {
    var g = G[top(key(x))] = G[top(key(x))] || { by: {}, w: {}, h: '' }, s = x.a + '|' + x.q, h = U.hw[x.d];
    (g.by[s] = g.by[s] || {})[x.d] = 1;
    if (h) { g.h = h; g.w[x.w + '|' + x.q] = 1; } else g.w['?' + x.w + '|' + x.q] = 1;
  });
  function most(g) { return g.h.indexOf('#') > 0 ? 1 : Math.max.apply(null, Object.keys(g.by).map(function (s) { return Object.keys(g.by[s]).length; })); }
  Object.keys(G).forEach(function (k) {
    var g = G[k], c; if (!g.h) return;
    c = most(g); n += c;
    Object.keys(g.w).forEach(function (w) { w = w.replace('?', ''); known[w] = (known[w] || 0) + c; });
    var t = _hwName(g.h); names[t] = (names[t] || 0) + c;
  });
  Object.keys(G).forEach(function (k) {
    var g = G[k]; if (g.h) return;
    n += Math.max(0, most(g) - Math.max.apply(null, Object.keys(g.w).map(function (w) { return known[w.slice(1)] || 0; })));
  });
  return { n: n, names: Object.keys(names).map(function (t) { return t + (names[t] > 1 ? ' ×' + names[t] : ''); }) };
}
function _hwName(h) { var i = h.indexOf('#'); return i > 0 ? 'מחשב ' + h.slice(0, i) : h === 'iPhone' ? 'אייפון' : h === 'iPad' ? 'אייפד' : h; }

function _calc(r, who) {
  var A = {}, all = { act: 0, time: 0, ppl: {}, dev: 0 };
  if (!r || !U.rows) return { A: A, act: 0, time: 0, ppl: 0, dev: 0, devs: [] };
  var V = _data();
  function cell(x) {
    var a = A[x[0]] = A[x[0]] || { act: 0, time: 0, ppl: {}, pw: {}, dev: 0, sa: {}, st: {} };
    var p = a.ppl[x[1]] = a.ppl[x[1]] || { act: 0, time: 0, sa: {}, st: {}, d: {}, w: {}, ak: {} };
    if (_human(x[1])) all.ppl[_o(x)] = a.pw[_o(x)] = 1;
    return [a, p];
  }
  function each(k, fn) { V[k].forEach(function (x) { if (x[2] >= r[0] && x[2] <= r[1] && (!who || x[1] === who)) { var c = cell(x); fn(x, c[0], c[1]); } }); }
  each('a', function (x, a, p) { var s = _seg(x[3]); a.act += x[4]; p.act += x[4]; all.act += x[4]; a.sa[s] = (a.sa[s] || 0) + x[4]; p.sa[s] = (p.sa[s] || 0) + x[4]; if (s === 'app' || s === 'web') p.ak[x[3]] = _o(x); });
  each('u', function (x, a, p) { var s = _seg(x[3]); a.time += x[4]; p.time += x[4]; all.time += x[4]; a.st[s] = (a.st[s] || 0) + x[4]; p.st[s] = (p.st[s] || 0) + x[4]; p.d[x[6]] = x[3]; p.w[x[6]] = _o(x); });
  each('l', function (x, a, p) { if (!p.d[x[4]]) { p.d[x[4]] = x[3]; p.w[x[4]] = _o(x); } });
  // המכשירים — הרשומות של כל אדם בכל אפליקציה; סוג שנרשמו בו פעולות ואין לו מכשיר — מכשיר אחד. המודל — אחד לאפליקציה.
  var every = [];
  Object.keys(A).forEach(function (k) {
    var app = [];
    Object.keys(A[k].ppl).forEach(function (w) {
      var p = A[k].ppl[w], kinds = {}, mine = Object.keys(p.d).map(function (d) { kinds[p.d[d]] = 1; return { a: k, w: p.w[d], q: p.d[d], d: d }; });
      Object.keys(p.ak).forEach(function (q) { if (!kinds[q]) mine.push({ a: k, w: p.ak[q], q: q, d: k + ':' + p.ak[q] + ':' + q }); });
      p.dev = w === 'model' ? 1 : _devs(mine).n;
      app = app.concat(mine);
    });
    A[k].dev = _devs(app).n + (A[k].ppl.model ? 1 : 0);
    every = every.concat(app);
  });
  var dv = _devs(every);
  return { A: A, act: all.act, time: all.time, ppl: Object.keys(all.ppl).length, dev: dv.n, devs: dv.names };
}
function _appVal(a) { return U.m === 'ppl' ? Object.keys(a.pw).length : a[U.m]; }
function _pplM() { return U.m === 'ppl' ? 'act' : U.m; }

function _time(s) { var m = Math.round(s / 60); return m < 60 ? m + ' ד׳' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' ש׳'; }
function _num(v) { return Math.round(v).toLocaleString('en-US'); }
function _fmt(m) { return m === 'time' ? _time : _num; }

// ── השרת ──
async function _fetch(from, to) {
  var s = await getSB().auth.getSession(), t = s && s.data && s.data.session && s.data.session.access_token;
  if (!t) throw new Error('אין חיבור לחשבון');
  var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, US_TRY_MS);
  try {
    var r = await fetch(fnUrl('sh-usage'), { method: 'POST', signal: ac.signal, headers: { apikey: self.APP.supabase.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: from, to: to }) });
    var j = await r.json();
    if (!r.ok || !j.ok) throw new Error(r.status === 403 ? 'אין הרשאה' : 'השרת לא ענה');
    return j;
  } finally { clearTimeout(tm); }
}
// פרויקט שלא ענה — השורות הקודמות שלו נשארות, והאפליקציות שלו נרשמות כחסרות
function _put(j, from) {
  var miss = {};
  j.missing.forEach(function (a) { miss[a] = 1; });
  var old = U.rows || { a: [], u: [], l: [] }, res = {};
  ['a', 'u', 'l'].forEach(function (k) { res[k] = old[k].filter(function (x) { return x[2] < from || miss[x[0]]; }).concat(j[k]); });
  U.rows = res;
  U.s = (U.s || []).filter(function (x) { return miss[x[0]]; }).concat(j.s || []);
  Object.assign(U.names, j.names); Object.assign(U.hw, j.hw || {});
  U.missing = j.missing; U.at = j.at; U.start = j.start; U.err = '';
}
function _save() {
  var u = gauthUser(), lo = _dayBack(_nowH(), 29), keep = {};
  ['a', 'u', 'l'].forEach(function (k) { keep[k] = U.rows[k].filter(function (x) { return x[2] >= lo; }); });
  lsSet(US_LS, JSON.stringify({ w: u ? u.login : '', at: U.at, start: U.start, lo: Math.max(lo, U.lo), rows: keep, names: U.names, hw: U.hw, s: U.s }));
}
function _restore() {
  try {
    var v = JSON.parse(lsGet(US_LS) || 'null'), u = gauthUser();
    if (!v || !u || v.w !== u.login || !v.rows) return;
    U.rows = v.rows; U.names = v.names || {}; U.hw = v.hw || {}; U.s = v.s || []; U.at = v.at; U.start = v.start; U.lo = v.lo;
  } catch (e) { console.warn('[usage] מטמון', e); }
}
function _need() { var p = _prev(); return Math.min(_range()[0], p ? p[0] : Infinity, U.start ? Infinity : _nowH() - 47); }
// pre — לפני שהמסך נפתח: כל 30 הימים, כך שכל תקופה מוצגת מיד
async function _load(manual, pre) {
  if (!(U.open || pre) || U.busy) return;
  var n = _nowH(), lo = pre ? _dayBack(n, 29) : _need(), fresh = U.rows && U.full && Date.now() - U.full < US_FULL_MS && U.lo <= Math.max(lo, U.start) && !U.missing.length;
  // מה שכבר נטען — הרענון המלא מביא את החודשיים האחרונים בלבד
  var had = U.rows && U.lo <= Math.max(lo, U.start) && !U.missing.length;
  var from = fresh && !manual ? Math.max(U.lo, n - 1) : had ? Math.max(U.lo, n - 62 * 24) : Math.min(lo, U.lo || Infinity, n - 47);
  if (U.start) from = Math.max(from, U.start);
  var before = U.rows ? _calc(_range()).act : null;
  U.busy = true; _status();
  try {
    var j = await _fetch(from, n + 1);
    _put(j, j.from);
    if (!fresh || manual) { U.lo = had ? U.lo : j.from; U.full = Date.now(); }
    _save();
  } catch (e) {
    console.warn('[usage]', errMsg(e));
    U.err = navigator.onLine === false || e instanceof TypeError || (e && e.name === 'AbortError') ? 'אין חיבור' : errMsg(e);
  } finally { U.busy = false; }
  if (!U.open) return;
  _draw();
  var after = U.rows ? _calc(_range()).act : 0;
  if (before != null && after > before && U.play == null && !U.sel) _flash(after - before);
  // תקופה ארוכה שנבחרה בזמן שהבקשה הייתה בדרך
  if (!U.err && _need() < U.lo && U.lo > U.start) _load();
}
function _flash(n) {
  var k = _el('us-k-act'); if (!k) return;
  var f = document.createElement('span'); f.className = 'us-flash'; f.textContent = '\u200e+' + _num(n);
  k.appendChild(f); setTimeout(function () { f.remove(); }, 1800);
  if (_globe) _globe.wave();
}

// ── הציור — הרכיבים נשארים והגבהים משתנים, כך שכל מעבר מונפש ──
function _node(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function _keyed(box, items, make, upd) {
  if (!box) return;
  var m = box._usK = box._usK || new Map(), seen = {};
  items.forEach(function (it, i) {
    seen[it.key] = 1;
    var e = m.get(it.key);
    if (!e) { e = make(it); m.set(it.key, e); box.appendChild(e); void e.offsetHeight; }
    e.style.order = i;
    upd(e, it);
  });
  Array.from(m.keys()).forEach(function (k) { if (!seen[k]) { m.get(k).remove(); m.delete(k); } });
}
function _count(e, id, to, f) {
  var from = U.cnt[id] || 0; U.cnt[id] = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { e.textContent = f(to); return; }
  var t0 = performance.now();
  (function step() {
    if (U.cnt[id] !== to) return;
    var q = Math.min(1, (performance.now() - t0) / 550);
    e.textContent = f(from + (to - from) * (1 - Math.pow(1 - q, 3)));
    if (q < 1) requestAnimationFrame(step);
  })();
}
function _barNode(act) { var e = _node('button', 'us-bar', '<span class="us-v"></span><span class="us-s"><i class="us-gate"></i><i class="us-model"></i><i class="us-web"></i><i class="us-inst"></i></span><span class="us-n"></span><span class="us-m"></span>'); e.setAttribute('data-act', 'usage'); e.setAttribute('data-u', act); return e; }
function _segs(e, o, max) {
  var any = false;
  ['gate', 'model', 'web', 'app'].forEach(function (k) { if (o[k]) any = true; e.querySelector('.us-s .us-' + (k === 'app' ? 'inst' : k)).style.height = (o[k] || 0) / max * US_H + 'px'; });
  e.classList.toggle('is-zero', !any);
}
function _ini(n) { var w = n.replace(/^הרב /, '').replace(/[()]/g, '').split(' '); return w[0].charAt(0) + (w[1] ? w[1].charAt(0) : ''); }
function _avatar(w, app) { return '<span class="us-av"' + (app ? ' data-app="' + app + '"' : '') + '>' + (app ? '<i></i>' : '') + (_devOn ? icon((_dv && _dv.pic[w]) || 'phone') : esc(_ini(_name(w)))) + '</span>'; }

function _spark(vals) {
  var max = Math.max.apply(null, vals.concat(1)), n = vals.length;
  if (n < 2) return '';
  var pts = vals.map(function (v, i) { return (100 - i / (n - 1) * 100).toFixed(1) + ',' + (22 - v / max * 20).toFixed(1); });
  // האור שעובר — חתוך לפי השטח שמתחת לקו, ולכן בגובה הגרף בכל נקודה; והנקודה — רוכבת על הקו עם האור (_ride), ונעצרת ופועמת בקצהו: המצב עכשיו
  var cut = pts.map(function (p) { p = p.split(','); return p[0] + '% ' + (p[1] / 24 * 100).toFixed(1) + '%'; }).join(',');
  return '<svg class="us-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path class="f" d="M' + pts.join('L') + 'L0,24L100,24Z"/><path class="l" d="M' + pts.join('L') + '"/></svg><i class="us-sw" style="clip-path:polygon(' + cut + ',0% 100%,100% 100%)"></i><i class="us-tipdot"></i>';
}
// הנקודה והאור — באותו זמן ובאותו מקום; ציור מחדש ממשיך מהמקום שבו עמדו
function _ride(sp, vals) {
  var max = Math.max.apply(null, vals.concat(1)), n = vals.length, e = sp.querySelector('.us-tipdot'), f; if (!e) return;
  f = vals.map(function (v, i) { return { left: (100 - i / (n - 1) * 100) + '%', top: (22 - v / max * 20) / 24 * 100 + '%', offset: i / (n - 1) * US_RIDE }; });
  var end = f[n - 1], at = -(performance.now() % US_SWEEP);
  e.style.left = end.left; e.style.top = end.top; sp.style.setProperty('--at', at + 'ms');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.animate(f.concat({ left: end.left, top: end.top, offset: 1 }), { duration: US_SWEEP, iterations: Infinity, delay: at });
}
var US_SWEEP = 5000, US_RIDE = 0.8; // הסיבוב, והחלק שבו האור נע; והשאר — הנקודה בקצה. וכך ב-us-sweep שב-style.css
// ההשוואה לתקופה הקודמת — מוצגת בצבע אחד: יותר שימוש אינו טוב או רע
function _delta(v, p, has) {
  if (!has) return '';
  if (v === p) return 'ללא שינוי';
  if (!p) return '';
  var d = Math.round((v - p) / p * 100);
  return (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d) + '%';
}
function _prevLbl() { return U.per === '24' ? 'מול היממה הקודמת' : U.per === 'day' ? 'מול היום שלפניו' : U.per === '7' ? 'מול השבוע הקודם' : 'מול 30 הימים הקודמים'; }

// מי שנראה ב-3 השעות האחרונות — לכל אדם הרגע האחרון והאפליקציה; המחוברים עכשיו ראשונים, ואחריהם מהאחרון
function _active() {
  var o = {}, now = Date.now();
  (U.rows ? _data().s : []).forEach(function (x) { if (_human(x[1]) && now - x[2] < US_ACT_MS && (!o[x[1]] || x[2] > o[x[1]].t)) o[x[1]] = { p: x[1], app: x[0], t: x[2] }; });
  return Object.keys(o).map(function (k) { var a = o[k], m = Math.max(1, Math.round((now - a.t) / 60000)); a.live = now - a.t < US_LIVE_MS; a.ago = a.live ? 'מחובר עכשיו' : m < 60 ? 'לפני ' + m + ' דק׳' : 'לפני ' + (m < 120 ? 'שעה' : 'שעתיים'); return a; }).sort(function (a, b) { return b.t - a.t; });
}
// הפעילים — משני צדי הגלובוס, לסירוגין מימין ומשמאל, ומחוברים אליו; מי שמעבר לשישה — ממשיכים בשורה מתחתיו
function _nowDraw() {
  var a = _active().map(function (x) { return '<button class="us-nw' + (x.live ? ' is-live' : '') + '" data-app="' + x.app + '" data-act="usage" data-u="ppl:' + esc(x.p) + '">' + _avatar(x.p, x.app) + '<span><b>' + esc(_name(x.p)) + '</b><small>' + US_APPS[x.app] + '</small><small class="us-ago">' + x.ago + '</small></span></button>'; }), h = a.join('');
  if (_el('us-hero')._h === h) return;
  _el('us-hero')._h = h;
  var top = a.slice(0, US_SIDE * 2);
  _el('us-now-r').innerHTML = top.filter(function (x, i) { return !(i % 2); }).join('');
  _el('us-now-l').innerHTML = top.filter(function (x, i) { return i % 2; }).join('');
  _el('us-now').innerHTML = a.slice(US_SIDE * 2).join('');
  if (_globe) _globe.links();
}
// הגלולה שמתחת לתקופה הנבחרת — מקומה ורוחבה
function _perThumb() {
  var c = _el('us-per'), b = c && c.querySelector('.is-on'); if (!b) return;
  c.style.setProperty('--x', b.offsetLeft + 'px'); c.style.setProperty('--w', b.offsetWidth + 'px');
}
function _links() {
  _perThumb();
  var b = _el('us-globe').getBoundingClientRect(), mid = b.left + b.width / 2;
  return Array.from(document.querySelectorAll('.us-side .us-av')).map(function (e) {
    var r = e.getBoundingClientRect(), right = r.left > mid;
    return { x: (right ? r.left - 5 : r.right + 5) - b.left, y: r.top + r.height / 2 - b.top, rgb: getComputedStyle(e.querySelector('i')).borderTopColor, live: e.parentNode.classList.contains('is-live') };
  });
}
function _spot(w, h) { return { x: w / 2, y: h / 2, r: Math.min(w * 0.27, h * 0.42) }; }
function _soundIs() { return lsGet(US_SND) === '1'; }
// כל מנגינה שלוש פעמים ברצף, ואז הבאה בתור; ובכל הפעלה — הבאה בתור
function _soundPlay() { soundOn(+lsGet(US_TUNE, '0') || 0, function (n) { lsSet(US_TUNE, String((n + 1) % TUNES.length)); }); }
function _soundBtn() { var b = _el('us-snd'), on = _soundIs(); b.innerHTML = icon(on ? 'sound' : 'mute'); b.setAttribute('aria-pressed', String(on)); b.title = on ? 'השתקה' : 'צליל רקע'; }
function _devBtn() { var b = _el('us-dev'); b.innerHTML = icon(_devOn ? 'people' : 'phone'); /* האייקון — מה שהלחיצה תציג */ b.setAttribute('aria-pressed', String(_devOn)); b.title = _devOn ? 'הצגת שמות האנשים' : 'הצגת מכשירים במקום שמות'; _el('us-grid-h').textContent = _devOn ? 'כל מכשיר בכל אפליקציה' : 'כל אחד בכל אפליקציה'; }
function _clock() { var e = _el('us-clk'); if (e) e.textContent = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jerusalem' }); }

function _status() {
  var e = _el('us-upd'); if (!e) return;
  // המסך מתעדכן מעצמו, ולכן רק תקלה נכתבת
  e.textContent = U.err;
  _el('us-live').classList.toggle('is-off', !!U.err);
}

function _draw() {
  if (!U.open) return;
  _status();
  var body = _el('us-body'), sk = _el('us-skel');
  document.querySelectorAll('#us-per button').forEach(function (b) {
    var k = b.getAttribute('data-u').slice(4);
    b.classList.toggle('is-on', k === U.per); b.setAttribute('aria-pressed', String(k === U.per));
  });
  _perThumb();
  var dn = _el('us-day'); dn.hidden = U.per !== 'day';
  var ready = !!U.rows && (U.lo <= Math.max(_range()[0], U.start));
  body.hidden = !ready; sk.hidden = ready;
  if (!ready) { sk.innerHTML = U.err && !U.busy ? '<div class="us-err">' + stIcon('warn') + '<span>' + esc(U.err) + ' — אין נתונים שמורים לתקופה הזו.</span><button class="us-pill" data-act="usage" data-u="refresh">' + icon('retry') + 'ניסיון נוסף</button></div>' : _SKEL; return; }

  var r = _range(), bs = _buckets(r), w = _win(bs), F = _calc(r), C = _calc(w), pr = _prev(), P = pr ? _calc([pr[0] + w[0] - r[0], pr[0] + w[1] - r[0]]) : null;
  if (U.per === 'day') {
    var d = _h(r[0]), wd = new Date(r[0] * 3600000).toLocaleDateString('he-IL', { weekday: 'long', timeZone: 'Asia/Jerusalem' });
    _el('us-day-l').textContent = wd + ' · ' + _dLbl(d.d);
    _el('us-day-p').disabled = r[0] <= U.start; _el('us-day-n').disabled = r[1] >= _nowH();
  }
  _el('us-miss').hidden = !U.missing.length;
  _el('us-miss').textContent = U.missing.length ? 'לא התקבלו נתונים חדשים מ: ' + U.missing.map(function (a) { return US_APPS[a]; }).join(' · ') : '';

  // השורה המסכמת
  _el('us-sum').innerHTML = _summary(C, w);

  _nowDraw();

  // ארבעת המספרים — המדד של כל המסך; קו המגמה וההשוואה
  US_METS.forEach(function (m) {
    var e = _el('us-k-' + m[0]), k = m[0];
    e.classList.toggle('is-on', U.m === k); e.setAttribute('aria-pressed', String(U.m === k));
    _count(e.querySelector('b'), 'k' + k, C[k], _fmt(k));
    var sv = bs.map(function (q) { return _calc([q.a, q.b])[k]; }), sp = e.querySelector('.us-sp');
    sp.innerHTML = _spark(sv); _ride(sp, sv);
    var dl = _delta(C[k], P ? P[k] : 0, !!P);
    e.querySelector('small').textContent = dl; e.title = dl ? _prevLbl() : '';
  });
  _el('us-cmp').textContent = P ? 'האחוזים והקו האפור — ' + _prevLbl() : '';

  // ציר הזמן — והתקופה הקודמת כקו אפור
  var tk = U.m === 'time' ? 'u' : 'a', apps = Object.keys(US_APPS);
  function perB(b, only) { var o = {}; _data()[tk].forEach(function (x) { if (x[2] >= b[0] && x[2] <= b[1] && (!U.app || x[0] === U.app)) o[x[0]] = (o[x[0]] || 0) + x[4]; }); return only ? _sumO(o) : o; }
  var tv = bs.map(function (q) { return perB([q.a, q.b]); }), gv = null;
  if (pr) { var pb = _buckets(pr); gv = bs.map(function (q, i) { return pb[i] ? perB([pb[i].a, pb[i].b], true) : 0; }); }
  var mx = Math.max.apply(null, tv.map(_sumO).concat(gv || [], 1));
  _el('us-tl-h').textContent = U.sel ? bs[U.sel[0]].l + (bs[0].d ? (U.sel[1] > U.sel[0] ? ' – ' + bs[U.sel[1]].l : '') : ' – ' + _hLbl((_h(bs[U.sel[1]].b).h + 1) % 24)) : 'ציר הזמן';
  _el('us-tl')._v = { bs: bs, tv: tv };
  _keyed(_el('us-tl'), bs.map(function (q, i) { return { key: U.per + q.a, i: i, o: tv[i] }; }), function () {
    return _node('div', 'us-tb', apps.map(function (a) { return '<i data-app="' + a + '"></i>'; }).join(''));
  }, function (e, it) {
    e.querySelectorAll('i').forEach(function (i) { i.style.height = (it.o[i.getAttribute('data-app')] || 0) / mx * 100 + '%'; });
    e.classList.toggle('is-off', U.play != null ? it.i > U.play : !!U.sel && (it.i < U.sel[0] || it.i > U.sel[1]));
    e.classList.toggle('is-play', U.play === it.i);
    e.classList.toggle('is-now', bs[it.i].b >= _nowH());
  });
  var N = bs.length;
  _el('us-ghost').innerHTML = gv ? '<path d="M' + gv.map(function (v, i) { return (100 - (i + 0.5) / N * 100).toFixed(2) + ',' + (100 - v / mx * 100).toFixed(2); }).join('L') + '"/>' : '';
  var step = Math.ceil(N / (innerWidth < 640 ? 5 : 10));
  _el('us-ax').innerHTML = bs.map(function (q, i) { return '<span>' + (i % step ? '' : q.l) + '</span>'; }).join('');
  _el('us-clr').hidden = !(U.sel || U.app);
  _el('us-play').textContent = U.play != null ? '❚❚ עצירה' : '▶ הפעלה';

  // כל האפליקציות
  var Z = { act: 0, time: 0, dev: 0, ppl: {}, pw: {}, sa: {}, st: {} }, on = apps.filter(function (a) { return F.A[a]; }).sort(function (a, b) { return _appVal(F.A[b]) - _appVal(F.A[a]); });
  var am = Math.max.apply(null, on.map(function (a) { return _appVal(F.A[a]); }).concat(1));
  _el('us-app-h').textContent = US_METS.filter(function (m) { return m[0] === U.m; })[0][1];
  _keyed(_el('us-apps'), on.map(function (a) { return { key: a, x: C.A[a] || Z }; }), function (it) {
    var e = _barNode('app:' + it.key); e.setAttribute('data-app', it.key); e.querySelector('.us-n').textContent = US_APPS[it.key]; return e;
  }, function (e, it) {
    var v = _appVal(it.x);
    _segs(e, U.m === 'act' ? it.x.sa : U.m === 'time' ? it.x.st : { app: v }, am);
    _count(e.querySelector('.us-v'), 'a' + it.key, v, _fmt(U.m));
    e.querySelector('.us-m').textContent = U.m === 'time' ? _num(it.x.act) + ' פעולות' : _time(it.x.time);
    e.classList.toggle('is-dim', !!U.app && U.app !== it.key);
  });

  // כל אחד בכל אפליקציה — קנה מידה אחד לכל העמודות
  var pm = _pplM(), show = on.filter(function (a) { return !U.app || U.app === a; }), max = 1;
  show.forEach(function (a) { Object.keys(F.A[a].ppl).forEach(function (p) { max = Math.max(max, F.A[a].ppl[p][pm]); }); });
  var Zp = { act: 0, time: 0, dev: 0, sa: {}, st: {} };
  _keyed(_el('us-grid'), show.map(function (a) { return { key: a }; }), function (it) {
    var e = _node('div', 'us-pn', '<h3>' + US_APPS[it.key] + '</h3><div class="us-ch"></div>'); e.setAttribute('data-app', it.key); return e;
  }, function (e, it) {
    var f = F.A[it.key].ppl, c = (C.A[it.key] || Z).ppl, ps = Object.keys(f).sort(function (a, b) { return _human(b) - _human(a) || (a === 'model') - (b === 'model') || f[b][pm] - f[a][pm]; });
    e.style.flexGrow = ps.length; e.style.flexBasis = Math.min(1000, ps.length * 90 + 36) + 'px';
    _keyed(e.querySelector('.us-ch'), ps.map(function (p) { return { key: p, x: c[p] || Zp }; }), function (q) {
      var b = _barNode((_human(q.key) ? 'ppl:' : 'none:') + q.key); b.querySelector('.us-n').textContent = _name(q.key); return b;
    }, function (b, q) {
      _segs(b, pm === 'time' ? q.x.st : pm === 'dev' ? { app: q.x.dev } : q.x.sa, max);
      _count(b.querySelector('.us-v'), it.key + q.key, q.x[pm], function (v) { return pm === 'time' && !v ? '−' : _fmt(pm)(v); });
      b.querySelector('.us-m').textContent = pm === 'time' ? _num(q.x.act) + ' פעולות' : q.x.time ? _time(q.x.time) : '−';
    });
  });
  _heat(bs);
}
function _sumO(o) { return Object.keys(o).reduce(function (s, k) { return s + o[k]; }, 0); }

function _summary(C, w) {
  if (!C.act && !C.time) return 'אין פעילות בתקופה הזו';
  var ppl = {}, hrs = {}, top = null, app = null, hr = null;
  Object.keys(C.A).forEach(function (a) { if (!app || C.A[a].act > C.A[app].act) app = a; Object.keys(C.A[a].ppl).forEach(function (p) { if (_human(p)) ppl[p] = (ppl[p] || 0) + C.A[a].ppl[p].act; }); });
  _data().a.forEach(function (x) { if (x[2] >= w[0] && x[2] <= w[1]) { var k = _h(x[2]).h; hrs[k] = (hrs[k] || 0) + x[4]; } });
  Object.keys(ppl).forEach(function (p) { if (ppl[p] && (!top || ppl[p] > ppl[top])) top = p; });
  Object.keys(hrs).forEach(function (h) { if (hr == null || hrs[h] > hrs[hr]) hr = h; });
  var o = [];
  if (top) o.push('הכי פעיל: <b>' + esc(_name(top)) + '</b> (' + _num(ppl[top]) + ' פעולות)');
  if (app && C.A[app].act) o.push('האפליקציה המובילה: <b>' + US_APPS[app] + '</b>');
  if (hr != null) o.push('השעה העמוסה: <b>' + _hLbl(hr) + '–' + _hLbl((Number(hr) + 1) % 24) + '</b>');
  return o.join('<span class="us-dotsep">·</span>');
}

// מפת החום — יום מול שעה, בתקופה של כמה ימים
function _heat(bs) {
  var c = _el('us-heat-c'); c.hidden = !bs[0].d || bs[0].mon;
  if (c.hidden) return;
  var g = {}, mx = 1, k = U.m === 'time' ? 'u' : 'a';
  _data()[k].forEach(function (x) { if (x[2] < bs[0].a || (U.app && x[0] !== U.app)) return; var t = _h(x[2]), q = t.d + '/' + t.h; g[q] = (g[q] || 0) + x[4]; mx = Math.max(mx, g[q]); });
  var s = '<span></span>' + Array.from({ length: 24 }, function (_, h) { return '<small>' + (h % 6 ? '' : h) + '</small>'; }).join('');
  bs.slice().reverse().forEach(function (b) {
    s += '<em>' + b.l + '</em>';
    for (var h = 0; h < 24; h++) { var v = g[b.d + '/' + h] || 0; s += '<i title="' + b.l + ' · ' + _hLbl(h) + ' · ' + _fmt(U.m === 'time' ? 'time' : 'act')(v) + '"' + (v ? ' style="--v:' + (0.15 + 0.85 * Math.sqrt(v / mx)).toFixed(2) + '"' : '') + '></i>'; }
  });
  _el('us-heat').innerHTML = s;
}

// ── כרטיס אדם ──
// הכרטיס מציג את המדד הנבחר: אנשים — באילו אפליקציות ומתי לאחרונה · זמן מסך ופעולות — כמה בכל אפליקציה · מכשירים — אילו, ובאילו אפליקציות
function _person(p) {
  var r = _range(), F = _calc(r), m = U.m, hh = Array(24).fill(0), last = {}, devs = _calc(r, p), V = _data();
  var rows = Object.keys(F.A).filter(function (a) { return F.A[a].ppl[p]; }).map(function (a) { return [a, F.A[a].ppl[p]]; });
  ['a', 'u', 'l'].forEach(function (k) { V[k].forEach(function (x) {
    if (x[1] !== p || x[2] < r[0] || x[2] > r[1]) return;
    last[x[0]] = Math.max(last[x[0]] || 0, x[2]);
    if (k === 'a' && m !== 'time') hh[_h(x[2]).h] += x[4];
    if (k === 'u' && m !== 'act') hh[_h(x[2]).h] += x[4] / 60;
  }); });
  function dot(a) { return '<span data-app="' + a + '"><i></i>' + US_APPS[a] + '</span>'; }
  function when(h) { var t = _h(h); return (t.d === _h(_nowH()).d ? 'היום' : _dLbl(t.d)) + ' · ' + _hLbl(t.h); }
  var body, sum;
  if (m === 'ppl') {
    rows.sort(function (a, b) { return last[b[0]] - last[a[0]]; });
    sum = rows.length === 1 ? 'אפליקציה אחת' : rows.length + ' אפליקציות';
    body = rows.map(function (x) { return '<div class="us-li">' + dot(x[0]) + '<small>' + when(last[x[0]]) + '</small></div>'; }).join('');
  } else if (m === 'dev') {
    var D = {}, known = devs.devs.length > 0;
    rows.forEach(function (x) { Object.keys(x[1].d).forEach(function (d) { if (!U.hw[d] && known) return; var n = U.hw[d] ? _hwName(U.hw[d]) : 'מכשיר שטרם זוהה'; (D[n] = D[n] || {})[x[0]] = 1; }); });
    sum = devs.dev === 1 ? 'מכשיר אחד' : devs.dev + ' מכשירים';
    body = Object.keys(D).map(function (n) { return '<div class="us-li us-li2"><b><bdi>' + esc(n) + '</bdi></b><div>' + Object.keys(D[n]).map(dot).join('') + '</div></div>'; }).join('');
  } else {
    rows = rows.filter(function (x) { return x[1][m]; }).sort(function (a, b) { return b[1][m] - a[1][m]; });
    var mx = rows.length ? rows[0][1][m] : 1, all = rows.reduce(function (n, x) { return n + x[1][m]; }, 0);
    sum = m === 'time' ? _time(all) + ' זמן מסך' : _num(all) + ' פעולות';
    body = rows.map(function (x) { return '<div class="us-rw" data-app="' + x[0] + '"><b>' + US_APPS[x[0]] + '</b><div><i style="width:' + x[1][m] / mx * 100 + '%"></i></div><span>' + _fmt(m)(x[1][m]) + '</span></div>'; }).join('');
  }
  var hm = Math.max.apply(null, hh.concat(1));
  _el('us-ov').innerHTML = '<div class="us-veil" data-act="usage" data-u="veil"><div class="us-sheet" data-act="usage" data-u="none" role="dialog" aria-modal="true" aria-label="' + esc(_name(p)) + '">' +
    '<div class="us-top">' + _avatar(p) + '<div><h2>' + esc(_name(p)) + '</h2><div class="us-sub">' + sum + '</div></div>' +
    '<button class="us-x" data-act="usage" data-u="sheet-x" aria-label="סגירה">' + icon('close') + '</button></div>' +
    (body || '<div class="us-sub">אין פעילות בתקופה הזו</div>') +
    '<h4>באילו שעות</h4><div class="us-hrs">' + hh.map(function (v, i) { return '<i title="' + _hLbl(i) + '"' + (v ? ' style="--v:' + (0.15 + 0.85 * Math.sqrt(v / hm)).toFixed(2) + '"' : '') + '></i>'; }).join('') + '</div>' +
    '<div class="us-hrs-ax"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div></div></div>';
}
function _sheetOff() { var o = _el('us-ov'); if (o) o.innerHTML = ''; }

// ── המסך ──
var _SKEL = '<div class="us-sk h1"></div><div class="us-sk c"></div><div class="us-sk c"></div>';
function screenUsageHTML() {
  function pill(u, id, t) { return '<button class="us-pill" id="' + id + '" data-act="usage" data-u="' + u + '">' + t + '</button>'; }
  return '<div class="us-w"><div class="us-hd"><h1 lang="en" dir="ltr">' + esc(MSG_USAGE_TITLE) + '</h1>' +
    '<div class="us-live" id="us-live"><button id="us-snd" class="us-ref" data-act="usage" data-u="sound" aria-label="צליל רקע"></button><button id="us-dev" class="us-ref" data-act="usage" data-u="dev" aria-label="מכשירים במקום שמות"></button><span class="us-pulse"></span><div><b id="us-clk"></b><span id="us-upd" aria-live="polite"></span></div><button class="us-back" data-act="usage" data-u="close" aria-label="חזרה">' + icon('close') + '</button></div></div>' +
    '<div class="us-miss" id="us-miss" hidden></div>' +
    '<div class="us-who"><div class="us-hero" id="us-hero"><canvas class="us-globe" id="us-globe" aria-hidden="true"></canvas><div class="us-side" id="us-now-r"></div><div class="us-side" id="us-now-l"></div></div><div class="us-now" id="us-now"></div></div>' +
    '<div class="us-zh"><h2 lang="en" dir="ltr">Statistics</h2></div>' +
    '<div class="us-deck"><div class="us-ctl"><div class="us-per" id="us-per">' + US_PERS.map(function (p) { return '<button data-act="usage" data-u="per:' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
    '<div class="us-day" id="us-day" hidden><button id="us-day-p" data-act="usage" data-u="day:-1" aria-label="היום הקודם">›</button><b id="us-day-l"></b><button id="us-day-n" data-act="usage" data-u="day:1" aria-label="היום הבא">‹</button></div></div>' +
    US_METS.map(function (m) { return '<button class="us-k k-' + m[0] + '" id="us-k-' + m[0] + '" data-act="usage" data-u="m:' + m[0] + '"><span>' + m[1] + '</span><b>–</b><small></small><span class="us-sp"></span></button>'; }).join('') + '</div>' +
    '<div id="us-skel">' + _SKEL + '</div><div id="us-body" class="us-body" hidden>' +
    '<div class="us-sum" id="us-sum"></div>' +
    '<section class="us-c"><div class="us-th"><h2 id="us-tl-h"></h2><div class="us-r">' + pill('clear', 'us-clr', 'ניקוי הסינון') + pill('play', 'us-play', '') + '</div></div>' +
    '<div class="us-tlw"><div class="us-tl" id="us-tl"></div><svg class="us-ghost" id="us-ghost" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg><div class="us-tip" id="us-tip" hidden></div></div><div class="us-ax" id="us-ax"></div><div class="us-sub us-cmp" id="us-cmp"></div></section>' +
    '<section class="us-c"><div class="us-th"><h2>כל האפליקציות</h2><span class="us-sub" id="us-app-h"></span></div><div class="us-ch" id="us-apps"></div></section>' +
    '<div class="us-th us-th2"><h2 id="us-grid-h"></h2><span class="us-sub">כל העמודות באותו קנה מידה</span></div><div class="us-grid" id="us-grid"></div>' +
    '<div class="us-lg"><span><i class="us-inst"></i>אפליקציה מותקנת</span><span><i class="us-web"></i>דפדפן</span><span><i class="us-model"></i>מודל</span><span><i class="us-gate"></i>משתמשים חיצוניים</span></div>' +
    '<section class="us-c" id="us-heat-c" hidden><div class="us-th"><h2>מתי עובדים</h2><span class="us-sub">יום מול שעה</span></div><div class="us-heat" id="us-heat"></div></section>' +
    '</div></div><div id="us-ov"></div>';
}

function _stop() { clearInterval(_playT); _playT = null; U.play = null; }
function _play() {
  if (U.play != null) { _stop(); _draw(); return; }
  U.sel = null; U.play = 0; _draw();
  var n = _buckets(_range()).length;
  _playT = setInterval(function () { if (++U.play >= n) _stop(); _draw(); }, n > 12 ? 420 : 800);
}
// ציר הזמן — ריחוף מציג את הערכים, ולחיצה או גרירה בוחרת שעות; הזמן מימין לשמאל
function _tlAt(e) { var r = _el('us-tl').getBoundingClientRect(), n = _el('us-tl')._v.bs.length; return Math.max(0, Math.min(n - 1, Math.floor((r.right - e.clientX) / r.width * n))); }
function _tip(i, on) {
  var t = _el('us-tip'), v = _el('us-tl')._v;
  if (!t) return;
  t.hidden = !on; if (!on) return;
  var o = v.tv[i], f = _fmt(U.m === 'time' ? 'time' : 'act');
  t.innerHTML = '<b>' + v.bs[i].l + ' · ' + f(_sumO(o)) + '</b>' + Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (a) { return '<span data-app="' + a + '"><i></i>' + US_APPS[a] + ' ' + f(o[a]) + '</span>'; }).join('');
  var p = (i + 0.5) / v.bs.length * 100;
  t.style.right = p < 50 ? p + '%' : 'auto'; t.style.left = p < 50 ? 'auto' : 100 - p + '%';
}
function _wire() {
  var tl = _el('us-tl');
  tl.addEventListener('pointerdown', function (e) { _stop(); _drag = _tlAt(e); tl.setPointerCapture(e.pointerId); U.sel = [_drag, _drag]; _draw(); _tip(_drag, true); });
  tl.addEventListener('pointermove', function (e) {
    var i = _tlAt(e); _tip(i, true);
    if (_drag == null) return;
    var s = [Math.min(_drag, i), Math.max(_drag, i)];
    if (String(s) !== String(U.sel)) { U.sel = s; _draw(); }
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { tl.addEventListener(n, function (e) { _drag = null; if (e.pointerType !== 'mouse') _tip(0, false); }); });
  tl.addEventListener('pointerleave', function () { _tip(0, false); });
}
// בכל כניסה ליומן — בעלייה, ובחזרה לחזית אחרי חמש דקות: הנתונים מגיעים ברקע, והדשבורד נפתח מלא
function usagePreload() {
  // למנהלים בלבד, כמו בשרת (sh-usage)
  if (!gauthIsAdmin()) return;
  var b = _el('usage-btn'); if (b) b.hidden = false;
  if (!U.rows) _restore();
  _load(false, true);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !U.open && Date.now() - U.at > US_PRE_MS) _load(false, true);
  });
}
function _vis() { if (U.open && !document.hidden) _load(); }
function _key(e) { if (e.key !== 'Escape' || !U.open) return; if (_el('us-ov').firstChild) _sheetOff(); else usageClose(); }
function _pop() { if (U.open) _close(); }

function usageOpen() {
  if (U.open || !gauthIsAdmin()) return;
  var v = _node('div', 'usage'); v.id = 'usageView'; v.innerHTML = screenUsageHTML();
  document.body.appendChild(v); document.body.classList.add('locked');
  U.open = true; U.err = ''; U.cnt = {}; U.sel = U.app = null; U.per = '24'; U.m = 'ppl';
  if (!U.rows) _restore();
  // המסך כהה תמיד — גם הפס של הטלפון, ובסגירה חוזר לצבעו
  var th = document.querySelector('meta[name=theme-color]'); if (th) { _theme = th.content; th.content = US_BG; }
  _globe = globe(_el('us-globe'), _spot, _links);
  _devOn = lsGet(US_DEV) === '1'; _devBtn();
  _soundBtn(); if (_soundIs()) _soundPlay();
  _clock(); _clkT = setInterval(_clock, 1000);
  _wire(); _draw(); _load();
  _poll = setInterval(_vis, US_POLL_MS);
  document.addEventListener('visibilitychange', _vis);
  document.addEventListener('keydown', _key);
  // כפתור החזרה של הטלפון ושל הדפדפן סוגר את המסך
  history.pushState({ usage: 1 }, ''); addEventListener('popstate', _pop);
}
function _close() {
  _stop(); clearInterval(_poll); clearInterval(_clkT); U.open = false; _drag = null;
  soundOff();
  if (_globe) { _globe.stop(); _globe = null; }
  var th = document.querySelector('meta[name=theme-color]'); if (th && _theme) th.content = _theme;
  document.removeEventListener('visibilitychange', _vis); document.removeEventListener('keydown', _key); removeEventListener('popstate', _pop);
  var v = _el('usageView'); if (v) v.remove();
  document.body.classList.remove('locked');
}
function usageClose() { _close(); if (history.state && history.state.usage) history.back(); }

// כל הפעולות שבמסך — פעולה אחת במפה, והפרט ב-data-u
function usageAct(el) {
  var u = el.getAttribute('data-u') || '', i = u.indexOf(':'), k = i < 0 ? u : u.slice(0, i), v = i < 0 ? '' : u.slice(i + 1);
  if (k === 'open') return usageOpen();
  if (k === 'close') return usageClose();
  if (k === 'refresh') return _load(true);
  if (k === 'sound') { lsSet(US_SND, _soundIs() ? '0' : '1'); _soundBtn(); return _soundIs() ? _soundPlay() : soundOff(); }
  if (k === 'dev') { _devSet(!_devOn); _devBtn(); _sheetOff(); }
  if (k === 'sheet-x' || k === 'veil') return _sheetOff();
  if (k === 'ppl') return _person(v);
  if (k === 'none') return; // לחיצה בתוך הכרטיס, ועמודה שאינה אדם
  if (k === 'play') return _play();
  if (k === 'm') U.m = v;
  if (k === 'app') U.app = U.app === v ? null : v;
  if (k === 'clear') { _stop(); U.sel = U.app = null; }
  if (k === 'per') { _stop(); U.per = v; U.sel = null; if (v === 'day') U.day = _dayStart(_nowH()); }
  if (k === 'day') { _stop(); U.sel = null; var r = _range(); U.day = v === '-1' ? Math.max(U.start, _dayStart(r[0] - 1)) : Math.min(_dayStart(_nowH()), r[1] + 1); }
  _draw();
  if ((k === 'per' || k === 'day') && _need() < U.lo && U.lo > U.start) _load();
}

export { USAGE_LS_KEYS, usageAct, usagePreload };
