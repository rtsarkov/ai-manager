import { GitHubArchiveStorageProvider } from '../providers/GitHubArchiveStorageProvider.js';
import type { SkillsStorageProvider } from '../providers/SkillsStorageProvider.js';
import { appConfigSchema } from '../validators/config.schema.js';
import { validateWithSchema } from '../validators/validate.js';
import { LockFileService } from '../services/LockFileService.js';
import { RegistryService } from '../services/RegistryService.js';
import { SkillInstaller } from '../services/SkillInstaller.js';
import { SkillInfoService } from '../services/SkillInfoService.js';
import { SkillService } from '../services/SkillService.js';
import { SkillSyncService } from '../services/SkillSyncService.js';
import { SkillUpdater } from '../services/SkillUpdater.js';
import type { AppConfig } from '../types/config.js';
import { SkillManagerError } from '../utils/errors.js';
import { createConsoleOutput, type OutputWriter } from '../utils/output.js';
import { createLogger, type Logger, type LogLevelName } from '../utils/logger.js';
import { resolveCliLocalPaths, resolveLocalPaths } from '../utils/paths.js';

export interface CommandServices {
  registryService: RegistryService;
  lockFileService: LockFileService;
  skillService: SkillService;
  installer: SkillInstaller;
  infoService: SkillInfoService;
  updater: SkillUpdater;
  syncService: SkillSyncService;
}

export interface CommandContext {
  config: AppConfig;
  logger: Logger;
  output: OutputWriter;
  services: CommandServices;
}

export interface CreateContextOptions {
  cwd?: string;
  verbose?: boolean;
  localSkillsRequired?: boolean;
  output?: OutputWriter;
  logger?: Logger;
  provider?: SkillsStorageProvider;
  skillsPath?: string;
}

export function createCommandContext(options: CreateContextOptions = {}): CommandContext {
  const cwd = options.cwd ?? process.cwd();
  const logLevel: LogLevelName = options.verbose ? 'debug' : readConfiguredLogLevel();
  const logger = options.logger ?? createLogger({ level: logLevel });
  const output = options.output ?? createConsoleOutput();
  const config = buildAppConfig(cwd, logLevel, logger, {
    localSkillsRequired: options.localSkillsRequired ?? false,
    skillsPath: options.skillsPath
  });
  const provider = options.provider ?? new GitHubArchiveStorageProvider(config.provider, logger);
  const registryService = new RegistryService(provider, logger);
  const lockFileService = new LockFileService(config.localPaths.lockFile, logger);
  const skillService = new SkillService(config.localPaths, logger);
  const installer = new SkillInstaller(
    provider,
    registryService,
    lockFileService,
    skillService,
    config.localPaths,
    logger
  );
  const infoService = new SkillInfoService(provider, logger);
  const updater = new SkillUpdater(registryService, lockFileService, installer, logger);
  const syncService = new SkillSyncService(lockFileService, skillService, installer, logger);

  return {
    config,
    logger,
    output,
    services: {
      registryService,
      lockFileService,
      skillService,
      installer,
      infoService,
      updater,
      syncService
    }
  };
}

interface BuildAppConfigOptions {
  localSkillsRequired: boolean;
  skillsPath?: string;
}

function buildAppConfig(
  cwd: string,
  logLevel: LogLevelName,
  logger: Logger,
  options: BuildAppConfigOptions
): AppConfig {
  const owner = process.env.AI_STORAGE_GITHUB_OWNER;
  const repo = process.env.AI_STORAGE_GITHUB_REPO;
  const githubToken = process.env.AI_STORAGE_GITHUB_TOKEN;
  const registryUrl = process.env.AI_STORAGE_REGISTRY_URL;
  const archiveUrl = process.env.AI_STORAGE_ARCHIVE_URL;

  if ((!owner || !repo) && (!registryUrl || !archiveUrl)) {
    throw new SkillManagerError(
      'CONFIG_INVALID',
      'Configure AI_STORAGE_GITHUB_OWNER and AI_STORAGE_GITHUB_REPO, or AI_STORAGE_REGISTRY_URL and AI_STORAGE_ARCHIVE_URL.'
    );
  }

  return {
    localPaths: options.localSkillsRequired
      ? resolveCliLocalPaths(cwd, options.skillsPath)
      : resolveLocalPaths(cwd, options.skillsPath ? { skillsPath: options.skillsPath } : {}),
    ...validateWithSchema(
      'app config',
      appConfigSchema,
      {
        logLevel,
        provider: {
          owner: owner ?? 'custom',
          repo: repo ?? 'custom',
          ref: process.env.AI_STORAGE_GITHUB_REF ?? 'main',
          githubToken,
          registryUrl,
          archiveUrl
        }
      },
      'environment',
      logger
    )
  };
}

function readConfiguredLogLevel(): LogLevelName {
  const raw = process.env.LOG_LEVEL?.toLowerCase();
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error') {
    return raw;
  }

  return process.env.DEBUG ? 'debug' : 'info';
}
