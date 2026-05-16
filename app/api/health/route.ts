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
    elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
  });
}
