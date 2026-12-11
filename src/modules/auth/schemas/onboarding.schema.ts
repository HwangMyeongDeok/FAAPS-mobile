/**
 * Complete-registration rules — ported from faaps-fe
 * `src/modules/auth/validations/onboarding.schema.ts` (web
 * `CompleteRegistration` page): studentCode + dateOfBirth + phone.
 * The curriculum is deliberately absent: on web the major/curriculum is
 * chosen later in Profile, never in this step.
 */
import { z } from "zod";

import { dateOfBirthSchema, phoneSchema, studentCodeSchema } from "./register.schema";

export const completeRegistrationSchema = z.object({
  studentCode: studentCodeSchema,
  dateOfBirth: dateOfBirthSchema,
  phone: phoneSchema,
});

export type CompleteRegistrationInput = z.input<typeof completeRegistrationSchema>;
export type CompleteRegistrationValues = z.output<typeof completeRegistrationSchema>;
