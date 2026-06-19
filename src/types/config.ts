import type { LogLevelName } from '../utils/logger.js';

export interface LocalPaths {
  cwd: string;
  aiDir: string;
  skillsDir: string;
  lockFile: string;
}

export interface GitHubArchiveProviderConfig {
  owner: string;
  repo: string;
  ref: string;
  githubToken?: string;
  registryUrl?: string;
  archiveUrl?: string;
}

export interface AppConfig {
  localPaths: LocalPaths;
  logLevel: LogLevelName;
  provider: GitHubArchiveProviderConfig;
}
