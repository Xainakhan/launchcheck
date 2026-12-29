import type { ScanEvent } from "@/lib/scan-events";

/** Reads the answer of the scan as it arrives, one line of JSON at a time. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ScanEvent> {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    const lines = (rest + (value ?? "")).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line) as ScanEvent;
    if (done) {
      if (rest) yield JSON.parse(rest) as ScanEvent;
      return;
    }
  }
}
