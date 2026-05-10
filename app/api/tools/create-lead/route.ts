import { saveLead, type LeadRecord } from "@/src/lib/leads";

export const runtime = "nodejs";

type ToolBody = {
  retell_call_id?: string;
  call_id?: string;
  customer_name?: string;
  callback_number?: string;
  /** Combined issue text for the `issue_summary` column (optional if category/description sent). */
  issue_summary?: string;
  issue_category?: string;
  issue_description?: string;
  rv_type?: string;
  rv_year_make_model?: string;
  urgency?: string;
  location_address?: string;
  location_type?: string;
  preferred_time_window?: string;
  agent_notes?: string;
  metadata?: Record<string, unknown>;
};

function buildIssueSummary(body: ToolBody): string | undefined {
  if (body.issue_summary?.trim()) return body.issue_summary.trim();
  const parts = [body.issue_category?.trim(), body.issue_description?.trim()].filter(
    Boolean
  );
  if (parts.length === 0) return undefined;
  return parts.join(" — ");
}

function unauthorized(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

export async function POST(request: Request) {
  const secret = process.env.RETELL_TOOL_SECRET;
  if (!secret) {
    console.error("[create-lead] Missing RETELL_TOOL_SECRET");
    return Response.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (token !== secret) {
    return unauthorized();
  }

  let body: ToolBody;
  try {
    body = (await request.json()) as ToolBody;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const callId = body.retell_call_id || body.call_id;
  if (!callId?.trim()) {
    return Response.json(
      { error: "retell_call_id or call_id is required" },
      { status: 400 }
    );
  }

  const extracted = {
    rv_type: body.rv_type,
    rv_year_make_model: body.rv_year_make_model,
    issue_category: body.issue_category,
    issue_description: body.issue_description,
    urgency: body.urgency,
    location_type: body.location_type,
    agent_notes: body.agent_notes,
  };

  const lead: LeadRecord = {
    retell_call_id: callId.trim(),
    customer_name: body.customer_name,
    callback_number: body.callback_number,
    issue_summary: buildIssueSummary(body),
    location_address: body.location_address,
    preferred_time_window: body.preferred_time_window,
    raw_payload: {
      source: "retell_tool_create_lead",
      extracted,
      ...(body.metadata ?? {}),
      received_at: new Date().toISOString(),
    },
  };

  const result = await saveLead(lead);
  if (!result.ok) {
    return Response.json(
      { success: false, error: result.error },
      { status: 500 }
    );
  }

  /** Retell branches often expect `success` + `lead_id`; UUID when Supabase stored the row. */
  const lead_id = result.leadId ?? lead.retell_call_id;

  return Response.json({
    success: true,
    lead_id,
    ok: true,
    stored: result.stored,
    retell_call_id: lead.retell_call_id,
  });
}
