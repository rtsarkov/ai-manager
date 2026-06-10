import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import type { SkillsStorageProvider } from '../providers/SkillsStorageProvider.js';
import type { LocalPaths } from '../types/config.js';
import type { RegistrySkill } from '../types/registry.js';
import type { SkillMeta } from '../types/skill-meta.js';
import { metaSchema } from '../validators/meta.schema.js';
import { validateWithSchema } from '../validators/validate.js';
import { SkillManagerError, toErrorMessage } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';
import { ensureLocalDirectories, resolveSkillPath } from '../utils/paths.js';
import type { LockFileService } from './LockFileService.js';
import type { RegistryService } from './RegistryService.js';
import type { SkillService } from './SkillService.js';

export interface InstallResult {
  name: string;
  version: string;
  status: 'installed' | 'skipped';
}

export class SkillInstaller {
  public constructor(
    private readonly provider: SkillsStorageProvider,
    private readonly registryService: RegistryService,
    private readonly lockFileService: LockFileService,
    private readonly skillService: SkillService,
    private readonly localPaths: LocalPaths,
    private readonly logger: Logger
  ) {}

  public async installMany(skillNames: string[]): Promise<InstallResult[]> {
    this.logger.debug('[SkillInstaller.installMany] START', { skillNames });
    const results: InstallResult[] = [];
    for (const skillName of skillNames) {
      results.push(...(await this.installWithDependencies(skillName)));
    }
    this.logger.info('[SkillInstaller.installMany] completed', { count: results.length });
    return results;
  }

  public async install(
    skillName: string,
    options: { force?: boolean } = {}
  ): Promise<InstallResult> {
    const results = await this.installWithDependencies(skillName, options);
    const result = this.findLastInstallResult(results, skillName);
    if (!result) {
      throw new SkillManagerError('SKILL_NOT_FOUND', `Skill not found: ${skillName}`);
    }

    return result;
  }

  private async installWithDependencies(
    skillName: string,
    options: { force?: boolean } = {},
    dependencyStack: string[] = []
  ): Promise<InstallResult[]> {
    this.logger.debug('[SkillInstaller.installWithDependencies] START', {
      skillName,
      options,
      dependencyStack
    });

    if (dependencyStack.includes(skillName)) {
      throw new SkillManagerError(
        'VALIDATION_FAILED',
        `Circular skill dependency detected: ${[...dependencyStack, skillName].join(' -> ')}`
      );
    }

    await ensureLocalDirectories(this.localPaths, this.logger);
    const remoteSkill = await this.registryService.requireSkill(skillName);
    const results: InstallResult[] = [];

    for (const dependencyName of remoteSkill.dependencies ?? []) {
      results.push(
        ...(await this.installWithDependencies(dependencyName, options, [
          ...dependencyStack,
          skillName
        ]))
      );
    }

    results.push(await this.installSingle(remoteSkill, options));
    this.logger.debug('[SkillInstaller.installWithDependencies] END', {
      skillName,
      count: results.length
    });
    return results;
  }

  private async installSingle(
    remoteSkill: RegistrySkill,
    options: { force?: boolean }
  ): Promise<InstallResult> {
    const skillName = remoteSkill.name;
    this.logger.debug('[SkillInstaller.installSingle] START', { skillName, options });
    if (!options.force && (await this.isAlreadyInstalled(remoteSkill))) {
      this.logger.warn('[SkillInstaller.installSingle] already installed at same version', {
        skillName,
        version: remoteSkill.version
      });
      return { name: skillName, version: remoteSkill.version, status: 'skipped' };
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-install-'));
    const tempSkillDir = path.join(tempDir, skillName);
    const finalSkillDir = resolveSkillPath(this.localPaths, skillName, this.logger);

    try {
      this.logger.info('[SkillInstaller.installSingle] installing skill', {
        skillName,
        version: remoteSkill.version
      });
      await this.provider.downloadSkill(skillName, tempSkillDir);
      await this.verifyDownloadedSkill(tempSkillDir, remoteSkill);
      await fs.remove(finalSkillDir);
      await fs.move(tempSkillDir, finalSkillDir, { overwrite: true });
      await this.skillService.verifySkillDirectory(skillName, remoteSkill.version);
      await this.lockFileService.setEntry(skillName, {
        version: remoteSkill.version,
        installedAt: new Date().toISOString(),
        source: 'github'
      });

      this.logger.info('[SkillInstaller.installSingle] installed skill', {
        skillName,
        version: remoteSkill.version,
        finalSkillDir
      });
      return { name: skillName, version: remoteSkill.version, status: 'installed' };
    } catch (error) {
      this.logger.error('[SkillInstaller.installSingle] ERROR', {
        skillName,
        error: toErrorMessage(error)
      });
      throw error;
    } finally {
      await fs.remove(tempDir);
    }
  }

  private async isAlreadyInstalled(remoteSkill: RegistrySkill): Promise<boolean> {
    const lock = await this.lockFileService.readLock();
    const lockEntry = lock[remoteSkill.name];
    if (!lockEntry || lockEntry.version !== remoteSkill.version) {
      return false;
    }

    try {
      await this.skillService.verifySkillDirectory(remoteSkill.name, remoteSkill.version);
      return true;
    } catch (error) {
      this.logger.warn(
        '[SkillInstaller.isAlreadyInstalled] lock exists but local verification failed',
        {
          skillName: remoteSkill.name,
          error: toErrorMessage(error)
        }
      );
      return false;
    }
  }

  private async verifyDownloadedSkill(
    tempSkillDir: string,
    remoteSkill: RegistrySkill
  ): Promise<SkillMeta> {
    this.logger.debug('[SkillInstaller.verifyDownloadedSkill] START', {
      tempSkillDir,
      remoteSkill
    });
    const metaPath = path.join(tempSkillDir, 'meta.json');
    const payload: unknown = await fs.readJson(metaPath);
    const meta = validateWithSchema('meta.json', metaSchema, payload, metaPath, this.logger);

    if (meta.name !== remoteSkill.name || meta.version !== remoteSkill.version) {
      throw new SkillManagerError(
        'VALIDATION_FAILED',
        `Downloaded meta.json does not match registry entry for ${remoteSkill.name}`
      );
    }

    const entryPath = path.join(tempSkillDir, meta.entry);
    if (!(await fs.pathExists(entryPath))) {
      throw new SkillManagerError(
        'VALIDATION_FAILED',
        `Downloaded skill entry file missing: ${meta.entry}`
      );
    }

    this.logger.debug('[SkillInstaller.verifyDownloadedSkill] END', {
      skillName: meta.name,
      version: meta.version
    });
    return meta;
  }

  private findLastInstallResult(
    results: InstallResult[],
    skillName: string
  ): InstallResult | undefined {
    for (let index = results.length - 1; index >= 0; index -= 1) {
      const result = results[index];
      if (result?.name === skillName) {
        return result;
      }
    }

    return undefined;
  }
}
