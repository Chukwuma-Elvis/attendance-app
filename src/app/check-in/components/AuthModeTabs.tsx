"use client";

import { memo, useCallback } from "react";
import { IconFingerprint, IconKey } from "@/components/ui/Icons";

type AuthModeTabsProps = {
  authMode: "BIOMETRIC" | "PIN";
  setAuthMode: (mode: "BIOMETRIC" | "PIN") => void;
  pinCheckInAllowed: boolean;
};

const AuthModeTabs = memo(function AuthModeTabs({
  authMode,
  setAuthMode,
  pinCheckInAllowed,
}: AuthModeTabsProps) {
  const handleBiometricClick = useCallback(() => {
    setAuthMode("BIOMETRIC");
  }, [setAuthMode]);

  const handlePinClick = useCallback(() => {
    setAuthMode("PIN");
  }, [setAuthMode]);

  if (!pinCheckInAllowed) {
    return null;
  }

  return (
    <div className="inline-flex bg-slate-100 p-0.5 rounded border border-line text-xs">
      <button
        type="button"
        onClick={handleBiometricClick}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
          authMode === "BIOMETRIC"
            ? "bg-surface text-ink border border-line"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        <IconFingerprint size={14} />
        <span>Biometric</span>
      </button>
      <button
        type="button"
        onClick={handlePinClick}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
          authMode === "PIN"
            ? "bg-surface text-brand border border-line"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        <IconKey size={14} />
        <span>6-digit PIN</span>
      </button>
    </div>
  );
});

export default AuthModeTabs;
