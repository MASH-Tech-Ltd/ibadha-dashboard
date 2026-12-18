"use client";

import React, { useEffect, useState } from "react";
import {
  FaCamera,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaSave,
  FaSignOutAlt,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { useAuth } from "@/context/AuthContext";
import { api, getApiErrorMessage } from "@/utils/api";
import { invalidateClientCache } from "@/utils/clientCache";
import {
  changePasswordFormSchema,
  profileFormSchema,
  validateForm,
} from "@/utils/validators";
import { FormField, StatusBadge } from "@/components/ui/FormControls";

interface ProfileData {
  _id: string;
  fullName: string;
  email?: string;
  phone?: string;
  bio?: string;
  country?: string;
  language?: "bn" | "en" | "ar" | "ur";
  gender?: "male" | "female" | "other" | "prefer_not_to_say";
  role: string;
  status: string;
  avatar?: { url?: string };
}

export default function ProfileAndSecurityPage() {
  const { user, updateUserState, logout } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);

  // Profile state
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("Bangladesh");
  const [language, setLanguage] = useState<"bn" | "en" | "ar" | "ur">("bn");
  const [gender, setGender] = useState<
    "male" | "female" | "other" | "prefer_not_to_say"
  >("prefer_not_to_say");
  const [avatarPreview, setAvatarPreview] = useState<string>(user?.avatar?.url ?? "");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  // Security / password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    api
      .get("/user/me")
      .then((res) => {
        const p = (res.data?.data?.user ?? res.data?.data) as ProfileData | undefined;
        if (p) {
          setProfile(p);
          setFullName(p.fullName ?? "");
          setBio(p.bio ?? "");
          setCountry(p.country ?? "Bangladesh");
          setLanguage(p.language ?? "bn");
          if (p.gender) setGender(p.gender);
          if (p.avatar?.url) setAvatarPreview(p.avatar.url);
        }
      })
      .catch((err) => toast.error(getApiErrorMessage(err)));
  }, []);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }

    setSelectedFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    toast.success("Photo selected. Click Save Changes to update.");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(profileFormSchema, {
      fullName,
      bio,
      country,
      language,
      gender,
    });
    if (!v.success) {
      setProfileErrors(v.errors);
      return;
    }
    setProfileErrors({});
    setSavingProfile(true);

    try {
      const fd = new FormData();
      fd.append("fullName", v.data.fullName);
      if (v.data.bio !== undefined) fd.append("bio", v.data.bio);
      fd.append("country", v.data.country);
      fd.append("language", v.data.language);
      if (v.data.gender) fd.append("gender", v.data.gender);
      if (selectedFile) {
        fd.append("avatar", selectedFile);
      }

      const res = await api.patch("/user/me", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const updated = (res.data?.data?.user ?? res.data?.data) as ProfileData | undefined;
      if (updated) {
        setProfile(updated);
        setFullName(updated.fullName ?? "");
        setBio(updated.bio ?? "");
        setCountry(updated.country ?? "Bangladesh");
        if (updated.language) setLanguage(updated.language);
        if (updated.gender) setGender(updated.gender);
        if (updated.avatar?.url) setAvatarPreview(updated.avatar.url);
        updateUserState({
          _id: updated._id,
          fullName: updated.fullName,
          email: updated.email,
          phone: updated.phone,
          role: (updated.role as "admin" | "user") ?? "admin",
          status: updated.status ?? "active",
          avatar: updated.avatar,
        });
      }
      setSelectedFile(null);
      invalidateClientCache("users:");
      toast.success("Profile updated successfully");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to update profile"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateForm(changePasswordFormSchema, {
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!v.success) {
      setPasswordErrors(v.errors);
      return;
    }
    setPasswordErrors({});
    setSavingPassword(true);
    try {
      await api.post("/auth/change-password", v.data);
      toast.success("Password changed! Please sign in again.");
      await logout();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const firstLetter = (fullName || user?.fullName || "A").charAt(0).toUpperCase();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Profile &amp; Security
          </h1>
          <p className="text-xs text-slate-500">
            Manage your personal details, avatar, and account password.
          </p>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
        >
          <FaSignOutAlt className="w-3.5 h-3.5 text-slate-500" /> Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Profile Section */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative w-20 h-20 shrink-0">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt={fullName}
                className="w-20 h-20 rounded-full object-cover border-2 border-emerald-200"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-emerald-800 text-amber-300 text-2xl font-extrabold flex items-center justify-center border-2 border-emerald-200">
                {firstLetter}
              </div>
            )}
            {savingProfile && (
              <div className="absolute inset-0 rounded-full bg-black/55 flex items-center justify-center text-[10px] font-bold text-white">
                Updating...
              </div>
            )}
            <label
              title="Change photo"
              className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white border-2 border-white flex items-center justify-center cursor-pointer shadow-xs transition"
            >
              <FaCamera className="w-3 h-3" />
              <input
                type="file"
                accept="image/*"
                disabled={savingProfile}
                onChange={handleImageSelect}
                className="hidden"
              />
            </label>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {fullName || user?.fullName}
              </h2>
              <StatusBadge status={profile?.role || user?.role || "admin"} />
              <StatusBadge status={profile?.status || user?.status || "active"} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {profile?.email || user?.email || "—"}
              {profile?.phone ? ` • ${profile.phone}` : ""}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="p-4 sm:p-6 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full Name" required error={profileErrors.fullName}>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
              />
            </FormField>

            <FormField label="Country" required error={profileErrors.country}>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Language" required error={profileErrors.language}>
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as "bn" | "en" | "ar" | "ur")
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
              >
                <option value="bn">Bengali (bn)</option>
                <option value="en">English (en)</option>
                <option value="ar">Arabic (ar)</option>
                <option value="ur">Urdu (ur)</option>
              </select>
            </FormField>

            <FormField label="Gender" error={profileErrors.gender}>
              <select
                value={gender}
                onChange={(e) =>
                  setGender(
                    e.target.value as
                      | "male"
                      | "female"
                      | "other"
                      | "prefer_not_to_say",
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
              >
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </FormField>
          </div>

          <FormField label="Bio" error={profileErrors.bio}>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write a short bio..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
            />
          </FormField>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold disabled:opacity-60"
            >
              <FaSave className="w-3.5 h-3.5" />
              {savingProfile ? "Updating..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>

        {/* Security / Change Password Section */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FaLock className="w-3.5 h-3.5 text-emerald-700" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Change Password
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            {showPasswords ? (
              <>
                <FaEyeSlash className="w-3.5 h-3.5" /> Hide
              </>
            ) : (
              <>
                <FaEye className="w-3.5 h-3.5" /> Show
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleChangePassword} className="p-4 sm:p-6 space-y-4" noValidate>
          <FormField
            label="Current Password"
            required
            error={passwordErrors.currentPassword}
          >
            <input
              type={showPasswords ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
            />
          </FormField>

          <div className="space-y-4">
            <FormField
              label="New Password"
              required
              error={passwordErrors.newPassword}
              hint="Min 8 chars, 1 letter & 1 number"
            >
              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
              />
            </FormField>

            <FormField
              label="Confirm New Password"
              required
              error={passwordErrors.confirmPassword}
            >
              <input
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
              />
            </FormField>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100">
            <p className="text-[11px] text-slate-400">
              You will be signed out after updating your password.
            </p>
            <button
              type="submit"
              disabled={savingPassword}
              className="px-5 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold disabled:opacity-60 shrink-0"
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
