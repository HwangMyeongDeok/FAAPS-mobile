import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

/**
 * Field rules shared by the sign-up and the register form.
 *
 * Kept in one place so the two forms can never drift apart: the register
 * screen reuses these exact rules and only adds the fields the backend
 * `RegisterRequest` needs on top (date of birth, phone, curriculum).
 */
const accountFields = {
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  studentCode: z.string().min(6, "Invalid student ID"),
};
export const signUpSchema = z
  .object({
    full_name: z.string().min(2, "Name must be at least 2 characters"),
    email: accountFields.email,
    password: accountFields.password,
    confirm_password: z.string(),
    student_code: accountFields.studentCode,
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "The passwords do not match",
    path: ["confirm_password"],
  });

export const updatePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: z.string().min(8, "The new password must be at least 8 characters"),
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "The passwords do not match",
    path: ["confirm_password"],
  });

/**
 * Register form rules live in `register.schema.ts`.
 *
 * They are not re-exported here to keep a single export path
 * (`@/modules/auth/schemas` → `register.schema`).
 */

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;

/**
 * Forgot-password form — a single email field.
 *
 * The backend accepts any syntactically valid address and answers with the
 * same generic message, so the form only validates the shape.
 */
export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email"),
});

/**
 * Reset-password form — a new password plus its confirmation.
 *
 * The backend rule is 8–72 characters with at least one letter and one
 * number (`AuthPasswordService.PASSWORD`); the same rule is mirrored here
 * so the student learns about it before the round-trip.
 */
export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password must be at most 72 characters")
      .regex(/[A-Za-z]/, "Password must contain at least one letter")
      .regex(/\d/, "Password must contain at least one number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
