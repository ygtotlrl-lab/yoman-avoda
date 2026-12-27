// app/screens/pick.js — בחירת הישיבה ומציג הטבלאות: טבלת התשתית ותקן מעטפות האתרים
import { MSG_PULL_STALE, errMsg, netTimeout } from '../../core/util.js';
import { esc, openModal, toast } from '../../core/ui.js';
import { MSG_DEV_NOTES, MSG_INFRA_TABLE, MSG_REASONS_TABLE, MSG_USAGE, MSG_WRAP_TABLE, YESHIVOT } from '../constants.js';
import { S } from '../state.js';
import { icon } from '../icons.js';
import { yaLogoSVG } from '../logos.js';
import { stIcon } from '../../core/icons.js';
import { richHTML } from '../../core/rich.js';
import { lsGet, lsSet } from '../../core/storage.js';
import { getSB } from '../domain.js';
import { gauthUser } from '../../core/gauth.js';
import { hebrewDate } from '../../core/hebrew.js';

// סמל היומן — במסך הבחירה ובאריח «מסך ראשי» שבחלון ההחלפה.
function yaMarkSVG(cls) {
  return `<svg class="${cls}" viewBox="0 0 268 264" aria-hidden="true" focusable="false"><rect x="72" y="0" width="196" height="48" rx="24" opacity="0.6"></rect><rect x="0" y="72" width="268" height="48" rx="24" opacity="0.73"></rect><rect x="28" y="144" width="240" height="48" rx="24" opacity="0.87"></rect><rect x="114" y="216" width="154" height="48" rx="24" opacity="1"></rect></svg>`;
}

// היום שמתחת לשם — היום בשבוע והתאריך העברי; מתחדש בחזרה למסך, גם אחרי חצות
function homeDay() { var e = document.getElementById('ys-pick-day'); if (e) e.textContent = _dayText(); }
function _dayText() { return 'יום ' + new Date().toLocaleDateString('he-IL', { weekday: 'long' }).replace(/^יום /, '') + ' · ' + hebrewDate(); }

// מציג הטבלאות במסך הבחירה ולא בתוך הישיבה — הן של הארגון, ומסך שנפתח מתוך מוסד נקרא כמתאר אותו.
function screenPickHTML() {
  return `
<div id="yeshivaSelect" class="yeshiva-select">
  <div class="ys-pick-card">
    <div class="ys-pick-top">
      <span class="ys-pick-tile">${yaMarkSVG('ys-pick-mark')}</span>
      <h1 class="ys-pick-h1">יומן עבודה</h1>
      <div class="ys-pick-day" id="ys-pick-day">${esc(_dayText())}</div>
    </div>
    <div class="ys-pick-body">
    <h2 class="ys-pick-lbl">מוסדות</h2>
    <div class="yeshiva-list ys-pick-btns">${YESHIVOT.map(function (y) {
      return '<button class="yeshiva-tile" data-act="pick-yeshiva" data-yeshiva="' + y.id + '"><span class="yeshiva-pic">' + yaLogoSVG(y.id) + '</span><span class="yeshiva-nm">' + esc(y.name) + '</span></button>';
    }).join('')}</div>
    <h2 class="ys-pick-lbl">כלים</h2>
    <div class="ys-pick-wides">
      <button class="ys-pick-wide is-main" id="usage-btn" data-act="usage" data-u="open" hidden><span class="ys-alt-ic">${icon('chart')}</span>${esc(MSG_USAGE)}</button>
      <button class="ys-pick-wide" data-act="dev-notes"><span class="ys-alt-ic">${icon('edit')}</span>${esc(MSG_DEV_NOTES)}</button>
    </div>
    <h2 class="ys-pick-lbl">טבלאות</h2>
    <div class="ys-pick-aside">
      <button class="ys-pick-alt" data-act="inf-open" data-doc="table"><span class="ys-alt-ic">${icon('table')}</span>${esc(MSG_INFRA_TABLE)}</button>
      <button class="ys-pick-alt" data-act="inf-open" data-doc="reasons"><span class="ys-alt-ic">${icon('bulb')}</span>${esc(MSG_REASONS_TABLE)}</button>
      <button class="ys-pick-alt" data-act="inf-open" data-doc="wrappers"><span class="ys-alt-ic">${icon('wrap')}</span>${esc(MSG_WRAP_TABLE)}</button>
    </div>
    </div>
  </div>
</div>
`;
}

// צרכנו היחיד של RAW_BASE הוא מציג הטבלאות — כתובת שנייה הייתה מקור אמת שני.
var GITHUB_USER = "ygtotlrl-lab";

var GITHUB_REPO = "yoman-avoda";

var RAW_BASE = "https://raw.githubusercontent.com/" + GITHUB_USER + "/" + GITHUB_REPO + "/main/";

// ── מציג הטבלאות ──
// הקובץ נמשך מהריפו ואינו מוטבע — עותק בקוד מתיישן; וכשל משיכה מוצג גלוי, שמסך ריק נקרא כאין נתונים.
// שתי טבלאות באותו מבנה ובאותו מציג: התקן של שש האפליקציות, ותקן מעטפות האתרים — שהקוד שלו בריפו הפרטי site-wrappers.
// plain — טבלה בלי עמודות אפליקציה: כל העמודות שאחרי המספר הן טקסט, וכותרותיהן מהקובץ (טבלת ההנמקות).
var INF_DOCS = {
  table:    { file: 'TABLE.md',    title: MSG_INFRA_TABLE },
  reasons:  { file: 'REASONS.md',  title: MSG_REASONS_TABLE, plain: true },
  wrappers: { file: 'WRAPPERS.md', title: MSG_WRAP_TABLE }
};

// הפרדה על | משאירה תא ריק בשני הקצוות
function _infCells(line) {
  var p = line.split('|');
  if (p.length && p[0].trim() === '') p.shift();
  if (p.length && p[p.length - 1].trim() === '') p.pop();
  return p.map(function (x) { return x.trim(); });
}

// ההמרה אחרי esc — המרה לפניו הייתה מחזירה HTML מהקובץ אל תוך הדף.
// תמונה — נתיב יחסי בריפו בלבד; קישור — https בלבד: כתובת אחרת נשארת טקסט.
function _infMd(t) {
  return esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
               .replace(/`([^`]+)`/g, '<code>$1</code>')
               .replace(/!\[\]\(([\w\/.-]+)\)/g, '<img class="inf-img" src="$1" alt="">')
               .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

// תא שאינו אחד משלושת הסימנים מוצג כפי שהוא ואינו נבלע.
// שם אפליקציה בלי סמל מוצג באות הראשונה — אפליקציה שנוספה לטבלה אינה נעלמת.
var INF_ICONS = {
  'יומן': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18"/><path d="M12 8h4M12 12h4M12 16h4"/>',
  'הנהלה': '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 11l2 2 4-4"/>',
  'שכר': '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 10v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/><path d="M5 14v4c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-4"/>',
  'גיוס': '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  'קופה': '<circle cx="12" cy="4.5" r="2.5"/><rect x="3" y="9" width="18" height="11" rx="2"/><path d="M9 13h6"/>',
  'שיעורים': '<path d="M3 20h18"/><rect x="4" y="5" width="3.5" height="15" rx=".5"/><rect x="8.5" y="7.5" width="3.5" height="12.5" rx=".5"/><path d="M14.2 8.6l3.4-.9 2.9 11.4-3.4.9z"/>'
};

// אפליקציית בת — עמודה ששמה נפתח בשם האם ואחריו רווח: הסמל של האם, והעמודה כולה חיוורת
function _infMother(a) {
  for (var k in INF_ICONS) if (String(a).indexOf(k + ' ') === 0) return k;
  return '';
}
function _infAppTh(a) {
  var mom = _infMother(a), icoSvg = INF_ICONS[a] || INF_ICONS[mom];
  var cellHTML = icoSvg
    ? '<svg class="inf-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + icoSvg + '</svg>'
    : '<span class="inf-ico-l" aria-hidden="true">' + esc(String(a).charAt(0)) + '</span>';
  return '<th class="inf-app' + (mom ? ' inf-sub' : '') + '" title="' + esc(a) + '" aria-label="' + esc(a) + '">' + cellHTML + '</th>';
}

function _infDot(cell) {
  if (cell === '✅') return '<span class="inf-dot ok" title="קיים"></span>';
  if (cell === '❌') return '<span class="inf-dot no" title="לא קיים — הנימוק בהערה"></span>';
  return esc(cell);
}

// אין כאן סיכום כללים — הטבלה היא ההוראה, ואין פרק כללים לפרק.
function _infParse(md, plain) {
  var lines = md.split('\n');
  var chaps = [], chap = null, cats = [], cur = null, rows = [], apps = null, width = 0;
  for (var i = 0; i < lines.length; i++) {
    var l = lines[i];
    // כל פרק נפתח בטבלה משלו — ולכן הקטגוריה שמעליו נסגרת כאן.
    if (l.indexOf('### ') === 0) {
      chap = { title: l.slice(4).trim(), cats: [] };
      chaps.push(chap);
      cur = null;
      continue;
    }
    if (l.charAt(0) !== '|') continue;
    var c = _infCells(l);
    // האפליקציות נגזרות מהעמודות שבין התקן להערה — רשימה מוקלדת הייתה מציגה עמודה תחת כותרת של אחרת.
    // כותרות העמודות נלקחות מהקובץ, לכל פרק — טבלה אחרת נושאת כותרות אחרות.
    if (c[0] === '#') {
      width = c.length;
      if (!chap) { chap = { title: '', cats: [] }; chaps.push(chap); }
      if (plain) { chap.head = { cols: c.slice(1) }; apps = []; continue; }
      apps = c.slice(3, -1);
      chap.head = { name: c[1], std: c[2], note: c[c.length - 1] };
      continue;
    }
    if (!width || c.length !== width) continue;
    // שורת סדר-הפנים אינה שורת נתונים ואינה כותרת — בלי הענף הזה היא נקראת ונזרקת.
    if (c[0] === '' && cur && c[1].charAt(0) === '↳') {
      cur.order = c[1].slice(1).trim();
      continue;
    }
    // כותרת הקטגוריה מזוהה בתא המספר הריק ולא בהדגשה
    if (!chap) { chap = { title: '', cats: [] }; chaps.push(chap); }
    if (c[0] === '') {
      cur = { title: c[1].replace(/\*\*/g, ''), order: '', rows: [] };
      cats.push(cur);
      chap.cats.push(cur);
      continue;
    }
    if (!/^\d+$/.test(c[0])) continue;
    var row = plain ? { n: Number(c[0]), cols: c.slice(1) }
                    : { n: Number(c[0]), name: c[1], std: c[2], apps: c.slice(3, -1), note: c[c.length - 1] };
    rows.push(row);
    if (!cur) { cur = { title: '—', order: '', rows: [] }; cats.push(cur); chap.cats.push(cur); }
    cur.rows.push(row);
  }
  return { chaps: chaps, cats: cats, rows: rows, apps: apps || [] };
}

// הציור נפרד מהפירוק — פתח/סגור הכל מצייר מחדש בלי למשוך שוב.
function _infHTML(d) {
  var h = '<div class="inf">';
  h += '<div class="inf-hd"><b>' + esc(INF_DOCS[S._infDoc].title) + '</b>' +
       '<span>' + d.rows.length + ' שורות · מתעדכן מ-GitHub</span></div>';

  h += '<div class="inf-card">' +
       '<div class="inf-bar"><button data-act="inf-all" data-open="1">פתיחת הכל</button>' +
       '<button data-act="inf-all" data-open="0">סגירת הכל</button>' +
       // מקרא הסימנים — רק לטבלה שיש בה עמודות אפליקציה.
       (d.apps.length ? '<span class="inf-tag"><span class="inf-dot ok"></span> קיים</span>' +
       '<span class="inf-tag"><span class="inf-dot no"></span> לא קיים, והנימוק בהערה</span>' : '') + '</div>';
  // כותרת הפרק אינה מתקפלת — פתח/סגור הכל חל על הקטגוריות בלבד.
  d.chaps.forEach(function (p) {
    if (p.title) h += '<h4 class="inf-chap">' + esc(p.title) + '</h4>';
    p.cats.forEach(function (c) {
      var head = p.head || { name: '', std: '', note: '' };
      if (head.cols) {
        h += '<details class="inf-cat"' + (S._infOpen ? ' open' : '') + '>' +
             '<summary>' + esc(c.title) + ' — ' + c.rows.length + '</summary>' +
             '<div class="inf-wrap"><table class="inf-tbl inf-plain"><thead><tr><th>#</th>' +
             head.cols.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
             c.rows.map(function (r) { return '<tr><td>' + r.n + '</td>' + r.cols.map(function (x) { return '<td>' + _infMd(x) + '</td>'; }).join('') + '</tr>'; }).join('') +
             '</tbody></table></div></details>';
        return;
      }
      // עמודת הערה שכל תאיה ריקים אינה מוצגת.
      var notes = c.rows.some(function (r) { return r.note; });
      h += '<details class="inf-cat"' + (S._infOpen ? ' open' : '') + '>' +
           '<summary>' + esc(c.title) + ' — ' + c.rows.length + '</summary>' +
           (c.order ? '<div class="inf-ord">↳ ' + _infMd(c.order) + '</div>' : '') +
           '<div class="inf-wrap"><table class="inf-tbl">' +
           '<colgroup><col class="c-n"><col class="c-t"><col class="c-s">' +
           d.apps.map(function () { return '<col class="c-a">'; }).join('') +
           (notes ? '<col class="c-r">' : '') + '</colgroup><thead><tr><th>#</th><th>' + esc(head.name) + '</th><th>' + esc(head.std) + '</th>' +
           d.apps.map(_infAppTh).join('') +
           (notes ? '<th>' + esc(head.note) + '</th>' : '') + '</tr></thead><tbody>';
      c.rows.forEach(function (r) {
        h += '<tr><td>' + r.n + '</td><td>' + _infMd(r.name) + '</td><td>' + _infMd(r.std) + '</td>' +
             r.apps.map(function (a, k) { return '<td class="inf-app' + (_infMother(d.apps[k]) ? ' inf-sub' : '') + '">' + _infDot(a) + '</td>'; }).join('') +
             (notes ? '<td>' + _infMd(r.note) + '</td>' : '') + '</tr>';
      });
      h += '</tbody></table></div></details>';
    });
  });
  h += '</div>';
  h += '</div>';
  return h;
}

// הטבלאות — מיד מהעותק שבמכשיר, ואחריו מ-GitHub; המפתחות במרשם (INF_KEYS ⟵ LS_CFG.keys)
function _infKey(doc) { return 'ya_doc_' + doc; }
var INF_KEYS = Object.keys(INF_DOCS).map(_infKey);
async function yaInfraOpen(doc) {
  doc = INF_DOCS[doc] ? doc : 'table';
  S._infDoc = doc;
  S._infOpen = false;
  var title = INF_DOCS[doc].title, had = lsGet(_infKey(doc)), md = null;
  var show = function (t) { S._infData = _infParse(t, !!INF_DOCS[doc].plain); _infPaint(); };
  openModal(title,
    '<div class="inf"><div class="inf-hd"><b>' + esc(title) + '</b>' +
    '<span>מושך מ-GitHub…</span></div></div>', '');
  if (had) show(had);
  var here = function () { return S._infDoc === doc && document.querySelector('#modal-body .inf'); };
  try {
    var res = await netTimeout(fetch(RAW_BASE + INF_DOCS[doc].file, { cache: 'no-store' }));
    if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : '—'));
    md = await res.text();
  } catch (e) {
    if (!here()) return;
    if (had) { toast(MSG_PULL_STALE, null, 'off'); return; }
    document.getElementById('modal-body').innerHTML = '<div class="inf"><div class="inf-err">' +
      stIcon('warn') + 'המשיכה מ-GitHub נכשלה — ' + esc(errMsg(e)) + '</div>' +
      '<div class="inf-bar"><button data-act="inf-open" data-doc="' + doc + '">' + icon('retry') + 'נסה שוב</button></div></div>';
    return;
  }
  if (md === had) return;
  lsSet(_infKey(doc), md);
  if (here()) show(md);
}

function _infPaint() {
  var el = document.getElementById('modal-body');
  if (el && S._infData) el.innerHTML = _infHTML(S._infData);
}

function yaInfraToggleAll(open) {
  S._infOpen = open;
  _infPaint();
}


// ── טיוטת עבודה — טקסט חופשי אחד, בחלון שנפתח מכפתור במסך הראשי: שורה אחת ב-ya_notes (מפתח dev), משותפת לכל המכשירים ──
// המסך הראשי עולה לפני הליבה (המראה והסנכרון נושאים מוסד), ולכן הקריאה והכתיבה — ישר מול הענן, ועותק במכשיר לתצוגה בלי רשת.
// נשמר במכשיר בכל הקלדה (כך שסגירת החלון אינה מאבדת דבר), ובענן — בהפסקת הקלדה וביציאה מהשדה; טעינה אינה דורסת שדה שמקלידים בו.
// שני המפתחות במרשם המכשיר (DEV_NOTES_KEYS ⟵ LS_CFG.keys) — מפתח שאינו במרשם נמחק בעלייה, והשדה עלה ריק עד שהענן ענה.
var DEV_NOTES_LS = 'ya_dev_notes', DEV_NOTES_DIRTY = 'ya_dev_notes_dirty', DEV_NOTES_KEYS = [DEV_NOTES_LS, DEV_NOTES_DIRTY], DEV_NOTES_MS = 1200, _devT = null;
function _devSt(t) { var e = document.getElementById('ysNotesSt'); if (e) e.textContent = t; }
// מה שנכתב בלי רשת נשאר במכשיר ומסומן, ונשלח בטעינה הבאה — ואינו נדרס בגרסה שבענן.
async function devNotesLoad() {
  if (lsGet(DEV_NOTES_DIRTY)) return devNotesPush(lsGet(DEV_NOTES_LS) || '');
  var el = document.getElementById('ysNotes');
  try {
    var res = await netTimeout(getSB().from('ya_notes').select('value').eq('key', 'dev').maybeSingle());
    if (res.error) throw res.error;
    var v = res.data ? res.data.value || '' : '';
    if (lsGet(DEV_NOTES_DIRTY)) return; // הוקלד בזמן הטעינה — מה שבמכשיר חדש יותר
    lsSet(DEV_NOTES_LS, v);
    if (el && document.activeElement !== el && el.value !== v) el.value = v;
  } catch (e) { console.warn('[dev-notes] טעינה', errMsg(e)); }
}
function devNotesOpen() {
  openModal(MSG_DEV_NOTES, richHTML('ysNotes', lsGet(DEV_NOTES_LS) || '', { cls: 'ys-notes-txt', label: MSG_DEV_NOTES, bar: false, attrs: 'data-inp="ys-notes" data-chg="ys-notes"' }), '', icon('edit'));
  // B ו-U ומצב השמירה — בשורת הכותרת עצמה, ליד ✕: אינה נגללת עם הטקסט; openModal הבא כותב את הכותרת מחדש
  document.getElementById('modal-title').insertAdjacentHTML('beforeend', '<span class="ys-notes-bar"><span id="ysNotesSt" class="ys-notes-st"></span>' +
    '<button type="button" class="rich-cmd" data-rich-cmd="bold" data-rich-for="ysNotes" aria-label="הדגשה"><b>B</b></button>' +
    '<button type="button" class="rich-cmd" data-rich-cmd="underline" data-rich-for="ysNotes" aria-label="קו תחתון"><u>U</u></button></span>');
  devNotesLoad();
}
function devNotesInput() {
  var el = document.getElementById('ysNotes'); if (!el) return;
  lsSet(DEV_NOTES_LS, el.value); lsSet(DEV_NOTES_DIRTY, '1');
  _devSt(''); clearTimeout(_devT); _devT = setTimeout(devNotesSave, DEV_NOTES_MS);
}
function devNotesSave() {
  clearTimeout(_devT); _devT = null;
  if (lsGet(DEV_NOTES_DIRTY)) return devNotesPush(lsGet(DEV_NOTES_LS) || '');
}
async function devNotesPush(v) {
  lsSet(DEV_NOTES_DIRTY, '1');
  try {
    var u = gauthUser();
    var res = await netTimeout(getSB().from('ya_notes').upsert({ key: 'dev', value: v, updated_at: Date.now(), updated_by: u ? u.login || null : null }, { onConflict: 'key' }));
    if (res.error) throw res.error;
    if ((lsGet(DEV_NOTES_LS) || '') === v) lsSet(DEV_NOTES_DIRTY, ''); // הוקלד עוד בזמן השליחה — נשאר ממתין
    _devSt('נשמר');
  } catch (e) { console.warn('[dev-notes] שמירה', errMsg(e)); _devSt('נשמר במכשיר'); }
}

export { DEV_NOTES_KEYS, INF_KEYS, devNotesInput, devNotesLoad, devNotesOpen, devNotesSave, homeDay, screenPickHTML, yaInfraOpen, yaInfraToggleAll, yaMarkSVG };
