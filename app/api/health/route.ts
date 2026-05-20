export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lightweight config check for the owner dashboard (no secrets in response). */
export async function GET() {
  return Response.json({
    supabase: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
    retellWebhook: Boolean(process.env.RETELL_API_KEY),
    retellToolSecret: Boolean(process.env.RETELL_TOOL_SECRET),
    ownerEmail: Boolean(
      process.env.RESEND_API_KEY && process.env.OWNER_NOTIFICATION_EMAIL
    ),
    elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
  });
}
