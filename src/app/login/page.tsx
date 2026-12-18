"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaMoon,
  FaShieldAlt,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { useAuth } from "@/context/AuthContext";
import { getApiErrorMessage } from "@/utils/api";
import { loginFormSchema, validateForm } from "@/utils/validators";
import { FormField } from "@/components/ui/FormControls";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateForm(loginFormSchema, {
      identifier,
      password,
      rememberMe,
    });

    if (!validation.success) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await login({
        identifier: validation.data.identifier,
        password: validation.data.password,
        rememberMe: validation.data.rememberMe ?? false,
      });
      toast.success("Welcome back, Administrator");
      router.replace("/dashboard");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Invalid credentials"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#073125] p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-[#062c22] px-8 py-6 text-white text-center border-b border-emerald-900">
          <div className="w-13 h-13 rounded-xl bg-[#062c22] border border-amber-400/30 p-1.5 mx-auto mb-3 flex items-center justify-center">
            <img
              src="/images/logo.jpeg"
              alt="IBADAH Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-xl font-bold tracking-tight">IBADAH Admin</h1>
          <p className="text-xs text-emerald-200/80 mt-1">
            Administration Console
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-4" noValidate>
          <FormField
            label="Email or Phone"
            required
            error={errors.identifier}
          >
            <div className="relative">
              <FaEnvelope className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@ibadah.app"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>
          </FormField>

          <FormField label="Password" required error={errors.password}>
            <div className="relative">
              <FaLock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <FaEyeSlash className="w-4 h-4" /> : <FaEye className="w-4 h-4" />}
              </button>
            </div>
          </FormField>

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              Keep me signed in (3 days)
            </label>
            <Link
              href="/forgot"
              className="font-semibold text-emerald-700 hover:text-emerald-800"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm shadow-sm transition disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <FaShieldAlt className="w-4 h-4" />
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
