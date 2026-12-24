import { NextRequest, NextResponse } from "next/server";
import { TextToSpeechClient } from "@google-cloud/text-to-speech";
import { getTranslateConfig } from "@/lib/category-lookup";
import { googleClientOptions } from "@/lib/google";

let client: TextToSpeechClient | null = null;
function getClient() {
  client ??= new TextToSpeechClient(googleClientOptions());
  return client;
}

// The game only reads out one short translated sentence.
const MAX_TEXT_LENGTH = 600;

export async function POST(request: NextRequest) {
  try {
    const { categoryId, text, languageCode } = await request.json();

    if (typeof text !== "string" || typeof languageCode !== "string" || !text) {
      return NextResponse.json({ error: "Missing text or languageCode" }, { status: 400 });
    }

    // Only voices configured for this category, so the route can't be used
    // as an open proxy to Google Text-to-Speech.
    const config = await getTranslateConfig(categoryId);
    const allowed = new Set(config?.languages.map((l) => l.ttsCode) ?? []);
    if (text.length > MAX_TEXT_LENGTH || !allowed.has(languageCode)) {
      return NextResponse.json({ error: "Unsupported text or languageCode" }, { status: 400 });
    }

    const [response] = await getClient().synthesizeSpeech({
      input: { text },
      voice: { languageCode, ssmlGender: "NEUTRAL" },
      audioConfig: { audioEncoding: "MP3" },
    });

    if (!response.audioContent) {
      return NextResponse.json({ error: "No audio content generated" }, { status: 500 });
    }

    const audioBase64 = Buffer.from(response.audioContent).toString("base64");
    return NextResponse.json({ audio: audioBase64 });
  } catch (error) {
    console.error("TTS Error:", error);
    return NextResponse.json({ error: "Failed to generate speech" }, { status: 500 });
  }
}
