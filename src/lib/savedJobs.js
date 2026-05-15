const SAVED_KEY = "jobTrackerSavedIds";

export function getSavedJobIds() {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function setSavedJobIds(ids) {
  localStorage.setItem(SAVED_KEY, JSON.stringify([...new Set(ids)]));
}

export function isJobSaved(id) {
  return getSavedJobIds().includes(id);
}

export function toggleSavedJob(id) {
  const ids = getSavedJobIds();
  const idx = ids.indexOf(id);
  if (idx >= 0) ids.splice(idx, 1);
  else ids.push(id);
  setSavedJobIds(ids);
  return idx < 0;
}
