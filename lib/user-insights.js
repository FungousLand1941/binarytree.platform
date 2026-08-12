import "server-only";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase-server";

const ADMIN_ROLES = new Set(["admin", "founder"]);

export async function getInsightsAccess() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || !key) return { ok: false, status: 503, configured: false };
  const caller = await createClient();
  const { data: { user } } = await caller.auth.getUser();
  if (!user) return { ok: false, status: 401 };
  const { data: profile } = await caller.from("profiles").select("role").eq("id", user.id).single();
  if (!ADMIN_ROLES.has(profile?.role)) return { ok: false, status: 403 };
  return { ok: true, caller: user, admin: createSupabaseAdmin(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) };
}

async function listAuthUsers(admin) {
  const users = [];
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...(data?.users || []));
    if ((data?.users || []).length < 1000) break;
  }
  return users;
}

async function listRows(admin, table, columns) {
  const rows = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await admin.from(table).select(columns).range(from, from + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  return rows;
}

export async function loadUserInsights(admin) {
  const [authUsers, profiles, progressRows] = await Promise.all([
    listAuthUsers(admin),
    listRows(admin, "profiles", "id,email,name,role,hub,country,created_at"),
    listRows(admin, "progress", "user_id,completed_at"),
  ]);
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const progressByUser = new Map();
  for (const row of progressRows) progressByUser.set(row.user_id, (progressByUser.get(row.user_id) || 0) + 1);
  const users = authUsers.map((authUser) => {
    const profile = profileById.get(authUser.id) || {};
    return {
      id: authUser.id,
      email: profile.email || authUser.email || "",
      name: profile.name || authUser.user_metadata?.name || "Learner",
      role: profile.role || "student",
      hub: profile.hub || "",
      country: profile.country || "",
      createdAt: profile.created_at || authUser.created_at,
      lastSignInAt: authUser.last_sign_in_at || null,
      emailConfirmedAt: authUser.email_confirmed_at || null,
      lessonCompletions: progressByUser.get(authUser.id) || 0,
    };
  }).sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0));
  const now = Date.now();
  const activeWithin = (days) => users.filter((user) => user.lastSignInAt && now - Date.parse(user.lastSignInAt) <= days * 86400000).length;
  const countBy = (key) => Object.entries(users.reduce((counts, user) => {
    const value = user[key] || "Not provided";
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {})).sort((a, b) => b[1] - a[1]);
  return {
    users,
    totals: { users: users.length, active7: activeWithin(7), active30: activeWithin(30), completions: progressRows.length },
    roles: countBy("role"), countries: countBy("country"), hubs: countBy("hub"),
  };
}
