import { z } from 'zod';
import { semverSchema, skillNameSchema } from './common.js';

export const lockEntrySchema = z
  .object({
    version: semverSchema,
    checksum: z.string().optional(),
    installedAt: z.string().optional(),
    source: z.string().optional()
  })
  .passthrough();

export const lockSchema = z.record(skillNameSchema, lockEntrySchema);

export type LockSchema = z.infer<typeof lockSchema>;
