import path from 'node:path';
import fs from 'fs-extra';
import type { LocalPaths } from '../types/config.js';
import type { SkillLock } from '../types/lock.js';
import type { SkillMeta } from '../types/skill-meta.js';
import { metaSchema } from '../validators/meta.schema.js';
import { validateWithSchema } from '../validators/validate.js';
import { SkillManagerError, toErrorMessage } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';
import { ensureLocalDirectories, resolveSkillPath } from '../utils/paths.js';

export interface InstalledSkill {
  name: string;
  version: string;
  path: string;
  exists: boolean;
}

export class SkillService {
  public constructor(
    private readonly localPaths: LocalPaths,
    private readonly logger: Logger
  ) {}

  public async listInstalled(lock: SkillLock): Promise<InstalledSkill[]> {
    this.logger.debug('[SkillService.listInstalled] START', {
      lockEntries: Object.keys(lock).length
    });
    await ensureLocalDirectories(this.localPaths, this.logger);

    const installed = await Promise.all(
      Object.entries(lock).map(async ([name, entry]) => {
        const skillPath = resolveSkillPath(this.localPaths, name, this.logger);
        const exists = await fs.pathExists(skillPath);
        if (!exists) {
          this.logger.warn('[SkillService.listInstalled] lock entry missing on disk', {
            name,
            skillPath
          });
        }

        return {
          name,
          version: entry.version,
          path: skillPath,
          exists
        };
      })
    );

    this.logger.info('[SkillService.listInstalled] installed skills listed', {
      count: installed.length
    });
    return installed.sort((left, right) => left.name.localeCompare(right.name));
  }

  public async readMeta(skillName: string): Promise<SkillMeta> {
    this.logger.debug('[SkillService.readMeta] START', { skillName });
    const skillPath = resolveSkillPath(this.localPaths, skillName, this.logger);
    const metaPath = path.join(skillPath, 'meta.json');

    try {
      const payload: unknown = await fs.readJson(metaPath);
      const meta = validateWithSchema('meta.json', metaSchema, payload, metaPath, this.logger);
      this.logger.debug('[SkillService.readMeta] END', { skillName, version: meta.version });
      return meta;
    } catch (error) {
      this.logger.error('[SkillService.readMeta] ERROR', {
        skillName,
        metaPath,
        error: toErrorMessage(error)
      });
      throw error;
    }
  }

  public async verifySkillDirectory(
    skillName: string,
    expectedVersion?: string
  ): Promise<SkillMeta> {
    this.logger.debug('[SkillService.verifySkillDirectory] START', { skillName, expectedVersion });
    const meta = await this.readMeta(skillName);
    if (meta.name !== skillName) {
      throw new SkillManagerError(
        'VALIDATION_FAILED',
        `Installed meta.json name mismatch: expected ${skillName}, got ${meta.name}`
      );
    }

    if (expectedVersion && meta.version !== expectedVersion) {
      throw new SkillManagerError(
        'VALIDATION_FAILED',
        `Installed meta.json version mismatch for ${skillName}: expected ${expectedVersion}, got ${meta.version}`
      );
    }

    const skillPath = resolveSkillPath(this.localPaths, skillName, this.logger);
    const entryPath = path.join(skillPath, meta.entry);
    if (!(await fs.pathExists(entryPath))) {
      throw new SkillManagerError('VALIDATION_FAILED', `Skill entry file missing: ${meta.entry}`);
    }

    this.logger.info('[SkillService.verifySkillDirectory] skill verified', {
      skillName,
      version: meta.version,
      entry: meta.entry
    });
    return meta;
  }

  public async removeSkill(skillName: string): Promise<boolean> {
    this.logger.debug('[SkillService.removeSkill] START', { skillName });
    const skillPath = resolveSkillPath(this.localPaths, skillName, this.logger);
    const exists = await fs.pathExists(skillPath);
    if (!exists) {
      this.logger.warn('[SkillService.removeSkill] skill directory missing', {
        skillName,
        skillPath
      });
      return false;
    }

    await fs.remove(skillPath);
    this.logger.info('[SkillService.removeSkill] skill removed', { skillName, skillPath });
    return true;
  }

  public resolveSkillPath(skillName: string): string {
    return resolveSkillPath(this.localPaths, skillName, this.logger);
  }
}
