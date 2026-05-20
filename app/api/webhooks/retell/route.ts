import {
  verifyRetellSignature,
  type RetellWebhookPayload,
} from "@/src/lib/retellWebhook";
import { buildLeadFromRetellCall, saveLead } from "@/src/lib/leads";
import { maybeNotifyOwnerAfterLeadSave } from "@/src/lib/leadNotifications";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Prefer high-signal events; avoid `transcript_updated` (high volume). */
const PERSIST_EVENTS = new Set(["call_ended", "call_analyzed"]);

export async function POST(request: Request) {
  const rawBody = await request.text();

  const skipVerify = process.env.RETELL_SKIP_SIGNATURE_VERIFY === "true";
  const apiKey = process.env.RETELL_API_KEY;

  if (!skipVerify) {
    if (!apiKey) {
      console.error("[retell webhook] Missing RETELL_API_KEY");
      return new Response("Server misconfigured", { status: 500 });
    }
    const signature =
      request.headers.get("x-retell-signature") ||
      request.headers.get("X-Retell-Signature");
    if (!verifyRetellSignature(rawBody, apiKey, signature)) {
      return new Response("Unauthorized", { status: 401 });
    }
  }

  let payload: RetellWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as RetellWebhookPayload;
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  const event = payload.event;
  const call = payload.call;

  if (event && call?.call_id && PERSIST_EVENTS.has(event)) {
    const envelope = JSON.parse(rawBody) as Record<string, unknown>;
    const lead = buildLeadFromRetellCall(call, envelope);
    if (lead) {
      const result = await saveLead(lead);
      if (!result.ok) {
        console.error("[retell webhook] Lead save failed:", result.error);
        return new Response("Lead persist error", { status: 500 });
      }
      await maybeNotifyOwnerAfterLeadSave(lead, event);
    }
  }

  return new Response(null, { status: 204 });
}
