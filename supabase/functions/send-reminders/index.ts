import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { type Delivery, type PushSubscription, type Reminder, sendReminders } from "./reminders.ts";

const BATCH = 500;
const TIMEOUT_MS = 10_000;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function sameText(a: string, b: string): Promise<boolean> {
  const hash = async (text: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((difference, byte, i) => difference | (byte ^ y[i]), 0) === 0;
}

Deno.serve(async (req) => {
  // Only the scheduled job knows this secret.
  const secret = Deno.env.get("CRON_SECRET");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  // Push services need a contact address: "mailto:..." or "https://...".
  const subject = Deno.env.get("VAPID_SUBJECT");
  if (!secret || !publicKey || !privateKey || !subject) {
    return json({ error: "Reminders are not configured" }, 503);
  }
  if (!(await sameText(req.headers.get("x-cron-secret") ?? "", secret))) {
    return json({ error: "Unauthorized" }, 401);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  async function deliver(subscription: PushSubscription, payload: string): Promise<Delivery> {
    const request = webpush.generateRequestDetails(subscription, payload, {
      vapidDetails: { subject: subject!, publicKey: publicKey!, privateKey: privateKey! },
      // A late reminder is of no use.
      TTL: 600,
      urgency: "high",
    });
    const response = await fetch(request.endpoint, {
      method: "POST",
      headers: request.headers as Record<string, string>,
      body: request.body as unknown as BodyInit,
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.body?.cancel();
    if (response.ok) return "sent";
    if (response.status === 404 || response.status === 410) return "gone";
    console.error("Push service refused a reminder:", response.status);
    return "failed";
  }

  try {
    const counts = await sendReminders({
      claim: async () => {
        const { data, error } = await supabase.rpc("claim_due_reminders", { p_limit: BATCH });
        if (error) throw error;
        return data as Reminder[];
      },
      deliver,
      forget: async ({ user_id, subscription }) => {
        const endpoint = (subscription as { endpoint?: unknown } | null)?.endpoint;
        if (typeof endpoint !== "string") return;
        // Only this subscription: the person may have added a new phone meanwhile.
        await supabase
          .from("notification_prefs")
          .update({ push_subscription: null })
          .eq("user_id", user_id)
          .eq("push_subscription->>endpoint", endpoint);
      },
      release: async ({ user_id, key }) => {
        await supabase.from("sent_reminders").delete().eq("user_id", user_id).eq("key", key);
      },
    });
    return json(counts);
  } catch (error) {
    console.error("Sending reminders failed:", error);
    return json({ error: "Sending reminders failed" }, 500);
  }
});
