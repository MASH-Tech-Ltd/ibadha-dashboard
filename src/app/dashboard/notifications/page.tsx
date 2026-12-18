"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FaBell,
  FaCheckDouble,
  FaEnvelopeOpen,
  FaPaperPlane,
  FaRegEnvelope,
  FaSearch,
  FaTimes,
  FaTrash,
  FaUser,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import { getClientCache, setClientCache } from "@/utils/clientCache";
import { broadcastNotificationFormSchema, validateForm } from "@/utils/validators";
import { FormField, StatCard, StatusBadge } from "@/components/ui/FormControls";

interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

interface TargetUserOption {
  _id: string;
  fullName: string;
  email?: string;
}

export default function NotificationsPage() {
  const initialInbox = getClientCache<{
    data?: { notifications?: NotificationItem[]; unreadCount?: number };
  }>("notifications:inbox");
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    initialInbox?.data?.notifications ?? [],
  );
  const [unreadCount, setUnreadCount] = useState(
    initialInbox?.data?.unreadCount ?? 0,
  );
  const [loading, setLoading] = useState(!initialInbox?.data?.notifications);

  const [userId, setUserId] = useState("");
  const [emailQuery, setEmailQuery] = useState("");
  const [userResults, setUserResults] = useState<TargetUserOption[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [selectedTargetUser, setSelectedTargetUser] =
    useState<TargetUserOption | null>(null);
  const [type, setType] = useState<
    "prayer" | "quran" | "hadith" | "community" | "voice_room" | "ranking" | "system"
  >("system");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get("/notification?limit=25");
      setNotifications(res.data?.data?.notifications ?? []);
      setUnreadCount(res.data?.data?.unreadCount ?? 0);
      setClientCache("notifications:inbox", res.data);
    } catch (err) {
      if (notifications.length === 0) toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [notifications.length]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const q = emailQuery.trim();
    if (!q || selectedTargetUser) {
      setUserResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const res = await api.get(
          `/admin/users?search=${encodeURIComponent(q)}&limit=8`,
        );
        setUserResults(res.data?.data ?? []);
      } catch {
        setUserResults([]);
      } finally {
        setSearchingUsers(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [emailQuery, selectedTargetUser]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (emailQuery.trim() && !selectedTargetUser) {
      setErrors({
        userId: "Select a user from the search list or clear to broadcast to all",
      });
      return;
    }
    const v = validateForm(broadcastNotificationFormSchema, {
      userId,
      type,
      title,
      body,
    });
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSending(true);
    try {
      const res = await api.post("/notification/admin/broadcast", {
        ...(v.data.userId ? { userId: v.data.userId } : {}),
        type: v.data.type,
        title: v.data.title,
        body: v.data.body,
      });
      toast.success(
        `Notification sent to ${res.data?.data?.sentCount ?? 1} user(s)`,
      );
      setTitle("");
      setBody("");
      setUserId("");
      setEmailQuery("");
      setSelectedTargetUser(null);
      setUserResults([]);
      fetchNotifications();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch("/notification/read-all");
      toast.success("All notifications marked as read");
      fetchNotifications();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/notification/${id}`);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const readCount = Math.max(0, notifications.length - unreadCount);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Notifications & Broadcast</h1>
        <p className="text-xs text-slate-500">
          Send announcements to all active users or a specific user and manage your inbox.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Inbox Total"
          value={notifications.length}
          sub="Recent notifications"
          icon={<FaBell className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Unread"
          value={unreadCount}
          sub="Awaiting review"
          icon={<FaRegEnvelope className="w-4 h-4" />}
          tone="red"
        />
        <StatCard
          label="Read"
          value={readCount}
          sub="Already opened"
          icon={<FaEnvelopeOpen className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Broadcast Mode"
          value="All / Direct"
          sub="7 categories supported"
          icon={<FaPaperPlane className="w-4 h-4" />}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <FaPaperPlane className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">
              Broadcast Notification
            </h2>
          </div>

          <form onSubmit={handleBroadcast} className="space-y-4" noValidate>
            <FormField
              label="Target User by Email (Optional)"
              error={errors.userId}
              hint="Leave empty to broadcast to all active users"
            >
              {selectedTargetUser ? (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FaUser className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {selectedTargetUser.fullName}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">
                        {selectedTargetUser.email || "No email"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTargetUser(null);
                      setUserId("");
                      setEmailQuery("");
                      setErrors((prev) => ({ ...prev, userId: "" }));
                    }}
                    title="Clear selected user"
                    className="p-1 text-slate-500 hover:text-red-600"
                  >
                    <FaTimes className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <FaSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={emailQuery}
                    onChange={(e) => {
                      setEmailQuery(e.target.value);
                      setUserId("");
                      if (errors.userId) {
                        setErrors((prev) => ({ ...prev, userId: "" }));
                      }
                    }}
                    placeholder="Search user by email..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                  {emailQuery.trim() && (
                    <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                      {searchingUsers ? (
                        <p className="px-3 py-2 text-xs text-slate-400">
                          Searching...
                        </p>
                      ) : userResults.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-slate-400">
                          No user found for &quot;{emailQuery.trim()}&quot;
                        </p>
                      ) : (
                        userResults.map((u) => (
                          <button
                            key={u._id}
                            type="button"
                            onClick={() => {
                              setSelectedTargetUser(u);
                              setUserId(u._id);
                              setEmailQuery("");
                              setUserResults([]);
                              setErrors((prev) => ({ ...prev, userId: "" }));
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-emerald-50 border-b last:border-b-0 border-slate-100"
                          >
                            <p className="text-xs font-semibold text-slate-900">
                              {u.fullName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {u.email || "No email"}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </FormField>

            <FormField label="Category" required error={errors.type}>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as typeof type)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="system">System</option>
                <option value="prayer">Prayer</option>
                <option value="quran">Quran</option>
                <option value="hadith">Hadith</option>
                <option value="community">Community</option>
                <option value="voice_room">Voice Room</option>
                <option value="ranking">Ranking</option>
              </select>
            </FormField>

            <FormField label="Title" required error={errors.title}>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Jummah Mubarak Reminder"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>

            <FormField label="Message Body" required error={errors.body}>
              <textarea
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Don't forget to recite Surah Al-Kahf today."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>

            <button
              type="submit"
              disabled={sending}
              className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <FaPaperPlane className="w-3.5 h-3.5" />
              {sending ? "Sending..." : "Send Notification"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FaBell className="w-4 h-4 text-emerald-700" />
              <h2 className="text-base font-bold text-slate-900">Your Inbox</h2>
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
            >
              <FaCheckDouble className="w-3.5 h-3.5" /> Mark all read
            </button>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No notifications yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <div
                  key={n._id}
                  className={`p-4 flex items-start justify-between gap-4 ${
                    n.isRead ? "bg-white" : "bg-emerald-50/40"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={n.type} />
                      <span className="text-sm font-semibold text-slate-900">
                        {n.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{n.body}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(n._id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <FaTrash className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
