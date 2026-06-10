import chalk from 'chalk';

export interface OutputWriter {
  write(message: string): void;
  error(message: string): void;
}

export function createConsoleOutput(): OutputWriter {
  return {
    write: (message) => {
      console.log(message);
    },
    error: (message) => {
      console.error(message);
    }
  };
}

export function formatSkillTable(rows: Array<{ name: string; version: string }>): string {
  if (rows.length === 0) {
    return chalk.yellow('No skills found.');
  }

  const maxNameLength = Math.max(...rows.map((row) => row.name.length));
  return rows
    .map((row) => `${chalk.cyan(row.name.padEnd(maxNameLength + 2))}${row.version}`)
    .join('\n');
}

export function formatInfoBlock(values: Record<string, string>): string {
  const maxKeyLength = Math.max(...Object.keys(values).map((key) => key.length));
  return Object.entries(values)
    .map(([key, value]) => `${chalk.bold(key.padEnd(maxKeyLength + 2))}${value}`)
    .join('\n');
}

export const colors = {
  success: chalk.green,
  warning: chalk.yellow,
  error: chalk.red,
  muted: chalk.gray
};
