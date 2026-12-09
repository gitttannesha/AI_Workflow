import { z } from 'zod';
import { LEAD_STATUSES } from '../domain/types';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
const name = z.string().trim().min(1, 'Name is required.').max(200, 'Name is too long.');
const company = z.string().trim().max(200, 'Company is too long.');

export const registerBody = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  email,
  password: z
    .string()
    .min(8, 'Use a password with 8 or more characters.')
    .max(72, 'Password is too long (72 characters max).'),
});

export const loginBody = z.object({ email, password: z.string().min(1).max(72) });

export const leadsQuery = z.object({
  status: z.enum([...LEAD_STATUSES, 'all']).optional(),
  q: z.string().trim().max(100).optional(),
});

export const createLeadBody = z.object({ name, email, company: company.optional() });

export const updateLeadBody = z
  .object({ name: name.optional(), company: company.nullable().optional() })
  .refine((v) => v.name !== undefined || v.company !== undefined, 'Nothing to update.');

export const importBody = z.object({
  rows: z
    .array(z.object({ name, email, company: company.default('') }))
    .min(1, 'Add at least one lead.')
    .max(1000, 'Import up to 1000 leads at a time.'),
});

export const draftBody = z.object({
  subject: z.string().trim().min(1, 'Subject cannot be empty.').max(300),
  body: z.string().trim().min(1, 'Message cannot be empty.').max(5000),
});

export const campaignBody = z
  .object({
    name: z.string().trim().min(1, 'Enter a campaign name.').max(100),
    tone: z.enum(['friendly', 'professional', 'direct']),
    fromName: z.string().trim().min(1, 'Enter a sender name.').max(100),
    day3DelayHours: z
      .number()
      .int()
      .min(1)
      .max(24 * 60),
    day7DelayHours: z
      .number()
      .int()
      .min(2)
      .max(24 * 90),
  })
  .refine((c) => c.day7DelayHours > c.day3DelayHours, {
    path: ['day7DelayHours'],
    message: 'The second follow-up must come after the first.',
  });

export const followUpDraftBody = z.object({ sequenceNumber: z.number().int().min(1).max(2) });
export const replyBody = z.object({ replyText: z.string().trim().min(1).max(5000) });
export const byEmailQuery = z.object({ email });

/** Parses or throws a ZodError, which the error handler turns into a 400. */
export function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  return schema.parse(data);
}
