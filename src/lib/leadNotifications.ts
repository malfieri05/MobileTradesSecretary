import type { LeadRecord } from "@/src/lib/leads";
import { notifyOwnerOnLead } from "@/src/lib/notifyOwner";

async function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, serviceKey);
}

function alreadyNotified(raw: Record<string, unknown> | null | undefined): boolean {
  return Boolean(raw && typeof raw.owner_notified_at === "string");
}

/** Send owner email once per call; prefer `call_analyzed` when transcript + variables are complete. */
export async function maybeNotifyOwnerAfterLeadSave(
  lead: LeadRecord,
  event: string
): Promise<void> {
  if (event !== "call_analyzed") return;

  const supabase = await getSupabaseAdmin();
  if (supabase) {
    const { data } = await supabase
      .from("leads")
      .select("raw_payload")
      .eq("retell_call_id", lead.retell_call_id)
      .maybeSingle();

    if (alreadyNotified(data?.raw_payload as Record<string, unknown> | null)) {
      return;
    }
  }

  const notify = await notifyOwnerOnLead(lead);
  if (!notify.ok) {
    console.error("[lead notify] failed:", notify.error);
    return;
  }
  if (!notify.sent) {
    console.info("[lead notify] skipped:", notify.reason);
    return;
  }

  if (!supabase) return;

  const { data: existing } = await supabase
    .from("leads")
    .select("raw_payload")
    .eq("retell_call_id", lead.retell_call_id)
    .maybeSingle();

  const prev =
    (existing?.raw_payload as Record<string, unknown> | null) ?? {};
  const merged = {
    ...prev,
    owner_notified_at: new Date().toISOString(),
    owner_email_message_id: notify.messageId ?? null,
  };

  await supabase
    .from("leads")
    .update({ raw_payload: merged, updated_at: new Date().toISOString() })
    .eq("retell_call_id", lead.retell_call_id);
}
