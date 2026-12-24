import "server-only";
import { v2 } from "@google-cloud/translate";
import { googleClientOptions } from "./google";
import type { CategoryConfigMap } from "./game-types";
import type { LiveTranslation } from "./live";

let client: v2.Translate | null = null;
function getClient() {
  client ??= new v2.Translate(googleClientOptions());
  return client;
}

/** Translates the category's sentence into one of its languages, at random. */
export async function translateRandomly(
  config: CategoryConfigMap["translate"],
  excludeLang?: string
): Promise<LiveTranslation> {
  const pool = config.languages.filter((lang) => lang.code !== excludeLang);
  const candidates = pool.length ? pool : config.languages;
  if (!candidates.length) throw new Error("No languages configured");
  const lang = candidates[Math.floor(Math.random() * candidates.length)];

  const [sentence] = await getClient().translate(config.sentence, {
    from: config.sourceLanguage || undefined,
    to: lang.code,
  });
  if (!sentence) throw new Error("Empty translation");

  return { sentence, languageCode: lang.ttsCode, answer: lang.name, langKey: lang.code };
}
