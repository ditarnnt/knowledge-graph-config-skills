/**
 * Implements: TC-12, API-10, API-12, API-14
 * Update body: only the applicant fields. Product, request type, segment and channel are fixed (BRL-10),
 * so unknown keys are rejected (.strict()). Field-level rules that depend on parameters are applied in the
 * service (validateFields) so partial saves return one detail per invalid field.
 */
import { z } from 'zod';

const text = z.string().max(200);

export const applicantBody = z
  .object({
    fullName: text,
    nationalId: z.string().max(20),
    dateOfBirth: z.string().max(10),
    mobilePhone: z.string().max(20),
    email: text,
    residentialAddress: z.string().max(300),
    npwp: z.string().max(20),
    employerName: text,
    position: text,
    employmentStartDate: z.string().max(10),
    monthlyIncome: z.number(),
    monthlyObligations: z.number(),
    requestedAmount: z.number(),
    tenorMonths: z.number(),
    purpose: z.string().max(30),
  })
  .partial()
  .strict();
export type ApplicantBody = z.infer<typeof applicantBody>;

export const reviewBody = z.object({
  decision: z.enum(['FORWARD', 'RETURN']),
  reason: z.string().trim().max(500).optional(),
});
export type ReviewBody = z.infer<typeof reviewBody>;
