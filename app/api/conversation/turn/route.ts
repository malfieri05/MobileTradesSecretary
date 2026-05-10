import { NextResponse } from "next/server";
import {
  createSession,
  processFlowTurn,
  type ConversationSession,
} from "@/src/lib/conversationFlow";
import { synthesizeSpeech } from "@/src/lib/elevenlabs";

type TurnRequestBody = {
  sessionId?: string;
  customerMessage?: string;
  includeAudio?: boolean;
  voiceId?: string;
};

type SessionStore = Map<string, ConversationSession>;

declare global {
  var __aiSecretarySessionStore__: SessionStore | undefined;
}

function getStore(): SessionStore {
  if (!globalThis.__aiSecretarySessionStore__) {
    globalThis.__aiSecretarySessionStore__ = new Map();
  }
  return globalThis.__aiSecretarySessionStore__;
}

function createSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TurnRequestBody;
    const customerMessage = body.customerMessage?.trim();

    if (!customerMessage) {
      return NextResponse.json(
        { error: "Request body must include non-empty `customerMessage`." },
        { status: 400 }
      );
    }

    const store = getStore();
    const sessionId = body.sessionId || createSessionId();
    const session = store.get(sessionId) ?? createSession(sessionId);

    const result = processFlowTurn(session, customerMessage);
    store.set(sessionId, result.session);

    let audioBase64: string | undefined;
    if (body.includeAudio !== false) {
      const buffer = await synthesizeSpeech({
        text: result.assistantText,
        voiceId: body.voiceId,
      });
      audioBase64 = Buffer.from(buffer).toString("base64");
    }

    return NextResponse.json({
      sessionId,
      assistantText: result.assistantText,
      assistantAudioMimeType: audioBase64 ? "audio/mpeg" : undefined,
      assistantAudioBase64: audioBase64,
      stage: result.session.stage,
      readyForDispatch: result.session.readyForDispatch,
      collectedData: result.session.data,
      missingFields: result.missingFields,
      updatedAtIso: result.session.updatedAtIso,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unknown conversation turn error occurred.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
