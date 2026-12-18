"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  FaBookOpen,
  FaCalendarDay,
  FaEdit,
  FaPlus,
  FaQuoteRight,
  FaQuran,
  FaTrash,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import {
  getClientCache,
  invalidateClientCache,
  setClientCache,
} from "@/utils/clientCache";
import { dailyContentFormSchema, validateForm } from "@/utils/validators";
import {
  FormField,
  Modal,
  Pagination,
  StatCard,
  StatusBadge,
} from "@/components/ui/FormControls";

interface DailyContentItem {
  _id: string;
  type: "verse" | "hadith" | "reminder" | "quote";
  scheduledDate?: string;
  arabicText?: string;
  translations: { en: string; bn?: string; ur?: string };
  reference: string;
  author?: string;
  isActive: boolean;
}

const EMPTY_FORM = {
  type: "verse" as "verse" | "hadith" | "reminder" | "quote",
  scheduledDate: "",
  arabicText: "",
  en: "",
  bn: "",
  ur: "",
  reference: "",
  author: "",
};

export default function DailyContentPage() {
  const initialDaily = getClientCache<{
    data?: DailyContentItem[];
    meta?: { page: number; totalPages: number; total: number };
  }>("daily:1:");
  const [items, setItems] = useState<DailyContentItem[]>(initialDaily?.data ?? []);
  const [loading, setLoading] = useState(!initialDaily?.data);
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState(
    initialDaily?.meta ?? { page: 1, totalPages: 1, total: 0 },
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const fetchList = useCallback(async () => {
    const cacheKey = `daily:${page}:${typeFilter}`;
    const cached = getClientCache<{
      data?: DailyContentItem[];
      meta?: { page: number; totalPages: number; total: number };
    }>(cacheKey);
    if (cached?.data) {
      setItems(cached.data);
      if (cached.meta) setMeta(cached.meta);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams({ page: String(page), limit: "12" });
      if (typeFilter) params.set("type", typeFilter);
      const res = await api.get(`/daily-content?${params.toString()}`);
      setItems(res.data?.data ?? []);
      setMeta(res.data?.meta ?? { page: 1, totalPages: 1, total: 0 });
      setClientCache(cacheKey, res.data);
    } catch (err) {
      if (!cached) toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (item: DailyContentItem) => {
    setEditingId(item._id);
    setForm({
      type: item.type,
      scheduledDate: item.scheduledDate ?? "",
      arabicText: item.arabicText ?? "",
      en: item.translations?.en ?? "",
      bn: item.translations?.bn ?? "",
      ur: item.translations?.ur ?? "",
      reference: item.reference,
      author: item.author ?? "",
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(dailyContentFormSchema, form);
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);

    const payload = {
      type: v.data.type,
      ...(v.data.scheduledDate ? { scheduledDate: v.data.scheduledDate } : {}),
      ...(v.data.arabicText ? { arabicText: v.data.arabicText } : {}),
      translations: {
        en: v.data.en,
        ...(v.data.bn ? { bn: v.data.bn } : {}),
        ...(v.data.ur ? { ur: v.data.ur } : {}),
      },
      reference: v.data.reference,
      ...(v.data.author ? { author: v.data.author } : {}),
    };

    try {
      if (editingId) {
        await api.patch(`/daily-content/admin/${editingId}`, payload);
        toast.success("Daily content updated");
      } else {
        await api.post("/daily-content/admin", payload);
        toast.success("Daily content created");
      }
      invalidateClientCache("daily:");
      setModalOpen(false);
      fetchList();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this daily content item?")) return;
    try {
      await api.delete(`/daily-content/admin/${id}`);
      toast.success("Deleted");
      invalidateClientCache("daily:");
      fetchList();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const verseCount = items.filter((i) => i.type === "verse").length;
  const hadithCount = items.filter((i) => i.type === "hadith").length;
  const reminderQuoteCount = items.filter(
    (i) => i.type === "reminder" || i.type === "quote",
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Daily Content</h1>
          <p className="text-xs text-slate-500">
            Schedule Today&apos;s Verse, Hadith, Daily Reminder, and Quotes for app screens.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold transition self-start"
        >
          <FaPlus className="w-3.5 h-3.5" /> Add Daily Content
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <StatCard
          label="Total Scheduled"
          value={meta.total}
          sub="Custom entries in DB"
          icon={<FaCalendarDay className="w-4 h-4" />}
          tone="emerald"
        />
        <StatCard
          label="Verses"
          value={verseCount}
          sub="Today's Verse pool"
          icon={<FaQuran className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Hadiths"
          value={hadithCount}
          sub="Today's Hadith pool"
          icon={<FaBookOpen className="w-4 h-4" />}
          tone="amber"
        />
        <StatCard
          label="Reminders & Quotes"
          value={reminderQuoteCount}
          sub="Home & Ranking cards"
          icon={<FaQuoteRight className="w-4 h-4" />}
          tone="purple"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {["", "verse", "hadith", "reminder", "quote"].map((t) => (
          <button
            key={t || "all"}
            type="button"
            onClick={() => {
              setPage(1);
              setTypeFilter(t);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize border transition ${
              typeFilter === t
                ? "bg-emerald-800 text-white border-emerald-800"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t || "All"}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Loading daily content...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FaCalendarDay className="w-8 h-8 text-emerald-700 mx-auto" />
            <p className="text-sm font-medium text-slate-700">No custom items yet</p>
            <p className="text-xs text-slate-400">
              Built-in fallbacks are active until you schedule custom daily content.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div
                key={item._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50"
              >
                <div className="space-y-1 max-w-3xl">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.type} />
                    {item.scheduledDate && (
                      <span className="text-xs font-semibold text-emerald-700">
                        {item.scheduledDate}
                      </span>
                    )}
                    <span className="text-xs text-slate-400">• {item.reference}</span>
                  </div>
                  {item.arabicText && (
                    <p className="text-base font-medium text-slate-900" dir="rtl">
                      {item.arabicText}
                    </p>
                  )}
                  <p className="text-sm text-slate-700">{item.translations.en}</p>
                  {item.translations.bn && (
                    <p className="text-xs text-slate-500">{item.translations.bn}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    <FaEdit className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item._id)}
                    className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
                  >
                    <FaTrash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          onPageChange={setPage}
        />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Daily Content" : "Create Daily Content"}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Type" required error={errors.type}>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as typeof form.type })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="verse">Today&apos;s Verse</option>
                <option value="hadith">Today&apos;s Hadith</option>
                <option value="reminder">Daily Reminder</option>
                <option value="quote">Inspirational Quote</option>
              </select>
            </FormField>

            <FormField
              label="Scheduled Date"
              error={errors.scheduledDate}
              hint="Optional (YYYY-MM-DD)"
            >
              <input
                type="date"
                value={form.scheduledDate}
                onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>
          </div>

          <FormField label="Arabic Text" error={errors.arabicText}>
            <textarea
              rows={2}
              dir="rtl"
              value={form.arabicText}
              onChange={(e) => setForm({ ...form, arabicText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <FormField label="English Translation" required error={errors.en}>
            <textarea
              rows={2}
              value={form.en}
              onChange={(e) => setForm({ ...form, en: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <FormField label="Bengali Translation" error={errors.bn}>
            <textarea
              rows={2}
              value={form.bn}
              onChange={(e) => setForm({ ...form, bn: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Reference" required error={errors.reference}>
              <input
                type="text"
                placeholder="Quran 94:6 / Sahih Bukhari 1"
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>

            <FormField label="Author / Narrator" error={errors.author}>
              <input
                type="text"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 disabled:opacity-60"
            >
              {submitting ? "Saving..." : editingId ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
