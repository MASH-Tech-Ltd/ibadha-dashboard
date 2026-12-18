"use client";

import React, { useEffect, useState } from "react";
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

interface AnalyticsData {
  windowDays: number;
  activeUsers: { dau: number; wau: number; mau: number };
  newUsers: number;
  moduleUsage: Array<{ module: string; events: number }>;
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const initialAn = getClientCache<{ data?: AnalyticsData }>("analytics:30")?.data ?? null;
  const [data, setData] = useState<AnalyticsData | null>(initialAn);
  const [loading, setLoading] = useState(!initialAn);

  useEffect(() => {
    const cacheKey = `analytics:${days}`;
    const cached = getClientCache<{ data?: AnalyticsData }>(cacheKey)?.data ?? null;
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    api
      .get(`/analytics/admin/summary?days=${days}`)
      .then((res) => {
        setData(res.data?.data ?? null);
        setClientCache(cacheKey, res.data);
      })
      .catch((err) => {
        if (!cached) toast.error(getApiErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }, [days]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Platform Analytics</h1>
          <p className="text-xs text-slate-500">
            DAU, WAU, MAU, new user growth, and feature engagement breakdown.
          </p>
        </div>

        <div className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border ${
                days === d
                  ? "bg-emerald-800 text-white border-emerald-800"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              Last {d} Days
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-sm text-slate-400">
          Loading analytics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {[
              { label: "Daily Active (DAU)", value: data?.activeUsers.dau ?? 0 },
              { label: "Weekly Active (WAU)", value: data?.activeUsers.wau ?? 0 },
              { label: "Monthly Active (MAU)", value: data?.activeUsers.mau ?? 0 },
              { label: `New Users (${days}d)`, value: data?.newUsers ?? 0 },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-xl p-3 sm:p-5 border border-slate-200 shadow-xs"
              >
                <p className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase">
                  {stat.label}
                </p>
                <p className="text-lg sm:text-3xl font-extrabold text-slate-900 mt-1 sm:mt-2">
                  {stat.value.toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl p-3.5 sm:p-6 border border-slate-200 shadow-xs">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-3 sm:mb-4">
              Events by Module ({days} Days)
            </h2>
            {data?.moduleUsage && data.moduleUsage.length > 0 ? (
              <div className="h-56 sm:h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.moduleUsage}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="module" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="events" fill="#0d5c46" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
                No analytics events recorded in this window.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
