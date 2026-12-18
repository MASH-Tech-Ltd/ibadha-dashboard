"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  FaBookOpen,
  FaEye,
  FaLayerGroup,
  FaListOl,
  FaQuran,
  FaSearch,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import { getClientCache, setClientCache } from "@/utils/clientCache";
import { Modal, Pagination, StatCard, StatusBadge } from "@/components/ui/FormControls";

interface Surah {
  surahNumber: number;
  nameSimple: string;
  nameArabic: string;
  nameEnglish?: string;
  ayahCount: number;
  revelationType: "makki" | "madani";
}

interface Ayah {
  ayahKey: string;
  ayahNumber: number;
  juz?: number;
  page?: number;
  textUthmani: string;
}

export default function QuranViewPage() {
  const cachedSurahs = getClientCache<{ data?: Surah[] }>("quran:surahs")?.data ?? [];
  const [surahs, setSurahs] = useState<Surah[]>(cachedSurahs);
  const [loadingList, setLoadingList] = useState(cachedSurahs.length === 0);
  const [search, setSearch] = useState("");
  const [revelationFilter, setRevelationFilter] = useState<"" | "makki" | "madani">("");
  const [surahPage, setSurahPage] = useState(1);
  const SURAH_PAGE_SIZE = 10;

  const [activeSurah, setActiveSurah] = useState<Surah | null>(null);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [ayahPage, setAyahPage] = useState(1);
  const [ayahMeta, setAyahMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loadingAyahs, setLoadingAyahs] = useState(false);

  useEffect(() => {
    api
      .get("/quran/surahs?limit=114")
      .then((res) => {
        setSurahs(res.data?.data ?? []);
        setClientCache("quran:surahs", res.data);
      })
      .catch((err) => {
        if (cachedSurahs.length === 0) toast.error(getApiErrorMessage(err));
      })
      .finally(() => setLoadingList(false));
  }, []);

  useEffect(() => {
    if (!activeSurah) return;
    const cacheKey = `quran:ayahs:${activeSurah.surahNumber}:p${ayahPage}`;
    const cached = getClientCache<{
      data?: { ayahs?: Ayah[] };
      meta?: { page: number; totalPages: number; total: number };
    }>(cacheKey);

    if (cached?.data?.ayahs) {
      setAyahs(cached.data.ayahs);
      if (cached.meta) setAyahMeta(cached.meta);
      setLoadingAyahs(false);
    } else {
      setLoadingAyahs(true);
    }

    api
      .get(`/quran/surahs/${activeSurah.surahNumber}/ayahs?page=${ayahPage}&limit=25`)
      .then((res) => {
        setAyahs(res.data?.data?.ayahs ?? []);
        setAyahMeta(res.data?.meta ?? { page: 1, totalPages: 1, total: 0 });
        setClientCache(cacheKey, res.data);
      })
      .catch((err) => {
        if (!cached) toast.error(getApiErrorMessage(err));
      })
      .finally(() => setLoadingAyahs(false));
  }, [activeSurah, ayahPage]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return surahs.filter((s) => {
      if (revelationFilter && s.revelationType !== revelationFilter) return false;
      if (!q) return true;
      return (
        s.nameSimple.toLowerCase().includes(q) ||
        s.nameArabic.includes(search.trim()) ||
        (s.nameEnglish || "").toLowerCase().includes(q) ||
        String(s.surahNumber) === q
      );
    });
  }, [surahs, search, revelationFilter]);

  const surahTotalPages = Math.max(1, Math.ceil(filteredSurahs.length / SURAH_PAGE_SIZE));
  const paginatedSurahs = useMemo(() => {
    const start = (surahPage - 1) * SURAH_PAGE_SIZE;
    return filteredSurahs.slice(start, start + SURAH_PAGE_SIZE);
  }, [filteredSurahs, surahPage]);
  const makkiCount = surahs.filter((s) => s.revelationType === "makki").length;
  const madaniCount = surahs.filter((s) => s.revelationType === "madani").length;
  const totalAyahsCount =
    surahs.reduce((sum, s) => sum + (s.ayahCount || 0), 0) || 6236;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Quran Directory (Read-Only)</h1>
        <p className="text-xs text-slate-500">
          Browse all 114 Surahs and click any Surah to view its Uthmani ayahs in a modal.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Total Surahs"
          value={surahs.length || 114}
          sub="Canonical Hafs dataset"
          icon={<FaQuran className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Total Ayahs"
          value={totalAyahsCount}
          sub="Across 30 Juz"
          icon={<FaListOl className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Makki Surahs"
          value={makkiCount}
          sub="Revealed in Makkah"
          icon={<FaBookOpen className="w-4 h-4" />}
          tone="amber"
        />
        <StatCard
          label="Madani Surahs"
          value={madaniCount}
          sub="Revealed in Madinah"
          icon={<FaLayerGroup className="w-4 h-4" />}
          tone="purple"
        />
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <FaSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSurahPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search Surah by number, English or Arabic name..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>

        <div className="flex items-center gap-2">
          {(["", "makki", "madani"] as const).map((rev) => (
            <button
              key={rev || "all"}
              type="button"
              onClick={() => {
                setSurahPage(1);
                setRevelationFilter(rev);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize border transition ${
                revelationFilter === rev
                  ? "bg-emerald-800 text-white border-emerald-800"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {rev || "All Surahs"}
            </button>
          ))}
        </div>
      </div>

      {/* Surah Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Mobile Compact Boxes */}
        <div className="md:hidden divide-y divide-slate-100">
          {loadingList ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Loading Surahs...
            </div>
          ) : filteredSurahs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No Surahs found matching your filter.
            </div>
          ) : (
            paginatedSurahs.map((s) => (
              <div
                key={s.surahNumber}
                onClick={() => {
                  setAyahPage(1);
                  setActiveSurah(s);
                }}
                className="p-3 flex items-center justify-between gap-2 hover:bg-emerald-50/40 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                    {s.surahNumber}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {s.nameSimple}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {s.revelationType} • {s.ayahCount} ayahs
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-medium text-slate-900" dir="rtl">
                    {s.nameArabic}
                  </p>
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
                <th className="py-3.5 px-4 w-20">#</th>
                <th className="py-3.5 px-4">Surah Name</th>
                <th className="py-3.5 px-4">Arabic</th>
                <th className="py-3.5 px-4">Revelation</th>
                <th className="py-3.5 px-4">Ayahs</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loadingList ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading Surahs...
                  </td>
                </tr>
              ) : filteredSurahs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No Surahs found matching your filter.
                  </td>
                </tr>
              ) : (
                paginatedSurahs.map((s) => (
                  <tr
                    key={s.surahNumber}
                    onClick={() => {
                      setAyahPage(1);
                      setActiveSurah(s);
                    }}
                    className="hover:bg-emerald-50/40 cursor-pointer transition"
                  >
                    <td className="py-3 px-4 font-bold text-emerald-800">
                      {s.surahNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{s.nameSimple}</div>
                      {s.nameEnglish && (
                        <div className="text-xs text-slate-400">{s.nameEnglish}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-lg font-medium text-slate-900" dir="rtl">
                      {s.nameArabic}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={s.revelationType} />
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                      {s.ayahCount} ayahs
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAyahPage(1);
                          setActiveSurah(s);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        <FaEye className="w-3 h-3" /> View Ayahs
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={surahPage}
          totalPages={surahTotalPages}
          total={filteredSurahs.length}
          onPageChange={setSurahPage}
        />
      </div>

      {/* Read-Only Surah Ayahs Modal */}
      <Modal
        open={Boolean(activeSurah)}
        onClose={() => setActiveSurah(null)}
        title={
          activeSurah
            ? `${activeSurah.surahNumber}. ${activeSurah.nameSimple} (${activeSurah.nameArabic})`
            : "Surah"
        }
        maxWidth="max-w-3xl"
      >
        {activeSurah && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs text-slate-500">
              <span>
                {activeSurah.nameEnglish || activeSurah.nameSimple} •{" "}
                {activeSurah.ayahCount} Ayahs
              </span>
              <StatusBadge status={activeSurah.revelationType} />
            </div>

            {loadingAyahs ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Loading ayahs...
              </div>
            ) : ayahs.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                No ayahs found.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {ayahs.map((a) => (
                  <div key={a.ayahKey} className="py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-bold text-emerald-800">{a.ayahKey}</span>
                      <span>
                        {a.juz ? `Juz ${a.juz}` : ""}{" "}
                        {a.page ? `• Page ${a.page}` : ""}
                      </span>
                    </div>
                    <p className="text-xl text-slate-900 leading-loose" dir="rtl">
                      {a.textUthmani}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <Pagination
              page={ayahMeta.page}
              totalPages={ayahMeta.totalPages}
              total={ayahMeta.total}
              onPageChange={setAyahPage}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
