"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { startRegistration, startAuthentication } from "@simplewebauthn/browser";
import { isTimeInWindow, isOvernightDepartment } from "@/lib/geo";
import {
  IconAlertTriangle,
  IconBan,
  IconCheck,
  IconCheckCircle,
  IconClock,
  IconFingerprint,
  IconKey,
  IconLock,
  IconLogOut,
  IconMapPin,
  IconMoon,
  IconRefresh,
  IconShieldCheck,
} from "@/components/ui/Icons";
import EmployeeMonthHistory from "./components/EmployeeMonthHistory";

type DepartmentInfo = {
  id: string;
  name: string;
  venueName: string;
  hasVenueLocation: boolean;
  venueLatitude: number | null;
  venueLongitude: number | null;
  venueRadiusMeters: number;
  shifts: {
    checkInStart: string;
    checkInCutoff: string;
    checkInEnd: string;
    checkOutStart: string;
    checkOutEnd: string;
  };
  employees: Array<{
    id: string;
    name: string;
    role?: string;
    workingDays: number[];
    hasBiometricsRegistered: boolean;
    biometricResetRequested: boolean;
    biometricResetAllowed: boolean;
    pinCheckInAllowed?: boolean;
    customShifts?: {
      checkInStart: string;
      checkInCutoff: string;
      checkInEnd: string;
      checkOutStart: string;
      checkOutEnd: string;
    } | null;
  }>;
};

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export default function MobileCheckInPage() {
  const [departments, setDepartments] = useState<DepartmentInfo[]>([]);
  const [loading, setLoading] = useState(true);

  // Selections
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");

  // Location state
  const [location, setLocation] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Status feedback
  const [processing, setProcessing] = useState(false);
  const [resultMessage, setResultMessage] = useState<{
    type: "success" | "error" | "warning";
    title: string;
    detail: string;
  } | null>(null);

  // Authentication mode for PIN-permitted employees
  const [authMode, setAuthMode] = useState<"BIOMETRIC" | "PIN">("BIOMETRIC");
  const [pinInput, setPinInput] = useState<string>("");
  const [showPinInput, setShowPinInput] = useState<boolean>(false);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  // Live clock
  const [currentTime, setCurrentTime] = useState("");
  const [currentHM, setCurrentHM] = useState("");

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      setCurrentHM(`${hh}:${mm}`);
    }
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  async function loadDepartments(showLoading = false) {
    if (showLoading) setLoading(true);
    try {
      const res = await fetch("/api/check-in/departments", {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" },
      });
      if (res.ok) {
        const data: DepartmentInfo[] = await res.json();
        setDepartments(data);
        if (data.length > 0 && !selectedDeptId) {
          setSelectedDeptId(data[0].id);
        }
      }
    } catch (e) {
      console.error("Failed to load departments:", e);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    loadDepartments(true);
    const onFocus = () => loadDepartments(false);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // Request & confirm GPS coordinates
  function requestLocation(): Promise<{ lat: number; lng: number; accuracy: number }> {
    return new Promise((resolve, reject) => {
      if (typeof window === "undefined" || !navigator.geolocation) {
        const err = "Geolocation is not supported on this browser or device.";
        setLocationError(err);
        setPermissionDenied(true);
        return reject(new Error(err));
      }

      setLocating(true);
      setLocationError(null);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          setLocation(loc);
          setLocationError(null);
          setPermissionDenied(false);
          setLocating(false);
          resolve(loc);
        },
        (err) => {
          setLocating(false);
          setLocation(null);
          let msg = "Could not confirm location.";
          if (err.code === err.PERMISSION_DENIED) {
            msg = "Location access was denied. You must grant location permission to check in.";
            setPermissionDenied(true);
          } else if (err.code === err.POSITION_UNAVAILABLE) {
            msg = "Location unavailable. Please ensure device GPS / Location Services is turned ON.";
          } else if (err.code === err.TIMEOUT) {
            msg = "Location request timed out. Please tap retry to confirm location.";
          }
          setLocationError(msg);
          reject(new Error(msg));
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }

  // Automatically prompt/confirm location as soon as portal opens
  useEffect(() => {
    if (typeof window !== "undefined" && navigator.geolocation) {
      requestLocation().catch(() => {
        // Error state handled inside requestLocation
      });
    }
  }, []);

  // When an employee is chosen, ensure location is actively confirmed
  useEffect(() => {
    if (selectedEmpId && !location && !locating && !permissionDenied) {
      requestLocation().catch(() => {});
    }
  }, [selectedEmpId]);

  // Selected department & employee objects
  const activeDept = departments.find((d) => d.id === selectedDeptId);
  const activeEmp = activeDept?.employees.find((e) => e.id === selectedEmpId);

  // Automatically reset PIN and select appropriate auth mode when employee changes
  useEffect(() => {
    setPinInput("");
    setShowPinInput(false);
    if (activeEmp?.pinCheckInAllowed) {
      if (!activeEmp.hasBiometricsRegistered) {
        setAuthMode("PIN");
      }
    } else {
      setAuthMode("BIOMETRIC");
    }
  }, [selectedEmpId, activeEmp?.pinCheckInAllowed, activeEmp?.hasBiometricsRegistered]);

  // Auto-poll when employee is waiting for admin approval
  useEffect(() => {
    if (!activeEmp?.biometricResetRequested) return;
    const interval = setInterval(() => {
      loadDepartments(false);
    }, 3000);
    return () => clearInterval(interval);
  }, [activeEmp?.biometricResetRequested]);

  // Server-verified geofencing state (Option B: zero coordinate leakage to client)
  const [geofenceStatus, setGeofenceStatus] = useState<{
    hasVenueLocation: boolean;
    isInsideGeofence: boolean;
    distanceMeters: number | null;
    allowedRadiusMeters: number | null;
    verifying: boolean;
  } | null>(null);

  // Proximity pre-flight check when activeDept or location updates
  useEffect(() => {
    if (!activeDept || !location) {
      setGeofenceStatus(null);
      return;
    }

    if (!activeDept.hasVenueLocation) {
      setGeofenceStatus({
        hasVenueLocation: false,
        isInsideGeofence: true,
        distanceMeters: null,
        allowedRadiusMeters: activeDept.venueRadiusMeters || null,
        verifying: false,
      });
      return;
    }

    let isMounted = true;
    setGeofenceStatus((prev) => (prev ? { ...prev, verifying: true } : {
      hasVenueLocation: true,
      isInsideGeofence: false,
      distanceMeters: null,
      allowedRadiusMeters: null,
      verifying: true,
    }));

    fetch("/api/check-in/location-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        departmentId: activeDept.id,
        latitude: location.lat,
        longitude: location.lng,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !data) return;
        setGeofenceStatus({
          hasVenueLocation: Boolean(data.hasVenueLocation),
          isInsideGeofence: Boolean(data.isInsideGeofence),
          distanceMeters: typeof data.distanceMeters === "number" ? data.distanceMeters : null,
          allowedRadiusMeters: typeof data.allowedRadiusMeters === "number" ? data.allowedRadiusMeters : null,
          verifying: false,
        });
      })
      .catch((err) => {
        console.error("Location proximity pre-flight error:", err);
        if (isMounted) {
          setGeofenceStatus((prev) => (prev ? { ...prev, verifying: false } : null));
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeDept?.id, activeDept?.hasVenueLocation, location?.lat, location?.lng]);

  const distanceToVenue: number | null = geofenceStatus?.distanceMeters ?? null;
  const isInsideGeofence: boolean | null = geofenceStatus ? geofenceStatus.isInsideGeofence : null;
  const isVerifyingLocation: boolean = geofenceStatus?.verifying ?? false;

  // Shift time window evaluations (using local device clock)
  const nowHM =
    currentHM ||
    `${String(new Date().getHours()).padStart(2, "0")}:${String(
      new Date().getMinutes()
    ).padStart(2, "0")}`;

  // Use employee's custom shift if configured, otherwise fallback to department default shifts
  const effectiveShifts = activeEmp?.customShifts || activeDept?.shifts;

  const isOvernight = effectiveShifts
    ? isOvernightDepartment({
        checkInStart: effectiveShifts.checkInStart,
        checkInEnd: effectiveShifts.checkInEnd,
        checkOutStart: effectiveShifts.checkOutStart,
        checkOutEnd: effectiveShifts.checkOutEnd,
      })
    : false;

  const isCheckInTimeActive = effectiveShifts
    ? isTimeInWindow(nowHM, effectiveShifts.checkInStart, effectiveShifts.checkInEnd)
    : false;

  const isCheckOutTimeActive = effectiveShifts
    ? isTimeInWindow(nowHM, effectiveShifts.checkOutStart, effectiveShifts.checkOutEnd)
    : false;

  const checkInTimeNotice = isCheckInTimeActive
    ? `Open until ${effectiveShifts?.checkInEnd}`
    : `Opens at ${effectiveShifts?.checkInStart}`;

  const checkOutTimeNotice = isCheckOutTimeActive
    ? `Open until ${effectiveShifts?.checkOutEnd}`
    : `Opens at ${effectiveShifts?.checkOutStart}${isOvernight ? " (Next Morning)" : ""}`;

  // Location MUST be granted and confirmed before check-in or check-out is allowed
  const hasConfirmedLocation = location !== null && !locating && !permissionDenied;
  const isLocationInside = hasConfirmedLocation && isInsideGeofence === true;

  const canCheckIn = isLocationInside && isCheckInTimeActive && !processing;
  const canCheckOut = isLocationInside && isCheckOutTimeActive && !processing;
  const canCheckInWithPin = canCheckIn && pinInput.length === 6;
  const canCheckOutWithPin = canCheckOut && pinInput.length === 6;

  // 1. Biometric Registration (Passkey enrollment)
  async function handleRegisterBiometrics() {
    if (!activeEmp) return;
    setProcessing(true);
    setResultMessage(null);

    try {
      // 1. Fetch registration challenge options
      const optRes = await fetch("/api/biometrics/register-options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: activeEmp.id }),
      });

      const options = await optRes.json();
      if (!optRes.ok) throw new Error(options.error || "Failed to start registration.");

      // 2. Prompt device biometrics (Face ID, Touch ID, Android Biometric)
      const regResponse = await startRegistration(options);

      // 3. Verify on server and save credential
      const verifyRes = await fetch("/api/biometrics/register-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: activeEmp.id,
          response: regResponse,
          deviceName: navigator.userAgent.includes("iPhone")
            ? "Apple iPhone Biometrics"
            : navigator.userAgent.includes("Android")
            ? "Android Phone Biometrics"
            : "Smartphone Biometrics",
        }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(verifyData.error || "Biometric registration failed.");

      setResultMessage({
        type: "success",
        title: "Biometrics registered",
        detail: "Your device is now paired. You can check in and check out using Face ID / Fingerprint.",
      });

      // Refresh list to update employee badge
      loadDepartments();
    } catch (err: any) {
      console.error(err);
      setResultMessage({
        type: "error",
        title: "Registration Error",
        detail: err.message || "Failed to register biometrics.",
      });
    } finally {
      setProcessing(false);
    }
  }

  // Request admin authorization to change biometric device
  async function handleRequestBiometricReset() {
    if (!activeEmp) return;
    setProcessing(true);
    setResultMessage(null);

    try {
      const res = await fetch("/api/biometrics/request-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: activeEmp.id }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit biometric change request.");

      setResultMessage({
        type: "success",
        title: "Device change requested",
        detail:
          data.message ||
          "Your request to change biometric devices has been submitted for administrator review.",
      });

      // Refresh list to update employee badge and pending status
      loadDepartments();
    } catch (err: any) {
      console.error(err);
      setResultMessage({
        type: "error",
        title: "Request Error",
        detail: err.message || "Failed to submit biometric change request.",
      });
    } finally {
      setProcessing(false);
    }
  }

  // 2. Biometric Check-In or Check-Out
  async function handleCheckAction(action: "CHECK_IN" | "CHECK_OUT") {
    if (!activeEmp) return;
    setResultMessage(null);

    // Step A: Strictly confirm and acquire location
    let coords = location;
    if (!coords) {
      setProcessing(true);
      try {
        coords = await requestLocation();
      } catch (err: any) {
        setProcessing(false);
        setResultMessage({
          type: "error",
          title: "Location Access Required",
          detail:
            "Check-in was blocked because location access is required. Please grant location permissions in your browser.",
        });
        return;
      }
    }

    if (!coords) {
      setResultMessage({
        type: "error",
        title: "Location Access Required",
        detail: "Check-in was blocked: Physical location could not be confirmed.",
      });
      return;
    }

    // Step B: Verify geofence before proceeding
    if (geofenceStatus && geofenceStatus.isInsideGeofence === false) {
      setResultMessage({
        type: "error",
        title: "Outside Workplace Venue",
        detail: `Check-in blocked: You are ${geofenceStatus.distanceMeters ?? "too far"}m away from ${
          activeDept?.venueName || "the venue"
        }. Maximum allowed radius is ${geofenceStatus.allowedRadiusMeters ?? activeDept?.venueRadiusMeters}m.`,
      });
      return;
    }

    setProcessing(true);
    try {
      // Step C: Generate WebAuthn challenge
      const optRes = await fetch("/api/biometrics/auth-options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: activeEmp.id }),
      });

      const options = await optRes.json();
      if (!optRes.ok) throw new Error(options.error || "Failed to start biometric authentication.");

      // Step D: Trigger phone biometric prompt (Face ID / Fingerprint)
      const authResponse = await startAuthentication(options);

      // Step E: Submit verification + location + local client time to check-in endpoint
      const dNow = new Date();
      const cHours = String(dNow.getHours()).padStart(2, "0");
      const cMins = String(dNow.getMinutes()).padStart(2, "0");
      const clientTime = `${cHours}:${cMins}`;
      const clientDate = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, "0")}-${String(dNow.getDate()).padStart(2, "0")}`;

      const checkRes = await fetch("/api/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: activeEmp.id,
          response: authResponse,
          latitude: coords.lat,
          longitude: coords.lng,
          action,
          clientTime,
          clientDate,
        }),
      });

      const checkData = await checkRes.json();
      if (!checkRes.ok) {
        throw new Error(checkData.error || `${action === "CHECK_IN" ? "Check-in" : "Check-out"} failed.`);
      }

      setResultMessage({
        type: checkData.status === "LATE" ? "warning" : "success",
        title:
          action === "CHECK_IN"
            ? checkData.status === "LATE"
              ? "Checked in (Late)"
              : "Checked in (On time)"
            : "Checked out",
        detail: checkData.message,
      });
      setHistoryRefreshKey((k) => k + 1);
    } catch (err: any) {
      console.error(err);
      setResultMessage({
        type: "error",
        title: `${action === "CHECK_IN" ? "Check-In" : "Check-Out"} Failed`,
        detail: err.message || "An error occurred during verification.",
      });
    } finally {
      setProcessing(false);
    }
  }

  // 3. PIN Check-In or Check-Out (For employees explicitly authorized)
  async function handlePinCheckAction(action: "CHECK_IN" | "CHECK_OUT") {
    if (!activeEmp) return;
    setResultMessage(null);

    const cleanPin = pinInput.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setResultMessage({
        type: "error",
        title: "6-Digit PIN Required",
        detail: "Please enter your full 6-digit PIN before proceeding.",
      });
      return;
    }

    // Step A: Strictly confirm and acquire location
    let coords = location;
    if (!coords) {
      setProcessing(true);
      try {
        coords = await requestLocation();
      } catch (err: any) {
        setProcessing(false);
        setResultMessage({
          type: "error",
          title: "Location Access Required",
          detail:
            "Check-in was blocked because location access is required. Please grant location permissions in your browser.",
        });
        return;
      }
    }

    if (!coords) {
      setResultMessage({
        type: "error",
        title: "Location Access Required",
        detail: "Check-in was blocked: Physical location could not be confirmed.",
      });
      return;
    }

    // Step B: Verify geofence before proceeding
    if (geofenceStatus && geofenceStatus.isInsideGeofence === false) {
      setResultMessage({
        type: "error",
        title: "Outside Workplace Venue",
        detail: `Check-in blocked: You are ${geofenceStatus.distanceMeters ?? "too far"}m away from ${
          activeDept?.venueName || "the venue"
        }. Maximum allowed radius is ${geofenceStatus.allowedRadiusMeters ?? activeDept?.venueRadiusMeters}m.`,
      });
      return;
    }

    setProcessing(true);
    try {
      const dNow = new Date();
      const cHours = String(dNow.getHours()).padStart(2, "0");
      const cMins = String(dNow.getMinutes()).padStart(2, "0");
      const clientTime = `${cHours}:${cMins}`;
      const clientDate = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, "0")}-${String(dNow.getDate()).padStart(2, "0")}`;

      const checkRes = await fetch("/api/check-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: activeEmp.id,
          pin: cleanPin,
          latitude: coords.lat,
          longitude: coords.lng,
          action,
          clientTime,
          clientDate,
        }),
      });

      const checkData = await checkRes.json();
      if (!checkRes.ok) {
        throw new Error(checkData.error || `${action === "CHECK_IN" ? "Check-in" : "Check-out"} failed.`);
      }

      setResultMessage({
        type: checkData.status === "LATE" ? "warning" : "success",
        title:
          action === "CHECK_IN"
            ? checkData.status === "LATE"
              ? "Checked in with PIN (Late)"
              : "Checked in with PIN (On time)"
            : "Checked out with PIN",
        detail: checkData.message,
      });
      setPinInput("");
      setHistoryRefreshKey((k) => k + 1);
    } catch (err: any) {
      console.error(err);
      setResultMessage({
        type: "error",
        title: `${action === "CHECK_IN" ? "Check-In" : "Check-Out"} Failed`,
        detail: err.message || "An error occurred during verification.",
      });
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col justify-between px-3.5 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
      <div className="max-w-md w-full mx-auto space-y-4 pt-1 pb-6">
        {/* Operational dark-slate header strip */}
        <header className="rounded-md bg-ink text-white border border-slate-800 px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/app-logo.png"
              alt="Attendance Operations"
              className="w-9 h-9 rounded border border-slate-700 object-cover shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-sm font-semibold tracking-tight text-white leading-tight truncate">
                Employee Check-In
              </h1>
              <p className="text-xs text-slate-400 truncate">
                {activeDept ? activeDept.venueName : "Biometric & GPS verification"}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono num text-sm font-semibold text-emerald-400 leading-tight">
              {currentTime || "--:--:--"}
            </p>
            {activeDept && (
              <p className="font-mono num text-[11px] text-slate-400">
                Cutoff {activeDept.shifts.checkInCutoff}
              </p>
            )}
          </div>
        </header>

        {/* Main hairline-divided workflow surface */}
        <main className="bg-surface rounded-md border border-line divide-y divide-line">
          {/* Department selection */}
          <section className="p-4 space-y-3">
            <div>
              <label htmlFor="checkin-dept" className="field-label">
                Department
              </label>
              <select
                id="checkin-dept"
                className="input w-full font-medium"
                value={selectedDeptId}
                onChange={(e) => {
                  setSelectedDeptId(e.target.value);
                  setSelectedEmpId("");
                  setResultMessage(null);
                }}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {activeDept && (
              <dl className="grid grid-cols-2 gap-2 rounded border border-line bg-slate-50/70 px-3 py-2.5 text-xs">
                <div>
                  <dt className="text-ink-muted">On-time cutoff</dt>
                  <dd className="font-mono num font-semibold text-ink mt-0.5">
                    {activeDept.shifts.checkInCutoff}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Check-out window</dt>
                  <dd className="font-mono num font-medium text-ink mt-0.5 flex items-center gap-1 flex-wrap">
                    <span>
                      {activeDept.shifts.checkOutStart}–{activeDept.shifts.checkOutEnd}
                    </span>
                    {isOvernight && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 font-sans text-[10px] font-medium text-ink">
                        <IconMoon size={10} />
                        <span>Overnight</span>
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          {/* Employee selection */}
          <section className="p-4 space-y-3">
            <div>
              <label htmlFor="checkin-employee" className="field-label">
                Employee name
              </label>
              <select
                id="checkin-employee"
                className="input w-full font-medium"
                value={selectedEmpId}
                onChange={(e) => {
                  setSelectedEmpId(e.target.value);
                  setResultMessage(null);
                }}
              >
                <option value="">Select your name</option>
                {activeDept?.employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                    {e.customShifts ? " (Custom shift)" : ""}
                    {e.pinCheckInAllowed ? " (PIN enabled)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {activeEmp?.pinCheckInAllowed && (
              <div className="rounded border border-brand-border bg-brand-soft px-3 py-2 text-xs text-ink flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <IconKey size={14} className="text-brand" />
                  <span>6-digit PIN enabled</span>
                </span>
                <span className="text-[11px] text-ink-muted">Biometrics optional</span>
              </div>
            )}

            {activeEmp?.customShifts && (
              <div className="rounded border border-line bg-slate-50 px-3 py-2.5 text-xs space-y-1">
                <div className="inline-flex items-center gap-1.5 font-medium text-ink">
                  <IconClock size={14} className="text-brand" />
                  <span>Custom shift hours</span>
                </div>
                <p className="text-[11px] text-ink-muted font-mono num">
                  In {activeEmp.customShifts.checkInStart}–{activeEmp.customShifts.checkInEnd} (cutoff{" "}
                  {activeEmp.customShifts.checkInCutoff}) · Out {activeEmp.customShifts.checkOutStart}–
                  {activeEmp.customShifts.checkOutEnd}
                </p>
              </div>
            )}
          </section>

          {/* Employee monthly attendance history */}
          {activeEmp && (
            <EmployeeMonthHistory
              employeeId={activeEmp.id}
              refreshKey={historyRefreshKey}
            />
          )}

          {/* Location verification */}
          {activeEmp && (
            <section className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-ink">Workplace location</h2>
                <button
                  type="button"
                  onClick={() => requestLocation()}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:text-brand-hover hover:underline disabled:opacity-50"
                >
                  {locating ? (
                    <>
                      <IconRefresh size={13} className="animate-spin" />
                      <span>Locating...</span>
                    </>
                  ) : location ? (
                    <>
                      <IconRefresh size={13} />
                      <span>Refresh location</span>
                    </>
                  ) : (
                    <>
                      <IconMapPin size={13} />
                      <span>Confirm location</span>
                    </>
                  )}
                </button>
              </div>

              {permissionDenied && (
                <div className="rounded border border-red-200 bg-red-50 p-3.5 text-xs text-red-950 space-y-2.5">
                  <div className="flex items-center gap-2 font-semibold text-red-800">
                    <IconBan size={15} />
                    <span>Location access denied</span>
                  </div>
                  <p className="text-red-800 leading-relaxed">
                    GPS verification is required to confirm workplace presence. Check-in is blocked until location access is allowed.
                  </p>
                  <div className="rounded border border-red-200 bg-surface p-2.5 text-[11px] text-ink space-y-1">
                    <p className="font-semibold">Enable location in your browser:</p>
                    <ul className="list-disc pl-4 space-y-1 text-ink-muted">
                      <li>
                        <strong>iPhone (Safari):</strong> Tap <em>aA</em> in the address bar, open{" "}
                        <em>Website Settings</em>, set <em>Location</em> to <strong>Allow</strong>.
                      </li>
                      <li>
                        <strong>Android (Chrome):</strong> Tap the site settings icon beside the address bar, open{" "}
                        <em>Permissions</em>, and enable <strong>Location</strong>.
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => requestLocation()}
                    className="btn-danger w-full text-xs"
                  >
                    <IconRefresh size={14} />
                    <span>Check location permission again</span>
                  </button>
                </div>
              )}

              {locating && (
                <div className="rounded border border-line bg-slate-50 p-3 text-xs text-ink flex items-center gap-2.5">
                  <IconRefresh size={15} className="animate-spin text-brand" />
                  <div>
                    <p className="font-medium">Acquiring GPS location...</p>
                    <p className="text-[11px] text-ink-muted">
                      Allow location access if your browser prompts for permission.
                    </p>
                  </div>
                </div>
              )}

              {!location && !locating && !permissionDenied && (
                <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                    <IconMapPin size={15} />
                    <span>Location confirmation required</span>
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Confirm your position at the workplace venue to unlock check-in.
                  </p>
                  <button
                    type="button"
                    onClick={() => requestLocation()}
                    className="btn-primary w-full text-xs"
                  >
                    <IconMapPin size={14} />
                    <span>Confirm location</span>
                  </button>
                </div>
              )}

              {location && (
                <div
                  className={`rounded border p-3 text-xs space-y-1.5 ${
                    isVerifyingLocation
                      ? "bg-slate-50 text-ink border-line"
                      : isInsideGeofence
                      ? "bg-emerald-50/80 text-emerald-950 border-emerald-200"
                      : "bg-red-50 text-red-950 border-red-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5 font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      {isVerifyingLocation ? (
                        <>
                          <IconRefresh size={14} className="animate-spin text-brand" />
                          <span>Verifying venue proximity...</span>
                        </>
                      ) : isInsideGeofence ? (
                        <>
                          <IconCheckCircle size={15} className="text-signal-okText" />
                          <span>Within workplace radius</span>
                        </>
                      ) : (
                        <>
                          <IconAlertTriangle size={15} className="text-signal-danger" />
                          <span>Outside workplace radius</span>
                        </>
                      )}
                    </span>
                    {distanceToVenue !== null && !isVerifyingLocation && (
                      <span
                        className={`text-[11px] font-mono num px-2 py-0.5 rounded border font-medium ${
                          isInsideGeofence
                            ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                            : "bg-red-100 text-red-900 border-red-200"
                        }`}
                      >
                        {distanceToVenue}m /{" "}
                        {geofenceStatus?.allowedRadiusMeters ?? activeDept?.venueRadiusMeters}m max
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] opacity-85 num">
                    {isVerifyingLocation
                      ? "Checking distance to assigned workplace venue..."
                      : isInsideGeofence
                      ? `GPS verified (accuracy ±${Math.round(location.accuracy)}m).`
                      : `You are ${distanceToVenue !== null ? `${distanceToVenue}m` : "too far"} from ${
                          activeDept?.venueName || "the assigned venue"
                        }. Move within range to check in.`}
                  </p>
                </div>
              )}

              {locationError && !permissionDenied && (
                <p className="text-xs text-red-800 bg-red-50 p-2.5 rounded border border-red-200">
                  {locationError}
                </p>
              )}
            </section>
          )}

          {/* Identity verification & actions */}
          {activeEmp && (
            <section className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-xs font-semibold text-ink">Verification</h2>
                {activeEmp.pinCheckInAllowed && (
                  <div className="inline-flex bg-slate-100 p-0.5 rounded border border-line text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("BIOMETRIC");
                        setResultMessage(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
                        authMode === "BIOMETRIC"
                          ? "bg-surface text-ink border border-line"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      <IconFingerprint size={13} />
                      <span>Biometric</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("PIN");
                        setResultMessage(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
                        authMode === "PIN"
                          ? "bg-surface text-brand border border-line"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      <IconKey size={13} />
                      <span>6-digit PIN</span>
                    </button>
                  </div>
                )}
              </div>

              {authMode === "PIN" ? (
                <div className="space-y-3">
                  {/* Shift / location status notice */}
                  {!hasConfirmedLocation || isInsideGeofence === false ? (
                    <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
                      <IconAlertTriangle size={15} className="text-amber-700 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-semibold">
                          {permissionDenied
                            ? "Location access blocked"
                            : locating
                            ? "Acquiring GPS location..."
                            : !hasConfirmedLocation
                            ? "Confirm location above"
                            : "Outside workplace radius"}
                        </p>
                        <p className="text-[11px] text-amber-800">
                          {permissionDenied
                            ? "Grant browser location permission before checking in."
                            : locating
                            ? "Wait for GPS coordinates to finish locking."
                            : !hasConfirmedLocation
                            ? "Tap Confirm location above to verify venue presence."
                            : `You are ${distanceToVenue !== null ? `${distanceToVenue}m` : "too far"} from ${
                                activeDept?.venueName || "the venue"
                              } (max ${geofenceStatus?.allowedRadiusMeters ?? activeDept?.venueRadiusMeters}m).`}
                        </p>
                      </div>
                    </div>
                  ) : isCheckOutTimeActive && !isCheckInTimeActive ? (
                    <div className="rounded border border-line bg-slate-50 p-3 text-xs text-ink flex items-start gap-2">
                      <IconClock size={15} className="text-brand mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-semibold">Check-out window open</p>
                        <p className="text-[11px] text-ink-muted">
                          Open until <span className="font-mono num">{effectiveShifts?.checkOutEnd}</span>. Enter your 6-digit PIN to check out.
                        </p>
                      </div>
                    </div>
                  ) : isCheckInTimeActive && !isCheckOutTimeActive ? (
                    <div className="rounded border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 flex items-start gap-2">
                      <IconCheckCircle size={15} className="text-signal-okText mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-semibold">Check-in window open</p>
                        <p className="text-[11px] text-emerald-800">
                          Open until <span className="font-mono num">{effectiveShifts?.checkInEnd}</span>. Enter your 6-digit PIN to check in.
                        </p>
                      </div>
                    </div>
                  ) : !isCheckInTimeActive && !isCheckOutTimeActive ? (
                    <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
                      <IconClock size={15} className="text-amber-700 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-semibold">Outside shift hours</p>
                        <p className="text-[11px] text-amber-800 font-mono num">
                          In {effectiveShifts?.checkInStart}–{effectiveShifts?.checkInEnd} · Out{" "}
                          {effectiveShifts?.checkOutStart}–{effectiveShifts?.checkOutEnd} (now {nowHM})
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {/* 6-digit PIN input */}
                  <div className="rounded border border-line bg-slate-50/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="checkin-pin-input"
                        className="text-xs font-medium text-ink inline-flex items-center gap-1.5"
                      >
                        <IconKey size={14} className="text-brand" />
                        <span>Enter 6-digit PIN</span>
                      </label>
                      {pinInput.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowPinInput(!showPinInput)}
                          className="text-xs text-brand hover:text-brand-hover hover:underline font-medium"
                        >
                          {showPinInput ? "Hide PIN" : "Show PIN"}
                        </button>
                      )}
                    </div>
                    <input
                      id="checkin-pin-input"
                      type={showPinInput ? "text" : "password"}
                      maxLength={6}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="000000"
                      value={pinInput}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setPinInput(val);
                      }}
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
                          onClick={() => setPinInput("")}
                          className="text-ink-muted hover:text-red-700 font-medium"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* PIN action buttons */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handlePinCheckAction("CHECK_IN")}
                      disabled={!canCheckInWithPin}
                      className="btn-primary py-3 min-h-[72px] flex-col gap-1"
                    >
                      <IconCheckCircle size={18} />
                      <span className="text-sm font-semibold">
                        {processing ? "Verifying..." : "Check in"}
                      </span>
                      <span className="text-[11px] font-normal opacity-90 truncate max-w-full px-1">
                        {!isCheckInTimeActive
                          ? checkInTimeNotice
                          : !hasConfirmedLocation
                          ? "Confirm location"
                          : isInsideGeofence === false
                          ? `${distanceToVenue}m away`
                          : pinInput.length !== 6
                          ? "Enter 6 digits"
                          : "Record arrival"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePinCheckAction("CHECK_OUT")}
                      disabled={!canCheckOutWithPin}
                      className="btn-secondary border-ink/30 text-ink py-3 min-h-[72px] flex-col gap-1"
                    >
                      <IconLogOut size={18} />
                      <span className="text-sm font-semibold">
                        {processing ? "Verifying..." : "Check out"}
                      </span>
                      <span className="text-[11px] font-normal text-ink-muted truncate max-w-full px-1">
                        {!isCheckOutTimeActive
                          ? checkOutTimeNotice
                          : !hasConfirmedLocation
                          ? "Confirm location"
                          : isInsideGeofence === false
                          ? `${distanceToVenue}m away`
                          : pinInput.length !== 6
                          ? "Enter 6 digits"
                          : "Record departure"}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Biometric flow */
                <>
                  {!activeEmp.hasBiometricsRegistered ? (
                    <div className="rounded border border-line bg-slate-50 p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <IconFingerprint size={16} className="text-brand" />
                        <span>Pair this device</span>
                      </div>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        Register your phone&apos;s Face ID, Touch ID, or fingerprint once to verify future check-ins.
                      </p>
                      <button
                        type="button"
                        onClick={handleRegisterBiometrics}
                        disabled={processing}
                        className="btn-primary w-full text-xs"
                      >
                        <IconFingerprint size={15} />
                        <span>{processing ? "Registering..." : "Register device biometrics"}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {!hasConfirmedLocation || isInsideGeofence === false ? (
                        <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
                          <IconAlertTriangle size={15} className="text-amber-700 mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="font-semibold">
                              {permissionDenied
                                ? "Location access blocked"
                                : locating
                                ? "Acquiring GPS location..."
                                : !hasConfirmedLocation
                                ? "Confirm location above"
                                : "Outside workplace radius"}
                            </p>
                            <p className="text-[11px] text-amber-800">
                              {permissionDenied
                                ? "Grant browser location permission before checking in."
                                : locating
                                ? "Wait for GPS coordinates to finish locking."
                                : !hasConfirmedLocation
                                ? "Tap Confirm location above to verify venue presence."
                                : `You are ${distanceToVenue !== null ? `${distanceToVenue}m` : "too far"} from ${
                                    activeDept?.venueName || "the venue"
                                  } (max ${geofenceStatus?.allowedRadiusMeters ?? activeDept?.venueRadiusMeters}m).`}
                            </p>
                          </div>
                        </div>
                      ) : isCheckOutTimeActive && !isCheckInTimeActive ? (
                        <div className="rounded border border-line bg-slate-50 p-3 text-xs text-ink flex items-start gap-2">
                          <IconClock size={15} className="text-brand mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="font-semibold">Check-out window open</p>
                            <p className="text-[11px] text-ink-muted">
                              Open until <span className="font-mono num">{effectiveShifts?.checkOutEnd}</span>. Tap Check out below.
                            </p>
                          </div>
                        </div>
                      ) : isCheckInTimeActive && !isCheckOutTimeActive ? (
                        <div className="rounded border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 flex items-start gap-2">
                          <IconCheckCircle size={15} className="text-signal-okText mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="font-semibold">Check-in window open</p>
                            <p className="text-[11px] text-emerald-800">
                              Open until <span className="font-mono num">{effectiveShifts?.checkInEnd}</span>. Tap Check in below.
                            </p>
                          </div>
                        </div>
                      ) : !isCheckInTimeActive && !isCheckOutTimeActive ? (
                        <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
                          <IconClock size={15} className="text-amber-700 mt-0.5" />
                          <div className="space-y-0.5">
                            <p className="font-semibold">Outside shift hours</p>
                            <p className="text-[11px] text-amber-800 font-mono num">
                              In {effectiveShifts?.checkInStart}–{effectiveShifts?.checkInEnd} · Out{" "}
                              {effectiveShifts?.checkOutStart}–{effectiveShifts?.checkOutEnd} (now {nowHM})
                            </p>
                          </div>
                        </div>
                      ) : null}

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleCheckAction("CHECK_IN")}
                          disabled={!canCheckIn}
                          className="btn-primary py-3 min-h-[72px] flex-col gap-1"
                        >
                          <IconCheckCircle size={18} />
                          <span className="text-sm font-semibold">
                            {processing ? "Verifying..." : "Check in"}
                          </span>
                          <span className="text-[11px] font-normal opacity-90 truncate max-w-full px-1">
                            {!isCheckInTimeActive
                              ? checkInTimeNotice
                              : !hasConfirmedLocation
                              ? "Confirm location"
                              : isInsideGeofence === false
                              ? `${distanceToVenue}m away`
                              : "Record arrival"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCheckAction("CHECK_OUT")}
                          disabled={!canCheckOut}
                          className="btn-secondary border-ink/30 text-ink py-3 min-h-[72px] flex-col gap-1"
                        >
                          <IconLogOut size={18} />
                          <span className="text-sm font-semibold">
                            {processing ? "Verifying..." : "Check out"}
                          </span>
                          <span className="text-[11px] font-normal text-ink-muted truncate max-w-full px-1">
                            {!isCheckOutTimeActive
                              ? checkOutTimeNotice
                              : !hasConfirmedLocation
                              ? "Confirm location"
                              : isInsideGeofence === false
                              ? `${distanceToVenue}m away`
                              : "Record departure"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Device switch / biometric reset */}
                  {activeEmp.hasBiometricsRegistered && (
                    <div className="pt-3 border-t border-line">
                      {activeEmp.biometricResetAllowed ? (
                        <div className="rounded border border-emerald-200 bg-emerald-50/80 p-3 text-xs space-y-2">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                            <IconShieldCheck size={15} className="text-signal-okText" />
                            <span>Device reset approved</span>
                          </div>
                          <p className="text-[11px] text-emerald-800">
                            Your administrator authorized a new biometric pairing. Register your new device below.
                          </p>
                          <button
                            type="button"
                            onClick={handleRegisterBiometrics}
                            disabled={processing}
                            className="btn-primary w-full text-xs"
                          >
                            <IconFingerprint size={14} />
                            <span>Pair new device biometrics</span>
                          </button>
                        </div>
                      ) : activeEmp.biometricResetRequested ? (
                        <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs space-y-2">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                            <IconClock size={14} />
                            <span>Device change pending approval</span>
                          </div>
                          <p className="text-[11px] text-amber-800">
                            Ask your department administrator to approve the reset request in the admin dashboard.
                          </p>
                          <button
                            type="button"
                            onClick={() => loadDepartments(false)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-amber-900 hover:underline"
                          >
                            <IconRefresh size={13} />
                            <span>Refresh status</span>
                          </button>
                        </div>
                      ) : (
                        <div className="rounded border border-line bg-slate-50/70 p-3 text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                              <IconLock size={13} className="text-ink-muted" />
                              <span>Device biometrics locked</span>
                            </span>
                            <span className="text-[11px] text-ink-muted">Admin approval required</span>
                          </div>
                          <p className="text-[11px] text-ink-muted">
                            Switched phones? Request administrator approval to pair a new device.
                          </p>
                          <button
                            type="button"
                            onClick={handleRequestBiometricReset}
                            disabled={processing}
                            className="btn-secondary w-full text-xs py-1.5"
                          >
                            Request device change
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </main>

        {/* Feedback / result banner */}
        {resultMessage && (
          <div
            role="status"
            className={`rounded-md border p-3.5 text-xs space-y-1 ${
              resultMessage.type === "success"
                ? "bg-emerald-50 text-emerald-950 border-emerald-300"
                : resultMessage.type === "warning"
                ? "bg-amber-50 text-amber-950 border-amber-300"
                : "bg-red-50 text-red-950 border-red-300"
            }`}
          >
            <p className="font-semibold text-sm">{resultMessage.title}</p>
            <p className="opacity-90">{resultMessage.detail}</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="max-w-md w-full mx-auto flex items-center justify-between text-xs text-ink-muted py-3 border-t border-line">
        <span>Attendance Operations</span>
        <Link href="/login" className="font-medium text-ink-muted hover:text-brand hover:underline">
          Admin sign in
        </Link>
      </footer>
    </div>
  );
}
