import { describe, expect, it } from 'vitest';
import { FakeStorageProvider } from './helpers/fake-provider.js';
import { RegistryService } from '../src/services/RegistryService.js';
import { createSilentLogger } from '../src/utils/logger.js';

describe('RegistryService', () => {
  it('should load and sort registry skills', async () => {
    const service = new RegistryService(
      new FakeStorageProvider(
        {
          skills: [
            { name: 'laravel-review', version: '1.2.1', path: 'skills/laravel-review' },
            { name: 'go-testing', version: '1.0.0', path: 'skills/go-testing' }
          ]
        },
        'tests/fixtures/skills'
      ),
      createSilentLogger()
    );

    await expect(service.listSkills()).resolves.toEqual([
      { name: 'go-testing', version: '1.0.0', path: 'skills/go-testing' },
      { name: 'laravel-review', version: '1.2.1', path: 'skills/laravel-review' }
    ]);
  });

  it('should reject duplicate skill names', async () => {
    const service = new RegistryService(
      new FakeStorageProvider(
        {
          skills: [
            { name: 'go-testing', version: '1.0.0', path: 'skills/go-testing' },
            { name: 'go-testing', version: '1.1.0', path: 'skills/go-testing-v2' }
          ]
        },
        'tests/fixtures/skills'
      ),
      createSilentLogger()
    );

    await expect(service.loadRegistry()).rejects.toThrow('Duplicate skill in registry');
  });

  it('should reject dependencies that are missing from the registry', async () => {
    const service = new RegistryService(
      new FakeStorageProvider(
        {
          skills: [
            {
              name: 'go-testing',
              version: '1.0.0',
              path: 'skills/go-testing',
              dependencies: ['missing-skill']
            }
          ]
        },
        'tests/fixtures/skills'
      ),
      createSilentLogger()
    );

    await expect(service.loadRegistry()).rejects.toThrow(
      'Missing skill dependency: go-testing depends on missing-skill'
    );
  });
});
