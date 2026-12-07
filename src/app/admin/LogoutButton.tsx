"use client";

import { useRouter } from "next/navigation";
import { IconLogOut } from "@/components/ui/Icons";

export default function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="w-full inline-flex items-center justify-center gap-2 rounded border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
    >
      <IconLogOut size={14} />
      <span>Sign out</span>
    </button>
  );
}
