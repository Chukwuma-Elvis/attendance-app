"use client";

import { memo, useCallback } from "react";
import { IconCheckCircle, IconLogOut } from "@/components/ui/Icons";

type CheckActionButtonsProps = {
  canCheckIn: boolean;
  canCheckOut: boolean;
  processing: boolean;
  authMode: "BIOMETRIC" | "PIN";
  handlePinCheckAction: (action: "CHECK_IN" | "CHECK_OUT") => Promise<void>;
  handleCheckAction: (action: "CHECK_IN" | "CHECK_OUT") => Promise<void>;
  isCheckInTimeActive: boolean;
  isCheckOutTimeActive: boolean;
  checkInTimeNotice: string;
  checkOutTimeNotice: string;
  hasConfirmedLocation: boolean;
  isInsideGeofence: boolean | null;
  distanceToVenue: number | null;
};

const CheckActionButtons = memo(function CheckActionButtons({
  canCheckIn,
  canCheckOut,
  processing,
  authMode,
  handlePinCheckAction,
  handleCheckAction,
  isCheckInTimeActive,
  isCheckOutTimeActive,
  checkInTimeNotice,
  checkOutTimeNotice,
  hasConfirmedLocation,
  isInsideGeofence,
  distanceToVenue,
}: CheckActionButtonsProps) {
  const isPinMode = authMode === "PIN";

  const getButtonLabel = useCallback(
    (action: "CHECK_IN" | "CHECK_OUT") => {
      return processing ? "Verifying..." : action === "CHECK_IN" ? "Check in" : "Check out";
    },
    [processing]
  );

  const handleClick = useCallback(
    (action: "CHECK_IN" | "CHECK_OUT") => {
      if (isPinMode) {
        handlePinCheckAction(action);
      } else {
        handleCheckAction(action);
      }
    },
    [isPinMode, handlePinCheckAction, handleCheckAction]
  );

  const getCheckInDetail = useCallback(() => {
    if (!hasConfirmedLocation) return "Confirm location";
    if (isInsideGeofence === false) return `${distanceToVenue}m away (out of range)`;
    return !isCheckInTimeActive ? checkInTimeNotice : "Record arrival";
  }, [hasConfirmedLocation, isInsideGeofence, distanceToVenue, isCheckInTimeActive, checkInTimeNotice]);

  const getCheckOutDetail = useCallback(() => {
    if (!hasConfirmedLocation) return "Confirm location";
    if (isInsideGeofence === false) return `${distanceToVenue}m away (out of range)`;
    return !isCheckOutTimeActive ? checkOutTimeNotice : "Record departure";
  }, [hasConfirmedLocation, isInsideGeofence, distanceToVenue, isCheckOutTimeActive, checkOutTimeNotice]);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <button
        type="button"
        onClick={() => handleClick("CHECK_IN")}
        disabled={!canCheckIn}
        className="btn-primary py-3 min-h-[72px] flex-col gap-1"
      >
        <IconCheckCircle size={18} />
        <span className="text-sm font-semibold">{getButtonLabel("CHECK_IN")}</span>
        <span className="text-[11px] font-normal opacity-90 truncate max-w-full px-1 text-center">
          {getCheckInDetail()}
        </span>
      </button>

      <button
        type="button"
        onClick={() => handleClick("CHECK_OUT")}
        disabled={!canCheckOut}
        className="btn-secondary border-ink/30 text-ink py-3 min-h-[72px] flex-col gap-1"
      >
        <IconLogOut size={18} />
        <span className="text-sm font-semibold">{getButtonLabel("CHECK_OUT")}</span>
        <span className="text-[11px] font-normal text-ink-muted truncate max-w-full px-1 text-center">
          {getCheckOutDetail()}
        </span>
      </button>
    </div>
  );
});

export default CheckActionButtons;
