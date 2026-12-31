import { ScanStep } from "@/lib/scan-events";
import { scan } from "@/scanner";
import type { ScanOutcome } from "../shared/desktop-api";
import { withLocalWording } from "./local-wording";
import { FolderTooLarge, readFolder } from "./read-folder";

const TOO_LARGE = "This folder is too large to check. Pick the folder of one app, not a folder that holds many.";
const NOTHING_TO_READ = "This folder has no code files that we can read.";
const CANNOT_OPEN = "We could not open this folder. It may have been moved, or your account may not be allowed to read it.";

/** The whole check: reads the folder, runs the same scanner as the site and uses the ready-written explanations. */
export async function scanFolder(folder: string, onStep: (step: ScanStep) => void): Promise<ScanOutcome> {
  onStep(ScanStep.Download);
  try {
    const { files, leftOut } = await readFolder(folder);
    if (!files.size) return { problem: NOTHING_TO_READ };
    onStep(ScanStep.Check);
    return { report: withLocalWording(scan(files)), leftOut };
  } catch (error) {
    if (error instanceof FolderTooLarge) return { problem: TOO_LARGE };
    if (error instanceof Error && "code" in error) return { problem: CANNOT_OPEN };
    throw error;
  }
}
