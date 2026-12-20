import { NextRequest, NextResponse } from "next/server";
import { v2 } from "@google-cloud/translate";
import { getTranslateConfig } from "@/lib/category-lookup";
import { googleClientOptions } from "@/lib/google";

let translate: v2.Translate | null = null;
function getTranslate() {
  translate ??= new v2.Translate(googleClientOptions());
  return translate;
}

// Translates the category's sentence into one of its languages, at random.
export async function GET(request: NextRequest) {
  try {
    const config = await getTranslateConfig(request.nextUrl.searchParams.get("categoryId"));
    if (!config) {
      return NextResponse.json({ error: "Unknown category" }, { status: 400 });
    }

    const excludeLang = request.nextUrl.searchParams.get("exclude");
    const pool = config.languages.filter((lang) => lang.code !== excludeLang);
    const candidates = pool.length ? pool : config.languages;
    if (!candidates.length) {
      return NextResponse.json({ error: "No languages configured" }, { status: 400 });
    }
    const lang = candidates[Math.floor(Math.random() * candidates.length)];

    const [translation] = await getTranslate().translate(config.sentence, {
      from: config.sourceLanguage || undefined,
      to: lang.code,
    });

    if (!translation) {
      return NextResponse.json({ error: "Translation failed" }, { status: 500 });
    }

    return NextResponse.json({
      sentence: translation,
      languageCode: lang.ttsCode,
      answer: lang.name,
      langKey: lang.code,
    });
  } catch (error) {
    console.error("Translation Error:", error);
    return NextResponse.json({ error: "Failed to translate" }, { status: 500 });
  }
}
