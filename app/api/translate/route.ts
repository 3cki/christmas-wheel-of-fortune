import { NextRequest, NextResponse } from "next/server";
import { v2 } from "@google-cloud/translate";
import { LANGUAGES } from "@/app/config/translate-languages";

const translate = new v2.Translate();

// Base sentence to translate
const BASE_SENTENCE = "Frohe Weihnachten und ein gutes neues Jahr!";

export async function GET(request: NextRequest) {
  try {
    // Get optional exclude parameter (to avoid same language twice)
    const excludeLang = request.nextUrl.searchParams.get("exclude");

    // Pick a random language (excluding the specified one if provided)
    const availableLanguages = Object.keys(LANGUAGES).filter(
      (lang) => lang !== excludeLang
    );
    const randomLang =
      availableLanguages[Math.floor(Math.random() * availableLanguages.length)];
    const langInfo = LANGUAGES[randomLang];

    // Translate the sentence using v2 API
    const [translation] = await translate.translate(BASE_SENTENCE, {
      from: "de",
      to: randomLang,
    });

    if (!translation) {
      return NextResponse.json(
        { error: "Translation failed" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      sentence: translation,
      languageCode: langInfo.ttsCode,
      answer: langInfo.name,
      langKey: randomLang,
    });
  } catch (error) {
    console.error("Translation Error:", error);
    return NextResponse.json(
      { error: "Failed to translate" },
      { status: 500 }
    );
  }
}
