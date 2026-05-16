import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>AI Secretary API</h1>
      <p>
        <Link href="/dashboard">Open the service desk (owner dashboard)</Link> — leads, setup
        URLs, and connection checks for local development.
      </p>
      <p>
        Deploy this app to Vercel and point Retell webhooks at{" "}
        <code>/api/webhooks/retell</code>.
      </p>
      <ul>
        <li>
          <code>POST /api/webhooks/retell</code> — Retell events (signature verified)
        </li>
        <li>
          <code>POST /api/tools/create-lead</code> — Custom tool from Retell flow (Bearer secret)
        </li>
        <li>
          <code>POST /api/tts</code> — ElevenLabs TTS (optional if not using Retell voice)
        </li>
        <li>
          <code>POST /api/conversation/turn</code> — Demo intake + audio (non-phone)
        </li>
      </ul>
    </main>
  );
}
