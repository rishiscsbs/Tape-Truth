/** Typed client for the FastAPI backend (api/routers). */
import { useEffect, useState } from "react";
import { getSettings } from "./settings";

export const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/$/, "");

export type Verdict = "PASS" | "MARGINAL" | "FAIL" | "RETAKE";
export type Confidence = "HIGH" | "MEDIUM" | "LOW";
export type Zone = "rear" | "side" | "front";

export interface Reason {
  code: string;
  message: string;
  params: Record<string, unknown>;
}

export interface Analysis {
  verdict: Verdict;
  confidence: Confidence | null;
  reasons: Reason[];
  ri_tape: number | null;
  ri_p10: number | null;
  ri_tape_abs: number | null;
  counterfeit: boolean;
  tape_colour: string | null;
  visibility_m: number | null;
  coverage: { length_m: number; gaps: { strip: number; start_m: number; len_m: number }[] } | null;
  pose: { distance_m: number; tilt_deg: number } | null;
  strips: { colour: string; length_mm: number; ri: number; ri_p10: number; counterfeit: boolean; bbox: [number, number, number, number] }[];
}

export interface Overlays {
  mask_url: string;
  ri_heatmap_url: string;
}

export interface AnalyzeResponse extends Analysis {
  record_id: string | null;
  verify_url: string | null;
  overlays: Overlays | null;
}

export interface RecordSummary {
  id: string;
  plate: string;
  zone: Zone;
  vehicle_type: string | null;
  captured_at: string;
  received_at: string;
  lat: number | null;
  lon: number | null;
  verdict: Exclude<Verdict, "RETAKE">;
  confidence: Confidence | null;
}

export interface RecordDetail extends RecordSummary {
  result: Analysis;
  images: { frame_a_url: string; frame_f_url: string };
  overlays: Overlays;
  record_hash: string;
  integrity: { signature: boolean; images: boolean; chain: boolean; valid: boolean };
  pdf_url: string;
}

export interface Device {
  id: number;
  model: string;
  flash_gap_mm: number;
  target_distance_m: number;
  gain_correction: number;
}

export interface ScanInput {
  frame_a: Blob;
  frame_f: Blob;
  plate: string;
  zone: Zone;
  device_profile_id: number | null;
  lat: number | null;
  lon: number | null;
  captured_at: string;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
  /** The request never reached the API, so it can be retried later. */
  get offline() {
    return this.status === 0;
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getSettings().token || import.meta.env.VITE_INSPECTOR_TOKEN || "";
  let res: Response;
  try {
    res = await fetch(API_BASE + path, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  } catch {
    throw new ApiError(0, "network");
  }
  if (res.ok) return res;
  const body = await res.text();
  // Gateways (and Vite's proxy, with an empty 500) answer like this when the API is down.
  if ([502, 504].includes(res.status) || (res.status === 500 && !body)) throw new ApiError(0, "network");
  let detail = "";
  try {
    const d = JSON.parse(body).detail;
    detail = typeof d === "string" ? d : d?.[0]?.msg ?? "";
  } catch {
    /* not JSON */
  }
  throw new ApiError(res.status, detail);
}

const json = <T,>(path: string, init?: RequestInit) => request(path, init).then((r) => r.json() as Promise<T>);

export const api = {
  health: () => json<{ status: string; version: string }>("/api/health"),
  analyze(s: ScanInput) {
    const f = new FormData();
    f.set("frame_a", s.frame_a, "frame_a.jpg");
    f.set("frame_f", s.frame_f, "frame_f.jpg");
    for (const k of ["plate", "zone", "device_profile_id", "lat", "lon", "captured_at"] as const)
      if (s[k] !== null) f.set(k, String(s[k]));
    return json<AnalyzeResponse>("/api/analyze", { method: "POST", body: f });
  },
  records: (q: Record<string, string> = {}) => json<RecordSummary[]>(`/api/records?${new URLSearchParams(q)}`),
  record: (id: string) => json<RecordDetail>(`/api/records/${encodeURIComponent(id)}`),
  blob: (url: string) => request(url).then((r) => r.blob()),
  devices: () => json<Device[]>("/api/devices"),
  addDevice: (d: { model: string; flash_gap_mm: number }) =>
    json<Device>("/api/devices", { method: "POST", body: JSON.stringify(d), headers: { "Content-Type": "application/json" } }),
};

/** Public verify page on the address this app was opened from, so a QR works for other phones. */
export const verifyLink = (id: string) => `${API_BASE || location.origin}/verify/${id}`;

export async function downloadPdf(id: string, plate: string) {
  const url = URL.createObjectURL(await api.blob(`/api/records/${id}/pdf`));
  const a = Object.assign(document.createElement("a"), { href: url, download: `tape-truth-${plate}.pdf` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface Loaded<T> {
  data: T | null;
  error: ApiError | null;
  reload: () => void;
}

export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null }>({ data: null, error: null });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, error: null }));
    load().then(
      (data) => live && setState({ data, error: null }),
      (e) => live && setState({ data: null, error: e instanceof ApiError ? e : new ApiError(-1, String(e)) }),
    );
    return () => void (live = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { ...state, reload: () => setN((x) => x + 1) };
}

/** Object URL for an image that needs the Bearer header. */
export function useImage(url: string | null): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!url) return;
    let obj = "";
    let live = true;
    api.blob(url).then((b) => live && setSrc((obj = URL.createObjectURL(b))), () => undefined);
    return () => {
      live = false;
      setSrc(null);
      if (obj) URL.revokeObjectURL(obj);
    };
  }, [url]);
  return src;
}
