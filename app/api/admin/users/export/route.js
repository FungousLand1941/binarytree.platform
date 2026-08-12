import { getInsightsAccess, loadUserInsights } from "@/lib/user-insights";

export const dynamic = "force-dynamic";

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const access = await getInsightsAccess();
  if (!access.ok) return Response.json({ error: access.status === 403 ? "Forbidden" : "Unauthorized" }, { status: access.status || 500 });
  const { users } = await loadUserInsights(access.admin);
  const columns = ["Name", "Email", "Role", "Hub", "Country", "Created at", "Last sign-in", "Email confirmed", "Lesson completions"];
  const rows = users.map((user) => [user.name, user.email, user.role, user.hub, user.country, user.createdAt, user.lastSignInAt, user.emailConfirmedAt, user.lessonCompletions]);
  const csv = [columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="binary-tree-users-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "private, no-store" } });
}
