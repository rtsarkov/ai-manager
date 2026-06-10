export interface SkillLockEntry {
  version: string;
  checksum?: string;
  installedAt?: string;
  source?: string;
  [key: string]: unknown;
}

export type SkillLock = Record<string, SkillLockEntry>;
