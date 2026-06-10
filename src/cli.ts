import { Command } from 'commander';
import { createCommandContext, type CommandContext } from './commands/context.js';
import { handleCommandError } from './commands/errors.js';
import { runInfoCommand } from './commands/info.js';
import { runInstallCommand } from './commands/install.js';
import { runInstalledCommand } from './commands/installed.js';
import { runListCommand } from './commands/list.js';
import { runRemoveCommand } from './commands/remove.js';
import { runSyncCommand } from './commands/sync.js';
import { runUpdateCommand } from './commands/update.js';

export type CommandContextFactory = (options: {
  verbose?: boolean;
  localSkillsRequired?: boolean;
  skillsPath?: string;
}) => CommandContext;

export function createCli(contextFactory: CommandContextFactory = createCommandContext): Command {
  const program = new Command();

  program
    .name('ai-storage')
    .description('Manage team AI skills')
    .version('0.1.0')
    .option('--verbose', 'enable debug logs')
    .option('--path <skillsPath>', 'path to the local skills directory');

  program.action(() => {
    program.help();
  });

  program
    .command('list')
    .description('List available skills from the remote registry')
    .action(async () => withContext(program, contextFactory, runListCommand));

  program
    .command('installed')
    .description('List locally installed skills')
    .action(async () => withContext(program, contextFactory, runInstalledCommand, true));

  program
    .command('info')
    .description('Show skill metadata')
    .argument('<name>', 'skill name')
    .action(async (name: string) =>
      withContext(program, contextFactory, (context) => runInfoCommand(context, name))
    );

  program
    .command('install')
    .description('Install one or more skills')
    .argument('<names...>', 'skill names')
    .action(async (names: string[]) =>
      withContext(program, contextFactory, (context) => runInstallCommand(context, names), true)
    );

  program
    .command('update')
    .description('Update one skill or all installed skills')
    .argument('[name]', 'skill name')
    .action(async (name?: string) =>
      withContext(program, contextFactory, (context) => runUpdateCommand(context, name), true)
    );

  program
    .command('sync')
    .description('Restore missing local skills from skills.lock.json')
    .action(async () => withContext(program, contextFactory, runSyncCommand, true));

  program
    .command('remove')
    .description('Remove an installed skill')
    .argument('<name>', 'skill name')
    .action(async (name: string) =>
      withContext(program, contextFactory, (context) => runRemoveCommand(context, name), true)
    );

  return program;
}

async function withContext(
  program: Command,
  contextFactory: CommandContextFactory,
  handler: (context: CommandContext) => Promise<void>,
  localSkillsRequired = false
): Promise<void> {
  let context: CommandContext | undefined;
  try {
    const options = program.opts<{ verbose?: boolean; path?: string }>();
    context = contextFactory({
      verbose: options.verbose,
      localSkillsRequired,
      skillsPath: options.path
    });
    await handler(context);
  } catch (error) {
    if (context) {
      handleCommandError(context, error);
      return;
    }

    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
