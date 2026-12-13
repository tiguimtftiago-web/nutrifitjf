export const dynamic = "force-dynamic";

const HANDLE = "nutrifit_jf";
const SOURCE = "Metricool";
const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "Vary": "Authorization",
};

type FollowerDay = { date: string; followers: number };
export type InstagramSnapshot = { handle: string; source: string; rows: FollowerDay[] };

function response(status: number, body: unknown) {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

function parseSnapshot(raw: string | undefined): InstagramSnapshot | null {
  if (!raw || raw.length > 30_000) return null;
  try {
    const data = JSON.parse(raw);
    if (data?.handle !== HANDLE || data?.source !== SOURCE ||
        !Array.isArray(data.rows) || !data.rows.length || data.rows.length > 120) return null;

    const rows: FollowerDay[] = [];
    const seen = new Set<string>();
    for (const row of data.rows) {
      const date = row?.date;
      const followers = row?.followers;
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          seen.has(date) || !Number.isSafeInteger(followers) || followers < 0) return null;
      const parsed = new Date(date + "T00:00:00Z");
      if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date) return null;
      seen.add(date);
      rows.push({ date, followers });
    }
    rows.sort((a, b) => a.date.localeCompare(b.date));
    return { handle: HANDLE, source: SOURCE, rows };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const authorization = request.headers.get("Authorization");
  if (!authorization || !/^Bearer [^\s]+$/.test(authorization)) {
    return response(401, { status: "unauthorized" });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey) return response(503, { status: "unavailable" });

  try {
    const admin = await fetch(supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/is_admin_user", {
      method: "POST",
      headers: { apikey: publishableKey, Authorization: authorization, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    if (admin.status === 401) return response(401, { status: "unauthorized" });
    if (admin.status === 403) return response(403, { status: "forbidden" });
    if (!admin.ok) return response(503, { status: "unavailable" });
    if (await admin.json() !== true) return response(403, { status: "forbidden" });
  } catch {
    return response(503, { status: "unavailable" });
  }

  const snapshot = parseSnapshot(process.env.NUTRIFIT_INSTAGRAM_SNAPSHOT);
  return snapshot
    ? response(200, { status: "ready", snapshot })
    : response(200, { status: "no_snapshot" });
}
