import { SkillManagerError, toErrorMessage } from '../utils/errors.js';
import type { CommandContext } from './context.js';

export function handleCommandError(context: CommandContext, error: unknown): void {
  if (error instanceof SkillManagerError) {
    context.logger.error('[handleCommandError] command failed', {
      code: error.code,
      message: error.message,
      details: error.details
    });
    context.output.error(error.message);
    process.exitCode = error.exitCode;
    return;
  }

  context.logger.error('[handleCommandError] unexpected command failure', {
    error: toErrorMessage(error)
  });
  context.output.error(toErrorMessage(error));
  process.exitCode = 1;
}
