/** Offline scan queue in IndexedDB (FR-22). Original capture times are kept. */
import { openDB, type DBSchema } from "idb";
import { useSyncExternalStore } from "react";
import { api, ApiError, type Reason, type ScanInput, type Verdict } from "./api";

export interface QueuedScan extends ScanInput {
  id: number;
  status: "waiting" | "retake" | "failed"; // retake / failed need the inspector
  reasons: Reason[];
}

interface Schema extends DBSchema {
  scans: { key: number; value: Omit<QueuedScan, "id"> & { id?: number } };
}

const db = () => openDB<Schema>("tape-truth", 1, { upgrade: (d) => void d.createObjectStore("scans", { keyPath: "id", autoIncrement: true }) });

let items: QueuedScan[] = [];
const listeners = new Set<() => void>();

async function refresh() {
  items = (await (await db()).getAll("scans")) as QueuedScan[];
  listeners.forEach((f) => f());
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}

export const useQueue = () => useSyncExternalStore(subscribe, () => items);

export async function enqueue(scan: ScanInput) {
  await (await db()).add("scans", { ...scan, status: "waiting", reasons: [] });
  await refresh();
}

export async function discard(id: number) {
  await (await db()).delete("scans", id);
  await refresh();
}

type OnSynced = (plate: string, verdict: Verdict) => void;

async function run(onSynced: OnSynced): Promise<boolean> {
  await refresh();
  const d = await db();
  for (const s of items.filter((x) => x.status === "waiting")) {
    const { id, status: _s, reasons: _r, ...scan } = s;
    try {
      const res = await api.analyze(scan);
      if (res.record_id) await d.delete("scans", id);
      else await d.put("scans", { ...s, status: "retake", reasons: res.reasons });
      onSynced(scan.plate, res.verdict);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(-1, "");
      // Only a rejected scan is final. Offline, bad token or a server fault: keep it and try later.
      if (![413, 422].includes(err.status)) return false;
      await d.put("scans", { ...s, status: "failed", reasons: [{ code: "", message: err.message, params: {} }] });
    } finally {
      await refresh();
    }
  }
  return true;
}

/** Send waiting scans in order. False if some are still waiting. One tab at a time, so none is sent twice. */
export async function syncQueue(onSynced: OnSynced): Promise<boolean> {
  if (!navigator.locks) return run(onSynced);
  return navigator.locks.request("sync-queue", { ifAvailable: true }, (lock) => (lock ? run(onSynced) : true));
}
