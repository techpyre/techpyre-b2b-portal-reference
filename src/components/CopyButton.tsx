"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text, label = "Copia JSON" }: { text: string; label?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={async () => {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        try {
          await navigator.clipboard.writeText(text);
          setStatus("copied");
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            setStatus("idle");
          }, 1_600);
        } catch {
          setStatus("error");
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            setStatus("idle");
          }, 2_000);
        }
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded border border-control-border bg-panel px-2.5 text-xs text-muted hover:border-fg hover:text-fg"
    >
      {status === "copied" ? <Check aria-hidden className="size-3.5 text-ok" /> : <Copy aria-hidden className="size-3.5" />}
      <span>{status === "copied" ? "Copiato" : status === "error" ? "Copia non riuscita" : label}</span>
      <span role="status" className="sr-only">
        {status === "copied" ? "Copiato negli appunti" : status === "error" ? "Impossibile copiare negli appunti" : ""}
      </span>
    </button>
  );
}
