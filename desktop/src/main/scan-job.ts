import { Worker } from "node:worker_threads";
import type { ScanStep } from "@/lib/scan-events";
import type { ScanOutcome } from "../shared/desktop-api";
import type { WorkerMessage } from "./scan-worker";

const FAILED: ScanOutcome = { problem: "Something went wrong during the check. Please try again." };

/** Runs one check at a time on its own thread, so the window keeps responding and Cancel works at once. */
export class ScanJob {
  private worker: Worker | null = null;

  start(folder: string, onStep: (step: ScanStep) => void): Promise<ScanOutcome> {
    this.cancel();
    const worker = new Worker(new URL("./scan-worker.js", import.meta.url), { workerData: folder });
    this.worker = worker;
    return new Promise((resolve) => {
      worker.on("message", (message: WorkerMessage) => {
        if ("step" in message) return onStep(message.step);
        resolve(message.outcome);
        void worker.terminate();
      });
      worker.on("error", () => resolve(FAILED));
      // After an answer or an error this changes nothing, so it only counts for a cancelled check.
      worker.on("exit", () => {
        if (this.worker === worker) this.worker = null;
        resolve({ cancelled: true });
      });
    });
  }

  cancel(): void {
    void this.worker?.terminate();
    this.worker = null;
  }
}
