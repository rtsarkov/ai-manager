import { z } from 'zod';
import { safeEntryPathSchema, semverSchema, skillNameSchema } from './common.js';

export const metaSchema = z.object({
  name: skillNameSchema,
  version: semverSchema,
  description: z.string().min(1),
  entry: safeEntryPathSchema,
  tags: z.array(z.string().min(1)).default([])
});

export type MetaSchema = z.infer<typeof metaSchema>;
