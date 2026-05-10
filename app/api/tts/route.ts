import { NextResponse } from "next/server";
import { synthesizeSpeech } from "@/src/lib/elevenlabs";

type TTSRequestBody = {
  text?: string;
  voiceId?: string;
};

export async function POST(request: Request) {
  try {
    const { text, voiceId } = (await request.json()) as TTSRequestBody;

    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: "Request body must include non-empty `text`." },
        { status: 400 }
      );
    }

    const audioBuffer = await synthesizeSpeech({ text, voiceId });

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown TTS error occurred.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
