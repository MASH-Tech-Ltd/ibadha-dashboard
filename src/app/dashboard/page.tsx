"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FaArrowRight,
  FaChartLine,
  FaComments,
  FaExclamationTriangle,
  FaMicrophone,
  FaUsers,
} from "react-icons/fa";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import { getClientCache, setClientCache } from "@/utils/clientCache";

interface AdminOverview {
  users: { total: number; active: number; restricted: number };
  voiceRooms: { live: number };
  community: { totalPosts: number };
  moderation: {
    pendingCommunityReports: number;
    pendingVoiceReports: number;
    totalPending: number;
  };
}

interface AnalyticsSummary {
  windowDays: number;
  activeUsers: { dau: number; wau: number; mau: number };
  newUsers: number;
  moduleUsage: Array<{ module: string; events: number }>;
}

export default function DashboardOverviewPage() {
  const cachedOv = getClientCache<AdminOverview>("admin:overview");
  const cachedAn = getClientCache<{ data?: AnalyticsSummary }>("analytics:30")?.data ?? null;

  const [overview, setOverview] = useState<AdminOverview | null>(cachedOv);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(cachedAn);
  const [loading, setLoading] = useState(!cachedOv);

  useEffect(() => {
    Promise.all([
      api.get("/admin/overview"),
      api.get("/analytics/admin/summary?days=30"),
    ])
      .then(([ovRes, anRes]) => {
        const ov = ovRes.data?.data ?? null;
        const an = anRes.data?.data ?? null;
        setOverview(ov);
        setAnalytics(an);
        setClientCache("admin:overview", ov);
        setClientCache("analytics:30", anRes.data);
      })
      .catch((err) => {
        if (!cachedOv) {
          toast.error(getApiErrorMessage(err, "Failed to load dashboard overview"));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading && !overview) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 sm:h-32 rounded-xl bg-white border border-slate-200" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: "Total Users",
      value: overview?.users.total ?? 0,
      sub: `${overview?.users.active ?? 0} active • ${overview?.users.restricted ?? 0} restricted`,
      icon: FaUsers,
      color: "bg-emerald-50 text-emerald-800 border border-emerald-100",
      href: "/dashboard/users",
    },
    {
      label: "Live Voice Rooms",
      value: overview?.voiceRooms.live ?? 0,
      sub: "Active Agora audio sessions",
      icon: FaMicrophone,
      color: "bg-slate-100 text-slate-700 border border-slate-200",
      href: "/dashboard/voice-rooms",
    },
    {
      label: "Community Posts",
      value: overview?.community.totalPosts ?? 0,
      sub: `${analytics?.activeUsers.dau ?? 0} DAU • ${analytics?.activeUsers.mau ?? 0} MAU`,
      icon: FaComments,
      color: "bg-slate-100 text-slate-700 border border-slate-200",
      href: "/dashboard/community",
    },
    {
      label: "Pending Reports",
      value: overview?.moderation.totalPending ?? 0,
      sub: `${overview?.moderation.pendingCommunityReports ?? 0} community • ${overview?.moderation.pendingVoiceReports ?? 0} voice`,
      icon: FaExclamationTriangle,
      color: "bg-red-50 text-red-700 border border-red-100",
      href: "/dashboard/community",
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900">Assalamu Alaikum, Admin</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Real-time overview of IBADAH platform activity and moderation queues.
          </p>
        </div>
        <Link
          href="/dashboard/analytics"
          className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 transition self-start"
        >
          <FaChartLine className="w-3.5 h-3.5" /> Full Analytics
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="bg-white rounded-xl p-3 sm:p-5 border border-slate-200 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-2 sm:gap-4"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wide leading-tight">
                  {card.label}
                </span>
                <div className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${card.color}`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>
              <div>
                <p className="text-lg sm:text-3xl font-extrabold text-slate-900 leading-tight">
                  {card.value.toLocaleString()}
                </p>
                <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 leading-snug">{card.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl p-3.5 sm:p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Module Usage (Last 30 Days)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Tracked events across Quran, Hadith, Tasbih, Prayer & Voice Rooms
              </p>
            </div>
          </div>

          {analytics?.moduleUsage && analytics.moduleUsage.length > 0 ? (
            <div className="h-52 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.moduleUsage}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="module" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="events" fill="#0d5c46" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
              No analytics events recorded yet in the last 30 days.
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl p-3.5 sm:p-6 border border-slate-200 shadow-xs space-y-3 sm:space-y-4">
          <h2 className="text-base font-bold text-slate-900">Quick Management</h2>
          <div className="space-y-2.5">
            {[
              {
                title: "Manage Daily Content",
                desc: "Set Today's Verse, Hadith & Reminder",
                href: "/dashboard/daily-content",
              },
              {
                title: "Add Hadith / Collection",
                desc: "Expand Kutub al-Sittah database",
                href: "/dashboard/hadith",
              },
              {
                title: "Manage Audio Reciters",
                desc: "Add Qaris and Surah audio tracks",
                href: "/dashboard/audio-quran",
              },
              {
                title: "Broadcast Notification",
                desc: "Send announcement to active users",
                href: "/dashboard/notifications",
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200/80 hover:border-emerald-500 hover:bg-emerald-50/40 transition group"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
                <FaArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 transition" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
