import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import { describe, expect, it } from 'vitest';
import { FakeStorageProvider } from './helpers/fake-provider.js';
import { LockFileService } from '../src/services/LockFileService.js';
import { RegistryService } from '../src/services/RegistryService.js';
import { SkillInstaller } from '../src/services/SkillInstaller.js';
import { SkillService } from '../src/services/SkillService.js';
import { createSilentLogger } from '../src/utils/logger.js';
import { resolveLocalPaths } from '../src/utils/paths.js';

describe('SkillInstaller', () => {
  it('should install a new skill and update the lock file', async () => {
    const harness = await createHarness();

    await expect(harness.installer.install('go-testing')).resolves.toMatchObject({
      name: 'go-testing',
      version: '1.0.0',
      status: 'installed'
    });

    await expect(
      fs.pathExists(path.join(harness.paths.skillsDir, 'go-testing', 'skill.md'))
    ).resolves.toBe(true);
    await expect(harness.lockFileService.readLock()).resolves.toMatchObject({
      'go-testing': { version: '1.0.0' }
    });
  });

  it('should skip repeated install at the same version', async () => {
    const harness = await createHarness();

    await harness.installer.install('go-testing');
    await expect(harness.installer.install('go-testing')).resolves.toMatchObject({
      status: 'skipped'
    });
  });

  it('should install dependencies before the requested skill', async () => {
    const harness = await createHarness({
      skills: [
        {
          name: 'go-testing',
          version: '1.0.0',
          path: 'skills/go-testing',
          dependencies: ['laravel-review']
        },
        { name: 'laravel-review', version: '1.2.1', path: 'skills/laravel-review' }
      ]
    });

    await expect(harness.installer.installMany(['go-testing'])).resolves.toEqual([
      { name: 'laravel-review', version: '1.2.1', status: 'installed' },
      { name: 'go-testing', version: '1.0.0', status: 'installed' }
    ]);
    await expect(harness.lockFileService.readLock()).resolves.toMatchObject({
      'go-testing': { version: '1.0.0' },
      'laravel-review': { version: '1.2.1' }
    });
  });

  it('should not install reverse dependencies', async () => {
    const harness = await createHarness({
      skills: [
        {
          name: 'go-testing',
          version: '1.0.0',
          path: 'skills/go-testing',
          dependencies: ['laravel-review']
        },
        { name: 'laravel-review', version: '1.2.1', path: 'skills/laravel-review' }
      ]
    });

    await expect(harness.installer.installMany(['laravel-review'])).resolves.toEqual([
      { name: 'laravel-review', version: '1.2.1', status: 'installed' }
    ]);
    await expect(
      fs.pathExists(path.join(harness.paths.skillsDir, 'go-testing', 'skill.md'))
    ).resolves.toBe(false);
  });

  it('should reject circular dependencies', async () => {
    const harness = await createHarness({
      skills: [
        {
          name: 'go-testing',
          version: '1.0.0',
          path: 'skills/go-testing',
          dependencies: ['laravel-review']
        },
        {
          name: 'laravel-review',
          version: '1.2.1',
          path: 'skills/laravel-review',
          dependencies: ['go-testing']
        }
      ]
    });

    await expect(harness.installer.installMany(['go-testing'])).rejects.toThrow(
      'Circular skill dependency detected: go-testing -> laravel-review -> go-testing'
    );
  });
});

async function createHarness(
  registry = {
    skills: [{ name: 'go-testing', version: '1.0.0', path: 'skills/go-testing' }]
  }
) {
  const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-install-'));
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
  return { installer, lockFileService, paths };
}
