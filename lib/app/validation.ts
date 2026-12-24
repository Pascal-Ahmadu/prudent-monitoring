/**
 * Input schemas for the application layer. Server actions reuse these so the
 * UI and the use cases agree on what is valid.
 */

import { z } from 'zod';
import { EVIDENCE_ALLOWED_TYPES, EVIDENCE_MAX_BYTES, ValidationError } from './contract';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

const isRealDate = (s: string) => !Number.isNaN(Date.parse(s));

const id = z.string().trim().min(1);
const nonEmpty = z.string().trim().min(1);
const isoDate = z.string().regex(ISO_DATE, 'Expected YYYY-MM-DD').refine(isRealDate, 'Not a real date');
const isoDateTime = z.string().regex(ISO_DATETIME, 'Expected an ISO 8601 timestamp').refine(isRealDate, 'Not a real timestamp');
const kobo = z.number().int().nonnegative();
const positiveKobo = z.number().int().positive();

export const commoditySchema = z.enum(['sesame', 'soybeans', 'lithium']);

export const newInvestorSchema = z.object({ name: nonEmpty });

export const newInvesteeSchema = z.object({ name: nonEmpty, sector: nonEmpty });

export const roleSchema = z.enum(['prudent', 'investor', 'investee']);

export const newUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  name: nonEmpty,
  role: roleSchema,
  partyId: z.string().trim().min(1).nullable().optional(),
});

export const newTransactionSchema = z
  .object({
    investeeId: id,
    investorId: id,
    commodity: commoditySchema,
    sector: nonEmpty,
    startDate: isoDate,
    endDate: isoDate,
    capitalDeployedKobo: positiveKobo,
    expectedVolume: z.number().positive(),
    volumeUnit: nonEmpty,
    procurementPricePerUnitKobo: positiveKobo,
    projectedSellingPricePerUnitKobo: positiveKobo,
    deviationThreshold: z.number().min(0).max(1).default(0.1),
  })
  .refine((t) => t.endDate >= t.startDate, { message: 'endDate must not be before startDate', path: ['endDate'] });

export const newMilestoneSchema = z.object({
  transactionId: id,
  title: nonEmpty,
  dueDate: isoDate,
  expectedValue: z.string().trim().max(120).nullable().optional().default(null),
});

export const observedMetricSchema = z.object({ label: nonEmpty.pipe(z.string().max(60)), value: nonEmpty.pipe(z.string().max(120)) });
export const observedMetricsSchema = z.array(observedMetricSchema).max(20);

export const newReportSchema = z.object({
  transactionId: id,
  title: nonEmpty,
  narrative: z.string().trim(),
  verifiedActualVolume: z.number().nonnegative().nullable().optional().default(null),
  observedMetrics: observedMetricsSchema.optional().default([]),
});

export const draftReportPatchSchema = z
  .object({
    title: nonEmpty.optional(),
    narrative: z.string().trim().optional(),
    verifiedActualVolume: z.number().nonnegative().nullable().optional(),
    observedMetrics: observedMetricsSchema.optional(),
  })
  .refine((p) => Object.keys(p).length > 0, { message: 'Nothing to update' });

export const amendReportSchema = z.object({
  narrative: nonEmpty,
  note: nonEmpty,
});

export const newEvidenceSchema = z.object({
  reportId: id,
  fileName: nonEmpty,
  contentType: z.enum(EVIDENCE_ALLOWED_TYPES),
  sizeBytes: z.number().int().positive().max(EVIDENCE_MAX_BYTES, `Evidence must be at most ${EVIDENCE_MAX_BYTES} bytes`),
  storageKey: nonEmpty,
});

export const newRepaymentSchema = z.object({
  transactionId: id,
  amountKobo: positiveKobo,
  paidAt: isoDateTime,
});

export const newRecommendationSchema = z.object({
  transactionId: id,
  alertId: id.nullable().optional().default(null),
  text: nonEmpty,
});

export const resolutionNoteSchema = nonEmpty;

export { kobo as koboSchema };

/** Parses with a schema or throws ValidationError carrying readable issues. */
export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new ValidationError('Invalid input', issues);
  }
  return result.data;
}
