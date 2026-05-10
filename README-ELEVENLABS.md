# ElevenLabs Voice Integration

This project now includes a minimal ElevenLabs text-to-speech integration.

## Added files

- `app/api/tts/route.ts` - server endpoint that converts text to speech
- `src/lib/elevenlabs.ts` - ElevenLabs API wrapper
- `src/lib/speak.ts` - browser helper to call `/api/tts` and play audio
- `app/api/conversation/turn/route.ts` - full conversation-turn endpoint with intake flow + optional spoken response audio
- `src/lib/conversationFlow.ts` - RV repair lead intake flow and data extraction
- `src/lib/conversationClient.ts` - client helper to send turns and play returned audio
- `.env.example` - required environment variables

## Setup

1. Create a `.env.local` file from `.env.example`.
2. Set your real values:
   - `ELEVENLABS_API_KEY`
   - `ELEVENLABS_VOICE_ID`
   - (optional) `ELEVENLABS_MODEL_ID`

## Use from your UI

```ts
import { speakWithElevenLabs } from "@/src/lib/speak";

await speakWithElevenLabs({
  text: "Hello, this is your AI secretary speaking.",
});
```

## Example: connect your AI response

After your LLM returns text:

```ts
const replyText = aiResult.text;
await speakWithElevenLabs({ text: replyText });
```

## Conversation Flow API (voice + data capture)

Use this endpoint to run intake, collect customer data, and get voice audio for every assistant response:

`POST /api/conversation/turn`

Request:

```json
{
  "sessionId": "optional_existing_session_id",
  "customerMessage": "Hi my RV won't start in Mesa. My name is David, 480-555-0198.",
  "includeAudio": true
}
```

Response includes:

- `assistantText` (next secretary response)
- `assistantAudioBase64` (optional mp3 audio payload)
- `collectedData` (name, phone, location, RV, issue, urgency, window)
- `readyForDispatch` (true when minimum booking data is complete)

Client usage:

```ts
import {
  sendConversationTurn,
  playAssistantAudioFromBase64,
} from "@/src/lib/conversationClient";

const result = await sendConversationTurn({
  customerMessage: "My name is David Ross. I'm in Mesa and my 2018 Thor won't start.",
  sessionId,
  includeAudio: true,
});

await playAssistantAudioFromBase64(
  result.assistantAudioBase64,
  result.assistantAudioMimeType
);
```

## Notes

- Keep `ELEVENLABS_API_KEY` server-side only.
- You can override the default voice per request by passing `voiceId`.
- Endpoint returns `audio/mpeg`.
