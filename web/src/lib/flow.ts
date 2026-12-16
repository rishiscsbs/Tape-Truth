/** The scan being analysed. Kept in memory: photos are too big for router state. */
import { api, type AnalyzeResponse, type ScanInput, type Zone } from "./api";
import { getSettings } from "./settings";

let pending: ScanInput | null = null;
let retake: AnalyzeResponse | null = null;

export const getPending = () => pending;
export const getRetake = () => retake;
export const setPending = (s: ScanInput | null) => void (pending = s);

function locate(): Promise<{ lat: number; lon: number } | null> {
  if (!getSettings().gps || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((done) =>
    navigator.geolocation.getCurrentPosition(
      (p) => done({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => done(null),
      { timeout: 4000, maximumAge: 60_000 },
    ),
  );
}

/** Build the request from two photos and the current settings. */
export async function prepareScan(frame_a: Blob, frame_f: Blob, plate: string, zone: Zone, demo = false) {
  const captured_at = new Date().toISOString();
  const pos = demo ? null : await locate();
  pending = {
    frame_a, frame_f, plate, zone, captured_at,
    device_profile_id: demo ? null : getSettings().deviceId, // samples were rendered for the default distance
    lat: pos?.lat ?? null, lon: pos?.lon ?? null,
  };
}

/** Analyse the pending scan. Returns the route to show next. */
export async function runPending(input: ScanInput): Promise<string> {
  const res = await api.analyze(input);
  pending = null;
  if (!res.record_id) {
    retake = res;
    return "/retake";
  }
  return `/result/${res.record_id}`;
}

export type DemoKind = "good" | "faded" | "fake";
export const DEMO_PLATES: Record<DemoKind, string> = { good: "TN00DM0001", faded: "TN00DM0002", fake: "TN00DM0003" };
export const isDemo = (plate: string) => Object.values(DEMO_PLATES).includes(plate);

export async function prepareDemo(kind: DemoKind) {
  const load = async (f: string) => {
    const r = await fetch(`/demo/${kind}_${f}.jpg`);
    if (!r.ok) throw new Error("demo image missing");
    return r.blob();
  };
  const [a, f] = await Promise.all([load("a"), load("f")]);
  await prepareScan(a, f, DEMO_PLATES[kind], "rear", true);
}
