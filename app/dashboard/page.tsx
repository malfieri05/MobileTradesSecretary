import Link from "next/link";
import { listLeads, type LeadListRow } from "@/src/lib/leads";
import { getRequestBaseUrl } from "@/src/lib/requestBaseUrl";
import { CopyField } from "./CopyField";
import styles from "./dashboard.module.css";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function formatWhen(row: LeadListRow): string {
  const raw =
    str(row.updated_at) ||
    str(row.created_at) ||
    str(row.call_timestamp) ||
    "";
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function callId(row: LeadListRow): string {
  return str(row.retell_call_id) || str(row.call_id) || "—";
}

function phone(row: LeadListRow): string {
  return str(row.callback_number) || str(row.caller_phone) || "—";
}

function issueLine(row: LeadListRow): string {
  const summary = str(row.issue_summary);
  const loc = str(row.location_address);
  const parts = [summary, loc].filter(Boolean);
  return parts.length ? parts.join(" · ") : "—";
}

function supabaseProjectUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return null;
  try {
    const host = new URL(url).hostname;
    const ref = host.split(".")[0];
    if (!ref) return null;
    return `https://supabase.com/dashboard/project/${ref}`;
  } catch {
    return null;
  }
}

function countSinceMidnight(rows: LeadListRow[]): number {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return rows.filter((r) => {
    const t = str(r.created_at) || str(r.call_timestamp);
    if (!t) return false;
    const d = new Date(t);
    return !Number.isNaN(d.getTime()) && d >= start;
  }).length;
}

export default async function DashboardPage() {
  const baseUrl = await getRequestBaseUrl();
  const webhookUrl = `${baseUrl}/api/webhooks/retell`;
  const createLeadUrl = `${baseUrl}/api/tools/create-lead`;

  const leadsResult = await listLeads(150);
  const rows = leadsResult.rows;
  const supabaseHref = supabaseProjectUrl();

  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const hasRetellWebhook = Boolean(process.env.RETELL_API_KEY);
  const hasRetellTool = Boolean(process.env.RETELL_TOOL_SECRET);
  const hasOwnerEmail = Boolean(
    process.env.RESEND_API_KEY && process.env.OWNER_NOTIFICATION_EMAIL
  );

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <div className={styles.brand}>
          <h1 className={styles.brandTitle}>Service desk</h1>
          <p className={styles.brandSub}>
            New RV repair requests from your AI phone line — one place to see who called,
            what they need, and when.
          </p>
        </div>
        <Link className={styles.navHome} href="/">
          API reference
        </Link>
      </header>

      {!leadsResult.ok ? <p className={styles.alert}>{leadsResult.error}</p> : null}

      <div className={styles.statsRow}>
        <div className={styles.stat}>
          <div className={styles.statValue}>{rows.length}</div>
          <div className={styles.statLabel}>Requests on file</div>
        </div>
        <div className={styles.stat}>
          <div className={styles.statValue}>{countSinceMidnight(rows)}</div>
          <div className={styles.statLabel}>Since midnight (local)</div>
        </div>
      </div>

      <section className={styles.card} style={{ marginBottom: "1.25rem" }}>
        <h2 className={styles.cardTitle}>Connection status</h2>
        <p className={styles.cardDesc}>
          Green means this dev server has the right environment variables loaded (usually
          from <code>.env.local</code>).
        </p>
        <div className={styles.pills}>
          <span className={`${styles.pill} ${hasSupabase ? styles.pillOk : styles.pillBad}`}>
            Database (Supabase)
          </span>
          <span className={`${styles.pill} ${hasRetellWebhook ? styles.pillOk : styles.pillBad}`}>
            Retell webhooks
          </span>
          <span className={`${styles.pill} ${hasRetellTool ? styles.pillOk : styles.pillBad}`}>
            Retell create-lead tool
          </span>
          <span className={`${styles.pill} ${hasOwnerEmail ? styles.pillOk : styles.pillBad}`}>
            Owner email (Resend)
          </span>
        </div>
      </section>

      <div className={`${styles.grid} ${styles.grid2}`}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Links you’ll use often</h2>
          <p className={styles.cardDesc}>
            Retell is where you edit the voice agent. Supabase is your customer list storage.
          </p>
          <ul className={styles.linkList}>
            <li>
              <a href="https://dashboard.retellai.com/agents" target="_blank" rel="noreferrer">
                Retell — Agents
              </a>
            </li>
            <li>
              <a href="https://dashboard.retellai.com" target="_blank" rel="noreferrer">
                Retell — Dashboard home
              </a>
            </li>
            {supabaseHref ? (
              <li>
                <a href={supabaseHref} target="_blank" rel="noreferrer">
                  Supabase — This project
                </a>
              </li>
            ) : null}
            <li>
              <a href="https://vercel.com/dashboard" target="_blank" rel="noreferrer">
                Vercel — Deployments &amp; logs
              </a>
            </li>
          </ul>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Paste into Retell (this machine)</h2>
          <p className={styles.cardDesc}>
            Account webhook URL, and the URL for your &quot;create lead&quot; custom function.
            Authorization header for the function must match <code>RETELL_TOOL_SECRET</code> in
            env.
          </p>
          <CopyField label="Webhook (call events)" value={webhookUrl} />
          <CopyField label="Create lead (custom function POST URL)" value={createLeadUrl} />
        </section>
      </div>

      <section className={styles.card} style={{ marginTop: "1.25rem" }}>
        <h2 className={styles.cardTitle}>Recent requests</h2>
        <p className={styles.cardDesc}>
          Newest first. Open a row to see raw details Retell sent. Call customers back from the
          phone number column.
        </p>

        {rows.length === 0 ? (
          <div className={styles.empty}>
            No rows yet. After a test or real call, leads appear here if Supabase is configured
            and the webhook / create-lead paths are working.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Issue &amp; location</th>
                  <th>Call ID</th>
                  <th>More</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const key = str(row.id) || callId(row) || String(i);
                  const raw = row.raw_payload;
                  const rawJson =
                    raw !== undefined && raw !== null
                      ? JSON.stringify(raw, null, 2)
                      : "";

                  return (
                    <tr key={key}>
                      <td>{formatWhen(row)}</td>
                      <td>{str(row.customer_name) || "—"}</td>
                      <td>{phone(row)}</td>
                      <td className={styles.cellMuted}>{issueLine(row)}</td>
                      <td className={styles.cellMuted}>
                        <code style={{ fontSize: "0.75rem" }}>{callId(row)}</code>
                      </td>
                      <td>
                        {rawJson ? (
                          <details className={styles.details}>
                            <summary>Raw payload</summary>
                            <pre>{rawJson}</pre>
                          </details>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className={styles.footNote}>
        Development note: this page reads your database with the Supabase service role on the
        server. Before going public on the internet, add login or move it behind a private URL —
        otherwise anyone who can open the link could see customer data.
      </p>
    </div>
  );
}
