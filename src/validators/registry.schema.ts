import { z } from 'zod';
import { safeRelativePathSchema, semverSchema, skillNameSchema } from './common.js';

export const registrySkillSchema = z.object({
  name: skillNameSchema,
  version: semverSchema,
  path: safeRelativePathSchema,
  dependencies: z.array(skillNameSchema).default([])
});

export const registrySchema = z.object({
  skills: z.array(registrySkillSchema)
});

export type RegistrySchema = z.infer<typeof registrySchema>;
