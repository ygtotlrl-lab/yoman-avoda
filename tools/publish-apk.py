#!/usr/bin/env python3
# tools/publish-apk.py <קובצי apk…> — מפרסם בענף apk את הגרסה האחרונה של כל אפליקציה (טבלת התשתית, «פרסום ה-APK»).
# הענף — קומיט אחד שנדרס בכל פרסום: מה שבענף ולא נמסר כאן נשאר; מה שנמסר — מחליף. בלי היסטוריה.
import sys, os, re, json, hashlib, shutil, subprocess, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def git(*a, cwd=None): return subprocess.run(['git', *a], cwd=cwd or ROOT, check=True, capture_output=True, text=True).stdout
def badge(f):
    o = subprocess.run(['aapt', 'dump', 'badging', f], capture_output=True, text=True).stdout
    m = re.search(r"package: name='([^']+)' versionCode='(\d+)'", o)
    if not m: sys.exit(f'אין חבילה ב-{f}')
    return m.group(1), int(m.group(2))
t = tempfile.mkdtemp()
try:
    url = git('remote', 'get-url', 'origin').strip()
    subprocess.run(['git', 'clone', '-q', '--depth', '1', '--branch', 'apk', url, t], capture_output=True)
    if not os.path.isdir(os.path.join(t, '.git')):
        os.makedirs(t, exist_ok=True); git('init', '-q', '-b', 'apk', cwd=t); git('remote', 'add', 'origin', url, cwd=t)
    for f in sys.argv[1:]:
        pkg, vc = badge(f)
        shutil.copy(f, os.path.join(t, pkg + '.apk'))
        # הטביעה — האפליקציה בודקת מולה את מה שהורידה, לפני ההתקנה
        json.dump({'vc': vc, 'apk': pkg + '.apk', 'sha': hashlib.sha256(open(f, 'rb').read()).hexdigest()}, open(os.path.join(t, pkg + '.json'), 'w'))
        print(pkg, vc)
    open(os.path.join(t, 'README.md'), 'w').write('# apk\n\nהגרסה האחרונה של כל אפליקציה — `<החבילה>.apk` ו-`<החבילה>.json`. נכתב ב-`tools/publish-apk.py` שבענף הראשי, ואינו נערך ביד.\n')
    git('checkout', '-q', '--orphan', 'next', cwd=t); git('add', '-A', cwd=t)
    git('-c', 'user.name=publish-apk', '-c', 'user.email=publish-apk@users.noreply.github.com', 'commit', '-q', '-m', 'פרסום ה-APK', cwd=t)
    git('push', '-q', '-f', 'origin', 'next:apk', cwd=t)
    print('פורסם —', len([x for x in os.listdir(t) if x.endswith('.apk')]), 'אפליקציות')
finally:
    shutil.rmtree(t, ignore_errors=True)
