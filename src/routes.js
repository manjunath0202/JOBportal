import { JOBS } from "./data/jobs.js";
import { escapeHtml } from "./lib/escape.js";
import {
  getPreferencesOrDefaults,
  hasSavedPreferences,
  loadPreferences,
  LOCATION_OPTIONS,
  PREFERENCES_KEY,
  savePreferences,
} from "./lib/preferences.js";
import { computeMatchScore, matchBadgeTier } from "./lib/matchScore.js";
import {
  getSavedJobIds,
  isJobSaved,
  toggleSavedJob,
} from "./lib/savedJobs.js";
import {
  loadDigestForDay,
  saveDigestForDay,
  todayYmd,
} from "./lib/digestStorage.js";
import {
  getJobStatus,
  getStatusLog,
  setJobStatus,
  STATUS_LABELS,
  STATUS_LOG_KEY,
  STATUS_STORAGE_KEY,
  statusNotifiesToast,
} from "./lib/jobStatus.js";
import {
  loadTestChecklist,
  toggleTestItem,
  resetTestChecklist,
  TEST_ITEMS,
  allTestsPassed,
} from "./lib/testChecklist.js";

/** @param {string} salaryRange */
export function extractSalarySortValue(salaryRange) {
  const s = String(salaryRange);
  const month = s.match(/₹\s*([\d]+)\s*k/i);
  if (month) return Number(month[1]);
  const lpa = s.match(/([\d]+)\s*[–-]\s*([\d]+)\s*LPA/i);
  if (lpa) return (Number(lpa[1]) + Number(lpa[2])) / 2;
  const one = s.match(/([\d]+)\s*LPA/i);
  if (one) return Number(one[1]);
  return 0;
}

function uniqueSortedLocations() {
  const set = new Set();
  for (const j of JOBS) {
    const city = j.location.split(",")[0].trim();
    set.add(city);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

function postedLabel(days) {
  if (days === 0) return "Today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

let toastHideTimer = 0;

function showToast(message) {
  let el = document.getElementById("knb-global-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "knb-global-toast";
    el.className = "knb-toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("knb-toast--visible");
  clearTimeout(toastHideTimer);
  toastHideTimer = setTimeout(() => {
    el?.classList.remove("knb-toast--visible");
  }, 2400);
}

/** @type {AbortController | null} */
let routeController = null;

export function detachInteractiveRoute() {
  if (routeController) routeController.abort();
  routeController = null;
}

/**
 * @param {string} path
 * @param {HTMLElement} outlet
 */
export function attachInteractiveRoute(path, outlet) {
  detachInteractiveRoute();
  routeController = new AbortController();
  const { signal } = routeController;
  const inner = outlet.querySelector(".knb-route-main__inner");
  if (!inner) return;

  if (path === "/dashboard") mountDashboard(inner, signal);
  else if (path === "/saved") mountSaved(inner, signal);
  else if (path === "/settings") mountSettings(inner, signal);
  else if (path === "/digest") mountDigest(inner, signal);
  else if (path === "/jt/07-test") mountTestChecklist(inner, signal);
}

/**
 * @param {object} job
 */
function jobStatusBlockHtml(job) {
  const st = getJobStatus(job.id);
  const opts = ["not_applied", "applied", "rejected", "selected"];
  const btns = opts
    .map(
      (opt) => `
    <button type="button" class="knb-status-btn ${opt === st ? "knb-status-btn--active" : ""}" data-action="status" data-status="${opt}" aria-pressed="${opt === st ? "true" : "false"}">
      ${escapeHtml(STATUS_LABELS[opt])}
    </button>
  `,
    )
    .join("");
  return `
    <div class="knb-job-status">
      <span class="knb-job-status-badge knb-job-status-badge--${st}">${escapeHtml(STATUS_LABELS[st])}</span>
      <div class="knb-job-status-btns" role="group" aria-label="Application status">
        ${btns}
      </div>
    </div>
  `;
}

/**
 * @param {object} job
 * @param {number} matchScore
 */
function jobCardHtml(job, matchScore) {
  const tier = matchBadgeTier(matchScore);
  const saved = isJobSaved(job.id);
  const skillsPreview = escapeHtml(job.skills.slice(0, 3).join(", "));
  return `
    <article class="knb-job-card" data-job-id="${escapeHtml(job.id)}">
      <div class="knb-job-card__top">
        <div class="knb-job-card__titles">
          <h2 class="knb-job-card__title">${escapeHtml(job.title)}</h2>
          <p class="knb-job-card__company">${escapeHtml(job.company)}</p>
        </div>
        <span class="knb-match-badge knb-match-badge--${tier}" aria-label="Match score ${matchScore}">${matchScore}</span>
      </div>
      <p class="knb-job-card__meta">
        ${escapeHtml(job.location)} · ${escapeHtml(job.mode)} · ${escapeHtml(job.experience)}
      </p>
      <p class="knb-job-card__salary">${escapeHtml(job.salaryRange)}</p>
      <div class="knb-job-card__row">
        <span class="knb-source-badge">${escapeHtml(job.source)}</span>
        <span class="knb-job-card__posted">${escapeHtml(postedLabel(job.postedDaysAgo))}</span>
      </div>
      <p class="knb-job-card__skills" title="${escapeHtml(job.skills.join(", "))}">${skillsPreview}${job.skills.length > 3 ? "…" : ""}</p>
      ${jobStatusBlockHtml(job)}
      <div class="knb-job-card__actions">
        <button type="button" class="knb-btn knb-btn--secondary" data-action="view">View</button>
        <button type="button" class="knb-btn knb-btn--quiet" data-action="save">${saved ? "Unsave" : "Save"}</button>
        <button type="button" class="knb-btn knb-btn--primary" data-action="apply">Apply</button>
      </div>
    </article>
  `;
}

/**
 * @param {HTMLElement} inner
 * @param {AbortSignal} signal
 */
function mountDashboard(inner, signal) {
  const banner = inner.querySelector("[data-prefs-banner]");
  const listEl = inner.querySelector("[data-job-list]");
  const emptyEl = inner.querySelector("[data-no-matches]");
  const dialog = inner.querySelector("[data-job-dialog]");
  const dialogBody = inner.querySelector("[data-job-dialog-body]");

  const keywordEl = /** @type {HTMLInputElement | null} */ (
    inner.querySelector("[data-filter-keyword]")
  );
  const locEl = /** @type {HTMLSelectElement | null} */ (
    inner.querySelector("[data-filter-location]")
  );
  const modeEl = /** @type {HTMLSelectElement | null} */ (
    inner.querySelector("[data-filter-mode]")
  );
  const expEl = /** @type {HTMLSelectElement | null} */ (
    inner.querySelector("[data-filter-experience]")
  );
  const srcEl = /** @type {HTMLSelectElement | null} */ (
    inner.querySelector("[data-filter-source]")
  );
  const sortEl = /** @type {HTMLSelectElement | null} */ (
    inner.querySelector("[data-filter-sort]")
  );
  const toggleEl = /** @type {HTMLInputElement | null} */ (
    inner.querySelector("[data-filter-matches-only]")
  );
  const statusEl = /** @type {HTMLSelectElement | null} */ (
    inner.querySelector("[data-filter-status]")
  );

  if (
    !banner ||
    !listEl ||
    !emptyEl ||
    !dialog ||
    !dialogBody ||
    !keywordEl ||
    !locEl ||
    !modeEl ||
    !expEl ||
    !srcEl ||
    !sortEl ||
    !toggleEl ||
    !statusEl
  ) {
    return;
  }

  if (!hasSavedPreferences()) banner.classList.remove("knb-banner--hidden");
  else banner.classList.add("knb-banner--hidden");

  const jobById = new Map(JOBS.map((j) => [j.id, j]));

  const readFilters = () => {
    const pe = getPreferencesOrDefaults();
    return {
      keyword: keywordEl.value,
      location: locEl.value,
      mode: modeEl.value,
      experience: expEl.value,
      source: srcEl.value,
      sort: sortEl.value,
      showOnlyMatches: toggleEl.checked,
      minMatchScore: pe.minMatchScore,
      jobStatus: statusEl.value,
    };
  };

  const applyFilters = (jobs, f, scoreFn) => {
    const kw = f.keyword.trim().toLowerCase();
    return jobs.filter((job) => {
      const score = scoreFn(job);
      if (f.showOnlyMatches && score < f.minMatchScore) return false;
      if (
        kw &&
        !job.title.toLowerCase().includes(kw) &&
        !job.company.toLowerCase().includes(kw)
      )
        return false;
      if (f.location) {
        const city = job.location.split(",")[0].trim();
        if (city !== f.location && !job.location.includes(f.location))
          return false;
      }
      if (f.mode && job.mode !== f.mode) return false;
      if (f.experience && job.experience !== f.experience) return false;
      if (f.source && job.source !== f.source) return false;
      if (f.jobStatus && getJobStatus(job.id) !== f.jobStatus) return false;
      return true;
    });
  };

  const sortJobs = (jobs, sortKey, scoreFn) => {
    const arr = [...jobs];
    if (sortKey === "match") {
      arr.sort((a, b) => scoreFn(b) - scoreFn(a));
    } else if (sortKey === "salary") {
      arr.sort(
        (a, b) =>
          extractSalarySortValue(b.salaryRange) -
          extractSalarySortValue(a.salaryRange),
      );
    } else {
      arr.sort((a, b) => a.postedDaysAgo - b.postedDaysAgo);
    }
    return arr;
  };

  const paint = () => {
    const f = readFilters();
    const currentPrefs = loadPreferences();
    const sc = (job) => computeMatchScore(job, currentPrefs);
    let rows = applyFilters(JOBS, f, sc);
    rows = sortJobs(rows, f.sort, sc);

    if (!hasSavedPreferences()) banner.classList.remove("knb-banner--hidden");
    else banner.classList.add("knb-banner--hidden");

    if (rows.length === 0) {
      listEl.innerHTML = "";
      listEl.classList.add("knb-job-list--hidden");
      emptyEl.classList.remove("knb-empty--hidden");
    } else {
      emptyEl.classList.add("knb-empty--hidden");
      listEl.classList.remove("knb-job-list--hidden");
      listEl.innerHTML = rows.map((j) => jobCardHtml(j, sc(j))).join("");
    }
  };

  const debouncedPaint = debounce(paint, 140);
  paint();

  for (const el of [locEl, modeEl, expEl, srcEl, sortEl, statusEl]) {
    el.addEventListener("change", paint, { signal });
  }
  keywordEl.addEventListener("input", debouncedPaint, { signal });
  toggleEl.addEventListener("change", paint, { signal });

  window.addEventListener(
    "storage",
    (e) => {
      if (
        e.key === PREFERENCES_KEY ||
        e.key === STATUS_STORAGE_KEY ||
        e.key === STATUS_LOG_KEY
      ) {
        paint();
      }
    },
    { signal },
  );

  inner.addEventListener(
    "click",
    (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const btn = t.closest("[data-action]");
      if (!(btn instanceof HTMLButtonElement)) return;
      const card = btn.closest("[data-job-id]");
      const id = card?.getAttribute("data-job-id");
      if (!id) return;
      const job = jobById.get(id);
      if (!job) return;

      const action = btn.getAttribute("data-action");
      if (action === "view") {
        const sc = computeMatchScore(job, loadPreferences());
        const paras = job.description
          .split(/\n\n+/)
          .map((p) => `<p class="knb-dialog__p">${escapeHtml(p)}</p>`)
          .join("");
        dialogBody.innerHTML = `
          <h2 class="knb-dialog__title">${escapeHtml(job.title)}</h2>
          <p class="knb-dialog__meta">${escapeHtml(job.company)} · ${escapeHtml(job.location)}</p>
          <p class="knb-dialog__score">Match score: <strong>${sc}</strong></p>
          <div class="knb-dialog__desc">${paras}</div>
          <h3 class="knb-dialog__h">Skills</h3>
          <ul class="knb-dialog__skills">${job.skills.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
        `;
        if (dialog instanceof HTMLDialogElement) dialog.showModal();
      } else if (action === "save") {
        toggleSavedJob(job.id);
        paint();
      } else if (action === "apply") {
        window.open(job.applyUrl, "_blank", "noopener,noreferrer");
      } else if (action === "status") {
        const next = btn.getAttribute("data-status");
        if (
          !next ||
          !["not_applied", "applied", "rejected", "selected"].includes(next)
        )
          return;
        setJobStatus(id, /** @type {*} */ (next), {
          title: job.title,
          company: job.company,
        });
        if (statusNotifiesToast(/** @type {*} */ (next))) {
          showToast(`Status updated: ${STATUS_LABELS[/** @type {*} */ (next)]}`);
        }
        paint();
      }
    },
    { signal },
  );

  dialog.addEventListener(
    "click",
    (e) => {
      if (e.target === dialog && dialog instanceof HTMLDialogElement)
        dialog.close();
    },
    { signal },
  );

  const closeBtn = inner.querySelector("[data-job-dialog-close]");
  if (closeBtn instanceof HTMLButtonElement) {
    closeBtn.addEventListener(
      "click",
      () => {
        if (dialog instanceof HTMLDialogElement) dialog.close();
      },
      { signal },
    );
  }
}

/**
 * @param {HTMLElement} inner
 * @param {AbortSignal} signal
 */
function mountSaved(inner, signal) {
  const listEl = inner.querySelector("[data-saved-list]");
  const emptyEl = inner.querySelector("[data-saved-empty]");
  if (!listEl || !emptyEl) return;

  const paint = () => {
    const ids = getSavedJobIds();
    const jobs = ids
      .map((id) => JOBS.find((j) => j.id === id))
      .filter((j) => Boolean(j));
    const prefs = loadPreferences();
    if (jobs.length === 0) {
      listEl.innerHTML = "";
      listEl.classList.add("knb-job-list--hidden");
      emptyEl.classList.remove("knb-empty--hidden");
    } else {
      emptyEl.classList.add("knb-empty--hidden");
      listEl.classList.remove("knb-job-list--hidden");
      listEl.innerHTML = jobs
        .map((j) =>
          jobCardHtml(j, computeMatchScore(/** @type {*} */ (j), prefs)),
        )
        .join("");
    }
  };

  paint();

  window.addEventListener(
    "storage",
    (e) => {
      if (
        e.key === PREFERENCES_KEY ||
        e.key === STATUS_STORAGE_KEY ||
        e.key === STATUS_LOG_KEY
      ) {
        paint();
      }
    },
    { signal },
  );

  inner.addEventListener(
    "click",
    (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const btn = t.closest("[data-action]");
      if (!(btn instanceof HTMLButtonElement)) return;
      const card = btn.closest("[data-job-id]");
      const id = card?.getAttribute("data-job-id");
      if (!id) return;
      const job = JOBS.find((j) => j.id === id);
      if (!job) return;
      const action = btn.getAttribute("data-action");
      if (action === "view") {
        const dialog = inner.querySelector("[data-job-dialog]");
        const dialogBody = inner.querySelector("[data-job-dialog-body]");
        if (
          dialog instanceof HTMLDialogElement &&
          dialogBody instanceof HTMLElement
        ) {
          const sc = computeMatchScore(job, loadPreferences());
          const paras = job.description
            .split(/\n\n+/)
            .map((p) => `<p class="knb-dialog__p">${escapeHtml(p)}</p>`)
            .join("");
          dialogBody.innerHTML = `
          <h2 class="knb-dialog__title">${escapeHtml(job.title)}</h2>
          <p class="knb-dialog__meta">${escapeHtml(job.company)} · ${escapeHtml(job.location)}</p>
          <p class="knb-dialog__score">Match score: <strong>${sc}</strong></p>
          <div class="knb-dialog__desc">${paras}</div>
          <h3 class="knb-dialog__h">Skills</h3>
          <ul class="knb-dialog__skills">${job.skills.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
        `;
          dialog.showModal();
        }
      } else if (action === "save") {
        toggleSavedJob(job.id);
        paint();
      } else if (action === "apply") {
        window.open(job.applyUrl, "_blank", "noopener,noreferrer");
      } else if (action === "status") {
        const next = btn.getAttribute("data-status");
        if (
          !next ||
          !["not_applied", "applied", "rejected", "selected"].includes(next)
        )
          return;
        setJobStatus(id, /** @type {*} */ (next), {
          title: job.title,
          company: job.company,
        });
        if (statusNotifiesToast(/** @type {*} */ (next))) {
          showToast(`Status updated: ${STATUS_LABELS[/** @type {*} */ (next)]}`);
        }
        paint();
      }
    },
    { signal },
  );

  const dialog = inner.querySelector("[data-job-dialog]");
  dialog?.addEventListener(
    "click",
    (e) => {
      if (e.target === dialog && dialog instanceof HTMLDialogElement)
        dialog.close();
    },
    { signal },
  );
  const closeBtn = inner.querySelector("[data-job-dialog-close]");
  if (closeBtn instanceof HTMLButtonElement) {
    closeBtn.addEventListener(
      "click",
      () => {
        if (dialog instanceof HTMLDialogElement) dialog.close();
      },
      { signal },
    );
  }
}

/**
 * @param {HTMLElement} inner
 * @param {AbortSignal} signal
 */
function mountSettings(inner, signal) {
  const form = inner.querySelector("[data-settings-form]");
  const live = inner.querySelector("[data-settings-live]");
  if (!(form instanceof HTMLElement)) return;

  const p = loadPreferences();
  const defaults = getPreferencesOrDefaults();

  const rk = /** @type {HTMLInputElement | null} */ (
    form.querySelector("[name=roleKeywords]")
  );
  const loc = /** @type {HTMLSelectElement | null} */ (
    form.querySelector("[name=preferredLocations]")
  );
  const ex = /** @type {HTMLSelectElement | null} */ (
    form.querySelector("[name=experienceLevel]")
  );
  const sk = /** @type {HTMLInputElement | null} */ (
    form.querySelector("[name=skills]")
  );
  const sl = /** @type {HTMLInputElement | null} */ (
    form.querySelector("[name=minMatchScore]")
  );
  const slOut = /** @type {HTMLElement | null} */ (
    form.querySelector("[data-slider-value]")
  );

  const data = p ?? defaults;
  if (rk) rk.value = data.roleKeywords ?? "";
  if (sk) sk.value = data.skills ?? "";
  if (ex) ex.value = data.experienceLevel ?? "";
  if (sl) {
    sl.value = String(data.minMatchScore ?? 40);
    if (slOut) slOut.textContent = sl.value;
  }

  const selectedLocs = new Set(data.preferredLocations ?? []);
  if (loc) {
    for (const opt of loc.options) {
      opt.selected = selectedLocs.has(opt.value);
    }
  }

  const modes = new Set(data.preferredMode ?? []);
  for (const cb of form.querySelectorAll('input[name="preferredMode"]')) {
    if (cb instanceof HTMLInputElement && cb.type === "checkbox") {
      cb.checked = modes.has(cb.value);
    }
  }

  sl?.addEventListener(
    "input",
    () => {
      if (slOut && sl) slOut.textContent = sl.value;
    },
    { signal },
  );

  form.addEventListener(
    "submit",
    (e) => {
      e.preventDefault();
      const preferredLocations = [];
      if (loc) {
        for (const opt of loc.selectedOptions) {
          if (opt.value) preferredLocations.push(opt.value);
        }
      }
      const preferredMode = [];
      for (const cb of form.querySelectorAll(
        'input[name="preferredMode"]:checked',
      )) {
        if (cb instanceof HTMLInputElement) preferredMode.push(cb.value);
      }
      savePreferences({
        roleKeywords: rk?.value ?? "",
        preferredLocations,
        preferredMode,
        experienceLevel: ex?.value ?? "",
        skills: sk?.value ?? "",
        minMatchScore: Number(sl?.value ?? 40),
      });
      if (live) {
        live.textContent = "Preferences saved.";
        setTimeout(() => {
          if (!signal.aborted) live.textContent = "";
        }, 2400);
      }
    },
    { signal },
  );
}

function formatDigestLongDate() {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Top 10 jobs: matchScore descending, then postedDaysAgo ascending (full list).
 * @returns {import('./lib/digestStorage.js').DigestPayload}
 */
function buildDigestPayloadForToday() {
  const prefs = loadPreferences();
  const generatedAt = new Date().toISOString();
  if (!prefs) return { generatedAt, jobs: [] };

  const rows = JOBS.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    location: j.location,
    experience: j.experience,
    applyUrl: j.applyUrl,
    matchScore: computeMatchScore(j, prefs),
    postedDaysAgo: j.postedDaysAgo,
  }))
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      return a.postedDaysAgo - b.postedDaysAgo;
    })
    .slice(0, 10)
    .map(({ postedDaysAgo: _p, ...rest }) => rest);

  return { generatedAt, jobs: rows };
}

/**
 * @param {import('./lib/digestStorage.js').DigestPayload} payload
 * @param {string} dateLine
 */
function formatDigestPlainText(payload, dateLine) {
  let t = `Top 10 Jobs For You — 9AM Digest\n${dateLine}\n\n`;
  if (!payload.jobs.length) {
    t += "No matching roles today. Check again tomorrow.\n\n";
  } else {
    payload.jobs.forEach((j, i) => {
      t += `${i + 1}. ${j.title} — ${j.company}\n`;
      t += `   ${j.location} · ${j.experience} · Match: ${j.matchScore}\n`;
      t += `   ${j.applyUrl}\n\n`;
    });
  }
  t += "This digest was generated based on your preferences.\n";
  return t;
}

/**
 * @param {HTMLElement} inner
 * @param {AbortSignal} signal
 */
function mountDigest(inner, signal) {
  const gate = inner.querySelector("[data-digest-prefs-gate]");
  const work = inner.querySelector("[data-digest-work]");
  const genBtn = inner.querySelector("[data-digest-generate]");
  const copyBtn = inner.querySelector("[data-digest-copy]");
  const mailBtn = inner.querySelector("[data-digest-mailto]");
  const wrap = inner.querySelector("[data-digest-email-wrap]");
  const card = inner.querySelector("[data-digest-email-card]");
  const live = inner.querySelector("[data-digest-live]");
  const statusLogEl = inner.querySelector("[data-digest-status-log]");

  if (
    !gate ||
    !work ||
    !(genBtn instanceof HTMLButtonElement) ||
    !(copyBtn instanceof HTMLButtonElement) ||
    !(mailBtn instanceof HTMLButtonElement) ||
    !wrap ||
    !card ||
    !statusLogEl
  ) {
    return;
  }

  const paintStatusLog = () => {
    const log = getStatusLog();
    if (!log.length) {
      statusLogEl.innerHTML =
        '<li class="knb-digest-status__empty">No status changes yet.</li>';
      return;
    }
    statusLogEl.innerHTML = log
      .map((entry) => {
        const stRaw = entry.status;
        const pillMod =
          stRaw === "not_applied" ||
          stRaw === "applied" ||
          stRaw === "rejected" ||
          stRaw === "selected"
            ? stRaw
            : "not_applied";
        const label =
          STATUS_LABELS[stRaw] ??
          (typeof stRaw === "string" ? stRaw : "Unknown");
        const title = escapeHtml(String(entry.title ?? ""));
        const company = escapeHtml(String(entry.company ?? ""));
        const at = entry.at ? new Date(entry.at) : new Date();
        const dateStr = at.toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        });
        return `
      <li class="knb-digest-status__item">
        <p class="knb-digest-status__job">${title}</p>
        <p class="knb-digest-status__co">${company}</p>
        <p class="knb-digest-status__row">
          <span class="knb-digest-status__pill knb-digest-status__pill--${pillMod}">${escapeHtml(label)}</span>
          <span class="knb-digest-status__date">${escapeHtml(dateStr)}</span>
        </p>
      </li>
    `;
      })
      .join("");
  };

  /** @type {import('./lib/digestStorage.js').DigestPayload | null} */
  let currentPayload = null;
  let currentDateLine = formatDigestLongDate();

  const setGate = () => {
    const ok = hasSavedPreferences();
    gate.classList.toggle("knb-digest-hidden", ok);
    work.classList.toggle("knb-digest-hidden", !ok);
    return ok;
  };

  const renderCard = () => {
    currentDateLine = formatDigestLongDate();
    if (!currentPayload) {
      wrap.classList.add("knb-digest-hidden");
      copyBtn.disabled = true;
      mailBtn.disabled = true;
      return;
    }

    wrap.classList.remove("knb-digest-hidden");
    copyBtn.disabled = false;
    mailBtn.disabled = false;

    if (!currentPayload.jobs.length) {
      card.innerHTML = `
        <header class="knb-digest-email__header">
          <h2 class="knb-digest-email__title">Top 10 Jobs For You — 9AM Digest</h2>
          <p class="knb-digest-email__sub">${escapeHtml(currentDateLine)}</p>
        </header>
        <div class="knb-digest-email__empty" role="status">
          <p class="knb-digest-email__empty-title">No matching roles today.</p>
          <p class="knb-digest-email__empty-text">Check again tomorrow.</p>
        </div>
        <footer class="knb-digest-email__footer">
          This digest was generated based on your preferences.
        </footer>
      `;
      return;
    }

    const items = currentPayload.jobs
      .map(
        (j) => `
      <li class="knb-digest-email__item">
        <div class="knb-digest-email__item-head">
          <h3 class="knb-digest-email__job-title">${escapeHtml(j.title)}</h3>
          <span class="knb-digest-email__score">${j.matchScore}</span>
        </div>
        <p class="knb-digest-email__company">${escapeHtml(j.company)}</p>
        <p class="knb-digest-email__meta">${escapeHtml(j.location)} · ${escapeHtml(j.experience)}</p>
        <div class="knb-digest-email__apply">
          <a class="knb-btn knb-btn--primary" href="${escapeHtml(j.applyUrl)}" target="_blank" rel="noopener noreferrer">Apply</a>
        </div>
      </li>
    `,
      )
      .join("");

    card.innerHTML = `
      <header class="knb-digest-email__header">
        <h2 class="knb-digest-email__title">Top 10 Jobs For You — 9AM Digest</h2>
        <p class="knb-digest-email__sub">${escapeHtml(currentDateLine)}</p>
      </header>
      <ol class="knb-digest-email__list">${items}</ol>
      <footer class="knb-digest-email__footer">
        This digest was generated based on your preferences.
      </footer>
    `;
  };

  const loadOrRefresh = () => {
    if (!setGate()) return;
    const ymd = todayYmd();
    let payload = loadDigestForDay(ymd);
    if (!payload) {
      currentPayload = null;
      renderCard();
      return;
    }
    currentPayload = payload;
    renderCard();
  };

  genBtn.addEventListener(
    "click",
    () => {
      if (!hasSavedPreferences()) return;
      const ymd = todayYmd();
      const existing = loadDigestForDay(ymd);
      if (existing) {
        currentPayload = existing;
        if (live) {
          live.textContent = "Loaded today’s saved digest.";
          setTimeout(() => {
            if (!signal.aborted) live.textContent = "";
          }, 2200);
        }
      } else {
        const payload = buildDigestPayloadForToday();
        saveDigestForDay(ymd, payload);
        currentPayload = payload;
        if (live) {
          live.textContent = "Digest generated for today.";
          setTimeout(() => {
            if (!signal.aborted) live.textContent = "";
          }, 2200);
        }
      }
      renderCard();
    },
    { signal },
  );

  copyBtn.addEventListener(
    "click",
    async () => {
      if (!currentPayload) return;
      const text = formatDigestPlainText(currentPayload, currentDateLine);
      try {
        await navigator.clipboard.writeText(text);
        if (live) {
          live.textContent = "Copied digest to clipboard.";
          setTimeout(() => {
            if (!signal.aborted) live.textContent = "";
          }, 2200);
        }
      } catch {
        if (live) live.textContent = "Copy failed. Select text manually.";
      }
    },
    { signal },
  );

  mailBtn.addEventListener(
    "click",
    () => {
      if (!currentPayload) return;
      const body = formatDigestPlainText(currentPayload, currentDateLine);
      const subject = "My 9AM Job Digest";
      const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = url;
    },
    { signal },
  );

  window.addEventListener(
    "storage",
    (e) => {
      if (
        e.key === PREFERENCES_KEY ||
        (e.key && e.key.startsWith("jobTrackerDigest_"))
      ) {
        loadOrRefresh();
      }
      if (e.key === STATUS_STORAGE_KEY || e.key === STATUS_LOG_KEY) {
        paintStatusLog();
      }
    },
    { signal },
  );

  loadOrRefresh();
  paintStatusLog();
}

export function digestStaticHtml() {
  return `
    <header class="knb-page-head">
      <h1 class="knb-route-title">Digest</h1>
      <p class="knb-route-sub">Your simulated 9AM briefing. One digest per calendar day, stored locally.</p>
    </header>

    <div class="knb-digest-prefs-gate knb-card" data-digest-prefs-gate>
      <p class="knb-digest-prefs-gate__text">Set preferences to generate a personalized digest.</p>
      <a href="/settings" class="knb-btn knb-btn--primary" data-nav-link>Open settings</a>
    </div>

    <div class="knb-digest-work knb-digest-hidden" data-digest-work>
      <div class="knb-digest-toolbar knb-card">
        <button type="button" class="knb-btn knb-btn--primary" data-digest-generate>
          Generate Today&rsquo;s 9AM Digest (Simulated)
        </button>
        <button type="button" class="knb-btn knb-btn--secondary" data-digest-copy disabled>
          Copy Digest to Clipboard
        </button>
        <button type="button" class="knb-btn knb-btn--quiet" data-digest-mailto disabled>
          Create Email Draft
        </button>
      </div>
      <p class="knb-digest-live" data-digest-live aria-live="polite"></p>
      <p class="knb-digest-demo-note">Demo Mode: Daily 9AM trigger simulated manually.</p>

      <section class="knb-digest-status knb-card" aria-labelledby="digest-status-heading">
        <h2 id="digest-status-heading" class="knb-digest-status__title">Recent Status Updates</h2>
        <ul class="knb-digest-status__list" data-digest-status-log></ul>
      </section>

      <div class="knb-digest-email-wrap knb-digest-hidden" data-digest-email-wrap>
        <article class="knb-digest-email knb-card" data-digest-email-card></article>
      </div>
    </div>
  `;
}

export function dashboardStaticHtml() {
  const locs = uniqueSortedLocations();
  const locOptions = [
    '<option value="">All locations</option>',
    ...locs.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`),
  ].join("");

  return `
    <header class="knb-page-head">
      <h1 class="knb-route-title">Dashboard</h1>
      <p class="knb-route-sub">Live openings across the Indian tech market. Filters apply together; sorting respects your selection.</p>
    </header>

    <div class="knb-banner knb-banner--hidden" data-prefs-banner role="status">
      <p class="knb-banner__text">Set your preferences to activate intelligent matching.</p>
      <a href="/settings" class="knb-btn knb-btn--secondary" data-nav-link>Open settings</a>
    </div>

    <section class="knb-filter-bar knb-card" aria-label="Filters">
      <div class="knb-filter-grid">
        <div class="knb-field">
          <label class="knb-field__label" for="flt-keyword">Keyword</label>
          <input id="flt-keyword" class="knb-input" type="search" data-filter-keyword placeholder="Title or company" autocomplete="off" />
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="flt-location">Location</label>
          <select id="flt-location" class="knb-select" data-filter-location>${locOptions}</select>
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="flt-mode">Mode</label>
          <select id="flt-mode" class="knb-select" data-filter-mode>
            <option value="">All modes</option>
            <option value="Remote">Remote</option>
            <option value="Hybrid">Hybrid</option>
            <option value="Onsite">Onsite</option>
          </select>
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="flt-exp">Experience</label>
          <select id="flt-exp" class="knb-select" data-filter-experience>
            <option value="">All levels</option>
            <option value="Fresher">Fresher</option>
            <option value="0-1">0-1 years</option>
            <option value="1-3">1-3 years</option>
            <option value="3-5">3-5 years</option>
          </select>
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="flt-src">Source</label>
          <select id="flt-src" class="knb-select" data-filter-source>
            <option value="">All sources</option>
            <option value="LinkedIn">LinkedIn</option>
            <option value="Naukri">Naukri</option>
            <option value="Indeed">Indeed</option>
          </select>
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="flt-sort">Sort</label>
          <select id="flt-sort" class="knb-select" data-filter-sort>
            <option value="latest" selected>Latest</option>
            <option value="match">Match score</option>
            <option value="salary">Salary</option>
          </select>
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="flt-status">Status</label>
          <select id="flt-status" class="knb-select" data-filter-status>
            <option value="">All</option>
            <option value="not_applied">Not Applied</option>
            <option value="applied">Applied</option>
            <option value="rejected">Rejected</option>
            <option value="selected">Selected</option>
          </select>
        </div>
      </div>
      <div class="knb-filter-toggle">
        <input type="checkbox" id="flt-matches" data-filter-matches-only />
        <label for="flt-matches">Show only jobs above my threshold</label>
      </div>
    </section>

    <div class="knb-empty knb-empty--hidden" data-no-matches role="status">
      <h2 class="knb-empty__title">Nothing matched</h2>
      <p class="knb-empty__text">No roles match your criteria. Adjust filters or lower threshold.</p>
    </div>

    <div class="knb-job-list" data-job-list></div>

    <dialog class="knb-dialog" data-job-dialog aria-label="Job details">
      <div class="knb-dialog__panel">
        <button type="button" class="knb-dialog__close knb-btn knb-btn--quiet" data-job-dialog-close>Close</button>
        <div data-job-dialog-body class="knb-dialog__body"></div>
      </div>
    </dialog>
  `;
}

export function savedStaticHtml() {
  return `
    <header class="knb-page-head">
      <h1 class="knb-route-title">Saved</h1>
      <p class="knb-route-sub">Roles you marked from the dashboard. Data stays in this browser only.</p>
    </header>
    <div class="knb-empty" data-saved-empty role="status">
      <h2 class="knb-empty__title">Nothing saved yet</h2>
      <p class="knb-empty__text">Open the dashboard, review roles, and use Save to keep them here.</p>
      <a href="/dashboard" class="knb-btn knb-btn--primary" data-nav-link>Go to dashboard</a>
    </div>
    <div class="knb-job-list knb-job-list--hidden" data-saved-list></div>
    <dialog class="knb-dialog" data-job-dialog aria-label="Job details">
      <div class="knb-dialog__panel">
        <button type="button" class="knb-dialog__close knb-btn knb-btn--quiet" data-job-dialog-close>Close</button>
        <div data-job-dialog-body class="knb-dialog__body"></div>
      </div>
    </dialog>
  `;
}

export function settingsStaticHtml() {
  const locOpts = LOCATION_OPTIONS.map(
    (l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`,
  ).join("");
  return `
    <header class="knb-page-head">
      <h1 class="knb-route-title">Settings</h1>
      <p class="knb-route-sub">Define how roles are scored on your dashboard. Changes apply after you save.</p>
    </header>
    <form class="knb-card knb-settings-card" data-settings-form>
      <div class="knb-settings-form">
        <div class="knb-field">
          <label class="knb-field__label" for="set-rk">Role keywords</label>
          <input id="set-rk" class="knb-input" name="roleKeywords" type="text" placeholder="e.g. java, react, intern" autocomplete="off" />
          <span class="knb-field__hint">Comma-separated. Used in title and description matching.</span>
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="set-loc">Preferred locations</label>
          <select id="set-loc" class="knb-select knb-select--multi" name="preferredLocations" multiple size="6">${locOpts}</select>
          <span class="knb-field__hint">Hold Ctrl or Cmd to select multiple.</span>
        </div>
        <fieldset class="knb-fieldset">
          <legend class="knb-field__label">Preferred mode</legend>
          <div class="knb-check-row">
            <label class="knb-check"><input type="checkbox" name="preferredMode" value="Remote" /> Remote</label>
            <label class="knb-check"><input type="checkbox" name="preferredMode" value="Hybrid" /> Hybrid</label>
            <label class="knb-check"><input type="checkbox" name="preferredMode" value="Onsite" /> Onsite</label>
          </div>
        </fieldset>
        <div class="knb-field">
          <label class="knb-field__label" for="set-exp">Experience level</label>
          <select id="set-exp" class="knb-select" name="experienceLevel">
            <option value="">Any</option>
            <option value="Fresher">Fresher</option>
            <option value="0-1">0-1 years</option>
            <option value="1-3">1-3 years</option>
            <option value="3-5">3-5 years</option>
          </select>
        </div>
        <div class="knb-field">
          <label class="knb-field__label" for="set-sk">Skills</label>
          <input id="set-sk" class="knb-input" name="skills" type="text" placeholder="e.g. Python, SQL, AWS" autocomplete="off" />
          <span class="knb-field__hint">Comma-separated. Any overlap with a job skill adds to your match score.</span>
        </div>
        <div class="knb-field knb-field--flush">
          <label class="knb-field__label" for="set-min">Minimum match score for filter</label>
          <div class="knb-slider-row">
            <input id="set-min" name="minMatchScore" type="range" min="0" max="100" step="1" value="40" />
            <span class="knb-slider-value" data-slider-value>40</span>
          </div>
        </div>
      </div>
      <div class="knb-settings-actions">
        <button type="submit" class="knb-btn knb-btn--primary">Save preferences</button>
        <p class="knb-settings-live" data-settings-live aria-live="polite"></p>
      </div>
    </form>
  `;
}

/**
 * @param {HTMLElement} inner
 * @param {AbortSignal} signal
 */
function mountTestChecklist(inner, signal) {
  const checklist = loadTestChecklist();
  const checkboxes = inner.querySelectorAll("[data-test-checkbox]");
  const resetBtn = inner.querySelector("[data-reset-tests]");

  checkboxes.forEach((checkbox) => {
    const itemId = checkbox.getAttribute("data-test-checkbox");
    checkbox.checked = checklist[itemId] || false;

    checkbox.addEventListener(
      "change",
      () => {
        toggleTestItem(itemId);
        updateSummary();
      },
      { signal },
    );
  });

  if (resetBtn) {
    resetBtn.addEventListener(
      "click",
      () => {
        if (confirm("Reset all test items? This action cannot be undone.")) {
          resetTestChecklist();
          checkboxes.forEach((cb) => {
            cb.checked = false;
          });
          updateSummary();
        }
      },
      { signal },
    );
  }

  const updateSummary = () => {
    const fresh = loadTestChecklist();
    const passed = TEST_ITEMS.filter((item) => fresh[item.id]).length;
    const summary = inner.querySelector("[data-test-summary]");
    const warning = inner.querySelector("[data-test-warning]");

    if (summary) {
      summary.textContent = `Tests Passed: ${passed} / ${TEST_ITEMS.length}`;
    }

    if (warning) {
      if (passed < TEST_ITEMS.length) {
        warning.classList.remove("knb-test-warning--hidden");
      } else {
        warning.classList.add("knb-test-warning--hidden");
      }
    }
  };

  updateSummary();

  window.addEventListener(
    "storage",
    () => {
      updateSummary();
      checkboxes.forEach((checkbox) => {
        const itemId = checkbox.getAttribute("data-test-checkbox");
        const fresh = loadTestChecklist();
        checkbox.checked = fresh[itemId] || false;
      });
    },
    { signal },
  );
}

export function testChecklistStaticHtml() {
  const itemsHtml = TEST_ITEMS.map(
    (item) => `
    <div class="knb-test-item">
      <label class="knb-test-item__label">
        <input
          type="checkbox"
          class="knb-test-item__checkbox"
          data-test-checkbox="${escapeHtml(item.id)}"
          aria-describedby="tip-${escapeHtml(item.id)}"
        />
        <span class="knb-test-item__text">${escapeHtml(item.label)}</span>
      </label>
      <button
        type="button"
        class="knb-test-item__tooltip-btn"
        aria-label="How to test"
        title="${escapeHtml(item.tip)}"
      >
        ?
      </button>
      <span class="knb-test-item__tip" id="tip-${escapeHtml(item.id)}">${escapeHtml(item.tip)}</span>
    </div>
  `,
  ).join("");

  return `
    <header class="knb-page-head">
      <h1 class="knb-route-title">Test Checklist</h1>
      <p class="knb-route-sub">Verify all features before shipping. Complete all items to unlock the Ship page.</p>
    </header>

    <div class="knb-card knb-test-summary">
      <p class="knb-test-summary__status" data-test-summary>Tests Passed: 0 / ${TEST_ITEMS.length}</p>
      <div class="knb-test-warning knb-test-warning--hidden" data-test-warning role="status">
        <p class="knb-test-warning__text">⚠ Resolve all issues before shipping.</p>
      </div>
    </div>

    <div class="knb-test-checklist knb-card">
      ${itemsHtml}
    </div>

    <div class="knb-test-actions">
      <button type="button" class="knb-btn knb-btn--quiet" data-reset-tests>Reset Test Status</button>
    </div>
  `;
}

export function shipStaticHtml() {
  if (!allTestsPassed()) {
    return `
      <header class="knb-page-head">
        <h1 class="knb-route-title">Ship</h1>
        <p class="knb-route-sub">Ready to go live?</p>
      </header>

      <div class="knb-card knb-ship-locked">
        <h2 class="knb-ship-locked__title">🔒 Ship Page Locked</h2>
        <p class="knb-ship-locked__text">All 10 test items must pass before you can access this page.</p>
        <a href="/jt/07-test" class="knb-btn knb-btn--primary" data-nav-link>Go to Test Checklist</a>
      </div>
    `;
  }

  return `
    <header class="knb-page-head">
      <h1 class="knb-route-title">Ship</h1>
      <p class="knb-route-sub">Ready to go live?</p>
    </header>

    <div class="knb-card knb-ship-ready">
      <h2 class="knb-ship-ready__title">✓ All Tests Passed</h2>
      <p class="knb-ship-ready__text">The application is ready to ship. All features have been verified.</p>
      <div class="knb-ship-actions">
        <button type="button" class="knb-btn knb-btn--primary" disabled>Deploy to Production</button>
        <a href="/jt/07-test" class="knb-btn knb-btn--secondary" data-nav-link>Review Test Results</a>
      </div>
    </div>
  `;
}
