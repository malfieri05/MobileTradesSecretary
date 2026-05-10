const ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1";

export type ElevenLabsSpeechOptions = {
  text: string;
  voiceId?: string;
  modelId?: string;
  outputFormat?: string;
  voiceSettings?: {
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
  };
};

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export async function synthesizeSpeech({
  text,
  voiceId = process.env.ELEVENLABS_VOICE_ID,
  modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2",
  outputFormat = "mp3_44100_128",
  voiceSettings = {
    stability: 0.4,
    similarity_boost: 0.8,
    style: 0.2,
    use_speaker_boost: true,
  },
}: ElevenLabsSpeechOptions): Promise<ArrayBuffer> {
  const apiKey = getRequiredEnv("ELEVENLABS_API_KEY");

  if (!voiceId) {
    throw new Error(
      "No voice ID provided. Set ELEVENLABS_VOICE_ID or pass voiceId in options."
    );
  }

  if (!text || !text.trim()) {
    throw new Error("Cannot synthesize empty text.");
  }

  const response = await fetch(
    `${ELEVENLABS_BASE_URL}/text-to-speech/${voiceId}?output_format=${outputFormat}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": apiKey,
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: voiceSettings,
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `ElevenLabs TTS failed (${response.status}): ${errorText || response.statusText}`
    );
  }

  return response.arrayBuffer();
}
