/**
 * Daily digest persistence: one object per calendar day (local).
 * Key format: jobTrackerDigest_{YYYY-MM-DD}
 */

export function todayYmd() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** @param {string} ymd */
export function digestStorageKey(ymd) {
  return `jobTrackerDigest_${ymd}`;
}

/**
 * @typedef {{ id: string, title: string, company: string, location: string, experience: string, matchScore: number, applyUrl: string }} DigestJobRow
 * @typedef {{ generatedAt: string, jobs: DigestJobRow[] }} DigestPayload
 */

/** @param {string} ymd */
export function loadDigestForDay(ymd) {
  try {
    const raw = localStorage.getItem(digestStorageKey(ymd));
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || typeof o !== "object" || !Array.isArray(o.jobs)) return null;
    return /** @type {DigestPayload} */ ({
      generatedAt:
        typeof o.generatedAt === "string"
          ? o.generatedAt
          : new Date().toISOString(),
      jobs: o.jobs.filter(
        (j) =>
          j &&
          typeof j.id === "string" &&
          typeof j.title === "string" &&
          typeof j.applyUrl === "string",
      ),
    });
  } catch {
    return null;
  }
}

/** @param {string} ymd @param {DigestPayload} payload */
export function saveDigestForDay(ymd, payload) {
  localStorage.setItem(digestStorageKey(ymd), JSON.stringify(payload));
}
