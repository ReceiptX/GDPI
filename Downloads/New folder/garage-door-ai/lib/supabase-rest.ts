const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

type QueryValue = string | number | boolean | undefined;

export function hasSupabaseRestConfig() {
  return Boolean(SUPABASE_URL) && Boolean(SUPABASE_SERVICE_ROLE_KEY);
}

function getSupabaseHeaders(extraHeaders?: HeadersInit) {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    ...extraHeaders,
  };
}

function buildUrl(path: string, query?: Record<string, QueryValue>) {
  const url = new URL(path.replace(/^\//, ""), `${SUPABASE_URL}/`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined) {
        return;
      }
      url.searchParams.set(key, String(value));
    });
  }
  return url.toString();
}

async function parseSupabaseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      errorBody || `Supabase request failed with status ${response.status}`,
    );
  }

  if (response.status === 204) {
    return null as T;
  }

  const text = await response.text();
  if (!text.trim()) {
    return null as T;
  }

  return JSON.parse(text) as T;
}

export async function selectSupabaseRows<T>(
  table: string,
  query: Record<string, QueryValue>,
) {
  const response = await fetch(buildUrl(`/rest/v1/${table}`, query), {
    headers: getSupabaseHeaders(),
    cache: "no-store",
  });
  return parseSupabaseResponse<T[]>(response);
}

export async function upsertSupabaseRow<T>(
  table: string,
  row: Record<string, unknown>,
  onConflict = "id",
) {
  const response = await fetch(
    buildUrl(`/rest/v1/${table}`, { on_conflict: onConflict }),
    {
      method: "POST",
      headers: getSupabaseHeaders({
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=representation",
      }),
      body: JSON.stringify(row),
      cache: "no-store",
    },
  );
  const rows = await parseSupabaseResponse<T[]>(response);
  return rows[0] || null;
}

export async function patchSupabaseRows<T>(
  table: string,
  query: Record<string, QueryValue>,
  patch: Record<string, unknown>,
) {
  const response = await fetch(buildUrl(`/rest/v1/${table}`, query), {
    method: "PATCH",
    headers: getSupabaseHeaders({
      "Content-Type": "application/json",
      Prefer: "return=representation",
    }),
    body: JSON.stringify(patch),
    cache: "no-store",
  });
  return parseSupabaseResponse<T[]>(response);
}
