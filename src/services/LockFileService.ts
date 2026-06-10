import path from 'node:path';
import fs from 'fs-extra';
import type { SkillLock, SkillLockEntry } from '../types/lock.js';
import { lockSchema } from '../validators/lock.schema.js';
import { validateWithSchema } from '../validators/validate.js';
import { SkillManagerError, toErrorMessage } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';

export class LockFileService {
  public constructor(
    private readonly lockFilePath: string,
    private readonly logger: Logger
  ) {}

  public async readLock(): Promise<SkillLock> {
    this.logger.debug('[LockFileService.readLock] START', { lockFilePath: this.lockFilePath });

    if (!(await fs.pathExists(this.lockFilePath))) {
      this.logger.warn('[LockFileService.readLock] lock file missing', {
        lockFilePath: this.lockFilePath
      });
      return {};
    }

    try {
      const payload: unknown = await fs.readJson(this.lockFilePath);
      const lock = validateWithSchema(
        'skills.lock.json',
        lockSchema,
        payload,
        this.lockFilePath,
        this.logger
      );
      this.logger.debug('[LockFileService.readLock] END', { entries: Object.keys(lock).length });
      return lock;
    } catch (error) {
      if (error instanceof SkillManagerError && error.code === 'VALIDATION_FAILED') {
        return this.recoverCorruptedLock(error);
      }

      if (error instanceof SyntaxError || error instanceof Error) {
        return this.recoverCorruptedLock(error);
      }

      throw error;
    }
  }

  public async writeLock(lock: SkillLock): Promise<void> {
    this.logger.debug('[LockFileService.writeLock] START', {
      lockFilePath: this.lockFilePath,
      entries: Object.keys(lock).length
    });
    const validated = validateWithSchema(
      'skills.lock.json',
      lockSchema,
      lock,
      'memory',
      this.logger
    );
    await fs.ensureDir(path.dirname(this.lockFilePath));
    const tempPath = `${this.lockFilePath}.tmp`;
    await fs.writeJson(tempPath, validated, { spaces: 2 });
    await fs.move(tempPath, this.lockFilePath, { overwrite: true });
    this.logger.info('[LockFileService.writeLock] lock written', {
      lockFilePath: this.lockFilePath,
      entries: Object.keys(validated).length
    });
  }

  public async setEntry(skillName: string, entry: SkillLockEntry): Promise<void> {
    this.logger.debug('[LockFileService.setEntry] START', { skillName, entry });
    const lock = await this.readLock();
    lock[skillName] = {
      ...lock[skillName],
      ...entry
    };
    await this.writeLock(lock);
    this.logger.info('[LockFileService.setEntry] entry updated', {
      skillName,
      version: entry.version
    });
  }

  public async removeEntry(skillName: string): Promise<void> {
    this.logger.debug('[LockFileService.removeEntry] START', { skillName });
    const lock = await this.readLock();
    delete lock[skillName];
    await this.writeLock(lock);
    this.logger.info('[LockFileService.removeEntry] entry removed', { skillName });
  }

  private async recoverCorruptedLock(error: unknown): Promise<SkillLock> {
    const backupPath = `${this.lockFilePath}.corrupt-${new Date().toISOString().replace(/[:.]/gu, '-')}`;
    this.logger.warn('[LockFileService.recoverCorruptedLock] corrupted lock detected', {
      lockFilePath: this.lockFilePath,
      backupPath,
      error: toErrorMessage(error)
    });

    try {
      await fs.move(this.lockFilePath, backupPath, { overwrite: false });
      await this.writeLock({});
      return {};
    } catch (fsError) {
      this.logger.error('[LockFileService.recoverCorruptedLock] ERROR', {
        lockFilePath: this.lockFilePath,
        backupPath,
        error: toErrorMessage(fsError)
      });
      throw new SkillManagerError('LOCK_CORRUPTED', 'Failed to recover corrupted lock file', {
        details: fsError
      });
    }
  }
}
