type SpeakOptions = {
  text: string;
  voiceId?: string;
};

export async function speakWithElevenLabs({
  text,
  voiceId,
}: SpeakOptions): Promise<HTMLAudioElement> {
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, voiceId }),
  });

  if (!response.ok) {
    let message = `TTS request failed (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) {
        message = data.error;
      }
    } catch {
      // Keep fallback message if response is not JSON.
    }
    throw new Error(message);
  }

  const audioBlob = await response.blob();
  const audioUrl = URL.createObjectURL(audioBlob);
  const audio = new Audio(audioUrl);

  audio.addEventListener(
    "ended",
    () => {
      URL.revokeObjectURL(audioUrl);
    },
    { once: true }
  );

  await audio.play();
  return audio;
}
