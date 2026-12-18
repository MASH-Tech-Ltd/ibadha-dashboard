"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FaArrowDown,
  FaArrowRight,
  FaArrowUp,
  FaBan,
  FaCalendarCheck,
  FaCheckCircle,
  FaEye,
  FaLock,
  FaMosque,
  FaQuran,
  FaSearch,
  FaTrophy,
  FaUsers,
  FaUserShield,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { useAuth } from "@/context/AuthContext";
import { api, getApiErrorMessage } from "@/utils/api";
import {
  getClientCache,
  invalidateClientCache,
  setClientCache,
} from "@/utils/clientCache";
import { Modal, Pagination, StatCard, StatusBadge } from "@/components/ui/FormControls";

interface UserRow {
  _id: string;
  fullName: string;
  username?: string;
  email?: string;
  phone?: string;
  role: "user" | "admin";
  status: "active" | "suspended" | "banned";
  provider?: string;
  country?: string;
  language?: string;
  gender?: string;
  bio?: string;
  location?: { city?: string; country?: string };
  followersCount?: number;
  followingCount?: number;
  settings?: { madhab?: string; calculationMethod?: string };
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  lastLoginAt?: string;
  avatar?: { url?: string };
  createdAt: string;
}

interface UserDetailsData {
  ranking: {
    currentRank: number | null;
    previousRank: number | null;
    rankDelta: number;
    totalPoints: number;
    weeklyPoints: number;
    breakdown: {
      ibadah: number;
      quran: number;
      dhikr: number;
      challenges: number;
    };
    lastActivityAt: string | null;
  };
  progress: {
    prayer: {
      daysLogged: number;
      totalPrayersCompleted: number;
      recentLogs: Array<{
        date: string;
        completedCount: number;
        fajr: boolean;
        dhuhr: boolean;
        asr: boolean;
        maghrib: boolean;
        isha: boolean;
      }>;
    };
    tasbih: {
      dailyGoal: number;
      todayCount: number;
      totalCount: number;
      streakDays: number;
      lastActiveDate: string | null;
    };
    quran: {
      totalAyahsRead: number;
      lastRead?: {
        surahNumber?: number;
        ayahNumber?: number;
        ayahKey?: string;
        juz?: number;
        page?: number;
        readAt?: string;
      } | null;
      bookmarksCount: number;
      notesCount: number;
      khatamPlans: Array<{
        _id: string;
        title: string;
        dailyTargetAyahs: number;
        completedAyahs: number;
        totalAyahs: number;
        isActive: boolean;
      }>;
    };
    community: {
      postsCount: number;
      voiceRoomsJoinedCount: number;
    };
  };
}

export default function UsersPage() {
  const { user: currentAdmin } = useAuth();
  const initialUsersCache = getClientCache<{
    data?: UserRow[];
    meta?: { page: number; totalPages: number; total: number };
  }>("users:1:::user");
  const [users, setUsers] = useState<UserRow[]>(initialUsersCache?.data ?? []);
  const [loading, setLoading] = useState(!initialUsersCache?.data);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("user");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState(
    initialUsersCache?.meta ?? { page: 1, totalPages: 1, total: 0 },
  );
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserRow | null>(null);
  const [userDetails, setUserDetails] = useState<UserDetailsData | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [ovStats, setOvStats] = useState<{
    total: number;
    active: number;
    restricted: number;
  } | null>(getClientCache<{ users?: { total: number; active: number; restricted: number } }>("admin:overview")?.users ?? null);

  const fetchUsers = useCallback(async () => {
    const cacheKey = `users:${page}:${search.trim()}:${statusFilter}:${roleFilter}`;
    const cached = getClientCache<{
      data?: UserRow[];
      meta?: { page: number; totalPages: number; total: number };
    }>(cacheKey);
    if (cached?.data) {
      setUsers(cached.data);
      if (cached.meta) setMeta(cached.meta);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "15");
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (roleFilter) params.set("role", roleFilter);

      const res = await api.get(`/admin/users?${params.toString()}`);
      setUsers(res.data?.data ?? []);
      setMeta(res.data?.meta ?? { page: 1, totalPages: 1, total: 0 });
      setClientCache(cacheKey, res.data);
      if (!ovStats) {
        api
          .get("/admin/overview")
          .then((ovRes) => {
            if (ovRes.data?.data?.users) {
              setOvStats(ovRes.data.data.users);
              setClientCache("admin:overview", ovRes.data.data);
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      if (!cached) toast.error(getApiErrorMessage(err, "Failed to load users"));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, roleFilter]);

  useEffect(() => {
    if (!search.trim()) {
      fetchUsers();
      return;
    }
    const timer = setTimeout(fetchUsers, 200);
    return () => clearTimeout(timer);
  }, [fetchUsers, search]);

  const handleStatusChange = async (
    userId: string,
    status: "active" | "suspended" | "banned",
  ) => {
    if (userId === currentAdmin?._id) {
      toast.error("You cannot change your own status");
      return;
    }
    setUpdatingId(userId);
    try {
      await api.patch(`/admin/users/${userId}/status`, { status });
      toast.success(`User status updated to ${status}`);
      invalidateClientCache("users:");
      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? { ...u, status } : u)),
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const openUserDetails = async (u: UserRow) => {
    setSelectedUser(u);
    const cacheKey = `user-details:${u._id}`;
    const cached = getClientCache<UserDetailsData>(cacheKey);
    if (cached) {
      setUserDetails(cached);
      setDetailsLoading(false);
    } else {
      setUserDetails(null);
      setDetailsLoading(true);
    }
    try {
      const res = await api.get(`/admin/users/${u._id}/details`);
      const data = res.data?.data as UserDetailsData | undefined;
      if (data) {
        setUserDetails(data);
        setClientCache(cacheKey, data);
      }
    } catch {
      // Keep basic user info visible even if details fail
    } finally {
      setDetailsLoading(false);
    }
  };

  const adminCountOnPage = users.filter((u) => u.role === "admin").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Users Management</h1>
          <p className="text-xs text-slate-500">
            Search, filter, inspect ranking & progress, and manage user accounts.
          </p>
        </div>
        <Link
          href="/dashboard/leaderboard"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-900 text-white text-xs font-semibold hover:bg-emerald-800 shadow-sm w-fit"
        >
          <FaTrophy className="w-3.5 h-3.5 text-amber-300" /> View Leaderboard
        </Link>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Total Users"
          value={ovStats?.total ?? meta.total}
          sub="Registered accounts"
          icon={<FaUsers className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Active Users"
          value={ovStats?.active ?? users.filter((u) => u.status === "active").length}
          sub="Verified & active"
          icon={<FaCheckCircle className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Restricted"
          value={ovStats?.restricted ?? 0}
          sub="Suspended or banned"
          icon={<FaBan className="w-4 h-4" />}
          tone="red"
        />
        <StatCard
          label="Admins (Current View)"
          value={adminCountOnPage}
          sub={`Out of ${users.length} listed`}
          icon={<FaUserShield className="w-4 h-4" />}
          tone="purple"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <FaSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="banned">Banned</option>
        </select>

        <select
          value={roleFilter}
          onChange={(e) => {
            setPage(1);
            setRoleFilter(e.target.value);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="">All Roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Mobile Compact Boxes */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Loading users...
            </div>
          ) : users.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No users found matching your filters.
            </div>
          ) : (
            users.map((u) => (
              <div key={u._id} className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {u.avatar?.url ? (
                      <img
                        src={u.avatar.url}
                        alt={u.fullName}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center border border-emerald-200 shrink-0">
                        {(u.fullName || "U").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {u.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {u.email || u.phone || "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge status={u.status} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500">
                    {u.country || "Bangladesh"} • {u.role}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openUserDetails(u)}
                      title="View User Details, Ranking & Progress"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                    >
                      <FaEye className="w-3 h-3" /> View
                    </button>
                    {u._id === currentAdmin?._id || u.role === "admin" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-semibold">
                        <FaLock className="w-2.5 h-2.5" /> Protected
                      </span>
                    ) : (
                      <select
                        disabled={updatingId === u._id}
                        value={u.status}
                        onChange={(e) =>
                          handleStatusChange(
                            u._id,
                            e.target.value as "active" | "suspended" | "banned",
                          )
                        }
                        className="text-[11px] px-2 py-1 rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspend</option>
                        <option value="banned">Ban</option>
                      </select>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">User</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Country</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No users found matching your filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-3">
                        {u.avatar?.url ? (
                          <img
                            src={u.avatar.url}
                            alt={u.fullName}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center border border-emerald-200 shrink-0">
                            {(u.fullName || "U").charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span>{u.fullName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <div>{u.email || "—"}</div>
                      <div className="text-slate-400">{u.phone || ""}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {u.country || "Bangladesh"}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={u.role} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openUserDetails(u)}
                          title="View User Details, Ranking & Progress"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          <FaEye className="w-3.5 h-3.5" />
                        </button>
                        {u._id === currentAdmin?._id || u.role === "admin" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-semibold">
                            <FaLock className="w-3 h-3" /> Protected
                          </span>
                        ) : (
                          <select
                            disabled={updatingId === u._id}
                            value={u.status}
                            onChange={(e) =>
                              handleStatusChange(
                                u._id,
                                e.target.value as "active" | "suspended" | "banned",
                              )
                            }
                            className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                          >
                            <option value="active">Active</option>
                            <option value="suspended">Suspend</option>
                            <option value="banned">Ban</option>
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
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

      {/* User Details Modal */}
      <Modal
        open={Boolean(selectedUser)}
        onClose={() => {
          setSelectedUser(null);
          setUserDetails(null);
        }}
        title="User Details, Ranking & Progress"
        maxWidth="max-w-2xl"
      >
        {selectedUser && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              {selectedUser.avatar?.url ? (
                <img
                  src={selectedUser.avatar.url}
                  alt={selectedUser.fullName}
                  className="w-16 h-16 rounded-full object-cover border-2 border-emerald-200 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 text-xl font-extrabold flex items-center justify-center border-2 border-emerald-200 shrink-0">
                  {(selectedUser.fullName || "U").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {selectedUser.fullName}
                </h3>
                {selectedUser.username && (
                  <p className="text-xs font-medium text-emerald-700">
                    @{selectedUser.username}
                  </p>
                )}
                <p className="text-xs text-slate-500 truncate">
                  {selectedUser.email || "No email"}
                </p>
                <div className="flex items-center gap-2 mt-1.5">
                  <StatusBadge status={selectedUser.role} />
                  <StatusBadge status={selectedUser.status} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Phone Number</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {selectedUser.phone || "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Country</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {selectedUser.country || "Bangladesh"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">City / Location</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {selectedUser.location?.city || "—"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Language</p>
                <p className="text-slate-800 font-semibold mt-0.5 uppercase">
                  {selectedUser.language || "bn"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Gender</p>
                <p className="text-slate-800 font-semibold mt-0.5 capitalize">
                  {(selectedUser.gender || "—").replace(/_/g, " ")}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Auth Provider</p>
                <p className="text-slate-800 font-semibold mt-0.5 capitalize">
                  {selectedUser.provider || "local"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Email Verified</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {selectedUser.isEmailVerified ? "Yes" : "No"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Phone Verified</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {selectedUser.isPhoneVerified ? "Yes" : "No"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Followers / Following</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {selectedUser.followersCount ?? 0} / {selectedUser.followingCount ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Madhab / Method</p>
                <p className="text-slate-800 font-semibold mt-0.5 capitalize">
                  {selectedUser.settings?.madhab || "hanafi"} •{" "}
                  {selectedUser.settings?.calculationMethod || "karachi"}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Joined</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {new Date(selectedUser.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-slate-400 font-semibold uppercase">Last Login</p>
                <p className="text-slate-800 font-semibold mt-0.5">
                  {selectedUser.lastLoginAt
                    ? new Date(selectedUser.lastLoginAt).toLocaleString()
                    : "—"}
                </p>
              </div>
            </div>

            {selectedUser.bio && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <p className="text-slate-400 font-semibold uppercase mb-1">Bio</p>
                <p className="text-slate-700">{selectedUser.bio}</p>
              </div>
            )}

            {/* Ranking & Progress Section */}
            {detailsLoading && !userDetails ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Loading ranking & progress details...
              </div>
            ) : userDetails ? (
              <div className="space-y-4 pt-3 border-t border-slate-100">
                {/* Ranking Card */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5">
                      <FaTrophy className="text-amber-500" /> Ranking & Leaderboard
                    </h4>
                    <Link
                      href="/dashboard/leaderboard"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Open Full Leaderboard <FaArrowRight className="w-2.5 h-2.5" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                      <p className="text-amber-700 font-semibold uppercase text-[10px]">
                        Global Rank
                      </p>
                      <p className="text-lg font-extrabold text-amber-900 mt-0.5">
                        {userDetails.ranking.currentRank
                          ? `#${userDetails.ranking.currentRank}`
                          : "Unranked"}
                      </p>
                      {userDetails.ranking.rankDelta !== 0 && (
                        <p className="text-[10px] text-amber-700 inline-flex items-center gap-1 mt-0.5">
                          {userDetails.ranking.rankDelta > 0 ? (
                            <>
                              <FaArrowUp className="w-2.5 h-2.5" /> +
                              {userDetails.ranking.rankDelta}
                            </>
                          ) : (
                            <>
                              <FaArrowDown className="w-2.5 h-2.5" />{" "}
                              {userDetails.ranking.rankDelta}
                            </>
                          )}{" "}
                          vs prev
                        </p>
                      )}
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                      <p className="text-emerald-700 font-semibold uppercase text-[10px]">
                        Total Points
                      </p>
                      <p className="text-lg font-extrabold text-emerald-900 mt-0.5">
                        {userDetails.ranking.totalPoints.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-emerald-700">
                        Weekly: {userDetails.ranking.weeklyPoints.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-500 font-semibold uppercase text-[10px]">
                        Ibadah / Quran
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {userDetails.ranking.breakdown.ibadah} /{" "}
                        {userDetails.ranking.breakdown.quran}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-500 font-semibold uppercase text-[10px]">
                        Dhikr / Challenges
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-1">
                        {userDetails.ranking.breakdown.dhikr} /{" "}
                        {userDetails.ranking.breakdown.challenges}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Prayer & Tasbih */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5 mb-2">
                    <FaMosque className="text-emerald-700" /> Prayer & Tasbih Progress
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">
                        Prayers Logged
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {userDetails.progress.prayer.totalPrayersCompleted}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {userDetails.progress.prayer.daysLogged} days
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">
                        Total Dhikr
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {userDetails.progress.tasbih.totalCount.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Today: {userDetails.progress.tasbih.todayCount}/
                        {userDetails.progress.tasbih.dailyGoal}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-400 font-semibold uppercase text-[10px] flex items-center gap-1">
                        <FaCalendarCheck className="text-emerald-700" /> Tasbih Streak
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {userDetails.progress.tasbih.streakDays} days
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">
                        Community & Rooms
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {userDetails.progress.community.postsCount} posts •{" "}
                        {userDetails.progress.community.voiceRoomsJoinedCount} rooms
                      </p>
                    </div>
                  </div>
                </div>

                {/* Quran Reading & Khatam */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5 mb-2">
                    <FaQuran className="text-emerald-700" /> Quran Reading Progress
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">
                        Ayahs Read
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {userDetails.progress.quran.totalAyahsRead.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">
                        Last Read
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {userDetails.progress.quran.lastRead?.ayahKey
                          ? `Ayah ${userDetails.progress.quran.lastRead.ayahKey} (Juz ${userDetails.progress.quran.lastRead.juz ?? "—"})`
                          : "—"}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">
                        Bookmarks / Notes
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">
                        {userDetails.progress.quran.bookmarksCount} /{" "}
                        {userDetails.progress.quran.notesCount}
                      </p>
                    </div>
                  </div>

                  {userDetails.progress.quran.khatamPlans.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {userDetails.progress.quran.khatamPlans.map((plan) => {
                        const pct = Math.min(
                          100,
                          Math.round(
                            (plan.completedAyahs / Math.max(1, plan.totalAyahs)) * 100,
                          ),
                        );
                        return (
                          <div
                            key={plan._id}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-semibold text-slate-800">
                                {plan.title}
                              </span>
                              <span className="text-[11px] font-semibold text-emerald-700">
                                {plan.completedAyahs}/{plan.totalAyahs} ayahs ({pct}%)
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full bg-emerald-600 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );
}
