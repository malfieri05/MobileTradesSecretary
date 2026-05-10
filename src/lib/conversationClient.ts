export type ConversationTurnResponse = {
  sessionId: string;
  assistantText: string;
  assistantAudioMimeType?: string;
  assistantAudioBase64?: string;
  stage: string;
  readyForDispatch: boolean;
  collectedData: Record<string, string | undefined>;
  missingFields: string[];
  updatedAtIso: string;
};

export async function sendConversationTurn(params: {
  customerMessage: string;
  sessionId?: string;
  includeAudio?: boolean;
  voiceId?: string;
}): Promise<ConversationTurnResponse> {
  const response = await fetch("/api/conversation/turn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as ConversationTurnResponse & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Conversation call failed (${response.status})`);
  }

  return data;
}

export async function playAssistantAudioFromBase64(
  base64Audio?: string,
  mimeType = "audio/mpeg"
): Promise<HTMLAudioElement | undefined> {
  if (!base64Audio) return undefined;

  const byteChars = atob(base64Audio);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i += 1) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }

  const blob = new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
  const blobUrl = URL.createObjectURL(blob);
  const audio = new Audio(blobUrl);

  audio.addEventListener(
    "ended",
    () => {
      URL.revokeObjectURL(blobUrl);
    },
    { once: true }
  );

  await audio.play();
  return audio;
}
