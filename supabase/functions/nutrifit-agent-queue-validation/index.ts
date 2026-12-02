import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const issuer = "https://token.actions.githubusercontent.com";
const audience = "nutrifit-queue-validation";
const repo = "tiguimtftiago-web/nutrifitjf";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks"));
const workflow = repo + "/.github/workflows/validate-agent-queue.yml@refs/heads/main";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const token = req.headers.get("Authorization")?.match(/^Bearer ([^ ]+)$/i)?.[1];
  if (!token) return new Response(null, { status: 401 });
  let run: string;
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer, audience, algorithms: ["RS256"], requiredClaims: ["exp", "iat"], maxTokenAge: "5m",
    });
    if (payload.repository_id !== "1350967758" || payload.repository_owner_id !== "318075975" ||
        payload.workflow_ref !== workflow || payload.ref !== "refs/heads/main" ||
        payload.job_workflow_ref !== undefined && payload.job_workflow_ref !== workflow ||
        !["push", "workflow_dispatch"].includes(String(payload.event_name)) ||
        typeof payload.run_id !== "string" || !/^\d{1,24}$/.test(payload.run_id)) {
      return new Response(null, { status: 403 });
    }
    run = payload.run_id;
  } catch {
    return new Response(null, { status: 401 });
  }
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  if (!key || !url) return new Response(null, { status: 503 });
  const result = await fetch(url + "/rest/v1/rpc/validate_agent_queue_channel", {
    method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ p_run: run }),
  });
  if (!result.ok) {
    console.error("queue validation failed", { run, status: result.status });
    return new Response(null, { status: 409 });
  }
  return Response.json({ task_id: await result.json() });
});
