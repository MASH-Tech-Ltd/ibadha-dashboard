"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FaCrown,
  FaGlobe,
  FaMedal,
  FaMosque,
  FaQuran,
  FaStarAndCrescent,
  FaTrophy,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import { getClientCache, setClientCache } from "@/utils/clientCache";
import { Pagination, StatCard } from "@/components/ui/FormControls";

type Scope = "global" | "country" | "nearby";
type Category = "ibadah" | "quran" | "dhikr" | "challenges";

interface LeaderboardEntry {
  _id: string;
  user?: {
    _id: string;
    fullName?: string;
    avatar?: { url?: string };
    country?: string;
  };
  country?: string;
  city?: string;
  totalPoints: number;
  ibadahPoints: number;
  quranPoints: number;
  dhikrPoints: number;
  challengesPoints: number;
  weeklyPoints: number;
  previousRank?: number;
  lastActivityAt?: string;
}

interface LeaderboardPayload {
  top3: LeaderboardEntry[];
  entries: LeaderboardEntry[];
  categoryCounts: {
    ibadah: number;
    quran: number;
    dhikr: number;
    challenges: number;
  };
  meta?: { page: number; totalPages: number; total: number; limit?: number };
}

export default function LeaderboardPage() {
  const [scope, setScope] = useState<Scope>("global");
  const [category, setCategory] = useState<Category>("ibadah");
  const [country, setCountry] = useState("");
  const [page, setPage] = useState(1);

  const initialCache = getClientCache<LeaderboardPayload>("leaderboard:global:ibadah::1");
  const [data, setData] = useState<LeaderboardPayload | null>(initialCache);
  const [loading, setLoading] = useState(!initialCache);

  const fetchLeaderboard = useCallback(async () => {
    const cacheKey = `leaderboard:${scope}:${category}:${country.trim()}:${page}`;
    const cached = getClientCache<LeaderboardPayload>(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams();
      params.set("scope", scope);
      params.set("category", category);
      params.set("page", String(page));
      params.set("limit", "20");
      if (scope === "country" && country.trim()) {
        params.set("country", country.trim());
      }

      const res = await api.get(`/ranking/leaderboard?${params.toString()}`);
      const payload = res.data?.data as LeaderboardPayload | undefined;
      if (payload) {
        const merged: LeaderboardPayload = {
          ...payload,
          meta: res.data?.meta ?? payload.meta,
        };
        setData(merged);
        setClientCache(cacheKey, merged);
      }
    } catch (err) {
      if (!cached) {
        toast.error(getApiErrorMessage(err, "Failed to load leaderboard"));
      }
    } finally {
      setLoading(false);
    }
  }, [scope, category, country, page]);

  useEffect(() => {
    const timer = setTimeout(fetchLeaderboard, country.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [fetchLeaderboard, country]);

  const getCategoryPoints = (entry: LeaderboardEntry) => {
    if (category === "quran") return entry.quranPoints;
    if (category === "dhikr") return entry.dhikrPoints;
    if (category === "challenges") return entry.challengesPoints;
    return entry.totalPoints;
  };

  const counts = data?.categoryCounts ?? {
    ibadah: 0,
    quran: 0,
    dhikr: 0,
    challenges: 0,
  };
  const entries = data?.entries ?? [];
  const top3 = data?.top3 ?? [];
  const meta = data?.meta ?? { page: 1, totalPages: 1, total: 0, limit: 20 };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Ranking &amp; Leaderboard
          </h1>
          <p className="text-xs text-slate-500">
            Track top performers across Ibadah, Quran, Dhikr, and Challenges.
          </p>
        </div>
      </div>

      {/* Category Participation Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Ibadah Active"
          value={counts.ibadah}
          sub="Users with ibadah points"
          icon={<FaMosque className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Quran Active"
          value={counts.quran}
          sub="Users with Quran points"
          icon={<FaQuran className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Dhikr Active"
          value={counts.dhikr}
          sub="Users with dhikr points"
          icon={<FaStarAndCrescent className="w-4 h-4" />}
          tone="amber"
        />
        <StatCard
          label="Challenges Active"
          value={counts.challenges}
          sub="Users with challenge points"
          icon={<FaTrophy className="w-4 h-4" />}
          tone="purple"
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ibadah", label: "Overall Ibadah" },
              { id: "quran", label: "Quran" },
              { id: "dhikr", label: "Dhikr" },
              { id: "challenges", label: "Challenges" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategory(tab.id);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                category === tab.id
                  ? "bg-emerald-900 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <FaGlobe className="w-3.5 h-3.5" />
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as Scope);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
            >
              <option value="global">Global</option>
              <option value="country">By Country</option>
              <option value="nearby">Nearby</option>
            </select>
          </div>
          {scope === "country" && (
            <input
              type="text"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setPage(1);
              }}
              placeholder="Country (e.g. Bangladesh)"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs w-48 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          )}
        </div>
      </div>

      {/* Top 3 Podium */}
      {top3.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {top3.map((entry, idx) => {
            const rank = idx + 1;
            const badgeStyle =
              rank === 1
                ? "bg-amber-100 text-amber-800 border-amber-200"
                : rank === 2
                  ? "bg-slate-100 text-slate-700 border-slate-200"
                  : "bg-orange-100 text-orange-800 border-orange-200";
            return (
              <div
                key={entry._id}
                className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm flex items-center gap-3.5"
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center font-extrabold text-sm shrink-0 ${badgeStyle}`}
                >
                  {rank === 1 ? <FaCrown className="w-4 h-4" /> : `#${rank}`}
                </div>
                {entry.user?.avatar?.url ? (
                  <img
                    src={entry.user.avatar.url}
                    alt={entry.user.fullName || "User"}
                    className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center shrink-0">
                    {(entry.user?.fullName || "U").charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {entry.user?.fullName || "Unknown User"}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {entry.country || entry.user?.country || "Bangladesh"}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-base font-extrabold text-emerald-900">
                    {getCategoryPoints(entry).toLocaleString()}
                  </p>
                  <p className="text-[10px] text-slate-400 uppercase font-semibold">
                    pts
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Mobile Compact Boxes */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Loading leaderboard...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No leaderboard entries found.
            </div>
          ) : (
            entries.map((entry, idx) => {
              const rank = ((meta.page || 1) - 1) * (meta.limit || 20) + idx + 1;
              return (
                <div key={entry._id} className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-extrabold text-slate-700 w-7 shrink-0">
                        #{rank}
                      </span>
                      {entry.user?.avatar?.url ? (
                        <img
                          src={entry.user.avatar.url}
                          alt={entry.user.fullName || "User"}
                          className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                          {(entry.user?.fullName || "U").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {entry.user?.fullName || "Unknown User"}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {entry.city
                            ? `${entry.city}, ${entry.country || ""}`
                            : entry.country || entry.user?.country || "Bangladesh"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold text-emerald-900">
                        {entry.totalPoints.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-slate-400">pts</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center bg-slate-50 rounded-lg p-1.5 text-[10px]">
                    <div>
                      <p className="text-slate-400">Ibadah</p>
                      <p className="font-bold text-slate-800">{entry.ibadahPoints}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Quran</p>
                      <p className="font-bold text-slate-800">{entry.quranPoints}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Dhikr</p>
                      <p className="font-bold text-slate-800">{entry.dhikrPoints}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Weekly</p>
                      <p className="font-bold text-emerald-700">{entry.weeklyPoints}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3.5 px-4">Rank</th>
                <th className="py-3.5 px-4">User</th>
                <th className="py-3.5 px-4">Total</th>
                <th className="py-3.5 px-4">Ibadah</th>
                <th className="py-3.5 px-4">Quran</th>
                <th className="py-3.5 px-4">Dhikr</th>
                <th className="py-3.5 px-4">Challenges</th>
                <th className="py-3.5 px-4">Weekly</th>
                <th className="py-3.5 px-4 text-right">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 text-xs">
                    Loading leaderboard...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 text-xs">
                    No leaderboard entries found.
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => {
                  const rank = ((meta.page || 1) - 1) * (meta.limit || 20) + idx + 1;
                  return (
                    <tr key={entry._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-800">
                        <span className="inline-flex items-center gap-1">
                          {rank <= 3 && <FaMedal className="text-amber-500 w-3.5 h-3.5" />}
                          #{rank}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {entry.user?.avatar?.url ? (
                            <img
                              src={entry.user.avatar.url}
                              alt={entry.user.fullName || "User"}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                              {(entry.user?.fullName || "U").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-900">
                              {entry.user?.fullName || "Unknown User"}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {entry.city
                                ? `${entry.city}, ${entry.country || ""}`
                                : entry.country || entry.user?.country || "Bangladesh"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-900">
                        {entry.totalPoints.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {entry.ibadahPoints.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {entry.quranPoints.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {entry.dhikrPoints.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {entry.challengesPoints.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-blue-700">
                        {entry.weeklyPoints.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-500">
                        {entry.lastActivityAt
                          ? new Date(entry.lastActivityAt).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
