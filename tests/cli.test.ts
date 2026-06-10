import { describe, expect, it, vi } from 'vitest';
import { createCli } from '../src/cli.js';
import { createSilentLogger } from '../src/utils/logger.js';
import { resolveLocalPaths } from '../src/utils/paths.js';
import { createCapturedOutput } from './helpers/output.js';

describe('CLI', () => {
  it('should wire list command to registry service', async () => {
    const output = createCapturedOutput();
    const program = createCli(() => ({
      config: {
        localPaths: resolveLocalPaths(process.cwd()),
        logLevel: 'error',
        provider: { owner: 'owner', repo: 'repo', ref: 'main' }
      },
      logger: createSilentLogger(),
      output,
      services: {
        registryService: {
          listSkills: vi.fn().mockResolvedValue([{ name: 'go-testing', version: '1.0.0' }])
        },
        lockFileService: {},
        skillService: {},
        installer: {},
        infoService: {},
        updater: {},
        syncService: {}
      } as never
    }));

    await program.parseAsync(['node', 'ai-storage', 'list']);

    expect(output.lines.join('\n')).toContain('go-testing');
  });

  it('should require local skills and pass --path for install command', async () => {
    const output = createCapturedOutput();
    const contextFactory = vi.fn(() => ({
      config: {
        localPaths: resolveLocalPaths(process.cwd()),
        logLevel: 'error',
        provider: { owner: 'owner', repo: 'repo', ref: 'main' }
      },
      logger: createSilentLogger(),
      output,
      services: {
        registryService: {},
        lockFileService: {},
        skillService: {},
        installer: {
          installMany: vi
            .fn()
            .mockResolvedValue([{ name: 'go-testing', version: '1.0.0', status: 'installed' }])
        },
        infoService: {},
        updater: {},
        syncService: {}
      } as never
    }));
    const program = createCli(contextFactory);

    await program.parseAsync([
      'node',
      'ai-storage',
      '--path=./.agents/skills',
      'install',
      'go-testing'
    ]);

    expect(contextFactory).toHaveBeenCalledWith({
      verbose: undefined,
      localSkillsRequired: true,
      skillsPath: './.agents/skills'
    });
  });
});
