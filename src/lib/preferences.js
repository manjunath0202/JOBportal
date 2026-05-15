export const PREFERENCES_KEY = "jobTrackerPreferences";

/** @typedef {{ roleKeywords: string, preferredLocations: string[], preferredMode: string[], experienceLevel: string, skills: string, minMatchScore: number }} SavedPreferences */

const DEFAULTS = {
  roleKeywords: "",
  preferredLocations: [],
  preferredMode: [],
  experienceLevel: "",
  skills: "",
  minMatchScore: 40,
};

function normalizePreferences(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULTS };
  return {
    roleKeywords: typeof raw.roleKeywords === "string" ? raw.roleKeywords : "",
    preferredLocations: Array.isArray(raw.preferredLocations)
      ? raw.preferredLocations.filter((x) => typeof x === "string" && x.trim())
      : [],
    preferredMode: Array.isArray(raw.preferredMode)
      ? raw.preferredMode.filter((m) => ["Remote", "Hybrid", "Onsite"].includes(m))
      : [],
    experienceLevel:
      typeof raw.experienceLevel === "string" &&
      ["Fresher", "0-1", "1-3", "3-5"].includes(raw.experienceLevel)
        ? raw.experienceLevel
        : "",
    skills: typeof raw.skills === "string" ? raw.skills : "",
    minMatchScore:
      typeof raw.minMatchScore === "number" &&
      raw.minMatchScore >= 0 &&
      raw.minMatchScore <= 100
        ? raw.minMatchScore
        : DEFAULTS.minMatchScore,
  };
}

export function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return null;
    return normalizePreferences(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function savePreferences(prefs) {
  const normalized = normalizePreferences(prefs);
  localStorage.setItem(PREFERENCES_KEY, JSON.stringify(normalized));
  return normalized;
}

/** True once the user has saved preferences at least once (key exists). */
export function hasSavedPreferences() {
  return localStorage.getItem(PREFERENCES_KEY) !== null;
}

export function getPreferencesOrDefaults() {
  return loadPreferences() ?? { ...DEFAULTS };
}

export const LOCATION_OPTIONS = [
  "Bangalore",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Mumbai",
  "Gurgaon",
  "Noida",
  "Kolkata",
  "Ahmedabad",
  "Remote (India)",
];
