import type { RegistryService } from './RegistryService.js';
import type { LockFileService } from './LockFileService.js';
import type { SkillInstaller, InstallResult } from './SkillInstaller.js';
import type { Logger } from '../utils/logger.js';

export interface UpdateResult {
  name: string;
  localVersion: string;
  remoteVersion?: string;
  status: 'updated' | 'skipped' | 'missing';
}

export class SkillUpdater {
  public constructor(
    private readonly registryService: RegistryService,
    private readonly lockFileService: LockFileService,
    private readonly installer: SkillInstaller,
    private readonly logger: Logger
  ) {}

  public async update(skillName?: string): Promise<UpdateResult[]> {
    this.logger.debug('[SkillUpdater.update] START', { skillName });
    const lock = await this.lockFileService.readLock();
    const skillNames = skillName ? [skillName] : Object.keys(lock);
    const results: UpdateResult[] = [];

    for (const name of skillNames) {
      const localVersion = lock[name]?.version;
      if (!localVersion) {
        this.logger.warn('[SkillUpdater.update] local skill missing from lock', { name });
        results.push({ name, localVersion: 'none', status: 'missing' });
        continue;
      }

      const remote = await this.registryService.findSkill(name);
      if (!remote) {
        this.logger.warn('[SkillUpdater.update] installed skill absent from registry', { name });
        results.push({ name, localVersion, status: 'missing' });
        continue;
      }

      this.logger.debug('[SkillUpdater.update] comparing versions', {
        name,
        localVersion,
        remoteVersion: remote.version
      });

      if (!this.registryService.isRemoteNewer(remote.version, localVersion)) {
        this.logger.info('[SkillUpdater.update] update skipped', {
          name,
          localVersion,
          remoteVersion: remote.version
        });
        results.push({
          name,
          localVersion,
          remoteVersion: remote.version,
          status: 'skipped'
        });
        continue;
      }

      const installResult: InstallResult = await this.installer.install(name, { force: true });
      results.push({
        name,
        localVersion,
        remoteVersion: installResult.version,
        status: 'updated'
      });
    }

    this.logger.info('[SkillUpdater.update] completed', { count: results.length });
    return results;
  }
}
