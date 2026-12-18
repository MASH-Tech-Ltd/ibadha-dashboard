import { z, ZodSchema } from "zod";

export type FieldErrors<T extends Record<string, unknown>> = Partial<
  Record<keyof T, string>
>;

export function validateForm<T extends Record<string, unknown>>(
  schema: ZodSchema<T>,
  values: unknown,
): { success: true; data: T } | { success: false; errors: Record<string, string> } {
  const result = schema.safeParse(values);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "form";
    if (!errors[key]) {
      errors[key] = issue.message;
    }
  }
  return { success: false, errors };
}

// Auth Schemas (matching backend auth.validation.ts)
const passwordRule = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(64, "Password must be at most 64 characters")
  .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, "Must contain at least 1 letter and 1 number");

export const loginFormSchema = z.object({
  identifier: z.string().trim().min(3, "Email or phone is required"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().default(false),
});

export const forgotEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const verifyOtpFormSchema = z.object({
  otp: z
    .string()
    .trim()
    .length(6, "OTP must be exactly 6 digits")
    .regex(/^\d{6}$/, "OTP must contain only digits"),
});

export const resetPasswordFormSchema = z
  .object({
    newPassword: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordRule,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

// Daily Content Schema
export const dailyContentFormSchema = z.object({
  type: z.enum(["verse", "hadith", "reminder", "quote"]),
  scheduledDate: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), {
      message: "Date must be YYYY-MM-DD",
    })
    .optional(),
  arabicText: z.string().trim().optional(),
  en: z.string().trim().min(2, "English translation is required"),
  bn: z.string().trim().optional(),
  ur: z.string().trim().optional(),
  reference: z.string().trim().min(2, "Reference is required").max(200),
  author: z.string().trim().max(140).optional(),
});

// Hadith Schemas
export const createHadithCollectionFormSchema = z.object({
  name: z.string().trim().min(2, "Collection name is required").max(140),
  arabicName: z.string().trim().max(140).optional(),
  author: z.string().trim().max(140).optional(),
  description: z.string().trim().max(500).optional(),
  sortOrder: z.coerce.number().int().default(0),
});

export const createHadithFormSchema = z.object({
  collectionSlug: z.string().trim().min(2, "Collection is required"),
  hadithNumber: z.coerce.number().int().min(1, "Hadith number must be >= 1"),
  bookNumber: z.coerce.number().int().min(1).optional(),
  bookName: z.string().trim().max(200).optional(),
  chapterName: z.string().trim().max(200).optional(),
  arabicText: z.string().trim().min(2, "Arabic text is required"),
  en: z.string().trim().min(2, "English translation is required"),
  bn: z.string().trim().optional(),
  narrator: z.string().trim().max(200).optional(),
  grade: z.enum(["sahih", "hasan", "daif", "mawdu", "unknown"]).default("sahih"),
  reference: z.string().trim().min(2, "Reference is required").max(200),
  tags: z.string().trim().optional(),
});

// Audio Quran Schemas
export const createReciterFormSchema = z.object({
  name: z.string().trim().min(2, "Reciter name is required").max(120),
  arabicName: z.string().trim().max(120).optional(),
  country: z.string().trim().max(80).optional(),
  style: z.enum(["murattal", "mujawwad", "muallim"]).default("murattal"),
  isFeatured: z.boolean().default(false),
});

export const upsertTrackFormSchema = z.object({
  reciterId: z.string().regex(/^[a-f\d]{24}$/i, "Select a valid reciter"),
  surahNumber: z.coerce.number().int().min(1).max(114),
  surahName: z.string().trim().min(1, "Surah name is required").max(120),
  arabicName: z.string().trim().max(120).optional(),
  durationSeconds: z.coerce.number().min(1, "Duration must be at least 1 second"),
  audioUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\/.+/.test(v), "Enter a valid audio URL")
    .optional(),
});

// Notification Broadcast Schema
export const broadcastNotificationFormSchema = z.object({
  userId: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[a-f\d]{24}$/i.test(v), "Invalid MongoDB User ID")
    .optional(),
  type: z.enum(["prayer", "quran", "hadith", "community", "voice_room", "ranking", "system"]),
  title: z.string().trim().min(2, "Title is required").max(140),
  body: z.string().trim().min(2, "Message body is required").max(500),
});

// Quran Admin Edit Schema
export const adminEditAyahFormSchema = z.object({
  textUthmani: z.string().trim().min(1, "Uthmani Arabic text is required"),
  textSimple: z.string().trim().optional(),
  reason: z.string().trim().min(3, "Audit reason is required").max(300),
});

// Admin Profile Update Schema (matching backend updateProfileSchema)
export const profileFormSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  bio: z.string().trim().max(300, "Bio must be at most 300 characters").optional(),
  country: z.string().trim().min(2, "Country is required").max(80),
  language: z.enum(["bn", "en", "ar", "ur"]),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional(),
});
