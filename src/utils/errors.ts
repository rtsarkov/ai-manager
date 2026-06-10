export type SkillManagerErrorCode =
  | 'CONFIG_INVALID'
  | 'VALIDATION_FAILED'
  | 'REGISTRY_DUPLICATE_SKILL'
  | 'SKILL_NOT_FOUND'
  | 'SKILL_ALREADY_INSTALLED'
  | 'LOCK_CORRUPTED'
  | 'FILESYSTEM_ERROR'
  | 'NETWORK_ERROR'
  | 'ARCHIVE_ERROR'
  | 'SKILLS_PATH_REQUIRED'
  | 'UNSAFE_PATH'
  | 'COMMAND_FAILED';

export class SkillManagerError extends Error {
  public readonly code: SkillManagerErrorCode;
  public readonly details?: unknown;
  public readonly exitCode: number;

  public constructor(
    code: SkillManagerErrorCode,
    message: string,
    options: { details?: unknown; exitCode?: number } = {}
  ) {
    super(message);
    this.name = 'SkillManagerError';
    this.code = code;
    this.details = options.details;
    this.exitCode = options.exitCode ?? 1;
  }
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
