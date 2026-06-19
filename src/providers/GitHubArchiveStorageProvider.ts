import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import type { Registry, RegistrySkill } from '../types/registry.js';
import type { GitHubArchiveProviderConfig } from '../types/config.js';
import { registrySchema } from '../validators/registry.schema.js';
import { validateWithSchema } from '../validators/validate.js';
import { SkillManagerError, toErrorMessage } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';
import { ArchiveService } from '../services/ArchiveService.js';
import type { SkillsStorageProvider } from './SkillsStorageProvider.js';

export class GitHubArchiveStorageProvider implements SkillsStorageProvider {
  private registryCache?: Registry;

  public constructor(
    private readonly config: GitHubArchiveProviderConfig,
    private readonly logger: Logger,
    private readonly archiveService = new ArchiveService(logger)
  ) {}

  public async getRegistry(): Promise<Registry> {
    this.logger.debug('[GitHubArchiveStorageProvider.getRegistry] START', {
      owner: this.config.owner,
      repo: this.config.repo,
      ref: this.config.ref
    });

    if (this.registryCache) {
      this.logger.debug('[GitHubArchiveStorageProvider.getRegistry] cache hit');
      return this.registryCache;
    }

    const registryUrl = this.getRegistryUrl();
    this.logger.debug('[GitHubArchiveStorageProvider.getRegistry] fetching registry', {
      registryUrl
    });

    try {
      const response = await fetch(registryUrl, {
        headers: this.buildHeaders({
          accept: this.usesGitHubContentsApi()
            ? 'application/vnd.github.object+json'
            : 'application/json'
        })
      });
      if (!response.ok) {
        throw new SkillManagerError(
          'NETWORK_ERROR',
          `Failed to fetch registry: ${response.status} ${response.statusText}`
        );
      }

      const payload = await this.readRegistryPayload(response);
      const registry = validateWithSchema(
        'registry',
        registrySchema,
        payload,
        registryUrl,
        this.logger
      );
      this.registryCache = registry;
      this.logger.info('[GitHubArchiveStorageProvider.getRegistry] registry loaded', {
        skillCount: registry.skills.length
      });
      return registry;
    } catch (error) {
      if (error instanceof SkillManagerError) {
        throw error;
      }

      this.logger.error('[GitHubArchiveStorageProvider.getRegistry] ERROR', {
        registryUrl,
        error: toErrorMessage(error)
      });
      throw new SkillManagerError('NETWORK_ERROR', 'Failed to fetch registry', {
        details: error
      });
    }
  }

  public async downloadSkill(skillName: string, destination: string): Promise<void> {
    this.logger.debug('[GitHubArchiveStorageProvider.downloadSkill] START', {
      skillName,
      destination
    });

    const registry = await this.getRegistry();
    const skill = registry.skills.find((item) => item.name === skillName);
    if (!skill) {
      this.logger.warn('[GitHubArchiveStorageProvider.downloadSkill] skill missing in registry', {
        skillName
      });
      throw new SkillManagerError('SKILL_NOT_FOUND', `Skill not found: ${skillName}`);
    }

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-archive-'));
    const archivePath = path.join(tempDir, 'repository.zip');
    const archiveUrl = this.getArchiveUrl();

    try {
      this.logger.debug('[GitHubArchiveStorageProvider.downloadSkill] downloading archive', {
        archiveUrl,
        archivePath,
        skillPath: skill.path
      });

      await this.downloadArchive(archiveUrl, archivePath);
      await this.archiveService.extractZipDirectory({
        archivePath,
        sourceDirectory: skill.path,
        destination
      });

      this.logger.info('[GitHubArchiveStorageProvider.downloadSkill] skill downloaded', {
        skillName,
        destination
      });
    } finally {
      await fs.remove(tempDir);
    }
  }

  private getRegistryUrl(): string {
    if (this.config.registryUrl) {
      return this.config.registryUrl;
    }

    if (this.usesGitHubContentsApi()) {
      return `https://api.github.com/repos/${this.config.owner}/${this.config.repo}/contents/registry.json?ref=${encodeURIComponent(this.config.ref)}`;
    }

    return `https://raw.githubusercontent.com/${this.config.owner}/${this.config.repo}/${this.config.ref}/registry.json`;
  }

  private getArchiveUrl(): string {
    if (this.config.archiveUrl) {
      return this.config.archiveUrl;
    }

    if (this.config.githubToken) {
      return `https://api.github.com/repos/${this.config.owner}/${this.config.repo}/zipball/${encodeURIComponent(this.config.ref)}`;
    }

    return `https://github.com/${this.config.owner}/${this.config.repo}/archive/refs/heads/${this.config.ref}.zip`;
  }

  private async downloadArchive(archiveUrl: string, archivePath: string): Promise<void> {
    const response = await fetch(archiveUrl, {
      headers: this.buildHeaders({ accept: 'application/octet-stream' })
    });
    if (!response.ok || response.body === null) {
      throw new SkillManagerError(
        'NETWORK_ERROR',
        `Failed to download archive: ${response.status} ${response.statusText}`
      );
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(archivePath, buffer);
  }

  private usesGitHubContentsApi(): boolean {
    return !this.config.registryUrl && Boolean(this.config.githubToken);
  }

  private buildHeaders(
    extraHeaders: Record<string, string> = {}
  ): Record<string, string> | undefined {
    const headers: Record<string, string> = { ...extraHeaders };

    if (this.config.githubToken) {
      headers.authorization = `Bearer ${this.config.githubToken}`;
      headers['x-github-api-version'] = '2022-11-28';
    }

    return Object.keys(headers).length > 0 ? headers : undefined;
  }

  private async readRegistryPayload(response: Response): Promise<unknown> {
    if (!this.usesGitHubContentsApi()) {
      return response.json();
    }

    const payload = (await response.json()) as { content?: string; encoding?: string };
    if (payload.encoding !== 'base64' || typeof payload.content !== 'string') {
      throw new SkillManagerError(
        'NETWORK_ERROR',
        'Failed to fetch registry: unexpected GitHub contents response'
      );
    }

    const decoded = Buffer.from(payload.content, 'base64').toString('utf8');
    return JSON.parse(decoded) as unknown;
  }
}

export function findRegistrySkill(
  registry: Registry,
  skillName: string
): RegistrySkill | undefined {
  return registry.skills.find((skill) => skill.name === skillName);
}
