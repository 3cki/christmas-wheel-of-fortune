import { NextRequest, NextResponse } from "next/server";
import { TextToSpeechClient } from "@google-cloud/text-to-speech";
import { TTS_LANGUAGE_CODES } from "@/app/config/translate-languages";

const client = new TextToSpeechClient();

// The game only reads out one short translated sentence.
const MAX_TEXT_LENGTH = 300;

export async function POST(request: NextRequest) {
  try {
    const { text, languageCode } = await request.json();

    if (typeof text !== "string" || typeof languageCode !== "string" || !text) {
      return NextResponse.json(
        { error: "Missing text or languageCode" },
        { status: 400 }
      );
    }

    if (text.length > MAX_TEXT_LENGTH || !TTS_LANGUAGE_CODES.has(languageCode)) {
      return NextResponse.json(
        { error: "Unsupported text or languageCode" },
        { status: 400 }
      );
    }

    const [response] = await client.synthesizeSpeech({
      input: { text },
      voice: { languageCode, ssmlGender: "NEUTRAL" },
      audioConfig: { audioEncoding: "MP3" },
    });

    if (!response.audioContent) {
      return NextResponse.json(
        { error: "No audio content generated" },
        { status: 500 }
      );
    }

    // Return audio as base64
    const audioBase64 = Buffer.from(response.audioContent).toString("base64");
    return NextResponse.json({ audio: audioBase64 });
  } catch (error) {
    console.error("TTS Error:", error);
    return NextResponse.json(
      { error: "Failed to generate speech" },
      { status: 500 }
    );
  }
}
