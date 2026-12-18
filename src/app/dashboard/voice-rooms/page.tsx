"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FaCalendarAlt,
  FaExclamationTriangle,
  FaMicrophone,
  FaMicrophoneSlash,
  FaShieldAlt,
  FaUsers,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import {
  getClientCache,
  invalidateClientCache,
  setClientCache,
} from "@/utils/clientCache";
import { StatCard, StatusBadge } from "@/components/ui/FormControls";

interface VoiceRoom {
  _id: string;
  title: string;
  subtitle?: string;
  category: string;
  status: string;
  participantCount: number;
  speakerCount: number;
  host?: { fullName?: string };
}

interface VoiceReport {
  _id: string;
  reason: string;
  status: string;
  createdAt: string;
  room?: { _id: string; title: string; status: string };
  reporter?: { fullName?: string; email?: string };
  reportedUser?: { fullName?: string; email?: string };
}

export default function VoiceRoomsPage() {
  const cachedRooms = getClientCache<{ data?: VoiceRoom[] }>("voice:rooms")?.data ?? [];
  const [tab, setTab] = useState<"rooms" | "reports">("rooms");
  const [rooms, setRooms] = useState<VoiceRoom[]>(cachedRooms);
  const [reports, setReports] = useState<VoiceReport[]>([]);
  const [loading, setLoading] = useState(cachedRooms.length === 0);

  const fetchData = useCallback(async () => {
    try {
      const [rRes, repRes] = await Promise.all([
        api.get("/voice-room/rooms?limit=50"),
        api.get("/admin/reports/voice-rooms?limit=50"),
      ]);
      setRooms(rRes.data?.data ?? []);
      setReports(repRes.data?.data ?? []);
      setClientCache("voice:rooms", rRes.data);
    } catch (err) {
      if (cachedRooms.length === 0) toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleEndRoom = async (roomId: string) => {
    if (!confirm("Force end this live voice room?")) return;
    try {
      await api.post(`/voice-room/rooms/${roomId}/moderate`, { action: "end_room" });
      toast.success("Voice room ended");
      invalidateClientCache("voice:");
      fetchData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const handleResolveReport = async (reportId: string, removeTarget: boolean) => {
    try {
      await api.patch(`/admin/reports/voice-rooms/${reportId}`, {
        status: "resolved",
        removeTarget,
      });
      toast.success(
        removeTarget ? "Report resolved and room ended" : "Report marked resolved",
      );
      invalidateClientCache("voice:");
      fetchData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const liveCount = rooms.filter((r) => r.status === "live").length;
  const scheduledCount = rooms.filter((r) => r.status === "scheduled").length;
  const totalParticipants = rooms.reduce((sum, r) => sum + (r.participantCount || 0), 0);
  const pendingCount = reports.filter((r) => r.status === "pending").length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Voice Rooms & Moderation</h1>
        <p className="text-xs text-slate-500">
          Monitor live Agora rooms, terminate policy-violating rooms, and review reports.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Live Rooms"
          value={liveCount}
          sub="Currently broadcasting"
          icon={<FaMicrophone className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Scheduled Rooms"
          value={scheduledCount}
          sub="Upcoming sessions"
          icon={<FaCalendarAlt className="w-4 h-4" />}
          tone="amber"
        />
        <StatCard
          label="Active Listeners"
          value={totalParticipants}
          sub="Across live rooms"
          icon={<FaUsers className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Pending Reports"
          value={pendingCount}
          sub={`${reports.length} total reports`}
          icon={<FaExclamationTriangle className="w-4 h-4" />}
          tone="red"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("rooms")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
            tab === "rooms"
              ? "bg-emerald-800 text-white border-emerald-800"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          Active & Scheduled ({rooms.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("reports")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
            tab === "reports"
              ? "bg-emerald-800 text-white border-emerald-800"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          Reports ({pendingCount} pending)
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading...</div>
        ) : tab === "rooms" ? (
          rooms.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No live or scheduled voice rooms right now.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {rooms.map((room) => (
                <div
                  key={room._id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={room.status} />
                      <span className="text-sm font-bold text-slate-900">
                        {room.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Host: {room.host?.fullName || "Unknown"} • Category:{" "}
                      {room.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                      <FaUsers className="w-3.5 h-3.5" /> {room.participantCount}
                    </span>
                    {room.status !== "ended" && (
                      <button
                        type="button"
                        onClick={() => handleEndRoom(room._id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100"
                      >
                        <FaMicrophoneSlash className="w-3.5 h-3.5" /> End Room
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : reports.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No voice room reports found.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div
                key={rep._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={rep.status} />
                    <span className="text-sm font-semibold text-slate-900">
                      {rep.room?.title || "Voice Room"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 flex items-center gap-1.5">
                    <FaShieldAlt className="w-3.5 h-3.5 text-amber-600" />
                    {rep.reason}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Reported by {rep.reporter?.fullName || "User"} •{" "}
                    {new Date(rep.createdAt).toLocaleString()}
                  </p>
                </div>
                {rep.status === "pending" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep._id, false)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(rep._id, true)}
                      className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                    >
                      Resolve & End Room
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
