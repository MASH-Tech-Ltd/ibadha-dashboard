"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FaBook,
  FaBookOpen,
  FaCheckCircle,
  FaChevronLeft,
  FaChevronRight,
  FaEye,
  FaPlus,
  FaSearch,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import {
  getClientCache,
  invalidateClientCache,
  setClientCache,
} from "@/utils/clientCache";
import {
  createHadithCollectionFormSchema,
  createHadithFormSchema,
  validateForm,
} from "@/utils/validators";
import {
  FormField,
  Modal,
  Pagination,
  StatCard,
  StatusBadge,
} from "@/components/ui/FormControls";

interface Collection {
  _id: string;
  name: string;
  arabicName?: string;
  slug: string;
  totalHadiths: number;
}

interface HadithItem {
  _id: string;
  collectionSlug: string;
  hadithNumber: number;
  bookNumber?: number;
  bookName?: string;
  chapterName?: string;
  arabicText: string;
  translations: { en?: string; bn?: string };
  narrator?: string;
  grade: string;
  reference: string;
  tags?: string[];
}

export default function HadithPage() {
  const cachedCols =
    getClientCache<{ data?: Collection[] }>("hadith:collections")?.data ?? [];
  const defaultSlug = cachedCols[0]?.slug ?? "";
  const initialHadiths = defaultSlug
    ? getClientCache<{
        data?: { hadiths?: HadithItem[] };
        meta?: { page: number; totalPages: number; total: number };
      }>(`hadith:list:${defaultSlug}::1`)
    : null;
  const [collections, setCollections] = useState<Collection[]>(cachedCols);
  const [selectedSlug, setSelectedSlug] = useState(defaultSlug);
  const [hadiths, setHadiths] = useState<HadithItem[]>(
    initialHadiths?.data?.hadiths ?? [],
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState(
    initialHadiths?.meta ?? { page: 1, totalPages: 1, total: 0 },
  );
  const [loading, setLoading] = useState(!initialHadiths?.data?.hadiths);

  const [viewIndex, setViewIndex] = useState<number | null>(null);
  const [colModal, setColModal] = useState(false);
  const [hadithModal, setHadithModal] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [colForm, setColForm] = useState({
    name: "",
    arabicName: "",
    author: "",
    description: "",
    sortOrder: 0,
  });

  const [hForm, setHForm] = useState({
    collectionSlug: cachedCols[0]?.slug ?? "",
    hadithNumber: 1,
    bookNumber: "",
    bookName: "",
    chapterName: "",
    arabicText: "",
    en: "",
    bn: "",
    narrator: "",
    grade: "sahih" as "sahih" | "hasan" | "daif" | "mawdu" | "unknown",
    reference: "",
    tags: "",
  });

  const fetchCollections = useCallback(async () => {
    try {
      const res = await api.get("/hadith/collections");
      const list: Collection[] = res.data?.data ?? [];
      setCollections(list);
      setClientCache("hadith:collections", res.data);
      if (list.length > 0 && !selectedSlug) {
        setSelectedSlug(list[0]!.slug);
        setHForm((prev) => ({ ...prev, collectionSlug: list[0]!.slug }));
      }
    } catch (err) {
      if (cachedCols.length === 0) toast.error(getApiErrorMessage(err));
    }
  }, [selectedSlug]);

  const fetchHadiths = useCallback(async () => {
    if (!selectedSlug && !search.trim()) {
      setLoading(false);
      return;
    }

    const cacheKey = `hadith:list:${selectedSlug}:${search.trim()}:${page}`;
    const cached = getClientCache<{
      data?: HadithItem[] | { hadiths?: HadithItem[] };
      meta?: { page: number; totalPages: number; total: number };
    }>(cacheKey);
    if (cached) {
      const list = Array.isArray(cached.data)
        ? cached.data
        : cached.data?.hadiths ?? [];
      setHadiths(list);
      if (cached.meta) setMeta(cached.meta);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      if (search.trim()) {
        const params = new URLSearchParams({
          q: search.trim(),
          page: String(page),
          limit: "15",
        });
        if (selectedSlug) params.set("collectionSlug", selectedSlug);
        const res = await api.get(`/hadith/search?${params.toString()}`);
        setHadiths(res.data?.data ?? []);
        setMeta(res.data?.meta ?? { page: 1, totalPages: 1, total: 0 });
        setClientCache(cacheKey, res.data);
      } else {
        const res = await api.get(
          `/hadith/collections/${selectedSlug}/hadiths?page=${page}&limit=15`,
        );
        setHadiths(res.data?.data?.hadiths ?? []);
        setMeta(res.data?.meta ?? { page: 1, totalPages: 1, total: 0 });
        setClientCache(cacheKey, res.data);
      }
    } catch (err) {
      if (!cached) toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedSlug, search, page]);

  useEffect(() => {
    fetchCollections();
  }, [fetchCollections]);

  useEffect(() => {
    if (!search.trim()) {
      fetchHadiths();
      return;
    }
    const t = setTimeout(fetchHadiths, 200);
    return () => clearTimeout(t);
  }, [fetchHadiths, search]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(createHadithCollectionFormSchema, colForm);
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await api.post("/hadith/admin/collections", v.data);
      toast.success("Hadith collection created");
      invalidateClientCache("hadith:");
      setColModal(false);
      fetchCollections();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateHadith = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(createHadithFormSchema, {
      ...hForm,
      bookNumber: hForm.bookNumber ? Number(hForm.bookNumber) : undefined,
    });
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await api.post("/hadith/admin/hadiths", {
        collectionSlug: v.data.collectionSlug,
        hadithNumber: v.data.hadithNumber,
        ...(v.data.bookNumber ? { bookNumber: v.data.bookNumber } : {}),
        ...(v.data.bookName ? { bookName: v.data.bookName } : {}),
        ...(v.data.chapterName ? { chapterName: v.data.chapterName } : {}),
        arabicText: v.data.arabicText,
        translations: {
          en: v.data.en,
          ...(v.data.bn ? { bn: v.data.bn } : {}),
        },
        ...(v.data.narrator ? { narrator: v.data.narrator } : {}),
        grade: v.data.grade,
        reference: v.data.reference,
        tags: v.data.tags
          ? v.data.tags
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
      });
      toast.success("Hadith added");
      invalidateClientCache("hadith:");
      setHadithModal(false);
      fetchHadiths();
      fetchCollections();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const totalSeededHadiths = collections.reduce(
    (sum, c) => sum + (c.totalHadiths || 0),
    0,
  );
  const activeCol = collections.find((c) => c.slug === selectedSlug);
  const sahihOnPage = hadiths.filter((h) => h.grade === "sahih").length;
  const activeHadith = viewIndex !== null ? hadiths[viewIndex] ?? null : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Hadith Library</h1>
          <p className="text-xs text-slate-500">
            Browse Kutub al-Sittah collections, click any hadith to read full Arabic, English & Bengali details.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setErrors({});
              setColModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FaPlus className="w-3 h-3" /> New Collection
          </button>
          <button
            type="button"
            onClick={() => {
              setErrors({});
              setHadithModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold"
          >
            <FaPlus className="w-3 h-3" /> Add Hadith
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Collections"
          value={collections.length}
          sub="Kutub al-Sittah"
          icon={<FaBook className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Total Hadiths"
          value={totalSeededHadiths}
          sub="Arabic + EN + BN"
          icon={<FaBookOpen className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label={activeCol?.name || "Selected Book"}
          value={activeCol?.totalHadiths ?? meta.total}
          sub="Hadiths in collection"
          icon={<FaSearch className="w-4 h-4" />}
          tone="amber"
        />
        <StatCard
          label="Sahih (Current Page)"
          value={sahihOnPage}
          sub={`Out of ${hadiths.length} shown`}
          icon={<FaCheckCircle className="w-4 h-4" />}
          tone="purple"
        />
      </div>

      {/* Collection Pills */}
      <div className="flex flex-wrap gap-2">
        {collections.map((c) => (
          <button
            key={c._id}
            type="button"
            onClick={() => {
              setPage(1);
              setSelectedSlug(c.slug);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-2 ${
              selectedSlug === c.slug
                ? "bg-emerald-800 text-white border-emerald-800"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <FaBookOpen className="w-3.5 h-3.5" />
            {c.name}
            <span className="opacity-75">({c.totalHadiths.toLocaleString()})</span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3">
        <div className="relative">
          <FaSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search hadiths by Arabic, English, Bengali, or reference..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>
      </div>

      {/* Compact Hadith Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Mobile Compact Boxes */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Loading hadiths...
            </div>
          ) : hadiths.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No hadiths found.
            </div>
          ) : (
            hadiths.map((h, idx) => (
              <div
                key={h._id}
                onClick={() => setViewIndex(idx)}
                className="p-3 space-y-1.5 hover:bg-emerald-50/40 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-800">
                    #{h.hadithNumber} • {h.reference}
                  </span>
                  <StatusBadge status={h.grade} />
                </div>
                {(h.bookName || h.chapterName) && (
                  <p className="text-[11px] text-slate-500 truncate">
                    {h.bookName || h.chapterName}
                  </p>
                )}
                <p className="text-xs text-slate-600 line-clamp-2">
                  {h.translations.en || h.translations.bn || h.arabicText}
                </p>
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
                <th className="py-3.5 px-4 w-48">Reference</th>
                <th className="py-3.5 px-4 w-44">Book / Chapter</th>
                <th className="py-3.5 px-4">Preview</th>
                <th className="py-3.5 px-4 w-28">Grade</th>
                <th className="py-3.5 px-4 w-24 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading hadiths...
                  </td>
                </tr>
              ) : hadiths.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No hadiths found.
                  </td>
                </tr>
              ) : (
                hadiths.map((h, idx) => (
                  <tr
                    key={h._id}
                    onClick={() => setViewIndex(idx)}
                    className="hover:bg-emerald-50/40 cursor-pointer transition"
                  >
                    <td className="py-3 px-4 font-bold text-emerald-800">
                      #{h.hadithNumber}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {h.reference}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 truncate max-w-[180px]">
                      {h.bookName || h.chapterName || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-md">
                      <p className="line-clamp-1">
                        {h.translations.en || h.translations.bn || h.arabicText}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={h.grade} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewIndex(idx);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        <FaEye className="w-3 h-3" /> Open
                      </button>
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

      {/* Hadith Reader Modal */}
      <Modal
        open={Boolean(activeHadith)}
        onClose={() => setViewIndex(null)}
        title={activeHadith ? `${activeHadith.reference} (#${activeHadith.hadithNumber})` : "Hadith"}
        maxWidth="max-w-3xl"
      >
        {activeHadith && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="text-xs text-slate-500 space-x-2">
                {activeHadith.bookName && (
                  <span className="font-semibold text-slate-700">
                    Book: {activeHadith.bookName}
                  </span>
                )}
                {activeHadith.narrator && (
                  <span>• Narrator: {activeHadith.narrator}</span>
                )}
              </div>
              <StatusBadge status={activeHadith.grade} />
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-2">
                Arabic Text
              </p>
              <p className="text-xl text-slate-900 leading-loose" dir="rtl">
                {activeHadith.arabicText}
              </p>
            </div>

            {activeHadith.translations.en && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  English Translation
                </p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {activeHadith.translations.en}
                </p>
              </div>
            )}

            {activeHadith.translations.bn && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Bengali Translation
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeHadith.translations.bn}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={viewIndex === null || viewIndex <= 0}
                onClick={() => setViewIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <FaChevronLeft className="w-3 h-3" /> Previous
              </button>
              <span className="text-xs text-slate-400">
                {(viewIndex ?? 0) + 1} of {hadiths.length} on this page
              </span>
              <button
                type="button"
                disabled={viewIndex === null || viewIndex >= hadiths.length - 1}
                onClick={() =>
                  setViewIndex((i) =>
                    i !== null && i < hadiths.length - 1 ? i + 1 : i,
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next <FaChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Collection Modal */}
      <Modal
        open={colModal}
        onClose={() => setColModal(false)}
        title="New Hadith Collection"
      >
        <form onSubmit={handleCreateCollection} className="space-y-4" noValidate>
          <FormField label="Name" required error={errors.name}>
            <input
              type="text"
              value={colForm.name}
              onChange={(e) => setColForm({ ...colForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>
          <FormField label="Arabic Name" error={errors.arabicName}>
            <input
              type="text"
              dir="rtl"
              value={colForm.arabicName}
              onChange={(e) => setColForm({ ...colForm, arabicName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>
          <FormField label="Author" error={errors.author}>
            <input
              type="text"
              value={colForm.author}
              onChange={(e) => setColForm({ ...colForm, author: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setColModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold"
            >
              {submitting ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Hadith Modal */}
      <Modal
        open={hadithModal}
        onClose={() => setHadithModal(false)}
        title="Add Hadith"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateHadith} className="space-y-3.5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Collection" required error={errors.collectionSlug}>
              <select
                value={hForm.collectionSlug}
                onChange={(e) =>
                  setHForm({ ...hForm, collectionSlug: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {collections.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Hadith #" required error={errors.hadithNumber}>
              <input
                type="number"
                min={1}
                value={hForm.hadithNumber}
                onChange={(e) =>
                  setHForm({ ...hForm, hadithNumber: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>
            <FormField label="Grade" required error={errors.grade}>
              <select
                value={hForm.grade}
                onChange={(e) =>
                  setHForm({ ...hForm, grade: e.target.value as typeof hForm.grade })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="sahih">Sahih</option>
                <option value="hasan">Hasan</option>
                <option value="daif">Daif</option>
                <option value="mawdu">Mawdu</option>
                <option value="unknown">Unknown</option>
              </select>
            </FormField>
          </div>

          <FormField label="Arabic Text" required error={errors.arabicText}>
            <textarea
              rows={2}
              dir="rtl"
              value={hForm.arabicText}
              onChange={(e) => setHForm({ ...hForm, arabicText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <FormField label="English Translation" required error={errors.en}>
            <textarea
              rows={2}
              value={hForm.en}
              onChange={(e) => setHForm({ ...hForm, en: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <FormField label="Bengali Translation" error={errors.bn}>
            <textarea
              rows={2}
              value={hForm.bn}
              onChange={(e) => setHForm({ ...hForm, bn: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Reference" required error={errors.reference}>
              <input
                type="text"
                placeholder="Sahih al-Bukhari 1"
                value={hForm.reference}
                onChange={(e) => setHForm({ ...hForm, reference: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>
            <FormField label="Tags (comma-separated)" error={errors.tags}>
              <input
                type="text"
                placeholder="iman, prayer"
                value={hForm.tags}
                onChange={(e) => setHForm({ ...hForm, tags: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHadithModal(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold"
            >
              {submitting ? "Saving..." : "Save Hadith"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
