// Honest-engine tests (Dec 24, 2026 rebuild).
// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeProfile } from "./honest-engine";
import { lookupProfile, lookupXProfile } from "./profile-lookup";
import { summarizeSweep } from "./username-sweep";

const NOW = "2026-12-24T12:00:00Z";

test("@JenniferJobt with entered real stats: parody flagged, real figures, score sums", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "https://x.com/JenniferJobt",
    platform: "twitter",
    displayName: "Jennifer Joanna Aniston",
    bio: "Parody account. Actress | Producer. Animal lover. California girl.",
    entered: { followers: 1353, following: 100, posts: 99, joinedDate: "September 2026" },
    now: NOW,
  });
  assert.equal(r.username, "JenniferJobt");
  assert.equal(r.accountMetrics.followerCount, 1353); // not 20,237
  assert.equal(r.accountMetrics.followingCount, 100); // not 232
  assert.equal(r.accountMetrics.postCount, 99); // not 136
  assert.equal(r.accountMetrics.accountAgeMonths, 3); // not 24
  assert.equal(r.accountMetrics.source, "you entered");
  assert.equal(r.accountMetrics.engagementRate, null);
  assert.equal(r.imageAnalysis, null);
  assert.equal(r.riskLevel, "high");
  const parody = r.dataPoints.find((d) => d.name.startsWith("Bio says parody"));
  assert.ok(parody && parody.status === "warning" && parody.points === -40);
  const sum = 100 + r.scoreBreakdown.reduce((s, b) => s + b.points, 0);
  assert.equal(r.verificationScore, sum);
  // Photo checks honestly not checked, never verified
  for (const name of ["Reverse image search", "Photo authenticity (stock / AI / face)"]) {
    const dp = r.dataPoints.find((d) => d.name === name);
    assert.ok(dp && dp.status === "not_checked", name);
  }
});

test("no entered stats: figures are null / not_checked, nothing invented", () => {
  const r = analyzeProfile({ profileUrlOrUsername: "@someone", platform: "instagram", now: NOW });
  assert.equal(r.accountMetrics.followerCount, null);
  assert.equal(r.accountMetrics.accountAgeMonths, null);
  for (const name of ["Account age", "Follower ratio", "Posting activity", "Bio red-flag phrases"]) {
    const dp = r.dataPoints.find((d) => d.name === name);
    assert.ok(dp && dp.status === "not_checked", name);
  }
  const sum = 100 + r.scoreBreakdown.reduce((s, b) => s + b.points, 0);
  assert.equal(r.verificationScore, sum);
});

test("bio money/VIP/move-apps flags deduct and label source", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "@fakeceleb",
    platform: "twitter",
    bio: "VIP private chat available. Message me on WhatsApp. Gift cards accepted.",
    now: NOW,
  });
  const warnings = r.dataPoints.filter((d) => d.status === "warning");
  assert.ok(warnings.length >= 3);
  assert.ok(warnings.every((d) => d.source === "bio you pasted"));
  assert.ok(r.verificationScore < 60);
});

test("limited-data platform cannot score 100", () => {
  const r = analyzeProfile({ profileUrlOrUsername: "@celeb", platform: "signal", now: NOW });
  assert.ok(r.verificationScore <= 85);
});

test("API-sourced figures are labeled as real profile data", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "@JenniferJobt",
    platform: "twitter",
    bio: "Parody account",
    entered: { followers: 1353, following: 100, posts: 99, joinedDate: "2026-09" },
    statsSource: "X API — real profile data",
    bioSource: "X API — real profile data",
    now: NOW,
  });
  assert.equal(r.accountMetrics.source, "X API — real profile data");
  const age = r.dataPoints.find((d) => d.name === "Account age");
  assert.ok(age && age.description.startsWith("X shows joined"));
});

test("X lookup without token falls back (null), never fabricates", async () => {
  const saved = process.env.X_BEARER_TOKEN;
  delete process.env.X_BEARER_TOKEN;
  try {
    assert.equal(await lookupXProfile("JenniferJobt"), null);
    assert.equal(await lookupProfile("twitter", "JenniferJobt"), null);
    assert.equal(await lookupProfile("instagram", "someone"), null);
  } finally {
    if (saved !== undefined) process.env.X_BEARER_TOKEN = saved;
  }
});

test("sweep summary: unknown is not 'not found'", () => {
  const summary = summarizeSweep("someuser", [
    { platform: "Instagram", username: "someuser", url: "https://example.com", status: "unknown" },
    { platform: "TikTok", username: "someuser", url: "https://example.com", status: "unknown" },
    { platform: "GitHub", username: "someuser", url: "https://example.com", status: "not_found" },
  ]);
  assert.match(summary, /unknown is not "not found"/);
  assert.doesNotMatch(summary, /was not found on any checked platform/);
});

test("sweep summary: all absent can say not found", () => {
  const summary = summarizeSweep("someuser", [
    { platform: "GitHub", username: "someuser", url: "https://example.com", status: "not_found" },
  ]);
  assert.match(summary, /was not found on any checked platform/);
});

test("sweep results match username case-insensitively; unknowns take no points", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "https://x.com/JenniferJobt",
    platform: "twitter",
    sweepResults: [
      { platform: "X (Twitter)", username: "jenniferjobt", status: "unknown" },
      { platform: "GitHub", username: "jenniferjobt", status: "not_found" },
    ],
    now: NOW,
  });
  const dp = r.dataPoints.find((d) => d.name === "Cross-platform username");
  assert.ok(dp && dp.status === "not_checked" && dp.points === 0);
});

test("@AnistonJen8012 with NO entered data: capped score + handle warnings, never 95", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "https://x.com/AnistonJen8012",
    platform: "twitter",
    now: NOW,
  });
  assert.equal(r.insufficientData, true);
  assert.equal(r.scoreCap, 55);
  assert.ok(r.verificationScore <= 55, `score ${r.verificationScore}`);
  assert.notEqual(r.riskLevel, "low");
  assert.equal(r.confidence, "low");
  const names = r.dataPoints.filter((d) => d.status === "warning").map((d) => d.name);
  assert.ok(names.includes("Username pattern"), names.join(","));
  assert.ok(names.includes("Name matches a public figure"), names.join(","));
  assert.ok(r.scoreBreakdown.some((b) => b.label === "Insufficient data cap"));
  const sum = 100 + r.scoreBreakdown.reduce((a, b) => a + b.points, 0);
  assert.equal(r.verificationScore, sum);
});

test("@AnistonJen8012 WITH entered figures+bio: following>>followers + celebrity claim, much lower", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "https://x.com/AnistonJen8012",
    platform: "twitter",
    bio: "I am Jennifer Aniston from usa and single",
    entered: { followers: 2375, following: 7369, posts: 1094, joinedDate: "April 2024" },
    now: NOW,
  });
  assert.equal(r.insufficientData, false);
  assert.equal(r.accountMetrics.followerCount, 2375);
  assert.equal(r.accountMetrics.followingCount, 7369);
  const ratio = r.dataPoints.find((d) => d.name === "Follower ratio");
  assert.ok(ratio && ratio.status === "warning" && ratio.points === -15);
  const claim = r.dataPoints.find((d) => d.name === "Bio claims to be a public figure");
  assert.ok(claim && claim.status === "warning" && claim.points === -25);
  assert.ok(r.verificationScore <= 40, `score ${r.verificationScore}`);
  assert.equal(r.riskLevel, "high");
  const sum = 100 + r.scoreBreakdown.reduce((a, b) => a + b.points, 0);
  assert.equal(r.verificationScore, sum);
});

test("scoring Jan 1 2027: account under 6 months is -15, not -20", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "@newaccount",
    platform: "twitter",
    entered: { followers: 100, following: 100, posts: 50, joinedDate: "2026-09" },
    now: NOW,
  });
  const age = r.dataPoints.find((d) => d.name === "Account age");
  assert.ok(age && age.status === "warning" && age.points === -15, JSON.stringify(age));
});

test("scoring Jan 1 2027: follower ratio over 100:1 takes no points off", () => {
  const r = analyzeProfile({
    profileUrlOrUsername: "@lumixsv",
    platform: "twitter",
    entered: { followers: 2106, following: 20, posts: 500, joinedDate: "2020-01" },
    now: NOW,
  });
  const ratio = r.dataPoints.find((d) => d.name === "Follower ratio");
  assert.ok(ratio && ratio.status === "verified" && ratio.points === 0, JSON.stringify(ratio));
});

test("scoring Jan 1 2027: celebrity name + verified = 0, unverified = -15", () => {
  const verified = analyzeProfile({
    profileUrlOrUsername: "https://x.com/JenniferAniston",
    platform: "twitter",
    displayName: "Jennifer Aniston",
    bio: "I am Jennifer Aniston, official account of Jennifer Aniston",
    verified: true,
    now: NOW,
  });
  const nameV = verified.dataPoints.find((d) => d.name === "Name matches a public figure");
  assert.ok(nameV && nameV.status === "verified" && nameV.points === 0, JSON.stringify(nameV));
  const claimV = verified.dataPoints.find((d) => d.name === "Bio claims to be a public figure");
  assert.ok(claimV && claimV.status === "verified" && claimV.points === 0, JSON.stringify(claimV));

  const unverified = analyzeProfile({
    profileUrlOrUsername: "https://x.com/JenniferAniston",
    platform: "twitter",
    displayName: "Jennifer Aniston",
    bio: "I am Jennifer Aniston, official account of Jennifer Aniston",
    verified: false,
    now: NOW,
  });
  const nameU = unverified.dataPoints.find((d) => d.name === "Name matches a public figure");
  assert.ok(nameU && nameU.status === "warning" && nameU.points === -15, JSON.stringify(nameU));
  const claimU = unverified.dataPoints.find((d) => d.name === "Bio claims to be a public figure");
  assert.ok(claimU && claimU.status === "warning" && claimU.points === -25, JSON.stringify(claimU));
});
