/**
 * Read-aloud sentence registry.
 *
 * Each entry maps a stable id to the same sentence in the three supported
 * languages, plus a `clips` slot for the audio file per language. Clip URLs
 * are intentionally empty for now — the user supplies the recordings and we
 * map them here later. The SpeakButton is quiet (no-op) until a clip exists
 * for the active language.
 *
 * Ids are stable and semantic (e.g. `dashboard.greeting`); reusing the same id
 * in multiple places plays the same recording, which keeps the clip count low.
 */

export type SpeechLang = "en" | "hi" | "te";

export interface SpeechSentence {
  id: string;
  en: string;
  hi: string;
  te: string;
  clips: Partial<Record<SpeechLang, string>>;
}

export const SPEECH_SENTENCES: SpeechSentence[] = [
  {
    id: "common.appName",
    en: "PoultryOps",
    hi: "पोल्ट्री ऑप्स",
    te: "పోల్ట్రీ ఆప్స్",
    clips: {
      en: "/audio/en/common.appName.mp3",
      hi: "/audio/hi/common.appName.mp3",
      te: "/audio/te/common.appName.mp3",
    },
  },
  {
    id: "common.brandPoultry",
    en: "Poultry",
    hi: "पोल्ट्री",
    te: "పోల్ట్రీ",
    clips: {
      en: "/audio/en/common.brandPoultry.mp3",
      hi: "/audio/hi/common.brandPoultry.mp3",
      te: "/audio/te/common.brandPoultry.mp3",
    },
  },
  {
    id: "common.brandOps",
    en: "Ops",
    hi: "ऑप्स",
    te: "ఆప్స్",
    clips: {
      en: "/audio/en/common.brandOps.mp3",
      hi: "/audio/hi/common.brandOps.mp3",
      te: "/audio/te/common.brandOps.mp3",
    },
  },
  {
    id: "common.cancel",
    en: "Cancel",
    hi: "रद्द करें",
    te: "రద్దు చేయండి",
    clips: {
      en: "/audio/en/common.cancel.mp3",
      hi: "/audio/hi/common.cancel.mp3",
      te: "/audio/te/common.cancel.mp3",
    },
  },
  {
    id: "common.delete",
    en: "Delete",
    hi: "डिलीट करें",
    te: "తొలగించండి",
    clips: {
      en: "/audio/en/common.delete.mp3",
      hi: "/audio/hi/common.delete.mp3",
      te: "/audio/te/common.delete.mp3",
    },
  },
  {
    id: "common.edit",
    en: "Edit",
    hi: "एडिट करें",
    te: "ఎడిట్ చేయండి",
    clips: {
      en: "/audio/en/common.edit.mp3",
      hi: "/audio/hi/common.edit.mp3",
      te: "/audio/te/common.edit.mp3",
    },
  },
  {
    id: "common.languageSaved",
    en: "Language changed to English",
    hi: "भाषा बदलकर हिंदी कर दी गई",
    te: "భాష తెలుగుకి మార్చబడింది",
    clips: {
      en: "/audio/en/common.languageSaved.mp3",
      hi: "/audio/hi/common.languageSaved.mp3",
      te: "/audio/te/common.languageSaved.mp3",
    },
  },
  {
    id: "common.loading",
    en: "Loading",
    hi: "लोड हो रहा है",
    te: "లోడ్ అవుతోంది",
    clips: {
      en: "/audio/en/common.loading.mp3",
      hi: "/audio/hi/common.loading.mp3",
      te: "/audio/te/common.loading.mp3",
    },
  },
  {
    id: "common.readAloud",
    en: "Read aloud",
    hi: "ज़ोर से पढ़ें",
    te: "బిగ్గరగా చదవండి",
    clips: {
      en: "/audio/en/common.readAloud.mp3",
      hi: "/audio/hi/common.readAloud.mp3",
      te: "/audio/te/common.readAloud.mp3",
    },
  },
  {
    id: "common.save",
    en: "Save",
    hi: "सेव करें",
    te: "సేవ్ చేయండి",
    clips: {
      en: "/audio/en/common.save.mp3",
      hi: "/audio/hi/common.save.mp3",
      te: "/audio/te/common.save.mp3",
    },
  },
  {
    id: "common.tryAgain",
    en: "Try again",
    hi: "पुनः प्रयास करें",
    te: "మళ్లీ ప్రయత్నించండి",
    clips: {
      en: "/audio/en/common.tryAgain.mp3",
      hi: "/audio/hi/common.tryAgain.mp3",
      te: "/audio/te/common.tryAgain.mp3",
    },
  },
  {
    id: "dashboard.greeting",
    en: "Welcome. Here is what is happening at your farm today.",
    hi: "स्वागत है। आज आपके फार्म पर क्या हो रहा है, यह रहा।",
    te: "స్వాగతం. మీ ఫారంలో నేడు ఏం జరుగుతోందో ఇక్కడ ఉంది.",
    clips: {},
  },
  {
    id: "dashboard.quickAction",
    en: "If someone is present now, tap Mark attendance to record them.",
    hi: "यदि कोई अभी उपस्थित है, तो उसे दर्ज करने के लिए हाजिरी दर्ज करें दबाएँ।",
    te: "ఎవరైనా ఇప్పుడు హాజరైతే, వారిని నమోదు చేయడానికి హాజరు గుర్తించండి నొక్కండి.",
    clips: {},
  },
  {
    id: "attendance.list.intro",
    en: "This is today's attendance list. Use the buttons on top to filter by status.",
    hi: "यह आज की हाजिरी सूची है। स्थिति से फ़िल्टर करने के लिए ऊपर दिए बटन उपयोग करें।",
    te: "ఇది నేటి హాజరు జాబితా. స్థితి ద్వారా ఫిల్టర్ చేయడానికి పైన ఉన్న బటన్లను ఉపయోగించండి.",
    clips: {},
  },
  {
    id: "attendance.dashboard.intro",
    en: "This dashboard shows today's attendance at a glance.",
    hi: "यह डैशबोर्ड आज की हाजिरी एक नज़र में दिखाता है।",
    te: "ఈ డాష్‌బోర్డు నేటి హాజరును ఒక చూపులో చూపిస్తుంది.",
    clips: {},
  },
  {
    id: "attendance.face.intro",
    en: "Look into the camera to mark your attendance.",
    hi: "हाजिरी दर्ज करने के लिए कैमरे में देखें।",
    te: "మీ హాజరును నమోదు చేయడానికి కెమెరాలో చూడండి.",
    clips: {},
  },
  {
    id: "attendance.face.gps",
    en: "Your location was verified.",
    hi: "आपका स्थान सत्यापित हो गया।",
    te: "మీ స్థానం ధృవీకరించబడింది.",
    clips: {},
  },
  {
    id: "attendance.face.start",
    en: "Tap start to begin face recognition.",
    hi: "फेस पहचान शुरू करने के लिए शुरू करें दबाएँ।",
    te: "ముఖ గుర్తింపు ప్రారంభించడానికి ప్రారంభించండి నొక్కండి.",
    clips: {},
  },
  {
    id: "attendance.face.capture",
    en: "Tap capture to take the photo.",
    hi: "फोटो लेने के लिए कैप्चर दबाएँ।",
    te: "ఫోటో తీయడానికి క్యాప్చర్ నొక్కండి.",
    clips: {},
  },
  {
    id: "attendance.face.success",
    en: "Attendance marked successfully.",
    hi: "हाजिरी सफलतापूर्वक दर्ज हो गई।",
    te: "హాజరు విజయవంతంగా నమోదు చేయబడింది.",
    clips: {},
  },
  {
    id: "attendance.approvals.intro",
    en: "These are the attendance records waiting for your approval.",
    hi: "ये हाजिरी रिकॉर्ड हैं जो आपकी स्वीकृति का इंतज़ार कर रहे हैं।",
    te: "ఇవి మీ ఆమోదం కోసం వేచి ఉన్న హాజరు రికార్డులు.",
    clips: {},
  },
  {
    id: "login.intro",
    en: "Sign in to continue.",
    hi: "जारी रखने के लिए साइन इन करें।",
    te: "కొనసాగించడానికి సైన్ ఇన్ చేయండి.",
    clips: {},
  },
  {
    id: "login.face",
    en: "Use your face to sign in.",
    hi: "साइन इन करने के लिए अपना चेहरा उपयोग करें।",
    te: "సైన్ ఇన్ చేయడానికి మీ ముఖాన్ని ఉపయోగించండి.",
    clips: {},
  },
  {
    id: "login.otp",
    en: "Enter the code sent to your phone.",
    hi: "आपके फोन पर भेजा गया कोड दर्ज करें।",
    te: "మీ ఫోన్కు పంపిన కోడ్‌ను నమోదు చేయండి.",
    clips: {},
  },
  {
    id: "home.noAccess",
    en: "You do not have access to this area.",
    hi: "आपके पास इस क्षेत्र तक पहुँच नहीं है।",
    te: "ఈ ప్రాంతానికి మీకు ప్రాప్యత లేదు.",
    clips: {},
  },
  {
    id: "attendance.entry.intro",
    en: "Record attendance for one person.",
    hi: "एक व्यक्ति के लिए हाजिरी दर्ज करें।",
    te: "ఒక వ్యక్తికి హాజరు నమోదు చేయండి.",
    clips: {},
  },
  {
    id: "attendance.bulk.intro",
    en: "Mark attendance for many people at once.",
    hi: "एक साथ कई लोगों के लिए हाजिरी दर्ज करें।",
    te: "ఒకేసారి చాలా మందికి హాజరు గుర్తించండి.",
    clips: {},
  },
  {
    id: "attendance.bulk.empty",
    en: "No one is left to mark for this date and shift.",
    hi: "इस तारीख और शिफ्ट के लिए दर्ज करने को कोई नहीं बचा।",
    te: "ఈ తేదీ మరియు షిఫ్ట్ కోసం గుర్తించడానికి ఎవరూ లేరు.",
    clips: {},
  },
  {
    id: "attendance.saved",
    en: "Your changes were saved.",
    hi: "आपके बदलाव सहेज लिए गए।",
    te: "మీ మార్పులు సేవ్ చేయబడ్డాయి.",
    clips: {},
  },
  {
    id: "attendance.offline",
    en: "You are offline. Changes will sync when you are back online.",
    hi: "आप ऑफ़लाइन हैं। दोबारा ऑनलाइन होने पर बदलाव सिंक होंगे।",
    te: "మీరు ఆఫ్లైన్లో ఉన్నారు. మీరు ఆన్లైన్లోకి వచ్చినప్పుడు మార్పులు సింక్ అవుతాయి.",
    clips: {},
  },
];
