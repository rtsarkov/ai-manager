import path from 'node:path';
import semver from 'semver';
import { z } from 'zod';

export const skillNameSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9._-]*$/u, 'Use lowercase letters, digits, dots, underscores, or hyphens');

export const semverSchema = z.string().refine((value) => semver.valid(value) !== null, {
  message: 'Expected a valid semver version'
});

export const safeRelativePathSchema = z.string().min(1).refine(isSafeRelativePath, {
  message: 'Expected a safe relative path'
});

export const safeEntryPathSchema = z.string().min(1).refine(isSafeRelativePath, {
  message: 'Expected a safe entry file path'
});

export function isSafeRelativePath(value: string): boolean {
  if (path.isAbsolute(value) || value.includes('\\')) {
    return false;
  }

  const normalized = path.posix.normalize(value);
  return normalized !== '..' && !normalized.startsWith('../') && normalized !== '.';
}
