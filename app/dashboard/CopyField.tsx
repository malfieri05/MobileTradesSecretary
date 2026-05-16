"use client";

import { useCallback, useState } from "react";
import styles from "./dashboard.module.css";

type Props = {
  label: string;
  value: string;
};

export function CopyField({ label, value }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "err">("idle");

  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("err");
      setTimeout(() => setState("idle"), 2500);
    }
  }, [value]);

  return (
    <div className={styles.copyBlock}>
      <div className={styles.copyLabel}>{label}</div>
      <div className={styles.copyRow}>
        <code className={styles.copyCode}>{value}</code>
        <button type="button" className={styles.copyBtn} onClick={onCopy}>
          {state === "copied" ? "Copied" : state === "err" ? "Copy failed" : "Copy"}
        </button>
      </div>
    </div>
  );
}
