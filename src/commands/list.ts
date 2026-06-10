import { formatSkillTable } from '../utils/output.js';
import type { CommandContext } from './context.js';

export async function runListCommand(context: CommandContext): Promise<void> {
  context.logger.debug('[runListCommand] START');
  const skills = await context.services.registryService.listSkills();
  context.output.write(formatSkillTable(skills));
  context.logger.info('[runListCommand] completed', { count: skills.length });
}
