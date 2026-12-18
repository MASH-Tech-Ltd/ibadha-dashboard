"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FaComments,
  FaFlag,
  FaHeart,
  FaListAlt,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import {
  getClientCache,
  invalidateClientCache,
  setClientCache,
} from "@/utils/clientCache";
import { Pagination, StatCard, StatusBadge } from "@/components/ui/FormControls";

interface CommunityReport {
  _id: string;
  reason: string;
  status: string;
  createdAt: string;
  reporter?: { fullName?: string; email?: string };
  post?: { _id: string; content: string; isDeleted: boolean };
}

interface CommunityPost {
  _id: string;
  content: string;
  category: string;
  likesCount: number;
  commentsCount: number;
  createdAt: string;
  author?: {
    fullName?: string;
    username?: string;
    email?: string;
    phone?: string;
    avatar?: { url?: string };
  };
}

interface PaginationMeta {
  page: number;
  totalPages: number;
  total: number;
}

export default function CommunityModerationPage() {
  const [tab, setTab] = useState<"posts" | "reports">("posts");
  const [postsPage, setPostsPage] = useState(1);
  const [reportsPage, setReportsPage] = useState(1);

  const cachedPosts = getClientCache<{ data?: CommunityPost[]; meta?: PaginationMeta }>(
    `admin:community:posts:${postsPage}`,
  );
  const cachedReports = getClientCache<{
    data?: CommunityReport[];
    meta?: PaginationMeta;
  }>(`admin:community:reports:${reportsPage}`);

  const [reports, setReports] = useState<CommunityReport[]>(cachedReports?.data ?? []);
  const [posts, setPosts] = useState<CommunityPost[]>(cachedPosts?.data ?? []);
  const [postsMeta, setPostsMeta] = useState<PaginationMeta>(
    cachedPosts?.meta ?? { page: 1, totalPages: 1, total: 0 },
  );
  const [reportsMeta, setReportsMeta] = useState<PaginationMeta>(
    cachedReports?.meta ?? { page: 1, totalPages: 1, total: 0 },
  );
  const [loading, setLoading] = useState(
    !cachedPosts?.data && !cachedReports?.data,
  );

  const fetchData = useCallback(async () => {
    const pCacheKey = `admin:community:posts:${postsPage}`;
    const rCacheKey = `admin:community:reports:${reportsPage}`;
    try {
      const [repRes, postRes] = await Promise.all([
        api.get(`/admin/reports/community?page=${reportsPage}&limit=10`),
        api.get(`/admin/community/posts?page=${postsPage}&limit=10`),
      ]);
      setReports(repRes.data?.data ?? []);
      setReportsMeta(repRes.data?.meta ?? { page: reportsPage, totalPages: 1, total: 0 });
      setPosts(postRes.data?.data ?? []);
      setPostsMeta(postRes.data?.meta ?? { page: postsPage, totalPages: 1, total: 0 });
      setClientCache(rCacheKey, repRes.data);
      setClientCache(pCacheKey, postRes.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [postsPage, reportsPage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleResolveReport = async (reportId: string, removeTarget: boolean) => {
    try {
      await api.patch(`/admin/reports/community/${reportId}`, {
        status: "resolved",
        removeTarget,
      });
      toast.success(
        removeTarget ? "Report resolved and post removed" : "Report dismissed",
      );
      invalidateClientCache("admin:community:");
      fetchData();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const pendingCount = reports.filter((r) => r.status === "pending").length;
  const totalLikes = posts.reduce((sum, p) => sum + (p.likesCount || 0), 0);
  const totalComments = posts.reduce((sum, p) => sum + (p.commentsCount || 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900">
          Community Moderation
        </h1>
        <p className="text-xs text-slate-500">
          Monitor the public feed and review flagged community reports.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Pending Reports"
          value={pendingCount}
          sub="Needs moderation"
          icon={<FaFlag className="w-4 h-4" />}
          tone="red"
        />
        <StatCard
          label="Total Reports"
          value={reportsMeta.total}
          sub="All-time queue"
          icon={<FaListAlt className="w-4 h-4" />}
          tone="amber"
        />
        <StatCard
          label="Public Feed Posts"
          value={postsMeta.total}
          sub="Active community posts"
          icon={<FaComments className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Engagement"
          value={totalLikes + totalComments}
          sub={`${totalLikes} likes • ${totalComments} comments`}
          icon={<FaHeart className="w-4 h-4" />}
          tone="blue"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("posts")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
            tab === "posts"
              ? "bg-emerald-800 text-white border-emerald-800"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          Public Feed ({postsMeta.total})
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

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading...</div>
        ) : tab === "posts" ? (
          <>
            {posts.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                No community posts found.
              </div>
            ) : (
              <>
                {/* Mobile Compact Boxes */}
                <div className="md:hidden divide-y divide-slate-100">
                  {posts.map((post) => (
                    <div key={post._id} className="p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {post.author?.avatar?.url ? (
                            <img
                              src={post.author.avatar.url}
                              alt={post.author.fullName || "User"}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                              {(post.author?.fullName || "U").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {post.author?.fullName || "User"}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {post.author?.email || post.author?.phone || "—"}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={post.category} />
                      </div>
                      <p className="text-xs text-slate-700 break-words">
                        {post.content}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {post.likesCount} likes • {post.commentsCount} comments •{" "}
                        {new Date(post.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop Table with Columns */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Poster</th>
                        <th className="py-3.5 px-4">Email / Phone</th>
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4">Content</th>
                        <th className="py-3.5 px-4">Engagement</th>
                        <th className="py-3.5 px-4 text-right">Posted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {posts.map((post) => (
                        <tr key={post._id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {post.author?.avatar?.url ? (
                                <img
                                  src={post.author.avatar.url}
                                  alt={post.author.fullName || "User"}
                                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                                  {(post.author?.fullName || "U")
                                    .charAt(0)
                                    .toUpperCase()}
                                </div>
                              )}
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {post.author?.fullName || "User"}
                                </p>
                                {post.author?.username && (
                                  <p className="text-[11px] text-slate-400">
                                    @{post.author.username}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            <div>{post.author?.email || "—"}</div>
                            {post.author?.phone && (
                              <div className="text-slate-400">{post.author.phone}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={post.category} />
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 max-w-md">
                            <p className="line-clamp-2 break-words">{post.content}</p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {post.likesCount} likes • {post.commentsCount} comments
                          </td>
                          <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                            {new Date(post.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            <Pagination
              page={postsMeta.page}
              totalPages={postsMeta.totalPages}
              total={postsMeta.total}
              onPageChange={setPostsPage}
            />
          </>
        ) : (
          <>
            {reports.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                No community reports found.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {reports.map((rep) => (
                  <div
                    key={rep._id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={rep.status} />
                        <span className="text-xs font-semibold text-red-700 flex items-center gap-1">
                          <FaFlag className="w-3 h-3" /> {rep.reason}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800 line-clamp-2">
                        {rep.post?.content || "[Post unavailable]"}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Reported by {rep.reporter?.fullName || "User"}
                        {rep.reporter?.email ? ` (${rep.reporter.email})` : ""} •{" "}
                        {new Date(rep.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {rep.status === "pending" && (
                      <div className="flex items-center gap-2 shrink-0">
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
                          Remove Post
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <Pagination
              page={reportsMeta.page}
              totalPages={reportsMeta.totalPages}
              total={reportsMeta.total}
              onPageChange={setReportsPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
