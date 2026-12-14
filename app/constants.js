// app/constants.js — הנתונים: שמות הטבלאות, המחרוזות והקבועים
import { appConfigure } from '../core/util.js';
import { HEB_MONTHS, HEB_MONTHS_LEAP } from '../core/hebrew.js';

// ── מסירת התצורה ──
// כאן הנתונים שהליבה קוראת, והחיווט — ב-main.js; הקובץ הזה נטען ראשון, לפני כל קריאה לליבה.
// העידן עולה בשינוי צורת רשומה או מפתחה, ושינוי שם טבלה הוא שינוי כזה — המראה ממופתחת בשם.
// עותק בעידן ישן אינו נדחף — הממתין בו נרשם ביומן, והוא נזרק ונמשך מלא.
var DATA_ERA = 7;

appConfigure({ DATA_ERA: DATA_ERA });

// אין ברירת מחדל לישיבה — ישיבה שאינה במפה אינה נבחרת כלל, ואינה נכתבת לטבלה של אחרת.
var YESHIVOT = [
  { id: 'rishon',    name: 'ראשון לציון',
    full: 'ישיבת תומכי תמימים ליובאוויטש ראשון לציון',
    table: 'ya_settings_rishon',    logo: 'logos/rishon.png' },
  { id: 'ramataviv', name: 'רמת אביב',
    full: 'ישיבת תומכי תמימים ליובאוויטש רמת אביב',
    table: 'ya_settings_ramataviv', logo: 'logos/ramataviv.png' },
];

// ── שכבת Supabase ועוזרים משותפים ──
const SB_URL = self.APP.supabase.url;

const SB_KEY = self.APP.supabase.key;

// ── הודעות פר-אפליקציה ──
var MSG_SYNCED = 'מסונכרן';

var MSG_SYNC_FAIL_LOCAL = 'הסנכרון נכשל — עובד עם הנתונים שבמכשיר';

var MSG_SYNC_PARTIAL = 'סנכרון חלקי — נכשל: ';

var MSG_OFFLINE_LOCAL = 'אין חיבור לאינטרנט — עובד עם הנתונים שבמכשיר';

var MSG_DAY_ARCHIVED = 'יום חדש! הרשומות הועברו לארכיון אוטומטית';

var MSG_PICK_CATEGORY = 'יש לבחור קטגוריה';

var MSG_NEED_TASK = 'יש להזין משימה';

var MSG_NO_ROWS = 'אין רשומות';

var MSG_IMG_OFFLINE = 'יצירת התמונה לא זמינה — נדרש חיבור לאינטרנט פעם אחת';

var MSG_IMG_FAIL = 'יצירת התמונה נכשלה — נסה שוב';

var MSG_LOCAL_ONLY = 'נשמר במכשיר בלבד — הענן לא עודכן';

var MSG_CLOUD_NO_FANOUT = 'נשמר בענן, אך מכשירים אחרים לא יעודכנו כעת';

var MSG_SAVED_CLOUD = 'נשמר בענן';

var MSG_SUBTASK_EXISTS = 'תת-המשימה כבר קיימת';

var MSG_TASK_EXISTS = 'המשימה כבר קיימת בקטגוריה';

var MSG_INFRA_TABLE = 'טבלת התשתית';
var MSG_WRAP_TABLE = 'תקן המעטפות';
var MSG_REASONS_TABLE = 'טבלת ההנמקות';


// המסך הריק אינו מבטיח פעולה — אין במסך דרך להוסיף קטגוריה, וקטגוריות המוסד נבנות במסד.
var MSG_NO_CATS = 'אין קטגוריות למוסד הזה';

var MSG_SWITCH_YESHIVA = 'החלפת ישיבה';
var MSG_SWITCH_HOME = 'מסך ראשי';
var MSG_DEV_NOTES = 'התיקונים והעבודה';

var MSG_ALREADY_AT = 'כבר במוסד ';

var MSG_YESHIVA_UNKNOWN = 'הישיבה אינה מוכרת — לא נבחרה';

var MSG_BOOT_FAIL = 'שגיאה בעליית האפליקציה — נסה לרענן';

var MSG_NOTHING_TO_SHARE = 'אין רשומות לשיתוף להיום';

var MSG_IMG_PREP = 'מכין תמונה...';
// דוח שחולק — חלון החלקים: כל חלק בשיתוף משלו, ואינו מתקבץ עם האחרים לאלבום
var MSG_RP_PARTS = 'שיתוף הדוח בחלקים';

var MSG_EDIT_FORM_CLOSED = 'טופס העריכה נסגר — נסה שוב';

var MSG_ROW_GONE = 'הרשומה לא נמצאה — לא נשמר';

var MSG_CLEAR_ALL_TITLE = 'מחיקת כל הרשומות';

var MSG_CLEAR_ALL_BODY = 'האם למחוק את כל רשומות היום הנוכחי?';

// ── שכבת השורות בענן ──
// היומן והארכיון בטבלה אחת ומופרדים בעמודת archived — שורה לרשומה, והארכוב הוא הדגל שעליה.
var YA_ROWS_TABLE = 'ya_entries';

// ── קבועים משותפים ──
// pushTable שהחזירה ok מאשרת כל רשומה שסומנה לפני הצילום — ולא _lastKnownTimestamp, שמתעדכן גם במשיכה.
var PK_ENTRY = 'entry:', PK_ARC = 'arc:', PK_SET = 'setting:';

// חותמת ניקוי שנקבעת בענן ביד אחרי ניקוי: מכשיר שראה חותמת חדשה משלו זורק את העותק המקומי ומושך מלא, פעם אחת.
// חותמת ISO ולא מונה — השוואת מחרוזות ISO היא כרונולוגית; החותמת שנראתה היא השורה שבמראה.
var CATS_RESET_KEY = 'cats_reset';

// מפתחות טבלת ההגדרות שהמראה מחזיקה — שאר המפתחות בטבלה אינם נקראים כאן.
var YA_SET_KEYS = ['cats', CATS_RESET_KEY];

// אין בו מרחשון — monthKeyOf ממפה אותו לחשון, אחרת לאותה שנה שני כפתורי חשוון.
// אדר ואדר א׳/ב׳ חיים זה לצד זה — בכל שנה מופיע רק אחד מהם; הסדר והשמות נגזרים מהליבה.
var HMO = HEB_MONTHS_LEAP.slice(0, 5).concat(HEB_MONTHS[5], HEB_MONTHS_LEAP.slice(5));

// הדלי לא ידוע אינו נשמט מרשימת השנים — אחרת הרשומות שבו בלתי נגישות.
var HUNKNOWN = "לא ידוע";

var DAY_VALUE_MAP = ["יום ראשון","יום שני","יום שלישי","יום רביעי","יום חמישי","ערב שבת","מוצאי שבת"];


// הודעות — מחרוזת למשתמש היא קבוע.
var MSG_NEED_CAT_TASK = 'יש לבחור קטגוריה ומשימה';
// טקסט חופשי במשימה ובתת-המשימה של רשומה שנוספת בארכיון — השורה האחרונה ברשימה.
var ARC_FREE_LABEL = function (q) { return q ? '«' + q + '» — טקסט חופשי' : 'או מקלידים טקסט חופשי בשדה'; };

export { CATS_RESET_KEY, DAY_VALUE_MAP, HMO, HUNKNOWN, MSG_ALREADY_AT,
         MSG_BOOT_FAIL, MSG_CLEAR_ALL_BODY, MSG_CLEAR_ALL_TITLE, MSG_CLOUD_NO_FANOUT,
         MSG_DAY_ARCHIVED, MSG_EDIT_FORM_CLOSED, MSG_IMG_FAIL, MSG_IMG_OFFLINE,
         MSG_IMG_PREP, MSG_INFRA_TABLE, MSG_RP_PARTS, MSG_LOCAL_ONLY, MSG_NEED_TASK,
         MSG_NOTHING_TO_SHARE, MSG_NO_CATS, MSG_NO_ROWS, MSG_OFFLINE_LOCAL,
         MSG_PICK_CATEGORY, MSG_ROW_GONE, MSG_SAVED_CLOUD,
         MSG_SUBTASK_EXISTS, MSG_DEV_NOTES, MSG_SWITCH_HOME, MSG_SWITCH_YESHIVA, MSG_SYNCED, MSG_SYNC_FAIL_LOCAL,
         MSG_SYNC_PARTIAL, MSG_TASK_EXISTS, MSG_WRAP_TABLE, MSG_REASONS_TABLE, MSG_YESHIVA_UNKNOWN,
         PK_ARC, PK_ENTRY, PK_SET, SB_KEY, SB_URL, YA_ROWS_TABLE, YA_SET_KEYS, YESHIVOT,
         MSG_NEED_CAT_TASK, ARC_FREE_LABEL };
