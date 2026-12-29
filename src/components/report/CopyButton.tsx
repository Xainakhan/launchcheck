"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

enum CopyState {
  Idle = "idle",
  Copied = "copied",
  Failed = "failed",
}

const LABELS: Record<CopyState, string> = {
  [CopyState.Idle]: "Copy prompt",
  [CopyState.Copied]: "Copied",
  [CopyState.Failed]: "Select the text to copy it",
};
const RESET_AFTER_MS = 2_500;

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState(CopyState.Idle);
  useEffect(() => {
    if (state === CopyState.Idle) return;
    const timer = setTimeout(() => setState(CopyState.Idle), RESET_AFTER_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setState(CopyState.Copied),
      () => setState(CopyState.Failed),
    );
  return (
    <Button onClick={copy}>
      <span aria-live="polite">{LABELS[state]}</span>
    </Button>
  );
}
