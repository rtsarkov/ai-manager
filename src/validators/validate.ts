import type { z } from 'zod';
import { SkillManagerError } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';

export function validateWithSchema<TSchema extends z.ZodTypeAny>(
  schemaName: string,
  schema: TSchema,
  value: unknown,
  source: string,
  logger: Logger
): z.infer<TSchema> {
  logger.debug('[validateWithSchema] START', { schemaName, source });
  const result = schema.safeParse(value);

  if (!result.success) {
    logger.warn('[validateWithSchema] validation failed', {
      schemaName,
      source,
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message
      }))
    });

    throw new SkillManagerError('VALIDATION_FAILED', `Invalid ${schemaName} from ${source}`, {
      details: {
        source,
        issues: result.error.issues
      }
    });
  }

  logger.debug('[validateWithSchema] END', { schemaName, source });
  return result.data;
}
