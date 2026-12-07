"use client";

import { memo, useCallback } from "react";
import { IconCheck, IconKey } from "@/components/ui/Icons";

type PINInputProps = {
  pinInput: string;
  showPinInput: boolean;
  setShowPinInput: (show: boolean) => void;
  setPinInput: (pin: string) => void;
  setResultMessage: (msg: { type: "success" | "error" | "warning"; title: string; detail: string } | null) => void;
};

const PINInput = memo(function PINInput({
  pinInput,
  showPinInput,
  setShowPinInput,
  setPinInput,
  setResultMessage,
}: PINInputProps) {
  const handlePinChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value.replace(/\D/g, "").slice(0, 6);
      setPinInput(val);
    },
    [setPinInput]
  );

  const handleToggleShow = useCallback(() => {
    setShowPinInput(!showPinInput);
    setResultMessage(null);
  }, [showPinInput, setShowPinInput, setResultMessage]);

  const handleClear = useCallback(() => {
    setPinInput("");
  }, [setPinInput]);

  return (
    <div className="rounded border border-line bg-slate-50/70 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-ink inline-flex items-center gap-1.5">
          <IconKey size={14} className="text-brand" />
          <span>6-digit PIN</span>
        </label>
        {pinInput.length > 0 && (
          <button
            type="button"
            onClick={handleToggleShow}
            className="text-xs text-brand hover:text-brand-hover hover:underline font-medium"
          >
            {showPinInput ? "Hide PIN" : "Show PIN"}
          </button>
        )}
      </div>

      <input
        type={showPinInput ? "text" : "password"}
        maxLength={6}
        inputMode="numeric"
        pattern="[0-9]*"
        placeholder="000000"
        value={pinInput}
        onChange={handlePinChange}
        className="input w-full text-center tracking-[0.45em] text-xl font-mono num font-semibold h-12"
        autoComplete="one-time-code"
      />

      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1 num">
          {pinInput.length === 6 ? (
            <>
              <IconCheck size={13} className="text-signal-okText" />
              <span className="text-signal-okText font-medium">Ready to verify</span>
            </>
          ) : (
            <span>{pinInput.length} / 6 digits entered</span>
          )}
        </span>
        {pinInput.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="text-ink-muted hover:text-red-700 font-medium"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
});

export default PINInput;
