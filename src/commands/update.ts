import { colors } from '../utils/output.js';
import type { CommandContext } from './context.js';

export async function runUpdateCommand(context: CommandContext, skillName?: string): Promise<void> {
  context.logger.debug('[runUpdateCommand] START', { skillName });
  const results = await context.services.updater.update(skillName);
  context.output.write(
    results
      .map((result) => {
        if (result.status === 'updated') {
          return colors.success(
            `Updated ${result.name} ${result.localVersion} -> ${result.remoteVersion}`
          );
        }
        if (result.status === 'missing') {
          return colors.warning(`Missing ${result.name} in registry or lock`);
        }
        return colors.muted(`Skipped ${result.name} ${result.localVersion}`);
      })
      .join('\n')
  );
  context.logger.info('[runUpdateCommand] completed', { count: results.length });
}
