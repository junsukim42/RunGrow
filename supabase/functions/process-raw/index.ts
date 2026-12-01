import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Missing Authorization header" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey =
      Deno.env.get("SUPABASE_ANON_KEY") ??
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
      "";

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const token = authHeader.slice("Bearer ".length).trim();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Invalid or expired token" }, 401);
    }

    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    // Support both direct client invocation { runId, path } and Storage record payload
    let runId: string | undefined = typeof payload.runId === "string" ? payload.runId : undefined;
    let objectPath: string | undefined = typeof payload.path === "string" ? payload.path : undefined;

    if (!objectPath && payload.record && typeof payload.record.name === "string") {
      objectPath = payload.record.name;
    }

    if (!runId && objectPath) {
      const match = objectPath.match(/^[^/]+\/([0-9a-f-]+)\.json(?:\.gz)?$/i);
      if (match) runId = match[1];
    }

    if (!runId || !UUID_RE.test(runId)) {
      return jsonResponse({ error: "Valid runId (UUID) is required" }, 400);
    }

    const expectedGz = `${user.id}/${runId}.json.gz`;
    const expectedJson = `${user.id}/${runId}.json`;
    const targetPath = objectPath ?? expectedGz;

    if (targetPath !== expectedGz && targetPath !== expectedJson) {
      return jsonResponse({ error: "Forbidden path for current user" }, 403);
    }

    const fileName = targetPath.slice(user.id.length + 1);
    const { data: listed, error: listError } = await supabase.storage
      .from("raw-points")
      .list(user.id, { search: fileName, limit: 10 });

    if (listError) {
      return jsonResponse({ error: `Storage check failed: ${listError.message}` }, 500);
    }

    const found = listed?.some((item) => item.name === fileName);
    if (!found) {
      return jsonResponse({ error: "Uploaded raw points object not found" }, 404);
    }

    const { data: updated, error: updateError } = await supabase
      .from("runs")
      .update({ raw_points_path: targetPath })
      .eq("id", runId)
      .eq("user_id", user.id)
      .select("id, raw_points_path")
      .maybeSingle();

    if (updateError) {
      return jsonResponse({ error: `Run update failed: ${updateError.message}` }, 500);
    }

    if (!updated) {
      return jsonResponse({ error: "Run not found for current user" }, 404);
    }

    return jsonResponse({
      ok: true,
      runId: updated.id,
      rawPointsPath: updated.raw_points_path,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return jsonResponse({ error: message }, 500);
  }
});
