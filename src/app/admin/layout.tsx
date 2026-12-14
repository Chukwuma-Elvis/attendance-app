import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import LogoutButton from "./LogoutButton";
import MobileSidebar, { type NavItem } from "./MobileSidebar";

const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/attendance", label: "Mark Attendance", icon: "attendance" },
  { href: "/admin/schedule", label: "Schedule Builder", icon: "schedule" },
  { href: "/admin/month-summary", label: "Month Summary", icon: "calendar" },
  { href: "/admin/infractions", label: "Infractions", icon: "infractions" },
  { href: "/admin/employees", label: "Employees", icon: "users" },
  { href: "/admin/deductions", label: "Deductions", icon: "deductions" },
  { href: "/admin/settings", label: "Venue & Settings", icon: "settings" },
  { href: "/admin/approvals", label: "Approvals", icon: "approvals" },
  { href: "/check-in", label: "Employee Check-In", icon: "checkin", dividerBefore: true },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-dvh bg-canvas md:flex">
      <MobileSidebar nav={NAV}>
        <LogoutButton />
      </MobileSidebar>
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] overflow-x-hidden">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
