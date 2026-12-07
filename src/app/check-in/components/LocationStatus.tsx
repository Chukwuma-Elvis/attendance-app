"use client";

import { memo, useCallback, useMemo } from "react";
import { IconBan, IconCheckCircle, IconMapPin, IconRefresh } from "@/components/ui/Icons";

type LocationStatusProps = {
  location: { lat: number; lng: number; accuracy: number } | null;
  locating: boolean;
  permissionDenied: boolean;
  locationError: string | null;
  isInsideGeofence: boolean | null;
  distanceToVenue: number | null;
  venueName: string;
  venueRadiusMeters: number;
  onRequestLocation: () => void;
};

const LocationStatus = memo(function LocationStatus({
  location,
  locating,
  permissionDenied,
  isInsideGeofence,
  distanceToVenue,
  venueName,
  venueRadiusMeters,
  onRequestLocation,
}: LocationStatusProps) {
  const locationMessage = useMemo(() => {
    if (permissionDenied) {
      return {
        title: "Location access denied",
        detail: "GPS verification is required to confirm workplace presence before check-in.",
      };
    }
    if (locating) {
      return {
        title: "Acquiring GPS location...",
        detail: "Allow location access if your browser prompts for permission.",
      };
    }
    if (!location && !permissionDenied) {
      return {
        title: "Location confirmation required",
        detail: "Confirm your current position to unlock check-in at the workplace venue.",
      };
    }
    if (isInsideGeofence === false && distanceToVenue !== null) {
      return {
        title: "Outside workplace radius",
        detail: `You are ${distanceToVenue}m from ${venueName}. Allowed radius is ${venueRadiusMeters}m.`,
      };
    }
    return null;
  }, [permissionDenied, locating, location, isInsideGeofence, distanceToVenue, venueName, venueRadiusMeters]);

  const geofenceDisplay = useMemo(() => {
    if (!location) return null;
    const distanceColor =
      isInsideGeofence === true
        ? "bg-emerald-100 text-emerald-900 border-emerald-200"
        : "bg-red-100 text-red-900 border-red-200";
    return (
      <span className={`text-[11px] font-mono num px-2 py-0.5 rounded border font-medium ${distanceColor}`}>
        {distanceToVenue !== null ? `${distanceToVenue}m / ${venueRadiusMeters}m max` : "Confirmed"}
      </span>
    );
  }, [location, isInsideGeofence, distanceToVenue, venueRadiusMeters]);

  const handleLocationClick = useCallback(() => {
    onRequestLocation();
  }, [onRequestLocation]);

  if (!location && !locating && !permissionDenied && !locationMessage) {
    return (
      <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-2">
        <div className="flex items-center gap-1.5 font-semibold text-amber-900">
          <IconMapPin size={15} />
          <span>Location confirmation required</span>
        </div>
        <button type="button" onClick={handleLocationClick} className="btn-primary w-full text-xs">
          <IconMapPin size={14} />
          <span>Confirm location</span>
        </button>
      </div>
    );
  }

  if (permissionDenied) {
    return (
      <div className="rounded border border-red-200 bg-red-50 p-3.5 text-xs text-red-950 space-y-2.5">
        <div className="flex items-center gap-2 font-semibold text-red-800">
          <IconBan size={15} />
          <span>{locationMessage?.title || "Location access denied"}</span>
        </div>
        <p className="text-red-800 leading-relaxed">{locationMessage?.detail}</p>
        <button type="button" onClick={handleLocationClick} className="btn-danger w-full text-xs">
          <IconRefresh size={14} />
          <span>Check location permission again</span>
        </button>
      </div>
    );
  }

  if (locating) {
    return (
      <div className="rounded border border-line bg-slate-50 p-3 text-xs text-ink flex items-center gap-2.5">
        <IconRefresh size={15} className="animate-spin text-brand" />
        <div>
          <p className="font-medium">{locationMessage?.title || "Acquiring GPS location..."}</p>
          <p className="text-[11px] text-ink-muted">Allow location access if your browser prompts for permission.</p>
        </div>
      </div>
    );
  }

  if (location && isInsideGeofence) {
    return (
      <div className="rounded border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-950 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 font-semibold">
          <span className="inline-flex items-center gap-1.5 text-emerald-900">
            <IconCheckCircle size={15} className="text-signal-okText" />
            <span>Within workplace radius</span>
          </span>
          {geofenceDisplay}
        </div>
        <p className="text-[11px] text-emerald-800 num">
          GPS verified (accuracy ±{Math.round(location.accuracy)}m).
        </p>
      </div>
    );
  }

  return null;
});

export default LocationStatus;
