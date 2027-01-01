// Real profile lookup — pull the figures exactly as the platform shows
// them, instead of inventing them (the old app's cardinal sin).
//
// X (Twitter): official X API v2 user lookup by username.
//   GET https://api.x.com/2/users/by/username/:username
//       ?user.fields=created_at,description,name,public_metrics,verified
//   Auth: app-only Bearer token from env X_BEARER_TOKEN.
//   Cost (researched Dec 24, 2026): pay-per-use, ~$0.010 per user read
//   (~1 cent per X scan) — well inside the 14–50c/scan budget Replit
//   quoted Jesse, and inside the $2.99 plan price. Recheck the X
//   developer console before buying credits; prices can change.
//
// If X_BEARER_TOKEN is not set, or the lookup fails for any reason,
// this returns null and the scan falls back to figures the user entered
// from the profile, labeled "you entered". It NEVER fabricates, and it
// never scrapes X web pages (against X's terms and brittle besides).
//
// Other platforms: no general public profile API for arbitrary accounts
// (Instagram Business Discovery only reads professional accounts and
// needs App Review; TikTok/Facebook/Snapchat similar). Those stay on
// entered figures + the username sweep, honestly labeled, until/unless
// Jesse approves a specific API signup. Deep photo checks (reverse
// image etc.) are a later step, after the holidays.

export interface LookedUpProfile {
  source: string; // e.g. "X API — real profile data"
  displayName?: string;
  bio?: string;
  followers?: number;
  following?: number;
  posts?: number;
  joinedDate?: string; // "YYYY-MM"
  verified?: boolean; // platform verified badge, as X reports it
}

export async function lookupXProfile(username: string): Promise<LookedUpProfile | null> {
  const rawToken = process.env.X_BEARER_TOKEN;
  const token = rawToken?.replace(/\s+/g, "").replace(/^Bearer/i, "").replace(/^"|"$/g, "");
  if (!token || !username) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const url =
      `https://api.x.com/2/users/by/username/${encodeURIComponent(username)}` +
      `?user.fields=created_at,description,name,public_metrics,verified`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}` },
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn(`X profile lookup failed: HTTP ${res.status} for @${username}`);
      return null; // 404 = no such user; 401/403/429 = key/limit problem. Either way: no invented data.
    }
    const body: any = await res.json().catch(() => null);
    const d = body?.data;
    if (!d) return null;
    const metrics = d.public_metrics || {};
    return {
      source: "X API — real profile data",
      displayName: typeof d.name === "string" ? d.name : undefined,
      bio: typeof d.description === "string" ? d.description : undefined,
      followers: Number.isFinite(metrics.followers_count) ? metrics.followers_count : undefined,
      following: Number.isFinite(metrics.following_count) ? metrics.following_count : undefined,
      posts: Number.isFinite(metrics.tweet_count) ? metrics.tweet_count : undefined,
      joinedDate: typeof d.created_at === "string" ? d.created_at.slice(0, 7) : undefined,
      verified: typeof d.verified === "boolean" ? d.verified : undefined,
    };
  } catch {
    return null;
  }
}

// Single entry point used by the scan flow. Returns null when no real
// lookup is available for that platform yet — caller falls back to
// user-entered figures, labeled as such.
export async function lookupProfile(
  platform: string,
  username: string | null,
): Promise<LookedUpProfile | null> {
  if (!username) return null;
  if (platform === "twitter") return lookupXProfile(username);
  return null;
}

// Safe diagnostic: reports whether a token is configured and what HTTP
// status X returns, never the token itself.
export async function diagnoseXLookup(username: string): Promise<{ tokenConfigured: boolean; httpStatus: number | null; ok: boolean; error?: string }> {
  const rawToken = process.env.X_BEARER_TOKEN;
  const token = rawToken?.replace(/\s+/g, "").replace(/^Bearer/i, "").replace(/^"|"$/g, "");
  if (!token) return { tokenConfigured: false, httpStatus: null, ok: false };
  try {
    const res = await fetch(
      `https://api.x.com/2/users/by/username/${encodeURIComponent(username)}?user.fields=public_metrics`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    return { tokenConfigured: true, httpStatus: res.status, ok: res.ok };
  } catch (err: any) {
    const cause = err?.cause?.code || err?.cause?.message || "";
    return { tokenConfigured: true, httpStatus: null, ok: false, error: `${err?.name || "Error"}: ${err?.message || "fetch failed"} ${cause}`.trim() };
  }
}

// Existence check for the username sweep: true = X API confirms the
// account, false = X API says no such user (404), null = cannot tell
// (no token, rate limit, network) — caller must report unknown.
export async function checkXExists(username: string): Promise<boolean | null> {
  const rawToken = process.env.X_BEARER_TOKEN;
  const token = rawToken?.replace(/\s+/g, "").replace(/^Bearer/i, "").replace(/^"|"$/g, "");
  if (!token || !username) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      `https://api.x.com/2/users/by/username/${encodeURIComponent(username)}`,
      { signal: controller.signal, headers: { Authorization: `Bearer ${token}` } },
    );
    clearTimeout(timer);
    if (res.status === 404) return false;
    if (!res.ok) return null;
    const body: any = await res.json().catch(() => null);
    if (body?.data?.id) return true;
    // X returns HTTP 200 with an errors array ("Could not find user")
    // for missing usernames instead of a 404.
    if (Array.isArray(body?.errors) && body.errors.length > 0) return false;
    return null;
  } catch {
    return null;
  }
}
