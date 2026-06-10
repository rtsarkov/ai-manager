import path from 'node:path';
import fs from 'fs-extra';
import { describe, expect, it } from 'vitest';
import { resolveCliLocalPaths } from '../src/utils/paths.js';

describe('path resolution', () => {
  it('should use ./skills when it exists in the current directory', async () => {
    const cwd = await fs.mkdtemp(path.join(process.cwd(), 'tmp-skills-path-'));
    await fs.ensureDir(path.join(cwd, 'skills'));

    const localPaths = resolveCliLocalPaths(cwd);

    expect(localPaths.skillsDir).toBe(path.join(cwd, 'skills'));
    expect(localPaths.lockFile).toBe(path.join(cwd, 'skills.lock.json'));
    await fs.remove(cwd);
  });

  it('should require --path when ./skills is missing', async () => {
    const cwd = await fs.mkdtemp(path.join(process.cwd(), 'tmp-no-skills-path-'));

    expect(() => resolveCliLocalPaths(cwd)).toThrow(
      'No ./skills directory found. Run this command from a directory that contains a skills folder, or pass --path="./path_to_skills".'
    );
    await fs.remove(cwd);
  });

  it('should use the explicit skills path when provided', async () => {
    const cwd = await fs.mkdtemp(path.join(process.cwd(), 'tmp-explicit-skills-path-'));

    const localPaths = resolveCliLocalPaths(cwd, './.agents/skills');

    expect(localPaths.skillsDir).toBe(path.join(cwd, '.agents', 'skills'));
    expect(localPaths.lockFile).toBe(path.join(cwd, '.agents', 'skills.lock.json'));
    await fs.remove(cwd);
  });
});
