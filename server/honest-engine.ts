// Catfish-Finder honest engine (integrated Dec 24, 2026).
// Rule: every number shown is either (a) pulled from a real platform
// API, (b) entered by the user from the profile and labeled
// "you entered", (c) computed from a real check, or (d) not shown.
// Unknowns are "not_checked" — never "verified". No seeded random, ever.
// This replaces the old generateMockAnalysis, which invented account
// age / followers / posts / image matches from a hash of the URL.

import type { DataPoint, Platform, RiskLevel, ScoreDeduction } from "@shared/schema";

export const LIMITED_DATA_PLATFORMS = ["signal", "zangi", "whatsapp", "telegram"];

export interface EnteredStats {
  followers?: number;
  following?: number;
  posts?: number;
  joinedDate?: string;
}

export interface SweepResultLike {
  platform: string;
  username: string;
  status: "found" | "not_found" | "unknown";
}

export interface AnalyzeInput {
  profileUrlOrUsername: string;
  platform?: string;
  displayName?: string;
  bio?: string;
  // Platform-verified badge (from X API). Verified accounts are not
  // penalized for carrying a public figure's name — they are the
  // public figure. Undefined = unknown, treated as unverified.
  verified?: boolean;
  entered?: EnteredStats;
  // Source label for the stats/bio: "you entered" by default, or
  // "X API — real profile data" when pulled live from X.
  statsSource?: string;
  bioSource?: string;
  sweepResults?: SweepResultLike[];
  now?: Date | string;
}

export interface AnalysisResult {
  username: string | null;
  platform: string;
  verificationScore: number;
  scoreBreakdown: ScoreDeduction[];
  riskLevel: RiskLevel;
  confidence: "low" | "medium" | "high";
  scoreCap: number;
  insufficientData: boolean;
  checkedCount: number;
  totalChecks: number;
  dataPoints: DataPoint[];
  accountMetrics: {
    source: string;
    accountAge: string | null;
    accountAgeMonths: number | null;
    joinedDate: string | null;
    followerCount: number | null;
    followingCount: number | null;
    postCount: number | null;
    engagementRate: number | null;
  };
  imageAnalysis: null;
  redFlags: string[];
  greenFlags: string[];
}

const PLATFORM_HOSTS: [string, string][] = [
  ["instagram.com", "instagram"], ["tiktok.com", "tiktok"],
  ["x.com", "twitter"], ["twitter.com", "twitter"],
  ["facebook.com", "facebook"], ["threads.net", "threads"],
  ["snapchat.com", "snapchat"], ["youtube.com", "youtube"],
  ["reddit.com", "reddit"], ["t.me", "telegram"],
  ["linkedin.com", "linkedin"],
];

export function detectPlatform(input: string): string | null {
  const v = String(input || "").toLowerCase();
  for (const [host, platform] of PLATFORM_HOSTS) if (v.includes(host)) return platform;
  if (v.includes("signal")) return "signal";
  if (v.includes("zangi")) return "zangi";
  if (v.includes("whatsapp")) return "whatsapp";
  return null;
}

export function extractUsername(input: string): string | null {
  const raw = String(input || "").trim();
  if (!raw) return null;
  if (!raw.includes("://") && !raw.includes("/")) {
    return raw.replace(/^@/, "") || null;
  }
  try {
    const u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    const parts = u.pathname.split("/").filter(Boolean);
    const first = (parts[0] === "user" || parts[0] === "add" || parts[0] === "@") ? parts[1] : parts[0];
    return first ? first.replace(/^@/, "") : null;
  } catch {
    return raw.replace(/^@/, "") || null;
  }
}

const BIO_FLAGS = [
  { key: "parody", points: -40, label: "Bio says parody / fan / not affiliated",
    re: /\b(parody|fan account|fan page|not affiliated|unofficial|not the real|impersonation account)\b/i,
    detail: "The profile itself says it is not the real person. Treat anything it asks for as coming from a stranger." },
  { key: "vip", points: -20, label: "VIP / paid private access pitch",
    re: /\b(vip|private chat|private access|membership|fan ?pass|exclusive access|meet ?and ?greet fee)\b/i,
    detail: "Real public figures do not sell private access through random accounts. This is the classic impersonator money pitch." },
  { key: "money", points: -25, label: "Gift card / crypto / investment ask",
    re: /\b(gift ?cards?|crypto|bitcoin|btc|usdt|investment|invest|trading|forex|send money|wire transfer|cash ?app|zelle)\b/i,
    detail: "Money asks in a bio are a scam marker, full stop." },
  { key: "move-apps", points: -20, label: "Pushes you to another app",
    re: /\b(whatsapp|telegram|signal|zangi|text me|message me on|dm me on|move to)\b/i,
    detail: "Impersonators move you off the platform where the account can be reported and checked." },
  { key: "manager", points: -15, label: "Manager / agent gatekeeper",
    re: /\b(manager|management|agent|booking|publicist|assistant)\b/i,
    detail: "A 'manager' controlling access is a common impersonator setup. Verify through official channels only." },
];

// Small public-figure name list for impersonation warnings. A match is
// a warning to verify through official channels, never proof either way.
const CELEBRITY_TOKENS = [
  "aniston", "jolie", "kardashian", "beyonce", "bieber", "grande",
  "rihanna", "eminem", "oprah", "gadot", "johansson", "hemsworth",
  "downey", "dicaprio", "bullock", "barrymore", "hewitt", "reeves",
  "cruise", "pitt", "musk", "gaga", "selena", "gomez", "swift",
  "drake", "lopez", "alba", "zendaya", "chalamet", "sweeney",
];
function celebrityTokenIn(text: string): string | null {
  const alpha = String(text || "").toLowerCase().replace(/[^a-z]/g, "");
  return CELEBRITY_TOKENS.find((t) => alpha.includes(t)) || null;
}

function monthsBetween(joined: string, now: Date): number | null {
  let y: number, m: number;
  const iso = String(joined).match(/^(\d{4})-(\d{1,2})/);
  if (iso) { y = +iso[1]; m = +iso[2]; }
  else {
    const months = ["january","february","march","april","may","june","july","august","september","october","november","december"];
    const mm = String(joined).toLowerCase().match(new RegExp(`(${months.join("|")})\\s+(\\d{4})`));
    if (!mm) return null;
    m = months.indexOf(mm[1]) + 1; y = +mm[2];
  }
  const total = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  return total < 0 ? null : total;
}

const check = (
  name: string,
  status: DataPoint["status"],
  points: number,
  description: string,
  source: string,
): DataPoint => ({ name, status, points, description, source });

export function analyzeProfile(input: AnalyzeInput = { profileUrlOrUsername: "" }): AnalysisResult {
  const now = input.now ? new Date(input.now) : new Date();
  const username = extractUsername(input.profileUrlOrUsername);
  const platform = input.platform || detectPlatform(input.profileUrlOrUsername) || "other";
  const entered = input.entered || {};
  const statsSource = input.statsSource || "you entered";
  const bioSource = input.bioSource || "bio you pasted";
  const fromApi = statsSource !== "you entered";
  const statsVerb = fromApi ? "X shows" : "You entered";
  const checks: DataPoint[] = [];

  // 1. Username / platform parse (real)
  if (username) {
    checks.push(check("Username & platform", "verified", 0,
      `@${username} on ${platform === "twitter" ? "X (Twitter)" : platform}, parsed from what you pasted.`, "real check"));
  } else {
    checks.push(check("Username & platform", "warning", -10,
      "Could not read a username from what you pasted.", "real check"));
  }

  // 2. Bio red-flag phrases (real, on bio text we actually have)
  const bio = typeof input.bio === "string" ? input.bio.trim() : "";
  if (bio) {
    let hits = 0;
    for (const flag of BIO_FLAGS) {
      if (flag.re.test(bio)) {
        hits++;
        checks.push(check(flag.label, "warning", flag.points, flag.detail, bioSource));
      }
    }
    const bioCeleb = celebrityTokenIn(bio);
    if (bioCeleb && /\b(i am|i'm|im|this is|official account of|real)\b/i.test(bio)) {
      hits++;
      if (input.verified) {
        checks.push(check("Bio claims to be a public figure", "verified", 0,
          `The bio claims to be a public figure ("${bioCeleb}") and the platform shows this account as verified, so no points off for the claim.`, bioSource));
      } else {
        checks.push(check("Bio claims to be a public figure", "warning", -25,
          `The bio claims to be a public figure ("${bioCeleb}"). Real celebrities are verified through official channels — a random account saying "I am" them is the impersonator pattern.`, bioSource));
      }
    }
    if (hits === 0) {
      checks.push(check("Bio red-flag phrases", "verified", 0,
        `No parody/VIP/money/move-apps/manager phrases found in the bio (${bioSource}). That does not prove the bio is truthful.`, bioSource));
    }
  } else {
    checks.push(check("Bio red-flag phrases", "not_checked", 0,
      "No bio available, so this was not checked. Paste the bio text for this check.", "not checked"));
  }

  // 3. Username pattern (real) + display-name vs username
  if (username) {
    const digits = (username.match(/\d/g) || []).length;
    const trailingDigits = (username.match(/\d+$/) || [""])[0].length;
    if (trailingDigits >= 4) {
      checks.push(check("Username pattern", "warning", -10,
        `Username ends in a ${trailingDigits}-digit number string — name-plus-random-numbers is a classic impersonator handle pattern.`, "real check"));
    } else if (digits >= 4) {
      checks.push(check("Username pattern", "warning", -5,
        `Username contains ${digits} numbers — random-looking names are common on fake profiles.`, "real check"));
    } else {
      checks.push(check("Username pattern", "verified", 0,
        "Username does not look randomly generated.", "real check"));
    }
    const display = typeof input.displayName === "string" ? input.displayName.trim() : "";
    const celeb = celebrityTokenIn(username) || (display ? celebrityTokenIn(display) : null);
    if (celeb) {
      if (input.verified) {
        checks.push(check("Name matches a public figure", "verified", 0,
          `The ${celebrityTokenIn(username) ? "username" : "display name"} contains "${celeb}", a public figure's name, and the platform shows this account as verified — no points off for being the public figure.`, "real check"));
      } else {
        checks.push(check("Name matches a public figure", "warning", -15,
          `The ${celebrityTokenIn(username) ? "username" : "display name"} contains "${celeb}", a public figure's name. Impersonation check needed — compare against the person's official verified account before trusting anything here.`, "real check"));
      }
    }
    if (display) {
      const tokens = display.toLowerCase().replace(/[^a-z ]/g, "").split(/\s+/).filter((t) => t.length >= 3);
      const lowerUser = username.toLowerCase();
      const matched = tokens.filter((t) => lowerUser.includes(t));
      if (tokens.length >= 2 && matched.length === 0) {
        checks.push(check("Name vs username", "warning", -10,
          `Display name "${display}" (${statsSource}) shares no part with @${username}.`, statsSource));
      } else if (matched.length > 0) {
        checks.push(check("Name vs username", "verified", 0,
          `Username contains "${matched[0]}" from the display name (${statsSource}). Anyone can type a famous name, so this alone proves nothing.`, statsSource));
      }
    }
  }

  // 4. Profile figures math — API-pulled or user-entered, labeled.
  let ageMonths: number | null = null;
  if (entered.joinedDate) {
    ageMonths = monthsBetween(entered.joinedDate, now);
    if (ageMonths === null) {
      checks.push(check("Account age", "not_checked", 0,
        `Could not read the joined date (${statsSource}: "${entered.joinedDate}").`, statsSource));
    } else if (ageMonths < 6) {
      checks.push(check("Account age", "warning", -15,
        `${statsVerb} joined ${entered.joinedDate} — about ${ageMonths} month${ageMonths === 1 ? "" : "s"} old. Brand-new accounts claiming to be established people are a top impersonator tell.`, statsSource));
    } else if (ageMonths < 12) {
      checks.push(check("Account age", "warning", -10,
        `${statsVerb} joined ${entered.joinedDate} — about ${ageMonths} months old. Still a young account.`, statsSource));
    } else {
      checks.push(check("Account age", "verified", 0,
        `${statsVerb} joined ${entered.joinedDate} — about ${ageMonths} months old.`, statsSource));
    }
  } else {
    checks.push(check("Account age", "not_checked", 0,
      "Not checked — enter the joined date shown on the profile to check this. We do not guess it.", "not checked"));
  }

  const followers = Number.isFinite(entered.followers) ? (entered.followers as number) : null;
  const following = Number.isFinite(entered.following) ? (entered.following as number) : null;
  if (followers !== null && following !== null) {
    const ratio = followers / Math.max(following, 1);
    if (following > followers * 10 && following >= 100) {
      checks.push(check("Follower ratio", "warning", -25,
        `${statsVerb} ${followers.toLocaleString()} followers / ${following.toLocaleString()} following — following far more than follow back.`, statsSource));
    } else if (following > followers * 2 && following >= 1000) {
      checks.push(check("Follower ratio", "warning", -15,
        `${statsVerb} ${followers.toLocaleString()} followers / ${following.toLocaleString()} following — following more than twice as many as follow back. Established public figures do not follow thousands of strangers.`, statsSource));
    } else if (ratio > 100) {
      // No points off: a ratio over 100:1 is how a public figure's
      // account normally looks (Jesse, Jan 1 2027).
      checks.push(check("Follower ratio", "verified", 0,
        `${statsVerb} ${followers.toLocaleString()} followers / ${following.toLocaleString()} following — a ratio over 100:1, normal for a public figure posting to an audience. No points off.`, statsSource));
    } else {
      checks.push(check("Follower ratio", "verified", 0,
        `${statsVerb} ${followers.toLocaleString()} followers / ${following.toLocaleString()} following (about ${ratio.toFixed(1)}:1) — a normal-looking ratio.`, statsSource));
    }
  } else {
    checks.push(check("Follower ratio", "not_checked", 0,
      "Not checked — enter followers and following from the profile. We do not invent them.", "not checked"));
  }

  const posts = Number.isFinite(entered.posts) ? (entered.posts as number) : null;
  if (posts !== null) {
    const perMonth = ageMonths && ageMonths > 0 ? posts / ageMonths : null;
    if (posts < 10) {
      checks.push(check("Posting activity", "warning", -15,
        `${statsVerb} only ${posts} posts — very little history to judge.`, statsSource));
    } else if (perMonth !== null && perMonth > 100) {
      checks.push(check("Posting activity", "warning", -10,
        `${statsVerb} ${posts} posts in about ${ageMonths} months (${Math.round(perMonth)}/month) — spam-paced posting.`, statsSource));
    } else {
      checks.push(check("Posting activity", "verified", 0,
        `${statsVerb} ${posts} posts${perMonth !== null ? ` (about ${Math.round(perMonth)}/month)` : ""} — a plausible amount of history.`, statsSource));
    }
  } else {
    checks.push(check("Posting activity", "not_checked", 0,
      "Not checked — enter the post count from the profile.", "not checked"));
  }

  // 5. Limited-public-data platforms can never score 100
  if (LIMITED_DATA_PLATFORMS.includes(platform)) {
    checks.push(check("Limited public data", "warning", -15,
      `${platform} profiles show almost no public data, so this score is capped. Anyone claiming to be a celebrity on ${platform} should be treated as unverified.`, "real check"));
  }

  // 6. Cross-platform sweep (only if real sweep results are passed in)
  if (Array.isArray(input.sweepResults)) {
    const exact = input.sweepResults.filter((r) => r.username.toLowerCase() === (username || "").toLowerCase());
    const found = exact.filter((r) => r.status === "found");
    const unknown = exact.filter((r) => r.status === "unknown");
    if (found.length >= 3) {
      checks.push(check("Cross-platform username", "verified", 0,
        `@${username} found on ${found.length} platforms (${found.map((r) => r.platform).join(", ")}). Still compare the face on each — same name, different face is the impersonator tell.`, "real check"));
    } else if (found.length >= 1) {
      checks.push(check("Cross-platform username", "warning", -5,
        `@${username} found on only ${found.length} platform(s) (${found.map((r) => r.platform).join(", ")}). Thin presence.${unknown.length ? ` ${unknown.length} platform(s) blocked the check and are unknown, not "not found".` : ""}`, "real check"));
    } else if (unknown.length > 0) {
      checks.push(check("Cross-platform username", "not_checked", 0,
        `No platform confirmed @${username}, but ${unknown.length} blocked the lookup — unknown is not "not found", so no points taken.`, "not checked"));
    } else {
      checks.push(check("Cross-platform username", "warning", -10,
        `@${username} was not found on any checked platform. A name that exists only where they sent you is a red flag.`, "real check"));
    }
  } else {
    checks.push(check("Cross-platform username", "not_checked", 0,
      "Not run in this scan. Use the Cross-Platform Username Check to run it.", "not checked"));
  }

  // 7. Deep checks we cannot honestly run yet. Stubbed "not_checked" —
  //    never verified, never a made-up count. (After the holidays:
  //    reverse image via Cloud Vision/TinEye, photo analysis.)
  checks.push(check("Reverse image search", "not_checked", 0,
    "Not checked yet — deep photo checks are coming later. We will not invent a match count.", "not checked"));
  checks.push(check("Photo authenticity (stock / AI / face)", "not_checked", 0,
    "Not checked yet — no photo analysis is wired up. Compare the photo against the person's official account yourself.", "not checked"));
  checks.push(check("Engagement & follower quality", "not_checked", 0,
    "Not checked — platforms do not give us this data. Any app showing an exact engagement % for someone else's account is estimating.", "not checked"));
  checks.push(check("Recent activity & links", "not_checked", 0,
    "Not checked — we cannot see their recent posts or verify their links from here.", "not checked"));

  // Coverage cap: unknowns take no points, so without a cap an
  // unchecked profile scored 95/100 on username parsing alone (caught
  // live Dec 24, 2026: @AnistonJen8012). Cap scales with checks that
  // actually ran: 55 base (handle parsed) + 10 bio + 20 figures
  // (joined 7 / ratio 7 / posts 6) + 10 sweep determined. Photo
  // checks are not wired yet, so the ceiling is 95 until they are.
  const figuresCap =
    (ageMonths !== null ? 7 : 0) +
    (followers !== null && following !== null ? 7 : 0) +
    (posts !== null ? 6 : 0);
  const sweepCheck = checks.find((c) => c.name === "Cross-platform username");
  const scoreCap = 55 + (bio ? 10 : 0) + figuresCap +
    (sweepCheck && sweepCheck.status !== "not_checked" ? 10 : 0);
  const insufficientData = !bio || figuresCap < 20;

  // Score shows its work: headline === 100 + sum(breakdown), always.
  const breakdown: ScoreDeduction[] = checks
    .filter((c) => c.points !== 0)
    .map((c) => ({ label: c.name, points: c.points, detail: c.description }));
  let score = 100 + breakdown.reduce((s, b) => s + b.points, 0);
  if (score < 0) {
    breakdown.push({ label: "Score floor", points: -score, detail: "Score cannot go below 0." });
    score = 0;
  }
  if (score > scoreCap) {
    breakdown.push({ label: "Insufficient data cap", points: scoreCap - score,
      detail: `Only ${checks.filter((c) => c.status !== "not_checked").length} of ${checks.length} checks could run, so the score is capped at ${scoreCap}. Unchecked is not the same as clean — enter the profile figures and bio for a score that means something.` });
    score = scoreCap;
  }

  const checkedCount = checks.filter((c) => c.status !== "not_checked").length;
  const confidence = scoreCap <= 60 ? "low" : checkedCount >= 7 ? "high" : checkedCount >= 5 ? "medium" : "low";
  const parody = checks.some((c) => c.name.startsWith("Bio says parody"));
  // Jesse Dec 28: 65+ counts as good (green), 41-64 caution (yellow), 40 or lower high risk (red).
  const riskLevel: RiskLevel = parody || score <= 40 ? "high" : score < 65 ? "medium" : "low";

  return {
    username,
    platform: platform as Platform,
    verificationScore: score,
    scoreBreakdown: breakdown,
    riskLevel,
    confidence,
    scoreCap,
    insufficientData,
    checkedCount,
    totalChecks: checks.length,
    dataPoints: checks,
    accountMetrics: {
      source: statsSource,
      accountAge: ageMonths !== null ? `${ageMonths} months` : null,
      accountAgeMonths: ageMonths,
      joinedDate: entered.joinedDate || null,
      followerCount: followers,
      followingCount: following,
      postCount: posts,
      engagementRate: null, // never invented
    },
    imageAnalysis: null, // not checked until a real photo API is wired
    redFlags: checks.filter((c) => c.status === "warning").map((c) => c.name),
    greenFlags: checks.filter((c) => c.status === "verified").map((c) => c.name),
  };
}
