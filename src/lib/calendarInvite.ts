import type { LeadRecord } from "@/src/lib/leads";

function formatIcsUtc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/** Demo-friendly hold: next calendar day 9:00–11:00 America/Los_Angeles. */
function defaultHoldWindow(): { start: Date; end: Date } {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() + 1);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start);
  end.setHours(11, 0, 0, 0);
  return { start, end };
}

export function buildServiceRequestIcs(
  lead: LeadRecord,
  businessName: string
): string {
  const { start, end } = defaultHoldWindow();
  const uid = `${lead.retell_call_id}@ai-secretary`;
  const customer = lead.customer_name?.trim() || "Customer";
  const summary = escapeIcs(`${businessName} — RV service: ${customer}`);
  const lines = [
    lead.issue_summary && `Issue: ${lead.issue_summary}`,
    lead.callback_number && `Callback: ${lead.callback_number}`,
    lead.location_address && `Location: ${lead.location_address}`,
    lead.preferred_time_window &&
      `Customer preferred time: ${lead.preferred_time_window}`,
    lead.transcript && `Transcript excerpt: ${lead.transcript.slice(0, 500)}`,
  ].filter(Boolean);

  const description = escapeIcs(lines.join("\n\n") || "New RV service request from AI secretary.");
  const stamp = formatIcsUtc(new Date());

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AI Secretary//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    "STATUS:TENTATIVE",
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
