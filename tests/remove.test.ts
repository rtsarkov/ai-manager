import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import { describe, expect, it } from 'vitest';
import { LockFileService } from '../src/services/LockFileService.js';
import { SkillService } from '../src/services/SkillService.js';
import { createSilentLogger } from '../src/utils/logger.js';
import { resolveLocalPaths } from '../src/utils/paths.js';

describe('remove skill flow', () => {
  it('should remove local directory and lock entry', async () => {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-remove-'));
    const paths = resolveLocalPaths(cwd);
    const logger = createSilentLogger();
    const lockFileService = new LockFileService(paths.lockFile, logger);
    const skillService = new SkillService(paths, logger);
    await fs.ensureDir(path.join(paths.skillsDir, 'go-testing'));
    await lockFileService.setEntry('go-testing', { version: '1.0.0' });

    await expect(skillService.removeSkill('go-testing')).resolves.toBe(true);
    await lockFileService.removeEntry('go-testing');

    await expect(fs.pathExists(path.join(paths.skillsDir, 'go-testing'))).resolves.toBe(false);
    await expect(lockFileService.readLock()).resolves.toEqual({});
  });
});
