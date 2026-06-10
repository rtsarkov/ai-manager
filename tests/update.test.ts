import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import { describe, expect, it } from 'vitest';
import type { Registry } from '../src/types/registry.js';
import { FakeStorageProvider } from './helpers/fake-provider.js';
import { LockFileService } from '../src/services/LockFileService.js';
import { RegistryService } from '../src/services/RegistryService.js';
import { SkillInstaller } from '../src/services/SkillInstaller.js';
import { SkillService } from '../src/services/SkillService.js';
import { SkillUpdater } from '../src/services/SkillUpdater.js';
import { createSilentLogger } from '../src/utils/logger.js';
import { resolveLocalPaths } from '../src/utils/paths.js';

describe('SkillUpdater', () => {
  it('should update when the remote version is newer', async () => {
    const harness = await createHarness({
      skills: [{ name: 'go-testing', version: '1.1.0', path: 'skills/go-testing-v2' }]
    });
    await harness.lockFileService.setEntry('go-testing', { version: '1.0.0' });

    await expect(harness.updater.update('go-testing')).resolves.toMatchObject([
      { name: 'go-testing', localVersion: '1.0.0', remoteVersion: '1.1.0', status: 'updated' }
    ]);
  });

  it('should skip update when versions are equal', async () => {
    const harness = await createHarness({
      skills: [{ name: 'go-testing', version: '1.0.0', path: 'skills/go-testing' }]
    });
    await harness.installer.install('go-testing');

    await expect(harness.updater.update('go-testing')).resolves.toMatchObject([
      { name: 'go-testing', localVersion: '1.0.0', remoteVersion: '1.0.0', status: 'skipped' }
    ]);
  });
});

async function createHarness(registry: Registry) {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-update-'));
  const paths = resolveLocalPaths(cwd);
  const logger = createSilentLogger();
  const provider = new FakeStorageProvider(registry, path.resolve('tests/fixtures/skills'));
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
  const updater = new SkillUpdater(registryService, lockFileService, installer, logger);
  return { installer, lockFileService, updater };
}
