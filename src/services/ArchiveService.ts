import path from 'node:path';
import fs from 'fs-extra';
import unzipper from 'unzipper';
import { SkillManagerError, toErrorMessage } from '../utils/errors.js';
import { assertPathInside } from '../utils/paths.js';
import type { Logger } from '../utils/logger.js';

export interface ExtractZipDirectoryOptions {
  archivePath: string;
  sourceDirectory: string;
  destination: string;
}

export class ArchiveService {
  public constructor(private readonly logger: Logger) {}

  public async extractZipDirectory(options: ExtractZipDirectoryOptions): Promise<void> {
    this.logger.debug('[ArchiveService.extractZipDirectory] START', options);
    const normalizedSource = normalizeArchiveDirectory(options.sourceDirectory);
    await fs.emptyDir(options.destination);

    try {
      const directory = await unzipper.Open.file(options.archivePath);
      let extractedCount = 0;

      for (const entry of directory.files) {
        const entryPath = stripArchiveRoot(entry.path);
        if (!entryPath || !isInsideArchiveDirectory(entryPath, normalizedSource)) {
          continue;
        }

        const relativePath = entryPath.slice(normalizedSource.length).replace(/^\/+/u, '');
        if (!relativePath) {
          continue;
        }

        const targetPath = path.resolve(options.destination, relativePath);
        assertPathInside(options.destination, targetPath);

        if (entry.type === 'Directory') {
          await fs.ensureDir(targetPath);
          continue;
        }

        await fs.ensureDir(path.dirname(targetPath));
        await new Promise<void>((resolve, reject) => {
          entry
            .stream()
            .pipe(fs.createWriteStream(targetPath))
            .on('finish', resolve)
            .on('error', reject);
        });
        extractedCount += 1;
      }

      if (extractedCount === 0) {
        this.logger.error('[ArchiveService.extractZipDirectory] no files extracted', {
          sourceDirectory: options.sourceDirectory
        });
        throw new SkillManagerError(
          'ARCHIVE_ERROR',
          `Skill directory not found in archive: ${options.sourceDirectory}`
        );
      }

      this.logger.info('[ArchiveService.extractZipDirectory] extracted directory', {
        sourceDirectory: options.sourceDirectory,
        destination: options.destination,
        extractedCount
      });
    } catch (error) {
      if (error instanceof SkillManagerError) {
        throw error;
      }

      this.logger.error('[ArchiveService.extractZipDirectory] ERROR', {
        archivePath: options.archivePath,
        sourceDirectory: options.sourceDirectory,
        error: toErrorMessage(error)
      });
      throw new SkillManagerError('ARCHIVE_ERROR', 'Failed to extract skill archive', {
        details: error
      });
    }
  }
}

function normalizeArchiveDirectory(value: string): string {
  return value.replace(/^\/+/u, '').replace(/\/+$/u, '');
}

function stripArchiveRoot(entryPath: string): string {
  const parts = entryPath.split('/').filter(Boolean);
  return parts.slice(1).join('/');
}

function isInsideArchiveDirectory(entryPath: string, sourceDirectory: string): boolean {
  return entryPath === sourceDirectory || entryPath.startsWith(`${sourceDirectory}/`);
}
