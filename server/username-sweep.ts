// Cross-platform username sweep: checks whether the same username (and
// close spelling variations impersonators squat) exists on public
// platforms. Real HTTP checks, no API keys. A platform that blocks or
// rate-limits the check is reported as "unknown", never guessed.

import { checkXExists } from "./profile-lookup";

export interface SweepHit {
  platform: string;
  username: string;
  url: string;
  status: "found" | "not_found" | "unknown";
}

interface PlatformCheck {
  platform: string;
  url: (u: string) => string;
  // Many sites return 200 for missing users (soft 404). Only platforms
  // with a reliable signal get a found/not_found verdict; the rest are
  // honestly reported "unknown" with a link to check by hand.
  verify?: "title" | "telegram";
}

const PLATFORMS: PlatformCheck[] = [
  { platform: "Instagram", url: (u) => `https://www.instagram.com/${u}/`, verify: "title" },
  { platform: "TikTok", url: (u) => `https://www.tiktok.com/@${u}` },
  { platform: "X (Twitter)", url: (u) => `https://x.com/${u}` },
  { platform: "Threads", url: (u) => `https://www.threads.net/@${u}` },
  { platform: "Facebook", url: (u) => `https://www.facebook.com/${u}` },
  { platform: "YouTube", url: (u) => `https://www.youtube.com/@${u}` },
  { platform: "Reddit", url: (u) => `https://www.reddit.com/user/${u}` },
  { platform: "Telegram", url: (u) => `https://t.me/${u}`, verify: "telegram" },
  { platform: "Snapchat", url: (u) => `https://www.snapchat.com/add/${u}` },
  { platform: "Pinterest", url: (u) => `https://www.pinterest.com/${u}/`, verify: "title" },
  { platform: "Twitch", url: (u) => `https://www.twitch.tv/${u}` },
  { platform: "GitHub", url: (u) => `https://github.com/${u}` },
];

export function usernameVariations(username: string): string[] {
  const base = username.replace(/^@/, "").trim().toLowerCase();
  const variants = new Set<string>([base]);
  if (base.includes("_")) variants.add(base.replace(/_/g, "."));
  if (base.includes(".")) variants.add(base.replace(/\./g, "_"));
  variants.add(base.replace(/[._]/g, ""));
  variants.add(`${base}1`);
  variants.add(`${base}_`);
  return [...variants].filter((v) => /^[a-z0-9._]{2,30}$/.test(v)).slice(0, 5);
}

async function checkOne(check: PlatformCheck, username: string): Promise<SweepHit> {
  const url = check.url(username);
  // X blocks scraping, but we have the official API: real verdict.
  if (check.platform === "X (Twitter)") {
    const exists = await checkXExists(username);
    if (exists === true) return { platform: check.platform, username, url, status: "found" };
    if (exists === false) return { platform: check.platform, username, url, status: "not_found" };
    return { platform: check.platform, username, url, status: "unknown" };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        accept: "text/html",
      },
    });
    clearTimeout(timer);
    if (res.status === 404 || res.status === 410) {
      return { platform: check.platform, username, url, status: "not_found" };
    }
    if (res.status === 200) {
      if (check.verify === "telegram") {
        const body = await res.text();
        const found = body.includes("tgme_page_title") && body.toLowerCase().includes(username);
        return { platform: check.platform, username, url, status: found ? "found" : "not_found" };
      }
      if (check.verify === "title") {
        const body = await res.text();
        const title = body.match(/<title[^>]*>(.*?)<\/title>/s)?.[1] || "";
        const found = title.toLowerCase().includes(username.toLowerCase());
        return { platform: check.platform, username, url, status: found ? "found" : "not_found" };
      }
      if (check.platform === "YouTube" || check.platform === "GitHub") {
        return { platform: check.platform, username, url, status: "found" };
      }
      // Soft-404 platform: cannot verify server-side. Honest unknown.
      return { platform: check.platform, username, url, status: "unknown" };
    }
    // 401/403/429 etc: platform blocked the check. Say so honestly.
    return { platform: check.platform, username, url, status: "unknown" };
  } catch {
    return { platform: check.platform, username, url, status: "unknown" };
  }
}

// Summary wording must never claim "not found" for platforms that
// blocked the check — unknown is unknown, not absent.
export function summarizeSweep(base: string, results: SweepHit[]): string {
  const found = results.filter((r) => r.status === "found");
  const exactFound = found.filter((r) => r.username === base);
  const variantFound = found.filter((r) => r.username !== base);
  const exactUnknown = results.filter((r) => r.username === base && r.status === "unknown");
  const exactNotFound = results.filter((r) => r.username === base && r.status === "not_found");
  let summary: string;
  if (exactFound.length === 0 && exactUnknown.length > 0) {
    summary = `Username "${base}" was not confirmed on any platform, but ${exactUnknown.length} platform(s) blocked the check (${exactUnknown.map((r) => r.platform).join(", ")}) — unknown is not "not found", so this proves nothing either way. Check those by hand.`;
  } else if (exactFound.length === 0) {
    summary = `Username "${base}" was not found on any checked platform (${exactNotFound.length} checked and absent). A name that only exists on the platform they gave you is a red flag.`;
  } else if (exactFound.length <= 2) {
    summary = `Username "${base}" found on ${exactFound.length} platform(s): ${exactFound.map((r) => r.platform).join(", ")}. Thin presence — check the photos match.`;
  } else {
    summary = `Username "${base}" found on ${exactFound.length} platforms: ${exactFound.map((r) => r.platform).join(", ")}. Consistent presence — still verify the same face is on each.`;
  }
  if (exactFound.length > 0 && exactUnknown.length > 0) {
    summary += ` ${exactUnknown.length} platform(s) blocked the check and are unknown, not "not found".`;
  }
  if (variantFound.length > 0) {
    summary += ` Close variations also exist (${variantFound.map((r) => `${r.username} on ${r.platform}`).join(", ")}) — possible impersonator squats, compare faces.`;
  }
  return summary;
}

export async function sweepUsername(
  username: string,
  options?: { exactOnly?: boolean },
): Promise<{
  username: string;
  variations: string[];
  results: SweepHit[];
  foundCount: number;
  summary: string;
}> {
  const variations = usernameVariations(username);
  const base = variations[0];
  // Exact username on every platform, plus variations on the big four
  // where impersonators most often squat close spellings. The scan flow
  // uses exactOnly to stay fast; the sweep card checks variations too.
  const jobs: Promise<SweepHit>[] = PLATFORMS.map((p) => checkOne(p, base));
  if (!options?.exactOnly) {
    const bigFour = PLATFORMS.slice(0, 4);
    for (const variant of variations.slice(1)) {
      for (const p of bigFour) jobs.push(checkOne(p, variant));
    }
  }
  const results = await Promise.all(jobs);
  const found = results.filter((r) => r.status === "found");
  return {
    username: base,
    variations,
    results,
    foundCount: found.length,
    summary: summarizeSweep(base, results),
  };
}
