import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import { describe, expect, it } from 'vitest';
import { LockFileService } from '../src/services/LockFileService.js';
import { createSilentLogger } from '../src/utils/logger.js';

describe('LockFileService', () => {
  it('should read missing lock as empty and write entries', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-lock-'));
    const service = new LockFileService(path.join(dir, 'skills.lock.json'), createSilentLogger());

    await expect(service.readLock()).resolves.toEqual({});
    await service.setEntry('go-testing', { version: '1.0.0', source: 'github' });

    await expect(service.readLock()).resolves.toMatchObject({
      'go-testing': { version: '1.0.0', source: 'github' }
    });
  });

  it('should back up corrupted lock and recover with an empty lock', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-lock-'));
    const lockPath = path.join(dir, 'skills.lock.json');
    await fs.writeFile(lockPath, '{bad json');
    const service = new LockFileService(lockPath, createSilentLogger());

    await expect(service.readLock()).resolves.toEqual({});
    const files = await fs.readdir(dir);
    expect(files.some((file) => file.startsWith('skills.lock.json.corrupt-'))).toBe(true);
  });
});
