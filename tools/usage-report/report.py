# tools/usage-report/report.py — דוח השימוש היומי: שתי תמונות PNG מהתוצאות של q-*.sql
# הקלט — קובץ JSON לכל פרויקט (התוצאה של השאילתה, השדה r), והפלט — usage-1.png (כל האפליקציות) ו-usage-2.png (כל משתמש).
# שימוש: python3 report.py <פלט> <json>...   ·   הגופן — Heebo מ-core/fonts, והצבעים — צבעי האפליקציות בלבד.
import base64, html, json, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
TZ = ZoneInfo('Asia/Jerusalem')
APPS = [  # בסדר העמודות שבטבלת התשתית
    ('hanhala-ruchanit', 'הנהלה רוחנית', '#1a3a6b'),
    ('schar-limud', 'שכר לימוד', '#1f5242'),
    ('yoman-avoda', 'יומן עבודה', '#1E6FBF'),
    ('gius', 'גיוס', '#1c7278'),
    ('ha-kupa', 'הקופה', '#7C5CB0'),
    ('shiurim', 'שיעורים', '#96693F'),
    ('gius-rag', 'גיוס · רמת אביב ג׳', '#0B55A6'),
]
SHADE = {'pc': 1.0, 'app': 0.70, 'mobile': 0.45, 'model': 0.28}
DEV_NAME = {'pc': 'מחשב', 'app': 'אפליקציה מותקנת', 'mobile': 'דפדפן בטלפון', 'model': 'מודל'}
INK, MUTED, LINE, BG = '#1d2433', '#6b7383', '#e4e7ec', '#ffffff'
SECRET = 'חסוי — לא להעברה'


def tint(hexc, a):
    h = hexc.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    m = lambda c: round(c * a + 255 * (1 - a))
    return '#%02x%02x%02x' % (m(r), m(g), m(b))


def esc(s):
    return html.escape(str(s))


def mins(secs):
    m = round(secs / 60)
    return f'{m // 60}:{m % 60:02d} ש׳' if m >= 60 else f'{m} דק׳'


def load(paths):
    acts, usage = [], []
    for p in paths:
        r = json.loads(Path(p).read_text())
        r = r.get('r', r)
        acts += r.get('acts') or []
        usage += r.get('usage') or []
    return acts, usage


def font_css():
    out = ''
    for f, rng in (('heebo-hebrew.woff2', 'U+0590-05FF, U+200C-2010, U+20AA, U+25CC, U+FB1D-FB4F'), ('heebo-latin.woff2', 'U+0000-00FF, U+2000-206F')):
        b = base64.b64encode((ROOT / 'core' / 'fonts' / f).read_bytes()).decode()
        out += f"@font-face{{font-family:Heebo;src:url(data:font/woff2;base64,{b}) format('woff2');font-weight:100 900;unicode-range:{rng}}}"
    return out


CSS = f"""
*{{box-sizing:border-box;margin:0}}
body{{font-family:Heebo,sans-serif;background:#f4f5f7;color:{INK};direction:rtl;width:1080px;padding:36px}}
.secret{{display:inline-block;border:1.5px solid {INK};border-radius:8px;padding:4px 14px;font-weight:700;font-size:20px;letter-spacing:.5px}}
h1{{font-size:38px;font-weight:800;margin:18px 0 4px}}
.sub{{color:{MUTED};font-size:20px;margin-bottom:26px}}
.card{{background:{BG};border-radius:20px;padding:26px 28px;margin-bottom:20px}}
.card h2{{font-size:24px;font-weight:700;margin-bottom:18px;display:flex;align-items:center;gap:10px}}
.dot{{width:14px;height:14px;border-radius:50%;display:inline-block}}
.kpis{{display:grid;grid-template-columns:repeat(4,1fr);gap:0}}
.kpi{{padding:4px 18px;border-inline-start:1px solid {LINE}}}
.kpi:first-child{{border-inline-start:0}}
.kpi b{{display:block;font-size:46px;font-weight:800;line-height:1.1}}
.kpi span{{color:{MUTED};font-size:19px}}
.app{{margin-bottom:22px}}
.app:last-child{{margin-bottom:0}}
.app .nm{{font-size:22px;font-weight:700;margin-bottom:8px;display:flex;justify-content:space-between}}
.track{{height:26px;border-radius:13px;background:#eef0f3;display:flex;overflow:hidden}}
.app .meta{{color:{MUTED};font-size:18px;margin-top:6px}}
.up{{color:{INK};font-weight:700}}
.hours{{display:flex;align-items:flex-end;gap:6px;height:230px;border-bottom:1px solid {LINE}}}
.hcol{{flex:1;display:flex;flex-direction:column-reverse;border-radius:5px 5px 0 0;overflow:hidden}}
.hlab{{display:flex;gap:6px;margin-top:6px}}
.hlab span{{flex:1;text-align:center;font-size:14px;color:{MUTED}}}
.legend{{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:14px;font-size:17px;color:{MUTED}}}
.legend i{{display:inline-block;width:12px;height:12px;border-radius:3px;margin-inline-end:6px;vertical-align:-1px}}
.idle{{color:{MUTED};font-size:19px}}
.cols{{display:flex;gap:22px;align-items:flex-end;flex-wrap:wrap}}
.col{{width:120px;text-align:center}}
.col .n{{font-size:24px;font-weight:800;margin-bottom:6px}}
.col .bar{{height:190px;display:flex;flex-direction:column-reverse;justify-content:flex-start}}
.col .bar div{{border-radius:4px;margin-top:2px}}
.col .who{{font-size:18px;font-weight:700;margin-top:10px;line-height:1.25}}
.col .sm{{font-size:15px;color:{MUTED};margin-top:2px}}
"""


def page(body):
    return f'<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>{font_css()}{CSS}</style></head><body>{body}</body></html>'


def build(acts, usage, now):
    t0 = now - timedelta(hours=24)
    span = f'{t0.strftime("%d.%m %H:%M")} — {now.strftime("%d.%m %H:%M")}'
    head = f'<div class="secret">{SECRET}</div><h1>{{title}}</h1><div class="sub">24 השעות האחרונות · {span}</div>'
    cur = [a for a in acts if a['per'] == 'cur']
    prev = [a for a in acts if a['per'] == 'prev']
    ucur = [u for u in usage if u['per'] == 'cur']
    people = lambda rows: sum(a['n'] for a in rows if a['who'] != 'model')
    model = lambda rows: sum(a['n'] for a in rows if a['who'] == 'model')
    who_in = {(u['app'], u['person']) for u in ucur if u['opens'] > 0} | {(a['app'], a['person']) for a in cur if a['who'] == 'app'}
    secs = sum(u['secs'] for u in ucur)

    # ── תמונה 1 — כל האפליקציות ──
    kp = f'''<div class="card kpis">
      <div class="kpi"><b>{people(cur):,}</b><span>פעולות של אנשים</span></div>
      <div class="kpi"><b>{model(cur):,}</b><span>פעולות של מודל</span></div>
      <div class="kpi"><b>{len({p for _, p in who_in})}</b><span>אנשים שנכנסו</span></div>
      <div class="kpi"><b>{mins(secs)}</b><span>סך זמן השימוש</span></div></div>'''
    rows, idle, mx = [], [], 1
    for aid, nm, col in APPS:
        c = [a for a in cur if a['app'] == aid]
        mx = max(mx, people(c) + model(c))
    for aid, nm, col in sorted(APPS, key=lambda x: -(people([a for a in cur if a['app'] == x[0]]) + model([a for a in cur if a['app'] == x[0]]))):
        c = [a for a in cur if a['app'] == aid]
        p = [a for a in prev if a['app'] == aid]
        hp, hm = people(c), model(c)
        if hp + hm == 0:
            idle.append(nm)
            continue
        was = people(p) + model(p)
        cmp = 'אין נתון קודם' if was == 0 else (('עלייה' if hp + hm >= was else 'ירידה') + f' של {abs(round((hp + hm - was) * 100 / was))}% מול 24 השעות שלפני')
        rows.append(f'''<div class="app"><div class="nm"><span>{esc(nm)}</span><span>{hp + hm:,}</span></div>
          <div class="track"><div style="width:{hp * 100 / mx:.2f}%;background:{col}"></div><div style="width:{hm * 100 / mx:.2f}%;background:{tint(col, .35)}"></div></div>
          <div class="meta">אנשים {hp:,} · מודל {hm:,} · {cmp}</div></div>''')
    hrs = [(t0 + timedelta(hours=i + 1)).hour for i in range(24)]
    by = {}
    for a in cur:
        by.setdefault(a['hr'], {}).setdefault(a['app'], 0)
        by[a['hr']][a['app']] += a['n']
    hmax = max([sum(v.values()) for v in by.values()] + [1])
    cols = ''
    for h in hrs:
        segs = ''.join(f'<div style="height:{by[h][aid] * 210 / hmax:.1f}px;background:{col}"></div>' for aid, _, col in APPS if by.get(h, {}).get(aid))
        cols += f'<div class="hcol">{segs}</div>'
    labs = ''.join(f'<span>{h if i % 3 == 2 else ""}</span>' for i, h in enumerate(hrs))
    used = [x for x in APPS if any(by.get(h, {}).get(x[0]) for h in hrs)]
    leg = ''.join(f'<span><i style="background:{col}"></i>{esc(nm)}</span>' for _, nm, col in used)
    img1 = head.format(title='שימוש באפליקציות') + kp
    if rows:
        img1 += f'<div class="card"><h2>פעולות לפי אפליקציה</h2>{"".join(rows)}<div class="legend"><span><i style="background:{INK}"></i>אנשים — צבע מלא</span><span><i style="background:{tint(INK, .35)}"></i>מודל — גוון בהיר</span></div></div>'
    img1 += f'<div class="card"><h2>מתי עבדו</h2><div class="hours">{cols}</div><div class="hlab">{labs}</div><div class="legend">{leg}</div></div>'
    if idle:
        img1 += f'<div class="card idle">בלי פעולות: {" · ".join(esc(x) for x in idle)}</div>'

    # ── תמונה 2 — כל משתמש בכל אפליקציה ──
    cards = ''
    for aid, nm, col in APPS:
        c = [a for a in cur if a['app'] == aid]
        u = [x for x in ucur if x['app'] == aid]
        names = sorted({a['person'] for a in c if a['who'] == 'app'} | {x['person'] for x in u})
        people_cols = []
        for pn in names:
            n = sum(a['n'] for a in c if a['who'] == 'app' and a['person'] == pn)
            dev = {}
            for x in u:
                if x['person'] == pn:
                    dev[x['dev'] or 'pc'] = dev.get(x['dev'] or 'pc', 0) + x['opens']
            people_cols.append((pn, n, dev, sum(x['secs'] for x in u if x['person'] == pn)))
        gate = sum(a['n'] for a in c if a['who'] == 'gate')
        mod = sum(a['n'] for a in c if a['who'] == 'model')
        mod_h = len({a['hr'] for a in c if a['who'] == 'model'})
        if not people_cols and not gate and not mod:
            continue
        top = max([sum(d.values()) for _, _, d, _ in people_cols] + [mod_h, 1])
        html_cols = ''
        for pn, n, dev, sc in sorted(people_cols, key=lambda x: -x[1]):
            ops = sum(dev.values())
            bars = ''.join(f'<div style="height:{dev[k] * 180 / top:.1f}px;background:{tint(col, SHADE[k])}"></div>' for k in ('pc', 'app', 'mobile') if dev.get(k))
            html_cols += f'<div class="col"><div class="n">{n:,}</div><div class="bar">{bars}</div><div class="who">{esc(pn)}</div><div class="sm">{ops} כניסות · {round(sc / 60)} דק׳</div></div>'
        if gate:
            html_cols += f'<div class="col"><div class="n">{gate:,}</div><div class="bar"></div><div class="who">דף ציבורי</div><div class="sm">שערים ודפים</div></div>'
        if mod:
            html_cols += f'<div class="col"><div class="n">{mod:,}</div><div class="bar"><div style="height:{mod_h * 180 / top:.1f}px;background:{tint(col, SHADE["model"])}"></div></div><div class="who">מודל</div><div class="sm">{'שעה אחת' if mod_h == 1 else f'{mod_h} שעות'} פעילות</div></div>'
        cards += f'<div class="card"><h2><span class="dot" style="background:{col}"></span>{esc(nm)}</h2><div class="cols">{html_cols}</div></div>'
    leg2 = ''.join(f'<span><i style="background:{tint(INK, SHADE[k])}"></i>{DEV_NAME[k]}</span>' for k in ('pc', 'app', 'mobile', 'model'))
    img2 = head.format(title='שימוש לפי משתמש') + cards + f'<div class="card"><div class="legend" style="margin:0">המספר — פעולות שנשמרו · הגובה — כניסות: {leg2}</div></div>'
    summary = f'{SECRET}\nשימוש באפליקציות · {span}\nאנשים {people(cur):,} פעולות · מודל {model(cur):,} · {len({p for _, p in who_in})} אנשים · {mins(secs)}'
    return page(img1), page(img2), summary


def shoot(pages, out):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': 1080, 'height': 800}, device_scale_factor=2)
        for i, h in enumerate(pages, 1):
            pg.set_content(h)
            pg.evaluate('document.fonts.ready')
            pg.screenshot(path=str(Path(out) / f'usage-{i}.png'), full_page=True)
        b.close()


if __name__ == '__main__':
    out, files = sys.argv[1], sys.argv[2:]
    acts, usage = load(files)
    p1, p2, summary = build(acts, usage, datetime.now(timezone.utc).astimezone(TZ))
    shoot([p1, p2], out)
    print(summary)
