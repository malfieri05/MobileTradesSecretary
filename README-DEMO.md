# Client demo checklist (today)

## 1. Phone number (Retell)

Your Retell account currently has **no phone numbers**. For a live demo, the client must call a real number:

1. Open [Retell → Phone Numbers](https://dashboard.retellai.com/phoneNumbers).
2. **Buy** or **import** a US number.
3. Set **Inbound agent** to **Conversation Flow Agent** (`agent_10184c2551721a8d8cfcd93ffe`).
4. **Publish** the agent if you changed the flow.
5. Call that number from your cell — you should hear the Great NorthWest RV greeting.

SIP trunking is only if you already have a business VoIP provider; for most demos, **buy a Retell number** is fastest.

## 2. Webhook + create-lead (Vercel)

Production base URL: `https://mobile-trades-secretary.vercel.app`

| What | URL |
|------|-----|
| Agent webhook | `https://mobile-trades-secretary.vercel.app/api/webhooks/retell` |
| Create-lead function | `https://mobile-trades-secretary.vercel.app/api/tools/create-lead` |

In Retell agent settings, fill **Agent Level Webhook URL** and enable **`call_ended`** + **`call_analyzed`**.

Custom function **create_lead_from_call**: POST to create-lead URL, header `Authorization: Bearer <RETELL_TOOL_SECRET>`.

## 3. Owner email after each call

After **`call_analyzed`**, the app emails the shop owner with lead details and attaches a **calendar invite (.ics)**.

### Resend setup (5 minutes)

1. Sign up at [resend.com](https://resend.com).
2. Create an API key → add to **Vercel** as `RESEND_API_KEY`.
3. Add **`OWNER_NOTIFICATION_EMAIL`** = the RV shop owner’s inbox (your client).
4. Optional: `BUSINESS_NAME` = `Great NorthWest RV`
5. Optional: `NEXT_PUBLIC_APP_URL` = `https://mobile-trades-secretary.vercel.app` (link in email)

**From address (`EMAIL_FROM`):**

- **Quick test:** leave unset — uses `onboarding@resend.dev` (Resend only allows sending to **your** Resend account email until you verify a domain).
- **Real client demo:** verify a domain in Resend, then set e.g. `EMAIL_FROM=Great NorthWest RV <calls@yourdomain.com>`.

Redeploy Vercel after adding env vars.

### Calendar behavior

- Email includes **`service-request.ics`** — opens in Apple Mail, Outlook, or Google Calendar.
- Event is a **tentative 2-hour hold** (tomorrow 9–11 AM local server time as a placeholder).
- **Description** includes the customer’s **preferred time window** text from the call when captured.
- Owner taps the invite to **accept / move** the slot — no Google OAuth required for v1.

## 4. Demo script (5 min)

1. Call the Retell number → complete intake (name, phone, RV issue, location, preferred time).
2. Hang up → wait ~30s for **`call_analyzed`** webhook.
3. Show **Supabase `leads`** row (or `/dashboard`).
4. Show **owner inbox** — new email + calendar attachment.
5. Open **.ics** on phone/laptop to show “add to calendar.”

## 5. If email doesn’t arrive

- Vercel logs: search `lead notify` or Resend errors.
- Confirm `call_analyzed` is enabled (email only fires on that event, once per call).
- Resend test mode: `OWNER_NOTIFICATION_EMAIL` must match allowed recipient until domain is verified.
