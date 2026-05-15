/**
 * Per-job application status: one map in localStorage (jobTrackerStatus).
 * Log for digest: jobTrackerStatusLog
 */

export const STATUS_STORAGE_KEY = "jobTrackerStatus";
export const STATUS_LOG_KEY = "jobTrackerStatusLog";

/** @typedef {'not_applied'|'applied'|'rejected'|'selected'} JobStatusValue */

/** @type {Record<JobStatusValue, string>} */
export const STATUS_LABELS = {
  not_applied: "Not Applied",
  applied: "Applied",
  rejected: "Rejected",
  selected: "Selected",
};

const VALID = /** @type {Set<string>} */ (
  new Set(["not_applied", "applied", "rejected", "selected"])
);

function loadMap() {
  try {
    const raw = localStorage.getItem(STATUS_STORAGE_KEY);
    if (!raw) return {};
    const o = JSON.parse(raw);
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
}

/** @param {string} jobId */
export function getJobStatus(jobId) {
  const v = loadMap()[jobId];
  return VALID.has(v) ? /** @type {JobStatusValue} */ (v) : "not_applied";
}

/**
 * @param {string} jobId
 * @param {JobStatusValue} status
 * @param {{ title: string, company: string }} meta
 */
export function setJobStatus(jobId, status, meta) {
  if (!VALID.has(status)) return;
  const m = loadMap();
  m[jobId] = status;
  localStorage.setItem(STATUS_STORAGE_KEY, JSON.stringify(m));
  appendStatusLog({
    jobId,
    title: meta.title,
    company: meta.company,
    status,
    at: new Date().toISOString(),
  });
}

/** @param {{ jobId: string, title: string, company: string, status: JobStatusValue, at: string }} entry */
function appendStatusLog(entry) {
  let log = [];
  try {
    const raw = localStorage.getItem(STATUS_LOG_KEY);
    log = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(log)) log = [];
  } catch {
    log = [];
  }
  log.unshift(entry);
  localStorage.setItem(STATUS_LOG_KEY, JSON.stringify(log.slice(0, 50)));
}

export function getStatusLog() {
  try {
    const raw = localStorage.getItem(STATUS_LOG_KEY);
    const log = raw ? JSON.parse(raw) : [];
    return Array.isArray(log) ? log : [];
  } catch {
    return [];
  }
}

/** Toast only for these transitions (labels). */
export function statusNotifiesToast(status) {
  return status === "applied" || status === "rejected" || status === "selected";
}
