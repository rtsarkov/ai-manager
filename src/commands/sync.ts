import { colors } from '../utils/output.js';
import type { CommandContext } from './context.js';

export async function runSyncCommand(context: CommandContext): Promise<void> {
  context.logger.debug('[runSyncCommand] START');
  const results = await context.services.syncService.sync();
  context.output.write(
    results
      .map((result) =>
        result.status === 'restored'
          ? colors.success(`Restored ${result.name} ${result.version}`)
          : colors.muted(`Present ${result.name} ${result.version}`)
      )
      .join('\n')
  );
  context.logger.info('[runSyncCommand] completed', { count: results.length });
}
