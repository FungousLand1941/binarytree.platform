import Link from "next/link";
import { redirect } from "next/navigation";
import { getInsightsAccess, loadUserInsights } from "@/lib/user-insights";
import "./analytics.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "User insights" };

function formatDate(value) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function Breakdown({ title, rows }) {
  return <section className="insights-panel"><h2>{title}</h2><div className="insights-breakdown">{rows.slice(0, 8).map(([label, count]) => <div key={label}><span>{label}</span><strong>{count}</strong></div>)}</div></section>;
}

export default async function UserInsightsPage() {
  const access = await getInsightsAccess();
  if (access.status === 401) redirect("/auth/login?from=/studio/analytics");
  if (access.status === 403) redirect("/");
  if (!access.ok) return <main className="insights-shell"><div className="insights-empty"><h1>User insights need Supabase configuration</h1><p>Connect the existing Supabase account system with <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and the server-only <code>SUPABASE_SERVICE_ROLE_KEY</code>. The service key is never exposed to the browser.</p><p><a href="https://vercel.com/coderawesomeabhis-projects/binarytree-learning/settings/environment-variables" target="_blank" rel="noreferrer">Open Vercel environment settings ↗</a></p></div></main>;
  const insights = await loadUserInsights(access.admin);
  const analyticsUrl = "https://vercel.com/coderawesomeabhis-projects/binarytree-learning/analytics";
  return (
    <main className="insights-shell">
      <header className="insights-header"><div><p>Binary Tree administration</p><h1>User insights</h1><span>Account and learning data for authorized administrators. Passwords, private AI chats, and device fingerprints are never available here.</span></div><nav><Link href="/">View website</Link><a href={analyticsUrl} target="_blank" rel="noreferrer">Vercel traffic ↗</a><a className="primary" href="/api/admin/users/export">Export CSV</a></nav></header>
      <section className="insights-metrics" aria-label="User summary"><article><span>Total accounts</span><strong>{insights.totals.users}</strong></article><article><span>Active in 7 days</span><strong>{insights.totals.active7}</strong></article><article><span>Active in 30 days</span><strong>{insights.totals.active30}</strong></article><article><span>Lesson completions</span><strong>{insights.totals.completions}</strong></article></section>
      <div className="insights-grid"><Breakdown title="Users by role" rows={insights.roles} /><Breakdown title="Users by country" rows={insights.countries} /><Breakdown title="Users by hub" rows={insights.hubs} /></div>
      <section className="insights-panel insights-users"><div className="insights-table-title"><div><h2>All registered users</h2><p>Latest accounts first · last sign-in is supplied securely by Supabase Auth</p></div><span>{insights.users.length} records</span></div><div className="insights-table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Location</th><th>Joined</th><th>Last sign-in</th><th>Lessons</th></tr></thead><tbody>{insights.users.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><span>{user.email}</span></td><td><em>{user.role}</em></td><td>{[user.hub, user.country].filter(Boolean).join(" · ") || "Not provided"}</td><td>{formatDate(user.createdAt)}</td><td>{formatDate(user.lastSignInAt)}</td><td>{user.lessonCompletions}</td></tr>)}</tbody></table></div></section>
      <footer className="insights-privacy"><strong>Data boundary</strong><span>This dashboard shows account fields users supplied, authentication timestamps, and saved completion records. Use exports only for legitimate program operations and remove them when no longer needed.</span></footer>
    </main>
  );
}
