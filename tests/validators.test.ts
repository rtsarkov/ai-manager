import { describe, expect, it } from 'vitest';
import { registrySchema } from '../src/validators/registry.schema.js';
import { lockSchema } from '../src/validators/lock.schema.js';

describe('validators', () => {
  it('should validate a registry with semver versions and safe paths', () => {
    const registry = registrySchema.parse({
      skills: [
        {
          name: 'go-testing',
          version: '1.0.0',
          path: 'skills/go-testing',
          dependencies: ['laravel-review']
        }
      ]
    });

    expect(registry.skills[0]?.name).toBe('go-testing');
    expect(registry.skills[0]?.dependencies).toEqual(['laravel-review']);
  });

  it('should reject invalid registry entries', () => {
    expect(() =>
      registrySchema.parse({
        skills: [{ name: '../bad', version: 'latest', path: '../skills/bad' }]
      })
    ).toThrow();
  });

  it('should preserve future lock entry fields', () => {
    const lock = lockSchema.parse({
      'go-testing': {
        version: '1.0.0',
        checksum: 'abc',
        futureField: 'kept'
      }
    });

    expect(lock['go-testing']?.futureField).toBe('kept');
  });
});
