import { parentPort, workerData } from "node:worker_threads";
import type { ScanStep } from "@/lib/scan-events";
import type { ScanOutcome } from "../shared/desktop-api";
import { scanFolder } from "./scan-folder";

export type WorkerMessage = { step: ScanStep } | { outcome: ScanOutcome };

const send = (message: WorkerMessage) => parentPort!.postMessage(message);
send({ outcome: await scanFolder(workerData as string, (step) => send({ step })) });
