"use client";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react/dist/ssr";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

enum CopyState {
  Idle = "idle",
  Copied = "copied",
  Failed = "failed",
}

const RESET_AFTER_MS = 2_500;

/** Copies `text`, and says so for a moment. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const labels: Record<CopyState, string> = { [CopyState.Idle]: label, [CopyState.Copied]: "Copied", [CopyState.Failed]: "Select the text to copy it" };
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
  const Icon = state === CopyState.Copied ? CheckIcon : CopyIcon;
  return (
    <Button onClick={copy}>
      <Icon size={20} />
      <span aria-live="polite">{labels[state]}</span>
    </Button>
  );
}
