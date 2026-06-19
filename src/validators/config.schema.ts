import { z } from 'zod';

export const providerConfigSchema = z.object({
  owner: z.string().min(1),
  repo: z.string().min(1),
  ref: z.string().min(1).default('main'),
  githubToken: z.string().min(1).optional(),
  registryUrl: z.string().url().optional(),
  archiveUrl: z.string().url().optional()
});

export const appConfigSchema = z.object({
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  provider: providerConfigSchema
});
