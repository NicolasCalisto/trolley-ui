import type { WakeUpStatus } from "./wakeUp";
import { wakeUpApi } from "./wakeUp";

let status: WakeUpStatus = "pending";
const listeners = new Set<(next: WakeUpStatus) => void>();
let started = false;

function publish(next: WakeUpStatus) {
  status = next;
  listeners.forEach((listener) => listener(next));
}

export function startWakeUp(): void {
  if (started) return;
  started = true;
  wakeUpApi().then((ok) => publish(ok ? "ready" : "unavailable"));
}

export function getWakeUpStatus(): WakeUpStatus {
  return status;
}

export function subscribeWakeUp(
  listener: (next: WakeUpStatus) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function ensureWakeUp(): Promise<boolean> {
  if (status === "ready") return true;
  if (status === "unavailable") {
    const ok = await wakeUpApi(true);
    publish(ok ? "ready" : "unavailable");
    return ok;
  }
  const ok = await wakeUpApi();
  publish(ok ? "ready" : "unavailable");
  return ok;
}
