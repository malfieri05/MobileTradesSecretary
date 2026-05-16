import type { RetellCallPayload } from "@/src/lib/retellWebhook";

export type LeadRecord = {
  retell_call_id: string;
  agent_id?: string;
  from_number?: string;
  to_number?: string;
  direction?: string;
  customer_name?: string;
  callback_number?: string;
  issue_summary?: string;
  location_address?: string;
  preferred_time_window?: string;
  transcript?: string;
  disconnection_reason?: string;
  raw_payload: Record<string, unknown>;
};

function mergeDynamicVarSources(call: RetellCallPayload): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  const assign = (src: Record<string, string> | undefined) => {
    if (!src) return;
    for (const [k, v] of Object.entries(src)) {
      if (v !== undefined && String(v).trim() !== "") out[k] = v;
    }
  };
  assign(call.retell_llm_dynamic_variables);
  assign(call.collected_dynamic_variables);
  const custom = call.call_analysis?.custom_analysis_data;
  if (custom) {
    for (const [k, v] of Object.entries(custom)) {
      if (v === null || v === undefined) continue;
      if (typeof v === "string" && v.trim()) {
        out[k] = v;
      } else if (typeof v === "number" || typeof v === "boolean") {
        out[k] = String(v);
      }
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function pickDynamic(vars: Record<string, string> | undefined): Partial<LeadRecord> {
  if (!vars) return {};
  const lower = Object.fromEntries(
    Object.entries(vars).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    customer_name:
      lower.customer_name ||
      lower.full_name ||
      lower.name ||
      vars.customer_name,
    callback_number:
      lower.callback_number ||
      lower.phone ||
      lower.callback_phone ||
      vars.callback_number,
    issue_summary:
      lower.issue_summary ||
      lower.issue_description ||
      lower.issue_category ||
      lower.issue ||
      vars.issue_summary,
    location_address:
      lower.location_address ||
      lower.address ||
      lower.location ||
      vars.location_address,
    preferred_time_window:
      lower.preferred_time_window ||
      lower.time_window ||
      vars.preferred_time_window,
  };
}

export function buildLeadFromRetellCall(
  call: RetellCallPayload,
  envelope: Record<string, unknown>
): LeadRecord | null {
  const callId = call.call_id;
  if (!callId) return null;

  const dyn = pickDynamic(mergeDynamicVarSources(call));

  const record: LeadRecord = {
    retell_call_id: callId,
    raw_payload: envelope as Record<string, unknown>,
  };

  const assignIfNonEmpty = (
    key: keyof LeadRecord,
    value: string | undefined
  ) => {
    if (value !== undefined && String(value).trim() !== "") {
      (record as Record<string, unknown>)[key as string] = value;
    }
  };

  assignIfNonEmpty("agent_id", call.agent_id);
  assignIfNonEmpty("from_number", call.from_number);
  assignIfNonEmpty("to_number", call.to_number);
  assignIfNonEmpty("direction", call.direction);
  assignIfNonEmpty("transcript", call.transcript);
  assignIfNonEmpty("disconnection_reason", call.disconnection_reason);

  assignIfNonEmpty("customer_name", dyn.customer_name);
  assignIfNonEmpty("callback_number", dyn.callback_number);
  assignIfNonEmpty("issue_summary", dyn.issue_summary);
  if (
    record.issue_summary === undefined ||
    String(record.issue_summary).trim() === ""
  ) {
    assignIfNonEmpty("issue_summary", call.call_analysis?.call_summary?.trim());
  }
  assignIfNonEmpty("location_address", dyn.location_address);
  assignIfNonEmpty("preferred_time_window", dyn.preferred_time_window);

  return record;
}

export type LeadListRow = Record<string, unknown>;

export type ListLeadsResult =
  | { ok: true; rows: LeadListRow[] }
  | { ok: false; error: string; rows: LeadListRow[] };

/** Read recent leads for the owner dashboard (server-side only; uses service role). */
export async function listLeads(limit = 100): Promise<ListLeadsResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return {
      ok: false,
      error:
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local.",
      rows: [],
    };
  }

  try {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(url, serviceKey);

    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return { ok: false, error: error.message, rows: [] };
    }

    return { ok: true, rows: (data ?? []) as LeadListRow[] };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error loading leads";
    return { ok: false, error: message, rows: [] };
  }
}

export type SaveLeadResult =
  | { ok: true; stored: boolean; leadId?: string }
  | { ok: false; error: string };

export async function saveLead(lead: LeadRecord): Promise<SaveLeadResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.info("[leads] SUPABASE not configured; lead payload:", JSON.stringify(lead));
    return { ok: true, stored: false };
  }

  try {
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(url, serviceKey);

    const nowIso = new Date().toISOString();

    const { data: existing } = await supabase
      .from("leads")
      .select("raw_payload")
      .eq("retell_call_id", lead.retell_call_id)
      .maybeSingle();

    const prevPayload =
      (existing?.raw_payload as Record<string, unknown> | null) ?? {};
    const mergedPayload = { ...prevPayload, ...lead.raw_payload };

    const row: Record<string, unknown> = {
      retell_call_id: lead.retell_call_id,
      raw_payload: mergedPayload,
      updated_at: nowIso,
    };

    const addIfPresent = (key: string, value: string | undefined) => {
      if (value !== undefined && String(value).trim() !== "") {
        row[key] = value;
      }
    };

    addIfPresent("agent_id", lead.agent_id);
    addIfPresent("from_number", lead.from_number);
    addIfPresent("to_number", lead.to_number);
    addIfPresent("direction", lead.direction);
    addIfPresent("customer_name", lead.customer_name);
    addIfPresent("callback_number", lead.callback_number);
    addIfPresent("issue_summary", lead.issue_summary);
    addIfPresent("location_address", lead.location_address);
    addIfPresent("preferred_time_window", lead.preferred_time_window);
    addIfPresent("transcript", lead.transcript);
    addIfPresent("disconnection_reason", lead.disconnection_reason);

    const issueSummaryText =
      (typeof lead.issue_summary === "string" && lead.issue_summary.trim()) ||
      (typeof row.issue_summary === "string" && row.issue_summary.trim()) ||
      "";
    row.issue_description = issueSummaryText || "Not captured yet";

    const { data, error } = await supabase
      .from("leads")
      .upsert(row, { onConflict: "retell_call_id" })
      .select("id")
      .maybeSingle();

    if (error) {
      return { ok: false, error: error.message };
    }

    const leadId = data?.id != null ? String(data.id) : undefined;
    return { ok: true, stored: true, leadId };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error saving lead";
    return { ok: false, error: message };
  }
}
