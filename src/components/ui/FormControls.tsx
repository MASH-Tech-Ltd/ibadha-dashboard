"use client";

import React from "react";
import { FaChevronLeft, FaChevronRight, FaTimes } from "react-icons/fa";

export function FormField({
  label,
  error,
  required,
  children,
  hint,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-800 border-emerald-200",
    live: "bg-emerald-100 text-emerald-800 border-emerald-200",
    resolved: "bg-emerald-100 text-emerald-800 border-emerald-200",
    sahih: "bg-emerald-100 text-emerald-800 border-emerald-200",
    scheduled: "bg-amber-100 text-amber-800 border-amber-200",
    pending: "bg-amber-100 text-amber-800 border-amber-200",
    reviewed: "bg-blue-100 text-blue-800 border-blue-200",
    hasan: "bg-blue-100 text-blue-800 border-blue-200",
    suspended: "bg-orange-100 text-orange-800 border-orange-200",
    daif: "bg-orange-100 text-orange-800 border-orange-200",
    banned: "bg-red-100 text-red-800 border-red-200",
    ended: "bg-slate-100 text-slate-700 border-slate-200",
    admin: "bg-purple-100 text-purple-800 border-purple-200",
    user: "bg-slate-100 text-slate-700 border-slate-200",
  };

  const cls =
    styles[status.toLowerCase()] ?? "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${cls}`}
    >
      {status}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-4">
      <div
        className={`w-full ${maxWidth} bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-center justify-between px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm sm:text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <FaTimes className="w-4 h-4" />
          </button>
        </div>
        <div className="p-3.5 sm:p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}) {
  return (
    <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 border-t border-slate-100 bg-slate-50/50 text-[11px] sm:text-xs text-slate-600">
      <span>
        Page <strong>{page}</strong> of <strong>{Math.max(totalPages, 1)}</strong> ({total}{" "}
        total)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
        >
          <FaChevronLeft className="w-3 h-3" /> Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
        >
          Next <FaChevronRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "emerald",
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  tone?: "emerald" | "amber" | "blue" | "red" | "purple";
}) {
  const toneClasses: Record<string, string> = {
    emerald: "bg-emerald-50 text-emerald-800 border border-emerald-100",
    amber: "bg-slate-100 text-slate-700 border border-slate-200",
    blue: "bg-slate-100 text-slate-700 border border-slate-200",
    red: "bg-red-50 text-red-700 border border-red-100",
    purple: "bg-slate-100 text-slate-700 border border-slate-200",
  };

  return (
    <div className="bg-white rounded-xl p-3 sm:p-5 border border-slate-200 shadow-xs flex flex-col justify-between gap-1.5 sm:gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider leading-tight">
          {label}
        </span>
        <div
          className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${toneClasses[tone] ?? toneClasses.emerald}`}
        >
          {icon}
        </div>
      </div>
      <div>
        <p className="text-lg sm:text-3xl font-extrabold text-slate-900 leading-tight">
          {typeof value === "number" ? value.toLocaleString() : value}
        </p>
        {sub && <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 leading-snug">{sub}</p>}
      </div>
    </div>
  );
}
