/**
 * Test Checklist Storage Module
 * Manages persistence of test checklist status across sessions
 */

const TEST_CHECKLIST_KEY = "jobTrackerTestChecklist";

export const TEST_ITEMS = [
  { id: "prefs_persist", label: "Preferences persist after refresh", tip: "Set preferences, refresh page, verify they're still there" },
  { id: "match_score", label: "Match score calculates correctly", tip: "Compare displayed scores with expected values based on preferences" },
  { id: "matches_toggle", label: "\"Show only matches\" toggle works", tip: "Toggle the checkbox on/off and verify job list filters accordingly" },
  { id: "save_job", label: "Save job persists after refresh", tip: "Save a job, refresh page, verify it's still saved" },
  { id: "apply_tab", label: "Apply opens in new tab", tip: "Click Apply and confirm it opens a new browser tab" },
  { id: "status_persist", label: "Status update persists after refresh", tip: "Update a job status, refresh, verify the change persists" },
  { id: "status_filter", label: "Status filter works correctly", tip: "Filter jobs by status and verify only matching jobs appear" },
  { id: "digest_gen", label: "Digest generates top 10 by score", tip: "Generate digest and verify it contains top 10 matching jobs" },
  { id: "digest_persist", label: "Digest persists for the day", tip: "Generate digest, refresh, verify it's still there (same day)" },
  { id: "no_console", label: "No console errors on main pages", tip: "Open DevTools Console and check main pages for errors" },
];

export function loadTestChecklist() {
  try {
    const data = localStorage.getItem(TEST_CHECKLIST_KEY);
    if (!data) return {};
    return JSON.parse(data);
  } catch {
    return {};
  }
}

export function saveTestChecklist(checklist) {
  try {
    localStorage.setItem(TEST_CHECKLIST_KEY, JSON.stringify(checklist));
  } catch {
    console.error("Failed to save test checklist");
  }
}

export function toggleTestItem(itemId) {
  const checklist = loadTestChecklist();
  checklist[itemId] = !checklist[itemId];
  saveTestChecklist(checklist);
  return checklist;
}

export function getTestItemStatus(itemId) {
  const checklist = loadTestChecklist();
  return checklist[itemId] || false;
}

export function getPassedCount() {
  const checklist = loadTestChecklist();
  return TEST_ITEMS.filter((item) => checklist[item.id]).length;
}

export function allTestsPassed() {
  return getPassedCount() === TEST_ITEMS.length;
}

export function resetTestChecklist() {
  localStorage.removeItem(TEST_CHECKLIST_KEY);
}
