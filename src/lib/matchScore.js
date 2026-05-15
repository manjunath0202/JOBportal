/**
 * Deterministic match score (0–100) per product specification.
 * Rules are additive; result is capped at 100.
 */

function parseCommaKeywords(str) {
  if (!str || typeof str !== "string") return [];
  return str
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * @param {object} job — job record from dataset
 * @param {object | null} prefs — normalized preferences or null
 */
export function computeMatchScore(job, prefs) {
  const p = prefs ?? {
    roleKeywords: "",
    preferredLocations: [],
    preferredMode: [],
    experienceLevel: "",
    skills: "",
    minMatchScore: 40,
  };

  let score = 0;
  const keywords = parseCommaKeywords(p.roleKeywords);
  const titleLower = job.title.toLowerCase();
  const descLower = (job.description || "").toLowerCase();

  if (keywords.some((kw) => kw && titleLower.includes(kw))) score += 25;
  if (keywords.some((kw) => kw && descLower.includes(kw))) score += 15;

  const locs = p.preferredLocations || [];
  if (
    locs.length > 0 &&
    locs.some(
      (loc) =>
        loc &&
        job.location.toLowerCase().includes(String(loc).toLowerCase()),
    )
  ) {
    score += 15;
  }

  const modes = p.preferredMode || [];
  if (modes.length > 0 && modes.includes(job.mode)) score += 10;

  if (p.experienceLevel && job.experience === p.experienceLevel) score += 10;

  const userSkills = parseCommaKeywords(p.skills);
  const jobSkills = (job.skills || []).map((s) => String(s).toLowerCase());
  const hasSkillOverlap = userSkills.some((us) => jobSkills.includes(us));
  if (userSkills.length > 0 && hasSkillOverlap) score += 15;

  if (job.postedDaysAgo <= 2) score += 5;
  if (job.source === "LinkedIn") score += 5;

  return Math.min(100, score);
}

export function matchBadgeTier(score) {
  if (score >= 80) return "high";
  if (score >= 60) return "mid";
  if (score >= 40) return "neutral";
  return "low";
}
