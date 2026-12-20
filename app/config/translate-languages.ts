// Languages to choose from (language code -> display name in German)
export const LANGUAGES: Record<string, { name: string; ttsCode: string }> = {
  en: { name: "Englisch", ttsCode: "en-US" },
  fr: { name: "Französisch", ttsCode: "fr-FR" },
  es: { name: "Spanisch", ttsCode: "es-ES" },
  it: { name: "Italienisch", ttsCode: "it-IT" },
  pt: { name: "Portugiesisch", ttsCode: "pt-PT" },
  pl: { name: "Polnisch", ttsCode: "pl-PL" },
  nl: { name: "Niederländisch", ttsCode: "nl-NL" },
  sv: { name: "Schwedisch", ttsCode: "sv-SE" },
  da: { name: "Dänisch", ttsCode: "da-DK" },
  no: { name: "Norwegisch", ttsCode: "nb-NO" },
  fi: { name: "Finnisch", ttsCode: "fi-FI" },
  ru: { name: "Russisch", ttsCode: "ru-RU" },
  uk: { name: "Ukrainisch", ttsCode: "uk-UA" },
  cs: { name: "Tschechisch", ttsCode: "cs-CZ" },
  hu: { name: "Ungarisch", ttsCode: "hu-HU" },
  ro: { name: "Rumänisch", ttsCode: "ro-RO" },
  el: { name: "Griechisch", ttsCode: "el-GR" },
  tr: { name: "Türkisch", ttsCode: "tr-TR" },
  ja: { name: "Japanisch", ttsCode: "ja-JP" },
  ko: { name: "Koreanisch", ttsCode: "ko-KR" },
  zh: { name: "Chinesisch", ttsCode: "cmn-CN" },
  ar: { name: "Arabisch", ttsCode: "ar-XA" },
  hi: { name: "Hindi", ttsCode: "hi-IN" },
  th: { name: "Thailändisch", ttsCode: "th-TH" },
  vi: { name: "Vietnamesisch", ttsCode: "vi-VN" },
  id: { name: "Indonesisch", ttsCode: "id-ID" },
};

// Voices /api/tts may synthesize. Anything else is rejected so the endpoint
// can't be used as an open proxy to Google Text-to-Speech.
export const TTS_LANGUAGE_CODES = new Set(
  Object.values(LANGUAGES).map((lang) => lang.ttsCode)
);
