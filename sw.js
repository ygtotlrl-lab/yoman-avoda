// sw.js — service worker של האפליקציה
importScripts('./app.config.js');
// מכאן נגזרת גרסת האפליקציה שבבאנר.
var CACHE_NAME = self.APP.id + '-v600';

var CORE = [
  './',
  './index.html',
  './app.config.js',
  './core/datepair.js',
  './core/boot.js',
  './core/sw.js',
  './core/ui.css',
  './core/fonts/heebo-hebrew.woff2',
  './core/fonts/heebo-latin.woff2',
  './app/style.css',
  './core/fonts/frank-ruhl-libre-hebrew.woff2',
  './core/fonts/frank-ruhl-libre-latin.woff2',
  './core/util.js',
  './core/icons.js',
  './core/share.js',
  './core/sync.js',
  './core/storage.js',
  './core/mirror.js',
  './core/log.js',
  './core/boot-run.js',
  './core/gauth.js',
  './core/push.js',
  './core/usage.js',
  './core/ui.js',
  './core/rich.js',
  './core/hebrew.js',
  './app/constants.js',
  './app/icons.js',
  './app/logos.js',
  './app/state.js',
  './app/domain.js',
  './app/domain.report.js',
  './app/screens/archive.js',
  './app/screens/entry.js',
  './app/screens/log.js',
  './app/screens/pick.js',
  './app/screens/usage.js',
  './app/globe.js',
  './app/ambience.js',
  './app/news1.mp3', './app/news2.mp3', './app/news3.mp3',
  './app/screens/settings.js',
  './app/main.js',
  './manifest.json',
  './icons/icon-192.e572c457.png',
  './icons/badge-96.af469be2.png',
  './icons/icon-512.4595273e.png',
  './icons/icon-maskable-512.2f1f36af.png'
];

// גרסאות נעוצות במדויק ולא major צף — שחרור של הספק שובר את האפליקציה בלי שינוי כאן.
// הרשימה זהה לתגיות ה-CDN של הדף: נכס שאינו כאן אינו במטמון.
var CDN_ASSETS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.111.0/dist/umd/supabase.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];

// תמונות המסכים — יורדות פעם אחת ועוברות מגרסה לגרסה; סמלי המעטפות נכתבים כאן מ-site-wrappers (tools/apps_doc.py).
var ASSETS = [
  './logos/wrappers/budget.png',
  './logos/wrappers/clalit.png',
  './logos/wrappers/complete.png',
  './logos/wrappers/duet.png',
  './logos/wrappers/firebase.png',
  './logos/wrappers/gezalt.png',
  './logos/wrappers/github.png',
  './logos/wrappers/kupas.png',
  './logos/wrappers/luach.png',
  './logos/wrappers/maayan.png',
  './logos/wrappers/mzt.png',
  './logos/wrappers/nedavot.png',
  './logos/wrappers/supabase.png',
  './logos/wrappers/tchelet.png'
];

importScripts('./core/sw.js');
