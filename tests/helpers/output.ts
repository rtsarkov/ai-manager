import type { OutputWriter } from '../../src/utils/output.js';

export interface CapturedOutput extends OutputWriter {
  lines: string[];
  errors: string[];
}

export function createCapturedOutput(): CapturedOutput {
  return {
    lines: [],
    errors: [],
    write(message: string): void {
      this.lines.push(message);
    },
    error(message: string): void {
      this.errors.push(message);
    }
  };
}
