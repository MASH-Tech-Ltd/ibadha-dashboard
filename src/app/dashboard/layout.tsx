"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FaBars,
  FaBell,
  FaBookOpen,
  FaCalendarDay,
  FaChartBar,
  FaComments,
  FaHeadphones,
  FaMicrophone,
  FaMoon,
  FaQuran,
  FaShieldAlt,
  FaSignOutAlt,
  FaTachometerAlt,
  FaTimes,
  FaTrophy,
  FaUserCircle,
  FaUsers,
} from "react-icons/fa";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/utils/api";
import { getClientCache, setClientCache } from "@/utils/clientCache";

interface NavGroup {
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }>;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingReports, setPendingReports] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user?._id) return;
    api
      .get("/notification/unread-count")
      .then((res) => setUnreadCount(res.data?.data?.unreadCount ?? 0))
      .catch(() => {});
    api
      .get("/admin/overview")
      .then((res) => {
        setClientCache("admin:overview", res.data?.data ?? null);
        setPendingReports(res.data?.data?.moderation?.totalPending ?? 0);
      })
      .catch(() => {});
  }, [user?._id]);

  // Prefetch all dashboard routes & warm SWR cache in background
  useEffect(() => {
    if (!user?._id) return;

    const routes = [
      "/dashboard",
      "/dashboard/analytics",
      "/dashboard/users",
      "/dashboard/leaderboard",
      "/dashboard/daily-content",
      "/dashboard/quran",
      "/dashboard/audio-quran",
      "/dashboard/hadith",
      "/dashboard/voice-rooms",
      "/dashboard/community",
      "/dashboard/notifications",
      "/dashboard/profile",
    ];
    routes.forEach((r) => router.prefetch(r));

    const warmPrefetch = async () => {
      const jobs: Array<{ key: string; url: string }> = [
        { key: "quran:surahs", url: "/quran/surahs?limit=114" },
        { key: "hadith:collections", url: "/hadith/collections" },
        { key: "audio:reciters", url: "/audio-quran/reciters?limit=50" },
      ];
      for (const job of jobs) {
        if (getClientCache(job.key)) continue;
        try {
          const res = await api.get(job.url);
          setClientCache(job.key, res.data);
        } catch {
          // Ignore background prefetch errors
        }
      }
    };
    const timer = setTimeout(warmPrefetch, 1500);
    return () => clearTimeout(timer);
  }, [user?._id, router]);

  if (!mounted || loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7]">
        <div className="w-9 h-9 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const navGroups: NavGroup[] = [
    {
      label: "Core",
      items: [
        { href: "/dashboard", label: "Overview", icon: FaTachometerAlt },
        { href: "/dashboard/analytics", label: "Analytics", icon: FaChartBar },
        { href: "/dashboard/users", label: "Users", icon: FaUsers },
        { href: "/dashboard/leaderboard", label: "Leaderboard", icon: FaTrophy },
      ],
    },
    {
      label: "Islamic Content",
      items: [
        { href: "/dashboard/daily-content", label: "Daily Content", icon: FaCalendarDay },
        { href: "/dashboard/quran", label: "Quran", icon: FaQuran },
        { href: "/dashboard/audio-quran", label: "Audio Quran", icon: FaHeadphones },
        { href: "/dashboard/hadith", label: "Hadith Library", icon: FaBookOpen },
      ],
    },
    {
      label: "Community & Live",
      items: [
        { href: "/dashboard/voice-rooms", label: "Voice Rooms", icon: FaMicrophone },
        {
          href: "/dashboard/community",
          label: "Community",
          icon: FaComments,
          badge: pendingReports > 0 ? pendingReports : undefined,
        },
        {
          href: "/dashboard/notifications",
          label: "Notifications",
          icon: FaBell,
          badge: unreadCount > 0 ? unreadCount : undefined,
        },
      ],
    },
    {
      label: "System",
      items: [
        { href: "/dashboard/profile", label: "Profile & Security", icon: FaUserCircle },
      ],
    },
  ];

  const allItems = navGroups.flatMap((g) => g.items);
  const currentItem =
    allItems.find((item) =>
      item.href === "/dashboard"
        ? pathname === "/dashboard"
        : pathname.startsWith(item.href),
    ) ?? allItems[0]!;
  const ActiveIcon = currentItem.icon;

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#062c22] text-emerald-50 w-64">
      <div className="flex items-center justify-between px-5 py-5 border-b border-emerald-800/60">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#062c22] border border-amber-400/40 p-1 flex items-center justify-center shrink-0">
            <img
              src="/images/logo.jpeg"
              alt="IBADAH Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="font-bold text-base tracking-wide text-white block leading-none">
              IBADAH
            </span>
            <span className="text-[10px] text-emerald-300/80 uppercase tracking-widest">
              Admin Console
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 rounded-lg text-emerald-200 hover:bg-emerald-800/60"
        >
          <FaTimes className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300/60">
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                      active
                        ? "bg-amber-400 text-[#062c22] font-semibold shadow-sm"
                        : "text-emerald-100/85 hover:bg-emerald-900/70 hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          active
                            ? "bg-[#062c22] text-amber-300"
                            : "bg-red-500 text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-emerald-800/60">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-emerald-900/50 mb-2">
          {user.avatar?.url ? (
            <img
              src={user.avatar.url}
              alt={user.fullName}
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-amber-400/50"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-amber-400 text-[#062c22] font-bold text-xs flex items-center justify-center shrink-0">
              {user.fullName?.charAt(0).toUpperCase() || "A"}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
            <p className="text-[11px] text-emerald-300/80 truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-200 hover:bg-red-500/20 hover:text-white transition"
        >
          <FaSignOutAlt className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8f7]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 h-full">
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Full-width Topbar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-6 py-2.5 sm:py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <FaBars className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800">
                <ActiveIcon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 leading-tight">
                  {currentItem.label}
                </h2>
                <p className="text-[11px] text-slate-400 hidden sm:block">
                  IBADAH Administration Console
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/notifications"
              className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <FaBell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/dashboard/profile"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900"
            >
              <FaShieldAlt className="w-3.5 h-3.5 text-emerald-700" />
              {user.fullName}
            </Link>
          </div>
        </header>

        {/* Full-width Main Content */}
        <main className="flex-1 w-full p-3 sm:p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
