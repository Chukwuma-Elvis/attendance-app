"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  IconAlertTriangle,
  IconCalendar,
  IconCalendarCheck,
  IconCalendarRange,
  IconDashboard,
  IconMenu,
  IconReceipt,
  IconSettings,
  IconShieldCheck,
  IconSmartphone,
  IconUsers,
  IconX,
} from "@/components/ui/Icons";

export type NavIconKey =
  | "dashboard"
  | "attendance"
  | "schedule"
  | "calendar"
  | "infractions"
  | "users"
  | "deductions"
  | "settings"
  | "approvals"
  | "checkin";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIconKey;
  dividerBefore?: boolean;
};

const ROLE_LABEL: Record<string, string> = {
  OWNER: "Manager",
  ASSISTANT: "Assistant",
};

function renderNavIcon(icon: NavIconKey) {
  switch (icon) {
    case "dashboard":
      return <IconDashboard size={16} />;
    case "attendance":
      return <IconCalendarCheck size={16} />;
    case "schedule":
      return <IconCalendarRange size={16} />;
    case "calendar":
      return <IconCalendar size={16} />;
    case "infractions":
      return <IconAlertTriangle size={16} />;
    case "users":
      return <IconUsers size={16} />;
    case "deductions":
      return <IconReceipt size={16} />;
    case "settings":
      return <IconSettings size={16} />;
    case "approvals":
      return <IconShieldCheck size={16} />;
    case "checkin":
      return <IconSmartphone size={16} />;
  }
}

export default function MobileSidebar({ nav, children }: { nav: NavItem[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [roleLabel, setRoleLabel] = useState<string | null>(null);
  const [departmentName, setDepartmentName] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        setUsername(data?.username ?? null);
        setRoleLabel(data ? ROLE_LABEL[data.role] ?? data.role : null);
        setDepartmentName(data?.departmentName ?? null);
      })
      .catch(() => {
        setUsername(null);
        setRoleLabel(null);
        setDepartmentName(null);
      });
  }, []);

  return (
    <>
      {/* Mobile top bar */}
      <header className="md:hidden flex items-center justify-between bg-ink text-slate-100 border-b border-slate-800 pt-[calc(0.65rem+env(safe-area-inset-top,0px))] pb-3 px-4 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/app-logo.png"
            alt="Attendance Operations"
            className="w-8 h-8 rounded border border-slate-700 object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-semibold text-sm text-white truncate leading-tight">
              {departmentName || "Attendance Admin"}
            </p>
            {(username || roleLabel) && (
              <p className="text-[11px] text-slate-400 truncate">
                {username}
                {roleLabel ? ` (${roleLabel})` : ""}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800"
          aria-label="Toggle navigation menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <IconX size={15} /> : <IconMenu size={15} />}
          <span>{open ? "Close" : "Menu"}</span>
        </button>
      </header>

      {/* Mobile backdrop */}
      {open && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-slate-950/60"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Deep-slate navigation rail */}
      <aside
        className={`fixed md:sticky inset-y-0 md:inset-y-auto left-0 md:top-0 z-50 w-60 shrink-0 h-full md:h-dvh md:overflow-y-auto overscroll-contain bg-ink text-slate-200 border-r border-slate-800 pt-[calc(1rem+env(safe-area-inset-top,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] px-3.5 flex flex-col transition-transform duration-200 ease-out md:translate-x-0 ${
          open ? "translate-x-0 shadow-xl" : "-translate-x-full"
        }`}
      >
        <div className="px-1.5 pb-4 mb-3 border-b border-slate-800 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/app-logo.png"
              alt="Attendance Operations"
              className="w-8 h-8 rounded border border-slate-700 object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="font-semibold text-sm text-white leading-tight truncate">
                Attendance
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {departmentName || "Operations"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="md:hidden p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <IconX size={16} />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto" aria-label="Admin navigation">
          {nav.map((item) => {
            const isActive =
              item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return (
              <div key={item.href}>
                {item.dividerBefore && <div className="my-2.5 border-t border-slate-800" />}
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded px-2.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-brand text-white"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  <span className={isActive ? "text-emerald-200" : "text-slate-400"}>
                    {renderNavIcon(item.icon)}
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              </div>
            );
          })}
        </nav>

        <div className="pt-3 mt-3 border-t border-slate-800 shrink-0 space-y-2.5">
          {username && (
            <div className="px-2">
              <p className="text-xs font-medium text-slate-100 truncate">{username}</p>
              {roleLabel && <p className="text-[11px] text-slate-400">{roleLabel}</p>}
            </div>
          )}
          {children}
        </div>
      </aside>
    </>
  );
}
