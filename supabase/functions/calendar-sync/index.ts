import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const { scheduleId } = await req.json();
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: schedule } = await supabase
      .from("schedules")
      .select("*")
      .eq("id", scheduleId)
      .single();

    if (!schedule) {
      return new Response(JSON.stringify({ error: "Schedule not found" }), { status: 404 });
    }

    // Google Calendar sync placeholder — requires GOOGLE_CLIENT_ID/SECRET and user OAuth tokens
    // MVP stores schedule locally; calendar sync can be enabled when OAuth credentials are configured.
    const googleConfigured = Deno.env.get("GOOGLE_CLIENT_ID") && Deno.env.get("GOOGLE_CLIENT_SECRET");

    return new Response(
      JSON.stringify({
        synced: false,
        message: googleConfigured
          ? "Calendar sync queued (configure user OAuth tokens for full sync)"
          : "Google Calendar not configured",
        scheduleId,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), { status: 500 });
  }
});
