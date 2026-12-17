// The courses this site publishes. Everything that differs between courses
// lives here; tools/build-site.mjs and the client read it instead of constants.
// Paths are relative to the repository root (absolute paths also work).

// The home page at the root of the site, where the reader picks a course.
export const SITE = {
  name: "שואפים לאינסוף",
  mark: "∞",
  favicon: "infinity.svg",
  tagline: "אתר לימודי לא רשמי",
  intro: "מחברות לימוד לקורסי המתמטיקה של האוניברסיטה הפתוחה. הסברים פשוטים, המחשות ותרגול.",
  description: "שואפים לאינסוף הוא אתר לימודי לא רשמי לקורסי המתמטיקה של האוניברסיטה הפתוחה: סיכומים במילים פשוטות, הוכחות, המחשות ותרגול.",
  footerNotice: "אתר לימודי לא רשמי, ואינו של האוניברסיטה הפתוחה. כל הזכויות בחומרי המקור שמורות לבעליהן."
};

// Adding a course here is enough to give it its own site and a card on the home page.
export const COURSES = [
  {
    id: "infi",
    siteName: "אינפי 1",
    fullName: "חשבון אינפיניטסימלי 1",
    courseCode: "20474",
    tagline: "קורס 20474",
    summary: "מהמספרים הממשיים ועד תכונות של פונקציות גזירות: סיכומים, הוכחות, המחשות ומבחני עבר.",
    brandMark: "ε",
    favicon: "epsilon.svg",
    coverColor: "#1f4e79",
    description:
      "אתר לימודי לא רשמי לקורס 20474 חשבון אינפיניטסימלי 1 של האוניברסיטה הפתוחה: סיכומים לפי יחידות, 33 המשפטים לבחינה עם הוכחות מלאות, הסברים במילים פשוטות ו-45 מבחני עבר מתויגים.",
    notice:
      "אתר לימודי לא רשמי. הדפים מבוססים על חומרי הקורס 20474 של האוניברסיטה הפתוחה. כל הזכויות בחומרי המקור שמורות לבעליהן.",
    footerNotice:
      "אתר לימודי לא רשמי לקורס 20474 חשבון אינפיניטסימלי 1. מבוסס על ספרי הקורס של האוניברסיטה הפתוחה. כל הזכויות בחומרי המקור שמורות לבעליהן.",
    vaultDir: "חשבון אינפיסימטלי 1",
    outDir: "docs/infi",
    // The course that used to live at the root of the site: old links are sent here.
    legacyRoot: true,
    unitWord: "יחידה",
    words: {
      unit: "יחידה",
      units: "יחידות",
      theUnit: "היחידה",
      theUnits: "היחידות",
      unitsOf: "יחידות הקורס",
      inUnit: "ביחידה",
      toUnit: "ליחידה",
      studyUnits: "יחידות לימוד",
      oneUnit: "יחידה אחת",
      theorems: "משפטים לבחינה",
      theTheorems: "המשפטים לבחינה",
      theoremFromList: "משפט מהרשימה לבחינה"
    },
    demosLead: "גוררים, משנים את ε ורואים את ההגדרה עובדת",
    theoremBand:
      "בבחינה מבקשים להוכיח 2–3 משפטים מהרשימה הרשמית. לכל משפט יש באתר הוכחה מלאה עם כל הנימוקים, וליד כל הוכחה כתוב באילו מבחנים היא נשאלה.",
    sources: [
      'ספרי הקורס 20474 חשבון אינפיניטסימלי 1 של האוניברסיטה הפתוחה (ד"ר גיל אלון): כרך א (יחידות 1–3), כרך ב (יחידות 4–6), כרך ג (יחידות 7–8)',
      "חוברת ההגדרות והמשפטים של הקורס. מספרי ההגדרות והמשפטים בדפים אומתו מולה",
      "רשימת המשפטים לבחינה, וקובץ התיקונים הרשמי לספרים (עדכון 19.2.2024)",
      "סיכום מצגות המרצה במפגשי ההנחיה, ומסקנות משאלות הספר שהמרצה הפנה אליהן",
      "טפסי המבחנים הרשמיים 2019–2026 (סריקות, בלי פתרונות), בעמוד המבחנים"
    ],
    examUseNote: "בבחינה מצטטים רק משפטים, טענות, דוגמאות ושאלות מהספר. סיכומים חיצוניים, כולל האתר הזה, אינם מקור שמותר לצטט בלי הוכחה.",
    // Unit titles exactly as printed in the course books (20474, volumes A–C).
    // Vault folder names are kept for Obsidian links; the site shows these.
    // Unit 0 is not in the books: it is this site's preparation chapter on functions.
    unitTitles: {
      0: "הכנה: פונקציות",
      1: "המספרים הממשיים",
      2: "סדרות וגבולות",
      3: "קבוצות וסדרות חסומות",
      4: "גבולות של פונקציות",
      5: "פונקציות רציפות",
      6: "פונקציות מעריכיות",
      7: "הנגזרת",
      8: "תכונות של פונקציות גזירות"
    },
    unitVolumes: { 0: "לפני הקורס", 1: "כרך א", 2: "כרך א", 3: "כרך א", 4: "כרך ב", 5: "כרך ב", 6: "כרך ב", 7: "כרך ג", 8: "כרך ג" },
    titleSuffix: /\s+(?:-\s+|ב|בכספת )אינפי 1$/,
    searchExample: "5.29",
    storagePrefix: "infi",
    scripts: [],
    figuresDir: "figures",
    examsDir: "exams",
    theoremListTitle: "רשימת המשפטים לבחינה",
    theoremListLabel: "שברשימה לבחינה",
    // Vault folder with exam questions sorted by topic, shown as its own group.
    practiceDir: "תרגול לפי נושאים",
    practiceTitle: "תרגול לפי נושאים",
    practiceSubtitle: "שאלות ממבחנים עם פתרונות",
    // The exam this site gets ready for. The home page shows one exam card
    // until the day after it; with no date, the card is not shown.
    examDate: "2026-11-23",
    // Where the pages outside the units sit in the menu. A page goes to the
    // first group whose list has a phrase from its title, in that order.
    // Hub pages that no group lists go to the last group. Hidden pages are
    // kept out of the menu only: "all pages" and search still list them.
    navLayout: {
      groups: [
        {
          id: "start",
          title: "הכנה לבחינה",
          subtitle: "רשימת המשפטים, תוכנית ותבניות",
          pages: [
            "איך עוברים את הבחינה בשקט",
            "רשימת המשפטים לבחינה",
            "תרגול בסגנון 2026",
            "למידה לפי תבניות",
            "שאלות מהמאגר",
            "מסקנות משאלות הספר",
            "שיטות המרצה"
          ]
        },
        {
          id: "tools",
          title: "כלי עזר",
          subtitle: "מפות, תבניות הוכחה ודוגמאות נגד",
          pages: ["מפת הקורס", "תבניות הוכחה", "אינדקס דוגמאות נגד", "מפת תלות משפטים", "גרפים והמחשות", "תיקונים לספרי הקורס"]
        }
      ],
      hidden: ["כספת העל", "מפת מוח", "מקורות וחומרי גלם", "כרטיסי חזרה"]
    },
    // One line under each page in a group's list (#/group/<id>), by a phrase from its title.
    pageBlurbs: {
      "איך עוברים את הבחינה בשקט": "תוכנית פשוטה ל-60, מה עושים בשלוש השעות, ותרגיל נשימה לפני שמתחילים.",
      "רשימת המשפטים לבחינה": "33 המשפטים שמבקשים להוכיח, עם קישור להוכחה המלאה של כל אחד.",
      "תרגול בסגנון 2026": "סוגי השאלות החדשים של 2026 וסדרות שמוגדרות ברקורסיה, עם פתרונות.",
      "למידה לפי תבניות": "איך מזהים סוג שאלה ומאיפה מתחילים: 27 תבניות שחוזרות במבחנים.",
      "שאלות מהמאגר": "16 שאלות מהמאגר, כל אחת עם רמז, תבנית ופתרון מלא.",
      "מסקנות משאלות הספר": "שאלות מהספר שמותר לצטט במבחן בלי הוכחה, ומתי שולפים כל אחת.",
      "שיטות המרצה": "דרכי העבודה שהמרצה הדגיש במפגשים: איך מזהים סוג שאלה ובוחרים כלי.",
      "מפת הקורס": "כל היחידות והדפים בעמוד אחד, לפי סדר הספרים.",
      "תבניות הוכחה": "המהלכים שחוזרים בהוכחות: ε, sup, קטע סגור ונגזרת.",
      "אינדקס דוגמאות נגד": "הדוגמאות שמפריכות הכללות שגויות, לפי נושא.",
      "מפת תלות משפטים": "איזה משפט נשען על איזה, מהשלמות ועד משפטי הנגזרת.",
      "גרפים והמחשות": "כל הגרפים החיים של הקורס במקום אחד.",
      "תיקונים לספרי הקורס": "התיקונים הרשמיים לכרכים א–ג."
    },
    // hubs: the practice hub as one line per way to practise, and the short home page.
    // parts: long pages are shown a few phone screens at a time.
    features: { exams: true, hubs: true, parts: true }
  },
  {
    id: "linear1",
    siteName: "לינארית 1",
    fullName: "אלגברה לינארית 1",
    courseCode: "20109",
    tagline: "קורס 20109",
    summary: "מערכות משוואות, וקטורים, מטריצות, דטרמיננטות, שדות סופיים, מספרים מרוכבים, מרחבים לינאריים, בסיסים, ממד, העתקות לינאריות וייצוגן במטריצות. פרקים 1–10 זמינים ללימוד.",
    brandMark: "λ",
    coverColor: "#2f5a4b",
    description:
      "אתר לימודי לא רשמי לקורס 20109 אלגברה לינארית 1 של האוניברסיטה הפתוחה: סיכומים לפי פרקים, הסברים פשוטים, המחשות אינטראקטיביות ותרגול.",
    notice:
      "אתר לימודי לא רשמי. הדפים נכתבו במילים שלנו ומפנים לספרי הקורס 20109 של האוניברסיטה הפתוחה. כל הזכויות בחומרי המקור שמורות לבעליהן.",
    footerNotice:
      "אתר לימודי לא רשמי לקורס 20109 אלגברה לינארית 1. הדפים נכתבו במילים שלנו ומפנים לספרי הקורס של האוניברסיטה הפתוחה. כל הזכויות בחומרי המקור שמורות לבעליהן.",
    vaultDir: "אלגברה לינארית 1",
    outDir: "docs/linear1",
    unitWord: "פרק",
    words: {
      unit: "פרק",
      units: "פרקים",
      theUnit: "הפרק",
      theUnits: "הפרקים",
      unitsOf: "פרקי הקורס",
      inUnit: "בפרק",
      toUnit: "לפרק",
      studyUnits: "פרקים",
      oneUnit: "פרק אחד",
      theorems: "משפטים",
      theTheorems: "המשפטים",
      theoremFromList: "משפט"
    },
    demosLead: "משנים ערך ורואים את הציור זז על דף המשבצות.",
    sources: [
      "ספרי הקורס 20109 אלגברה לינארית 1 של האוניברסיטה הפתוחה, מהדורה שנייה (פרופ' אלעד פארן; פרופ' דניאלה ליבוביץ השתתפה בכתיבת פרק 1). הדפים נכתבו במילים שלנו ומפנים לסעיפים בספר",
      "רשימת ההגדרות והמשפטים שבסוף הכרך. מספרי ההגדרות והמשפטים בדפים תואמים לה"
    ],
    examUseNote: "האתר הוא עזר ללימוד ואינו תחליף לספרי הקורס. מה מותר לצטט בבחינה בלי הוכחה נקבע בהנחיות הקורס, אז כדאי לבדוק שם.",
    unitTitles: {
      1: "מערכות משוואות לינאריות",
      2: "המרחב Fⁿ",
      3: "מטריצות",
      4: "דטרמיננטות",
      5: "שדות סופיים",
      6: "שדה המספרים המרוכבים",
      7: "מרחבים לינאריים",
      8: "בסיסים ותורת הממד",
      9: "העתקות לינאריות",
      10: "ייצוג העתקות באמצעות מטריצות"
    },
    unitVolumes: { 1: "כרך א", 2: "כרך א", 3: "כרך א", 4: "כרך א", 5: "כרך ב", 6: "כרך ב", 7: "כרך ב", 8: "כרך ב", 9: "כרך ג", 10: "כרך ג" },
    titleSuffix: /\s+-\s+לינארית 1$/,
    searchExample: "1.10.5",
    // Notes sort by name, so without this definition cards would not follow the book.
    sortStatementsByNumber: true,
    // The book numbers its notations too (סימון 3.3.1, סימון 3.9.2).
    extraStatementKinds: ["סימון"],
    storagePrefix: "linear1",
    scripts: ["linalg.js", "linear-archive.js"],
    archiveDir: "linear1-archive",
    figuresDir: null,
    examsDir: null,
    features: { exams: true, questionArchive: true, parts: true },
    // Only this note is long enough to be shown in parts (about 33 phone screens).
    partsOnly: /^5\.2 /
  }
];
