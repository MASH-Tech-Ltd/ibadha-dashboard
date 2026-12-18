"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FaArrowLeft, FaEnvelope, FaKey, FaShieldAlt } from "react-icons/fa";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/utils/api";
import {
  forgotEmailSchema,
  resetPasswordFormSchema,
  validateForm,
  verifyOtpFormSchema,
} from "@/utils/validators";
import { FormField } from "@/components/ui/FormControls";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(forgotEmailSchema, { email });
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await api.post("/auth/forgot-password", { email: v.data.email });
      toast.success("If the email exists, an OTP has been sent.");
      setStep(2);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(verifyOtpFormSchema, { otp });
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const res = await api.post("/auth/verify-reset-otp", {
        email: email.trim().toLowerCase(),
        otp: v.data.otp,
      });
      const token = res.data?.data?.resetToken;
      if (!token) throw new Error("Reset token missing from response");
      setResetToken(token);
      toast.success("OTP verified");
      setStep(3);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Invalid or expired OTP"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(resetPasswordFormSchema, {
      newPassword,
      confirmPassword,
    });
    if (!v.success) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await api.post(`/auth/reset-password/${resetToken}`, v.data);
      toast.success("Password reset successfully! Please sign in.");
      router.replace("/login");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#073125] p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg border border-slate-200 p-7 space-y-5">
        <div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900 mb-3"
          >
            <FaArrowLeft className="w-3 h-3" /> Back to Sign In
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#062c22] border border-emerald-900/20 p-1 flex items-center justify-center shrink-0">
              <img
                src="/images/logo.jpeg"
                alt="IBADAH Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Reset Admin Password</h1>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Step {step} of 3 —{" "}
            {step === 1
              ? "Enter your admin email"
              : step === 2
                ? "Verify the 6-digit OTP"
                : "Set a strong new password"}
          </p>
        </div>

        {step === 1 && (
          <form onSubmit={handleSendOtp} className="space-y-4" noValidate>
            <FormField label="Admin Email" required error={errors.email}>
              <div className="relative">
                <FaEnvelope className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@ibadah.app"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>
            </FormField>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm disabled:opacity-60"
            >
              {submitting ? "Sending OTP..." : "Send Reset OTP"}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
            <FormField label="6-Digit OTP" required error={errors.otp}>
              <div className="relative">
                <FaKey className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-200 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>
            </FormField>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm disabled:opacity-60"
            >
              {submitting ? "Verifying..." : "Verify OTP"}
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <FormField
              label="New Password"
              required
              error={errors.newPassword}
              hint="Min 8 chars, at least 1 letter & 1 number"
            >
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </FormField>
            <FormField label="Confirm Password" required error={errors.confirmPassword}>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </FormField>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-sm disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <FaShieldAlt className="w-4 h-4" />
              {submitting ? "Updating..." : "Reset Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
