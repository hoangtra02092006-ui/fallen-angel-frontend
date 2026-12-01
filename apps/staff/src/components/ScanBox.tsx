import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@fa/ui";

export type ScanResult = { tone: "ok" | "error"; text: ReactNode } | null;

/**
 * Ô quét mã: máy quét cầm tay gõ như bàn phím rồi Enter; nhập tay dự phòng.
 * onScan trả về kết quả hiển thị dưới ô (xanh / đỏ). Ô tự xóa và giữ focus sau mỗi lần quét.
 */
export function ScanBox({
  label,
  placeholder = "Quét hoặc gõ mã, Enter",
  onScan,
  disabled,
  autoFocus = true,
  extra,
}: {
  label: string;
  placeholder?: string;
  onScan: (value: string) => Promise<ScanResult> | ScanResult;
  disabled?: boolean;
  autoFocus?: boolean;
  extra?: ReactNode;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanResult>(null);

  useEffect(() => {
    if (autoFocus && !disabled) ref.current?.focus();
  }, [autoFocus, disabled]);

  async function submit() {
    const v = value.trim();
    if (!v || busy) return;
    setBusy(true);
    try {
      setResult(await onScan(v));
      setValue("");
    } finally {
      setBusy(false);
      ref.current?.focus();
    }
  }

  return (
    <div className="scan">
      <label className="label" htmlFor={id}>{label}</label>
      <div className={`scan__box${result ? (result.tone === "ok" ? " is-ok" : " is-error") : ""}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path d="M4 6v12M7 6v12M10 6v12M14 6v12M16 6v12M20 6v12" /></svg>
        <input
          ref={ref}
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={value}
          disabled={disabled || busy}
          aria-describedby={result ? `${id}-r` : undefined}
          aria-invalid={result?.tone === "error" || undefined}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
        />
        <Button variant="secondary" size="sm" onClick={() => void submit()} disabled={disabled || !value.trim()} loading={busy}>
          Nhập
        </Button>
      </div>
      {extra}
      {result && (
        <p id={`${id}-r`} className={`scan-result is-${result.tone}`} role={result.tone === "error" ? "alert" : "status"}>
          {result.text}
        </p>
      )}
    </div>
  );
}
