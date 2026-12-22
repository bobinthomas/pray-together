import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!accessToken) {
      return json({ error: "Missing authorization" }, 401);
    }

    const { roomName } = await req.json();
    if (typeof roomName !== "string" || !roomName) {
      return json({ error: "Missing roomName" }, 400);
    }

    // Check the caller's session and group membership with the caller's token,
    // so row level security applies.
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: `Bearer ${accessToken}` } } },
    );
    const { data: userData, error: userError } = await userClient.auth.getUser(accessToken);
    if (userError || !userData.user) {
      return json({ error: "Invalid session" }, 401);
    }
    const user = userData.user;

    const match = /^session-([0-9a-f-]{36})$/i.exec(roomName);
    if (!match) {
      return json({ error: "Invalid room" }, 400);
    }
    const sessionId = match[1];

    const { data: session } = await userClient
      .from("sessions")
      .select("group_id")
      .eq("id", sessionId)
      .maybeSingle();
    if (!session) {
      return json({ error: "Session not found" }, 403);
    }

    const { data: membership } = await userClient
      .from("group_members")
      .select("id")
      .eq("group_id", session.group_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!membership) {
      return json({ error: "Not a group member" }, 403);
    }

    const { data: profile } = await userClient
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle();

    const apiKey = Deno.env.get("LIVEKIT_API_KEY");
    const apiSecret = Deno.env.get("LIVEKIT_API_SECRET");
    if (!apiKey || !apiSecret) {
      return json({ error: "LiveKit not configured" }, 503);
    }

    const token = new AccessToken(apiKey, apiSecret, {
      identity: user.id,
      name: profile?.display_name ?? undefined,
      ttl: "2h",
    });
    token.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });

    return json({ token: await token.toJwt() });
  } catch (error) {
    return json({ error: String(error) }, 500);
  }
});
