/**
 * Placeholder for calendar integration (Cal.com, Google Calendar, etc.).
 * Wire Retell "Function" node to POST here during the call once slots are chosen.
 */

export const runtime = "nodejs";

type ScheduleBody = {
  retell_call_id?: string;
  call_id?: string;
  preferred_time_window?: string;
  notes?: string;
};

export async function POST(request: Request) {
  const secret = process.env.RETELL_TOOL_SECRET;
  if (!secret) {
    return Response.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (token !== secret) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: ScheduleBody;
  try {
    body = (await request.json()) as ScheduleBody;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const callId = body.retell_call_id || body.call_id || "unknown";

  console.info("[schedule-hold]", {
    callId,
    preferred_time_window: body.preferred_time_window,
    notes: body.notes,
    message:
      "Replace this route with real calendar writes + technician assignment.",
  });

  return Response.json({
    ok: true,
    status: "queued_for_manual_or_calendar_integration",
    retell_call_id: callId,
  });
}
