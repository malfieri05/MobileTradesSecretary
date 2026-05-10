import { saveLead, type LeadRecord } from "@/src/lib/leads";

export const runtime = "nodejs";

type ToolBody = {
  retell_call_id?: string;
  call_id?: string;
  customer_name?: string;
  callback_number?: string;
  issue_summary?: string;
  location_address?: string;
  preferred_time_window?: string;
  metadata?: Record<string, unknown>;
};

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

  const lead: LeadRecord = {
    retell_call_id: callId.trim(),
    customer_name: body.customer_name,
    callback_number: body.callback_number,
    issue_summary: body.issue_summary,
    location_address: body.location_address,
    preferred_time_window: body.preferred_time_window,
    raw_payload: {
      source: "retell_tool_create_lead",
      ...(body.metadata ?? {}),
      received_at: new Date().toISOString(),
    },
  };

  const result = await saveLead(lead);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 500 });
  }

  return Response.json({
    ok: true,
    stored: result.stored,
    retell_call_id: lead.retell_call_id,
  });
}
