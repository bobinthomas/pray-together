import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sendPush(subscription: Record<string, unknown>, payload: Record<string, unknown>) {
  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!vapidPublic || !vapidPrivate) return false;

  // Web Push via fetch to push service — simplified for MVP
  // Production: use web-push library or dedicated push service
  console.log("Push notification:", JSON.stringify({ subscription, payload }));
  return true;
}

Deno.serve(async (_req) => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const now = new Date();
  const in30 = new Date(now.getTime() + 30 * 60 * 1000);
  const in10 = new Date(now.getTime() + 10 * 60 * 1000);

  const { data: sessions30 } = await supabase
    .from("sessions")
    .select("*, groups(name)")
    .eq("status", "scheduled")
    .gte("starts_at", in30.toISOString())
    .lte("starts_at", new Date(in30.getTime() + 60 * 1000).toISOString());

  const { data: sessions10 } = await supabase
    .from("sessions")
    .select("*, groups(name)")
    .eq("status", "scheduled")
    .gte("starts_at", in10.toISOString())
    .lte("starts_at", new Date(in10.getTime() + 60 * 1000).toISOString());

  const { data: prefs } = await supabase
    .from("notification_prefs")
    .select("*")
    .not("push_subscription", "is", null);

  let sent = 0;

  for (const pref of prefs ?? []) {
    if (!pref.push_subscription) continue;

    const sessions = [
      ...(pref.reminder_30 ? sessions30 ?? [] : []),
      ...(pref.reminder_10 ? sessions10 ?? [] : []),
    ];

    for (const session of sessions) {
      const { data: membership } = await supabase
        .from("group_members")
        .select("id")
        .eq("group_id", session.group_id)
        .eq("user_id", pref.user_id)
        .maybeSingle();

      if (!membership) continue;

      await sendPush(pref.push_subscription as Record<string, unknown>, {
        title: "Prayer session starting soon",
        body: `${session.title} begins shortly`,
        url: `/sessions/${session.id}`,
      });
      sent++;
    }

    if (pref.daily_prompt) {
      const [hour, minute] = String(pref.daily_prompt_time).split(":").map(Number);
      if (now.getHours() === hour && now.getMinutes() === minute) {
        await sendPush(pref.push_subscription as Record<string, unknown>, {
          title: "Time for the Rosary",
          body: "Take a moment to pray the Rosary with your community today.",
          url: "/pray",
        });
        sent++;
      }
    }
  }

  return new Response(JSON.stringify({ sent }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
