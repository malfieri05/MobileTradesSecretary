import { buildServiceRequestIcs } from "@/src/lib/calendarInvite";
import type { LeadRecord } from "@/src/lib/leads";

export type NotifyOwnerResult =
  | { ok: true; sent: true; messageId?: string }
  | { ok: true; sent: false; reason: string }
  | { ok: false; error: string };

function getNotifyConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.OWNER_NOTIFICATION_EMAIL?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "AI Secretary <onboarding@resend.dev>";
  const businessName =
    process.env.BUSINESS_NAME?.trim() || "Great NorthWest RV";
  const dashboardUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.VERCEL_URL?.trim()
      ? `https://${process.env.VERCEL_URL}`
      : "";

  return { apiKey, to, from, businessName, dashboardUrl };
}

function buildEmailHtml(lead: LeadRecord, businessName: string, dashboardUrl: string) {
  const row = (label: string, value: string | undefined) =>
    value?.trim()
      ? `<tr><td style="padding:8px 12px;color:#64748b;font-weight:600;">${label}</td><td style="padding:8px 12px;">${escapeHtml(value)}</td></tr>`
      : "";

  const dashboardLink = dashboardUrl
    ? `<p style="margin-top:20px;"><a href="${escapeHtml(dashboardUrl)}/dashboard">Open service desk</a></p>`
    : "";

  return `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;color:#0f172a;line-height:1.5;">
<h2 style="margin:0 0 8px;">New RV service request</h2>
<p style="margin:0 0 16px;color:#64748b;">${escapeHtml(businessName)} — captured by your AI phone line.</p>
<table style="border-collapse:collapse;width:100%;max-width:560px;border:1px solid #e2e8f0;border-radius:8px;">
${row("Name", lead.customer_name)}
${row("Phone", lead.callback_number)}
${row("Issue", lead.issue_summary)}
${row("Location", lead.location_address)}
${row("Preferred time", lead.preferred_time_window)}
${row("Call ID", lead.retell_call_id)}
</table>
<p style="margin-top:16px;font-size:14px;color:#64748b;">A calendar invite (.ics) is attached as a <strong>tentative hold</strong>. Open it in Mail or Google Calendar to confirm or move the slot. The invite description includes the customer&apos;s preferred window when they gave one.</p>
${dashboardLink}
</body></html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function notifyOwnerOnLead(lead: LeadRecord): Promise<NotifyOwnerResult> {
  const { apiKey, to, from, businessName, dashboardUrl } = getNotifyConfig();

  if (!apiKey || !to) {
    return {
      ok: true,
      sent: false,
      reason: "RESEND_API_KEY or OWNER_NOTIFICATION_EMAIL not configured",
    };
  }

  const ics = buildServiceRequestIcs(lead, businessName);
  const icsBase64 = Buffer.from(ics, "utf-8").toString("base64");
  const subject = `[${businessName}] New call — ${lead.customer_name?.trim() || "RV service request"}`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html: buildEmailHtml(lead, businessName, dashboardUrl),
        attachments: [
          {
            filename: "service-request.ics",
            content: icsBase64,
          },
        ],
      }),
    });

    const body = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        error: body.message || `Resend HTTP ${res.status}`,
      };
    }

    return { ok: true, sent: true, messageId: body.id };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Email send failed";
    return { ok: false, error: message };
  }
}
