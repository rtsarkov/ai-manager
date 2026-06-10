import fs from 'fs-extra';
import type { LockFileService } from './LockFileService.js';
import type { SkillInstaller } from './SkillInstaller.js';
import type { SkillService } from './SkillService.js';
import type { Logger } from '../utils/logger.js';
import { toErrorMessage } from '../utils/errors.js';

export interface SyncResult {
  name: string;
  version: string;
  status: 'restored' | 'skipped';
}

export class SkillSyncService {
  public constructor(
    private readonly lockFileService: LockFileService,
    private readonly skillService: SkillService,
    private readonly installer: SkillInstaller,
    private readonly logger: Logger
  ) {}

  public async sync(): Promise<SyncResult[]> {
    this.logger.debug('[SkillSyncService.sync] START');
    const lock = await this.lockFileService.readLock();
    const results: SyncResult[] = [];

    for (const [name, entry] of Object.entries(lock)) {
      const skillPath = this.skillService.resolveSkillPath(name);
      const exists = await fs.pathExists(skillPath);

      if (exists) {
        try {
          await this.skillService.verifySkillDirectory(name, entry.version);
          this.logger.info('[SkillSyncService.sync] skill already present', {
            name,
            version: entry.version
          });
          results.push({ name, version: entry.version, status: 'skipped' });
          continue;
        } catch (error) {
          this.logger.warn('[SkillSyncService.sync] local skill drift detected', {
            name,
            version: entry.version,
            error: toErrorMessage(error)
          });
        }
      }

      await this.installer.install(name, { force: true });
      results.push({ name, version: entry.version, status: 'restored' });
    }

    this.logger.info('[SkillSyncService.sync] completed', { count: results.length });
    return results;
  }
}
