import { formatSkillTable } from '../utils/output.js';
import type { CommandContext } from './context.js';

export async function runInstalledCommand(context: CommandContext): Promise<void> {
  context.logger.debug('[runInstalledCommand] START');
  const lock = await context.services.lockFileService.readLock();
  const installed = await context.services.skillService.listInstalled(lock);
  context.output.write(formatSkillTable(installed));
  context.logger.info('[runInstalledCommand] completed', { count: installed.length });
}
