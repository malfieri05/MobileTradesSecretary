# Deploy AI Secretary (Retell + Vercel)

This repo is the **backend + lead capture** layer. Live calls are handled by **Retell** (conversation + voice). Optional **ElevenLabs** can be selected inside Retell when supported on your plan.

## 1. Deploy to Vercel

1. Push this folder to GitHub and import it in Vercel, or use `vercel link` from the CLI.
2. Add environment variables in Vercel (Project → Settings → Environment Variables), matching `.env.example`:
   - `RETELL_API_KEY` — Retell API key with **webhook** capability (used to verify `X-Retell-Signature`).
   - `RETELL_TOOL_SECRET` — long random string; Retell “Function” nodes send `Authorization: Bearer ...`.
   - Optional: `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` to persist leads.
   - Optional: ElevenLabs vars if you still use `/api/tts`.

## 2. Supabase (recommended)

1. Create a Supabase project.
2. Run `supabase/migrations/001_leads.sql` in the SQL editor.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Vercel.

Without Supabase, webhook/tool handlers still return success but only **log** leads to the server console (fine for smoke tests, not for production).

## 3. Point Retell at this app

After deploy, your production base URL will look like `https://your-app.vercel.app`.

### Webhook (account or agent-level)

Register:

`https://your-app.vercel.app/api/webhooks/retell`

Enable events you care about (defaults usually include `call_started`, `call_ended`, `call_analyzed`). This app **writes leads on `call_ended` and `call_analyzed`** only.

### Custom tools (during the call)

Configure Retell function/webhook nodes:

| Purpose | URL | Auth |
| --- | --- | --- |
| Save extracted lead mid-call | `POST /api/tools/create-lead` | `Authorization: Bearer <RETELL_TOOL_SECRET>` |
| Placeholder scheduling hook | `POST /api/tools/schedule-hold` | Same Bearer |

Example JSON for `create-lead`:

```json
{
  "call_id": "{{call_id}}",
  "customer_name": "{{customer_name}}",
  "callback_number": "{{callback_number}}",
  "issue_summary": "{{issue_category}}",
  "location_address": "{{location_address}}",
  "preferred_time_window": "{{preferred_time_window}}"
}
```

Variable names must match what you extract in your Retell flow.

## 4. Local testing

```bash
npm install
npm run dev
```

Use ngrok (or similar) to expose `http://localhost:3000` and paste the ngrok URL + `/api/webhooks/retell` into Retell.

For local webhook testing **without** signature verification, set `RETELL_SKIP_SIGNATURE_VERIFY=true` in `.env.local` only — **never** in production.

## 5. Voice quality

Prefer configuring **ElevenLabs inside Retell’s agent voice settings** when available; keep this codebase focused on **webhooks, CRM/lead persistence, and calendar integrations**.
