import { z } from "zod";
import { BERLIN_PLACES } from "./berlin-places";
import { DEFAULT_WORDS } from "./draw";
import { WORLD_PLACES } from "./world-places";

// Shared between server and client: what a session, its categories and its
// questions look like once loaded from the database.

// The kind decides how the game modal runs a category. Everything else about a
// category (name, colour, texts, image, questions) is set in the admin.
export const CATEGORY_KINDS = [
  "instruction",
  "letter",
  "photo",
  "question",
  "translate",
  "distance",
  "geo",
  "draw",
] as const;

export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export const CATEGORY_KIND_LABELS: Record<CategoryKind, string> = {
  instruction: "Nur Anleitung",
  letter: "Zufallsbuchstabe",
  photo: "Foto raten",
  question: "Frage & Antwort",
  translate: "Sprache raten (Google Übersetzer)",
  distance: "Entfernung raten (Google Maps)",
  geo: "Ort raten (Google Street View)",
  draw: "Malen & raten",
};

export const CATEGORY_KIND_HELP: Record<CategoryKind, string> = {
  instruction:
    "Zeigt nur die Beschreibung, z. B. für Song Raten.",
  letter: "Zieht einen zufälligen Buchstaben, z. B. für Stadt Land Fluss.",
  photo: "Zeigt ein Foto aus deiner Liste, die Lösung ist Text und/oder ein Link.",
  question: "Zeigt eine Frage aus deiner Liste, die Lösung wird aufgedeckt.",
  translate:
    "Übersetzt einen Satz in eine zufällige Sprache und liest ihn vor (Google Cloud).",
  distance:
    "Zwei Orte, eingegeben (Google Maps) oder zufällig aus deiner Liste, die Luftlinie wird berechnet.",
  geo:
    "Zeigt einen Ort in Street View: einen bekannten, einen zufälligen oder einen eigenen. Alle tippen auf der Karte der Fernbedienung, wer am nächsten dran ist, gewinnt.",
  draw:
    "Zieht ein Wort, das nur die Fernbedienung zeigt. Gemalt wird dort mit dem Finger, der Fernseher zeigt das Bild live, z. B. für Montagsmaler.",
};

export function kindHasQuestions(kind: CategoryKind): boolean {
  return kind === "photo" || kind === "question";
}

export const languageSchema = z.object({
  code: z.string().trim().min(1).max(10),
  name: z.string().trim().min(1).max(60),
  ttsCode: z.string().trim().min(2).max(20),
});
export type Language = z.infer<typeof languageSchema>;

const placesConfig = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(300),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
  )
  .max(300);

const promptConfig = z.object({
  prompt: z.string().max(300).default(""),
});

export const categoryConfigSchemas = {
  instruction: z.object({}),
  letter: z.object({
    letters: z.string().max(60).default("ABCDEFGHIKLMNOPRSTUVWZ"),
    hint: z.string().max(200).default(""),
  }),
  photo: promptConfig,
  question: promptConfig,
  translate: z.object({
    sentence: z.string().max(300).default("Frohe Weihnachten!"),
    sourceLanguage: z.string().max(10).default("de"),
    languages: z.array(languageSchema).max(100).default([]),
  }),
  distance: promptConfig.extend({
    /** What the random places are drawn from. */
    places: placesConfig.default(WORLD_PLACES),
  }),
  geo: promptConfig.extend({
    /** What comes when nobody chooses on the remote. */
    source: z.enum(["popular", "random"]).default("popular"),
    /** Seconds each player has to guess, 0 for no limit. */
    timeLimit: z
      .number()
      .int("Nur ganze Sekunden")
      .min(0, "Mindestens 0 Sekunden")
      .max(3600, "Höchstens 3600 Sekunden")
      .default(120),
    /** The list for "popular". */
    places: placesConfig.default(BERLIN_PLACES),
    // The circle for "random". The default stays inside Berlin.
    areaName: z.string().max(300).default("Berlin"),
    lat: z.number().min(-85).max(85).default(52.5163),
    lng: z.number().min(-180).max(180).default(13.3777),
    radiusKm: z.number().min(0.5, "Mindestens 0,5 km").max(1000, "Höchstens 1000 km").default(10),
  }),
  draw: z.object({
    // The editor has one word per line; empty lines are dropped.
    words: z
      .array(z.string().trim().max(60, "Höchstens 60 Zeichen pro Wort"))
      .max(500, "Höchstens 500 Wörter")
      .transform((words) => words.filter(Boolean))
      .default(DEFAULT_WORDS),
  }),
} satisfies Record<CategoryKind, z.ZodType>;

export type CategoryConfigMap = {
  [K in CategoryKind]: z.infer<(typeof categoryConfigSchemas)[K]>;
};

/** Reads a stored config, filling in defaults for anything missing or invalid. */
export function parseCategoryConfig<K extends CategoryKind>(
  kind: K,
  raw: unknown
): CategoryConfigMap[K] {
  const schema = categoryConfigSchemas[kind];
  const result = schema.safeParse(raw ?? {});
  return (result.success ? result.data : schema.parse({})) as CategoryConfigMap[K];
}

/** The dusk of the backdrop, from top to bottom. */
export const DEFAULT_SKY = { from: "#3b2a63", to: "#c9628a" } as const;

export const sessionSettingsSchema = z.object({
  title: z.string().max(100).default("Dreh am Rad"),
  rules: z.array(z.string().max(1000)).max(30).default([]),
  rulesTitle: z.string().max(100).default("Spielregeln"),
  spinDurationMs: z.number().int().min(1000).max(20000).default(8500),
  snow: z.boolean().default(true),
  backgroundFrom: z.string().max(30).default(DEFAULT_SKY.from),
  backgroundTo: z.string().max(30).default(DEFAULT_SKY.to),
  spinImageUrl: z.string().max(2000).default("/img/face.png"),
});
export type SessionSettings = z.infer<typeof sessionSettingsSchema>;

export function parseSessionSettings(raw: unknown): SessionSettings {
  const result = sessionSettingsSchema.safeParse(raw ?? {});
  return result.success ? result.data : sessionSettingsSchema.parse({});
}

export interface GameCategory {
  id: string;
  kind: CategoryKind;
  label: string;
  color: string;
  description: string;
  imageUrl: string;
  enabled: boolean;
  config: Record<string, unknown>;
}

export interface GameQuestion {
  id: string;
  categoryId: string;
  prompt: string;
  imageUrl: string;
  answer: string;
  answerUrl: string;
}

export interface GameParticipant {
  id: string;
  name: string;
  gifts: number;
}

export interface GameSession {
  id: string;
  name: string;
  /** Changes with every edit of the settings, categories or questions. */
  updatedAt: string;
  settings: SessionSettings;
  categories: GameCategory[];
  questions: GameQuestion[];
  participants: GameParticipant[];
}
