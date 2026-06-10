import path from 'node:path';
import fs from 'fs-extra';
import { SkillManagerError } from './errors.js';
import type { Logger } from './logger.js';
import type { LocalPaths } from '../types/config.js';
import { skillNameSchema } from '../validators/common.js';

export interface ResolveLocalPathsOptions {
  aiDirectoryName?: string;
  skillsPath?: string;
}

export function resolveLocalPaths(
  cwd = process.cwd(),
  options: ResolveLocalPathsOptions | string = {}
): LocalPaths {
  if (typeof options === 'string') {
    return resolveManagedLocalPaths(cwd, options);
  }

  if (options.skillsPath) {
    const skillsDir = path.resolve(cwd, options.skillsPath);
    const aiDir = path.dirname(skillsDir);
    return {
      cwd,
      aiDir,
      skillsDir,
      lockFile: path.join(aiDir, 'skills.lock.json')
    };
  }

  return resolveManagedLocalPaths(cwd, options.aiDirectoryName ?? '.my-ai');
}

export function resolveCliLocalPaths(cwd = process.cwd(), skillsPath?: string): LocalPaths {
  if (skillsPath) {
    return resolveLocalPaths(cwd, { skillsPath });
  }

  const skillsDir = path.resolve(cwd, 'skills');
  if (!fs.existsSync(skillsDir)) {
    throw new SkillManagerError(
      'SKILLS_PATH_REQUIRED',
      'No ./skills directory found. Run this command from a directory that contains a skills folder, or pass --path="./path_to_skills".'
    );
  }

  return resolveLocalPaths(cwd, { skillsPath: skillsDir });
}

function resolveManagedLocalPaths(cwd: string, aiDirectoryName: string): LocalPaths {
  const aiDir = path.resolve(cwd, aiDirectoryName);
  return {
    cwd,
    aiDir,
    skillsDir: path.join(aiDir, 'skills'),
    lockFile: path.join(aiDir, 'skills.lock.json')
  };
}

export function resolveSkillPath(
  localPaths: LocalPaths,
  skillName: string,
  logger: Logger
): string {
  logger.debug('[resolveSkillPath] START', { skillName, skillsDir: localPaths.skillsDir });
  const parsed = skillNameSchema.safeParse(skillName);
  if (!parsed.success) {
    logger.error('[resolveSkillPath] unsafe skill name', { skillName });
    throw new SkillManagerError('UNSAFE_PATH', `Unsafe skill name: ${skillName}`);
  }

  const resolved = path.resolve(localPaths.skillsDir, parsed.data);
  assertPathInside(localPaths.skillsDir, resolved);
  logger.debug('[resolveSkillPath] END', { skillName, resolved });
  return resolved;
}

export async function ensureLocalDirectories(
  localPaths: LocalPaths,
  logger: Logger
): Promise<void> {
  logger.debug('[ensureLocalDirectories] START', {
    aiDir: localPaths.aiDir,
    skillsDir: localPaths.skillsDir
  });
  await fs.ensureDir(localPaths.skillsDir);
  logger.debug('[ensureLocalDirectories] END', { skillsDir: localPaths.skillsDir });
}

export function assertPathInside(parent: string, child: string): void {
  const relative = path.relative(parent, child);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new SkillManagerError('UNSAFE_PATH', `Path escapes expected directory: ${child}`);
  }
}
