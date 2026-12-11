# תקן מעטפות האתרים

> כל אפליקציית אתר נבנית מהריפו הפרטי `ygtotlrl-lab/site-wrappers`, ומה שאינו כאן או בטבלת התשתית — אינו תקן.
> הקובץ יושב כאן ולא שם, כדי שמציג הטבלאות ביומן יקרא אותו בזמן אמת; הקוד, הרישום, המפתחות והסמלים — שם.
> **לפני כל בנייה — טבלת התשתית (`TABLE.md`).** מה שהיא קובעת למעטפת חל גם כאן: «מעטפת `ShellActivity`» (`WebView`, לא TWA) · «גרסת אנדרואיד» · «`https` בלבד» · «חזרה מהרקע» · «עצירה ברקע» · «מעטפות האתרים» · פרק «אנדרואיד · חוויית המשתמש» · «חזור» · «קישורים חיצוניים» · «בחירת קובץ ומצלמה» · «הורדות» · «קידום הגרסה» · «פרסום ה-APK» — והקוד המשותף, `ShellKit.java`.
> כאן — רק מה שמעטפת אתר נבדלת בו; ובעמודת ההערה — האתר שהחריגה שלו.

### התקן

| # | שם | התקן | הערה |
|---|---|---|---|
| | **המעטפת** | | |
| 1 | קוד אחד — `src/com/mmf/wrap/Main.java` | זהה בית לבית בכל האפליקציות, ולצידו `ShellKit.java` — זהה ל-`tools/java/ShellKit.java.in` שבשבע האפליקציות · וכל ההבדלים ב-`App.java`, שנוצר בבנייה מהרישום: כתובת · מקורות · קידומת קבצים · תצוגת מחשב · תיקון ייעודי · מסך דולק | |
| 2 | הכניסה מהמשגר | כינוי פעילות בשם הקבוע `<package>.Main` — סמל שהוצמד למסך הבית שורד כל עדכון | |
| | **היכולות** | | |
| 3 | שיתוף | האתר אינו מכיר את גשר השיתוף שלנו — `navigator.share` מוזרק בתחילת כל מסמך (ובסוף הטעינה כשאין הזרקה), ופותח את חלון השיתוף של אנדרואיד, גם לקבצים: נכתבים למטמון `shared` ונמסרים דרך הספק `Files` | |
| | **התצוגה והרשת** | | |
| 4 | צביטה | הגדלה והקטנה בשתי אצבעות, בלי כפתורי זום — באתרים זרים, שלא נבנו לטלפון; ולא בשבע האפליקציות | |
| 5 | התחברות | עוגיות נשמרות, כולל עוגיות צד שלישי · וזיהוי הדפדפן בלי `wv` | |
| 6 | תצוגת מחשב | רק כשנקבעה ברישום (`desktop`): ה-viewport מוחלף בתחילת המסמך, באתר עצמו בלבד | מצבת תלמידים |
| 7 | תיקון ייעודי | רק לאתר עצמו, בתחילת המסמך · בקובץ `sites/<prefix>.js` ובשם האפליקציה (`site`) | מצבת תלמידים — תרשימי Kendo ומרכוז הטקסט בטבעת |
| 8 | מסך דולק | מהרישום (`keep`) — האתר אינו יכול להדליק אותו (טבלת התשתית, «מסך דולק») | |
| | **הסמל** | | |
| 9 | המקור | הלוגו הרשמי מהאתר · ואם לאתר אין לוגו — סמל בצבע המותג שלו | |
| 10 | הצורה | סמל רגיל בפינות מעוגלות · סמל מותאם שתוכנו בתוך המעגל הבטוח · ונוצרים ב-`tools/icons.py` | |
| | **החתימה והפלט** | | |
| 11 | הבנייה מול android-23 | מה שנוסף באנדרואיד אחרי 23 — בקבועים, בהשתקפות, ובמחלקות להידור בלבד ב-`stubs/`, שאינן נארזות · ושגיאת הידור עוצרת את הבנייה | |
| 12 | המפתח | מפתח אחד לכל אפליקציה, לעולם — החלפה מחייבת הסרה והתקנה מחדש · ואפליקציה חדשה נחתמת ב-`pinned.keystore` · והמפתחות בריפו הפרטי בלבד | |
| 13 | הבנייה | `python3 tools/build_all.py <פלט> [dir…]` — כל האפליקציות, או רק אלה שנקבו · והגרסה — `vc` שברישום | |
| 14 | הפלט | `<השם בעברית>.apk` בתיקיית ההורדות, ומפורסם בענף `apk` שבריפו `yoman-avoda` (טבלת התשתית, «פרסום ה-APK») · והגרסה הקודמת עוברת לסל המיחזור | |
| 15 | אפליקציה חדשה | שורה ברישום · תיקיית סמל ב-`res/<dir>` · וחבילה `com.mmf.web.<prefix>` — וכל היכולות נכנסות בה, כי הקוד אחד | |
| 16 | רשימת האפליקציות | פרק «האפליקציות» כאן — סמל · שם · קישור — וסמליו ב-`logos/wrappers/` נכתבים מהרישום אחרי כל בנייה, ב-`tools/apps_doc.py <yoman-avoda>` · ואינם נערכים ביד | |

### האפליקציות

| # | שם | קישור | הערה |
|---|---|---|---|
| | **הרשימה** | | |
| 1 | ![](logos/wrappers/duet.png) Claude Duet | [claude.ai](https://claude.ai/duet) | |
| 2 | ![](logos/wrappers/firebase.png) Firebase | [console.firebase.google.com](https://console.firebase.google.com/) | |
| 3 | ![](logos/wrappers/github.png) GitHub | [github.com](https://github.com/) | |
| 4 | ![](logos/wrappers/supabase.png) Supabase | [supabase.com](https://supabase.com/dashboard/projects) | |
| 5 | ![](logos/wrappers/gezalt.png) געצאלט ברעט | [claude.ai](https://claude.ai/artifact/5AkEtCB7xCmLjBQxvsTav8) | |
| 6 | ![](logos/wrappers/luach.png) הלוח שלנו | [claude.ai](https://claude.ai/artifact/PsPuvcDhBn8UajBuMauxnN) | |
| 7 | ![](logos/wrappers/clalit.png) כללית | [clalit.co.il](https://www.clalit.co.il/) | |
| 8 | ![](logos/wrappers/maayan.png) מעין | [chabad.net](https://www.chabad.net/) | |
| 9 | ![](logos/wrappers/mzt.png) מצבת תלמידים | [mzt.education.gov.il](https://mzt.education.gov.il/MztNet/) | |
| 10 | ![](logos/wrappers/nedavot.png) נדבות ברעט | [claude.ai](https://claude.ai/artifact/BixGpzPb1jBttsy8f7p162) | |
| 11 | ![](logos/wrappers/budget.png) צבאות השם | [th770.co.il](https://th770.co.il/budget-pro?check_logged_in=1) | |
| 12 | ![](logos/wrappers/capitel.png) קאפיטל | [capitel.netlify.app](https://capitel.netlify.app/search) | |
| 13 | ![](logos/wrappers/complete.png) קומפלט | [allcomplete.co.il](https://www.allcomplete.co.il/) | |
| 14 | ![](logos/wrappers/kupas.png) קופת רבינו | [kupasrabeinu.org](https://kupasrabeinu.org/he/) | |
| 15 | ![](logos/wrappers/tchelet.png) תכלת | [tchelet.org](https://tchelet.org/) | |
