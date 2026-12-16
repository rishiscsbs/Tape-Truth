/** Per-phone preferences kept in localStorage. */
export interface Settings {
  token: string; // overrides VITE_INSPECTOR_TOKEN when set
  gps: boolean;
  deviceId: number | null;
  targetM: number; // of the chosen device profile, for on-screen guidance
  onboarded: boolean;
}

const KEY = "settings";
const DEFAULTS: Settings = { token: "", gps: false, deviceId: null, targetM: 2, onboarded: false };

export function getSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(patch: Partial<Settings>) {
  localStorage.setItem(KEY, JSON.stringify({ ...getSettings(), ...patch }));
}
