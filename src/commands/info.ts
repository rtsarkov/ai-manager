import { formatInfoBlock } from '../utils/output.js';
import type { CommandContext } from './context.js';

export async function runInfoCommand(context: CommandContext, skillName: string): Promise<void> {
  context.logger.debug('[runInfoCommand] START', { skillName });
  const meta = await context.services.infoService.getInfo(skillName);
  context.output.write(
    formatInfoBlock({
      Name: meta.name,
      Version: meta.version,
      Description: meta.description,
      Tags: meta.tags.join(', ')
    })
  );
  context.logger.info('[runInfoCommand] completed', { skillName });
}
