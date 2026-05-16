import crypto from "crypto";

/**
 * Verifies Retell `X-Retell-Signature` per docs:
 * https://docs.retellai.com/features/secure-webhook
 */
export function verifyRetellSignature(
  rawBody: string,
  apiKey: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;

  const match = /^v=(\d+),d=(.+)$/.exec(signatureHeader.trim());
  if (!match) return false;

  const timestamp = match[1];
  const digestHex = match[2];
  const now = Date.now();
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > 5 * 60 * 1000) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", apiKey)
    .update(rawBody + timestamp)
    .digest("hex");

  try {
    const a = Buffer.from(expectedHex, "hex");
    const b = Buffer.from(digestHex, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export type RetellWebhookPayload = {
  event?: string;
  call?: RetellCallPayload;
};

export type RetellCallPayload = {
  call_id?: string;
  agent_id?: string;
  call_type?: string;
  from_number?: string;
  to_number?: string;
  direction?: string;
  transcript?: string;
  retell_llm_dynamic_variables?: Record<string, string>;
  /** Flow / extract-variable data; populated after the call ends (Retell get-call / webhooks). */
  collected_dynamic_variables?: Record<string, string>;
  call_analysis?: {
    call_summary?: string;
    custom_analysis_data?: Record<string, unknown>;
  };
  metadata?: Record<string, unknown>;
  start_timestamp?: number;
  end_timestamp?: number;
  disconnection_reason?: string;
};
