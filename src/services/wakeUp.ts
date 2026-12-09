import { API_BASE_URL } from "./api";

export type WakeUpStatus = "pending" | "ready" | "unavailable";

const WAKE_TIMEOUT_MS = 90_000;
let wakePromise: Promise<boolean> | null = null;

async function requestPing(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WAKE_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/ping`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function wakeUpApi(force = false): Promise<boolean> {
  if (force || !wakePromise) {
    wakePromise = requestPing().finally(() => {
      wakePromise = null;
    });
  }
  return wakePromise;
}
