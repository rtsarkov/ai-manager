import { colors } from '../utils/output.js';
import type { CommandContext } from './context.js';

export async function runInstallCommand(
  context: CommandContext,
  skillNames: string[]
): Promise<void> {
  context.logger.debug('[runInstallCommand] START', { skillNames });
  const results = await context.services.installer.installMany(skillNames);
  context.output.write(
    results
      .map((result) =>
        result.status === 'installed'
          ? colors.success(`Installed ${result.name} ${result.version}`)
          : colors.warning(`Skipped ${result.name} ${result.version} (already installed)`)
      )
      .join('\n')
  );
  context.logger.info('[runInstallCommand] completed', { count: results.length });
}
