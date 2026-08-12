import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function StudioRoute() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?from=/studio");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (["admin", "founder"].includes(profile?.role)) redirect("/studio/analytics");
  redirect("/educators");
}
