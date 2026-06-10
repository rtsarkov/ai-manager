import { colors } from '../utils/output.js';
import type { CommandContext } from './context.js';

export async function runRemoveCommand(context: CommandContext, skillName: string): Promise<void> {
  context.logger.debug('[runRemoveCommand] START', { skillName });
  const removed = await context.services.skillService.removeSkill(skillName);
  await context.services.lockFileService.removeEntry(skillName);
  context.output.write(
    removed
      ? colors.success(`Removed ${skillName}`)
      : colors.warning(`Removed ${skillName} from lock; local directory was already missing`)
  );
  context.logger.info('[runRemoveCommand] completed', { skillName, removed });
}
