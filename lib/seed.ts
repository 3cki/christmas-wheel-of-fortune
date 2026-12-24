import type { CategoryKind, Language, SessionSettings } from "./game-types";

// Starting content for a new session made from the template. Everything here
// can be changed in the admin afterwards; it is only copied, never read live.

export interface SeedQuestion {
  prompt?: string;
  imageUrl?: string;
  answer?: string;
  answerUrl?: string;
}

export interface SeedCategory {
  kind: CategoryKind;
  label: string;
  color: string;
  description: string;
  imageUrl: string;
  enabled?: boolean;
  config: Record<string, unknown>;
  questions?: SeedQuestion[];
}

export const DEFAULT_SETTINGS: Partial<SessionSettings> = {
  title: "Dreh am Rad",
  rulesTitle: "So geht's",
  rules: [
    "1. Der Weihnachtsmann bringt ein Geschenk zur Versteigerung.",
    "2. Wenn mehrere Teilnehmer interessiert sind, entscheiden die Lichter am Weihnachtsbaum über die Aufgabe.",
    "3. Wer sich zuerst meldet, darf versuchen, die Aufgabe zu lösen. Ist die Lösung falsch, kommt der nächste dran. Der letzte Teilnehmer gewinnt automatisch.",
    "Nachschlagen ist erlaubt – es zählt die Geschwindigkeit! Meldet ihr euch gleichzeitig, hat derjenige mit weniger Geschenken Vorrang.",
    "Ist ein Name auf dem Geschenk, muss dieser trotzdem eine Aufgabe lösen.",
  ],
};

export const DEFAULT_LANGUAGES: Language[] = [
  { code: "en", name: "Englisch", ttsCode: "en-US" },
  { code: "fr", name: "Französisch", ttsCode: "fr-FR" },
  { code: "es", name: "Spanisch", ttsCode: "es-ES" },
  { code: "it", name: "Italienisch", ttsCode: "it-IT" },
  { code: "pt", name: "Portugiesisch", ttsCode: "pt-PT" },
  { code: "pl", name: "Polnisch", ttsCode: "pl-PL" },
  { code: "nl", name: "Niederländisch", ttsCode: "nl-NL" },
  { code: "sv", name: "Schwedisch", ttsCode: "sv-SE" },
  { code: "da", name: "Dänisch", ttsCode: "da-DK" },
  { code: "no", name: "Norwegisch", ttsCode: "nb-NO" },
  { code: "fi", name: "Finnisch", ttsCode: "fi-FI" },
  { code: "ru", name: "Russisch", ttsCode: "ru-RU" },
  { code: "uk", name: "Ukrainisch", ttsCode: "uk-UA" },
  { code: "cs", name: "Tschechisch", ttsCode: "cs-CZ" },
  { code: "hu", name: "Ungarisch", ttsCode: "hu-HU" },
  { code: "ro", name: "Rumänisch", ttsCode: "ro-RO" },
  { code: "el", name: "Griechisch", ttsCode: "el-GR" },
  { code: "tr", name: "Türkisch", ttsCode: "tr-TR" },
  { code: "ja", name: "Japanisch", ttsCode: "ja-JP" },
  { code: "ko", name: "Koreanisch", ttsCode: "ko-KR" },
  { code: "zh", name: "Chinesisch", ttsCode: "cmn-CN" },
  { code: "ar", name: "Arabisch", ttsCode: "ar-XA" },
  { code: "hi", name: "Hindi", ttsCode: "hi-IN" },
  { code: "th", name: "Thailändisch", ttsCode: "th-TH" },
  { code: "vi", name: "Vietnamesisch", ttsCode: "vi-VN" },
  { code: "id", name: "Indonesisch", ttsCode: "id-ID" },
];

const BERLIN_PHOTOS: SeedQuestion[] = [
  { imageUrl: "/img/berlin/berlin_1.png", answerUrl: "https://maps.app.goo.gl/Zwc12D2eL6ELmuA28" },
  { imageUrl: "/img/berlin/berlin_2.png", answerUrl: "https://maps.app.goo.gl/8igPsoapxe8pATfK8" },
  { imageUrl: "/img/berlin/berlin_3.png", answerUrl: "https://maps.app.goo.gl/V2fsgMXwGZMQraAX9" },
  { imageUrl: "/img/berlin/berlin_4.png", answerUrl: "https://maps.app.goo.gl/1QsdcGSE2oXnhvyo7" },
  { imageUrl: "/img/berlin/berlin_5.png", answerUrl: "https://maps.app.goo.gl/bFYKxqoWmjSSRsaj6" },
  { imageUrl: "/img/berlin/berlin_6.png", answerUrl: "https://maps.app.goo.gl/bHJ9swTBgVKKKWKZ8" },
  { imageUrl: "/img/berlin/berlin_7.png", answerUrl: "https://maps.app.goo.gl/oGBW2196d6CGG4ER6" },
  { imageUrl: "/img/berlin/berlin_8.png", answerUrl: "https://maps.app.goo.gl/2Cnkgsw99ePjy6cY8" },
  { imageUrl: "/img/berlin/berlin_9.png", answerUrl: "https://maps.app.goo.gl/nBhk1oTwXGaUnc3w9" },
  { imageUrl: "/img/berlin/berlin_10.png", answerUrl: "https://maps.app.goo.gl/r8YCCkmbBZAh27wx6" },
  { imageUrl: "/img/berlin/berlin_11.png", answerUrl: "https://maps.app.goo.gl/viRZEP5wUtpsYTVj7" },
  { imageUrl: "/img/berlin/berlin_12.png", answerUrl: "https://maps.app.goo.gl/wgfsrBDvtRCkyDbu8" },
  { imageUrl: "/img/berlin/berlin_13.png", answerUrl: "https://maps.app.goo.gl/GoibUL9VhMd1of9M8" },
  { imageUrl: "/img/berlin/berlin_14.png", answerUrl: "https://maps.app.goo.gl/Ro2RvgXqHqgkZVnF8" },
  { imageUrl: "/img/berlin/berlin_15.png", answerUrl: "https://maps.app.goo.gl/rWYf5iGs8hhJ1Vz17" },
  { imageUrl: "/img/berlin/berlin_16.png", answerUrl: "https://maps.app.goo.gl/YRSXYyXy96G6NbYh7" },
]

export const DEFAULT_CATEGORIES: SeedCategory[] = [
  {
    kind: "instruction",
    label: "Song Raten",
    color: "#cf4762",
    imageUrl: "/img/guess.png",
    description:
      "Ohren gespitzt! Ein Song wird abgespielt und ihr müsst erraten, welcher es ist. Wer den Titel und Interpreten zuerst nennt, gewinnt!",
    config: {},
  },
  {
    kind: "photo",
    label: "Wo in Berlin?",
    color: "#308060",
    imageUrl: "/img/truefalse.png",
    description:
      "Erkennst du Berlin? Dir wird ein Foto von einem Ort in Berlin gezeigt. Rate, wo genau das Foto aufgenommen wurde!",
    config: { prompt: "Wo in Berlin ist das?" },
    questions: BERLIN_PHOTOS,
  },
  {
    kind: "letter",
    label: "Stadt Land Fluss",
    color: "#1683b0",
    imageUrl: "/img/sing.png",
    description:
      "Stadt, Land, Fluss - aber weihnachtlich! Du bekommst einen zufälligen Buchstaben und musst schnell passende Begriffe finden: Eine Stadt, ein Land und etwas Weihnachtliches - alles mit dem gleichen Anfangsbuchstaben!",
    config: { letters: "ABCDEFGHIKLMNOPRSTUVWZ", hint: "Stadt - Land - Weihnachten" },
  },
  {
    kind: "instruction",
    label: "Montagsmaler",
    color: "#c57e4d",
    imageUrl: "/img/complete.png",
    description:
      "Zeit zum Malen! Eine Person malt einen Begriff und die anderen müssen erraten, was es ist. Dabei darf nicht gesprochen oder geschrieben werden - nur malen!",
    config: {},
  },
  {
    kind: "distance",
    label: "Entfernung Raten",
    color: "#9b59b6",
    imageUrl: "/img/guess.png",
    description:
      "Wie weit ist es? Zwei Orte werden genannt und ihr müsst die Entfernung schätzen. Wer am nächsten dran ist, gewinnt!",
    config: { prompt: "Wie weit ist es Luftlinie?" },
  },
  {
    kind: "translate",
    label: "Sprache Raten",
    color: "#e67e22",
    imageUrl: "/img/complete.png",
    description:
      "Sprachtalent gefragt! Ein Satz wird in einer fremden Sprache vorgelesen. Erkennt ihr, welche Sprache das ist?",
    config: {
      sentence: "Frohe Weihnachten und ein gutes neues Jahr!",
      sourceLanguage: "de",
      languages: DEFAULT_LANGUAGES,
    },
  },
];

/** Defaults for a category added in the admin. */
export function newCategoryDefaults(kind: CategoryKind): SeedCategory {
  const template = DEFAULT_CATEGORIES.find((c) => c.kind === kind);
  const fallback: Record<CategoryKind, string> = {
    instruction: "Neue Aufgabe",
    letter: "Buchstaben-Runde",
    photo: "Foto raten",
    question: "Quizfrage",
    translate: "Sprache Raten",
    distance: "Entfernung Raten",
  };
  return {
    kind,
    label: fallback[kind],
    color: "#64748b",
    description: "",
    imageUrl: "",
    config: template?.config ?? {},
  };
}
