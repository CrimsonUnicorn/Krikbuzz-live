import bcrypt from "bcryptjs";
import { z } from "zod";

export const emailSchema = z.string().trim().max(254).pipe(z.email());

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  // bcrypt silently ignores everything after 72 bytes.
  .refine((value) => !bcrypt.truncates(value), "Password must be at most 72 bytes");

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1).max(50),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(1024),
});
