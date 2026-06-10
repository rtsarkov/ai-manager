import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import { describe, expect, it } from 'vitest';
import { FakeStorageProvider } from './helpers/fake-provider.js';
import { LockFileService } from '../src/services/LockFileService.js';
import { RegistryService } from '../src/services/RegistryService.js';
import { SkillInstaller } from '../src/services/SkillInstaller.js';
import { SkillService } from '../src/services/SkillService.js';
import { SkillSyncService } from '../src/services/SkillSyncService.js';
import { createSilentLogger } from '../src/utils/logger.js';
import { resolveLocalPaths } from '../src/utils/paths.js';

describe('SkillSyncService', () => {
  it('should restore missing skill directories from the lock file', async () => {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-sync-'));
    const paths = resolveLocalPaths(cwd);
    const logger = createSilentLogger();
    const provider = new FakeStorageProvider(
      { skills: [{ name: 'go-testing', version: '1.0.0', path: 'skills/go-testing' }] },
      path.resolve('tests/fixtures/skills')
    );
    const registryService = new RegistryService(provider, logger);
    const lockFileService = new LockFileService(paths.lockFile, logger);
    const skillService = new SkillService(paths, logger);
    const installer = new SkillInstaller(
      provider,
      registryService,
      lockFileService,
      skillService,
      paths,
      logger
    );
    const syncService = new SkillSyncService(lockFileService, skillService, installer, logger);

    await lockFileService.setEntry('go-testing', { version: '1.0.0' });

    await expect(syncService.sync()).resolves.toMatchObject([
      { name: 'go-testing', version: '1.0.0', status: 'restored' }
    ]);
    await expect(fs.pathExists(path.join(paths.skillsDir, 'go-testing', 'skill.md'))).resolves.toBe(
      true
    );
  });
});
